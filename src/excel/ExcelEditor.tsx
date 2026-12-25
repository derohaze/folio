import {useAgentSelection} from '../agent/selection';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ImagePlus, Palette, Plus, Trash2 } from 'lucide-react';
import { readImageFile } from '../editor/imageTools';
import { Modal } from '../ui/Modal';
import { SelectField } from '../ui/SelectField';
import { useI18n } from '../i18n';
import { displayExcelValue, excelPaper, excelVisual, resolveExcelTheme } from './excelStyles';
import { excelDesigns } from './excelTemplates';
import { evaluateSheet } from './formula';
import {
  cellRef, insertDataRow, lastDataRow, parseCellInput,
  type ExcelCell, type ExcelFont, type ExcelMerge, type ExcelSheet, type ExcelSheetImage, type ExcelWorkbook,
} from './excelTypes';
import { ExcelPreview } from './ExcelPreview';

const rawText = (value: ExcelCell['v']) => value === undefined ? '' : String(value);

function DesignPanel({ workbook, onChange, onClose }: { workbook: ExcelWorkbook; onChange: (workbook: ExcelWorkbook) => void; onClose: () => void }) {
  const { t } = useI18n();
  const theme = resolveExcelTheme(workbook);
  const set = (patch: Partial<ExcelWorkbook>) => onChange({ ...workbook, ...patch });
  const designOptions = excelDesigns.map(design => ({value: design.id, label: t(design.label) + ' — ' + t(design.description)}));
  const fontOptions = [{value: 'default', label: t('Template default')}, {value: 'sans', label: t('Sans serif')}, {value: 'serif', label: t('Serif')}];
  return <Modal title={t('Design settings')} onClose={onClose} className="template-dialog">
    <p className="dialog-caption">{t('Choose a sheet design, colors and font.')}</p>
    <div className="field-label">{t('Sheet design')}
      <SelectField value={theme.design.id} options={designOptions} ariaLabel={t('Sheet design')}
        onChange={value => set({ themeId: value, accent: undefined, font: undefined, paper: undefined })}/>
    </div>
    <div className="xl-design-grid" style={{ marginTop: 10 }}>
      <label>{t('Accent color')}<input type="color" value={theme.accent} onChange={e => set({ accent: e.target.value })}/></label>
      <div className="select-field">{t('Typography')}
        <SelectField compact value={workbook.font || 'default'} options={fontOptions} ariaLabel={t('Typography')}
          onChange={value => set({ font: value === 'default' ? undefined : value as ExcelFont })}/>
      </div>
      <label>{t('Paper color')}<input type="color" value={excelPaper(theme.design)} onChange={e => set({ paper: e.target.value })}/></label>
    </div>
    <div className="dialog-actions"><button className="primary" onClick={onClose}><Check size={16}/> {t('Done')}</button></div>
  </Modal>;
}

function CellInput({ raw, computed, visual, active, onFocus, onCommit, inputRef }: {
  raw: ExcelCell['v']; computed: string | number | undefined; visual: ReturnType<typeof excelVisual>;
  active: boolean; onFocus: () => void; onCommit: (text: string) => void;
  inputRef?: (node: HTMLInputElement | null) => void;
}) {
  const { t } = useI18n();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const shown = editing ? draft : (raw !== undefined ? displayExcelValue(computed, visual) : '');
  return <input ref={inputRef} value={shown} aria-label={active ? t('Active cell') : undefined}
    onFocus={() => { setDraft(rawText(raw)); setEditing(true); onFocus(); }}
    onChange={e => setDraft(e.target.value)}
    onBlur={() => { setEditing(false); onCommit(draft); }}
    onKeyDown={e => {
      if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); }
      if (e.key === 'Escape') { setDraft(rawText(raw)); e.currentTarget.blur(); }
    }}/>;
}

