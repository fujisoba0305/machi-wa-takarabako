import {BATH_MOOD} from './bathing.ts';
// Display categories are independent of OSM search moods. Never rewrite legacy rows.
export const collectionCategories = [
 {label:'自然・絶景',value:'🌿 自然・絶景',icon:'🌿',legacy:['🌳 自然','📷 写真スポット'],moods:['自然','写真','ストレス解消']},
 {label:'グルメ',value:'🍜 グルメ',icon:'🍜',legacy:['☕ カフェ'],moods:['グルメ']},
 {label:'歴史・文化',value:'🏯 歴史・文化',icon:'🏯',legacy:['⛩️ 神社・お寺'],moods:[]},
 {label:'温泉・癒やし',value:'♨️ 温泉・癒やし',icon:'♨️',legacy:[],moods:[]},
 {label:'遊び・エンタメ',value:'🎡 遊び・エンタメ',icon:'🎡',legacy:[],moods:[]},
 {label:'買い物・発見',value:'🛍️ 買い物・発見',icon:'🛍️',legacy:['🏪 お店'],moods:[]},
 {label:'運動・リフレッシュ',value:'🏃 運動・リフレッシュ',icon:'🏃',legacy:[],moods:[]},
 {label:'アート・学び',value:'🎨 アート・学び',icon:'🎨',legacy:[],moods:[]},
 {label:'街の珍スポット',value:'🔎 街の珍スポット',icon:'🔎',legacy:[],moods:[]},
 {label:'その他の宝物',value:'💎 その他の宝物',icon:'💎',legacy:['💎 その他'],moods:[]},
] as const;
export const legacyTreasureCategories=['☕ カフェ','🍜 グルメ','⛩️ 神社・お寺','🌳 自然','📷 写真スポット','🏪 お店','💎 その他'] as const;

// Gacha moods describe an intention; posting categories describe a place.
export const gachaMoodOptions=['カフェ','自然','写真','ストレス解消','デート','神社・お寺','グルメ','イベント',BATH_MOOD,'おまかせ'];
export const gachaFoodGenres=['おまかせ','和食','イタリアン','中華','韓国料理','ラーメン','カレー','スイーツ'];
export const postingCategoryGroups=[
 {value:'☕ カフェ',label:'☕ カフェ',children:['喫茶店','スイーツ','その他'],moods:['カフェ','グルメ']},
 {value:'🌳 自然',label:'🌳 自然',children:['公園','山','海・川','その他'],moods:['自然','ストレス解消']},
 {value:'📷 写真スポット',label:'📷 写真',children:['夜景','街並み','その他'],moods:['写真']},
 {value:'⛩️ 神社・お寺',label:'⛩️ 神社・お寺',children:['神社','お寺','その他'],moods:['神社・お寺']},
 {value:'🍜 グルメ',label:'🍜 グルメ',children:[...gachaFoodGenres.filter(v=>v!=='おまかせ'),'その他'],moods:['グルメ']},
 {value:'🎡 遊び・エンタメ',label:'🎡 エンタメ',children:['温泉・銭湯','スパ・サウナ','映画館','ボウリング','カラオケ','ゲームセンター','美術館・博物館','遊園地・レジャー','その他'],moods:['デート']},
 {value:'💎 その他',label:'💎 その他',children:['お店・買い物','街の発見','その他'],moods:[]},
];
export const CATEGORY_SEPARATOR='｜';
export const registrationCategories:string[]=[...new Set([...collectionCategories.map(c=>c.value),...legacyTreasureCategories,...postingCategoryGroups.flatMap(g=>[g.value,...g.children.map(child=>g.value+CATEGORY_SEPARATOR+child)])])];
export function postingCategoryParts(value:string):{parent:string;child:string}|null{
 const parts=value.split(CATEGORY_SEPARATOR);if(parts.length===1)return registrationCategories.includes(value)?{parent:value,child:''}:null;
 if(parts.length!==2)return null;const g=postingCategoryGroups.find(g=>g.value===parts[0]);return g?.children.includes(parts[1])?{parent:g.value,child:parts[1]}:null;
}
export function makePostingCategory(parent:string,child=''){const value=child?parent+CATEGORY_SEPARATOR+child:parent;if(!postingCategoryParts(value))throw Error('Invalid posting category');return value;}
export function collectionCategory(value:string){const parent=postingCategoryParts(value)?.parent??value;return collectionCategories.find(c=>c.value===parent||(c.legacy as readonly string[]).includes(parent));}
export function categoryMatchesFilter(value:string,filter:string){return !filter||value===filter||collectionCategory(value)?.value===filter;}
export function categoryIcon(value:string){const legacy:Record<string,string>={'☕ カフェ':'☕','⛩️ 神社・お寺':'⛩️','🌳 自然':'🌳','📷 写真スポット':'📷','🏪 お店':'🏪'};return legacy[postingCategoryParts(value)?.parent??value]??collectionCategory(value)?.icon??'💎';}
export function newCategoryMatchesMood(value:string,mood:string){const parts=postingCategoryParts(value);if(!parts)return false;if(mood==='おまかせ')return true;if(parts.child){return Boolean(postingCategoryGroups.find(g=>g.value===parts.parent)?.moods.includes(mood));}const c=collectionCategories.find(c=>c.value===value);return Boolean(c&&(c.moods as readonly string[]).includes(mood));}
export function postingCategorySupportsDate(value:string){return postingCategoryParts(value)?.parent==='🎡 遊び・エンタメ';}
