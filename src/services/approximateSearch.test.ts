import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import fs from 'node:fs';import path from 'node:path';
import {searchApproximate,approximateRanges,matchesApproximateScope} from './approximateSearch';
import {authorizeStandardSearch} from './walkingTrial';import {resetStaticFacilityCache} from './staticFacilities';
vi.mock('./walkingTrial',()=>({authorizeStandardSearch:vi.fn(),withWalkingTrialDeadline:(task:Promise<unknown>,signal:AbortSignal)=>new Promise((resolve,reject)=>{signal.addEventListener('abort',()=>reject(Error('中止')),{once:true});task.then(resolve,reject);})}));
const nativeFetch=globalThis.fetch;
const origin={latitude:35.575,longitude:139.658};let calls:string[]=[];
const run=(distance='1km',mood='カフェ',treasures:any[]=[],random=()=>.9)=>searchApproximate(origin,{distance,mood},treasures,new AbortController().signal,random);
beforeEach(()=>{vi.clearAllMocks();resetStaticFacilityCache();calls=[];vi.stubEnv('VITE_KANTO_STATIC_SEARCH','off');vi.stubEnv('VITE_LOCAL_STATIC_SEARCH','on');vi.mocked(authorizeStandardSearch).mockResolvedValue(true);vi.stubGlobal('fetch',vi.fn(async(url:string)=>{calls.push(url);if(!url.startsWith('/facilities-local-v1/'))throw Error('Forbidden API');return {ok:true,json:async()=>JSON.parse(fs.readFileSync(path.resolve('public',url.slice(1)),'utf8'))};}));vi.stubGlobal('Worker',class{constructor(){throw Error('Road Worker forbidden');}});});
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();resetStaticFacilityCache();});
it.each(Object.keys(approximateRanges))('selects %s strictly by straight-line range without roads or paid API',async distance=>{const r=await run(distance);expect(r.spot).not.toBeNull();expect(r.distanceKm).toBeGreaterThanOrEqual(approximateRanges[distance].min);expect(r.distanceKm).toBeLessThanOrEqual(approximateRanges[distance].max);expect(calls).toHaveLength(2);expect(r.report).not.toMatch(/35\.575|139\.658/);});
it('reuses facility data on repeat; records PC cold and warm times',async()=>{const a=performance.now();await run();const cold=performance.now()-a,b=performance.now();await run();fs.writeFileSync('C:/Users/higep/Documents/Codex/2026-09-24/machi-wa-takarabako-work-work-c/approximate-pc-performance.json',JSON.stringify({coldMs:cold,warmMs:performance.now()-b,assetBodyBytes:calls.reduce((n,url)=>n+fs.statSync(path.resolve('public',url.slice(1))).size,0)},null,2));expect(calls).toHaveLength(2);});
it('uses registered treasures exclusively when only OSM alternatives exist',async()=>{const treasure={id:7,name:'登録カフェ',category:'☕ カフェ',latitude:origin.latitude+.009,longitude:origin.longitude,comment:'',image_url:null};expect((await run('1km','カフェ',[treasure],()=>.1)).treasure?.id).toBe(7);expect((await run('1km','カフェ',[treasure],()=>.5)).treasure?.id).toBe(7);});
it('does not admit unknown-cuisine registered treasures into specified cuisine',async()=>{const treasure={id:7,name:'登録店',category:'🍜 グルメ',latitude:origin.latitude,longitude:origin.longitude,comment:'',image_url:null};const r=await searchApproximate(origin,{distance:'1km',mood:'グルメ',foodGenre:'イタリアン'},[treasure],new AbortController().signal,()=>.1);expect(r.treasure).toBeNull();expect(r.spot).not.toBeNull();});
it('rejects unauthorized before loading facilities and rechecks before presenting result',async()=>{vi.mocked(authorizeStandardSearch).mockResolvedValue(false);await expect(run()).rejects.toThrow('ログイン状態');expect(calls).toHaveLength(0);vi.mocked(authorizeStandardSearch).mockResolvedValueOnce(true).mockResolvedValueOnce(false);await expect(run()).rejects.toThrow('ログイン状態が変更');});
it('does not fall back to old APIs outside coverage or for ?km/date',async()=>{await expect(searchApproximate({latitude:43,longitude:141},{distance:'1km',mood:'カフェ'},[],new AbortController().signal)).rejects.toThrow('対象外');for(const c of [{distance:'？km',mood:'カフェ'},{distance:'1km',mood:'デート'}])expect(matchesApproximateScope(c)).toBe(false);expect(calls).toHaveLength(0);});
it('retries a failed load and never caches an empty result from an outage',async()=>{vi.mocked(fetch).mockRejectedValueOnce(Error('offline'));await expect(run()).rejects.toThrow();expect((await run()).spot).not.toBeNull();});
it('cancels before starting and discards results during loading',async()=>{const controller=new AbortController();controller.abort();await expect(searchApproximate(origin,{distance:'1km',mood:'カフェ'},[],controller.signal)).rejects.toThrow('中止');expect(calls).toHaveLength(0);const pending=new AbortController();vi.mocked(fetch).mockImplementation(()=>new Promise(()=>{}));const task=searchApproximate(origin,{distance:'1km',mood:'カフェ'},[],pending.signal);await Promise.resolve();await Promise.resolve();pending.abort();await expect(task).rejects.toThrow('中止');});
it('reports a genuine empty result without changing the chosen condition',async()=>{vi.mocked(fetch).mockImplementation(async(url:any)=>({ok:true,json:async()=>{const data=JSON.parse(fs.readFileSync(path.resolve('public',String(url).slice(1)),'utf8'));if(data.records)data.records=data.records.map((r:any)=>({...r,tags:{name:r.tags.name}}));return data;}}) as any);await expect(run()).rejects.toThrow('候補がありません');});
it('measures all categories and distances across representative coordinates without external calls',async()=>{vi.stubEnv('VITE_KANTO_STATIC_SEARCH','off');let ok=0,empty=0;const rows=[];for(const [name,latitude,longitude] of [['東京',35.681236,139.767125],['川崎',35.575,139.658],['横浜',35.465,139.622],['町田',35.543,139.446],['鎌倉',35.319,139.55],['奥多摩',35.809,139.097]] as const){for(const distance of Object.keys(approximateRanges))for(const mood of ['カフェ','グルメ','神社・お寺','自然','写真','おまかせ']){try{const r=await searchApproximate({latitude,longitude},{distance,mood},[],new AbortController().signal,()=>.9);ok++;rows.push({name,distance,mood,ok:true,km:r.distanceKm});}catch(error){expect(String(error)).toContain('候補がありません');empty++;rows.push({name,distance,mood,ok:false});}}}fs.writeFileSync('C:/Users/higep/Documents/Codex/2026-09-24/machi-wa-takarabako-work-work-c/approximate-matrix.json',JSON.stringify({ok,empty,rows},null,2));expect(ok+empty).toBe(144);expect(calls).toHaveLength(2);});

