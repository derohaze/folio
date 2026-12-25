import type { Editor, JSONContent } from '@tiptap/react';
import { NodeSelection, Selection, TextSelection } from '@tiptap/pm/state';

// Shared list of PDF components, drag payload and insertion helpers used by the
// editor palette and the editable preview.
export type PdfBlockId = 'title' | 'heading' | 'text' | 'table' | 'list' | 'quote' | 'break' | 'image';
export type PdfBlockDrag = { kind: 'insert'; id: PdfBlockId } | { kind: 'move'; pos: number };
export const PDF_BLOCK_MIME = 'application/x-folio-pdf-block';
const empty: JSONContent = { type: 'paragraph' };

export function pdfBlockContent(id: Exclude<PdfBlockId, 'image'>): JSONContent {
  switch (id) {
    case 'title': return { type: 'heading', attrs: { level: 1 } };
    case 'heading': return { type: 'heading', attrs: { level: 2 } };
    case 'text': return empty;
    case 'table': return { type: 'table', content: Array.from({ length: 3 }, (_, r) => ({
      type: 'tableRow', content: Array.from({ length: 3 }, () => ({ type: r ? 'tableCell' : 'tableHeader', content: [empty] })),
    })) };
    case 'list': return { type: 'bulletList', content: [{ type: 'listItem', content: [empty] }] };
    case 'quote': return { type: 'blockquote', content: [empty] };
    case 'break': return { type: 'horizontalRule', attrs: { pdfBreak: true } };
  }
}

export function selectedBlockPosition(editor: Editor) {
  const { selection, doc } = editor.state;
  const resolved = doc.resolve(selection.from);
  if (resolved.depth) return resolved.before(1);
  if (doc.nodeAt(selection.from)) return selection.from;
  let last = 0;
  doc.forEach((_, pos) => { last = pos; });
  return last;
}

export function positionAfterSelection(editor: Editor) {
  const pos = selectedBlockPosition(editor);
  const current = editor.state.doc.nodeAt(pos);
  return current ? pos + current.nodeSize : editor.state.doc.content.size;
}

function insertNode(editor: Editor, node: ReturnType<Editor['state']['schema']['nodeFromJSON']>, position: number) {
  const { state } = editor;
  let start = position, end = position;
  // Replace an empty paragraph when inserting into an empty document.
  if (state.doc.childCount === 1 && state.doc.firstChild?.type.name === 'paragraph' && !state.doc.firstChild.content.size) {
    start = 0;
    end = state.doc.firstChild.nodeSize;
  }
  const tr = state.tr.replaceWith(start, end, node);
  const after = start + node.nodeSize;
  if (after === tr.doc.content.size && !node.isTextblock) tr.insert(after, state.schema.nodes.paragraph.create());
  tr.setSelection(node.isTextblock ? Selection.near(tr.doc.resolve(Math.min(start + 1, tr.doc.content.size))) : NodeSelection.create(tr.doc, start));
  editor.view.dispatch(tr.scrollIntoView());
  editor.view.focus();
}

export function insertPdfBlock(editor: Editor, id: PdfBlockId, position: number) {
  if (id === 'image') return;
  insertNode(editor, editor.state.schema.nodeFromJSON(pdfBlockContent(id)), position);
}

export function insertPdfImage(editor: Editor, src: string, position: number) {
  const node = editor.state.schema.nodes.pdfImage.create({ src, pdfWidth: 100, pdfAlign: 'center' });
  insertNode(editor, node, position);
}

type PMDoc = Editor['state']['doc'];
const TEXT_BLOCK_SEP = '\n', TEXT_LEAF = '\ufffc';
const textOf = (doc: PMDoc) => doc.textBetween(0, doc.content.size, TEXT_BLOCK_SEP, TEXT_LEAF);
const textLengthAt = (doc: PMDoc, pos: number) =>
  doc.textBetween(0, Math.max(0, Math.min(pos, doc.content.size)), TEXT_BLOCK_SEP, TEXT_LEAF).length;
function mapTextOffset(oldText: string, newText: string, offset: number) {
  const min = Math.min(oldText.length, newText.length);
  let prefix = 0;
  while (prefix < min && oldText[prefix] === newText[prefix]) prefix++;
  let suffix = 0;
  while (suffix < min - prefix && oldText[oldText.length - 1 - suffix] === newText[newText.length - 1 - suffix]) suffix++;
  if (offset <= prefix) return offset;
  if (offset >= oldText.length - suffix) return offset + (newText.length - oldText.length);
  return prefix;
}
function positionAtTextOffset(doc: PMDoc, offset: number) {
  const total = textOf(doc).length;
  const target = Math.max(0, Math.min(offset, total));
  let low = 0, high = doc.content.size;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (textLengthAt(doc, mid) >= target) high = mid; else low = mid + 1;
  }
  return low;
}
// Apply an external content change without losing the cursor: the update is
// applied even while the editor is focused, then the caret is mapped through
// the text change (not its raw position) so an insertion before the cursor
// does not move it to another place.
export function syncEditorContent(editor: Editor, html: string) {
  if (editor.getHTML() === html) return;
  const oldDoc = editor.state.doc;
  const oldText = textOf(oldDoc);
  const oldFrom = textLengthAt(oldDoc, editor.state.selection.from);
  const oldTo = textLengthAt(oldDoc, editor.state.selection.to);
  editor.commands.setContent(html, { emitUpdate: false });
  const newDoc = editor.state.doc;
  const newText = textOf(newDoc);
  const from = positionAtTextOffset(newDoc, mapTextOffset(oldText, newText, oldFrom));
  const to = positionAtTextOffset(newDoc, mapTextOffset(oldText, newText, oldTo));
  try {
    const selection = TextSelection.create(newDoc, from, Math.max(from, to));
    editor.view.dispatch(editor.state.tr.setSelection(selection));
  } catch {
    try { editor.view.dispatch(editor.state.tr.setSelection(Selection.near(newDoc.resolve(from)))); } catch { /* Keep default selection. */ }
  }
}

export function movePdfBlock(editor: Editor, from: number, target: number) {
  const { state } = editor;
  const node = state.doc.nodeAt(from);
  if (!node || target === from || target === from + node.nodeSize) return;
  const tr = state.tr.delete(from, from + node.nodeSize);
  const dest = tr.mapping.map(target);
  tr.insert(dest, node);
  tr.setSelection(node.isTextblock ? Selection.near(tr.doc.resolve(Math.min(dest + 1, tr.doc.content.size))) : NodeSelection.create(tr.doc, dest));
  editor.view.dispatch(tr.scrollIntoView());
  editor.view.focus();
}
