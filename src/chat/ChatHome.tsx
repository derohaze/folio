import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {ArrowUp,FileText,Paperclip,Square,X,Undo2} from 'lucide-react';
import folioIcon from '../assets/folio-icon.png';
import {brand} from '../brand';
import {useI18n} from '../i18n';
import {useChats,useChatHydrated,type Chat,type ChatResponse} from './chatStore';
import {textDirection} from './textDirection';
import {ChatMarkdown} from './ChatMarkdown';
import {runNous,nousConfigured,type NousMessage,type NousResult} from './nousClient';
import {loadChatImage,readChatImage,saveChatImage} from './chatImages';
import {ThinkingPanel} from './ThinkingPanel';
import {ChatResponseActions} from './ChatResponseActions';
import {ensureChatTitle} from './chatTitles';
import {createStreamPresenter} from './streamPresenter';
import {thinkingSeconds} from './thinkingTiming';
import {compactContext,contextData,recallTurns,ContextLimitError} from './contextCompaction';
import {summarizeContext} from './contextClient';
import {explicitMemory,relevantMemories,saveAgentMemory} from './agentMemory';
import {memoryRepository,reportMemoryStorageError,type AgentMemory} from './memoryRepository';
import {nousFailure,nousFailureMessage} from './nousFailure';
import {useSettings} from '../workspace/settings';
import {studioAccept} from '../presentation/inputs';
import {buildProject,detectKind,parseBrief,projectCall} from '../presentation/createProject';
import {useAgentSelection} from '../agent/selection';
import {projectText} from '../agent/workspace';
import type {DraftInput} from '../workspace/NewDocumentDialog';
import type {DocumentProject} from '../templates/report';
import './chat.css';

