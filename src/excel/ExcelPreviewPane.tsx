import React from 'react';
import { Expand, Panel, X } from '../ui/icons';
import { useI18n } from '../i18n';
import { resolveExcelTheme } from './excelStyles';
import { excelDesigns } from './excelTemplates';
import { ExcelPreview } from './ExcelPreview';
import type { ExcelWorkbook } from './excelTypes';

export function ExcelPreviewPane({ workbook, expanded, onToggleExpanded, onClose, onChange }: {
  workbook: ExcelWorkbook; expanded: boolean; onToggleExpanded: () => void; onClose: () => void;
  onChange: (workbook: ExcelWorkbook) => void;
}) {
  const { t, dir } = useI18n();
  const theme = resolveExcelTheme(workbook);
  return <div className="preview-inner excel-preview-pane">
    <div className="preview-head">
      <strong>{t('Excel preview')}</strong>
      <div className="preview-actions">
        <button className="preview-layout-toggle" onClick={onToggleExpanded}
          aria-label={t(expanded ? 'Show beside editor' : 'Reading view')}>
          {expanded ? <Panel/> : <Expand/>}<span>{t(expanded ? 'Show beside editor' : 'Reading view')}</span>
        </button>
        <button className="icon-btn" title={t('Close preview')} aria-label={t('Close preview')} onClick={onClose}><X/></button>
      </div>
    </div>
    <label className="preview-template" dir={dir}>
      <span>{t('Design')}</span>
      <select value={theme.design.id} onChange={e => onChange({ ...workbook, themeId: e.target.value, accent: undefined, font: undefined, paper: undefined })}>
        {excelDesigns.map(design => <option key={design.id} value={design.id}>{t(design.label)}</option>)}
      </select>
    </label>
    <div className="office-preview-scroll">
      <ExcelPreview workbook={workbook}/>
    </div>
  </div>;
}
