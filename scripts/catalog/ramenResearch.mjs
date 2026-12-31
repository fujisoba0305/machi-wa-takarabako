import {catalogUrl,catalogAddressMatches} from '../../src/features/operatorCatalog.ts';
import {ramenGenres} from '../../src/features/ramen.ts';
import {evaluateFacilityAdmission} from './facilityAdmission.mjs';
/** Normalize only known individual-store URL variants; identity is still checked from the page. */
export function ramenReferenceUrl(value){const u=new URL(catalogUrl(value));u.hash='';if(/(^|\.)tabelog\.com$/.test(u.hostname)){const m=u.pathname.match(/^\/(?:en\/|cn\/|tw\/|kr\/)?([^/]+)\/(A\d+)\/(A\d+)\/(\d+)(?:\/|$)/);if(m)return `https://tabelog.com/${m[1]}/${m[2]}/${m[3]}/${m[4]}/`;}if(/(?:^|-)ramendb\.supleks\.jp$/.test(u.hostname)){const m=u.pathname.match(/^\/(?:s|shop)\/(\d+)(?:\.html|\/review\/?|\/?$)/);if(m)return `https://ramendb.supleks.jp/s/${m[1]}.html`;}if(u.hostname==='retty.me'){const m=u.pathname.match(/^(\/area\/PRE\d+\/ARE\d+\/SUB\d+\/\d+)(?:\/|$)/);if(m)return 'https://retty.me'+m[1]+'/';}return u.href;}
export function ramenResearchAliasMatches(expected,source){const key=v=>String(v??'').normalize('NFKC').toLowerCase().replace(/[\s()（）〜～~・\-–]/g,'');return key(expected).length>=2&&key(expected)===key(source);}
export function reconcileRamenSourceName(assessment,row){
 if(assessment.nameMatch||!assessment.addressMatch||assessment.reasons.includes('SOURCE_NOT_STORE_PROFILE')||!assessment.sourceName)return assessment;
 const exact=v=>String(v??'').normalize('NFKC').toLowerCase().replace(/[\s()（）〜～~・\-–]/g,'');
 const city=String(row.city??'').replace(/[市区町村]$/,'');
 const core=v=>{let x=String(v??'').normalize('NFKC').replace(/[(（][^）)]*[)）]/g,'').replace(/[〜～~][^〜～~]*[〜～~]/g,'').replace(/\s/g,'');for(const prefix of ['横浜家系ラーメン','九州とんこつラーメン','ファミリーレストラン','とんこつラーメン','ラーメンハウス','博多ラーメン','中華そば専門店','中華そば','ラーメン','らーめん','らぁめん','中華'])if(x.startsWith(prefix)){x=x.slice(prefix.length);break;}for(const suffix of [city+'本店',city+'店','本店'])if(suffix&&x.endsWith(suffix)){x=x.slice(0,-suffix.length);break;}return exact(x).replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96));};
 const same=exact(row.name).length>0&&exact(row.name)===exact(assessment.sourceName)||core(row.name).length>=2&&core(row.name)===core(assessment.sourceName);if(!same)return assessment;
 const reasons=assessment.reasons.filter(x=>x!=='SOURCE_NAME_MISMATCH'),eligible=evaluateFacilityAdmission({pageAvailable:true,storeSpecific:true,nameMatches:true,addressMatches:true,coordinateMatches:true,status:assessment.status}).eligible;
 return {...assessment,nameMatch:true,reasons,eligible,aliasNormalization:{expected:row.name,source:assessment.sourceName,municipality:row.city??null,method:'exact-name-or-category-municipality-label-with-matching-address'}};
}
/** Research claims are imported separately from page/coordinate verification. */
export function validateRamenResearchBatch(research,additions,existing){
 if(!Array.isArray(research)||!Array.isArray(additions))throw Error('RESEARCH_ARRAY_REQUIRED');
 const byId=new Map(existing.map(r=>[r.externalId,r])),seen=new Set();
 for(const row of research){const prior=byId.get(row.id),q=row.research_result;if(!prior||prior.publication==='public'||seen.has(row.id))throw Error('RESEARCH_ID_NOT_HELD_OR_DUPLICATE');seen.add(row.id);
  if(!q||!['営業中','移転','閉店','長期休業','未確認'].includes(q.operation_status)||typeof q.identity_confirmed!=='boolean'||!/^\d{4}-\d{2}-\d{2}$/.test(q.checked_at)||!Number.isFinite(Date.parse(q.checked_at))||!Array.isArray(q.evidence_urls)||!q.evidence_urls.length)throw Error('RESEARCH_INVALID_RESULT');
  for(const u of [...q.evidence_urls,...[q.price_evidence_url,q.hours_evidence_url].filter(Boolean)])if(!catalogUrl(u))throw Error('RESEARCH_INVALID_URL');
  if(['営業中','移転'].includes(q.operation_status)&&q.identity_confirmed&&(!q.confirmed_name?.trim()||!q.confirmed_address?.trim()))throw Error('RESEARCH_MISSING_IDENTITY');
  if(q.current_item_price_including_tax!==null&&(!Number.isFinite(q.current_item_price_including_tax)||q.current_item_price_including_tax<=0||q.current_item_price_including_tax>100000))throw Error('RESEARCH_INVALID_PRICE');
 }
 for(const r of additions){if(byId.has(r.id)||seen.has(r.id)||!/^ramen-\d+$/.test(r.id))throw Error('ADDITION_ID_CONFLICT');seen.add(r.id);if(!r.name?.trim()||!r.address?.trim()||!ramenGenres.includes(r.genre)||!catalogUrl(r.source_url))throw Error('ADDITION_INVALID');}
 return {researchCount:research.length,additionCount:additions.length};
}
export function prepareRamenResearchRecord(existing,row){
 const next=structuredClone(existing),q=row.research_result;
 const negative={'閉店':'closed','長期休業':'temporarily_closed','未確認':'unknown'};
 next.publication='draft';next.enrichmentHoldReason='research_pending';next.verification={status:'pending',reviewedAt:null,evidenceUrl:null,validUntil:null,licenseConfirmed:false};
 if(q.confirmed_name?.trim())next.name=q.confirmed_name.trim();
 if(q.confirmed_address?.trim())next.address=q.confirmed_address.trim();
 // Preserve a licensed coordinate only when the updated address still matches it.
 if(next.coordinate&&!catalogAddressMatches(next.address,next.coordinate.title??'',next.prefecture))next.coordinate=null;
 next.businessStatus=negative[q.operation_status]??'unknown';
 next.ramen={...next.ramen,identityVerified:false,identitySourceUrl:null,identityCheckedAt:null};
 if(next.address!==existing.address){next.entryPrice=null;next.budgetMin=null;next.budgetMax=null;next.weeklyHours=null;next.ramen.priceVerified=false;next.ramen.hoursVerified=false;next.ramen.closedDaysVerified=false;}
 return next;
}
export function researchPriceUsable(q,now=new Date()){const date=Date.parse(q.price_evidence_date);return !!q.menu_item&&Number.isFinite(q.current_item_price_including_tax)&&q.current_item_price_including_tax>0&&!!q.price_evidence_url&&!!q.price_evidence_date&&/^\d{4}-\d{2}-\d{2}$/.test(q.price_evidence_date)&&Number.isFinite(date)&&date<=now.getTime()+86400000&&date>=now.getTime()-365*86400000&&!/(?:口コミ|レビュー|日付不明|日付表示なし|旧価格|推測|平均|通販|実食|訪問)/.test(q.notes??'');}
/** A supplied recent individual-shop review is distinct from our network availability.
 * Never use it to override readable contradictory content, pending requests or relocation. */
