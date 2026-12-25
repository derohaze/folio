import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { useSyncExternalStore } from 'react';
import { chatSqlStorage } from './chatSqlStorage';

export type ChatResponse = {text: string; reasoning?: string; thinkingSeconds?: number; tools?: string[]; provider?: import('../workspace/settings').ModelProvider; error?: string; stopped?: boolean; feedback?: 'up' | 'down'; createdAt?: number; artifacts?: string[]; undoId?: string};
export type ChatContext = {version: 1; through: number; summary: string; source: 'model' | 'local'};
export type Chat = { id: string; title: string; projectId?: string; titleSource?: 'pending' | 'auto' | 'manual'; messages: string[]; responses?: Record<number, ChatResponse>; context?: ChatContext; imageTurns?: number[]; updatedAt: number };
export function needsGeneratedTitle(chat: Chat) {
  return chat.titleSource === 'pending' || (!chat.titleSource && chat.title === chat.messages[0]?.slice(0, 60));
}
type ChatState = {
  chats: Chat[];
  activeId: string | null;
  navigationVersion: number;
  newChat: () => void;
  selectChat: (id: string) => void;
  linkProject: (chatId: string, projectId: string) => void;
  openProject: (projectId: string, title: string) => void;
  renameChat: (id: string, title: string) => void;
  setGeneratedTitle: (id: string, title: string) => void;
  deleteChat: (id: string) => void;
  addMessage: (text: string, response: string, hasImage?: boolean) => {chatId: string; index: number} | null;
  updateResponse: (chatId: string, index: number, response: ChatResponse) => void;
  setContext: (chatId: string, context: ChatContext) => void;
};

export const useChats = create<ChatState>()(persist((set, get) => ({
  chats: [],
  activeId: null,
  navigationVersion: 0,
  newChat: () => set(state => ({activeId: null, navigationVersion: state.navigationVersion + 1})),
  selectChat: id => {
    if (get().activeId !== id && get().chats.some(chat => chat.id === id))
      set(state => ({activeId: id, navigationVersion: state.navigationVersion + 1}));
  },
  linkProject: (chatId, projectId) => set(s => ({chats:s.chats.map(c => c.id === chatId ? {...c, projectId} : c)})),
  openProject: (projectId, title) => {
    const existing = get().chats.find(c => c.projectId === projectId);
    if (existing) { get().selectChat(existing.id); return; }
    const chat: Chat = {id:crypto.randomUUID(), projectId, title, titleSource:'manual', messages:[], updatedAt:Date.now()};
    set(s => ({activeId:chat.id, chats:[chat, ...s.chats], navigationVersion:s.navigationVersion + 1}));
  },
  renameChat: (id, title) => {
    const name = Array.from(title.trim()).slice(0, 60).join('');
    if (name) set(state => ({chats:state.chats.map(chat => chat.id === id ? {...chat, title:name, titleSource:'manual'} : chat)}));
  },
  setGeneratedTitle: (id, title) => set(state => ({chats:state.chats.map(chat =>
    chat.id === id && needsGeneratedTitle(chat) && title ? {...chat, title, titleSource:'auto'} : chat)})),
  deleteChat: id => set(state => ({chats:state.chats.filter(chat => chat.id !== id),
    ...(state.activeId === id ? {activeId:null, navigationVersion:state.navigationVersion + 1} : {})})),
  addMessage: (text, response, hasImage = false) => {
    const message = text.trim();
    if (!message) return null;
    const {chats, activeId} = get();
    const existing = chats.find(chat => chat.id === activeId);
    const index = existing?.messages.length || 0;
    const chat: Chat = existing
      ? {...existing, messages: [...existing.messages, message], responses: {...existing.responses, [index]: {text: response}},
        imageTurns:hasImage && existing.imageTurns ? [...existing.imageTurns, index] : existing.imageTurns, updatedAt: Date.now()}
      : {id: crypto.randomUUID(), title: Array.from(message.replace(/\s+/g, ' ')).slice(0, 60).join(''), titleSource:'pending', messages: [message], responses: {0: {text: response}}, imageTurns:hasImage ? [0] : [], updatedAt: Date.now()};
    set({activeId: chat.id, chats: [chat, ...chats.filter(item => item.id !== chat.id)]});
    return {chatId: chat.id, index};
  },
  updateResponse: (chatId, index, response) => set(state => ({
    chats: state.chats.map(chat => chat.id === chatId && index >= 0 && index < chat.messages.length
      ? {...chat, responses: {...chat.responses, [index]: response},
        context:chat.context && chat.context.through > index ? undefined : chat.context, updatedAt: Date.now()} : chat),
  })),
  setContext: (chatId, context) => set(state => ({chats:state.chats.map(chat =>
    chat.id === chatId && context.through <= chat.messages.length - 1 && context.through > (chat.context?.through ?? 0)
      ? {...chat, context} : chat)})),
}), {
  name: 'folio-chats-v1',
  storage: createJSONStorage(() => chatSqlStorage),
  partialize: state => ({chats: state.chats}),
}));

// SQLite hydration is asynchronous. Avoid accepting a new chat before the
// stored conversations have finished loading.
const subscribeHydration = (notify: () => void) => {
  const start = useChats.persist.onHydrate(notify);
  const finish = useChats.persist.onFinishHydration(notify);
  return () => { start(); finish(); };
};
const chatHydrated = () => useChats.persist.hasHydrated();
export function useChatHydrated() {
  return useSyncExternalStore(subscribeHydration, chatHydrated, () => false);
}
