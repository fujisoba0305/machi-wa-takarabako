import {bathFromTags} from './bathing.js';
import {PostingError} from './onsitePosting.js';
import {postingCategoryGroups,postingCategoryParts} from './treasureCategories.js';
export const RESULT_PHOTO_VERSION='catalog-result-photo-v1' as const;
export type ResultPhotoConsent={accepted:true;version:typeof RESULT_PHOTO_VERSION};
export type CatalogPostingTarget={catalogId:string};
export const isCatalogId=(id:unknown):id is string=>typeof id==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id);
export function parseResultPhotoConsent(value:unknown):ResultPhotoConsent|undefined{if(value===undefined)return;if(!value||typeof value!=='object'||Object.keys(value).sort().join(',')!=='accepted,version'||(value as any).accepted!==true||(value as any).version!==RESULT_PHOTO_VERSION)throw new PostingError('POST_INVALID','代表写真への利用同意を確認してください。');return {accepted:true,version:RESULT_PHOTO_VERSION};}
export function parseCatalogPostingTarget(value:unknown):CatalogPostingTarget|undefined{if(value===undefined)return;if(!value||typeof value!=='object'||Object.keys(value).join(',')!=='catalogId'||!isCatalogId((value as any).catalogId))throw new PostingError('POST_INVALID','投稿先店舗を確認できません。');return {catalogId:(value as CatalogPostingTarget).catalogId.toLowerCase()};}
/** IDs only; names/coordinates are never used to associate stores. Server re-resolves this ID. */
export function arrivedCatalogTarget(adventure:any):CatalogPostingTarget|undefined{const spot=adventure?.result?.spot,id=spot?.tags?.['catalog:id'];const exactLinkedOsm=spot&&['node','way','relation'].includes(spot.type)&&Number.isSafeInteger(spot.id)&&spot.id>0&&spot.tags?.['catalog:osm_id']===spot.type+':'+spot.id;if(adventure?.rewardClaimed!==true||!adventure.arrival||adventure.target?.kind!=='normal'||spot?.type!=='catalog'&&!exactLinkedOsm||!isCatalogId(id))return;return {catalogId:id.toLowerCase()};}
/** Prefill only explicit destination metadata; the user may change the category. */
export function arrivedPostingCategory(adventure:any):string|undefined{
 if(adventure?.rewardClaimed!==true||!adventure.arrival)return;
 if(adventure.target?.kind==='treasure'){
  const value=adventure.result?.treasure?.category;
  return typeof value==='string'&&postingCategoryParts(value)?value:undefined;
 }
 if(!arrivedCatalogTarget(adventure))return;
 const bath=bathFromTags(adventure.result.spot.tags);if(bath)return ['スパ','サウナ'].includes(bath.facilityType)?'🎡 遊び・エンタメ｜スパ・サウナ':'🎡 遊び・エンタメ｜温泉・銭湯';
 const category=adventure.result.spot.tags?.['catalog:category'];
 const parent:Record<string,string>={'カフェ':'☕ カフェ','自然':'🌳 自然','写真':'📷 写真スポット','神社／お寺':'⛩️ 神社・お寺','グルメ':'🍜 グルメ','エンタメ':'🎡 遊び・エンタメ','その他':'💎 その他'};
 const value=parent[category];
 return postingCategoryGroups.some(g=>g.value===value)?value:undefined;
}
