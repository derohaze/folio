use super::{decrypt_record, encrypt_record, Db, Vault};
use rusqlite::params;
use serde_json::Value;
use tauri::State;

fn table(kind: &str) -> Result<&'static str, String> {
    match kind {
        "chats" => Ok("chat_records"),
        "memories" => Ok("agent_memories"),
        _ => Err("Invalid memory type".into()),
    }
}

fn valid_id(id: &str) -> bool {
    !id.is_empty() && id.len() <= 100 && id.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
}

#[tauri::command]
pub fn memory_list(db: State<Db>, key: State<Vault>, kind: String) -> Result<Vec<Value>, String> {
    let table = table(&kind)?;
    let db = db.0.lock().map_err(|_| "Memory storage unavailable")?;
    let mut stmt = db.prepare(&format!("SELECT id, data FROM {table}")).map_err(|e| e.to_string())?;
    let rows = stmt.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?))).map_err(|e| e.to_string())?;
    rows.map(|row| {
        let (id, data) = row.map_err(|e| e.to_string())?;
        let plain = decrypt_record(&key.0, table, &id, &data)?;
        serde_json::from_str(&plain).map_err(|e| e.to_string())
    }).collect()
}

#[tauri::command]
pub fn memory_save(db: State<Db>, key: State<Vault>, kind: String, record: Value) -> Result<(), String> {
    let table = table(&kind)?;
    let id = record.get("id").and_then(Value::as_str).filter(|id| valid_id(id)).ok_or("Invalid memory ID")?;
    let plain = record.to_string();
    let limit = if kind == "chats" { 64_000_000 } else { 16_000 };
    if plain.len() > limit { return Err("Memory record is too large".into()); }
    let encrypted = encrypt_record(&key.0, table, id, &plain)?;
    db.0.lock().map_err(|_| "Memory storage unavailable")?
        .execute(&format!("INSERT INTO {table}(id,data) VALUES (?1,?2) ON CONFLICT(id) DO UPDATE SET data=excluded.data"), params![id, encrypted])
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn memory_delete(db: State<Db>, kind: String, id: String) -> Result<(), String> {
    let table = table(&kind)?;
    if !valid_id(&id) { return Err("Invalid memory ID".into()); }
    db.0.lock().map_err(|_| "Memory storage unavailable")?
        .execute(&format!("DELETE FROM {table} WHERE id=?1"), params![id]).map_err(|e| e.to_string())?;
    Ok(())
}
