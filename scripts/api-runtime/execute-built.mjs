/** Runs only with generated Lambda JavaScript, no TypeScript loader or production credentials. */
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
const manifestFile = process.argv[2], entries = JSON.parse(fs.readFileSync(manifestFile)), nativeFetch = globalThis.fetch, checks = [], unexpected = [], now = new Date().toISOString(), evidence = { url: 'https://example.invalid/verified', checkedAt: now, kind: 'official' };
Object.assign(process.env, { SUPABASE_URL: 'https://runtime-fixture.invalid', VITE_SUPABASE_URL: 'https://runtime-fixture.invalid', SUPABASE_PUBLISHABLE_KEY: 'runtime-only-invalid', VITE_SUPABASE_PUBLISHABLE_KEY: 'runtime-only-invalid', SUPABASE_SERVICE_ROLE_KEY: 'runtime-only-invalid', CRON_SECRET: 'runtime-only-invalid-secret-for-auth-tests', CARD_GROWTH_ENABLED: 'off' });
for (const name of ['OPERATOR_CATALOG', 'OPERATOR_CATALOG_MEDIA', 'POST_CATEGORY_HIERARCHY', 'ONSITE_POSTING', 'MAP_AUTO_PUBLICATION', 'PUBLIC_TREASURE_MAP', 'PUBLIC_TREASURE_SPOTS', 'OWNER_MAP_PUBLICATION', 'SPOT_PHOTO_POSTING', 'RELATED_URL', 'PHOTO_REVIEW'])
    process.env[name + '_ENABLED'] = 'on';
const record = (id, name, category, tags = [], bath) => ({ schemaVersion: 1, id, numericId: id.length, name, mainCategory: category, subCategory: bath?.facilityType ?? (tags.includes('スイーツ') ? 'スイーツ' : '商店街'), tags, prefecture: '東京都', municipality: '確認市', address: '東京都確認市1-2-3', nearestStation: null, features: [], specialties: [], budgetMin: null, budgetMax: null, hoursText: null, closedDaysText: null, officialUrl: null, sourceUrls: [], lastCheckedDate: null, seasonMonths: [], eventStart: null, eventEnd: null, parentAreaId: null, businessStatus: 'open', publication: 'public', coordinate: { latitude: 35, longitude: 139, provider: 'fixture-only', precision: 'poi', sourceUrl: evidence.url, license: 'fixture-only', attribution: 'fixture-only', accessible: true, retrievedAt: now }, verification: { status: 'verified', reviewedAt: now, validUntil: new Date(Date.now() + 86400000).toISOString(), licenseConfirmed: true, evidenceUrl: evidence.url }, ...(bath ? { bath } : {}) });
const bath = { facilityType: '温泉', springQuality: null, equipment: [], dayUse: 'confirmed', dayUseEvidence: evidence, hoursVerified: false, hoursEvidence: null, fee: { verified: false, regularAdult: null, weekendAdult: null, saunaExtra: null, saunaIncluded: null, freeConfirmed: false, evidence: null, rawMin: null, rawMax: null, note: null } }, rows = [record('runtime-bath', '実行確認用の温泉', 'エンタメ', [], bath), record('runtime-sweets', '実行確認用のスイーツ', 'グルメ', ['スイーツ']), record('runtime-shopping', '実行確認用の商店街', 'グルメ', ['商店街'])];
rows.push({...record('runtime-ramen','実行確認用のラーメン','グルメ',['ラーメン','家系']),subCategory:'ラーメン',ramen:{genre:'家系',identityVerified:true,identitySourceUrl:evidence.url,identityCheckedAt:now,priceVerified:false,hoursVerified:false,closedDaysVerified:false}});
rows.push({...record('runtime-cafe','実行確認用カフェ','カフェ',['カフェ']),cafe:{genre:'純喫茶',identityVerified:true,identitySourceUrl:evidence.url,identityCheckedAt:now,priceVerified:false,hoursVerified:false,closedDaysVerified:false}});
const runtimeCafe=rows.find(r=>r.id==='runtime-cafe');runtimeCafe.coordinate={...runtimeCafe.coordinate,precision:'address_centroid',title:'東京都確認市一丁目２番',accuracyNote:'番地・街区の代表点（号・店舗入口は未特定）',addressMatchLevel:'street_block',entranceVerified:false};runtimeCafe.assessment={policy:'address-representative-v2',addressMatchMethod:'house-or-block-v1',result:'eligible',reasons:[],facilityName:runtimeCafe.name,inputAddress:runtimeCafe.address,providerAddress:runtimeCafe.coordinate.title,provider:runtimeCafe.coordinate.provider,sourceUrl:runtimeCafe.coordinate.sourceUrl,latitude:35,longitude:139,assessedAt:now};let failedCatalog = false;
globalThis.fetch = async (input, init) => { const u = new URL(typeof input === 'string' ? input : input.url ?? input.href); if (u.origin === 'https://runtime-fixture.invalid' && u.pathname === '/rest/v1/rpc/operator_catalog_public_candidates') {
    if (failedCatalog)
        return new Response('{}', { status: 503 });
    return Response.json(rows);
} if (u.origin === 'https://runtime-fixture.invalid' && u.pathname === '/rest/v1/rpc/public_map_spot_posts')
    return Response.json([]); unexpected.push(u.origin + u.pathname); throw Error('Network outside readonly fixtures is forbidden'); };
