import { getNearbyBaths } from './services/overpass';
import {BATH_MOOD,bathTypes} from './features/bathing';import {BathPhotoNotice} from './components/BathInfo';
import {gachaDrawHistory} from './features/priorityGacha';
import {arrivedCatalogTarget,arrivedPostingCategory,RESULT_PHOTO_VERSION,type CatalogPostingTarget,type ResultPhotoConsent} from './features/resultPhotoPosting';
import {catalogPostInfo} from './services/resultPhotos';
import {ResultPhotoConsentField} from './components/ResultPhotoConsentField';
import {CatalogSearchRefinements} from './components/CatalogSearchRefinements';
import {OperatorCatalogAttribution} from './components/OperatorCatalogAttribution';
import {RelatedSiteLink} from './components/RelatedSiteLink';
import {normalizeRelatedUrl,RELATED_URL_MAX_LENGTH} from './features/relatedUrl';
import {useCallback} from 'react';
import {SpotSelector} from './components/SpotSelector';
import {nearbyPostingSpots,spotPostingEnabled} from './services/spotPosting';
import {validateSpotPhotos,type SpotSelection} from './features/spotPosting';
import {useTreasureRelease} from './features/useTreasureRelease';
import {assertPostingRelease,confirmPostingRelease,clientTreasureReleaseFlags} from './services/treasureRelease';
import {startMapWalking,type StartPublicTreasureWalk} from './features/mapWalking';
import {PostingCategoryPicker} from './components/PostingCategoryPicker';
import {MapPublicationConsentField} from './components/MapPublicationConsent';
import type {MapPublicationConsent} from './features/onsitePosting';
import {VerifiedTreasureCard} from './components/VerifiedTreasureCard';
import {verifiedGrowthEnabled} from './services/verifiedGrowth';
import {PostingError,validatePostingFix,type PostingFix,type PostingMode} from './features/onsitePosting';
import {postingAccount,readPendingPosting} from './services/onsitePosting';
import {HomeLocationStatus,type HomeLocationState} from './components/HomeLocationStatus';
import {readHomeLocationPermission} from './services/homeLocationPermission';
import {saveArrivedDiscovery,type PersonalDiscovery} from './features/personalDiscoveries';
import {gachaMoodOptions,gachaFoodGenres} from './features/treasureCategories';
import {PhotoThumbnails} from './components/PhotoThumbnails';
import {requestDeparturePosition} from './services/departurePosition';
import { matchesApproximateScope, searchApproximate } from './services/approximateSearch';
import { WalkingTrialReport } from './components/WalkingTrialReport';
import { withWalkingTrialDeadline, cancelWalkingTrial, type TrialDistance } from './services/walkingTrial';
import './components/WalkingTrial.css';
import { searchFailureMessages, type SearchFailure } from './features/searchFailure';
import { MyPage } from './components/MyPage';
import { getAccountClient, isAccountPage } from './services/accountAuth';
import { requestAccountPosition } from './services/accountPosition';
import { StartupRegistration, isOnboardingReturn } from './components/StartupRegistration';
import { readAdventurerProfile, saveAdventurerProfile, validAdventurerName } from './features/adventurerProfile';
import { requestFreshSearchPosition, locationFailureMessage, StartupLocationFailure, freshPositionTiming, freshPositionReport } from './services/startupLocation';
import { AppIcon, IconText, plainIconLabel } from './components/AppIcon';
import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';

import {
getNearbyParks,
getNearbyCafes,
getNearbyRestaurants,
getNearbyFoodWalkSpots,
getNearbyViewSpots,
getNearbyEventSpots,
getNearbyRelaxSpots,
getNearbyCinemas,
getNearbyFreeRelaxSpots,
getNearbyShrinesAndTemples,
} from './services/overpass';
import { getWalkingDistances } from './services/walkingDistance';
import { loadLocalStaticFacilities, loadStaticDateSpots, staticFacilityLoadStage, StaticFacilityError, type DateSpotKind } from './services/staticFacilities';
import { withDateDeadline, DateSearchTimeout } from './features/dateSearchDeadline';
import { chooseDateCourse } from './features/dateCourse';
import { chooseFoodWalk, foodWalkIsShort, isFoodShop, isFoodCafe } from './features/foodWalk';
import { saveDiagnostic, saveFailureMessage, type TreasureSaveStage } from './features/treasureSaveDiagnostics';
import { createTreasure, getTreasures, requireAdditionalImageSupport, incrementTreasureDiscovery, type Treasure } from './services/treasures';
import { MyTreasureBook } from './components/MyTreasureBook';
import { calculateDistance } from './features/distance';
import { requestAdventurePosition, AdventureSession, type AdventureTarget } from './features/activeAdventure';
import { DateAdventureSession } from './features/dateAdventure';
import { buildGoogleMapsDirectionsUrl, navigateAdventureMap } from './features/googleMaps';
import { HomeExplore, DestinationPhoto } from './components/HomeExplore';
import { ArrivalScreen } from './components/ArrivalScreen';
import { WalkingScreen } from './components/WalkingScreen';
import { adventureRestoreScreen, adventureReturnScreen, isWalkingAdventure, usesStraightLineDistance } from './features/walkingAdventure';
import { getDepartureWalkingDistance } from './services/departureWalkingDistance';
import { AdventureCoinScreen } from './components/AdventureCoinScreen';
import { GachaScreen } from './components/GachaScreen';
import {
getEligibleRegisteredTreasures,
loadNormalSearchSources,
selectNormalSearchCandidate,
} from './features/normalTreasureCandidates';
import { claimNormalArrivalOnce, getNormalArrivalRewardExp } from './features/normalArrivalReward';
import {
getTreasureDiscoveryTargetId,
updateTreasureDiscoveryWithoutBlocking,
} from './features/treasureDiscovery';
import {
canRateTreasure,
isValidTreasureRating,
type TreasureRatingSummary,
} from './features/treasureRatings';
import {
getTreasureRatingSummary,
getTreasureRatingSummaries,
submitTreasureRating,
} from './services/treasureRatings';
import type { TreasureRatingSummaryMap } from './features/treasureCollection';
import {
loadAdventureHistory,
recordArrivedTreasure,
saveAdventureHistory,
type AdventureDiscovery,
} from './features/adventureHistory';
import {
getTreasureRank,
getTreasureRankForResult,
getTreasureRatingStars,
isTreasureRankUp,
type TreasureRank,
} from './features/treasureRank';
import 'leaflet/dist/leaflet.css';
import {
deleteTreasureImage,
uploadTreasureImage,
} from './services/treasureImages';

import takaranImage from './assets/takaran/takaran.png';
import titleBackground from './assets/title-background.png';
import takaranWelcome from "./assets/takaran/takaran-welcome.png";
import takaranSearch from './assets/takaran/takaran-search.png';


type ChoiceKey =
| 'distance'
| 'mood'
| 'budget'
| 'time'
| 'foodGenre'
| 'dateGenre'
| 'eventGenre'
| 'shrineGenre'
| 'bathGenre';

type Spot = {
type?: string;
id?: number | string;
lat?: number;
lon?: number;
center?: {
lat: number;
lon: number;
};
tags?: {
name?: string;
[key: string]: string | undefined;
};
};

const choiceGroups: Array<{
key: ChoiceKey;
label: string;
options: string[];
}> = [
{
key: 'distance',
label: '距離',
options: ['1km', '3km', '5km', '10km', '？km'],
},
{
key: 'mood',
label: '気分',
options: gachaMoodOptions,
},
{
key: 'budget',
label: '予算',
options: ['0円', '～1000円', '～3000円', '気にしない'],
},
{
key: 'time',
label: '時間',
options: ['朝', '昼', '夕方', '夜'],
},
{
key: 'foodGenre',
label: 'グルメジャンル',
options: gachaFoodGenres,
},
{
key: 'dateGenre',
label: 'デートジャンル',
options: ['おまかせ', 'まったり', '食べ歩き', '夜景', 'イベント'],
},
{
key: 'eventGenre',
label: 'イベントジャンル',
options: ['おまかせ', '水族館', '動物園', '博物館', '美術館', '展望台'],
},
{
key: 'shrineGenre',
label: '神社・お寺ジャンル',
options: ['おまかせ', '御朱印巡り', '歴史散策', 'パワースポット'],
},
{key:'bathGenre',label:'お風呂のタイプ',options:['おまかせ',...bathTypes]},
];

function TownIllustration() {
return (
<section className="town" aria-label="街並みのイラスト">
<div className="sky-sun" />
<div className="cloud cloud-left" />
<div className="cloud cloud-right" />

<div className="street-row">
<div className="tree" aria-hidden="true">
<span className="tree-top" />
<span className="tree-trunk" />
</div>

<div className="building cafe">
<div className="awning" />
<strong>CAFE</strong>
<span className="door" />
<span className="window" />
</div>

<div className="building library">
<div className="roof" />
<strong>LIBRARY</strong>
<span className="columns" />
</div>

<div className="building shop">
<div className="awning stripes" />
<strong>SHOP</strong>
<span className="door" />
<span className="window" />
</div>

<div className="lamp" aria-hidden="true">
<span className="lamp-light" />
<span className="lamp-post" />
</div>
</div>

<div className="treasure" aria-label="宝箱アイコン">
<span className="treasure-lid" />
<span className="treasure-body" />
<span className="treasure-lock" />
</div>
</section>
);
}

const randomItem = <T,>(items: T[]): T =>
items[Math.floor(Math.random() * items.length)];
function getOptionIcon(option: string) {
const icons: Record<string, string> = {
[BATH_MOOD]:'♨️',
カフェ: '☕',
自然: '🌳',
写真: '📷',
ストレス解消: '😌',
デート: '❤️',
グルメ: '🍴',
イベント: '🎪',
'神社・お寺': '⛩',
おまかせ: '🎲',
'1km': '🚶',
'3km': '👟',
'5km': '🧭',
'10km': '🗺️',
'？km': '❓',
'0円': '🆓',
'500円': '🪙',
'1000円': '💴',
'3000円': '💰',
無制限: '👑',
昼: '☀️',
夜: '🌙',
};

return icons[option] || '';
}

function getSpotLocation(spot: Spot) {
if (typeof spot.lat === 'number' && typeof spot.lon === 'number') {
return {
lat: spot.lat,
lon: spot.lon,
};
}

if (
typeof spot.center?.lat === 'number' &&
typeof spot.center?.lon === 'number'
) {
return {
lat: spot.center.lat,
lon: spot.center.lon,
};
}

return null;
}

const capsuleIcons: Record<string, string> = {
自然: "🌳",
カフェ: "☕",
グルメ: "🍴",
デート: "💖",
写真: "📸",
夜景: "🌃",
映画: "🎬",
イベント: "🏢",
リラックス: "🍃",
"神社・お寺": "⛩️",
おまかせ: "🎁",
};

type Coordinates = {
latitude: number;
longitude: number;
};

type TreasureCategory = string;

type TreasureRegistration = {
relatedUrl?:string;
name: string;
comment: string;
category: TreasureCategory;
latitude: number;
longitude: number;
image: File | null;
additionalImage?: File | null;
};



function requestCurrentCoordinates(signal?:AbortSignal,expectedUid?:string): ReturnType<typeof requestFreshSearchPosition> {
return requestAccountPosition(()=>requestFreshSearchPosition({signal}),expectedUid);
}

