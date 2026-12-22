/**
 * Offline regression checks for restaurant links, imports and passport data.
 * Run with node verify-food.mjs. No network, browser, storage or file writes.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { webcrypto } from 'node:crypto';
import test from 'node:test';

const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const places = JSON.parse(read('data/places.json'));
const districts = places.filter(p => p.isAdministrative);
const game = {
  ISLAND_DATA: places,
  ADMIN_BOUNDARIES: JSON.parse(read('national-admin-boundaries-integrated.geojson')),
  GAME_LOOT: JSON.parse(read('game-loot-expanded.json'))
};

// Run the production startup sequence up to the UI, including actual load order.
// A previously saved restaurant must deserialize before later modules initialize.
const source = read('app-game.js');
const head = source.indexOf('(() => {');
const end = source.indexOf('  function metrics()');
const loot = source.indexOf('  function lootOptions(');
const lootEnd = source.indexOf('  function setupLootControls(');
assert.ok(head >= 0 && head < end && end < loot && loot < lootEnd);
const startup = source.slice(head, end).replace(
  /\/\* @include ([\w.-]+\.inc\.js) \*\//g,
  (_, name) => name.startsWith('food') ? read(name) : ''
);
const start = new Function('window', 'document', 'localStorage', 'crypto', `
  "use strict";
  return ${startup}
    ${source.slice(loot, lootEnd)}
    return { state, volatile, loadProblem, byId, descendants, visited, stats,
      safeFoodUrl, foodSearchUrl, parseFoodShare, parseFoodBatch, foodArea,
      foodPlace, foodList, foodDuplicate, foodKeys, foodDetails, foodCommit,
      sanitizeState, lootFor, inventory };
  })();
`);
function boot(saved = null, embedded = {}) {
  const doc = { querySelector: id => id === '#initial-state' ? {textContent: JSON.stringify(embedded)} : null };
  const storage = { getItem: () => saved && JSON.stringify(saved) };
  const env = start(game, doc, storage, webcrypto);
  assert.equal(env.volatile, false, env.loadProblem);
  return env;
}
const api = boot();
const naver = 'https://naver.me/FoodTest';
const google = 'https://maps.app.goo.gl/Example123';
const name = '테스트 식당';
const address = '전북특별자치도 전주시 완산구 기린대로 99';
const main = places.find(p => p.id === 'poi-highlight-jeonju-hanok-village');
const area = {region: main.region, parentId: main.parentId};
const candidate = api.foodPlace({name, address, ...area, menu:'들깨 수제비', mapUrl:naver});
const visit = {id:'test-visit', stampType:'navy', date:'2008-02-29', precision:'day',
  memo:'식당 기록', rating:4, performed:true, lootId:api.lootFor(candidate).id};
const snapshot = { ...api.state, customIslands:[candidate],
  records:{[candidate.id]:{wishlist:false,visits:[visit]}} };

test('Naver multiline share, Google place and unexpanded short links', () => {
  const info = api.parseFoodShare('[네이버 지도]\r\n'+name+'\r\n'+address+'\r\n'+naver);
  assert.deepEqual(info, {name,address,lat:null,lon:null,url:naver,provider:'naver'});
  for(const url of [naver,google,'https://goo.gl/maps/Example123']) {
    const p = api.parseFoodShare(url);
    assert.equal(p.url,url);
    assert.deepEqual([p.name,p.lat,p.lon],['',null,null]);
  }
  const place = 'https://www.google.co.kr/maps/place/Example+Cafe/@35.0,125.5,13z';
  const p = api.parseFoodShare(place);
  assert.deepEqual([p.name,p.provider,p.lat,p.lon],['Example Cafe','google',null,null]);
  for (const url of [
    place+'/data=!4m3!3d35.81825!4d127.15367!16s',
    'https://map.naver.com/p/entry/place/123?lat=35.81825&lng=127.15367',
    'https://maps.google.com/?q=35.81825%2C127.15367'
  ]) {
    const r = api.parseFoodShare(url);
    assert.deepEqual([r.lat,r.lon],[35.81825,127.15367]);
  }
  const multi = api.parseFoodShare(naver+'\n'+google);
  assert.equal(multi.url,'');
  assert.equal(api.parseFoodShare('https://maps.google.com/?q=48.8,2.3').lat,null);
});

test('Kakao Map shared labels, place pins and opaque short links', () => {
  const url='https://kko.kakao.com/Food_Test-12';
  const expected={name,address,lat:null,lon:null,url,provider:'kakao'};
  for(const text of ['[카카오맵] '+name+'\n'+address, name+' - 카카오맵\n주소: '+address,
    '[KakaoMap]\r\n'+name+'\r\n'+address]){
    const record=api.parseFoodShare(text+'\n'+url);
    assert.deepEqual(record,expected);
    assert.deepEqual(api.foodArea(record.address),area);
  }
  for(const link of [url+'?lat=35.8&lon=127.1','https://place.map.kakao.com/123456',
    'https://map.kakao.com/link/map/123456','https://map.kakao.com/?itemId=123456&lat=35.8&lng=127.1']){
    assert.deepEqual(api.parseFoodShare(link),{...expected,url:link,name:'',address:''});
  }
  const pin='https://map.kakao.com/link/map/'+encodeURIComponent(name)+',35.81825,127.15367';
  assert.deepEqual(api.parseFoodShare(pin),{...expected,url:pin,address:'',lat:35.81825,lon:127.15367});
  const search=api.foodSearchUrl('kakao',name);
  assert.equal(search,'https://map.kakao.com/link/search/'+encodeURIComponent(name));
  assert.equal(api.parseFoodShare(search).name,name);
  for(const term of ['', '.', '..'])assert.equal(api.foodSearchUrl('kakao',term),'https://map.kakao.com/');
  const saved=boot({...snapshot,customIslands:[{...candidate,mapUrl:url}]});
  assert.equal(saved.foodList()[0].mapUrl,url);
});

test('Map link validation and provider search escaping', () => {
  for (const url of ['https://example.org', 'javascript:alert(1)',
    'https://kko.kakao.com.example.org/Food','https://kko.kakao.com/one/two',
    'https://map.kakao.com/redirect','https://place.map.kakao.com/invalid',
    'https://user@map.kakao.com/link/map/123','https://map.kakao.com/link/search/one/two',
    'https://naver.me.example.org/test','https://www.google.com/url?q=example',
    'https://www.google.com@evil.test/maps','https://naver.me:8888/test',
    'https://map.naver.com/redirect','https://maps.app.goo.gl/a/b']) {
    assert.equal(api.safeFoodUrl(url),'',url);
  }
  assert.equal(api.safeFoodUrl('http://naver.me/FoodTest'),naver);
  for (const provider of ['naver','kakao','google']) {
    const query = '전주 한옥 & 국수 #1';
    const url = api.foodSearchUrl(provider,query);
    assert.equal(api.safeFoodUrl(url),url);
    assert.ok(url.includes(encodeURIComponent(query)));
  }
});

test('Saved places CSV and TSV quoting, excluded overseas pins and deduplication', () => {
  const csv = '\ufeff식당명,주소,지도 링크,메뉴,위도,경도\r\n'+
    '"하나, ""별""",서울 마포구 동교로 1,'+naver+',"메뉴1\n메뉴2",,\r\n'+
    '다른 이름,서울 종로구,'+naver+',,,\r\n'+
    '동네집,서울 마포구 길 1,,,,\r\n동네집,서울 마포구 길 1,,,,\r\n'+
    '동네집,서울 마포구 길 2,,,,\r\n외국,,,,48.8,2.3';
  const rows = api.parseFoodBatch(csv);
  assert.equal(rows.length,3);
  assert.deepEqual(rows[0],{name:'하나, "별"',address:'서울 마포구 동교로 1',url:naver,menu:'메뉴1 메뉴2',lat:null,lon:null});
  const saved = api.parseFoodBatch('Title,Note,URL,Tags\nCafe,Note,'+google+',');
  assert.equal(saved[0].url,google);
  assert.equal(saved[0].name,'Cafe');
  assert.equal(api.parseFoodBatch('식당명\t위도\t경도\n식당\t35.8\t127.1')[0].lon,127.1);
  assert.equal(api.parseFoodBatch('식당명\n별관\n별관').length,1);
  for(const raw of ['', '식당명\n"열림', 'foo,bar\nvalue,0', '{"locations":[]}', '[]', 'x'.repeat(5*1024*1024+1)]) {
    assert.throws(()=>api.parseFoodBatch(raw));
  }
});

test('Saved places GeoJSON reads lon/lat, skips other countries and routes', () => {
  const feature = (key,country='KR',coordinates=[main.lon,main.lat])=>({
    type:'Feature',geometry:{type:'Point',coordinates},
    properties:{Location:{Name:key,Address:address,'Country Code':country},'Google Maps URL':google}
  });
  const rows = api.parseFoodBatch(JSON.stringify({type:'FeatureCollection',features:[
    feature('해외','FR'),feature('좌표 범위 밖','KR',[2.3,48.8]),feature(name),
    {type:'Feature',geometry:{type:'LineString',coordinates:[]},properties:{name:'경로'}}
  ]}));
  assert.deepEqual(rows,[{name,address,url:google,lat:main.lat,lon:main.lon,menu:''}]);
});

test('Administrative names, aliases, and ambiguous addresses', () => {
  assert.equal(districts.length,269);
  assert.deepEqual(api.foodArea(address),area);
  assert.deepEqual(api.foodArea('전라북도 전주시 완산구 기린대로 99'),area);
  assert.deepEqual(api.foodArea('중구 대로 1'),{region:'',parentId:''});
  assert.deepEqual(api.foodArea('대한민국 서울특별시 마포구 동교로 1'),{region:'서울',parentId:'admin-sig-11440'});
  const misses = districts.filter(d=>api.foodArea(d.fullAdministrativeName).parentId!==d.id);
  assert.deepEqual(misses.map(d=>d.fullAdministrativeName),[]);
});

test('Real boundary lookup chooses the most specific district and prefers the pin', () => {
  assert.deepEqual(api.foodArea('서울 마포구',main.lat,main.lon),area);
  const parents = new Set(districts.map(p=>p.parentId));
  const terminals = districts.filter(d=>!parents.has(d.id));
  const misses = terminals.filter(d=>api.foodArea('',d.lat,d.lon).parentId!==d.id);
  assert.deepEqual(misses.map(d=>d.fullAdministrativeName),[]);
});

test('Duplicates by URL, normalized address, pin, or regional name without conflating branches', () => {
  const bare = api.foodPlace({name:'상호만',region:'서울'});
  const pinned = api.foodPlace({name:'두 번째',lat:main.lat,lon:main.lon,...area});
  const db = boot({...snapshot,customIslands:[candidate,bare,pinned]});
  const duplicate = input=>db.foodDuplicate(db.foodPlace(input))?.id;
  assert.equal(duplicate({name:'별칭',mapUrl:naver}),candidate.id);
  assert.equal(duplicate({name:'테스트식당',address:address.replaceAll(' ','')}),candidate.id);
  assert.equal(duplicate({...pinned,id:undefined}),pinned.id);
  assert.equal(duplicate({name:'상호만',region:'서울'}),bare.id);
  assert.equal(duplicate({name:'상호만',region:'인천'}),undefined);
  assert.equal(duplicate({name,address:'서울 종로구 1'}),undefined);
  assert.equal(duplicate({...candidate,menu:'수정'}),undefined);
});

test('Restaurant passport round-trip with both storage and embedded HTML snapshots', () => {
  const legacy = {kind:'custom',id:'custom-legacy',name:'공연장',lat:37,lon:127,region:'경기'};
  const raw = {...snapshot,customIslands:[candidate,legacy]};
  for (const db of [boot(raw),boot(null,raw)]) {
    assert.equal(db.foodList().length,1);
    assert.equal(db.byId.get(legacy.id).name,legacy.name);
    assert.deepEqual(db.byId.get(candidate.id),candidate);
    assert.equal(candidate.lat,null);
    assert.equal(candidate.lon,null);
    assert.ok(db.descendants(main.parentId).has(candidate.id));
    assert.equal(db.stats().count,1);
    assert.equal(db.stats().visits[0].stampType,'navy');
    assert.equal(db.stats().visits[0].date,visit.date);
    assert.equal(db.inventory()[0].id,visit.lootId);
    assert.equal(api.lootFor(candidate).id,api.lootFor(api.byId.get(main.parentId)).id);
    assert.deepEqual(db.sanitizeState(JSON.parse(JSON.stringify(db.state))),db.state);
  }
});

test('Import guards paired coordinates, URL safety and custom place cap', () => {
  const snapshotOf = (...ps)=>({...api.state,customIslands:ps});
  for(const bad of [{lat:37},{lon:127},{lat:91,lon:128},{category:undefined}]) {
    assert.throws(()=>api.sanitizeState(snapshotOf({...candidate,...bad})));
  }
  assert.throws(()=>api.sanitizeState(snapshotOf(candidate,candidate)));
  const db=boot(snapshotOf({...candidate,mapUrl:'javascript:alert(1)',menu:'<b>메뉴</b>'}));
  const item=db.foodList()[0];
  assert.equal(item.mapUrl,'');
  assert.ok(!db.foodDetails(item).includes('<b>메뉴</b></p>'));
  assert.ok(db.foodDetails(item).includes('&lt;b&gt;메뉴&lt;/b&gt;'));
  assert.throws(()=>db.foodCommit(Array.from({length:1000},(_,i)=>({...candidate,id:'custom-test-'+i}))),/1,000/);
  assert.equal(db.foodList().length,1);
});

test('Restaurant cuisine and signature dish survive separate orders on repeat visits and JSON backup',()=>{
  const place={...candidate,cuisine:'한식',menu:'대표 수제비',mapUrl:''};
  const first={...visit,eatenMenu:'감자전'},second={...visit,id:'visit2',eatenMenu:'칼국수'};
  const group={id:'list-piano',name:'공연 가는 길',placeIds:[place.id,'custom-deleted']};
  const saved={...snapshot,customIslands:[place],foodLists:[group],records:{[place.id]:{wishlist:false,visits:[first,second]}}};
  const game=boot(JSON.parse(JSON.stringify(boot(saved).state)));
  assert.equal(game.foodList()[0].cuisine,'한식');
  assert.equal(game.foodList()[0].menu,'대표 수제비');
  assert.deepEqual(game.state.records[place.id].visits.map(v=>v.eatenMenu),['감자전','칼국수']);
  assert.deepEqual(game.state.foodLists,[{...group,placeIds:[place.id]}]);
  assert.doesNotMatch(game.foodDetails(place),/https?:/);
});
