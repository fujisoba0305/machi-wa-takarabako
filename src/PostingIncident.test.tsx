// @vitest-environment jsdom
import React from 'react';import {createRoot} from 'react-dom/client';import {act,Simulate} from 'react-dom/test-utils';import {it,expect,vi,beforeEach,afterEach} from 'vitest';import App from './App';import {saveAdventurerProfile} from './features/adventurerProfile';
vi.mock('./services/accountAuth',()=>({isAccountPage:()=>false,initializeAccount:async()=>{},loginWithGoogle:vi.fn(),logoutAccount:vi.fn(),googleAvatar:()=>undefined,getAccountClient:()=>({auth:{getSession:async()=>({data:{session:{user:{id:'incident-fixture',user_metadata:{}},expires_at:Date.now()/1000+3600}},error:null}),onAuthStateChange:()=>({data:{subscription:{unsubscribe:vi.fn()}}})}})}));
vi.mock('./services/treasures',()=>({getTreasures:vi.fn(async()=>[]),createTreasure:vi.fn(),requireAdditionalImageSupport:vi.fn(),incrementTreasureDiscovery:vi.fn()}));
vi.mock('./services/treasureRatings',()=>({getTreasureRatingSummary:vi.fn(async()=>({averageRating:0,ratingCount:0})),getTreasureRatingSummaries:vi.fn(async()=>({})),submitTreasureRating:vi.fn()}));
let box:HTMLDivElement,root:ReturnType<typeof createRoot>;const request=vi.fn();
beforeEach(()=>{localStorage.clear();saveAdventurerProfile(localStorage,'incident-fixture',{name:'調査',started:true});request.mockReset();vi.stubGlobal('fetch',request);for(const key of ['VITE_POST_CATEGORY_HIERARCHY_ENABLED','VITE_MAP_AUTO_PUBLICATION_ENABLED','VITE_PUBLIC_TREASURE_MAP_ENABLED','VITE_SPOT_PHOTO_POSTING_ENABLED'])vi.stubEnv(key,'on');vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);window.scrollTo=vi.fn();Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition:(success:PositionCallback)=>success({coords:{latitude:35,longitude:139,accuracy:10},timestamp:Date.now()} as GeolocationPosition)}});box=document.createElement('div');document.body.append(box);root=createRoot(box);});
afterEach(async()=>{await act(async()=>root.unmount());box.remove();vi.unstubAllGlobals();vi.unstubAllEnvs();});
async function open(){await act(async()=>root.render(<App/>));const b=[...box.querySelectorAll('button')].find(b=>b.textContent?.includes('今いる場所を宝物にする'))!;await act(async()=>b.click());}
async function choose(){await act(async()=>Simulate.change(box.querySelector('.posting-category-picker select')!,{target:{value:'☕ カフェ'}} as any));}
const capabilities={version:1,categoryHierarchy:true,automaticPublication:true,publicMap:true};
it('all production switches ON preserve parent/child categories alongside spot options',async()=>{request.mockImplementation(async(url:string)=>Response.json(url.includes('action=capabilities')?capabilities:url.includes('spot-capabilities')?{enabled:true}:{items:[]}));await open();await choose();expect(box.querySelectorAll('.posting-category-picker select')).toHaveLength(2);expect(box.textContent).toContain('細かいカテゴリー（任意）');expect(box.querySelector('.map-publication-consent')).not.toBeNull();expect(request.mock.calls.some(c=>String(c[0]).includes('spot-capabilities'))).toBe(true);});
it('does not fall back silently when only release-capability communication fails',async()=>{request.mockImplementation(async(url:string)=>{if(url.includes('action=capabilities'))throw Error('simulated communication failure');return Response.json(url.includes('spot-capabilities')?{enabled:true}:{items:[]});});await open();await choose();expect(box.querySelectorAll('.posting-category-picker select')).toHaveLength(2);expect(box.querySelector('.map-publication-consent')).toBeNull();expect(box.textContent).toContain('投稿の設定を確認できませんでした');expect(box.querySelector<HTMLButtonElement>('button[type=submit]')?.disabled).toBe(true);});

it('keeps seven parent categories and selected child while pending, then recovers without resetting input',async()=>{
 let resolve!:(r:Response)=>void;
 request.mockImplementation(async(url:string)=>url.includes('action=capabilities')?new Promise<Response>(done=>{resolve=done;}):Response.json(url.includes('spot-capabilities')?{enabled:true}:{items:[]}));
 await open();const parent=box.querySelector<HTMLSelectElement>('.posting-category-picker select')!;
 expect(parent.options).toHaveLength(8);expect(box.textContent).toContain('投稿の設定を確認しています');await choose();
 const child=box.querySelectorAll('select')[1];await act(async()=>Simulate.change(child,{target:{value:'喫茶店'}} as any));
 const name=box.querySelector<HTMLInputElement>('input[placeholder]')!;await act(async()=>Simulate.change(name,{target:{value:'入力を保持'}} as any));
 await act(async()=>Simulate.submit(box.querySelector('form')!));expect(request.mock.calls.every(c=>!c[1]?.method||c[1].method==='GET')).toBe(true);
 await act(async()=>resolve(Response.json(capabilities)));
 expect(box.querySelectorAll<HTMLSelectElement>('.posting-category-picker select')[1].value).toBe('喫茶店');expect(name.value).toBe('入力を保持');
});

it('retries after failure without clearing parent/child selection, and respects an explicit server OFF',async()=>{
 let failed=true,off=false;
 request.mockImplementation(async(url:string)=>{if(url.includes('action=capabilities')){if(failed)throw Error('offline');return Response.json({...capabilities,categoryHierarchy:!off});}return Response.json(url.includes('spot-capabilities')?{enabled:true}:{items:[]});});
 await open();await choose();const child=box.querySelectorAll<HTMLSelectElement>('.posting-category-picker select')[1];await act(async()=>Simulate.change(child,{target:{value:'喫茶店'}} as any));
 failed=false;await act(async()=>[...box.querySelectorAll('button')].find(b=>b.textContent==='投稿設定を再確認する')!.click());
 expect(box.querySelectorAll<HTMLSelectElement>('.posting-category-picker select')[1].value).toBe('喫茶店');expect(box.textContent).not.toContain('投稿の設定を確認できませんでした');
 // A fresh confirmed OFF response must remain authoritative.
 await act(async()=>root.unmount());box.remove();box=document.createElement('div');document.body.append(box);root=createRoot(box);off=true;await open();await choose();expect(box.querySelectorAll('.posting-category-picker select')).toHaveLength(1);
});
