// Execute the real search controls with deterministic replies and a local diary.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {webcrypto} from 'node:crypto';
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const data=JSON.parse(read('data/places.json'));
const town=data.find(p=>p.id==='poi-highlight-jeonju-hanok-village');
const requestLog=[],saves=[],pins=[];
const elems=Object.fromEntries(['dnNaverQuery','dnMapShortcuts','dnNaverStatus','dnNaverResults','dnNaverLive','dnNaverSearchBtn'].map(id=>['#'+id,
  {value:'',querySelector(){return this.manual={}},isConnected:true,disabled:false,replaceChildren(){this.innerHTML='';}}]));
const controls=new Function('$','fetch','crypto','window','DATA','saves','pins',`
  const PROVINCES=['전북'],byId=new Map(DATA.map(p=>[p.id,p])),state={customIslands:[]};
  const uid=()=>crypto.randomUUID(),plain=(s,n)=>typeof s==='string'?s.slice(0,n):'',normal=s=>s.toLowerCase().replaceAll(' ','');
  const h=s=>String(s??'').replaceAll('<','&lt;');
  const cloudSearchNaver=async q=>q==='전주 수제비'?{ok:true,items:[{name:'네이버 결과',category:'음식점',address:'테스트',link:'https://example.com',mapUrl:'https://map.naver.com/p/search/test'}]}:
    {ok:false,error:'연결 대기'};
  function save(){saves.push(structuredClone(state));return true}
  function rebuild(){}function populateRegions(){}function refreshAll(){}
  ${read('food-links.inc.js')}
  ${read('food.inc.js').split('  function foodHeader(')[0]}
  const canSearchNaver=false;
  ${read('food-lists.inc.js')}
  function foodHome(){} function foodEdit(id,v){pins.push(v)}
  function showFoodPin(id){pins.push(id)}
  state.foodLists=[{id:'list-a',name:'서울',placeIds:[]}];activeFoodList='list-a';
  function foodButton(){return '저장됨'}
  ${read('food-search.inc.js')}
  return {bindRestaurantSearch,restaurantSearchBox,foodCommit};
`)(s=>elems[s],async (url,params)=>{
  requestLog.push(url);
  assert.equal(params.credentials,'omit');assert.equal(params.cache,'no-store');
  if(url.searchParams.get('q')==='결과 없음')return {ok:true,json:async()=>({features:[]})};
  assert.equal(url.searchParams.get('q'),'전주 수제비');
  assert.equal(url.searchParams.get('countrycode'),'KR');
  assert.equal(url.hostname,'photon.komoot.io');
  return {ok:true,json:async()=>({features:[{properties:{countrycode:'KR',name:'테스트 수제비',city:'전주시',street:'기린대로',housenumber:'99'},
    geometry:{coordinates:[town.lon,town.lat]}},{properties:{countrycode:'JP',name:'제외'},geometry:{coordinates:[130,32]}}]})};
},webcrypto,{ADMIN_BOUNDARIES:JSON.parse(read('national-admin-boundaries-integrated.geojson'))},data,saves,pins);
const box=elems['#dnNaverResults'], q=elems['#dnNaverQuery'],go=elems['#dnNaverSearchBtn'],live=elems['#dnNaverLive'];
assert.doesNotMatch(controls.restaurantSearchBox(),/dnNaverLive|네이버|카카오맵|구글 지도/);
controls.bindRestaurantSearch();
q.value='전주 수제비';q.oninput();assert.equal(requestLog.length,0);
const shortcuts=elems['#dnMapShortcuts'];
for (const domain of ['map.naver.com','map.kakao.com','www.google.com'])assert.ok(shortcuts.innerHTML.includes(domain));
assert.ok(shortcuts.innerHTML.includes(encodeURIComponent(q.value)));
assert.equal(saves.length,0);
await live.onclick();
assert.match(box.innerHTML,/네이버 결과/);
assert.match(box.innerHTML,/Powered by NAVER Open API/);
assert.doesNotMatch(box.innerHTML,/data-pick|핀 꽂기/);
assert.equal(saves.length,0);
await go.onclick();
assert.match(box.innerHTML,/선택/);
assert.doesNotMatch(box.innerHTML,/제외/);
assert.equal(saves.length,0);
const pick=()=>box.onclick({target:{closest(){return {dataset:{match:'0'}}}}});
await pick();assert.equal(saves.length,0);assert.equal(pins[0].name,'테스트 수제비');
controls.foodCommit([pins[0]]);
const item=saves[0].customIslands[0];
assert.equal(item.name,'테스트 수제비');assert.equal(item.address,'전주시 기린대로 99');
assert.equal(item.parentId,town.parentId);assert.equal(item.lat,town.lat);assert.equal(item.lon,town.lon);
assert.equal(item.mapUrl,'');assert.equal(pins[0].id,item.id);assert.deepEqual(saves[0].foodLists[0].placeIds,[item.id]);assert.equal(item.category,'restaurant');
assert.doesNotMatch(JSON.stringify(saves),/네이버 결과/);
await go.onclick();assert.match(box.innerHTML,/핀 보기/);await pick();
assert.equal(pins.at(-1),item.id);assert.equal(saves.length,1);
q.value='결과 없음';q.oninput();await go.onclick();
assert.match(box.innerHTML,/지도에 직접 찍기/);box.manual.onclick();
assert.deepEqual(pins.at(-1),{name:'결과 없음',pickPin:true});
assert.equal(saves.length,1);
q.value='전주 수제비';q.oninput();
const old=go.onclick();q.value='새 검색';q.oninput();await old;assert.equal(box.innerHTML,'');
q.value='';q.oninput();assert.equal(shortcuts.innerHTML,'');
console.log('PASS · Search shortcuts, in-page pin, list assignment, duplicate, no stored map links, no-result fallback and stale response');
