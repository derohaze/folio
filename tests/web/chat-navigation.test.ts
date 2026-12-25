import { beforeEach, describe, expect, test } from 'bun:test';
import { useChats } from '../../src/chat/chatStore';

beforeEach(() => useChats.setState({chats:[], activeId:null, navigationVersion:0}));

describe('chat navigation', () => {
  test('regenerating an older response invalidates summaries that include it', () => {
    const first = useChats.getState().addMessage('First', 'Old answer')!;
    useChats.getState().addMessage('Second', 'Second answer');
    useChats.getState().setContext(first.chatId, {version:1, through:1, summary:'Old answer', source:'model'});
    expect(useChats.getState().chats[0].context?.through).toBe(1);
    useChats.getState().updateResponse(first.chatId, 0, {text:'New answer'});
    expect(useChats.getState().chats[0].context).toBeUndefined();
    expect(useChats.getState().chats[0].responses?.[0].text).toBe('New answer');
  });
  test('starts a new conversation without removing history', () => {
    const first = useChats.getState().addMessage('مرحبا Hello', 'أهلًا')!;
    useChats.getState().newChat();
    expect(useChats.getState().activeId).toBeNull();
    expect(useChats.getState().chats[0].id).toBe(first.chatId);
    const second = useChats.getState().addMessage('Second', '')!;
    expect(second.chatId).not.toBe(first.chatId);
    useChats.getState().selectChat(first.chatId);
    expect(useChats.getState().activeId).toBe(first.chatId);
    expect(useChats.getState().chats).toHaveLength(2);
  });

  test('ignores unknown and already selected conversations', () => {
    const turn = useChats.getState().addMessage('Hello', '')!;
    useChats.getState().selectChat('missing');
    useChats.getState().selectChat(turn.chatId);
    expect(useChats.getState().navigationVersion).toBe(0);
    useChats.getState().newChat();
    expect(useChats.getState().navigationVersion).toBe(1);
  });

  test('renames and deletes conversations independently', () => {
    const first = useChats.getState().addMessage('First', '')!;
    useChats.getState().newChat();
    const second = useChats.getState().addMessage('Second', '')!;
    useChats.getState().renameChat(first.chatId, 'عنوان جديد');
    expect(useChats.getState().chats.find(chat => chat.id === first.chatId)?.title).toBe('عنوان جديد');
    useChats.getState().deleteChat(first.chatId);
    expect(useChats.getState().activeId).toBe(second.chatId);
    useChats.getState().deleteChat(second.chatId);
    expect(useChats.getState().activeId).toBeNull();
    expect(useChats.getState().chats).toHaveLength(0);
  });
});
