import {useAgentSelection} from '../agent/selection';
import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown, ArrowUp, Check, Heading1, Heading2, ImagePlus, LayoutTemplate, List, ListOrdered, MessageSquareQuote,
  Minus, Palette, Pencil, Pilcrow, Plus, Table, Trash2, X,
} from 'lucide-react';
import { readImageFile } from '../editor/imageTools';
import { Modal } from '../ui/Modal';
import { Switch } from '../ui/Switch';
import { SelectField } from '../ui/SelectField';
import { useI18n } from '../i18n';
import { blankWordDocument, resolveWordTheme, wordDesigns, wordTemplate } from './wordTemplates';
import {
  newWordBlock, wordBlockLabel, type WordBlock, type WordBlockType, type WordCardStyle, type WordCoverStyle, type WordDocument,
  type WordFont, type WordHeadingLevel, type WordHeadingStyle, type WordTableStyle,
} from './wordTypes';

type ComponentDef = { key: string; type: WordBlockType; label: string; Icon: typeof Heading1; level?: WordHeadingLevel };
const componentDefs: ComponentDef[] = [
  { key: 'title', type: 'title', label: 'Document title', Icon: Heading1 },
  { key: 'h1', type: 'heading', label: 'Section heading', Icon: Heading2, level: 1 },
  { key: 'h2', type: 'heading', label: 'Subheading', Icon: Heading2, level: 2 },
  { key: 'text', type: 'text', label: 'Paragraph', Icon: Pilcrow },
  { key: 'bullets', type: 'bullets', label: 'Bullet list', Icon: List },
  { key: 'numbers', type: 'numbers', label: 'Numbered list', Icon: ListOrdered },
  { key: 'table', type: 'table', label: 'Table', Icon: Table },
  { key: 'cards', type: 'cards', label: 'Info cards', Icon: LayoutTemplate },
  { key: 'callout', type: 'callout', label: 'Callout', Icon: MessageSquareQuote },
  { key: 'signature', type: 'signature', label: 'Signatures', Icon: Pencil },
  { key: 'image', type: 'image', label: 'Image', Icon: ImagePlus },
  { key: 'page-break', type: 'page-break', label: 'Page break', Icon: Minus },
];

function blockIcon(block: WordBlock) {
  const def = componentDefs.find(item => item.type === block.type && (block.type !== 'heading' || item.level === block.level))
    || componentDefs.find(item => item.type === block.type);
  return def?.Icon || Pilcrow;
}

function AutoTextarea({ value, onChange, placeholder, className = '', autoFocus = false }: {
  value: string; onChange: (value: string) => void; placeholder?: string; className?: string; autoFocus?: boolean;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.max(36, el.scrollHeight) + 'px';
  }, [value]);
  return <textarea ref={ref} rows={1} className={'wb-textarea ' + className} value={value} dir="auto" placeholder={placeholder}
    autoFocus={autoFocus} onChange={e => onChange(e.target.value)}/>;
}

const coverStyleLabels: Record<WordCoverStyle, string> = {
  wave: 'Wave cover', blocks: 'Blocks cover', frame: 'Frame cover', band: 'Band cover', sidebar: 'Sidebar cover',
  minimal: 'Minimal cover', editorial: 'Split editorial', poster: 'Diagonal poster', swiss: 'Swiss grid', obsidian: 'Neon midnight',
};
const headingStyleLabels: Record<WordHeadingStyle, string> = {
  band: 'Band heading', rule: 'Rule heading', marker: 'Marker heading', number: 'Numbered heading', block: 'Block heading',
};
const tableStyleLabels: Record<WordTableStyle, string> = {
  solid: 'Solid table', soft: 'Soft table', minimal: 'Minimal table', boxed: 'Boxed table',
};
const cardStyleLabels: Record<WordCardStyle, string> = {
  tint: 'Tinted cards', solid: 'Filled cards', outline: 'Outlined cards', dark: 'Dark cards',
};

