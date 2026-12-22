// Isolated regression checks. Loads the real client, codec and save path.
// All HTTP requests and Web Storage calls are in-memory stubs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { webcrypto } from 'node:crypto';
import { inflateSync } from 'node:zlib';

const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const config = JSON.parse(read('sync-config.json'));
const places = JSON.parse(read('data/places.json'));
const source = read('app-game.js');
const startup = source.slice(source.indexOf('(() => {'), source.indexOf('  function metrics()'))
  .replace(/\/\* @include ([\w.-]+\.inc\.js) \*\//g, (_, name) =>
    /^(?:food|cloud-sync|shared-)/.test(name) ? read(name) : '');
const run = new Function('window','document','localStorage','sessionStorage','location',
  'fetch','crypto','setTimeout','clearTimeout','exportJSON',`"use strict";
  function refreshAll() {}
  function populateRegions() {}
  function closeDetail() {}
  function openDialog(html) { document.showFood?.(html); }
  function wicon() { return ''; }
  return ${startup}
    return { get state() { return state; }, get dirty() { return syncDirty; },
      get version() { return syncVersion; }, get settled() { return syncQueue; },
      cloudEnabled, cloudPull, cloudPushNow, save, foodPlace, foodHome, syncDialog, cloudSearchNaver, safe3wayMerge };
  })();
`);

const privateKey = 'uniqnote-island-passport-v1:uniqnote-korea-1';
const syncKey = 'uniqnote-tour-sync-override-v1';
const logo = 'data:image/png;base64,QUJD';
const wish = () => ({wishlist:true,visits:[]});
const visit = (id,memo='') => ({id, stampType:'navy', precision:'day', date:'2020-02-29',
  memo, with:'', song:'', rating:0, lootId:'loot-jeonbuk-hanji', performed:true, createdAt:'2020-02-29T10:00:00.000Z'});
const personal = {schemaVersion:1, passportId:'uniqnote-korea-1', owner:'개인 여권',
  records:{[places[0].id]:wish()}, customIslands:[], stampAssets:{navy:logo}};
function memory(entries={}) {
  const map = new Map(Object.entries(entries));
  return {getItem:k=>map.get(k)??null, setItem:(k,v)=>map.set(k,String(v)),
    removeItem:k=>map.delete(k), key:i=>[...map.keys()][i], get length(){return map.size;}};
}
function server() {
  const shared = {owner:'공동 여권', records:{p1:{wishlist:false,visits:[visit('stamp-1','첫날')]}}, customIslands:[]};
  const reply = (body,status=200) => ({ok:status===200, status, json:async()=>structuredClone(body)});
  return {
    requests:[], rev:7, shared,
    async fetch(url, options) {
      assert.ok(url.startsWith(config.apiBase+'/'));
      const parsed = new URL(url);
      this.requests.push({url, options});
      if (this.offline) throw Error('offline');
      if (parsed.pathname.endsWith('/naverLocal')) {
        return reply({ok:true, items:[{name:parsed.searchParams.get('query')}]});
      }
      assert.equal(parsed.pathname,'/_functions/tourState');
      if (options.method !== 'POST') {
        if (this.pauseRead) await this.pauseRead;
        const version = Number(parsed.searchParams.get('version'));
        return reply(version===this.rev ? {key:'same', version} :
          {key:'ok', version:this.rev, state:this.shared});
      }
      const {state, version, compressedState} = JSON.parse(options.body);
      if (this.beforePost) { const fn=this.beforePost; this.beforePost=null; fn(); }
      if (this.reject) { const key=this.reject; this.reject=''; return reply({key}, 429); }
      if (version !== this.rev) return reply({key:'race', version:this.rev, state:this.shared}, 409);
      this.shared = compressedState ? JSON.parse(inflateSync(Buffer.from(compressedState,'base64'))) : state;
      return reply({key:'saved', version:++this.rev});
    }
  };
}
function boot(host, {local=memory(), session=memory(), protocol='https:', snapshot={}, settings={...config,sharedPassport:true,naverSearch:true}}={}) {
  const ui = {'#saveStatus':{classList:{toggle(){},add(){}}}, '#toast':{classList:{add(){},remove(){}}},
    '#initial-state':{textContent:JSON.stringify(snapshot)},'#appDialog':{open:false}};
  const events = {}, backups=[];
  const listen = (event,callback)=>events[event]=callback;
  const win = {TOUR_SYNC_CONFIG:settings, ISLAND_DATA:places,
    addEventListener:listen, setInterval:cb=>events.poll=cb};
  const doc = {querySelector:k=>ui[k], querySelectorAll:()=>[], addEventListener:listen};
  // Drive automatic pushes explicitly. Backoff resolves immediately.
  const timeout = (fn,ms)=>{if (ms===1100 || ms===1000) queueMicrotask(fn); else events[ms]=fn; return ms;};
  const location = {protocol,reload(){events.reloaded=true;}};
  const api = run(win,doc,local,session,location,host.fetch.bind(host),webcrypto,
    timeout, ms=>delete events[ms], ()=>backups.push(structuredClone(api.state)));
  return Object.assign(api, {local,session,ui,events,backups,doc});
}

