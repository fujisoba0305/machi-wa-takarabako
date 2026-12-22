import {requireAdditionalImageSupport} from './services/treasures';
// @vitest-environment jsdom
import React from 'react';
import { act, Simulate } from 'react-dom/test-utils';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { ACTIVE_ADVENTURE_KEY, AdventureSession, type ActiveAdventure } from './features/activeAdventure';
import { DATE_ADVENTURE_KEY, DateAdventureSession } from './features/dateAdventure';
import { navigateAdventureMap } from './features/googleMaps';
import { createTreasure, incrementTreasureDiscovery } from './services/treasures';
import { submitTreasureRating } from './services/treasureRatings';
import { uploadTreasureImage, deleteTreasureImage } from './services/treasureImages';
import { saveDiagnostic, TreasureSaveError } from './features/treasureSaveDiagnostics';

vi.mock('./services/treasures', () => ({ createTreasure: vi.fn(), requireAdditionalImageSupport:vi.fn().mockResolvedValue(undefined).mockResolvedValue(undefined),
  incrementTreasureDiscovery: vi.fn().mockResolvedValue(1), getTreasures: vi.fn().mockResolvedValue([]) }));
vi.mock('./services/treasureImages', () => ({ uploadTreasureImage: vi.fn().mockResolvedValue({ path: 'test.jpg', publicUrl: 'https://example.com/test.jpg' }), deleteTreasureImage: vi.fn() }));
vi.mock('./services/treasureRatings', () => ({ getTreasureRatingSummary: vi.fn().mockResolvedValue({ averageRating: 0, ratingCount: 0 }), getTreasureRatingSummaries: vi.fn().mockResolvedValue({}), submitTreasureRating: vi.fn() }));
vi.mock('./features/googleMaps', async importOriginal => ({ ...await importOriginal<typeof import('./features/googleMaps')>(), navigateAdventureMap: vi.fn() }));
vi.mock('./services/myPosts',()=>({loadMyPosts:vi.fn(async()=>({items:[],next:null}))}));
vi.mock('./components/TreasureCollection', () => ({ TreasureCollection: () => <div>宝物図鑑</div> }));
let container: HTMLDivElement;
let root: Root;
let latitude: number;
let accuracy: number;
let failGPS: boolean;
let deferGPS: boolean;
let pendingGPS: PositionCallback | null;
const geolocation = vi.fn((success: PositionCallback, fail: PositionErrorCallback | null) => {
  if (deferGPS) { pendingGPS = success; return; }
  if (failGPS) { fail?.({ code: 1 } as GeolocationPositionError); return; }
  success(fix());
});
function fix(): GeolocationPosition { return { coords: { latitude, longitude: 139, accuracy }, timestamp: Date.now() } as GeolocationPosition; }
function button(text: string) {
  const match = [...container.querySelectorAll<HTMLElement & {disabled?:boolean}>('button,a.walking-navigate')].find(b => b.textContent?.includes(text));
  if (!match) throw Error('Missing button: ' + text);
  return match;
}
async function click(text: string) { if(text==='宝物を見つけた！'){await act(async()=>button('ホーム').click());text='今いる場所を宝物にする';}if(text==='宝物を発見！')text='今いる場所を宝物にする';await act(async () => { button(text).click(); }); }
async function mount() { if (localStorage.getItem(ACTIVE_ADVENTURE_KEY) || localStorage.getItem(DATE_ADVENTURE_KEY)) { const {saveAdventurerProfile}=await import('./features/adventurerProfile');saveAdventurerProfile(localStorage,'regression-account',{name:'冒険者',started:true}); } container = document.createElement('div'); document.body.appendChild(container); root = createRoot(container); await act(async () => { root.render(<App />); }); }
async function reload() { await act(async () => root.unmount()); container.remove(); await mount(); }
function saved() { return JSON.parse(localStorage.getItem(ACTIVE_ADVENTURE_KEY)!) as ActiveAdventure; }
async function seed(treasure = false) {
  const session = new AdventureSession(localStorage);
  await session.start({ kind: treasure ? 'treasure' : 'normal', id: treasure ? '7' : 'node:1', latitude: 35, longitude: 139 }, {
    spot: treasure ? null : { type: 'node', id: 1, lat: 35, lon: 139, tags: { name: '森の公園' } },
    treasure: treasure ? { id: 7, latitude: 35, longitude: 139, name: '緑の宝物', comment: '', category: '📷 写真スポット', image_url: 'https://example.com/destination.jpg' } : null,
    choices: { distance: '1km', mood: 'リラックス', budget: '無料', time: '', foodGenre: '', dateGenre: '', eventGenre: '', shrineGenre: '' }, distanceKm: 0.8, playerName: '冒険者',
  }, async () => 1250);
  return saved();
}
beforeEach(() => {
  localStorage.clear(); vi.clearAllMocks(); latitude = 35; accuracy = 10; failGPS = false; deferGPS = false; pendingGPS = null;
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('alert', vi.fn());
  window.scrollTo = vi.fn();
  Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition: geolocation } });
  URL.createObjectURL = vi.fn(() => 'blob:test'); URL.revokeObjectURL = vi.fn();
});
afterEach(async () => { if (root) await act(async () => root.unmount()); container?.remove(); vi.unstubAllGlobals(); });

