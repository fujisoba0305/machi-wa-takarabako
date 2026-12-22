/** Offline operator-only OGP acquisition. No request-time fetching or user URLs. */
import https from 'node:https';
import dns from 'node:dns/promises';
import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {JSDOM} from 'jsdom';
export const hash=b=>createHash('sha256').update(b).digest('hex');
export function publicIPv4(ip){if(net.isIP(ip)!==4)return false;const [a,b,c]=ip.split('.').map(Number);return !(a===0||a===10||a===127||a>=224||a===169&&b===254||a===172&&b>=16&&b<=31||a===192||a===100&&b>=64&&b<=127||a===198&&(b===18||b===19||b===51&&c===100)||a===203&&b===0&&c===113);}
export function checkedUrl(value,hosts){const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.port&&u.port!=='443'||u.href.length>2048||net.isIP(u.hostname.replace(/^\[|\]$/g,''))||!hosts.includes(u.hostname)||/[\u0000-\u0020\\]/.test(value))throw Error('URL_NOT_ALLOWED');return u;}
export async function safeGet(value,{hosts,maxBytes=524288,timeoutMs=8000,lookup=dns.lookup,transport=https.request}={}){
 const deadline=Date.now()+timeoutMs;let current=value;
 for(let redirects=0;redirects<=3;redirects++){
  const u=checkedUrl(current,hosts),remaining=()=>Math.max(1,deadline-Date.now());
  let timer;const addresses=await Promise.race([lookup(u.hostname,{all:true,verbatim:true,family:4}),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('TIMEOUT')),remaining());})]).finally(()=>clearTimeout(timer));
  if(!addresses.length||addresses.some(a=>!publicIPv4(a.address))||Date.now()>=deadline)throw Error('DNS_NOT_PUBLIC_IPV4');
  const chosen=addresses[0];
  const r=await new Promise((resolve,reject)=>{const req=transport(u,{agent:false,family:4,lookup:(_host,options,cb)=>cb(null,options?.all?[chosen]:chosen.address,chosen.family),headers:{'User-Agent':'MachiTreasureLinkPreview/1.0 (offline operator review)','Accept-Encoding':'identity','Accept':'text/html,image/png,image/jpeg;q=0.8'},method:'GET'},res=>{const chunks=[];let size=0;res.on('data',b=>{size+=b.length;if(size>maxBytes){req.destroy(Error('SIZE_LIMIT'));return;}chunks.push(b)});res.on('error',reject);res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(chunks),url:u.href}));});const t=setTimeout(()=>req.destroy(Error('TIMEOUT')),remaining());req.on('close',()=>clearTimeout(t));req.on('error',reject);req.end();});
  if(r.headers['content-encoding']&&r.headers['content-encoding']!=='identity')throw Error('COMPRESSED_RESPONSE_REJECTED');
  if([301,302,303,307,308].includes(r.status)){if(!r.headers.location||redirects===3)throw Error('REDIRECT_LIMIT');current=new URL(r.headers.location,u).href;continue;}
  if(r.status!==200)throw Error('HTTP_'+r.status);return r;
 }throw Error('REDIRECT_LIMIT');
}
export function parseOgp(html,base){const dom=new JSDOM(html),doc=dom.window.document;try{const values=p=>Array.from(doc.querySelectorAll('meta[property],meta[name]')).filter(m=>(m.getAttribute('property')??m.getAttribute('name'))?.toLowerCase()===p).map(m=>m.getAttribute('content')?.trim()).filter(Boolean);const images=values('og:image');return {title:values('og:title')[0]?.slice(0,300)??'',canonical:values('og:url')[0]?new URL(values('og:url')[0],base).href:null,image:images.length===1?new URL(images[0],base).href:null,imageCount:images.length};}finally{dom.window.close();}}
export function imageSize(bytes,type){if(type==='image/png'&&bytes.length>=24&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return [bytes.readUInt32BE(16),bytes.readUInt32BE(20)];if(type==='image/jpeg'&&bytes[0]===255&&bytes[1]===216){let i=2;while(i+8<bytes.length){if(bytes[i++]!==255)throw Error('BAD_IMAGE');const marker=bytes[i++];if(marker===217||marker===218)break;const n=bytes.readUInt16BE(i);if(n<2||i+n>bytes.length)break;if([192,193,194].includes(marker))return [bytes.readUInt16BE(i+5),bytes.readUInt16BE(i+3)];i+=n;}}throw Error('BAD_IMAGE');}
const validDate=v=>Number.isFinite(Date.parse(v));
export function policyValid(policy,spot,now=Date.now()){return policy?.storeId===spot.id&&policy.pageUrl===spot.detailUrl&&policy.pageVerified===true&&policy.metadataFetchAllowed===true&&typeof policy.reviewer==='string'&&policy.reviewer.trim()&&validDate(policy.checkedAt)&&Date.parse(policy.checkedAt)<=now&&validDate(policy.validUntil)&&Date.parse(policy.validUntil)>now&&policy.termsUrl?.startsWith('https://')&&policy.permissionEvidence?.trim();}
export async function collectPreview(spot,policy,{request=safeGet,now=Date.now()}={}){
 const rejected=reason=>({storeId:spot.id,status:'text-only',reason});
 if(spot.kind!=='operator')return rejected('USER_URL_EXCLUDED');if(!policyValid(policy,spot,now))return rejected('PERMISSION_OR_PAGE_UNCONFIRMED');
 try{checkedUrl(spot.detailUrl,policy.pageHosts);const robots=await request(new URL('/robots.txt',spot.detailUrl).href,{hosts:policy.pageHosts,maxBytes:65536});if(!String(robots.headers['content-type']??'').startsWith('text/plain'))throw Error('ROBOTS_UNCONFIRMED');if(/^\s*Disallow:\s*\S+/im.test(robots.body.toString()))throw Error('ROBOTS_REVIEW_REQUIRED');
 const page=await request(spot.detailUrl,{hosts:policy.pageHosts});if(!/^text\/html(?:;|$)/i.test(page.headers['content-type']??''))throw Error('NOT_HTML');const og=parseOgp(page.body.toString('utf8'),page.url);if(!og.image||og.imageCount!==1)throw Error('NO_SINGLE_OG_IMAGE');checkedUrl(og.image,policy.imageHosts??[]);if(og.canonical&&og.canonical!==spot.detailUrl)throw Error('CANONICAL_REVIEW_REQUIRED');
 if(policy.imageCacheAllowed!==true||policy.imageDisplayAllowed!==true)return {...rejected('IMAGE_PERMISSION_UNCONFIRMED'),candidate:{...og,pageUrl:page.url}};
 const image=await request(og.image,{hosts:policy.imageHosts,maxBytes:1048576}),type=String(image.headers['content-type']??'').split(';')[0],size=imageSize(image.body,type);if(size.some(n=>n<160||n>6000)||size[0]*size[1]>16000000)throw Error('IMAGE_DIMENSIONS');const sha256=hash(image.body);
 // Bind human review to exact image bytes + exact shop/page, never trust title matching alone.
 if(policy.imageReview?.sha256!==sha256||policy.imageReview?.pageUrl!==spot.detailUrl||policy.imageReview?.storeId!==spot.id||policy.imageReview?.verdict!=='same-store-no-advertisement'||!policy.imageReview?.reviewer)return {...rejected('IMAGE_REVIEW_REQUIRED'),candidate:{...og,sha256,width:size[0],height:size[1]}};
 return {storeId:spot.id,status:'approved',pageUrl:spot.detailUrl,storeName:spot.name,sha256,type,width:size[0],height:size[1],expiresAt:policy.validUntil,attribution:policy.attribution??'',bytes:image.body};
 }catch(e){return rejected(String(e.message).slice(0,100));}
}
export function writeApproved(result,folder){if(result.status!=='approved')throw Error('NOT_APPROVED');fs.mkdirSync(folder,{recursive:true});const extension=result.type==='image/png'?'png':'jpg',file=result.sha256+'.'+extension;if(fs.existsSync(path.join(folder,file))){if(hash(fs.readFileSync(path.join(folder,file)))!==result.sha256)throw Error('CACHE_DIGEST_MISMATCH');}else fs.writeFileSync(path.join(folder,file),result.bytes,{flag:'wx'});const {bytes,...entry}=result;return {...entry,file};}
export function cachedEntry(entries,id,pageUrl,folder,now=Date.now()){try{const e=entries.find(v=>v.storeId===id&&v.pageUrl===pageUrl&&v.status==='approved');if(!e||!validDate(e.expiresAt)||Date.parse(e.expiresAt)<=now||!e.storeName||!['image/png','image/jpeg'].includes(e.type)||!/^([a-f0-9]{64})\.(png|jpg)$/.test(e.file)||!e.file.startsWith(e.sha256)||hash(fs.readFileSync(path.join(folder,e.file)))!==e.sha256)return null;return e;}catch{return null;}}
