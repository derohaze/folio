#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use aes_gcm::aead::{Aead, KeyInit, Payload};
use aes_gcm::{Aes256Gcm, Nonce};
use base64::{engine::general_purpose::STANDARD as B64, Engine as _};
use rand::RngCore;
use rusqlite::{params, Connection, OpenFlags};
use serde_json::Value;
use sha2::{Digest, Sha256};
use std::io::Read;
use std::sync::Mutex;
use std::{fs, path::PathBuf, process::Command};
use tauri::{Manager, State};

/// One open SQLite connection for the whole app, so every autosave is a single fast write.
struct Db(Mutex<Connection>);

/// 256-bit key used to encrypt every record before it reaches the SQLite file.
/// The key lives beside the database in the per-user app data folder and is never written to the database.
struct Vault(DbKey);
const ENC_PREFIX: &str = "enc:v1:";
type DbKey = [u8; 32];

fn hex_encode(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}

fn hex_decode(text: &str) -> Result<Vec<u8>, String> {
    if text.len() % 2 != 0 { return Err("Invalid key file".into()); }
    (0..text.len()).step_by(2).map(|i| u8::from_str_radix(&text[i..i + 2], 16).map_err(|_| "Invalid key file".into())).collect()
}

fn load_or_create_key(dir: &std::path::Path) -> Result<DbKey, String> {
    let path = dir.join("folio.key");
    if path.is_file() {
        let raw = fs::read_to_string(&path).map_err(|e| e.to_string())?;
        let bytes = hex_decode(raw.trim())?;
        if bytes.len() == 32 {
            let mut key = [0u8; 32];
            key.copy_from_slice(&bytes);
            return Ok(key);
        }
        return Err("The local encryption key file is damaged.".into());
    }
    let mut key = [0u8; 32];
    rand::thread_rng().fill_bytes(&mut key);
    fs::write(&path, hex_encode(&key)).map_err(|e| e.to_string())?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = fs::set_permissions(&path, fs::Permissions::from_mode(0o600));
    }
    Ok(key)
}

fn encrypt_record(key: &DbKey, table: &str, id: &str, plaintext: &str) -> Result<String, String> {
    let cipher = Aes256Gcm::new_from_slice(key).map_err(|e| e.to_string())?;
    let mut nonce = [0u8; 12];
    rand::thread_rng().fill_bytes(&mut nonce);
    // The table and record ID are authenticated, so ciphertext cannot be swapped between records.
    let aad = format!("{table}:{id}");
    let sealed = cipher.encrypt(Nonce::from_slice(&nonce), Payload { msg: plaintext.as_bytes(), aad: aad.as_bytes() })
        .map_err(|_| "Could not encrypt data".to_string())?;
    let mut out = nonce.to_vec();
    out.extend_from_slice(&sealed);
    Ok(format!("{ENC_PREFIX}{}", B64.encode(out)))
}

fn decrypt_record(key: &DbKey, table: &str, id: &str, stored: &str) -> Result<String, String> {
    let Some(encoded) = stored.strip_prefix(ENC_PREFIX) else {
        // Plaintext is only possible for legacy rows or the old-install migration snapshot.
        return Ok(stored.to_string());
    };
    let raw = B64.decode(encoded).map_err(|_| "Stored record is corrupted".to_string())?;
    if raw.len() < 13 { return Err("Stored record is corrupted".into()); }
    let (nonce, sealed) = raw.split_at(12);
    let cipher = Aes256Gcm::new_from_slice(key).map_err(|e| e.to_string())?;
    let aad = format!("{table}:{id}");
    let opened = cipher.decrypt(Nonce::from_slice(nonce), Payload { msg: sealed, aad: aad.as_bytes() })
        .map_err(|_| "Stored record could not be decrypted".to_string())?;
    String::from_utf8(opened).map_err(|_| "Stored record is corrupted".into())
}

