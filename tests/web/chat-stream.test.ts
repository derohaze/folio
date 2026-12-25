import { describe, expect, test } from 'bun:test';
import { splitStreamText, streamDurationTicks, visibleStreamText } from '../../src/chat/streamText';

describe('chat streaming', () => {
  test('keeps Arabic words, English words and emoji intact', () => {
    const text = 'أهلًا Hello 👩🏽‍💻، كيف الحال؟';
    const parts = splitStreamText(text);
    expect(parts.join('')).toBe(text);
    expect(visibleStreamText(parts, 1)).toBe('أهلًا');
    expect(visibleStreamText(parts, 3)).toBe('أهلًا Hello 👩🏽‍💻،');
    expect(visibleStreamText(parts, streamDurationTicks(parts))).toBe(text);
  });

  test('preserves paragraph breaks and handles stopped streams', () => {
    const text = 'First line\n\nفقرة ثانية';
    const parts = splitStreamText(text);
    expect(parts.join('')).toBe(text);
    expect(visibleStreamText(parts, -1)).toBe('');
    expect(visibleStreamText(parts, 3)).toBe('First line\n\nفقرة');
  });

  test('limits the duration for long responses', () => {
    const parts = splitStreamText('كلمة '.repeat(500));
    expect(streamDurationTicks(parts)).toBeLessThanOrEqual(120);
    expect(visibleStreamText(parts, streamDurationTicks(parts))).toBe(parts.join('').trimEnd());
  });
});