test('standalone Pages mode keeps records across reloads with no Wix or Naver calls',async()=>{
  const host=server(), local=memory({[privateKey]:JSON.stringify(personal)});
  const settings={...config,sharedPassport:false,naverSearch:false};
  const app=boot(host,{local,settings});
  assert.equal(app.cloudEnabled(),false);
  assert.equal(app.state.owner,personal.owner);
  assert.equal(app.events.poll,undefined);
  assert.equal(app.events.pagehide,undefined);
  assert.equal((await app.cloudSearchNaver('국수')).ok,false);
  const restaurant=app.foodPlace({name:'테스트 국수',region:'서울'});
  app.state.customIslands.push(restaurant);
  app.save();
  const again=boot(host,{local,settings});
  assert.equal(again.state.customIslands[0].name,restaurant.name);
  assert.deepEqual(again.state.records[places[0].id],wish());
  assert.equal(host.requests.length,0);
});

test('private data never crosses the network, even if a new edit precedes the initial read',async()=>{
  const host=server(), raw=JSON.stringify(personal);
  const app=boot(host,{local:memory({[privateKey]:raw})});
  let release;
  host.pauseRead=new Promise(resolve=>{release=resolve;});
  const loading=app.cloudPull(true);
  await Promise.resolve();
  assert.equal(app.cloudEnabled(),true);
  assert.equal(app.state.owner,'유니크노트');
  assert.equal(app.state.stampAssets.navy,logo);
  app.state.records[places[2].id]=wish();
  app.save();
  release();
  assert.equal((await loading).ok,true);
  assert.match(host.requests[0].url,/tourState\?version=-1$/);
  assert.equal(host.shared.records.p0,undefined);
  assert.deepEqual(host.shared.records.p2,wish());
  assert.equal(host.shared.records.p1.visits[0].stampType,'navy');
  assert.equal(host.shared.owner,'공동 여권');
  assert.equal(host.shared.stampAssets,undefined);
  assert.ok(!JSON.stringify(host.requests).includes(logo));
  assert.equal(app.local.getItem(privateKey),raw);
  assert.equal(app.dirty,false);
  app.state.stampAssets.navy='';
  app.save();
  assert.equal(app.dirty,false);
  assert.equal(boot(host,{local:app.local}).state.stampAssets.navy,'');
});

test('file, embedded backup and explicit device mode keep the existing storage key',async()=>{
  const host=server();
  for(const options of [{protocol:'file:'},{snapshot:personal},{local:memory({[syncKey]:JSON.stringify({apiBase:''})})}]) {
    const app=boot(host,options);
    assert.equal(app.cloudEnabled(),false);
    app.state.owner='기기';
    app.save();
    assert.equal(JSON.parse(app.local.getItem(privateKey)).owner,'기기');
    assert.equal((await app.cloudPushNow()).unconfigured,true);
  }
  assert.equal(host.requests.length,0);
});

test('restaurant, stamp and independent concurrent edits round-trip through a 409 and a poll',async()=>{
  const host=server(), a=boot(host), b=boot(host);
  await Promise.all([a.cloudPull(),b.cloudPull()]);
  const place=a.foodPlace({name:'식당',region:'서울',menu:'곰탕',mapUrl:'https://naver.me/Test123'});
  a.state.customIslands.push(place);
  a.state.records[place.id]={wishlist:false,visits:[visit('stamp-2')]};
  a.save();
  await a.events[550]();
  b.state.records[places[1].id].visits[0].song='겨울';
  b.save();
  assert.equal((await b.cloudPushNow()).ok,true);
  assert.equal(b.version,9);
  assert.equal(b.state.customIslands[0].menu,'곰탕');
  assert.equal(b.state.records[place.id].visits[0].lootId,'loot-jeonbuk-hanji');
  assert.equal(host.shared.customIslands[0].lat,null);
  a.events.poll();
  await a.settled;
  assert.equal(a.state.records[places[1].id].visits[0].song,'겨울');
  await a.cloudPull();
  assert.match(host.requests.at(-1).url,/version=9$/);
  const search=await a.cloudSearchNaver('전주 & 국수');
  assert.equal(search.items[0].name,'전주 & 국수');
});

