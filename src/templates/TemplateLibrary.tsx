import React, { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import * as Context from '@radix-ui/react-context-menu';
import * as Menu from '@radix-ui/react-dropdown-menu';
import { ArrowLeft, Check, Eye, FilePlus2, MoreHorizontal, Star } from 'lucide-react';
import { useI18n } from '../i18n';
import { Modal } from '../ui/Modal';
import { useWorkspace } from '../workspace/store';
import { FolderArtwork } from '../workspace/FolderArtwork';
import { type TemplateId } from './report';
import { hasTemplateCover } from './templateCatalog';
import { templateCatalog, templateImages, templatePreviewPdf } from './templatePreviews';
import { TemplateThumbnail } from './TemplateThumbnail';
import { wordFromTemplate, wordTemplate, wordTemplates } from '../word/wordTemplates';
import { wordPages, WordPreview } from '../word/WordPreview';
import { excelFromTemplate, excelTemplates } from '../excel/excelTemplates';
import { ExcelSheetPreview } from '../excel/ExcelPreview';
import type { ExcelWorkbook } from '../excel/excelTypes';

const PreviewPane = lazy(() => import('../ui/PreviewPane').then(m => ({default: m.PreviewPane})));
const noop = () => {};
export type TemplateUseKind = 'pdf' | 'word' | 'excel';
type FolderKey = TemplateUseKind;

function TemplateMenuItems({context, isDefault, preview, create, setDefault}: {
  context?: boolean; isDefault: boolean; preview: () => void; create: () => void; setDefault: () => void;
}) {
  const {t} = useI18n();
  const Item = context ? Context.Item : Menu.Item;
  const Separator = context ? Context.Separator : Menu.Separator;
  return <>
    <Item className="context-item" onSelect={preview}><Eye size={16}/> {t('Preview')}</Item>
    <Item className="context-item" onSelect={create}><FilePlus2 size={16}/> {t('Create document')}</Item>
    {setDefault && <><Separator className="context-separator"/>
      <Item className="context-item" disabled={isDefault} onSelect={setDefault}>
        {isDefault ? <Check size={16}/> : <Star size={16}/>} {t(isDefault ? 'Default PDF design' : 'Set as default PDF design')}
      </Item></>}
  </>;
}

function OfficeMenuItems({preview, create}: {preview: () => void; create: () => void}) {
  const {t} = useI18n();
  return <>
    <Menu.Item className="context-item" onSelect={preview}><Eye size={16}/> {t('Preview')}</Menu.Item>
    <Menu.Item className="context-item" onSelect={create}><FilePlus2 size={16}/> {t('Create document')}</Menu.Item>
  </>;
}

function TemplatePreview({id, label, onClose, onUse}: {
  id: TemplateId; label: string; onClose: () => void; onUse: (id: TemplateId) => void;
}) {
  const {t} = useI18n();
  const [data, setData] = useState<Uint8Array | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setError(false); setData(null);
    void templatePreviewPdf(id).then(pdf => { if (live) setData(pdf); }).catch(() => { if (live) setError(true); });
    return () => { live = false; };
  }, [id, attempt]);
  return <Modal title={t(label)} onClose={onClose} className="template-preview-dialog" testId={`template-preview:pdf:${id}`}>
    <div className="template-preview-body">
      {error ? <div className="preview-message" role="alert">{t('Preview unavailable')}
        <button className="secondary" onClick={() => setAttempt(n => n + 1)}>{t('Retry')}</button></div> :
        <Suspense fallback={<div className="preview-message">{t('Loading preview…')}</div>}>
          <PreviewPane data={data} loading={!data} error="" active expanded standalone hasCover={hasTemplateCover(id)} rtl
            pageThumbnails={templateImages[id]}
            onToggleExpanded={noop} onClose={onClose} onRefresh={noop}/>
        </Suspense>}
    </div>
    <div className="dialog-actions"><button className="primary" onClick={() => onUse(id)}><FilePlus2 size={16}/> {t('Create document')}</button>
      <button className="secondary" onClick={onClose}>{t('Close')}</button></div>
  </Modal>;
}

