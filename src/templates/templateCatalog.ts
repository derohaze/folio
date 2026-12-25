import { packIdentities } from './packTemplates';

// Each design is used by both the PDF renderer and the template library.
export const templateCatalog = [
  {id: 'mhd', label: 'Report template', kind: 'legacy', accent: '#197c68', font: 'sans'},
  {id: 'plain', label: 'Simple document', kind: 'plain', accent: '#28233f', font: 'sans'},
  {id: 'tidal', label: 'Tidal Waves', kind: 'modern', accent: '#087e83', secondary: '#56b8aa', ink: '#17363c', icon: 'globe', font: 'sans'},
  {id: 'aurora', label: 'Aurora', kind: 'modern', accent: '#6545a5', secondary: '#ca80b4', ink: '#30234c', icon: 'sparkles', font: 'sans'},
  {id: 'blueprint', label: 'Blueprint', kind: 'modern', accent: '#205eaa', secondary: '#64a9d9', ink: '#183453', icon: 'layers', font: 'sans'},
  {id: 'terra', label: 'Terra Arch', kind: 'modern', accent: '#a34f36', secondary: '#d49b69', ink: '#492d27', icon: 'leaf', font: 'serif'},
  {id: 'folio', label: 'Editorial Folio', kind: 'modern', accent: '#816020', secondary: '#c4a36a', ink: '#292b35', icon: 'book', font: 'serif'},
  {id: 'pulse', label: 'Pulse', kind: 'modern', accent: '#b94253', secondary: '#ec9175', ink: '#472333', icon: 'chart', font: 'sans'},
  {id: 'orbit', label: 'Orbit', kind: 'modern', accent: '#384ca4', secondary: '#899ce5', ink: '#202c56', icon: 'target', font: 'sans'},
  {id: 'studio', label: 'Studio Grid', kind: 'modern', accent: '#426b28', secondary: '#a0bd53', ink: '#263623', icon: 'idea', font: 'sans'},
  {id: 'horizon', label: 'Horizon', kind: 'modern', accent: '#166b96', secondary: '#51a6bc', ink: '#173d54', icon: 'compass', font: 'sans'},
  {id: 'prism', label: 'Prism', kind: 'modern', accent: '#8b3981', secondary: '#c96b99', ink: '#402448', icon: 'briefcase', font: 'serif'},
  {id: 'editorial', label: 'Editorial Magazine', kind: 'modern', accent: '#9f2d20', secondary: '#d9b36c', ink: '#241a17', icon: 'book', font: 'serif'},
  {id: 'poster', label: 'Poster Bold', kind: 'modern', accent: '#ff5a1f', secondary: '#ffd23f', ink: '#16123f', icon: 'sparkles', font: 'sans'},
  {id: 'swiss', label: 'Swiss Grid', kind: 'modern', accent: '#e11d2e', secondary: '#a1a1aa', ink: '#111113', icon: 'layers', font: 'sans'},
  ...packIdentities.map(design => ({id: design.id, label: design.label, kind: 'modern' as const, accent: design.accent,
    secondary: design.secondary, ink: design.ink, icon: design.icon, font: design.font})),
] as const;

export type TemplateId = typeof templateCatalog[number]['id'];
export type TemplateDesign = typeof templateCatalog[number];
export type ModernDesign = Extract<TemplateDesign, {kind: 'modern'}>;
export function templateDesign(id?: TemplateId): TemplateDesign {
  return templateCatalog.find(d => d.id === id) || templateCatalog[1];
}
export function hasTemplateCover(id?: TemplateId) {
  return templateDesign(id).kind !== 'plain';
}