test('restaurant cuisine, signature menu and individual meals merge independently',()=>{
  const {foodPlace,safe3wayMerge}=boot(server());
  const food=foodPlace({name:'식당',region:'서울',menu:'곰탕'});
  const base={owner:'공동 여권',customIslands:[food],records:{
    [food.id]:{wishlist:false,visits:[visit('day1'),visit('day2')]}
  }};
  const local=structuredClone(base), remote=structuredClone(base);
  const orders=s=>s.records[food.id].visits;
  local.customIslands[0].cuisine='한식';
  remote.customIslands[0].menu='갈비탕';
  orders(local)[0].eatenMenu='곰탕과 수육';
  orders(remote)[0].memo='다음에도 또';
  orders(remote)[1].eatenMenu='갈비탕';
  const merged=safe3wayMerge(base,local,remote);
  assert.equal(merged.customIslands[0].cuisine,'한식');
  assert.equal(merged.customIslands[0].menu,'갈비탕');
  assert.equal(orders(merged)[0].memo,'다음에도 또');
  assert.deepEqual(orders(merged).map(v=>v.eatenMenu),['곰탕과 수육','갈비탕']);
  const cleared=structuredClone(merged);
  delete cleared.customIslands[0].cuisine;
  delete orders(cleared)[0].eatenMenu;
  assert.deepEqual(safe3wayMerge(merged,merged,cleared),cleared);
  for(const field of ['cuisine','menu','eatenMenu']){
    const left=structuredClone(merged), right=structuredClone(merged);
    const target=s=>field==='eatenMenu'?orders(s)[0]:s.customIslands[0];
    target(left)[field]='첫 편집';target(right)[field]='두 번째 편집';
    assert.throws(()=>safe3wayMerge(merged,left,right),{code:'CONFLICT'});
  }
});

test('food lists survive a draft reload and simultaneous membership changes',async()=>{
  const host=server(), a=boot(host);
  await a.cloudPull();
  const foods=['서울','경기','인천'].map(region=>a.foodPlace({name:'식당 '+region,region}));
  const [x,y,z]=foods.map(p=>p.id);
  a.state.customIslands.push(...foods);
  a.state.foodLists=[{id:'list-one',name:'공연',placeIds:[x]},{id:'list-two',name:'추천',placeIds:[x]}];
  a.save();
  const restored=boot(host,a);
  assert.deepEqual(restored.state.foodLists,a.state.foodLists);
  assert.ok((await restored.cloudPushNow()).ok);
  assert.deepEqual(host.shared.foodLists,a.state.foodLists);
  const b=boot(host);
  await b.cloudPull();
  restored.state.foodLists[0].name='겨울 공연';
  restored.state.foodLists[0].placeIds=[y];
  restored.save();
  b.state.foodLists[0].placeIds.push(z);
  b.save();
  assert.ok((await restored.cloudPushNow()).ok);
  assert.ok((await b.cloudPushNow()).ok);
  assert.equal(host.shared.foodLists[0].name,'겨울 공연');
  assert.deepEqual(new Set(host.shared.foodLists[0].placeIds),new Set([y,z]));
  assert.deepEqual(host.shared.foodLists[1].placeIds,[x]);
  await restored.cloudPull();
  assert.deepEqual(restored.state.foodLists,host.shared.foodLists);
  restored.state.foodLists.splice(0,1);
  restored.save();
  assert.ok((await restored.cloudPushNow()).ok);
  assert.equal(host.shared.foodLists.length,1);
  assert.equal(host.shared.customIslands.length,3);
});

test('concurrent list renames, conflicting deletes and dangling memberships preserve both drafts',()=>{
  const {foodPlace,safe3wayMerge}=boot(server());
  const food=foodPlace({name:'식당',region:'서울'});
  const base={owner:'여권',records:{},customIslands:[food],foodLists:[{id:'list-a',name:'후보',placeIds:[]}]};
  const local=structuredClone(base), remote=structuredClone(base);
  local.foodLists[0].name='오후';
  remote.foodLists[0].name='저녁';
  const conflict=()=>assert.throws(()=>safe3wayMerge(base,local,remote),{code:'CONFLICT'});
  conflict();
  delete local.foodLists;
  conflict();
  local.foodLists=structuredClone(base.foodLists);
  local.customIslands=[];
  remote.foodLists[0].placeIds.push(food.id);
  conflict();
  assert.deepEqual(safe3wayMerge(base,base,{...base,foodLists:[]}),
    {owner:base.owner,customIslands:[food],records:{}});
});

