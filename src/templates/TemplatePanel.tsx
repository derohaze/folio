import React, { useState } from 'react';
import { Check, Down, ImagePlus, Layout, Refresh, Trash } from '../ui/icons';
import { useI18n } from '../i18n';
import { Modal } from '../ui/Modal';
import { type Cover, type DocumentProject, type TemplateId, defaultCover, logoUrl, coverDate } from './report';
import { hasTemplateCover, templateCatalog, templateDesign } from './templateCatalog';
import { ColorPicker } from '../editor/ColorPicker';
import { Switch } from '../ui/Switch';
import { SelectField } from '../ui/SelectField';
import { coverForTemplate } from './templateSelection';

export function TemplateStrip({ project, onOpen }: { project: DocumentProject; onOpen: () => void }) {
  const { t } = useI18n();
  return <button className="template-trigger" onClick={onOpen} data-tip={t('Template settings')} aria-label={t('Template settings')}>
    <Layout size={15}/><span>{t(templateDesign(project.template).label)}</span><Down size={13}/>
  </button>;
}

export function TemplatePanel({ project, onSave, onClose }: {
  project: DocumentProject; onSave: (template: TemplateId, cover: Cover, showCover: boolean) => void; onClose: () => void;
}) {
  const [template, setTemplate] = useState<TemplateId>(project.template || 'plain');
  const [cover, setCover] = useState<Cover>({ ...(project.cover || defaultCover) });
  const [showCover, setShowCover] = useState(project.showCover !== false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [colorOpen, setColorOpen] = useState(false);
  const { t } = useI18n();
  const dateLang: 'ar' | 'en' = /[\u0600-\u06ff]/.test(project.content || project.title) ? 'ar' : 'en';
  const templateOptions = templateCatalog.map(({id, label}) => ({ value: id, label: t(label) }));
  const fontOptions = [{ value: 'default', label: t('Template default') }, { value: 'sans', label: t('Sans serif') }, { value: 'serif', label: t('Serif') }];
  const logo = logoUrl(cover);
  const currentAccent = cover.accent && /^#[0-9a-f]{6}$/i.test(cover.accent) ? cover.accent : templateDesign(template).accent;
  function selectTemplate(next: TemplateId) {
    setCover(c => coverForTemplate(c, template));
    setTemplate(next);
  }
  function field(key: 'title'|'brand'|'website'|'subtitle', value: string) {
    setCover(c => ({ ...c, [key]: value }));
  }
  async function upload(file?: File) {
    if (!file) return;
    setError('');
    if (!['image/png','image/jpeg','image/webp'].includes(file.type) || file.size > 5_000_000) {
      setError(t('Choose a PNG, JPG or WebP under 5 MB.')); return;
    }
    setLoading(true);
    const url = URL.createObjectURL(file);
    try {
      const image = new Image(); image.src = url; await image.decode();
      const scale = Math.min(1, 1000 / Math.max(image.width, image.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw Error('Canvas unavailable');
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const png = canvas.toDataURL('image/png');
      if (png.length > 6_000_000) throw Error('Image too large');
      setCover(c => ({ ...c, logo: png }));
    } catch { setError(t('Could not read the image. Try another file.')); }
    finally { URL.revokeObjectURL(url); setLoading(false); }
  }
  return     <Modal title={t('Template settings')} onClose={onClose} className="template-dialog">
      <p className="dialog-caption">{t('Choose a page design, and show or hide the cover.')}</p>
      <div className="field-label">{t('Template')}<SelectField value={template} options={templateOptions}
        onChange={value => selectTemplate(value as TemplateId)} ariaLabel={t('Template')}/></div>
      {hasTemplateCover(template) && <div className="check-label"><span>{t('Show cover page')}</span>
        <Switch checked={showCover} onChange={setShowCover} label={t('Show cover page')}/></div>}
      {hasTemplateCover(template) && showCover && <>
        {template === 'mhd' &&
        <div className="cover-settings">
          <div className="cover-mini">
            {logo && <img src={logo} alt={t('Cover logo')}/>}<strong>{cover.title}</strong><span>{cover.brand}</span><small>{cover.website}</small>
            <small>{cover.subtitle}</small><small>{coverDate(cover, dateLang)}</small>
          </div>
          <div className="logo-settings"><strong>{t('Cover logo')}</strong><p>{t('Optional. Upload a client logo or remove it.')}</p>
            <label className="secondary upload-label"><ImagePlus size={16}/> {t('Upload logo')}
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => { void upload(e.target.files?.[0]); e.target.value = ''; }}/>
            </label>
            <div className="logo-actions"><button onClick={() => setCover(c => ({ ...c, logo: null }))} disabled={!logo}><Trash size={14}/> {t('Remove')}</button>
              <button onClick={() => setCover(c => ({ ...c, logo: null }))}><Refresh size={14}/> {t('Default')}</button></div>
            <small>PNG, JPG, WebP · 5 MB</small>
          </div>
        </div>}
        <div className="cover-fields">
          <label>{t('Cover title')}<input value={cover.title} onChange={e => field('title', e.target.value)} dir="auto"/></label>
          <label>{t('Organization')}<input value={cover.brand} onChange={e => field('brand', e.target.value)} dir="auto"/></label>
          <label>{t('Website')}<input value={cover.website} onChange={e => field('website', e.target.value)} dir="ltr"/></label>
          <label>{t('Report description')}<input value={cover.subtitle} onChange={e => field('subtitle', e.target.value)} dir="auto"/></label>
          <label>{t('Cover date')}<input value={cover.date ?? ''} placeholder={coverDate(undefined, dateLang)} onChange={e => setCover(c => ({ ...c, date: e.target.value || undefined }))} dir="auto"/></label>
        </div>
      </>}
      <div className="document-style-fields">
        <strong>{t('Document style')}</strong>
        <div className="field-label">{t('Typography')}<SelectField value={cover.font || 'default'} options={fontOptions}
          onChange={value => setCover(c => ({...c, font: value === 'default' ? undefined : value as 'sans'|'serif'}))} ariaLabel={t('Typography')}/></div>
        <button type="button" className="color-trigger" aria-expanded={colorOpen} onClick={() => setColorOpen(v => !v)}>
          <i style={{background:currentAccent}}/>{t('Accent color')}</button>
        {colorOpen && <ColorPicker value={currentAccent} onChange={accent => setCover(c => ({...c, accent}))}/>}
        {cover.accent && <button type="button" className="reset-style" onClick={() => setCover(c => ({...c, accent:undefined}))}>{t('Reset style')}</button>}
      </div>
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="dialog-actions"><button className="primary" disabled={loading} onClick={() => onSave(template, cover, showCover)}><Check size={16}/> {t('Save settings')}</button>
        <button className="secondary" onClick={onClose}>{t('Cancel')}</button></div>
  </Modal>;
}
