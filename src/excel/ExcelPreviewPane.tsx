import React from 'react';
import { Expand, Panel, X } from '../ui/icons';
import { useI18n } from '../i18n';
import { SelectField } from '../ui/SelectField';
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
      <ExcelPreview workbook={workbook}/>
    </div>
  </div>;
}
