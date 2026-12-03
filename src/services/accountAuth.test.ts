// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ create: vi.fn(), exchange: vi.fn(), login: vi.fn(), logout: vi.fn(), navigate: vi.fn() }));
vi.mock('./authRecovery', async (original) => ({...await original<typeof import('./authRecovery')>(), navigateToOAuth: mock.navigate}));
vi.mock('@supabase/supabase-js', () => ({ createClient: mock.create }));
beforeEach(() => {
  vi.resetModules(); vi.clearAllMocks(); localStorage.clear(); window.history.replaceState(null, '', '/');
  vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co'); vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'public-test');
  mock.exchange.mockImplementation(async()=>{const session={access_token:'fixture-access',refresh_token:'fixture-refresh',user:{id:'fixture-account'}};localStorage.setItem('machiAccountAuth.v1',JSON.stringify(session));return{data:{session},error:null};}); mock.login.mockResolvedValue({ data:{url:'https://example.supabase.co/auth/v1/authorize?provider=google'}, error: null }); mock.logout.mockResolvedValue({ error: null });
  mock.create.mockReturnValue({ auth: { exchangeCodeForSession: mock.exchange, signInWithOAuth: mock.login, signOut: mock.logout } });
});
describe('isolated account auth', () => {
  it('separates persistent PKCE account storage from guest transport', async () => {
    const account = await import('./accountAuth'); const guest = await import('./supabase');
    account.getAccountClient(); guest.getSupabaseClient();
    expect(mock.create.mock.calls[0][2].auth).toMatchObject({ persistSession: true, autoRefreshToken: true, storageKey: 'machiAccountAuth.v1', flowType: 'pkce', detectSessionInUrl: false });
    expect(mock.create.mock.calls[1][2].auth).toMatchObject({ persistSession: false, autoRefreshToken: false, detectSessionInUrl: false });
    expect(mock.create.mock.calls[0][2].auth.storageKey).not.toBe(mock.create.mock.calls[1][2].auth.storageKey);
  });
  it('exchanges a callback once, removes sensitive URL parameters and preserves guest data', async () => {
    localStorage.setItem('machiTakarabakoExp', '320');
    window.history.replaceState(null, '', '/?account=1&auth_callback=1&code=test-code');
    const auth = await import('./accountAuth');
    expect(auth.isAccountPage()).toBe(true);
    await Promise.all([auth.initializeAccount(), auth.initializeAccount()]);
    expect(mock.exchange).toHaveBeenCalledExactlyOnceWith('test-code');
    expect(location.search).toBe('?account=1'); expect(localStorage.getItem('machiTakarabakoExp')).toBe('320');
  });
  it('handles cancellation without exchanging or exposing provider messages', async () => {
    window.history.replaceState(null, '', '/?account=1&auth_callback=1&error=access_denied&error_description=private');
    const auth = await import('./accountAuth');
    await expect(auth.initializeAccount()).rejects.toThrow('ログインが完了');
    expect(mock.exchange).not.toHaveBeenCalled(); expect(location.href).not.toContain('private');
  });
  it('handles expired codes and allows starting a new attempt', async () => {
    window.history.replaceState(null, '', '/?account=1&auth_callback=1&code=expired');
    mock.exchange.mockResolvedValue({ error: new Error('secret') });
    const auth = await import('./accountAuth');
    await expect(auth.initializeAccount()).rejects.toThrow('ログインを始めたブラウザ');
    await auth.loginWithGoogle();
    expect(mock.login).toHaveBeenCalledWith({ provider: 'google', options: { redirectTo: location.origin+'/?account=1&auth_callback=1', queryParams: { prompt: 'select_account' }, skipBrowserRedirect:true } });
  });
  it('reports OAuth start failure and logs out only locally without clearing guest keys', async () => {
    const auth = await import('./accountAuth'); localStorage.setItem('machiTakarabakoActiveAdventure','preserved');
    mock.login.mockResolvedValue({ error: new Error('secret') });
    await expect(auth.loginWithGoogle()).rejects.toThrow('開始できません');
    await auth.logoutAccount(); expect(mock.logout).toHaveBeenCalledWith({ scope: 'local' });
    expect(localStorage.getItem('machiTakarabakoActiveAdventure')).toBe('preserved');
    mock.logout.mockResolvedValue({ error: new Error('offline') });
    await expect(auth.logoutAccount()).rejects.toThrow('ログアウトできません');
  });
  it('only accepts HTTPS Google profile image hosts', async () => {
    const { googleAvatar } = await import('./accountAuth');
    expect(googleAvatar('https://lh3.googleusercontent.com/a')).toBeTruthy();
    for (const url of ['http://lh3.googleusercontent.com/a','https://googleusercontent.com.evil.test/a','javascript:alert(1)',null]) expect(googleAvatar(url)).toBeUndefined();
  });
});

  it('creates only one account client and supplies the same explicit persistent storage',async()=>{const auth=await import('./accountAuth');expect(auth.getAccountClient()).toBe(auth.getAccountClient());expect(mock.create).toHaveBeenCalledOnce();const storage=mock.create.mock.calls[0][2].auth.storage;expect(storage.getItem).toBeTypeOf('function');expect(storage.setItem).toBeTypeOf('function');expect(storage.removeItem).toBeTypeOf('function');});

