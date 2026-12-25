import type { Chat, ChatContext } from './chatStore';
import type { NousMessage } from './nousClient';

// Application budget leaves room for 4096 output tokens and request overhead.
export const INPUT_BUDGET = 48_000;
const TRIGGER = 38_000, TARGET = 24_000, SUMMARY_BYTES = 12_000;
const encoder = new TextEncoder();
export const byteSize = (text: string) => encoder.encode(text).length;
export const estimateText = (text: string) => Math.ceil(byteSize(text) / 2) + 12;

export class ContextLimitError extends Error {
  constructor() { super('Conversation input exceeds the local context budget'); }
}

// Keep UTF-8 characters intact when bounding a large historical turn.
function clip(text: string, maxBytes: number): string {
  if (byteSize(text) <= maxBytes) return text;
  const chars = Array.from(text), half = Math.floor((maxBytes - 30) / 2);
  function side(items: string[]) {
    let result = '', size = 0;
    for (const char of items) {
      const n = byteSize(char);
      if (size + n > half) break;
      result += char; size += n;
    }
    return result;
  }
  return side(chars) + '\n[... omitted ...]\n' + Array.from(side(chars.reverse())).reverse().join('');
}

function turnData(chat: Chat, index: number) {
  const response = chat.responses?.[index];
  return {turn:index + 1, user:clip(chat.messages[index] || '', 12_000),
    assistant:clip(response?.text || '', 12_000), ...(response?.stopped ? {status:'stopped'} : response?.error ? {status:'failed'} : {})};
}

function localSummary(input: string) { return clip(input, 10_000); }

export function validCheckpoint(context: ChatContext | undefined, index: number): context is ChatContext {
  return !!context && context.version === 1 && Number.isInteger(context.through) && context.through > 0 &&
    context.through <= index && typeof context.summary === 'string' && byteSize(context.summary) <= SUMMARY_BYTES;
}

export async function compactContext(options: {
  chat: Chat; index: number; currentText: string; hasImage: boolean; signal: AbortSignal;
  summarize: (input: string, signal: AbortSignal) => Promise<string>;
  onCheckpoint: (context: ChatContext) => void;
  onCompacting: (active: boolean) => void;
}): Promise<ChatContext | undefined> {
  const {chat, index, currentText, hasImage, signal, summarize, onCheckpoint, onCompacting} = options;
  const current = estimateText(currentText) + (hasImage ? 2048 : 0) + 256;
  if (current > INPUT_BUDGET) throw new ContextLimitError();
  let context = validCheckpoint(chat.context, index) ? chat.context : undefined;
  const start = context?.through || 0;
  const sizes = Array.from({length:Math.max(0, index - start)}, (_, i) => {
    const n = start + i;
    return estimateText(chat.messages[n] || '') + estimateText(chat.responses?.[n]?.text || '') + (chat.imageTurns?.includes(n) ? 2048 : 0);
  });
  const total = sizes.reduce((a, b) => a + b, current + (context ? estimateText(context.summary) : 0));
  if (total <= TRIGGER && sizes.length <= 80) return context;

  // Retain a bounded suffix of complete turns, leaving room for the summary.
  let keep = 0, suffix = 0;
  for (let i = sizes.length - 1; i >= 0 && keep < 32; i--) {
    if (suffix + sizes[i] + current + 6500 > TARGET) break;
    suffix += sizes[i]; keep++;
  }
  const cut = index - keep;
  if (cut <= start) return context;
  onCompacting(true);
  try {
    let through = start;
    while (through < cut) {
      if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
      const turns: ReturnType<typeof turnData>[] = [];
      let input = '';
      while (through + turns.length < cut) {
        const candidate = [...turns, turnData(chat, through + turns.length)];
        const next = JSON.stringify({previousSummary:context?.summary || '', turns:candidate});
        if (byteSize(next) > 47_000 && turns.length) break;
        if (byteSize(next) > 48_000) {
          candidate[candidate.length - 1] = {turn:through + 1, user:clip(chat.messages[through] || '', 5000),
            assistant:clip(chat.responses?.[through]?.text || '', 5000)};
        }
        turns.push(candidate[candidate.length - 1]);
        input = JSON.stringify({previousSummary:context?.summary || '', turns});
        if (byteSize(input) > 47_000) break;
      }
      let summary: string, source: ChatContext['source'] = 'model';
      try {
        summary = clip((await summarize(input, signal)).trim(), SUMMARY_BYTES);
        if (!summary) throw Error('Empty summary');
      } catch (error) {
        if (signal.aborted) throw error;
        summary = localSummary(input); source = 'local';
      }
      if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
      through += turns.length;
      context = {version:1, through, summary, source};
      onCheckpoint(context);
    }
    return context;
  } finally { onCompacting(false); }
}

export function contextData(value: unknown): string {
  return 'FOLIO_CONTEXT_DATA\n' + JSON.stringify(value);
}

const stopWords = new Set(['the','and','for','that','this','with','what','from','please','كان','على','الى','إلى','هذا','هذه','ماذا','عايز','اللي','من']);
function keywords(text: string) {
  return new Set((text.toLowerCase().normalize('NFKC').replace(/[\u064b-\u065f\u0670]/gu, '')
    .match(/[\p{L}\p{N}]{3,}/gu) || []).filter(word => !stopWords.has(word)));
}

// Recover a few relevant original turns if a summary omitted a detail.
export function recallTurns(chat: Chat, through: number, query: string) {
  if (!through) return [];
  const terms = keywords(query);
  return Array.from({length:Math.min(through, chat.messages.length)}, (_, index) => {
    const user = chat.messages[index] || '', assistant = chat.responses?.[index]?.text || '';
    const score = [...keywords(user + ' ' + assistant)].filter(word => terms.has(word)).length;
    return {index, user, assistant, score};
  }).filter(turn => turn.score > 0).sort((a, b) => b.score - a.score || b.index - a.index).slice(0, 2)
    .map(turn => ({turn:turn.index + 1, user:clip(turn.user, 1000), assistant:clip(turn.assistant, 1500)}));
}

export function assertContextFits(messages: NousMessage[]) {
  let tokens = 256;
  for (const message of messages) {
    if (Array.isArray(message.content)) {
      for (const part of message.content) tokens += part.type === 'text' ? estimateText(part.text) : 2048;
    } else tokens += estimateText(message.content || '');
    if (message.tool_calls) tokens += estimateText(JSON.stringify(message.tool_calls));
  }
  if (tokens > INPUT_BUDGET || messages.length > 190 || byteSize(JSON.stringify(messages)) > 11_500_000) throw new ContextLimitError();
}
