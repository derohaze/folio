export const SLIDE_WIDTH = 13.333333;
export const SLIDE_HEIGHT = 7.5;
const HISTORY_LIMIT = 12;
const COLOR = /^#[0-9a-f]{6}$/i;

export type SourceRow = {id: string; row: number; label: string; value: number};
export type DeckSource = {
  fileId: string; fingerprint: string; name: string; sheet: string;
  labelColumn: number; valueColumn: number; firstRow: number; lastRow: number;
  unit: string; rounding: number; rows: SourceRow[]; original: string;
  originalFormat?: 'xlsx' | 'csv' | 'txt';
  valueLabel?: string;
};
type Box = {x: number; y: number; w: number; h: number};
type BaseElement = Box & {id: string; locked?: boolean};
export type DeckElement =
  | (BaseElement & {type: 'text'; text: string; size: number; color: string; bold?: boolean;
      slideNumber?: boolean; badge?:boolean; align?: 'left'|'right';
      binding?: {kind: 'total' | 'growth' | 'value'; rowIds: string[]; prefix?: string; suffix?: string}})
  | (BaseElement & {type: 'chart'; chartType: 'line' | 'column'; seriesId: string;
      rowIds: string[]; color: string; pointColors: Record<string, string>})
  | (BaseElement & {type:'image'; asset:string; alt:string})
  | (BaseElement & {type: 'logo'});
export type Slide = {id: string; layout: string; elements: DeckElement[]; background: string; notes?:string; visual?:string};
type Snapshot = {slides: Slide[]; sourceKey: string; accent:string; theme?:string; logo?:string};
export type Deck = Snapshot & {
  version: 1; revision: number; sources: Record<string, DeckSource>; assets?:Record<string,string>;
  task?:{brief:string; count:number; context:string; paused?:boolean; error?:string};
  language?: 'ar'|'en';
  undo: Snapshot[]; redo: Snapshot[]; applied: string[];
  conversation?: {request: string; result: string}[];
  generation?: {plan: Slide[]; next: number; paused?: boolean};
};
export type DeckOp =
  | {type: 'slide.insert'; id: string; title: string}
  | {type: 'slide.duplicate'; id: string}
  | {type: 'slide.move'; id: string; index: number}
  | {type: 'slide.delete'; id: string}
  | {type: 'slide.addText'; id: string; text: string}
  | {type: 'slide.addChart'; id: string}
  | {type: 'slide.addLogo'; id: string}
  | {type:'slide.addImage';id:string;data:string;alt:string;brand?:boolean;replace?:string}
  | {type:'deck.theme';id:string;theme:string;accent:string;background:string;ink:string}
  | {type: 'chart.setType'; id: string; value: 'line' | 'column'}
  | {type: 'chart.setPointStyle'; id: string; seriesId: string; categoryId: string; fill: string}
  | {type: 'element.setText'; id: string; text: string}
  | {type: 'element.setTextStyle'; id: string; size: number; color: string; bold: boolean}
  | {type: 'element.delete'; id: string}
  | {type: 'element.setBox'; id: string; box: Box}
  | {type: 'element.setLock'; id: string; locked: boolean}
  | {type: 'element.setLayer'; id: string; position: 'front' | 'back'};