function WordTemplatePreview({id, onClose, onUse}: {id: string; onClose: () => void; onUse: () => void}) {
  const {t, language} = useI18n();
  const tpl = wordTemplate(id);
  const doc = useMemo(() => wordFromTemplate(id, language), [id, language]);
  return <Modal title={t(tpl.label)} onClose={onClose} className="template-preview-dialog office-preview-dialog" testId={`template-preview:word:${id}`}>
    <div className="template-preview-body office-preview-scroll">
      <div className="office-preview-pad"><WordPreview doc={doc}/></div>
    </div>
    <div className="dialog-actions">
      <button className="primary" onClick={onUse}><FilePlus2 size={16}/> {t('Create document')}</button>
      <button className="secondary" onClick={onClose}>{t('Close')}</button>
    </div>
  </Modal>;
}

function ExcelTemplatePreview({id, onClose, onUse}: {id: string; onClose: () => void; onUse: () => void}) {
  const {t, language} = useI18n();
  const tpl = excelTemplates.find(item => item.id === id) || excelTemplates[0];
  const workbook = useMemo(() => excelFromTemplate(id, language), [id, language]);
  return <Modal title={t(tpl.label)} onClose={onClose} className="template-preview-dialog office-preview-dialog" testId={`template-preview:excel:${id}`}>
    <div className="template-preview-body office-preview-scroll">
      <ExcelSheetPreviewCustom workbook={workbook}/>
    </div>
    <div className="dialog-actions">
      <button className="primary" onClick={onUse}><FilePlus2 size={16}/> {t('Create document')}</button>
      <button className="secondary" onClick={onClose}>{t('Close')}</button>
    </div>
  </Modal>;
}

function ExcelSheetPreviewCustom({workbook}: {workbook: ExcelWorkbook}) {
  return <div className="office-excel-preview">
    {workbook.sheets.map((sheet, index) => <ExcelSheetPreview key={index} sheet={sheet} workbook={workbook}/>)}
  </div>;
}

function WordThumb({id}: {id: string}) {
  const {language} = useI18n();
  const doc = useMemo(() => wordFromTemplate(id, language), [id, language]);
  return <span className="wd-thumb"><span className="wd-thumb-inner"><WordPreview doc={doc} thumbnail/></span></span>;
}

function ExcelThumb({id}: {id: string}) {
  const {language} = useI18n();
  const workbook = useMemo(() => excelFromTemplate(id, language), [id, language]);
  return <span className="xl-thumb"><span className="xl-thumb-inner">
    <ExcelSheetPreview sheet={workbook.sheets[0]} workbook={workbook}/>
  </span></span>;
}

const folderMeta: {key: FolderKey; label: string; description: string; count: number}[] = [
  {key: 'pdf', label: 'PDF templates', description: 'Templates for PDF reports and documents ready to export', count: 0},
  {key: 'word', label: 'Word templates', description: 'Professional Word templates: reports, invoices, letters, CVs and contracts', count: 0},
  {key: 'excel', label: 'Excel templates', description: 'Smart Excel sheets: budget, invoice, expenses, project plan and KPIs', count: 0},
];

