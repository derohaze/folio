import { beforeEach, describe, expect, test } from 'bun:test';
import { normalizeChatTitle } from '../../src/chat/chatTitles';
import { useChats } from '../../src/chat/chatStore';

beforeEach(() => useChats.setState({chats:[], activeId:null, navigationVersion:0}));

describe('automatic chat titles', () => {
  test('cleans titles and rejects markup', () => {
    expect(normalizeChatTitle('العنوان: «ترتيب ملفات المشروع»')).toBe('ترتيب ملفات المشروع');
    expect(normalizeChatTitle('Title: "Project file organization"')).toBe('Project file organization');
    expect(normalizeChatTitle('<script>bad</script>')).toBeNull();
    expect(Array.from(normalizeChatTitle('كلمة '.repeat(30)) || '').length).toBeLessThanOrEqual(60);
  });

  test('keeps a manual title if generation finishes later', () => {
    const turn = useChats.getState().addMessage('شرح الملفات', '')!;
    useChats.getState().renameChat(turn.chatId, 'عنواني');
    useChats.getState().setGeneratedTitle(turn.chatId, 'عنوان آلي');
    expect(useChats.getState().chats[0].title).toBe('عنواني');
  });

  test('updates the initial title and preserves it after further messages', () => {
    const turn = useChats.getState().addMessage('شرح الملفات', '')!;
    useChats.getState().setGeneratedTitle(turn.chatId, 'تنظيم الملفات');
    useChats.getState().addMessage('ثم ماذا؟', '');
    expect(useChats.getState().chats[0].title).toBe('تنظيم الملفات');
    expect(useChats.getState().chats[0].titleSource).toBe('auto');
  });
});