/// Encrypt any plaintext rows left by older versions, in one transaction.
fn encrypt_existing(db: &mut Connection, key: &DbKey) -> Result<(), String> {
    let tx = db.transaction().map_err(|e| e.to_string())?;
    for table in ["projects", "folders"] {
        let records: Vec<(String, String)> = {
            let mut stmt = tx.prepare(&format!("SELECT id, data FROM {table}")).map_err(|e| e.to_string())?;
            let rows = stmt.query_map([], |r| Ok((r.get(0)?, r.get(1)?))).map_err(|e| e.to_string())?;
            rows.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())?
        };
        for (id, data) in records {
            if data.starts_with(ENC_PREFIX) { continue; }
            let encrypted = encrypt_record(key, table, &id, &data)?;
            tx.execute(&format!("UPDATE {table} SET data=?1 WHERE id=?2"), params![encrypted, id]).map_err(|e| e.to_string())?;
        }
    }
    tx.commit().map_err(|e| e.to_string())?;
    Ok(())
}

// Copy the previous installation's data once after the application ID changes.
// The original database is left untouched, including any active WAL files.
fn migrate_previous_install(db: &mut Connection, dir: &std::path::Path) -> Result<(), String> {
    let Some(parent) = dir.parent() else { return Ok(()); };
    let previous = parent.join("studio.folio.desktop").join("folio.sqlite3");
    if !previous.is_file() || previous == dir.join("folio.sqlite3") { return Ok(()); }
    db.execute_batch("CREATE TABLE IF NOT EXISTS migrations (name TEXT PRIMARY KEY);")
        .map_err(|e| e.to_string())?;
    let done: bool = db.query_row("SELECT EXISTS(SELECT 1 FROM migrations WHERE name='previous-install')", [], |r| r.get(0))
        .map_err(|e| e.to_string())?;
    if done { return Ok(()); }
    let old = Connection::open_with_flags(previous, OpenFlags::SQLITE_OPEN_READ_ONLY).map_err(|e| e.to_string())?;
    let snapshot = old.unchecked_transaction().map_err(|e| e.to_string())?;
    let tx = db.transaction().map_err(|e| e.to_string())?;
    for table in ["projects", "folders"] {
        let mut read = snapshot.prepare(&format!("SELECT id, data FROM {table}")).map_err(|e| e.to_string())?;
        let rows = read.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?)))
            .map_err(|e| e.to_string())?;
        let mut write = tx.prepare(&format!("INSERT OR IGNORE INTO {table}(id, data) VALUES (?1, ?2)"))
            .map_err(|e| e.to_string())?;
        for row in rows {
            let (id, data) = row.map_err(|e| e.to_string())?;
            write.execute(params![id, data]).map_err(|e| e.to_string())?;
        }
    }
    tx.execute("INSERT INTO migrations(name) VALUES ('previous-install')", []).map_err(|e| e.to_string())?;
    tx.commit().map_err(|e| e.to_string())?;
    Ok(())
}

fn database(app: &tauri::AppHandle) -> Result<(Connection, DbKey), String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let mut db = Connection::open(dir.join("folio.sqlite3")).map_err(|e| e.to_string())?;
    // WAL keeps writes fast; FULL sync makes every commit durable if power is cut.
    db.execute_batch(
        "PRAGMA journal_mode=WAL;
         PRAGMA synchronous=FULL;
         PRAGMA busy_timeout=3000;
         CREATE TABLE IF NOT EXISTS projects (id TEXT PRIMARY KEY, data TEXT NOT NULL);
         CREATE TABLE IF NOT EXISTS folders (id TEXT PRIMARY KEY, data TEXT NOT NULL);",
    )
    .map_err(|e| e.to_string())?;
    migrate_previous_install(&mut db, &dir)?;
    let key = load_or_create_key(&dir)?;
    encrypt_existing(&mut db, &key)?;
    Ok((db, key))
}

#[tauri::command]
fn list_projects(db: State<Db>, key: State<Vault>) -> Result<Vec<Value>, String> {
    let db = db.0.lock().map_err(|e| e.to_string())?;
    let mut stmt = db.prepare("SELECT id, data FROM projects").map_err(|e| e.to_string())?;
    let rows = stmt.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?))).map_err(|e| e.to_string())?;
    rows.map(|r| {
        let (id, raw) = r.map_err(|e| e.to_string())?;
        let plain = decrypt_record(&key.0, "projects", &id, &raw)?;
        serde_json::from_str(&plain).map_err(|e| e.to_string())
    }).collect()
}

