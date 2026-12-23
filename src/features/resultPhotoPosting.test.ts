import {it,expect} from 'vitest';import {arrivedCatalogTarget,arrivedPostingCategory,parseCatalogPostingTarget,parseResultPhotoConsent} from './resultPhotoPosting';
const id='77777777-7777-4777-8777-777777777777',a={rewardClaimed:true,arrival:{latitude:35,longitude:139},target:{kind:'normal'},result:{spot:{type:'catalog',tags:{'catalog:id':id}}}};
it('keeps the exact catalog association after OSM metadata enrichment without accepting a name-only match',()=>{const spot={type:'node',id:18,tags:{'catalog:id':id,'catalog:osm_id':'node:18','catalog:category':'グルメ'}};expect(arrivedCatalogTarget({...a,result:{spot}})).toEqual({catalogId:id});expect(arrivedPostingCategory({...a,result:{spot}})).toBe('🍜 グルメ');expect(arrivedCatalogTarget({...a,result:{spot:{...spot,id:19}}})).toBeUndefined();expect(arrivedCatalogTarget({...a,rewardClaimed:false,result:{spot}})).toBeUndefined();});
it('only an arrived operator store passes its immutable ID, never name or nearby coordinates',()=>{expect(arrivedCatalogTarget(a)).toEqual({catalogId:id});expect(arrivedCatalogTarget({...a,rewardClaimed:false})).toBeUndefined();expect(arrivedCatalogTarget({...a,arrival:null})).toBeUndefined();expect(arrivedCatalogTarget({...a,result:{spot:{type:'node',name:'same shop',lat:35,lon:139,tags:{'catalog:id':id}}}})).toBeUndefined();});
it('old map/AI consent is not representative consent; UID or facility claims are rejected',()=>{expect(parseResultPhotoConsent(undefined)).toBeUndefined();expect(()=>parseResultPhotoConsent({accepted:true,version:'map-publication-ai-v2'})).toThrow();expect(()=>parseCatalogPostingTarget({catalogId:id,uid:'someone'})).toThrow();expect(parseCatalogPostingTarget({catalogId:id})).toEqual({catalogId:id});});

it('carries the explicit arrived store category without guessing from its name or gacha mood',()=>{
 const result={spot:{type:'catalog',tags:{'catalog:id':id,'catalog:category':'グルメ',name:'カフェのような名前'}}};
 expect(arrivedPostingCategory({...a,result})).toBe('🍜 グルメ');expect(arrivedPostingCategory({...a,result,rewardClaimed:false})).toBeUndefined();
 expect(arrivedPostingCategory({...a,result:{spot:{...result.spot,tags:{'catalog:id':id,'catalog:category':'unknown'}}}})).toBeUndefined();
 expect(arrivedPostingCategory({...a,target:{kind:'treasure'},result:{treasure:{category:'☕ カフェ｜スイーツ'}}})).toBe('☕ カフェ｜スイーツ');
 expect(arrivedPostingCategory({...a,target:{kind:'treasure'},result:{treasure:{category:'invalid'}}})).toBeUndefined();
});
