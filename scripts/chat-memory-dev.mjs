import { DatabaseSync } from 'node:sqlite';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const tables = {chats:'chat_records', memories:'agent_memories'};
const validId = id => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(id);

export function createMemoryStore(dir) {
  mkdirSync(dir, {recursive:true, mode:0o700});
  const keyPath = join(dir, 'memory.key');
  try { writeFileSync(keyPath, randomBytes(32), {flag:'wx', mode:0o600}); }
  catch (error) { if (error.code !== 'EEXIST') throw error; }
  const key = readFileSync(keyPath);
  if (key.length !== 32) throw Error('Invalid local memory key');
  const db = new DatabaseSync(join(dir, 'memory.sqlite3'));
  db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=3000; CREATE TABLE IF NOT EXISTS chat_records (id TEXT PRIMARY KEY, data TEXT NOT NULL); CREATE TABLE IF NOT EXISTS agent_memories (id TEXT PRIMARY KEY, data TEXT NOT NULL);');
  function encrypt(table, id, value) {
    const nonce = randomBytes(12), cipher = createCipheriv('aes-256-gcm', key, nonce);
    cipher.setAAD(Buffer.from(table + ':' + id));
    const data = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()]);
    return Buffer.concat([nonce, cipher.getAuthTag(), data]).toString('base64');
  }
  function decrypt(table, id, value) {
    const bytes = Buffer.from(value, 'base64');
    if (bytes.length < 28) throw Error('Invalid local memory');
    const cipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, 12));
    cipher.setAAD(Buffer.from(table + ':' + id));
    cipher.setAuthTag(bytes.subarray(12, 28));
    return JSON.parse(Buffer.concat([cipher.update(bytes.subarray(28)), cipher.final()]).toString('utf8'));
  }
  return {
    execute({operation, kind, record, id}) {
      if (!Object.hasOwn(tables, kind)) throw Error('Invalid memory type');
      const table = tables[kind];
      if (operation === 'list') return db.prepare('SELECT id, data FROM ' + table).all().map(row => decrypt(table, row.id, row.data));
      if (operation === 'save') {
        if (!record || !validId(record.id) || Buffer.byteLength(JSON.stringify(record)) > (kind === 'chats' ? 64_000_000 : 16_000)) throw Error('Invalid record');
        db.prepare('INSERT INTO ' + table + ' (id,data) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data').run(record.id, encrypt(table, record.id, record));
        return null;
      }
      if (operation === 'delete' && validId(id)) { db.prepare('DELETE FROM ' + table + ' WHERE id=?').run(id); return null; }
      throw Error('Invalid memory operation');
    },
    close() { db.close(); },
  };
}

export function chatMemoryDev() {
  let store;
  return {name:'folio-local-memory', configureServer(server) {
    server.middlewares.use('/api/folio-memory', async (req, res) => {
      const host = req.headers.host || '';
      if (req.method !== 'POST' || !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) ||
          req.headers.origin !== 'http://' + host || req.headers['sec-fetch-site'] === 'cross-site' || req.headers['x-folio-local'] !== '1') {
        res.writeHead(403).end(); return;
      }
      try {
        const chunks = []; let size = 0;
        for await (const chunk of req) { size += chunk.length; if (size > 64_010_000) { res.writeHead(413).end(); return; } chunks.push(chunk); }
        const input = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        const base = process.env.LOCALAPPDATA || process.env.XDG_DATA_HOME || join(homedir(), '.local', 'share');
        store ??= createMemoryStore(join(base, 'Folio', 'development-memory'));
        const result = store.execute(input);
        res.writeHead(200, {'Content-Type':'application/json', 'Cache-Control':'no-store'}).end(JSON.stringify(result));
      } catch { res.writeHead(400).end(); }
    });
    server.httpServer?.once('close', () => store?.close());
  }};
}
