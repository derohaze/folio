import {useAgentSelection} from '../agent/selection';
import React, { useEffect, useRef, useState } from 'react';
import { useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { TableKit } from '@tiptap/extension-table';
import { useI18n } from '../i18n';
import { Modal } from '../ui/Modal';
import { Bold, Italic, List, Ordered, Quote, Undo, Redo, Table } from '../ui/icons';
import { Switch } from '../ui/Switch';
import { SelectField } from '../ui/SelectField';
import { useSettings } from '../workspace/settings';
import type { DocumentProject } from '../templates/report';
import { PdfBlockAttributes } from './pdfBlockExtension';
import { PdfImage } from './pdfImage';
import { syncEditorContent } from './pdfBlocks';
import { BlockBuilder } from './BlockBuilder';
import './block-builder.css';

function Toolbar({ editor }: { editor: ReturnType<typeof useEditor> | null }) {
  const { t, dir } = useI18n();
  const [tableOpen, setTableOpen] = useState(false);
  const [rows, setRows] = useState(3), [cols, setCols] = useState(3), [header, setHeader] = useState(true), [tableError, setTableError] = useState('');
  if (!editor) return null;
  const btn = (label: string, icon: React.ReactNode, action: () => void, active = false) =>
    <button className={'tool ' + (active ? 'active' : '')} data-tip={t(label)} aria-label={t(label)} aria-pressed={active}
      onMouseDown={e => e.preventDefault()} onClick={action}>{icon}</button>;
  const style = editor.isActive('heading', {level: 1}) ? 'h1' : editor.isActive('heading', {level: 2}) ? 'h2' : editor.isActive('heading', {level: 3}) ? 'h3' : 'p';
  return <>
    <div className="toolbar" dir="ltr">
      <div className="toolgroup">
        {btn('Undo', <Undo/>, () => editor.chain().focus().undo().run())}
        {btn('Redo', <Redo/>, () => editor.chain().focus().redo().run())}
      </div><i/>
      <SelectField compact className="style-select" ariaLabel={t('Paragraph style')} value={style}
        options={[{value: 'p', label: t('Normal text')}, {value: 'h1', label: t('Heading 1')}, {value: 'h2', label: t('Heading 2')}, {value: 'h3', label: t('Heading 3')}]}
        onChange={value => {
          if (value === 'p') editor.chain().focus().setParagraph().run();
          else editor.chain().focus().setHeading({level: Number(value.slice(1)) as 1|2|3}).run();
        }}/><i/>
      <div className="toolgroup">
        {btn('Bold', <Bold/>, () => editor.chain().focus().toggleBold().run(), editor.isActive('bold'))}
        {btn('Italic', <Italic/>, () => editor.chain().focus().toggleItalic().run(), editor.isActive('italic'))}
      </div><i/>
      <div className="toolgroup">
        {btn('Bulleted list', <List/>, () => editor.chain().focus().toggleBulletList().run(), editor.isActive('bulletList'))}
        {btn('Numbered list', <Ordered/>, () => editor.chain().focus().toggleOrderedList().run(), editor.isActive('orderedList'))}
        {btn('Quote', <Quote/>, () => editor.chain().focus().toggleBlockquote().run(), editor.isActive('blockquote'))}
        {btn('Insert table', <Table/>, () => setTableOpen(true))}
      </div>
    </div>
    {editor.isActive('table') && <div className="table-tools" dir={dir}>
      <button onMouseDown={e => e.preventDefault()} onClick={() => editor.chain().focus().addRowAfter().run()}>{t('Add row')}</button>
      <button onMouseDown={e => e.preventDefault()} onClick={() => editor.chain().focus().addColumnAfter().run()}>{t('Add column')}</button>
      <button onMouseDown={e => e.preventDefault()} onClick={() => editor.chain().focus().toggleHeaderRow().run()}>{t('Toggle header')}</button>
      <button disabled={!editor.can().deleteRow()} onMouseDown={e => e.preventDefault()} onClick={() => editor.chain().focus().deleteRow().run()}>{t('Delete row')}</button>
      <button disabled={!editor.can().deleteColumn()} onMouseDown={e => e.preventDefault()} onClick={() => editor.chain().focus().deleteColumn().run()}>{t('Delete column')}</button>
      <button onMouseDown={e => e.preventDefault()} onClick={() => editor.chain().focus().deleteTable().run()}>{t('Delete table')}</button>
    </div>}
    {tableOpen && <Modal title={t('Insert table')} onClose={() => setTableOpen(false)}>
      <form noValidate onSubmit={e => {
        e.preventDefault();
        if (!Number.isInteger(rows) || rows < 1 || rows > 20) { setTableError(t('Rows must be between 1 and 20.')); return; }
        if (!Number.isInteger(cols) || cols < 1 || cols > 12) { setTableError(t('Columns must be between 1 and 12.')); return; }
        editor.chain().focus().insertTable({rows, cols, withHeaderRow: header}).run(); setTableOpen(false); setTableError('');
      }}>
        <div className="form-grid"><label>{t('Rows')}<input type="number" min={1} max={20} value={rows} onChange={e => { setRows(Number(e.target.value)); setTableError(''); }}/></label>
          <label>{t('Columns')}<input type="number" min={1} max={12} value={cols} onChange={e => { setCols(Number(e.target.value)); setTableError(''); }}/></label></div>
        {tableError && <p className="field-error" role="alert">{tableError}</p>}
        <div className="check-label"><span>{t('Header row')}</span><Switch checked={header} onChange={setHeader} label={t('Header row')}/></div>
        <div className="dialog-actions"><button className="primary" type="submit">{t('Insert')}</button><button className="secondary" type="button" onClick={() => setTableOpen(false)}>{t('Cancel')}</button></div>
      </form>
    </Modal>}
  </>;
}
export default function Editor({ project, onChange }: { project: DocumentProject; onChange: (html: string) => void }) {
  const { t } = useI18n();
  const emitted = useRef('');
  const spellcheck = useSettings(s => s.spellcheck);
  const attributes = { class: 'prose', dir: 'auto', 'aria-label': t('Document content'), spellcheck: String(spellcheck) };
  const editor = useEditor({
    extensions: [StarterKit, TableKit.configure({table:{resizable:true, cellMinWidth:60}}), PdfBlockAttributes, PdfImage], content: project.content, immediatelyRender: false, shouldRerenderOnTransaction: true,
    editorProps: { attributes },
    onUpdate: ({ editor }) => { const html = editor.getHTML(); emitted.current = html; onChange(html); },
  });
  useEffect(() => { editor?.setOptions({editorProps: {attributes: {class: 'prose', dir: 'auto', 'aria-label': t('Document content'), spellcheck: String(spellcheck)}}}); }, [editor, t, spellcheck]);
  useEffect(() => {
    if (!editor || project.content === emitted.current || project.content === editor.getHTML()) return;
    syncEditorContent(editor, project.content);
    emitted.current = project.content;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor, project.content]);
  const range=editor?.state.selection;
  const setSelection=useAgentSelection(s=>s.setSelection);
  useEffect(()=>{
    if(!editor||!range||range.empty||!range.$from.sameParent(range.$to)||!range.$from.parent.isTextblock){
      setSelection(null);return;
    }
    const {from,to}=range, text=editor.state.doc.textBetween(from,to);
    setSelection({projectId:project.id,label:'PDF',text,replace:value=>{
      if(editor.isDestroyed||editor.state.doc.textBetween(from,to)!==text)throw Error('Selection changed');
      editor.view.dispatch(editor.state.tr.insertText(value,from,to));
    }});
    return ()=>setSelection(null);
  },[editor,range,project.id,setSelection]);
  return <div className="editor-shell"><Toolbar editor={editor}/>
    {editor && <BlockBuilder editor={editor} branded={project.template === 'mhd'}/>}
  </div>;
}
