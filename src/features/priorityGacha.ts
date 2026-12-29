import {catalogHasRefinements,catalogBudgetCeiling,catalogTimeUnrestricted} from './catalogConditions.ts';
import type { RegisteredTreasureCandidate } from './normalTreasureCandidates';
export const PRIORITY_USER_SOURCE_WEIGHT=.5;

type Facility = {type?:string;id?:number|string;tags?:Record<string,string|undefined>};
function facility(value:unknown):Facility {
 if(!value||typeof value!=='object')return {};
 const row=value as {spot?:Facility};return row.spot??value as Facility;
}
export const isOperatorCandidate=(value:unknown)=>Boolean(facility(value).tags?.['catalog:id']);
/** Exact identifiers only. Never names, coordinates or inferred proximity. */
export function facilityDrawKey(value:unknown):string|null {
 const row=facility(value),osm=row.tags?.['catalog:osm_id'];
 if(osm&&/^(node|way|relation):[1-9]\d*$/.test(osm))return 'osm:'+osm;
 if(['node','way','relation'].includes(row.type??'')&&row.id!==undefined)return 'osm:'+row.type+':'+row.id;
 if(row.tags?.['catalog:id'])return 'catalog:'+row.tags['catalog:id'];
 return row.type&&row.id!==undefined?row.type+':'+row.id:null;
}
function unique<T>(rows:T[],key:(row:T)=>string|null):T[]{
 const seen=new Set<string>();return rows.filter(row=>{const id=key(row);if(id===null)return true;if(seen.has(id))return false;seen.add(id);return true;});
}
export function priorityFacilityPools<T>(rows:T[]){
 const catalog=unique<T>(rows.filter(isOperatorCandidate),facilityDrawKey),keys=new Set(catalog.map(facilityDrawKey));
 return {catalog,osm:unique<T>(rows.filter(row=>!isOperatorCandidate(row)&&!keys.has(facilityDrawKey(row))),facilityDrawKey)};
}
export type PrioritySource='treasure'|'catalog'|'osm';
/** Tab memory only. This does not read/write authentication, EXP, history or localStorage. */
export class PriorityDrawHistory {
 private contexts=new Map<string,Map<PrioritySource,string>>();
 private context='';
 setContext(point:{latitude:number;longitude:number},choices:Record<string,unknown>){
  this.context=JSON.stringify([point.latitude.toFixed(3),point.longitude.toFixed(3),Object.entries(choices).sort(([a],[b])=>a.localeCompare(b))]);
  if(!this.contexts.has(this.context)){if(this.contexts.size>=32)this.contexts.delete(this.contexts.keys().next().value!);this.contexts.set(this.context,new Map());}
 }
 alternatives<T>(source:PrioritySource,rows:T[],key:(row:T)=>string|null){
  const previous=this.contexts.get(this.context)?.get(source);if(!previous||rows.length<2)return rows;
  const other=rows.filter(row=>key(row)!==previous);return other.length?other:rows;
 }
 remember(source:PrioritySource,key:string|null){if(key===null)return;if(!this.contexts.has(this.context))this.contexts.set(this.context,new Map());this.contexts.get(this.context)!.set(source,key);}
}
export const gachaDrawHistory=new PriorityDrawHistory();
const treasureKey=(row:RegisteredTreasureCandidate)=>row.treasure.id===undefined?null:'treasure:'+row.treasure.id;
function draw(random:()=>number){const n=random();if(!Number.isFinite(n)||n<0||n>=1)throw Error('抽選値を確認できませんでした。');return n;}
export const uniformDraw=<T>(rows:T[],random:()=>number)=>rows.length?rows[Math.floor(draw(random)*rows.length)]:null;

/** Source coin is independent of pool size and repetition suppression. */
export function selectPriorityGacha<T>(
 general:T[],registered:RegisteredTreasureCandidate[],random:()=>number,
 pickGeneral:(rows:T[])=>T|null,pickTreasure:(rows:RegisteredTreasureCandidate[])=>RegisteredTreasureCandidate|null,
 history?:PriorityDrawHistory,
):{source:'overpass';candidate:T}|RegisteredTreasureCandidate|null {
 const {catalog,osm}=priorityFacilityPools<T>(general),treasures=unique(registered,treasureKey);
 const source:PrioritySource|null=treasures.length&&catalog.length?(draw(random)<PRIORITY_USER_SOURCE_WEIGHT?'treasure':'catalog'):treasures.length?'treasure':catalog.length?'catalog':osm.length?'osm':null;
 if(!source)return null;
 if(source==='treasure'){
  const chosen=pickTreasure(history?.alternatives(source,treasures,treasureKey)??treasures);if(chosen)history?.remember(source,treasureKey(chosen));return chosen;
 }
 const pool=source==='catalog'?catalog:osm,chosen=pickGeneral(history?.alternatives<T>(source,pool,facilityDrawKey)??pool);
 if(chosen)history?.remember(source,facilityDrawKey(chosen));return chosen?{source:'overpass',candidate:chosen}:null;
}

export function hasEvidenceRefinement(choices:{budget?:string;time?:string}){
 return catalogHasRefinements(choices);
}

/** No audited purchase-price field exists in legacy OSM rows. Parse only unambiguous opening hours. */
export function matchesLegacyRefinements(tags:Record<string,string|undefined>|undefined,choices:{budget?:string;time?:string},now=new Date()){
 if(catalogBudgetCeiling(choices.budget)!==null)return false;
 if(catalogTimeUnrestricted(choices.time))return true;
 const minute=({'朝':540,'午前':600,'昼':720,'午後':840,'夕方':1020,'夜':1140} as Record<string,number>)[choices.time!];
 if(minute===undefined)return false;
 const text=tags?.opening_hours?.trim();if(text==='24/7')return true;if(!text)return false;
 const days=['Su','Mo','Tu','We','Th','Fr','Sa'],hours=new Map<number,[number,number][]>();
 for(const rule of text.split(';')){
  const match=/^\s*(?:(Mo|Tu|We|Th|Fr|Sa|Su)(?:-(Mo|Tu|We|Th|Fr|Sa|Su))?\s+)?(off|\d{2}:\d{2}-\d{2}:\d{2}(?:,\s*\d{2}:\d{2}-\d{2}:\d{2})*)\s*$/.exec(rule);if(!match)return false;
  const targets:number[]=[];if(!match[1])targets.push(0,1,2,3,4,5,6);else{const start=days.indexOf(match[1]),end=days.indexOf(match[2]??match[1]);for(let d=start;;d=(d+1)%7){targets.push(d);if(d===end)break;}}
  const intervals:[number,number][]=[];
  if(match[3]!=='off')for(const span of match[3].split(',')){const [start,end]=span.trim().split('-').map(v=>{const [h,m]=v.split(':').map(Number);return h<0||h>24||m<0||m>59||h===24&&m!==0?NaN:h*60+m;});if(!Number.isFinite(start)||!Number.isFinite(end)||start>=1440||start===end)return false;intervals.push([start,end]);}
  // Conflicting/exceptional rules need a richer verified parser; never guess.
  for(const d of targets){if(hours.has(d))return false;hours.set(d,intervals);}
 }
 const day=new Date(now.getTime()+9*3600000).getUTCDay();
 return (hours.get(day)??[]).some(([start,end])=>end>start?minute>=start&&minute<end:minute>=start)||(hours.get((day+6)%7)??[]).some(([start,end])=>end<start&&minute<end);
}
