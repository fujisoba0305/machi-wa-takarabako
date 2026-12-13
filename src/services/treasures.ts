import {safeRelatedUrl} from '../features/relatedUrl';
import {excludeOwnRegisteredTreasures} from './verifiedGrowth';
import {saveOnsiteTreasure,type PostingContext} from './onsitePosting';
import { getSupabaseClient } from './supabase';
import { saveDiagnostic, TreasureSaveError } from '../features/treasureSaveDiagnostics';

export type TreasureInsert = {
related_url?:string|null;
name: string;
comment: string;
category: string;
latitude: number;
longitude: number;
image_url: string | null;
additional_image_url?: string | null;
};

export type Treasure = TreasureInsert & {
id?: number;
created_at?: string;
discovery_count?: number;
};

const treasureDisplayFields =
'id, name, comment, category, latitude, longitude, image_url, discovery_count';
const legacyTreasureDisplayFields =
'id, name, comment, category, latitude, longitude, image_url';

export async function getTreasures(): Promise<Treasure[]> {
const supabase = getSupabaseClient();
const initial = await supabase
.from('treasures')
.select('id, name, comment, category, latitude, longitude, image_url, discovery_count, additional_image_url, created_at');
let data:unknown[]|null=initial.data;let error=initial.error;

if (error?.code === '42703' || error?.code === 'PGRST204') {
 const original=await supabase.from('treasures').select(treasureDisplayFields);data=original.data;error=original.error;
}

if (error?.code === '42703' || error?.code === 'PGRST204') {
const legacyResult = await supabase
.from('treasures')
.select(legacyTreasureDisplayFields);
data = legacyResult.data?.map((treasure) => ({
...treasure,
discovery_count: 0,
})) ?? null;
error = legacyResult.error;
}

if (error) {
console.error('[treasure-map] Supabase SELECT failed', {
code: error.code,
message: error.message,
details: error.details,
hint: error.hint,
});
throw new Error('Treasure list fetch failed');
}

const treasures=(data??[]) as Treasure[];
if(import.meta.env.VITE_RELATED_URL_ENABLED==='on'&&treasures.length){
 try{const links=new Map<number,string>();for(let offset=0;offset<treasures.length;offset+=500){const {data:rows,error:failure}=await supabase.rpc('public_related_links',{p_ids:treasures.slice(offset,offset+500).map(t=>t.id)});if(failure)throw Error();for(const row of rows??[])if(Number.isSafeInteger(row.id)&&safeRelatedUrl(row.url))links.set(row.id,safeRelatedUrl(row.url)!);}for(const t of treasures)t.related_url=links.get(t.id!)??null;}catch{/* URL lookup never changes legacy gacha candidates or probability. */}
}
return excludeOwnRegisteredTreasures(treasures);
}

export async function incrementTreasureDiscovery(treasureId: number) {
const supabase = getSupabaseClient();
const { data, error } = await supabase.rpc('increment_treasure_discovery', {
p_treasure_id: treasureId,
});

if (error) {
console.error('[treasure-discovery] RPC failed', {
code: error.code,
message: error.message,
details: error.details,
hint: error.hint,
});
throw new Error('Treasure discovery increment failed');
}

if (typeof data !== 'number' || !Number.isFinite(data)) {
throw new Error('Treasure discovery increment returned an invalid count');
}

return data;
}

export async function createTreasure(treasure: TreasureInsert, context?: PostingContext) {
 if(!context)throw new Error('現地でのGPS確認が必要です。投稿画面から再試行してください。');
 await saveOnsiteTreasure(treasure,context);
}

/** Read-only schema preflight before any second-image upload. No migration or writes. */
export async function requireAdditionalImageSupport(){
 const {error}=await getSupabaseClient().from('treasures').select('additional_image_url').limit(0);
 if(error)throw new TreasureSaveError(saveDiagnostic(error.code==='42703'||error.code==='PGRST204'?{code:'PHOTO_SCHEMA'}:error,'image_prepare'));
}
