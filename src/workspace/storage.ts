import { invoke, isTauri } from '@tauri-apps/api/core';
import type { DocumentProject } from '../templates/report';
import type { FolderItem } from '../ui/WorkspaceSidebar';

export const desktop = isTauri();
const folderKey = 'folio-folders-v1';
const legacyProjectKey = 'folio-projects-v1';
const projectPrefix = 'folio-project:';

let writes: Promise<unknown> = Promise.resolve();
/** Serialize desktop writes so SQLite never sees two saves of the same project at once. */
export function enqueue<T>(fn: () => Promise<T>): Promise<T> {
  const next = writes.catch(() => {}).then(fn);
  writes = next;
  return next;
}

function readLocal<T>(key: string): T | null {
  try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; }
}

function localProjectKeys(): string[] {
  const keys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith(projectPrefix) || key === legacyProjectKey) keys.push(key);
  }
  return keys;
}

/** Browser projects: one key per document, plus the old single-list key. */
function readLocalProjects(): DocumentProject[] {
  const byId = new Map<string, DocumentProject>();
  for (const key of localProjectKeys()) {
    if (key === legacyProjectKey) continue;
    const project = readLocal<DocumentProject>(key);
    if (project?.id) byId.set(project.id, project);
  }
  const legacy = readLocal<DocumentProject[]>(legacyProjectKey);
  if (Array.isArray(legacy)) for (const project of legacy) if (project?.id && !byId.has(project.id)) byId.set(project.id, project);
  return [...byId.values()];
}

function writeLocalProject(project: DocumentProject) {
  localStorage.setItem(projectPrefix + project.id, JSON.stringify(project));
}

async function save_project(project: DocumentProject) {
  return enqueue(() => invoke('save_project', { project }));
}

async function save_folder(folder: FolderItem) {
  return enqueue(() => invoke('save_folder', { folder }));
}

/** Older desktop builds stored data in the web storage. Copy it into SQLite, then drop what got copied. */
async function moveLocalProjectsToDb(): Promise<DocumentProject[]> {
  const stored = await invoke<DocumentProject[]>('list_projects');
  const ids = new Set(stored.map(project => project.id));
  const added: DocumentProject[] = [];
  for (const project of readLocalProjects()) {
    if (ids.has(project.id)) continue;
    try { await save_project(project); ids.add(project.id); added.push(project); }
    catch { /* Keep the local copy for the next launch. */ }
  }
  for (const key of localProjectKeys()) {
    if (key !== legacyProjectKey) {
      const project = readLocal<DocumentProject>(key);
      if (project?.id && ids.has(project.id)) localStorage.removeItem(key);
      continue;
    }
    const remaining = (readLocal<DocumentProject[]>(legacyProjectKey) || []).filter(project => project?.id && !ids.has(project.id));
    if (remaining.length) localStorage.setItem(legacyProjectKey, JSON.stringify(remaining));
    else localStorage.removeItem(legacyProjectKey);
  }
  return [...stored, ...added];
}

async function moveLocalFoldersToDb(): Promise<FolderItem[]> {
  const stored = await invoke<FolderItem[]>('list_folders');
  const ids = new Set(stored.map(folder => folder.id));
  const saved = readLocal<FolderItem[]>(folderKey);
  let pending = Array.isArray(saved) ? saved.filter(folder => folder?.id && !ids.has(folder.id)) : [];
  const added: FolderItem[] = [];
  // A folder can only move after its parent exists in SQLite.
  for (let moved = true; pending.length && moved;) {
    moved = false;
    for (const folder of pending) {
      if (folder.parentId && !ids.has(folder.parentId)) continue;
      try { await save_folder(folder); ids.add(folder.id); added.push(folder); moved = true; }
      catch { /* Keep it for the next launch. */ }
    }
    pending = pending.filter(folder => !ids.has(folder.id));
  }
  if (pending.length) localStorage.setItem(folderKey, JSON.stringify(pending));
  else localStorage.removeItem(folderKey);
  return [...stored, ...added];
}

/** Web storage keeps one key per project, so a keystroke rewrites only that document. */
export async function loadProjects(): Promise<DocumentProject[]> {
  if (desktop) return moveLocalProjectsToDb();
  const list = readLocalProjects();
  if (localStorage.getItem(legacyProjectKey)) {
    for (const project of list) writeLocalProject(project);
    localStorage.removeItem(legacyProjectKey);
  }
  return list;
}

export async function persistProject(project: DocumentProject) {
  if (desktop) return save_project(project);
  writeLocalProject(project);
}

/** Save a presentation only if its stored revision still matches the editor. */
export async function persistDeckRevision(project: DocumentProject, expected: number) {
  if (!project.deck || project.deck.revision !== expected + 1) throw Error('Invalid presentation revision');
  if (desktop) return enqueue(() => invoke('save_deck_revision', {project, expectedRevision:expected}));
  const save = async () => {
    const current = readLocal<DocumentProject>(projectPrefix + project.id);
    if (current?.deck?.revision !== expected) throw Error('Presentation revision conflict');
    writeLocalProject(project);
  };
  if (typeof navigator !== 'undefined' && navigator.locks)
    return navigator.locks.request('folio-project-' + project.id, save);
  return save();
}

export async function removeProject(id: string) {
  if (desktop) return enqueue(() => invoke('delete_project', { id }));
  localStorage.removeItem(projectPrefix + id);
}

export async function loadFolders(): Promise<FolderItem[]> {
  if (desktop) return moveLocalFoldersToDb();
  return readLocal<FolderItem[]>(folderKey) || [];
}

export function saveFoldersLocal(folders: FolderItem[]) {
  if (!desktop) localStorage.setItem(folderKey, JSON.stringify(folders));
}

export function persistFolder(folder: FolderItem) {
  return desktop ? save_folder(folder) : Promise.resolve();
}

export function deleteFolderRemote(id: string) {
  return desktop ? enqueue(() => invoke('delete_folder', { id })) : Promise.resolve();
}
