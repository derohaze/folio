import React, { useState } from 'react';
import * as Context from '@radix-ui/react-context-menu';
import { Brain, Pencil, SquarePen, Trash2 } from 'lucide-react';
import { useI18n } from '../i18n';
import { Modal } from '../ui/Modal';
import { useChats, useChatHydrated } from './chatStore';
import { removeChatImages } from './chatImages';
import { ensureChatTitle } from './chatTitles';
import { AgentMemoryDialog } from './AgentMemoryDialog';

export function ChatSidebar({sidebarToggle}: {sidebarToggle: React.ReactNode}) {
  const {t, dir} = useI18n();
  const hydrated = useChatHydrated();
  const chats = useChats(state => state.chats);
  const activeId = useChats(state => state.activeId);
  const newChat = useChats(state => state.newChat);
  const selectChat = useChats(state => state.selectChat);
  const renameChat = useChats(state => state.renameChat);
  const deleteChat = useChats(state => state.deleteChat);
  const [dialog, setDialog] = useState<{kind:'rename'|'delete'; id:string} | null>(null);
  const [name, setName] = useState('');
  const [memoryOpen, setMemoryOpen] = useState(false);
  function confirm(e: React.FormEvent) {
    e.preventDefault();
    if (!dialog) return;
    if (dialog.kind === 'rename') {
      if (!name.trim()) return;
      renameChat(dialog.id, name);
    } else {
      deleteChat(dialog.id);
      void removeChatImages(dialog.id).catch(() => {});
    }
    setDialog(null);
  }
  return <div className="chat-sidebar" dir="ltr">
    <div className="chat-sidebar-header">
      <button className="chat-sidebar-new" disabled={!hydrated} onClick={newChat}><SquarePen size={17}/><span dir="auto">{t('New chat')}</span></button>
      {sidebarToggle}
    </div>
    <nav className="chat-sidebar-history" aria-label={t('Chat history')}>
      {chats.length > 0 && <div className="chat-sidebar-label" dir="auto">{t('Chat history')}</div>}
      {chats.map(chat => <Context.Root key={chat.id} dir={dir}>
        <Context.Trigger asChild><button data-chat-context className={'chat-sidebar-item ' + (activeId === chat.id ? 'selected' : '')}
          aria-current={activeId === chat.id ? 'page' : undefined} onClick={() => { selectChat(chat.id); void ensureChatTitle(chat.id); }} data-tip={chat.title}>
          <span dir="auto">{chat.title}</span>
        </button></Context.Trigger>
        <Context.Portal><Context.Content className="context-menu" collisionPadding={8} onCloseAutoFocus={e => e.preventDefault()}>
          <Context.Item className="context-item" onSelect={() => { setName(chat.title); setDialog({kind:'rename', id:chat.id}); }}>
            <Pencil/> {t('Rename')}
          </Context.Item>
          <Context.Item className="context-item danger" onSelect={() => setDialog({kind:'delete', id:chat.id})}>
            <Trash2/> {t('Delete')}
          </Context.Item>
        </Context.Content></Context.Portal>
      </Context.Root>)}
    </nav>
    <button className="chat-sidebar-memory" onClick={() => setMemoryOpen(true)}><Brain size={16}/><span dir="auto">{t('Agent memory')}</span></button>
    {memoryOpen && <AgentMemoryDialog onClose={() => setMemoryOpen(false)}/>}
    {dialog && <Modal title={t(dialog.kind === 'rename' ? 'Rename' : 'Delete')} onClose={() => setDialog(null)}>
      <form onSubmit={confirm}>
        {dialog.kind === 'rename' ? <input aria-label={t('Chat title')} dir="auto" value={name} maxLength={60}
          onChange={e => setName(e.target.value)} autoFocus/> : <p>{t('Delete this conversation?')}</p>}
        <div className="dialog-actions">
          <button type="submit" className={'primary ' + (dialog.kind === 'delete' ? 'destructive' : '')}
            disabled={dialog.kind === 'rename' && !name.trim()}>{t(dialog.kind === 'rename' ? 'Save' : 'Delete')}</button>
          <button type="button" className="secondary" onClick={() => setDialog(null)}>{t('Cancel')}</button>
        </div>
      </form>
    </Modal>}
  </div>;
}