it('omakase does not inherit a stale food genre or event genre from another choice',async()=>{const r=await searchApproximate(origin,{distance:'1km',mood:'おまかせ',foodGenre:'not-a-real-genre',eventGenre:'not-a-real-event'},[],new AbortController().signal,()=>.4);expect(r.spot).not.toBeNull();});

it('measures compressed local HTTP transfer, automatic decompression and actual static search',async()=>{
 const {createServer}=await import('node:http'),{gzipSync}=await import('node:zlib');const manifest=JSON.parse(fs.readFileSync('src/data/staticFacilityManifest.json','utf8'));const assets=new Map([manifest.dataset,manifest.region].map(a=>[a.url,gzipSync(fs.readFileSync(path.resolve('public',a.url.slice(1))))]));let bytes=0,requests=0;
 const server=createServer((req,res)=>{const body=assets.get(req.url);if(!body){res.writeHead(404);res.end();return;}bytes+=body.length;requests++;res.writeHead(200,{'Content-Type':'application/json','Content-Encoding':'gzip','Content-Length':body.length});res.end(body);});
 await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));const port=(server.address() as import('node:net').AddressInfo).port;
 vi.stubGlobal('fetch',((url:string,init?:RequestInit)=>nativeFetch('http://127.0.0.1:'+port+url,init)));
 try{const start=performance.now();const first=await run();const coldMs=performance.now()-start,again=performance.now();const second=await run();const warmMs=performance.now()-again;expect(first.spot?.id).not.toBe(second.spot?.id);for(const item of [first,second]){expect(item.distanceKm).toBeGreaterThanOrEqual(.5);expect(item.distanceKm).toBeLessThanOrEqual(1.5);}expect(requests).toBe(2);expect(bytes).toBeLessThan(2200000);fs.writeFileSync('C:/Users/higep/Documents/Codex/2026-09-24/machi-wa-takarabako-work-work-c/approximate-http-performance.json',JSON.stringify({coldMs,warmMs,compressedAssetBytes:bytes,requests,auth:'mocked, excluded live latency',registeredTreasures:'empty fixture',device:'PC localhost; not iPhone or mobile network'},null,2));}finally{await new Promise<void>(resolve=>{server.close(()=>resolve());server.closeAllConnections();});}
});

it('a load timeout stays retryable without old APIs or stale in-flight cache',async()=>{vi.useFakeTimers();try{vi.mocked(fetch).mockImplementationOnce(()=>new Promise(()=>{}));const task=run().catch(e=>e);await vi.advanceTimersByTimeAsync(20001);expect((await task).message).toContain('静的施設データ');expect((await run()).spot).not.toBeNull();}finally{vi.useRealTimers();}});

