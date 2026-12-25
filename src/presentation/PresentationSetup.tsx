import React, {useMemo, useState} from 'react';
import {useI18n} from '../i18n';
import {Modal} from '../ui/Modal';
import {SelectField} from '../ui/SelectField';
import {createDeck, requestedSlideCount} from './generate';
import {importSourceFile, makeSource, readLogo, type ImportedWorkbook} from './source';
import {nextBatch, type Deck} from './deck';
import {presentationFormats, presentationSourceAccept} from '../workspace/formatCapabilities';
import './presentation.css';

export function PresentationSetup({initialBrief = '', onClose, onCreate}: {
  initialBrief?: string; onClose: () => void; onCreate: (title: string, deck: Deck) => Promise<void>;
}) {
  const {t, language:uiLanguage} = useI18n();
  const [title,setTitle] = useState('');
  const [brief,setBrief] = useState(initialBrief);
  const [language,setLanguage] = useState<'ar'|'en'>(uiLanguage === 'ar' ? 'ar' : 'en');
  const [count,setCount] = useState(requestedSlideCount(initialBrief));
  const [book,setBook] = useState<ImportedWorkbook | null>(null);
  const [sheet,setSheet] = useState('');
  const [labelColumn,setLabelColumn] = useState(1), [valueColumn,setValueColumn] = useState(2);
  const [first,setFirst] = useState(2), [last,setLast] = useState(5);
  const [unit,setUnit] = useState('');
  const [brand,setBrand] = useState<{logo:string; accent:string} | null>(null);
  const [error,setError] = useState(''), [busy,setBusy] = useState(false);
  const source = useMemo(() => {
    if (!book) return null;
    try { return makeSource(book,sheet,labelColumn,valueColumn,first,last,unit); } catch { return null; }
  },[book,sheet,labelColumn,valueColumn,first,last,unit]);
  async function loadBook(file?: File) {
    if (!file) return;
    setBusy(true); setError('');
    try {
      const imported = await importSourceFile(file), firstSheet = imported.sheets[0];
      setBook(imported); setSheet(firstSheet.name);
      setFirst(2); setLast(Math.max(2,firstSheet.rows.length));
      if (!title) setTitle(file.name.replace(/\.(xlsx|csv|txt)$/i,''));
    } catch (e) { setError(t('Could not read the source.') + ' ' + (e instanceof Error ? t(e.message) : '')); }
    finally { setBusy(false); }
  }
  async function loadBrand(file?: File) {
    if (!file) return;
    try { setBrand(await readLogo(file)); setError(''); }
    catch { setError(t('Could not read the logo.')); }
  }
  async function loadBrief(file?: File) {
    if (!file) return;
    if (!/\.txt$/i.test(file.name) || file.size > 65536) { setError(t('Choose a TXT file up to 64 KB.')); return; }
    try {
      const content = await file.text(); setBrief(content); setCount(requestedSlideCount(content, count)); setError('');
      if (/[\u0600-\u06ff]/.test(content)) setLanguage('ar');
    } catch { setError(t('Could not read the file.')); }
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!source || !title.trim()) { setError(t('Enter a title and select a valid data range.')); return; }
    setBusy(true); setError('');
    try {
      const deck = createDeck(source,{title,language,count,logo:brand?.logo,accent:brand?.accent});
      await onCreate(title.trim(),nextBatch(deck)); onClose();
    } catch (e) { setError(e instanceof Error ? t(e.message) : t('Could not create presentation.')); }
    finally { setBusy(false); }
  }
  return <Modal title={t('Create presentation')} onClose={onClose} className="presentation-setup">
    <form onSubmit={e => { void submit(e); }}>
      <label className="field-label">{t('Presentation title')}<input value={title} onChange={e => setTitle(e.target.value)} dir="auto" required/></label>
      <label className="field-label">{t('Data source (XLSX, CSV or TSV TXT)')}<input type="file" accept={presentationSourceAccept} disabled={busy}
        onChange={e => { void loadBook(e.target.files?.[0]); e.target.value = ''; }}/></label>
      {book && <fieldset className="presentation-fields">
        <legend>{t('Source range')}</legend>
        <div className="field-label">{t('Sheet')}<SelectField value={sheet} ariaLabel={t('Sheet')}
          options={book.sheets.map(s => ({value:s.name,label:s.name}))}
          onChange={name => {setSheet(name); setLast(Math.max(2,book.sheets.find(s => s.name === name)?.rows.length || 2));}}/></div>
        {([
          ['Label column',labelColumn,setLabelColumn], ['Value column',valueColumn,setValueColumn],
          ['First row',first,setFirst], ['Last row',last,setLast],
        ] as const).map(([label,value,set]) => <label key={label} className="field-label">{t(label)}
          <input type="number" min={1} max={label.includes('column') ? 100 : 10000} value={value}
            onChange={e => set(Number(e.target.value))}/></label>)}
        <label className="field-label">{t('Unit')}<input value={unit} maxLength={40} onChange={e => setUnit(e.target.value)} dir="auto"/></label>
        {source ? <div className="source-sample" aria-label={t('Source preview')}>
          {source.rows.slice(0,8).map(row => <div key={row.id}><span dir="auto">{row.label}</span><strong>{row.value}</strong></div>)}
          {source.rows.length > 8 && <small>+ {source.rows.length-8}</small>}
        </div> : <p role="status">{t('Select unique labels and numeric values without formulas.')}</p>}
      </fieldset>}
      <label className="field-label">{t('Brand logo')}<input type="file" accept="image/png,image/jpeg,image/webp"
        onChange={e => { void loadBrand(e.target.files?.[0]); }}/></label>
      {brand && <img className="brand-sample" src={brand.logo} alt={t('Brand logo')}/>}
      <label className="field-label">{t('Instructions TXT')}<input type="file" accept=".txt"
        onChange={e => { void loadBrief(e.target.files?.[0]); }}/></label>
      <label className="field-label">{t('Instructions')}<textarea value={brief} rows={2} dir="auto"
        onChange={e => {setBrief(e.target.value); setCount(requestedSlideCount(e.target.value,count));}}/></label>
      <div className="presentation-fields">
        <label className="field-label">{t('Slide count')}<input type="number" min={5} max={100} value={count}
          onChange={e => setCount(Number(e.target.value))}/></label>
        <div className="field-label">{t('Presentation language')}<SelectField value={language} ariaLabel={t('Presentation language')}
          options={[{value:'ar',label:'العربية'},{value:'en',label:'English'}]} onChange={v => setLanguage(v as 'ar'|'en')}/></div>
      </div>
      <p className="presentation-hint">{t('Local generation uses the selected data, title, slide count and language.')}</p>
      <details className="presentation-formats"><summary>{t('Presentation format support')}</summary>
        <p>{t('Conservative editing of existing Office packages is unavailable in this workflow.')}</p>
        <dl>{presentationFormats.map(format => <div key={format.format}>
          <dt>{format.format}</dt><dd>{t(format.note)}</dd>
        </div>)}</dl>
      </details>
      {error && <p role="alert" className="field-error">{error}</p>}
      <div className="dialog-actions"><button className="primary" type="submit" disabled={busy || !source}>{t('Create presentation')}</button>
        <button className="secondary" type="button" onClick={onClose}>{t('Cancel')}</button></div>
    </form>
  </Modal>;
}
