import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as Menu from '@radix-ui/react-dropdown-menu';
import { ArrowLeft, ArrowRight, ChevronRight, ChevronDown,
  Plus, FileText, FileType, FileSpreadsheet, Presentation, BriefcaseBusiness, Star, Folder, FolderOpen, Search, Trash2, Clock3, LayoutTemplate, MoreHorizontal,
  Pencil, Copy, Tags, FolderInput } from 'lucide-react';
import { useWorkspace, workspaceDisplayName } from './store';
import { useI18n } from '../i18n';
import { FolderArtwork } from './FolderArtwork';
import { ItemContext, dragItem, allowDrop, acceptDrop, type WorkspaceActions } from './WorkspaceFrame';
import type { FolderItem, ItemRef } from '../ui/WorkspaceSidebar';
import { projectBytes, projectKind, projectSearchText, type DocumentProject } from '../templates/report';

function ancestors(id: string | null, folders: Map<string, FolderItem>) {
  const result: FolderItem[] = [], seen = new Set<string>();
  while (id && !seen.has(id)) {
    seen.add(id); const f = folders.get(id); if (!f) break;
    result.unshift(f); id = f.parentId;
  }
  return result;
}
export function visibleWorkspace(projects: DocumentProject[], folders: FolderItem[], workspaceId: string) {
  const scopedFolders = folders.filter(f => (f.workspaceId || 'local') === workspaceId);
  const map = new Map(scopedFolders.map(f => [f.id, f]));
  const hidden = (id: string | null) => ancestors(id, map).some(f => !!f.trashedAt);
  const scopedProjects = projects.filter(p => (p.workspaceId || 'local') === workspaceId);
  return {
    folders: scopedFolders.filter(f => !hidden(f.id)),
    projects: scopedProjects.filter(p => !p.trashedAt && !hidden(p.folderId || null)),
    trashFolders: scopedFolders.filter(f => !!f.trashedAt),
    trashProjects: scopedProjects.filter(p => !!p.trashedAt),
    allFolders: scopedFolders
  };
}
export function WorkspaceBrowser({projects, folders, trashProjects, trashFolders, allFolders, actions}: {
  projects: DocumentProject[]; folders: FolderItem[]; trashProjects: DocumentProject[]; trashFolders: FolderItem[];
  allFolders: FolderItem[]; actions: WorkspaceActions;
}) {
  const s = useWorkspace(), {t, language} = useI18n();
  const [picked, setPicked] = useState<{page: string; ids: string[]}>({page: '', ids: []});
  const anchor = useRef<string | null>(null), scroll = useRef<HTMLDivElement>(null);
  const map = useMemo(() => new Map(folders.map(f => [f.id, f])), [folders]);
  const rawLocation = s.locations[s.workspaceId] || null;
  const location = rawLocation && map.has(rawLocation) ? rawLocation : null;
  const path = useMemo(() => ancestors(location, map), [location, map]);
  const workspace = workspaceDisplayName(s.workspaces.find(w => w.id === s.workspaceId) || {id: s.workspaceId}, t);
  const entries = useMemo(() => {
    let fs = folders, ps = projects;
    const term = s.search.trim().toLocaleLowerCase();
    if (s.section === 'trash') { fs = trashFolders; ps = trashProjects; }
    else if (s.section === 'favorites') { fs = fs.filter(f => f.favorite); ps = ps.filter(p => p.favorite); }
    else if (s.section === 'recent') { fs = []; ps = s.recent.flatMap(id => { const p = projects.find(x => x.id === id); return p ? [p] : []; }); }
    else if (!term && !s.tag) { fs = fs.filter(f => (f.parentId || null) === location); ps = ps.filter(p => (p.folderId || null) === location); }
    if (term) {
      fs = fs.filter(f => [f.name, ...(f.tags || [])].some(v => v.toLocaleLowerCase().includes(term)));
      ps = ps.filter(p => [projectSearchText(p), ...(p.tags || [])].some(v => v.toLocaleLowerCase().includes(term)));
    }
    if (s.tag) { fs = fs.filter(f => f.tags?.includes(s.tag!)); ps = ps.filter(p => p.tags?.includes(s.tag!)); }
    if (s.filter === 'favorites') { fs = fs.filter(f => f.favorite); ps = ps.filter(p => p.favorite); }
    fs = [...fs].sort((a,b) => s.sort === 'name' ? a.name.localeCompare(b.name) :
      (a.sortOrder ?? Number.MAX_SAFE_INTEGER) - (b.sortOrder ?? Number.MAX_SAFE_INTEGER) || a.name.localeCompare(b.name));
    if (s.section !== 'recent') ps = [...ps].sort((a,b) => s.sort === 'name' ? a.title.localeCompare(b.title) : b.updatedAt - a.updatedAt);
    return {fs, ps};
  }, [projects, folders, trashProjects, trashFolders, s.section, s.search, s.tag, s.filter, s.sort, s.recent, location]);
  const orderedIds = [...entries.fs.map(f => 'f:'+f.id), ...entries.ps.map(p => 'p:'+p.id)];
  const firstFileId = entries.ps[0]?.id;
  const pageKey = [s.section, location || '', s.search, s.tag || '', s.workspaceId].join('|');
  const selection = picked.page === pageKey ? picked.ids : firstFileId ? ['p:'+firstFileId] : [];
  const setSelection = (ids: string[]) => setPicked({page: pageKey, ids});
  useEffect(() => {
    anchor.current = firstFileId ? 'p:'+firstFileId : null;
    if (scroll.current) scroll.current.scrollTop = 0;
  }, [pageKey, firstFileId]);
  function select(key: string, e: React.MouseEvent) {
    if (e.shiftKey && anchor.current) {
      const a = orderedIds.indexOf(anchor.current), b = orderedIds.indexOf(key);
      if (a >= 0 && b >= 0) { setSelection(orderedIds.slice(Math.min(a,b), Math.max(a,b)+1)); return; }
    }
    const current = selection;
    setSelection(e.ctrlKey || e.metaKey ? current.includes(key) ? current.filter(x => x !== key) : [...current, key] : [key]);
    anchor.current = key;
  }
  function openFolder(id: string) { s.expand([...ancestors(id, map).map(f => f.id)]); s.goFolder(id); }
  const counts = useMemo(() => {
    const result = new Map<string, number>();
    for (const p of projects) {
      let id = p.folderId || null; const seen = new Set<string>();
      while (id && !seen.has(id)) {
        seen.add(id); result.set(id, (result.get(id) || 0) + 1); id = map.get(id)?.parentId || null;
      }
    }
    return result;
  }, [projects, map]);
  const count = (id: string) => counts.get(id) || 0;
  const heading = s.search ? t('Search results') : s.tag || (s.section === 'documents' ? location ? map.get(location)?.name : workspace :
    t(s.section === 'favorites' ? 'Favorites' : s.section === 'recent' ? 'Recent' : 'Trash'));
  const isHome = s.section === 'documents' && !s.search && !s.tag;
  return <div className="browser-workspace">
    <header className="browser-toolbar" dir="ltr">
      <div className="browser-breadcrumb">
        <button className="small-icon" data-tip={t('Back')} aria-label={t('Back')} disabled={!isHome || s.history.index === 0} onClick={() => s.navigateHistory(-1)}><ArrowLeft size={17}/></button>
        <button className="small-icon" data-tip={t('Forward')} aria-label={t('Forward')} disabled={!isHome || s.history.index >= s.history.entries.length - 1} onClick={() => s.navigateHistory(1)}><ArrowRight size={17}/></button>
        <i className="toolbar-divider"/>
        <button className="crumb-link" onClick={() => s.goFolder(null)}>{workspace}</button>
        {isHome && path.map(f => <React.Fragment key={f.id}><ChevronRight size={14}/><button className="crumb-link" onClick={() => s.goFolder(f.id)}>{f.name}</button></React.Fragment>)}
        {!isHome && <><ChevronRight size={14}/><strong>{heading}</strong></>}
      </div>
      <div className="browser-actions">
        <button className="new-document-btn" onClick={() => actions.create('document', location)}><Plus size={17}/><span>{t('New document')}</span></button>
      </div>
    </header>
    <div className="browser-scroll" ref={scroll} dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <div className="browser-body">
        {(s.search || s.tag || s.section !== 'documents') && <h1 className="browser-title">{heading}</h1>}
        {entries.fs.length > 0 && <section className="folders-section">
          <h2>{t('Folders')}</h2>
          {s.view === 'grid' ? <div className="folder-grid">
            {entries.fs.map(f => <ItemContext key={f.id} item={{type:'folder', id:f.id}} favorite={f.favorite}
              trashed={!!f.trashedAt} folders={allFolders} actions={actions}>
              <button className={'folder-card '+(selection.includes('f:'+f.id) ? 'selected' : '')}
                onClick={e => { if (!f.trashedAt && !e.ctrlKey && !e.metaKey && !e.shiftKey) openFolder(f.id); else select('f:'+f.id, e); }}
                onKeyDown={e => { if (e.key === 'Enter' && !f.trashedAt) { e.preventDefault(); openFolder(f.id); } }}
                draggable={!f.trashedAt} onDragStart={e => dragItem(e, {type:'folder', id:f.id})}
                onDragOver={allowDrop} onDrop={e => acceptDrop(e, f.id, actions)}>
                <FolderArtwork count={count(f.id)} project={f.kind === 'project'}/>
                <strong dir="auto">{f.name}</strong><span>{count(f.id).toLocaleString(language)} {t('Files')}</span>
              </button>
            </ItemContext>)}
          </div> : <div className="folder-list">{entries.fs.map(f =>
            <ItemContext key={f.id} item={{type:'folder', id:f.id}} favorite={f.favorite} trashed={!!f.trashedAt} folders={allFolders} actions={actions}>
              <button className={'folder-list-row '+(selection.includes('f:'+f.id) ? 'selected' : '')}
                onClick={e => { if (!f.trashedAt && !e.ctrlKey && !e.metaKey && !e.shiftKey) openFolder(f.id); else select('f:'+f.id,e); }}>
                {f.kind === 'project' ? <BriefcaseBusiness size={17}/> : <Folder size={17}/>} <span>{f.name}</span><small>{count(f.id)} {t('Files')}</small>
              </button>
            </ItemContext>)}</div>}
        </section>}
        {entries.ps.length > 0 && <section className="files-section"><h2>{t('Files')}</h2>
          <FileTable projects={entries.ps} folders={allFolders} actions={actions} selection={selection} select={select}
            open={id => actions.open(id)} scrollRef={scroll} trashed={s.section === 'trash'} language={language}/>
        </section>}
        {!entries.fs.length && !entries.ps.length && <div className="browser-empty">
          {s.search ? <Search size={28}/> : s.section === 'trash' ? <Trash2 size={28}/> : s.section === 'recent' ? <Clock3 size={28}/> :
            s.section === 'favorites' ? <Star size={28}/> : <FolderOpen size={28}/>}
          <strong>{t(s.search ? 'No results' : 'Nothing here yet')}</strong>
          {isHome && <button className="new-document-btn" onClick={() => actions.create('document', location)}><Plus size={16}/> {t('New document')}</button>}
        </div>}
      </div>
    </div>
  </div>;
}
function FileTable({projects, folders, actions, selection, select, open, scrollRef, trashed, language}: {
  projects: DocumentProject[]; folders: FolderItem[]; actions: WorkspaceActions; selection: string[];
  select: (key: string, e: React.MouseEvent) => void; open: (id: string) => void;
  scrollRef: React.RefObject<HTMLDivElement | null>; trashed: boolean; language: string;
}) {
  const {t} = useI18n();
  const table = useRef<HTMLDivElement>(null);
  const [range, setRange] = useState({start: 0, end: 100});
  const virtual = projects.length > 150;
  const rowHeight = 50;
  useEffect(() => {
    if (!virtual) return;
    const root = scrollRef.current, el = table.current; if (!root || !el) return;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const top = el.getBoundingClientRect().top - root.getBoundingClientRect().top;
        const start = Math.max(0, Math.floor(-top / rowHeight) - 12);
        setRange({start, end: Math.min(projects.length, start + Math.ceil(root.clientHeight / rowHeight) + 28)});
      });
    };
    update(); root.addEventListener('scroll', update, {passive:true});
    const observer = new ResizeObserver(update); observer.observe(root);
    return () => { root.removeEventListener('scroll', update); observer.disconnect(); cancelAnimationFrame(frame); };
  }, [virtual, projects.length, scrollRef]);
  const start = virtual ? range.start : 0, end = virtual ? range.end : projects.length;
  return <div className="file-table" role="table" aria-label={t('Files')} ref={table} dir="ltr">
    <div className="file-table-head file-grid-row" role="row">
      <span role="columnheader">{t('Name')}</span><span role="columnheader">{t('Type')}</span>
      <span role="columnheader">{t('Last modified')}</span><span role="columnheader">{t('Size')}</span><span role="columnheader">{t('Status')}</span><span/>
    </div>
    {virtual && <div style={{height: start * rowHeight}}/>}
    {projects.slice(start, end).map(p => <ItemContext key={p.id} item={{type:'project', id:p.id}} favorite={p.favorite} trashed={trashed}
      folders={folders} actions={actions}>
      <div className={'file-grid-row file-row '+(selection.includes('p:'+p.id) ? 'selected' : '')} role="row" tabIndex={0}
        onClick={e => select('p:'+p.id,e)} onDoubleClick={() => !trashed && open(p.id)}
        onKeyDown={e => { if (e.target === e.currentTarget && e.key === 'Enter' && !trashed) open(p.id); }}
        draggable={!trashed} onDragStart={e => dragItem(e, {type:'project', id:p.id})}>
        <span className="file-name" role="cell">{projectKind(p) === 'presentation' ? <Presentation size={17}/> : projectKind(p) === 'excel' ? <FileSpreadsheet size={17}/> : projectKind(p) === 'word' ? <FileType size={17}/> : <FileText size={17}/>}<span dir="auto">{p.title}</span>{p.favorite && <Star className="favorite-star" size={14}/>}</span>
        <span role="cell">{t(projectKind(p) === 'presentation' ? 'Presentation' : projectKind(p) === 'word' ? 'Word' : projectKind(p) === 'excel' ? 'Excel' : 'PDF')}</span><span role="cell">{new Date(p.updatedAt).toLocaleDateString(language, {month:'short', day:'numeric', year:'numeric'})}</span>
        <span role="cell">{formatSize(projectBytes(p), language)}</span><span role="cell"><span className="status-pill">{t('Draft')}</span></span>
        <span role="cell" className="file-menu-cell" onClick={e => e.stopPropagation()} onDoubleClick={e => e.stopPropagation()}>
          <Menu.Root><Menu.Trigger className="small-icon" aria-label={t('Project options')} data-tip={t('Project options')}><MoreHorizontal size={18}/></Menu.Trigger>
            <Menu.Portal><Menu.Content className="context-menu" sideOffset={4} align="end" collisionPadding={8}>
              {trashed ? <>
                <Menu.Item className="context-item" onSelect={() => actions.item('restore', {type:'project', id:p.id})}><FolderInput/> {t('Restore')}</Menu.Item>
                <Menu.Item className="context-item danger" onSelect={() => actions.item('delete', {type:'project', id:p.id})}><Trash2/> {t('Delete permanently')}</Menu.Item>
              </> : <>
                <Menu.Item className="context-item" onSelect={() => open(p.id)}><FileText/> {t('Open')}</Menu.Item>
                <Menu.Item className="context-item" onSelect={() => actions.item('rename', {type:'project', id:p.id})}><Pencil/> {t('Rename')}</Menu.Item>
                <Menu.Item className="context-item" onSelect={() => actions.item('duplicate', {type:'project', id:p.id})}><Copy/> {t('Duplicate')}</Menu.Item>
                <Menu.Item className="context-item" onSelect={() => actions.item('favorite', {type:'project', id:p.id})}><Star/> {t(p.favorite ? 'Remove from favorites' : 'Add to favorites')}</Menu.Item>
                <Menu.Item className="context-item" onSelect={() => actions.item('tags', {type:'project', id:p.id})}><Tags/> {t('Edit tags')}</Menu.Item>
                <Menu.Sub><Menu.SubTrigger className="context-item"><FolderInput/> {t('Move to')} <ChevronRight className="menu-arrow"/></Menu.SubTrigger>
                  <Menu.Portal><Menu.SubContent className="context-menu" sideOffset={4} collisionPadding={8}>
                    <Menu.Item className="context-item" onSelect={() => actions.item('move', {type:'project', id:p.id}, null)}><Folder/> {t('Workspace')}</Menu.Item>
                    {folders.filter(f => !f.trashedAt).map(f => <Menu.Item key={f.id} className="context-item" onSelect={() => actions.item('move', {type:'project', id:p.id}, f.id)}><Folder/> {f.name}</Menu.Item>)}
                  </Menu.SubContent></Menu.Portal>
                </Menu.Sub>
                <Menu.Separator className="context-separator"/>
                <Menu.Item className="context-item danger" onSelect={() => actions.item('trash', {type:'project', id:p.id})}><Trash2/> {t('Move to trash')}</Menu.Item>
              </>}
            </Menu.Content></Menu.Portal>
          </Menu.Root>
        </span>
      </div>
    </ItemContext>)}
    {virtual && <div style={{height: Math.max(0, projects.length-end) * rowHeight}}/>}
  </div>;
}
function formatSize(bytes: number, language: string) {
  return bytes < 1024 ? bytes.toLocaleString(language) + ' B' : (bytes / 1024).toLocaleString(language, {maximumFractionDigits:1}) + ' KB';
}