function DesignPanel({ doc, onChange, onClose }: { doc: WordDocument; onChange: (doc: WordDocument) => void; onClose: () => void }) {
  const { t } = useI18n();
  const theme = resolveWordTheme(doc);
  const set = (patch: Partial<WordDocument>) => onChange({ ...doc, ...patch });
  const setCover = (key: 'title' | 'subtitle' | 'author' | 'date', value: string) => onChange({ ...doc, cover: { ...doc.cover, [key]: value } });
  const designOptions = wordDesigns.map(design => ({value: design.id, label: t(design.label) + ' — ' + t(design.description)}));
  const fontOptions = [{value: 'default', label: t('Template default')}, {value: 'sans', label: t('Sans serif')}, {value: 'serif', label: t('Serif')}];
  const coverOptions = (['wave', 'blocks', 'frame', 'band', 'sidebar', 'minimal', 'editorial', 'poster', 'swiss', 'obsidian'] as WordCoverStyle[]).map(style => ({value: style, label: t(coverStyleLabels[style])}));
  const headingOptions = (['band', 'rule', 'marker', 'number', 'block'] as WordHeadingStyle[]).map(style => ({value: style, label: t(headingStyleLabels[style])}));
  const tableOptions = (['solid', 'soft', 'minimal', 'boxed'] as WordTableStyle[]).map(style => ({value: style, label: t(tableStyleLabels[style])}));
  const cardOptions = (['tint', 'solid', 'outline', 'dark'] as WordCardStyle[]).map(style => ({value: style, label: t(cardStyleLabels[style])}));
  return <Modal title={t('Design settings')} onClose={onClose} className="template-dialog word-design-dialog">
    <p className="dialog-caption">{t('Choose a page design, colors and cover details.')}</p>
    <div className="field-label">{t('Page design')}
      <SelectField value={theme.design.id} options={designOptions} ariaLabel={t('Page design')} onChange={value => {
        const next = wordTemplate(value);
        const keepsCustomAccent = !!doc.accent && doc.accent.toLowerCase() !== theme.design.accent.toLowerCase();
        const keepsCustomFont = !!doc.font && doc.font !== theme.design.font;
        set({
          themeId: next.id, accent: keepsCustomAccent ? doc.accent : undefined, font: keepsCustomFont ? doc.font : undefined,
          coverStyle: undefined, headingStyle: undefined, tableStyle: undefined, cardStyle: undefined,
        });
      }}/>
    </div>
    <div className="xl-design-grid" style={{ marginTop: 10 }}>
      <label>{t('Accent color')}<input type="color" value={theme.accent} onChange={e => set({ accent: e.target.value })}/></label>
      <div className="select-field">{t('Typography')}
        <SelectField compact value={doc.font || 'default'} options={fontOptions} ariaLabel={t('Typography')}
          onChange={value => set({ font: value === 'default' ? undefined : value as WordFont })}/>
      </div>
      <div className="select-field">{t('Cover style')}
        <SelectField compact value={theme.coverStyle} options={coverOptions} ariaLabel={t('Cover style')}
          onChange={value => set({ coverStyle: value as WordCoverStyle })}/>
      </div>
      <div className="select-field">{t('Section style')}
        <SelectField compact value={theme.headingStyle} options={headingOptions} ariaLabel={t('Section style')}
          onChange={value => set({ headingStyle: value as WordHeadingStyle })}/>
      </div>
      <div className="select-field">{t('Table style')}
        <SelectField compact value={theme.tableStyle} options={tableOptions} ariaLabel={t('Table style')}
          onChange={value => set({ tableStyle: value as WordTableStyle })}/>
      </div>
      <div className="select-field">{t('Cards style')}
        <SelectField compact value={theme.cardStyle} options={cardOptions} ariaLabel={t('Cards style')}
          onChange={value => set({ cardStyle: value as WordCardStyle })}/>
      </div>
    </div>
    <div className="check-label"><span>{t('Show cover page')}</span><Switch checked={doc.showCover} onChange={showCover => set({ showCover })} label={t('Show cover page')}/></div>
    {doc.showCover && <div className="cover-fields" style={{ marginTop: 10 }}>
      <label>{t('Cover title')}<input value={doc.cover.title} dir="auto" onChange={e => setCover('title', e.target.value)}/></label>
      <label>{t('Cover subtitle')}<input value={doc.cover.subtitle} dir="auto" onChange={e => setCover('subtitle', e.target.value)}/></label>
      <label>{t('Author')}<input value={doc.cover.author} dir="auto" onChange={e => setCover('author', e.target.value)}/></label>
      <label>{t('Cover date')}<input value={doc.cover.date} dir="auto" onChange={e => setCover('date', e.target.value)}/></label>
    </div>}
    <div className="cover-fields" style={{ marginTop: 10 }}>
      <label>{t('Header text')}<input value={doc.header} dir="auto" onChange={e => set({ header: e.target.value })}/></label>
      <label>{t('Footer text')}<input value={doc.footer} dir="auto" onChange={e => set({ footer: e.target.value })}/></label>
    </div>
    <div className="dialog-actions"><button className="primary" onClick={onClose}><Check size={16}/> {t('Done')}</button></div>
  </Modal>;
}

