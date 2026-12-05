import type {PublicMapTreasure} from '../services/publicMapTreasures';
export type PublicSpotGroup=PublicMapTreasure & {posts:PublicMapTreasure[]};
/** Only server-verified IDs group posts. Never infer from name, distance or photo URL. */
export function groupPublicSpots(rows:PublicMapTreasure[]):PublicSpotGroup[]{
 const groups=new Map<string,PublicMapTreasure[]>(),seen=new Set<number>();
 for(const row of rows){if(seen.has(row.id))continue;seen.add(row.id);const key=row.spot?'spot:'+row.spot.id:'post:'+row.id;groups.set(key,[...(groups.get(key)??[]),row]);}
 return [...groups.values()].flatMap(posts=>{
  const spot=posts[0].spot;
  // Conflicting facility metadata fails safely to individual pins, never guessed merges.
  if(spot&&posts.some(t=>!t.spot||t.spot.name!==spot.name||t.spot.latitude!==spot.latitude||t.spot.longitude!==spot.longitude))return posts.map(t=>({...t,spot:undefined,posts:[t]}));
  posts.sort((a,b)=>(a.created_at&&b.created_at?Date.parse(a.created_at)-Date.parse(b.created_at):a.created_at?-1:b.created_at?1:0)||a.id-b.id);
  const representative=posts[0];return [{...representative,...(spot?{name:spot.name,latitude:spot.latitude,longitude:spot.longitude}:{}),posts}];
 });
}
