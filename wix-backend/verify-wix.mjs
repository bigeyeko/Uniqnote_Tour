// node wix-backend/verify-wix.mjs · no Wix account, network, or real passport data.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { deflateSync } from 'node:zlib';

const gh = 'https://bigeyeko.github.io';
const wix = 'https://www.onyourear.com';
const other = 'https://bigeyeko.github.io.example.org';
const passportCalls = [], secretCalls = [], searchCalls = [];
const original = { owner: '유니크노트', records: { p6789: { wishlist: true, visits: [] } }, customIslands: [] };
let current = original, version = 41, action = '', search = 'normal';
const fixture = {
  title: '<b>갈비</b> &amp; 국수', category: '한식', address: '서울시 중구', roadAddress: '서울시 중구 도로 1',
  mapx: '1269873882', mapy: '375666103', link: 'https://restaurant.invalid/'
};

const searchItems = [
  fixture,
  { title: '핀 없는 곳', mapx: '309947', mapy: '552092' },
  { title: '원본 링크', link: 'http://example.invalid/shop?store=1&cat=2', mapx: '126.9873882', mapy: '37.5666103' },
  { title: '지원하지 않는 링크', link: 'javascript:void(0)' },
  { title: '잘못된 링크', link: 'https://%' }
];

const mocks = {
  'wix-http-functions': { response: options => options },
  'wix-auth': { elevate: fn => fn },
  'wix-secrets-backend.v2': { secrets: {
    async getSecretValue(name) {
      secretCalls.push(name);
      if (search === 'missing') throw new Error('TEST_VAULT_ERROR');
      return { value: 'TEST_ONLY_' + name };
    }
  } },
  'wix-fetch': { async fetch(url, options) {
    searchCalls.push({ url: new URL(url), options });
    if (search === 'error') throw new Error('TEST_ONLY_NAVER_CLIENT_SECRET');
    if (search === 'limit') return { ok: false, status: 429 };
    if (search === 'denied') return { ok: false, status: 403 };
    return { ok: true, status: 200, json: async () => ({
      total: searchItems.length, items: searchItems.slice(0, Number(new URL(url).searchParams.get('display')))
    }) };
  } },
  'backend/uniqnotePass.web': { async passport(command) {
    passportCalls.push(command);
    if (action === 'throw') throw new Error('TEST_CMS_ERROR');
    if (action) return { key: action };
    if (command.op === 'read') {
      return command.version === version ? { key: 'same', version } : { key: 'ok', version, state: current };
    }
    if (command.version !== version) return { key: 'race', version, state: current };
    current = command.state;
    return { key: 'saved', version: ++version };
  } }
};

// Replace only the Velo imports in memory and load the remaining backend as an ES module.
const liveSource = await readFile(new URL('./http-functions.js', import.meta.url), 'utf8');
assert.ok(!liveSource.includes('naverLocal') && !liveSource.includes('wix-secrets'));
const source = liveSource + '\n' + await readFile(new URL('./naver-local.optional.inc.js', import.meta.url), 'utf8');
const moduleSource = source.replace(/^import (\{[^}]+\}) from '([^']+)';$/gm, (line, names, path) =>
  Object.hasOwn(mocks, path) ? 'const ' + names + ' = globalThis.__wixTest[' + JSON.stringify(path) + '];' : line
);
globalThis.__wixTest = mocks;
const api = await import('data:text/javascript;base64,' + Buffer.from(moduleSource).toString('base64'));
delete globalThis.__wixTest;

function request(query = {}, body, origin = gh) {
  const headers = { origin, 'content-type': 'application/json; charset=utf-8' };
  return { headers, query, body: { text: async () => typeof body === 'string' ? body : JSON.stringify(body) } };
}
const read = query => api.get_tourState(request(query));
const send = body => api.post_tourState(request({}, body));
const find = query => api.get_naverLocal(request(query));

for (const name of ['health', 'tourState', 'naverLocal']) {
  for (const origin of [gh, wix, 'https://onyourear.com']) {
    const result = api['options_' + name](request({}, null, origin));
    assert.equal(result.status, 204);
    assert.equal(result.headers['Access-Control-Allow-Origin'], origin);
    assert.equal(result.headers['Access-Control-Allow-Methods'].includes('POST'), name === 'tourState');
    assert.equal(result.headers.Vary, 'Origin');
  }
}
for (const route of Object.values(api)) {
  for (const origin of [other, 'null', 'http://bigeyeko.github.io']) {
    const result = await route(request({ query: '식당' }, { version, state: current }, origin));
    assert.equal(result.status, 403);
    assert.ok(!result.headers['Access-Control-Allow-Origin']);
  }
}
assert.equal(api.get_health({ headers: {} }).body.protocol, 'uq-pass-1');
assert.equal((await read({ version: '-2' })).status, 400);
assert.equal((await read({ version: '9007199254740992' })).status, 400);
assert.equal((await read({ version: '1.5' })).status, 400);
assert.equal((await send({ state: current })).status, 400);
assert.equal((await send({ version, state: {} })).status, 400);
assert.equal((await send({ version: -1, state: current })).status, 400);
assert.equal((await send('broken')).status, 400);
assert.equal((await send({ version, compressedState: 'abc' })).status, 400);
assert.equal((await send({ version, state: current, compressedState: 'AAAA' })).status, 400);
assert.equal((await send('한'.repeat(170000))).status, 413);
const oversized = deflateSync('x'.repeat(820001)).toString('base64');
assert.equal((await send({ version, compressedState: oversized })).body.key, 'size');
const textPost = request({}, { version, state: current });
textPost.headers['content-type'] = 'text/plain';
assert.equal((await api.post_tourState(textPost)).status, 415);
assert.equal(passportCalls.length, 0);
assert.equal(secretCalls.length, 0);

