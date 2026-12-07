import {PostingError} from './onsitePosting.js';
export type SpotSelection={kind:'new'}|{kind:'existing';treasureId:number}|{kind:'facility';facilityId:string};
export type SpotOption={id:number|string;facilityId?:string;name:string;latitude:number;longitude:number;distanceMeters:number;canPost:boolean;maxPhotos:1|2};
const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v);
export function optionSelection(option:SpotOption):SpotSelection{return option.facilityId?{kind:'facility',facilityId:option.facilityId}:{kind:'existing',treasureId:Number(option.id)};}
export function parseSpotSelection(v:unknown):SpotSelection{
 if(!v||typeof v!=='object')throw new PostingError('POST_INVALID','投稿先を選択してください。');
 const x=v as Record<string,unknown>;
 if(x.kind==='new'&&Object.keys(x).length===1)return {kind:'new'};
 if(x.kind==='existing'&&Object.keys(x).sort().join(',')==='kind,treasureId'&&Number.isSafeInteger(x.treasureId)&&Number(x.treasureId)>0)return {kind:'existing',treasureId:Number(x.treasureId)};
 if(x.kind==='facility'&&Object.keys(x).sort().join(',')==='facilityId,kind'&&uuid(x.facilityId))return {kind:'facility',facilityId:x.facilityId.toLowerCase()};
 throw new PostingError('POST_INVALID','投稿先を確認できません。');
}
export function validateSpotPhotos(selection:SpotSelection,count:number){if(!Number.isInteger(count)||count<1||count>(selection.kind==='existing'?1:2))throw new PostingError('SPOT_PHOTO_LIMIT',selection.kind!=='existing'?'写真を1〜2枚選んでください。':'この場所への追加写真はベストショット1枚です。');}
export function parseSpotOptions(value:unknown):SpotOption[]{
 if(!Array.isArray(value)||value.length>100)throw Error('近くの投稿先を確認できません。');
 return value.map((r:any)=>{const facility=uuid(r?.facilityId)&&r.id===r.facilityId;if(!r||!(facility||Number.isSafeInteger(r.id)&&r.id>0)||typeof r.name!=='string'||r.name.length>200||!Number.isFinite(r.latitude)||Math.abs(r.latitude)>90||!Number.isFinite(r.longitude)||Math.abs(r.longitude)>180||!Number.isFinite(r.distanceMeters)||r.distanceMeters<0||r.distanceMeters>1000||typeof r.canPost!=='boolean'||![1,2].includes(r.maxPhotos)||!facility&&r.maxPhotos!==1)throw Error('近くの投稿先を確認できません。');return {id:r.id,...(facility?{facilityId:r.facilityId}:{}),name:r.name,latitude:r.latitude,longitude:r.longitude,distanceMeters:r.distanceMeters,canPost:r.canPost,maxPhotos:r.maxPhotos};});
}