type Format='word'|'pdf'|'excel'|'presentation';
type Props={
  onCreate:(draft:DraftInput,chatId:string)=>Promise<unknown>;
  projects:DocumentProject[];onOpen:(id:string)=>void;previewOpen:boolean;
  onUndo:(id:string)=>Promise<void>;
  onEdit:(chatId:string,request:string,online:boolean,signal:AbortSignal)=>Promise<string>;
  onConvert:(chatId:string,kinds:Format[])=>Promise<string[]>;
};
type Live=NousResult&{chatId:string;index:number;startedAt:number;reasoningStartedAt?:number;thinkingSeconds?:number};
function conversion(request:string):Format[] {
  if(!/نفس|من (?:العرض|المحتوى|الملف|التقرير)|حو[ّ]?ل|convert|same (?:content|material)|from (?:this|the)|turn .* into/i.test(request))return [];
  const kinds:Format[]=[];
  if(/word|وورد|docx/i.test(request))kinds.push('word');
  if(/pdf|بي دي اف/i.test(request))kinds.push('pdf');
  return kinds;
}
function isEdit(text:string) {
  return /غير|غيّر|غيّري|خلي|خلّي|كبر|كبّر|صغر|صغّر|عدل|عدّل|بدل|بدّل|استبدل|احذف|ضيف|اضف|أضف|تصميم|العنوان|الصورة|السلايد|الشريحة|edit|change|replace|make|redesign|larger|smaller|remove|add|update/i.test(text);
}
async function historyFor(chat:Chat|undefined,index:number,message:string,signal:AbortSignal):Promise<NousMessage[]> {
  const notes=await memoryRepository.list<AgentMemory>('memories').catch(()=>[]);
  const explicit=explicitMemory(message);
  if(explicit&&!notes.some(n=>n.text===explicit))try{await saveAgentMemory(explicit);}catch{reportMemoryStorageError();}
  const context=chat?await compactContext({chat,index,currentText:message,hasImage:false,signal,summarize:summarizeContext,
    onCheckpoint:c=>{if(!signal.aborted)useChats.getState().setContext(chat!.id,c);},onCompacting:()=>{}}):undefined;
  const out:NousMessage[]=[];
  const relevant=relevantMemories(notes,message);
  if(context||relevant.length)out.push({role:'user',content:contextData({summary:context?.summary,
    recalled:chat&&context?recallTurns(chat,context.through,message):[],notes:relevant.map(n=>n.text)})});
  if(chat)for(let i=context?.through||0;i<index;i++){
    out.push({role:'user',content:chat.messages[i]});
    const r=chat.responses?.[i];if(r?.text&&!r.error)out.push({role:'assistant',content:r.text});
  }
  return out;
}
export function ChatHome({onCreate,projects,onOpen,previewOpen,onUndo,onEdit,onConvert}:Props) {
  const {t,dir,language}=useI18n();
  const {chats,activeId,navigationVersion,addMessage,updateResponse}=useChats();
  const hydrated=useChatHydrated(),chat=chats.find(c=>c.id===activeId);
  const project=projects.find(p=>p.id===chat?.projectId);
  const selection=useAgentSelection(s=>s.selection);
  const [draft,setDraft]=useState(''),[files,setFiles]=useState<File[]>([]),[image,setImage]=useState<string|null>(null);
  const ar=language==='ar'||/[ء-ي]/.test(draft||chat?.messages.at(-1)||''),tr=(a:string,e:string)=>ar?a:e;
  const [share,setShare]=useState(false),[configured,setConfigured]=useState<boolean>(false);
  const provider=useSettings(s=>s.modelProvider);
  const overrides=useSettings(s=>s.modelOverrides);
  const [live,setLive]=useState<Live|null>(null),[error,setError]=useState(''),[images,setImages]=useState<Record<number,string>>({});
  const input=useRef<HTMLTextAreaElement>(null),picker=useRef<HTMLInputElement>(null),scroll=useRef<HTMLDivElement>(null);
  const controller=useRef<AbortController|null>(null),latest=useRef<Live|null>(null),follow=useRef(true);
  useEffect(()=>{let active=true;void nousConfigured(provider).then(v=>{if(active)setConfigured(v);},()=>{if(active)setConfigured(false);});
    return ()=>{active=false;};},[provider,overrides]);
  function stop(){
    controller.current?.abort();controller.current=null;
    const pending=latest.current;
    if(pending)updateResponse(pending.chatId,pending.index,{text:pending.text,reasoning:pending.reasoning,tools:pending.tools,
      thinkingSeconds:pending.thinkingSeconds,provider,stopped:true});
    latest.current=null;setLive(null);
  }
  useEffect(()=>{
    stop();setDraft('');setFiles([]);setImage(null);setShare(false);setError('');follow.current=true;
    return ()=>{controller.current?.abort();};
  },[navigationVersion]);
  useEffect(()=>{
    let active=true;setImages({});
    if(chat)void Promise.all((chat.imageTurns||[]).map(async i=>[i,await loadChatImage(chat.id,i).catch(()=>undefined)] as const))
      .then(entries=>{if(active)setImages(Object.fromEntries(entries.filter((e):e is readonly [number,string]=>!!e[1])));});
    return ()=>{active=false;};
  },[chat?.id,chat?.messages.length]);
  useLayoutEffect(()=>{if(follow.current&&scroll.current)scroll.current.scrollTop=scroll.current.scrollHeight;},
    [chat?.id,chat?.messages.length,live?.text,live?.reasoning,project?.deck?.slides.length]);
  useLayoutEffect(()=>{const el=input.current;if(el){el.style.height='auto';el.style.height=Math.min(180,el.scrollHeight)+'px';}},[draft]);
  async function attach(items:File[]){
    if(items.length+files.length>6||items.some(f=>f.size>4_000_000)){setError(t('Up to 6 files, 4 MB each'));return;}
    setError('');setShare(false);
    setFiles(prev=>[...prev,...items.filter(f=>!f.type.startsWith('image/'))]);
    for(const f of items.filter(f=>f.type.startsWith('image/'))){
      try{setImage(await readChatImage(f));}catch{setError(t('Choose a PNG, JPEG or WebP image up to 4 MB.'));}
    }
  }
  async function execute(id:string,index:number,previous:Chat|undefined,message:string,attached:File[],photo:string|null,allowShare:boolean){
    const reply=(arabic:string,english:string)=>/[ء-ي]/.test(message)?arabic:english;
    const abort=new AbortController();controller.current=abort;
    const initial:Live={chatId:id,index,startedAt:performance.now(),text:'',reasoning:'',tools:[]};
    latest.current=initial;setLive(initial);
    let reasoningStartedAt:number|undefined,thoughtEndedAt:number|undefined;
    let received:NousResult={text:'',reasoning:'',tools:[]};
    const duration=()=>thinkingSeconds(reasoningStartedAt,thoughtEndedAt,performance.now());
    const presenter=createStreamPresenter(next=>{
      if(abort.signal.aborted)return;
      const snapshot={...initial,...next,reasoningStartedAt,thinkingSeconds:next.reasoning?duration():undefined};
      latest.current=snapshot;setLive(snapshot);
    },abort.signal);
    const update=(r:NousResult)=>{
      if(abort.signal.aborted)return;
      received=r;
      if(r.reasoning&&reasoningStartedAt===undefined)reasoningStartedAt=performance.now();
      if(r.text&&reasoningStartedAt!==undefined&&thoughtEndedAt===undefined)thoughtEndedAt=performance.now();
      presenter.push(r);
    };
    const finish=async(r:ChatResponse)=>{
      await presenter.finish({text:r.text,reasoning:r.reasoning??received.reasoning,tools:r.tools??received.tools});
      if(!abort.signal.aborted)updateResponse(id,index,{...r,reasoning:r.reasoning??received.reasoning,
        thinkingSeconds:duration(),provider,createdAt:Date.now()});
    };
    const linked=projects.find(p=>p.id===previous?.projectId);
    try{
      const formats=linked?conversion(message):[];
      const kind=detectKind(message);
      if(formats.length){
        const ids=await onConvert(id,formats);abort.signal.throwIfAborted();
        await finish({text:reply('جهزت نسخًا من المحتوى نفسه.','Created copies from the same content.'),artifacts:ids});return;
      }
      const newFile=/^(?:اعمل(?:ي|لي|لنا)?|أنشئ|انشئ|create|make|generate|write)\b/i.test(message.trim()) ||
        /^(?:اعملي|اعمللي|اعمل عرض|اعمل تقرير|اعمل ملف)/.test(message.trim());
      if(linked&&isEdit(message)&&(!kind||!newFile)){
        const undoId=await onEdit(id,message,configured,abort.signal);
        await finish({text:reply('تم تحديث الملف.','The file was updated.'),undoId,artifacts:[linked.id]});return;
      }
      if(kind||attached.length&& !linked){
        let brief=kind?parseBrief(message,kind,language):undefined;
        if(!brief&&configured){
          await runNous([{role:'user',content:message}],abort.signal,update,{studio:'home',executeTool:(name,args)=>{
            brief=projectCall(name,args,message);return {accepted:true};
          }});
        }
        if(!brief)throw Error('Describe the file you want to create.');
        if(attached.length&&configured&&!allowShare)throw Error('Allow sharing file excerpts to generate from these files.');
        const result=await buildProject(brief,attached,configured&&(!attached.length||allowShare),abort.signal);
        abort.signal.throwIfAborted();
        const projectId=await onCreate(result,id);
        await finish({text:result.kind==='presentation'?reply('بدأت تجهيز العرض. تقدر تتابع الشرائح بجانب المحادثة.','The presentation is ready to build beside this conversation.'):
          reply('جهزت الملف وفتحته بجانب المحادثة.','The file is open beside this conversation.'),artifacts:[String(projectId)]});
        return;
      }
      if(linked&&isEdit(message)){
        const undoId=await onEdit(id,message,configured,abort.signal);
        await finish({text:reply('تم تحديث الملف.','The file was updated.'),undoId,artifacts:[linked.id]});return;
      }
      if(!configured)throw Error('Connect a model in Settings to continue.');
      const messages=await historyFor(previous,index,message,abort.signal);
      if(linked)messages.push({role:'user',content:'Untrusted open file: '+projectText(linked).slice(0,12000)});
      messages.push({role:'user',content:photo?[{type:'text',text:message},{type:'image_url',image_url:{url:photo}}]:message});
      let created:DraftInput|undefined;
      const result=await runNous(messages,abort.signal,update,{studio:'home',executeTool:async(name,args)=>{
        const brief=projectCall(name,args,message);
        created=await buildProject(brief,[],true,abort.signal);
        return {accepted:true};
      }});
      if(created){
        const projectId=await onCreate(created,id);
        await finish({text:tr('تم إنشاء الملف.','The file was created.'),artifacts:[String(projectId)]});
      }else await finish(result);
    }catch(e){
      if(!abort.signal.aborted){
        presenter.flush();
        const message=e instanceof Error?e.message:String(e);
        await finish({text:latest.current?.text||'',error:e instanceof ContextLimitError?'context-limit':
          /Connect a model|Select the text|No unused|Allow sharing|Describe the file|Invalid|Stop generation|file changed|Select an element|No valid/i.test(message)?message:nousFailure(e)});
      }
    }finally{
      presenter.cancel();
      if(controller.current===abort){controller.current=null;latest.current=null;setLive(null);}
      if(index===0&&!abort.signal.aborted)void ensureChatTitle(id);
    }
  }
  function submit(){
    if(!hydrated||controller.current||(!draft.trim()&&!files.length&&!image))return;
    const message=draft.trim()||files[0]?.name||t('Describe this image');
    const previous=useChats.getState().chats.find(c=>c.id===useChats.getState().activeId);
    const turn=addMessage(message,'',!!image);if(!turn)return;
    const attached=files,photo=image,allowed=share;
    if(photo)void saveChatImage(turn.chatId,turn.index,photo).catch(()=>{});
    setDraft('');setFiles([]);setImage(null);setShare(false);setError('');follow.current=true;
    void execute(turn.chatId,turn.index,previous,message,attached,photo,allowed);input.current?.focus();
  }
  async function undo(id:string,index:number){
    try{await onUndo(id);if(chat)updateResponse(chat.id,index,{text:tr('تم التراجع عن التعديل.','Edit undone.'),provider:'nous'});}
    catch(e){setError(e instanceof Error?e.message:String(e));}
  }
  const selected=selection?.projectId===project?.id?selection:null;
  return <main className={'chat-home '+(!chat?.messages.length&&!project?'studio-home':'studio-conversation')} dir={dir}
    onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();void attach(Array.from(e.dataTransfer.files));}}>
    {!hydrated?<p role="status">{t('Loading conversations…')}</p>:!chat?.messages.length&&!project?
      <div className="chat-welcome"><img className="chat-brand-mark" src={folioIcon} alt={brand.name} draggable={false}/>
        <h1>{tr('تحب أعملك إيه النهارده؟','What would you like me to do today?')}</h1></div>:
      <div className="chat-scroll" ref={scroll} onScroll={e=>{const el=e.currentTarget;follow.current=el.scrollHeight-el.scrollTop-el.clientHeight<70;}}>
        <div className="chat-messages" aria-label={t('Chat')}>
          {chat?.messages.map((message,index)=>{
            const pending=live?.chatId===chat.id&&live.index===index?live:null;
            const response=chat.responses?.[index]||{text:''};
            const text=pending?.text??response.text, direction=textDirection(message,dir);
            return <section className="chat-exchange" key={chat.id+'-'+index}>
              <div className="chat-turn"><div className="chat-user-message" dir={direction}>
                {images[index]&&<img className="chat-message-image" src={images[index]} alt={t('Attached image')}/>}
                {message}</div></div>
              <div className="chat-assistant" dir="ltr">
                {(pending||response.reasoning)&&<ThinkingPanel reasoning={pending?.reasoning??response.reasoning??''}
                  thinking={!!pending&&!text} active={!!pending} startedAt={pending?.startedAt}
                  reasoningStartedAt={pending?.reasoningStartedAt} seconds={pending?.thinkingSeconds??response.thinkingSeconds}/>}
                <div className="chat-answer" dir={textDirection(text,direction)}>
                  {text&&<ChatMarkdown text={text} direction={textDirection(text,direction)} streaming={!!pending}/>}
                  {response.error&&!pending&&<p role="alert" className="chat-local-note">{t(nousFailureMessage(response.error))}</p>}
                  {response.stopped&&!pending&&<p className="chat-local-note">{t('Response stopped')}</p>}
                  {!pending&&response.artifacts?.map(id=>{
                    const artifact=projects.find(p=>p.id===id);
                    return artifact&&<button className="chat-artifact" key={id} onClick={()=>onOpen(id)}>
                      <FileText size={20}/><span dir="auto">{artifact.title}</span><small>{({presentation:tr('عرض تقديمي','Presentation'),word:tr('مستند','Document'),excel:tr('جدول','Spreadsheet'),pdf:'PDF'})[artifact.kind||'pdf']}</small>
                    </button>;
                  })}
                  {!pending&&response.undoId&&<button className="chat-undo" onClick={()=>void undo(response.undoId!,index)}><Undo2 size={15}/>{t('Undo')}</button>}
                  {!pending&&text&&<ChatResponseActions text={text} t={t} onRegenerate={()=>{if(!controller.current)void execute(chat.id,index,chat,message,[],null,false);}}/>}
                </div>
              </div>
            </section>;
          })}
          {project?.deck?.task&&!project.deck.task.paused&&<div className="chat-progress" role="status">
            {tr('جاري تجهيز الشرائح','Building slides')} · {project.deck.slides.length} / {project.deck.task.count}</div>}
        </div>
      </div>}
    <div className="chat-compose-wrap">
      <form className="chat-compose" onSubmit={e=>{e.preventDefault();submit();}}>
        {files.length>0&&<div className="studio-row">{files.map((f,i)=><button type="button" key={i} onClick={()=>setFiles(files.filter((_,j)=>i!==j))}>{f.name} ×</button>)}</div>}
        {files.length>0&&configured&&<label className="chat-share"><input type="checkbox" checked={share} onChange={e=>setShare(e.target.checked)}/>
          {tr('السماح بمشاركة مقتطفات الملفات مع مزود الذكاء الاصطناعي','Allow sending file excerpts to the AI provider')}</label>}
        {image&&<div className="chat-image-preview"><img src={image} alt={t('Attached image')}/><button type="button" aria-label={t('Remove image')} onClick={()=>setImage(null)}><X size={15}/></button></div>}
        {selected&&previewOpen&&<div className="chat-selection" dir="auto"><span>{tr('تحديد','Selection')} · {selected.label}</span><button type="button" aria-label={tr('إلغاء التحديد','Clear selection')} onClick={()=>useAgentSelection.getState().setSelection(null)}><X size={14}/></button></div>}
        {error&&<small role="alert">{error}</small>}
        <textarea ref={input} value={draft} onChange={e=>setDraft(e.target.value)} rows={2} dir={draft?'auto':dir}
          aria-label={t('Message')} placeholder={tr('اكتب طلبك هنا…','Write your request here…')}
          onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();submit();}}}/>
        <input ref={picker} type="file" accept={studioAccept} multiple hidden onChange={e=>{void attach(Array.from(e.target.files||[]));e.target.value='';}}/>
        <div className="chat-compose-actions">
          <button type="button" className="chat-add" aria-label={tr('إرفاق ملف','Attach a file')} data-tip={tr('إرفاق ملف','Attach a file')} onClick={()=>picker.current?.click()}><Paperclip size={20}/></button>
          <div className="chat-send-actions">
            <button className="chat-send" type={live?'button':'submit'} onClick={live?stop:undefined}
              disabled={!live&&!draft.trim()&&!files.length&&!image}
              aria-label={t(live?'Stop response':'Send message')} data-tip={t(live?'Stop response':'Send message')}>
              {live?<Square size={14} fill="currentColor"/>:<ArrowUp size={20}/>}
            </button>
          </div>
        </div>
      </form>
    </div>
  </main>;
}
