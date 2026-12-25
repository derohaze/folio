import { Extension } from '@tiptap/react';
import { normalizePdfStyle, readPdfStyle, styleCss } from './pdfBlockStyle';

export const PdfBlockAttributes = Extension.create({
  name: 'pdfBlockAttributes',
  addGlobalAttributes() {
    return [{
      types: ['paragraph', 'heading', 'table', 'bulletList', 'orderedList', 'blockquote', 'horizontalRule'],
      attributes: {
        pdfStyle: {
          default: null,
          parseHTML: element => {
            const value = readPdfStyle(element);
            return Object.keys(value).length ? value : null;
          },
          renderHTML: attributes => {
            const value = normalizePdfStyle(attributes.pdfStyle);
            return Object.keys(value).length ? {'data-pdf-style': JSON.stringify(value), style: styleCss(value)} : {};
          },
        },
        pdfBreak: {
          default: false,
          parseHTML: element => element.getAttribute('data-pdf-break') === 'true',
          renderHTML: attributes => attributes.pdfBreak ? {'data-pdf-break': 'true'} : {},
        },
      },
    }];
  },
});
