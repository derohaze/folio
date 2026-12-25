import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as Menu from '@radix-ui/react-dropdown-menu';
import * as Context from '@radix-ui/react-context-menu';
import { Home, LayoutTemplate, Star, Clock3, Trash2, Settings, CircleHelp, ChevronDown, ChevronRight,
  Folder, FolderOpen, Plus, Search, X, FileText, FileType, FileSpreadsheet, FolderPlus, FilePlus2,
  BriefcaseBusiness, Upload, Pencil, Copy, FolderInput, Tags, Minus, Square, Maximize2 } from 'lucide-react';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { isTauri } from '@tauri-apps/api/core';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { SidebarLeftIcon } from '@hugeicons/core-free-icons';
import { useWorkspace, workspaceDisplayName, type Section } from './store';
import { AppContextMenu } from './AppContextMenu';
import { useI18n } from '../i18n';
import { canMoveFolder, type FolderItem, type ItemRef } from '../ui/WorkspaceSidebar';
import { projectKind, type DocumentProject } from '../templates/report';
import folioIcon from '../assets/folio-icon.png';
import { brand } from '../brand';
import { ChatSidebar } from '../chat/ChatSidebar';
import { useChats } from '../chat/chatStore';

export type ItemAction = 'rename'|'duplicate'|'favorite'|'trash'|'restore'|'delete'|'tags'|'move';
export type WorkspaceActions = {
  item: (action: ItemAction, item: ItemRef, target?: string | null) => void;
  create: (kind: 'document'|'import'|'folder'|'project'|'workspace'|'rename-workspace', parent?: string | null) => void;
  settings: () => void; help: () => void; open: (id: string) => void;
};
const navItems: {section: Section; label: string; Icon: typeof Home}[] = [
  {section:'home', label:'Home', Icon:Home}, {section:'documents', label:'Documents', Icon:Folder},
  {section:'templates', label:'Templates', Icon:LayoutTemplate},
  {section:'favorites', label:'Favorites', Icon:Star}, {section:'recent', label:'Recent', Icon:Clock3},
  {section:'trash', label:'Trash', Icon:Trash2}
];
export function TitleBar() {
  const mac = /Mac|iPhone|iPad/.test(navigator.platform);
  const native = isTauri();
  const run = (action: 'minimize'|'maximize'|'close'|'drag') => {
    if (!native) return;
    const win = getCurrentWindow();
    const promise = action === 'minimize' ? win.minimize() : action === 'maximize' ? win.toggleMaximize() :
      action === 'close' ? win.close() : win.startDragging();
    void promise.catch(console.error);
  };
  return <div className={'titlebar ' + (mac ? 'mac-titlebar' : '')}
    onMouseDown={e => { if (e.button !== 0 || (e.target as Element).closest('button')) return;
      if (e.detail === 2) run('maximize'); else run('drag'); }}>
    {native && <div className="window-controls">
      <button className="window-min" aria-label="Minimize" onClick={() => run('minimize')}><Minus size={15}/></button>
      <button className="window-max" aria-label="Maximize or restore" onClick={() => run('maximize')}><Square size={13}/></button>
      <button className="window-close" aria-label="Close window" onClick={() => run('close')}><X size={16}/></button>
    </div>}
    <img src={folioIcon} alt="" draggable={false}/><span className="titlebar-brand">{brand.name}</span>
  </div>;
}
export function ItemContext({item, favorite, trashed, folders, actions, children}: {
  item: ItemRef; favorite?: boolean; trashed?: boolean; folders: FolderItem[]; actions: WorkspaceActions; children: React.ReactElement;
}) {
  const {t, dir} = useI18n();
  const [open, setOpen] = useState(false);
  const action = (a: ItemAction, target?: string | null) => actions.item(a, item, target);
  return <Context.Root dir={dir} onOpenChange={setOpen}>
    <Context.Trigger asChild>{children}</Context.Trigger>
    {open && <Context.Portal><Context.Content className="context-menu" collisionPadding={8}>
      {trashed ? <>
        <Context.Item className="context-item" onSelect={() => action('restore')}><FolderInput/> {t('Restore')}</Context.Item>
        <Context.Item className="context-item danger" onSelect={() => action('delete')}><Trash2/> {t('Delete permanently')}</Context.Item>
      </> : <>
        {item.type === 'project' && <>
          <Context.Item className="context-item" onSelect={() => actions.open(item.id)}><FileText/> {t('Open')}</Context.Item>
          <Context.Separator className="context-separator"/>
        </>}
        <Context.Item className="context-item" onSelect={() => action('rename')}><Pencil/> {t('Rename')}</Context.Item>
        <Context.Item className="context-item" onSelect={() => action('duplicate')}><Copy/> {t('Duplicate')}</Context.Item>
        <Context.Item className="context-item" onSelect={() => action('favorite')}><Star/> {t(favorite ? 'Remove from favorites' : 'Add to favorites')}</Context.Item>
        <Context.Item className="context-item" onSelect={() => action('tags')}><Tags/> {t('Edit tags')}</Context.Item>
        <Context.Sub><Context.SubTrigger className="context-item"><FolderInput/> {t('Move to')} <ChevronRight className="menu-arrow"/></Context.SubTrigger>
          <Context.Portal><Context.SubContent className="context-menu" sideOffset={4} collisionPadding={8}>
            <Context.Item className="context-item" onSelect={() => action('move', null)}><Folder/> {t('Workspace')}</Context.Item>
            {folders.filter(f => item.type !== 'folder' || canMoveFolder(item.id, f.id, folders)).map(f => <Context.Item key={f.id} className="context-item" onSelect={() => action('move', f.id)}><Folder/> <span>{f.name}</span></Context.Item>)}
          </Context.SubContent></Context.Portal>
        </Context.Sub>
        {item.type === 'folder' && <>
          <Context.Item className="context-item" onSelect={() => actions.create('document', item.id)}><FilePlus2/> {t('New document')}</Context.Item>
          <Context.Item className="context-item" onSelect={() => actions.create('folder', item.id)}><FolderPlus/> {t('New folder')}</Context.Item>
          <Context.Item className="context-item" onSelect={() => actions.create('project', item.id)}><BriefcaseBusiness/> {t('New project')}</Context.Item>
        </>}
        <Context.Separator className="context-separator"/>
        <Context.Item className="context-item danger" onSelect={() => action('trash')}><Trash2/> {t('Move to trash')}</Context.Item>
      </>}
    </Context.Content></Context.Portal>}
  </Context.Root>;
}
export function dragItem(e: React.DragEvent, item: ItemRef) {
  e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('application/x-folio-item', JSON.stringify(item));
}
export function acceptDrop(e: React.DragEvent, target: string | null, actions: WorkspaceActions) {
  if (!Array.from(e.dataTransfer.types).includes('application/x-folio-item')) return;
  e.preventDefault(); e.stopPropagation();
  try {
    const item = JSON.parse(e.dataTransfer.getData('application/x-folio-item')) as ItemRef;
    if (item.type === 'folder' || item.type === 'project') actions.item('move', item, target);
  } catch { /* Ignore external data. */ }
}
export function allowDrop(e: React.DragEvent) {
  if (Array.from(e.dataTransfer.types).includes('application/x-folio-item')) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; }
}

