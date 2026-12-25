import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Search, RotateCcw } from 'lucide-react';
import { useI18n } from '../i18n';
import { SelectField } from '../ui/SelectField';
import { Switch } from '../ui/Switch';
import { templateCatalog, hasTemplateCover } from '../templates/templateCatalog';
import { wordTemplates } from '../word/wordTemplates';
import { excelTemplates } from '../excel/excelTemplates';
import type { TemplateId } from '../templates/report';
import { useWorkspace } from '../workspace/store';
import { useSettings, type AccentId, type EditorFontSize, type ModelProvider } from '../workspace/settings';
import { brand } from '../brand';
import folioWordmark from '../../assets/brand/folio-wordmark-dark.svg';
import './settings.css';
import {AgentMemoryDialog} from '../chat/AgentMemoryDialog';

type PageId = 'general' | 'editor' | 'documents' | 'about';
const pages: { id: PageId; label: string }[] = [
  { id: 'general', label: 'General' }, { id: 'editor', label: 'Editor' },
  { id: 'documents', label: 'Documents' }, { id: 'about', label: 'About' },
];
const accents: { id: AccentId; label: string; color: string }[] = [
  { id: 'neutral', label: 'Neutral', color: '#e4e4e7' }, { id: 'teal', label: 'Teal', color: '#2dd4bf' },
  { id: 'blue', label: 'Blue', color: '#3b82f6' }, { id: 'rose', label: 'Rose', color: '#f472b6' },
];
const sizes: EditorFontSize[] = ['small', 'medium', 'large'];
const providers:{value:ModelProvider;label:string}[]=[
  {value:'deepseek',label:'DeepSeek · Nous'},
  {value:'nous',label:'Nous'},{value:'openai',label:'OpenAI'},
  {value:'gemini',label:'Gemini'},{value:'anthropic',label:'Claude'},{value:'ollama',label:'Ollama'},
  {value:'compatible',label:'OpenAI-compatible'},
];

type Row = { label: string; description: string; control: React.ReactNode };

