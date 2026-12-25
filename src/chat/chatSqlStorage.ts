import type { StateStorage } from 'zustand/middleware';
import type { Chat } from './chatStore';
import { memoryRepository, reportMemoryStorageError } from './memoryRepository';

// Zustand persists only the chat collection. Serialize writes in order and update
// the known snapshot only after the database has committed each change.
let known = new Map<string, string>();
let ready = false;
let writes = Promise.resolve();

export const chatSqlStorage: StateStorage = {
  async getItem(name) {
    if (typeof window === 'undefined') return null;
    let legacy: string | null = null;
    try {
      legacy = window.localStorage.getItem(name);
      const rows = await memoryRepository.list<Chat>('chats');
      const byId = new Map(rows.map(row => [row.id, row]));
      if (legacy) {
        const old = JSON.parse(legacy) as {state?: {chats?: Chat[]}};
        for (const row of old.state?.chats ?? []) {
          if (!row?.id || byId.has(row.id)) continue;
          await memoryRepository.save('chats', row);
          byId.set(row.id, row);
        }
        // Verify the durable copy before removing the legacy browser value.
        const saved = await memoryRepository.list<Chat>('chats');
        const savedIds = new Set(saved.map(row => row.id));
        if ([...byId.keys()].every(id => savedIds.has(id))) window.localStorage.removeItem(name);
      }
      const chats = [...byId.values()].sort((a, b) => b.updatedAt - a.updatedAt);
      known = new Map(chats.map(chat => [chat.id, JSON.stringify(chat)]));
      ready = true;
      return JSON.stringify({state:{chats}, version:0});
    } catch {
      ready = false;
      reportMemoryStorageError();
      return legacy;
    }
  },
  setItem(_name, value) {
    if (!ready) return;
    const snapshot = (JSON.parse(value) as {state: {chats: Chat[]}}).state.chats;
    writes = writes.then(async () => {
      const next = new Map(snapshot.map(chat => [chat.id, JSON.stringify(chat)]));
      for (const chat of snapshot) {
        const serialized = next.get(chat.id)!;
        if (known.get(chat.id) !== serialized) {
          await memoryRepository.save('chats', chat);
          known.set(chat.id, serialized);
        }
      }
      for (const id of [...known.keys()]) if (!next.has(id)) {
        await memoryRepository.remove('chats', id);
        known.delete(id);
      }
    }).catch(() => { reportMemoryStorageError(); });
  },
  removeItem() { /* Chat deletion is handled by the next saved collection. */ },
};

export function flushChatWrites() { return writes; }
