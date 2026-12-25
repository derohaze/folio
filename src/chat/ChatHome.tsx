import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowUp, Layers, Plus, Square, X } from 'lucide-react';
import folioIcon from '../assets/folio-icon.png';
import { brand } from '../brand';
import { useI18n } from '../i18n';
import { useChats, useChatHydrated, type Chat, type ChatContext, type ChatResponse } from './chatStore';
import { createDemoResponse } from './demoResponse';
import { textDirection, type TextDirection } from './textDirection';
import { ChatMarkdown } from './ChatMarkdown';
import { runNous, type NousMessage, type NousResult } from './nousClient';
import { loadChatImage, readChatImage, saveChatImage } from './chatImages';
import { ThinkingPanel } from './ThinkingPanel';
import { ChatResponseActions } from './ChatResponseActions';
import { ensureChatTitle } from './chatTitles';
import { createStreamPresenter } from './streamPresenter';
import { thinkingSeconds } from './thinkingTiming';
import { compactContext, contextData, ContextLimitError, recallTurns } from './contextCompaction';
import { summarizeContext } from './contextClient';
import { explicitMemory, relevantMemories, saveAgentMemory } from './agentMemory';
import { hasMemoryStorageError, memoryRepository, reportMemoryStorageError, type AgentMemory } from './memoryRepository';
import { nousFailure, nousFailureMessage } from './nousFailure';
import './chat.css';

type LiveResponse = NousResult & {chatId: string; index: number; startedAt: number; createdAt: number; reasoningStartedAt?: number; thinkingSeconds?: number};

async function messageHistory(chat: Chat | undefined, end: number, current: string, context: ChatContext | undefined, notes: AgentMemory[], hasImage: boolean): Promise<NousMessage[]> {
  const history: NousMessage[] = [];
  const recalled = chat && context ? recallTurns(chat, context.through, current) : [];
  if (context || notes.length) history.push({role:'user', content:contextData({summary:context?.summary, recalled, notes:notes.map(n => n.text)})});
  if (!chat) return history;
  const start = context?.through || 0;
  const images = new Map<number, string>();
  if (!hasImage) for (let i = end - 1; i >= start; i--) {
    if (chat.imageTurns && !chat.imageTurns.includes(i)) continue;
    const image = await loadChatImage(chat.id, i).catch(() => undefined);
    if (image) { images.set(i, image); break; }
  }
  for (let i = start; i < end; i++) {
    const image = images.get(i);
    const text = chat.messages[i];
    history.push({role:'user', content: image ? [
      {type:'text', text}, {type:'image_url', image_url:{url:image}},
    ] : chat.imageTurns?.includes(i) ? text + '\n[Image attached to this turn]' : text});
    const response = chat.responses?.[i];
    if (response?.provider === 'nous' && response.text && !response.error) {
      history.push({role:'assistant', content:response.text});
    }
  }
  return history;
}

