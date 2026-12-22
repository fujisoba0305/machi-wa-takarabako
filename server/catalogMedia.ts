import {createHash} from 'node:crypto';
/** Separate media projection. Does not add candidates or change gacha weights. */
export const RESULT_PHOTO_PURPOSE='catalog-result-photo-v1';
export type FacilityKey={provider:'osm-node'|'osm-way'|'osm-relation'|'google-place'|'verified-facility';reference:string};
export type MediaBinding={catalogId:string;spotId:string;catalogFacility:FacilityKey;postedFacility:FacilityKey;verifiedAt:string;expiresAt:string;revoked:boolean};
export type UserPhoto={id:string;spotId:string;treasureId:number;ownerUid:string|null;receiptUids:string[];publication:'public'|'withdrawn'|'unchecked';mapConsent:boolean;held:boolean;photoKey:string;currentPhotoKey:string;grant:{uid:string;purpose:string;photoKey:string;accepted:boolean;revoked:boolean};expiresAt:string};
export type ShopPhoto={id:string;catalogId:string;photoKey:string;permission:{purpose:'catalog-result-photo-v1';evidence:string;grantedBy:string;verified:boolean;revoked:boolean;expiresAt:string};credit:string};
export type MediaSnapshot={catalogId:string;publicCatalog:boolean;binding:MediaBinding|null;userPhotos:UserPhoto[];shopPhotos:ShopPhoto[]};
export type ChosenMedia={id:string;catalogId:string;kind:'user'|'shop';photoKey:string;expiresAt:string;credit:string};
export type CatalogMediaRepository={snapshot(catalogId:string):Promise<MediaSnapshot|null>;readImage(media:ChosenMedia):Promise<{bytes:Uint8Array;type:'image/png'|'image/jpeg'}>};
const uuid=(s:unknown):s is string=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(s);
const future=(s:string,now:number)=>Number.isFinite(Date.parse(s))&&Date.parse(s)>now;
const key=(s:string)=>typeof s==='string'&&/^sha256:[a-f0-9]{64}$/.test(s);
function exactFacility(a:FacilityKey,b:FacilityKey){return !!a&&!!b&&['osm-node','osm-way','osm-relation','google-place','verified-facility'].includes(a.provider)&&a.provider===b.provider&&typeof a.reference==='string'&&a.reference.length>0&&a.reference.length<=200&&a.reference===b.reference;}
export function selectCatalogMedia(s:MediaSnapshot|null,now=Date.now()):ChosenMedia|null{
 if(!s||!uuid(s.catalogId)||s.publicCatalog!==true)return null;
 const b=s.binding,validBinding=b&&b.catalogId===s.catalogId&&uuid(b.spotId)&&b.revoked===false&&Number.isFinite(Date.parse(b.verifiedAt))&&Date.parse(b.verifiedAt)<=now&&future(b.expiresAt,now)&&exactFacility(b.catalogFacility,b.postedFacility);
 const users=(s.userPhotos??[]).filter(p=>validBinding&&uuid(p.id)&&p.spotId===b!.spotId&&Number.isSafeInteger(p.treasureId)&&p.treasureId>0&&uuid(p.ownerUid)&&p.receiptUids.length>0&&p.receiptUids.every(uid=>uid===p.ownerUid)&&p.publication==='public'&&p.mapConsent===true&&p.held===false&&key(p.photoKey)&&p.photoKey===p.currentPhotoKey&&future(p.expiresAt,now)&&p.grant?.uid===p.ownerUid&&p.grant.purpose===RESULT_PHOTO_PURPOSE&&p.grant.photoKey===p.photoKey&&p.grant.accepted===true&&p.grant.revoked===false).sort((a,b)=>a.id.localeCompare(b.id));
 if(users.length){const p=users[0];return {id:p.id,catalogId:s.catalogId,kind:'user',photoKey:p.photoKey,expiresAt:new Date(Math.min(Date.parse(p.expiresAt),Date.parse(b!.expiresAt))).toISOString(),credit:'利用者の公開写真（代表画像への掲載同意あり）'};}
 const shops=(s.shopPhotos??[]).filter(p=>uuid(p.id)&&p.catalogId===s.catalogId&&key(p.photoKey)&&p.permission?.purpose===RESULT_PHOTO_PURPOSE&&p.permission.verified===true&&p.permission.revoked===false&&!!p.permission.evidence?.trim()&&!!p.permission.grantedBy?.trim()&&future(p.permission.expiresAt,now)).sort((a,b)=>a.id.localeCompare(b.id));
 if(shops.length){const p=shops[0];return {id:p.id,catalogId:s.catalogId,kind:'shop',photoKey:p.photoKey,expiresAt:p.permission.expiresAt,credit:p.credit.slice(0,150)||'店舗から掲載許可を得た写真'};}return null;
}
/** Instagram and other embeds are not adopted until provider/privacy conditions are verified. */
export const OFFICIAL_EMBEDS_ADOPTED=false;
export async function catalogMediaEndpoint(method:string,query:Record<string,unknown>,enabled:boolean,repository?:CatalogMediaRepository){
 const reply=(status:number,body:unknown)=>({status,body,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
 if(method!=='GET')return reply(405,{code:'METHOD_NOT_ALLOWED'});if(!enabled)return reply(503,{code:'CATALOG_MEDIA_DISABLED'});
 if(!repository)return reply(503,{code:'CATALOG_MEDIA_NOT_CONFIGURED'});
 if(Object.keys(query).some(k=>!['action','catalogId','mediaId','exclude'].includes(k))||!uuid(query.catalogId)||!['representative-media','media-image'].includes(String(query.action))||query.action==='media-image'&&!uuid(query.mediaId)||query.action==='representative-media'&&query.mediaId!==undefined||query.exclude!==undefined&&(query.action!=='representative-media'||typeof query.exclude!=='string'||query.exclude.split(',').length>6||query.exclude.split(',').some(v=>!uuid(v))))return reply(400,{code:'INVALID_MEDIA_QUERY'});
 const choose=(s:MediaSnapshot|null)=>{if(!s)return null;const excluded=typeof query.exclude==='string'?query.exclude.split(','):[];const accept=(p:{id:string})=>query.action==='media-image'?p.id===query.mediaId:!excluded.includes(p.id);return selectCatalogMedia({...s,userPhotos:s.userPhotos.filter(accept),shopPhotos:s.shopPhotos.filter(accept)});};
 try{let media=choose(await repository.snapshot(query.catalogId));if(media?.catalogId!==query.catalogId)media=null;
 if(query.action==='representative-media')return reply(200,{media:media?{id:media.id,kind:media.kind,credit:media.credit,expiresAt:media.expiresAt,imagePath:'/api/catalog-spots?'+new URLSearchParams({action:'media-image',catalogId:media.catalogId,mediaId:media.id})}:null});
 if(!media||media.id!==query.mediaId)return reply(404,{code:'PHOTO_NOT_PUBLIC'});
 const image=await repository.readImage(media);if(image.bytes.byteLength>1048576)throw Error('IMAGE_SIZE_LIMIT');if(createHash('sha256').update(image.bytes).digest('hex')!==media.photoKey.slice(7))throw Error('PHOTO_CONTENT_CHANGED');
 // Recheck after I/O: withdrawal/hold/consent changes during loading must fail closed.
 const current=choose(await repository.snapshot(query.catalogId));if(!current||current.id!==media.id||current.photoKey!==media.photoKey||current.kind!==media.kind)return reply(404,{code:'PHOTO_NO_LONGER_PUBLIC'});
 if(image.bytes.byteLength>1048576||image.bytes.byteLength<24||!['image/png','image/jpeg'].includes(image.type))throw Error('INVALID_IMAGE');const b=image.bytes;
 if(image.type==='image/png'&&!(b[0]===137&&b[1]===80&&b[2]===78&&b[3]===71)||image.type==='image/jpeg'&&!(b[0]===255&&b[1]===216))throw Error('INVALID_IMAGE');
 return {status:200,body:image.bytes,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Type':image.type,'Referrer-Policy':'no-referrer'}};
 }catch{return reply(503,{code:'CATALOG_MEDIA_UNAVAILABLE'});}
}