export function suppliedRamenReviewEvidence(row,proofs,now=new Date()){
 const q=row?.research_result,t=Date.parse(q?.checked_at);if(!q||q.identity_confirmed!==true||q.operation_status!=='営業中'||!q.confirmed_name?.trim()||!q.confirmed_address?.trim()||!Number.isFinite(t)||t>now.getTime()+86400000||t<now.getTime()-90*86400000||!proofs?.length||proofs.some(p=>p.available||!/^(?:HTTP_(?:403|429|500|502|503|504)|TIMEOUT|DNS_NOT_PUBLIC_IPV4|SIZE_LIMIT|HTML_SIZE_LIMIT|COMPRESSED_RESPONSE_REJECTED|ROBOTS_DISALLOWED|ECONNRESET|ENOTFOUND)$/.test(p.status??'')))return null;
 const url=q.evidence_urls.map(ramenReferenceUrl).find(u=>{const p=new URL(u);return /^https:\/\/tabelog\.com\/[^/]+\/A\d+\/A\d+\/\d+\/$/.test(u)||/^https:\/\/ramendb\.supleks\.jp\/s\/\d+\.html$/.test(u)||/^https:\/\/retty\.me\/area\/PRE\d+\/ARE\d+\/SUB\d+\/\d+\/$/.test(u)||p.hostname==='r.gnavi.co.jp'&&/^\/[a-z0-9]{6,}\/?$/.test(p.pathname)||p.hostname==='www.navitime.co.jp'&&p.pathname==='/poi'&&['spot','spt'].some(k=>/^[a-zA-Z0-9_.-]+$/.test(p.searchParams.get(k)??''));});if(!url)return null;
 return {id:row.id,url,available:true,eligible:true,nameMatch:true,addressMatch:true,sourceName:q.confirmed_name,sourceAddress:q.confirmed_address,status:'not-marked-closed',observedAt:q.checked_at,reasons:[],method:'supplied-muse-individual-shop-review',independentFetchConfirmed:false,fetchResults:proofs.map(p=>({url:p.url,status:p.status})),hoursText:null,weeklyHours:null,closedDaysText:null};
}
