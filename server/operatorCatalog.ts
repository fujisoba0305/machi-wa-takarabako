import {restCatalogMediaRepository} from './catalogMediaRepository.js';
import {catalogMediaEndpoint,type CatalogMediaRepository} from './catalogMedia.js';
import {parseCatalogQuery,matchesCatalog,catalogPublicProjection,type CatalogQuery,type CatalogSpot} from '../src/features/operatorCatalog.js';
export {parseCatalogQuery} from '../src/features/operatorCatalog.js';
export async function operatorCatalogEndpoint(method:string,raw:Record<string,unknown>,env:Record<string,string|undefined>,request:typeof fetch=fetch,mediaRepository?:CatalogMediaRepository){
 if(env.OPERATOR_CATALOG_ENABLED!=='on')return {status:503,body:{code:'CATALOG_DISABLED'}};
 if(raw.action==='representative-media'||raw.action==='media-image')return catalogMediaEndpoint(method,raw,env.OPERATOR_CATALOG_MEDIA_ENABLED==='on',mediaRepository??(env.OPERATOR_CATALOG_MEDIA_ENABLED==='on'?restCatalogMediaRepository(env,request):undefined));
 if(method!=='GET')return {status:405,body:{code:'METHOD_NOT_ALLOWED'}};let q:CatalogQuery;try{q=parseCatalogQuery(raw);}catch{return {status:400,body:{code:'INVALID_CATALOG_QUERY'}};}
 const base=env.SUPABASE_URL||env.VITE_SUPABASE_URL,key=env.SUPABASE_SERVICE_ROLE_KEY;if(!base||!key)return {status:503,body:{code:'CATALOG_NOT_CONFIGURED'}};
 try{const url=new URL(base);if(url.protocol!=='https:'&&!(url.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(url.hostname))||url.username||url.password||url.search||url.hash)throw Error();const response=await request(new URL('/rest/v1/rpc/operator_catalog_public_candidates',url),{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({p_latitude:q.latitude,p_longitude:q.longitude,p_radius_meters:q.radiusMeters}),signal:AbortSignal.timeout(10000),cache:'no-store',redirect:'error'});if(!response.ok)throw Error();const rows=await response.json();if(!Array.isArray(rows)||rows.length>5000)throw Error();const items=rows.filter((s:CatalogSpot)=>matchesCatalog(s,q)).map(catalogPublicProjection);return {status:200,body:{items}};}catch{return {status:503,body:{code:'CATALOG_UNAVAILABLE'}};}
}
