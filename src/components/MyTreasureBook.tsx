import {CommunityTreasureMap} from './CommunityTreasureMap';
import {publicMapConnection} from '../services/publicMapTreasures';
import type {StartPublicTreasureWalk} from '../features/mapWalking';
import {useState,useMemo,useEffect,type ComponentProps} from 'react';
import {MyPosts} from './MyPosts';
import {TreasureCollection} from './TreasureCollection';
import {readPersonalDiscoveries} from '../features/personalDiscoveries';
import type {loadMyPosts} from '../services/myPosts';
import type {CardSummaryConnection} from '../services/cardSummaries';
import './MyTreasureBook.css';

export function MyTreasureBook({uid,onExplore,loadPosts,collectionProps,cardGrowth,onStartPublicTreasure,publicMapEnabled=false}:{uid:string|null;onExplore:()=>void;loadPosts?:typeof loadMyPosts;collectionProps?:ComponentProps<typeof TreasureCollection>;cardGrowth?:CardSummaryConnection;onStartPublicTreasure?:StartPublicTreasureWalk;publicMapEnabled?:boolean}){
 const [tab,setTab]=useState<'posts'|'public'>('posts');
 const [historyOpen,setHistoryOpen]=useState(false);
 const publicApi=useMemo(()=>publicMapConnection(),[]);
 useEffect(()=>setHistoryOpen(false),[uid]);
 function selectTab(next:'posts'|'public'){setTab(next);setHistoryOpen(false);}
 function moveTab(key:string){if(key!=='ArrowRight'&&key!=='ArrowLeft')return;const next=tab==='posts'?'public':'posts';selectTab(next);document.getElementById(next==='posts'?'posted-book-tab':'public-book-tab')?.focus();}
 const book=readPersonalDiscoveries(localStorage,uid);
 return <section className="my-treasure-book" aria-label="宝物図鑑"><header><p>MY TREASURE CARDS</p><h2>宝物図鑑</h2><p>自分の投稿と、公開中のみんなの宝物を確認できます。</p></header>
 <div role="tablist" aria-label="宝物の見つけ方"><button type="button" id="posted-book-tab" role="tab" aria-selected={tab==='posts'} aria-controls="posted-book-panel" tabIndex={tab==='posts'?0:-1} onKeyDown={e=>moveTab(e.key)} onClick={()=>selectTab('posts')}>📸 自分で発見した宝物</button><button type="button" id="public-book-tab" role="tab" aria-selected={tab==='public'} aria-controls="public-book-panel" tabIndex={tab==='public'?0:-1} onKeyDown={e=>moveTab(e.key)} onClick={()=>selectTab('public')}>🗺️ みんなの宝物</button></div>
 <div id="posted-book-panel" role="tabpanel" aria-labelledby="posted-book-tab" hidden={tab!=='posts'}><p className="book-tab-note">現地で投稿した、あなたの宝物カード。冒険の発見図鑑とは別に並びます。</p>{uid?<MyPosts key={uid} uid={uid} initiallyOpen cards load={loadPosts} cardGrowth={cardGrowth}/>:<p role="status">自分の投稿カードを見るにはGoogleログインしてください。</p>}</div>
 {tab==='public'&&<div id="public-book-panel" role="tabpanel" aria-labelledby="public-book-tab">{publicMapEnabled?<CommunityTreasureMap api={publicApi} currentLocation={collectionProps?.currentLocation??null} onStartTreasure={onStartPublicTreasure}/>:<p role="status">みんなの宝物マップは現在準備中です。公開データの取得は行っていません。</p>}</div>}
 <button type="button" className="collection-back" aria-expanded={historyOpen} aria-controls="saved-adventure-history" onClick={()=>setHistoryOpen(v=>!v)}>{historyOpen?'保存済みの冒険図鑑を閉じる':'保存済みの冒険図鑑を見る'}</button>
 {historyOpen&&<section id="saved-adventure-history" aria-label="保存済みの冒険図鑑"><TreasureCollection treasures={[]} ratingSummaries={{}} ratingSummariesAvailable={false} currentLocation={null} selectedMapTreasure={null} onSelectMapTreasure={()=>{}} onStartAdventure={onExplore} onRegisterTreasure={onExplore} adventureHistory={[]} discoveries={book.records} discoveryMessage={book.message} {...collectionProps} uid={uid??''}/></section>}</section>;
}
