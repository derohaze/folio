import { describe, expect, test } from 'bun:test';
import { thinkingCollapseDelay, thinkingSeconds } from '../../src/chat/thinkingTiming';

describe('thinking visibility', () => {
  test('keeps a fast reasoning stream visible before collapsing', () => {
    expect(thinkingCollapseDelay(1000, 1100)).toBe(1700);
    expect(thinkingCollapseDelay(null, 1100)).toBe(1800);
  });

  test('allows a short transition after a longer stream', () => {
    expect(thinkingCollapseDelay(1000, 5000)).toBe(500);
  });

  test('counts only time since reasoning appeared and stops at the answer', () => {
    expect(thinkingSeconds(undefined, undefined, 10000)).toBeUndefined();
    expect(thinkingSeconds(10000, undefined, 12000)).toBe(2);
    expect(thinkingSeconds(10000, 13000, 20000)).toBe(3);
  });
});
