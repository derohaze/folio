import { describe, expect, test } from 'bun:test';
import { advanceStreamText } from '../../src/chat/streamPresenter';

describe('stream presentation', () => {
  test('advances without splitting Arabic graphemes or emoji', () => {
    const target = 'أهلًا 👩🏽‍💻 Hello\nمرحبا';
    let visible = '';
    for (let i = 0; i < 200 && visible !== target; i++) {
      const next = advanceStreamText(visible, target, 16);
      expect(next.startsWith(visible)).toBe(true);
      expect(target.startsWith(next)).toBe(true);
      expect(next.endsWith('\ud83d')).toBe(false);
      visible = next;
    }
    expect(visible).toBe(target);
  });

  test('catches up with a burst and preserves whitespace', () => {
    const target = 'سطر أول\n\nSecond line 👋\n'.repeat(500);
    let visible = '';
    for (let i = 0; i < 1000 && visible !== target; i++) visible = advanceStreamText(visible, target, 16);
    expect(visible).toBe(target);
    expect(advanceStreamText('old', 'replacement', 16)).toBe('replacement');
  });

  test('paces a burst instead of displaying the whole response in one frame', () => {
    const target = 'a'.repeat(5000);
    const first = advanceStreamText('', target, 16);
    expect(first.length).toBeGreaterThan(0);
    expect(first.length).toBeLessThanOrEqual(40);
    expect(advanceStreamText(first, target, 16).startsWith(first)).toBe(true);
  });
});
