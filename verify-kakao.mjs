// No network, browser, SDK credentials or saved passport required.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const controls=new Function('window','document','setTimeout','clearTimeout','catalogue',`
  "use strict";
  ${read('app-game.js').match(/  const normal = .*/)[0]}
  ${read('food.inc.js').match(/  function foodPin\(.*/)[0]}
  ${read('food-search.inc.js').match(/  const foodToken=.*/)[0]}
  function diningRows(){return catalogue.map(item=>({item,title:foodToken(item.name)}));}
  ${read('food-kakao.inc.js')}
  return {hasKakaoSearch,kakaoFind,kakaoMatch};
`);
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const sample={id:'12345',place_name:'한 그릇',category_group_code:'FD6',category_name:'음식점 > 한식 > 국수',
  x:'126.986',y:'37.561',address_name:'지번',road_address_name:'서울 중구 가상로 1',
  place_url:'http://place.map.kakao.com/12345?source=test',phone:'02-000-0000'};
function boot(catalogue=[]){
  const window={location:{origin:'https://bigeyeko.github.io'},TOUR_SYNC_CONFIG:{kakaoJsKey:'a'.repeat(32)}};
  const scripts=[],queries=[],timers=new Map();
  const document={
    createElement:()=>({setAttribute(k,v){this[k]=v;},remove(){this.removed=true;}}),
    head:{appendChild(s){scripts.push(s);}}
  };
  const api=controls(window,document,(fn,ms)=>{timers.set(fn,ms);return fn;},fn=>timers.delete(fn),catalogue);
  const services={
    Status:{OK:'OK',ZERO_RESULT:'EMPTY',ERROR:'ERROR'},
    Places:class{keywordSearch(term,callback,options){queries.push({term,callback,options});}}
  };
  function load(){
    window.kakao={maps:{load(fn){window.kakao.maps.services=services;fn();}}};
    scripts.at(-1).onload();
  }
  function expire(){
    const [fn]=[...timers].sort((a,b)=>a[1]-b[1])[0];
    fn();
  }
  return {...api,scripts,window,queries,timers,load,expire,services};
}
test('only configured HTTPS origins can load Places and typing nothing never loads it',async()=>{
  const a=boot();
  assert.equal(a.hasKakaoSearch(),true);
  a.window.location.origin='https://www.onyourear.com';
  assert.equal(a.hasKakaoSearch(),false);
  a.window.location.origin='https://bigeyeko.github.io';
  assert.deepEqual(await a.kakaoFind(' '),{ok:true,items:[]});
  for(const origin of ['https://bigeyeko.github.io.example.org','http://bigeyeko.github.io','null','https://example.org']){
    a.window.location.origin=origin;
    assert.equal(a.hasKakaoSearch(),false);
    assert.equal((await a.kakaoFind('식당')).ok,false);
  }
  a.window.location.origin='https://bigeyeko.github.io';
  for(const key of ['',null,'A'.repeat(32),'a'.repeat(31),'a'.repeat(32)+'&other=1']){
    a.window.TOUR_SYNC_CONFIG.kakaoJsKey=key;
    assert.equal(a.hasKakaoSearch(),false);
  }
  delete a.window.TOUR_SYNC_CONFIG;
  assert.equal(a.hasKakaoSearch(),false);
  assert.equal(a.scripts.length,0);
});
test('concurrent searches share a lazy SDK and normalize only domestic dining results',async()=>{
  const a=boot(),one=a.kakaoFind('  식당  '),two=a.kakaoFind('두 번째');
  assert.equal(a.scripts.length,1);
  const script=a.scripts[0],url=new URL(script.src);
  assert.equal(url.origin+url.pathname,'https://dapi.kakao.com/v2/maps/sdk.js');
  assert.equal(url.searchParams.get('libraries'),'services');
  assert.equal(url.searchParams.get('autoload'),'false');
  assert.equal(script['data-runtime-only'],'');
  assert.equal(a.queries.length,0);
  a.load();await tick();
  assert.deepEqual(a.queries.map(q=>q.term),['식당','두 번째']);
  const row=(id,extra={})=>({...sample,id,place_url:'',...extra});
  a.queries[1].callback([],'EMPTY');
  a.queries[0].callback([sample,sample,null,
    row('2',{category_group_code:'CE7',category_name:'음식점 > 카페 > 커피전문점',road_address_name:'',phone:'bad'}),
    row('3',{category_name:'음식점 > 간식 > 제과,베이커리'}),
    row('4',{category_group_code:'AT4'}),row('5',{y:'0'}),row('6',{place_name:'  '}),
    row('7',{place_url:'https://example.org/7'}),row('8',{place_url:'https://place.map.kakao.com/9'}),
    row('not-a-number'),row('10',{x:'NaN'})],'OK');
  const result=await one;
  assert.deepEqual(await two,{ok:true,items:[]});
  assert.equal(result.ok,true);
  assert.deepEqual(result.items.map(r=>r.cuisine),['한식','카페','베이커리']);
  assert.deepEqual(result.items[0],{name:'한 그릇',address:sample.road_address_name,cuisine:'한식',
    lat:37.561,lon:126.986,mapUrl:'https://place.map.kakao.com/12345',phone:sample.phone});
  assert.equal(result.items[1].address,'지번');
  assert.equal(result.items[1].phone,'');
  assert.equal(a.timers.size,0);
});
test('a blocked or stalled SDK can be retried, and a stalled query has its own deadline',async()=>{
  const a=boot();
  const first=a.kakaoFind('a');a.scripts[0].onerror();
  assert.equal((await first).ok,false);
  assert.equal(a.scripts[0].removed,true);
  const retry=a.kakaoFind('a');a.expire();
  assert.equal((await retry).ok,false);
  const third=a.kakaoFind('a');a.load();await tick();
  assert.equal(a.scripts.length,3);
  a.expire();
  const result=await third;
  assert.equal(result.ok,false);
  assert.match(result.error,/카카오맵/);
  a.queries[0].callback([sample],'OK');
  assert.deepEqual(result.items,[]);
  const fourth=a.kakaoFind('a');await tick();
  a.queries[1].callback([],'ERROR');
  assert.equal((await fourth).ok,false);
  assert.equal(a.scripts.length,3);
  assert.equal(a.timers.size,0);
});
test('cancellation before load, during load and after search ignores late replies',async()=>{
  const a=boot(),old=new AbortController(),next=new AbortController();
  assert.equal((await a.kakaoFind('a',AbortSignal.abort())).ok,false);
  assert.equal(a.scripts.length,0);
  const first=a.kakaoFind('a',old.signal),second=a.kakaoFind('b',next.signal);
  old.abort();
  assert.equal((await first).ok,false);
  a.load();await tick();
  assert.deepEqual(a.queries.map(q=>q.term),['b']);
  next.abort();a.queries[0].callback([sample],'OK');
  assert.equal((await second).ok,false);
  assert.equal(a.timers.size,0);
});
test('matching returns only the independent source and rejects partial or ambiguous branches',()=>{
  const item={name:'한 그릇',lat:37.561,lon:126.986,address:sample.road_address_name,mapUrl:'https://place.map.kakao.com/12345'};
  const row=Object.freeze({name:'한그릇',lat:37.5612,lon:126.9861,address:'서울특별시 중구 가상로 1 (가상동)',menu:'국수'});
  const other={name:'한그릇',lat:37.5613,lon:126.9861,address:''};
  const a=boot([row]);
  assert.equal(a.kakaoMatch(item,[other]),row);
  assert.equal(a.kakaoMatch({...item,lat:37.57}),row);
  assert.equal(a.kakaoMatch({...item,name:'한 그릇 2호점'}),null);
  assert.equal(a.kakaoMatch({...item,address:'서울 중구 가상로 10',lat:37.57}),null);
  assert.equal(a.kakaoMatch({...item,address:'서울 중구 가상로 10'}),null);
  assert.equal(boot([row,other]).kakaoMatch(item),null);
  const b=boot();
  assert.equal(b.kakaoMatch(item,[other]),other);
  assert.equal(b.kakaoMatch(item,[other,row]),null);
  assert.equal(b.kakaoMatch(item,[item]),null);
  assert.equal(b.kakaoMatch(item,[{...other,lat:37.56173}]),null);
});
test('match a main store only at its own street number',()=>{
  const item={name:'가상식당 본점',lat:37.560,lon:126.985,address:'서울 중구 가상로 1'};
  const row={name:'가상식당',lat:37.56,lon:126.985,address:'서울특별시 중구 가상로 1 (가상동)'};
  assert.equal(boot([row]).kakaoMatch(item),row);
  assert.equal(boot([row]).kakaoMatch({...item,address:'서울 중구 가상로 2'}),null);
});
test('search, choose and review keep transient details separate and never auto-save',async()=>{
  const stops=JSON.parse(read('data/food-stops.json'));
  const venue=stops.find(r=>r[1]==='성심당');
  const query='대전 빵집', selected=[], callbacks=[],nodes={};
  const $=id=>nodes[id]??={isConnected:true,value:'',replaceChildren(){this.innerHTML='';},querySelector(){return {}}};
  const window={location:{origin:'https://bigeyeko.github.io'},TOUR_SYNC_CONFIG:{kakaoJsKey:'a'.repeat(32)},
    kakao:{maps:{services:{Status:{OK:'OK',ZERO_RESULT:'EMPTY'},Places:class {keywordSearch(q,cb){callbacks.push(cb);}}}}}};
  const fetch=async()=>({ok:true,json:async()=>({features:[]})});
  const start=new Function('window','$','catalogue','selected','fetch',`
    const canSearchNaver=false,DATA=[],state={customIslands:[]},PROVINCES=[],byId=new Map(),uid=()=>'test';
    ${read('app-game.js').match(/  const normal = .*/)[0]}
    ${read('app-game.js').match(/  const h = .*/)[0]}
    ${read('app-game.js').match(/  const plain = .*/)[0]}
    ${read('food-links.inc.js')}
    ${read('food.inc.js').split('  function foodHeader(')[0]}
    ${read('food-kakao.inc.js')}
    ${read('food-search.inc.js').replace('/* @food_catalog */{}','catalogue')}
    function foodEdit(id,draft,hit,source){selected.push({draft,hit,source});}
    function save(){throw Error('No automatic saves');}
    bindRestaurantSearch();
    return {bindRestaurantSearch,restaurantSearchBox,kakaoPreview};
  `);
  const app=start(window,$,{stops:[venue]},selected,fetch);
  assert.match(app.restaurantSearchBox(),/카카오맵 검색/);
  const q=$('#dnNaverQuery'),go=$('#dnNaverSearchBtn'),box=$('#dnNaverResults');
  const begin=async(term,rows)=>{
    q.value=term;q.oninput();
    const pending=go.onclick();await tick();callbacks.shift()(rows,'OK');await pending;
  };
  const click=()=>box.onclick({target:{closest:()=>({dataset:{match:'k0'}})}});
  const noSource={...sample,place_name:'<외부 식당>',road_address_name:'공개 검색용 주소',category_name:'음식점 > 전용업종'};
  await begin(query,[noSource]);
  assert.equal(selected.length,0);assert.match(box.innerHTML,/&lt;외부 식당&gt;/);
  click();
  const {draft,hit}=selected[0];
  assert.equal(draft.name,query);assert.equal(draft.mapUrl,'https://place.map.kakao.com/12345');
  assert.doesNotMatch(JSON.stringify(draft),/외부 식당|공개 검색용 주소|전용업종|02-000-0000|37.561/);
  assert.equal(draft.lat,null);assert.equal(draft.lon,null);
  assert.match(app.kakaoPreview(hit),/공개 검색용 주소/);
  const known={...sample,place_name:'성심당 본점',road_address_name:'대전 중구 대종로480번길 15',x:String(venue[4]),y:String(venue[3])};
  await begin(query,[known]);assert.match(box.innerHTML,/튀김소보로/);
  click();
  const own=selected[1].draft;
  assert.equal(own.name,venue[1]);assert.equal(own.address,venue[2]);assert.equal(own.menu,venue[6]);
  assert.equal(own.lat,venue[3]);assert.equal(own.lon,venue[4]);
  let filled;
  app.bindRestaurantSearch({fill:item=>{filled=item;}});
  await begin(query,[known]);assert.equal(filled,undefined);click();
  assert.equal(filled.name,venue[1]);assert.equal(filled.mapUrl,own.mapUrl);
  q.value='첫 검색';q.oninput();const old=go.onclick();await tick();
  q.value='두 번째';q.oninput();callbacks.shift()([noSource],'OK');await old;
  assert.doesNotMatch(box.innerHTML,/외부 식당/);
});

test('public directory only requests static tiles, resolves the branch, and rejects nearby lookalikes',async()=>{
  const index=JSON.parse(read('data/restaurant-directory.json'));
  assert.equal(index.tiles.reduce((n,t)=>n+t[5],0),index.count);
  const calls=[];
  const publicFetch=async (path,options)=>{
    calls.push(path);
    assert.match(path,/^shops\/\d{6}\/\d+\.bin$/);
    assert.equal(options.credentials,'omit');
    return new Response(readFileSync(new URL('dist/'+path,import.meta.url)));
  };
  const api=new Function('fetch','window',`
    ${read('app-game.js').match(/  const normal = .*/)[0]}
    ${read('food-search.inc.js').match(/  const foodToken=.*/)[0]}
    ${read('food-kakao.inc.js')}
    return {lookupShop,shopMatch};
  `)(publicFetch,{location:{protocol:'https:'}});
  const hit={name:'성심당 대전역점',address:'대전 동구 중앙로 215',lat:36.3345,lon:127.432,phone:'unrelated'};
  const item=await api.lookupShop(hit,index);
  assert.deepEqual(item,{name:hit.name,address:'대전광역시 동구 중앙로 215',lat:36.334418,lon:127.432103,cuisine:'베이커리'});
  assert.ok(calls.length>0&&calls.length<6);
  const before=calls.length;
  assert.equal(await api.lookupShop({...hit,name:'성심당 다른지점'},index),null);
  assert.equal(calls.length,before);
  const row=['성심당','대전역점',item.address,item.lat,item.lon,item.cuisine];
  assert.equal(api.shopMatch({...hit,address:'대전 동구 중앙로 215-1'},[[row]]),null);
  assert.deepEqual(api.shopMatch(hit,[[row],[[...row]]]),item);
  for(const conflict of [[...row.slice(0,5),'카페'],[...row.slice(0,3),item.lat+.0001,item.lon,item.cuisine]]){
    assert.equal(api.shopMatch(hit,[[row],[conflict]]),null);
  }
  const concourse={...hit,lat:item.lat-.003,lon:item.lon+.002};
  assert.equal(api.shopMatch(concourse,[[row]]).name,hit.name);
  assert.equal(api.shopMatch({...concourse,name:row[0]},[[row]]),null);
  assert.equal(api.shopMatch({...concourse,address:'대전 동구 중앙로 216'},[[row]]),null);
  assert.equal(api.shopMatch({...concourse,address:''},[[row]]),null);
  assert.equal(api.shopMatch({...hit,lat:36.4},[[row]]),null);
  const main={name:'리틀사이공 압구정본점',address:'서울 강남구 언주로174길 26',lat:37.528,lon:127.0359};
  const shop=await api.lookupShop(main,index);
  assert.deepEqual(shop,{name:'리틀사이공',address:'서울특별시 강남구 언주로174길 26',
    lat:37.52797,lon:127.035851,cuisine:'베트남식'});
  assert.equal(await api.lookupShop({...main,address:main.address+'-1'},index),null);
});