function SettingsPage({ onBack }: { onBack: () => void }) {
  const { t, dir, language, setLanguage, locales } = useI18n();
  const settings = useSettings();
  const defaultTemplate = useWorkspace(s => s.defaultPdfTemplate);
  const setDefaultTemplate = useWorkspace(s => s.setDefaultPdfTemplate);
  const defaultWordTemplate = useWorkspace(s => s.defaultWordTemplate);
  const setDefaultWordTemplate = useWorkspace(s => s.setDefaultWordTemplate);
  const defaultExcelTemplate = useWorkspace(s => s.defaultExcelTemplate);
  const setDefaultExcelTemplate = useWorkspace(s => s.setDefaultExcelTemplate);
  const wordTemplateOptions = [{ value: '', label: t('Blank document') }, ...wordTemplates.map(item => ({ value: item.id, label: t(item.label) }))];
  const excelTemplateOptions = [{ value: '', label: t('Blank spreadsheet') }, ...excelTemplates.map(item => ({ value: item.id, label: t(item.label) }))];
  const [page, setPage] = useState<PageId>('general');
  const [query, setQuery] = useState('');
  const [memoryOpen,setMemoryOpen]=useState(false);

  const rows: Record<PageId, Row[]> = {
    general: [
      {label:t('AI provider'),description:t('Choose the service used for chat and file creation. Configure its key in the local app configuration.'),
        control:<SelectField value={settings.modelProvider} options={providers} ariaLabel={t('AI provider')}
          onChange={value=>settings.update({modelProvider:value as ModelProvider})}/>},
      {label:t('Model name'),description:t('Leave empty to use the configured default for this provider.'),
        control:<input className="settings-model-input" aria-label={t('Model name')} dir="ltr" maxLength={200}
          value={settings.modelOverrides?.[settings.modelProvider]||''}
          onChange={e=>settings.update({modelOverrides:{...settings.modelOverrides,[settings.modelProvider]:e.target.value}})}/>},
      {label:t('Agent memory'),description:t('Manage saved conversation notes.'),
        control:<button className="secondary" onClick={()=>setMemoryOpen(true)}>{t('Manage')}</button>},
      { label: t('Interface language'), description: t('Choose the language of menus and buttons.'),
        control: <SelectField value={language} options={locales.map(l => ({ value: l.code, label: l.name }))}
          onChange={setLanguage} ariaLabel={t('Interface language')}/> },
      { label: t('Accent color'), description: t('Changes buttons, highlights and focus rings across the app.'),
        control: <div className="accent-choices" role="group" aria-label={t('Accent color')}>{accents.map(accent =>
          <button type="button" key={accent.id} className={'accent-choice ' + (settings.accent === accent.id ? 'chosen' : '')}
            aria-pressed={settings.accent === accent.id} aria-label={t(accent.label)} data-tip={t(accent.label)}
            onClick={() => settings.update({ accent: accent.id })}><i style={{ background: accent.color }}/></button>)}</div> },
      { label: t('Reduce motion'), description: t('Turn off most animations and transitions.'),
        control: <Switch checked={settings.reduceMotion} onChange={reduceMotion => settings.update({ reduceMotion })}
          label={t('Reduce motion')}/> },
    ],
    editor: [
      { label: t('Editor font size'), description: t('Document content stays unchanged.'),
        control: <div className="segmented" role="group" aria-label={t('Editor font size')}>{sizes.map(size =>
          <button type="button" key={size} className={settings.editorFontSize === size ? 'chosen' : ''}
            aria-pressed={settings.editorFontSize === size} onClick={() => settings.update({ editorFontSize: size })}>{t(size[0].toUpperCase() + size.slice(1))}</button>)}</div> },
      { label: t('Spell check'), description: t('Underline spelling mistakes while typing.'),
        control: <Switch checked={settings.spellcheck} onChange={spellcheck => settings.update({ spellcheck })}
          label={t('Spell check')}/> },
      { label: t('Word count'), description: t('Show word count in the status bar.'),
        control: <Switch checked={settings.showWordCount} onChange={showWordCount => settings.update({ showWordCount })}
          label={t('Word count')}/> },
    ],
    documents: [
      { label: t('Default PDF design'), description: t('Used when you create a new PDF document.'),
        control: <SelectField value={defaultTemplate} ariaLabel={t('Default PDF design')}
          options={templateCatalog.map(item => ({ value: item.id, label: t(item.label) }))}
          onChange={value => setDefaultTemplate(value as TemplateId)}/> },
      { label: t('Default Word template'), description: t('Used when you create a new Word document.'),
        control: <SelectField value={defaultWordTemplate} ariaLabel={t('Default Word template')}
          options={wordTemplateOptions} onChange={setDefaultWordTemplate}/> },
      { label: t('Default Excel template'), description: t('Used when you create a new Excel spreadsheet.'),
        control: <SelectField value={defaultExcelTemplate} ariaLabel={t('Default Excel template')}
          options={excelTemplateOptions} onChange={setDefaultExcelTemplate}/> },
      { label: t('Open preview on open'), description: t('Show the editable preview automatically when a document opens.'),
        control: <Switch checked={settings.autoOpenPreview} onChange={autoOpenPreview => settings.update({ autoOpenPreview })}
          label={t('Open preview on open')}/> },
      { label: t('Show cover page by default'), description: t('Cover page is shown for new documents that support a cover.'),
        control: <Switch checked={settings.defaultShowCover} onChange={defaultShowCover => settings.update({ defaultShowCover })}
          label={t('Show cover page by default')}/> },
    ],
    about: [],
  };

  const needle = query.trim().toLowerCase();
  const match = (row: Row) => !needle || (row.label + ' ' + row.description).toLowerCase().includes(needle);
  const visiblePages = useMemo(() => pages.map(item => ({ ...item, rows: rows[item.id].filter(match) }))
    .filter(item => !needle || item.rows.length), [rows, needle]);
  const current = pages.find(item => item.id === page)!;

  return <div className="settings-page">
    {memoryOpen&&<AgentMemoryDialog onClose={()=>setMemoryOpen(false)}/>}
    <aside className="settings-nav" aria-label={t('Settings')}>
      <button className="settings-back" onClick={onBack}>{dir === 'rtl' ? <ArrowRight size={16}/> : <ArrowLeft size={16}/>} {t('Back to app')}</button>
      <div className="settings-search"><Search size={15}/><input value={query} onChange={e => setQuery(e.target.value)}
        placeholder={t('Search settings…')} aria-label={t('Search settings…')} dir="auto"/></div>
      <div className="settings-nav-group">{t('App')}</div>
      {pages.map(item => <button key={item.id} className={'settings-tab ' + (!needle && page === item.id ? 'selected' : '')}
        aria-current={!needle && page === item.id ? 'page' : undefined}
        onClick={() => { setQuery(''); setPage(item.id); }}>{t(item.label)}</button>)}
    </aside>
    <div className="settings-body">
      <div className="settings-content">
        {needle ? <section className="settings-section">
          <h1>{t('Settings')}</h1>
          {!visiblePages.length && <p className="settings-empty">{t('No settings found')}</p>}
          {visiblePages.map(item => item.rows.map(row => <SettingRow key={row.label} row={row}/>))}
        </section> : <>
          <header className="settings-head"><h1>{t(current.label)}</h1>
            <p>{page === 'general' ? t('Changes the interface only. Document content stays unchanged.')
              : page === 'editor' ? t('Every change is saved on this device right away.')
              : page === 'documents' ? t('Defaults for new documents and the preview.') : t('Data is stored on this device only.')}</p>
          </header>
          {page === 'about' ? <section className="settings-section">
            <img className="settings-wordmark" src={folioWordmark} alt={brand.name}/>
            <SettingRow row={{ label: brand.name, description: t('A local workspace for documents, spreadsheets and PDF reports.'), control: <span className="settings-value">{t('Version')} {brand.version}</span> }}/>
            <SettingRow row={{ label: t('Autosave'), description: t('Every change is saved on this device right away.'),
              control: <span className="settings-badge">{t('On')}</span> }}/>
            <div className="settings-reset"><button className="secondary" onClick={() => { settings.reset(); setDefaultTemplate('mhd'); setDefaultWordTemplate(''); setDefaultExcelTemplate(''); }}>
              <RotateCcw size={15}/> {t('Reset settings')}</button></div>
          </section> : <section className="settings-section">
            {rows[page].map(row => <SettingRow key={row.label} row={row}/>)}
          </section>}
        </>}
      </div>
    </div>
  </div>;
}

function SettingRow({ row }: { row: Row }) {
  return <div className="setting-row">
    <div className="setting-text"><strong>{row.label}</strong><p>{row.description}</p></div>
    <div className="setting-control">{row.control}</div>
  </div>;
}

export default SettingsPage;
