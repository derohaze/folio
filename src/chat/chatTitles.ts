import { invoke, isTauri } from '@tauri-apps/api/core';
import { needsGeneratedTitle, useChats } from './chatStore';
import {modelRoute} from '../agent/modelProvider';

const generating = new Set<string>();

export function normalizeChatTitle(value: string): string | null {
  if (value.length > 2000 || /[<>]/.test(value)) return null;
  const title = value.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, ' ')
    .trim().split(/\s+/).join(' ').replace(/^(?:title|العنوان)\s*[:：]\s*/i, '')
    .replace(/^["'“”«»`]+|["'“”«»`]+$/g, '').trim();
  if (!title) return null;
  const chars = Array.from(title);
  if (chars.length <= 60) return title;
  return chars.slice(0, 60).join('').replace(/\s+\S*$/, '').trim() || chars.slice(0, 60).join('');
}

export async function ensureChatTitle(id: string) {
  const chat = useChats.getState().chats.find(item => item.id === id);
  if (!chat || !needsGeneratedTitle(chat) || generating.has(id)) return;
  const text = Array.from(chat.messages[0] || '').slice(0, 1200).join('');
  if (!text.trim()) return;
  generating.add(id);
  try {
    let raw: unknown;
    const route=modelRoute();
    if (isTauri()) raw = await invoke<string>('nous_title', {text,...route});
    else {
      const response = await fetch('/api/nous/title', {method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({text,...route}), signal:AbortSignal.timeout(45_000)});
      if (!response.ok) return;
      raw = (await response.json())?.title;
    }
    const title = typeof raw === 'string' ? normalizeChatTitle(raw) : null;
    if (title) useChats.getState().setGeneratedTitle(id, title);
  } catch { /* Keep the initial title when generation is unavailable. */ }
  finally { generating.delete(id); }
}
