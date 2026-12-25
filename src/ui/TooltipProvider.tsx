import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { tooltipPosition, type TooltipSide } from './tooltipPosition';
import './tooltip.css';

const tooltipId = 'folio-tooltip';
const selector = '[data-tip]';

function triggerFor(target: EventTarget | null): HTMLElement | null {
  return target instanceof Element ? target.closest<HTMLElement>(selector) : null;
}

function preferredSide(target: HTMLElement): TooltipSide {
  if (target.closest('.nav-rail')) return 'right';
  if (target.closest('.chat-response-actions')) return 'top';
  return 'bottom';
}

// A single portal keeps tooltips outside scrolling panels and dialog clipping.
export function TooltipProvider({children}: {children: React.ReactNode}) {
  const [target, setTarget] = useState<HTMLElement | null>(null);
  const [position, setPosition] = useState<{left: number; top: number} | null>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const active = useRef<HTMLElement | null>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    function cancelTimer() {
      if (timer.current !== undefined) window.clearTimeout(timer.current);
      timer.current = undefined;
    }
    function hide() {
      cancelTimer();
      active.current = null;
      setTarget(null);
      setPosition(null);
    }
    function show(element: HTMLElement) {
      cancelTimer();
      if (active.current === element || !element.isConnected || !element.dataset.tip?.trim()) return;
      active.current = element;
      setPosition(null);
      setTarget(element);
    }
    function over(event: PointerEvent) {
      if (event.pointerType === 'touch') return;
      if (event.target instanceof Node && bubble.current?.contains(event.target)) {
        cancelTimer();
        return;
      }
      const element = triggerFor(event.target);
      if (!element || element === triggerFor(event.relatedTarget) || element === active.current) return;
      hide();
      if (element.dataset.tip?.trim()) timer.current = window.setTimeout(() => show(element), 350);
    }
    function out(event: PointerEvent) {
      if (event.target instanceof Node && bubble.current?.contains(event.target)) {
        if (event.relatedTarget instanceof Node && bubble.current.contains(event.relatedTarget)) return;
        if (triggerFor(event.relatedTarget) === active.current) return;
        hide();
        return;
      }
      const element = triggerFor(event.target);
      if (element && element !== triggerFor(event.relatedTarget)) {
        if (active.current === element) {
          cancelTimer();
          timer.current = window.setTimeout(hide, 180);
        } else hide();
      }
    }
    function focus(event: FocusEvent) {
      const element = triggerFor(event.target);
      if (element && element.matches(':focus-visible')) show(element);
    }
    function blur(event: FocusEvent) {
      if (triggerFor(event.target)) hide();
    }
    function key(event: KeyboardEvent) {
      if (event.key === 'Escape' && (active.current || timer.current !== undefined)) {
        hide();
        event.preventDefault();
        event.stopPropagation();
      }
    }
    document.addEventListener('pointerover', over);
    document.addEventListener('pointerout', out);
    document.addEventListener('pointerdown', hide, true);
    document.addEventListener('focusin', focus);
    document.addEventListener('focusout', blur);
    document.addEventListener('keydown', key, true);
    document.addEventListener('scroll', hide, true);
    window.addEventListener('resize', hide);
    window.addEventListener('blur', hide);
    return () => {
      cancelTimer();
      document.removeEventListener('pointerover', over);
      document.removeEventListener('pointerout', out);
      document.removeEventListener('pointerdown', hide, true);
      document.removeEventListener('focusin', focus);
      document.removeEventListener('focusout', blur);
      document.removeEventListener('keydown', key, true);
      document.removeEventListener('scroll', hide, true);
      window.removeEventListener('resize', hide);
      window.removeEventListener('blur', hide);
    };
  }, []);

  useLayoutEffect(() => {
    if (!target || !bubble.current) return;
    const box = bubble.current.getBoundingClientRect();
    setPosition(tooltipPosition(target.getBoundingClientRect(), box, {
      width: document.documentElement.clientWidth, height: document.documentElement.clientHeight,
    }, preferredSide(target)));
    const ids = new Set((target.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean));
    ids.add(tooltipId);
    target.setAttribute('aria-describedby', [...ids].join(' '));
    return () => {
      const remaining = (target.getAttribute('aria-describedby') || '').split(/\s+/).filter(id => id && id !== tooltipId);
      if (remaining.length) target.setAttribute('aria-describedby', remaining.join(' '));
      else target.removeAttribute('aria-describedby');
    };
  }, [target]);

  return <>{children}{target && typeof document !== 'undefined' && createPortal(
    <div ref={bubble} id={tooltipId} role="tooltip" className="folio-tooltip" dir="auto"
      style={position ? {left:position.left, top:position.top} : {visibility:'hidden'}}>
      {target.dataset.tip}
    </div>, document.body,
  )}</>;
}
