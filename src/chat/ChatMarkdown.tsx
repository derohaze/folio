import React from 'react';
import { marked, type Token, type Tokens } from 'marked';
import { AlertTriangle, Info, Lightbulb, ShieldAlert } from 'lucide-react';
import { textDirection, type TextDirection } from './textDirection';
import { streamingMarkdown } from './streamingMarkdown';

type NoticeKind = 'note' | 'tip' | 'important' | 'warning' | 'caution';
const notices: Record<NoticeKind, {en: string; ar: string; Icon: typeof Info}> = {
  note: {en:'Note', ar:'ملاحظة', Icon:Info},
  tip: {en:'Tip', ar:'نصيحة', Icon:Lightbulb},
  important: {en:'Important', ar:'مهم', Icon:Info},
  warning: {en:'Warning', ar:'تحذير', Icon:AlertTriangle},
  caution: {en:'Caution', ar:'تنبيه', Icon:ShieldAlert},
};
const noticeNames: Record<string, NoticeKind> = {
  note:'note', notes:'note', 'ملاحظة':'note', tip:'tip', 'نصيحة':'tip',
  important:'important', 'مهم':'important', warning:'warning', 'تحذير':'warning',
  caution:'caution', 'تنبيه':'caution',
};

function decodeText(text: string) {
  const named: Record<string, string> = {amp:'&', lt:'<', gt:'>', quot:'"', apos:"'", nbsp:'\u00a0'};
  return text.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (entity, name: string) => {
    if (name[0] !== '#') return named[name.toLowerCase()] ?? entity;
    const number = name[1]?.toLowerCase() === 'x' ? parseInt(name.slice(2), 16) : Number(name.slice(1));
    return number > 0 && number <= 0x10ffff && !(number >= 0xd800 && number <= 0xdfff) ? String.fromCodePoint(number) : entity;
  });
}

function Notice({kind, direction, label, children}: {kind: NoticeKind; direction: TextDirection; label?: string; children: React.ReactNode}) {
  const {en, ar, Icon} = notices[kind];
  return <aside className={'chat-notice chat-notice-' + kind} dir={direction} role="note">
    <div className="chat-notice-title"><Icon size={16} aria-hidden="true"/><span>{label ?? (direction === 'rtl' ? ar : en)}</span></div>
    <div className="chat-notice-content">{children}</div>
  </aside>;
}

function quotedText(text: string) {
  const quote = text.startsWith('«') ? {end: '»', dir: 'rtl' as const}
    : text.startsWith('“') ? {end: '”', dir: 'ltr' as const} : null;
  if (!quote) return text;
  const closed = text.endsWith(quote.end);
  return <span dir={quote.dir}>{text[0]}<bdi dir="auto">{text.slice(1, closed ? -1 : undefined)}</bdi>{closed ? quote.end : ''}</span>;
}

function safeLink(href: string): string | undefined {
  try {
    const url = new URL(href);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : undefined;
  } catch { return undefined; }
}

function inline(tokens: Token[]): React.ReactNode {
  return tokens.map((token, index) => {
    switch (token.type) {
      case 'strong': return <strong key={index}>{inline((token as Tokens.Strong).tokens)}</strong>;
      case 'em': return <em key={index}>{inline((token as Tokens.Em).tokens)}</em>;
      case 'del': return <del key={index}>{inline((token as Tokens.Del).tokens)}</del>;
      case 'codespan': return <code key={index} dir="ltr">{(token as Tokens.Codespan).text}</code>;
      case 'br': return <br key={index}/>;
      case 'link': {
        const link = token as Tokens.Link;
        const href = safeLink(link.href);
        return href ? <a key={index} href={href} target="_blank" rel="noreferrer">{inline(link.tokens)}</a>
          : <React.Fragment key={index}>{inline(link.tokens)}</React.Fragment>;
      }
      case 'image': {
        const image = token as Tokens.Image, href = safeLink(image.href);
        return href ? <a key={index} href={href} target="_blank" rel="noreferrer">{decodeText(image.text || 'Image')}</a>
          : <React.Fragment key={index}>{decodeText(image.text)}</React.Fragment>;
      }
      case 'html': return /^<br\s*\/?\s*>$/i.test(token.raw) ? <br key={index}/> : <React.Fragment key={index}>{token.raw}</React.Fragment>;
      case 'text': {
        const value = token as Tokens.Text;
        return <React.Fragment key={index}>{value.tokens ? inline(value.tokens) : quotedText(decodeText(value.text))}</React.Fragment>;
      }
      case 'escape': return <React.Fragment key={index}>{(token as Tokens.Escape).text}</React.Fragment>;
      default: return <React.Fragment key={index}>{token.raw}</React.Fragment>;
    }
  });
}

