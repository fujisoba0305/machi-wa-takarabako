// @vitest-environment jsdom
import React from 'react';
import {act,Simulate} from 'react-dom/test-utils';
import {createRoot} from 'react-dom/client';
import {it,expect,vi} from 'vitest';
const sdk=vi.hoisted(()=>({session:vi.fn(),login:vi.fn(),navigate:vi.fn()}));
vi.mock('@supabase/supabase-js',()=>({createClient:()=>({auth:{getSession:sdk.session,signInWithOAuth:sdk.login,onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})}})}));
vi.mock('../services/authRecovery',async original=>({...await original<typeof import('../services/authRecovery')>(),navigateToOAuth:sdk.navigate}));
import {StartupRegistration} from './StartupRegistration';
import {saveAdventurerProfile} from '../features/adventurerProfile';
it('uses the real auth recovery from the formal startup UI and preserves records through retry and restoration',async()=>{
 vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);vi.stubEnv('VITE_SUPABASE_URL','https://example.supabase.co');vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY','public-fixture');
 localStorage.clear();sessionStorage.clear();window.history.replaceState(null,'','/');
 localStorage.setItem('machiTakarabakoExp','320');localStorage.setItem('machiTakarabakoDiscoveredTreasures','preserved-history');
 saveAdventurerProfile(localStorage,'fixture-owner',{name:'保存した冒険者',started:true});const profile=localStorage.getItem('machiAdventurerProfiles.v1');
 const box=document.createElement('div');document.body.append(box);let root=createRoot(box);const start=vi.fn();
 sdk.session.mockResolvedValue({data:{session:null},error:null});
 let settle!:(value:any)=>void;sdk.login.mockImplementation(()=>new Promise(resolve=>{settle=resolve;}));
 try {
  await act(async()=>root.render(<StartupRegistration recoveredName="" onStart={start}/>));
  vi.useFakeTimers();const login=()=>Array.from(box.querySelectorAll('button')).find(b=>b.textContent==='Googleでログインして始める')!;
  await act(async()=>Simulate.click(login()));expect(login().disabled).toBe(true);
  await act(async()=>vi.advanceTimersByTimeAsync(15000));expect(login().disabled).toBe(false);expect(box.textContent).toContain('保存データを消さず再読み込み');
  settle({data:{url:'https://example.supabase.co/auth/v1/authorize?provider=google'},error:null});await act(async()=>{});expect(sdk.navigate).not.toHaveBeenCalled();
  sdk.login.mockResolvedValue({data:{url:'https://example.supabase.co/auth/v1/authorize?provider=google'},error:null});
  await act(async()=>Simulate.click(login()));expect(sdk.navigate).toHaveBeenCalledOnce();
  expect(sdk.login.mock.calls[1][0].options).toMatchObject({skipBrowserRedirect:true,redirectTo:location.origin+'/?account=1&auth_callback=1'});
  await act(async()=>root.unmount());root=createRoot(box);
  sdk.session.mockResolvedValue({data:{session:{user:{id:'fixture-owner'},expires_at:Date.now()/1000+3600}},error:null});
  await act(async()=>root.render(<StartupRegistration recoveredName="" onStart={start}/>));expect(start).toHaveBeenCalledWith('保存した冒険者');
  expect(localStorage.getItem('machiTakarabakoExp')).toBe('320');expect(localStorage.getItem('machiTakarabakoDiscoveredTreasures')).toBe('preserved-history');expect(localStorage.getItem('machiAdventurerProfiles.v1')).toBe(profile);
 } finally {await act(async()=>root.unmount());box.remove();vi.useRealTimers();vi.unstubAllEnvs();vi.unstubAllGlobals();}
});
