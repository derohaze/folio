import type { NousResult } from './nousClient';

const segmenter = typeof Intl.Segmenter === 'function'
  ? new Intl.Segmenter(undefined, {granularity:'grapheme'}) : null;

// Advance by whole graphemes so Arabic marks and emoji stay together.
export function advanceStreamText(visible: string, target: string, milliseconds: number): string {
  if (!target.startsWith(visible)) return target;
  const rest = target.slice(visible.length);
  if (!rest) return visible;
  const dt = Math.max(1, Math.min(milliseconds, 50));
  const rate = Math.min(2200, Math.max(110, rest.length * 4));
  const budget = Math.min(40, Math.max(1, Math.round(rate * dt / 1000)));
  let count = 0, length = 0;
  if (segmenter) {
    for (const part of segmenter.segment(rest)) {
      length += part.segment.length;
      if (++count >= budget) break;
    }
  } else {
    for (const part of Array.from(rest)) {
      length += part.length;
      if (++count >= budget) break;
    }
  }
  return visible + rest.slice(0, length);
}

export function createStreamPresenter(onFrame: (value: NousResult) => void, signal: AbortSignal) {
  let target: NousResult = {text:'', reasoning:'', tools:[]};
  let visible: NousResult = {text:'', reasoning:'', tools:[]};
  let frame = 0, lastTime = performance.now(), ended = false, cancelled = false;
  let resolveFinish: (() => void) | undefined;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const caughtUp = () => visible.text === target.text && visible.reasoning === target.reasoning;
  function publish(next: NousResult) {
    if (next.text !== visible.text || next.reasoning !== visible.reasoning || next.tools.join() !== visible.tools.join()) {
      visible = next;
      onFrame(next);
    }
  }
  function cleanup() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    signal.removeEventListener('abort', cancel);
  }
  function cancel() {
    cancelled = true;
    cleanup();
    resolveFinish?.();
  }
  function schedule() {
    if (cancelled || signal.aborted) { cancel(); return; }
    if (reduced || document.hidden) {
      publish({...target, tools:[...target.tools]});
      if (ended) { cleanup(); resolveFinish?.(); }
      return;
    }
    if (!frame && !caughtUp()) {
      lastTime = performance.now();
      frame = requestAnimationFrame(tick);
    } else if (ended && caughtUp()) { cleanup(); resolveFinish?.(); }
  }
  function tick(now: number) {
    frame = 0;
    if (cancelled || signal.aborted) { cancel(); return; }
    const dt = now - lastTime;
    lastTime = now;
    const reasoning = advanceStreamText(visible.reasoning, target.reasoning, dt);
    const text = reasoning === target.reasoning || visible.text
      ? advanceStreamText(visible.text, target.text, dt) : visible.text;
    publish({text, reasoning, tools:[...target.tools]});
    if (!caughtUp()) frame = requestAnimationFrame(tick);
    else if (ended) { cleanup(); resolveFinish?.(); }
  }
  function push(next: NousResult) {
    if (cancelled) return;
    target = {...next, tools:[...next.tools]};
    if (target.tools.join() !== visible.tools.join()) publish({...visible, tools:[...target.tools]});
    schedule();
  }
  signal.addEventListener('abort', cancel, {once:true});
  return {
    push,
    flush() {
      if (cancelled || signal.aborted) return;
      publish({...target, tools:[...target.tools]});
      cleanup();
    },
    finish(next: NousResult): Promise<void> {
      if (cancelled || signal.aborted) return Promise.resolve();
      return new Promise(resolve => { resolveFinish = resolve; ended = true; push(next); });
    },
    cancel,
  };
}
