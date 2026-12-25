import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BriefcaseBusiness, CheckSquare, CircleHelp, ClipboardPaste, Clock3, Copy, FilePlus2, FileText, FolderPlus, LayoutTemplate,
  PanelLeft, Pencil, Plus, Redo2, Scissors, Settings, Star, Trash2, Undo2, Upload,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { useWorkspace } from './store';
import { useChats } from '../chat/chatStore';
import type { WorkspaceActions } from './WorkspaceFrame';

type MenuEntry = { key: string; label: string; icon: React.ReactNode; shortcut?: string; danger?: boolean; disabled?: boolean; action: () => void }
  | { key: string; separator: true };
type MenuState = { x: number; y: number; dir: 'rtl' | 'ltr'; items: MenuEntry[] };

const textInputTypes = new Set(['text', 'search', 'email', 'url', 'tel', 'password', 'number']);

function insertIntoInput(input: HTMLInputElement | HTMLTextAreaElement, text: string) {
  const start = input.selectionStart ?? input.value.length;
  const end = input.selectionEnd ?? start;
  const next = input.value.slice(0, start) + text + input.value.slice(end);
  const proto = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  if (setter) setter.call(input, next); else input.value = next;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  const caret = start + text.length;
  try { input.setSelectionRange(caret, caret); } catch { /* Unsupported input type. */ }
}

