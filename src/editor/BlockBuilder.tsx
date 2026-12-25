import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { EditorContent, type Editor } from '@tiptap/react';
import { NodeSelection, Selection } from '@tiptap/pm/state';
import { AlignCenter, AlignJustify, AlignLeft, AlignRight, ArrowDown, ArrowUp, GripVertical,
  Heading1, Heading2, ImagePlus, List, MessageSquareQuote, Minus, Palette, Pilcrow, Settings2, Table, Trash2 } from 'lucide-react';
import { useI18n } from '../i18n';
import { ColorPicker } from './ColorPicker';
import { normalizePdfStyle, type PdfBlockStyle } from './pdfBlockStyle';
import { insertPdfBlock, insertPdfImage, movePdfBlock, PDF_BLOCK_MIME, positionAfterSelection, selectedBlockPosition,
  type PdfBlockDrag, type PdfBlockId } from './pdfBlocks';
import { readImageFile } from './imageTools';

const components = [
  {id:'title', label:'Title', Icon:Heading1},
  {id:'heading', label:'Section heading', Icon:Heading2},
  {id:'text', label:'Text block', Icon:Pilcrow},
  {id:'table', label:'Table', Icon:Table},
  {id:'list', label:'Bullet list', Icon:List},
  {id:'quote', label:'Quote', Icon:MessageSquareQuote},
  {id:'break', label:'Page break', Icon:Minus},
  {id:'image', label:'Image', Icon:ImagePlus},
] as const;
type Block = {pos: number; end: number; top: number; bottom: number; name: string};
function blockName(name: string, level?: number) {
  if (name === 'heading') return level === 1 ? 'Title' : 'Section heading';
  return ({paragraph:'Text block', table:'Table', bulletList:'Bullet list', orderedList:'Numbered list',
    blockquote:'Quote', horizontalRule:'Page break', pdfImage:'Image'} as Record<string,string>)[name] || 'Text block';
}
function selectAt(editor: Editor, pos: number) {
  const {doc} = editor.state;
  const node = doc.nodeAt(pos);
  if (!node) return;
  const selection = node.isAtom ? NodeSelection.create(doc, pos) : Selection.near(doc.resolve(pos + 1));
  editor.view.dispatch(editor.state.tr.setSelection(selection).scrollIntoView());
}
function NumberField({label, value, min, max, onChange}: {
  label: string; value?: number; min: number; max: number; onChange: (n?: number) => void;
}) {
  const [draft, setDraft] = useState(value?.toString() || '');
  useEffect(() => { setDraft(value?.toString() || ''); }, [value]);
  function commit() {
    if (!draft) { onChange(undefined); return; }
    const n = Math.max(min, Math.min(max, Math.round(Number(draft))));
    if (Number.isFinite(n)) { setDraft(String(n)); onChange(n); }
    else setDraft(value?.toString() || '');
  }
  return <label>{label}<input type="number" min={min} max={max} value={draft} placeholder="—"
    onChange={e => setDraft(e.target.value)} onBlur={commit}
    onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}/></label>;
}
function PickerPopover({anchor, children, onClose}: {
  anchor: HTMLButtonElement | null; children: React.ReactNode; onClose: () => void;
}) {
  const popup = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!anchor || !popup.current) return;
    const element = popup.current;
    function position() {
      if (!anchor) return;
      const rect = anchor.getBoundingClientRect(), width = Math.min(220, window.innerWidth - 16);
      const height = element.offsetHeight;
      const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
      const below = rect.bottom + 5;
      const top = below + height <= window.innerHeight - 8 ? below
        : Math.max(8, Math.min(rect.top - height - 5, window.innerHeight - height - 8));
      Object.assign(element.style, {left: left + 'px', top: top + 'px', width: width + 'px'});
    }
    function outside(e: PointerEvent) {
      if (e.target instanceof Node && !element.contains(e.target) && !anchor?.contains(e.target)) onClose();
    }
    position();
    const observer = new ResizeObserver(position);
    observer.observe(element);
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, true);
    document.addEventListener('pointerdown', outside);
    return () => {
      observer.disconnect(); window.removeEventListener('resize', position);
      window.removeEventListener('scroll', position, true); document.removeEventListener('pointerdown', outside);
    };
  }, [anchor, onClose]);
  return createPortal(<div ref={popup} className="picker-popover" dir="ltr"
    onKeyDown={e => { if (e.key === 'Escape') { onClose(); anchor?.focus(); } }}>
    {children}
  </div>, document.body);
}