#[tauri::command]
fn save_project(db: State<Db>, key: State<Vault>, project: Value) -> Result<(), String> {
    let id = project["id"].as_str().ok_or("Missing project ID")?;
    let plain = project.to_string();
    let encrypted = encrypt_record(&key.0, "projects", id, &plain)?;
    db.0.lock()
        .map_err(|e| e.to_string())?
        .execute("INSERT INTO projects(id,data) VALUES (?1,?2) ON CONFLICT(id) DO UPDATE SET data=excluded.data", params![id, encrypted])
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn delete_project(db: State<Db>, id: String) -> Result<(), String> {
    db.0.lock()
        .map_err(|e| e.to_string())?
        .execute("DELETE FROM projects WHERE id=?1", params![id])
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn list_folders(db: State<Db>, key: State<Vault>) -> Result<Vec<Value>, String> {
    let db = db.0.lock().map_err(|e| e.to_string())?;
    let mut stmt = db.prepare("SELECT id, data FROM folders").map_err(|e| e.to_string())?;
    let rows = stmt.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?))).map_err(|e| e.to_string())?;
    rows.map(|r| {
        let (id, raw) = r.map_err(|e| e.to_string())?;
        let plain = decrypt_record(&key.0, "folders", &id, &raw)?;
        serde_json::from_str(&plain).map_err(|e| e.to_string())
    }).collect()
}

#[tauri::command]
fn save_folder(db: State<Db>, key: State<Vault>, folder: Value) -> Result<(), String> {
    let id = folder["id"].as_str().ok_or("Missing folder ID")?;
    let db = db.0.lock().map_err(|e| e.to_string())?;
    let mut parent = folder["parentId"].as_str().map(str::to_owned);
    let mut seen = std::collections::HashSet::new();
    while let Some(current) = parent {
        if current == id || !seen.insert(current.clone()) { return Err("Invalid folder hierarchy".into()); }
        let raw: String = db.query_row("SELECT data FROM folders WHERE id=?1", params![current], |r| r.get(0)).map_err(|e| e.to_string())?;
        let data = decrypt_record(&key.0, "folders", &current, &raw)?;
        let value: Value = serde_json::from_str(&data).map_err(|e| e.to_string())?;
        parent = value["parentId"].as_str().map(str::to_owned);
    }
    let encrypted = encrypt_record(&key.0, "folders", id, &folder.to_string())?;
    db.execute("INSERT INTO folders(id,data) VALUES (?1,?2) ON CONFLICT(id) DO UPDATE SET data=excluded.data", params![id, encrypted]).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn delete_folder(db: State<Db>, key: State<Vault>, id: String) -> Result<(), String> {
    let mut db = db.0.lock().map_err(|e| e.to_string())?;
    let tx = db.transaction().map_err(|e| e.to_string())?;
    let raw: String = tx.query_row("SELECT data FROM folders WHERE id=?1", params![id], |r| r.get(0)).map_err(|e| e.to_string())?;
    let folder: Value = serde_json::from_str(&decrypt_record(&key.0, "folders", &id, &raw)?).map_err(|e| e.to_string())?;
    let parent = folder["parentId"].clone();
    for (table, field) in [("folders", "parentId"), ("projects", "folderId")] {
        let query = format!("SELECT id,data FROM {}", table);
        let records: Vec<(String, String)> = {
            let mut stmt = tx.prepare(&query).map_err(|e| e.to_string())?;
            let rows = stmt.query_map([], |r| Ok((r.get(0)?, r.get(1)?))).map_err(|e| e.to_string())?;
            rows.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())?
        };
        for (child_id, raw) in records {
            let plain = decrypt_record(&key.0, table, &child_id, &raw)?;
            let mut value: Value = serde_json::from_str(&plain).map_err(|e| e.to_string())?;
            if value[field].as_str() == Some(id.as_str()) {
                value[field] = parent.clone();
                let encrypted = encrypt_record(&key.0, table, &child_id, &value.to_string())?;
                tx.execute(&format!("UPDATE {} SET data=?1 WHERE id=?2", table), params![encrypted, child_id]).map_err(|e| e.to_string())?;
            }
        }
    }
    tx.execute("DELETE FROM folders WHERE id=?1", params![id]).map_err(|e| e.to_string())?;
    tx.commit().map_err(|e| e.to_string())
}