export type Command = {
  baseRevision: number; operationId: string; scope: {slideId: string; elementIds: string[]}; ops: DeckOp[];
};
export type CommandResult = {deck: Deck; revision: number; changedIds: string[]; warnings: string[]; undoId?: string};
const clone = <T,>(value: T): T => structuredClone(value);
const snapshot = (deck: Deck): Snapshot => clone({slides: deck.slides, sourceKey: deck.sourceKey,accent:deck.accent,theme:deck.theme,logo:deck.logo});
const bounded = <T,>(items: T[]) => items.slice(-HISTORY_LIMIT);
export const sourceOf = (deck: Deck) => deck.sources[deck.sourceKey];
export function chartRows(deck: Deck, element: Extract<DeckElement, {type:'chart'}>) {
  const source = sourceOf(deck);
  return element.rowIds.map(id => {
    const row = source.rows.find(item => item.id === id);
    if (!row) throw Error('A linked source row is missing');
    return row;
  });
}
export function elementText(deck: Deck, element: Extract<DeckElement, {type:'text'}>) {
  if (element.slideNumber) {
    const index = deck.slides.findIndex(s => s.elements.some(e => e.id === element.id));
    return element.text + sourceOf(deck).name + '    /    ' + (index >= 0 ? index + 1 : '');
  }
  const binding = element.binding;
  if (!binding) return element.text;
  const source = sourceOf(deck);
  const rows = binding.rowIds.map(id => source.rows.find(row => row.id === id));
  if (rows.some(row => !row)) throw Error('A linked source row is missing');
  const values = rows.map(row => row!.value);
  let value: string;
  if (binding.kind === 'value') value = String(values[0] ?? '');
  else if (binding.kind === 'total') value = String(values.reduce((a,b) => a+b, 0));
  else if (values.length !== 2 || values[0] === 0) value = '—';
  else value = (((values[1] - values[0]) / Math.abs(values[0])) * 100).toFixed(source.rounding) + '%';
  return (binding.prefix || '') + value + (binding.suffix || '');
}
export function sourceDependents(deck: Deck, changedRows: string[]) {
  const changed = new Set(changedRows);
  return deck.slides.filter(slide => slide.elements.some(el => {
    const ids = el.type === 'chart' ? el.rowIds : el.type === 'text' ? el.binding?.rowIds : undefined;
    return ids?.some(id => changed.has(id));
  })).map(slide => slide.id);
}
function validBox(box: Box) {
  return !!box && [box.x, box.y, box.w, box.h].every(Number.isFinite) &&
    box.x >= 0 && box.y >= 0 && box.w >= .2 && box.h >= .2 &&
    box.x + box.w <= SLIDE_WIDTH + .00001 && box.y + box.h <= SLIDE_HEIGHT + .00001;
}
function remember(deck: Deck, before: Snapshot, operationId: string): Deck {
  return {...deck, revision: deck.revision + 1, undo: bounded([...deck.undo, before]), redo: [],
    applied: [...deck.applied, operationId].slice(-100)};
}
/** Validate the entire batch on a copy before exposing any change. */
export function applyCommand(deck: Deck, command: Command): CommandResult {
  if (deck.generation) throw Error('Finish generation before editing.');
  if (!command || typeof command.operationId !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(command.operationId))
    throw Error('Invalid operation ID');
  if (deck.applied.includes(command.operationId))
    return {deck, revision:deck.revision, changedIds:[], warnings:['Operation already applied']};
  if (command.baseRevision !== deck.revision) throw Error('Revision conflict. Reload the selection.');
  if (!command.scope || !Array.isArray(command.scope.elementIds) || !Array.isArray(command.ops) ||
      !command.ops.length || command.ops.length > 30) throw Error('Invalid command');
  const next = clone(deck), slide = next.slides.find(s => s.id === command.scope.slideId);
  if (!slide) throw Error('Slide not found');
  const allowed = new Set(command.scope.elementIds), changed = new Set<string>();
  const first=command.ops[0];
  if (first?.type==='deck.theme') {
    if (command.ops.length!==1 || first.id!==slide.id || ![first.accent,first.background,first.ink].every(c=>COLOR.test(c))) throw Error('Invalid theme');
    next.theme=first.theme; next.accent=first.accent;
    for(const page of next.slides){
      page.background=page.elements.some(e=>e.type==='chart')?'#FFFFFF':first.background;
      for(const el of page.elements){
        if(el.locked) continue;
        if(el.type==='text') el.color=el.badge?'#FFFFFF':page.background==='#FFFFFF'?'#18253B':first.ink;
        if(el.type==='chart') el.color=first.accent;
      }
    }
    const result=remember(next,snapshot(deck),command.operationId);
    return {deck:result,revision:result.revision,changedIds:next.slides.map(s=>s.id),warnings:[]};
  }
  const slideOp = command.ops.find(op => op && typeof op.type === 'string' && op.type.startsWith('slide.'));
  if (slideOp) {
    if (command.ops.length !== 1 || slideOp.id !== slide.id) throw Error('Slide outside selection');
    const index = next.slides.findIndex(s => s.id === slide.id);
    if (slideOp.type === 'slide.move') {
      if (!Number.isInteger(slideOp.index) || slideOp.index < 0 || slideOp.index >= next.slides.length) throw Error('Invalid slide position');
      next.slides.splice(index,1); next.slides.splice(slideOp.index,0,slide);
    } else if (slideOp.type === 'slide.delete') {
      if (next.slides.length <= 1) throw Error('Keep at least one slide.');
      next.slides.splice(index,1);
    } else if(slideOp.type==='slide.addImage') {
      if(!/^data:image\/(png|jpeg);base64,[a-z0-9+/]+=*$/i.test(slideOp.data) || slideOp.data.length>1500000 || slide.elements.length>=100) throw Error('Invalid image');
      const id=slideOp.replace || 'e-'+crypto.randomUUID();
      const old=slide.elements.find(e=>e.id===id);
      if(slideOp.replace && (!allowed.has(id)|| !old || old.locked)) throw Error('Element outside selection');
      const side=next.language==='ar' ? .55 : 9.55;
      const slots=[{x:side,y:.35,w:2.7,h:1.8},{x:side,y:4.4,w:1.2,h:1.2},{x:side+1.45,y:4.4,w:1.2,h:1.2},{x:5.7,y:.2,w:1.2,h:1.2}];
      const free=slots.find(b=>!slide.elements.some(e=>e.x<b.x+b.w&&e.x+e.w>b.x&&e.y<b.y+b.h&&e.y+e.h>b.y));
      const box=old?{x:old.x,y:old.y,w:old.w,h:old.h}:slideOp.brand?{x:next.language==='ar'?11.9:.25,y:.1,w:.8,h:.75}:free||{x:1,y:2,w:3,h:3};
      let item:DeckElement;
      if(slideOp.brand){next.logo=slideOp.data;item={id,type:'logo',...box};}
      else {
        const asset=crypto.randomUUID();next.assets={...next.assets,[asset]:slideOp.data};
        item={id,type:'image',asset,alt:slideOp.alt,...box};
      }
      if(old) slide.elements[slide.elements.indexOf(old)]=item; else slide.elements.push(item);
      changed.add(id);
    } else if (slideOp.type === 'slide.addText' || slideOp.type === 'slide.addChart' || slideOp.type === 'slide.addLogo') {
      if (slide.elements.length >= 100) throw Error('The slide has reached 100 elements.');
      const id = 'e-' + crypto.randomUUID();
      if (slideOp.type === 'slide.addText') {
        if (typeof slideOp.text !== 'string' || !slideOp.text.trim() || slideOp.text.length > 200) throw Error('Invalid text');
        slide.elements.push({id,type:'text',text:slideOp.text,x:next.language === 'ar' ? 6.3 : 1,y:2,w:6,h:.8,
          size:22,color:'#18253B',align:next.language === 'ar' ? 'right' : 'left'});
      } else if (slideOp.type === 'slide.addChart') {
        if (!sourceOf(next).rows.length) throw Error('No linked data');
        slide.elements.push({id,type:'chart',chartType:'column',seriesId:'values',rowIds:sourceOf(next).rows.map(r => r.id),
          color:next.accent,pointColors:{},x:1.1,y:1.7,w:11.1,h:4.9});
      } else {
        if (!next.logo) throw Error('No brand logo is available.');
        slide.elements.push({id,type:'logo',x:10.5,y:2,w:1.2,h:1.2});
      }
      changed.add(id);
    } else if (slideOp.type === 'slide.duplicate' || slideOp.type === 'slide.insert') {
      if (next.slides.length >= 100) throw Error('The presentation has reached 100 slides.');
      const copy = clone(slide); copy.id = 's-' + crypto.randomUUID();
      copy.elements = copy.elements.map(el => ({...el,id:'e-' + crypto.randomUUID()}));
      if (slideOp.type === 'slide.insert') {
        if (typeof slideOp.title !== 'string' || !slideOp.title.trim() || slideOp.title.length > 200) throw Error('Invalid slide title');
        copy.layout = 'blank';
        copy.elements = [{id:'e-' + crypto.randomUUID(),type:'text',text:slideOp.title,x:.65,y:.38,w:11.2,h:1,size:28,color:'#18253B',bold:true,
          align:next.language === 'ar' ? 'right' : 'left'},
          ...copy.elements.filter(el => el.type === 'text' && el.slideNumber)];
      }
      next.slides.splice(index+1,0,copy); changed.add(copy.id);
    } else throw Error('Unknown operation');
    changed.add(slide.id);
    const result = remember(next,snapshot(deck),command.operationId);
    return {deck:result,revision:result.revision,changedIds:[...changed],warnings:[],undoId:command.operationId};
  }
  for (const op of command.ops) {
    if (!op || typeof op.id !== 'string' || !allowed.has(op.id)) throw Error('Element outside selection');
    const index = slide.elements.findIndex(e => e.id === op.id);
    if (index < 0) throw Error('Element not found');
    const element = slide.elements[index];
    if (element.locked && op.type !== 'element.setLock') throw Error('Element is locked');
    switch (op.type) {
      case 'chart.setType':
        if (element.type !== 'chart' || !['line','column'].includes(op.value)) throw Error('Invalid chart type');
        element.chartType = op.value; break;
      case 'chart.setPointStyle':
        if (element.type !== 'chart' || op.seriesId !== element.seriesId || !element.rowIds.includes(op.categoryId) ||
            typeof op.fill !== 'string' || !COLOR.test(op.fill)) throw Error('Invalid chart point');
        element.pointColors[op.categoryId] = op.fill; break;
      case 'element.setText':
        if (element.type !== 'text' || element.binding || typeof op.text !== 'string' || op.text.length > 2000)
          throw Error('Invalid text');
        element.text = op.text; break;
      case 'element.setTextStyle':
        if (element.type !== 'text' || !Number.isFinite(op.size) || op.size < 8 || op.size > 72 ||
            typeof op.color !== 'string' || !COLOR.test(op.color) || typeof op.bold !== 'boolean') throw Error('Invalid text style');
        element.size = op.size; element.color = op.color; element.bold = op.bold; break;
      case 'element.delete':
        slide.elements.splice(index,1); break;
      case 'element.setBox':
        if (!validBox(op.box)) throw Error('Element must fit on the slide');
        element.x = op.box.x; element.y = op.box.y; element.w = op.box.w; element.h = op.box.h; break;
      case 'element.setLock':
        if (typeof op.locked !== 'boolean') throw Error('Invalid lock');
        element.locked = op.locked; break;
      case 'element.setLayer':
        if (!['front','back'].includes(op.position)) throw Error('Invalid layer');
        slide.elements.splice(index, 1);
        if (op.position === 'front') slide.elements.push(element); else slide.elements.unshift(element);
        break;
      default: throw Error('Unknown operation');
    }
    changed.add(op.id);
  }
  const result = remember(next, snapshot(deck), command.operationId);
  return {deck:result, revision:result.revision, changedIds:[...changed], warnings:[], undoId:command.operationId};
}
export function travelHistory(deck: Deck, direction: 'undo' | 'redo'): Deck {
  if (deck.generation) throw Error('Finish generation before editing.');
  const stack = deck[direction], target = stack.at(-1);
  if (!target) return deck;
  const other = direction === 'undo' ? 'redo' : 'undo';
  return {...deck, ...clone(target), revision:deck.revision + 1,
    [direction]:stack.slice(0,-1), [other]:bounded([...deck[other], snapshot(deck)])};
}
export function refreshSource(deck: Deck, incoming: DeckSource): Deck {
  if (deck.generation) throw Error('Finish generation before refreshing.');
  const old = sourceOf(deck);
  if (incoming.sheet !== old.sheet || incoming.rows.length !== old.rows.length ||
      incoming.labelColumn !== old.labelColumn || incoming.valueColumn !== old.valueColumn ||
      incoming.firstRow !== old.firstRow || incoming.lastRow !== old.lastRow ||
      incoming.rows.some(row => !Number.isFinite(row.value)) ||
      incoming.rows.some((row, i) => row.id !== old.rows[i].id || row.label !== old.rows[i].label))
    throw Error('Source rows changed. Keep the same sheet, range and labels.');
  if (incoming.fingerprint === old.fingerprint) return deck;
  const source = {...incoming, fileId:old.fileId};
  const next = remember({...deck, sourceKey:source.fingerprint,
    sources:{...deck.sources, [source.fingerprint]:source}}, snapshot(deck), crypto.randomUUID());
  const keys = new Set([next.sourceKey, ...next.undo.map(s => s.sourceKey), ...next.redo.map(s => s.sourceKey)]);
  next.sources = Object.fromEntries(Object.entries(next.sources).filter(([key]) => keys.has(key)));
  return next;
}
export function nextBatch(deck: Deck, size = 5): Deck {
  if (!deck.generation || deck.generation.paused) return deck;
  const {plan, next} = deck.generation;
  const end = Math.min(plan.length, next + Math.max(1, Math.min(6, Math.floor(size))));
  return {...deck, slides:[...deck.slides, ...clone(plan.slice(next,end))], revision:deck.revision + 1,
    generation:end === plan.length ? undefined : {plan, next:end}};
}
export function pauseGeneration(deck: Deck, paused: boolean): Deck {
  if (!deck.generation || !!deck.generation.paused === paused) return deck;
  return {...deck, revision:deck.revision + 1, generation:{...deck.generation, paused}};
}