export function TemplateLibrary({onUse}: {onUse: (kind: TemplateUseKind, id: string) => void}) {
  const {t, language} = useI18n();
  const countLabel = (count: number, kind: 'page' | 'sheet') => count === 1
    ? t(kind === 'page' ? 'One page' : 'One sheet')
    : `${count.toLocaleString(language)} ${t(kind === 'page' ? 'Pages' : 'Sheets')}`;
  const defaultId = useWorkspace(s => s.defaultPdfTemplate);
  const setDefault = useWorkspace(s => s.setDefaultPdfTemplate);
  const [folder, setFolder] = useState<FolderKey | null>(null);
  const [previewId, setPreviewId] = useState<TemplateId | null>(null);
  const [wordPreview, setWordPreview] = useState<string | null>(null);
  const [excelPreview, setExcelPreview] = useState<string | null>(null);

  const folders = folderMeta.map(item => ({...item, count: item.key === 'pdf' ? templateCatalog.length : item.key === 'word' ? wordTemplates.length : excelTemplates.length}));
  const current = folder ? folders.find(item => item.key === folder)! : null;

  return <div className="library-page">
    {!folder ? <>
      <h1>{t('Templates')}</h1>
      <p>{t('Choose a template to create a document.')}</p>
      <div className="template-folders">
        {folders.map(item => <button key={item.key} className="template-folder" onClick={() => setFolder(item.key)}
          aria-label={t(item.label)}>
          <FolderArtwork count={item.count}/>
          <strong>{t(item.label)}</strong>
          <span>{item.count.toLocaleString(language)} {t('templates')}</span>
          <small>{t(item.description)}</small>
        </button>)}
      </div>
    </> : <>
      <div className="template-folder-head">
        <button className="template-back" onClick={() => setFolder(null)}><ArrowLeft size={16}/> {t('All templates')}</button>
        <h1>{t(current!.label)}</h1>
        <p>{t(current!.description)}</p>
      </div>
      {folder === 'pdf' && <div className="library-grid">{templateCatalog.map(({id, label}) => {
        const options = {isDefault: defaultId === id, preview: () => setPreviewId(id), create: () => onUse('pdf', id), setDefault: () => setDefault(id)};
        return <Context.Root key={id}><Context.Trigger asChild><article className="library-card" data-template-key={`pdf:${id}`}>
          <button className="library-open" onClick={options.preview} aria-label={t('Preview') + ' · ' + t(label)}>
            <TemplateThumbnail id={id}/><strong>{t(label)}</strong>
            <span className="template-page-count">{countLabel(templateImages[id].length, 'page')}</span>
          </button>
          {options.isDefault && <span className="template-default"><Check size={13}/> {t('Default PDF design')}</span>}
          <Menu.Root><Menu.Trigger className="library-menu-trigger" aria-label={t('Template options')} data-tip={t('Template options')}>
            <MoreHorizontal size={18}/></Menu.Trigger>
            <Menu.Portal><Menu.Content className="context-menu" sideOffset={5} align="end"><TemplateMenuItems {...options}/></Menu.Content></Menu.Portal>
          </Menu.Root>
        </article></Context.Trigger>
          <Context.Portal><Context.Content className="context-menu"><TemplateMenuItems context {...options}/></Context.Content></Context.Portal>
        </Context.Root>;
      })}</div>}

      {folder === 'word' && <div className="library-grid">{wordTemplates.map(tpl => {
        const doc = wordFromTemplate(tpl.id, language);
        const pages = wordPages(doc).length + (tpl.showCover ? 1 : 0);
        return <article key={tpl.id} className="library-card" data-template-key={`word:${tpl.id}`}>
          <button className="library-open" onClick={() => setWordPreview(tpl.id)} aria-label={t('Preview') + ' · ' + t(tpl.label)}>
            <WordThumb id={tpl.id}/><strong>{t(tpl.label)}</strong>
            <span className="template-page-count">{countLabel(pages, 'page')}</span>
          </button>
          <Menu.Root><Menu.Trigger className="library-menu-trigger" aria-label={t('Template options')} data-tip={t('Template options')}>
            <MoreHorizontal size={18}/></Menu.Trigger>
            <Menu.Portal><Menu.Content className="context-menu" sideOffset={5} align="end">
              <OfficeMenuItems preview={() => setWordPreview(tpl.id)} create={() => onUse('word', tpl.id)}/>
            </Menu.Content></Menu.Portal>
          </Menu.Root>
        </article>;
      })}</div>}

      {folder === 'excel' && <div className="library-grid">{excelTemplates.map(tpl => {
        return <article key={tpl.id} className="library-card" data-template-key={`excel:${tpl.id}`}>
          <button className="library-open" onClick={() => setExcelPreview(tpl.id)} aria-label={t('Preview') + ' · ' + t(tpl.label)}>
            <ExcelThumb id={tpl.id}/><strong>{t(tpl.label)}</strong>
            <span className="template-page-count">{countLabel(tpl.sheets.length, 'sheet')}</span>
          </button>
          <Menu.Root><Menu.Trigger className="library-menu-trigger" aria-label={t('Template options')} data-tip={t('Template options')}>
            <MoreHorizontal size={18}/></Menu.Trigger>
            <Menu.Portal><Menu.Content className="context-menu" sideOffset={5} align="end">
              <OfficeMenuItems preview={() => setExcelPreview(tpl.id)} create={() => onUse('excel', tpl.id)}/>
            </Menu.Content></Menu.Portal>
          </Menu.Root>
        </article>;
      })}</div>}
    </>}
    {previewId && <TemplatePreview id={previewId} label={templateCatalog.find(item => item.id === previewId)!.label}
      onClose={() => setPreviewId(null)} onUse={id => { setPreviewId(null); onUse('pdf', id); }}/>}
    {wordPreview && <WordTemplatePreview id={wordPreview} onClose={() => setWordPreview(null)}
      onUse={() => { const id = wordPreview; setWordPreview(null); onUse('word', id); }}/>}
    {excelPreview && <ExcelTemplatePreview id={excelPreview} onClose={() => setExcelPreview(null)}
      onUse={() => { const id = excelPreview; setExcelPreview(null); onUse('excel', id); }}/>}
  </div>;
}