fn file_sha256(path: &std::path::Path) -> Result<String, String> {
    let mut file = fs::File::open(path).map_err(|e| e.to_string())?;
    let mut hash = Sha256::new();
    let mut buffer = [0u8; 64 * 1024];
    loop {
        let count = file.read(&mut buffer).map_err(|e| e.to_string())?;
        if count == 0 { break; }
        hash.update(&buffer[..count]);
    }
    Ok(format!("{:x}", hash.finalize()))
}

fn quiet_command(path: impl AsRef<std::ffi::OsStr>) -> Command {
    let mut command = Command::new(path);
    #[cfg(windows)] {
        use std::os::windows::process::CommandExt;
        command.creation_flags(0x08000000);
    }
    command
}

// The small Windows installer fetches the pinned upstream compiler on first PDF use.
#[cfg(all(windows, target_arch = "x86_64"))]
fn cached_compiler(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    use std::sync::OnceLock;
    static INSTALL: OnceLock<Mutex<()>> = OnceLock::new();
    let _guard = INSTALL.get_or_init(|| Mutex::new(())).lock().map_err(|e| e.to_string())?;
    const ARCHIVE_HASH: &str = "44170d0632298ba68cbabc43dbfb6908b17ca9236859e0767b0e5d54b2d19f48";
    const BINARY_HASH: &str = "d5ecace036685dcfd95f586f8f4fb4f24afd06e04d1c0b1e12b92e49c3d4d59a";
    const URL: &str = "https://github.com/typst/typst/releases/download/v0.13.1/typst-x86_64-pc-windows-msvc.zip";
    let dir = app.path().app_cache_dir().map_err(|e| e.to_string())?.join("typst-0.13.1");
    let binary = dir.join("typst.exe");
    if binary.is_file() && file_sha256(&binary)? == BINARY_HASH { return Ok(binary); }
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let temp = tempfile::tempdir().map_err(|e| e.to_string())?;
    let archive = temp.path().join("typst.zip");
    let system = PathBuf::from(std::env::var_os("SystemRoot").ok_or("Windows system directory not found")?).join("System32");
    let download = quiet_command(system.join("curl.exe"))
        .args(["--fail", "--location", "--silent", "--show-error", "--proto", "=https", "--tlsv1.2", "--connect-timeout", "20", "--max-time", "300", "--output"])
        .arg(&archive).arg(URL).output().map_err(|e| format!("Could not start Windows curl: {e}"))?;
    if !download.status.success() {
        return Err(format!("Could not download the PDF compiler. Check your internet connection and retry. {}", String::from_utf8_lossy(&download.stderr)));
    }
    if file_sha256(&archive)? != ARCHIVE_HASH { return Err("PDF compiler download failed its integrity check.".into()); }
    let extract = quiet_command(system.join("tar.exe")).arg("-xf").arg(&archive).arg("-C").arg(temp.path())
        .arg("typst-x86_64-pc-windows-msvc/typst.exe").output().map_err(|e| format!("Could not start Windows tar: {e}"))?;
    if !extract.status.success() { return Err("Could not extract the PDF compiler.".into()); }
    let extracted = temp.path().join("typst-x86_64-pc-windows-msvc").join("typst.exe");
    if file_sha256(&extracted)? != BINARY_HASH { return Err("PDF compiler failed its integrity check.".into()); }
    let staged = dir.join("typst.exe.partial");
    fs::copy(extracted, &staged).map_err(|e| e.to_string())?;
    if binary.exists() { fs::remove_file(&binary).map_err(|e| e.to_string())?; }
    fs::rename(staged, &binary).map_err(|e| e.to_string())?;
    Ok(binary)
}

