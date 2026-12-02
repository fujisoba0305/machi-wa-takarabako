import {AdventureSession,type PositionFix} from './activeAdventure';
import type {PublicMapTreasure} from '../services/publicMapTreasures';
export type PublicTreasureRecheck=(departure?:PositionFix)=>Promise<PublicMapTreasure|null>;
export type StartPublicTreasureWalk=(treasure:PublicMapTreasure,recheck:PublicTreasureRecheck,signal:AbortSignal)=>Promise<void>;
export const mapWalkingChoices=()=>({distance:'？km',mood:'おまかせ',budget:'気にしない',time:'',foodGenre:'',dateGenre:'',eventGenre:'',shrineGenre:''});
export async function startMapWalking(session:AdventureSession,treasure:PublicMapTreasure,recheck:PublicTreasureRecheck,options:{uid:string;name:string;signal:AbortSignal;beforePersist?:()=>void}){
 if(session.current&&!session.current.rewardClaimed)throw Error('進行中のお散歩を先に終了してください。');
 if(session.current?.target.kind==='treasure'&&session.current.target.id===String(treasure.id))throw Error('このお散歩は完了しています。');
 if(!Number.isSafeInteger(treasure.id)||treasure.id<=0||!Number.isFinite(treasure.latitude)||Math.abs(treasure.latitude)>90||!Number.isFinite(treasure.longitude)||Math.abs(treasure.longitude)>180)throw Error('宝物の位置を確認できません。');
 if(options.signal.aborted)return null;
 const abort=()=>session.cancelPending();options.signal.addEventListener('abort',abort,{once:true});
 try{return await session.start({kind:'treasure',id:String(treasure.id),latitude:treasure.latitude,longitude:treasure.longitude},{spot:null,treasure:{...treasure},choices:mapWalkingChoices(),distanceKm:null,playerName:options.name,discovererUid:options.uid,distanceKind:'straight-line'},undefined,async departure=>{
  const fresh=await recheck(departure);if(options.signal.aborted)throw Error('出発を中止しました。');
  if(!fresh)throw Error('この宝物は現在公開されていないか、表示範囲外です。');
  if(fresh.id!==treasure.id||fresh.latitude!==treasure.latitude||fresh.longitude!==treasure.longitude)throw Error('宝物の場所が変更されています。地図を更新してください。');
  if(Date.now()-departure.timestamp>30000||departure.timestamp>Date.now()+5000)throw Error('出発地点のGPSを再取得してください。');
  options.beforePersist?.();
 });}finally{options.signal.removeEventListener('abort',abort);}
}
