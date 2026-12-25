import type {DraftInput} from '../workspace/NewDocumentDialog';
import {isPresentationRequest,createDeck,requestedSlideCount} from './generate';
import {nextBatch,type Deck,type DeckSource} from './deck';
import {chooseTheme,composeSlide,writeSections,type Section} from './studio';
import {inspectFiles} from './inputs';
import {illustrateSlide} from './imageLibrary';

export type Kind=DraftInput['kind'];
export type Brief={kind:Kind;language:'ar'|'en';title:string;count:number;request:string;theme?:string;logo?:string};
export function detectKind(request:string):Kind|undefined{
  if(/^(كيف |ازاي |إزاي |اشرح |ما هو |what is |how (?:to|do|can) |explain )/i.test(request.trim()))return;
  if(isPresentationRequest(request))return 'presentation';
  if(/\b(?:word|docx?)\b|(?:تقرير|ملف) وورد|مستند/i.test(request))return 'word';
  if(/\b(?:excel|spreadsheet|xlsx)\b|[اإ]كس[ي]?ل|جدول بيانات/i.test(request))return 'excel';
  if(/\bpdf\b|بي دي اف/i.test(request))return 'pdf';
}
export function parseBrief(request:string,kind:Kind,lang:string,theme?:string):Brief{
  const language=/بالانجليزي|بالإنجليزي|in english/i.test(request)?'en':/بالعربي|in arabic/i.test(request)?'ar':lang==='ar'?'ar':'en';
  const sales=/مبيعات|sales/i.test(request);
  const title=(request.split(/(?:\sعن\s|\sحول\s|\sabout\s|\son\s)/i).at(-1)||'').split(/(?:\sمن\s+[\d٠-٩]|\s[\d٠-٩]+\s*(?:سلايد|شريح|slides)|\sب(?:تصميم|العربي|الإنجليزي)|\s(?:in English|in Arabic|with )|[،\n])/i)[0].trim().slice(0,85);
  return {kind,language,theme,request,count:requestedSlideCount(request,8),title:sales?(language==='ar'?'تقرير المبيعات':'Sales report'):title||(language==='ar'?'مشروع جديد':'New project')};
}
export function projectCall(name:string,args:unknown,request:string):Brief{
  const a=args as Brief;
  if(name!=='create_project'||!a||!['word','excel','presentation','pdf'].includes(a.kind)||typeof a.title!=='string'||!a.title.trim()||a.title.length>100||!['ar','en'].includes(a.language))throw Error('Invalid file request');
  return {...parseBrief(request,a.kind,a.language),title:a.title,count:requestedSlideCount(request,a.count??8)};
}
const localTopics=[
  ['السياق','ما الذي تغيّر، ولماذا يهم هذا الموضوع الآن؟','Context','What changed and why does it matter now?'],
  ['المشكلة','حدّد المشكلة ومَن يتأثر بها مباشرةً.','Problem','Identify the problem and the people directly affected.'],
  ['الفرصة','قارن الوضع الحالي بالنتيجة المرجوة.','Opportunity','Compare current conditions with the intended outcome.'],
  ['التطبيق','اعرض مثالًا عمليًا وخطوات تنفيذه.','Application','Describe a concrete example and how to implement it.'],
  ['المخاطر','حدّد المخاطر وإجراءات الحد منها.','Risks','List risks and ways to mitigate them.'],
  ['القياس','اختر مؤشرًا للنجاح ومصدرًا للتحقق منه.','Measurement','Choose a success metric and a source for verification.'],
  ['القرار','وضّح القرار المطلوب والخطوة التالية.','Decision','State the decision needed and the next step.'],
];
export function localSections(context:string,count:number,ar:boolean):Section[]{
  const lines=context.split(/\n+/).map(s=>s.replace(/^#+\s*/,'').trim()).filter(Boolean).flatMap(s=>s.match(/[\s\S]{1,340}/gu)||[]);
  const len=Math.min(count,lines.length||localTopics.length);
  if(lines.length>len*2)throw Error('More slides needed for this text');
  return Array.from({length:len},(_,i)=>{
    const offset=ar?0:2;
    if(!lines.length)return {title:localTopics[i][offset],body:localTopics[i][offset+1]};
    const text=lines.slice(Math.floor(i*lines.length/len),Math.floor((i+1)*lines.length/len)).join('\n');
    const [title,...rest]=text.split(' · ');
    return {title:rest.length&&title.length<85?title:(ar?'القسم ':'Section ')+(i+1),body:rest.length&&title.length<85?rest.join(' · '):text};
  });
}
export function planDeck(brief:Brief,context:string,source:DeckSource|undefined,online:boolean):Deck{
  const {language,count,title,request,logo}=brief,ar=language==='ar';
  if(!Number.isInteger(count)||count<1||count>100)throw Error('Choose 1–100 slides');
  const design=chooseTheme(brief.theme||request);
  const empty:DeckSource={name:'',sheet:'',fileId:'local',fingerprint:'local',original:'',rows:[],unit:'',rounding:2,labelColumn:1,valueColumn:2,firstRow:0,lastRow:0};
  const data=source||empty;
  const deck:Deck={version:1,revision:0,slides:[],language,sourceKey:data.fingerprint,sources:{[data.fingerprint]:data},undo:[],redo:[],applied:[],logo,theme:design.theme,accent:design.accent};
  const cover=composeSlide(deck,{title,body:source?.name||''},0);
  const plan=[cover];
  if(source&&count>1){
    const linked=createDeck(source,{title,language,logo,accent:design.accent,count:Math.max(5,Math.min(context?4:count,2*source.rows.length+4))});
    plan.push(...linked.generation!.plan.slice(1,context?Math.min(count,4):count));
  }
  const remaining=count-plan.length;
  if(online&&remaining>0){
    deck.task={brief:request,count,context:context.slice(0,10000)+(source?'\n'+JSON.stringify(source.rows.map(r=>[r.label,r.value])):'')};
  }else if(remaining>0){
    for(const s of localSections(context,remaining,ar))plan.push(composeSlide(deck,s,plan.length));
  }
  const mode=deck.task?'AI':(ar?'مسودة محلية':'Local draft');
  deck.conversation=[{request,result:`${mode} · ${design.theme} · ${deck.task?count:plan.length}${!deck.task&&plan.length<count?` / ${count} — `+(ar?'المحتوى المتاح لا يكفي. أضف نصًا أو استخدم Nous.':'Add content or use Nous for more slides.'):''}`}];
  deck.generation={plan,next:0};
  return nextBatch(deck,1);
}
export async function buildProject(brief:Brief,files:File[],online:boolean,signal:AbortSignal):Promise<DraftInput>{
  const {title,kind,request,language}=brief, ar=language==='ar';
  const inputs=await inspectFiles(files);
  const {source,context}=inputs;
  if(!online&&!context&&!source)throw Error('Connect a model in Settings to generate new content.');
  if(kind==='presentation'){
    let deck=planDeck(brief,context,source,online);
    const result=await illustrateSlide(deck,deck.slides[0],request+' '+title,new Set()).catch(()=>null);
    if(result){deck=result.deck;deck.slides[0]=result.slide;}
    return {title,kind,content:'',deck};
  }
  if(kind==='excel'){
    const {blankWorkbook}=await import('../excel/excelTemplates');
    const excel=blankWorkbook(title,language);
    if(source)excel.sheets=[{name:source.sheet,columns:[28,22],rows:[[{v:ar?'البند':'Category',s:'header'},{v:source.valueLabel||'Value',s:'header'}],...source.rows.map(r=>[{v:r.label.startsWith('=')?"'"+r.label:r.label},{v:r.value}])]}];
    else if(context)throw Error('Use one table per presentation');
    return {title,kind,content:'',excel};
  }
  const text=context+(source?'\n'+source.rows.map(r=>r.label+': '+r.value).join('\n'):'');
  const sections=online?await writeSections(request,language,text,[],4,4,signal):localSections(text,100,ar);
  if(kind==='word'){
    const {blankWordDocument}=await import('../word/wordTemplates');
    const word=blankWordDocument(title);word.blocks.pop();
    for(const s of sections)word.blocks.push({type:'heading',id:crypto.randomUUID(),level:2,text:s.title},{type:'text',id:crypto.randomUUID(),text:s.body});
    return {title,kind,content:'',word};
  }
  const html=(tag:string,text:string)=>{const node=document.createElement(tag);node.textContent=text;return node.outerHTML;};
  return {title,kind,content:html('h1',title)+sections.map(s=>html('h2',s.title)+html('p',s.body)).join('')};
}
