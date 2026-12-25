import React from 'react';
import { Expand, Panel, X } from '../ui/icons';
import { useI18n } from '../i18n';
import { SelectField } from '../ui/SelectField';
import { resolveWordTheme, wordDesigns } from './wordTemplates';
import type { WordDocument } from './wordTypes';
import { WordPreview } from './WordPreview';

export function WordPreviewPane({ doc, expanded, onToggleExpanded, onClose, onChange }: {
  doc: WordDocument; expanded: boolean; onToggleExpanded: () => void; onClose: () => void;
  onChange: (doc: WordDocument) => void;
}) {
  const { t, dir } = useI18n();
  const theme = resolveWordTheme(doc);
  return <div className="preview-inner word-preview-pane">
    <div className="preview-head">
      <strong>{t('Word preview')}</strong>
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
        options={wordDesigns.map(design => ({value: design.id, label: t(design.label)}))}
        onChange={value => onChange({ ...doc, themeId: value, accent: undefined, font: undefined, coverStyle: undefined, headingStyle: undefined, tableStyle: undefined, cardStyle: undefined })}/>
    </div>
    <div className="office-preview-scroll">
      <div className="office-preview-pad"><WordPreview doc={doc}/></div>
    </div>
  </div>;
}
