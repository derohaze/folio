import React, { useRef, useState } from 'react';
import { FilePlus2, Clipboard, FileUp, LayoutTemplate, ImagePlus, FileText, Table, ChevronDown, Presentation } from 'lucide-react';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import { Modal } from '../ui/Modal';
import { SelectField } from '../ui/SelectField';
import { ColorField } from '../ui/ColorField';
import { useI18n } from '../i18n';
import { escapeHtml, type Cover, type DocumentKind, type TemplateId } from '../templates/report';
import { hasTemplateCover, templateCatalog, templateDesign } from '../templates/templateCatalog';
import { useWorkspace } from './store';
import { useSettings } from './settings';
import { Switch } from '../ui/Switch';
import { blankWordDocument, wordFromTemplate, wordTemplates } from '../word/wordTemplates';
import { blankWorkbook, excelFromTemplate, excelTemplates } from '../excel/excelTemplates';
import { templateSample } from '../templates/templateSamples';
import type { WordDocument } from '../word/wordTypes';
import type { ExcelWorkbook } from '../excel/excelTypes';
import type { Deck } from '../presentation/deck';
import { PresentationSetup } from '../presentation/PresentationSetup';

export type DraftInput = { title: string; kind: DocumentKind; content: string; template?: TemplateId; cover?: Cover; showCover?: boolean; word?: WordDocument; excel?: ExcelWorkbook; deck?: Deck };
const modes = [
  {id:'blank', label:'Blank document', Icon:FilePlus2},
  {id:'paste', label:'Paste text', Icon:Clipboard},
  {id:'import', label:'Import TXT / Markdown', Icon:FileUp},
  {id:'template', label:'Start from template', Icon:LayoutTemplate}
] as const;
const kinds = [
  {id:'pdf', label:'PDF document', hint:'Rich text with PDF export', Icon:FileText},
  {id:'word', label:'Word document', hint:'Components with live preview', Icon:LayoutTemplate},
  {id:'excel', label:'Excel spreadsheet', hint:'Editable cells and formulas', Icon:Table},
  {id:'presentation', label:'Presentation', hint:'Editable slides and charts', Icon:Presentation}
] as const;
type Mode = typeof modes[number]['id'];
function Swap({open, children}: {open: boolean; children: React.ReactNode}) {
  return <div className={'swap-panel' + (open ? ' open' : '')} aria-hidden={!open} inert={!open}>
    <div className="swap-inner">{children}</div>
  </div>;
}
export function NewDocumentDialog({onClose, onCreate, initialTemplate, initialMode}: {
  onClose: () => void; onCreate: (draft: DraftInput) => Promise<void>; initialTemplate?: TemplateId; initialMode?: Mode;
}) {
  const {t, language} = useI18n();
  const defaultTemplate = useWorkspace(s => s.defaultPdfTemplate);
  const defaultWord = useWorkspace(s => s.defaultWordTemplate);
  const defaultExcel = useWorkspace(s => s.defaultExcelTemplate);
  const startingTemplate = initialTemplate || defaultTemplate;
  const [kind, setKind] = useState<DocumentKind>('pdf');
  const [mode, setMode] = useState<Mode>(initialMode || (initialTemplate ? 'template' : 'blank'));
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [template, setTemplate] = useState<TemplateId>(startingTemplate);
  const [wordTemplateId, setWordTemplateId] = useState(defaultWord);
  const [excelTemplateId, setExcelTemplateId] = useState(defaultExcel);
  const [accent, setAccent] = useState<string>(templateDesign(startingTemplate).accent);
  const [font, setFont] = useState<'sans'|'serif'>(templateDesign(startingTemplate).font);
  const [logo, setLogo] = useState<string | undefined>();
  const [details, setDetails] = useState({brand: '', website: '', subtitle: ''});
  const [coverOpen, setCoverOpen] = useState(false);
  const [showCover, setShowCover] = useState(() => useSettings.getState().defaultShowCover);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [markdown, setMarkdown] = useState(false);
  const wordChoice = wordTemplates.find(item => item.id === wordTemplateId);
  const excelChoice = excelTemplates.find(item => item.id === excelTemplateId);
  const templateOptions = templateCatalog.map(({id, label}) => ({value: id, label: t(label)}));
  const fontOptions = [{value: 'sans', label: t('Sans serif')}, {value: 'serif', label: t('Serif')}];
  const wordOptions = [{value: '', label: t('Blank document')}, ...wordTemplates.map(item => ({value: item.id, label: t(item.label)}))];
  const excelOptions = [{value: '', label: t('Blank spreadsheet')}, ...excelTemplates.map(item => ({value: item.id, label: t(item.label)}))];
  function changeTemplate(next: TemplateId) {
    if (accent.toLowerCase() === templateDesign(template).accent.toLowerCase()) setAccent(templateDesign(next).accent);
    if (font === templateDesign(template).font) setFont(templateDesign(next).font);
    setTemplate(next);
    setError('');
  }
  async function readFile(file?: File) {
    if (!file) return;
    if (!/\.(txt|md|markdown)$/i.test(file.name) || file.size > 2_000_000) {
      setError(t('Choose a TXT or Markdown file under 2 MB.')); return;
    }
    try {
      setText(await file.text()); setMarkdown(/\.(md|markdown)$/i.test(file.name));
      if (!title.trim()) setTitle(file.name.replace(/\.[^.]+$/, ''));
      setError('');
    } catch { setError(t('Could not read the file.')); }
  }
  async function readLogo(file?: File) {
    if (!file) return;
    if (!['image/png','image/jpeg','image/webp'].includes(file.type) || file.size > 5_000_000) {
      setError(t('Choose a PNG, JPG or WebP under 5 MB.')); return;
    }
    const url = URL.createObjectURL(file);
    try {
      const image = new Image(); image.src = url; await image.decode();
      const scale = Math.min(1, 1000 / Math.max(image.width, image.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.width * scale)); canvas.height = Math.max(1, Math.round(image.height * scale));
      const ctx = canvas.getContext('2d'); if (!ctx) throw Error();
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      setLogo(canvas.toDataURL('image/png')); setTemplate('mhd'); setError('');
    } catch { setError(t('Could not read the image. Try another file.')); }
    finally { URL.revokeObjectURL(url); }
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault(); if (busy) return;
    if (!title.trim()) { setError(t('Please enter a document name.')); return; }
    setBusy(true); setError('');
    try {
      const cleanTitle = title.trim();
      if (kind === 'word') {
        await onCreate({title: cleanTitle, kind: 'word', content: '',
          word: wordTemplateId ? wordFromTemplate(wordTemplateId, language) : blankWordDocument(cleanTitle)});
      } else if (kind === 'excel') {
        await onCreate({title: cleanTitle, kind: 'excel', content: '',
          excel: excelTemplateId ? excelFromTemplate(excelTemplateId, language) : blankWorkbook(cleanTitle, language === 'ar' ? 'ar' : 'en')});
      } else {
        const body = mode === 'paste' || mode === 'import' ? text : '';
        const written = body && mode === 'import' && markdown
          ? DOMPurify.sanitize(await marked.parse(body))
          : (body.split(/\r?\n/).map(line => '<p>'+escapeHtml(line)+'</p>').join('') || '<p></p>');
        const sample = mode === 'template' ? templateSample(template, language) : null;
        const content = sample
          ? sample.content.replace(/^<h1>.*?<\/h1>/, '<h1>'+escapeHtml(cleanTitle)+'</h1>')
          : '<h1>'+escapeHtml(cleanTitle)+'</h1>'+written;
        const sampleCover = sample?.cover;
        const cover: Cover = {
          title: cleanTitle,
          brand: details.brand.trim() || sampleCover?.brand || '',
          website: details.website.trim() || sampleCover?.website || '',
          subtitle: details.subtitle.trim() || sampleCover?.subtitle || '',
          date: sampleCover?.date,
          accent, font, logo: logo || sampleCover?.logo || null,
        };
        await onCreate({title: cleanTitle, kind: 'pdf', content, template, cover,
          showCover: hasTemplateCover(template) ? showCover : undefined});
      }
      onClose();
    } catch (e) { setError(String(e)); }
    finally { setBusy(false); }
  }
  if (kind === 'presentation') return <PresentationSetup onClose={onClose}
    onCreate={(title,deck) => onCreate({title,kind:'presentation',content:'',deck})}/>;
  return <Modal title={t('New document')} onClose={onClose} className="create-dialog" testId="new-document-dialog">
    <form onSubmit={e => { void submit(e); }} noValidate>
      <div className="kind-switch" role="group" aria-label={t('Document type')}>
        {kinds.map(({id, label, hint, Icon}) => <button type="button" key={id}
          className={kind === id ? 'chosen' : ''} aria-pressed={kind === id}
          onClick={() => { setKind(id); setError(''); }}>
          <Icon size={19}/><span><strong>{t(label)}</strong><small>{t(hint)}</small></span>
        </button>)}
      </div>
      <label className="field-label">{t('Document name')}<input autoFocus value={title} onChange={e => { setTitle(e.target.value); if (error) setError(''); }} dir="auto" aria-invalid={!!error || undefined}/></label>

      <Swap open={kind === 'pdf'}>
        <div className="create-modes">{modes.map(({id,label,Icon}) => <button type="button" key={id}
          className={mode === id ? 'chosen' : ''} aria-pressed={mode === id} onClick={() => { setMode(id); setError(''); }}>
          <Icon size={17}/><span>{t(label)}</span></button>)}</div>
        <Swap open={mode === 'paste'}>
          <label className="field-label">{t('Content')}<textarea value={text} onChange={e => setText(e.target.value)} dir="auto" rows={5}/></label>
        </Swap>
        <Swap open={mode === 'import'}>
          <div className="import-box">
            <input ref={fileRef} type="file" accept=".txt,.md,.markdown,text/plain,text/markdown" onChange={e => { void readFile(e.target.files?.[0]); e.target.value = ''; }}/>
            <button type="button" className="secondary" onClick={() => fileRef.current?.click()}><FileUp size={16}/> {t('Choose file')}</button>
            {text && <textarea rows={4} value={text} onChange={e => setText(e.target.value)} dir="auto" aria-label={t('Content')}/>}
          </div>
        </Swap>
        <div className="create-options">
          <div className="field-label">{t('Template')}<SelectField value={template} options={templateOptions} onChange={next => changeTemplate(next as TemplateId)} ariaLabel={t('Template')}/></div>
          <div className="field-label">{t('Typography')}<SelectField value={font} options={fontOptions} onChange={next => setFont(next as 'sans'|'serif')} ariaLabel={t('Typography')}/></div>
          <div className="field-label">{t('Accent color')}<ColorField value={accent} onChange={setAccent} label={t('Accent color')}/></div>
        </div>
        <Swap open={hasTemplateCover(template)}>
          <div className="cover-card">
            <button type="button" className="cover-toggle" aria-expanded={coverOpen} onClick={() => setCoverOpen(open => !open)}>
              <span>{t('Cover details')}</span><ChevronDown size={15} className="cover-chevron"/>
            </button>
            <div className="cover-show"><span>{t('Show cover page')}</span>
              <Switch checked={showCover} onChange={setShowCover} label={t('Show cover page')}/></div>
            <Swap open={coverOpen}>
              <div className="cover-fields">
                {([['brand', 'Organization'], ['website', 'Website'], ['subtitle', 'Report description']] as const).map(([key, label]) =>
                  <label key={key}>{t(label)}<input value={details[key]} dir={key === 'website' ? 'ltr' : 'auto'}
                    onChange={e => setDetails(d => ({...d, [key]: e.target.value}))}/></label>)}
              </div>
            </Swap>
          </div>
        </Swap>
        <Swap open={template === 'mhd'}>
          <label className="secondary upload-label"><ImagePlus size={16}/> {t('Optional logo')}
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => { void readLogo(e.target.files?.[0]); e.target.value = ''; }}/></label>
        </Swap>
      </Swap>

      <Swap open={kind === 'word'}>
        <div className="template-panel">
          <div className="field-label">{t('Start from template')}<SelectField value={wordTemplateId} options={wordOptions} onChange={value => { setWordTemplateId(value); setError(''); }} ariaLabel={t('Start from template')}/></div>
          <p className="kind-hint" key={wordTemplateId}>{wordChoice ? t(wordChoice.description) : t('Start with an empty page and add components from the palette.')}</p>
        </div>
      </Swap>

      <Swap open={kind === 'excel'}>
        <div className="template-panel">
          <div className="field-label">{t('Start from template')}<SelectField value={excelTemplateId} options={excelOptions} onChange={value => { setExcelTemplateId(value); setError(''); }} ariaLabel={t('Start from template')}/></div>
          <p className="kind-hint" key={excelTemplateId}>{excelChoice ? t(excelChoice.description) : t('Start with an empty sheet, then edit cells and formulas.')}</p>
        </div>
      </Swap>

      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="dialog-actions"><button type="submit" className="primary" disabled={busy}>{t('Create document')}</button>
        <button type="button" className="secondary" onClick={onClose}>{t('Cancel')}</button></div>
    </form>
  </Modal>;
}
