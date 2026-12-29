export const BATH_MOOD='お風呂で癒やされたい';
export const bathTypes=['温泉','銭湯','スーパー銭湯','スパ','サウナ'] as const;
export type BathType=typeof bathTypes[number];
export const BATH_PHOTO_WARNING='浴室・更衣室・サウナ室など撮影禁止区域では撮影しないでください。施設のルールを守り、許可された場所でも他の利用者が写らないようにしてください。';
export type BathEvidence={url:string;checkedAt:string;kind:'official'|'municipal'|'association'|'open-data'|'published-source'};
export type BathDetails={closedDaysVerified?:boolean;closedDaysEvidence?:BathEvidence|null;facilityType:BathType;springQuality:string|null;equipment:string[];dayUse:'confirmed'|'lodging_only'|'unknown';dayUseEvidence:BathEvidence|null;hoursVerified:boolean;hoursEvidence:BathEvidence|null;fee:{quotedAdult?:number;quoteEvidence?:BathEvidence|null;quoteNote?:string|null;verified:boolean;regularAdult:number|null;weekendAdult:number|null;saunaExtra:number|null;saunaIncluded:boolean|null;freeConfirmed:boolean;evidence:BathEvidence|null;rawMin:number|null;rawMax:number|null;note:string|null}};
function evidence(v:any):BathEvidence|null{if(v==null)return null;const u=new URL(v.url);if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.href.length>2048||!['official','municipal','association','open-data','published-source'].includes(v.kind)||!Number.isFinite(Date.parse(v.checkedAt)))throw Error('入浴施設の確認記録が不正です');return {url:u.href,checkedAt:v.checkedAt,kind:v.kind};}
export function parseBathDetails(v:any):BathDetails|undefined{
 if(v===undefined)return;if(!v||!bathTypes.includes(v.facilityType)||!['confirmed','lodging_only','unknown'].includes(v.dayUse)||!Array.isArray(v.equipment)||v.equipment.length>100||v.equipment.some((s:any)=>typeof s!=='string'||s.length>200)||v.springQuality!==null&&(typeof v.springQuality!=='string'||v.springQuality.length>2000)||!v.fee)throw Error('入浴施設情報が不正です');
 const f=v.fee,n=(x:any)=>x===null?null:typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=100000?x:(()=>{throw Error('入浴料金が不正です');})();
 const result:BathDetails={...(v.closedDaysVerified!==undefined?{closedDaysVerified:v.closedDaysVerified===true,closedDaysEvidence:evidence(v.closedDaysEvidence)}:{}),facilityType:v.facilityType,springQuality:v.springQuality,equipment:[...v.equipment],dayUse:v.dayUse,dayUseEvidence:evidence(v.dayUseEvidence),hoursVerified:v.hoursVerified===true,hoursEvidence:evidence(v.hoursEvidence),fee:{...(f.quotedAdult!==undefined?{quotedAdult:typeof f.quotedAdult==='number'?n(f.quotedAdult)!:(()=>{throw Error('案内料金が不正です')})(),quoteEvidence:evidence(f.quoteEvidence),quoteNote:typeof f.quoteNote==='string'?f.quoteNote.slice(0,1000):null}:{}),verified:f.verified===true,regularAdult:n(f.regularAdult),weekendAdult:n(f.weekendAdult),saunaExtra:n(f.saunaExtra),saunaIncluded:typeof f.saunaIncluded==='boolean'?f.saunaIncluded:null,freeConfirmed:f.freeConfirmed===true,evidence:evidence(f.evidence),rawMin:n(f.rawMin),rawMax:n(f.rawMax),note:typeof f.note==='string'?f.note.slice(0,1000):null}};
 if(result.closedDaysVerified&&!result.closedDaysEvidence||result.fee.quotedAdult!==undefined&&!result.fee.quoteEvidence)throw Error('確認済み案内の根拠がありません');
 if(result.dayUse==='confirmed'&&!result.dayUseEvidence||result.hoursVerified&&!result.hoursEvidence||result.fee.verified&&!result.fee.evidence||result.fee.freeConfirmed&&(!result.fee.verified||result.fee.regularAdult!==0||result.fee.weekendAdult!==0))throw Error('入浴施設の確認根拠がありません');return result;
}
export function bathPublishIssues(b:BathDetails|undefined){return !b?[]:b.dayUse==='lodging_only'?['宿泊者専用']:b.dayUse!=='confirmed'||!b.dayUseEvidence?['日帰り利用未確認']:[];}
/** Worst-case confirmed admission, so unknown weekends/holiday prices never pass a budget. */
export function bathBudgetCost(b:BathDetails):number|null{const f=b.fee;if(!f.verified||!f.evidence||f.regularAdult===null||f.weekendAdult===null||b.facilityType==='サウナ'&&f.saunaIncluded!==true)return null;const price=Math.max(f.regularAdult,f.weekendAdult);return price===0&&!f.freeConfirmed?null:price;}
export function bathFromTags(tags?:Record<string,string|undefined>):BathDetails|undefined{try{return tags?.['catalog:bath']?parseBathDetails(JSON.parse(tags['catalog:bath'])):undefined;}catch{return;}}
export function isBathDestination(result:any){return result?.choices?.mood===BATH_MOOD||!!bathFromTags(result?.spot?.tags)||['🎡 遊び・エンタメ｜温泉・銭湯','🎡 遊び・エンタメ｜スパ・サウナ'].includes(result?.treasure?.category);}
export function matchesBathOsm(tags:Record<string,string|undefined>|undefined,genre='おまかせ'){
 if(!tags||tags.access==='private'||tags.access==='no'||['hotel','motel','hostel','guest_house','chalet'].includes(tags.tourism??''))return false;
 const type=tags.leisure==='sauna'?'サウナ':tags.leisure==='spa'?'スパ':({'hot_spring':'温泉',onsen:'温泉',sento:'銭湯',super_sento:'スーパー銭湯',spa:'スパ'} as Record<string,string>)[tags['bath:type']??''];
 if(tags.amenity!=='public_bath'&&tags.leisure!=='sauna'&&tags.leisure!=='spa')return false;
 return !genre||genre==='おまかせ'||type===genre;
}
