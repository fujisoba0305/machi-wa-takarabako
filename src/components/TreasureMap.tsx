// Leaflet layout styles must follow this component into standalone previews too.
import 'leaflet/dist/leaflet.css';
import { categoryMarkerSvg } from './categoryMarkerSvg';
import { IconText } from './AppIcon';
import { divIcon } from 'leaflet';
import { MapContainer, Marker, TileLayer } from 'react-leaflet';
import type { Treasure } from '../services/treasures';
import { getNearbyTreasures, getTreasureCategoryMarker, TREASURE_MAP_RADIUS_KM } from '../features/treasureMap';
import { buildGoogleMapsDirectionsUrl } from '../features/googleMaps';

type Props = {
treasures: Treasure[];
selectedTreasure: Treasure | null;
onSelectTreasure: (treasure: Treasure) => void;
radiusKm?: number;
showDirections?: boolean;
collectionLabel?: string;
onOpenDetail?: (treasure: Treasure) => void;
currentLocation: { latitude: number; longitude: number } | null;
};

export function TreasureMap({ treasures, selectedTreasure, onSelectTreasure, currentLocation, onOpenDetail, radiusKm=TREASURE_MAP_RADIUS_KM, collectionLabel="発見済みの宝物", showDirections=true }: Props) {
const visibleTreasures = currentLocation
? getNearbyTreasures(treasures, currentLocation, radiusKm)
: [];
const firstTreasure = visibleTreasures[0];
const center: [number, number] = currentLocation
? [currentLocation.latitude, currentLocation.longitude]
: firstTreasure ? [firstTreasure.latitude, firstTreasure.longitude] : [35.681236, 139.767125];

return (
<div className="treasure-map-layout">
<MapContainer key={center.join(',')} center={center} zoom={14} scrollWheelZoom className="treasure-map">
<TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
{currentLocation && (
<Marker
position={[currentLocation.latitude, currentLocation.longitude]}
icon={divIcon({
className: 'treasure-current-location-shell',
html: '<span class="treasure-current-location-dot" aria-hidden="true"></span><span class="treasure-current-location-label">現在地</span>',
iconSize: [72, 44],
iconAnchor: [16, 16],
})}
title="現在地"
zIndexOffset={1000}
/>
)}
{visibleTreasures.map((treasure, index) => {
const marker = getTreasureCategoryMarker(treasure.category);
const markerIcon = divIcon({
className: 'treasure-map-marker-shell',
html: `<span class="treasure-map-marker treasure-map-marker--${marker.theme}" aria-hidden="true"><span>${categoryMarkerSvg(marker.theme)}</span></span>`,
iconSize: [44, 54],
iconAnchor: [22, 53],
popupAnchor: [0, -49],
});
return <Marker key={treasure.id ?? `${treasure.latitude}-${treasure.longitude}-${index}`}
position={[treasure.latitude, treasure.longitude]} icon={markerIcon}
eventHandlers={{ click: () => onSelectTreasure(treasure) }} title={treasure.name} />;
})}
</MapContainer>
{!currentLocation && <p className="treasure-map-empty" role="status">現在地が未取得のため、半径{radiusKm}kmの宝物を表示できません。宝箱の検索画面で現在地を取得してから戻ってください。</p>}
{treasures.length === 0 && <p role="status">表示できる{collectionLabel}がありません。絞り込み条件を確認してください。</p>}
{currentLocation && visibleTreasures.length === 0 && (
<p className="treasure-map-empty" role="status">
現在地から{radiusKm}km以内に、表示できる{collectionLabel}はありません。
</p>
)}
{selectedTreasure && visibleTreasures.includes(selectedTreasure) && (
<article className={`treasure-map-detail ${selectedTreasure.image_url ? 'has-image' : ''}`} aria-live="polite">
{selectedTreasure.image_url && <img src={selectedTreasure.image_url} alt={selectedTreasure.name} />}
<div className="treasure-map-detail-content">
<p className="treasure-map-detail-category"><IconText text={selectedTreasure.category} /></p>
<h3 className="treasure-map-detail-name">{selectedTreasure.name}</h3>
<p className="treasure-map-detail-comment">{selectedTreasure.comment || 'コメントはありません。'}</p>
{onOpenDetail && <button type="button" className="collection-map-button" onClick={event=>{event.stopPropagation();onOpenDetail(selectedTreasure);}}>詳しく見る →</button>}
{currentLocation && showDirections && (
<button
type="button"
className="treasure-map-directions-button"
onClick={() => window.open(
buildGoogleMapsDirectionsUrl(currentLocation, selectedTreasure),
'_blank'
)}
><IconText text=" 📍 ここへ行く " /></button>
)}
</div>
</article>
)}
</div>
);
}
