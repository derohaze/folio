import { templateCatalog, type TemplateId } from './templateCatalog';
export { templateCatalog } from './templateCatalog';

const pageFiles = import.meta.glob<string>('../assets/template-previews/*-[0-9]*.png', {
  eager: true, query: '?url', import: 'default',
});
const pdfFiles = import.meta.glob<string>('../assets/template-previews/*.pdf', {
  eager: true, query: '?url', import: 'default',
});
export const templateImages = Object.fromEntries(templateCatalog.map(d => [d.id, [] as string[]])) as Record<TemplateId, string[]>;
for (const [path, url] of Object.entries(pageFiles)) {
  const match = path.match(/([^/]+)-(\d+)\.png$/);
  if (match && match[1] in templateImages) templateImages[match[1] as TemplateId][Number(match[2]) - 1] = url;
}
const pdfUrls = Object.fromEntries(templateCatalog.map(d => [d.id, pdfFiles['../assets/template-previews/' + d.id + '.pdf']])) as Record<TemplateId, string>;
const previews = new Map<TemplateId, Promise<Uint8Array>>();

// Previews ship with the app and never invoke the compiler when opened.
export function templatePreviewPdf(id: TemplateId): Promise<Uint8Array> {
  let result = previews.get(id);
  if (!result) {
    result = fetch(pdfUrls[id]).then(async response => {
      if (!response.ok) throw Error('Could not load bundled template preview');
      return new Uint8Array(await response.arrayBuffer());
    }).catch(error => { previews.delete(id); throw error; });
    previews.set(id, result);
  }
  return result;
}
