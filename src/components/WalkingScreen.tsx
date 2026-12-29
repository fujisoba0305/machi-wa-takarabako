import {BathPhotoNotice} from './BathInfo';import {isBathDestination} from '../features/bathing';
import {OperatorCatalogAttribution} from './OperatorCatalogAttribution';
import {buildGoogleMapsDirectionsUrl} from '../features/googleMaps';
import {RelatedSiteLink} from './RelatedSiteLink';
import { IconText } from './AppIcon';
import { useEffect, useRef, useState } from 'react';
import type { ActiveAdventure } from '../features/activeAdventure';
import { WALKING_MISSION, walkingDestination } from '../features/walkingAdventure';

type Props = {
  adventure: ActiveAdventure;
  busy: boolean;
  registering: boolean;
  message: string;
  onDiscover: () => void;
  onNavigate: () => boolean | void;
  onArrive: () => void;
  onEnd: () => string | undefined;
};
export function WalkingScreen({ adventure, busy, registering, message, onDiscover, onNavigate, onArrive, onEnd }: Props) {
  const destination = walkingDestination(adventure);
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [endError, setEndError] = useState('');
  const [browserHelp,setBrowserHelp]=useState(false);
  const navigationUrl=buildGoogleMapsDirectionsUrl(adventure.departure,adventure.target);
  const endButton = useRef<HTMLButtonElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const confirmButton = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (confirming) cancelButton.current?.focus(); }, [confirming]);
  const continueWalking = () => { setConfirming(false); setEndError(''); endButton.current?.focus(); };
  return <section className="walking-screen" aria-label="冒険中のウォーキング">
    <header className="walking-header">
      <p className="walking-eyebrow">街は宝箱</p>
      <h1><IconText text="🚶 宝物を探して" /><br />ウォーキング中！</h1>
      <p>道の途中にも、きっと宝物がある。</p>
    </header>
    <BathPhotoNotice visible={isBathDestination(adventure.result)}/><article className="walking-destination walking-glass">
      {destination.imageUrl && failedImage !== destination.imageUrl &&
        <img src={destination.imageUrl} alt={destination.name} onError={() => setFailedImage(destination.imageUrl)} className="walking-destination-photo" />}
      <div className="walking-destination-body">
        <p className="walking-label">今回の目的地</p>
        <h2>{destination.name}</h2>
        <p className="walking-route"><span>{adventure.result.distanceKind === 'straight-line' ? '直線距離の目安（検索時）' : adventure.result.walkingTrial ? '徒歩検索・試験版' : '出発時の徒歩ルート'}</span><strong>{destination.distanceLabel}</strong></p>
      </div>
    </article>
    <section className="walking-mission walking-glass" aria-label="ウォーキングミッション">
      <h2><IconText text="🎯 ウォーキングミッション" /></h2>
      <p>{WALKING_MISSION}</p>
      <small>見つけたら、写真とひとことで残してみよう。</small>
    </section>
    <OperatorCatalogAttribution spot={adventure.result.spot}/><RelatedSiteLink url={adventure.result.treasure?.related_url}/><div className="walking-actions">
      <div className="walking-navigation-action">
        <a className="walking-navigate" href={navigationUrl} target="_blank" rel="noopener noreferrer" aria-disabled={busy||registering||confirming} onClick={event=>{if(busy||registering||confirming||onNavigate()===false)event.preventDefault();}}><IconText text={adventure.navigationOpenedAt ? '🧭 ナビを再開する' : '🧭 ナビを開始する'} /></a>
        <p className="walking-navigation-hint">Googleマップで徒歩ルートを表示</p><button type="button" onClick={()=>setBrowserHelp(v=>!v)}>地図アプリを開けない場合</button>{browserHelp&&<div><p>下のURLをコピーし、Safariのアドレス欄に貼り付けるとブラウザーで徒歩ルートを確認できます。App Storeへの移動は不要です。</p><label>徒歩ルートURL<input readOnly value={navigationUrl} onFocus={e=>e.target.select()}/></label></div>}
      </div>
      <button type="button" className="walking-discover" disabled={busy || registering || confirming} onClick={onDiscover}>
        <IconText text={registering ? '📍 今いる場所を確認中…' : '💎 宝物を見つけた！'} />
      </button>
      <button type="button" className="walking-arrive" disabled={busy || registering || confirming || adventure.rewardClaimed} onClick={onArrive}>
        <IconText text={busy ? '📍 現在地を確認中…' : '📍 到着した！'} />
      </button>
      <button type="button" className="walking-end" ref={endButton} disabled={confirming} onClick={() => setConfirming(true)}>お散歩を終了</button>
    </div>
    {confirming && <div className="walking-end-backdrop"><div className="walking-end-dialog" role="alertdialog" aria-modal="true" aria-labelledby="walking-end-title" onKeyDown={event => {
      if (event.key === 'Escape') { event.preventDefault(); continueWalking(); }
      if (event.key === 'Tab') { event.preventDefault(); (document.activeElement === cancelButton.current ? confirmButton : cancelButton).current?.focus(); }
    }}>
      <h2 id="walking-end-title">目的地に到着していません。お散歩を終了しますか？</h2>
      <p>途中終了では、訪問・発見・評価・EXP・報酬は追加されません。</p>
      {endError && <p role="alert">{endError}</p>}
      <button type="button" ref={cancelButton} onClick={continueWalking}>散歩に戻る</button>
      <button type="button" ref={confirmButton} onClick={() => { const error = onEnd(); if (error) setEndError(error); }}>終了する</button>
    </div></div>}
    {message && <p className="walking-message walking-glass" role="status"><IconText text={message} /></p>}
  </section>;
}
