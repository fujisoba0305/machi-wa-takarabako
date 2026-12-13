import {safeRelatedUrl} from '../features/relatedUrl';
import type {Treasure} from './treasures';
import {parseVerifiedSpot,confirmedPostDate,type VerifiedPublicSpot} from '../features/publicSpot';
export type PublicMapTreasure=Treasure & {id:number;spot?:VerifiedPublicSpot;created_at?:string};
export type PublicMapLoader=(signal:AbortSignal)=>Promise<PublicMapTreasure[]>;
/** The future public API returns only approved map fields. Never use owner-only responses here. */
export function parsePublicMapTreasures(rows:unknown):PublicMapTreasure[]{
 if(!Array.isArray(rows))throw Error('公開宝物を読み込めませんでした。');
 return rows.filter(r=>r&&r.status==='public'&&Number.isSafeInteger(r.id)&&r.id>0&&typeof r.name==='string'&&typeof r.comment==='string'&&typeof r.category==='string'&&Number.isFinite(r.latitude)&&Math.abs(r.latitude)<=90&&Number.isFinite(r.longitude)&&Math.abs(r.longitude)<=180).map(r=>({id:r.id,...(safeRelatedUrl(r.related_url)?{related_url:safeRelatedUrl(r.related_url)!}:{}),name:r.name,comment:r.comment,category:r.category,latitude:r.latitude,longitude:r.longitude,...(parseVerifiedSpot(r.spot)?{spot:parseVerifiedSpot(r.spot)!}:{}),...(confirmedPostDate(r.created_at)?{created_at:confirmedPostDate(r.created_at)!}:{}),image_url:typeof r.image_url==='string'&&/^https?:\/\//.test(r.image_url)?r.image_url:null,additional_image_url:typeof r.additional_image_url==='string'&&/^https?:\/\//.test(r.additional_image_url)?r.additional_image_url:null}));
}

export type PublicMapQuery={latitude:number;longitude:number;radiusKm:number};
export type PublicMapConnection={spotDetail?(id:string,query:PublicMapQuery,signal:AbortSignal):Promise<PublicMapTreasure[]>;list(query:PublicMapQuery,signal:AbortSignal):Promise<PublicMapTreasure[]>;detail(id:number,query:PublicMapQuery,signal:AbortSignal):Promise<PublicMapTreasure|null>};
export function publicMapConnection(request:typeof fetch=fetch,endpoint='/api/public-treasure-map'):PublicMapConnection{
 async function read(query:PublicMapQuery,signal:AbortSignal,id?:number,spotId?:string){const params=new URLSearchParams({latitude:String(query.latitude),longitude:String(query.longitude),radiusKm:String(query.radiusKm),...(id?{id:String(id)}:{}),...(spotId?{spotId}:{})});const response=await request(endpoint+'?'+params,{method:'GET',signal,cache:'no-store',credentials:'omit'});if(!response.ok){if(response.status===503){const failure=await response.json().catch(()=>null);if(failure?.code==='MAP_NOT_CONFIGURED')throw Error('MAP_NOT_CONFIGURED');}throw Error('公開宝物を読み込めませんでした。');}const data=await response.json();if(!Array.isArray(data.items))throw Error('公開宝物の応答を確認できません。');const rows=parsePublicMapTreasures(data.items);if(rows.length!==data.items.length||id!==undefined&&rows.some(t=>t.id!==id)||spotId!==undefined&&rows.some(t=>t.spot?.id!==spotId))throw Error('公開宝物の応答を確認できません。');return rows;}
 return {list:read,spotDetail:(id,query,signal)=>read(query,signal,undefined,id),async detail(id,query,signal){const rows=await read(query,signal,id);if(rows.length>1)throw Error('不正な詳細応答');return rows[0]??null;}};
}
