import { describe, expect, test } from 'bun:test';
import { assertContextFits, compactContext, ContextLimitError, recallTurns, validCheckpoint } from '../../src/chat/contextCompaction';
import { explicitMemory, relevantMemories, validMemory } from '../../src/chat/agentMemory';
import type { Chat, ChatContext } from '../../src/chat/chatStore';

function conversation(count: number): Chat {
  return {id:'test-chat', title:'Test', updatedAt:1,
    messages:Array.from({length:count}, (_, i) => 'User topic ' + i + ' ' + 'a'.repeat(1000)),
    responses:Object.fromEntries(Array.from({length:count}, (_, i) => [i, {text:'Answer ' + i + ' ' + 'b'.repeat(1000), provider:'nous'}]))};
}

describe('context compaction', () => {
  test('keeps recent turns, checkpoints repeatedly, and recovers old details', async () => {
    const chat = conversation(100), checkpoints: ChatContext[] = [], states: boolean[] = [];
    const context = await compactContext({chat, index:100, currentText:'continue', hasImage:false, signal:new AbortController().signal,
      summarize:async () => 'Decision about the project', onCheckpoint:c => checkpoints.push(c), onCompacting:s => states.push(s)});
    expect(context?.through).toBeGreaterThan(0);
    expect(context!.through).toBeLessThan(100);
    expect(checkpoints.length).toBeGreaterThan(1);
    expect(states).toEqual([true, false]);
    expect(validCheckpoint(context, 100)).toBe(true);
    expect(validCheckpoint(context, 0)).toBe(false);
    expect(recallTurns({...chat, messages:['Project Zephyr decision', ...chat.messages.slice(1)]}, 10, 'Zephyr')).toHaveLength(1);
    expect(chat.messages).toHaveLength(100);
  });

  test('falls back locally on provider failure and stops on cancellation', async () => {
    const chat = conversation(90);
    const options = {chat, index:90, currentText:'continue', hasImage:false, signal:new AbortController().signal,
      summarize:async () => { throw Error('offline'); }, onCheckpoint:() => {}, onCompacting:() => {}};
    const context = await compactContext(options);
    expect(context?.source).toBe('local');
    const controller = new AbortController(); controller.abort();
    await expect(compactContext({...options, signal:controller.signal})).rejects.toThrow();
  });

  test('rejects oversized input and checks every outgoing tool round', async () => {
    await expect(compactContext({chat:conversation(1), index:1, currentText:'x'.repeat(100_000), hasImage:false,
      signal:new AbortController().signal, summarize:async () => '', onCheckpoint:() => {}, onCompacting:() => {}})).rejects.toThrow(ContextLimitError);
    expect(() => assertContextFits([{role:'tool', content:'x'.repeat(100_000)}])).toThrow(ContextLimitError);
    expect(() => assertContextFits([{role:'user', content:'hello'}])).not.toThrow();
  });
});

describe('explicit agent memory', () => {
  test('only saves explicit non-secret notes and recalls relevant ones', () => {
    expect(explicitMemory('افتكر إن اسمي أحمد')).toBe('اسمي أحمد');
    expect(explicitMemory('Remember that I prefer concise answers')).toBe('I prefer concise answers');
    expect(explicitMemory('Remember that my API key is nous-sk-abcdefghijklmnop')).toBeUndefined();
    expect(validMemory('password is 123')).toBe(false);
    const notes = [{id:'a', text:'I prefer concise answers', createdAt:1}, {id:'b', text:'My favorite color is blue', createdAt:2}];
    expect(relevantMemories(notes, 'Give concise answers').map(n => n.id)).toEqual(['a']);
  });
});
