import { Channel, invoke, isTauri } from '@tauri-apps/api/core';
import { assertContextFits } from './contextCompaction';
import { NousStreamDecoder, type NousChunk as Chunk } from './nousStream';
import {useSettings, type ModelProvider} from '../workspace/settings';
import {modelRoute} from '../agent/modelProvider';

type ImagePart = {type: 'image_url'; image_url: {url: string}};
type TextPart = {type: 'text'; text: string};
type ToolCall = {id: string; type: 'function'; function: {name: string; arguments: string}};
export type NousMessage = {
  role: 'user' | 'assistant' | 'tool';
  content: string | null | (TextPart | ImagePart)[];
  tool_calls?: ToolCall[];
  tool_call_id?: string;
  reasoning_content?: string;
};
export type NousResult = {text: string; reasoning: string; tools: string[]};

export type Studio = 'home'|'write'|'edit'|'workspace';
export async function nousConfigured(provider:ModelProvider=useSettings.getState().modelProvider): Promise<boolean> {
  const model=useSettings.getState().modelOverrides?.[provider]?.trim();
  if (isTauri()) return invoke<boolean>('nous_status',{provider,model});
  const response = await fetch('/api/nous/status?'+new URLSearchParams({provider,...(model?{model}:{})}),{method:'POST'});
  return response.ok && await response.json() === true;
}
async function streamTurn(messages: NousMessage[], signal: AbortSignal, onChunk: (chunk: Chunk) => void, deckTools = false, studio?:Studio) {
  if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
  if (isTauri()) {
    const requestId = crypto.randomUUID();
    const events = new Channel<Chunk>();
    events.onmessage = chunk => { if (!signal.aborted) onChunk(chunk); };
    const cancel = () => { void invoke('nous_cancel', {requestId}).catch(() => {}); };
    signal.addEventListener('abort', cancel, {once: true});
    try {
      await invoke('nous_chat', {requestId, messages, events, deckTools,studio,...modelRoute()});
      if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
    } finally { signal.removeEventListener('abort', cancel); }
    return;
  }
  const response = await fetch('/api/nous/chat', {
    method: 'POST', headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({messages, deckTools,studio,...modelRoute()}), signal,
  });
  if (!response.ok || !response.body) throw new Error('Nous request failed (HTTP ' + response.status + ')');
  const reader = response.body.getReader(), decoder = new TextDecoder();
  const stream = new NousStreamDecoder(onChunk);
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      stream.push(decoder.decode(part.value, {stream:true}));
      if (stream.complete) break;
    }
    stream.push(decoder.decode());
    stream.finish();
  } finally { await reader.cancel().catch(() => {}); }
}

function retryable(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  const status = /HTTP (\d{3})/.exec(message);
  if (status) return [408, 425, 429].includes(Number(status[1])) || Number(status[1]) >= 500;
  return error instanceof TypeError || error instanceof SyntaxError ||
    /connect to Nous|stream (?:disconnected|ended before completion|error)|Invalid Nous stream|Nous returned no answer/i.test(message);
}

function retryDelay(signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) { reject(new DOMException('Aborted', 'AbortError')); return; }
    const abort = () => { clearTimeout(timer); reject(new DOMException('Aborted', 'AbortError')); };
    const timer = setTimeout(() => { signal.removeEventListener('abort', abort); resolve(); }, 500);
    signal.addEventListener('abort', abort, {once:true});
  });
}

export async function runNous(
  initial: NousMessage[], signal: AbortSignal, onUpdate: (result: NousResult) => void,
  options?: {deckTools?: true; studio?:Studio; executeTool: (name: string, args: unknown) => object | Promise<object>},
): Promise<NousResult> {
  const messages = [...initial];
  const result: NousResult = {text: '', reasoning: '', tools: []};
  for (let step = 0; step < 4; step++) {
    assertContextFits(messages);
    const calls = new Map<number, ToolCall>();
    let turnText = '', turnReasoning = '', finish: string | null = null;
    const previousReasoning = result.reasoning;
    for (let attempt = 0; ; attempt++) try {
      await streamTurn(messages, signal, chunk => {
      if (typeof chunk.content === 'string') { turnText += chunk.content; result.text += chunk.content; }
      const reasoning = chunk.reasoning_content ?? chunk.reasoning;
      if (typeof reasoning === 'string') { turnReasoning += reasoning; result.reasoning += reasoning; }
      if (chunk.finish_reason) finish = chunk.finish_reason;
      for (const part of chunk.tool_calls || []) {
        if (!Number.isInteger(part.index) || part.index < 0 || part.index > 15) continue;
        const call = calls.get(part.index) || {id: '', type: 'function' as const, function: {name: '', arguments: ''}};
        if (part.id) call.id += part.id;
        if (part.function?.name) call.function.name += part.function.name;
        if (part.function?.arguments) call.function.arguments += part.function.arguments;
        calls.set(part.index, call);
      }
      onUpdate({...result, tools: [...result.tools]});
      }, !!options?.deckTools,options?.studio);
      if (!turnText.trim() && !calls.size) throw Error('Nous returned no answer');
      break;
    } catch (error) {
      // Never replay a response that has already produced text or a tool call.
      if (options?.deckTools || options?.studio || signal.aborted || attempt > 0 || turnText || calls.size ||
          finish === 'content_filter' || !retryable(error)) throw error;
      result.reasoning = previousReasoning;
      turnReasoning = ''; finish = null;
      onUpdate({...result, tools:[...result.tools]});
      await retryDelay(signal);
    }
    if ((!options?.studio && finish !== 'tool_calls') || !calls.size) {
      if (!result.text.trim()) throw new Error('Nous returned no answer');
      return result;
    }
    const toolCalls = [...calls.values()];
    if (toolCalls.some(call => !call.id)) throw new Error('Invalid model tool call');
    messages.push({role: 'assistant', content: turnText || null, reasoning_content: turnReasoning, tool_calls: toolCalls});
    for (const call of toolCalls) {
      let output: object = {error: 'Unknown or invalid tool'};
      try {
        const args: unknown = JSON.parse(call.function.arguments || '{}');
        if (call.function.name === 'get_current_time' && args && typeof args === 'object' && !Array.isArray(args) && !Object.keys(args).length) {
          output = {utc: new Date().toISOString()};
          result.tools.push('get_current_time');
        } else if (options && !signal.aborted) {
          output = await options.executeTool(call.function.name, args);
          result.tools.push(call.function.name);
          if (options.studio) return result;
        }
      } catch { /* Invalid tool arguments are returned to the model. */ }
      messages.push({role: 'tool', tool_call_id: call.id, content: JSON.stringify(output)});
    }
    // A presentation proposal is reviewed locally. Avoid another paid request to summarize it.
    if (options?.deckTools) {
      if (result.tools.includes('propose_chart_edit')) return result;
      throw new Error('The assistant returned no valid chart proposal.');
    }
    onUpdate({...result, tools: [...result.tools]});
  }
  throw new Error('Nous reached the tool-call limit');
}