export function WorkspaceFrame({projects, folders, actions, children}: {
  projects: DocumentProject[]; folders: FolderItem[]; actions: WorkspaceActions; children: React.ReactNode;
}) {
  const {t} = useI18n();
  const s = useWorkspace();
  const searchRef = useRef<HTMLInputElement>(null);
  const treeRef = useRef<HTMLDivElement>(null);
  const sidebarDrag = useRef<{x:number; width:number} | null>(null);
  const sidebarToggleRef = useRef<HTMLButtonElement>(null);
  const restoreToggleFocus = useRef(false);
  function toggleSidebar() { restoreToggleFocus.current = true; s.toggleSidebar(); }
  useEffect(() => {
    if (restoreToggleFocus.current) { sidebarToggleRef.current?.focus(); restoreToggleFocus.current = false; }
  }, [s.sidebarCollapsed]);
  const sidebarToggle = <button ref={sidebarToggleRef} className="sidebar-toggle" onClick={toggleSidebar}
    aria-controls="workspace-sidebar" aria-expanded={!s.sidebarCollapsed}
    data-tip={t(s.sidebarCollapsed ? 'Show sidebar' : 'Hide sidebar')} aria-label={t(s.sidebarCollapsed ? 'Show sidebar' : 'Hide sidebar')}>
    <HugeiconsIcon icon={SidebarLeftIcon} size={17} strokeWidth={1.6} aria-hidden="true"/>
  </button>;
  const workspace = s.workspaces.find(w => w.id === s.workspaceId) || s.workspaces[0];
  const location = s.locations[s.workspaceId] || null;
  const tags = useMemo(() => [...new Set([...folders, ...projects].flatMap(x => x.tags || []))].sort(), [folders, projects]);
  const childrenByParent = useMemo(() => {
    const map = new Map<string | null, FolderItem[]>();
    for (const f of folders) { const p = f.parentId || null; map.set(p, [...(map.get(p) || []), f]); }
    for (const rows of map.values()) rows.sort((a,b) =>
      (a.sortOrder ?? Number.MAX_SAFE_INTEGER) - (b.sortOrder ?? Number.MAX_SAFE_INTEGER) || a.name.localeCompare(b.name));
    return map;
  }, [folders]);
  const counts = useMemo(() => {
    const result = new Map<string | null, number>();
    const byId = new Map(folders.map(f => [f.id, f]));
    for (const p of projects) {
      let id = p.folderId || null; const seen = new Set<string>();
      while (id && !seen.has(id)) { seen.add(id); result.set(id, (result.get(id) || 0) + 1); id = byId.get(id)?.parentId || null; }
      result.set(null, (result.get(null) || 0) + 1);
    }
    return result;
  }, [projects, folders]);
  const rows = useMemo(() => {
    const out: {folder: FolderItem; depth: number}[] = [];
    function visit(parent: string | null, depth: number, seen: Set<string>) {
      for (const f of childrenByParent.get(parent) || []) {
        if (seen.has(f.id)) continue;
        out.push({folder: f, depth});
        if (s.expanded.includes(f.id)) visit(f.id, depth + 1, new Set([...seen, f.id]));
      }
    }
    visit(null, 0, new Set()); return out;
  }, [childrenByParent, s.expanded]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (s.section !== 'home' && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (s.sidebarCollapsed) s.toggleSidebar();
        requestAnimationFrame(() => searchRef.current?.focus());
      }
    };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, [s.section, s.sidebarCollapsed, s.toggleSidebar]);
  function treeKey(e: React.KeyboardEvent, index: number) {
    const focus = (i: number) => treeRef.current?.querySelector<HTMLElement>('[data-tree-index="' + i + '"]')?.focus();
    const f = rows[index]?.folder;
    let next: number | undefined;
    if (e.key === 'ArrowDown') next = Math.min(rows.length - 1, index + 1);
    if (e.key === 'ArrowUp') next = Math.max(0, index - 1);
    if (e.key === 'Home') next = 0;
    if (e.key === 'End') next = rows.length - 1;
    if (e.key === 'ArrowRight' && f) {
      if (!s.expanded.includes(f.id) && childrenByParent.has(f.id)) s.toggleExpanded(f.id);
      else if (rows[index + 1]?.depth > rows[index].depth) next = index + 1;
    }
    if (e.key === 'ArrowLeft' && f) {
      if (s.expanded.includes(f.id)) s.toggleExpanded(f.id);
      else next = f.parentId ? rows.findIndex(r => r.folder.id === f.parentId) : 0;
    }
    if (['ArrowDown','ArrowUp','ArrowRight','ArrowLeft','Home','End'].includes(e.key)) {
      e.preventDefault(); if (next !== undefined && next >= 0) focus(next);
    }
  }
  const chatMode=s.section==='home'||s.section==='editor';
  return <MotionConfig reducedMotion="user"><div className={'desktop-app' + (s.section === 'settings' ? ' is-settings' : '')+(chatMode?' is-chat':'')}>
    <TitleBar/>
    <AppContextMenu actions={actions}/>
    <div className="desktop-body">
      <nav className="nav-rail" aria-label={t('Navigation')}>
        <div className="rail-top">{s.sidebarCollapsed && sidebarToggle}{navItems.map(({section, label, Icon}) => <React.Fragment key={section}>
          {section === 'trash' && <div className="rail-spacer"/>}
          <button className={'rail-button ' + (s.section === section || (section === 'documents' && s.section === 'editor') ? 'active' : '')}
            data-tip={t(label)} aria-label={t(label)} aria-current={s.section === section || (section === 'documents' && s.section === 'editor') ? 'page' : undefined}
            onClick={() => {if(section==='home')useChats.getState().newChat();s.setSection(section);}}>
            {(s.section === section || (section === 'documents' && s.section === 'editor')) &&
              <span className="rail-active-indicator"/>}
            <Icon size={22} strokeWidth={1.65}/></button>
        </React.Fragment>)}</div>
        <div className="rail-bottom">
          <button className={'rail-button ' + (s.section === 'settings' ? 'active' : '')} data-tip={t('Settings')} aria-label={t('Settings')} aria-current={s.section === 'settings' ? 'page' : undefined} onClick={actions.settings}><Settings size={22} strokeWidth={1.65}/></button>
          <button className="rail-button" data-tip={t('Help')} aria-label={t('Help')} onClick={actions.help}><CircleHelp size={22} strokeWidth={1.65}/></button>
        </div>
      </nav>
      <aside id="workspace-sidebar" className={'workspace-sidebar ' + (s.sidebarCollapsed ? 'is-collapsed' : '')}
        style={{'--sidebar-width': s.sidebarWidth + 'px'} as React.CSSProperties} inert={s.sidebarCollapsed}>
        <div className="workspace-sidebar-inner">
          {chatMode ? <ChatSidebar sidebarToggle={!s.sidebarCollapsed && sidebarToggle}
            onNavigate={id=>{if(id)actions.open(id);else s.setSection('home');}}/> : <>
          <div className="workspace-header">
            <Menu.Root><Menu.Trigger className="workspace-name"><span>{t('Workspace')}</span><ChevronDown size={15}/></Menu.Trigger>
              <Menu.Portal><Menu.Content className="context-menu" sideOffset={5} align="start">
                {s.workspaces.map(w => <Menu.Item className="context-item" key={w.id} onSelect={() => s.setWorkspace(w.id)}><Folder size={16}/> {workspaceDisplayName(w, t)}</Menu.Item>)}
                <Menu.Separator className="context-separator"/>
                <Menu.Item className="context-item" onSelect={() => actions.create('workspace')}><Plus size={16}/> {t('New workspace')}</Menu.Item>
                <Menu.Item className="context-item" onSelect={() => actions.create('rename-workspace')}><Pencil size={16}/> {t('Rename workspace')}</Menu.Item>
                <Menu.Item className="context-item" onSelect={actions.settings}><Settings size={16}/> {t('Settings')}</Menu.Item>
              </Menu.Content></Menu.Portal>
            </Menu.Root>
            <div className="header-actions">
              <Menu.Root><Menu.Trigger className="small-icon" aria-label={t('Create')} data-tip={t('Create')}><Plus size={19}/></Menu.Trigger>
                <Menu.Portal><Menu.Content className="context-menu" sideOffset={5} align="end">
                  <Menu.Item className="context-item" onSelect={() => actions.create('document', location)}><FilePlus2 size={16}/> {t('New document')}</Menu.Item>
                  <Menu.Item className="context-item" onSelect={() => actions.create('folder', location)}><FolderPlus size={16}/> {t('New folder')}</Menu.Item>
                  <Menu.Item className="context-item" onSelect={() => actions.create('project', location)}><BriefcaseBusiness size={16}/> {t('New project')}</Menu.Item>
                  <Menu.Item className="context-item" onSelect={() => actions.create('import', location)}><Upload size={16}/> {t('Import file')}</Menu.Item>
                </Menu.Content></Menu.Portal>
              </Menu.Root>
              {!s.sidebarCollapsed && sidebarToggle}
            </div>
          </div>
          <div className="sidebar-search"><Search size={19}/><input ref={searchRef} value={s.search} onChange={e => s.setSearch(e.target.value)}
            placeholder={t('Search...')} aria-label={t('Search...')} dir="auto"/>
            {s.search && <button className="small-icon" aria-label={t('Clear search')} onClick={() => s.setSearch('')}><X size={15}/></button>}
          </div>
          <div className="sidebar-tabs" role="tablist">
            <button role="tab" aria-selected={s.sidebarTab === 'folders'} onClick={() => s.setSidebarTab('folders')}>{t('Folders')}</button>
            <button role="tab" aria-selected={s.sidebarTab === 'tags'} onClick={() => s.setSidebarTab('tags')}>{t('Tags')}</button>
          </div>
          <div className="sidebar-scroll">
            {s.sidebarTab === 'folders' ? <div role="tree" aria-label={t('Folders')} ref={treeRef} className="workspace-tree">
              {!rows.length && <div role="treeitem" tabIndex={0} aria-selected={!location && s.section === 'documents'}
                className={'workspace-tree-row root-row ' + (!location && s.section === 'documents' ? 'selected' : '')}
                onClick={() => s.goFolder(null)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); s.goFolder(null); } }}
                onDragOver={allowDrop} onDrop={e => acceptDrop(e, null, actions)}>
                <BriefcaseBusiness size={14}/><span dir="auto">{workspaceDisplayName(workspace, t)}</span><b>{counts.get(null) || 0}</b>
              </div>}
              <AnimatePresence initial={false}>
              {rows.map(({folder: f, depth}, index) => {
                const hasChildren = (childrenByParent.get(f.id)?.length || 0) > 0;
                const isOpen = s.expanded.includes(f.id);
                return <ItemContext key={f.id} item={{type:'folder', id:f.id}} favorite={f.favorite} folders={folders} actions={actions}>
                  <motion.div role="treeitem" data-tree-index={index} tabIndex={index === 0 ? 0 : -1} aria-level={depth + 1} aria-selected={location === f.id && s.section === 'documents'}
                    initial={{height:0, opacity:0}} animate={{height:28, opacity:1}} exit={{height:0, opacity:0}}
                    transition={{duration:.22, ease:[.4, 0, .2, 1], delay:Math.min(index * .026, .2)}}
                    aria-expanded={hasChildren ? isOpen : undefined}
                    className={'workspace-tree-row ' + (location === f.id && s.section === 'documents' ? 'selected' : '')}
                    style={{'--depth': depth, overflow:'hidden'} as React.CSSProperties}
                    draggable onDragStartCapture={e => dragItem(e, {type:'folder', id:f.id})} onDragOver={allowDrop}
                    onDrop={e => acceptDrop(e, f.id, actions)} onClick={() => s.goFolder(f.id)}
                    onDoubleClick={() => s.toggleExpanded(f.id)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); s.goFolder(f.id); } else treeKey(e, index); }}>
                    <button className={'tree-chevron ' + (!hasChildren ? 'empty-chevron' : '')} tabIndex={-1}
                      aria-label={t(isOpen ? 'Collapse folder' : 'Expand folder')} onClick={e => { e.stopPropagation(); s.toggleExpanded(f.id); }}>
                      {isOpen ? <ChevronDown size={10}/> : <ChevronRight size={10}/>}
                    </button>
                    {f.kind === 'project' ? <BriefcaseBusiness size={14}/> : isOpen ? <FolderOpen size={14}/> : <Folder size={14}/>}
                    <span dir="auto">{f.name}</span><b>{counts.get(f.id) || 0}</b>
                  </motion.div>
                </ItemContext>;
              })}
              </AnimatePresence>
            </div> : <div className="tag-list">{tags.length ? tags.map(tag =>
              <button key={tag} className={s.tag === tag ? 'selected' : ''} onClick={() => s.setTag(tag)}><Tags size={16}/> {tag}</button>) :
              <p>{t('No tags yet')}</p>}</div>}
          </div>
          </>}
        </div>
        <div className="sidebar-resizer" role="separator" aria-orientation="vertical" aria-label={t('Resize sidebar')} tabIndex={0}
          onPointerDown={e => {
            e.currentTarget.setPointerCapture(e.pointerId); sidebarDrag.current = {x:e.clientX, width:s.sidebarWidth};
            e.currentTarget.parentElement?.classList.add('is-resizing');
          }}
          onPointerMove={e => {
            const drag = sidebarDrag.current; if (!drag || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
            drag.width = Math.max(170, Math.min(340, drag.width + e.clientX - drag.x)); drag.x = e.clientX;
            e.currentTarget.parentElement?.style.setProperty('--sidebar-width', drag.width + 'px');
          }}
          onPointerUp={e => {
            const drag = sidebarDrag.current; sidebarDrag.current = null;
            e.currentTarget.parentElement?.classList.remove('is-resizing');
            if (drag) s.setSidebarWidth(drag.width);
            if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
          }}
          onPointerCancel={e => {
            sidebarDrag.current = null; e.currentTarget.parentElement?.classList.remove('is-resizing');
            if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
          }}
          onDoubleClick={s.toggleSidebar}
          onKeyDown={e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); s.setSidebarWidth(s.sidebarWidth + (e.key === 'ArrowRight' ? 16 : -16)); } }}/>
      </aside>
      <div className="desktop-content">
        {children}
      </div>
    </div>
  </div></MotionConfig>;
}
