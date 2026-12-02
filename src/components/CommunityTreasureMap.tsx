import {calculateDistance} from '../features/distance';
import type {PositionFix} from '../features/activeAdventure';
import type {StartPublicTreasureWalk} from '../features/mapWalking';
import {useEffect,useState,useRef} from 'react';
import {TreasureMap} from './TreasureMap';
import {PhotoThumbnails} from './PhotoThumbnails';
import {treasurePhotoUrls} from '../features/treasurePhotos';
import type {PublicMapLoader,PublicMapTreasure,PublicMapConnection} from '../services/publicMapTreasures';
export function CommunityTreasureMap({load,api,currentLocation,onStartTreasure}:{load?:PublicMapLoader;api?:PublicMapConnection;onStartTreasure?:StartPublicTreasureWalk;currentLocation:{latitude:number;longitude:number}|null}){
 const [rows,setRows]=useState<PublicMapTreasure[]>([]),[radius,setRadius]=useState(3),[selected,setSelected]=useState<PublicMapTreasure|null>(null),[detail,setDetail]=useState<PublicMapTreasure|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState('');
 const detailRequest=useRef<AbortController|null>(null),[detailMessage,setDetailMessage]=useState('');
 const startRequest=useRef<AbortController|null>(null),starting=useRef(false);const [startBusy,setStartBusy]=useState(false);
 const detailHeading=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{if(detail)detailHeading.current?.focus();},[detail?.id]);
 const latitude=currentLocation?.latitude,longitude=currentLocation?.longitude;
 useEffect(()=>{const controller=new AbortController();detailRequest.current?.abort();setRows([]);setSelected(null);setDetail(null);setDetailMessage('');setLoading(true);setError('');const task=api?(latitude===undefined||longitude===undefined?Promise.resolve([]):api.list({latitude,longitude,radiusKm:radius},controller.signal)):load?load(controller.signal):Promise.reject(Error('No source'));
 task.then(data=>{if(!controller.signal.aborted)setRows(data);}).catch(reason=>{if(!controller.signal.aborted)setError(reason instanceof Error&&reason.message==='MAP_NOT_CONFIGURED'?'実データの読み取り設定が未完了です。架空データに切り替えて確認できます。':'宝物を読み込めませんでした。再読み込みしてください。');}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});return()=>{controller.abort();detailRequest.current?.abort();startRequest.current?.abort();starting.current=false;};},[load,api,api?radius:0,api?latitude:undefined,api?longitude:undefined]);
 async function openDetail(t:PublicMapTreasure){if(!api){setDetail(t);return;}if(latitude===undefined||longitude===undefined)return;detailRequest.current?.abort();const controller=new AbortController();detailRequest.current=controller;setDetailMessage('公開状態を確認しています…');try{const fresh=await api.detail(t.id,{latitude,longitude,radiusKm:radius},controller.signal);if(controller.signal.aborted)return;if(fresh){setDetail(fresh);setDetailMessage('');}else{setRows(rows=>rows.filter(row=>row.id!==t.id));setSelected(null);setDetailMessage('この宝物は現在公開されていないか、表示範囲外です。');}}catch{if(!controller.signal.aborted)setDetailMessage('公開状態を確認できませんでした。通信状況を確認して再試行してください。');}}

 async function start(){if(starting.current||!detail||!api||!onStartTreasure||latitude===undefined||longitude===undefined)return;starting.current=true;setStartBusy(true);setDetailMessage('公開状態と出発地点を確認しています…');const c=new AbortController();startRequest.current=c;
 try{const recheck=(departure?:PositionFix)=>api.detail(detail.id,{latitude:departure?.latitude??latitude,longitude:departure?.longitude??longitude,radiusKm:radius},c.signal);const fresh=await recheck();if(c.signal.aborted)return;if(!fresh)throw Error('この宝物は現在公開されていないか、表示範囲外です。');await onStartTreasure(fresh,recheck,c.signal);if(!c.signal.aborted)setDetailMessage('');}
 catch{if(!c.signal.aborted)setDetailMessage('出発できませんでした。公開状態・GPS・進行中のお散歩を確認して、もう一度お試しください。');}
 finally{if(startRequest.current===c){starting.current=false;setStartBusy(false);}}
 }

 if(detail){const photos=treasurePhotoUrls(detail);const km=currentLocation?calculateDistance(currentLocation.latitude,currentLocation.longitude,detail.latitude,detail.longitude):null;const distance=km!==null&&Number.isFinite(km)?'現在地から約'+(km<1?Math.round(km*1000)+'m':km.toFixed(1)+'km')+'（直線距離）':'現在地が未取得のため距離を表示できません。';
 return <section key={'public-detail:'+detail.id} className="collection-detail map-treasure-detail" aria-label="宝物の詳細（出発前）"><button type="button" className="collection-back" onClick={()=>{startRequest.current?.abort();starting.current=false;setStartBusy(false);setDetailMessage('');setDetail(null);}}>← 地図へ戻る</button><p className="map-detail-status">宝物の詳細・まだ出発していません</p><h2 ref={detailHeading} tabIndex={-1}>{detail.name}</h2><PhotoThumbnails photos={photos.map((url,i)=>({url,label:i?'追加画像':'代表画像'}))}/>{!photos.length&&<p>写真はまだありません。</p>}<p>{detail.category}</p><p>{detail.comment||'説明はありません。'}</p><p className="map-detail-distance">{distance}</p><p>徒歩距離・所要時間とは異なります。下のボタンを押すと、公開状態と新しいGPSを確認して出発します。</p><button className="map-detail-departure" type="button" disabled={!onStartTreasure||startBusy} onClick={event=>{event.stopPropagation();void start();}}>{startBusy?'出発を確認中…':'🚶 この場所へ行く'}</button>{!onStartTreasure&&<p>この画面では出発操作は準備中です。</p>}{detailMessage&&<p role="status">{detailMessage}</p>}</section>;
 }

 return <section aria-label="みんなの宝物マップ"><h2>みんなの宝物</h2><p>公開中の宝物を現在地から探せます。表示範囲と地図の拡大・縮小は別々に操作できます。</p><div className="collection-filters" role="group" aria-label="現在地からの表示範囲">{[1,3,5,10].map(km=><button key={km} type="button" aria-pressed={radius===km} onClick={()=>{setRadius(km);setSelected(null);}}>{km}km</button>)}</div>{detailMessage&&<p role="status">{detailMessage}</p>}{loading&&<p role="status">読み込んでいます…</p>}{error?<p role="alert">{error}</p>:<TreasureMap showDirections={false} treasures={rows} currentLocation={currentLocation} selectedTreasure={selected} onSelectTreasure={t=>setSelected(t as PublicMapTreasure)} onOpenDetail={t=>void openDetail(t as PublicMapTreasure)} radiusKm={radius} collectionLabel="公開中の宝物"/>}</section>;
}