export function WordEditor({ project, onChangeWord }: { project: { id:string; title: string; word?: WordDocument }; onChangeWord: (doc: WordDocument) => void }) {
  const { t } = useI18n();
  const doc: WordDocument = project.word || blankWordDocument(project.title);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [freshId, setFreshId] = useState<string | null>(null);
  const [designOpen, setDesignOpen] = useState(false);
  const imageInput = useRef<HTMLInputElement>(null);
  const imageAfter = useRef<string | null>(null);

  const set = (patch: Partial<WordDocument>) => onChangeWord({ ...doc, ...patch });
  const updateBlock = (id: string, change: (block: WordBlock) => WordBlock) =>
    set({ blocks: doc.blocks.map(block => block.id === id ? change(block) : block) });

  function addBlock(def: ComponentDef) {
    if (def.type === 'image') { imageAfter.current = selectedId; imageInput.current?.click(); return; }
    const created = newWordBlock(def.type);
    if (created.type === 'heading' && def.level) created.level = def.level;
    if (created.type === 'heading' && def.level === 2) created.text = t('Subheading');
    const index = selectedId ? doc.blocks.findIndex(block => block.id === selectedId) : -1;
    const blocks = [...doc.blocks];
    blocks.splice(index >= 0 ? index + 1 : blocks.length, 0, created);
    set({ blocks });
    setSelectedId(created.id);
    setFreshId(created.id);
  }
  async function addImageFile(file?: File) {
    const afterId = imageAfter.current;
    imageAfter.current = null;
    if (!file) return;
    try {
      const picked = await readImageFile(file, 900);
      const created = newWordBlock('image');
      if (created.type !== 'image') return;
      created.src = picked.src;
      created.pixelWidth = picked.width;
      created.pixelHeight = picked.height;
      created.width = 100;
      const index = afterId ? doc.blocks.findIndex(block => block.id === afterId) : -1;
      const blocks = [...doc.blocks];
      blocks.splice(index >= 0 ? index + 1 : blocks.length, 0, created);
      onChangeWord({ ...doc, blocks });
      setSelectedId(created.id);
      setFreshId(created.id);
    } catch { /* Unsupported or unreadable image. */ }
  }
  function moveBlock(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= doc.blocks.length) return;
    const blocks = [...doc.blocks];
    [blocks[index], blocks[target]] = [blocks[target], blocks[index]];
    set({ blocks });
  }
  function removeBlock(id: string) {
    const index = doc.blocks.findIndex(block => block.id === id);
    const blocks = doc.blocks.filter(block => block.id !== id);
    set({ blocks });
    if (selectedId === id) setSelectedId(blocks[Math.min(index, blocks.length - 1)]?.id || null);
  }

  const placeholderText = t('Write text…');
  function renderBody(block: WordBlock) {
    const change = (patch: Partial<WordBlock>) => updateBlock(block.id, current => ({ ...current, ...patch } as WordBlock));
    const fresh = freshId === block.id;
    switch (block.type) {
      case 'title':
        return <input className="wb-input wb-title-input" value={block.text} dir="auto" placeholder={t('Document title')} autoFocus={fresh}
          onChange={e => change({ text: e.target.value })}/>;
      case 'heading':
        return <input className={'wb-input ' + (block.level === 1 ? 'wb-h1-input' : '')} value={block.text} dir="auto"
          placeholder={t(block.level === 1 ? 'Section heading' : block.level === 2 ? 'Subheading' : 'Heading 3')} autoFocus={fresh}
          onChange={e => change({ text: e.target.value })}/>;
      case 'text':
        return <AutoTextarea value={block.text} onChange={text => change({ text })} placeholder={placeholderText} autoFocus={fresh}/>;
      case 'bullets':
      case 'numbers':
        return <>
          {block.items.map((item, i) => <div className="wb-list-row" key={i}>
            <span className="wb-list-mark">{block.type === 'numbers' ? `${i + 1}.` : '•'}</span>
            <input className="wb-input" value={item} dir="auto" placeholder={t('Write an item…')} autoFocus={fresh && i === block.items.length - 1}
              onChange={e => { const items = [...block.items]; items[i] = e.target.value; change({ items }); }}/>
            <button className="wb-remove" data-tip={t('Remove item')} aria-label={t('Remove item')}
              onClick={() => change({ items: block.items.filter((_, index) => index !== i) })}><X size={14}/></button>
          </div>)}
          <button className="wb-add" onClick={() => change({ items: [...block.items, ''] })}><Plus size={13}/> {t('Add item')}</button>
        </>;
      case 'table': {
        const columns = block.headers.length;
        const setHeader = (c: number, value: string) => { const headers = [...block.headers]; headers[c] = value; change({ headers }); };
        const setCell = (r: number, c: number, value: string) => change({ rows: block.rows.map((row, r2) => r2 === r ? block.headers.map((_, c2) => c2 === c ? value : (row[c2] || '')) : row) });
        const addRow = () => change({ rows: [...block.rows, Array.from({ length: columns }, () => '')] });
        const removeRow = (r: number) => change({ rows: block.rows.filter((_, index) => index !== r) });
        const addColumn = () => change({ headers: [...block.headers, t('New column')], rows: block.rows.map(row => [...row, '']) });
        const removeColumn = () => {
          if (columns <= 1) return;
          change({ headers: block.headers.slice(0, -1), rows: block.rows.map(row => row.slice(0, -1)) });
        };
        return <>
          <div className="wb-table-scroll">
            <div className="wb-table-grid" style={{ gridTemplateColumns: `repeat(${columns}, minmax(86px, 1fr)) 26px` }}>
              {block.headers.map((header, c) => <input key={'h' + c} className="wb-input wb-th" value={header} dir="auto" placeholder={t('Column header')}
                autoFocus={fresh && c === 0} onChange={e => setHeader(c, e.target.value)}/>)}
              <span/>
              {block.rows.map((row, r) => <React.Fragment key={'r' + r}>
                {block.headers.map((_, c) => <input key={c} className="wb-input" value={row[c] || ''} dir="auto" placeholder="—"
                  onChange={e => setCell(r, c, e.target.value)}/>)}
                <button className="wb-row-remove" data-tip={t('Remove row')} aria-label={t('Remove row')} onClick={() => removeRow(r)}><X size={13}/></button>
              </React.Fragment>)}
            </div>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <button className="wb-add" onClick={addRow}><Plus size={13}/> {t('Add row')}</button>
            <button className="wb-add" onClick={addColumn}><Plus size={13}/> {t('Add column')}</button>
            <button className="wb-add" onClick={removeColumn} disabled={columns <= 1}><Minus size={13}/> {t('Remove column')}</button>
          </div>
        </>;
      }
      case 'cards':
        return <>
          {block.items.map((item, i) => <div className="wb-pair-row" key={i}>
            <input className="wb-input" value={item.label} dir="auto" placeholder={t('Label')} autoFocus={fresh && i === block.items.length - 1}
              onChange={e => { const items = [...block.items]; items[i] = { ...items[i], label: e.target.value }; change({ items }); }}/>
            <input className="wb-input" value={item.value} dir="auto" placeholder={t('Value')}
              onChange={e => { const items = [...block.items]; items[i] = { ...items[i], value: e.target.value }; change({ items }); }}/>
            <button className="wb-remove" data-tip={t('Remove item')} aria-label={t('Remove item')} onClick={() => change({ items: block.items.filter((_, index) => index !== i) })}><X size={14}/></button>
          </div>)}
          <button className="wb-add" onClick={() => change({ items: [...block.items, { label: t('Label'), value: '' }] })}><Plus size={13}/> {t('Add card')}</button>
        </>;
      case 'callout':
        return <>
          <input className="wb-input" value={block.title} dir="auto" placeholder={t('Title')} autoFocus={fresh} onChange={e => change({ title: e.target.value })}/>
          <AutoTextarea value={block.text} onChange={text => change({ text })} placeholder={placeholderText}/>
        </>;
      case 'signature':
        return <>
          {block.items.map((item, i) => <div className="wb-pair-row" key={i}>
            <input className="wb-input" value={item.name} dir="auto" placeholder={t('Name')} autoFocus={fresh && i === block.items.length - 1}
              onChange={e => { const items = [...block.items]; items[i] = { ...items[i], name: e.target.value }; change({ items }); }}/>
            <input className="wb-input" value={item.role} dir="auto" placeholder={t('Role')}
              onChange={e => { const items = [...block.items]; items[i] = { ...items[i], role: e.target.value }; change({ items }); }}/>
            <button className="wb-remove" data-tip={t('Remove item')} aria-label={t('Remove item')} onClick={() => change({ items: block.items.filter((_, index) => index !== i) })}><X size={14}/></button>
          </div>)}
          <button className="wb-add" onClick={() => change({ items: [...block.items, { name: '', role: '' }] })}><Plus size={13}/> {t('Add signature')}</button>
        </>;
      case 'image': {
        const replace = async (file?: File) => {
          if (!file) return;
          try { const picked = await readImageFile(file, 900); change({ src: picked.src, pixelWidth: picked.width, pixelHeight: picked.height }); }
          catch { /* Unsupported or unreadable image. */ }
        };
        return <div className="wb-image">
          {block.src ? <img src={block.src} alt={block.caption || ''} style={{width: Math.max(10, Math.min(100, block.width ?? 100)) + '%'}}/>
            : <p className="wb-placeholder">{t('Image')}</p>}
          <div className="wb-image-fields">
            <input className="wb-input" value={block.caption || ''} dir="auto" placeholder={t('Image caption')}
              onChange={e => change({ caption: e.target.value })}/>
            <label className="wb-image-width">{t('Image width')}
              <input type="number" min={10} max={100} step={5} value={block.width ?? 100}
                onChange={e => change({ width: Math.max(10, Math.min(100, Number(e.target.value) || 100)) })}/>%
            </label>
            <label className="wb-add wb-image-replace">{t('Replace image')}
              <input type="file" accept="image/png,image/jpeg,image/webp" hidden
                onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; void replace(file); }}/>
            </label>
          </div>
        </div>;
      }
      case 'page-break':
        return <p className="wb-placeholder">{t('A page break starts the next block on a new page.')}</p>;
    }
  }

  const target=doc.blocks.find(b=>b.id===selectedId);
  const setSelection=useAgentSelection(s=>s.setSelection);
  useEffect(()=>{
    setSelection(target&&'text' in target?{projectId:project.id,label:'Word',blockId:target.id,text:target.text}:null);
    return ()=>setSelection(null);
  },[project.id,target,setSelection]);
  return <div className="word-editor">
    <input ref={imageInput} type="file" accept="image/png,image/jpeg,image/webp" style={{display:'none'}}
      onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; void addImageFile(file); }}/>
    <div className="toolbar word-toolbar" dir="ltr">
      <div className="word-toolbar-group">
        <button className="word-tool-btn" onClick={() => setDesignOpen(true)}><Palette size={14}/> {t('Design')}</button>
      </div>
      <span className="word-toolbar-note">{doc.blocks.length.toLocaleString()} {t(doc.blocks.length === 1 ? 'component' : 'components')}</span>
    </div>
    <div className="word-layout">
      <aside className="word-palette" aria-label={t('Components')}>
        <div className="word-palette-title"><Palette size={15}/><strong>{t('Components')}</strong></div>
        <p>{t('Click a component to add it after the selected block.')}</p>
        <div className="word-tiles">
          {componentDefs.map(def => <button key={def.key} className="word-tile" onClick={() => addBlock(def)} data-tip={t(def.label)}>
            <def.Icon size={16}/><span>{t(def.label)}</span>
          </button>)}
        </div>
      </aside>
      <div className="word-blocks">
        {doc.blocks.map((block, index) => {
          const Icon = blockIcon(block);
          const selected = selectedId === block.id;
          return <section key={block.id} className={'wb-card ' + (selected ? 'selected' : '')} onClick={() => { if (!selected) setSelectedId(block.id); }}>
            <header className="wb-head">
              <span className="wb-type"><Icon size={15}/> {t(wordBlockLabel(block))}</span>
              <div className="wb-actions">
                <button disabled={index === 0} data-tip={t('Move up')} aria-label={t('Move up')} onClick={e => { e.stopPropagation(); moveBlock(index, -1); }}><ArrowUp size={15}/></button>
                <button disabled={index === doc.blocks.length - 1} data-tip={t('Move down')} aria-label={t('Move down')} onClick={e => { e.stopPropagation(); moveBlock(index, 1); }}><ArrowDown size={15}/></button>
                <button className="wb-danger" data-tip={t('Remove block')} aria-label={t('Remove block')} onClick={e => { e.stopPropagation(); removeBlock(block.id); }}><Trash2 size={15}/></button>
              </div>
            </header>
            <div className="wb-body">{renderBody(block)}</div>
          </section>;
        })}
        {!doc.blocks.length && <p className="wb-placeholder">{t('Add a component from the palette to start.')}</p>}
      </div>
    </div>
    {designOpen && <DesignPanel doc={doc} onChange={onChangeWord} onClose={() => setDesignOpen(false)}/>}
  </div>;
}
