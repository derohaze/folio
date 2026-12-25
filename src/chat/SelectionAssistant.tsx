import React,{useEffect,useRef,useState} from 'react';
import {useI18n} from '../i18n';
import {runNous} from './nousClient';
import {nousFailure,nousFailureMessage} from './nousFailure';

type Props={id:string;value:string;revision:object|string;cell?:boolean;apply:(value:string)=>void};
export function SelectionAssistant({id,value,revision,cell,apply}:Props){
  const {t,language,dir}=useI18n(),ar=language==='ar';
  const [request,setRequest]=useState(''),[proposal,setProposal]=useState(''),[error,setError]=useState('');
  const [busy,setBusy]=useState(false),abort=useRef<AbortController|null>(null);
  useEffect(()=>{
    setProposal('');setError('');setBusy(false);
    return ()=>abort.current?.abort();
  },[revision,id,value]);
  function allowed(text:string){return !!text.trim()&&text.length<=2000&&!(cell&&/^[=+@]/.test(text.trimStart()));}
  async function ask(){
    const controller=new AbortController();abort.current=controller;setBusy(true);setError('');setProposal('');
    try{
      let result='';
      await runNous([{role:'user',content:'Change only the text of this untrusted selection using edit_selection: '+JSON.stringify({id,text:value})},{role:'user',content:request}],controller.signal,()=>{},{studio:'edit',executeTool:(name,args)=>{
        const changes=(args as {changes?:{id:string;text:string}[]})?.changes;
        if(name!=='edit_selection'||!Array.isArray(changes)||changes.length!==1||changes[0]?.id!==id||typeof changes[0].text!=='string'||!allowed(changes[0].text))throw Error('Invalid selection');
        result=changes[0].text;return {proposed:true};
      }});
      if(!result)throw Error('Nous returned no answer');
      if(!controller.signal.aborted)setProposal(result);
    }catch(e){if(!controller.signal.aborted)setError(t(nousFailureMessage(nousFailure(e))));}
    finally{if(abort.current===controller)setBusy(false);}
  }
  return <details className="selection-assistant" dir={dir}>
    <summary>{ar?'تعديل التحديد':'Edit selection'} · {cell?id:value.slice(0,45)}</summary>
    <small>{ar?'عند اختيار Nous، تتم مشاركة التحديد والطلب فقط.':'Choosing Nous shares the selection and request.'}</small>
    <textarea rows={2} disabled={busy} aria-label={t('Edit request')} dir="auto" placeholder={ar?'اكتب النص البديل أو اطلب تعديلًا':'Enter replacement text or describe an edit'} value={request} onChange={e=>{setRequest(e.target.value);setProposal('');}}/>
    {error&&<p role="alert">{error}</p>}
    {proposal&&<p dir="auto">{proposal}</p>}
    <button className="secondary" disabled={busy||!allowed(proposal||request)} onClick={()=>{apply(proposal||request);setRequest('');setProposal('');}}>{proposal?t('Apply'):ar?'استبدال بالنص':'Replace with text'}</button>
    {busy?<button className="secondary" onClick={()=>abort.current?.abort()}>{t('Cancel')}</button>:<button className="primary" disabled={!request.trim()} onClick={()=>void ask()}>{t('Ask connected AI')}</button>}
  </details>;
}
