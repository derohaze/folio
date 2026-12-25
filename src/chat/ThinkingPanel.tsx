import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { ChatMarkdown } from './ChatMarkdown';
import { textDirection } from './textDirection';
import { thinkingCollapseDelay } from './thinkingTiming';

export function ThinkingPanel({reasoning, thinking, active, seconds, startedAt, reasoningStartedAt}: {
  reasoning: string; thinking: boolean; active: boolean; seconds?: number; startedAt?: number; reasoningStartedAt?: number;
}) {
  const [open, setOpen] = useState(thinking);
  const [overflow, setOverflow] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [animateItems, setAnimateItems] = useState(false);
  const viewport = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const wasActive = useRef(active);
  const sessionStart = useRef(startedAt);
  const firstReasoningAt = useRef<number | null>(null);
  const manuallyToggled = useRef(false);
  const id = useId();

  useEffect(() => {
    if (!thinking || reasoningStartedAt === undefined) return;
    const tick = () => setElapsed(Math.max(0, Math.floor((performance.now() - reasoningStartedAt) / 1000)));
    tick();
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [thinking, reasoningStartedAt]);

  useLayoutEffect(() => {
    if (startedAt !== undefined && sessionStart.current !== startedAt) {
      sessionStart.current = startedAt;
      firstReasoningAt.current = null;
      manuallyToggled.current = false;
      follow.current = true;
      setAnimateItems(false);
      setOpen(true);
    }
    if (startedAt !== undefined && reasoning && firstReasoningAt.current === null) {
      firstReasoningAt.current = performance.now();
      if (!manuallyToggled.current) setOpen(true);
    }
  }, [startedAt, reasoning]);

  useEffect(() => {
    if (active) { wasActive.current = true; return; }
    if (!wasActive.current) return;
    wasActive.current = false;
    const delay = thinkingCollapseDelay(firstReasoningAt.current, performance.now());
    const timer = window.setTimeout(() => {
      if (!manuallyToggled.current) setOpen(false);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [active]);

  useLayoutEffect(() => {
    const el = viewport.current;
    if (!el || !open) return;
    setOverflow(el.scrollHeight > 180);
    if (follow.current) el.scrollTop = el.scrollHeight;
  }, [reasoning, open, active]);

  if (!reasoning && !thinking) return null;
  const label = seconds ? 'Thought for '+seconds+'s' : 'Thinking';
  return <div className="chat-thinking" dir="ltr">
    <button type="button" className="chat-thinking-toggle" aria-expanded={open} aria-controls={id}
      onClick={() => {
        manuallyToggled.current = true;
        follow.current = active;
        setAnimateItems(!active && !open);
        if (!open && !active && viewport.current) viewport.current.scrollTop = 0;
        setOpen(value => !value);
      }}>
      {thinking ? <><span className="thinking-shimmer">Thinking...</span>
        {reasoningStartedAt !== undefined && <span className="thinking-elapsed">{elapsed}s</span>}</>
        : <span>{label}</span>}
    </button>
    <div id={id} className={'chat-thinking-collapse ' + (open ? 'is-open ' : '') + (animateItems ? 'animate-items' : '')} aria-hidden={!open} inert={!open}>
      <div className="chat-thinking-clip">
        <div ref={viewport} className={'chat-thinking-viewport ' + (thinking && overflow ? 'is-fading' : '')}
          onScroll={e => {
            const el = e.currentTarget;
            if (active) follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
          }}>
          {reasoning && <div className="chat-thinking-steps" dir={textDirection(reasoning, 'ltr')}>
            <ChatMarkdown text={reasoning} direction={textDirection(reasoning, 'ltr')} streaming={active}/>
          </div>}
        </div>
      </div>
    </div>
  </div>;
}
