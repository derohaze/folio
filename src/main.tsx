import './legacyBrand';
import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { invoke } from '@tauri-apps/api/core';
import { save } from '@tauri-apps/plugin-dialog';
import * as Dropdown from '@radix-ui/react-dropdown-menu';
import { defaultCover, escapeHtml, projectKind, type DocumentProject } from './templates/report';
import { renderPdf } from './templates/renderPdf';
import { TemplatePanel, TemplateStrip } from './templates/TemplatePanel';
import { I18nProvider, useI18n } from './i18n';
import { canMoveFolder, type FolderItem, type ItemRef } from './ui/WorkspaceSidebar';
import { WorkspaceFrame, type WorkspaceActions, type ItemAction } from './workspace/WorkspaceFrame';
import { WorkspaceBrowser, visibleWorkspace } from './workspace/WorkspaceBrowser';
import { TemplateLibrary } from './templates/TemplateLibrary';
import type { DraftInput } from './workspace/NewDocumentDialog';
import { useWorkspace, workspaceDisplayName, type Section } from './workspace/store';
import type { TemplateId } from './templates/report';
import { hasTemplateCover } from './templates/templateCatalog';
import { selectProjectTemplate } from './templates/templateSelection';
import { blankWordDocument, wordFromTemplate, wordTemplate } from './word/wordTemplates';
import { blankWorkbook, excelFromTemplate, excelTemplate } from './excel/excelTemplates';
import { ArrowLeft } from 'lucide-react';
import { Modal } from './ui/Modal';
import { Right, More, Eye, Download, Pencil, Trash, FolderOpen, Plus } from './ui/icons';
import { desktop, enqueue, loadProjects, loadFolders, persistProject, persistFolder, removeProject, deleteFolderRemote, saveFoldersLocal } from './workspace/storage';
import { useSettings, editorFontSizes } from './workspace/settings';
import { ChatHome } from './chat/ChatHome';
import { TooltipProvider } from './ui/TooltipProvider';
import './style.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/ibm-plex-sans-arabic/400.css';
import '@fontsource/ibm-plex-sans-arabic/500.css';
import '@fontsource/ibm-plex-sans-arabic/600.css';
import './workspace/workspace.css';