type BlockMenuState = {pos: number; anchor: HTMLButtonElement};
function BlockMenu({menu, name, canMoveUp, canMoveDown, onMove, onRemove, onClose}: {
  menu: BlockMenuState; name: string; canMoveUp: boolean; canMoveDown: boolean;
  onMove: (direction: -1|1) => void; onRemove: () => void; onClose: () => void;
}) {
  const {t, dir} = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    function position() {
      if (!el) return;
      const rect = menu.anchor.getBoundingClientRect();
      el.style.left = Math.max(8, Math.min(rect.left, window.innerWidth - el.offsetWidth - 8)) + 'px';
      el.style.top = Math.max(8, Math.min(rect.bottom + 4, window.innerHeight - el.offsetHeight - 8)) + 'px';
    }
    function outside(e: PointerEvent) {
      if (e.target instanceof Node && !el?.contains(e.target) && !menu.anchor.contains(e.target)) onClose();
    }
    position();
    el.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
    document.addEventListener('pointerdown', outside);
    window.addEventListener('resize', position); window.addEventListener('scroll', position, true);
    return () => {
      document.removeEventListener('pointerdown', outside);
      window.removeEventListener('resize', position); window.removeEventListener('scroll', position, true);
    };
  }, [menu, onClose]);
  return createPortal(<div ref={ref} className="block-menu context-menu" role="menu" dir={dir}
    aria-label={t('Block actions')} onKeyDown={e => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); menu.anchor.focus(); return; }
      if (e.key === 'Tab') { onClose(); return; }
      if (!['ArrowDown','ArrowUp','Home','End'].includes(e.key)) return;
      e.preventDefault();
      const items = Array.from(ref.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') || []);
      const i = items.indexOf(document.activeElement as HTMLButtonElement);
      const next = e.key === 'Home' ? 0 : e.key === 'End' ? items.length-1
        : (i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      items[next]?.focus();
    }}>
    <div className="block-menu-title">{name}</div>
    <button role="menuitem" className="context-item" disabled={!canMoveUp} onClick={() => onMove(-1)}><ArrowUp size={16}/>{t('Move up')}</button>
    <button role="menuitem" className="context-item" disabled={!canMoveDown} onClick={() => onMove(1)}><ArrowDown size={16}/>{t('Move down')}</button>
    <button role="menuitem" className="context-item danger" onClick={onRemove}><Trash2 size={16}/>{t('Remove block')}</button>
  </div>, document.body);
}

