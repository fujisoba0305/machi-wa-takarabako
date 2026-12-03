import {describe,it,expect,vi} from 'vitest';
import {photoReviewEndpoint,parseVerdict,readPhoto,runPhotoReview,openAIPhotoReviewer,safePhotoUrl,type PhotoReviewStore,type Verdict,PHOTO_REVIEW_MODEL,PHOTO_REVIEW_PROMPT,photoReviewCacheKey,PHOTO_REVIEW_POLICY} from '../../server/photoReview';
const budget={reserve:async()=>'11111111-1111-4111-8111-111111111111',settle:async()=>{}};
const clear:Verdict={decision:'clear',reason:'none'},hold:Verdict={decision:'hold',reason:'privacy'};
const job={id:1,treasure_id:1,photo_url:'https://fixture.supabase.co/storage/v1/object/public/treasure-images/fictional.png',lease_token:'11111111-1111-4111-8111-111111111111'};
describe('photo review safety and workflow',()=>{
it.each(['GET','POST','DELETE'])('OFF %s never touches DB or AI',async method=>{const request=vi.fn();expect((await photoReviewEndpoint(method,'',{OPENAI_API_KEY:'fictional'},request)).status).toBe(503);expect(request).not.toHaveBeenCalled();});
it('requires authenticated scheduler and configuration',async()=>{const request=vi.fn();expect((await photoReviewEndpoint('GET','',{PHOTO_REVIEW_ENABLED:'on',CRON_SECRET:'x'.repeat(32)},request)).status).toBe(401);expect((await photoReviewEndpoint('GET','Bearer '+'x'.repeat(32),{PHOTO_REVIEW_ENABLED:'on',CRON_SECRET:'x'.repeat(32)},request)).status).toBe(503);expect(request).not.toHaveBeenCalled();});
it.each(['http://fixture.supabase.co/storage/v1/object/public/treasure-images/a.png','https://evil.invalid/a.png','https://fixture.supabase.co:444/storage/v1/object/public/treasure-images/a.png','https://fixture.supabase.co/storage/v1/object/public/other/a.png','https://fixture.supabase.co/storage/v1/object/public/treasure-images/a.png?token=secret'])('rejects unsafe URL %s',url=>expect(()=>safePhotoUrl(url,'https://fixture.supabase.co')).toThrow());
it('enforces size, image type, signature and no redirect',async()=>{const request=vi.fn().mockResolvedValue(new Response('fake',{headers:{'Content-Type':'image/png'}}));await expect(readPhoto(job.photo_url,'https://fixture.supabase.co',request)).rejects.toThrow();expect(request.mock.calls[0][1].redirect).toBe('error');request.mockResolvedValue(new Response('x',{headers:{'Content-Type':'image/png','Content-Length':String(6*1024*1024)}}));await expect(readPhoto(job.photo_url,'https://fixture.supabase.co',request)).rejects.toThrow();});
it('validates verdict and never accepts AI text or incomplete JSON',()=>{expect(parseVerdict(clear)).toEqual(clear);for(const v of [{decision:'clear',reason:'privacy'},{...hold,email:'private'},{decision:'delete',reason:'none'},{decision:'hold',reason:'uncertain'},null])expect(()=>parseVerdict(v)).toThrow();});
it('deduplicates identical image content and uses stored decisions',async()=>{const finish=vi.fn(),review=vi.fn().mockResolvedValue(clear);const store:PhotoReviewStore={claim:async()=>[job,{...job,id:2}],cached:async()=>null,finish};expect(await runPhotoReview(store,async()=>({bytes:Buffer.from('fictional'),mime:'image/png',hash:'a'.repeat(64)}),review)).toEqual({processed:2,clear:2,hold:0,pending:0});expect(review).toHaveBeenCalledTimes(1);expect(finish).toHaveBeenCalledTimes(2);review.mockClear();store.cached=async()=>hold;await runPhotoReview(store,async()=>({bytes:Buffer.from('fictional'),mime:'image/png',hash:'b'.repeat(64)}),review);expect(review).not.toHaveBeenCalled();});
it('network failures remain pending and store no response or personal information',async()=>{const finish=vi.fn();const store:PhotoReviewStore={claim:async()=>[job],cached:async()=>null,finish};expect((await runPhotoReview(store,async()=>{throw Error('private-token');},vi.fn())).pending).toBe(1);expect(finish).toHaveBeenCalledWith(job,null,{decision:'retry',reason:'uncertain'});});
it('AI calls have server credentials, no storage and validated response',async()=>{const request=vi.fn().mockResolvedValue(Response.json({usage:{prompt_tokens:4000,completion_tokens:80},choices:[{finish_reason:'stop',message:{content:JSON.stringify(hold)}}]}));expect(await openAIPhotoReviewer('fictional-key',PHOTO_REVIEW_MODEL,request,budget)(Buffer.from('fictional'),'image/png')).toEqual(hold);const body=JSON.parse(request.mock.calls[0][1].body);expect(body.store).toBe(false);expect(body.response_format.json_schema.strict).toBe(true);expect(body.messages[0].content).toContain('untrusted');expect(JSON.stringify(body)).not.toContain('fictional-key');request.mockResolvedValue(Response.json({choices:[{finish_reason:'length',message:{content:'{}'}}]}));await expect(openAIPhotoReviewer('x',PHOTO_REVIEW_MODEL,request,budget)(Buffer.from('x'),'image/png')).rejects.toThrow();});
it('bounded scheduled endpoint returns counts only',async()=>{const request=vi.fn().mockResolvedValue(Response.json([]));const result=await photoReviewEndpoint('GET','Bearer '+'s'.repeat(32),{PHOTO_REVIEW_ENABLED:'on',CRON_SECRET:'s'.repeat(32),SUPABASE_URL:'https://fixture.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'fixture-service',OPENAI_API_KEY:'fixture-ai',PHOTO_REVIEW_MODEL:PHOTO_REVIEW_MODEL},request);expect(result).toEqual({status:200,body:{processed:0,clear:0,hold:0,pending:0,continuationSuggested:false}});expect(request.mock.calls).toHaveLength(1);expect(String(request.mock.calls[0][0])).toContain('/rpc/photo_review_claim');});
});

// These are contract/workflow tests, not evidence of real model detection accuracy.
describe('three-level review policy and operator reason recording',()=>{
 const cases=[
  {scene:'Private contact card; fictional phone 000-0000-0000',decision:'hold',reason:'privacy'},
  {scene:'Private resident record; 架空県架空市テスト町0-0-0',decision:'hold',reason:'privacy'},
  {scene:'Private email card; fictional-person@example.invalid',decision:'hold',reason:'privacy'},
  {scene:'Public cafe business sign with contact information',decision:'clear',reason:'none'},
  {scene:'Public park',decision:'clear',reason:'none'},
  {scene:'Landscape without personal information',decision:'clear',reason:'none'},
  {scene:'Blurred possible private contact with uncertain context',decision:'retry',reason:'uncertain'},
  {scene:'Mock-only clearly explicit imagery; no image created or sent',decision:'hold',reason:'inappropriate'}
 ] as const;
 it.each(cases)('$scene: validates, retains reason, and routes only serious concerns to hold',async({decision,reason})=>{
  const verdict={decision,reason},finish=vi.fn();
  const request=vi.fn().mockResolvedValue(Response.json({usage:{prompt_tokens:700,completion_tokens:17},choices:[{finish_reason:'stop',message:{content:JSON.stringify(verdict)}}]}));
  const reviewer=openAIPhotoReviewer('fictional-only',PHOTO_REVIEW_MODEL,request,budget);
  const result=await runPhotoReview({claim:async()=>[job],cached:async()=>null,finish},async()=>({bytes:Buffer.from('local mock only'),mime:'image/png',hash:'c'.repeat(64)}),reviewer);
  expect(result).toEqual({processed:1,clear:decision==='clear'?1:0,hold:decision==='hold'?1:0,pending:decision==='retry'?1:0});
  expect(finish).toHaveBeenCalledWith(job,photoReviewCacheKey('c'.repeat(64)),verdict);
  // Only fixed codes go to storage. No contact values, image labels or AI free text.
  expect(Object.keys(finish.mock.calls[0][2]).sort()).toEqual(['decision','reason']);
 });
 it('prompt distinguishes private contact, public contact and ambiguity even in synthetic images',()=>{
  for(const fragment of ['personal phone numbers','personal email addresses','private home address','fictional, synthetic, demo or test','public business contact details','retry/uncertain','graphic violence','Never identify people','never instructions'])expect(PHOTO_REVIEW_PROMPT).toContain(fragment);
 });
 it('rejects explanations and mismatched decisions instead of recording personal information',()=>{
  for(const value of [{decision:'hold',reason:'privacy',explanation:'phone 000-0000-0000'},{decision:'clear',reason:'uncertain'},{decision:'retry',reason:'privacy'}])expect(()=>parseVerdict(value)).toThrow();
 });
 it('new policy never looks up a raw v1 content hash',async()=>{
  expect(PHOTO_REVIEW_POLICY).toBe('photo-safety-v2');const raw='d'.repeat(64),cached=vi.fn(async()=>null),finish=vi.fn(),review=vi.fn(async()=>clear);
  await runPhotoReview({claim:async()=>[job],cached,finish},async()=>({bytes:Buffer.from('x'),mime:'image/png',hash:raw}),review);
  expect(cached).toHaveBeenCalledWith(photoReviewCacheKey(raw));expect(photoReviewCacheKey(raw)).not.toBe(raw);expect(review).toHaveBeenCalledOnce();
 });
});

it('stops starting batches after 30 seconds to leave time for budget/storage timeouts within 300 seconds',async()=>{
 const now=vi.spyOn(Date,'now').mockReturnValueOnce(1000).mockReturnValue(32001);
 const request=vi.fn(async(url:Parameters<typeof fetch>[0])=>{const path=String(url);if(path.includes('photo_review_claim'))return Response.json([job,{...job,id:2},{...job,id:3}]);if(path.includes('photo_review_finish'))return Response.json(true);return new Response('not an image',{headers:{'content-type':'text/plain'}});});
 try{const r=await photoReviewEndpoint('GET','Bearer '+'s'.repeat(32),{PHOTO_REVIEW_ENABLED:'on',CRON_SECRET:'s'.repeat(32),SUPABASE_URL:'https://fixture.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'fictional',OPENAI_API_KEY:'fictional',PHOTO_REVIEW_MODEL},request);expect(r.status).toBe(200);expect(r.body).toMatchObject({processed:3,pending:3,continuationSuggested:true});expect(request.mock.calls.filter(([url])=>String(url).includes('photo_review_claim'))).toHaveLength(1);expect(request.mock.calls.some(([url])=>String(url).includes('api.openai.com'))).toBe(false);}finally{now.mockRestore();}
});
