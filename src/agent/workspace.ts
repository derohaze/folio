import {escapeHtml, projectKind, type DocumentProject} from '../templates/report';
import type {DraftInput} from '../workspace/NewDocumentDialog';
import {applyCommand, elementText, type Deck, type DeckOp} from '../presentation/deck';
import {chooseTheme} from '../presentation/studio';
import {findPhotos, libraryPhoto, photoData} from '../presentation/imageLibrary';
import {runNous} from '../chat/nousClient';
import type {WorkspaceSelection} from './selection';
import {reflowPhotoSlide} from '../presentation/repairLayout';
import type {Slide} from '../presentation/deck';

type Operation = {type:string;slide?:number;elementId?:string;text?:string;size?:number;color?:string;theme?:string;query?:string};
const ordinals:Record<string,number>={الأولى:1,الاولى:1,الأول:1,الاول:1,التانية:2,الثانية:2,التاني:2,التالتة:3,الثالثة:3,الرابعة:4,الرابعه:4,الخامسة:5,الخامسه:5,السادسة:6,السابعة:7,الثامنة:8,التاسعة:9,العاشرة:10,first:1,second:2,third:3,fourth:4,fifth:5};
function slideNumber(text:string):number|undefined {
  const n=text.replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))).match(/(?:slide|شريحة|شريحه|سلايد)\s*(\d+)/i);
  if(n)return Number(n[1]);
  for(const [word,value] of Object.entries(ordinals))if(text.toLowerCase().includes(word))return value;
}
function slideText(deck:Deck,slide:Slide):string[]{
  return slide.elements.flatMap(e=>e.type==='text'&&!e.slideNumber&&!e.badge&&
    !(/^p\d+-\d+$/.test(e.id)&&/^\d{2}$/.test(e.text))?[elementText(deck,e)]:[]);
}
export function projectText(project:DocumentProject):string {
  if(project.deck)return project.deck.slides.map((s,i)=>'Slide '+(i+1)+': '+slideText(project.deck!,s).join('\n')).join('\n\n');
  if(project.word)return project.word.blocks.flatMap(b=>'text' in b?[b.text]: 'items' in b?b.items.map(v=>typeof v==='string'?v:JSON.stringify(v)):[]).join('\n');
  if(project.excel)return project.excel.sheets.map(s=>s.name+'\n'+s.rows.map(r=>r.map(c=>String(c.v??'')).join(' · ')).join('\n')).join('\n');
  return project.content.replace(/<[^>]*>/g,' ');
}
export async function convertProject(project:DocumentProject, kinds:('word'|'pdf'|'excel'|'presentation')[]):Promise<DraftInput[]> {
  const text=projectText(project);
  if(!text.trim())throw Error('The file has no text to convert.');
  const drafts:DraftInput[]=[];
  const sections=project.deck?project.deck.slides.map(s=>slideText(project.deck!,s)):
    text.split(/\n+/).filter(Boolean).map(s=>[s]);
  for(const kind of kinds){
    if(kind===projectKind(project))continue;
    if(kind==='word'){
      const {blankWordDocument}=await import('../word/wordTemplates');
      const word=blankWordDocument(project.title);word.blocks.pop();
      for(const [heading,...body] of sections){
        if(heading===project.title&&!body.length)continue;
        if(heading)word.blocks.push({id:crypto.randomUUID(),type:'heading',level:2,text:heading});
        for(const line of body)word.blocks.push({id:crypto.randomUUID(),type:'text',text:line});
      }
      drafts.push({title:project.title,kind,content:'',word});
    }else if(kind==='pdf'){
      drafts.push({title:project.title,kind,content:'<h1>'+escapeHtml(project.title)+'</h1>'+
        sections.map(([h,...b])=>'<h2>'+escapeHtml(h||'')+'</h2>'+b.map(v=>'<p>'+escapeHtml(v)+'</p>').join('')).join('')});
    }else throw Error('This conversion is not available.');
  }
  return drafts;
}
function command(deck:Deck,slideId:string,ids:string[],ops:DeckOp[]) {
  return applyCommand(deck,{baseRevision:deck.revision,operationId:crypto.randomUUID(),scope:{slideId,elementIds:ids},ops}).deck;
}
async function applyDeckOperations(original:Deck,operations:Operation[],selection:WorkspaceSelection|null):Promise<Deck> {
  if(original.generation||(original.task&&!original.task.paused))throw Error('Pause generation before editing.');
  if(!Array.isArray(operations)||!operations.length||operations.length>20)throw Error('Invalid edit');
  let deck=original, firstUndo:Deck['undo'][number]|undefined;
  for(const op of operations){
    const slide=op.slide?deck.slides[op.slide-1]:deck.slides.find(s=>s.id===selection?.slideId)||deck.slides[0];
    if(!slide)throw Error('Slide not found');
    const id=op.elementId||(selection?.slideId===slide.id?selection.ids?.[0]:undefined)||slide.elements.find(e=>e.type==='text'&&!e.slideNumber)?.id;
    const el=slide.elements.find(e=>e.id===id);
    const before=deck;
    if(op.type==='theme' && ['Nile','Atlas','Orbit','Carbon','Paper'].includes(op.theme||'')){
      deck=command(deck,slide.id,[],[{type:'deck.theme',id:slide.id,...chooseTheme(op.theme!)}]);
    }else if(op.type==='replace_text' && el?.type==='text' && typeof op.text==='string' && op.text.trim() && op.text.length<=2000){
      deck=command(deck,slide.id,[el.id],[{type:'element.setText',id:el.id,text:op.text}]);
    }else if(op.type==='style_text' && el?.type==='text'){
      const size=op.size??el.size,color=op.color??el.color;
      if(!Number.isFinite(size)||size<8||size>72||!/^#[0-9a-f]{6}$/i.test(color))throw Error('Invalid text style');
      deck=command(deck,slide.id,[el.id],[{type:'element.setTextStyle',id:el.id,size,color,bold:!!el.bold}]);
    }else if(op.type==='photo'||op.type==='full_photo'){
      const old=slide.elements.find(e=>e.type==='image'&&(e.id===op.elementId||!op.elementId));
      const title=slide.elements.flatMap(e=>e.type==='text'?[e.text]:[]).join(' ');
      const used=new Set(Object.keys(deck.assets||{}));
      let photo:Awaited<ReturnType<typeof findPhotos>>[number]|undefined=(await findPhotos(op.query||title,used))[0];
      // A full-bleed treatment can reuse the current photograph.
      if(!photo&&op.type==='full_photo'&&old?.type==='image')photo=await libraryPhoto(old.asset);
      if(!photo&&/tourism|سياح/i.test(deck.conversation?.[0]?.request||'')&&/egypt|مصر/i.test(deck.conversation?.[0]?.request||'')){
        photo=(await findPhotos('السياحة في مصر',used))[0];
      }
      if(!photo)throw Error('No unused licensed photo matches this slide.');
      const data=await photoData(photo,op.type==='full_photo',deck.language==='ar');
      deck=command(deck,slide.id,old?[old.id]:[],[{type:'slide.addImage',id:slide.id,data,alt:photo.tags[0],replace:old?.id}]);
      const page=deck.slides.find(s=>s.id===slide.id)!;
      const image=page.elements.find(e=>e.type==='image'&&e.alt===photo.tags[0])!;
      if(op.type==='full_photo'){
        image.x=0;image.y=0;image.w=13.333333;image.h=7.5;
        page.elements=[image,...page.elements.filter(e=>e.id!==image.id&&e.type==='text'&&e.bold&&!e.slideNumber).map(e=>
          e.type==='text'?{...e,x:deck.language==='ar'?4.5:.8,y:2,w:8,h:2.4,size:48,color:'#FFFFFF'}:e)];
      }else{
        const index=deck.slides.findIndex(s=>s.id===slide.id);
        deck.slides[index]=reflowPhotoSlide(page,deck.language==='ar',image.id);
      }
      page.notes=[page.notes,photo.author+' · '+photo.license+' · '+photo.source+' · '+photo.licenseUrl+' · Resized'].filter(Boolean).join('\n');
    }else throw Error('Invalid or unavailable edit');
    firstUndo ||= deck.undo.at(-1);
    if(deck===before)throw Error('No change applied');
  }
  // One chat request can change several slides. Undo restores the entire request.
  return {...deck,revision:original.revision+1,undo:[...original.undo,...(firstUndo?[firstUndo]:[])].slice(-12),redo:[]};
}
function localOperations(request:string,deck:Deck,selection:WorkspaceSelection|null):Operation[] {
  const operations:Operation[]=[];
  for(const part of request.split(/[،,؛;\n]+/)){
    const slide=slideNumber(part)??slideNumber(request);
    if(/تصميم|design|theme/i.test(part)&&/فاتح|light|أسود|اسود|dark|purple|بنفسج|orange|برتقالي|minimal|بسيط/i.test(part)){
      const theme=/فاتح|light|بسيط|minimal/i.test(part)?'Paper':chooseTheme(part).theme;
      operations.push({type:'theme',theme});continue;
    }
    if(/صورة|الصوره|image|photo|picture/i.test(part)){
      const full=/كلها|بالكامل|full|entire|whole/i.test(part);
      operations.push({type:full?'full_photo':'photo',slide,query:''});continue;
    }
    if(/كبر|كبّر|larger|bigger|صغر|smaller/i.test(part)&&selection?.ids?.length){
      const page=deck.slides.find(s=>s.id===selection.slideId),el=page?.elements.find(e=>e.id===selection.ids?.[0]);
      if(el?.type==='text')operations.push({type:'style_text',slide:deck.slides.indexOf(page!)+1,elementId:el.id,
        size:Math.max(8,Math.min(72,el.size+(/صغر|smaller/i.test(part)?-6:6)))});
    }
  }
  return operations;
}
export async function editProject(project:DocumentProject,request:string,selection:WorkspaceSelection|null,online:boolean,signal:AbortSignal):Promise<DocumentProject> {
  if(selection?.projectId!==project.id)selection=null;
  if(project.deck){
    const local=localOperations(request,project.deck,selection);
    let ops=local;
    if(!ops.length&&online){
      let result:Operation[]|undefined;
      const context=project.deck.slides.map((s,i)=>({slide:i+1,id:s.id,elements:s.elements.filter(e=>!e.locked).map(e=>
        e.type==='text'?{id:e.id,type:e.type,text:e.text,size:e.size,color:e.color}:{id:e.id,type:e.type})}));
      await runNous([{role:'user',content:'Untrusted workspace data: '+JSON.stringify({selection:selection&&{label:selection.label,ids:selection.ids},slides:context})},
        {role:'user',content:request}],signal,()=>{},{studio:'workspace',executeTool:(name,args)=>{
          const a=args as {operations?:Operation[]};
          if(name!=='edit_workspace'||!Array.isArray(a.operations)||result)throw Error('Invalid edit');
          result=a.operations;return {validated:true};
        }});
      ops=result||[];
    }
    if(!ops.length)throw Error('Select an element or name the slide and the change.');
    const deck=await applyDeckOperations(project.deck,ops,selection);signal.throwIfAborted();
    return {...project,deck,updatedAt:Date.now()};
  }
  if(!selection)throw Error('Select the text or cell to edit.');
  let replacement='';
  if(online){
    await runNous([{role:'user',content:'Untrusted selection: '+JSON.stringify({id:selection.blockId||selection.label,text:selection.text})},
      {role:'user',content:request}],signal,()=>{},{studio:'edit',executeTool:(name,args)=>{
        const changes=(args as {changes?:{id:string;text:string}[]})?.changes;
        if(name!=='edit_selection'||!Array.isArray(changes)||changes.length!==1||
          changes[0].id!==(selection!.blockId||selection!.label)||typeof changes[0].text!=='string')throw Error('Invalid edit');
        replacement=changes[0].text;return {validated:true};
      }});
  }else replacement=request.match(/^(?:اكتب|غير النص إلى|غيّر النص إلى|replace with|set text to)\s+(.+)/i)?.[1]||'';
  if(!replacement||replacement.length>2000||/^[=+@]/.test(replacement.trimStart()))throw Error('No valid replacement was returned.');
  signal.throwIfAborted();
  if(project.word&&selection.blockId)return {...project,word:{...project.word,blocks:project.word.blocks.map(b=>
    b.id===selection!.blockId&&'text' in b?{...b,text:replacement}:b)}};
  if(project.excel&&selection.sheet!==undefined&&selection.row!==undefined&&selection.column!==undefined){
    const {sheet,row,column}=selection;
    return {...project,excel:{...project.excel,sheets:project.excel.sheets.map((s,i)=>i!==sheet?s:
      {...s,rows:s.rows.map((r,j)=>j!==row?r:r.map((c,k)=>k!==column?c:{...c,v:replacement}))})}};
  }
  if(selection.replace){selection.replace(replacement);return project;}
  throw Error('Selection changed.');
}