export default function App() {
const [approximateSelection,setApproximateSelection]=useState(false);
const [trialProgress,setTrialProgress]=useState('');
const [trialSelection,setTrialSelection]=useState<TrialDistance|null>(null);
const [trialReport,setTrialReport]=useState('');
const trialAbortRef=useRef<AbortController|null>(null);
useEffect(()=>()=>{trialAbortRef.current?.abort();cancelWalkingTrial();},[]);
const departureAbort=useRef<AbortController|null>(null);
const [adventureSession] = useState(() => new AdventureSession(localStorage, signal => requestAccountPosition(() => requestAdventurePosition(signal)), () => {departureAbort.current?.abort();const controller=new AbortController();departureAbort.current=controller;return requestAccountPosition(()=>requestDeparturePosition({signal:controller.signal}));}));
const [dateSession] = useState(() => new DateAdventureSession(localStorage, () => requestAccountPosition(requestAdventurePosition)));
const [restoredDate] = useState(() => dateSession.current);
const [restoredAdventure] = useState(() => adventureSession.current);
const [adventureMessage, setAdventureMessage] = useState('');
const [isAdventureBusy, setIsAdventureBusy] = useState(false);
const adventureOperationRef = useRef(0);
const recoveredName = restoredDate?.result.playerName ?? restoredAdventure?.result.playerName ?? '';
const [name, setName] = useState('');
const [showTitleBackdrop, setShowTitleBackdrop] = useState(false);
const profileIdentity = useRef<string | null | undefined>(undefined);
useEffect(() => { if (validAdventurerName(recoveredName) && !readAdventurerProfile(localStorage, null)) { try { saveAdventurerProfile(localStorage, null, { name: recoveredName, started: true }); } catch { /* Existing adventure remains usable when storage is unavailable. */ } } }, []);
const [hasStarted, setHasStarted] = useState(false);
const [takaranSpeech, setTakaranSpeech] = useState(
"😊 条件を選んで冒険に出かけよう！"
);
const [searchFailed, setSearchFailed] = useState(false);
const [searchFailureMessage, setSearchFailureMessage] = useState('');
const [searchFailureReason, setSearchFailureReason] = useState<SearchFailure | null>(null);
const [screen, setScreenState] = useState<
'home' | 'condition' | 'coin' | 'gacha' | 'searching' | 'result' | 'arrival' | 'walking' | 'treasure-register' | 'treasure-map' | 'my-page'
>(isAccountPage() && !isOnboardingReturn() ? 'my-page' : (restoredDate ? 'result' : adventureRestoreScreen(restoredAdventure)));
const [spotPostingOn,setSpotPostingOn]=useState(false),[spotSelection,setSpotSelection]=useState<SpotSelection>({kind:'new'});
const [spotPhotoLimit,setSpotPhotoLimit]=useState<1|2>(2);
const [spotCapabilityReady,setSpotCapabilityReady]=useState(import.meta.env.VITE_SPOT_PHOTO_POSTING_ENABLED!=='on');
useEffect(()=>{if(screen!=='treasure-register'||import.meta.env.VITE_SPOT_PHOTO_POSTING_ENABLED!=='on')return;const c=new AbortController();setSpotCapabilityReady(false);setSpotPostingOn(false);spotPostingEnabled(c.signal).then(v=>{if(!c.signal.aborted){setSpotPostingOn(v);setSpotCapabilityReady(true);}}).catch(()=>{if(!c.signal.aborted)setTreasureSaveError('投稿先の設定を確認できません。入力を残したまま画面を開き直してください。');});return()=>c.abort();},[screen]);
const releaseFeatures=useTreasureRelease(screen==='treasure-register'||screen==='treasure-map');
const arrivalRatingRequestedRef = useRef(false);
useEffect(() => {
if (screen === 'result' && arrivalRatingRequestedRef.current) {
arrivalRatingRequestedRef.current = false;
document.querySelector('.treasure-rating-panel')?.scrollIntoView?.({ block: 'center' });
}
}, [screen]);

const [choices, setChoices] = useState<Record<ChoiceKey, string>>({
distance: '',
mood: '',
budget: '',
time: '',
bathGenre:'',
foodGenre: '',
dateGenre: '',
eventGenre: '',
shrineGenre:',',
...restoredAdventure?.result.choices,
...restoredDate?.result.choices,
});

const locationFetchedAt = useRef(0);
const locationPending = useRef<ReturnType<typeof requestFreshSearchPosition> | null>(null);
const locationGate = useRef(0);
const locationAbort=useRef<AbortController|null>(null);
const [homeLocationState,setHomeLocationState]=useState<HomeLocationState>('idle');
function cancelLocationRequest(){locationAbort.current?.abort();locationAbort.current=null;locationPending.current=null;setLocationBusy(false);}
useEffect(()=>()=>{locationAbort.current?.abort();locationGate.current++;},[]);
useEffect(()=>{
 if(!hasStarted||screen!=='home'||!profileIdentity.current)return;
 let alive=true;const gate=locationGate.current;
 const fresh=()=>locationFetchedAt.current>0&&Date.now()-locationFetchedAt.current<=30_000&&Date.now()-locationFetchedAt.current>=-5000;
 if(fresh()){setHomeLocationState('confirmed');return;}
 setHomeLocationState('checking');
 void(async()=>{let permission:Awaited<ReturnType<typeof readHomeLocationPermission>>="unavailable";try{permission=await readHomeLocationPermission(navigator.permissions);}catch{/* Restricted Safari contexts use explicit acquisition. */}if(!alive||gate!==locationGate.current)return;if(fresh()){setHomeLocationState('confirmed');return;}if(locationPending.current)return;if(permission==='granted')await getCurrentLocation();else setHomeLocationState(permission);})();
 return()=>{alive=false;};
},[hasStarted,screen]);
const [locationBusy, setLocationBusy] = useState(false);
const [locationMessage, setLocationMessage] = useState('');
const [locationDiagnostic,setLocationDiagnostic]=useState('');
const [currentLocation, setCurrentLocation] = useState<Coordinates | null>(null);
useEffect(() => {
let previous: string | null | undefined;
try { const { data } = getAccountClient().auth.onAuthStateChange((_event, session) => {
const next = session && (!session.expires_at || session.expires_at * 1000 > Date.now()) && !session.user.is_anonymous ? session.user.id : null;
if ((previous !== undefined && previous !== next) || (profileIdentity.current !== undefined && profileIdentity.current !== next)) {
profileIdentity.current = undefined;
postingSequence.current++;setIsTreasureLocationLoading(false);setScreenState(current=>current==='treasure-register'?'home':current);
setLocationDiagnostic('');cancelLocationRequest();setHomeLocationState('idle');trialAbortRef.current?.abort(); locationGate.current++; locationFetchedAt.current = 0; setCurrentLocation(null); cancelWalkingTrial();
departureAbort.current?.abort();adventureSession.cancelPending(); dateSession.cancelPending(); adventureOperationRef.current++;
setName(''); setHasStarted(false);
}
restorePersonalBook(next);
previous = next;
}); return () => data.subscription.unsubscribe(); } catch { /* Startup registration shows the retryable login error. */ }
}, []);

const [nearbySpot, setNearbySpot] = useState<Spot | null>(restoredDate?.result.waypoint ?? restoredAdventure?.result.spot ?? null);
const [selectedGachaTreasure, setSelectedGachaTreasure] = useState<Treasure | null>(restoredAdventure?.result.treasure ?? null);
const [dateFinalSpot, setDateFinalSpot] = useState<Spot | null>(restoredDate?.result.final ?? null);
const [spotDistance, setSpotDistance] = useState<number | null>(restoredDate?.result.distanceKm ?? restoredAdventure?.result.distanceKm ?? null);
const [searchExpandLevel, setSearchExpandLevel] = useState(0);
const [isSearching, setIsSearching] = useState(false);
const [courseStep, setCourseStep] = useState(restoredDate ? (restoredDate.rewardClaimed ?
(restoredDate.rewardTotals && Number(localStorage.getItem('machiTakarabakoExp')) >= restoredDate.rewardTotals.exp &&
Number(localStorage.getItem('machiTakarabakoAdventureCount')) >= restoredDate.rewardTotals.count ? 5 : 4) :
restoredDate.waypointArrival ? 3 : 2) : 1);
const [hasArrivedAtNormalSpot, setHasArrivedAtNormalSpot] = useState(restoredAdventure?.rewardClaimed ?? false);
const [treasureRatingSummary, setTreasureRatingSummary] =
useState<TreasureRatingSummary | null>(null);
const [selectedTreasureRating, setSelectedTreasureRating] = useState(0);
const [isTreasureRatingLoading, setIsTreasureRatingLoading] = useState(false);
const [isTreasureRatingSubmitting, setIsTreasureRatingSubmitting] = useState(false);
const [hasSubmittedTreasureRating, setHasSubmittedTreasureRating] = useState(false);
const [treasureRatingError, setTreasureRatingError] = useState('');
const [treasureRankUp, setTreasureRankUp] = useState<{
previous: TreasureRank;
next: TreasureRank;
} | null>(null);
const [treasureName, setTreasureName] = useState('');
const [catalogTarget,setCatalogTarget]=useState<CatalogPostingTarget|undefined>();const [resultPhotoConsent,setResultPhotoConsent]=useState(false);const [catalogPostReady,setCatalogPostReady]=useState(false);
useEffect(()=>{if(screen!=='treasure-register'||!catalogTarget)return;let alive=true;setCatalogPostReady(false);catalogPostInfo(postingUid.current,catalogTarget.catalogId).then(v=>{if(!alive)return;if(!v.canPost)throw Error('このアカウントはこの店舗に投稿済みです。');setSpotPhotoLimit(v.maxPhotos);setTreasureName(v.name.slice(0,60));postingTarget.current={latitude:v.latitude,longitude:v.longitude};setCatalogPostReady(true);}).catch(e=>{if(alive)setTreasureSaveError(e instanceof Error?e.message:'店舗の投稿条件を確認できません。');});return()=>{alive=false;};},[screen,catalogTarget?.catalogId]);
const [mapConsent,setMapConsent]=useState<MapPublicationConsent|undefined>();
const [treasureComment, setTreasureComment] = useState('');
const [treasureRelatedUrl,setTreasureRelatedUrl]=useState('');
const [treasureCategory, setTreasureCategory] =
useState<TreasureCategory | ''>('');
const [treasureImage, setTreasureImage] = useState<File | null>(null);
const [additionalTreasureImage,setAdditionalTreasureImage]=useState<File|null>(null);
const [additionalTreasurePreview,setAdditionalTreasurePreview]=useState<string|null>(null);
const additionalImageInputRef=useRef<HTMLInputElement>(null);
const [photoSizeReport,setPhotoSizeReport]=useState('');
const treasureImageInputRef=useRef<HTMLInputElement>(null);
const [treasureImagePreview, setTreasureImagePreview] = useState<string | null>(null);
const [registeredTreasure, setRegisteredTreasure] =
useState<TreasureRegistration | null>(null);
const [isTreasureSaving, setIsTreasureSaving] = useState(false);
const [treasureSaveError, setTreasureSaveError] = useState('');
const [treasureLocation, setTreasureLocation] = useState<PostingFix | null>(null);
const [postingMode,setPostingMode]=useState<PostingMode>('daily');
const postingUid=useRef('');
const postingDraftActive=useRef(false);
const postingTarget=useRef<Coordinates|null>(null);const spotOrigin=useRef<Coordinates|null>(null);
const loadPostingSpots=useCallback((signal:AbortSignal)=>{const p=spotOrigin.current??postingTarget.current;if(!p)return Promise.resolve([]);return nearbyPostingSpots(postingUid.current,p.latitude,p.longitude,signal);},[]);
const postingSequence=useRef(0);
const postingAttempt=useRef<{requestId:string;value:TreasureRegistration;row?:Treasure;mapConsent?:MapPublicationConsent;catalogTarget?:CatalogPostingTarget;resultPhotoConsent?:ResultPhotoConsent;spotSelection?:SpotSelection;images:Awaited<ReturnType<typeof uploadTreasureImage>>[]}|null>(null);
const [postingUncertain,setPostingUncertain]=useState(false);
const [isTreasureLocationLoading, setIsTreasureLocationLoading] = useState(false);
const [treasureLocationError, setTreasureLocationError] = useState('');
const [mapTreasures, setMapTreasures] = useState<Treasure[]>([]);
const [selectedMapTreasure, setSelectedMapTreasure] = useState<Treasure | null>(null);
const [isTreasureMapLoading, setIsTreasureMapLoading] = useState(false);
const [treasureMapError, setTreasureMapError] = useState('');
const [mapTreasureRatingSummaries, setMapTreasureRatingSummaries] =
useState<TreasureRatingSummaryMap>({});
const [areMapTreasureRatingsAvailable, setAreMapTreasureRatingsAvailable] = useState(true);
const [adventureHistory, setAdventureHistory] = useState<AdventureDiscovery[]>(() =>
loadAdventureHistory()
);
const [personalDiscoveries,setPersonalDiscoveries]=useState<PersonalDiscovery[]>([]);
const [personalDiscoveryMessage,setPersonalDiscoveryMessage]=useState('');
function restorePersonalBook(uid:string|null){const state=saveArrivedDiscovery(localStorage,uid,adventureSession.current);setPersonalDiscoveries(state.records);setPersonalDiscoveryMessage(state.message);}
const normalArrivalRewardClaimedRef = useRef(restoredAdventure?.rewardClaimed ?? false);
const ratingSubmissionPreviousRankRef = useRef<TreasureRank | null>(null);
const normalSearchSequenceRef = useRef(0);
const activeNormalSearchIdRef = useRef<string | null>(null);
function setScreen(next: typeof screen) {
postingSequence.current++;if(next!=='treasure-register')setIsTreasureLocationLoading(false);
cancelLocationRequest();locationGate.current++;
dateSession.cancelPending();
adventureOperationRef.current++;
// Leaving the search flow invalidates pending results synchronously.
if (!['gacha', 'searching', 'result'].includes(next)) {activeNormalSearchIdRef.current = null;trialAbortRef.current?.abort();cancelWalkingTrial();}
setScreenState(next);
}
useEffect(() => () => { activeNormalSearchIdRef.current = null; }, []);
const treasureSaveInFlightRef = useRef(false);

async function openTreasureMap() {
setScreen('treasure-map');
setSelectedMapTreasure(null);
setIsTreasureMapLoading(false);
setTreasureMapError('');

try {
const [treasuresResult, ratingsResult] = await Promise.allSettled([
Promise.resolve([] as Treasure[]),
getTreasureRatingSummaries(),
]);
if (treasuresResult.status === 'rejected') throw treasuresResult.reason;
setMapTreasures(treasuresResult.value);
if (ratingsResult.status === 'fulfilled') {
setMapTreasureRatingSummaries(ratingsResult.value);
setAreMapTreasureRatingsAvailable(true);
} else {
console.error('[treasure-collection] Bulk rating summary unavailable', ratingsResult.reason);
setMapTreasureRatingSummaries({});
setAreMapTreasureRatingsAvailable(false);
}
} catch (error) {
console.error('[treasure-map] Treasure list load failed', error);
setTreasureMapError('宝物を読み込めませんでした。通信状況を確認して、もう一度お試しください。');
} finally {
setIsTreasureMapLoading(false);
}
}

useEffect(() => {
return () => {
if (treasureImagePreview) URL.revokeObjectURL(treasureImagePreview);
};
}, [treasureImagePreview]);
useEffect(()=>()=>{if(additionalTreasurePreview)URL.revokeObjectURL(additionalTreasurePreview);},[additionalTreasurePreview]);

useEffect(() => {
const treasureId = selectedGachaTreasure?.id;
let isCancelled = false;

setTreasureRatingSummary(null);
setSelectedTreasureRating(0);
setHasSubmittedTreasureRating(false);
setTreasureRatingError('');
setTreasureRankUp(null);
ratingSubmissionPreviousRankRef.current = null;

if (treasureId === undefined) {
setIsTreasureRatingLoading(false);
return;
}

setIsTreasureRatingLoading(true);
getTreasureRatingSummary(treasureId)
.then((summary) => {
if (!isCancelled) setTreasureRatingSummary(summary);
})
.catch((error) => {
console.error('[treasure-rating] Summary load failed', error);
if (!isCancelled) setTreasureRatingError('評価情報を読み込めませんでした。');
})
.finally(() => {
if (!isCancelled) setIsTreasureRatingLoading(false);
});

return () => {
isCancelled = true;
};
}, [selectedGachaTreasure?.id]);

useEffect(() => {
if (!treasureRankUp) return;

const timer = window.setTimeout(() => setTreasureRankUp(null), 2800);
return () => window.clearTimeout(timer);
}, [treasureRankUp]);

useEffect(() => {
if (screen !== 'searching') return;

const searchIsComplete =
choices.mood === 'デート'
? Boolean(nearbySpot && dateFinalSpot)
: Boolean(nearbySpot || selectedGachaTreasure);

// 検索成功したら結果画面へ
if (searchIsComplete) {
const resultTimer = window.setTimeout(() => {
setScreen('result');
}, 1000);

return () => {
window.clearTimeout(resultTimer);
};
}

// 検索失敗が確定したら失敗画面で止める
if (searchFailed) return;

// まだ検索中なら何もしないで待つ
if (isSearching) return;

// 検索中でも成功でも失敗でもない場合だけ、
// 念のため5秒後に失敗扱い
const timeoutTimer = window.setTimeout(() => {
if (activeNormalSearchIdRef.current && choices.mood !== 'デート') {
console.warn('[normal-search] failed', {
searchId: activeNormalSearchIdRef.current,
reason: 'searching_screen_fallback_timeout',
});
}
setSearchFailed(true);
}, 5000);

return () => {
window.clearTimeout(timeoutTimer);
};
}, [
screen,
isSearching,
nearbySpot,
selectedGachaTreasure,
dateFinalSpot,
choices.mood,
searchFailed,
]);

const [exp, setExp] = useState(() => {
const savedExp = localStorage.getItem('machiTakarabakoExp');
return savedExp ? Number(savedExp) : 0;
});

const [adventureCount, setAdventureCount] = useState(() => {
const savedCount = localStorage.getItem('machiTakarabakoAdventureCount');
return savedCount ? Number(savedCount) : 0;
});

const [levelUpMessage, setLevelUpMessage] = useState('');
const [achievementMessage, setAchievementMessage] = useState('');
const trimmedName = name.trim();
useEffect(() => {
localStorage.setItem('machiTakarabakoExp', String(exp));
}, [exp]);
useEffect(() => {
localStorage.setItem(
'machiTakarabakoAdventureCount',
String(adventureCount)
);
}, [adventureCount]);

const canProceedToGacha =
Boolean(choices.distance) &&
Boolean(choices.mood) &&
(choices.mood !== BATH_MOOD || Boolean(choices.bathGenre)) &&
(choices.mood !== 'グルメ' || Boolean(choices.foodGenre)) &&
(choices.mood !== 'デート' || Boolean(choices.dateGenre)) &&
(choices.mood !== 'イベント' || Boolean(choices.eventGenre));

function selectChoice(key: ChoiceKey, option: string) {
setChoices((currentChoices) => ({
...currentChoices,
[key]: option,
}));
}

function rememberCurrentFix(fix: {latitude:number;longitude:number;timestamp:number}) {
 const age=Date.now()-fix.timestamp;
 if (!Number.isFinite(fix.timestamp) || fix.timestamp<=0 || age>30_000 || age< -5000 || !Number.isFinite(fix.latitude) || Math.abs(fix.latitude)>90 || !Number.isFinite(fix.longitude) || Math.abs(fix.longitude)>180) return;
 locationFetchedAt.current=fix.timestamp;
 setCurrentLocation({latitude:fix.latitude,longitude:fix.longitude});
 setLocationMessage('');setLocationDiagnostic('');
 setHomeLocationState('confirmed');setTakaranSpeech('🎉 現在地を確認しました。');
}
function openSearchConditions(mood?: string) {
 if(mood)selectChoice('mood',mood);
 setSearchExpandLevel(0);setCourseStep(1);setScreen('condition');
}

function acquireCurrentCoordinates(){
if (!locationPending.current) {const controller=new AbortController();locationAbort.current=controller;const pending=requestCurrentCoordinates(controller.signal,profileIdentity.current??undefined).finally(()=>{if(locationPending.current===pending){locationPending.current=null;locationAbort.current=null;}});locationPending.current=pending;}
return locationPending.current!;
}

async function getCurrentLocation() {
const locationGeneration = locationGate.current;
setLocationBusy(true);setHomeLocationState('checking');
setTakaranSpeech("🔍 現在地を探してるよ...");

try {
const coordinates = await acquireCurrentCoordinates();
if (locationGeneration !== locationGate.current) return false;
rememberCurrentFix(coordinates);
setLocationMessage('');setLocationDiagnostic('');
setTakaranSpeech("🎉 現在地を確認しました。");
return true;
} catch (error) {
if (locationGeneration !== locationGate.current) return false;
locationFetchedAt.current = 0;
setCurrentLocation(null);setHomeLocationState('error');
console.warn('[location] acquisition_failed');
setTakaranSpeech("😢 現在地が見つからなかったよ...");
setLocationMessage(locationFailureMessage(error));setLocationDiagnostic(error instanceof StartupLocationFailure?error.report:'現在地取得の診断（座標・住所・氏名なし）\n停止段階：ログイン状態確認またはGPS開始前\nGPS位置データの検証：未実施');
return false;
} finally {if(locationGeneration===locationGate.current)setLocationBusy(false);}
}

function resetTreasureRegistration() {
setSpotSelection({kind:'new'});setSpotPhotoLimit(2);spotOrigin.current=null;postingSequence.current++;postingDraftActive.current=false;postingAttempt.current=null;postingTarget.current=null;setPostingUncertain(false);
setTreasureName('');setTreasureRelatedUrl('');setMapConsent(undefined);setCatalogTarget(undefined);setResultPhotoConsent(false);setCatalogPostReady(false);
setTreasureComment('');
setTreasureCategory('');
setTreasureImage(null);
setTreasureImagePreview(null);setAdditionalTreasureImage(null);setAdditionalTreasurePreview(null);setPhotoSizeReport('');
setRegisteredTreasure(null);
setIsTreasureSaving(false);
setTreasureSaveError('');
setTreasureLocation(null);
}

async function openTreasureRegistration(mode:PostingMode='daily') {
 if(isTreasureLocationLoading||treasureSaveInFlightRef.current)return;
 const generation=locationGate.current,sequence=++postingSequence.current;
 setIsTreasureLocationLoading(true);setTreasureLocationError('');
 try{
  const uid=await postingAccount();
  if(generation!==locationGate.current||sequence!==postingSequence.current)return;
  if(postingDraftActive.current){if(uid!==postingUid.current)throw new PostingError('POST_AUTH','元のアカウントで投稿結果を再確認してください。');setIsTreasureLocationLoading(false);setScreen('treasure-register');return;}
  const pending=readPendingPosting(uid);
  if(pending){
   const row=pending.value;resetTreasureRegistration();postingDraftActive.current=true;postingUid.current=uid;postingTarget.current={latitude:row.latitude,longitude:row.longitude};
   setTreasureRelatedUrl(pending.relatedUrl??'');
   const value:TreasureRegistration={relatedUrl:pending.relatedUrl,name:row.name,comment:row.comment,category:row.category as TreasureCategory,latitude:row.latitude,longitude:row.longitude,image:null,additionalImage:null};
   postingAttempt.current={requestId:pending.requestId,value,row,mapConsent:pending.mapConsent,spotSelection:pending.spotSelection,catalogTarget:pending.catalogTarget,resultPhotoConsent:pending.resultPhotoConsent,images:[]};setCatalogTarget(pending.catalogTarget);setResultPhotoConsent(!!pending.resultPhotoConsent);setMapConsent(pending.mapConsent);setSpotSelection(pending.spotSelection??{kind:'new'});setPostingMode(pending.mode);setTreasureName(row.name);setTreasureComment(row.comment);setTreasureCategory(row.category as TreasureCategory);setTreasureImagePreview(row.image_url);setAdditionalTreasurePreview(row.additional_image_url??null);setPostingUncertain(true);setTreasureLocation(null);setIsTreasureLocationLoading(false);setScreen('treasure-register');return;
  }
  const adventure=adventureSession.current;
  if(mode==='adventure'&&(!adventure?.rewardClaimed||!adventure.arrival||adventure.result.discovererUid!==uid))throw new PostingError('POST_ARRIVAL','このアカウントで目的地へのGPS到着確認を完了してから投稿してください。');
  const coordinates=await requestCurrentCoordinates(undefined,uid);
  const target=mode==='adventure'?adventure!.target:{latitude:coordinates.latitude,longitude:coordinates.longitude};
  validatePostingFix(coordinates,target);
  if(generation!==locationGate.current||sequence!==postingSequence.current||await postingAccount()!==uid)return;
  resetTreasureRegistration();postingDraftActive.current=true;postingUid.current=uid;postingTarget.current={latitude:target.latitude,longitude:target.longitude};
  if(mode==='adventure'){if(import.meta.env.VITE_OPERATOR_CATALOG_MEDIA_ENABLED==='on')setCatalogTarget(arrivedCatalogTarget(adventure));const category=arrivedPostingCategory(adventure);if(category)setTreasureCategory(category);}
  setPostingMode(mode);setTreasureLocation(coordinates);rememberCurrentFix(coordinates);setIsTreasureLocationLoading(false);setScreen('treasure-register');
 }catch(error){if(generation===locationGate.current&&sequence===postingSequence.current)setTreasureLocationError(error instanceof Error?error.message:'現在地を確認できません。再取得してください。');}
 finally{if(sequence===postingSequence.current)setIsTreasureLocationLoading(false);}
}
async function refreshPostingLocation(){
 const sequence=++postingSequence.current;setIsTreasureLocationLoading(true);setTreasureSaveError('');
 try{const fix=await requestCurrentCoordinates(undefined,postingUid.current);validatePostingFix(fix,postingTarget.current!);if(sequence!==postingSequence.current)return;setTreasureLocation(fix);}
 catch(error){if(sequence===postingSequence.current)setTreasureSaveError(error instanceof Error?error.message:'現在地を確認できません。入力は残っています。');}
 finally{if(sequence===postingSequence.current)setIsTreasureLocationLoading(false);}
}

function resumeWalkingAdventure() {
const date = dateSession.current;
if (date && !date.rewardClaimed) {
setNearbySpot(date.result.waypoint); setDateFinalSpot(date.result.final);
setSelectedGachaTreasure(null); setChoices(current => ({ ...current, ...date.result.choices }));
setSpotDistance(date.result.distanceKm); setCourseStep(date.waypointArrival ? 3 : 2);
setScreen('result'); return;
}
const adventure = adventureSession.current;
if (!isWalkingAdventure(adventure)) { setScreen('home'); return; }
setNearbySpot(adventure.result.spot);
setSelectedGachaTreasure(adventure.result.treasure);
setChoices((current) => ({ ...current, ...adventure.result.choices }));
setSpotDistance(adventure.result.distanceKm);setApproximateSelection(adventure.result.distanceKind === 'straight-line');
setHasArrivedAtNormalSpot(false);
normalArrivalRewardClaimedRef.current = false;
setScreen(adventureReturnScreen(adventure));
}
function closeTreasureRegistration() {
if(postingUncertain){resumeWalkingAdventure();return;}
postingSequence.current++;
if (treasureSaveInFlightRef.current) return;
resetTreasureRegistration();
resumeWalkingAdventure();
}

function handleTreasureImageChange(event: ChangeEvent<HTMLInputElement>) {
const file = event.target.files?.[0] ?? null;

setTreasureImage(file);
setTreasureImagePreview(file ? URL.createObjectURL(file) : null);
}

async function handleTreasureRegistration(event: FormEvent<HTMLFormElement>) {
event.preventDefault();
if(!spotCapabilityReady){setTreasureSaveError('投稿先の設定を確認中です。確認できるまで保存しません。');return;}
if(releaseFeatures.loading||releaseFeatures.failed){setTreasureSaveError('投稿の設定を確認できるまで保存しません。入力を残したまま設定を再確認してください。');return;}

if (
treasureSaveInFlightRef.current ||
(!treasureLocation&&!postingUncertain) ||
!treasureName.trim() ||
!treasureCategory
) {
return;
}

let relatedUrl:string|null;try{relatedUrl=normalizeRelatedUrl(treasureRelatedUrl);}catch(e){setTreasureSaveError(e instanceof Error?e.message:'URLを確認してください。');return;}
const registration: TreasureRegistration = postingAttempt.current?.value ?? {
...(relatedUrl?{relatedUrl}:{}),
name: treasureName.trim(),
comment: treasureComment.trim(),
category: treasureCategory,
latitude: postingTarget.current!.latitude,
longitude: postingTarget.current!.longitude,
image: treasureImage,
additionalImage:additionalTreasureImage,
};

const saveSequence=postingSequence.current;
treasureSaveInFlightRef.current = true;
setIsTreasureSaving(true);
setTreasureSaveError('');

if(spotPostingOn&&!postingUncertain){try{validateSpotPhotos(spotSelection,Number(!!registration.image)+Number(!!registration.additionalImage));if(spotPhotoLimit===1&&registration.additionalImage)throw new PostingError('SPOT_PHOTO_LIMIT','追加写真を外し、ベストショット1枚で投稿してください。');}catch(e){setTreasureSaveError(e instanceof Error?e.message:'写真を確認してください。');treasureSaveInFlightRef.current=false;setIsTreasureSaving(false);return;}}
let saveStage: TreasureSaveStage = 'image_prepare';
const attempt:{requestId:string;value:TreasureRegistration;row?:Treasure;mapConsent?:MapPublicationConsent;catalogTarget?:CatalogPostingTarget;resultPhotoConsent?:ResultPhotoConsent;spotSelection?:SpotSelection;images:Awaited<ReturnType<typeof uploadTreasureImage>>[]}=postingAttempt.current??{requestId:crypto.randomUUID(),value:registration,mapConsent,...(catalogTarget?{catalogTarget}:{}),...(catalogTarget&&resultPhotoConsent?{resultPhotoConsent:{accepted:true,version:RESULT_PHOTO_VERSION} as ResultPhotoConsent}:{}),...(spotPostingOn?{spotSelection}:{}),images:[]};
postingAttempt.current=attempt;
const uploadedImages=attempt.images;
try {
assertPostingRelease(attempt.row?.category??registration.category,!!attempt.mapConsent,releaseFeatures,postingUncertain);
await confirmPostingRelease(attempt.row?.category??registration.category,!!attempt.mapConsent,clientTreasureReleaseFlags(),new AbortController().signal,postingUncertain);
if(isTreasureLocationLoading)throw new PostingError('POST_BUSY','GPSの確認完了を待ってください。');
if(await postingAccount()!==postingUid.current)throw new PostingError('POST_AUTH','アカウントが変わりました。入力は保持しています。');
let fix=await requestCurrentCoordinates(undefined,postingUid.current);validatePostingFix(fix,postingTarget.current!);if(saveSequence!==postingSequence.current)throw new PostingError('POST_CANCELLED','画面またはアカウントが変わったため投稿を停止しました。入力は残っています。');setTreasureLocation(fix);
if(registration.additionalImage)await requireAdditionalImageSupport();
const reports:string[]=[];
for(const [index,file] of [registration.image,registration.additionalImage].entries()){
 if(!file||uploadedImages[index])continue;saveStage='image_upload';const uploaded=await uploadTreasureImage(file,postingUid.current);uploadedImages.push(uploaded);
 if(uploaded.preparedFile){const preview=URL.createObjectURL(uploaded.preparedFile);if(index===0)setTreasureImagePreview(preview);else setAdditionalTreasurePreview(preview);}
 if(uploaded.photo)reports.push((index===0?'代表画像':'追加画像')+'：'+(uploaded.photo.originalBytes/1000).toFixed(1)+'KB → '+(uploaded.photo.compressedBytes/1000).toFixed(1)+'KB'+(uploaded.photo.targetMet?'':'（画質優先）'));
 setPhotoSizeReport(reports.join(' / '));
}
fix=await requestCurrentCoordinates(undefined,postingUid.current);validatePostingFix(fix,postingTarget.current!);if(saveSequence!==postingSequence.current)throw new PostingError('POST_CANCELLED','画面またはアカウントが変わったため投稿を停止しました。入力は残っています。');setTreasureLocation(fix);
saveStage='db_insert';
await createTreasure(attempt.row??{name:registration.name,comment:registration.comment,category:registration.category,latitude:registration.latitude,longitude:registration.longitude,image_url:uploadedImages[0]?.publicUrl??null,...(registration.additionalImage?{additional_image_url:uploadedImages[1].publicUrl}:{})},{...(attempt.catalogTarget?{catalogTarget:attempt.catalogTarget}:{}),...(attempt.resultPhotoConsent?{resultPhotoConsent:attempt.resultPhotoConsent}:{}),...(registration.relatedUrl?{relatedUrl:registration.relatedUrl}:{}),uid:postingUid.current,mode:postingMode,requestId:attempt.requestId,fix,...(attempt.mapConsent?{mapConsent:attempt.mapConsent}:{}),...(attempt.spotSelection?{spotSelection:attempt.spotSelection}:{})});
postingAttempt.current=null;postingDraftActive.current=false;setPostingUncertain(false);
if(saveSequence!==postingSequence.current)return;
setRegisteredTreasure(registration);
} catch(error) {
const diagnostic=saveDiagnostic(error,saveStage);
// Only this attempt's newly created objects may be rolled back; never historical images.
const unknown=postingUncertain||(error instanceof PostingError?error.uncertain:saveStage==='db_insert'&&diagnostic.outcome==='unknown');
setPostingUncertain(unknown);
if(!unknown)for(const uploaded of uploadedImages){try{await deleteTreasureImage(uploaded.path,postingUid.current);}catch(cleanupError){console.error('[treasure-registration] cleanup failed',saveDiagnostic(cleanupError,'image_cleanup'));}}
console.error('[treasure-registration] Treasure save failed',diagnostic);
if(!unknown)postingAttempt.current=null;
setTreasureSaveError(error instanceof PostingError?error.message:error instanceof StartupLocationFailure?locationFailureMessage(error):saveFailureMessage(error,saveStage,registration.image));
} finally {
treasureSaveInFlightRef.current = false;
setIsTreasureSaving(false);
}
}

useEffect(() => {
if (screen !== 'gacha') return;

let isCancelled = false;

async function runGacha() {
setIsSearching(true);
setSearchFailed(false);

const pendingSearch = findNearbySpot();
const startedSearchId = activeNormalSearchIdRef.current;
await pendingSearch;

if (isCancelled || activeNormalSearchIdRef.current !== startedSearchId) return;

const waitTime = choices.mood === 'デート' ? 2200 : 1200;

setTimeout(() => {
if (!isCancelled && activeNormalSearchIdRef.current === startedSearchId) {
setIsSearching(false);
}
}, waitTime);
}

runGacha();

return () => {
isCancelled = true;
};
}, [screen]);

function getRadius() {
if (choices.distance === '1km') return 1000;
if (choices.distance === '3km') return 3000;
if (choices.distance === '5km') return 5000;
if (choices.distance === '10km') return 10000;
return 3000;
}

function getSpotsInRange(spots: Spot[], expandLevel: number) {
if (!currentLocation) return [];

const range = getDistanceRange(expandLevel);

return getNamedSpots(spots).filter((spot) => {
const location = getSpotLocation(spot);

if (!location) return false;

const distance = calculateDistance(
currentLocation.latitude,
currentLocation.longitude,
location.lat,
location.lon
);



return distance >= range.min && distance <= range.max;
});
}

function getNamedSpots(spots: Spot[]) {
const seen = new Set<string>();
return spots.filter((spot) => {
const name = spot.tags?.name;
const lat = spot.lat ?? spot.center?.lat;
const lon = spot.lon ?? spot.center?.lon;

const key = spot.type + ':' + spot.id;
if (!name?.trim() || typeof lat !== 'number' || typeof lon !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180 || seen.has(key)) return false;
seen.add(key);
return true;
});
}

function filterFreeSpots(spots: Spot[]) {
return spots.filter((spot) => {
const tags = spot.tags;

if (!tags) return false;

const isPaidLike =
tags.amenity === 'cafe' ||
tags.amenity === 'restaurant' ||
tags.amenity === 'fast_food' ||
tags.amenity === 'cinema' ||
tags.amenity === 'public_bath' ||
tags.leisure === 'spa' ||
tags.shop === 'bakery' ||
tags.shop === 'confectionery' ||
tags.shop === 'pastry' ||
tags.shop === 'coffee';

return !isPaidLike;
});
}
function getDistanceRange(expandLevel: number) {
if (choices.distance === '？km') return { min: 0, max: getNormalSearchRadius(expandLevel) / 1000 };
const walkingRange = getWalkingDistanceRange(expandLevel);

return { min: 0, max: walkingRange.max };
}

function getWalkingDistanceRange(expandLevel: number) {
if (choices.distance === '1km') {
return { min: 0, max: 2 + expandLevel };
}

if (choices.distance === '3km') {
return { min: 2, max: 4 + expandLevel };
}

if (choices.distance === '5km') {
return { min: 4, max: 6 + expandLevel };
}

if (choices.distance === '10km') {
return { min: 9, max: 11 + expandLevel };
}

return { min: 0, max: 999 };
}

function getNormalSearchRadius(expandLevel: number) {
if (choices.distance === '？km') {
return getRadius() + expandLevel * 1000;
}

return getWalkingDistanceRange(expandLevel).max * 1000;
}

function setSelectedSpot(spot: Spot | null) {
setSelectedGachaTreasure(null);
setNearbySpot(spot);

if (!currentLocation || !spot) {
setSpotDistance(null);
return;
}

const location = getSpotLocation(spot);

if (!location) {
setSpotDistance(null);
return;
}

const distance = calculateDistance(
currentLocation.latitude,
currentLocation.longitude,
location.lat,
location.lon
);

setSpotDistance(distance);
}

async function getSpotsByMood(expandLevel: number) {
if (!currentLocation) return [];

const latitude = currentLocation.latitude;
const longitude = currentLocation.longitude;
const radius = getNormalSearchRadius(expandLevel);

const staticSpots = await loadLocalStaticFacilities(
{ latitude, longitude }, { ...choices }, radius
);
if (staticSpots !== null) return staticSpots;

if (choices.mood === BATH_MOOD) return getNearbyBaths(latitude, longitude, radius, choices.bathGenre || 'おまかせ');

if (choices.mood === 'カフェ') {
return getNearbyCafes(latitude, longitude, radius);
}

if (choices.mood === '自然') {
return getNearbyParks(latitude, longitude, radius);
}

if (choices.mood === 'グルメ') {
return getNearbyRestaurants(
latitude,
longitude,
radius,
choices.foodGenre || 'おまかせ'
);
}

if (choices.mood === 'イベント') {
return getNearbyEventSpots(
latitude,
longitude,
radius,
choices.eventGenre || 'おまかせ'
);
}

if (choices.mood === '写真') {
return getNearbyViewSpots(latitude, longitude, radius);
}

if (choices.mood === 'ストレス解消') {
return getNearbyRelaxSpots(latitude, longitude, radius);
}

if (choices.mood === '神社・お寺') {
return getNearbyShrinesAndTemples(
latitude,
longitude,
radius,
choices.shrineGenre || 'おまかせ'
);
}

const randomMood = randomItem([
'カフェ',
'自然',
'グルメ',
'イベント',
'写真',
'ストレス解消',
]);

if (randomMood === 'カフェ') {
return getNearbyCafes(latitude, longitude, radius);
}

if (randomMood === '自然') {
return getNearbyParks(latitude, longitude, radius);
}

if (randomMood === 'グルメ') {
return getNearbyRestaurants(latitude, longitude, radius, 'おまかせ');
}

if (randomMood === 'イベント') {
return getNearbyEventSpots(latitude, longitude, radius, 'おまかせ');
}

if (randomMood === 'ストレス解消') {
return getNearbyRelaxSpots(latitude, longitude, radius);
}

return getNearbyViewSpots(latitude, longitude, radius);
}

async function findDateCourse(isCurrent: () => boolean) {
const started = Date.now();
console.info('[date-search] started', { mode: choices.dateGenre, distance: choices.distance, expandLevel: searchExpandLevel });
try {
await withDateDeadline(current => buildDateCourse(current), isCurrent);
} catch (error) {
if (!isCurrent()) return;
const reason = error instanceof DateSearchTimeout ? 'timeout' : error instanceof StaticFacilityError ? 'static' : 'overpass';
console.info('[date-search] stopped', { reason, elapsedMs: Date.now() - started, staticLoad: staticFacilityLoadStage() });
setNearbySpot(null); setDateFinalSpot(null); setSpotDistance(null);
setSearchFailureReason(reason === 'static' ? 'static' : 'overpass');
setSearchFailureMessage(reason === 'timeout' ? 'デートコースの検索に時間がかかっています。条件はそのままで、少し待ってからもう一度お試しください。' : searchFailureMessages[reason === 'static' ? 'static' : 'overpass']);
if (reason === 'timeout') {
const load = staticFacilityLoadStage();
const labels: Record<string,string> = { idle: '未取得', requesting: '応答待ち', 'body-and-parse': '読込・解析中', loaded: '読込済', indexing: '索引準備中', ready: '準備済', failed: '失敗' };
setSearchFailureMessage(`デートコースの検索に時間がかかっています。少し待って、もう一度お試しください。確認用情報：施設データ=${labels[load.dataset] || '確認不可'}、地域=${labels[load.coverage] || '確認不可'}、約${Math.round((Date.now()-started)/1000)}秒`);
}
setSearchFailed(true);
}
}
async function buildDateCourse(isCurrent: () => boolean) {
if (!currentLocation) return;

const latitude = currentLocation.latitude;
const longitude = currentLocation.longitude;

const targetDistanceKm = getRadius() / 1000;

const searchRadius =
choices.budget === '0円' && choices.dateGenre === 'まったり'
? getRadius() + 3000 + searchExpandLevel * 1000
: getRadius() + searchExpandLevel * 1000;

const maxCourseDistanceKm =
choices.distance === '1km'
? targetDistanceKm + 1
: choices.distance === '3km'
? targetDistanceKm + 2
: targetDistanceKm + 1.5;

let waypointSpots: Spot[] = [];
async function lookup(kind: DateSpotKind) {
if (!isCurrent()) return [];
const point = { latitude, longitude };
const rows = await loadStaticDateSpots(point, kind, searchRadius);
if (!isCurrent()) return [];
const result = rows ?? await ({ cafe: getNearbyCafes, relax: getNearbyRelaxSpots, food: getNearbyFoodWalkSpots, view: getNearbyViewSpots, event: (lat: number, lon: number, radius: number) => getNearbyEventSpots(lat, lon, radius, 'おまかせ'), park: getNearbyParks }[kind])(latitude, longitude, searchRadius);
if (!isCurrent()) return [];
console.info('[date-search] candidates', { backend: rows === null ? 'overpass' : 'static', kind, count: result.length });
return result;
}

if (choices.dateGenre !== '食べ歩き') {
if (choices.budget === '0円') {
waypointSpots = await lookup('relax');
if (!isCurrent()) return;
waypointSpots = filterFreeSpots(waypointSpots);
} else {
waypointSpots = await lookup('cafe');
if (!isCurrent()) return;
}
}
if (choices.dateGenre === '食べ歩き') {
const shops = getNamedSpots(await lookup('food')).filter(isFoodShop);
if (!isCurrent()) return;
const cafes = getNamedSpots(await lookup('cafe')).filter(isFoodCafe);
if (!isCurrent()) return;
const course = await chooseFoodWalk({ latitude, longitude }, shops, cafes, isCurrent, Math.random, targetDistanceKm);
if (!isCurrent()) return;
if (course) {
setNearbySpot(course.waypoint); setDateFinalSpot(course.finalSpot); setSpotDistance(course.totalDistance);
console.info('[date-search] succeeded', { mode: '食べ歩き', shopCount: shops.length, cafeCount: cafes.length });
} else {
setNearbySpot(null); setDateFinalSpot(null); setSpotDistance(null);
setSearchFailureReason('empty');
setSearchFailureMessage(shops.length === 0 ? 'パン・ケーキ・お菓子などの買い物スポットが、この検索範囲に見つかりませんでした。' : cafes.length === 0 ? '2軒目に立ち寄れるカフェ・喫茶店が、この検索範囲に見つかりませんでした。' : '選択距離の上限内で組み合わせられるカフェが見つかりませんでした。距離条件は変更していません。');
setSearchFailed(true);
console.info('[date-search] stopped', { reason: 'food-shop-cafe-shortage', shopCount: shops.length, cafeCount: cafes.length });
}
return;
}
let finalSpots: Spot[] = [];

if (choices.dateGenre === 'まったり') {
// 経由地検索で取得済みの候補をそのまま使う
// 同じAPIを2回呼ばない
finalSpots = [...waypointSpots];

} else if (choices.dateGenre === '夜景') {
finalSpots = await lookup('view');
if (!isCurrent()) return;
} else if (choices.dateGenre === 'イベント') {
finalSpots = await lookup('event');
if (!isCurrent()) return;
} else if (choices.dateGenre === '食べ歩き') {
finalSpots = await lookup('food');
if (!isCurrent()) return;
} else {
finalSpots = await lookup('park');
if (!isCurrent()) return;
}

const namedWaypoints = getNamedSpots(waypointSpots);
const namedFinalSpots = getNamedSpots(finalSpots);

const selectedCourse = await chooseDateCourse({ latitude, longitude }, namedWaypoints, namedFinalSpots, targetDistanceKm, maxCourseDistanceKm, isCurrent);
if (!isCurrent()) return;

if (selectedCourse) {
setNearbySpot(selectedCourse.waypoint);
setDateFinalSpot(selectedCourse.finalSpot);
setSpotDistance(selectedCourse.totalDistance);
console.info('[date-search] succeeded', { mode: choices.dateGenre, waypointCount: namedWaypoints.length, finalCount: namedFinalSpots.length });
} else {
setNearbySpot(null);
setDateFinalSpot(null);
setSpotDistance(null);

setSearchFailed(true);
setSearchFailureReason('empty');
setSearchFailureMessage('この条件でデートコースに組み合わせられる異なるスポットが見つかりませんでした。');
console.info('[date-search] stopped', { reason: 'pair-shortage', waypointCount: namedWaypoints.length, finalCount: namedFinalSpots.length });
}
}

function searchAcquiresOwnGps(){return matchesApproximateScope(choices);}

async function findNearbySpot(normalSearchExpandLevel = searchExpandLevel) {
if(currentLocation)gachaDrawHistory.setContext(currentLocation,choices);
if (!searchAcquiresOwnGps() && (!currentLocation || !locationFetchedAt.current || Date.now() - locationFetchedAt.current > 30_000)) { setLocationMessage('検索前に新しい現在地を確認してください。以前の位置では検索しません。'); setIsSearching(false); setSearchFailed(false); setScreen('coin'); return; }
if (!matchesApproximateScope(choices) && !resetNormalAdventure()) return;
const searchId = `${Date.now().toString(36)}-${++normalSearchSequenceRef.current}`;

if (searchId) {
activeNormalSearchIdRef.current = searchId;
console.info('[normal-search] started', {
searchId,
distance: choices.distance,
expandLevel: normalSearchExpandLevel,
overpassRadiusMeters: getNormalSearchRadius(normalSearchExpandLevel),
haversineMaxMeters:
getDistanceRange(normalSearchExpandLevel).max * 1000,
at: new Date().toISOString(),
});
}

const isCurrent = () => activeNormalSearchIdRef.current === searchId;
setSearchFailureMessage('');
setSearchFailureReason(null);
setTrialSelection(null);setApproximateSelection(false);setTrialReport('');
trialAbortRef.current?.abort();
setSelectedGachaTreasure(null);

setIsSearching(true);
setSearchFailed(false);
normalArrivalRewardClaimedRef.current = false;
setHasArrivedAtNormalSpot(false);

try {
setNearbySpot(null);
setSelectedGachaTreasure(null);
setDateFinalSpot(null);
setSpotDistance(null);

if (choices.mood === 'デート') {
await findDateCourse(isCurrent);
return;
}

if(matchesApproximateScope(choices)) {
 const controller=new AbortController();trialAbortRef.current=controller;
 try{
 setTrialProgress('GPS現在地を確認しています…');const gpsStarted=performance.now();
 const fresh=await requestAccountPosition(()=>requestFreshSearchPosition({signal:controller.signal,onProgress:()=>{if(isCurrent()&&!controller.signal.aborted)setTrialProgress('古い位置情報を使わず、新しいGPS測位を待っています…');}}));const gpsMs=performance.now()-gpsStarted;if(!isCurrent()||controller.signal.aborted)return;rememberCurrentFix(fresh);
 setTrialProgress('施設・登録宝物を確認しています…');
 const result=await searchApproximate(fresh,{...choices},()=>withWalkingTrialDeadline(getTreasures(),controller.signal),controller.signal);if(!isCurrent()||controller.signal.aborted)return;
 const resetReady=resetNormalAdventure();activeNormalSearchIdRef.current=searchId;if(!resetReady)throw Error('冒険の保存状態を更新できませんでした。再試行してください。');
 setNearbySpot(result.spot);setSelectedGachaTreasure(result.treasure);setSpotDistance(result.distanceKm);setApproximateSelection(true);setTrialReport(result.report+'\nGPS前のログイン確認：'+Math.max(0,gpsMs-(freshPositionTiming(fresh)?.totalMs??gpsMs)).toFixed(1)+'ms\n'+freshPositionReport(fresh)+'\nGPS取得・ログイン確認：'+gpsMs.toFixed(1)+'ms\nGPS開始から結果準備：'+(performance.now()-gpsStarted).toFixed(1)+'ms');
 }catch(error){if(!isCurrent()||controller.signal.aborted)return;if(error instanceof StartupLocationFailure){setLocationMessage(locationFailureMessage(error));setLocationDiagnostic(error.report);setIsSearching(false);setScreen('coin');return;}setSearchFailureReason(error instanceof Error&&'code'in error&&error.code==='CANDIDATE_EMPTY'?'empty':'static');setSearchFailureMessage(error instanceof Error?error.message:'静的施設検索を完了できませんでした。');setTrialReport(error instanceof StartupLocationFailure?error.report:error instanceof Error&&'report'in error&&typeof error.report==='string'?error.report:'直線距離検索\n停止段階：ログイン状態確認またはGPS開始前');setSearchFailed(true);}
 return;
}

if(!currentLocation)return;
const sources = await loadNormalSearchSources(
() => getSpotsByMood(normalSearchExpandLevel),
getTreasures
);
if (!isCurrent()) return;
let lookupFailed = Boolean(sources.overpassError || sources.treasuresError);
let walkingFailed = false;
let limitReached = false;
const reportNoCandidates = () => {
const reason: SearchFailure = sources.overpassError instanceof StaticFacilityError ? 'static' : sources.overpassError ? 'overpass' : walkingFailed ? 'walking' : sources.treasuresError ? 'treasures' : limitReached ? 'limit' : validSpots.length === 0 && registeredCandidates.length === 0 ? 'empty' : 'distance';
console.info('[normal-search] stopped', { reason });
setSearchFailureReason(reason);
setSearchFailureMessage(searchFailureMessages[reason]);
setSearchFailed(true);
};
const spots = sources.overpass;
const registeredTreasures = sources.treasures;

if (sources.overpassError || sources.treasuresError) {
const failure: SearchFailure=sources.overpassError instanceof StaticFacilityError?'static':sources.overpassError?'overpass':'treasures';
setSearchFailureReason(failure);setSearchFailureMessage(searchFailureMessages[failure]);setSearchFailed(true);return;
}

const validSpots = getNamedSpots(spots);
const namedSpots = getSpotsInRange(spots, normalSearchExpandLevel);
const registeredDistanceRange =
choices.distance === '？km'
? getDistanceRange(normalSearchExpandLevel)
: getWalkingDistanceRange(normalSearchExpandLevel);
const registeredCandidates = getEligibleRegisteredTreasures(
registeredTreasures,
currentLocation,
choices.mood,
registeredDistanceRange,
choices.foodGenre, choices
);

console.log('取得したspots数:', spots.length);
console.log('名前ありspots数:', namedSpots.length);

if (searchId) {
console.info('[normal-search] overpass_complete', {
searchId,
overpassCount: spots.length,
validNameAndCoordinatesCount: validSpots.length,
haversineEligibleCount: namedSpots.length,
registeredTreasureCount: registeredTreasures.length,
registeredEligibleCount: registeredCandidates.length,
});
}

if (choices.distance === '？km') {
const selectedCandidate = selectNormalSearchCandidate(
namedSpots,
registeredCandidates, Math.random, gachaDrawHistory
);

if (!selectedCandidate) {
reportNoCandidates();
return;
}

console.info('[normal-search] succeeded', {
searchId, source: selectedCandidate.source,
overpassEligibleCount: namedSpots.length, registeredEligibleCount: registeredCandidates.length,
});

if (selectedCandidate.source === 'treasure') {
setSelectedGachaTreasure(selectedCandidate.treasure);
setNearbySpot(null);
setSpotDistance(selectedCandidate.distanceKm);
} else {
setSelectedSpot(selectedCandidate.candidate);
}

return;
}

const targetDistanceKm = getRadius() / 1000;
const closestCandidates = [...namedSpots]
.sort((spotA, spotB) => {
const locationA = getSpotLocation(spotA);
const locationB = getSpotLocation(spotB);

if (!locationA || !locationB) return 0;

const distanceA = calculateDistance(
currentLocation.latitude,
currentLocation.longitude,
locationA.lat,
locationA.lon
);
const distanceB = calculateDistance(
currentLocation.latitude,
currentLocation.longitude,
locationB.lat,
locationB.lon
);

return (
Math.abs(distanceA - targetDistanceKm) -
Math.abs(distanceB - targetDistanceKm)
);
})
.slice(0, 16);

const walkingDistanceRange = getWalkingDistanceRange(
normalSearchExpandLevel
);
const minWalkingDistanceMeters = walkingDistanceRange.min * 1000;
const maxWalkingDistanceMeters = walkingDistanceRange.max * 1000;
let eligibleCandidates: { spot: Spot; distanceMeters: number }[] = [];
let secondBatchExecuted = false;

try {
for (let batchStart = 0; batchStart < closestCandidates.length; batchStart += 8) {
if (!isCurrent()) return;
const batchNumber = batchStart / 8 + 1;
const batchCandidates = closestCandidates.slice(batchStart, batchStart + 8);
if (batchNumber === 2) secondBatchExecuted = true;

if (searchId) {
console.info('[normal-search] walking_batch_sent', {
searchId,
batchNumber,
candidateCount: batchCandidates.length,
});
}
const walkingDestinations = batchCandidates.map((spot, index) => {
const location = getSpotLocation(spot)!;

return {
id: String(index),
latitude: location.lat,
longitude: location.lon,
};
});

const walkingResults = await getWalkingDistances(
currentLocation,
walkingDestinations,
searchId ? { searchId, batchNumber } : undefined
);
if (!isCurrent()) return;
if (walkingResults.some(result => result.status === 'ERROR') || walkingResults.length !== batchCandidates.length) { lookupFailed = true; walkingFailed = true; }
const walkingStatusCounts = walkingResults.reduce(
(counts, result) => {
counts[result.status] += 1;
return counts;
},
{ OK: 0, NO_ROUTE: 0, ERROR: 0 }
);
const walkingDistanceById = new Map(
walkingResults
.filter(
(result) =>
result.status === 'OK' &&
typeof result.distanceMeters === 'number' &&
Number.isFinite(result.distanceMeters)
)
.map((result) => [result.id, result.distanceMeters as number])
);

eligibleCandidates = batchCandidates.flatMap((spot, index) => {
const distanceMeters = walkingDistanceById.get(String(index));

if (
typeof distanceMeters !== 'number' ||
distanceMeters < minWalkingDistanceMeters ||
distanceMeters > maxWalkingDistanceMeters
) {
return [];
}

return [{ spot, distanceMeters }];
});

if (searchId) {
console.info('[normal-search] walking_batch_complete', {
searchId,
batchNumber,
responseCount: walkingResults.length,
...walkingStatusCounts,
withinLimitCount: eligibleCandidates.length,
minWalkingDistanceMeters,
maxWalkingDistanceMeters,
});
}

if (eligibleCandidates.length > 0) break;
}
} catch (error) {
if (!isCurrent()) return;
lookupFailed = true; walkingFailed = true;
console.warn('[normal-search] walking-distance source failed');
eligibleCandidates = [];
}

if (searchId) {
console.info('[normal-search] second_batch', {
searchId,
executed: secondBatchExecuted,
});
}

const selectedCandidate = selectNormalSearchCandidate(
eligibleCandidates,
registeredCandidates, Math.random, gachaDrawHistory
);

if (!selectedCandidate) {
limitReached = namedSpots.length > closestCandidates.length;
if (searchId) {
console.warn('[normal-search] failed', {
searchId,
reason: lookupFailed ? 'service_failure' : namedSpots.length > closestCandidates.length ? 'candidate_limit_reached' : 'no_matching_candidates',
unexaminedCount: Math.max(0, namedSpots.length - closestCandidates.length),
});
}
setNearbySpot(null);
setSpotDistance(null);
reportNoCandidates();
return;
}

if (searchId) {
console.info('[normal-search] succeeded', {
searchId,
source: selectedCandidate.source,
distanceMeters:
selectedCandidate.source === 'treasure'
? selectedCandidate.distanceKm * 1000
: selectedCandidate.candidate.distanceMeters,
});
}

if (selectedCandidate.source === 'treasure') {
setSelectedGachaTreasure(selectedCandidate.treasure);
setNearbySpot(null);
setSpotDistance(selectedCandidate.distanceKm);
} else {
setSelectedSpot(selectedCandidate.candidate.spot);
setSpotDistance(selectedCandidate.candidate.distanceMeters / 1000);
}

} catch (error) {
if (!isCurrent()) return;
setSearchFailureMessage('検索サービスに接続できませんでした。少し待って、もう一度お試しください。');
if (searchId) {
console.error('[normal-search] failed', {
searchId,
reason: 'search_or_walking_api_error',
error: 'search_failed',
});
}
setNearbySpot(null);
setSelectedGachaTreasure(null);
setDateFinalSpot(null);
setSpotDistance(null);
setSearchFailed(true);
} finally {
if (isCurrent()) setIsSearching(false);
}
}

function getWalkRank(currentExp: number) {
if (currentExp >= 3000) return '👑 お散歩マイスター';
if (currentExp >= 1500) return '🗺️ お散歩マスター';
if (currentExp >= 700) return '🥾 お散歩探検家';
if (currentExp >= 300) return '🎒 お散歩好き';
if (currentExp >= 100) return '🌱 お散歩初心者';
return '🚶 お散歩素人';
}
function getWalkRankInfo(currentExp: number) {
if (currentExp >= 3000) {
return {
rank: '👑 お散歩マイスター',
current: currentExp,
next: currentExp,
progress: 100,
nextRank: '最高ランク',
};
}

if (currentExp >= 1500) {
return {
rank: '🗺️ お散歩マスター',
current: currentExp - 1500,
next: 1500,
progress: ((currentExp - 1500) / 1500) * 100,
nextRank: '👑 お散歩マイスター',
};
}

if (currentExp >= 700) {
return {
rank: '🥾 お散歩探検家',
current: currentExp - 700,
next: 800,
progress: ((currentExp - 700) / 800) * 100,
nextRank: '🗺️ お散歩マスター',
};
}

if (currentExp >= 300) {
return {
rank: '🎒 お散歩好き',
current: currentExp - 300,
next: 400,
progress: ((currentExp - 300) / 400) * 100,
nextRank: '🥾 お散歩探検家',
};
}

if (currentExp >= 100) {
return {
rank: '🌱 お散歩初心者',
current: currentExp - 100,
next: 200,
progress: ((currentExp - 100) / 200) * 100,
nextRank: '🎒 お散歩好き',
};
}

return {
rank: '🚶 お散歩素人',
current: currentExp,
next: 100,
progress: (currentExp / 100) * 100,
nextRank: '🌱 お散歩初心者',
};
}
function getTakaran(exp: number) {
if (exp >= 3000) {
return {
level: 6,
icon: '🧚✨',
message: 'やっと会えたね！ここまで育ててくれてありがとう✨',
};
}

if (exp >= 1500) {
return {
level: 5,
icon: '📦🌿',
message: 'もう少しで本当の姿になれる気がする…！',
};
}

if (exp >= 700) {
return {
level: 4,
icon: '📦🙌',
message: '一緒に冒険するのが毎日楽しみだよ！',
};
}

if (exp >= 300) {
return {
level: 3,
icon: '📦👀',
message: '今日はどんな宝物を探しに行く？',
};
}

if (exp >= 100) {
return {
level: 2,
icon: '📦✨',
message: 'こんにちは！少し目が覚めてきたよ！',
};
}

return {
level: 1,
icon: '📦',
message: '……💤',
};
}
function getTakaranNextInfo(exp: number) {
if (exp >= 3000) {
return {
nextLevel: '最高レベル',
remainingExp: 0,
};
}

if (exp >= 1500) {
return {
nextLevel: 'Lv6 精霊たからん',
remainingExp: 3000 - exp,
};
}

if (exp >= 700) {
return {
nextLevel: 'Lv5 目覚めかけの宝箱',
remainingExp: 1500 - exp,
};
}

if (exp >= 300) {
return {
nextLevel: 'Lv4 手が出てくる宝箱',
remainingExp: 700 - exp,
};
}

if (exp >= 100) {
return {
nextLevel: 'Lv3 目が覚めた宝箱',
remainingExp: 300 - exp,
};
}

return {
nextLevel: 'Lv2 少し目覚める宝箱',
remainingExp: 100 - exp,
};
}
function getRandomTakaranMessage(level: number) {
const messages: Record<number, string[]> = {
1: [
'……💤',
'すやすや眠っているみたい。',
'まだ宝箱は静かです。',
],
2: [
'……あれ？',
'少しだけ目が覚めてきたよ。',
'街の気配を感じる…！',
],
3: [
'今日はどんな宝物を探しに行く？',
'一緒に歩くと楽しいね！',
'なんだか宝物の予感がするよ✨',
'知らない道ってワクワクするね。',
],
4: [
'一緒に冒険しよう！',
'君とならもっと遠くまで行けそう！',
'街にはまだ宝物がいっぱいあるよ！',
],
5: [
'もう少しで本当の姿になれる気がする…！',
'僕は誰なんだろう…',
'君が集めた宝物が、僕の力になってるよ。',
],
6: [
'やっと会えたね！',
'君が集めた宝物で、僕は生まれたんだ。',
'これからも一緒に冒険しよう✨',
],
};

const levelMessages = messages[level] || messages[1];
return levelMessages[Math.floor(Math.random() * levelMessages.length)];
}
function getAchievements(adventureCount: number) {
const achievements = [];

if (adventureCount >= 1) {
achievements.push('🏅 はじめての宝物');
}

if (adventureCount >= 5) {
achievements.push('🏅 街歩き見習い');
}

if (adventureCount >= 10) {
achievements.push('🏅 宝探し好き');
}

return achievements;
}
function getNewAchievement(count: number) {
if (count === 1) return '🏅 はじめての宝物';
if (count === 5) return '🏅 街歩き見習い';
if (count === 10) return '🏅 宝探し好き';
return '';
}
function getDestination() {
switch (choices.mood) {
case 'カフェ':
return {
title: 'ほっと一息つける場所',
place: '近くのカフェ',
description:
'今日は少しだけ寄り道して、お気に入りの一杯を探してみましょう。',
mission: '気になるメニューを1つ見つける。',
mapQuery: '近くのカフェ',
};

case '写真':
return {
title: '写真に残したくなる場所',
place: '近くの写真スポット',
description: 'いつもなら通り過ぎる景色を探してみましょう。',
mission: '今日だけの1枚を撮る。',
mapQuery: '近くの写真スポット',
};

case 'グルメ':
return {
title: 'お腹が喜ぶ場所',
place: '近くの飲食店',
description: '歩いた先で気になるお店を探してみましょう。',
mission: '看板メニューを見つける。',
mapQuery: '近くの飲食店',
};

case 'イベント':
return {
title: '街のイベントスポット',
place: '近くのイベントスポット',
description: '今日は少しだけ特別な場所へ出かけてみましょう。',
mission: '気になる展示や景色を1つ見つける。',
mapQuery: '近くの博物館',
};

case 'デート':
if (choices.dateGenre === '夜景') {
return {
title: '夜景デート',
place: '近くの夜景スポット',
description: '街の灯りを眺めながら特別な時間を過ごそう。',
mission: '写真を1枚撮る。',
mapQuery: '展望台',
};
}

if (choices.dateGenre === '食べ歩き') {
return {
title: '食べ歩きデート',
place: '近くの食べ歩きスポット',
description: '気になるお店を巡ろう。',
mission: '気になるお店を1軒見つける。',
mapQuery: '近くの商店街',
};
}

if (choices.dateGenre === 'まったり') {
return {
title: 'まったりデート',
place: '公園・川辺・温泉・映画館',
description: '今日は予定を詰め込まず、のんびり過ごそう。',
mission:
'最近楽しかったことを話したり、景色を眺めてのんびり過ごそう。',
mapQuery: '近くの公園',
};
}

if (choices.dateGenre === 'イベント') {
return {
title: 'イベントデート',
place: '近くのイベントスポット',
description: '普段行かない場所へ。',
mission: '新しい発見をする。',
mapQuery: '近くの水族館',
};
}

return {
title: '誰かと歩きたくなる場所',
place: '近くのデートスポット',
description: '景色や会話を楽しめる場所へ。',
mission: 'ゆっくり歩ける道を見つける。',
mapQuery: '近くのデートスポット',
};

case '自然':
return randomItem([
{
title: '水の音が聞こえる場所',
place: '近くの公園',
description: '少しだけ遠回りして、緑や水辺を探してみましょう。',
mission: '鳥の声や風の音を聞いてみる。',
mapQuery: '近くの公園',
},
{
title: '風が気持ちいい場所',
place: '近くの公園',
description: '風を感じながら歩いてみましょう。',
mission: '空を見上げる。',
mapQuery: '近くの公園',
},
{
title: '緑に囲まれた場所',
place: '近くの公園',
description: '自然の中で深呼吸してみましょう。',
mission: '気になる木を見つける。',
mapQuery: '近くの公園',
},
]);

case 'ストレス解消':
return {
title: '心をゆるめる場所',
place: '近くのリラックススポット',
description: '少しだけ肩の力を抜ける場所へ向かいましょう。',
mission: '深呼吸を3回する。',
mapQuery: '近くの公園',
};

case '神社・お寺':
return {
title: '心が整う場所',
place: '近くの神社・お寺',
description: '今日は少しだけ足を伸ばして、静かな場所で心を整えてみましょう。',
mission: '鳥居や本堂の前で、深呼吸を1回する。',
mapQuery: '近くの神社',
};

default:
return {
title: 'まだ知らない街の宝物',
place: '近くの気になるスポット',
description:
'今日は目的を決めすぎず、街の中にある小さな発見を探してみましょう。',
mission: '気になったものを1つ写真に残す。',
mapQuery: '近くの観光スポット',
};
}
}

function getDateCourse() {
if (choices.mood !== 'デート') return null;

if (choices.dateGenre === '食べ歩き') {
return ['カフェを楽しむ', '周辺を散策する', '気になるお店を1軒見つける'];
}

if (choices.dateGenre === '夜景') {
return ['カフェでひと休み', '夕焼けを探す', '夜景スポットへ向かう'];
}

if (choices.dateGenre === 'イベント') {
return [
'気になる展示やイベントを探す',
'近くのカフェで感想を話す',
'帰り道に写真を1枚撮る',
];
}

if (choices.dateGenre === 'まったり') {
return [
'カフェでひと休みする',
'川辺や公園を散歩する',
'最近楽しかったことを話す',
];
}

return ['カフェでひと休みする', '街を散策する', '気になる場所へ向かう'];
}

const destination = getDestination();
const walkRankInfo = getWalkRankInfo(exp);
const takaran = getTakaran(exp);
const takaranNextInfo = getTakaranNextInfo(exp);
const takaranMessage = getRandomTakaranMessage(takaran.level);
const achievements = getAchievements(adventureCount);
const dateCourse = getDateCourse();
const displayPlace =
choices.mood === 'デート'
? dateFinalSpot?.tags?.name || nearbySpot?.tags?.name || 'デートコースを探しています'
: selectedGachaTreasure?.name || nearbySpot?.tags?.name || '宝物を探しています';
const displayedTreasureRatingSummary = treasureRatingSummary ?? {
averageRating: 0,
ratingCount: 0,
};
const displayedTreasureRank = verifiedGrowthEnabled() ? null : getTreasureRankForResult(
selectedGachaTreasure,
displayedTreasureRatingSummary
);
useEffect(() => {
const previousRank = ratingSubmissionPreviousRankRef.current;
if (!hasSubmittedTreasureRating || !previousRank || !displayedTreasureRank) return;

if (isTreasureRankUp(previousRank, displayedTreasureRank)) {
setTreasureRankUp({ previous: previousRank, next: displayedTreasureRank });
ratingSubmissionPreviousRankRef.current = null;
}
}, [
displayedTreasureRank,
hasSubmittedTreasureRating,
selectedGachaTreasure?.discovery_count,
treasureRatingSummary,
]);
function getNormalAdventureTarget(): AdventureTarget | null {
if (choices.mood === 'デート') return null;
if (selectedGachaTreasure?.id !== undefined) return {
kind: 'treasure', id: String(selectedGachaTreasure.id),
latitude: selectedGachaTreasure.latitude, longitude: selectedGachaTreasure.longitude,
};
const location = nearbySpot ? getSpotLocation(nearbySpot) : null;
return nearbySpot && location ? { kind: 'normal', id: nearbySpot.type + ':' + nearbySpot.id,
latitude: location.lat, longitude: location.lon } : null;
}
function cancelAdventureOperation() {
adventureOperationRef.current++;
departureAbort.current?.abort();adventureSession.cancelPending();
dateSession.cancelPending();
setIsAdventureBusy(false);
setAdventureMessage('');
}
function resetNormalAdventure() {
activeNormalSearchIdRef.current = null;
cancelAdventureOperation();
try {
const hadDateReward = dateSession.current?.rewardClaimed;
dateSession.reset();
if (hadDateReward) {
setExp(Number(localStorage.getItem('machiTakarabakoExp')));
setAdventureCount(Number(localStorage.getItem('machiTakarabakoAdventureCount')));
}
adventureSession.reset(); setCourseStep(1); return true;
}
catch { setAdventureMessage('冒険の保存状態を更新できませんでした。ブラウザの保存設定を確認してください。'); return false; }
}
const normalTarget = getNormalAdventureTarget();
const normalTargetKey = normalTarget ? JSON.stringify(normalTarget) : '';
useEffect(() => {
cancelAdventureOperation();
return () => { adventureOperationRef.current++; departureAbort.current?.abort();adventureSession.cancelPending(); dateSession.cancelPending(); };
}, [screen, normalTargetKey, nearbySpot, dateFinalSpot]);

const mapStartInFlight=useRef(false);
const startMapAdventure:StartPublicTreasureWalk=async(treasure,recheck,signal)=>{
 if(mapStartInFlight.current)throw Error('出発を確認中です。');
 if(isWalkingAdventure(adventureSession.current)||dateSession.current&&!dateSession.current.rewardClaimed)throw Error('進行中のお散歩・デートを先に終了してください。');
 const uid=profileIdentity.current;if(!uid)throw Error('Googleログインを確認してください。');
 const abortMapDeparture=()=>departureAbort.current?.abort();signal.addEventListener('abort',abortMapDeparture,{once:true});
 mapStartInFlight.current=true;const operation=++adventureOperationRef.current;setIsAdventureBusy(true);
 try{const adventure=await startMapWalking(adventureSession,treasure,recheck,{uid,name,signal,beforePersist:()=>{
  if(operation!==adventureOperationRef.current||profileIdentity.current!==uid||dateSession.current&&!dateSession.current.rewardClaimed)throw Error('画面またはログイン状態が変わりました。もう一度確認してください。');
  dateSession.clearCompleted();
 }});
 if(!adventure||signal.aborted||operation!==adventureOperationRef.current)return;
 activeNormalSearchIdRef.current=null;trialAbortRef.current?.abort();cancelWalkingTrial();
 setNearbySpot(null);setDateFinalSpot(null);setSelectedGachaTreasure(adventure.result.treasure);setChoices(adventure.result.choices as typeof choices);setSpotDistance(adventure.result.distanceKm);setCourseStep(1);setTrialSelection(null);setApproximateSelection(true);
 normalArrivalRewardClaimedRef.current=false;setHasArrivedAtNormalSpot(false);rememberCurrentFix(adventure.departure);setAdventureMessage('地図で選んだ宝物へ出発しました。');setScreen('walking');
 }finally{signal.removeEventListener('abort',abortMapDeparture);mapStartInFlight.current=false;if(operation===adventureOperationRef.current)setIsAdventureBusy(false);}
};

async function startNormalAdventure() {
if (isAdventureBusy) return;
const target = getNormalAdventureTarget();
if (!target) { setAdventureMessage('目的地の位置を確認できませんでした。'); return; }
const operation = ++adventureOperationRef.current;
setIsAdventureBusy(true);
setAdventureMessage('出発地点を確認しています…GPS精度の改善を待つ場合があります。');
try {
const adventure = await adventureSession.start(target, {
spot: nearbySpot, treasure: selectedGachaTreasure, choices, distanceKm: spotDistance, playerName: name, ...(profileIdentity.current?{discovererUid:profileIdentity.current}:{}), ...(trialSelection ? { walkingTrial: trialSelection } : {}), ...(usesStraightLineDistance(approximateSelection, choices.distance) ? { distanceKind: 'straight-line' as const } : {}),
}, choices.distance === '？km' || trialSelection || approximateSelection ? undefined : getDepartureWalkingDistance);
if (!adventure || operation !== adventureOperationRef.current) return;
rememberCurrentFix(adventure.departure);
setAdventureMessage(adventure.rewardClaimed ? 'この冒険は完了しています。' : '冒険を開始しました！ 現地に着いたら「到着した！」を押してください。');
// Open Maps only from the next explicit navigation tap, never after awaiting GPS.
setScreen(adventure.rewardClaimed ? 'result' : 'walking');

} catch (error) {
if (operation === adventureOperationRef.current)
{setAdventureMessage(error instanceof Error ? error.message : '冒険を開始できませんでした。もう一度試してください。');if(error instanceof Error&&'report'in error&&typeof error.report==='string')setTrialReport(error.report);}
} finally { if (operation === adventureOperationRef.current) setIsAdventureBusy(false); }
}
function resumeAdventureNavigation() {
const adventure = adventureSession.current;
if (!isWalkingAdventure(adventure) || isAdventureBusy) return false;
try {
adventureSession.openNavigation(adventure.id, () => {});
setAdventureMessage('Googleマップで徒歩ルートを開きました。戻ってもお散歩は続けられます。');return true;
} catch (error) { setAdventureMessage(error instanceof Error ? error.message : 'Googleマップを開けませんでした。もう一度お試しください。');return false; }
}
function endWalkingAdventure(): string | undefined {
  const adventure = adventureSession.current;
  if (!isWalkingAdventure(adventure)) return 'お散歩の状態が変わりました。画面を再読み込みしてください。';
  try {
    if (!adventureSession.endWalking(adventure.id)) return 'お散歩の状態が変わりました。画面を再読み込みしてください。';
  } catch { return 'お散歩の終了を保存できませんでした。保存設定を確認して、もう一度お試しください。'; }
  adventureOperationRef.current++;
  departureAbort.current?.abort();
  setIsAdventureBusy(false);
  setAdventureMessage('');
  setNearbySpot(null);
  setSelectedGachaTreasure(null);
  setSpotDistance(null);
  setHasArrivedAtNormalSpot(false);
  setScreen('home');
  return undefined;
}

async function confirmNormalArrival() {
if (isAdventureBusy) return;
const operation = ++adventureOperationRef.current;
setIsAdventureBusy(true);
setAdventureMessage('現在地を確認しています…');
const message = await adventureSession.arrive(getNormalAdventureTarget(), (adventure) => {
if(adventure.arrival)rememberCurrentFix(adventure.arrival);
const book=saveArrivedDiscovery(localStorage,profileIdentity.current,adventure);setPersonalDiscoveries(book.records);setPersonalDiscoveryMessage(book.message);
const arrivedTreasure = adventure.result.treasure;
const rewardExp = getNormalArrivalRewardExp(adventure.target.kind === 'treasure');
if (!claimNormalArrivalOnce(normalArrivalRewardClaimedRef)) return;
setHasArrivedAtNormalSpot(true);

setAdventureHistory((currentHistory) => {
const nextHistory = recordArrivedTreasure(
currentHistory,
arrivedTreasure,
true
);
if (nextHistory !== currentHistory) {
try {
return saveAdventureHistory(nextHistory);
} catch (error) {
console.error('[adventure-history] Local save failed without blocking arrival', error);
}
}
return nextHistory;
});

const treasureId = getTreasureDiscoveryTargetId(arrivedTreasure);
if (treasureId !== null && !verifiedGrowthEnabled()) {
void updateTreasureDiscoveryWithoutBlocking(
() => incrementTreasureDiscovery(treasureId),
(discoveryCount) => {
setSelectedGachaTreasure((currentTreasure) =>
currentTreasure?.id === treasureId
? { ...currentTreasure, discovery_count: discoveryCount }
: currentTreasure
);
},
(error) => {
console.error('[treasure-discovery] Count update failed without blocking arrival reward', error);
}
);
}

setExp((currentExp) => {
const beforeRank = getWalkRank(currentExp);
const nextExp = currentExp + rewardExp;
const afterRank = getWalkRank(nextExp);

if (beforeRank !== afterRank) {
setLevelUpMessage(`✨ LEVEL UP!! ${afterRank} になりました！`);
}

return nextExp;
});

setAdventureCount((count) => {
const nextCount = count + 1;
const newAchievement = getNewAchievement(nextCount);

if (newAchievement) {
setAchievementMessage(`🏆 実績解除！ ${newAchievement}`);
}

return nextCount;
});

setScreen('arrival');
});
if (operation === adventureOperationRef.current) {
setAdventureMessage(message);
setIsAdventureBusy(false);
}
}

function openMapForSpot(spot: Spot | null, fallbackQuery: string) {
const location = spot ? getSpotLocation(spot) : null;

if (location && currentLocation) {
window.open(
buildGoogleMapsDirectionsUrl(
currentLocation,
{ latitude: location.lat, longitude: location.lon }
),
'_blank'
);
return;
}

const query = currentLocation
? `${fallbackQuery} near ${currentLocation.latitude},${currentLocation.longitude}`
: fallbackQuery;

window.open(
`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`,
'_blank'
);
}

async function openWaypointMap() {
if (isAdventureBusy || !nearbySpot || !dateFinalSpot) return;
const operation = ++adventureOperationRef.current;
setIsAdventureBusy(true); setAdventureMessage('出発地点を確認しています…');
try {
const date = await dateSession.start({ waypoint: nearbySpot, final: dateFinalSpot, choices, distanceKm: spotDistance, playerName: name });
if (!date || operation !== adventureOperationRef.current) return;
setCourseStep(date.rewardClaimed ? 5 : date.waypointArrival ? 3 : 2);
setAdventureMessage('冒険を開始しました。現地でGPS到着確認をしてください。');
navigateAdventureMap(date.departure, date.waypoint);
} catch (error) {
if (operation === adventureOperationRef.current) setAdventureMessage(error instanceof Error ? error.message : '冒険を保存できませんでした。もう一度試してください。');
} finally { if (operation === adventureOperationRef.current) setIsAdventureBusy(false); }
}
function openFinalMap() {
const date = dateSession.current;
if (!date?.waypointArrival || date.rewardClaimed || isAdventureBusy) return;
setCourseStep(4);
navigateAdventureMap(date.waypointArrival, date.final);
}
async function confirmDateArrival(stage: 'waypoint' | 'final') {
if (isAdventureBusy) return;
const operation = ++adventureOperationRef.current;
setIsAdventureBusy(true); setAdventureMessage('現在地を確認しています…');
const previousExp = exp, previousCount = adventureCount;
const message = await dateSession.arrive(stage, dateSession.current?.id);
if (operation !== adventureOperationRef.current) return;
const date = dateSession.current;
if (date?.rewardClaimed && date.rewardTotals &&
Number(localStorage.getItem('machiTakarabakoExp')) >= date.rewardTotals.exp &&
Number(localStorage.getItem('machiTakarabakoAdventureCount')) >= date.rewardTotals.count) {
const nextExp = Number(localStorage.getItem('machiTakarabakoExp'));
const nextCount = Number(localStorage.getItem('machiTakarabakoAdventureCount'));
setExp(nextExp); setAdventureCount(nextCount);
if (getWalkRank(previousExp) !== getWalkRank(nextExp)) setLevelUpMessage('✨ LEVEL UP!! ' + getWalkRank(nextExp) + ' になりました！');
if (nextCount > previousCount) setAchievementMessage(getNewAchievement(nextCount) || '');
setCourseStep(5);
} else if (stage === 'waypoint' && date?.waypointArrival) setCourseStep(3);
setAdventureMessage(message); setIsAdventureBusy(false);
}

function openGoogleMap() {
if (selectedGachaTreasure && currentLocation) {
window.open(
buildGoogleMapsDirectionsUrl(currentLocation, selectedGachaTreasure),
'_blank'
);
return;
}

if (choices.mood === 'デート') {
const waypointLocation = nearbySpot ? getSpotLocation(nearbySpot) : null;
const finalLocation = dateFinalSpot ? getSpotLocation(dateFinalSpot) : null;

if (currentLocation && waypointLocation && finalLocation) {
window.open(
buildGoogleMapsDirectionsUrl(
currentLocation,
{ latitude: finalLocation.lat, longitude: finalLocation.lon },
{ latitude: waypointLocation.lat, longitude: waypointLocation.lon }
),
'_blank'
);
return;
}
}
openMapForSpot(nearbySpot, destination.mapQuery);
}

async function handleTreasureRatingSubmit() {
const treasure = selectedGachaTreasure;
const treasureId = treasure?.id;

if (
!treasure ||
treasureId === undefined ||
!hasArrivedAtNormalSpot ||
!isValidTreasureRating(selectedTreasureRating) ||
isTreasureRatingSubmitting ||
hasSubmittedTreasureRating
) {
return;
}

setIsTreasureRatingSubmitting(true);
setTreasureRatingError('');

try {
const previousRank = getTreasureRank(
treasure.discovery_count ?? 0,
displayedTreasureRatingSummary
);
ratingSubmissionPreviousRankRef.current = previousRank;
const summary = await submitTreasureRating(treasureId, selectedTreasureRating);
setTreasureRatingSummary(summary);
setHasSubmittedTreasureRating(true);
} catch (error) {
ratingSubmissionPreviousRankRef.current = null;
console.error('[treasure-rating] Submission failed without affecting arrival', error);
setTreasureRatingError('評価を送信できませんでした。もう一度お試しください。');
} finally {
setIsTreasureRatingSubmitting(false);
}
}


return (
<main className={`app-shell ${screen === 'my-page' ? 'account-mode' : !hasStarted ? 'title-mode' : screen === 'arrival' ? 'arrival-mode' : screen === 'walking' ? 'walking-mode' : screen === 'home' || screen === 'condition' || (screen === 'result' && choices.mood !== 'デート') ? 'explore-mode' : ''}`}>
{selectedGachaTreasure?.id && profileIdentity.current && verifiedGrowthEnabled() && (screen === 'result' || screen === 'arrival') && <VerifiedTreasureCard key={profileIdentity.current+':'+selectedGachaTreasure.id} uid={profileIdentity.current} id={selectedGachaTreasure.id} arrived={hasArrivedAtNormalSpot}/>}
{trialReport && (screen === 'result' || screen === 'searching') && <WalkingTrialReport report={trialReport} failed={searchFailed} />}


{screen === 'my-page' ? (
<>
<MyPage showOwnPosts={Boolean(registeredTreasure)} adventurerName={name} onNameChange={setName} onAccountChanged={() => { cancelWalkingTrial(); trialAbortRef.current?.abort(); locationFetchedAt.current = 0; setCurrentLocation(null); if (!isWalkingAdventure(adventureSession.current) && !(dateSession.current && !dateSession.current.rewardClaimed)) { setName(''); setHasStarted(false); } }} adventureInProgress={isWalkingAdventure(adventureSession.current) || Boolean(dateSession.current && !dateSession.current.rewardClaimed)} onBack={() => { window.history.replaceState(null, '', window.location.pathname); if (dateSession.current) { resumeWalkingAdventure(); } else setScreen(adventureRestoreScreen(adventureSession.current)); }} />
</>
) : !hasStarted ? (
<div
className="title-screen full-screen"
style={{
backgroundImage: showTitleBackdrop ? `url(${titleBackground})` : undefined,
backgroundSize: 'cover',
backgroundPosition: 'center',
backgroundRepeat: 'no-repeat',
}}
>
<section className="intro" aria-labelledby="app-title">
<p className="eyebrow"><IconText text=" 🌿 お散歩が、もっとワクワクする。 " /></p>

<div className="title-main-row">
<img
src={takaranImage}
alt="たからん"
className="title-main-takaran"
/>

<h1 id="app-title" className="title-main-text">
<span>街は</span>
<span>宝箱</span>
</h1>
</div>

<p className="subtitle">
お散歩がもっと楽しくなる宝探しアプリ
</p>

<div className="title-divider" />

<p className="description">
街には、まだ見ぬ宝物が眠っている。<br />
今日だけの景色、出会い、思い出を<br />
探しに行こう。
</p>
</section>

<StartupRegistration recoveredName={recoveredName} onIdentity={uid => { profileIdentity.current = uid; restorePersonalBook(uid); }} onRegistrationNeeded={() => setShowTitleBackdrop(true)} onStart={(playerName, fix) => {
setName(playerName); setHasStarted(true);
if (fix) rememberCurrentFix(fix);
if (dateSession.current) setScreen('result');
else setScreen(adventureSession.current ? adventureRestoreScreen(adventureSession.current) : 'home');
}} />
</div>
) : screen === 'arrival' && adventureSession.current?.rewardClaimed ? (
<ArrivalScreen
adventure={adventureSession.current}
rank={displayedTreasureRank?.label}
onPost={() => void openTreasureRegistration('adventure')} posting={isTreasureLocationLoading}
onHome={() => { setScreen('home'); window.scrollTo(0, 0); }}
onNext={() => { setSearchExpandLevel(0); setCourseStep(1); setScreen('condition'); window.scrollTo(0, 0); }}
onRate={() => { arrivalRatingRequestedRef.current = true; setScreen('result'); }}
/>
) : screen === 'walking' && isWalkingAdventure(adventureSession.current) ? (
<WalkingScreen
adventure={adventureSession.current}
busy={isAdventureBusy}
registering={isTreasureLocationLoading}
message={adventureMessage}
onDiscover={() => {setTreasureLocationError('冒険の目的地への投稿は、GPS到着確認後に行えます。途中の発見はホームの「今いる場所を宝物にする」から投稿できます。');}}
onNavigate={resumeAdventureNavigation}
onArrive={confirmNormalArrival}
onEnd={endWalkingAdventure}
/>
) : screen === 'home' ? (
<section className="home-screen">
<HomeLocationStatus state={homeLocationState} busy={locationBusy} message={locationMessage} diagnostic={locationDiagnostic} onRetry={()=>{void getCurrentLocation();}}/>
<HomeExplore name={trimmedName} onExplore={openSearchConditions} onCollection={openTreasureMap} />
<details className="home-companion">
<summary><IconText text="🌿 たからんと冒険の記録 " /><span>Lv.{takaran.level}</span></summary>
<div
className="treasure-box-card takaran-tap-card"
>
<button
type="button"
className="takaran-character-button"
disabled={locationBusy}
aria-label="たからんで現在地を再取得する"
onClick={(event) => {
void getCurrentLocation();
const button = event.currentTarget;

button.classList.remove('is-bouncing');

requestAnimationFrame(() => {
button.classList.add('is-bouncing');
});
}}
>
<img
src={takaranWelcome}
alt="たからん"
className="takaran-main-image"
/>
</button>

<div className="takaran-level-badge"><IconText text=" 🌟 Lv." />{takaran.level}
</div>

<h2 className="takaran-name">
たからん
</h2>

<div className="takaran-speech-bubble">
<span className="speech-sparkle"><IconText text="✨" /></span>

<p>
{takaranSpeech}
</p>
</div>

<small>位置情報は、宝物検索・登録・冒険のために利用します。</small>
<button
className="takaran-location-button"
type="button"
onClick={(event) => { event.stopPropagation(); openSearchConditions(); }}
>
<IconText text="✨ 宝物を探しに行く" />
</button>
<p className="adventure-ready">
<IconText text="🧭 条件を選ぶだけで、検索時に現在地を確認します" />
</p>

{takaranNextInfo.remainingExp > 0 ? (
<div className="takaran-evolution-card">
<p className="takaran-next-title"><IconText text=" ⭐ 次の進化まであと " /></p>

<strong className="takaran-next-exp">
{takaranNextInfo.remainingExp} EXP
</strong>

<div className="takaran-exp-bar">
<div
className="takaran-exp-bar-fill"
style={{
width: `${Math.min(
((100 - takaranNextInfo.remainingExp) / 100) * 100,
100
)}%`,
}}
/>
</div>

<p className="takaran-exp-label">
{Math.max(100 - takaranNextInfo.remainingExp, 0)} / 100 EXP
</p>
</div>
) : (
<div className="takaran-evolution-card">
<p className="takaran-next-title"><IconText text=" 🎉 たからんは最高レベルです！ " /></p>
</div>
)}

<div className="walk-rank-card">
<p className="walk-rank-kicker">
🏅 お散歩ランク
</p>

<strong className="walk-rank-name">
{walkRankInfo.rank}
</strong>

<div className="walk-rank-exp-row">
<span>
{walkRankInfo.current} / {walkRankInfo.next} EXP
</span>

<span>
{Math.min(Math.round(walkRankInfo.progress), 100)}%
</span>
</div>

<div className="exp-bar">
<div
className="exp-bar-fill"
style={{
width: `${Math.min(walkRankInfo.progress, 100)}%`,
}}
/>
</div>

<p className="walk-rank-next"><IconText text=" 次のランク：🌱 " />{walkRankInfo.nextRank}
</p>
</div>
</div>

</details>

<button
className="treasure-discovery-button"
type="button"
onClick={() => void openTreasureRegistration('daily')}
disabled={isTreasureLocationLoading}
>
<span aria-hidden="true"><IconText text="💎" /></span>
<span>
<strong>
{isTreasureLocationLoading ? '今いる場所を確認中…' : '今いる場所を宝物にする'}
</strong>
<small>
冒険検索なしで、その場の宝物を投稿する
</small>
</span>
</button>
</section>

) : screen === 'treasure-map' ? (
<section className="treasure-map-screen">
{isTreasureMapLoading ? (
<div className="treasure-map-message" role="status">宝物を読み込んでいます…</div>
) : treasureMapError ? (
<div className="treasure-map-message" role="alert">
<p>{treasureMapError}</p>
<button type="button" aria-current={screen === 'treasure-map' ? 'page' : undefined} onClick={openTreasureMap}>もう一度読み込む</button>
</div>
) : (
<MyTreasureBook publicMapEnabled={releaseFeatures.publicMap} onStartPublicTreasure={startMapAdventure} key={profileIdentity.current??'guest'} uid={profileIdentity.current??null} onExplore={() => setScreen('condition')} collectionProps={{
 treasures:mapTreasures,
 ratingSummaries:mapTreasureRatingSummaries,
 ratingSummariesAvailable:areMapTreasureRatingsAvailable,
 selectedMapTreasure,
 onSelectMapTreasure:setSelectedMapTreasure,
 currentLocation,
 onStartAdventure:()=>setScreen('condition'),
 onRegisterTreasure:()=>void openTreasureRegistration('daily'),
 adventureHistory,
 discoveries:personalDiscoveries,
 discoveryMessage:personalDiscoveryMessage,
}}/>
)}
</section>
) : screen === 'treasure-register' ? (
<section className="treasure-register-screen" aria-live="polite">
<div className="treasure-register-header">
<p className="treasure-register-kicker"><IconText text="💎 街の宝物メモ" /></p>
<h2>ここを宝物として残そう！</h2>
<p>写真とひとことだけで、すぐに記録できます。</p>
</div>

{registeredTreasure ? (
<div className="treasure-registration-complete">
<div className="treasure-registration-icon" aria-hidden="true"><IconText text="✨💎✨" /></div>
<h3>宝物を登録しました！</h3>
<p>投稿は下部「図鑑」の「自分で発見した宝物」で確認できます。冒険の発見記録やEXPは投稿だけでは増えません。</p>
<button type="button" onClick={()=>void openTreasureMap()}>自分の投稿を見る</button>
<p className="treasure-registration-note">
宝物の情報を保存しました。
{photoSizeReport&&<span>{photoSizeReport}</span>}
</p>

{treasureImagePreview && (
<img
src={treasureImagePreview}
alt="選択した宝物"
className="treasure-photo-preview"
/>
)}

{additionalTreasurePreview&&<img src={additionalTreasurePreview} alt="保存した追加写真" className="treasure-photo-preview"/>}
<dl className="treasure-confirmation-list">
<div>
<dt>名前</dt>
<dd>{registeredTreasure.name}</dd>
</div>
<div>
<dt>カテゴリ</dt>
<dd><IconText text={registeredTreasure.category} /></dd>
</div>
<div>
<dt>ひとこと</dt>
<dd>{registeredTreasure.comment || '（なし）'}</dd>
</div>
<div>
<dt>現在地</dt>
<dd>
緯度 {registeredTreasure.latitude.toFixed(6)} / 経度{' '}
{registeredTreasure.longitude.toFixed(6)}
</dd>
</div>
<div>
<dt>写真</dt>
<dd>{treasureImagePreview?'代表画像1枚'+(additionalTreasurePreview?'・追加画像1枚':''):'（なし）'}</dd>
</div>
</dl>

<button
className="gacha-button treasure-register-primary"
type="button"
onClick={closeTreasureRegistration}
>
<IconText text={(isWalkingAdventure(adventureSession.current) || Boolean(dateSession.current && !dateSession.current.rewardClaimed)) ? '🚶 冒険の続きに戻る' : 'ホームへ戻る'} />
</button>
</div>
) : (
<>
<BathPhotoNotice visible={choices.mood===BATH_MOOD||['🎡 遊び・エンタメ｜温泉・銭湯','🎡 遊び・エンタメ｜スパ・サウナ'].includes(treasureCategory)}/>
<form className="treasure-register-form" onSubmit={handleTreasureRegistration}>
{releaseFeatures.loading&&<p role="status">投稿の設定を確認しています。カテゴリーを保持したままお待ちください。</p>}
{releaseFeatures.failed&&<div role="alert"><p>投稿の設定を確認できませんでした。入力はそのまま残っています。</p><button type="button" onClick={()=>{setTreasureSaveError('');releaseFeatures.retry();}}>投稿設定を再確認する</button></div>}
<p>{postingMode==='adventure'?'GPS到着済みの目的地への投稿':'日常の発見：最初に確認した地点への投稿'}。保存直前にGPSを再確認します。投稿だけではEXP・育成の発見数は増えません。</p>
<p role="status">{treasureLocation ? '前回確認したGPS精度：約'+Math.ceil(treasureLocation.accuracy)+'m（保存時に再確認）' : '現在地の再確認が必要です。'}</p>
<button type="button" disabled={isTreasureSaving||isTreasureLocationLoading} onClick={()=>void refreshPostingLocation()}>{isTreasureLocationLoading?'現在地を確認中…':'投稿用の現在地だけ再取得する'}</button>
{postingUncertain&&<p role="alert">保存結果が不明です。内容を固定しています。「同じ投稿の保存を再確認する」で重複せず再確認できます。写真は削除していません。</p>}
<fieldset disabled={isTreasureSaving||postingUncertain} style={{border:0,padding:0,margin:0,minWidth:0}}>
{(releaseFeatures.automaticPublication||mapConsent)&&<MapPublicationConsentField value={mapConsent} onChange={setMapConsent} disabled={!releaseFeatures.automaticPublication}/>}
{catalogTarget&&<><p>ガチャで到着した店舗への写真投稿です。施設IDをサーバーで確認して保存します。</p>{!catalogPostReady&&<p role="status">店舗の投稿条件を確認中です。</p>}<ResultPhotoConsentField accepted={resultPhotoConsent} onChange={setResultPhotoConsent} disabled={!catalogPostReady||isTreasureSaving||postingUncertain}/></>}
<div className="treasure-location-card">
<span aria-hidden="true"><IconText text="📍" /></span>
<div>
<strong>固定した投稿地点</strong>
{catalogTarget?<p>ガチャで選んだ店舗に追加します。写真は最大{spotPhotoLimit}枚です。</p>:spotPostingOn ? <p>{spotSelection.kind==='new'?'現在地を新しい宝物として登録します。':'選んだ場所へ写真と発見メモを追加します。'}</p> : postingTarget.current ? (
<p>
緯度 {postingTarget.current.latitude.toFixed(6)}<br />
経度 {postingTarget.current.longitude.toFixed(6)}
</p>
) : (
<p>現在地を取得できていません。</p>
)}
</div>
</div>

<label className="treasure-form-field">
<span>{spotPostingOn?'写真1：ベストショット（必須）':'写真1：代表画像（任意）'}</span>
<input
type="file"
ref={treasureImageInputRef}
accept="image/*"
onChange={handleTreasureImageChange}
disabled={isTreasureSaving}
/>
<small>{spotPostingOn&&spotPhotoLimit===1?'この場所への追加投稿は1枚です。':'写真は最大2枚です。'}送信前に自動圧縮します。30KB前後を目安に、画質が必要な写真は容量を増やします。</small>
</label>

{spotPostingOn&&!catalogTarget&&<SpotSelector load={loadPostingSpots} value={spotSelection} disabled={isTreasureSaving||postingUncertain} onChange={(selection,option)=>{setCatalogTarget(undefined);setResultPhotoConsent(false);if(!spotOrigin.current)spotOrigin.current=postingTarget.current;setSpotSelection(selection);setSpotPhotoLimit(option?.maxPhotos??2);if(option){postingTarget.current={latitude:option.latitude,longitude:option.longitude};setTreasureName(option.name);}else if(spotOrigin.current)postingTarget.current={...spotOrigin.current};}}/>}
{treasureImage && <button type="button" disabled={isTreasureSaving} onClick={() => {setTreasureImage(additionalTreasureImage);setTreasureImagePreview(additionalTreasureImage?URL.createObjectURL(additionalTreasureImage):null);setAdditionalTreasureImage(null);setAdditionalTreasurePreview(null);if(treasureImageInputRef.current)treasureImageInputRef.current.value='';if(additionalImageInputRef.current)additionalImageInputRef.current.value='';}}>写真を外す</button>}
{(!spotPostingOn||spotPhotoLimit===2)&&<label className="treasure-form-field"><span>写真2：追加画像（任意）</span><input type="file" accept="image/*" ref={additionalImageInputRef} disabled={!treasureImage||isTreasureSaving||spotPostingOn&&spotPhotoLimit===1} onChange={event=>{const file=event.target.files?.[0]??null;setAdditionalTreasureImage(file);setAdditionalTreasurePreview(file?URL.createObjectURL(file):null);}}/></label>}
{additionalTreasureImage&&<button type="button" disabled={isTreasureSaving} onClick={()=>{setAdditionalTreasureImage(null);setAdditionalTreasurePreview(null);if(additionalImageInputRef.current)additionalImageInputRef.current.value='';}}>追加写真を外す</button>}
<PhotoThumbnails photos={[...(treasureImagePreview?[{url:treasureImagePreview,label:'代表画像'}]:[]),...(additionalTreasurePreview?[{url:additionalTreasurePreview,label:'追加画像'}]:[])]}/>
{photoSizeReport&&<p role="status">{photoSizeReport}</p>}
<label className="treasure-form-field">
<span>宝物の名前</span>
<input
type="text"
value={treasureName}
onChange={(event) => setTreasureName(event.target.value)}
placeholder="例：路地裏の小さな喫茶店"
maxLength={60}
required
/>
</label>

<label className="treasure-form-field">
<span>一言コメント</span>
<textarea
value={treasureComment}
onChange={(event) => setTreasureComment(event.target.value)}
placeholder="どんなところが気になった？"
maxLength={160}
rows={3}
/>
</label>

{import.meta.env.VITE_RELATED_URL_ENABLED==='on'&&<label className="treasure-form-field"><span>関連URL（任意）</span><input type="url" placeholder="https://..." maxLength={RELATED_URL_MAX_LENGTH} value={treasureRelatedUrl} onChange={e=>setTreasureRelatedUrl(e.target.value)}/><small>公開中の投稿ではURLも他の利用者に表示されます。お店の公式サイトや紹介ページなどを1件登録できます。</small></label>}
<PostingCategoryPicker allowChildren={releaseFeatures.categoryHierarchyForDisplay} value={treasureCategory} onChange={value=>setTreasureCategory(value as TreasureCategory | '')}/>

</fieldset>
{treasureSaveError && (
<p className="treasure-save-error" role="alert">
{treasureSaveError}
</p>
)}

<div className="treasure-register-actions">
<button
className="treasure-cancel-button"
type="button"
onClick={closeTreasureRegistration}
disabled={isTreasureSaving}
>
<IconText text={(isWalkingAdventure(adventureSession.current) || Boolean(dateSession.current && !dateSession.current.rewardClaimed)) ? '🚶 冒険の続きに戻る' : 'キャンセル'} />
</button>
<button
className="gacha-button treasure-register-primary"
type="submit"
disabled={
isTreasureSaving || isTreasureLocationLoading || releaseFeatures.loading || releaseFeatures.failed ||
(!treasureLocation&&!postingUncertain) ||
!treasureName.trim() ||
!treasureCategory
}
>
<IconText text={isTreasureSaving ? '💎 宝物を保存しています…' : postingUncertain?'同じ投稿の保存を再確認する':'💎 登録する'} />
</button>
</div>
</form>
</>
)}
</section>

) : screen === 'condition' ? (
<section className="condition-screen" aria-live="polite">
<div className="condition-hero">
<div>
<p className="condition-board"><IconText text="🌿 冒険の準備" /></p>

<p className="condition-welcome">
{trimmedName}さん、
</p>

<h2>
    今日は
    <br />
    どんな冒険にする？
    </h2>

<p className="condition-description"><IconText text=" 距離と気分を選ぶと、冒険コインが作られるよ✨ " /></p>
</div>

<img
src={takaranWelcome}
alt="たからん"
className="condition-takaran"
/>
</div>

<div className="choice-panel adventure-choice-panel">
{choiceGroups
.filter(
(group) =>
group.key !== 'budget' &&
group.key !== 'time' &&
(group.key !== 'foodGenre' || choices.mood === 'グルメ') &&
(group.key !== 'dateGenre' || choices.mood === 'デート') &&
(group.key !== 'eventGenre' || choices.mood === 'イベント') &&
(group.key !== 'shrineGenre' || choices.mood === '神社・お寺') &&
(group.key !== 'bathGenre' || choices.mood === BATH_MOOD)
)
.map((group) => (
<fieldset
className="choice-group adventure-choice-card"
key={group.key}
>
<legend>
<IconText text={group.key === 'distance'
? '🥾 距離を選ぼう'
: group.key === 'mood'
? '😊 気分を選ぼう'
: group.label} />
</legend>

{group.key === 'distance' && choices.mood !== 'デート' && <p>距離は直線距離の目安です。実際の徒歩距離・所要時間はGoogleマップで確認してください。</p>}
<div className="choice-buttons">
{group.options.map((option) => (
<button
className={
choices[group.key] === option
? 'choice-button selected'
: 'choice-button'
}
key={option}
onClick={() => selectChoice(group.key, option)}
type="button"
>
<span className="choice-icon">
<IconText text={getOptionIcon(option)} />
</span>

<span>{option}</span>
</button>
))}
</div>
</fieldset>
))}
</div>

<CatalogSearchRefinements enabled={import.meta.env.VITE_OPERATOR_CATALOG_ENABLED==='on'} mood={choices.mood} foodGenre={choices.foodGenre} budget={choices.budget} time={choices.time} onSelect={selectChoice}/>
<div className="selected-condition-card">
<p className="result-label"><IconText text=" 🪙 今日の冒険コイン " /></p>

<div className="coin-grid">
<div className="coin-item">
<span className="coin-title">距離</span>

<strong>
<IconText text={getOptionIcon(choices.distance)} />
{' '}
{choices.distance || '未選択'}
</strong>
</div>

<div className="coin-item">
<span className="coin-title">気分</span>

<strong>
<IconText text={getOptionIcon(choices.mood)} />
{' '}
{choices.mood || '未選択'}
</strong>
</div>

{choices.mood === 'デート' && choices.dateGenre && (
<div className="coin-item coin-wide">
<span className="coin-title">デートジャンル</span>
<strong>{choices.dateGenre}</strong>
</div>
)}

{choices.mood===BATH_MOOD&&choices.bathGenre&&<div className="coin-item"><span className="coin-title">お風呂</span><strong>{choices.bathGenre}</strong></div>}
{choices.mood === 'グルメ' && choices.foodGenre && (
<div className="coin-item coin-wide">
<span className="coin-title">グルメジャンル</span>
<strong>{choices.foodGenre}</strong>
</div>
)}

{choices.mood === 'イベント' && choices.eventGenre && (
<div className="coin-item coin-wide">
<span className="coin-title">イベントジャンル</span>
<strong>{choices.eventGenre}</strong>
</div>
)}

{choices.mood === '神社・お寺' && choices.shrineGenre && (
<div className="coin-item coin-wide">
<span className="coin-title">神社・お寺ジャンル</span>
<strong>{choices.shrineGenre}</strong>
</div>
)}
</div>
</div>

<button
className="gacha-button adventure-coin-button"
type="button"
disabled={!canProceedToGacha}
onClick={() => {
setSearchExpandLevel(0);
setCourseStep(1);
setScreen('coin');
}}
>
<span className="adventure-coin-icon"><IconText text="🪙" /></span>

<span>
<strong>冒険コインを作る</strong>
<small>選んだ条件で宝物を探しに行こう！</small>
</span>

<span className="coin-button-sparkle"><IconText text=" ✨ " /></span>
</button>
</section>

) : screen === 'coin' ? (
<AdventureCoinScreen
  distance={choices.distance}
  mood={choices.mood}
  moodIcon={getOptionIcon(choices.mood)}
  busy={locationBusy}
  message={locationMessage}
  diagnostic={locationDiagnostic}
  onRetryLocation={async()=>{if(locationBusy)return;setLocationBusy(true);try{await getCurrentLocation();}finally{setLocationBusy(false);}}}
  onContinue={async () => {
if (locationBusy) return;
const gate = locationGate.current;
if(!searchAcquiresOwnGps()){
setLocationBusy(true); setLocationMessage('現在地を確認しています…');
const ready = await getCurrentLocation();
setLocationBusy(false);
if (gate !== locationGate.current) return;
if (!ready) return;
}
setLocationMessage('');
if (!matchesApproximateScope(choices) && !resetNormalAdventure()) return;
setSearchFailed(false);
setNearbySpot(null);
setSelectedGachaTreasure(null);
setDateFinalSpot(null);
setSelectedSpot(null);
setSpotDistance(null);
setScreen('gacha');

}}
/>

) : screen === 'gacha' ? (
<GachaScreen
  capsuleIcon={capsuleIcons[choices.mood] ?? '🎁'}
  mood={choices.mood}
  distance={choices.distance}
  onReveal={() => {
    if (activeNormalSearchIdRef.current) {
      console.info('[normal-search] searching_screen_transition', {
        searchId: activeNormalSearchIdRef.current, distance: choices.distance,
        at: new Date().toISOString(),
      });
    }
    setScreen('searching');
  }}
/>
) : screen === 'searching' ? (

<section className="searching-screen">
{matchesApproximateScope(choices)&&<div className="walking-trial-progress" role="status"><p>{searchFailed?'検索できなかった理由を確認し、同じ条件で再試行できます。':trialProgress||'目的地を検索しています…'}</p><button type="button" onClick={()=>{activeNormalSearchIdRef.current=null;trialAbortRef.current?.abort();cancelWalkingTrial();setIsSearching(false);setSearchFailed(false);setTrialProgress('');setScreen('condition');}}>{searchFailed?'条件画面へ戻って再試行':'検索を中止して条件画面へ'}</button></div>}

<img
src={takaranSearch}
alt="たからん"
className="searching-takaran"
/>

{searchFailed ? (
<div className="search-failed-card" role="alert">
<h2 className="searching-title">
{searchFailureMessage && !['empty', 'distance', 'limit'].includes(searchFailureReason ?? '') ? '検索を完了できませんでした' : 'スポットが見つかりませんでした'}
</h2>

<p className="searching-message">
{searchFailureMessage || '条件に合う候補がありませんでした。条件を変えてもう一度探してみてね。'}
</p>

<button
type="button"
className="gacha-button search-failed-button"
onClick={() => {
setSearchFailed(false);
setIsSearching(false);
setScreen('condition');
}}
>
条件を変えて戻る
</button>
</div>
) : (
<>
<h2 className="searching-title">
街の宝物を探しています…
</h2>

<p className="searching-message">
今日はどんな宝物があるかな？
</p>

<div className="searching-loader">
<span></span>
<span></span>
<span></span>
</div>
</>
)}

</section>

) : screen === 'result' ? (
<section className={`result-screen ${choices.mood !== 'デート' ? 'normal-result-screen' : ''}`}>
<header className={choices.mood !== 'デート' ? 'destination-select-banner' : undefined}>
<p className="result-kicker">今日の宝物が見つかりました</p>
{nearbySpot && !selectedGachaTreasure && <small><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a></small>}
{choices.mood !== 'デート' && <p className="destination-selection-heading">さあ、この場所へ冒険しよう</p>}
<h2>{destination.title}</h2>
{nearbySpot && !selectedGachaTreasure && <p>営業状況・公開状況は未確認です。出発前にGoogleマップ等で確認してください。</p>}
</header>

<div className={`result-card ${choices.mood !== 'デート' ? 'normal-result-card' : ''}`}>
{choices.mood === 'デート' ? (
<>
<p className="result-label"><IconText text="❤️ 今日のデートコース" /></p>
{choices.dateGenre==='食べ歩き'&&spotDistance!==null&&<p role="status">{foodWalkIsShort(spotDistance,getRadius()/1000)?'この範囲では短めのコースになりました。遠方への自動拡張はしていません。':'選択距離を上限の目安に、2地点の組み合わせを抽選しました。'} 距離は直線合計です。実際の徒歩距離・所要時間はGoogleマップで確認してください。</p>}

<div className="spot-card-list">
<div className="spot-card">
<p className="spot-card-label"><IconText text={choices.dateGenre === '食べ歩き' ? '🛍️ 1軒目：買い物・スイーツ' : '☕ 経由地'} /></p>
<h3>{nearbySpot?.tags?.name || '経由地が見つかりませんでした'}</h3>
<p>まずはここへ向かいましょう。</p>
</div>

<div className="route-arrow">↓</div>

<div className="spot-card main-spot">
<p className="spot-card-label"><IconText text={choices.dateGenre === '食べ歩き' ? '☕ 2軒目：カフェ・喫茶店' : '💎 最終目的地'} /></p>
<h3>{dateFinalSpot?.tags?.name || '目的地が見つかりませんでした'}</h3>
<p>今日の宝物が眠っている場所です。</p>
</div>
</div>

{dateCourse && (
<div className="mission-card">
<p className="result-label"><IconText text="🎯 今日のミッション" /></p>
{dateCourse.map((step, index) => (
<p key={step}>
{index + 1}. {step}
</p>
))}
</div>
)}

{adventureMessage && <p role="status" aria-live="polite"><IconText text={adventureMessage} /></p>}
{courseStep === 1 && (
<button className="gacha-button" type="button" disabled={isAdventureBusy} onClick={openWaypointMap}><IconText text="🚶 経由地まで地図を開く" /></button>
)}
{courseStep === 2 && (<>
<button className="gacha-button" type="button" disabled={isAdventureBusy} onClick={() => confirmDateArrival('waypoint')}><IconText text="☕ 経由地に到着した" /></button>
<button className="reset-button" type="button" disabled={isAdventureBusy} onClick={openWaypointMap}>経由地へのナビを再開する</button>
</>)}
{courseStep === 3 && (<>
<div className="arrival-card"><p>経由地のGPS到着を確認しました！</p><p>次は最終目的地へ向かいましょう。</p></div>
<button className="gacha-button" type="button" disabled={isAdventureBusy} onClick={openFinalMap}><IconText text="💎 最終目的地まで地図を開く" /></button>
</>)}
{courseStep === 4 && (<>
<button className="gacha-button" type="button" disabled={isAdventureBusy} onClick={() => confirmDateArrival('final')}><IconText text="🎉 ゴールした" /></button>
<button className="reset-button" type="button" disabled={isAdventureBusy} onClick={openFinalMap}>最終目的地へのナビを再開する</button>
</>)}
{courseStep === 5 && (
<div className="clear-card">
<h3><IconText text="🎉 冒険達成！" /></h3>
<p>お疲れさまでした</p>

{levelUpMessage && (
<div className="level-up-box">
<p>{levelUpMessage}</p>
</div>
)}

{achievementMessage && (
<div className="achievement-popup">
<p>{achievementMessage}</p>
</div>
)}

<p>+50 EXP</p>
<p>現在のランク：{getWalkRank(exp)}</p>
</div>
)}
</>
) : (
<>
{selectedGachaTreasure && (
<section className="secret-treasure-discovery" aria-label="登録宝物を発見">
<p className="secret-treasure-title">✨ SECRET TREASURE ✨</p>
<h3>誰かが見つけた宝物！</h3>
<p>この街を冒険した誰かが「ここ、いいな」と残した場所です</p>
</section>
)}
<article className={`normal-result-hero ${selectedGachaTreasure?.image_url ? 'has-image' : ''}`}>
<DestinationPhoto url={selectedGachaTreasure?.image_url} name={displayPlace} category={selectedGachaTreasure?.category || choices.mood} />
<div className="normal-result-hero-content">
<p className="normal-result-category">
<IconText text={selectedGachaTreasure
? selectedGachaTreasure.category
: `${getOptionIcon(choices.mood) || '💎'} ${choices.mood}`} />
</p>
<h3>{displayPlace}</h3>{approximateSelection && <p>実際の徒歩距離・所要時間はGoogleマップで確認。経路が見つからない場合や立入禁止の場合は、冒険を完了せず目的地を選び直してください。</p>}{trialSelection && <p>徒歩検索・試験版：道路から施設までの到達は未確認です。到着は登録座標へのGPS判定で確認します。</p>}
{spotDistance !== null && <p className="destination-distance"><IconText text="👣 " />{usesStraightLineDistance(approximateSelection, choices.distance) ? '現在地から直線距離：' : trialSelection ? '推定徒歩距離（道路網部分）' : selectedGachaTreasure ? '直線距離' : '徒歩ルート'} 約{spotDistance.toFixed(1)}km</p>}
<p>
{selectedGachaTreasure
? selectedGachaTreasure.comment || 'コメントはありません。'
: destination.description}
</p>
<OperatorCatalogAttribution spot={nearbySpot}/>{selectedGachaTreasure&&<RelatedSiteLink url={selectedGachaTreasure.related_url}/>}
<button className="normal-result-inline-map" type="button" disabled={isAdventureBusy} onClick={startNormalAdventure}>
<IconText text={isAdventureBusy ? '📍 現在地を確認中…' : '📍 ここへ行く'} />
</button>
{adventureMessage && <p role="status" aria-live="polite"><IconText text={adventureMessage} /></p>}
</div>
</article>


{!verifiedGrowthEnabled() && selectedGachaTreasure && displayedTreasureRank && (
<section
className={`treasure-status-card treasure-status-card--${displayedTreasureRank.key}`}
aria-labelledby="treasure-status-rank"
>
<p className="treasure-status-eyebrow">TREASURE STATUS</p>
<h3 id="treasure-status-rank">{displayedTreasureRank.label}</h3>
<div className="treasure-status-rating">
<span className="treasure-status-stars" aria-hidden="true">
{getTreasureRatingStars(displayedTreasureRatingSummary)}
</span>
{displayedTreasureRatingSummary.ratingCount > 0 ? (
<strong>{displayedTreasureRatingSummary.averageRating.toFixed(1)}</strong>
) : (
<strong>まだ評価はありません</strong>
)}
</div>
<p className="treasure-status-rating-count">
{displayedTreasureRatingSummary.ratingCount}人の冒険者が評価
</p>
<p className="treasure-status-discoveries"><IconText text=" 👣 発見回数 " />{selectedGachaTreasure.discovery_count ?? 0}回
</p>
<p className="treasure-status-description">{displayedTreasureRank.description}</p>
{isTreasureRatingLoading && (
<p className="treasure-status-note">評価情報を読み込んでいます…</p>
)}
{!isTreasureRatingLoading && !treasureRatingSummary && (
<p className="treasure-status-note">評価情報を取得できませんでした</p>
)}
<p className="treasure-status-growth">発見と評価で、この宝物は成長していきます</p>
</section>
)}

{treasureRankUp && (
<section
className={`treasure-rank-up treasure-rank-up--${treasureRankUp.next.key}`}
role="status"
aria-live="polite"
>
<strong>✨ TREASURE RANK UP! ✨</strong>
<div>
<span>{treasureRankUp.previous.shortLabel}</span>
<span aria-hidden="true">↓</span>
<span>{treasureRankUp.next.shortLabel}</span>
</div>
<p>街の宝物が成長しました！</p>
</section>
)}

<section className="normal-result-mission" aria-labelledby="normal-result-mission-title">
<h3 id="normal-result-mission-title"><IconText text="🎯 今日のミッション" /></h3>
<p>{destination.mission}</p>
</section>

<section className="normal-result-info" aria-label="今日の冒険情報">
<h3><IconText text="🧭 今日の冒険情報" /></h3>
<dl>
{spotDistance !== null && (
<div>
<dt><IconText text={approximateSelection ? '🧭 現在地から直線距離：' : trialSelection ? '👣 推定徒歩距離（道路網部分）' : choices.distance === '？km' || selectedGachaTreasure ? '🧭 現在地からの直線距離' : '👣 徒歩ルート距離'} /></dt>
<dd>約{spotDistance.toFixed(1)}km</dd>
</div>
)}
<div>
<dt><IconText text="📍 今日の条件" /></dt>
<dd>{choices.distance}・{choices.mood}・{choices.budget}・{choices.time}</dd>
</div>
<div>
<dt><IconText text="🔍 ヒント" /></dt>
<dd>{destination.description}</dd>
</div>
</dl>
</section>
{!verifiedGrowthEnabled() && canRateTreasure(selectedGachaTreasure, hasArrivedAtNormalSpot) && (
<section className="treasure-rating-panel" aria-labelledby="treasure-rating-title">
{hasSubmittedTreasureRating ? (
<div className="treasure-rating-thanks" role="status">
<span aria-hidden="true"><IconText text="✨" /></span>
<strong>評価ありがとう！</strong>
</div>
) : (
<>
<h3 id="treasure-rating-title"><IconText text="⭐ この宝物を評価する" /></h3>
<div className="treasure-rating-stars" role="group" aria-label="宝物の評価">
{[1, 2, 3, 4, 5].map((rating) => (
<button
key={rating}
type="button"
className={rating <= selectedTreasureRating ? 'selected' : ''}
onClick={() => {
setSelectedTreasureRating(rating);
setTreasureRatingError('');
}}
aria-label={`${rating}つ星`}
aria-pressed={rating === selectedTreasureRating}
>
<AppIcon name="star" />
</button>
))}
</div>
<button
type="button"
className="treasure-rating-submit"
disabled={
!isValidTreasureRating(selectedTreasureRating) ||
isTreasureRatingSubmitting
}
onClick={handleTreasureRatingSubmit}
>
{isTreasureRatingSubmitting ? '送信中…' : '評価を送信する'}
</button>
</>
)}
{treasureRatingError && (
<p className="treasure-rating-error" role="alert">{treasureRatingError}</p>
)}
</section>
)}
</>
)}

{choices.mood === 'デート' && (
<>
<p>詳しい店舗名や場所は地図で確認してください。</p>

{spotDistance !== null && (
<div>
{choices.mood === 'デート' || choices.distance === '？km' || selectedGachaTreasure ? (
<>
<p>{choices.dateGenre === '食べ歩き' ? '現在地→1軒目→2軒目の直線距離合計' : '現在地から直線距離'} 約{spotDistance.toFixed(1)}km</p>
{choices.dateGenre === '食べ歩き' && nearbySpot && dateFinalSpot && (() => {
const a = getSpotLocation(nearbySpot), b = getSpotLocation(dateFinalSpot);
return a && b ? <p>2店間の直線距離 約{Math.round(calculateDistance(a.lat,a.lon,b.lat,b.lon)*1000)}m。徒歩時間はGoogle Mapsで確認してください。</p> : null;
})()}
<p>実際の徒歩距離・時間は地図で確認してください。</p>
</>
) : (
<p>徒歩ルート 約{spotDistance.toFixed(1)}km</p>
)}
</div>
)}

<p>
{trimmedName}さんの今日の条件は、
「{choices.distance}・{choices.mood}・{choices.budget}・
{choices.time}」。
</p>

<p>{destination.description}</p>
<p>ミッション：{destination.mission}</p>
</>
)}
</div>

{choices.mood === 'デート' ? (
<>
<button
className="gacha-button"
type="button"
disabled={isSearching}
onClick={async () => {
if (choices.mood === 'デート') {
setSearchExpandLevel((level) => level + 1);
await findNearbySpot();
return;
}

const nextExpandLevel = searchExpandLevel + 1;
setSearchExpandLevel(nextExpandLevel);
await findNearbySpot(nextExpandLevel);
}}
>
もう少し範囲を広げて探す
</button>

<button
className="gacha-button"
type="button"
onClick={() => {
setCourseStep(1);
setScreen('condition');
}}
>
もう一度ガチャを引く
</button>

<button className="gacha-button" type="button" onClick={openGoogleMap}>
全体の地図を開く
</button>
</>
) : (
<div className="normal-result-actions">
{adventureMessage && <p>{adventureMessage}</p>}
<button className="gacha-button normal-result-map-button" type="button" onClick={openGoogleMap}><IconText text=" 📍 地図で場所を確認する " /></button>
<button
className="gacha-button normal-result-secondary-button"
type="button"
onClick={() => {
setCourseStep(1);
setScreen('condition');
}}
><IconText text=" 🎁 もう一度ガチャを引く " /></button>
{selectedGachaTreasure && (
<p className="secret-treasure-exp-bonus"><IconText text="💎 宝物発見ボーナス +30 EXP" /></p>
)}
<button
className="gacha-button normal-result-arrival-button"
type="button"
disabled={hasArrivedAtNormalSpot || isAdventureBusy}
onClick={confirmNormalArrival}
>
<IconText text={hasArrivedAtNormalSpot ? '✅ 到着済み（EXP獲得済み）' : isAdventureBusy ? '📍 現在地を確認中…' : '🎉 到着した！'} />
</button>
<button
className="gacha-button normal-result-expand-button"
type="button"
disabled={isSearching}
onClick={async () => {
const nextExpandLevel = searchExpandLevel + 1;
setSearchExpandLevel(nextExpandLevel);
await findNearbySpot(nextExpandLevel);
}}
>
もう少し範囲を広げて探す
</button>
</div>
)}
</section>
) :null}

{hasStarted &&
screen === 'result' &&
!isTreasureLocationLoading &&
!treasureLocationError && (
<button
className="treasure-floating-button"
type="button"
onClick={() => void openTreasureRegistration('daily')}
aria-label="今いる場所で宝物を発見する"
title="宝物を発見"
>
<span aria-hidden="true"><IconText text="💎" /></span>
<small>＋</small>
</button>
)}

{isTreasureLocationLoading && (
<div className="treasure-location-status" role="status" aria-live="polite"><IconText text=" 📍 今いる場所を確認しています… " /></div>
)}

{treasureLocationError && !isTreasureLocationLoading && (
<div className="treasure-location-error" role="alert">
<span>{treasureLocationError}</span>
<button
type="button"
onClick={() => setTreasureLocationError('')}
aria-label="メッセージを閉じる"
>
×
</button>
</div>
)}

{hasStarted && (isWalkingAdventure(adventureSession.current) || Boolean(dateSession.current && !dateSession.current.rewardClaimed)) && screen !== 'walking' && screen !== 'treasure-register' && (
<button className="resume-adventure-button" type="button" onClick={resumeWalkingAdventure}><IconText text="🚶 冒険の続きに戻る" /></button>
)}
{hasStarted && (
<nav className="bottom-nav" aria-label="メインナビゲーション">
<button type="button" aria-current={screen === 'home' ? 'page' : undefined} onClick={() => setScreen('home')}>
<span><IconText text="🏠" /></span>
<small>ホーム</small>
</button>

<button type="button" aria-current={screen === 'treasure-map' ? 'page' : undefined} onClick={openTreasureMap}>
<span><IconText text="📖" /></span>
<small>図鑑</small>
</button>

<button
type="button"
aria-current={['condition', 'coin', 'gacha', 'searching', 'result', 'walking', 'arrival'].includes(screen) ? 'page' : undefined}
onClick={() => openSearchConditions()}
>
<span><IconText text="📦" /></span>
<small>宝箱</small>
</button>

<button type="button" aria-current={screen === 'my-page' ? 'page' : undefined} onClick={() => setScreen('my-page')}>
<span><IconText text="👤" /></span>
<small>マイページ</small>
</button>
</nav>
)}

</main>
);
}