it('checks every application subgenre and every omakase branch at all four distances',async()=>{const definitions=JSON.parse(fs.readFileSync('src/data/staticFacilityConditions.json','utf8'));const results=[];for(const distance of Object.keys(approximateRanges)){const choices=[...definitions.map((d:any)=>({...d.choices,distance})),...Array.from({length:6},(_,branch)=>({distance,mood:'おまかせ',branch}))];for(const choice of choices){try{const r=await searchApproximate(origin,choice,[],new AbortController().signal,()=>('branch'in choice?(choice.branch+.1)/6:.9));expect(r.distanceKm).toBeGreaterThanOrEqual(approximateRanges[distance].min);expect(r.distanceKm).toBeLessThanOrEqual(approximateRanges[distance].max);results.push({choice,found:true});}catch(error){expect(String(error)).toContain('候補がありません');results.push({choice,found:false});}}}fs.writeFileSync('C:/Users/higep/Documents/Codex/2026-09-24/machi-wa-takarabako-work-work-c/next-all-genres.json',JSON.stringify({total:results.length,found:results.filter(x=>x.found).length,empty:results.filter(x=>!x.found)},null,2));expect(calls).toHaveLength(2);});
it('loads treasures concurrently with facilities and keeps timing report free of coordinates',async()=>{let release!:(rows:any[])=>void;const load=vi.fn(()=>new Promise<any[]>(r=>{release=r;}));const task=searchApproximate(origin,{distance:'10km',mood:'カフェ'},load,new AbortController().signal);await new Promise(r=>setTimeout(r,0));expect(load).toHaveBeenCalledOnce();expect(calls.length).toBeGreaterThan(0);release([]);const r=await task;expect(r.report).toContain('施設データ読込・条件検索');expect(r.report).toContain('登録宝物取得');expect(r.report).not.toMatch(/35\.575|139\.658/);});
it('does not turn a treasure load failure into an empty branch or a different candidate',async()=>{await expect(searchApproximate(origin,{distance:'1km',mood:'カフェ'},async()=>null,new AbortController().signal)).rejects.toThrow('登録宝物');});

// Keep all 24 × 3 × 4 × 6 = 1,728 comparisons, but give each band/distance
// its own isolated case. A single 1,728-search timer measured aggregate CPU
// contention rather than one search. Production search and the 30s limit stay unchanged.
const comparisonBands = {
  current: {'1km':{min:0,max:2},'3km':{min:2,max:4},'5km':{min:4,max:6},'10km':{min:9,max:11}},
  proposed: {'1km':{min:.5,max:1},'3km':{min:2,max:2.7},'5km':{min:3.5,max:4.5},'10km':{min:8,max:9}},
  practical: {'1km':{min:.5,max:1.5},'3km':{min:2,max:3},'5km':{min:3.5,max:4.5},'10km':{min:8,max:9}},
};
const bandComparisons = Object.entries(comparisonBands).flatMap(([band,ranges])=>Object.keys(ranges).map(distance=>({band,ranges,distance})));
it.each(bandComparisons)('compares proposed bands on 24 public locations: $band / $distance',async({band,ranges,distance})=>{
  vi.stubEnv('VITE_KANTO_STATIC_SEARCH','off');
  const samples=JSON.parse(fs.readFileSync('C:/Users/higep/Documents/Codex/2026-09-24/machi-wa-takarabako-work-work-c/static-facility-prototype/samples.json','utf8'));
  expect(samples.town).toHaveLength(24);
  const previous=structuredClone(approximateRanges),rows:any[]=[];
  try {
    Object.assign(approximateRanges,ranges);
    for(const [site,latitude,longitude]of samples.town)for(const mood of ['カフェ','グルメ','神社・お寺','自然','写真','おまかせ']){
      try {
        const r=await searchApproximate({latitude,longitude},{distance,mood},[],new AbortController().signal,()=>.9);
        expect(r.distanceKm).toBeGreaterThanOrEqual(approximateRanges[distance].min);
        expect(r.distanceKm).toBeLessThanOrEqual(approximateRanges[distance].max);
        rows.push({band,site,distance,mood,found:true,report:r.report});
      }catch(e){expect(String(e)).toContain('候補がありません');rows.push({band,site,distance,mood,found:false});}
    }
    fs.writeFileSync('C:/Users/higep/Documents/Codex/2026-09-24/machi-wa-takarabako-work-work-c/walking-preflight-bands-'+band+'-'+distance+'.json',JSON.stringify({rows},null,2));
    expect(rows).toHaveLength(144);
    expect(calls).toHaveLength(2);
  } finally { Object.assign(approximateRanges,previous); }
},30000);

it('uses only the approved trial ranges',()=>{expect(approximateRanges).toEqual({'1km':{min:.5,max:1.5},'3km':{min:2,max:3},'5km':{min:3.5,max:4.5},'10km':{min:8,max:9}});});

it('distinguishes a transfer failure from candidate shortage without location diagnostics',async()=>{vi.mocked(fetch).mockRejectedValueOnce(Error('offline'));try{await run();throw Error('expected failure');}catch(e:any){expect(e.code).toBe('DATA_LOAD_FAILED');expect(e.report).toContain('停止コード：DATA_LOAD_FAILED');expect(e.report).not.toMatch(/35\.575|139\.658/);}});
it('classifies a stalled load as timeout, not an empty result',async()=>{vi.useFakeTimers();try{vi.mocked(fetch).mockImplementationOnce(()=>new Promise(()=>{}));const task=run().catch(e=>e);await vi.advanceTimersByTimeAsync(20001);expect((await task).code).toBe('DATA_TIMEOUT');}finally{vi.useRealTimers();}});
