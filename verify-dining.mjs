// Exercise the public catalogue and production search controls without a network or a real passport.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const bytes=name=>readFileSync(new URL(name,import.meta.url));
const read=name=>bytes(name).toString('utf8');
const load=name=>JSON.parse(read(name));
const stops=load('data/food-stops.json');
const seoul=bytes('data/seoul-menus.json.gz').toString('base64');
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
  ${search}
  return {diningRows,diningFind,diningPicks,foodPhotoKey,foodSavedPhoto,foodPhotoFailed,foodToken,
    restaurantResult,bindRestaurantSearch,openFoodSearch,seoulMenuBook,seoulMenu,mergeDiningResults};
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
const local=run();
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
test('missing or damaged supplements leave regular searches available',async()=>{
  const sample=stops.filter(row=>row[1]==='명동교자');
  for(const api of [run({stops:sample}),run({stops:sample,seoul:'invalid!'}),run({stops:sample,seoul},null)]){
    assert.deepEqual(await api.seoulMenuBook(),{});
    assert.equal(api.diningFind('명동교자')[0].menu,'칼국수');
  }
});