it('refuses successful OAuth responses that have no persistent session without modifying names or EXP',async()=>{window.history.replaceState(null,'','/?account=1&auth_callback=1&code=fixture');localStorage.setItem('machiAdventurerProfiles.v1','preserved');localStorage.setItem('machiTakarabakoExp','100');mock.exchange.mockResolvedValue({data:{session:{access_token:'fixture-access',refresh_token:'fixture-refresh',user:{id:'fixture-account'}}},error:null});const auth=await import('./accountAuth');await expect(auth.initializeAccount()).rejects.toThrow('保存を確認できません');expect(localStorage.getItem('machiAdventurerProfiles.v1')).toBe('preserved');expect(localStorage.getItem('machiTakarabakoExp')).toBe('100');});

it('allows session restoration retry after a failed consumed callback without exchanging the code twice',async()=>{window.history.replaceState(null,'','/?account=1&auth_callback=1&code=fixture');mock.exchange.mockResolvedValue({data:{session:null},error:Error('fixture-failure')});const auth=await import('./accountAuth');await expect(auth.initializeAccount()).rejects.toThrow('ログインを確認できません');await expect(auth.initializeAccount()).resolves.toBeUndefined();expect(mock.exchange).toHaveBeenCalledOnce();expect(location.href).not.toContain('fixture');});

it('releases a stalled OAuth attempt, prevents overlap and ignores its late redirect without clearing records',async()=>{
  const auth=await import('./accountAuth'); vi.useFakeTimers();
  localStorage.setItem('machiTakarabakoExp','320');
  let resolve!: (v:any)=>void; mock.login.mockImplementation(()=>new Promise(r=>{resolve=r;}));
  try {
    const result=expect(auth.loginWithGoogle()).rejects.toThrow('時間がかかっています');
    await vi.advanceTimersByTimeAsync(15000); await result;
    await expect(auth.loginWithGoogle()).rejects.toThrow('前の認証処理');
    expect(mock.login).toHaveBeenCalledOnce();
    resolve({data:{url:'https://example.supabase.co/auth/v1/authorize?provider=google'},error:null});
    await Promise.resolve(); expect(mock.navigate).not.toHaveBeenCalled();
    expect(localStorage.getItem('machiTakarabakoExp')).toBe('320');
    mock.login.mockResolvedValue({data:{url:'https://example.supabase.co/auth/v1/authorize?provider=google'},error:null});
    await auth.loginWithGoogle();expect(mock.navigate).toHaveBeenCalledOnce();
  } finally {vi.useRealTimers();}
});
it('rejects an unexpected OAuth destination without navigating',async()=>{
  const auth=await import('./accountAuth');mock.login.mockResolvedValue({data:{url:'https://untrusted.example/auth/v1/authorize'},error:null});
  await expect(auth.loginWithGoogle()).rejects.toThrow('移動先');expect(mock.navigate).not.toHaveBeenCalled();
});

it('keeps standalone OAuth in the initiating origin with PKCE and no popup',async()=>{
 Object.defineProperty(navigator,'standalone',{configurable:true,value:true});
 try {const auth=await import('./accountAuth');await auth.loginWithGoogle();
 expect(mock.login.mock.calls[0][0].options.redirectTo).toBe(location.origin+'/?account=1&auth_callback=1');
 expect(mock.navigate).toHaveBeenCalledWith('https://example.supabase.co/auth/v1/authorize?provider=google');
 expect(mock.create.mock.calls[0][2].auth.flowType).toBe('pkce');
 } finally {Object.defineProperty(navigator,'standalone',{configurable:true,value:undefined});}
});