test('same-field conflicts preserve both versions and an explicit backup can resolve them',async()=>{
  const host=server(), app=boot(host);
  await app.cloudPull();
  app.state.records[places[1].id].visits[0].memo='기기 편집';
  app.save();
  host.shared.records.p1.visits[0].memo='서버 편집';
  host.rev++;
  const conflict=await app.cloudPushNow();
  assert.equal(conflict.ok,false);
  assert.match(conflict.error,/같은 기록/);
  assert.equal(host.shared.records.p1.visits[0].memo,'서버 편집');
  const restored=boot(host,{local:app.local,session:app.session});
  assert.equal(restored.state.records[places[1].id].visits[0].memo,'기기 편집');
  assert.equal((await restored.cloudPull(true)).ok,false);
  assert.equal((await restored.cloudPull(false,true)).ok,true);
  assert.equal(restored.backups[0].records[places[1].id].visits[0].memo,'기기 편집');
  assert.equal(restored.state.records[places[1].id].visits[0].memo,'서버 편집');
  assert.equal(restored.dirty,false);
});

test('network failure, tab refresh, HTTP busy and a new edit during save are recoverable',async()=>{
  const host=server(), app=boot(host);
  await app.cloudPull();
  host.offline=true;
  app.state.owner='첫 편집';
  app.save();
  assert.equal((await app.cloudPushNow()).ok,false);
  const restored=boot(host,app);
  assert.equal(restored.state.owner,'첫 편집');
  assert.equal(restored.dirty,true);
  host.offline=false;
  host.reject='busy';
  host.beforePost=()=>{restored.state.records[places[2].id]=wish();restored.save();};
  restored.events.online();
  await restored.settled;
  assert.equal(host.shared.owner,'첫 편집');
  assert.deepEqual(host.shared.records.p2,wish());
  assert.equal(restored.dirty,false);
  host.beforePost=()=>{restored.state.owner='두 번째 편집';restored.save();};
  restored.state.owner='하나';
  restored.save();
  await restored.cloudPushNow();
  assert.equal(host.shared.owner,'두 번째 편집');
});

test('HTTP errors do not drop pending changes or enable a stale reset',async()=>{
  for(const key of ['bulk','invalid','size','retry']) {
    const host=server(), app=boot(host);
    await app.cloudPull();
    app.state.owner='보류';
    app.save();
    host.reject=key;
    assert.equal((await app.cloudPushNow()).ok,false);
    assert.equal(app.dirty,true);
    assert.equal(app.version,7);
    assert.equal(host.shared.owner,'공동 여권');
  }
});

test('large UTF-8 requests use deflate and never include the device stamp image',async()=>{
  const host=server(), app=boot(host);
  await app.cloudPull();
  app.state.stampAssets.navy=logo;
  app.state.records[places[2].id]={wishlist:true,visits:Array.from({length:90},(_,i)=>visit('id-'+i,'가'.repeat(2000)))};
  app.save();
  assert.equal((await app.cloudPushNow()).ok,true);
  const payload=JSON.parse(host.requests.at(-1).options.body);
  assert.ok(payload.compressedState);
  assert.equal(host.shared.records.p2.visits.length,90);
  assert.equal(host.shared.stampAssets,undefined);
});

test('switching to device mode while offline keeps the outbox and restores the original passport',async()=>{
  const host=server(), raw=JSON.stringify(personal);
  const app=boot(host,{local:memory({[privateKey]:raw})});
  await app.cloudPull();
  host.offline=true;
  app.state.owner='미전송';
  app.save();
  await app.cloudPushNow();
  const dialog = client=>{
    for(const id of ['syncAuto','syncTestBtn','syncMode','syncPushBtn','syncPullBtn','syncStatusText','syncResetBtn']) {
      client.ui['#'+id]={};
    }
    client.syncDialog();
    client.ui['#syncMode'].onclick();
    assert.ok(client.events.reloaded);
  };
  dialog(app);
  const local=boot(host,app);
  assert.equal(local.cloudEnabled(),false);
  assert.equal(local.state.owner,personal.owner);
  assert.equal(local.local.getItem(privateKey),raw);
  dialog(local);
  const restored=boot(host,local);
  assert.equal(restored.cloudEnabled(),true);
  assert.equal(restored.state.owner,'미전송');
  assert.equal(restored.dirty,true);
  host.offline=false;
  await restored.cloudPull();
  assert.equal(host.shared.owner,'미전송');
  assert.equal(restored.local.getItem(privateKey),raw);
});

