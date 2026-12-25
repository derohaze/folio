import React, {useEffect, useRef, useState} from 'react';
import {ArrowLeft, Download, MoreHorizontal, PanelRight, RotateCcw, RotateCw, X} from 'lucide-react';
import {useI18n} from '../i18n';
import {SelectField} from '../ui/SelectField';
import {useAgentSelection} from '../agent/selection';
import {illustrateSlide} from './imageLibrary';
import {applyCommand, chartRows, nextBatch, pauseGeneration, refreshSource, sourceDependents, sourceOf, travelHistory,
  type Command, type Deck, type DeckElement, type DeckOp, type DeckSource, type Slide} from './deck';
import {appendSections,composeSlide,themes,chooseTheme,writeSections} from './studio';
import {localSections} from './createProject';
import {nousFailure,nousFailureMessage} from '../chat/nousFailure';
import {editSourceValues, importSourceFile, makeSource, readLogo} from './source';
import {Modal} from '../ui/Modal';
import {Star,Target,Lightbulb,ArrowUpRight} from 'lucide-react';
import {renderToStaticMarkup} from 'react-dom/server';
import {SlideCanvas} from './SlideCanvas';
import {reviewDeck} from './review';
import {repairPhotoLayout} from './repairLayout';
import {presentationSourceAccept} from '../workspace/formatCapabilities';
import './presentation.css';

