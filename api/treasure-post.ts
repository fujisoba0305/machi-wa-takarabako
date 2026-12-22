import {ownerResultPhotosEndpoint} from '../server/ownerResultPhotos.js';
import {resultPhotoContext,ownedPhotoDigests,bindResultPhotoHash} from '../server/resultPhotoPosting.js';
import {normalizeRelatedUrl} from '../src/features/relatedUrl.js';
import {spotPostPayload,spotPostRead} from '../server/spotPosting.js';
import {treasureCapabilitiesResponse,treasureReleaseCapabilities} from '../server/treasureRelease.js';
import type {VercelRequest,VercelResponse} from '@vercel/node';
import {createHash,randomBytes} from 'node:crypto';
import {parseMapPublicationConsent,canonicalPostingValue,validatePostingFix,PostingError,type PostingValue,type PostingFix} from '../src/features/onsitePosting.js';
const digest=(v:string)=>createHash('sha256').update(v).digest('hex');
const messages:Record<string,string>={POST_DISABLED:'現地限定投稿は準備中です。入力は残っています。',POST_AUTH:'Googleログインを確認して再試行してください。',POST_EXPIRED:'位置確認の期限が切れました。GPSを再取得してください。',POST_CONFLICT:'前の投稿の保存結果を確認してください。内容を変更せず再試行してください。',POST_INVALID:'投稿内容または写真の所有者を確認できません。入力は残っています。',SPOT_ALREADY_POSTED:'このアカウントはこの場所に投稿済みです。',SPOT_NOT_PUBLIC:'この場所は現在追加投稿できません。',SPOT_PHOTO_LIMIT:'この場所への写真枚数を確認してください。',POST_NETWORK:'保存結果を確認できません。同じ内容で再確認してください。'};
export async function handleTreasurePost(req:VercelRequest,res:VercelResponse,env:Record<string,string|undefined>,request:typeof fetch=fetch){
 res.setHeader('Cache-Control','no-store');
 const fail=(status:number,code:string)=>res.status(status).json({code,message:messages[code]??'投稿を確認できません。GPSを再取得してください。'});
 if(req.method==='GET'&&req.query?.action==='catalog-post-info'){const r=await ownerResultPhotosEndpoint('GET',req.query,null,String(req.headers.authorization||''),env,request);return res.status(r.status).json(r.body);}
 if(req.method==='GET'&&['spot-capabilities','spot-options'].includes(String(req.query?.action))){const r=await spotPostRead(req.query,String(req.headers.authorization||''),env,request);return res.status(r.status).json(r.body);}
 if(req.method==='GET'&&req.query?.action==='capabilities'){const result=treasureCapabilitiesResponse(req.query,env);return res.status(result.status).json(result.body);}
 if(req.method!=='POST')return fail(405,'POST_INVALID');
 if(env.ONSITE_POSTING_ENABLED!=='on')return fail(503,'POST_DISABLED');
 const url=env.SUPABASE_URL||env.VITE_SUPABASE_URL,key=env.SUPABASE_PUBLISHABLE_KEY||env.VITE_SUPABASE_PUBLISHABLE_KEY,secret=env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key||!secret)return fail(503,'POST_DISABLED');
 const authorization=/^Bearer ([A-Za-z0-9._-]+)$/.exec(String(req.headers.authorization||''));if(!authorization)return fail(401,'POST_AUTH');
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),10000);
 try{
  const body=(typeof req.body==='string'?JSON.parse(req.body):req.body) as {action:string;requestId:string;mode:string;value:PostingValue;fix:PostingFix;token?:string;mapConsent?:unknown;spot?:unknown;relatedUrl?:unknown;catalogTarget?:unknown;resultPhotoConsent?:unknown};
  if(!body||JSON.stringify(body).length>16384||!['prepare','commit'].includes(body.action)||!['daily','adventure'].includes(body.mode)||!/^[-a-f0-9]{36}$/i.test(body.requestId))return fail(400,'POST_INVALID');
  let relatedUrl:string|null;try{relatedUrl=normalizeRelatedUrl(body.relatedUrl);}catch{return fail(422,'POST_INVALID');}if(relatedUrl&&env.RELATED_URL_ENABLED!=='on')return fail(503,'POST_DISABLED');
  let photoContext:ReturnType<typeof resultPhotoContext>;try{photoContext=resultPhotoContext(body);}catch{return fail(400,'POST_INVALID');}if(photoContext.target&&(env.OPERATOR_CATALOG_MEDIA_ENABLED!=='on'||env.SPOT_PHOTO_POSTING_ENABLED!=='on'))return fail(503,'POST_DISABLED');
  const consent=parseMapPublicationConsent(body.mapConsent);if(consent&&!treasureReleaseCapabilities(env).automaticPublication)return fail(503,'POST_DISABLED');
  if(body.spot!==undefined&&env.SPOT_PHOTO_POSTING_ENABLED!=='on')return fail(503,'POST_DISABLED');
  const value=canonicalPostingValue(body.value);const spot=body.spot===undefined?null:spotPostPayload(body.spot,value,body.mode,consent);if(value.category.includes('｜')&&!treasureReleaseCapabilities(env).categoryHierarchy)return fail(503,'POST_DISABLED');validatePostingFix(body.fix,value);
  const auth=await request(new URL('/auth/v1/user',url),{headers:{apikey:key,Authorization:'Bearer '+authorization[1]},signal:controller.signal});
  if(!auth.ok)return fail(auth.status===401||auth.status===403?401:503,auth.status===401||auth.status===403?'POST_AUTH':'POST_NETWORK');
  const user=await auth.json();if(!user.id||user.is_anonymous||!Array.isArray(user.identities)||!user.identities.some((i:{provider?:string})=>i.provider==='google'))return fail(401,'POST_AUTH');
  const token=body.action==='prepare'?randomBytes(32).toString('hex'):body.token;
  if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))return fail(400,'POST_INVALID');
  let response:Response;
  if(photoContext.target){
   if(body.spot!==undefined&&JSON.stringify(body.spot)!==JSON.stringify({kind:'new'}))return fail(400,'POST_INVALID');
   const digests=photoContext.consent?await ownedPhotoDigests(value,user.id,url,request):{};
   const oldHash=relatedUrl?digest((spot?.hash??digest(JSON.stringify(value)+':'+body.mode+(consent?':'+JSON.stringify(consent):'')))+':related-url:'+relatedUrl):spot?.hash??digest(JSON.stringify(value)+':'+body.mode+(consent?':'+JSON.stringify(consent):''));
   response=await request(new URL('/rest/v1/rpc/catalog_post_save',url),{method:'POST',headers:{apikey:secret,Authorization:'Bearer '+secret,'Content-Type':'application/json'},body:JSON.stringify({p_uid:user.id,p_request:body.requestId,p_hash:bindResultPhotoHash(oldHash,photoContext.target,photoContext.consent,digests),p_token:digest(token),p_value:value,p_fix:body.fix,p_mode:body.mode,p_catalog:photoContext.target.catalogId,p_consent_version:consent?.version??null,p_commit:body.action==='commit',p_url:relatedUrl,p_result_consent:!!photoContext.consent,p_purpose:photoContext.consent?.version??null,p_digests:digests}),signal:controller.signal});
  }else{
  response=await request(new URL('/rest/v1/rpc/'+(relatedUrl?'onsite_post_with_link':spot?'spot_post_save':'onsite_post_'+(consent?'map_':'')+body.action),url),{method:'POST',headers:{apikey:secret,Authorization:'Bearer '+secret,'Content-Type':'application/json'},body:JSON.stringify({p_uid:user.id,p_request:body.requestId,p_hash:relatedUrl?digest((spot?.hash??digest(JSON.stringify(value)+':'+body.mode+(consent?':'+JSON.stringify(consent):'')))+':related-url:'+relatedUrl):spot?.hash??digest(JSON.stringify(value)+':'+body.mode+(consent?':'+JSON.stringify(consent):'')),p_token:digest(token),p_value:value,p_fix:body.fix,p_mode:body.mode,...(relatedUrl?{p_url:relatedUrl,p_spot:!!spot,p_anchor:spot?.anchor??null,p_facility:spot?.facility??null,p_commit:body.action==='commit',p_consent_version:consent?.version??null}:{}),...(spot?{p_anchor:spot.anchor,p_consent_version:consent?.version??null,p_commit:body.action==='commit',...(spot.facility?{p_facility:spot.facility}:{})}:consent?{p_consent_version:consent.version}:{})}),signal:controller.signal});
  }
  const result=await response.json();
  if(!response.ok){const code=response.status>=400&&response.status<500&&typeof result.message==='string'&&/^(POST_(EXPIRED|CONFLICT|INVALID)|SPOT_(PHOTO_LIMIT|NOT_PUBLIC|ALREADY_POSTED))$/.test(result.message)?result.message:'POST_NETWORK';if(code==='POST_INVALID'||code==='POST_EXPIRED')validatePostingFix(body.fix,value);return fail(code==='POST_NETWORK'?503:409,code);}
  if(result?.id)return res.status(200).json({id:result.id});
  if(body.action==='prepare')return res.status(200).json({token,expiresIn:60});
  return fail(503,'POST_NETWORK');
 }catch(e){if(e instanceof Error&&e.message==='POST_INVALID')return fail(422,'POST_INVALID');if(e instanceof PostingError)return res.status(422).json({code:e.code,message:e.message});return fail(503,'POST_NETWORK');}
 finally{clearTimeout(timeout);}
}

export default async function handler(req:VercelRequest,res:VercelResponse){return handleTreasurePost(req,res,process.env);}
