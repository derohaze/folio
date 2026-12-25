import type { Cover, DocumentProject } from './report';
import { templateDesign, type TemplateId } from './templateCatalog';

export function coverForTemplate(cover: Cover, previous: TemplateId | undefined): Cover {
  const design = templateDesign(previous);
  return {...cover,
    accent: !cover.accent || cover.accent.toLowerCase() === design.accent ? undefined : cover.accent,
    font: !cover.font || cover.font === design.font ? undefined : cover.font,
  };
}

export function selectProjectTemplate(project: DocumentProject, next: TemplateId) {
  const cover = project.cover || {title: project.title, brand: '', website: '', subtitle: ''};
  return {template: next, cover: coverForTemplate(cover, project.template)};
}
