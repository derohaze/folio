import { invoke, isTauri } from '@tauri-apps/api/core';
import {modelRoute} from '../agent/modelProvider';

export async function summarizeContext(text: string, signal: AbortSignal): Promise<string> {
  if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
  if (isTauri()) {
    const requestId = crypto.randomUUID();
    const cancel = () => { void invoke('nous_cancel', {requestId}).catch(() => {}); };
    signal.addEventListener('abort', cancel, {once:true});
    try {
      const result = await invoke<string>('nous_summarize', {requestId, text,...modelRoute()});
      if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
      return result;
    } finally { signal.removeEventListener('abort', cancel); }
  }
  const response = await fetch('/api/nous/summarize', {method:'POST', signal,
    headers:{'Content-Type':'application/json'}, body:JSON.stringify({text,...modelRoute()})});
  if (!response.ok) throw Error('Summary unavailable');
  const data = await response.json() as {summary?: unknown};
  if (typeof data.summary !== 'string') throw Error('Summary unavailable');
  return data.summary;
}