fn compiler(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let name = if cfg!(windows) { "typst.exe" } else { "typst" };
    let path = std::env::current_exe().map_err(|e| e.to_string())?.parent().ok_or("Missing executable directory")?.join(name);
    if path.is_file() { return Ok(path); }
    #[cfg(all(windows, target_arch = "x86_64"))]
    { cached_compiler(app) }
    #[cfg(not(all(windows, target_arch = "x86_64")))]
    { let _ = app; Err("Typst compiler is missing. Build the offline bundle with bun run setup and bun run desktop:build:offline.".into()) }
}

#[tauri::command]
async fn render_pdf(app: tauri::AppHandle, source: String, logo: Option<Vec<u8>>, images: Option<Vec<Value>>) -> Result<Vec<u8>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let dir = tempfile::tempdir().map_err(|e| e.to_string())?;
        let input = dir.path().join("document.typ");
        let output = dir.path().join("document.pdf");
        fs::write(&input, source).map_err(|e| e.to_string())?;
        if let Some(bytes) = logo {
            if bytes.len() > 5_000_000 { return Err("Logo is too large".into()); }
            fs::write(dir.path().join("logo.png"), bytes).map_err(|e| e.to_string())?;
        }
        if let Some(list) = images {
            for image in list {
                let name = image["name"].as_str().ok_or("Invalid image name")?;
                if name.is_empty() || name.len() > 60 || !name.chars().all(|c| c.is_ascii_alphanumeric() || c == '.' || c == '-' || c == '_') {
                    return Err("Invalid image name".into());
                }
                let data: Vec<u8> = image["bytes"].as_array().ok_or("Invalid image data")?.iter().filter_map(|v| v.as_u64()).map(|v| v as u8).collect();
                if data.len() > 8_000_000 { return Err("Image is too large".into()); }
                fs::write(dir.path().join(name), data).map_err(|e| e.to_string())?;
            }
        }
        let bundled_fonts = app.path().resource_dir().map_err(|e| e.to_string())?.join("fonts");
        let fonts = if bundled_fonts.is_dir() { bundled_fonts } else {
            PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("fonts")
        };
        let result = quiet_command(compiler(&app)?).arg("compile").arg("--font-path").arg(fonts)
            .arg(&input).arg(&output).output().map_err(|e| e.to_string())?;
        if !result.status.success() { return Err(String::from_utf8_lossy(&result.stderr).into_owned()); }
        fs::read(output).map_err(|e| e.to_string())
    }).await.map_err(|e| e.to_string())?
}

#[tauri::command]
fn write_pdf(path: String, bytes: Vec<u8>) -> Result<(), String> {
    fs::write(path, bytes).map_err(|e| e.to_string())
}

