// Exercise the public catalogue and production search controls without a network or a real passport.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const bytes=name=>readFileSync(new URL(name,import.meta.url));
const read=name=>bytes(name).toString('utf8');
const load=name=>JSON.parse(read(name));
const stops=load('data/food-stops.json');
const photos=load('data/food-photos.json');
const seoul=bytes('data/seoul-menus.json.gz').toString('base64');
const seoulOptions=bytes('data/seoul-options.json.gz').toString('base64');
const places=load('data/places.json');
const boundaries=load('national-admin-boundaries-integrated.geojson');
const app=read('app-game.js');
const search=read('food-search.inc.js').replace('/* @food_catalog */{}','catalogue');
const controls=new Function('catalogue','DATA','window','$','fetch','setTimeout','clearTimeout','DecompressionStream',`
  "use strict";
  ${app.slice(app.indexOf('  const h ='),app.indexOf('  const uid ='))}
  ${app.match(/  const normal = .*/)[0]}
  ${app.match(/  const PROVINCES = .*/)[0]}
  let n=0;
  const uid=()=>String(++n),byId=new Map(DATA.map(p=>[p.id,p])),canSearchNaver=false;
  ${read('food-links.inc.js')}
  ${read('food.inc.js').split('  function foodHeader(')[0]}
  ${read('food-kakao.inc.js')}
  ${search}
  return {diningRows,diningFind,diningPicks,foodPhotoKey,foodSavedPhoto,foodPhotoFailed,foodToken,
    restaurantResult,bindRestaurantSearch,openFoodSearch,seoulMenuBook,seoulMenu,mergeDiningResults,
    kakaoMatch,kakaoDraft,seoulDetails,kakaoPreview,diningPhotoFor};
`);
function run(catalogue={stops,seoul},decompress=globalThis.DecompressionStream){
  const nodes={},requests=[],timers=new Set(),features=[];
  const $=selector=>nodes[selector]??={isConnected:true,replaceChildren(){this.innerHTML='';}};
  const fetch=async(url,options)=>{
    requests.push({url,options});
    return {ok:true,json:async()=>({features})};
  };
  const api=controls(catalogue,places,{ADMIN_BOUNDARIES:boundaries},$,fetch,
    fn=>{timers.add(fn);return fn;},fn=>timers.delete(fn),decompress??undefined);
  return {...api,$,requests,features,flush(){for(const fn of [...timers]){timers.delete(fn);fn();}}};
}
const local=run({stops,photos,seoul});
test('photos follow a selected branch across local search, live search, editing and an existing stamp',()=>{
  const source=local.diningFind('진주회관')[0];
  const saved={name:source.name,address:'서울 중구 세종대로11길 26',lat:37.56225,lon:126.97448};
  const hit={...saved,mapUrl:'https://place.map.kakao.com/123',cuisine:'한식'};
  for(const html of [local.kakaoPreview(null,source),local.kakaoPreview(hit,source),
      local.kakaoPreview(null,saved),local.foodSavedPhoto(saved),local.foodSavedPhoto(saved,true)]){
    assert.match(html,/tong\.visitkorea\.or\.kr\/cms\/resource\/05\/3109705_image2_1\.jpg/);
  }
  for(const address of ['세종대로11길 260','세종대로11길 26-1','세종대로1길 26']){
    assert.equal(local.diningPhotoFor({...saved,address}),'');
  }
  assert.equal(local.diningPhotoFor({...saved,name:'진주회관 분점'}),'');
  assert.equal(local.diningPhotoFor({...saved,lat:saved.lat+.01}),'');
  assert.doesNotMatch(JSON.stringify(local.kakaoDraft('진주회관',hit,source)),/image2|\.jpg|visitkorea/);
  const noPhoto={...hit,name:'새 식당',photo:'https://example.org/photo.jpg'};
  const preview=local.kakaoPreview(noPhoto,noPhoto);
  assert.doesNotMatch(preview,/<img|example\.org/);
  assert.match(preview,/카카오맵에서 사진 보기/);
});
test('photo-only data does not create stores and ambiguous images remain hidden',()=>{
  assert.ok(photos.length>2500);
  const [name,address,lat,lon,path]=photos[0],place={name,address,lat,lon};
  const api=run({photos});
  assert.equal(api.diningRows().length,0);
  assert.ok(api.diningPhotoFor(place).endsWith(path));
  const second=[name,address,lat+.00003,lon,'12/11112_image3_1.jpg'];
  assert.equal(run({photos:[photos[0],second]}).diningPhotoFor(place),'');
  assert.equal(run({photos:[[name,address,lat,lon,'https://example.org/tracking.png']]}).diningPhotoFor(place),'');
});
test('public catalogue has national coverage, distinct TourAPI IDs, Korean pins and usable photo paths',()=>{
  const rows=local.diningRows();
  assert.equal(rows.length,stops.length);
  assert.ok(rows.length>14000);
  const codes=new Set(),pins=new Set(),addresses=new Set(),regions=new Set();
  let photos=0,menus=0;
  for(const [i,{item}] of rows.entries()){
    const {code,name,address,photo,menu}=item;
    assert.ok(name.trim()&&address.trim()&&local.foodPhotoKey(item));
    if(/^\d+$/.test(code)){assert.ok(!codes.has(code));codes.add(code);}
    pins.add(local.foodPhotoKey(item));
    addresses.add(local.foodToken(name)+'|'+local.foodToken(address));
    regions.add(address.replace(/^([경충])[상청]([남북])/,'$1$2').slice(0,2));
    if(menu){assert.ok(menu.length<=120);menus++;}
    if(stops[i][7]){
      assert.equal(photo,'https://tong.visitkorea.or.kr/cms/resource/'+stops[i][7]);
      assert.match(new URL(photo).pathname,/^\/cms\/resource\/\d{2}\/\d+_image[\d_]+\.(jpe?g|png|gif|bmp)$/i);
      photos++;
    }else assert.equal(photo,'');
  }
  assert.ok(regions.size>=16&&codes.size>14000);
  assert.ok(photos>8000&&menus>14000);
  assert.equal(pins.size,rows.length);
  assert.equal(addresses.size,rows.length);
});
test('name, area and menu search show categories, credits and the right photo after pinning',()=>{
  const [shop]=local.diningFind('명동 교자');
  assert.equal(shop.name,'명동교자');
  assert.equal(shop.menu,'칼국수');
  assert.equal(shop.cuisine,'한식');
  assert.ok(local.diningFind('서울 중구 칼국수').some(p=>p.code===shop.code));
  assert.equal(local.diningFind('성심당')[0].cuisine,'베이커리');
  assert.match(local.diningPicks(),/명동교자/);
  const pin=local.restaurantResult(shop);
  assert.equal(pin.region,'서울');
  assert.equal(pin.menu,shop.menu);
  assert.equal(pin.cuisine,shop.cuisine);
  assert.equal(pin.mapUrl,'');
  for(const key of ['photo','code','inferred'])assert.ok(!(key in pin));
  const figure=local.foodSavedPhoto(pin,true);
  assert.ok(figure.includes(shop.photo));
  assert.ok(figure.includes('src="'+shop.photo.replace('_image3_','_image2_')+'"'));
  assert.match(figure,/referrerpolicy="no-referrer"/);
  assert.match(figure,/한국관광공사/);
  assert.equal(local.foodSavedPhoto({...pin,lat:pin.lat+0.01}),'');
  assert.equal(local.foodSavedPhoto({...pin,name:'다른 식당'}),'');
  const remote={...shop,photo:'',lat:shop.lat+0.0001};
  assert.deepEqual(local.mergeDiningResults([shop],[remote,{...remote,lat:shop.lat+0.02}]),[shop,{...remote,lat:shop.lat+0.02}]);
});
test('local suggestions and form fill do not contact a provider, even after changing the query',()=>{
  const input=local.$('#dnNaverQuery'),box=local.$('#dnNaverResults');
  let result;
  local.bindRestaurantSearch({fill:item=>{result=item;}});
  input.value='성심당';input.oninput();
  input.value='명동교자';input.oninput();local.flush();
  for(const text of ['명동교자','한식','칼국수','정보 채우기','<img'])assert.ok(box.innerHTML.includes(text));
  assert.doesNotMatch(box.innerHTML,/성심당/);
  box.onclick({target:{closest:()=>({dataset:{match:'0'}})}});
  assert.equal(result.menu,'칼국수');
  assert.equal(result.cuisine,'한식');
  assert.equal(input.value,'');
  assert.equal(local.requests.length,0);
});
test('untrusted photo locations and markup cannot create active HTML, failed images leave the fallback',()=>{
  const sample=['99','테스트"><img src=x>','서울 <script>',37.561,126.986,'','<b>메뉴</b>','https://example.invalid/bad.jpg'];
  const api=run({stops:[sample]});
  api.bindRestaurantSearch({fill:()=>{}});
  const q=api.$('#dnNaverQuery');
  q.value='테스트';q.oninput();api.flush();
  const html=api.$('#dnNaverResults').innerHTML;
  assert.match(html,/&lt;img/);
  assert.doesNotMatch(html,/<img|<script|<b>|example\.invalid/);
  let removed=0;
  const img={tagName:'IMG',remove(){removed++;},parentElement:{classList:{contains:c=>c==='dn-photo'}}};
  const withThumb={...img,dataset:{thumbnail:'small'}};
  api.foodPhotoFailed({target:withThumb});
  assert.equal(withThumb.src,'small');assert.equal(withThumb.dataset.thumbnail,undefined);
  api.foodPhotoFailed({target:img});
  api.foodPhotoFailed({target:{...img,parentElement:null}});
  assert.equal(removed,1);
});
test('Seoul supplements require a matching district and exact name, never substitute coordinates',async()=>{
  const book=await local.seoulMenuBook();
  assert.ok(Object.keys(book).length>27000);
  assert.equal(new Set(Object.keys(book).map(k=>k.split('|')[0])).size,25);
  const shop={...local.diningFind('명동교자')[0],name:'명동교자 본점'};
  assert.match(local.seoulMenu(shop,book),/칼국수/);
  assert.equal(local.seoulMenu({...shop,name:'명동교자 가상점'},book),'');
  assert.equal(local.seoulMenu({...local.diningFind('성심당')[0],name:shop.name},book),'');
  const api=run({seoul});
  const feature={geometry:{coordinates:[shop.lon,shop.lat]},properties:{countrycode:'KR',name:shop.name,state:'서울',city:'중구'}};
  api.features.push(feature);
  const {items}=await api.openFoodSearch(shop.name);
  assert.equal(items.length,1);
  assert.equal(items[0].cuisine,'한식');
  assert.equal(items[0].menu,local.seoulMenu(shop,book));
  assert.deepEqual([items[0].lon,items[0].lat],feature.geometry.coordinates);
  assert.equal(api.requests[0].options.referrerPolicy,'no-referrer');
  feature.properties.firstmenu='비빔국수';
  assert.equal((await api.openFoodSearch(shop.name)).items[0].menu,'비빔국수');
});
test('Apgujeong selection fills a reviewable draft from the matching public stop, not the raw reply',()=>{
  const hit={name:'리틀사이공 압구정본점',address:'서울 강남구 언주로174길 26',
    lat:37.528,lon:127.0359,cuisine:'아시아음식',mapUrl:'https://place.map.kakao.com/12345'};
  const source=local.kakaoMatch(hit);
  assert.equal(local.diningFind('리틀사이공')[0],source);
  const p=local.kakaoDraft('리틀사이공',hit,source);
  assert.equal(p.name,hit.name);
  assert.equal(p.address,'서울특별시 강남구 언주로174길 26');
  assert.equal(p.region,'서울');assert.equal(p.city,'강남구');
  assert.equal(p.cuisine,'베트남식');assert.equal(p.menu,'쌀국수, 분보싸오, 월남쌈');
  assert.deepEqual([p.lat,p.lon],[37.52797,127.035851]);
  assert.equal(local.kakaoMatch({...hit,name:'리틀사이공 파르나스몰점'}),null);
  assert.equal(local.kakaoMatch({...hit,address:hit.address+'-1'}),null);
});
test('district menu choices are temporary and branch expansion requires a matching street',async()=>{
  const api=run({seoul,seoulOptions});
  const base={name:'리틀사이공',address:'서울특별시 강남구 언주로174길 26',lat:37.52797,lon:127.035851};
  const hit={name:'리틀 사이공 압구정점',address:'서울 강남구 언주로174길 26'};
  const details=await api.seoulDetails(base,hit);
  assert.equal(details.name,'리틀사이공 압구정점');
  assert.equal(details.menu,'');assert.ok(details.menuChoices.includes('고이꾸온'));
  assert.ok(!('menuChoices' in api.restaurantResult(details)));
  for(const other of [{...hit,address:hit.address+'-1'},{...hit,name:'리틀사이공 가상점'}]){
    const info=await api.seoulDetails(base,other);
    assert.equal(info.name,base.name);assert.deepEqual(info.menuChoices,[]);
  }
  assert.match((await api.seoulDetails({...local.diningFind('명동교자')[0],name:'명동교자 본점',menu:''})).menu,/칼국수/);
});
test('missing or damaged supplements leave regular searches available',async()=>{
  const sample=stops.filter(row=>row[1]==='명동교자');
  for(const api of [run({stops:sample}),run({stops:sample,seoul:'invalid!'}),run({stops:sample,seoul},null)]){
    assert.deepEqual(await api.seoulMenuBook(),{});
    assert.equal(api.diningFind('명동교자')[0].menu,'칼국수');
  }
});
