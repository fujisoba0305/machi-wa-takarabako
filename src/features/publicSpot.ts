export type VerifiedPublicSpot={id:string;name:string;latitude:number;longitude:number};
export function parseVerifiedSpot(value:unknown):VerifiedPublicSpot|null{
 if(value===undefined||value===null)return null;
 const s=value as VerifiedPublicSpot;
 if(!s||typeof s.id!=='string'||!(/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(s.id))||typeof s.name!=='string'||!s.name.trim()||s.name.length>200||!Number.isFinite(s.latitude)||Math.abs(s.latitude)>90||!Number.isFinite(s.longitude)||Math.abs(s.longitude)>180)throw Error('施設の関連付けを確認できません。');
 return {id:s.id.toLowerCase(),name:s.name,latitude:s.latitude,longitude:s.longitude};
}
export function confirmedPostDate(value:unknown):string|null{return typeof value==='string'&&/^\d{4}-\d\d-\d\dT/.test(value)&&Number.isFinite(Date.parse(value))?new Date(value).toISOString():null;}
