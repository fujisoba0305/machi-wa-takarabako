import {normalizeRelatedUrl,safeRelatedUrl} from '../src/features/relatedUrl.js';
const uuid=(v:unknown)=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v);
const fail=(status:number,code:string)=>({status,body:{code}});
export async function relatedLinkEndpoint(method:string,query:Record<string,unknown>,raw:unknown,authorization:string,env:Record<string,string|undefined>,request:typeof fetch=fetch){
 if(env.RELATED_URL_ENABLED!=='on')return fail(503,'RELATED_URL_DISABLED');
 if(!['GET','POST'].includes(method))return fail(405,'METHOD_NOT_ALLOWED');
 let input:Record<string,unknown>={},id:number,url:string|null=null;
 if(method==='GET'){
  if(Object.keys(query).sort().join(',')!=='action,treasureId'||typeof query.treasureId!=='string'||!/^\d+$/.test(query.treasureId))return fail(400,'INVALID_LINK');id=Number(query.treasureId);
 }else{
  if(Object.keys(query).join(',')!=='action')return fail(400,'INVALID_LINK');
  try{input=typeof raw==='string'?JSON.parse(raw):raw as Record<string,unknown>;if(!input||Object.keys(input).sort().join(',')!=='expectedRevision,operationId,treasureId,url'||!uuid(input.operationId)||typeof input.expectedRevision!=='string'||!/^\d{1,15}$/.test(input.expectedRevision)||!(input.url===null||typeof input.url==='string'))throw Error();url=normalizeRelatedUrl(input.url);}catch{return fail(400,'INVALID_LINK');}id=input.treasureId as number;
 }
 if(!Number.isSafeInteger(id)||id<=0)return fail(400,'INVALID_LINK');
 const base=env.SUPABASE_URL||env.VITE_SUPABASE_URL,key=env.SUPABASE_PUBLISHABLE_KEY||env.VITE_SUPABASE_PUBLISHABLE_KEY,secret=env.SUPABASE_SERVICE_ROLE_KEY;
 if(!base||!key||!secret)return fail(503,'LINK_NOT_CONFIGURED');if(!/^Bearer [A-Za-z0-9._-]+$/.test(authorization))return fail(401,'AUTH_REQUIRED');
 try{
  const auth=await request(new URL('/auth/v1/user',base),{headers:{apikey:key,Authorization:authorization},signal:AbortSignal.timeout(10000)});
  if(!auth.ok)return fail(auth.status===401||auth.status===403?401:503,'AUTH_REQUIRED');const user=await auth.json();
  if(!uuid(user?.id)||user.is_anonymous||!user.identities?.some((i:{provider?:string})=>i.provider==='google'))return fail(401,'AUTH_REQUIRED');
  const args={p_uid:user.id,p_treasure_id:id,...(method==='POST'?{p_url:url,p_expected_revision:input.expectedRevision,p_operation_id:input.operationId}:{})};
  const response=await request(new URL('/rest/v1/rpc/'+(method==='POST'?'owner_related_link_change':'owner_related_link_status'),base),{method:'POST',headers:{apikey:secret,Authorization:'Bearer '+secret,'Content-Type':'application/json'},body:JSON.stringify(args),cache:'no-store',signal:AbortSignal.timeout(12000)});
  const data=await response.json().catch(()=>null);if(!response.ok){if(String(data?.message).includes('NOT_OWNED'))return fail(404,'LINK_NOT_FOUND');if(/STALE_LINK|OPERATION_CONFLICT/.test(String(data?.message)))return fail(409,'LINK_CHANGED');return fail(503,'LINK_UNAVAILABLE');}
  if(!data||typeof data.revision!=='string'||!/^\d+$/.test(data.revision)||!(data.url===null||typeof data.url==='string'&&safeRelatedUrl(data.url)===data.url))return fail(503,'LINK_UNAVAILABLE');
  return {status:200,body:{url:data.url,revision:data.revision}};
 }catch{return fail(503,'LINK_UNAVAILABLE');}
}
/** Augment only already-public map results; private URLs never enter this endpoint. */
export async function publicRelatedLinks(ids:number[],env:Record<string,string|undefined>,request:typeof fetch=fetch):Promise<Map<number,string>>{
 if(env.RELATED_URL_ENABLED!=='on'||!ids.length)return new Map();
 const url=env.SUPABASE_URL||env.VITE_SUPABASE_URL,key=env.SUPABASE_SERVICE_ROLE_KEY;if(!url||!key)throw Error('missing config');
 const r=await request(new URL('/rest/v1/rpc/public_related_links',url),{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({p_ids:ids}),cache:'no-store',signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('links unavailable');const rows=await r.json();if(!Array.isArray(rows)||rows.length>ids.length)throw Error('invalid links');
 return new Map(rows.filter(t=>ids.includes(t.id)&&safeRelatedUrl(t.url)).map(t=>[t.id,safeRelatedUrl(t.url)!]));
}
