import React, { useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import { NodeSelection } from '@tiptap/pm/state';
import StarterKit from '@tiptap/starter-kit';
import { TableKit } from '@tiptap/extension-table';
import {
  AlignCenter, AlignLeft, AlignRight, Eye, EyeOff, Heading1, Heading2, ImagePlus, List, MessageSquareQuote, Minus, Pilcrow, Table, Trash2,
} from 'lucide-react';
import { Expand, Panel, X } from '../ui/icons';
import { useI18n } from '../i18n';
import { coverDate, type Cover, type DocumentProject } from '../templates/report';
import { hasTemplateCover, templateDesign } from '../templates/templateCatalog';
import { PdfBlockAttributes } from './pdfBlockExtension';
import { PdfImage } from './pdfImage';
import {
  insertPdfBlock, insertPdfImage, movePdfBlock, PDF_BLOCK_MIME, positionAfterSelection, syncEditorContent,
  type PdfBlockDrag, type PdfBlockId,
} from './pdfBlocks';
import { readImageFile } from './imageTools';
import {useAgentSelection} from '../agent/selection';

const palette: {id: PdfBlockId; label: string; Icon: typeof Heading1}[] = [
  {id: 'title', label: 'Title', Icon: Heading1},
  {id: 'heading', label: 'Section heading', Icon: Heading2},
  {id: 'text', label: 'Text block', Icon: Pilcrow},
  {id: 'table', label: 'Table', Icon: Table},
  {id: 'list', label: 'Bullet list', Icon: List},
  {id: 'quote', label: 'Quote', Icon: MessageSquareQuote},
  {id: 'break', label: 'Page break', Icon: Minus},
  {id: 'image', label: 'Image', Icon: ImagePlus},
];

// Editable text on the cover page. Commits on blur so each edit is one save.
function CoverText({as: Tag, value, placeholder, className, dir, onCommit}: {
  as: 'h2' | 'p' | 'span'; value: string; placeholder: string; className?: string; dir?: 'auto' | 'ltr';
  onCommit: (value: string) => void;
}) {
  const ref = useRef<HTMLElement>(null);
  const Element = Tag as React.ElementType;
  useEffect(() => {
    const node = ref.current;
    if (node && node.textContent !== value) node.textContent = value;
  }, [value]);
  return <Element ref={ref} className={'live-cover-edit ' + (className || '')} contentEditable suppressContentEditableWarning
    spellCheck={false} dir={dir} data-placeholder={placeholder}
    onBlur={(e: React.FocusEvent<HTMLElement>) => { const next = (e.currentTarget.textContent || '').replace(/\s+/g, ' ').trim(); if (next !== value) onCommit(next); }}
    onKeyDown={(e: React.KeyboardEvent<HTMLElement>) => {
      if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); }
      if (e.key === 'Escape') { e.currentTarget.textContent = value; e.currentTarget.blur(); }
    }}/>;
}

