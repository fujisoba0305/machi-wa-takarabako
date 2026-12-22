import {catalogUrl} from './operatorCatalog';
/** Only explicitly supplied official SNS; a source URL is never silently promoted to official. */
export function catalogDetailUrl(official:unknown,social:unknown,sources:unknown):string|null {
 for(const value of [official,social,...(Array.isArray(sources)?sources:[])]){try{const url=catalogUrl(value);if(!url)continue;const u=new URL(url),host=u.hostname.toLowerCase();if(/(^|\.)(openstreetmap\.org|gsi\.go\.jp|japan-facilities\.com|rakuten\.co\.jp|rakuten\.ne\.jp|amazon\.co\.jp|amazon\.com|shopping\.yahoo\.co\.jp)$/.test(host))continue;if(/(^|\.)(instagram\.com|facebook\.com|tabelog\.com)$/.test(host)&&u.pathname==='/')continue;return url;}catch{/* Ignore malformed URLs, never execute them. */}}return null;
}
export function catalogMapInfoUrl(name:string,address:string,latitude:number,longitude:number){if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||Math.abs(latitude)>90||Math.abs(longitude)>180)return null;const query=address.trim()?`${name} ${address}`:`${latitude},${longitude}`;return 'https://www.google.com/maps/search/?'+new URLSearchParams({api:'1',query});}
export function catalogPrice(value:string|undefined){if(value===undefined||!/^\d+(\.\d+)?$/.test(value))return '';return Number(value).toLocaleString('ja-JP');}
export function readableCatalogHours(value:string){return value.replace(/\s*[;；]\s*/g,'\n').replace(/\s*\/\s*(?=[月火水木金土日平祝])/g,'\n');}
export {classifySweets,sweetsClassifications} from './sweetsClassification';