const fetched = await read();
assert.deepEqual(passportCalls[0], { op: 'read', version: -1, supportsFood: true });
assert.deepEqual(fetched.body, { ok: true, key: 'ok', version: 41, state: original });
assert.equal(fetched.headers['Cache-Control'], 'no-store');
assert.deepEqual((await read({ version: '41' })).body, { ok: true, key: 'same', version: 41 });
const updated = { ...original, customIslands: [{ id: 'custom-test', name: '시험 식당', category: 'restaurant' }] };
assert.deepEqual((await send({ version: 41, state: updated })).body, { ok: true, key: 'saved', version: 42 });
assert.deepEqual(passportCalls.at(-1), { op: 'write', version: 41, state: updated, supportsFood: true });
const stale = await send({ version: 41, state: original });
assert.equal(stale.status, 409);
assert.deepEqual(stale.body, { ok: false, key: 'race', version: 42, state: updated });
assert.deepEqual((await read({ version: '-1' })).body.state, updated);
const large = { ...original, customIslands: Array.from({ length: 900 }, (_, i) => ({
  id: 'custom-' + i, name: '시험 식당', category: 'restaurant', address: '가'.repeat(170)
})) };
assert.ok(Buffer.byteLength(JSON.stringify(large)) > 500000);
const compressedStream = new Blob([JSON.stringify(large)]).stream().pipeThrough(new CompressionStream('deflate'));
const compressedState = Buffer.from(await new Response(compressedStream).arrayBuffer()).toString('base64');
assert.deepEqual((await send({ version: 42, compressedState })).body, { ok: true, key: 'saved', version: 43 });
assert.deepEqual((await read()).body.state, large);
for (action of ['busy', 'bulk', 'invalid', 'size', 'retry', 'throw']) {
  const res = await send({ version: 43, state: updated });
  assert.equal(res.body.ok, false);
  assert.equal(res.body.key, action === 'throw' ? 'retry' : action);
  assert.doesNotMatch(JSON.stringify(res), /TEST_CMS_ERROR/);
}

assert.equal((await find({ query: ' ' })).status, 400);
assert.equal((await find({ query: '가'.repeat(181) })).status, 400);
assert.equal(secretCalls.length, 0);
search = 'missing';
const unconfigured = await find({ query: '국수' });
assert.equal(unconfigured.body.key, 'unconfigured');
assert.doesNotMatch(JSON.stringify(unconfigured), /TEST_VAULT_ERROR/);
assert.equal(searchCalls.length, 0);
search = 'normal';
const query = '갈비 & 국수?start=3';
const beforeSearch = passportCalls.length;
const results = await find({ query, display: '20', start: '100' });
assert.deepEqual(secretCalls.slice(-2), ['NAVER_CLIENT_ID', 'NAVER_CLIENT_SECRET']);
const { url, options } = searchCalls[0];
assert.equal(url.origin + url.pathname, 'https://naverapihub.apigw.ntruss.com/search/v1/local');
assert.deepEqual(Object.fromEntries(url.searchParams), { query, display: '5', start: '1', sort: 'random', format: 'json' });
assert.doesNotMatch(url.href, /TEST_ONLY/);
assert.deepEqual(options.headers, { 'X-NCP-APIGW-API-KEY-ID': 'TEST_ONLY_NAVER_CLIENT_ID', 'X-NCP-APIGW-API-KEY': 'TEST_ONLY_NAVER_CLIENT_SECRET', 'Cache-Control': 'no-cache, no-store' });
assert.equal(results.headers['Cache-Control'], 'no-store');
assert.deepEqual(results.body.items.map(item => item.name),
  ['갈비 & 국수', '핀 없는 곳', '원본 링크', '지원하지 않는 링크', '잘못된 링크']);
const [pin, noPin] = results.body.items;
assert.equal(pin.name, '갈비 & 국수');
assert.equal(pin.link, fixture.link);
assert.equal(pin.category, fixture.category);
assert.equal(pin.address, fixture.address);
assert.equal(pin.roadAddress, fixture.roadAddress);
assert.equal(results.body.items[2].link, searchItems[2].link);
for (const i of [1, 3, 4]) assert.equal(results.body.items[i].link, results.body.items[i].mapUrl);
assert.equal(pin.lon, 126.9873882);
assert.equal(pin.lat, 37.5666103);
assert.equal(results.body.items[2].lon, pin.lon);
assert.equal(results.body.items[2].lat, pin.lat);
assert.equal(decodeURIComponent(pin.mapUrl), 'https://map.naver.com/p/search/서울시 중구 도로 1 갈비 & 국수');
assert.equal(noPin.lat, null);
assert.equal(noPin.lon, null);
assert.doesNotMatch(JSON.stringify(results), /TEST_ONLY|javascript:/);
fixture.title = '변경된 식당명';
const repeated = await find({ query, display: '20', start: '100' });
assert.equal(repeated.body.items[0].name, '변경된 식당명');
assert.equal(searchCalls.length, 2);
assert.equal(passportCalls.length, beforeSearch);
assert.equal((await find({ query, display: '1' })).body.items.length, 1);
for (search of ['error', 'denied', 'limit']) {
  const result = await find({ query });
  assert.equal(result.status, search === 'limit' ? 429 : 502);
  assert.equal(result.body.ok, false);
  assert.doesNotMatch(JSON.stringify(result), /TEST_ONLY/);
}
console.log('PASS · Wix passport, conflict handling, bounded deflate, CORS and Naver Local (mock)');