// Live editable page preview: typing, component insertion, drag and drop and
// image upload all edit the same document content used by the PDF export.
export default function PdfEditPreview({ project, expanded, onToggleExpanded, onClose, onChange, onPatch, onOpenPdf }: {
  project: DocumentProject; expanded: boolean; onToggleExpanded: () => void; onClose: () => void;
  onChange: (content: string) => void; onPatch: (patch: Partial<DocumentProject>) => void; onOpenPdf: () => void;
}) {
  const { t, language } = useI18n();
  const [indicator, setIndicator] = useState<number | null>(null);
  const drag = useRef<PdfBlockDrag | null>(null);
  const imageInput = useRef<HTMLInputElement>(null);
  const logoInput = useRef<HTMLInputElement>(null);
  const imageAt = useRef(0);
  const paper = useRef<HTMLElement>(null);
  const emitted = useRef('');
  const editor = useEditor({
    extensions: [StarterKit, TableKit.configure({table:{resizable:true, cellMinWidth:60}}), PdfBlockAttributes, PdfImage],
    content: project.content, immediatelyRender: false, shouldRerenderOnTransaction: true,
    editorProps: { attributes: { class: 'prose', dir: 'auto', 'aria-label': t('Document content') } },
    onUpdate: ({ editor }) => { const html = editor.getHTML(); emitted.current = html; onChange(html); },
  });
  const range=editor?.state.selection;
  const setSelection=useAgentSelection(s=>s.setSelection);
  useEffect(()=>{
    if(!editor||!range||range.empty||!range.$from.sameParent(range.$to)||!range.$from.parent.isTextblock){setSelection(null);return;}
    const {from,to}=range,text=editor.state.doc.textBetween(from,to);
    setSelection({projectId:project.id,label:'PDF',text,replace:value=>{
      if(editor.isDestroyed||editor.state.doc.textBetween(from,to)!==text)throw Error('Selection changed');
      editor.view.dispatch(editor.state.tr.insertText(value,from,to));
    }});
    return ()=>setSelection(null);
  },[editor,range,project.id,setSelection]);
  useEffect(() => {
    if (!editor) return;
    editor.setOptions({ editorProps: { attributes: { class: 'prose', dir: 'auto', 'aria-label': t('Document content') } } });
  }, [editor, t, language]);
  useEffect(() => {
    if (!editor || project.content === emitted.current || project.content === editor.getHTML()) return;
    syncEditorContent(editor, project.content);
    emitted.current = project.content;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor, project.content]);
  const selectedImage = useEditorState({
    editor,
    selector: ({ editor: current }) => {
      if (!current) return null;
      const { selection } = current.state;
      if (!(selection instanceof NodeSelection) || selection.node.type.name !== 'pdfImage') return null;
      const raw = Number(selection.node.attrs.pdfWidth);
      return {
        width: Number.isFinite(raw) && raw > 0 ? Math.max(5, Math.min(100, raw)) : 100,
        align: String(selection.node.attrs.pdfAlign || 'center'),
      };
    },
  });
  function updateSelectedImage(patch: { pdfWidth?: number; pdfAlign?: string }) {
    if (!editor) return;
    const { selection } = editor.state;
    if (!(selection instanceof NodeSelection) || selection.node.type.name !== 'pdfImage') return;
    editor.view.dispatch(editor.state.tr.setNodeMarkup(selection.from, undefined, { ...selection.node.attrs, ...patch }));
  }
  function removeSelectedImage() {
    if (!editor) return;
    const { selection } = editor.state;
    if (!(selection instanceof NodeSelection) || selection.node.type.name !== 'pdfImage') return;
    editor.view.dispatch(editor.state.tr.delete(selection.from, selection.from + selection.node.nodeSize));
    editor.view.focus();
  }

  const design = templateDesign(project.template);
  const cover: Cover = project.cover || {title: project.title, brand: '', website: '', subtitle: ''};
  const coverLang: 'ar' | 'en' = /[\u0600-\u06ff]/.test(project.content || project.title) ? 'ar' : 'en';
  const coverText = (key: string) => coverLang === 'ar' ? t(key) : key;
  const accent = cover.accent && /^#[0-9a-f]{6}$/i.test(cover.accent) ? cover.accent : design.accent;
  const canCover = hasTemplateCover(project.template);
  const showCover = canCover && project.showCover !== false;
  function patchCover(patch: Partial<Cover>) { onPatch({ cover: { ...cover, ...patch } }); }
  async function loadLogo(file: File | undefined) {
    if (!file) return;
    try { const picked = await readImageFile(file, 800); patchCover({ logo: picked.src }); }
    catch { /* Unsupported or unreadable image. */ }
  }

  function destination(y: number) {
    if (!editor) return {pos: 0, top: null as number | null};
    const host = paper.current;
    // A drop from the editor palette only carries dataTransfer, not local drag state.
    if (!host) return {pos: editor.state.doc.content.size, top: null};
    const origin = host.getBoundingClientRect().top;
    let pos = editor.state.doc.content.size;
    let top: number | null = null;
    let placed = false;
    editor.state.doc.forEach((_, offset) => {
      if (placed) return;
      const dom = editor.view.nodeDOM(offset);
      if (!(dom instanceof HTMLElement)) return;
      const rect = dom.getBoundingClientRect();
      const relativeTop = rect.top - origin;
      if (y - origin < relativeTop + rect.height / 2) {
        pos = offset;
        top = Math.max(0, relativeTop - 4);
        placed = true;
      }
    });
    return {pos, top: placed ? top : (host.scrollHeight - 10)};
  }
  function stop() { drag.current = null; setIndicator(null); }
  function start(e: React.DragEvent, value: PdfBlockDrag) {
    drag.current = value;
    e.dataTransfer.setData(PDF_BLOCK_MIME, JSON.stringify(value));
    e.dataTransfer.effectAllowed = value.kind === 'move' ? 'move' : 'copy';
  }
  function chooseImage(position: number) { imageAt.current = position; imageInput.current?.click(); }
  async function loadImage(file: File | undefined, position: number) {
    if (!file || !editor) return;
    try { const picked = await readImageFile(file, 1100); insertPdfImage(editor, picked.src, position); }
    catch { /* Unsupported or unreadable image. */ }
  }
  function add(id: PdfBlockId) {
    if (!editor) return;
    const target = positionAfterSelection(editor);
    if (id === 'image') { chooseImage(target); return; }
    insertPdfBlock(editor, id, target);
  }

  return <div className="preview-inner live-preview">
    <div className="preview-head">
      <strong>{t('Editable preview')}</strong>
      <div className="preview-actions">
        <button className="preview-layout-toggle" onClick={onOpenPdf} aria-label={t('PDF preview')}>{t('PDF preview')}</button>
        <button className="preview-layout-toggle" onClick={onToggleExpanded}
          aria-label={t(expanded ? 'Show beside editor' : 'Reading view')}>
          {expanded ? <Panel/> : <Expand/>}<span>{t(expanded ? 'Show beside editor' : 'Reading view')}</span>
        </button>
        <button className="icon-btn" data-tip={t('Close preview')} aria-label={t('Close preview')} onClick={onClose}><X/></button>
      </div>
    </div>
    <input ref={imageInput} type="file" accept="image/png,image/jpeg,image/webp" style={{display:'none'}}
      onChange={e => { const file = e.target.files?.[0]; const at = imageAt.current; e.target.value = ''; void loadImage(file, at); }}/>
    <input ref={logoInput} type="file" accept="image/png,image/jpeg,image/webp" style={{display:'none'}}
      onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; void loadLogo(file); }}/>
    <div className="live-palette" role="group" aria-label={t('Components')}>
      {palette.map(({id, label, Icon}) => <button key={id} type="button" className="live-tile" draggable={id !== 'image'}
        onDragStart={e => { if (id === 'image') { e.preventDefault(); return; } start(e, {kind: 'insert', id}); }}
        onDragEnd={stop} onClick={() => add(id)} data-tip={t(label)}><Icon size={14}/><span>{t(label)}</span></button>)}
      <span className="live-note">{t('Type directly on the page, drag a component, or drop an image.')}</span>
    </div>
    {selectedImage && <div className="live-image-bar" role="toolbar" aria-label={t('Image settings')}>
      <span className="live-image-title">{t('Image')}</span>
      <label className="live-image-width">{t('Image width')}
        <input type="range" min={5} max={100} step={5} value={selectedImage.width}
          aria-label={t('Image width')} onChange={e => updateSelectedImage({ pdfWidth: Number(e.target.value) })}/>
        <span dir="ltr">{selectedImage.width}%</span>
      </label>
      <div className="live-image-align" role="group" aria-label={t('Alignment')}>
        {([['left', AlignLeft, 'Align left'], ['center', AlignCenter, 'Align center'], ['right', AlignRight, 'Align right']] as const).map(([align, Icon, label]) =>
          <button key={align} type="button" className={selectedImage.align === align ? 'active' : ''}
            aria-pressed={selectedImage.align === align} data-tip={t(label)} aria-label={t(label)}
            onClick={() => updateSelectedImage({ pdfAlign: align })}><Icon size={15}/></button>)}
      </div>
      <button type="button" className="live-image-remove" data-tip={t('Remove image')} aria-label={t('Remove image')}
        onClick={removeSelectedImage}><Trash2 size={14}/>{t('Remove')}</button>
    </div>}
    {canCover && <div className="live-cover-bar" role="toolbar" aria-label={t('Cover page')}>
      <span className="live-image-title">{t('Cover page')}</span>
      {showCover && <>
        <span className="live-note">{t('Click the cover text to edit it.')}</span>
        <button type="button" className="live-cover-btn" onClick={() => logoInput.current?.click()}><ImagePlus size={14}/>{t('Upload logo')}</button>
        {cover.logo && <button type="button" className="live-cover-btn" onClick={() => patchCover({ logo: null })}><Trash2 size={13}/>{t('Remove logo')}</button>}
        <button type="button" className="live-cover-toggle" onClick={() => onPatch({ showCover: false })}><EyeOff size={14}/>{t('Hide cover page')}</button>
      </>}
      {!showCover && <button type="button" className="live-cover-toggle" onClick={() => onPatch({ showCover: true })}><Eye size={14}/>{t('Show cover page')}</button>}
    </div>}
    <div className="live-scroll">
      {showCover && <section className="live-cover" style={{'--live-accent': accent} as React.CSSProperties}
        aria-label={t('Cover page')}>
        <div className="live-cover-inner" dir="auto">
          {cover.logo && <img src={cover.logo} alt=""/>}
          <CoverText as="span" className="live-cover-brand" value={cover.brand} placeholder={coverText('Organization')} onCommit={value => patchCover({ brand: value })}/>
          <CoverText as="h2" value={cover.title || project.title} placeholder={coverText('Cover title')} onCommit={value => patchCover({ title: value })}/>
          <CoverText as="p" value={cover.subtitle} placeholder={coverText('Report description')} onCommit={value => patchCover({ subtitle: value })}/>
          <CoverText as="span" className="live-cover-site" dir="ltr" value={cover.website} placeholder={coverText('Website')} onCommit={value => patchCover({ website: value })}/>
          <CoverText as="span" className="live-cover-date" value={coverDate(cover, coverLang)} placeholder={coverText('Cover date')} onCommit={value => patchCover({ date: value })}/>
        </div>
      </section>}
      <article ref={paper} className={'paper live-paper ' + (project.template === 'mhd' ? 'mhd-paper' : '')}
        style={{'--live-accent': accent} as React.CSSProperties}
        onDragOverCapture={e => {
          const external = e.dataTransfer?.types?.includes(PDF_BLOCK_MIME);
          if (drag.current || external) {
            e.preventDefault(); e.stopPropagation();
            e.dataTransfer.dropEffect = drag.current?.kind === 'move' ? 'move' : 'copy';
            setIndicator(destination(e.clientY).top);
          } else if (e.dataTransfer?.types?.includes('Files')) { e.preventDefault(); e.stopPropagation(); }
        }}
        onDropCapture={e => {
          let value: PdfBlockDrag | null = drag.current;
          if (!value) {
            const raw = e.dataTransfer?.getData(PDF_BLOCK_MIME);
            if (raw) { try { value = JSON.parse(raw) as PdfBlockDrag; } catch { value = null; } }
          }
          if (value) {
            e.preventDefault(); e.stopPropagation();
            const target = destination(e.clientY).pos;
            stop();
            if (!editor) return;
            if (value.kind === 'insert') insertPdfBlock(editor, value.id, target);
            else movePdfBlock(editor, value.pos, target);
            return;
          }
          const file = Array.from(e.dataTransfer?.files || []).find(f => f.type.startsWith('image/'));
          if (file) { e.preventDefault(); e.stopPropagation(); void loadImage(file, destination(e.clientY).pos); }
        }}
        onDragLeave={e => { if (!(e.relatedTarget instanceof Node) || !e.currentTarget.contains(e.relatedTarget)) setIndicator(null); }}
        onPasteCapture={e => {
          const file = Array.from(e.clipboardData?.files || []).find(f => f.type.startsWith('image/'));
          if (!file || !editor) return;
          e.preventDefault(); e.stopPropagation();
          void loadImage(file, positionAfterSelection(editor));
        }}>
        <EditorContent editor={editor}/>
        {indicator !== null && <div className="drop-indicator" style={{top: indicator}}/>}
      </article>
    </div>
  </div>;
}
