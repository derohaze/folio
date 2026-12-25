import React, {useState} from 'react';
import { resolveWordTheme } from './wordTemplates';
import { wordIsRtl, type WordBlock, type WordDocument } from './wordTypes';
import './word.css';

function BlockView({ block }: { block: WordBlock }) {
  switch (block.type) {
    case 'title':
      return <h1 className="wd-doc-title">{block.text || '\u00a0'}</h1>;
    case 'heading': {
      const Tag = (block.level === 1 ? 'h2' : block.level === 2 ? 'h3' : 'h4') as 'h2' | 'h3' | 'h4';
      return <Tag className={'wd-h wd-h' + block.level}>{block.text || '\u00a0'}</Tag>;
    }
    case 'text':
      return <p className="wd-p">{block.text || '\u00a0'}</p>;
    case 'bullets':
      return <ul className="wd-list">{block.items.map((item, i) => <li key={i}>{item || '\u00a0'}</li>)}</ul>;
    case 'numbers':
      return <ol className="wd-list wd-list-numbered">{block.items.map((item, i) => <li key={i}>{item || '\u00a0'}</li>)}</ol>;
    case 'table':
      return <div className="wd-table-wrap"><table className="wd-table">
        <thead><tr>{block.headers.map((cell, i) => <th key={i}>{cell || '\u00a0'}</th>)}</tr></thead>
        <tbody>{block.rows.map((row, r) => <tr key={r}>{block.headers.map((_, c) => <td key={c}>{row[c] || '\u00a0'}</td>)}</tr>)}</tbody>
      </table></div>;
    case 'cards':
      return <div className="wd-cards">{block.items.map((item, i) =>
        <div className="wd-card" key={i}><span>{item.label || '\u00a0'}</span><strong>{item.value || '\u00a0'}</strong></div>)}</div>;
    case 'callout':
      return <aside className="wd-callout">{block.title && <strong>{block.title}</strong>}<p>{block.text || '\u00a0'}</p></aside>;
    case 'signature':
      return <div className="wd-signatures">{block.items.map((item, i) =>
        <div className="wd-sign" key={i}><span className="wd-sign-line"/><strong>{item.name || '\u00a0'}</strong><small>{item.role || '\u00a0'}</small></div>)}</div>;
    case 'image':
      return <figure className="wd-figure" style={{width: Math.max(10, Math.min(100, block.width ?? 100)) + '%'}}>
        {block.src ? <img src={block.src} alt={block.caption || ''} draggable={false}/> : <p className="wd-p">{block.caption || '\u00a0'}</p>}
        {block.caption && <figcaption>{block.caption}</figcaption>}
      </figure>;
    case 'page-break':
      return null;
  }
}

export function wordPages(doc: WordDocument): WordBlock[][] {
  const pages: WordBlock[][] = [[]];
  for (const block of doc.blocks) {
    if (block.type === 'page-break') { pages.push([]); continue; }
    pages[pages.length - 1].push(block);
  }
  if (pages.length > 1 && pages[pages.length - 1].length === 0) pages.pop();
  return pages;
}

export function WordCoverPreview({ doc }: { doc: WordDocument }) {
  return <section className="wd-page wd-cover">
    <div className="wd-cover-content">
      {doc.cover.author && <span className="wd-cover-kicker">{doc.cover.author}</span>}
      <h1>{doc.cover.title || '\u00a0'}</h1>
      {doc.cover.subtitle && <p>{doc.cover.subtitle}</p>}
      {doc.cover.date && <span className="wd-cover-date">{doc.cover.date}</span>}
    </div>
    {doc.header && <div className="wd-cover-footer">{doc.header}</div>}
  </section>;
}

export function WordPreview({ doc, thumbnail = false, onSelect, onEdit, selectedId }: {
  doc: WordDocument; thumbnail?: boolean; onSelect?:(block:WordBlock)=>void;
  onEdit?:(id:string,text:string)=>void; selectedId?:string;
}) {
  const [editing,setEditing]=useState<string|null>(null);
  const [draft,setDraft]=useState('');
  const { design, accent, font, coverStyle, headingStyle, tableStyle, cardStyle } = resolveWordTheme(doc);
  const rtl = wordIsRtl(doc);
  const pages = wordPages(doc);
  const coverOffset = doc.showCover ? 1 : 0;
  const style = {
    '--wd-accent': accent, '--wd-secondary': design.secondary, '--wd-ink': design.ink,
  } as React.CSSProperties;
  return <div className={'word-surface' + (rtl ? ' is-rtl' : '')} dir={rtl ? 'rtl' : 'ltr'} style={style}
    data-cover={coverStyle} data-heading={headingStyle} data-table={tableStyle} data-cards={cardStyle} data-font={font}>
    {doc.showCover && <WordCoverPreview doc={doc}/>}
    {pages.map((blocks, index) => <section className="wd-page wd-content" key={index}>
      {doc.header && <header className="wd-header"><span>{doc.header}</span><span>{doc.cover.title}</span></header>}
      <div className="wd-page-body">
        {blocks.length ? blocks.map(block => onSelect&&block.type!=='page-break'?
          <div key={block.id} className={'word-page-block'+(selectedId===block.id?' is-selected':'')}
            tabIndex={0} onClick={()=>onSelect(block)} onFocus={()=>onSelect(block)}
            onDoubleClick={()=>{if('text' in block){setEditing(block.id);setDraft(block.text);}}}
            onKeyDown={e=>{if(e.key==='Enter'&&e.target===e.currentTarget&&'text' in block){e.preventDefault();setEditing(block.id);setDraft(block.text);}}}>
            {editing===block.id&&'text' in block?<textarea autoFocus value={draft} dir="auto"
              onChange={e=>setDraft(e.target.value)} onBlur={()=>{setEditing(null);if(draft!==block.text)onEdit?.(block.id,draft);}}
              onKeyDown={e=>{if(e.key==='Escape'){setEditing(null);e.stopPropagation();}}}/>:<BlockView block={block}/>}
          </div>:<BlockView key={block.id} block={block}/>) : <p className="wd-p">&nbsp;</p>}
      </div>
      <footer className="wd-footer">
        <span>{doc.footer}</span>
        <span className="wd-page-no">{(thumbnail ? 0 : coverOffset) + index + 1}</span>
      </footer>
    </section>)}
  </div>;
}
