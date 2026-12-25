import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';

const providers=JSON.parse(await readFile(resolve('config/providers.json'),'utf8'));
export async function modelConfig(provider='deepseek',model) {
  if(!Object.hasOwn(providers,provider))throw Error('Unknown provider');
  const spec=providers[provider];
  const settings=JSON.parse(await readFile(resolve('config/models.json'),'utf8'));
  const profile=settings.profiles?.[provider]||{};
  const baseUrl=(provider==='compatible'?profile.baseUrl:spec.baseUrl)?.replace(/\/+$/,'');
  const url=new URL(baseUrl||'');
  if(url.username||url.password||url.search||url.hash||
    !(url.protocol==='https:'||url.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(url.hostname)))throw Error('Invalid endpoint');
  const selected=model||profile.model||(provider===settings.provider?settings.defaultModel:spec.model);
  if(typeof selected!=='string'||! /^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,199}$/.test(selected))throw Error('Invalid model');
  const env=await readFile(resolve('config/.env'),'utf8').catch(()=>'');
  const value=env.split(/\r?\n/).map(line=>line.split(/=(.*)/s)).find(([name])=>name.trim()===spec.keyEnv)?.[1]?.trim().replace(/^['"]|['"]$/g,'');
  const key=spec.keyEnv?(process.env[spec.keyEnv]||value||''):'';
  if(spec.keyEnv&&!key)throw Error('Missing key');
  return {config:{baseUrl,defaultModel:selected,...(['nous','deepseek'].includes(provider)?{reasoningEffort:settings.reasoningEffort||'high'}:{})},key};
}
export function modelHeaders(key) {
  return {'Content-Type':'application/json',...(key?{Authorization:'Bearer '+key}:{})};
}
export function reasoningOptions(config,studio=false) {
  return config.reasoningEffort?{reasoning_effort:studio?'off':config.reasoningEffort}:{};
}
