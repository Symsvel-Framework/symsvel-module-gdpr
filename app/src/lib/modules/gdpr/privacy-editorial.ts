import { observeMaintenance } from '../../api/maintenance';
import type { Scope } from './consent-client';

export type EditorialPolicy = {id:string; locale:string; revision:number; title:string; body:string};

/** Map the browser UI locale to its ISO language, never choose a fallback editorial language. */
export function policyLocale(language:string):string|null {
  const value=language.trim().toLowerCase().replace(/_/g,'-').split('-')[0];
  return /^[a-z]{2,4}$/.test(value)?value:null;
}

export async function fetchEditorialPolicy(scope:Scope,language:string,base:string,signal:AbortSignal,fetcher:typeof fetch=fetch):Promise<EditorialPolicy|null>{
  const locale=policyLocale(language);
  if(!locale)return null;
  const response=await fetcher(base.replace(/\/$/,'')+'/apiopen/contents/'+scope+'/'+locale+'/key/gdpr.privacy_policy',{
    method:'GET',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',
    headers:{Accept:'application/json'},signal:AbortSignal.any([signal,AbortSignal.timeout(10000)])
  });
  const payload:unknown=await response.json().catch(()=>null);
  observeMaintenance(response,payload);
  if(response.status===404)return null;
  if(!response.ok||!payload||typeof payload!=='object'||!('data' in payload))throw new Error('Invalid editorial policy response');
  const data=payload.data as Partial<EditorialPolicy>&{kind?:string};
  if(!data||data.kind!=='legal'||data.locale!==locale||typeof data.id!=='string'||!/^[a-f0-9]{32}$/.test(data.id)
    ||typeof data.revision!=='number'||!Number.isSafeInteger(data.revision)||data.revision<1
    ||typeof data.title!=='string'||!data.title.trim()||typeof data.body!=='string'||new TextEncoder().encode(data.body).length>20000)throw new Error('Invalid editorial policy response');
  return {id:data.id,locale:data.locale,revision:data.revision,title:data.title,body:data.body};
}
