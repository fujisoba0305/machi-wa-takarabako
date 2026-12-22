import {assessCatalog} from './assess.mjs';
import http from 'node:http';import fs from 'node:fs';import {randomBytes,timingSafeEqual} from 'node:crypto';import {geocodeCatalog} from './geocode.mjs';
import {parseCatalogQuery} from '../../src/features/operatorCatalog.ts';
export async function serveAdmin(store,{port=5200,tokenFile}={}){
 if(!Number.isInteger(port)||port<1024||port>65535)throw Error('ポート番号を確認してください');if(!tokenFile)throw Error('運営確認コードの保存先が必要です');let secret;if(fs.existsSync(tokenFile))secret=fs.readFileSync(tokenFile,'utf8').trim();else{secret=randomBytes(32).toString('hex');fs.writeFileSync(tokenFile,secret,{mode:0o600});}if(!/^[a-f0-9]{64}$/.test(secret))throw Error('確認コードを上書きせず停止しました');
 const sessions=new Map();let job=null;const equal=(a,b)=>typeof a==='string'&&a.length===b.length&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
 const server=http.createServer(async(req,res)=>{
  const address=req.socket.remoteAddress;if(!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(address)){res.writeHead(403).end();return;}
  const base='http://127.0.0.1:'+port;if(req.headers.host!=='127.0.0.1:'+port&&req.headers.host!=='localhost:'+port){res.writeHead(403).end();return;}const origin='http://'+req.headers.host;
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; img-src 'self'; frame-src https://www.openstreetmap.org; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  const url=new URL(req.url,base),reply=(status,body)=>{res.statusCode=status;res.setHeader('Content-Type','application/json; charset=utf-8');res.end(JSON.stringify(body));};
  const body=async()=>{let size=0,parts=[];for await(const part of req){size+=part.length;if(size>30*1024*1024)throw Error('1回の読み込みは30MBまでです');parts.push(part);}return JSON.parse(Buffer.concat(parts).toString('utf8')||'{}');};
  if(req.method!=='GET'&&req.headers.origin!==origin)return reply(403,{error:'送信元を確認できません'});
  if(url.pathname==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(fs.readFileSync(new URL('./admin.html',import.meta.url)));return;}
  if(url.pathname==='/admin.js'){res.setHeader('Content-Type','text/javascript');res.end(fs.readFileSync(new URL('./admin.js',import.meta.url)));return;}
  try{
   if(url.pathname==='/session'&&req.method==='POST'){const b=await body();if(!equal(b.code,secret))return reply(401,{error:'運営確認コードを確認してください'});if(sessions.size>=100)sessions.clear();const id=randomBytes(32).toString('hex');sessions.set(id,Date.now()+8*3600000);res.setHeader('Set-Cookie','catalog_session='+id+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800');return reply(200,{ok:true});}
   // This is a sanitized read-only local test feed, never the admin records.
   if(url.pathname==='/api/catalog-spots'&&req.method==='GET')return reply(200,{items:store.publicCandidates(parseCatalogQuery(Object.fromEntries(url.searchParams)))});
   const session=/catalog_session=([a-f0-9]{64})/.exec(req.headers.cookie??'')?.[1];if(!session||!(sessions.get(session)>Date.now()))return reply(401,{error:'運営確認コードでログインしてください'});
   if(url.pathname==='/api/stats'&&req.method==='GET')return reply(200,store.stats());
   if(url.pathname==='/api/spots'&&req.method==='GET')return reply(200,{items:store.list({offset:Number(url.searchParams.get('offset')??0),search:url.searchParams.get('search')??''})});
   if(url.pathname==='/api/export'&&req.method==='GET')return reply(200,store.export());
   if(url.pathname==='/api/preview'&&req.method==='POST'){const b=await body();return reply(200,store.preview(b.files,b.namespace));}
   if(url.pathname==='/api/commit'&&req.method==='POST')return reply(200,store.commit((await body()).batchId));
   if(url.pathname==='/api/edit'&&req.method==='POST'){const b=await body();return reply(200,store.edit(b.id,b.revision,b.patch));}
   if(url.pathname==='/api/assess'&&req.method==='POST'){if(job?.running)return reply(409,{error:'座標取得中は再判定できません'});return reply(200,assessCatalog(store,{apply:true}));}
   if(url.pathname==='/api/verify'&&req.method==='POST'){const b=await body();return reply(200,store.verify(b.id,b.revision,b.review));}
   if(url.pathname==='/api/publication'&&req.method==='POST'){const b=await body();if(typeof b.publish!=='boolean')throw Error('公開状態を確認してください');return reply(200,store.publication(b.id,b.revision,b.publish));}
   if(url.pathname==='/api/geocode'&&req.method==='POST'){if(job?.running)return reply(409,{error:'座標取得中です'});const b=await body();job={running:true,progress:null,error:null};void geocodeCatalog(store,{limit:b.limit??120,retryFailed:b.retryFailed===true,onProgress:p=>{job.progress=p;}}).then(r=>{job.progress=r;}).catch(()=>{job.error='座標取得を停止しました。失敗分は再処理できます。';}).finally(()=>{job.running=false;});return reply(202,job);}
   if(url.pathname==='/api/geocode'&&req.method==='GET')return reply(200,job??{running:false});
   return reply(404,{error:'操作が見つかりません'});
  }catch(e){return reply(400,{error:String(e.message).slice(0,500)});}
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});return {server,url:'http://127.0.0.1:'+port,tokenFile};
}
