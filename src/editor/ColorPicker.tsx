import React, { useEffect, useState } from 'react';
import { useI18n } from '../i18n';
import './block-builder.css';

type HSV = {h: number; s: number; v: number};
const presets = ['#17363c','#087e83','#205eaa','#6545a5','#8b3981','#b94253','#a34f36','#816020','#426b28','#202124','#666666','#ffffff'];
function toHsv(hex: string): HSV {
  const [r,g,b] = [1,3,5].map(i => parseInt(hex.slice(i,i+2),16) / 255);
  const max = Math.max(r,g,b), min = Math.min(r,g,b), d = max-min;
  let h = d === 0 ? 0 : max === r ? ((g-b)/d)%6 : max === g ? (b-r)/d+2 : (r-g)/d+4;
  h = (h*60+360)%360;
  return {h, s: max ? d/max : 0, v: max};
}
function toHex({h,s,v}: HSV) {
  const c = v*s, x = c*(1-Math.abs((h/60)%2-1)), m = v-c;
  const rgb = h < 60 ? [c,x,0] : h < 120 ? [x,c,0] : h < 180 ? [0,c,x] :
    h < 240 ? [0,x,c] : h < 300 ? [x,0,c] : [c,0,x];
  return '#' + rgb.map(n => Math.round((n+m)*255).toString(16).padStart(2,'0')).join('');
}
export function ColorPicker({value, onChange}: {value: string; onChange: (color: string) => void}) {
  const {t} = useI18n();
  const [hsv, setHsv] = useState(() => toHsv(value));
  const [hex, setHex] = useState(value);
  useEffect(() => {
    setHex(value);
    setHsv(old => { const next = toHsv(value); return next.s === 0 ? {...next, h: old.h} : next; });
  }, [value]);
  function change(next: HSV) { setHsv(next); const color = toHex(next); setHex(color); onChange(color); }
  function pick(e: React.PointerEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const clamp = (v: number) => Math.max(0, Math.min(1,v));
    change({...hsv, s: clamp((e.clientX-rect.left)/rect.width), v: 1-clamp((e.clientY-rect.top)/rect.height)});
  }
  function commitHex() {
    if (/^#[\da-f]{6}$/i.test(hex)) onChange(hex.toLowerCase());
    else setHex(value);
  }
  return <div className="block-color-picker" dir="ltr">
    <div className="color-area" role="slider" tabIndex={0} aria-label={t('Saturation and brightness')}
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(hsv.s*100)}
      aria-valuetext={Math.round(hsv.s*100) + '% / ' + Math.round(hsv.v*100) + '%'}
      style={{backgroundColor: 'hsl(' + hsv.h + ' 100% 50%)'}}
      onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); pick(e); }}
      onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) pick(e); }}
      onKeyDown={e => {
        if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)) return;
        e.preventDefault(); const limit = (n: number) => Math.max(0,Math.min(1,n));
        change({...hsv, s: limit(hsv.s + (e.key === 'ArrowRight' ? .02 : e.key === 'ArrowLeft' ? -.02 : 0)),
          v: limit(hsv.v + (e.key === 'ArrowUp' ? .02 : e.key === 'ArrowDown' ? -.02 : 0))});
      }}>
      <span style={{left: hsv.s*100 + '%', top: (1-hsv.v)*100 + '%', background: toHex(hsv)}}/>
    </div>
    <input className="hue-slider" type="range" min={0} max={359} value={Math.round(hsv.h)}
      aria-label={t('Hue')} onChange={e => change({...hsv, h: Number(e.target.value)})}/>
    <label className="hex-field"><span>HEX</span><input value={hex} maxLength={7} aria-label="HEX"
      onChange={e => { const v = e.target.value; setHex(v); if (/^#[\da-f]{6}$/i.test(v)) onChange(v.toLowerCase()); }}
      onBlur={commitHex} onKeyDown={e => { if (e.key === 'Enter') { commitHex(); e.currentTarget.blur(); } }}/></label>
    <div className="color-presets">{presets.map(color => <button key={color} type="button" style={{backgroundColor:color}}
      aria-label={color} aria-pressed={value.toLowerCase() === color} onClick={() => onChange(color)}/>)}</div>
  </div>;
}