const Editor = lazy(() => import('./editor/DocumentEditor'));
const NewDocumentDialog = lazy(() => import('./workspace/NewDocumentDialog').then(m => ({default: m.NewDocumentDialog})));
const PreviewPane = lazy(() => import('./ui/PreviewPane').then(m => ({default: m.PreviewPane})));
const PdfEditPreview = lazy(() => import('./editor/PdfEditPreview'));
const WordEditor = lazy(() => import('./word/WordEditor').then(m => ({default: m.WordEditor})));
const ExcelEditor = lazy(() => import('./excel/ExcelEditor').then(m => ({default: m.ExcelEditor})));
const WordPreviewPane = lazy(() => import('./word/WordPreviewPane').then(m => ({default: m.WordPreviewPane})));
const ExcelPreviewPane = lazy(() => import('./excel/ExcelPreviewPane').then(m => ({default: m.ExcelPreviewPane})));
const SettingsPage = lazy(() => import('./settings/SettingsPage'));
type DialogState = { type: 'new-document'|'new-project'|'new-folder'|'rename-project'|'rename-folder'|'delete-project'|'delete-folder'|'help'|'template'|'new-workspace'|'rename-workspace'|'tags'; id?: string; parent?: string | null; item?: ItemRef; template?: TemplateId; importFile?: boolean };
function App() {
  const { t, dir, language } = useI18n();
  const section = useWorkspace(s => s.section);
  const settingsReturnSection = useRef<Section>('home');
  const workspaceId = useWorkspace(s => s.workspaceId);
  const location = useWorkspace(s => s.locations[s.workspaceId] || 'root');
  const [projects, setProjects] = useState<DocumentProject[]>([]);
  const [folders, setFolders] = useState<FolderItem[]>([]);
  const projectsRef = useRef(projects), foldersRef = useRef(folders);
  const [selected, setSelected] = useState(''), [loaded, setLoaded] = useState(false);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [name, setName] = useState(''), [nameError, setNameError] = useState(''), [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false), [previewOpen, setPreviewOpen] = useState(false);
  const [previewData, setPreviewData] = useState<Uint8Array | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false), [previewError, setPreviewError] = useState('');
  const [refresh, setRefresh] = useState(0), [customPreviewWidth, setPreviewWidth] = useState<number | null>(null), [resizing, setResizing] = useState(false);
  const [previewMode, setPreviewMode] = useState<'edit' | 'pdf'>('edit');
  const previewWidth = customPreviewWidth ?? 45;
  const [previewExpanded, setPreviewExpanded] = useState(false);
  const split = useRef<HTMLDivElement>(null);
  const cache = useRef<{project: DocumentProject; data: Uint8Array} | null>(null);
  const previewProjectId = useRef<string | null>(null);
  const previewJob = useRef<Promise<void>>(Promise.resolve());
  const project = projects.find(p => p.id === selected);
  const visible = useMemo(() => visibleWorkspace(projects, folders, workspaceId), [projects, folders, workspaceId]);
  function replaceProjects(next: DocumentProject[]) { projectsRef.current = next; setProjects(next); }
  function replaceFolders(next: FolderItem[]) { foldersRef.current = next; setFolders(next); }
  function fail(error: unknown) { setNotice(String(error)); }
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        let next = await loadProjects();
        let dirs = await loadFolders();
        // Remove the bundled demo records that older builds saved into the workspace.
        const isDemoProject = (p: DocumentProject) => p.id.startsWith('ply-reference-document-') ||
          ((p.id === 'mhd-default' || p.id === 'sample-1') && p.template === 'mhd' && p.title === 'تقرير الأداء والتطوير الرقمي');
        const isDemoFolder = (f: FolderItem) => f.id.startsWith('ply-');
        const demoProjects = next.filter(isDemoProject), demoFolders = dirs.filter(isDemoFolder);
        for (const p of demoProjects) await removeProject(p.id);
        for (const f of demoFolders) await deleteFolderRemote(f.id);
        next = next.filter(p => !isDemoProject(p));
        dirs = dirs.filter(f => !isDemoFolder(f));
        localStorage.removeItem('folio-reference-workspace-v2');
        if (!live) return;
        replaceProjects(next); replaceFolders(dirs); setSelected(next[0]?.id || '');
      } catch (e) { if (live) fail(e); } finally { if (live) setLoaded(true); }
    })();
    return () => { live = false; };
  }, []);
  useEffect(() => {
    if (!loaded) return;
    try { saveFoldersLocal(folders); } catch (e) { fail(e); }
  }, [folders, loaded]);
  const accent = useSettings(s => s.accent), reduceMotion = useSettings(s => s.reduceMotion);
  const editorFontSize = useSettings(s => s.editorFontSize), showWordCount = useSettings(s => s.showWordCount);
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.accent = accent;
    root.dataset.reduceMotion = String(reduceMotion);
    root.style.setProperty('--editor-font-size', editorFontSizes[editorFontSize]);
  }, [accent, reduceMotion, editorFontSize]);
  useEffect(() => {
    if (!previewOpen || !project || previewMode !== 'pdf') { setPreviewLoading(false); return; }
    if (cache.current?.project === project) {
      setPreviewData(cache.current.data); setPreviewLoading(false); setPreviewError(''); return;
    }
    let live = true;
    setPreviewLoading(true); setPreviewError('');
    const timer = setTimeout(() => {
      // Typst compilation cannot be cancelled once started. Run only the latest
      // pending revision after any active compilation has finished.
      previewJob.current = previewJob.current.catch(() => {}).then(async () => {
        if (!live) return;
        try {
          const data = await renderPdf(project);
          if (!live) return;
          cache.current = {project, data}; previewProjectId.current = project.id;
          setPreviewData(data); setPreviewLoading(false);
        } catch (e) {
          if (live) { setPreviewError(String(e)); setPreviewLoading(false); }
        }
      });
    }, previewProjectId.current === project.id ? 600 : 60);
    return () => { live = false; clearTimeout(timer); };
  }, [previewOpen, project, refresh, previewMode]);
  // Autosave: every change is written on the spot, so a crash or power cut keeps the text.
  function updateProject(id: string, patch: Partial<DocumentProject>) {
    const old = projectsRef.current.find(p => p.id === id); if (!old) return;
    const next = {...old, ...patch, updatedAt: Date.now()};
    replaceProjects(projectsRef.current.map(p => p.id === id ? next : p));
    cache.current = null;
    void flushProject(id);
  }
  async function flushProject(id: string) {
    const p = projectsRef.current.find(x => x.id === id); if (!p) return;
    try { await persistProject(p); }
    catch (e) { fail(e); setNotice(t('Save failed')); }
  }
  function select(id: string) {
    if (id === selected) return;
    setSelected(id); setPreviewData(null); setPreviewError(''); cache.current = null; previewProjectId.current = null; setPreviewMode('edit');
  }
  function openDialog(value: DialogState) {
    setName(value.type === 'rename-project' ? projectsRef.current.find(p => p.id === value.id)?.title || '' :
      value.type === 'rename-folder' ? foldersRef.current.find(f => f.id === value.id)?.name || '' :
      value.type === 'rename-workspace' ? (() => { const w = useWorkspace.getState().workspaces.find(w => w.id === workspaceId); return w ? workspaceDisplayName(w, t) : ''; })() :
      value.type === 'tags' ? ((value.item?.type === 'project' ? projectsRef.current.find(p => p.id === value.item?.id)?.tags :
        foldersRef.current.find(f => f.id === value.item?.id)?.tags) || []).join(', ') : '');
    setNameError('');
    setDialog(value);
  }
  async function submitName() {
    if (!dialog || !name.trim()) return;
    const title = name.trim();
    if (dialog.type === 'new-project') {
      const f: FolderItem = {id: crypto.randomUUID(), name: title, parentId: dialog.parent || null, workspaceId, kind:'project'};
      try { await persistFolder(f); replaceFolders([...foldersRef.current, f]); useWorkspace.getState().goFolder(f.id); }
      catch (e) { fail(e); return; }
    } else if (dialog.type === 'new-workspace' || dialog.type === 'rename-workspace') {
      const store = useWorkspace.getState();
      if (dialog.type === 'new-workspace') store.addWorkspace(title); else store.renameWorkspace(title);
    } else if (dialog.type === 'rename-project' && dialog.id) {
      updateProject(dialog.id, {title}); await flushProject(dialog.id);
    } else if (dialog.type === 'new-folder' || dialog.type === 'rename-folder') {
      const old = foldersRef.current.find(f => f.id === dialog.id);
      const f: FolderItem = old ? {...old, name: title} : {id: crypto.randomUUID(), name: title, parentId: dialog.parent || null, workspaceId, kind:'folder'};
      try { await persistFolder(f); replaceFolders(old ? foldersRef.current.map(x => x.id === f.id ? f : x) : [...foldersRef.current, f]); }
      catch (e) { fail(e); return; }
    }
    setDialog(null);
  }
  async function move(item: ItemRef, target: string | null) {
    if (target && !foldersRef.current.some(f => f.id === target)) return;
    if (item.type === 'project') {
      updateProject(item.id, {folderId: target}); await flushProject(item.id);
    } else {
      const f = foldersRef.current.find(x => x.id === item.id);
      if (!f || !canMoveFolder(f.id, target, foldersRef.current)) return;
      const next = {...f, parentId: target};
      try { await persistFolder(next); replaceFolders(foldersRef.current.map(x => x.id === f.id ? next : x)); } catch (e) { fail(e); }
    }
  }
  async function saveFolder(next: FolderItem) {
    await persistFolder(next);
    replaceFolders(foldersRef.current.map(f => f.id === next.id ? next : f));
  }
  async function patchItem(item: ItemRef, patch: {favorite?: boolean; trashedAt?: number; tags?: string[]}) {
    if (item.type === 'project') {
      updateProject(item.id, patch); await flushProject(item.id);
    } else {
      const folder = foldersRef.current.find(f => f.id === item.id);
      if (folder) await saveFolder({...folder, ...patch});
    }
  }
  async function duplicateItem(item: ItemRef) {
    const stamp = Date.now();
    if (item.type === 'project') {
      const original = projectsRef.current.find(p => p.id === item.id); if (!original) return;
      const copy = {...original, id: crypto.randomUUID(), title: original.title + ' · ' + t('Copy'), updatedAt: stamp, trashedAt: undefined};
      await persistProject(copy); replaceProjects([copy, ...projectsRef.current]); return;
    }
    const original = foldersRef.current.find(f => f.id === item.id); if (!original) return;
    const ids = new Map<string, string>([[original.id, crypto.randomUUID()]]);
    const copies: FolderItem[] = [{...original, id: ids.get(original.id)!, name: original.name + ' · ' + t('Copy'), trashedAt: undefined}];
    for (let index = 0; index < copies.length; index++) {
      const sourceId = index === 0 ? original.id : [...ids.entries()].find(([, id]) => id === copies[index].id)?.[0];
      for (const child of foldersRef.current.filter(f => f.parentId === sourceId && !f.trashedAt)) {
        if (ids.has(child.id)) continue;
        const id = crypto.randomUUID(); ids.set(child.id, id);
        copies.push({...child, id, parentId: copies[index].id, trashedAt: undefined});
      }
    }
    const docs = projectsRef.current.filter(p => p.folderId && ids.has(p.folderId) && !p.trashedAt).map(p =>
      ({...p, id: crypto.randomUUID(), folderId: ids.get(p.folderId!)!, updatedAt: stamp}));
    for (const f of copies) await persistFolder(f);
    for (const p of docs) await persistProject(p);
    replaceFolders([...foldersRef.current, ...copies]); replaceProjects([...docs, ...projectsRef.current]);
  }
  async function handleItem(action: ItemAction, item: ItemRef, target?: string | null) {
    try {
      if (action === 'rename') { itemDialog('rename', item); return; }
      if (action === 'delete') { itemDialog('delete', item); return; }
      if (action === 'tags') { openDialog({type:'tags', item}); return; }
      if (action === 'move') { await move(item, target || null); return; }
      if (action === 'duplicate') { await duplicateItem(item); return; }
      const current = item.type === 'project' ? projectsRef.current.find(p => p.id === item.id) : foldersRef.current.find(f => f.id === item.id);
      if (!current) return;
      if (action === 'favorite') await patchItem(item, {favorite: !current.favorite});
      if (action === 'restore') await patchItem(item, {trashedAt: undefined});
      if (action === 'trash') {
        await patchItem(item, {trashedAt: Date.now()});
        if (section === 'editor') useWorkspace.getState().setSection('documents');
      }
    } catch (e) { fail(e); }
  }
  function openDocument(id: string) {
    const target = projectsRef.current.find(p => p.id === id);
    select(id); setPreviewMode('edit'); setPreviewOpen(useSettings.getState().autoOpenPreview && !!target);
    const store = useWorkspace.getState(); store.addRecent(id); store.setSection('editor');
  }
  async function createFromTemplate(kind: 'pdf' | 'word' | 'excel', id: string) {
    if (kind === 'pdf') { openDialog({type:'new-document', template: id as TemplateId}); return; }
    try {
      const p: DocumentProject = kind === 'word'
        ? {id: crypto.randomUUID(), title: t(wordTemplate(id).label), content: '', kind: 'word', word: wordFromTemplate(id, language), updatedAt: Date.now(), workspaceId, folderId: null}
        : {id: crypto.randomUUID(), title: t(excelTemplate(id).label), content: '', kind: 'excel', excel: excelFromTemplate(id, language), updatedAt: Date.now(), workspaceId, folderId: null};
      await persistProject(p); replaceProjects([p, ...projectsRef.current]); openDocument(p.id);
    } catch (e) { fail(e); }
  }
  async function createDocument(draft: DraftInput) {
    const p: DocumentProject = {...draft, id: crypto.randomUUID(), updatedAt: Date.now(), workspaceId, folderId: dialog?.parent || null};
    await persistProject(p); replaceProjects([p, ...projectsRef.current]); openDocument(p.id);
  }
  const actions: WorkspaceActions = {
    item: (action, item, target) => { void handleItem(action, item, target); },
    create: (kind, parent) => {
      if (kind === 'document') openDialog({type:'new-document', parent});
      else if (kind === 'import') openDialog({type:'new-document', parent, importFile:true});
      else if (kind === 'folder') openDialog({type:'new-folder', parent});
      else if (kind === 'project') openDialog({type:'new-project', parent});
      else if (kind === 'workspace') openDialog({type:'new-workspace'});
      else openDialog({type:'rename-workspace'});
    },
    settings: () => { settingsReturnSection.current = section; useWorkspace.getState().setSection('settings'); }, help: () => openDialog({type:'help'}), open: openDocument
  };
  async function saveTags(e: React.FormEvent) {
    e.preventDefault(); if (!dialog?.item) return;
    const tags = [...new Set(name.split(/[,،]/).map(x => x.trim()).filter(Boolean))].slice(0, 12);
    try { await patchItem(dialog.item, {tags}); setDialog(null); } catch (error) { fail(error); }
  }
  async function confirmDelete() {
    if (!dialog?.id) return;
    const id = dialog.id;
    try {
      if (dialog.type === 'delete-project') {
        await removeProject(id);
        const next = projectsRef.current.filter(p => p.id !== id); replaceProjects(next);
        if (selected === id) select(next[0]?.id || '');
      } else {
        const folder = foldersRef.current.find(f => f.id === id); if (!folder) return;
        await deleteFolderRemote(id);
        const moved = projectsRef.current.map(p => p.folderId === id ? {...p, folderId: folder.parentId} : p);
        replaceProjects(moved);
        replaceFolders(foldersRef.current.filter(f => f.id !== id).map(f => f.parentId === id ? {...f, parentId: folder.parentId} : f));
        await Promise.all(moved.filter(p => p.folderId === folder.parentId && projectsRef.current.some(old => old.id === p.id && old.folderId !== p.folderId)).map(p => persistProject(p)));
      }
      setDialog(null);
    } catch (e) { fail(e); }
  }
  async function exportDocument() {
    if (!project || busy) return;
    setBusy(true); setNotice('');
    try {
      const kind = projectKind(project);
      if (kind === 'pdf') {
        const data = cache.current?.project === project ? cache.current.data : await renderPdf(project);
        if (desktop) {
          const path = await save({defaultPath: project.title + '.pdf', filters: [{name:'PDF', extensions:['pdf']}]});
          if (path) { await invoke('write_pdf', {path, bytes: Array.from(data)}); setNotice(t('Exported PDF successfully')); }
        } else {
          const url = URL.createObjectURL(new Blob([data as BlobPart], {type:'application/pdf'}));
          const a = document.createElement('a'); a.href = url; a.download = project.title + '.pdf'; a.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000); setNotice(t('PDF downloaded'));
        }
        return;
      }
      setNotice(t('Preparing file…'));
      const blob = kind === 'word'
        ? await (await import('./word/wordDocx')).buildWordBlob(project.word || blankWordDocument(project.title), project.title)
        : await (await import('./excel/excelXlsx')).buildExcelBlob(project.excel || blankWorkbook(project.title));
      const extension = kind === 'word' ? 'docx' : 'xlsx';
      const fileName = project.title + '.' + extension;
      if (desktop) {
        const path = await save({defaultPath: fileName, filters: [{name: kind === 'word' ? 'Word' : 'Excel', extensions: [extension]}]});
        if (path) {
          await invoke('write_pdf', {path, bytes: Array.from(new Uint8Array(await blob.arrayBuffer()))});
          setNotice(t(kind === 'word' ? 'Exported Word successfully' : 'Exported Excel successfully'));
        } else setNotice('');
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a'); a.href = url; a.download = fileName; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        setNotice(t(kind === 'word' ? 'Word downloaded' : 'Excel downloaded'));
      }
    } catch (e) { fail(e); } finally { setBusy(false); }
  }
  function itemDialog(type: 'rename'|'delete', item: ItemRef) { openDialog({type: (type + '-' + item.type) as DialogState['type'], id: item.id}); }
  const wordCount = project ? (new DOMParser().parseFromString(project.content, 'text/html').body.textContent || '').trim().split(/\s+/).filter(Boolean).length : 0;
  const countText = (count: number, oneKey: string, manyKey: string) =>
    `${count.toLocaleString(language)} ${t(count === 1 ? oneKey : manyKey)}`;
  const statusInfo = !project ? '' : projectKind(project) === 'word'
    ? `${countText(project.word?.blocks.length || 0, 'component', 'components')} · A4`
    : projectKind(project) === 'excel'
      ? `${countText(project.excel?.sheets[0]?.rows.length || 0, 'row', 'rows')} · ${countText(project.excel?.sheets.length || 0, 'Sheet', 'Sheets')}`
      : `${countText(wordCount, 'word', 'words')} · A4`;
  const exportLabel = !project ? 'Export PDF' : projectKind(project) === 'word' ? 'Export Word' : projectKind(project) === 'excel' ? 'Export Excel' : 'Export PDF';
  const nameDialog = dialog && ['new-project','new-folder','rename-project','rename-folder','new-workspace','rename-workspace'].includes(dialog.type);
  const deleteDialog = dialog && ['delete-project','delete-folder'].includes(dialog.type);
  const dialogTitles: Record<string, string> = {'new-project':'New project','new-folder':'New folder','rename-project':'Rename document',
    'rename-folder':'Rename folder','delete-project':'Delete project?','delete-folder':'Delete folder?',
    'new-workspace':'New workspace','rename-workspace':'Rename workspace'};
  return <WorkspaceFrame projects={visible.projects} folders={visible.folders} actions={actions}>
    <div className="workspace-scene">
    {section === 'home' ? <div className="home-chat-layout">
      <header className="home-chat-header"><strong>{t('Home')}</strong></header>
        <ChatHome/>
    </div> :
      section === 'settings' ? <Suspense fallback={null}><SettingsPage onBack={() => {
      useWorkspace.getState().setSection(settingsReturnSection.current === 'settings' ? 'home' : settingsReturnSection.current);
    }}/></Suspense> :
      section === 'templates' ? <div className="browser-workspace">
        <header className="browser-toolbar"><div className="browser-breadcrumb"><strong>{t('Templates')}</strong></div></header>
        <TemplateLibrary onUse={(kind, id) => { void createFromTemplate(kind, id); }}/>
      </div> :
      section !== 'editor' ? <WorkspaceBrowser projects={visible.projects} folders={visible.folders}
        trashProjects={visible.trashProjects} trashFolders={visible.trashFolders} allFolders={visible.allFolders} actions={actions}/> :
    <main className="main">
      <header className="topbar" dir="ltr"><div className="crumb">
        <button className="icon-btn" data-tip={t('Back')} aria-label={t('Back')} onClick={() => { setPreviewOpen(false); useWorkspace.getState().setSection('documents'); }}><ArrowLeft size={17}/></button>
        <span className="divider"/><button className="crumb-link" onClick={() => useWorkspace.getState().setSection('documents')}>{t('Workspace')}</button><Right size={13}/><strong dir="auto">{project?.title || t('Projects')}</strong>
      </div><div className="actions">
        <button className={'secondary ' + (previewOpen ? 'pressed' : '')} aria-pressed={previewOpen} disabled={!project} onClick={() => setPreviewOpen(v => !v)}><Eye/> {t('Preview')}</button>
        <button className="primary" disabled={!project || busy} onClick={() => { void exportDocument(); }}><Download/> {t(exportLabel)}</button>
      </div></header>
      <div className={'split-layout ' + (resizing ? 'is-resizing ' : '') + (previewOpen && previewExpanded ? 'preview-expanded' : '')} ref={split} style={{'--preview-size': previewWidth + '%'} as React.CSSProperties}>
        <section className="workspace-main" inert={previewOpen && previewExpanded} aria-hidden={previewOpen && previewExpanded}>
          <div className="editor-heading"><h1 dir="auto">{project?.title || t('Projects')}</h1>
            <div className="document-controls">{project && projectKind(project) === 'pdf' && <TemplateStrip project={project} onOpen={() => openDialog({type:'template'})}/>}
              {project && <Dropdown.Root dir={dir}><Dropdown.Trigger className="icon-btn" aria-label={t('Project options')}><More size={18}/></Dropdown.Trigger>
                <Dropdown.Portal><Dropdown.Content className="context-menu" sideOffset={5} collisionPadding={8} style={{direction: dir}}>
                  <Dropdown.Item className="context-item" onSelect={() => itemDialog('rename', {type:'project', id:project.id})}><Pencil/> {t('Rename')}</Dropdown.Item>
                  <Dropdown.Item className="context-item danger" onSelect={() => itemDialog('delete', {type:'project', id:project.id})}><Trash/> {t('Delete')}</Dropdown.Item>
                </Dropdown.Content></Dropdown.Portal></Dropdown.Root>}
            </div>
          </div>
          {project ? <Suspense fallback={<div className="preview-message" role="status">{t('Loading editor…')}</div>}>
            {projectKind(project) === 'word' ? <WordEditor key={project.id} project={project} onChangeWord={word => updateProject(project.id, {word})}/> :
              projectKind(project) === 'excel' ? <ExcelEditor key={project.id} project={project} onChangeWorkbook={excel => updateProject(project.id, {excel})}/> :
              <Editor key={project.id} project={project} onChange={content => updateProject(project.id, {content})}/>}
          </Suspense> :
            <div className="empty"><FolderOpen size={25}/><p>{t('Create a project to start editing.')}</p><button className="primary" onClick={() => openDialog({type:'new-project'})}><Plus/> {t('New project')}</button></div>}
          {showWordCount && <div className="statusbar" dir={dir}><span>{statusInfo}</span></div>}
        </section>
        <aside className={'preview-pane ' + (previewOpen ? 'open' : '')} aria-hidden={!previewOpen} inert={!previewOpen}>
          <div className="resize-handle" role="separator" aria-label={t('Resize preview')} aria-orientation="vertical" tabIndex={previewOpen && !previewExpanded ? 0 : -1}
            onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); setResizing(true); }}
            onPointerMove={e => { if (!resizing || !split.current) return; const r = split.current.getBoundingClientRect(); setPreviewWidth(Math.max(28, Math.min(85, (r.right - e.clientX) / r.width * 100))); }}
            onPointerUp={e => { setResizing(false); if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId); }}
            onPointerCancel={() => setResizing(false)}
            onKeyDown={e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); setPreviewWidth(w => Math.max(28, Math.min(85, (w ?? 45) + (e.key === 'ArrowLeft' ? 3 : -3)))); } }}/>
          {(previewOpen || previewData) && <Suspense fallback={<div className="preview-message">{t('Loading preview…')}</div>}>
            {project && projectKind(project) === 'word' && project.word ?
              <WordPreviewPane doc={project.word} expanded={previewExpanded} onToggleExpanded={() => setPreviewExpanded(v => !v)}
                onClose={() => setPreviewOpen(false)} onChange={word => updateProject(project.id, {word})}/> :
            project && projectKind(project) === 'excel' && project.excel ?
              <ExcelPreviewPane workbook={project.excel} expanded={previewExpanded} onToggleExpanded={() => setPreviewExpanded(v => !v)}
                onClose={() => setPreviewOpen(false)} onChange={excel => updateProject(project.id, {excel})}/> :
            project && projectKind(project) === 'pdf' && previewMode === 'edit' ?
              <PdfEditPreview project={project} expanded={previewExpanded}
                onToggleExpanded={() => setPreviewExpanded(v => !v)} onClose={() => setPreviewOpen(false)}
                onChange={content => updateProject(project.id, {content})}
                onPatch={patch => updateProject(project.id, patch)}
                onOpenPdf={() => { cache.current = null; setPreviewMode('pdf'); setRefresh(n => n + 1); }}/> :
            <PreviewPane data={previewData} loading={previewLoading} error={previewError} active={previewOpen}
              expanded={previewExpanded} hasCover={hasTemplateCover(project?.template) && project?.showCover !== false}
              template={project?.template} onTemplateChange={project ? template => {
                if (template !== project.template) updateProject(project.id, selectProjectTemplate(project, template));
              } : undefined}
              rtl={project?.template === 'mhd' || /[\u0600-\u06ff]/.test(project?.content || '')}
              onEdit={() => setPreviewMode('edit')}
              onToggleExpanded={() => setPreviewExpanded(v => !v)}
              onClose={() => setPreviewOpen(false)} onRefresh={() => { cache.current = null; setRefresh(n => n + 1); }}/>}
          </Suspense>}
        </aside>
      </div>
    </main>}
    </div>
    {notice && <div className="toast" role="status"><span>{notice}</span><button className="icon-btn" onClick={() => setNotice('')} aria-label={t('Close')}>×</button></div>}
    {dialog?.type === 'new-document' && <Suspense fallback={null}><NewDocumentDialog initialTemplate={dialog.template} initialMode={dialog.importFile ? 'import' : undefined} onClose={() => setDialog(null)} onCreate={createDocument}/></Suspense>}
    {dialog?.type === 'tags' && <Modal title={t('Edit tags')} onClose={() => setDialog(null)}>
      <form onSubmit={e => { void saveTags(e); }}>
        <label className="field-label">{t('Tags separated by commas')}<input value={name} onChange={e => setName(e.target.value)} dir="auto" autoFocus/></label>
        <div className="dialog-actions"><button className="primary" type="submit">{t('Save')}</button><button className="secondary" type="button" onClick={() => setDialog(null)}>{t('Cancel')}</button></div>
      </form>
    </Modal>}
    {dialog?.type === 'template' && project && <TemplatePanel project={project} onClose={() => setDialog(null)} onSave={(template, cover, showCover) => { updateProject(project.id, {template, cover, showCover}); setDialog(null); }}/>}
    {dialog?.type === 'help' && <Modal title={t('Help')} onClose={() => setDialog(null)}>
      <p>{t('Select a project, edit its document, then open Preview to see the PDF. Changes are saved locally.')}</p>
      <div className="dialog-actions"><button className="secondary" onClick={() => setDialog(null)}>{t('Close')}</button></div>
    </Modal>}
    {nameDialog && dialog && <Modal title={t(dialogTitles[dialog.type])} onClose={() => setDialog(null)}>
      <form noValidate onSubmit={e => { e.preventDefault(); if (!name.trim()) { setNameError(t('Please enter a name.')); return; } void submitName(); }}>
        <label className="field-label">{t(dialog.type.includes('folder') ? 'Folder name' : dialog.type.includes('workspace') ? 'Workspace name' : dialog.type === 'rename-project' ? 'Document name' : 'Project name')}
          <input autoFocus value={name} onChange={e => { setName(e.target.value); if (nameError) setNameError(''); }} dir="auto" aria-invalid={!!nameError || undefined}/></label>
        {nameError && <p className="field-error" role="alert">{nameError}</p>}
        <div className="dialog-actions"><button className="primary" type="submit">{t('Save')}</button>
          <button className="secondary" type="button" onClick={() => setDialog(null)}>{t('Cancel')}</button></div>
      </form>
    </Modal>}
    {deleteDialog && dialog && <Modal title={t(dialogTitles[dialog.type])} onClose={() => setDialog(null)}>
      <p>{t(dialog.type === 'delete-folder' ? 'Its contents will move to the parent folder.' : 'This project will be permanently deleted.')}</p>
      <div className="dialog-actions"><button className="primary destructive" onClick={() => { void confirmDelete(); }}>{t('Delete')}</button>
        <button className="secondary" onClick={() => setDialog(null)}>{t('Cancel')}</button></div>
    </Modal>}
  </WorkspaceFrame>;
}
createRoot(document.getElementById('root')!).render(<I18nProvider><TooltipProvider><App/></TooltipProvider></I18nProvider>);
