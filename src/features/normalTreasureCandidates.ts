import {BATH_MOOD} from './bathing';
import {selectPriorityGacha,uniformDraw,hasEvidenceRefinement,PRIORITY_USER_SOURCE_WEIGHT,type PriorityDrawHistory} from './priorityGacha';
import {newCategoryMatchesMood,postingCategoryParts} from './treasureCategories';
import type { Treasure } from '../services/treasures';
import { calculateDistance } from './distance';

export const REGISTERED_TREASURE_SOURCE_WEIGHT = PRIORITY_USER_SOURCE_WEIGHT;

const treasureCategoriesByMood: Record<string, string[]> = {
カフェ: ['☕ カフェ'],
自然: ['🌳 自然'],
写真: ['📷 写真スポット'],
ストレス解消: ['🌳 自然'],
'神社・お寺': ['⛩️ 神社・お寺'],
グルメ: ['🍜 グルメ'],
おまかせ: [
'☕ カフェ',
'🍜 グルメ',
'⛩️ 神社・お寺',
'🌳 自然',
'📷 写真スポット',
'🏪 お店',
'💎 その他',
],
};

export type RegisteredTreasureCandidate = {
source: 'treasure';
treasure: Treasure;
distanceKm: number;
};

export async function loadNormalSearchSources<T>(
loadOverpass: () => Promise<T[]>,
loadTreasures: () => Promise<Treasure[]>
) {
const [overpassResult, treasuresResult] = await Promise.allSettled([
loadOverpass(),
loadTreasures(),
]);

return {
overpass: overpassResult.status === 'fulfilled' ? overpassResult.value : [],
treasures: treasuresResult.status === 'fulfilled' ? treasuresResult.value : [],
overpassError: overpassResult.status === 'rejected' ? overpassResult.reason : null,
treasuresError: treasuresResult.status === 'rejected' ? treasuresResult.reason : null,
};
}

export function matchesTreasureMood(category: string, mood: string) {
if(mood===BATH_MOOD)return ['♨️ 温泉・癒やし','🎡 遊び・エンタメ｜温泉・銭湯','🎡 遊び・エンタメ｜スパ・サウナ'].includes(category);
return (treasureCategoriesByMood[mood]?.includes(category) ?? false) || newCategoryMatchesMood(category,mood);
}

export function getEligibleRegisteredTreasures(
treasures: Treasure[],
currentLocation: { latitude: number; longitude: number },
mood: string,
distanceRangeKm: { min: number; max: number },
foodGenre = '',
refinements: {budget?:string;time?:string;bathGenre?:string} = {}
): RegisteredTreasureCandidate[] {
// Existing treasure records have no cuisine field. Do not guess from their names.
// Only explicit child cuisine is eligible for a specific genre; legacy names are never guessed.
if(hasEvidenceRefinement(refinements)||mood===BATH_MOOD&&refinements.bathGenre&&refinements.bathGenre!=='おまかせ')return [];
return treasures.flatMap((treasure) => {
if (
!Number.isFinite(treasure.latitude) ||
!Number.isFinite(treasure.longitude) ||
!matchesTreasureMood(treasure.category, mood) ||
(mood==='グルメ'&&foodGenre&&foodGenre!=='おまかせ'&&(postingCategoryParts(treasure.category)?.parent!=='🍜 グルメ'||postingCategoryParts(treasure.category)?.child!==foodGenre))
) {
return [];
}

const distanceKm = calculateDistance(
currentLocation.latitude,
currentLocation.longitude,
treasure.latitude,
treasure.longitude
);

if (distanceKm < distanceRangeKm.min || distanceKm > distanceRangeKm.max) {
return [];
}

return [{ source: 'treasure' as const, treasure, distanceKm }];
});
}

export function selectNormalSearchCandidate<T>(
 overpassCandidates:T[],treasureCandidates:RegisteredTreasureCandidate[],random=Math.random,history?:PriorityDrawHistory
):{source:'overpass';candidate:T}|RegisteredTreasureCandidate|null {
 return selectPriorityGacha(overpassCandidates,treasureCandidates,random,rows=>uniformDraw(rows,random),rows=>uniformDraw(rows,random),history);
}
