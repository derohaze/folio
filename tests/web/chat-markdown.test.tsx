import { describe, expect, test } from 'bun:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ChatMarkdown } from '../../src/chat/ChatMarkdown';
import { textDirection } from '../../src/chat/textDirection';
import { streamingMarkdown } from '../../src/chat/streamingMarkdown';

describe('chat direction and formatting', () => {
  test('chooses direction from the first letter and falls back for numbers', () => {
    expect(textDirection('123 مرحبًا Hello', 'ltr')).toBe('rtl');
    expect(textDirection('Hello مرحبًا', 'rtl')).toBe('ltr');
    expect(textDirection('564', 'rtl')).toBe('rtl');
  });

  test('renders Arabic lists with their own direction', () => {
    const html = renderToStaticMarkup(<ChatMarkdown text={'مقدمة\n\n- نقطة أولى\n- نقطة ثانية'} direction="rtl" streaming={false}/>);
    expect(html).toContain('<p dir="rtl">مقدمة</p>');
    expect(html).toContain('<li dir="rtl">');
    expect(html).toContain('<ul>');
  });

  test('does not render raw HTML or unsafe links', () => {
    const html = renderToStaticMarkup(<ChatMarkdown text={'<script>alert(1)</script>\n\n[click](javascript:alert(1))'} direction="ltr" streaming={false}/>);
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('href="javascript:');
  });

  test('renders mixed Arabic and English tables as a table', () => {
    const html = renderToStaticMarkup(<ChatMarkdown text={'| الخطوة | Value |\n| --- | --- |\n| أولى | 23 |'} direction="rtl" streaming={false}/>);
    expect(html).toContain('<table dir="rtl">');
    expect(html).toContain('<th dir="rtl" scope="col">الخطوة</th>');
    expect(html).toContain('<th dir="ltr" scope="col">Value</th>');
    expect(html).toContain('<td dir="rtl">23</td>');
  });

  test('renders heading levels, nested numbering and task lists', () => {
    const html = renderToStaticMarkup(<ChatMarkdown text={'# عنوان\n\n## Details\n\n3. First\n   1. Nested\n4. Second\n\n- [x] Done\n- [ ] Pending'} direction="rtl" streaming={false}/>);
    expect(html).toContain('<h1 dir="rtl">عنوان</h1>');
    expect(html).toContain('<h2 dir="ltr">Details</h2>');
    expect(html).toContain('<ol start="3">');
    expect((html.match(/<ol/g) || []).length).toBe(2);
    expect((html.match(/type="checkbox"/g) || []).length).toBe(2);
    expect(html).not.toContain('[x]');
  });

  test('renders Arabic notes and GitHub alerts without markers', () => {
    const html = renderToStaticMarkup(<ChatMarkdown text={'**ملاحظة:** احتفظ بالنسخة.\n\n> [!WARNING]\n> تحقّق أولًا.'} direction="rtl" streaming={false}/>);
    expect(html).toContain('chat-notice-note');
    expect(html).toContain('chat-notice-warning');
    expect(html).toContain('ملاحظة');
    expect(html).not.toContain('[!WARNING]');
    expect(html).not.toContain('**');
  });

  test('formats partial streams without exposing Markdown delimiters', () => {
    const render = (text: string) => renderToStaticMarkup(<ChatMarkdown text={text} direction="rtl" streaming/>);
    expect(render('**نص مهم')).toContain('<strong>نص مهم</strong>');
    expect(render('*نص مهم')).toContain('<em>نص مهم</em>');
    expect(render('[الرابط](https://exam')).toContain('الرابط');
    expect(render('[الرابط](https://exam')).not.toContain('https://exam');
    expect(render('| الاسم | القيمة |\n| --')).toContain('<table dir="rtl">');
    expect(streamingMarkdown('1.')).toBe('');
    expect(streamingMarkdown('\x60\x60\x60js\nconst x = "**";')).toBe('\x60\x60\x60js\nconst x = "**";');
  });

  test('keeps table alignment and decodes entities as text', () => {
    const html = renderToStaticMarkup(<ChatMarkdown text={'| A | B |\n| :--- | :---: |\n| &amp; | 2 |'} direction="ltr" streaming={false}/>);
    expect(html).toContain('text-align:center');
    expect(html).toContain('&amp;');
    expect(html).not.toContain('&amp;amp;');
  });
});
