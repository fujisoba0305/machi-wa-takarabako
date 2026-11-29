import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ACTIVE_ADVENTURE_KEY, AdventureSession, requestAdventurePosition } from './activeAdventure';
let success: PositionCallback;
const fix = () => ({ coords: { latitude: 35, longitude: 139, accuracy: 10 }, timestamp: Date.now() } as GeolocationPosition);
const target = { kind: 'normal' as const, id: 'node:1', latitude: 35, longitude: 139 };
const result = { spot: { type: 'node', id: 1, lat: 35, lon: 139 }, treasure: null, choices: { mood: '自然' }, distanceKm: 1 };
beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal('navigator', { geolocation: { getCurrentPosition: vi.fn((callback: PositionCallback) => { success = callback; }) } }); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
it('aborts the pending GPS timeout and ignores late callbacks', async () => {
  const controller = new AbortController();
  const pending = requestAdventurePosition(controller.signal);
  const rejected = expect(pending).rejects.toThrow('中止');
  expect(vi.getTimerCount()).toBe(1); controller.abort(); await rejected;
  expect(vi.getTimerCount()).toBe(0); success(fix()); expect(vi.getTimerCount()).toBe(0);
});
it('does not request GPS when already cancelled', async () => {
  const controller = new AbortController(); controller.abort();
  await expect(requestAdventurePosition(controller.signal)).rejects.toThrow('中止');
  expect(navigator.geolocation.getCurrentPosition).not.toHaveBeenCalled(); expect(vi.getTimerCount()).toBe(0);
});
it('clears the timer after a normal valid GPS response', async () => {
  const pending = requestAdventurePosition(); success(fix()); await expect(pending).resolves.toMatchObject({ accuracy: 10 });
  expect(vi.getTimerCount()).toBe(0);
});
it('ends only the saved walk and cannot award rewards on late GPS or repeat termination', async () => {
  const data = new Map<string,string>([['history', 'preserve'], ['date', 'preserve']]);
  const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string,v: string) => {data.set(k,v);}, removeItem: (k: string) => {data.delete(k);} };
  const session = new AdventureSession(storage); const start = session.start(target,result); success(fix()); await start;
  const id = session.current!.id; const reward = vi.fn(); const arrival = session.arrive(target,reward);
  const late = success; expect(session.endWalking(id)).toBe(true); late(fix()); await arrival;
  expect(reward).not.toHaveBeenCalled(); expect(session.current).toBeNull(); expect(data.has(ACTIVE_ADVENTURE_KEY)).toBe(false);
  expect(data.get('history')).toBe('preserve'); expect(data.get('date')).toBe('preserve'); expect(session.endWalking(id)).toBe(false);
  expect(new AdventureSession(storage).current).toBeNull(); expect(vi.getTimerCount()).toBe(0);
});
it('does not terminate a completed walk or a different walk', async () => {
  const data = new Map<string,string>();
  const storage = {getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v);},removeItem:(k:string)=>{data.delete(k);}};
  const session = new AdventureSession(storage); const start=session.start(target,result); success(fix()); await start;
  expect(session.endWalking('wrong-id')).toBe(false);
  const reward=vi.fn(); const arrive=session.arrive(target,reward); success(fix()); await arrive;
  const completed=data.get(ACTIVE_ADVENTURE_KEY); expect(session.endWalking(session.current!.id)).toBe(false);
  expect(reward).toHaveBeenCalledTimes(1); expect(data.get(ACTIVE_ADVENTURE_KEY)).toBe(completed);
});
