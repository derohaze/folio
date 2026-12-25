import { afterEach, describe, expect, test } from 'bun:test';
import { NousStreamDecoder, type NousChunk } from '../../src/chat/nousStream';
import { runNous } from '../../src/chat/nousClient';
import { nousFailure, nousFailureMessage } from '../../src/chat/nousFailure';

const originalFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = originalFetch; });
const event = (delta: object, finish_reason: string | null = null) =>
  'data: ' + JSON.stringify({error:null, choices:[{delta, finish_reason}]}) + '\r\n\r\n';
const messages = [{role:'user' as const, content:'hey bro'}];

describe('Nous streams', () => {
  test('accepts a terminal reason without DONE and handles split lines', () => {
    const chunks: NousChunk[] = [];
    const decoder = new NousStreamDecoder(chunk => chunks.push(chunk));
    const data = event({content:'Hello مرحبًا'}, 'stop');
    for (let i = 0; i < data.length; i += 3) decoder.push(data.slice(i, i + 3));
    decoder.finish();
    expect(chunks[0].content).toBe('Hello مرحبًا');
    expect(decoder.complete).toBe(true);
  });

  test('rejects a truncated stream and real provider errors', () => {
    const decoder = new NousStreamDecoder(() => {});
    decoder.push(event({content:'partial'}));
    expect(() => decoder.finish()).toThrow('ended before completion');
    expect(() => new NousStreamDecoder(() => {}).push('data: {"error":{"message":"failed"}}\n')).toThrow('stream error');
  });

  test('retries a transient failure before output, then returns the English answer', async () => {
    let calls = 0;
    globalThis.fetch = (async () => ++calls === 1 ? new Response(null, {status:429}) :
      new Response(event({content:'Hey!'}, 'stop'))) as typeof fetch;
    const result = await runNous(messages, new AbortController().signal, () => {});
    expect(calls).toBe(2);
    expect(result.text).toBe('Hey!');
  });

  test('does not replay a partially delivered response', async () => {
    let calls = 0;
    globalThis.fetch = (async () => { calls++; return new Response(event({content:'Partial'})); }) as typeof fetch;
    await expect(runNous(messages, new AbortController().signal, () => {})).rejects.toThrow('ended before completion');
    expect(calls).toBe(1);
  });

  test('reports safe, actionable error categories', () => {
    expect(nousFailure('Nous request failed (HTTP 401)')).toBe('auth');
    expect(nousFailure(Error('Nous request failed (HTTP 429)'))).toBe('busy');
    expect(nousFailureMessage('interrupted')).toContain('interrupted');
  });
});