const handlers = new Map();
for (const entry of entries) {
    const loaded = await import(pathToFileURL(path.join(entry.folder, entry.handler)).href);
    assert.equal(typeof loaded.default, 'function', entry.entrypoint);
    handlers.set('/' + entry.entrypoint.replace(/\.ts$/, ''), loaded.default);
}
const server = http.createServer(async (req, res) => { const u = new URL(req.url, 'http://localhost'); req.query = Object.fromEntries(u.searchParams); req.body = {}; res.status = code => (res.statusCode = code, res); res.json = body => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(body)); return res; }; res.send = body => (res.end(body), res); try {
    await handlers.get(u.pathname)(req, res);
}
catch (error) {
    res.statusCode = 500;
    res.end(JSON.stringify({ code: error.code ?? 'RUNTIME_ERROR', message: error.message }));
} });
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const base = 'http://127.0.0.1:' + server.address().port;
async function get(route, status = 200, method = 'GET') { const response = await nativeFetch(base + route, { method, signal: AbortSignal.timeout(10000) }), text = await response.text(); assert.equal(response.status, status, route + ': ' + text); const body = JSON.parse(text); checks.push({ route, status, method }); return body; }
try {
    const capabilities = await get('/api/treasure-post?action=capabilities');
    assert.equal(capabilities.categoryHierarchy, true);
    assert.equal(capabilities.publicMap, true);
    await get('/api/treasure-post', 401, 'POST');
    await get('/api/my-treasures', 401);
    await get('/api/treasure-card', 503);
    await get('/api/photo-review', 401);
    await get('/api/walking-trial-access?mode=straight', 401);
    await get('/api/walking-trial-access', 403);
    await get('/api/overpass', 405);
    await get('/api/walking-distance', 405);
    const map = await get('/api/public-treasure-map?latitude=35&longitude=139&radiusKm=1');
    assert.deepEqual(map.items, []);
    const q = '/api/catalog-spots?latitude=35&longitude=139&radiusMeters=1000&';
    const baths = await get(q + new URLSearchParams({ mood: 'お風呂で癒やされたい', bathGenre: '温泉', budget: '無制限' }));
    assert.deepEqual(baths.items.map(r => r.id), ['runtime-bath']);
    const limited = await get(q + new URLSearchParams({ mood: 'お風呂で癒やされたい', budget: '500円' }));
    assert.deepEqual(limited.items, []);
    const sweets = await get(q + new URLSearchParams({ mood: 'グルメ', foodGenre: 'スイーツ' }));
    assert.deepEqual(sweets.items.map(r => r.id), ['runtime-sweets']);
    const cafes=await get(q+new URLSearchParams({mood:'カフェ',budget:'無制限'}));assert.deepEqual(cafes.items.map(r=>r.id),['runtime-cafe']);assert.equal(cafes.items[0].cafe.genre,'純喫茶');assert.equal(cafes.items[0].coordinate.entranceVerified,false);assert.match(cafes.items[0].coordinate.accuracyNote,/入口は未特定/);
 const cafeLimited=await get(q+new URLSearchParams({mood:'カフェ',budget:'500円'}));assert.deepEqual(cafeLimited.items,[]);
 const cafeTimed=await get(q+new URLSearchParams({mood:'カフェ',time:'昼'}));assert.deepEqual(cafeTimed.items,[]);
 const ramen = await get(q + new URLSearchParams({mood:'グルメ',foodGenre:'ラーメン',budget:'無制限'}));
    assert.deepEqual(ramen.items.map(r=>r.id),['runtime-ramen']);assert.equal(ramen.items[0].ramen.genre,'家系');
    const ramenLimited=await get(q+new URLSearchParams({mood:'グルメ',foodGenre:'ラーメン',budget:'～1000円'}));assert.deepEqual(ramenLimited.items,[]);
    const shopping = await get(q + new URLSearchParams({ mood: 'グルメ', foodGenre: '商店街' }));
    assert.deepEqual(shopping.items.map(r => r.id), ['runtime-shopping']);
    failedCatalog = true;
    const unavailable = await get(q + new URLSearchParams({ mood: 'お風呂で癒やされたい' }), 503);
    assert.equal(unavailable.code, 'CATALOG_UNAVAILABLE');
    assert.deepEqual(unexpected, []);
    fs.writeFileSync(path.join(path.dirname(manifestFile), 'runtime-results.json'), JSON.stringify({ node: process.version, platform: process.platform, checks, allApiModulesLoaded: handlers.size, typeScriptLoaderUsed: false, unexpectedNetwork: unexpected, productionWrites: 0 }, null, 2));
    console.log('All ' + handlers.size + ' compiled API modules loaded; ' + checks.length + ' HTTP checks passed.');
}
finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
}
