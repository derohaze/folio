import React, {useRef, useState} from 'react';
import {useI18n} from '../i18n';
import {snapBox} from './alignment';
import {chartGeometry} from './chartGeometry';
import {slideDecorations} from './decorations';
import {elementText, SLIDE_HEIGHT, SLIDE_WIDTH, type Deck, type DeckElement, type DeckOp, type Slide} from './deck';

type Box = {x:number; y:number; w:number; h:number};
const percent = (n: number, total: number) => n / total * 100 + '%';
function Chart({deck, element}: {deck:Deck; element:Extract<DeckElement,{type:'chart'}>}) {
  const g = chartGeometry(deck,element,element.w*72,element.h*72);
  return <svg viewBox={'0 0 ' + g.width + ' ' + g.height} className="slide-chart" aria-hidden="true">
    <line x1={g.left} x2={g.right} y1={g.base} y2={g.base} stroke="#A9B4C4" strokeWidth="1"/>
    {element.chartType === 'line' && <polyline points={g.points.map(p => p.x + ',' + p.y).join(' ')}
      fill="none" stroke={element.color} strokeWidth="2.5" strokeLinejoin="round"/>}
    {g.points.map((p,i) => <g key={i}>
      {element.chartType === 'column'
        ? <rect x={p.x-p.width/2} y={Math.min(p.y,p.base)} width={p.width} height={Math.max(.5,Math.abs(p.y-p.base))} fill={p.color}/>
        : <circle cx={p.x} cy={p.y} r={3.5} fill={p.color}/>}
      {p.showLabel && <text x={p.x} y={g.bottom+15} fontSize="10" textAnchor="middle" fill="#46576D">{p.label}</text>}
      {g.points.length <= 12 && <text x={p.x} y={Math.max(11,p.y-7)} fontSize="11" textAnchor="middle" fill="#18253B">{p.value}</text>}
    </g>)}
  </svg>;
}
export function SlideCanvas({deck, slide, selected, onSelect, onOps, miniature = false}: {
  deck:Deck; slide:Slide; selected?:string; onSelect?: (id:string,add?:boolean) => void;
  onOps?: (ops:DeckOp[]) => void; miniature?:boolean;
}) {
  const {t} = useI18n();
  const canvas = useRef<HTMLDivElement>(null);
  const drag = useRef<{id:string; x:number; y:number; box:Box; resize:boolean; latest:Box} | null>(null);
  const [draft,setDraft] = useState<{id:string; box:Box} | null>(null);
  const [guides,setGuides] = useState<{x:number|null; y:number|null}>({x:null,y:null});
  const [editing,setEditing] = useState<string | null>(null);
  const [editText,setEditText] = useState('');
  function down(e: React.PointerEvent<HTMLDivElement>, el: DeckElement) {
    if (!onSelect || e.button !== 0 || editing === el.id) return;
    e.stopPropagation(); onSelect(el.id,e.shiftKey||e.ctrlKey);
    if (!onOps || el.locked) return;
    const box = {x:el.x,y:el.y,w:el.w,h:el.h};
    drag.current = {id:el.id,x:e.clientX,y:e.clientY,box,latest:box,
      resize:!!(e.target as Element).closest('[data-resize]')};
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e: React.PointerEvent<HTMLDivElement>) {
    const d = drag.current, rect = canvas.current?.getBoundingClientRect();
    if (!d || !rect) return;
    const dx = (e.clientX-d.x)/rect.width*SLIDE_WIDTH, dy = (e.clientY-d.y)/rect.height*SLIDE_HEIGHT;
    if (Math.abs(dx)+Math.abs(dy) <= .015) {
      d.latest = d.box; setDraft(null); setGuides({x:null,y:null}); return;
    }
    let box = d.resize ? {...d.box,w:Math.max(.2,Math.min(SLIDE_WIDTH-d.box.x,d.box.w+dx)),
      h:Math.max(.2,Math.min(SLIDE_HEIGHT-d.box.y,d.box.h+dy))}
      : {...d.box,x:Math.max(0,Math.min(SLIDE_WIDTH-d.box.w,d.box.x+dx)),
        y:Math.max(0,Math.min(SLIDE_HEIGHT-d.box.h,d.box.y+dy))};
    if (!d.resize) {
      const snapped = snapBox(box,slide.elements.filter(el => el.id !== d.id));
      box = snapped.box; setGuides({x:snapped.guideX,y:snapped.guideY});
    }
    d.latest = box; setDraft({id:d.id,box});
  }
  function up(e: React.PointerEvent<HTMLDivElement>, cancel = false) {
    const d = drag.current; if (!d) return;
    drag.current = null; setDraft(null); setGuides({x:null,y:null});
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    if (!cancel && Object.keys(d.box).some(k => Math.abs(d.box[k as keyof Box]-d.latest[k as keyof Box]) > .015))
      onOps?.([{type:'element.setBox',id:d.id,box:d.latest}]);
  }
  function finishEdit(id: string) {
    if (editing !== id) return;
    setEditing(null); onOps?.([{type:'element.setText',id,text:editText}]);
  }
  return <div ref={canvas} className={'slide-canvas' + (miniature ? ' slide-miniature' : '')}
    style={{background:slide.background}} dir="ltr">
    {slideDecorations(deck,slide).map((d,i) => <div key={'decoration-' + i} className="slide-decoration" aria-hidden="true"
      style={{left:percent(d.x,SLIDE_WIDTH),top:percent(d.y,SLIDE_HEIGHT),width:percent(d.w,SLIDE_WIDTH),
        height:percent(d.h,SLIDE_HEIGHT),background:d.color}}/>)}
    {slide.elements.map(el => {
      const box = draft?.id === el.id ? draft.box : el;
      const name = el.type === 'text' ? elementText(deck,el) : el.type==='image'?el.alt:t(el.type === 'chart' ? 'Chart' : 'Brand logo');
      const active=selected?.split(' ').includes(el.id);
      const style: React.CSSProperties = {left:percent(box.x,SLIDE_WIDTH),top:percent(box.y,SLIDE_HEIGHT),
        width:percent(box.w,SLIDE_WIDTH),height:percent(box.h,SLIDE_HEIGHT)};
      return <div key={el.id} className={'slide-element' + (active && !miniature ? ' selected' : '')}
        style={style} role={onSelect ? 'button' : undefined} tabIndex={onSelect ? 0 : undefined}
        aria-label={onSelect ? name : undefined} aria-pressed={onSelect ? !!active : undefined}
        onPointerDown={e => down(e,el)} onPointerMove={move} onPointerUp={e => up(e)} onPointerCancel={e => up(e,true)}
        onFocus={e => { if (onSelect && !active && e.currentTarget.matches(':focus-visible')) onSelect(el.id); }}
        onDoubleClick={() => { if (onOps && el.type === 'text' && !el.binding && !el.locked) {
          drag.current = null; setDraft(null); setEditing(el.id); setEditText(el.text);
        }}}
        onKeyDown={e => {
          if (e.target !== e.currentTarget || !onOps || el.locked) return;
          if (e.key === 'Enter' && el.type === 'text' && !el.binding) {
            e.preventDefault(); setEditing(el.id); setEditText(el.text); return;
          }
          if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)) return;
          e.preventDefault(); const step = e.shiftKey ? .5 : .1;
          const x = Math.max(0,Math.min(SLIDE_WIDTH-el.w,el.x + (e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0)));
          const y = Math.max(0,Math.min(SLIDE_HEIGHT-el.h,el.y + (e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0)));
          onOps([{type:'element.setBox',id:el.id,box:{x,y,w:el.w,h:el.h}}]);
        }}>
        {el.type === 'text' ? editing === el.id ?
          <textarea autoFocus value={editText} dir="auto" onChange={e => setEditText(e.target.value)}
            onBlur={() => finishEdit(el.id)} onKeyDown={e => { if (e.key === 'Escape') {setEditing(null); e.stopPropagation();} }} />
          : <div className="slide-text" dir="auto" style={{fontSize:(el.size / 960 * 100) + 'cqw',
            fontWeight:el.bold ? 700 : 400,color:el.color}}><span style={{width:'100%',textAlign:el.align}}>{name}</span></div>
          : el.type === 'chart' ? <Chart deck={deck} element={el}/>
          : el.type==='image'? <img src={deck.assets?.[el.asset]} alt={el.alt} draggable={false}/> : deck.logo && <img src={deck.logo} alt="" draggable={false}/>}
        {selected === el.id && onOps && !el.locked && <span data-resize className="slide-resize" aria-hidden="true"/>}
      </div>;
    })}
    {guides.x !== null && <div className="slide-guide vertical" aria-hidden="true" style={{left:percent(guides.x,SLIDE_WIDTH)}}/>}
    {guides.y !== null && <div className="slide-guide horizontal" aria-hidden="true" style={{top:percent(guides.y,SLIDE_HEIGHT)}}/>}
  </div>;
}