export function ChatHome() {
  const {t, dir, language} = useI18n();
  const {chats, activeId, navigationVersion, addMessage, updateResponse, setContext} = useChats();
  const hydrated = useChatHydrated();
  const chat = chats.find(item => item.id === activeId);
  const [draft, setDraft] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const [imageError, setImageError] = useState(false);
  const [live, setLive] = useState<LiveResponse | null>(null);
  const [compacting, setCompacting] = useState(false);
  const [storageError, setStorageError] = useState(hasMemoryStorageError);
  const [shownImages, setShownImages] = useState<Record<number, string>>({});
  const input = useRef<HTMLTextAreaElement>(null), file = useRef<HTMLInputElement>(null);
  const scroll = useRef<HTMLDivElement>(null), follow = useRef(true);
  const controller = useRef<AbortController | null>(null), latest = useRef<LiveResponse | null>(null);

  useEffect(() => {
    const failed = () => setStorageError(true);
    window.addEventListener('folio-memory-storage-error', failed);
    if (hasMemoryStorageError()) failed();
    return () => window.removeEventListener('folio-memory-storage-error', failed);
  }, []);

  useLayoutEffect(() => {
    const el = input.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 180) + 'px';
  }, [draft]);

  useEffect(() => {
    let active = true;
    setShownImages({});
    if (chat) {
      const indices = chat.imageTurns ?? chat.messages.map((_, i) => i);
      void (async () => {
        const images: Record<number, string> = {};
        for (let offset = 0; offset < indices.length && active; offset += 24) {
          await Promise.all(indices.slice(offset, offset + 24).map(async i => {
            const image = await loadChatImage(chat.id, i).catch(() => undefined);
            if (image) images[i] = image;
          }));
        }
        if (active) setShownImages(images);
      })();
    }
    return () => { active = false; };
  }, [chat?.id, chat?.messages.length]);

  useEffect(() => () => {
    controller.current?.abort();
    const pending = latest.current;
    if (pending) updateResponse(pending.chatId, pending.index, {text:pending.text, reasoning:pending.reasoning,
      tools:pending.tools, thinkingSeconds:pending.thinkingSeconds, createdAt:pending.createdAt, provider:'nous', stopped:true});
  }, [updateResponse]);

  useEffect(() => {
    stop();
    setDraft(''); setImage(null); setImageError(false);
    follow.current = true;
  }, [navigationVersion]);

  useLayoutEffect(() => {
    if (follow.current && scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight;
  }, [chat?.id, chat?.messages.length, live?.text, live?.reasoning, live?.tools.length]);

  function stop() {
    controller.current?.abort();
    controller.current = null;
    const pending = latest.current;
    if (pending) updateResponse(pending.chatId, pending.index, {text:pending.text, reasoning:pending.reasoning,
      tools:pending.tools, thinkingSeconds:pending.thinkingSeconds, createdAt:pending.createdAt, provider:'nous', stopped:true});
    latest.current = null;
    setLive(null);
    setCompacting(false);
  }

  async function start(chatId: string, index: number, previous: Chat | undefined, message: string, attachment?: string) {
    const abort = new AbortController();
    const started = performance.now();
    const createdAt = Date.now();
    let reasoningStarted: number | undefined;
    let thoughtEnded: number | undefined;
    const thoughtSeconds = () => thinkingSeconds(reasoningStarted, thoughtEnded, performance.now());
    controller.current = abort;
    const initial: LiveResponse = {chatId, index, startedAt:started, createdAt, text:'', reasoning:'', tools:[]};
    latest.current = initial;
    setLive(initial);
    follow.current = !previous || index === previous.messages.length - 1;
    const presenter = createStreamPresenter(next => {
      if (abort.signal.aborted) return;
      const now = performance.now();
      if (next.reasoning && reasoningStarted === undefined) reasoningStarted = now;
      if (next.text && reasoningStarted !== undefined && thoughtEnded === undefined) thoughtEnded = now;
      const snapshot = {...next, chatId, index, startedAt:started, createdAt, reasoningStartedAt:reasoningStarted,
        thinkingSeconds:next.reasoning ? thoughtSeconds() : undefined};
      latest.current = snapshot;
      setLive(snapshot);
    }, abort.signal);
    try {
      const explicit = explicitMemory(message);
      if (explicit) {
        try {
          const saved = await memoryRepository.list<AgentMemory>('memories');
          if (!saved.some(note => note.text === explicit)) await saveAgentMemory(explicit);
        } catch { reportMemoryStorageError(); }
      }
      const notes = await memoryRepository.list<AgentMemory>('memories').catch(() => []);
      const relevant = relevantMemories(notes, message);
      const context = previous ? await compactContext({chat:previous, index, currentText:message, hasImage:!!attachment,
        signal:abort.signal, summarize:summarizeContext,
        onCheckpoint: checkpoint => { if (!abort.signal.aborted) setContext(chatId, checkpoint); },
        onCompacting: active => { if (controller.current === abort) setCompacting(active); },
      }) : undefined;
      const history = await messageHistory(previous, index, message, context, relevant, !!attachment);
      if (abort.signal.aborted) return;
      history.push({role:'user', content: attachment ? [
        {type:'text', text:message}, {type:'image_url', image_url:{url:attachment}},
      ] : message});
      const result = await runNous(history, abort.signal, next => {
        if (abort.signal.aborted) return;
        presenter.push(next);
      });
      await presenter.finish(result);
      if (!abort.signal.aborted) updateResponse(chatId, index, {...result,
        thinkingSeconds:result.reasoning ? thoughtSeconds() : undefined, createdAt, provider:'nous'});
    } catch (error) {
      if (!abort.signal.aborted) {
        presenter.flush();
        const partial = latest.current;
        updateResponse(chatId, index, {text:partial?.text || '', reasoning:partial?.reasoning || '',
          tools:partial?.tools || [], thinkingSeconds:partial?.thinkingSeconds, createdAt, provider:'nous',
          error:error instanceof ContextLimitError ? 'context-limit' : nousFailure(error)});
      }
    } finally {
      presenter.cancel();
      if (index === 0 && !abort.signal.aborted) void ensureChatTitle(chatId);
      if (controller.current === abort) {
        controller.current = null;
        latest.current = null;
        setLive(null);
        setCompacting(false);
      }
    }
  }

  function submit() {
    if ((!draft.trim() && !image) || controller.current) return;
    const message = draft.trim() || t('Describe this image');
    const turn = addMessage(message, '', !!image);
    if (!turn) return;
    const attachment = image || undefined;
    if (attachment) void saveChatImage(turn.chatId, turn.index, attachment).catch(() => {});
    setDraft(''); setImage(null); setImageError(false);
    void start(turn.chatId, turn.index, chat, message, attachment);
    input.current?.focus();
  }

  async function regenerate(index: number) {
    if (!chat || controller.current) return;
    const attachment = await loadChatImage(chat.id, index).catch(() => undefined);
    if (controller.current || useChats.getState().activeId !== chat.id) return;
    updateResponse(chat.id, index, {text:'', provider:'nous'});
    void start(chat.id, index, chat, chat.messages[index], attachment);
  }
  async function selectImage(event: React.ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0];
    event.target.value = '';
    if (!selected) return;
    try { setImage(await readChatImage(selected)); setImageError(false); }
    catch { setImageError(true); }
  }

  if (!hydrated) return <main className="chat-home" dir={dir} aria-busy="true">
    <p className="chat-local-note" role="status">{t('Loading conversations…')}</p>
  </main>;

  return <main className="chat-home" dir={dir}>
    {storageError && <p className="chat-local-note chat-storage-warning" role="alert">{t('Local memory is unavailable. Changes may not be saved.')}</p>}
    {chat ? <div className="chat-scroll" ref={scroll} onScroll={e => {
      const el = e.currentTarget;
      follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 70;
    }}>
      <div className="chat-messages" aria-label={t('Chat')}>
        {chat.messages.map((message, index) => {
          const pending = live?.chatId === chat.id && live.index === index ? live : null;
          const response: ChatResponse = chat.responses?.[index] || {text:createDemoResponse(message, language)};
          const text = pending?.text ?? response.text;
          const reasoning = pending?.reasoning ?? response.reasoning ?? '';
          const messageDirection = textDirection(message, dir);
          const responseDirection: TextDirection = textDirection(text || reasoning, messageDirection);
          const thumbnail = shownImages[index];
          const thinking = !!pending && !text;
          return <section className="chat-exchange" key={chat.id + '-' + index}>
            <div className="chat-turn"><div className="chat-user-message" dir={messageDirection}>
              {thumbnail && <img className="chat-message-image" src={thumbnail} alt={t('Attached image')}/>}
              {message}
            </div></div>
            <div className="chat-assistant" dir="ltr">
              {pending && compacting && <div className="chat-compacting" role="status"><Layers size={15}/><span className="thinking-shimmer">Compacting context</span></div>}
              {!(pending && compacting) && <ThinkingPanel reasoning={reasoning} thinking={thinking} active={!!pending} startedAt={pending?.startedAt}
                reasoningStartedAt={pending?.reasoningStartedAt}
                seconds={pending?.thinkingSeconds ?? response.thinkingSeconds}/>}
              <div className="chat-answer" dir={responseDirection} tabIndex={!pending && text ? 0 : undefined}>
              {text && <ChatMarkdown text={text} direction={responseDirection} streaming={!!pending}/>}
              {response.error && !pending && <p className="chat-local-note" role="alert">{t(nousFailureMessage(response.error))}</p>}
              {response.stopped && !pending && <p className="chat-local-note">{t('Response stopped')}</p>}
              {!pending && (text || response.error || response.stopped) && <ChatResponseActions
                text={text} t={t} onRegenerate={() => { void regenerate(index); }}/>}
              </div>
            </div>
          </section>;
        })}
      </div>
    </div> : <div className="chat-welcome">
      <img className="chat-brand-mark" src={folioIcon} alt={brand.name} draggable={false}/>
      <h1>{t('What should we work on?')}</h1>
    </div>}
    <div className="chat-compose-wrap">
      <form className="chat-compose" onSubmit={e => { e.preventDefault(); submit(); }}>
        {image && <div className="chat-image-preview"><img src={image} alt={t('Attached image')}/>
          <button type="button" onClick={() => setImage(null)} aria-label={t('Remove image')}><X size={15}/></button></div>}
        {imageError && <p className="chat-local-note" role="alert">{t('Choose a PNG, JPEG or WebP image up to 4 MB.')}</p>}
        <textarea ref={input} value={draft} onChange={e => setDraft(e.target.value)}
          placeholder={t('Do anything')} aria-label={t('Message')} rows={1} dir="auto"
          onKeyDown={e => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); }
          }}/>
        <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={e => { void selectImage(e); }}/>
        <div className="chat-compose-actions" dir="ltr">
          <button type="button" className="chat-add" aria-label={t('Attach image')} data-tip={t('Attach image')}
            onClick={() => file.current?.click()}><Plus size={21}/></button>
          {live ? <button className="chat-send" type="button" onClick={stop} aria-label={t('Stop response')} data-tip={t('Stop response')}><Square size={15} fill="currentColor"/></button>
            : <button className="chat-send" type="submit" disabled={!draft.trim() && !image} aria-label={t('Send message')} data-tip={t('Send message')}><ArrowUp size={19} strokeWidth={2.2}/></button>}
        </div>
      </form>
    </div>
  </main>;
}
