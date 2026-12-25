import { memoryRepository, type AgentMemory } from './memoryRepository';

const sensitive = /(?:password|passphrase|api[ _-]?key|secret|access[ _-]?token|كلمة\s*المرور|مفتاح\s*(?:الـ\s*)?(?:api|الواجهة)|رمز\s*(?:الدخول|التحقق))|(?:sk|nous-sk)-[a-z0-9_-]{12,}/iu;
export function validMemory(text: string) {
  return !!text.trim() && Array.from(text.trim()).length <= 500 && !sensitive.test(text);
}
export function explicitMemory(text: string): string | undefined {
  const match = text.trim().match(/^(?:remember(?:\s+that)?|save\s+to\s+memory|افتكر(?:\s+إن|\s+ان)?|تذكر(?:\s+أن|\s+ان)?|احفظ\s+في\s+الذاكرة)\s*[:،,]?\s+(.+)$/iu);
  const note = match?.[1]?.trim();
  return note && validMemory(note) ? note : undefined;
}
function words(text: string) {
  return new Set(text.toLowerCase().normalize('NFKC').replace(/[\u064b-\u065f\u0670]/gu, '')
    .match(/[\p{L}\p{N}]{3,}/gu) || []);
}
export function relevantMemories(notes: AgentMemory[], query: string): AgentMemory[] {
  if (/what do you remember|show (?:my )?memory|ماذا تتذكر|فاكر عني|افتكر عني|اعرض الذاكرة/iu.test(query))
    return notes.filter(note => validMemory(note.text)).sort((a, b) => b.createdAt - a.createdAt).slice(0, 4);
  const queryWords = words(query);
  return notes.map(note => ({note, score:[...words(note.text)].filter(word => queryWords.has(word)).length}))
    .filter(item => item.score > 0 && validMemory(item.note.text))
    .sort((a, b) => b.score - a.score || b.note.createdAt - a.note.createdAt).slice(0, 4).map(item => item.note);
}
export async function saveAgentMemory(text: string): Promise<AgentMemory> {
  if (!validMemory(text)) throw Error('Invalid memory');
  const note = {id:crypto.randomUUID(), text:text.trim(), createdAt:Date.now()};
  await memoryRepository.save('memories', note);
  return note;
}