test('manual save preference defers writes, and an untrusted endpoint cannot receive records',async()=>{
  const host=server();
  const local=memory({[syncKey]:JSON.stringify({apiBase:config.apiBase,autoSync:false})});
  const app=boot(host,{local});
  await app.cloudPull();
  app.state.owner='수동 저장';
  app.save();
  assert.equal(app.events[550],undefined);
  app.events.pagehide();
  app.events.poll();
  await app.settled;
  assert.equal(host.shared.owner,'공동 여권');
  await app.cloudPushNow();
  assert.equal(host.shared.owner,'수동 저장');
  local.setItem(syncKey,JSON.stringify({apiBase:'https://invalid.example/_functions'}));
  const denied=boot(host,{local});
  assert.equal(denied.cloudEnabled(),false);
  assert.equal((await denied.cloudPushNow()).unconfigured,true);
});

test('visibility and pagehide flush one small shared save without sending the private passport',async()=>{
  for(const hide of ['visibilitychange','pagehide']){
    const host=server(),raw=JSON.stringify(personal);
    const app=boot(host,{local:memory({[privateKey]:raw})});
    await app.cloudPull();
    app.state.owner='저장 직후 이동';
    app.save();
    assert.ok(app.events[550]);
    app.doc.hidden=true;
    app.events[hide]();
    app.events.pagehide();
    await app.settled;
    assert.equal(app.events[550],undefined);
    assert.equal(host.shared.owner,'저장 직후 이동');
    assert.equal(app.dirty,false);
    const posts=host.requests.filter(r=>r.options.method==='POST');
    assert.equal(posts.length,1);
    assert.equal(posts[0].options.keepalive,true);
    assert.equal(host.shared.records.p0,undefined);
    assert.ok(!posts[0].options.body.includes(logo));
    assert.equal(app.local.getItem(privateKey),raw);
  }
});

test('oversized pagehide writes retain the outbox on failure for retry after refresh',async()=>{
  const host=server(),app=boot(host);
  await app.cloudPull();
  app.state.records[places[2].id]={wishlist:false,visits:Array.from({length:12},(_,i)=>visit('close-'+i,'가'.repeat(2000)))};
  app.save();
  host.offline=true;
  app.events.pagehide();
  await app.settled;
  const sent=host.requests.at(-1).options;
  assert.ok(Buffer.byteLength(sent.body)>65536);
  assert.equal(sent.keepalive,false);
  assert.equal(app.dirty,true);
  const restored=boot(host,app);
  host.offline=false;
  assert.equal((await restored.cloudPull()).ok,true);
  assert.equal(host.shared.records.p2.visits.length,12);
});

test('a second device on the empty diary sees the first shared list and restaurant without reopening',async()=>{
  const host=server(),app=boot(host);
  await app.cloudPull();
  const {ui}=app;
  app.doc.showFood=html=>{
    ui['#appDialog'].open=true;
    delete ui['#dnEmptyHome'];
    for(const [,id] of html.matchAll(/ id="([^"]+)"/g)){
      ui['#'+id]={value:id==='dnFilter'?'all':'',addEventListener(){},querySelector(){return null;}};
    }
    ui.html=html;
  };
  app.foodHome();
  assert.ok(ui['#dnEmptyHome']);
  host.shared.foodLists=[{id:'list-first',name:'다음 공연',placeIds:[]}];
  host.rev++;
  app.events.poll();await app.settled;
  assert.match(ui.html,/다음 공연/);
  const food=app.foodPlace({name:'처음 찾은 식당',region:'경기'});
  host.shared.customIslands.push(food);
  host.shared.foodLists[0].placeIds.push(food.id);
  host.rev++;
  app.events.poll();await app.settled;
  assert.match(ui['#dnCards'].innerHTML,/처음 찾은 식당/);
  assert.match(ui['#dnCards'].innerHTML,/다음 공연/);
});

test('polling leaves a live Naver query and its results alone',async()=>{
  const host=server(), app=boot(host);
  await app.cloudPull();
  app.ui['#appDialog'].open=true;
  app.ui['#dnCards']={};
  app.ui['#dnNaverQuery']={value:'전주 한식'};
  const n=host.requests.length;
  app.events.poll();
  await app.settled;
  assert.equal(host.requests.length,n);
  host.rev++;
  host.shared.owner='반영';
  assert.equal((await app.cloudPull()).ok,true);
  assert.equal(app.state.owner,'반영');
  assert.equal(app.ui['#dnNaverQuery'].value,'전주 한식');
});
