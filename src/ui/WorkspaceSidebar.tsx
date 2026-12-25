import React, { useState } from 'react';
import * as ContextMenu from '@radix-ui/react-context-menu';
import { useI18n } from '../i18n';
import { Edit, File, Folder, FolderOpen, FolderAdd, Down, Right, Pencil, Trash, Move, Settings, Help } from './icons';
import folioIcon from '../assets/folio-icon.png';
import { brand } from '../brand';
import type { DocumentProject } from '../templates/report';

export type FolderItem = { id: string; name: string; parentId: string | null; workspaceId?: string; kind?: 'folder' | 'project'; sortOrder?: number; favorite?: boolean; trashedAt?: number; tags?: string[] };
export type ItemRef = { type: 'project' | 'folder'; id: string };
export function canMoveFolder(id: string, target: string | null, folders: FolderItem[]) {
  const seen = new Set<string>();
  while (target) {
    if (target === id || seen.has(target)) return false;
    seen.add(target); target = folders.find(f => f.id === target)?.parentId || null;
  }
  return true;
}
function folderPath(folder: FolderItem, folders: FolderItem[]) {
  const names = [folder.name], seen = new Set([folder.id]);
  let parent = folder.parentId;
  while (parent && !seen.has(parent)) {
    seen.add(parent); const f = folders.find(x => x.id === parent); if (!f) break;
    names.unshift(f.name); parent = f.parentId;
  }
  return names.join(' / ');
}
type Props = {
  projects: DocumentProject[]; folders: FolderItem[]; selected: string; collapsed: boolean;
  onSelect: (id: string) => void; onNewProject: (folder: string | null) => void;
  onNewFolder: (parent: string | null) => void; onRename: (item: ItemRef) => void;
  onDelete: (item: ItemRef) => void; onMove: (item: ItemRef, target: string | null) => void;
  onSettings: () => void; onHelp: () => void;
};
export function WorkspaceSidebar(props: Props) {
  const { t, dir } = useI18n();
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [dropTarget, setDropTarget] = useState<string | null | undefined>(undefined);
  function toggle(id: string) {
    setExpanded(old => { const next = new Set(old); next.has(id) ? next.delete(id) : next.add(id); return next; });
  }
  function drag(e: React.DragEvent, item: ItemRef) {
    e.stopPropagation(); e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('application/x-folio-item', JSON.stringify(item));
  }
  function dropProps(target: string | null) {
    return {
      onDragOver: (e: React.DragEvent) => {
        if (!Array.from(e.dataTransfer.types).includes('application/x-folio-item')) return;
        e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect = 'move'; setDropTarget(target);
      },
      onDragLeave: (e: React.DragEvent) => { e.stopPropagation(); setDropTarget(undefined); },
      onDrop: (e: React.DragEvent) => {
        e.preventDefault(); e.stopPropagation(); setDropTarget(undefined);
        try {
          const item = JSON.parse(e.dataTransfer.getData('application/x-folio-item')) as ItemRef;
          if (item.type === 'project' || item.type === 'folder') props.onMove(item, target);
          if (target) setExpanded(old => new Set([...old, target]));
        } catch { /* Ignore external drops. */ }
      },
    };
  }
  function menu(item: ItemRef, row: React.ReactElement) {
    return <ContextMenu.Root dir={dir}>
      <ContextMenu.Trigger asChild>{row}</ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Content className="context-menu" collisionPadding={8} style={{direction: dir}}>
          <ContextMenu.Item className="context-item" onSelect={() => props.onRename(item)}><PencilIconShim/> {t('Rename')}</ContextMenu.Item>
          {item.type === 'folder' && <ContextMenu.Item className="context-item" onSelect={() => { setExpanded(old => new Set([...old, item.id])); props.onNewProject(item.id); }}><Edit/> {t('New project')}</ContextMenu.Item>}
          {item.type === 'folder' && <ContextMenu.Item className="context-item" onSelect={() => { setExpanded(old => new Set([...old, item.id])); props.onNewFolder(item.id); }}><FolderAdd/> {t('New folder')}</ContextMenu.Item>}
          <ContextMenu.Sub>
            <ContextMenu.SubTrigger className="context-item"><Move/> {t('Move to')} <Right size={13} className="menu-arrow"/></ContextMenu.SubTrigger>
            <ContextMenu.Portal>
              <ContextMenu.SubContent className="context-menu move-menu" sideOffset={4} collisionPadding={8} style={{direction: dir}}>
                <ContextMenu.Item className="context-item" onSelect={() => props.onMove(item, null)}><Folder/> {t('Root workspace')}</ContextMenu.Item>
                {props.folders.filter(f => item.type !== 'folder' || canMoveFolder(item.id, f.id, props.folders)).map(f =>
                  <ContextMenu.Item key={f.id} className="context-item" onSelect={() => { props.onMove(item, f.id); setExpanded(old => new Set([...old, f.id])); }}><Folder/> <span>{folderPath(f, props.folders)}</span></ContextMenu.Item>)}
              </ContextMenu.SubContent>
            </ContextMenu.Portal>
          </ContextMenu.Sub>
          <ContextMenu.Separator className="context-separator"/>
          <ContextMenu.Item className="context-item danger" onSelect={() => props.onDelete(item)}><Trash/> {t('Delete')}</ContextMenu.Item>
        </ContextMenu.Content>
      </ContextMenu.Portal>
    </ContextMenu.Root>;
  }
  function tree(parent: string | null, depth: number): React.ReactNode {
    const folders = props.folders.filter(f => (f.parentId || null) === parent);
    const projects = props.projects.filter(p => (p.folderId || null) === parent);
    return <>
      {folders.map((f, index) => <div key={f.id} className="tree-entry" style={{'--item-index': index} as React.CSSProperties}>
        {menu({type:'folder', id:f.id}, <button className={'tree-row folder-row ' + (dropTarget === f.id ? 'drop-target' : '')}
          style={{paddingLeft: 8 + depth * 14}} data-tip={f.name} aria-expanded={expanded.has(f.id)}
          draggable onDragStart={e => drag(e, {type:'folder', id:f.id})} onDragEnd={() => setDropTarget(undefined)}
          {...dropProps(f.id)} onClick={() => toggle(f.id)}>
          {expanded.has(f.id) ? <Down size={12}/> : <Right size={12}/>}
          {expanded.has(f.id) ? <FolderOpen size={16}/> : <Folder size={16}/>}<span dir="auto">{f.name}</span>
        </button>)}
        <div className="tree-children" data-open={expanded.has(f.id)} inert={!expanded.has(f.id)}>
          <div className="tree-clip">{tree(f.id, depth + 1)}</div>
        </div>
      </div>)}
      {projects.map((p, index) => <div key={p.id} className="tree-entry" style={{'--item-index': index} as React.CSSProperties}>
        {menu({type:'project', id:p.id}, <button className={'tree-row project-row ' + (props.selected === p.id ? 'selected' : '')}
          style={{paddingLeft: 8 + depth * 14 + (depth ? 12 : 0)}} data-tip={p.title} draggable
          onDragStart={e => drag(e, {type:'project', id:p.id})} onDragEnd={() => setDropTarget(undefined)}
          onClick={() => props.onSelect(p.id)}>
          <File size={16}/><span dir="auto">{p.title}</span>{props.selected === p.id && <i className="selected-dot"/>}
        </button>)}
      </div>)}
    </>;
  }
  return <aside className={'sidebar ' + (props.collapsed ? 'sidebar-collapsed' : '')} inert={props.collapsed} aria-label={t('Workspace')}>
    <div className="brand"><img className="brand-mark" src={folioIcon} alt=""/><strong>{brand.name}</strong></div>
    <button className="new-project" onClick={() => props.onNewProject(null)}><Edit/> <span>{t('New project')}</span></button>
    <div className="side-section">
      <div className={'section-label ' + (dropTarget === null ? 'drop-target' : '')} {...dropProps(null)}>
        <span>{t('Projects')}</span><button className="icon-btn" data-tip={t('New folder')} aria-label={t('New folder')} onClick={() => props.onNewFolder(null)}><FolderAdd size={16}/></button>
      </div>
      <nav aria-label={t('Projects')} className={'tree-root ' + (dropTarget === null ? 'root-drop' : '')} {...dropProps(null)}>{tree(null, 0)}</nav>
    </div>
    <div className="side-bottom">
      <button className="help-btn" onClick={props.onHelp}><Help/> <span>{t('Help')}</span></button>
      <button className="help-btn" onClick={props.onSettings}><Settings/> <span>{t('Settings')}</span></button>
      <div className="workspace"><div className="avatar"><FolderOpen size={16}/></div><div><strong>{t('Workspace')}</strong><small><span className="green-dot"/> {t('Local workspace')}</small></div></div>
    </div>
  </aside>;
}
import { Pencil as PencilIconShim } from './icons';
