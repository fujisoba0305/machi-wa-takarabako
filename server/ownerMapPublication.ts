import {parseOwnerPublicationState} from '../src/features/ownerMapPublication.js';
const uuid=(v:unknown)=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v);
const error=(status:number,code:string)=>({status,body:{code}});
/** Server-only: caller UID is never accepted. No treasure/photo writes. */
export async function ownerPublicationEndpoint(method:string,query:Record<string,unknown>,raw:unknown,authorization:string,env:Record<string,string|undefined>,request:typeof fetch=fetch){
 if(env.OWNER_MAP_PUBLICATION_ENABLED!=='on')return error(503,'OWNER_PUBLICATION_DISABLED');
 if(!['GET','POST'].includes(method))return error(405,'METHOD_NOT_ALLOWED');
 let input:Record<string,unknown>={},id:number;
 if(method==='GET'){
  if(Object.keys(query).sort().join(',')!=='action,treasureId'||query.action!=='publication'||typeof query.treasureId!=='string'||!/^\d+$/.test(query.treasureId))return error(400,'INVALID_PUBLICATION_REQUEST');
  id=Number(query.treasureId);
 }else{
  if(Object.keys(query).join(',')!=='action'||query.action!=='publication')return error(400,'INVALID_PUBLICATION_REQUEST');
  try{input=typeof raw==='string'?JSON.parse(raw):raw as Record<string,unknown>;}catch{return error(400,'INVALID_PUBLICATION_REQUEST');}
  if(!input||Object.keys(input).sort().join(',')!=='action,aiConsent,expectedRevision,mapConsent,operationId,treasureId'||!['publish','withdraw'].includes(String(input.action))||!uuid(input.operationId)||typeof input.expectedRevision!=='string'||!input.expectedRevision.length||input.expectedRevision.length>100||typeof input.mapConsent!=='boolean'||typeof input.aiConsent!=='boolean'||input.action==='publish'&&input.mapConsent!==true||input.action==='withdraw'&&(input.mapConsent||input.aiConsent))return error(400,'INVALID_PUBLICATION_REQUEST');
  id=input.treasureId as number;
 }
 if(!Number.isSafeInteger(id)||id<=0)return error(400,'INVALID_PUBLICATION_REQUEST');
 if(!/^Bearer [A-Za-z0-9._-]+$/.test(authorization))return error(401,'AUTH_REQUIRED');
 const base=env.SUPABASE_URL||env.VITE_SUPABASE_URL,key=env.SUPABASE_PUBLISHABLE_KEY||env.VITE_SUPABASE_PUBLISHABLE_KEY,secret=env.SUPABASE_SERVICE_ROLE_KEY;
 if(!base||!key||!secret)return error(503,'OWNER_PUBLICATION_NOT_CONFIGURED');
 try{
  const auth=await request(new URL('/auth/v1/user',base),{headers:{apikey:key,Authorization:authorization},signal:AbortSignal.timeout(10000)});
  if(!auth.ok)return error(auth.status===401||auth.status===403?401:503,'AUTH_REQUIRED');
  const user=await auth.json();
  if(!uuid(user?.id)||user.is_anonymous||!Array.isArray(user.identities)||!user.identities.some((i:{provider?:string})=>i.provider==='google'))return error(401,'AUTH_REQUIRED');
  const params=method==='GET'?{p_uid:user.id,p_treasure_id:id}:{p_uid:user.id,p_treasure_id:id,p_operation_id:input.operationId,p_action:input.action,p_expected_revision:input.expectedRevision,p_map_consent:input.mapConsent,p_ai_consent:input.aiConsent};
  const response=await request(new URL('/rest/v1/rpc/'+(method==='GET'?'owner_map_publication_status':'owner_map_publication_change'),base),{method:'POST',headers:{apikey:secret,Authorization:'Bearer '+secret,'Content-Type':'application/json'},body:JSON.stringify(params),signal:AbortSignal.timeout(12000),cache:'no-store'});
  const data=await response.json().catch(()=>null);
  if(!response.ok){const message=String(data?.message??'');if(message.includes('NOT_OWNED'))return error(404,'PUBLICATION_NOT_FOUND');if(/STALE_PUBLICATION|OPERATION_CONFLICT/.test(message))return error(409,'PUBLICATION_CHANGED');if(message.includes('PUBLICATION_HELD'))return error(409,'PUBLICATION_HELD');return error(503,'OWNER_PUBLICATION_UNAVAILABLE');}
  return {status:200,body:parseOwnerPublicationState(data)};
 }catch{return error(503,'OWNER_PUBLICATION_UNAVAILABLE');}
}