type Props = {
  deck:Deck; projectId:string; title:string; onBack:() => void;
  onCommit:(deck:Deck, expected:number) => Promise<void>;
  onExport:(format:'pptx'|'pdf') => void;
  onExportSource:(source:DeckSource) => void;
};
function Properties({deck, element, onOps}: {deck:Deck; element:DeckElement; onOps:(ops:DeckOp[]) => void}) {
  const {t} = useI18n();
  const [box,setBox] = useState({x:element.x,y:element.y,w:element.w,h:element.h});
  const [text,setText] = useState(element.type === 'text' ? element.text : '');
  const [point,setPoint] = useState(element.type === 'chart' ? element.rowIds[0] : '');
  const [color,setColor] = useState(element.type === 'chart' ? element.pointColors[point] || element.color : '#3158A6');
  const [kind,setKind] = useState<'line'|'column'>(element.type === 'chart' ? element.chartType : 'column');
  const [size,setSize] = useState(element.type === 'text' ? element.size : 22);
  const [textColor,setTextColor] = useState(element.type === 'text' ? element.color : '#18253B');
  const [bold,setBold] = useState(element.type === 'text' && !!element.bold);
  return <div className="deck-properties-content">
    <strong>{t('Properties')}</strong>
    {element.type === 'chart' && <>
      <div className="field-label">{t('Chart type')}<SelectField value={kind} ariaLabel={t('Chart type')}
        options={[{value:'line',label:t('Line')},{value:'column',label:t('Column')}]}
        onChange={v => setKind(v as 'line'|'column')}/></div>
      <div className="field-label">{t('Data point')}<SelectField value={point} ariaLabel={t('Data point')}
        options={chartRows(deck,element).map(r => ({value:r.id,label:r.label}))}
        onChange={id => {setPoint(id); setColor(element.pointColors[id] || element.color);}}/></div>
      <label className="field-label">{t('Point color')}<input type="color" value={color} onChange={e => setColor(e.target.value)}/></label>
      <button className="secondary" disabled={element.locked} onClick={() => {
        const ops:DeckOp[] = [];
        if (kind !== element.chartType) ops.push({type:'chart.setType',id:element.id,value:kind});
        if (color !== (element.pointColors[point] || element.color))
          ops.push({type:'chart.setPointStyle',id:element.id,seriesId:element.seriesId,categoryId:point,fill:color});
        if (ops.length) onOps(ops);
      }}>{t('Apply chart properties')}</button>
    </>}
    {element.type === 'text' && !element.binding && <label className="field-label">{t('Text')}
      <textarea value={text} dir="auto" onChange={e => setText(e.target.value)}/>
      <button className="secondary" disabled={element.locked} onClick={() => onOps([{type:'element.setText',id:element.id,text}])}>{t('Apply text')}</button>
    </label>}
    {element.type === 'text' && <fieldset className="deck-box-fields"><legend>{t('Text style')}</legend>
      <label>{t('Font size')}<input type="number" min={8} max={72} value={size} onChange={e => setSize(Number(e.target.value))}/></label>
      <label>{t('Text color')}<input type="color" value={textColor} onChange={e => setTextColor(e.target.value)}/></label>
      <label><span>{t('Bold')}</span><input type="checkbox" checked={bold} onChange={e => setBold(e.target.checked)}/></label>
      <button className="secondary" disabled={element.locked} onClick={() => onOps([{type:'element.setTextStyle',id:element.id,size,color:textColor,bold}])}>{t('Apply text style')}</button>
    </fieldset>}
    <fieldset className="deck-box-fields"><legend>{t('Position and size')}</legend>
      {(['x','y','w','h'] as const).map((key,i) => <label key={key}>{t(['X position','Y position','Width','Height'][i])}
        <input type="number" step=".1" value={Number(box[key].toFixed(2))}
          onChange={e => setBox({...box,[key]:Number(e.target.value)})}/></label>)}
      <button className="secondary" disabled={element.locked} onClick={() => onOps([{type:'element.setBox',id:element.id,box}])}>{t('Apply size')}</button>
    </fieldset>
    <button className="secondary" onClick={() => onOps([{type:'element.setLock',id:element.id,locked:!element.locked}])}>
      {t(element.locked ? 'Unlock element' : 'Lock element')}</button>
    {(['front','back'] as const).map(position => <button key={position} className="secondary" disabled={element.locked}
      onClick={() => onOps([{type:'element.setLayer',id:element.id,position}])}>
      {t(position === 'front' ? 'Bring to front' : 'Send to back')}</button>)}
    <button className="secondary" disabled={element.locked} onClick={() => onOps([{type:'element.delete',id:element.id}])}>{t('Delete element')}</button>
  </div>;
}
export function PresentationWorkspace({deck,projectId,title,onBack,onCommit,onExport,onExportSource}: Props) {
  const {t,language} = useI18n();
  const tr=(a:string,e:string)=>language==='ar'||deck.language==='ar'?a:e;
  const [index,setIndex] = useState(0), [selected,setSelected] = useState('');
  const [present,setPresent]=useState(false),[versions,setVersions]=useState(false);
  const [menu,setMenu]=useState(false),[sending,setSending]=useState(false);
  const generationAbort=useRef<AbortController|null>(null);
  const ids=selected.split(' ').filter(Boolean);
  const [tab,setTab] = useState<'slides'|'source'>('slides');
  const [propsOpen,setPropsOpen] = useState(false);
  const [zoom,setZoom] = useState(100);
  const [error,setError] = useState(''), [busy,setBusy] = useState(false);
  const [incoming,setIncoming] = useState<DeckSource | null>(null);
  const [editingSource,setEditingSource] = useState(false);
  const [sourceValues,setSourceValues] = useState<Record<string,string>>({});
  const [review,setReview] = useState(false), [failedRevision,setFailedRevision] = useState<number | null>(null);
  const saving = useRef(false), follow = useRef(true);
  const checkedLayout=useRef(false);
  const stage=useRef<HTMLDivElement>(null);
  const slide = deck.slides[Math.min(index,deck.slides.length-1)];
  const element = slide?.elements.find(e => e.id === ids.at(-1));
  const setSelection=useAgentSelection(s=>s.setSelection);
  useEffect(()=>{
    setSelection(slide&&ids.length?{projectId,label:tr('الشريحة ','Slide ')+(index+1),slideId:slide.id,ids,
      text:slide.elements.filter(e=>ids.includes(e.id)).map(e=>e.type==='text'?e.text:e.type==='image'?e.alt:'').filter(Boolean).join(' · ')}:null);
    return ()=>setSelection(null);
  },[projectId,slide,selected,index,setSelection]);
  const generating=!!deck.task||!!deck.generation;
  const source = sourceOf(deck);
  const commitRef = useRef(onCommit); commitRef.current = onCommit;
  async function save(next: Deck) {
    if (next === deck) return;
    if (saving.current) throw Error('A save is in progress.');
    saving.current = true; setBusy(true); setError('');
    try { await commitRef.current(next,deck.revision); }
    finally { saving.current = false; setBusy(false); }
  }
  useEffect(()=>{
    if(checkedLayout.current||deck.task||deck.generation)return;
    checkedLayout.current=true;
    const repaired=repairPhotoLayout(deck);
    if(repaired)void save(repaired).catch(e=>setError(e instanceof Error?e.message:String(e)));
  },[deck]);
  function report(e: unknown) { setError(t(e instanceof Error ? e.message : String(e))); }
  useEffect(() => {
    if (follow.current) setIndex(generating?Math.max(0,deck.slides.length-1):0);
    else setIndex(i=>Math.min(i,Math.max(0,deck.slides.length-1)));
  }, [deck.slides.length,generating]);
  function scrollToSlide(i:number,behavior:ScrollBehavior='smooth'){
    const root=stage.current,child=root?.querySelector<HTMLElement>('[data-slide-index="'+i+'"]');
    if(root&&child)root.scrollTo({top:child.offsetTop-root.offsetTop-12,behavior});
  }
  useEffect(()=>{
    if(follow.current&&generating)scrollToSlide(Math.max(0,deck.slides.length-1),'auto');
  },[deck.slides.length,generating]);
  useEffect(()=>{
    const task=deck.task;
    if(!task||task.paused||deck.generation||busy||failedRevision===deck.revision)return;
    const controller=new AbortController();generationAbort.current=controller;
    const run=async()=>{
      setSending(true);
      try{
        const previous=deck.slides.map(s=>{const first=s.elements[0];return first?.type==='text'?first.text:'';});
        const sections=await writeSections(task.brief,deck.language||'ar',task.context,previous,Math.min(5,task.count-previous.length),task.count,controller.signal);
        if(!controller.signal.aborted){
          let next=appendSections(deck,sections);
          const used=new Set(Object.keys(next.assets||{}));
          for(let i=deck.slides.length;i<next.slides.length;i++){
            const section=sections[i-deck.slides.length];
            const result=await illustrateSlide(next,next.slides[i],section.title+' '+(section.visual||'')+' '+section.body,used).catch(()=>null);
            if(result){next=result.deck;next.slides[i]=result.slide;}
          }
          if(!controller.signal.aborted)await save(next);
        }
      }catch(e){
        if(controller.signal.aborted)return;
        const message=nousFailureMessage(nousFailure(e));
        try{await save({...deck,task:{...task,paused:true,error:message},revision:deck.revision+1});}
        catch(err){setFailedRevision(deck.revision);report(err);}
      }finally{if(generationAbort.current===controller)setSending(false);}
    };
    const timer=setTimeout(()=>void run(),100);
    return ()=>{clearTimeout(timer);controller.abort();};
  },[deck,busy,failedRevision]);
  function taskAction(action:'pause'|'resume'|'cancel'|'local'){
    const task=deck.task;if(!task||busy)return;
    generationAbort.current?.abort();setSending(false);setFailedRevision(null);
    const next:Deck={...deck,revision:deck.revision+1,task:action==='cancel'?undefined:{...task,paused:action==='pause',error:undefined}};
    try{
      if(action==='local'){
        const sections=localSections(task.context,task.count-deck.slides.length,deck.language==='ar');
        next.task=undefined;next.generation={plan:sections.map((s,i)=>composeSlide(deck,s,deck.slides.length+i)),next:0};
        next.conversation=[...(deck.conversation||[]),{request:tr('تكملة محلية','Continue locally'),result:tr('مسودة فقط · عدد الشرائح المتاح: ','Outline only · available slides: ')+(sections.length+deck.slides.length)}];
      }
      void save(next).catch(report);
    }catch(e){report(e);}
  }
  useEffect(() => {
    if (!deck.generation || deck.generation.paused || busy || failedRevision === deck.revision) return;
    const timer = setTimeout(() => {
      void save(nextBatch(deck,1)).catch(e => {report(e); setFailedRevision(deck.revision);});
    },250);
    return () => clearTimeout(timer);
  }, [deck, busy, failedRevision]);
  function runOps(ops:DeckOp[],target:Slide|undefined=slide) {
    if (!target || busy || generating) return;
    try {
      const command:Command = {baseRevision:deck.revision,operationId:crypto.randomUUID(),
        scope:{slideId:target.id,elementIds:[...new Set([...ids,...ops.map(op => op.id)])]},ops};
      void save(applyCommand(deck,command).deck).catch(report);
    } catch (e) { report(e); }
  }
  function history(direction:'undo'|'redo') {
    if(generating||busy)return;
    try { void save(travelHistory(deck,direction)).catch(report); }
    catch (e) { report(e); }
  }
  function slideAction(action:'insert'|'duplicate'|'previous'|'next'|'delete'|'text'|'chart'|'logo') {
    if (!slide || busy || generating) return;
    const current = deck.slides.findIndex(s => s.id === slide.id);
    const op:DeckOp = action === 'insert' ? {type:'slide.insert',id:slide.id,title:t('New slide')} :
      action === 'duplicate' ? {type:'slide.duplicate',id:slide.id} :
      action === 'delete' ? {type:'slide.delete',id:slide.id} :
      action === 'text' ? {type:'slide.addText',id:slide.id,text:t('New text')} :
      action === 'chart' ? {type:'slide.addChart',id:slide.id} :
      action === 'logo' ? {type:'slide.addLogo',id:slide.id} :
      {type:'slide.move',id:slide.id,index:current + (action === 'previous' ? -1 : 1)};
    try {
      const result = applyCommand(deck,{baseRevision:deck.revision,operationId:crypto.randomUUID(),
        scope:{slideId:slide.id,elementIds:[]},ops:[op]});
      const target = action === 'insert' || action === 'duplicate' ? current+1 :
        action === 'delete' ? Math.min(current,result.deck.slides.length-1) : result.deck.slides.findIndex(s => s.id === slide.id);
      void save(result.deck).then(() => {
        setIndex(target); setSelected(['text','chart','logo'].includes(action) ? result.changedIds[0] : '');
      }).catch(report);
    } catch (e) { report(e); }
  }
  async function replacement(file?: File) {
    if (!file) return;
    setError(''); setIncoming(null);
    try {
      const book = await importSourceFile(file);
      setIncoming(makeSource(book,source.sheet,source.labelColumn,source.valueColumn,source.firstRow,source.lastRow,source.unit));
    } catch (e) {report(e);}
  }
  function applySource() {
    if (!incoming) return;
    try { void save(refreshSource(deck,incoming)).then(() => {setIncoming(null);setEditingSource(false);}).catch(report); }
    catch (e) {report(e);}
  }
  const issues = React.useMemo(()=>generating?[]:reviewDeck(deck),[deck,generating]);
  function go(i:number){follow.current=false;setIndex(i);setSelected('');setMenu(false);scrollToSlide(i);}
  useEffect(()=>{
    const key=(e:KeyboardEvent)=>{
      if(e.key==='Escape'&&menu)setMenu(false);
      if((e.target as HTMLElement)?.closest('input,textarea,[contenteditable=true]'))return;
      if(present){
        if(e.key==='Escape')setPresent(false);
        if(['ArrowRight',' ','PageDown'].includes(e.key))go(Math.min(index+1,deck.slides.length-1));
        if(['ArrowLeft','PageUp'].includes(e.key))go(Math.max(0,index-1));
      }else if((e.ctrlKey||e.metaKey)&&['z','y'].includes(e.key.toLowerCase())){e.preventDefault();history(e.shiftKey||e.key.toLowerCase()==='y'?'redo':'undo');}
    };
    window.addEventListener('keydown',key);return ()=>window.removeEventListener('keydown',key);
  });
  useEffect(()=>{
    if(!menu)return;
    const close=(e:PointerEvent)=>{
      if(!(e.target as HTMLElement).closest('.deck-advanced,[data-deck-menu]'))setMenu(false);
    };
    document.addEventListener('pointerdown',close);
    return ()=>document.removeEventListener('pointerdown',close);
  },[menu]);
  async function addAsset(file:File|undefined,brand=false,replace=false){
    if(!file||!slide)return;
    try{const {logo}=await readLogo(file);runOps([{type:'slide.addImage',id:slide.id,data:logo,alt:file.name,brand,replace:replace?element?.id:undefined}]);}catch(e){report(e);}
  }
  async function addIcon(Icon:typeof Star){
    const image=new Image();image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(renderToStaticMarkup(<Icon width={256} height={256} color={deck.accent}/>));
    await image.decode();const c=document.createElement('canvas');c.width=c.height=256;c.getContext('2d')!.drawImage(image,0,0);
    runOps([{type:'slide.addImage',id:slide.id,alt:tr('أيقونة','Icon'),data:c.toDataURL()}]);
  }
  return <main className="deck-workspace">
    <header className="deck-toolbar" dir="ltr">
      <button className="icon-btn" onClick={onBack} aria-label={t('Back')} data-tip={t('Back')}><ArrowLeft size={18}/></button>
      <strong dir="auto">{title}</strong><span className="deck-spacer"/>
      <button className="secondary" disabled={generating || busy} onClick={() => onExport('pdf')}><Download size={15}/> PDF</button>
      <button className="primary" disabled={generating || busy} onClick={() => onExport('pptx')}><Download size={15}/> PowerPoint</button>
      <button data-deck-menu className="icon-btn" aria-label={tr('المزيد من الخيارات','More options')} data-tip={tr('المزيد من الخيارات','More options')}
        aria-expanded={menu} onClick={()=>setMenu(v=>!v)}><MoreHorizontal size={19}/></button>
    </header>
    {versions&&!generating&&<Modal title={tr('سجل الإصدارات','Version history')} onClose={()=>setVersions(false)}><div className="deck-properties-content">{deck.undo.map((v,i)=><button className="secondary" key={i} onClick={()=>{
      let target=deck;for(let j=i;j<deck.undo.length;j++)target=travelHistory(target,'undo');
      void save({...target,revision:deck.revision+1}).catch(report);setVersions(false);
    }}>{tr('استرجاع','Restore')} · −{deck.undo.length-i} · {v.slides.length} {t('Slides')}</button>)}{!deck.undo.length&&tr('لا توجد تعديلات سابقة','No earlier edits')}</div></Modal>}
    {present&&<div className="deck-present" role="dialog" aria-modal="true" aria-label={t('Slides')}><div><SlideCanvas deck={deck} slide={slide} miniature/></div><nav><button className="secondary" disabled={index===0} onClick={()=>go(index-1)}>← {tr('السابق','Previous')}</button> {index+1} / {deck.slides.length} <button className="secondary" disabled={index===deck.slides.length-1} onClick={()=>go(index+1)}>{tr('التالي','Next')} →</button><button autoFocus className="secondary" onClick={()=>setPresent(false)}>{t('Close')}</button></nav></div>}
    {deck.task&&!deck.generation&&<div className="deck-progress" role="status">
      {deck.task.paused?tr('توقف تجهيز الشرائح','Slide creation paused'):tr('جاري تجهيز الشرائح','Creating slides')} · {deck.slides.length} / {deck.task.count}
      {deck.task.error&&<><span>{t(deck.task.error)}</span><button className="secondary" disabled={busy} onClick={()=>taskAction('resume')}>{tr('إعادة المحاولة','Retry')}</button></>}
      {deck.task.paused&&<button className="secondary" onClick={()=>taskAction('local')}>{tr('تكملة محلية','Continue locally')}</button>}
    </div>}
    {deck.generation && <div className="deck-progress" role="status">
      {t('Generating slides')} {deck.generation.next} / {deck.generation.plan.length}
      <button className="secondary" disabled={busy} onClick={() => {
        setFailedRevision(null);
        if (failedRevision === deck.revision) {void save(nextBatch(deck)).catch(report); return;}
        void save(pauseGeneration(deck,!deck.generation?.paused)).catch(report);
      }}>{t(deck.generation.paused || failedRevision === deck.revision ? 'Resume' : 'Pause')}</button>
    </div>}
    {error && <p className="deck-error" role="alert">{error} <button className="icon-btn" aria-label={t('Close')} onClick={() => setError('')}><X size={15}/></button></p>}
    <div className="deck-tabs" role="tablist" aria-label={t('Workspace')}>
      <button role="tab" aria-selected={tab === 'slides'} onClick={() => setTab('slides')}>{t('Slides')}</button>
      {!!source.rows.length&&<button disabled={generating} role="tab" aria-selected={tab === 'source'} onClick={() => setTab('source')}>Excel · {source.name}</button>}
    </div>
    {tab === 'source' ? <section className="deck-source" role="tabpanel">
      <h2>{source.name}</h2><p>{source.sheet} · {source.firstRow}–{source.lastRow} · {source.unit}</p>
      <table><thead><tr><th>{t('Category')}</th><th>{t('Value')}</th>{incoming && <th>{t('New value')}</th>}</tr></thead>
        <tbody>{source.rows.map((r,i) => <tr key={r.id}><td dir="auto">{r.label}</td><td>{editingSource && !incoming
          ? <input type="number" step="any" aria-label={r.label} value={sourceValues[r.id] ?? String(r.value)}
              onChange={e => setSourceValues({...sourceValues,[r.id]:e.target.value})}/> : r.value}</td>
          {incoming && <td>{incoming.rows[i]?.value}</td>}</tr>)}</tbody></table>
      {editingSource && !incoming ? <button className="primary" onClick={() => {
        void editSourceValues(source,sourceValues).then(next => {
          if (next === source) {setEditingSource(false);return;} setIncoming(next);
        }).catch(report);
      }}>{t('Preview source changes')}</button> : !incoming && <button className="secondary" disabled={!!deck.generation}
        onClick={() => {setSourceValues({});setEditingSource(true);}}>{t('Edit source values')}</button>}
      {editingSource && !incoming && <button className="secondary" onClick={() => setEditingSource(false)}>{t('Cancel')}</button>}
      <label className="secondary">{t('Choose updated source')}<input type="file" accept={presentationSourceAccept} disabled={!!deck.generation}
        onChange={e => {void replacement(e.target.files?.[0]); e.target.value = '';}}/></label>
      <button className="secondary" onClick={() => onExportSource(source)}>{t('Export XLSX copy')}</button>
      <p className="presentation-hint">{t('Workbook copies may omit unsupported Excel features. The imported original is preserved.')}</p>
      {incoming && <div><button className="primary" onClick={applySource} disabled={busy}>{t('Confirm source refresh')}</button>
        <button className="secondary" onClick={() => {setIncoming(null);setEditingSource(false);}}>{t('Cancel')}</button>
        <p>{t('Affected slides')} {sourceDependents(deck,incoming.rows.filter((r,i) => r.value !== source.rows[i]?.value).map(r => r.id)).join(', ')}</p>
      </div>}
    </section> : <div className="deck-layout" role="tabpanel">
      <section className="deck-editor">
        {menu&&<div className="deck-advanced deck-advanced-design" dir="auto">
          <div className="deck-advanced-row">
            {deck.task&&<><button className="secondary" disabled={busy} onClick={()=>{taskAction(deck.task?.paused?'resume':'pause');setMenu(false);}}>{deck.task.paused?tr('استئناف','Resume'):tr('إيقاف مؤقت','Pause')}</button>
              <button className="secondary" disabled={busy} onClick={()=>{taskAction('cancel');setMenu(false);}}>{tr('توقف واحتفظ بالشرائح','Stop and keep slides')}</button></>}
            <button className="secondary" disabled={generating} onClick={()=>{setVersions(true);setMenu(false);}}>{tr('الإصدارات','History')}</button>
            <button className="secondary" disabled={generating} onClick={()=>{setPresent(true);setMenu(false);}}>{tr('عرض الشرائح','Present')}</button>
            <button className="secondary" onClick={()=>{setPropsOpen(v=>!v);setMenu(false);}}><PanelRight size={15}/> {t('Properties')}</button>
            <button className="secondary" disabled={generating||busy||!deck.undo.length} onClick={()=>{history('undo');setMenu(false);}}><RotateCcw size={15}/> {t('Undo')}</button>
            <button className="secondary" disabled={generating||busy||!deck.redo.length} onClick={()=>{history('redo');setMenu(false);}}><RotateCw size={15}/> {t('Redo')}</button>
          </div><div className="deck-stage-tools">
          <button className="secondary" onClick={() => setZoom(v => Math.max(50,v-25))} aria-label={t('Zoom out')} data-tip={t('Zoom out')}>−</button>
          <span>{zoom}%</span><button className="secondary" onClick={() => setZoom(v => Math.min(150,v+25))} aria-label={t('Zoom in')} data-tip={t('Zoom in')}>+</button>
          <button className="secondary" onClick={() => setReview(v => !v)}>{t('Review layout')} {issues.length||''}</button>
          <SelectField compact ariaLabel={tr('تصميم كل الشرائح','Design all slides')} value={deck.theme||''} options={[{value:'',label:tr('تصميم العرض','Slide design')},...themes.map(v=>({value:v.theme,label:v.theme}))]} onChange={v=>{if(v)runOps([{type:'deck.theme',id:slide.id,...chooseTheme(v)}]);}}/>
          {element&&<button className="secondary" onClick={()=>setPropsOpen(v=>!v)}>{t('Properties')}</button>}
        </div>
        <div className="deck-slide-actions"><strong>{t('Slide actions')}</strong><div>
          {!generating&&<>{[tr('صورة','Image'),tr('شعار','Logo'),...(element?[tr('استبدال بصورة','Replace with image')]:[])].map((name,i)=><label key={name} className="secondary">{name}<input className="asset-picker" type="file" accept="image/jpeg,image/webp,image/png" onChange={e=>{void addAsset(e.target.files?.[0],i===1,i===2);e.target.value='';}}/></label>)}
          {[Star,Target,Lightbulb,ArrowUpRight].map((Icon,i)=><button key={i} className="icon-btn" aria-label={tr('أيقونة ','Icon ')+(i+1)} data-tip={tr('أيقونة ','Icon ')+(i+1)} onClick={()=>void addIcon(Icon).catch(report)}><Icon size={17}/></button>)}</>}
          <button className="secondary" disabled={busy || !!deck.generation || deck.slides.length >= 100} onClick={() => slideAction('insert')}>{t('Insert slide')}</button>
          <button className="secondary" disabled={busy || !!deck.generation || deck.slides.length >= 100} onClick={() => slideAction('duplicate')}>{t('Duplicate slide')}</button>
          <button className="secondary" disabled={busy || !!deck.generation || index <= 0} onClick={() => slideAction('previous')}>{t('Move slide earlier')}</button>
          <button className="secondary" disabled={busy || !!deck.generation || index >= deck.slides.length-1} onClick={() => slideAction('next')}>{t('Move slide later')}</button>
          <button className="secondary" disabled={busy || !!deck.generation || deck.slides.length <= 1} onClick={() => slideAction('delete')}>{t('Delete slide')}</button>
          <button className="secondary" disabled={busy || !!deck.generation} onClick={() => slideAction('text')}>{t('Add text')}</button>
          <button className="secondary" disabled={busy || generating||!source.rows.length} onClick={() => slideAction('chart')}>{t('Add chart')}</button>
          {deck.logo && <button className="secondary" disabled={busy || !!deck.generation} onClick={() => slideAction('logo')}>{t('Add logo')}</button>}
        </div></div></div>}
        <div className="deck-stage deck-scroll" ref={stage}
          onScroll={()=>{
            const root=stage.current;if(!root)return;
            const pages=Array.from(root.querySelectorAll<HTMLElement>('[data-slide-index]'));
            const top=root.getBoundingClientRect().top+Math.min(100,root.clientHeight*.25);
            const page=pages.find(p=>p.getBoundingClientRect().bottom>top);
            if(page){const i=Number(page.dataset.slideIndex);if(i!==index){setIndex(i);setSelected('');}
              if(i<deck.slides.length-1)follow.current=false;}
          }}
          onContextMenu={e=>{e.preventDefault();setMenu(true);}} onDragOver={e=>e.preventDefault()}
          onDrop={e=>{e.preventDefault();void addAsset(e.dataTransfer.files[0]);}}>
          {deck.slides.map((s,i)=><section className="deck-scroll-page" key={s.id} data-slide-index={i}
            style={{width:zoom+'%'}} aria-label={t('Slide')+' '+(i+1)}>
            <div className="deck-page-number">{i+1} / {deck.slides.length}</div>
            <SlideCanvas deck={deck} slide={s} selected={i===index?selected:''} onSelect={(id,add)=>{
              follow.current=false;setIndex(i);setSelected(add&&i===index?(ids.includes(id)?ids.filter(x=>x!==id):[...ids,id]).join(' '):id);
            }} onOps={!generating&&!busy?ops=>runOps(ops,s):undefined}/>
          </section>)}
        </div>
        {review && <div className="deck-review" role="status"><strong>{t('Layout review')}</strong>
          {issues.length ? issues.map((issue,i) => <p key={i}>{issue.slideId} · {t(issue.message)}</p>) : <p>{t('No structural issues found.')}</p>}
          <small>{t('Text measurements are estimates. Inspect the exported PDF for visual differences.')}</small></div>}
      </section>
      {propsOpen && <aside className="deck-properties">
        {element&&!generating ? <Properties key={element.id + ':' + deck.revision} deck={deck} element={element} onOps={runOps}/>
          : <p>{t('Select an element on the slide.')}</p>}
      </aside>}
    </div>}
  </main>;
}
