import { describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createMemoryStore } from '../../scripts/chat-memory-dev.mjs';

describe('local SQLite memory', () => {
  test('persists encrypted records, authenticates IDs, and deletes only the requested record', () => {
    const dir = mkdtempSync(join(tmpdir(), 'folio-memory-test-'));
    try {
      let store = createMemoryStore(dir);
      store.execute({kind:'chats', operation:'save', record:{id:'chat-a', messages:['private message']}});
      store.execute({kind:'memories', operation:'save', record:{id:'note-a', text:'private note'}});
      store.close();
      const db = new DatabaseSync(join(dir, 'memory.sqlite3'));
      const row = db.prepare('SELECT data FROM chat_records WHERE id=?').get('chat-a') as {data:string};
      expect(row.data).not.toContain('private message');
      db.prepare('INSERT INTO chat_records (id,data) VALUES (?,?)').run('chat-b', row.data);
      db.close();
      store = createMemoryStore(dir);
      expect(() => store.execute({kind:'chats', operation:'list'})).toThrow();
      store.execute({kind:'chats', operation:'delete', id:'chat-b'});
      expect(store.execute({kind:'chats', operation:'list'})).toEqual([{id:'chat-a', messages:['private message']}]);
      expect(store.execute({kind:'memories', operation:'list'})).toEqual([{id:'note-a', text:'private note'}]);
      expect(() => store.execute({kind:'chats; DROP TABLE chat_records', operation:'list'})).toThrow();
      store.close();
    } finally { rmSync(dir, {recursive:true, force:true}); }
  });
});