function blocks(tokens: Token[], fallback: TextDirection): React.ReactNode {
  return tokens.map((token, index) => {
    switch (token.type) {
      case 'space': return null;
      case 'checkbox': return null;
      case 'paragraph': {
        const p = token as Tokens.Paragraph;
        const notice = /^(?:\*\*|__)?(note|notes|tip|important|warning|caution|ملاحظة|نصيحة|مهم|تحذير|تنبيه)(?:[:：](?:\*\*|__)?|(?:\*\*|__)\s*[:：])\s*/iu.exec(p.text);
        if (notice) {
          const body = p.text.slice(notice[0].length);
          return <Notice key={index} kind={noticeNames[notice[1].toLowerCase()]} label={notice[1]} direction={textDirection(body, fallback)}>
            {body && <p dir={textDirection(body, fallback)}>{inline(marked.Lexer.lexInline(body))}</p>}
          </Notice>;
        }
        return <p key={index} dir={textDirection(p.text, fallback)}>{inline(p.tokens)}</p>;
      }
      case 'heading': {
        const h = token as Tokens.Heading;
        if (!h.text.trim()) return null;
        const Tag = ('h' + h.depth) as 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
        return <Tag key={index} dir={textDirection(h.text, fallback)}>{inline(h.tokens)}</Tag>;
      }
      case 'text': {
        const value = token as Tokens.Text;
        return <p key={index} dir={textDirection(value.text, fallback)}>{value.tokens ? inline(value.tokens) : quotedText(value.text)}</p>;
      }
      case 'list': {
        const list = token as Tokens.List;
        const items = list.items.map((item, i) => <li key={i} dir={textDirection(item.text, fallback)}
          className={item.task ? 'chat-task-item' : undefined}>
          {item.task ? <><input type="checkbox" checked={!!item.checked} readOnly disabled
            aria-label={textDirection(item.text, fallback) === 'rtl' ? (item.checked ? 'مكتمل' : 'غير مكتمل') : (item.checked ? 'Completed' : 'Not completed')}/>
            <div>{blocks(item.tokens, fallback)}</div></> : blocks(item.tokens, fallback)}
        </li>);
        return list.ordered ? <ol key={index} start={typeof list.start === 'number' ? list.start : 1}>{items}</ol> : <ul key={index}>{items}</ul>;
      }
      case 'table': {
        const table = token as Tokens.Table;
        const cell = (value: Tokens.TableCell, i: number, header: boolean) => {
          const Tag = header ? 'th' : 'td';
          const align = table.align[i];
          return <Tag key={i} dir={textDirection(value.text, fallback)} scope={header ? 'col' : undefined}
            style={align ? {textAlign:align} : undefined}>{inline(value.tokens)}</Tag>;
        };
        return <div key={index} className="chat-table-wrap" role="region" tabIndex={0}
          aria-label={fallback === 'rtl' ? 'جدول' : 'Table'}><table dir={fallback}>
          <thead><tr>{table.header.map((value, i) => cell(value, i, true))}</tr></thead>
          <tbody>{table.rows.map((row, r) => <tr key={r}>{row.map((value, i) => cell(value, i, false))}</tr>)}</tbody>
        </table></div>;
      }
      case 'blockquote': {
        const quote = token as Tokens.Blockquote;
        const alert = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\][ \t]*(?:\n|$)/i.exec(quote.text);
        if (alert) {
          const body = quote.text.slice(alert[0].length);
          const dir = textDirection(body, fallback);
          return <Notice key={index} kind={alert[1].toLowerCase() as NoticeKind} direction={dir}>
            {blocks(marked.lexer(body), dir)}
          </Notice>;
        }
        return <blockquote key={index}>{blocks(quote.tokens, fallback)}</blockquote>;
      }
      case 'code': return <pre key={index} dir="ltr"><code>{(token as Tokens.Code).text}</code></pre>;
      case 'hr': return <hr key={index}/>;
      default: return <p key={index} dir={textDirection(token.raw, fallback)}>{token.raw}</p>;
    }
  });
}

export const ChatMarkdown = React.memo(function ChatMarkdown({text, direction, streaming}: {
  text: string; direction: TextDirection; streaming: boolean;
}) {
  return <div className={'chat-response' + (streaming ? ' is-streaming' : '')}>
    {blocks(marked.lexer(streaming ? streamingMarkdown(text) : text), direction)}
  </div>;
});
