import React, {useEffect} from 'react';
import { Expand, Panel, X } from '../ui/icons';
import { useI18n } from '../i18n';
import { SelectField } from '../ui/SelectField';
import { resolveExcelTheme } from './excelStyles';
import { excelDesigns } from './excelTemplates';
import { ExcelPreview } from './ExcelPreview';
import type { ExcelWorkbook } from './excelTypes';
import {colToLetter,isFormula} from './excelTypes';
import {useAgentSelection} from '../agent/selection';

export function ExcelPreviewPane({ workbook, projectId, expanded, onToggleExpanded, onClose, onChange }: {
  projectId:string;
  workbook: ExcelWorkbook; expanded: boolean; onToggleExpanded: () => void; onClose: () => void;
  onChange: (workbook: ExcelWorkbook) => void;
}) {
  const { t, dir } = useI18n();
  const theme = resolveExcelTheme(workbook);
  const {selection,setSelection}=useAgentSelection();
  useEffect(()=>()=>setSelection(null),[projectId,setSelection]);
  return <div className="preview-inner excel-preview-pane">
    <div className="preview-head">
      <strong>{t('Excel preview')}</strong>
      <div className="preview-actions">
        <button className="preview-layout-toggle" onClick={onToggleExpanded}
          aria-label={t(expanded ? 'Show beside editor' : 'Reading view')}>
          {expanded ? <Panel/> : <Expand/>}<span>{t(expanded ? 'Show beside editor' : 'Reading view')}</span>
        </button>
        <button className="icon-btn" data-tip={t('Close preview')} aria-label={t('Close preview')} onClick={onClose}><X/></button>
      </div>
    </div>
    <div className="preview-template" dir={dir}>
      <span>{t('Design')}</span>
      <SelectField compact value={theme.design.id} ariaLabel={t('Design')}
        options={excelDesigns.map(design => ({value: design.id, label: t(design.label)}))}
        onChange={value => onChange({ ...workbook, themeId: value, accent: undefined, font: undefined, paper: undefined })}/>
    </div>
    <div className="office-preview-scroll">
      <ExcelPreview workbook={workbook} selectedCell={selection?.projectId===projectId&&selection.sheet!==undefined&&selection.row!==undefined&&selection.column!==undefined?
        {sheet:selection.sheet,row:selection.row,column:selection.column,text:selection.text}:null}
        onSelectCell={cell=>setSelection(isFormula(cell.text)?null:{projectId,...cell,label:colToLetter(cell.column)+(cell.row+1)})}/>
    </div>
  </div>;
}