describe('walking and treasure registration screens', () => {
  it.each([false, true])('preserves verified date progress while registering and returning (waypoint=%s)', async verified => {
    const date = new DateAdventureSession(localStorage);
    await date.start({ waypoint: { type: 'node', id: 1, lat: 35, lon: 139, tags: { name: 'パン屋', shop: 'bakery' } },
      final: { type: 'node', id: 2, lat: 35.005, lon: 139, tags: { name: 'カフェ', amenity: 'cafe' } },
      choices: { mood: 'デート', distance: '？km', dateGenre: '食べ歩き' }, playerName: '冒険者', distanceKm: 1 });
    if (verified) await date.arrive('waypoint', date.current?.id);
    const original = localStorage.getItem(DATE_ADVENTURE_KEY);
    await mount(); await click('ホーム'); await click('宝物を発見！');
    await act(async () => {
      Simulate.change(container.querySelector('input[placeholder="例：路地裏の小さな喫茶店"]')!, { target: { value: '道中の宝物' } } as never);
      Simulate.change(container.querySelector('select')!, { target: { value: '📷 写真スポット' } } as never);
    });
    await act(async () => Simulate.submit(container.querySelector('form')!));
    expect(container.textContent).toContain('宝物を登録しました');
    await click('冒険の続きに戻る');
    expect(container.querySelector('.result-screen')).not.toBeNull();
    expect(localStorage.getItem(DATE_ADVENTURE_KEY)).toBe(original);
    expect(container.textContent).toContain(verified ? '経由地のGPS到着を確認しました' : '経由地に到着した');
    await reload(); expect(localStorage.getItem(DATE_ADVENTURE_KEY)).toBe(original);
    expect(container.querySelector('.result-screen')).not.toBeNull();
    expect(localStorage.getItem('machiTakarabakoExp')).toBe('0');
  });
  it.each(['upload', 'db-rejected', 'db-unknown'])('keeps the adventure and diagnoses photographed save failure: %s', async stage => {
    const original = await seed(); await mount(); await click('宝物を見つけた！');
    if (stage === 'upload') vi.mocked(uploadTreasureImage).mockRejectedValueOnce(new TreasureSaveError(saveDiagnostic({ status: 413 }, 'image_upload')));
    if (stage === 'db-rejected') vi.mocked(createTreasure).mockRejectedValueOnce(new TreasureSaveError(saveDiagnostic({ code: '42501', status: 403 }, 'db_insert')));
    if (stage === 'db-unknown') vi.mocked(createTreasure).mockRejectedValueOnce(new Error('connection lost'));
    await act(async () => {
      Simulate.change(container.querySelector('input[placeholder="例：路地裏の小さな喫茶店"]')!, { target: { value: '春日局乃像' } } as never);
      Simulate.change(container.querySelector('select')!, { target: { value: '📷 写真スポット' } } as never);
      Simulate.change(container.querySelector('input[type="file"]')!, { target: { files: [new File(['photo'], 'private.jpg', { type: 'image/jpeg' })] } } as never);
    });
    // Submit after the form changes have rendered.
    await act(async () => Simulate.submit(container.querySelector('form')!));
    expect(saved()).toEqual(original);
    expect(container.textContent).toContain(stage === 'upload' ? 'image_upload' : 'db_insert');
    if (stage === 'upload') expect(createTreasure).not.toHaveBeenCalled();
    if (stage === 'db-rejected') expect(deleteTreasureImage).toHaveBeenCalledWith('test.jpg','regression-account');
    else expect(deleteTreasureImage).not.toHaveBeenCalled();
    if (stage === 'db-unknown') expect(container.textContent).toContain('再送する前に図鑑');
    expect(container.textContent).not.toContain('private.jpg');
    await click('冒険の続きに戻る'); expect(saved()).toEqual(original);
  });
  it('restores the walking screen, departure route and mission without requesting GPS', async () => {
    await seed(); geolocation.mockClear(); await mount();
    expect(container.textContent).toContain('ウォーキング中！');
    expect(container.textContent).toContain('森の公園'); expect(container.textContent).toContain('約1.3km');
    expect(container.textContent).toContain('目的地までの道で、気になるお店・看板・景色を1つ見つけよう！');
    expect(geolocation).not.toHaveBeenCalled();
  });
  it('registers a photographed treasure and resumes the exact same adventure', async () => {
    const original = await seed(); await mount(); await click('宝物を見つけた！');
    expect(container.textContent).toContain('ここを宝物として残そう');
    await act(async () => {
      Simulate.change(container.querySelector('input[placeholder="例：路地裏の小さな喫茶店"]')!, { target: { value: '途中で見つけた看板' } } as never);
      Simulate.change(container.querySelector('select')!, { target: { value: '📷 写真スポット' } } as never);
      Simulate.change(container.querySelector('input[type="file"]')!, { target: { files: [new File(['photo'], 'test.jpg', { type: 'image/jpeg' })] } } as never);
    });
    await act(async () => { Simulate.submit(container.querySelector('form')!); });
    expect(uploadTreasureImage).toHaveBeenCalledOnce(); expect(vi.mocked(createTreasure).mock.calls[0][0]).toEqual(expect.objectContaining({ name: '途中で見つけた看板', category: '📷 写真スポット', image_url: 'https://example.com/test.jpg' }));
    expect(container.textContent).toContain('宝物を登録しました'); expect(saved()).toEqual(original);
    await click('冒険の続きに戻る'); expect(container.textContent).toContain('ウォーキング中！');
    expect(container.textContent).toContain('森の公園'); expect(saved()).toEqual(original);
    await click('ナビを開始する'); await click('ナビを再開する');
    expect(navigateAdventureMap).not.toHaveBeenCalled();
    const href=container.querySelector<HTMLAnchorElement>('a.walking-navigate')!.href;expect(new URL(href).searchParams.get('destination')).toBe(original.target.latitude+','+original.target.longitude);
    expect(container.querySelector('a.walking-navigate')?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(saved()).toEqual({...original,navigationOpenedAt:expect.any(Number)}); expect(localStorage.getItem('machiTakarabakoExp')).toBe('0');
  });
  it('returns from cancellation and from home without resetting the adventure', async () => {
    const original = await seed(); await mount(); await click('宝物を見つけた！'); await click('冒険の続きに戻る');
    await click('ホーム'); await click('冒険の続きに戻る'); expect(saved()).toEqual(original);
    expect(container.textContent).toContain('ウォーキング中！');
  });
  it('restores the original adventure after reload while registering', async () => {
    const original = await seed(); await mount(); await click('宝物を見つけた！'); await reload();
    expect(container.textContent).toContain('ウォーキング中！'); expect(saved()).toEqual(original);
  });
  it('preserves home return when registering outside an adventure', async () => {
    const complete = await seed(); localStorage.setItem(ACTIVE_ADVENTURE_KEY, JSON.stringify({ ...complete, rewardClaimed: true, completedAt: Date.now(), arrival: complete.departure }));
    await mount(); await click('ホーム'); await click('宝物を発見！');
    expect(container.textContent).toContain('ここを宝物として残そう');
    expect(container.textContent).not.toContain('冒険の続きに戻る');
    await click('キャンセル'); expect(container.querySelector('.home-screen')).not.toBeNull();
  });
  it.each(['far', 'accuracy', 'denied'])('gives no reward for %s and supports retry', async reason => {
    const original = await seed(true); await mount();
    if (reason === 'far') latitude = 35.01;
    if (reason === 'accuracy') accuracy = 51;
    if (reason === 'denied') failGPS = true;
    await click('到着した！'); expect(saved()).toEqual(original);
    expect(localStorage.getItem('machiTakarabakoExp')).toBe('0');
    expect(localStorage.getItem('machiTakarabakoDiscoveredTreasures')).toBeNull();
    expect(incrementTreasureDiscovery).not.toHaveBeenCalled();
    expect(container.querySelector('.arrival-screen')).toBeNull();
    latitude = 35; accuracy = 50; failGPS = false; await click('到着した！');
    expect(saved().rewardClaimed).toBe(true); expect(localStorage.getItem('machiTakarabakoExp')).toBe('30');
  });
  it.each([false, true])('rewards once after return from registration, including after reload (treasure=%s)', async treasure => {
    await seed(treasure); await mount(); await click('宝物を見つけた！'); await click('冒険の続きに戻る');
    deferGPS = true; await click('到着した！'); expect(button('現在地を確認中').disabled).toBe(true);
    await act(async () => { pendingGPS!(fix()); });
    expect(localStorage.getItem('machiTakarabakoExp')).toBe(treasure ? '30' : '20');
    expect(localStorage.getItem('machiTakarabakoAdventureCount')).toBe('1');
    expect(incrementTreasureDiscovery).toHaveBeenCalledTimes(treasure ? 1 : 0);
    if (treasure) expect(JSON.parse(localStorage.getItem('machiTakarabakoDiscoveredTreasures')!)[0].treasureId).toBe(7);
    expect(container.querySelector('.arrival-screen')).not.toBeNull();
    expect(container.querySelector('.arrival-exp')?.textContent).toContain(treasure ? '+30' : '+20');
    await act(async () => Simulate.animationEnd(container.querySelector('.arrival-chest-lid')!));
    await reload(); expect(container.querySelector('.walking-screen')).toBeNull();
    expect(container.querySelector('.arrival-screen')).not.toBeNull();
    expect(localStorage.getItem('machiTakarabakoExp')).toBe(treasure ? '30' : '20');
    expect(incrementTreasureDiscovery).toHaveBeenCalledTimes(treasure ? 1 : 0);
  });

  it('keeps the adventure and registration form if saving the new treasure fails', async () => {
    const original = await seed(); await mount(); await click('宝物を見つけた！');
    vi.mocked(createTreasure).mockRejectedValueOnce(new Error('offline'));
    await act(async () => {
      Simulate.change(container.querySelector('input[placeholder="例：路地裏の小さな喫茶店"]')!, { target: { value: '看板' } } as never);
      Simulate.change(container.querySelector('select')!, { target: { value: '📷 写真スポット' } } as never);
    });
    await act(async () => Simulate.submit(container.querySelector('form')!));
    expect(container.textContent).toContain('宝物を保存できませんでした');
    expect(saved()).toEqual(original); await click('冒険の続きに戻る');
    expect(container.textContent).toContain('森の公園');
  });
  it('shows a destination photograph when available and hides a failed image', async () => {
    await seed(true); await mount();
    const image = container.querySelector('.walking-destination-photo')!;
    expect(image.getAttribute('src')).toBe('https://example.com/destination.jpg');
    await act(async () => Simulate.error(image));
    expect(container.querySelector('.walking-destination-photo')).toBeNull();
    expect(container.textContent).toContain('緑の宝物');
  });

  it('does not reward a pending arrival after leaving the walking screen', async () => {
    const original = await seed(); await mount(); deferGPS = true; await click('到着した！'); await click('ホーム');
    await act(async () => pendingGPS!(fix())); expect(saved()).toEqual(original);
    expect(localStorage.getItem('machiTakarabakoExp')).toBe('0');
  });
  it('opens the recorded adventure, returns home and starts the next selection without awarding again', async () => {
    await seed(); await mount(); await click('到着した！');
    expect(container.querySelector('.arrival-screen')).not.toBeNull();
    expect(container.textContent).toContain('出発時の徒歩ルート距離');
    expect(container.textContent).toContain('約1.3km');
    expect(container.textContent).toContain('実際に歩いた距離ではありません');
    await click('ホームに戻る'); expect(container.querySelector('.home-screen')).not.toBeNull();
    await reload(); await click('次の冒険に行く');
    expect(container.querySelector('.condition-screen')).not.toBeNull();
    expect(localStorage.getItem('machiTakarabakoExp')).toBe('20');
  });
  it('keeps the existing rating form and submission after treasure arrival', async () => {
    vi.mocked(submitTreasureRating).mockResolvedValueOnce({ averageRating: 5, ratingCount: 1 });
    await seed(true); await mount(); await click('到着した！');
    expect(container.querySelector('.arrival-rank')).not.toBeNull();
    await click('この宝物を評価する');
    expect(container.querySelector('.treasure-rating-panel')).not.toBeNull();
    await act(async () => container.querySelector<HTMLButtonElement>('button[aria-label="5つ星"]')!.click());
    await click('評価を送信する'); expect(submitTreasureRating).toHaveBeenCalledWith(7, 5);
    expect(container.textContent).toContain('評価ありがとう');
    expect(localStorage.getItem('machiTakarabakoExp')).toBe('30');
  });

});

it('opens MyPage during an adventure and returns without changing guest records', async () => {
  const adventure = await seed(); await mount();
  const before = { ...localStorage };
  await click('マイページ');
  expect(container.querySelector('.my-page')).not.toBeNull();
  expect(container.querySelector<HTMLButtonElement>('.my-page-login')!.disabled).toBe(true);
  await click('冒険に戻る');
  expect(container.querySelector('.walking-screen')).not.toBeNull();
  expect(saved()).toEqual(adventure); expect({ ...localStorage }).toEqual(before);
});

// These regressions run after a restored Google session; no live auth or GPS service is contacted.
vi.mock('./services/accountAuth', () => ({
 isAccountPage: () => false, initializeAccount: async () => {}, loginWithGoogle: vi.fn(), logoutAccount: vi.fn(), googleAvatar: () => undefined,
 getAccountClient: () => ({auth: {getSession: async () => ({data: {session: {user: {id: 'regression-account', user_metadata: {}}, expires_at: Date.now()/1000+3600}}, error: null}), onAuthStateChange: () => ({data: {subscription: {unsubscribe: vi.fn()}}})}}),
}));

it('uses the verified arrival fix on home and keeps category/menu navigation consistent',async()=>{
 await seed();await mount();await click('到着した！');await click('ホームに戻る');
 expect(container.textContent).toContain('現在地を確認しました');expect(container.textContent).not.toContain('たからんを押して現在地を取得');
 geolocation.mockClear();await click('公園・自然');expect(container.querySelector('.condition-screen')).not.toBeNull();expect(geolocation).not.toHaveBeenCalled();
 await click('ホーム');await click('距離と気分から宝物を探す');expect(container.querySelector('.condition-screen')).not.toBeNull();
 await click('ホーム');await act(async()=>container.querySelector<HTMLButtonElement>('.bottom-nav button:nth-child(3)')!.click());expect(container.querySelector('.condition-screen')).not.toBeNull();expect(alert).not.toHaveBeenCalled();expect(localStorage.getItem('machiTakarabakoExp')).toBe('20');
});
it('allows condition selection after reload but requires fresh GPS at the coin, keeping rewards on failure',async()=>{
 const complete=await seed();localStorage.setItem(ACTIVE_ADVENTURE_KEY,JSON.stringify({...complete,rewardClaimed:true,completedAt:Date.now(),arrival:complete.departure}));await mount();await click('ホーム');geolocation.mockClear();
 await click('カフェ');expect(container.querySelector('.condition-screen')).not.toBeNull();expect(geolocation).not.toHaveBeenCalled();await click('1km');await click('冒険コインを作る');failGPS=true;await click('ガチャを回しに行こう！');
 expect(geolocation).toHaveBeenCalledOnce();expect(container.querySelector('.gacha-screen')).toBeNull();expect(container.textContent).toContain('位置情報が許可されていません');expect(saved().rewardClaimed).toBe(true);
});

it('can remove an oversized rejected photo and retry without losing the name or adventure',async()=>{
 const original=await seed();await mount();await click('宝物を見つけた！');vi.mocked(uploadTreasureImage).mockRejectedValueOnce(new TreasureSaveError(saveDiagnostic({status:413},'image_upload')));
 await act(async()=>{Simulate.change(container.querySelector('input[placeholder="例：路地裏の小さな喫茶店"]')!,{target:{value:'残す名前'}} as never);Simulate.change(container.querySelector('select')!,{target:{value:'📷 写真スポット'}} as never);Simulate.change(container.querySelector('input[type="file"]')!,{target:{files:[new File(['photo'],'photo.jpg',{type:'image/jpeg'})]}} as never);});
 await act(async()=>Simulate.submit(container.querySelector('form')!));expect(container.textContent).toContain('1枚5MB');expect(createTreasure).not.toHaveBeenCalled();await click('写真を外す');
 expect(container.querySelector<HTMLInputElement>('input[placeholder="例：路地裏の小さな喫茶店"]')!.value).toBe('残す名前');await act(async()=>Simulate.submit(container.querySelector('form')!));expect(vi.mocked(createTreasure).mock.calls[0][0]).toEqual(expect.objectContaining({name:'残す名前',image_url:null}));expect(uploadTreasureImage).toHaveBeenCalledOnce();expect(saved()).toEqual(original);
});

async function selectTwoPhotos(){await act(async()=>{Simulate.change(container.querySelector('input[placeholder="例：路地裏の小さな喫茶店"]')!,{target:{value:'2枚の宝物'}} as never);Simulate.change(container.querySelector('select')!,{target:{value:'📷 写真スポット'}} as never);Simulate.change(container.querySelectorAll('input[type="file"]')[0],{target:{files:[new File(['first'],'first.jpg',{type:'image/jpeg'})]}} as never);});await act(async()=>Simulate.change(container.querySelectorAll('input[type="file"]')[1],{target:{files:[new File(['second'],'second.jpg',{type:'image/jpeg'})]}} as never));}
it('saves representative first and additional second only after schema support is verified',async()=>{const a=await seed();await mount();await click('宝物を見つけた！');await selectTwoPhotos();vi.mocked(uploadTreasureImage).mockResolvedValueOnce({path:'new-first.jpg',publicUrl:'https://example.com/first.jpg'}).mockResolvedValueOnce({path:'new-second.jpg',publicUrl:'https://example.com/second.jpg'});await act(async()=>Simulate.submit(container.querySelector('form')!));expect(requireAdditionalImageSupport).toHaveBeenCalledOnce();expect(vi.mocked(requireAdditionalImageSupport).mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(uploadTreasureImage).mock.invocationCallOrder[0]);expect(vi.mocked(createTreasure).mock.calls[0][0]).toEqual(expect.objectContaining({image_url:'https://example.com/first.jpg',additional_image_url:'https://example.com/second.jpg'}));expect(saved()).toEqual(a);});
it('does not upload either image when the production schema cannot yet store two',async()=>{await seed();await mount();await click('宝物を見つけた！');await selectTwoPhotos();vi.mocked(requireAdditionalImageSupport).mockRejectedValueOnce(new TreasureSaveError(saveDiagnostic({code:'PHOTO_SCHEMA'},'image_prepare')));await act(async()=>Simulate.submit(container.querySelector('form')!));expect(uploadTreasureImage).not.toHaveBeenCalled();expect(createTreasure).not.toHaveBeenCalled();expect(container.textContent).toContain('2枚の写真を保存する準備');expect(container.querySelector<HTMLInputElement>('input[placeholder="例：路地裏の小さな喫茶店"]')!.value).toBe('2枚の宝物');});
it('cleans only the newly uploaded first image if the second upload fails',async()=>{const a=await seed();await mount();await click('宝物を見つけた！');await selectTwoPhotos();vi.mocked(uploadTreasureImage).mockResolvedValueOnce({path:'this-attempt-only.jpg',publicUrl:'https://example.com/new.jpg'}).mockRejectedValueOnce(Error('network'));await act(async()=>Simulate.submit(container.querySelector('form')!));expect(createTreasure).not.toHaveBeenCalled();expect(deleteTreasureImage).toHaveBeenCalledExactlyOnceWith('this-attempt-only.jpg','regression-account');expect(saved()).toEqual(a);expect(container.querySelectorAll('input[type="file"]')).toHaveLength(2);});

it('keeps both selected originals and unlocks the form when partial-upload cleanup is denied',async()=>{const a=await seed();await mount();await click('宝物を見つけた！');await selectTwoPhotos();vi.mocked(uploadTreasureImage).mockResolvedValueOnce({path:'new-only.jpg',publicUrl:'https://example.com/new.jpg'}).mockRejectedValueOnce(new TreasureSaveError(saveDiagnostic({code:'PHOTO_ENCODING'},'image_prepare')));vi.mocked(deleteTreasureImage).mockRejectedValueOnce(new TreasureSaveError(saveDiagnostic({code:'42501'},'image_cleanup')));await act(async()=>Simulate.submit(container.querySelector('form')!));expect(createTreasure).not.toHaveBeenCalled();expect(saved()).toEqual(a);expect(container.querySelector<HTMLInputElement>('input[placeholder="例：路地裏の小さな喫茶店"]')!.value).toBe('2枚の宝物');expect(container.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(false);expect(container.textContent).toContain('元の写真と入力は残っています');expect(deleteTreasureImage).toHaveBeenCalledExactlyOnceWith('new-only.jpg','regression-account');await act(async()=>Simulate.submit(container.querySelector('form')!));expect(vi.mocked(uploadTreasureImage).mock.calls.slice(2).map(([file])=>file.name)).toEqual(['first.jpg','second.jpg']);expect(createTreasure).toHaveBeenCalledOnce();});
it('keeps new images when two-photo INSERT has an unknown outcome instead of risking a broken saved treasure',async()=>{await seed();await mount();await click('宝物を見つけた！');await selectTwoPhotos();vi.mocked(createTreasure).mockRejectedValueOnce(new TreasureSaveError(saveDiagnostic({},'db_insert')));await act(async()=>Simulate.submit(container.querySelector('form')!));expect(deleteTreasureImage).not.toHaveBeenCalled();expect(container.textContent).toContain('再送する前に図鑑で登録済みか確認');expect(container.querySelector<HTMLInputElement>('input[placeholder="例：路地裏の小さな喫茶店"]')!.value).toBe('2枚の宝物');});

it.each([false,true])('adds only a UID-bound verified arrival to the personal book and restores without paying twice (treasure=%s)',async treasure=>{
 const a=await seed(treasure);a.result.discovererUid='regression-account';localStorage.setItem(ACTIVE_ADVENTURE_KEY,JSON.stringify(a));await mount();
 const {PERSONAL_DISCOVERIES_PREFIX,readPersonalDiscoveries}=await import('./features/personalDiscoveries');
 expect(localStorage.getItem(PERSONAL_DISCOVERIES_PREFIX+'regression-account')).toBeNull();
 await click('到着した！');expect(readPersonalDiscoveries(localStorage,'regression-account').records).toHaveLength(1);expect(readPersonalDiscoveries(localStorage,'other-account').records).toHaveLength(0);
 const exp=localStorage.getItem('machiTakarabakoExp'),count=localStorage.getItem('machiTakarabakoAdventureCount');await reload();expect(readPersonalDiscoveries(localStorage,'regression-account').records).toHaveLength(1);expect(localStorage.getItem('machiTakarabakoExp')).toBe(exp);expect(localStorage.getItem('machiTakarabakoAdventureCount')).toBe(count);
});
it('does not add a personal discovery on rejected GPS and opens the book without shared-data or GPS requests',async()=>{
 const a=await seed(true);a.result.discovererUid='regression-account';localStorage.setItem(ACTIVE_ADVENTURE_KEY,JSON.stringify(a));await mount();accuracy=51;await click('到着した！');const {readPersonalDiscoveries}=await import('./features/personalDiscoveries');expect(readPersonalDiscoveries(localStorage,'regression-account').records).toHaveLength(0);
 await click('ホーム');geolocation.mockClear();const {getTreasures}=await import('./services/treasures');vi.mocked(getTreasures).mockClear();await click('図鑑');expect(geolocation).not.toHaveBeenCalled();expect(getTreasures).not.toHaveBeenCalled();
});

it('preserves existing EXP, count, arrival receipt, old book and both UID books across startup and reload',async()=>{
 const a=await seed();const {ADVENTURE_HISTORY_STORAGE_KEY}=await import('./features/adventureHistory');const {PERSONAL_DISCOVERIES_PREFIX}=await import('./features/personalDiscoveries');
 const legacy='[ {"treasureId":7,"firstDiscoveredAt":"2026-10-17T00:00:00Z"} ]';localStorage.setItem('machiTakarabakoExp','280');localStorage.setItem('machiTakarabakoAdventureCount','3');localStorage.setItem(ADVENTURE_HISTORY_STORAGE_KEY,legacy);
 const make=(uid:string)=>JSON.stringify({version:1,discovererUid:uid,records:[]});localStorage.setItem(PERSONAL_DISCOVERIES_PREFIX+'regression-account',make('regression-account'));localStorage.setItem(PERSONAL_DISCOVERIES_PREFIX+'another-account',make('another-account'));
 const keys=['machiTakarabakoExp','machiTakarabakoAdventureCount',ADVENTURE_HISTORY_STORAGE_KEY,ACTIVE_ADVENTURE_KEY,PERSONAL_DISCOVERIES_PREFIX+'regression-account',PERSONAL_DISCOVERIES_PREFIX+'another-account'];const before=keys.map(k=>localStorage.getItem(k));await mount();await click('ホーム');await click('図鑑');await reload();expect(keys.map(k=>localStorage.getItem(k))).toEqual(before);expect(saved()).toEqual(a);
});
it('preserves an unreadable legacy book while new verified discovery and EXP still complete',async()=>{const a=await seed(true);a.result.discovererUid='regression-account';localStorage.setItem(ACTIVE_ADVENTURE_KEY,JSON.stringify(a));const {ADVENTURE_HISTORY_STORAGE_KEY}=await import('./features/adventureHistory');localStorage.setItem(ADVENTURE_HISTORY_STORAGE_KEY,'unreadable-original');await mount();await click('到着した！');const {readPersonalDiscoveries}=await import('./features/personalDiscoveries');expect(localStorage.getItem(ADVENTURE_HISTORY_STORAGE_KEY)).toBe('unreadable-original');expect(localStorage.getItem('machiTakarabakoExp')).toBe('30');expect(readPersonalDiscoveries(localStorage,'regression-account').records).toHaveLength(1);});

// Onsite posting uses a separate gate; arrival/reward behavior above remains unchanged.
it('does not allow destination posting before a verified arrival',async()=>{await seed();await mount();await act(async()=>button('宝物を見つけた！').click());expect(container.querySelector('.treasure-register-form')).toBeNull();expect(container.textContent).toContain('GPS到着確認後');expect(createTreasure).not.toHaveBeenCalled();});
it('posts the unchanged destination only after this UID has arrived and checks GPS again',async()=>{const a=await seed();a.result.discovererUid='regression-account';localStorage.setItem(ACTIVE_ADVENTURE_KEY,JSON.stringify(a));await mount();await click('到着した！');const exp=localStorage.getItem('machiTakarabakoExp'),before=saved();await click('宝物（写真）を投稿する');await act(async()=>{Simulate.change(container.querySelector('input[placeholder="例：路地裏の小さな喫茶店"]')!,{target:{value:'到着した公園'}} as never);Simulate.change(container.querySelector('select')!,{target:{value:'🌳 自然'}} as never);});geolocation.mockClear();await act(async()=>Simulate.submit(container.querySelector('form')!));expect(geolocation).toHaveBeenCalledTimes(2);expect(createTreasure).toHaveBeenCalledWith(expect.objectContaining({latitude:a.target.latitude,longitude:a.target.longitude}),expect.objectContaining({mode:'adventure',uid:'regression-account',fix:expect.objectContaining({accuracy:10})}));expect(saved()).toEqual(before);expect(localStorage.getItem('machiTakarabakoExp')).toBe(exp);});
it('allows a daily discovery from home without an adventure search or reward',async()=>{const {saveAdventurerProfile}=await import('./features/adventurerProfile');saveAdventurerProfile(localStorage,'regression-account',{name:'冒険者',started:true});await mount();await click('今いる場所を宝物にする');expect(container.querySelector('form')).not.toBeNull();expect(container.textContent).toContain('日常の発見');expect(localStorage.getItem(ACTIVE_ADVENTURE_KEY)).toBeNull();expect(Number(localStorage.getItem('machiTakarabakoExp')??0)).toBe(0);});
it('keeps selected photos and all text on a GPS failure and retries only location',async()=>{await seed();await mount();await click('宝物を見つけた！');await selectTwoPhotos();failGPS=true;await act(async()=>Simulate.submit(container.querySelector('form')!));expect(createTreasure).not.toHaveBeenCalled();expect(uploadTreasureImage).not.toHaveBeenCalled();expect(container.querySelector<HTMLInputElement>('input[placeholder="例：路地裏の小さな喫茶店"]')!.value).toBe('2枚の宝物');expect(container.querySelector('select')!.value).toBe('📷 写真スポット');failGPS=false;await click('投稿用の現在地だけ再取得する');await act(async()=>Simulate.submit(container.querySelector('form')!));expect(createTreasure).toHaveBeenCalledOnce();expect(vi.mocked(uploadTreasureImage).mock.calls.map(c=>c[0].name)).toEqual(['first.jpg','second.jpg']);});
it('refuses poor accuracy or moving away, keeping the original posting point and draft',async()=>{await seed();await mount();await click('宝物を見つけた！');await selectTwoPhotos();accuracy=51;await act(async()=>Simulate.submit(container.querySelector('form')!));expect(container.textContent).toContain('50m以内');expect(createTreasure).not.toHaveBeenCalled();accuracy=5;latitude=35.002;await click('投稿用の現在地だけ再取得する');expect(container.textContent).toContain('投稿地点から離れ');expect(container.querySelector<HTMLInputElement>('input[placeholder="例：路地裏の小さな喫茶店"]')!.value).toBe('2枚の宝物');});
it('uses one request id and reuses uploaded photos after an unknown save response',async()=>{const {PostingError}=await import('./features/onsitePosting');await seed();await mount();await click('宝物を見つけた！');await selectTwoPhotos();vi.mocked(createTreasure).mockRejectedValueOnce(new PostingError('POST_NETWORK','通信結果不明',true));await act(async()=>Simulate.submit(container.querySelector('form')!));const first=vi.mocked(createTreasure).mock.calls[0];expect(deleteTreasureImage).not.toHaveBeenCalled();expect(container.querySelector('fieldset')?.disabled).toBe(true);await click('同じ投稿の保存を再確認する');const second=vi.mocked(createTreasure).mock.calls[1];expect(second[0]).toEqual(first[0]);expect(second[1]?.requestId).toBe(first[1]?.requestId);expect(uploadTreasureImage).toHaveBeenCalledTimes(2);});
it('ignores a late posting GPS response after leaving the form',async()=>{await seed();await mount();await click('宝物を見つけた！');await selectTwoPhotos();deferGPS=true;await act(async()=>Simulate.submit(container.querySelector('form')!));await click('ホーム');await act(async()=>pendingGPS!(fix()));expect(createTreasure).not.toHaveBeenCalled();expect(uploadTreasureImage).not.toHaveBeenCalled();});
it('restores the same pending post after reload without attaching it to another UID',async()=>{await seed();const row={name:'復旧する投稿',comment:'保持する説明',category:'📷 写真スポット',latitude:35,longitude:139,image_url:'https://example.com/first.jpg',additional_image_url:'https://example.com/second.jpg'};const requestId='f6fed846-a013-4a60-993e-ce16696625ce';localStorage.setItem('machiPendingOnsitePost.v1:regression-account',JSON.stringify({requestId,mode:'daily',value:row}));localStorage.setItem('machiPendingOnsitePost.v1:other-account','other untouched');await mount();await click('ホーム');await click('今いる場所を宝物にする');expect(container.querySelector<HTMLInputElement>('input[placeholder="例：路地裏の小さな喫茶店"]')!.value).toBe(row.name);expect(container.querySelector('fieldset')?.disabled).toBe(true);await click('同じ投稿の保存を再確認する');expect(createTreasure).toHaveBeenCalledWith(row,expect.objectContaining({requestId,uid:'regression-account'}));expect(uploadTreasureImage).not.toHaveBeenCalled();expect(localStorage.getItem('machiPendingOnsitePost.v1:other-account')).toBe('other untouched');});
it('can resume the draft after a pending GPS retry is abandoned by navigation',async()=>{await seed();await mount();await click('宝物を見つけた！');await selectTwoPhotos();deferGPS=true;await click('投稿用の現在地だけ再取得する');await click('ホーム');await act(async()=>pendingGPS!(fix()));deferGPS=false;await click('今いる場所を宝物にする');expect(container.querySelector<HTMLInputElement>('input[placeholder="例：路地裏の小さな喫茶店"]')!.value).toBe('2枚の宝物');expect(button('投稿用の現在地だけ再取得する').disabled).toBe(false);await click('投稿用の現在地だけ再取得する');expect(createTreasure).not.toHaveBeenCalled();});
it.each(['POST_EXPIRED','POST_STALE'])('preserves two photos, name, description and category and retries after %s',async code=>{const {PostingError}=await import('./features/onsitePosting');await seed();await mount();await click('宝物を見つけた！');await selectTwoPhotos();await act(async()=>Simulate.change(container.querySelector('textarea')!,{target:{value:'消さない説明文'}} as never));vi.mocked(createTreasure).mockRejectedValueOnce(new PostingError(code,'位置確認の期限が切れています。GPSを再取得してください。'));await act(async()=>Simulate.submit(container.querySelector('form')!));expect(container.querySelector<HTMLInputElement>('input[placeholder="例：路地裏の小さな喫茶店"]')!.value).toBe('2枚の宝物');expect(container.querySelector('textarea')!.value).toBe('消さない説明文');expect(container.querySelector('select')!.value).toBe('📷 写真スポット');expect(container.textContent).toContain('GPSを再取得');expect(vi.mocked(uploadTreasureImage).mock.calls.map(c=>c[0].name)).toEqual(['first.jpg','second.jpg']);await click('投稿用の現在地だけ再取得する');await act(async()=>Simulate.submit(container.querySelector('form')!));expect(vi.mocked(uploadTreasureImage).mock.calls.map(c=>c[0].name)).toEqual(['first.jpg','second.jpg','first.jpg','second.jpg']);expect(vi.mocked(createTreasure).mock.calls[1][0]).toMatchObject({name:'2枚の宝物',comment:'消さない説明文',category:'📷 写真スポット'});expect(container.textContent).toContain('宝物を登録しました');});

it('opens the two-tab book only from the collection screen and tracks bottom navigation',async()=>{await seed();await mount();await click('ホーム');const before=localStorage.getItem('machiTakarabakoExp');await click('図鑑');expect(container.querySelectorAll('[role=tab]')).toHaveLength(2);expect(container.querySelector('.bottom-nav button[aria-current=page]')?.textContent).toContain('図鑑');await click('保存済みの冒険図鑑');expect(container.textContent).toContain('宝物図鑑');await click('マイページ');expect(container.querySelectorAll('[role=tab]')).toHaveLength(0);expect(container.querySelector('.bottom-nav button[aria-current=page]')?.textContent).toContain('マイページ');expect(container.textContent).toContain('たからん');expect(localStorage.getItem('machiTakarabakoExp')).toBe(before);});


describe('early walking termination', () => {
  function noRewards() {
    expect(incrementTreasureDiscovery).not.toHaveBeenCalled();
    expect(submitTreasureRating).not.toHaveBeenCalled();
    expect(createTreasure).not.toHaveBeenCalled();
    expect(uploadTreasureImage).not.toHaveBeenCalled();
    expect(localStorage.getItem('machiTakarabakoExp')).toBe('0');
  }
  it('cancels the confirmation without changing the saved walk', async () => {
    await seed(true); await mount(); const original = localStorage.getItem(ACTIVE_ADVENTURE_KEY);
    await click('お散歩を終了');
    expect(container.querySelector('[role="alertdialog"]')?.textContent).toContain('目的地に到着していません。お散歩を終了しますか？');
    await click('散歩に戻る');
    expect(container.querySelector('[role="alertdialog"]')).toBeNull();
    expect(localStorage.getItem(ACTIVE_ADVENTURE_KEY)).toBe(original);
    expect(container.querySelector('.walking-screen')).not.toBeNull(); noRewards();
  });
  it('ends only the current walk, preserves existing records and stays ended after reload', async () => {
    await seed(true); await mount();
    const before = Object.fromEntries(Object.keys(localStorage).filter(k => k !== ACTIVE_ADVENTURE_KEY).map(k => [k, localStorage.getItem(k)]));
    await click('お散歩を終了'); await click('終了する');
    expect(localStorage.getItem(ACTIVE_ADVENTURE_KEY)).toBeNull();
    expect(container.querySelector('.walking-screen')).toBeNull(); noRewards();
    for (const [key, value] of Object.entries(before)) expect(localStorage.getItem(key), key).toBe(value);
    await reload(); expect(localStorage.getItem(ACTIVE_ADVENTURE_KEY)).toBeNull();
    expect(container.querySelector('.walking-screen')).toBeNull(); noRewards();
  });
  it('ends during arrival GPS and ignores its delayed successful response', async () => {
    await seed(true); await mount(); deferGPS = true;
    await click('到着した！'); const late = pendingGPS; expect(late).not.toBeNull();
    await click('お散歩を終了'); await click('終了する');
    await act(async () => late!(fix()));
    expect(localStorage.getItem(ACTIVE_ADVENTURE_KEY)).toBeNull();
    expect(container.querySelector('.walking-screen')).toBeNull();
    expect(container.textContent).not.toContain('到着を確認しました'); noRewards();
  });
  it('keeps the walk and offers retry if local storage cannot remove it', async () => {
    await seed(); await mount(); const original = localStorage.getItem(ACTIVE_ADVENTURE_KEY);
    const remove = vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => { throw Error('blocked'); });
    try {
      await click('お散歩を終了'); await click('終了する');
      expect(container.querySelector('[role="alert"]')?.textContent).toContain('終了を保存できませんでした');
      expect(localStorage.getItem(ACTIVE_ADVENTURE_KEY)).toBe(original);
      expect(container.querySelector('.walking-screen')).not.toBeNull(); noRewards();
    } finally { remove.mockRestore(); }
    await click('終了する'); expect(localStorage.getItem(ACTIVE_ADVENTURE_KEY)).toBeNull();
  });
});
  it.each([false,true])('first navigation, resume, failed launch and reload preserve walk data (treasure=%s)',async treasure=>{const original=await seed(treasure);await mount();expect(container.querySelector('.walking-actions .walking-navigate')?.textContent).toContain('ナビを開始する');expect(container.textContent).toContain('Googleマップで徒歩ルートを表示');const originalSet=Storage.prototype.setItem;const blocked=vi.spyOn(Storage.prototype,'setItem').mockImplementation(function(this:Storage,k,v){if(k===ACTIVE_ADVENTURE_KEY)throw Error('blocked');return originalSet.call(this,k,v);});await click('ナビを開始する');expect(saved()).toEqual(original);blocked.mockRestore();await click('ナビを開始する');const opened=saved();expect(opened).toEqual({...original,navigationOpenedAt:expect.any(Number)});expect(container.textContent).toContain('ナビを再開する');await click('ホーム');await click('冒険の続きに戻る');expect(saved()).toEqual(opened);await reload();expect(container.textContent).toContain('ナビを再開する');expect(saved()).toEqual(opened);await click('お散歩を終了');await click('終了する');await reload();expect(localStorage.getItem(ACTIVE_ADVENTURE_KEY)).toBeNull();expect(container.querySelector('.walking-screen')).toBeNull();});

