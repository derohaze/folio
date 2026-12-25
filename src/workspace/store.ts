import '../legacyBrand';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { TemplateId } from '../templates/report';

export type Section = 'home' | 'templates' | 'favorites' | 'recent' | 'trash' | 'editor' | 'settings';
export type Workspace = { id: string; name: string };
type LocationHistory = { entries: (string | null)[]; index: number };
type WorkspaceState = {
  workspaces: Workspace[]; workspaceId: string; section: Section;
  locations: Record<string, string | null>; expanded: string[]; recent: string[];
  sidebarWidth: number; sidebarCollapsed: boolean; view: 'grid' | 'list';
  defaultPdfTemplate: TemplateId;
  sort: 'name' | 'modified'; filter: 'all' | 'favorites'; sidebarTab: 'folders' | 'tags';
  tag: string | null; search: string; history: LocationHistory;
  setSection: (section: Section) => void;
  setWorkspace: (id: string) => void;
  addWorkspace: (name: string) => void;
  renameWorkspace: (name: string) => void;
  goFolder: (id: string | null) => void;
  navigateHistory: (delta: number) => void;
  toggleExpanded: (id: string) => void;
  expand: (ids: string[]) => void;
  addRecent: (id: string) => void;
  setSidebarWidth: (width: number) => void;
  setDefaultPdfTemplate: (template: TemplateId) => void;
  toggleSidebar: () => void;
  setView: (view: 'grid' | 'list') => void;
  setSort: (sort: 'name' | 'modified') => void;
  setFilter: (filter: 'all' | 'favorites') => void;
  setSidebarTab: (tab: 'folders' | 'tags') => void;
  setTag: (tag: string | null) => void;
  setSearch: (search: string) => void;
};
type SavedWorkspace = Pick<WorkspaceState, 'workspaces'|'workspaceId'|'locations'|'expanded'|'recent'|
  'sidebarWidth'|'sidebarCollapsed'|'view'|'sort'|'sidebarTab'|'defaultPdfTemplate'>;
export const useWorkspace = create<WorkspaceState>()(persist((set, get) => ({
  workspaces: [{id: 'local', name: 'My Workspace'}], workspaceId: 'local', section: 'home',
  locations: {}, expanded: [], recent: [], sidebarWidth: 232, sidebarCollapsed: false,
  defaultPdfTemplate: 'mhd',
  view: 'grid', sort: 'modified', filter: 'all', sidebarTab: 'folders', tag: null, search: '',
  history: {entries: [null], index: 0},
  setSection: section => set({section, search: '', tag: null, filter: 'all'}),
  setWorkspace: workspaceId => {
    const location = get().locations[workspaceId] || null;
    set({workspaceId, section: 'home', search: '', tag: null, filter: 'all', history: {entries: [location], index: 0}});
  },
  addWorkspace: name => {
    const id = crypto.randomUUID();
    set(s => ({workspaces: [...s.workspaces, {id, name}], workspaceId: id, section: 'home', search: '', tag: null,
      filter: 'all', history: {entries: [null], index: 0}}));
  },
  renameWorkspace: name => set(s => ({workspaces: s.workspaces.map(w => w.id === s.workspaceId ? {...w, name} : w)})),
  goFolder: id => set(s => {
    const entries = [...s.history.entries.slice(0, s.history.index + 1), id];
    return {section: 'home', locations: {...s.locations, [s.workspaceId]: id}, search: '', tag: null, filter: 'all',
      history: {entries, index: entries.length - 1}};
  }),
  navigateHistory: delta => set(s => {
    const index = Math.max(0, Math.min(s.history.entries.length - 1, s.history.index + delta));
    return {section: 'home', locations: {...s.locations, [s.workspaceId]: s.history.entries[index]}, search: '', tag: null,
      history: {...s.history, index}};
  }),
  toggleExpanded: id => set(s => ({expanded: s.expanded.includes(id) ? s.expanded.filter(x => x !== id) : [...s.expanded, id]})),
  expand: ids => set(s => ({expanded: [...new Set([...s.expanded, ...ids])]})),
  addRecent: id => set(s => ({recent: [id, ...s.recent.filter(x => x !== id)].slice(0, 500)})),
  setSidebarWidth: sidebarWidth => set({sidebarWidth: Math.max(180, Math.min(360, sidebarWidth))}),
  setDefaultPdfTemplate: defaultPdfTemplate => set({defaultPdfTemplate}),
  toggleSidebar: () => set(s => ({sidebarCollapsed: !s.sidebarCollapsed})),
  setView: view => set({view}), setSort: sort => set({sort}), setFilter: filter => set({filter}),
  setSidebarTab: sidebarTab => set({sidebarTab, tag: null}),
  setTag: tag => set({tag, section: 'home', search: ''}),
  setSearch: search => set({search, ...(search ? {section: 'home' as const, tag: null} : {})}),
}), {
  name: 'folio-workspace-ui-v1',
  version: 1,
  migrate: (saved, version) => {
    const state = saved as SavedWorkspace;
    if (version < 1) return {...state,
      defaultPdfTemplate: !state.defaultPdfTemplate || state.defaultPdfTemplate === 'plain' ? 'mhd' : state.defaultPdfTemplate,
      sidebarWidth: !state.sidebarWidth || state.sidebarWidth === 310 ? 232 : Math.max(180, Math.min(360, state.sidebarWidth)),
    };
    return state;
  },
  partialize: s => ({workspaces: s.workspaces, workspaceId: s.workspaceId, locations: s.locations,
    expanded: s.expanded, recent: s.recent, sidebarWidth: s.sidebarWidth, sidebarCollapsed: s.sidebarCollapsed,
    view: s.view, sort: s.sort, sidebarTab: s.sidebarTab, defaultPdfTemplate: s.defaultPdfTemplate}),
  merge: (saved, current) => {
    const state = {...current, ...(saved as Partial<WorkspaceState>)};
    const location = state.locations[state.workspaceId] || null;
    return {...state, section: 'home', history: {entries: [location], index: 0}};
  },
}));