export function AppContextMenu({ actions }: { actions: WorkspaceActions }) {
  const { t, dir } = useI18n();
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function appItems(): MenuEntry[] {
      const s = useWorkspace.getState();
      if (s.section === 'home') return [
        {key:'new-chat', label:t('New chat'), icon:<Plus/>, action:() => useChats.getState().newChat()},
        {key:'sidebar', label:t(s.sidebarCollapsed ? 'Show sidebar' : 'Hide sidebar'), icon:<PanelLeft/>, action:() => s.toggleSidebar()},
      ];
      const parent = s.locations[s.workspaceId] || null;
      return [
        { key: 'new-document', label: t('New document'), icon: <FilePlus2/>, action: () => actions.create('document', parent) },
        { key: 'new-folder', label: t('New folder'), icon: <FolderPlus/>, action: () => actions.create('folder', parent) },
        { key: 'new-project', label: t('New project'), icon: <BriefcaseBusiness/>, action: () => actions.create('project', parent) },
        { key: 'import', label: t('Import file'), icon: <Upload/>, action: () => actions.create('import', parent) },
        { key: 'sep-1', separator: true },
        { key: 'templates', label: t('Templates'), icon: <LayoutTemplate/>, action: () => s.setSection('templates') },
        { key: 'favorites', label: t('Favorites'), icon: <Star/>, action: () => s.setSection('favorites') },
        { key: 'recent', label: t('Recent'), icon: <Clock3/>, action: () => s.setSection('recent') },
        { key: 'trash', label: t('Trash'), icon: <Trash2/>, action: () => s.setSection('trash') },
        { key: 'sep-2', separator: true },
        { key: 'sidebar', label: t(s.sidebarCollapsed ? 'Show sidebar' : 'Hide sidebar'), icon: <PanelLeft/>, action: () => s.toggleSidebar() },
        { key: 'new-workspace', label: t('New workspace'), icon: <Plus/>, action: () => actions.create('workspace') },
        { key: 'rename-workspace', label: t('Rename workspace'), icon: <Pencil/>, action: () => actions.create('rename-workspace') },
        { key: 'sep-3', separator: true },
        { key: 'settings', label: t('Settings'), icon: <Settings/>, action: () => s.setSection('settings') },
        { key: 'help', label: t('Help'), icon: <CircleHelp/>, action: () => actions.help() },
      ];
    }
    function textItems(target: Element): MenuEntry[] {
      const editable = target.closest('input, textarea, [contenteditable="true"]') as HTMLElement | null || target.closest('.ProseMirror') as HTMLElement | null;
      if (!editable) return appItems();
      const input = editable instanceof HTMLInputElement || editable instanceof HTMLTextAreaElement ? editable : null;
      const selection = input
        ? input.value.slice(input.selectionStart ?? 0, input.selectionEnd ?? 0)
        : (window.getSelection()?.toString() || '');
      const hasSelection = selection.length > 0;
      const focus = () => editable.focus({ preventScroll: true });
      const command = (name: string) => { focus(); document.execCommand(name); };
      const copy = () => {
        focus();
        if (!document.execCommand('copy') && hasSelection) void navigator.clipboard.writeText(selection).catch(() => {});
      };
      const cut = () => {
        focus();
        if (document.execCommand('cut')) return;
        if (!hasSelection) return;
        void navigator.clipboard.writeText(selection).then(() => {
          if (input) insertIntoInput(input, '');
          else {
            window.getSelection()?.deleteFromDocument();
            editable.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'deleteContentBackward' }));
          }
        }).catch(() => {});
      };
      const paste = () => {
        focus();
        void (async () => {
          let text = '';
          try { text = await navigator.clipboard.readText(); }
          catch {
            try { document.execCommand('paste'); } catch { /* Clipboard is unavailable. */ }
            return;
          }
          if (input) { insertIntoInput(input, text); return; }
          if (document.execCommand('insertText', false, text)) return;
          const sel = window.getSelection();
          if (!sel || !sel.rangeCount) return;
          const range = sel.getRangeAt(0);
          range.deleteContents();
          const node = document.createTextNode(text);
          range.insertNode(node);
          range.setStartAfter(node); range.collapse(true);
          sel.removeAllRanges(); sel.addRange(range);
          editable.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: text }));
        })();
      };
      const selectAll = () => {
        focus();
        if (input) input.select();
        else document.execCommand('selectAll');
      };
      return [
        { key: 'undo', label: t('Undo'), shortcut: 'Ctrl+Z', icon: <Undo2/>, action: () => command('undo') },
        { key: 'redo', label: t('Redo'), shortcut: 'Ctrl+Y', icon: <Redo2/>, action: () => command('redo') },
        { key: 'sep-1', separator: true },
        { key: 'cut', label: t('Cut'), shortcut: 'Ctrl+X', icon: <Scissors/>, disabled: !hasSelection, action: cut },
        { key: 'copy', label: t('Copy'), shortcut: 'Ctrl+C', icon: <Copy/>, disabled: !hasSelection, action: copy },
        { key: 'paste', label: t('Paste'), shortcut: 'Ctrl+V', icon: <ClipboardPaste/>, action: paste },
        { key: 'sep-2', separator: true },
        { key: 'select-all', label: t('Select all'), shortcut: 'Ctrl+A', icon: <CheckSquare/>, action: selectAll },
      ];
    }
    function onContextMenu(e: MouseEvent) {
      if (e.defaultPrevented) return;
      const target = e.target instanceof Element ? e.target : null;
      if (!target) return;
      if (target.closest('[data-chat-context]')) return;
      if (target.closest('[data-app-context-menu]')) { e.preventDefault(); setMenu(null); return; }
      if (target.closest('[role="menu"], [data-radix-popper-content-wrapper]')) return;
      e.preventDefault();
      const input = target.closest('input') as HTMLInputElement | null;
      const usesTextMenu = !input || textInputTypes.has((input.type || 'text').toLowerCase());
      setPos(null);
      setMenu({ x: e.clientX, y: e.clientY, dir, items: usesTextMenu ? textItems(target) : appItems() });
    }
    document.addEventListener('contextmenu', onContextMenu);
    return () => document.removeEventListener('contextmenu', onContextMenu);
  }, [actions, dir, t]);

  useEffect(() => {
    if (!menu) return;
    const closeOutside = (e: Event) => { if (e.type === 'pointerdown' && menuRef.current?.contains(e.target as Node)) return; setMenu(null); };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault(); e.stopPropagation();
      setMenu(null);
    };
    window.addEventListener('pointerdown', closeOutside, true);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', closeOutside);
    window.addEventListener('blur', closeOutside);
    document.addEventListener('scroll', closeOutside, true);
    return () => {
      window.removeEventListener('pointerdown', closeOutside, true);
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', closeOutside);
      window.removeEventListener('blur', closeOutside);
      document.removeEventListener('scroll', closeOutside, true);
    };
  }, [menu]);

  useLayoutEffect(() => {
    if (!menu || !menuRef.current) return;
    const rect = menuRef.current.getBoundingClientRect();
    const pad = 8;
    let left = menu.x, top = menu.y;
    if (left + rect.width > window.innerWidth - pad) left = window.innerWidth - pad - rect.width;
    if (left < pad) left = pad;
    if (top + rect.height > window.innerHeight - pad) top = window.innerHeight - pad - rect.height;
    if (top < pad) top = pad;
    setPos({ left, top });
  }, [menu]);

  if (!menu) return null;
  return createPortal(
    <div ref={menuRef} className="context-menu app-context-menu" role="menu" dir={menu.dir} data-app-context-menu
      style={{ left: pos?.left ?? menu.x, top: pos?.top ?? menu.y, visibility: pos ? 'visible' : 'hidden' }}
      onContextMenu={e => e.preventDefault()}>
      {menu.items.map(item => 'separator' in item
        ? <div key={item.key} className="context-separator" role="separator"/>
        : <button key={item.key} type="button" role="menuitem" className={'context-item app-context-item' + (item.danger ? ' danger' : '')}
            disabled={item.disabled} onClick={() => { setMenu(null); item.action(); }}>
            {item.icon}<span>{item.label}</span>{item.shortcut && <kbd className="app-context-shortcut">{item.shortcut}</kbd>}
          </button>)}
    </div>, document.body);
}
