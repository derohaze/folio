import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { useFocusScopeBranch } from '@radix-ui/react-focus-scope';
import { ChevronDown, Pipette } from 'lucide-react';
import { useI18n } from '../i18n';

type HSV = {h: number; s: number; v: number};
const presets = ['#197c68', '#3478f6', '#6545a5', '#a77aff', '#b94253', '#ed9141', '#e5b63c', '#65a65a', '#17363c', '#202124', '#8a8a94', '#ffffff'];
const PANEL_WIDTH = 268;
const PANEL_HEIGHT = 300;
const EASE = [.4, 0, .2, 1] as const;

function parseHex(value: string) {
  const hex = value.trim().toLowerCase();
  const match = /^#?([\da-f]{3}|[\da-f]{6})$/.exec(hex);
  if (!match) return null;
  let body = match[1];
  if (body.length === 3) body = body.split('').map(c => c + c).join('');
  return '#' + body;
}
function hexToHsv(hex: string): HSV {
  const clean = parseHex(hex) || '#000000';
  const [r, g, b] = [1, 3, 5].map(i => parseInt(clean.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = d === 0 ? 0 : max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  return {h, s: max ? d / max : 0, v: max};
}
function hsvToHex({h, s, v}: HSV) {
  const c = v * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = v - c;
  const rgb = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] :
    h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return '#' + rgb.map(n => Math.round((n + m) * 255).toString(16).padStart(2, '0')).join('');
}
const limit = (n: number) => Math.max(0, Math.min(1, n));

export function ColorField({value, onChange, label}: {value: string; onChange: (color: string) => void; label?: string}) {
  const {t, dir} = useI18n();
  const [open, setOpen] = useState(false);
  const [hsv, setHsv] = useState<HSV>(() => hexToHsv(value));
  const [hexDraft, setHexDraft] = useState(value);
  const [dragging, setDragging] = useState(false);
  const [pos, setPos] = useState<{left: number; top: number; placement: 'top' | 'bottom'; maxHeight: number}>();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [panelEl, setPanelEl] = useState<HTMLDivElement | null>(null);
  const setPanelNode = useCallback((node: HTMLDivElement | null) => { panelRef.current = node; setPanelEl(node); }, []);
  useFocusScopeBranch(panelEl);
  const areaRef = useRef<HTMLDivElement>(null);
  const hueRef = useRef<HTMLDivElement>(null);
  const hasEyeDropper = typeof window !== 'undefined' && 'EyeDropper' in window;

  useEffect(() => {
    setHexDraft(value);
    const next = parseHex(value);
    if (!next || next === hsvToHex(hsv)) return;
    const converted = hexToHsv(next);
    setHsv(old => ({...converted, h: converted.s === 0 ? old.h : converted.h}));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const place = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const viewportW = window.innerWidth, viewportH = window.innerHeight;
    let left = dir === 'rtl' ? rect.right - PANEL_WIDTH : rect.left;
    left = Math.max(8, Math.min(viewportW - PANEL_WIDTH - 8, left));
    const below = viewportH - rect.bottom - 12;
    const above = rect.top - 12;
    const placement: 'top' | 'bottom' = below < PANEL_HEIGHT && above > below ? 'top' : 'bottom';
    const maxHeight = Math.max(160, placement === 'top' ? above : below);
    const top = placement === 'top' ? Math.max(8, rect.top - Math.min(PANEL_HEIGHT, maxHeight) - 8) : rect.bottom + 8;
    setPos({left, top, placement, maxHeight});
  }, [dir]);

  useLayoutEffect(() => { if (open) place(); }, [open, place]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (panelRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      event.stopPropagation();
      setOpen(false);
      triggerRef.current?.focus();
    };
    const onResize = () => place();
    document.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('resize', onResize);
    };
  }, [open, place]);

  useEffect(() => {
    if (dragging) return;
    const onUp = () => setDragging(false);
    window.addEventListener('pointerup', onUp);
    return () => window.removeEventListener('pointerup', onUp);
  }, [dragging]);

  function apply(next: HSV) {
    setHsv(next);
    const color = hsvToHex(next);
    setHexDraft(color);
    onChange(color);
  }
  function pickArea(event: React.PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    apply({...hsv, s: limit((event.clientX - rect.left) / rect.width), v: 1 - limit((event.clientY - rect.top) / rect.height)});
  }
  function pickHue(event: React.PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    apply({...hsv, h: limit((event.clientX - rect.left) / rect.width) * 360});
  }
  function areaKey(event: React.KeyboardEvent<HTMLDivElement>) {
    const step = event.shiftKey ? 0.1 : 0.02;
    let s = hsv.s, v = hsv.v;
    if (event.key === 'ArrowLeft') s -= step;
    else if (event.key === 'ArrowRight') s += step;
    else if (event.key === 'ArrowUp') v += step;
    else if (event.key === 'ArrowDown') v -= step;
    else return;
    event.preventDefault();
    apply({...hsv, s: limit(s), v: limit(v)});
  }
  function hueKey(event: React.KeyboardEvent<HTMLDivElement>) {
    const step = event.shiftKey ? 10 : 2;
    let h = hsv.h;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') h -= step;
    else if (event.key === 'ArrowRight' || event.key === 'ArrowUp') h += step;
    else if (event.key === 'Home') h = 0;
    else if (event.key === 'End') h = 360;
    else return;
    event.preventDefault();
    apply({...hsv, h: (h + 360) % 360});
  }
  function commitHex() {
    const parsed = parseHex(hexDraft);
    if (!parsed) { setHexDraft(value); return; }
    setHexDraft(parsed);
    if (parsed !== value.toLowerCase()) onChange(parsed);
  }
  async function pickFromScreen() {
    try {
      const EyeDropperClass = (window as unknown as {EyeDropper: new () => {open: () => Promise<{sRGBHex: string}>}}).EyeDropper;
      const result = await new EyeDropperClass().open();
      const parsed = parseHex(result.sRGBHex);
      if (parsed) onChange(parsed);
    } catch { /* The user dismissed the eye dropper. */ }
  }
  const current = hsvToHex(hsv);

  return <>
    <button type="button" ref={triggerRef} className="cp-trigger" aria-label={label || t('Color')} aria-haspopup="dialog" aria-expanded={open}
      onClick={() => setOpen(open => !open)}>
      <span className="cp-chip" style={{background: value}}/>
      <span className="cp-value" dir="ltr">{value}</span>
      <ChevronDown size={14} className="cp-caret" aria-hidden="true"/>
    </button>
    {typeof document !== 'undefined' && createPortal(<AnimatePresence>
      {open && pos && <motion.div ref={setPanelNode} className="cp-panel" role="dialog" aria-label={label || t('Color')} dir="ltr"
        style={{left: pos.left, top: pos.top, maxHeight: pos.maxHeight, pointerEvents: 'auto', transformOrigin: pos.placement === 'top' ? 'center bottom' : 'center top'}}
        initial={{opacity: 0, scale: .94, y: pos.placement === 'top' ? 8 : -8}}
        animate={{opacity: 1, scale: 1, y: 0}}
        exit={{opacity: 0, scale: .97, y: pos.placement === 'top' ? 5 : -5}}
        transition={{duration: .2, ease: [...EASE]}}>
        <div ref={areaRef} className="cp-area" role="slider" tabIndex={0} aria-label={t('Saturation and brightness')}
          aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(hsv.s * 100)}
          aria-valuetext={`${Math.round(hsv.s * 100)}% / ${Math.round(hsv.v * 100)}%`}
          style={{background: `linear-gradient(to top, #000, rgba(0,0,0,0)), linear-gradient(to right, #fff, hsl(${hsv.h} 100% 50%))`}}
          onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); setDragging(true); pickArea(event); }}
          onPointerMove={event => { if (event.currentTarget.hasPointerCapture(event.pointerId)) pickArea(event); }}
          onPointerUp={event => { if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); setDragging(false); }}
          onPointerCancel={() => setDragging(false)} onKeyDown={areaKey}>
          <span className={'cp-thumb' + (dragging ? ' dragging' : '')} style={{left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: current}}>
            {dragging && <i className="cp-loupe" style={{background: current}}/>}
          </span>
        </div>
        <div className="cp-row">
          {hasEyeDropper && <button type="button" className="cp-dropper" aria-label={t('Pick a color from the screen')} data-tip={t('Pick a color from the screen')}
            onClick={() => { void pickFromScreen(); }}><Pipette size={16}/></button>}
          <div ref={hueRef} className="cp-hue" role="slider" tabIndex={0} aria-label={t('Hue')}
            aria-valuemin={0} aria-valuemax={360} aria-valuenow={Math.round(hsv.h)} aria-valuetext={`${Math.round(hsv.h)}°`}
            onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); pickHue(event); }}
            onPointerMove={event => { if (event.currentTarget.hasPointerCapture(event.pointerId)) pickHue(event); }}
            onPointerUp={event => { if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); }}
            onKeyDown={hueKey}>
            <span className="cp-hue-thumb" style={{left: `${(hsv.h / 360) * 100}%`, background: `hsl(${hsv.h} 100% 50%)`}}/>
          </div>
        </div>
        <div className="cp-bottom">
          <label className="cp-hex">
            <span>#</span>
            <input value={hexDraft.replace('#', '')} maxLength={6} aria-label={t('Hex color')} spellCheck={false}
              onChange={event => {
                const next = '#' + event.target.value.replace(/[^0-9a-f]/gi, '').toLowerCase();
                setHexDraft(next);
                const parsed = parseHex(next);
                if (parsed) { const converted = hexToHsv(parsed); setHsv(old => ({...converted, h: converted.s === 0 ? old.h : converted.h})); onChange(parsed); }
              }}
              onBlur={commitHex}
              onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); commitHex(); event.currentTarget.blur(); }
                if (event.key === 'Escape') { setHexDraft(value); event.currentTarget.blur(); event.stopPropagation(); } }}/>
          </label>
          <div className="cp-presets" role="group" aria-label={t('Color presets')}>
            {presets.map(color => <button type="button" key={color} style={{background: color}}
              aria-label={color} aria-pressed={value.toLowerCase() === color} data-tip={color}
              onClick={() => onChange(color)}/>)}
          </div>
        </div>
      </motion.div>}
    </AnimatePresence>, document.body)}
  </>;
}
