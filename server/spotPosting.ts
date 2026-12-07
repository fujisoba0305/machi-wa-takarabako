import {createHash} from 'node:crypto';
import {parseSpotSelection,validateSpotPhotos} from '../src/features/spotPosting.js';
import type {PostingValue} from '../src/features/onsitePosting.js';
export function spotPostPayload(selection:unknown,value:PostingValue,mode:string,consent:unknown){const spot=parseSpotSelection(selection);validateSpotPhotos(spot,Number(!!value.image_url)+Number(!!value.additional_image_url));return {anchor:spot.kind==='existing'?spot.treasureId:null,...(spot.kind==='facility'?{facility:spot.facilityId}:{}),hash:createHash('sha256').update(JSON.stringify(value)+':'+mode+':'+JSON.stringify(consent??null)+':'+JSON.stringify(spot)).digest('hex')};}
export async function spotPostRead(query:Record<string,unknown>,authorization:string,env:Record<string,string|undefined>,request:typeof fetch=fetch){
 if(query.action==='spot-capabilities')return {status:200,body:{enabled:env.SPOT_PHOTO_POSTING_ENABLED==='on'}};
 if(env.SPOT_PHOTO_POSTING_ENABLED!=='on')return {status:503,body:{code:'SPOT_POST_DISABLED'}};
 const latitude=Number(query.latitude),longitude=Number(query.longitude);
 if(Object.keys(query).sort().join(',')!=='action,latitude,longitude'||typeof query.latitude!=='string'||typeof query.longitude!=='string'||!query.latitude||!query.longitude||!Number.isFinite(latitude)||Math.abs(latitude)>90||!Number.isFinite(longitude)||Math.abs(longitude)>180)return {status:400,body:{code:'POST_INVALID'}};
 if(!/^Bearer [A-Za-z0-9._-]+$/.test(authorization))return {status:401,body:{code:'POST_AUTH'}};
 const base=env.SUPABASE_URL||env.VITE_SUPABASE_URL,key=env.SUPABASE_PUBLISHABLE_KEY||env.VITE_SUPABASE_PUBLISHABLE_KEY,secret=env.SUPABASE_SERVICE_ROLE_KEY;if(!base||!key||!secret)return {status:503,body:{code:'SPOT_POST_DISABLED'}};
 try{const signal=AbortSignal.timeout(10000),auth=await request(new URL('/auth/v1/user',base),{headers:{apikey:key,Authorization:authorization},signal});if(!auth.ok)return {status:401,body:{code:'POST_AUTH'}};const user=await auth.json();if(!user.id||user.is_anonymous||!user.identities?.some((i:any)=>i.provider==='google'))return {status:401,body:{code:'POST_AUTH'}};
 const r=await request(new URL('/rest/v1/rpc/spot_post_candidates',base),{method:'POST',headers:{apikey:secret,Authorization:'Bearer '+secret,'Content-Type':'application/json'},body:JSON.stringify({p_uid:user.id,p_latitude:latitude,p_longitude:longitude}),signal});if(!r.ok)return {status:503,body:{code:'POST_NETWORK'}};const data=await r.json();return {status:200,body:{items:data}};}catch{return {status:503,body:{code:'POST_NETWORK'}};}
}
