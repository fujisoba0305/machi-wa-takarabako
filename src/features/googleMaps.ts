type MapCoordinates = {
latitude: number;
longitude: number;
};

export function buildGoogleMapsDirectionsUrl(
origin: MapCoordinates,
destination: MapCoordinates,
waypoint?: MapCoordinates
) {
for(const point of [origin,destination,...(waypoint?[waypoint]:[])])if(!Number.isFinite(point.latitude)||Math.abs(point.latitude)>90||!Number.isFinite(point.longitude)||Math.abs(point.longitude)>180)throw Error('目的地の位置を確認できません。');
const params = new URLSearchParams({
api: '1',
origin: `${origin.latitude},${origin.longitude}`,
destination: `${destination.latitude},${destination.longitude}`,
travelmode: 'walking',
});

if (waypoint) {
params.set('waypoints', `${waypoint.latitude},${waypoint.longitude}`);
}

return `https://www.google.com/maps/dir/?${params.toString()}`;
}

// Keep navigation separate from adventure creation; resume must never reset a session.
export function navigateAdventureMap(origin: MapCoordinates, destination: MapCoordinates) {
  window.location.assign(buildGoogleMapsDirectionsUrl(origin, destination));
}
