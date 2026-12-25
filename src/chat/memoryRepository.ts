import { invoke, isTauri } from '@tauri-apps/api/core';

export type MemoryKind = 'chats' | 'memories';
export type AgentMemory = {id: string; text: string; createdAt: number};

let storageError = false;
export function hasMemoryStorageError() { return storageError; }
export function reportMemoryStorageError() {
  storageError = true;
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('folio-memory-storage-error'));
}

async function operation<T>(kind: MemoryKind, action: 'list' | 'save' | 'delete', value?: unknown): Promise<T> {
  if (isTauri()) {
    return invoke<T>('memory_' + action, {kind, ...(action === 'save' ? {record:value} : action === 'delete' ? {id:value} : {})});
  }
  const response = await fetch('/api/folio-memory', {
    method:'POST', headers:{'Content-Type':'application/json', 'X-Folio-Local':'1'},
    body:JSON.stringify({kind, operation:action, ...(action === 'save' ? {record:value} : {id:value})}),
  });
  if (!response.ok) throw Error('Local memory unavailable');
  return response.json() as Promise<T>;
}

export const memoryRepository = {
  list: <T>(kind: MemoryKind) => operation<T[]>(kind, 'list'),
  save: (kind: MemoryKind, record: {id: string}) => operation<void>(kind, 'save', record),
  remove: (kind: MemoryKind, id: string) => operation<void>(kind, 'delete', id),
};
