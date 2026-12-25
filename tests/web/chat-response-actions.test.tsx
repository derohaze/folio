import React from 'react';
import { describe, expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { ChatResponseActions } from '../../src/chat/ChatResponseActions';

describe('chat response actions', () => {
  test('shows only copy and regenerate for a completed response', () => {
    const html = renderToStaticMarkup(<ChatResponseActions text="Hello" t={key => key} onRegenerate={() => {}}/>);
    expect((html.match(/<button /g) || []).length).toBe(2);
    expect(html).toContain('aria-label="Copy"');
    expect(html).toContain('aria-label="Regenerate"');
  });
  test('allows retry when no response text was returned', () => {
    const html = renderToStaticMarkup(<ChatResponseActions text="" t={key => key} onRegenerate={() => {}}/>);
    expect((html.match(/<button /g) || []).length).toBe(1);
    expect(html).toContain('aria-label="Regenerate"');
  });
});
