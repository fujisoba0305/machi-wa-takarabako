import {parseVerifiedSpot,confirmedPostDate} from '../src/features/publicSpot.js';
import {calculateDistance} from '../src/features/distance.js';
export type MapQuery={latitude:number;longitude:number;radiusKm:1|3|5|10;id?:number;spotId?:string};
export type MapRepository={published(query:MapQuery):Promise<unknown[]>};
export type MapResponse={status:number;body:unknown};
export function mapQuery(query:Record<string,unknown>):MapQuery{
 if(Object.keys(query).some(k=>!['latitude','longitude','radiusKm','id','spotId'].includes(k)))throw Error('invalid');
 const num=(key:string)=>{const v=query[key];if(typeof v!=='string'||!v.trim()||!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(v))throw Error('invalid');return Number(v);};
 const latitude=num('latitude'),longitude=num('longitude'),radiusKm=num('radiusKm');
 if(!Number.isFinite(latitude)||Math.abs(latitude)>90||!Number.isFinite(longitude)||Math.abs(longitude)>180||![1,3,5,10].includes(radiusKm))throw Error('invalid');
 const id=query.id===undefined?undefined:num('id');if(id!==undefined&&(!Number.isSafeInteger(id)||id<=0))throw Error('invalid');
 const spotId=query.spotId;if(spotId!==undefined&&(typeof spotId!=='string'||!(/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(spotId))||id!==undefined))throw Error('invalid');
 return {latitude,longitude,...(spotId?{spotId:spotId as string}:{}),radiusKm:radiusKm as MapQuery['radiusKm'],...(id===undefined?{}:{id})};
}
function image(value:unknown){return typeof value==='string'&&/^https?:\/\//.test(value)?value:null;}
export async function publicTreasureMap(method:string,query:Record<string,unknown>,repository:MapRepository,enabled=false):Promise<MapResponse>{
 if(!enabled)return {status:503,body:{code:'MAP_DISABLED'}};
 if(method!=='GET')return {status:405,body:{code:'METHOD_NOT_ALLOWED'}};
 let q:MapQuery;try{q=mapQuery(query);}catch{return {status:400,body:{code:'INVALID_MAP_QUERY'}};}
 try{const rows=await repository.published(q);if(!Array.isArray(rows)||rows.length>500)throw Error('invalid result');const seen=new Set<number>();const items=[];
 for(const value of rows){const r=value as any,t=r?.treasure;if(r?.status!=='public'||!t||r.treasure_id!==t.id||!Number.isSafeInteger(t.id)||t.id<=0||seen.has(t.id)||q.id!==undefined&&q.id!==t.id||typeof t.name!=='string'||(t.comment!==null&&typeof t.comment!=='string')||typeof t.category!=='string'||!Number.isFinite(t.latitude)||Math.abs(t.latitude)>90||!Number.isFinite(t.longitude)||Math.abs(t.longitude)>180)continue;
 const spot=parseVerifiedSpot(t.spot);if(q.spotId&&spot?.id!==q.spotId)continue;if(spot&&(spot.latitude!==t.latitude||spot.longitude!==t.longitude))throw Error('invalid facility coordinates');
 if(calculateDistance(q.latitude,q.longitude,t.latitude,t.longitude)>q.radiusKm)continue;seen.add(t.id);items.push({id:t.id,status:'public',...(spot?{spot}:{}),...(confirmedPostDate(t.created_at)?{created_at:confirmedPostDate(t.created_at)!}:{}),name:t.name,comment:t.comment??'',category:t.category,latitude:t.latitude,longitude:t.longitude,image_url:image(t.image_url),additional_image_url:image(t.additional_image_url)});}
 return {status:200,body:{items:items.sort((a,b)=>a.id-b.id)}};
 }catch{return {status:503,body:{code:'MAP_UNAVAILABLE'}};}
}
/** Server-only, GET-only projection. Credentials must never be supplied by the browser. */
export function restMapRepository(baseUrl:string,serverKey:string,request:typeof fetch=fetch):MapRepository{return {async published(q){
 const base=new URL(baseUrl);if(base.username||base.password||base.search||base.hash||!(base.protocol==='https:'||base.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(base.hostname))||!serverKey.trim())throw Error('invalid server configuration');const endpoint=new URL('/rest/v1/treasure_map_publications',base);endpoint.searchParams.set('select','treasure_id,status,treasure:treasures!inner(id,name,comment,category,image_url,additional_image_url,latitude,longitude,created_at)');endpoint.searchParams.set('status','eq.public');endpoint.searchParams.set('order','treasure_id.asc');endpoint.searchParams.set('limit','501');if(q.id)endpoint.searchParams.set('treasure_id','eq.'+q.id);
 const latDelta=q.radiusKm/110;endpoint.searchParams.set('treasure.latitude','gte.'+Math.max(-90,q.latitude-latDelta));endpoint.searchParams.append('treasure.latitude','lte.'+Math.min(90,q.latitude+latDelta));
 const response=await request(endpoint,{method:'GET',headers:{apikey:serverKey,Authorization:'Bearer '+serverKey},signal:AbortSignal.timeout(10000),cache:'no-store'});if(!response.ok)throw Error('unavailable');return response.json();
 }};}

/** Missing configuration fails closed, without querying treasures directly. */
export async function configuredPublicTreasureMap(method:string,query:Record<string,unknown>,config:{url?:string;key?:string},request:typeof fetch=fetch):Promise<MapResponse>{
 if(method!=='GET')return {status:405,body:{code:'METHOD_NOT_ALLOWED'}};
 if(!config.url||!config.key)return {status:503,body:{code:'MAP_NOT_CONFIGURED'}};
 return publicTreasureMap(method,query,restMapRepository(config.url,config.key,request),true);
}