export function ExcelEditor({ project, onChangeWorkbook }: { project: { id:string; title: string; excel?: ExcelWorkbook }; onChangeWorkbook: (workbook: ExcelWorkbook) => void }) {
  const { t } = useI18n();
  const workbook = project.excel;
  const [sheetIndex, setSheetIndex] = useState(0);
  const [activeCell, setActiveCell] = useState<{ r: number; c: number } | null>(null);
  const [designOpen, setDesignOpen] = useState(false);
  const gridRef = useRef<HTMLDivElement>(null);
  const imageInput = useRef<HTMLInputElement>(null);

  const sheet: ExcelSheet | undefined = workbook?.sheets[Math.min(sheetIndex, (workbook?.sheets.length || 1) - 1)];
  const values = useMemo(() => sheet ? evaluateSheet(sheet) : [], [sheet]);
  const merges = useMemo(() => {
    const starts = new Map<string, ExcelMerge>(), covered = new Set<string>();
    for (const m of sheet?.merges || []) {
      starts.set(m.r + ',' + m.c, m);
      for (let r = m.r; r < m.r + m.rs; r++) for (let c = m.c; c < m.c + m.cs; c++) {
        if (r !== m.r || c !== m.c) covered.add(r + ',' + c);
      }
    }
    return { starts, covered };
  }, [sheet]);

  useEffect(() => { setActiveCell(null); }, [sheetIndex]);
  if (!workbook || !sheet) return <div className="editor-shell excel-editor"><p className="wb-placeholder">{t('Loading editor…')}</p></div>;

  const theme = resolveExcelTheme(workbook);
  const paper = excelPaper(theme.design);
  const sheetCount = sheet.columns.length;

  function changeSheet(updater: (current: ExcelSheet) => ExcelSheet) {
    onChangeWorkbook({ ...workbook!, sheets: workbook!.sheets.map((item, index) => index === sheetIndex ? updater(item) : item) });
  }
  function setCellRaw(r: number, c: number, text: string) {
    const value = parseCellInput(text);
    changeSheet(current => ({
      ...current,
      rows: current.rows.map((row, r2) => {
        if (r2 !== r) return row;
        const next = Array.from({ length: sheetCount }, (_, c2) => ({ ...(row[c2] || {}) }));
        next[c] = value === undefined ? { s: next[c].s } : { s: next[c].s, v: value };
        return next;
      }),
    }));
  }
  async function addImageFile(file?: File) {
    if (!file) return;
    try {
      const picked = await readImageFile(file, 640);
      const width = Math.min(320, picked.width);
      const height = Math.max(1, Math.round(picked.height * width / Math.max(1, picked.width)));
      const image: ExcelSheetImage = { id: crypto.randomUUID(), src: picked.src, width, height };
      changeSheet(current => ({ ...current, images: [...(current.images || []), image] }));
    } catch { /* Unsupported or unreadable image. */ }
  }
  function removeImage(id: string) {
    changeSheet(current => ({ ...current, images: (current.images || []).filter(image => image.id !== id) }));
  }
  function addRow() {
    const after = lastDataRow(sheet!);
    changeSheet(current => insertDataRow(current, after));
    setActiveCell({ r: after + 1, c: 0 });
    requestAnimationFrame(() => {
      const input = gridRef.current?.querySelector<HTMLInputElement>(`input[data-cell="${after + 1},0"]`);
      input?.focus();
    });
  }
  function focusNext(r: number, c: number) {
    let next = r + 1;
    while (next < sheet!.rows.length && merges.covered.has(next + ',' + c)) next++;
    if (next >= sheet!.rows.length) return;
    setActiveCell({ r: next, c });
    requestAnimationFrame(() => gridRef.current?.querySelector<HTMLInputElement>(`input[data-cell="${next},${c}"]`)?.focus());
  }

  const activeRaw = activeCell ? rawText(sheet.rows[activeCell.r]?.[activeCell.c]?.v) : '';
  const activeRef = activeCell ? cellRef(activeCell.r, activeCell.c) : '';
  const setSelection=useAgentSelection(s=>s.setSelection);
  useEffect(()=>{
    setSelection(activeCell&&!activeRaw.trimStart().startsWith('=')?{projectId:project.id,label:activeRef,
      text:activeRaw,sheet:sheetIndex,row:activeCell.r,column:activeCell.c}:null);
    return ()=>setSelection(null);
  },[project.id,activeRef,activeRaw,sheetIndex,activeCell,setSelection]);
  const fontFamily = theme.font === 'serif' ? "Georgia, 'Times New Roman', 'IBM Plex Sans Arabic', serif" : "'IBM Plex Sans Arabic', Inter, Tahoma, sans-serif";

  return <div className="editor-shell excel-editor">
    <input ref={imageInput} type="file" accept="image/png,image/jpeg,image/webp" style={{display:'none'}}
      onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; void addImageFile(file); }}/>
    <div className="xl-toolbar" dir="ltr">
      <span className="xl-sheet-name"><i style={{ width: 8, height: 8, borderRadius: 2, background: theme.accent, display: 'inline-block' }}/>{sheet.name}</span>
      <button className="xl-btn" onClick={addRow}><Plus size={14}/> {t('Add row')}</button>
      <button className="xl-btn" onClick={() => imageInput.current?.click()}><ImagePlus size={14}/> {t('Add image')}</button>
      <span className="xl-toolbar-spacer"/>
      <span className="word-toolbar-note">{sheet.rows.length.toLocaleString()} {t(sheet.rows.length === 1 ? 'row' : 'rows')}</span>
      <button className="xl-btn" onClick={() => setDesignOpen(true)}><Palette size={14}/> {t('Design')}</button>
    </div>
    <div className="xl-formula-bar" dir="ltr">
      <span className="xl-ref">{activeRef || '—'}</span>
      <span className="xl-fx">fx</span>
      <FormulaInput key={activeRef + ':' + activeRaw} value={activeRaw} disabled={!activeCell}
        onCommit={text => { if (activeCell) setCellRaw(activeCell.r, activeCell.c, text); }}/>
    </div>
    <div className="xl-grid-scroll" dir="ltr">
      <div className="xl-grid-shell" ref={gridRef}>
        <table className="xl-grid" dir="rtl" style={{ fontFamily, '--xl-accent': theme.accent, '--xl-paper': paper, backgroundColor: paper } as React.CSSProperties}>
          <colgroup>
            <col style={{ width: 34 }}/>
            {sheet.columns.map((width, c) => <col key={c} style={{ width: Math.round(width * 7.4 + 12) }}/>)}
          </colgroup>
          <thead>
            <tr>
              <th className="xl-corner"/>
              {sheet.columns.map((_, c) => <th key={c} className="xl-colhead">{cellRef(0, c).replace(/[0-9]+$/, '')}</th>)}
            </tr>
          </thead>
          <tbody>
            {sheet.rows.map((row, r) => {
              const height = sheet.rowHeights?.[r];
              const isEmpty = !row.some(cell => cell && (cell.v !== undefined || cell.s)) && !Array.from(merges.starts.values()).some(m => m.r === r);
              if (isEmpty) return <tr key={r} style={{ height: height ? Math.round(height * 4 / 3) : 12 }}>
                <th className="xl-rowhead">{r + 1}</th>
                <td colSpan={sheetCount} className="xl-cell xl-empty"/>
              </tr>;
              return <tr key={r} style={height ? { height: Math.round(height * 4 / 3) } : undefined}>
                <th className="xl-rowhead">{r + 1}</th>
                {sheet.columns.map((_, c) => {
                  if (merges.covered.has(r + ',' + c)) return null;
                  const merge = merges.starts.get(r + ',' + c);
                  const cell = row[c] || {};
                  const visual = excelVisual(cell.s, theme.design, theme.accent);
                  const active = activeCell?.r === r && activeCell?.c === c;
                  const style: React.CSSProperties = {
                    backgroundColor: visual.fill || paper, color: visual.color,
                    fontWeight: visual.bold ? 700 : undefined, fontStyle: visual.italic ? 'italic' : undefined,
                    fontSize: (visual.size * 4 / 3).toFixed(1) + 'px',
                    textAlign: visual.align === 'start' ? undefined : visual.align,
                    borderBottom: visual.borderBottom ? '1px solid ' + visual.borderBottom : undefined,
                    borderTop: visual.borderTop ? '2px solid ' + visual.borderTop : undefined,
                  };
                  return <td key={c} colSpan={merge?.cs} rowSpan={merge?.rs} style={style}
                    className={'xl-cell' + (active ? ' active' : '') + (visual.align === 'left' ? ' xl-num' : '') + (visual.align === 'center' ? ' xl-center' : '')}>
                    <CellInput raw={cell.v} computed={values[r]?.[c]} visual={visual} active={active}
                      inputRef={node => { if (node) node.dataset.cell = r + ',' + c; }}
                      onFocus={() => setActiveCell({ r, c })}
                      onCommit={text => { if (rawText(cell.v) !== text) setCellRaw(r, c, text); }}/>
                  </td>;
                })}
              </tr>;
            })}
          </tbody>
        </table>
        {sheet.images && sheet.images.length > 0 && <div className="xl-sheet-images xl-grid-images">
          {sheet.images.map(image => <div className="xl-image-card" key={image.id}>
            <img src={image.src} alt="" style={{width: image.width, height: image.height}}/>
            <button className="xl-image-remove" data-tip={t('Remove image')} aria-label={t('Remove image')}
              onClick={() => removeImage(image.id)}><Trash2 size={13}/></button>
          </div>)}
        </div>}
      </div>
    </div>
    <div className="xl-sheet-tabs" dir="ltr">
      {workbook.sheets.map((item, index) => <button key={index} className={'xl-sheet-tab ' + (index === sheetIndex ? 'active' : '')}
        onClick={() => setSheetIndex(index)}>{item.name}</button>)}
      <span className="xl-hint">{t('Edit a cell directly or with the formula bar. Formulas start with =')}</span>
    </div>
    {designOpen && <DesignPanel workbook={workbook} onChange={onChangeWorkbook} onClose={() => setDesignOpen(false)}/>}
  </div>;
}

function FormulaInput({ value, disabled, onCommit }: { value: string; disabled: boolean; onCommit: (text: string) => void }) {
  const { t } = useI18n();
  const [draft, setDraft] = useState(value);
  return <input className="xl-formula-input" value={disabled ? '' : draft} disabled={disabled} dir="ltr" spellCheck={false}
    placeholder={disabled ? t('Select a cell to edit its value or formula') : ''}
    onChange={e => setDraft(e.target.value)}
    onBlur={() => { if (draft !== value) onCommit(draft); }}
    onKeyDown={e => {
      if (e.key === 'Enter') { e.preventDefault(); if (draft !== value) onCommit(draft); e.currentTarget.blur(); }
      if (e.key === 'Escape') { setDraft(value); e.currentTarget.blur(); }
    }}/>;
}
