import {catalogAddressMatches,catalogNeedsEventDates,catalogPublishIssues} from '../../src/features/operatorCatalog.ts';import {digest} from './store.mjs';
export function assessCatalog(store,{apply=false,now=new Date(),ids}={}){
 const rows=store.db.prepare('SELECT record FROM spots ORDER BY numeric_id').all().map(r=>JSON.parse(r.record)).filter(r=>!ids||ids.includes(r.id));const results=[];
 for(const original of rows){let s=original;let resolved=false;
 if(!s.coordinate&&!['disabled'].includes(s.publication)&&s.verification.status!=='rejected'){const query=[...[s.prefecture,s.municipality].filter(v=>v&&!s.address.includes(v)),s.address].join(' '),job=store.db.prepare('SELECT * FROM geocode_jobs WHERE spot_id=?').get(s.id);if(job&&['gsi-address','offline-open-data'].includes(job.provider)&&job.query_hash===digest({provider:job.provider,query})){const exact=JSON.parse(job.candidates??'[]').filter(c=>c.provider===job.provider&&catalogAddressMatches(s.address,c.title??c.address??'',s.prefecture));if(exact.length===1){s={...s,coordinate:exact[0]};resolved=true;}}}
 const reasons=[];const c=s.coordinate;let providerAddress=null,method='automatic-address-v2';
  if(s.enrichmentHoldReason)reasons.push('IDENTITY_REVIEW_HOLD');if(s.publication==='disabled')reasons.push('DISABLED');if(s.verification.status==='rejected')reasons.push('MANUAL_HOLD');if(!s.name?.trim()||!s.address?.trim())reasons.push('MISSING_NAME_OR_ADDRESS');if(['closed','temporarily_closed'].includes(s.businessStatus))reasons.push('CLOSED_OR_SUSPENDED');
  if(!c||!Number.isFinite(c.latitude)||Math.abs(c.latitude)>90||!Number.isFinite(c.longitude)||Math.abs(c.longitude)>180)reasons.push('COORDINATE_UNAVAILABLE');
  else{
   const manual=['entrance','poi','representative'].includes(c.precision)&&!s.assessment&&s.verification.status==='verified'&&s.verification.licenseConfirmed&&s.verification.evidenceUrl&&Date.parse(s.verification.validUntil)>now.getTime();
   if(manual)method='existing-source-verification';else{
    const provider=c.provider,query=[...[s.prefecture,s.municipality].filter(v=>v&&!s.address.includes(v)),s.address].join(' ');const job=store.db.prepare('SELECT * FROM geocode_jobs WHERE spot_id=?').get(s.id);const candidates=job?JSON.parse(job.candidates??'[]'):[];const source=candidates.find(p=>p.latitude===c.latitude&&p.longitude===c.longitude&&p.provider===provider);
    if(!['gsi-address','offline-open-data'].includes(provider)||!job||job.provider!==provider||job.query_hash!==digest({provider,query})||!source)reasons.push('COORDINATE_SOURCE_UNCONFIRMED');
    else{providerAddress=source.title??source.address??null;if(!providerAddress||!catalogAddressMatches(s.address,providerAddress,s.prefecture))reasons.push('ADDRESS_COORDINATE_MISMATCH');}
   }
   if(!c.sourceUrl||!c.license||!c.attribution)reasons.push('COORDINATE_PROVENANCE_MISSING');
  }
  const needsDates=catalogNeedsEventDates(s);if(needsDates&&(!s.eventStart||!s.eventEnd)||!!s.eventStart!==!!s.eventEnd||s.eventStart&&s.eventEnd&&s.eventStart>s.eventEnd)reasons.push('EVENT_SCHEDULE_UNCONFIRMED');
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo'}).format(now);if(s.eventStart&&today<s.eventStart||s.eventEnd&&today>s.eventEnd)reasons.push('EVENT_OUTSIDE_PERIOD');
  const assessment={policy:'address-representative-v2',result:reasons.length?'excluded':'eligible',reasons:[...new Set(reasons)],facilityName:s.name,inputAddress:s.address,providerAddress,provider:c?.provider??'',sourceUrl:c?.sourceUrl??null,latitude:c?.latitude??null,longitude:c?.longitude??null,assessedAt:now.toISOString()};let next=structuredClone(s);
  if(!reasons.length){if(method!=='existing-source-verification'){next.assessment=assessment;next.coordinate={...c,title:providerAddress};next.verification={status:'verified',reviewedAt:now.toISOString(),evidenceUrl:c.sourceUrl,validUntil:new Date(now.getTime()+365*86400000).toISOString(),licenseConfirmed:true,method:'automatic-address-v2'};}next.publication='public';const issues=catalogPublishIssues(next,now);if(issues.length){reasons.push('DATA_VALIDATION_FAILED');assessment.result='excluded';assessment.reasons=[...reasons];}}
  if(reasons.length){next=structuredClone(s);next.assessment=assessment;if(s.publication!=='disabled'){next.publication='draft';if(s.verification.status!=='rejected')next.verification={status:'pending',reviewedAt:null,evidenceUrl:null,validUntil:null,licenseConfirmed:false};}}
  const comparable=r=>{const n=structuredClone(r);delete n.revision;if(n.assessment)delete n.assessment.assessedAt;if(n.verification){delete n.verification.reviewedAt;delete n.verification.validUntil;}return digest(n)};let changed=comparable(original)!==comparable(next)||!Number.isFinite(Date.parse(s.verification.validUntil))&&!reasons.length||Date.parse(s.verification.validUntil)<now.getTime()+30*86400000&&!reasons.length;
  if(method==='existing-source-verification'&&!reasons.length&&s.publication==='public')changed=false;
  if(apply&&changed){next=store.update(s.id,s.revision,'automatic-address-policy-v2',()=>next);if(resolved)store.db.prepare("UPDATE geocode_jobs SET status='candidate' WHERE spot_id=?").run(s.id);}
  results.push({id:s.id,externalId:s.externalId,name:s.name,eligible:reasons.length===0,reasons:[...new Set(reasons)],method,providerAddress,precision:c?.precision??null,changed:apply&&changed});
 }
 return {policy:'address-representative-v2',at:now.toISOString(),appliedLocally:apply,total:results.length,eligible:results.filter(r=>r.eligible).length,excluded:results.filter(r=>!r.eligible).length,reasons:results.flatMap(r=>r.reasons).reduce((a,r)=>(a[r]=(a[r]??0)+1,a),{}),results};
}