export function BlockBuilder({editor, branded}: {editor: Editor; branded: boolean}) {
  const {t} = useI18n();
  const paper = useRef<HTMLElement>(null);
  const drag = useRef<PdfBlockDrag | null>(null);
  const imageInput = useRef<HTMLInputElement>(null);
  const imageAt = useRef(0);
  const colorAnchors = useRef<Partial<Record<'color'|'background', HTMLButtonElement>>>({});
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [indicator, setIndicator] = useState<{pos:number; top:number} | null>(null);
  const [inspecting, setInspecting] = useState(false);
  const [picker, setPicker] = useState<'color'|'background'|null>(null);
  const [menu, setMenu] = useState<BlockMenuState | null>(null);
  const closeMenu = React.useCallback(() => setMenu(null), []);
  useLayoutEffect(() => {
    if (!paper.current) return;
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!paper.current || editor.isDestroyed) return;
        const origin = paper.current.getBoundingClientRect().top;
        const next: Block[] = [];
        editor.state.doc.forEach((node, pos) => {
          const dom = editor.view.nodeDOM(pos);
          if (!(dom instanceof HTMLElement)) return;
          const rect = dom.getBoundingClientRect();
          next.push({pos, end:pos + node.nodeSize, top:rect.top-origin, bottom:rect.bottom-origin, name:node.type.name});
        });
        setBlocks(next);
      });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(paper.current); observer.observe(editor.view.dom);
    editor.on('transaction', measure); measure();
    return () => { cancelAnimationFrame(frame); observer.disconnect(); editor.off('transaction', measure); };
  }, [editor]);
  const pos = selectedBlockPosition(editor), node = editor.state.doc.nodeAt(pos);
  const selectedIndex = blocks.findIndex(b => b.pos === pos);
  const menuIndex = menu ? blocks.findIndex(b => b.pos === menu.pos) : -1;
  const menuNode = menu ? editor.state.doc.nodeAt(menu.pos) : null;
  const style = normalizePdfStyle(node?.attrs.pdfStyle);
  function setStyle(patch: Partial<PdfBlockStyle>, reset = false) {
    const current = editor.state.doc.nodeAt(selectedBlockPosition(editor));
    if (!current) return;
    const value = reset ? {} : normalizePdfStyle({...normalizePdfStyle(current.attrs.pdfStyle), ...patch});
    if (JSON.stringify(value) === JSON.stringify(normalizePdfStyle(current.attrs.pdfStyle))) return;
    editor.view.dispatch(editor.state.tr.setNodeMarkup(selectedBlockPosition(editor), undefined, {
      ...current.attrs, pdfStyle: Object.keys(value).length ? value : null,
    }));
  }
  function start(e: React.DragEvent, value: PdfBlockDrag) {
    setMenu(null);
    drag.current = value; e.dataTransfer.setData(PDF_BLOCK_MIME, JSON.stringify(value));
    e.dataTransfer.effectAllowed = value.kind === 'move' ? 'move' : 'copy';
  }
  function stop() { drag.current = null; setIndicator(null); }
  function chooseImage(position: number) { imageAt.current = position; imageInput.current?.click(); }
  async function loadImage(file: File | undefined, position: number) {
    if (!file) return;
    try { const picked = await readImageFile(file, 1100); insertPdfImage(editor, picked.src, position); }
    catch { /* Unsupported or unreadable image. */ }
  }
  function destination(y: number) {
    const origin = paper.current?.getBoundingClientRect().top || 0;
    const relative = y-origin;
    const before = blocks.find(b => relative < (b.top+b.bottom)/2);
    return before ? {pos:before.pos, top:before.top-4} :
      {pos:blocks.at(-1)?.end || 0, top:(blocks.at(-1)?.bottom || 0)+4};
  }
  function add(id: PdfBlockId) {
    const target = editor.state.doc.nodeAt(pos) ? pos + editor.state.doc.nodeAt(pos)!.nodeSize : editor.state.doc.content.size;
    if (id === 'image') { chooseImage(target); return; }
    insertPdfBlock(editor, id, target);
  }
  function removeAt(position: number) {
    const current = editor.state.doc.nodeAt(position);
    if (!current) return;
    const tr = editor.state.tr;
    if (editor.state.doc.childCount === 1) tr.replaceWith(position, position+current.nodeSize, editor.schema.nodes.paragraph.create());
    else tr.delete(position, position+current.nodeSize);
    setMenu(null); setPicker(null);
    editor.view.dispatch(tr.scrollIntoView()); editor.view.focus();
  }
  function openMenu(position: number, anchor: HTMLButtonElement) {
    if (menu?.pos === position) { setMenu(null); return; }
    setPicker(null); selectAt(editor, position); setMenu({pos: position, anchor});
  }
  const canStyle = !!node && node.type.name !== 'horizontalRule' && node.type.name !== 'pdfImage';
  const isTable = node?.type.name === 'table';
  return <div className="builder-layout">
    <input ref={imageInput} type="file" accept="image/png,image/jpeg,image/webp" style={{display:'none'}}
      onChange={e => { const file = e.target.files?.[0]; const at = imageAt.current; e.target.value = ''; void loadImage(file, at); }}/>
    <aside className="builder-palette" aria-label={t('Components')}>
      <div className="builder-palette-title"><Palette size={15}/><strong>{t('Components')}</strong></div>
      <p>{t('Drag a component into the document or click to insert.')}</p>
      <div className="builder-palette-items">{components.map(({id, label, Icon}) =>
        <button key={id} type="button" className="component-tile" draggable={id !== 'image'}
          onDragStart={e => { if (id === 'image') { e.preventDefault(); return; } start(e, {kind:'insert', id}); }} onDragEnd={stop} onClick={() => add(id)}
          data-tip={t(label)}><Icon size={17}/><span>{t(label)}</span><GripVertical className="tile-grip" size={13}/></button>)}</div>
    </aside>
    <div className="builder-canvas">
      <div className="block-inspector">
        <div className="inspector-bar">
          <button className={'inspector-toggle ' + (inspecting ? 'active' : '')} onClick={() => {setInspecting(v => !v); setPicker(null);}}
            aria-expanded={inspecting}><Settings2 size={15}/>{t('Block settings')}</button>
          <span className="selected-block-name">{node ? t(blockName(node.type.name, node.attrs.level)) : ''}</span>
          <div className="block-actions">
            <button data-tip={t('Move up')} aria-label={t('Move up')} disabled={selectedIndex <= 0}
              onClick={() => movePdfBlock(editor, pos, blocks[selectedIndex-1].pos)}><ArrowUp size={15}/></button>
            <button data-tip={t('Move down')} aria-label={t('Move down')} disabled={selectedIndex < 0 || selectedIndex >= blocks.length-1}
              onClick={() => movePdfBlock(editor, pos, blocks[selectedIndex+1].end)}><ArrowDown size={15}/></button>
            <button data-tip={t('Remove block')} aria-label={t('Remove block')} disabled={!node} onClick={() => removeAt(pos)}><Trash2 size={15}/></button>
          </div>
        </div>
        {inspecting && canStyle && <div className="inspector-fields">
          <div className="inspector-colors">
            {(['color','background'] as const).map(key => <div className="picker-wrap" key={key}>
              <button ref={el => { if (el) colorAnchors.current[key] = el; }} className="color-trigger"
                onClick={() => setPicker(p => p === key ? null : key)} aria-expanded={picker === key}>
                <i style={{background:style[key] || (key === 'color' ? '#c7c7c7' : '#303030')}}/>
                {t(isTable ? (key === 'color' ? 'Header text color' : 'Header background color')
                  : (key === 'color' ? 'Text color' : 'Background color'))}</button>
              {picker === key && <PickerPopover anchor={colorAnchors.current[key] || null} onClose={() => setPicker(null)}>
                <ColorPicker value={style[key] || (key === 'color' ? '#17363c' : '#e6f0ef')}
                  onChange={color => setStyle({[key]:color})}/>
                <button className="picker-done" onClick={() => setPicker(null)}>{t('Close')}</button>
              </PickerPopover>}
            </div>)}
          </div>
          <div className="inspector-options">
            <NumberField key={pos + ':size'} label={t('Font size')} value={style.size} min={7} max={36} onChange={size => setStyle({size})}/>
            <NumberField key={pos + ':spacing'} label={t('Spacing')} value={style.spacing} min={0} max={24} onChange={spacing => setStyle({spacing})}/>
            <div className="align-controls" dir="ltr">
              {([['left',AlignLeft],['center',AlignCenter],['right',AlignRight],['justify',AlignJustify]] as const).map(([align,Icon]) =>
                <button key={align} className={style.align === align ? 'active' : ''} aria-label={t('Align ' + align)}
                  data-tip={t('Align ' + align)} aria-pressed={style.align === align} onClick={() => setStyle({align})}><Icon size={15}/></button>)}
            </div>
            <button className="reset-style" onClick={() => {setStyle({}, true); setPicker(null);}}>{t('Reset style')}</button>
          </div>
        </div>}
      </div>
      <div className="desk builder-desk"
        onDragOverCapture={e => {
          const external = e.dataTransfer?.types?.includes(PDF_BLOCK_MIME);
          if (!drag.current && !external) { if (e.dataTransfer?.types?.includes('Files')) { e.preventDefault(); e.stopPropagation(); } return; }
          e.preventDefault(); e.stopPropagation();
          e.dataTransfer.dropEffect = drag.current?.kind === 'move' ? 'move' : 'copy'; setIndicator(destination(e.clientY)); }}
        onDropCapture={e => {
          let value: PdfBlockDrag | null = drag.current;
          if (!value) {
            const raw = e.dataTransfer?.getData(PDF_BLOCK_MIME);
            const file = Array.from(e.dataTransfer?.files || []).find(f => f.type.startsWith('image/'));
            if (raw) { try { value = JSON.parse(raw) as PdfBlockDrag; } catch { value = null; } }
            if (!value) { if (!file) return; e.preventDefault(); e.stopPropagation(); void loadImage(file, destination(e.clientY).pos); return; }
          }
          e.preventDefault(); e.stopPropagation();
          const target = destination(e.clientY).pos; stop();
          if (value.kind === 'insert') insertPdfBlock(editor, value.id, target); else movePdfBlock(editor, value.pos, target); }}
        onPasteCapture={e => { const file = Array.from(e.clipboardData?.files || []).find(f => f.type.startsWith('image/')); if (!file) return; e.preventDefault(); e.stopPropagation(); void loadImage(file, positionAfterSelection(editor)); }}
        onDragLeave={e => { if (!(e.relatedTarget instanceof Node) || !e.currentTarget.contains(e.relatedTarget)) setIndicator(null); }}>
        <article ref={paper} className={'paper block-paper ' + (branded ? 'mhd-paper' : '')}>
          <EditorContent editor={editor}/>
          {blocks.map((b, index) => <button key={b.pos} type="button" className={'block-handle ' + (b.pos === pos ? 'selected' : '')}
            style={{top:b.top}} draggable data-tip={t('Select or drag block')} aria-label={t('Select block') + ' ' + (index+1)}
            aria-haspopup="menu" aria-expanded={menu?.pos === b.pos}
            onClick={e => openMenu(b.pos, e.currentTarget)}
            onContextMenu={e => { e.preventDefault(); openMenu(b.pos, e.currentTarget); }}
            onDragStart={e => start(e, {kind:'move', pos:b.pos})} onDragEnd={stop}><GripVertical size={15}/></button>)}
          {blocks[selectedIndex] && <div className="block-selection" aria-hidden="true"
            style={{top:blocks[selectedIndex].top, height:Math.max(20, blocks[selectedIndex].bottom - blocks[selectedIndex].top)}}/>}
          {indicator && <div className="drop-indicator" style={{top:indicator.top}}/>}
        </article>
        {menu && menuNode && menuIndex >= 0 && <BlockMenu menu={menu}
          name={t(blockName(menuNode.type.name, menuNode.attrs.level))} canMoveUp={menuIndex > 0}
          canMoveDown={menuIndex < blocks.length-1} onClose={closeMenu}
          onMove={direction => {
            const target = direction === -1 ? blocks[menuIndex-1]?.pos : blocks[menuIndex+1]?.end;
            setMenu(null); if (target !== undefined) movePdfBlock(editor, menu.pos, target);
          }} onRemove={() => removeAt(menu.pos)}/>}
        <button className="append-block" onClick={() => insertPdfBlock(editor, 'text', editor.state.doc.content.size)}>+ {t('Add text block')}</button>
      </div>
    </div>
  </div>;
}