fn main() {
    tauri::Builder::default().plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let (db, key) = database(app.handle()).map_err(std::io::Error::other)?;
            app.manage(Db(Mutex::new(db)));
            app.manage(Vault(key));
            if let Some(window) = app.get_webview_window("main") {
                if let Some(monitor) = window.current_monitor()? {
                    let scale = monitor.scale_factor();
                    let size = monitor.size();
                    let width = ((size.width as f64 / scale) * 0.85).clamp(960.0, 1620.0);
                    let height = ((size.height as f64 / scale) * 0.84).clamp(600.0, 920.0);
                    window.set_size(tauri::LogicalSize::new(width, height))?;
                    window.center()?;
                }
                // The window starts hidden so the user only sees the final size.
                window.show()?;
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![list_projects, save_project, delete_project, list_folders, save_folder, delete_folder, render_pdf, write_pdf])
        .run(tauri::generate_context!()).expect("error running Folio");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn previous_install_is_copied_once_without_overwriting_new_data() {
        let root = tempfile::tempdir().unwrap();
        let old_dir = root.path().join("studio.folio.desktop");
        let new_dir = root.path().join("com.folio.desktop");
        fs::create_dir_all(&old_dir).unwrap();
        fs::create_dir_all(&new_dir).unwrap();
        let schema = "CREATE TABLE projects (id TEXT PRIMARY KEY, data TEXT NOT NULL);
                      CREATE TABLE folders (id TEXT PRIMARY KEY, data TEXT NOT NULL);";
        let old = Connection::open(old_dir.join("folio.sqlite3")).unwrap();
        old.execute_batch(schema).unwrap();
        old.execute_batch("INSERT INTO projects VALUES ('p', 'old'); INSERT INTO folders VALUES ('f', 'folder');").unwrap();
        let mut new = Connection::open(new_dir.join("folio.sqlite3")).unwrap();
        new.execute_batch(schema).unwrap();
        new.execute_batch("INSERT INTO projects VALUES ('p', 'new');").unwrap();
        migrate_previous_install(&mut new, &new_dir).unwrap();
        let project: String = new.query_row("SELECT data FROM projects WHERE id='p'", [], |r| r.get(0)).unwrap();
        let folder: String = new.query_row("SELECT data FROM folders WHERE id='f'", [], |r| r.get(0)).unwrap();
        assert_eq!(project, "new");
        assert_eq!(folder, "folder");
        new.execute_batch("DELETE FROM folders;").unwrap();
        migrate_previous_install(&mut new, &new_dir).unwrap();
        let count: i64 = new.query_row("SELECT COUNT(*) FROM folders", [], |r| r.get(0)).unwrap();
        assert_eq!(count, 0);
    }

    #[test]
    fn records_are_encrypted_with_unique_nonces_and_bound_to_their_id() {
        let key: DbKey = [7u8; 32];
        let plain = r#"{"title":"سري"}"#;
        let first = encrypt_record(&key, "projects", "p1", plain).unwrap();
        let second = encrypt_record(&key, "projects", "p1", plain).unwrap();
        assert!(first.starts_with(ENC_PREFIX));
        assert!(!first.contains("سري"));
        assert_ne!(first, second, "each write must use a fresh nonce");
        assert_eq!(decrypt_record(&key, "projects", "p1", &first).unwrap(), plain);
        assert!(decrypt_record(&key, "projects", "p2", &first).is_err(), "ciphertext must not move between records");
        assert!(decrypt_record(&[8u8; 32], "projects", "p1", &first).is_err(), "a different key must fail");
    }

    #[test]
    fn existing_plaintext_rows_are_encrypted_once_and_read_back() {
        let mut db = Connection::open_in_memory().unwrap();
        db.execute_batch("CREATE TABLE projects (id TEXT PRIMARY KEY, data TEXT NOT NULL);
                          CREATE TABLE folders (id TEXT PRIMARY KEY, data TEXT NOT NULL);").unwrap();
        db.execute_batch("INSERT INTO projects VALUES ('p1', '{\"id\":\"p1\",\"title\":\"secret\"}');
                          INSERT INTO folders VALUES ('f1', '{\"id\":\"f1\",\"name\":\"work\"}');").unwrap();
        let key: DbKey = [3u8; 32];
        encrypt_existing(&mut db, &key).unwrap();
        let stored: String = db.query_row("SELECT data FROM projects WHERE id='p1'", [], |r| r.get(0)).unwrap();
        assert!(stored.starts_with(ENC_PREFIX));
        assert!(!stored.contains("secret"));
        let plain = decrypt_record(&key, "projects", "p1", &stored).unwrap();
        assert_eq!(serde_json::from_str::<Value>(&plain).unwrap()["title"], "secret");
        // Running the migration again must not double-encrypt anything.
        encrypt_existing(&mut db, &key).unwrap();
        let again: String = db.query_row("SELECT data FROM projects WHERE id='p1'", [], |r| r.get(0)).unwrap();
        assert_eq!(again, stored);
        let folder: String = db.query_row("SELECT data FROM folders WHERE id='f1'", [], |r| r.get(0)).unwrap();
        assert_eq!(decrypt_record(&key, "folders", "f1", &folder).unwrap(), "{\"id\":\"f1\",\"name\":\"work\"}");
    }

    #[test]
    fn local_key_file_is_created_once_and_reused() {
        let dir = tempfile::tempdir().unwrap();
        let first = load_or_create_key(dir.path()).unwrap();
        let second = load_or_create_key(dir.path()).unwrap();
        assert_eq!(first, second);
        assert_eq!(fs::read_to_string(dir.path().join("folio.key")).unwrap().len(), 64);
    }
}
