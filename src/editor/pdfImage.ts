import { Node, mergeAttributes } from '@tiptap/react';

// A block-level image inside a PDF document. The image is stored inline as a
// data URL so preview and export work without extra files.
export const PdfImage = Node.create({
  name: 'pdfImage',
  group: 'block',
  atom: true,
  draggable: true,
  selectable: true,
  addAttributes() {
    return {
      src: {
        default: null,
        parseHTML: element => element.getAttribute('src'),
        renderHTML: attributes => attributes.src ? { src: attributes.src } : {},
      },
      pdfWidth: {
        default: 100,
        parseHTML: element => {
          const value = Number(element.getAttribute('data-pdf-width'));
          return Number.isFinite(value) && value > 0 ? Math.max(5, Math.min(100, value)) : 100;
        },
        renderHTML: attributes => ({ 'data-pdf-width': String(attributes.pdfWidth ?? 100) }),
      },
      pdfAlign: {
        default: 'center',
        parseHTML: element => {
          const value = element.getAttribute('data-pdf-align');
          return value === 'left' || value === 'right' ? value : 'center';
        },
        renderHTML: attributes => ({ 'data-pdf-align': attributes.pdfAlign || 'center' }),
      },
    };
  },
  parseHTML() {
    return [{ tag: 'img[data-pdf-image]' }, { tag: 'img' }];
  },
  renderHTML({ node, HTMLAttributes }) {
    const width = Math.max(5, Math.min(100, Number(node.attrs.pdfWidth) || 100));
    const align = node.attrs.pdfAlign === 'left' || node.attrs.pdfAlign === 'right' ? node.attrs.pdfAlign : 'center';
    return ['img', mergeAttributes(HTMLAttributes, {
      'data-pdf-image': 'true',
      class: 'pdf-image',
      style: `width:${width}%`,
      'data-pdf-align': align,
    })];
  },
});
