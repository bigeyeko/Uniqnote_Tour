// Exercise production visit submission without mounting the stage or touching a real passport.
import assert from 'node:assert/strict';
import {resolveObjectURL} from 'node:buffer';
import {readFileSync} from 'node:fs';
import {webcrypto} from 'node:crypto';
import test from 'node:test';

const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const places=JSON.parse(read('data/places.json'));
const src=read('app-game.js');
const slice=(start,end)=>src.slice(src.indexOf('  function '+start+'('),src.indexOf('  function '+end+'('));
const setup=src.slice(src.indexOf('(() => {'),src.indexOf('  function metrics()')).replace(
  /\/\* @include ([\w.-]+\.inc\.js) \*\//g,(_,f)=>/^(?:food|shared-)/.test(f)?read(f):'');
const load=new Function('window','document','crypto','localStorage','FormData',`
  "use strict";
  return ${setup}
    ${slice('lootOptions','setupLootControls')}
    ${slice('stampChoices','refreshStampPreviews')}
    ${slice('visitForm','celebrate')}
    ${slice('filterPassport','renderCollections')}
    function wicon(){return "";}
    function openDialog(html){document.dialog=html;}
    function closeDialog(){document.dialog='';}
    function cloudEnabled(){return !!document.cloud;}
    function refreshAll(){}
    function refreshStampPreviews(){}
    function openStageForPlace(){throw Error('unexpected stage');}
    function enhanceAlbum(){}
    function toast(message){document.message=message;}
    function foodHome(...args){document.returned=args;}
    return {state,visitForm,stats,badges,stampSpec,mealVisits,inventory,foodPlace,foodVisitRows,rebuild,
      sanitizeState,encodeShared,decodeShared,safe3wayMerge,renderPassport,filterPassport};
  })();`);
function boot(snapshot=null,assets=null){
  const nodes=new Map();
  const doc={dialog:'',fromBook:false,querySelector(selector){
    if(selector==='#foodBook')return this.fromBook?{}:null;
    if(selector==='#appDialog')return {open:this.fromBook&&!this.bookClosed};
    if(!nodes.has(selector))nodes.set(selector,{addEventListener(type,fn){this[type]=fn;}});
    return nodes.get(selector);
  },querySelectorAll(){return [];}};
  const win={URL,ISLAND_DATA:places,GAME_ASSETS:assets||{foodStamp:'dining',uniqnoteStamp:'piano',navyStamp:'navy'},
    UniqnoteStage:{play(){assert.fail('a meal must not play a performance');}}};
  const local={getItem:()=>snapshot,setItem(key,value){this.key=key;this.json=value;}};
  const app=load(win,doc,webcrypto,local,class Form{constructor(data){return new Map(Object.entries(data));}});
  function submit(fields={},imprint='meal'){
    doc.querySelector('#visitForm').submit({target:{precision:'unknown',...fields},submitter:{value:imprint},preventDefault(){}});
  }
  return {app,doc,local,submit};
}
function addFood(app){
  const p=app.foodPlace({name:'저녁 식탁',region:'서울',menu:'비빔밥'});
  app.state.customIslands.push(p);app.rebuild();return p;
}
const shared=s=>({owner:s.owner,customIslands:s.customIslands,records:{...s.records}});
test('the three stamp URLs preserve the supplied PNGs byte for byte and are cached',async()=>{
  const assets={};
  const {app}=boot(null,assets);
  for(const [stampType,key,file] of [['uniqnote','uniqnoteStamp','Uniqnote_Stamp'],['navy','navyStamp','Navy_Stamp'],['meal','foodStamp','uniqtaste']]){
    const bytes=readFileSync(new URL('art/'+file+'.png',import.meta.url));
    assets[key]='data:image/png;base64,'+bytes.toString('base64');
    const {logo}=app.stampSpec({stampType});
    const img=resolveObjectURL(logo);
    assert.equal(img.type,'image/png');
    assert.deepEqual(Buffer.from(await img.arrayBuffer()),bytes);
    assert.equal(app.stampSpec({stampType}).logo,logo);
    URL.revokeObjectURL(logo);
  }
});
test('restaurant visits use the food stamp, no performance, no souvenir, independent order history',()=>{
  const {app,doc,local,submit}=boot(),r=addFood(app);
  doc.fromBook=true;
  app.visitForm(r.id);
  assert.match(doc.dialog,/식당 도장 찍기/);
  assert.doesNotMatch(doc.dialog,/도장 찍고 공연|유니크노트 도장 찍기|해군홍보단 도장 찍기|그날의 노래/);
  submit({eatenMenu:'비빔밥',memo:'따뜻한 밥',rating:5,with:'친구',precision:'day',date:'2020-03-03'});
  assert.equal(doc.returned[0],true);
  assert.equal(app.stats().tour.count,0);
  const first=app.mealVisits(r.id)[0];
  assert.ok(first.id.startsWith('meal-'));
  assert.equal(first.stampType,'meal');
  assert.equal(first.performed,false);
  assert.equal(first.lootId,'');
  assert.equal(first.rating,5);
  assert.equal(first.with,'친구');
  assert.equal(first.date,'2020-03-03');
  assert.equal(app.stampSpec(first).logo,'dining');
  doc.bookClosed=true;
  doc.returned=null;
  app.visitForm(r.id);submit({eatenMenu:'솥밥'});
  assert.equal(doc.returned,null);
  app.visitForm(r.id,first.id);
  assert.match(doc.dialog,/기억 저장/);
  assert.equal(doc.dialog.match(/name="stampType"/g).length,3);
  assert.match(doc.dialog,/value="meal" checked/);
  submit({eatenMenu:'돌솥비빔밥'},'');
  assert.equal(app.mealVisits(r.id)[0].id,first.id);
  assert.equal(app.inventory().length,0);
  assert.equal(app.stats().restaurants.length,1);
  assert.equal(app.stats().meals.length,2);
  assert.equal(app.stats().shows.length,0);
  assert.ok(app.badges().every(b=>b.n===0));
  assert.equal(local.key,'uniqnote-island-passport-v1:uniqnote-korea-1');
  const restored=boot(local.json).app;
  assert.deepEqual(restored.mealVisits(r.id).map(v=>v.eatenMenu),['돌솥비빔밥','솥밥']);
  assert.deepEqual(app.decodeShared(app.encodeShared(app.state)),shared(app.state));
  assert.deepEqual(restored.mealVisits(r.id),app.mealVisits(r.id));
});
test('diary edits target the selected visit, including same-day and undated rows',()=>{
  const {app}=boot();
  const rows=['','2024-03-12','2024-03-12'].map((date,n)=>({
    date,precision:date?'day':'unknown',createdAt:'2024-03-1'+n+'T00:00:00.000Z',
    eatenMenu:'<메뉴> & '+n,id:'meal-'+n
  }));
  const html=app.foodVisitRows(rows);
  assert.deepEqual([...html.matchAll(/data-edit-visit="([^"]+)"/g)].map(m=>m[1]),['meal-2','meal-1','meal-0']);
  assert.match(html,/날짜 미상/);
  assert.match(html,/&lt;메뉴&gt; &amp; 1/);
  assert.deepEqual(rows.map(v=>v.id),['meal-0','meal-1','meal-2']);
});
test('mixed history keeps old performances, the chosen logo, venue rewards and album filters',()=>{
  const {app,doc,submit}=boot(),r=addFood(app);
  app.visitForm(r.id);submit({eatenMenu:'오늘의 국수'});
  const past={...app.mealVisits(r.id)[0],id:'old-navy',stampType:'navy',performed:true,lootId:'existing-card',eatenMenu:'지난 식사'};
  app.state.records[r.id].visits.push(past);
  app.visitForm(r.id,past.id);
  assert.match(doc.dialog,/value="navy" checked/);
  assert.match(doc.dialog,/name="stampType" value="meal"/);
  submit({stampType:'navy',eatenMenu:'옛 기록',memo:'다시 가고 싶은 곳'},'');
  assert.equal(app.stats().shows.length,1);
  assert.equal(app.stats().tour.count,1);
  assert.equal(app.stats().tour.repeats,0);
  assert.equal(app.inventory()[0].id,'existing-card');
  assert.equal(app.stats().meals.length,1);
  assert.equal(app.stampSpec(past).logo,'navy');
  app.state.stampAssets.navy='custom';
  assert.equal(app.stampSpec(past).logo,'custom');
  app.filterPassport({dataset:{kind:'meal'}});
  const grid=doc.querySelector('#passportGrid');
  assert.match(grid.innerHTML,/오늘의 국수/);
  assert.doesNotMatch(grid.innerHTML,/NAVY PERFORMANCE/);
  app.filterPassport({dataset:{kind:'show'}});
  assert.match(grid.innerHTML,/NAVY PERFORMANCE/);
  assert.doesNotMatch(grid.innerHTML,/FOOD TOUR/);
  app.visitForm(places[0].id);
  assert.match(doc.dialog,/유니크노트 도장 찍기/);
  assert.match(doc.dialog,/해군홍보단 도장 찍기/);
  assert.doesNotMatch(doc.dialog,/식당 도장 찍기/);
  assert.equal(app.stampSpec({stampType:'uniqnote'}).logo,'piano');
});
test('editing a legacy restaurant stamp keeps all fields, rewards and original ID both ways',()=>{
  const {app,doc,submit,local}=boot(),r=addFood(app);
  const old={id:'first-gig',stampType:'navy',date:'2019-11-11',precision:'day',createdAt:'2020-05-03T00:00:00.000Z',
    memo:'기억\n둘째 줄',with:'동행',song:'첫 곡',eatenMenu:'아침 세트',rating:4,performed:true,lootId:'memory-note'};
  app.state.records[r.id]={wishlist:false,visits:[old]};
  const base=structuredClone(shared(app.state));
  app.visitForm(r.id,old.id);
  assert.equal(doc.dialog.match(/name="stampType"/g).length,3);
  for(const src of ['dining','piano','navy'])assert.ok(doc.dialog.includes('src="'+src+'"'));
  submit({stampType:'meal',precision:old.precision,date:old.date},'');
  const changed={...old,stampType:'meal'};
  assert.deepEqual(app.mealVisits(r.id),[changed]);
  assert.equal(app.stats().shows.length,0);
  assert.equal(app.inventory()[0].id,old.lootId);
  assert.deepEqual(boot(local.json).app.mealVisits(r.id),[changed]);
  const packet=app.encodeShared(app.state);
  assert.equal(packet.records[r.id].visits[0].lootId,old.lootId);
  assert.deepEqual(app.decodeShared(packet).records[r.id].visits,[changed]);
  const other=structuredClone(base);
  other.records[r.id].visits[0].memo='다른 기기에서 추가';
  assert.deepEqual(app.safe3wayMerge(base,shared(app.state),other).records[r.id].visits,[{...changed,memo:'다른 기기에서 추가'}]);
  other.records[r.id].visits[0].stampType='uniqnote';
  assert.throws(()=>app.safe3wayMerge(base,shared(app.state),other),{code:'CONFLICT'});
  const collision=structuredClone(packet);
  collision.records[r.id].visits.push(old);
  assert.throws(()=>app.decodeShared(collision));
  app.visitForm(r.id,old.id);
  assert.match(doc.dialog,/value="meal" checked/);
  assert.match(doc.dialog,/name="song"[^>]*value="첫 곡"/);
  submit({stampType:'navy',precision:old.precision,date:old.date},'');
  assert.deepEqual(app.state.records[r.id].visits,[old]);
  assert.deepEqual(app.encodeShared(app.state).records[r.id].visits,[old]);
  app.state.records[places[0].id]={wishlist:false,visits:[old]};
  app.visitForm(places[0].id,old.id);
  assert.equal(doc.dialog.match(/name="stampType"/g).length,2);
  assert.doesNotMatch(doc.dialog,/value="meal"/);
});
test('switching meal-origin stamps awards nothing and never rewrites the backup ID',()=>{
  const {app,submit}=boot(),r=addFood(app);
  app.visitForm(r.id);submit({eatenMenu:'국수'});
  const first=app.mealVisits(r.id)[0];
  for(const stampType of ['uniqnote','navy','meal']){
    app.visitForm(r.id,first.id);submit({stampType},'');
    const expected={...first,stampType};
    assert.deepEqual(app.state.records[r.id].visits,[expected]);
    assert.deepEqual(app.decodeShared(app.encodeShared(app.state)).records[r.id].visits,[expected]);
    assert.equal(app.inventory().length,0);
  }
});
test('backups and drafts from older clients restore reclassified stamps before merging by ID',()=>{
  const {app}=boot(),r=addFood(app);
  const meal={id:'old-stage',stampType:'meal',date:'2019-09-21',precision:'day',createdAt:'2019-09-21T12:00:00.000Z',
    memo:'처음',with:'친구',song:'노래',eatenMenu:'면',rating:5,performed:true,lootId:'memory-note'};
  const show={...meal,id:'meal-original',stampType:'uniqnote',performed:false,lootId:''};
  const entries=s=>s.records[r.id].visits;
  app.state.records[r.id]={wishlist:false,visits:[meal,show]};
  const older=structuredClone(app.state);
  older.records[r.id].visits=[
    {...meal,id:'meal-v2-m-old-stage',stampType:'uniqnote'},
    {...show,id:'tour-v2-s-meal-original'}
  ];
  const snapshot=JSON.stringify(older);
  const base=app.sanitizeState(older);
  assert.deepEqual(entries(base),[meal,show]);
  assert.equal(JSON.stringify(older),snapshot);
  assert.deepEqual(entries(boot(snapshot).app.state),[meal,show]);
  assert.deepEqual(entries(app.sanitizeState(base)),[meal,show]);
  assert.deepEqual(entries(app.decodeShared(app.encodeShared(base))),[meal,show]);
  const draft=structuredClone(older),latest=structuredClone(app.state);
  entries(draft)[0].memo='구버전 기기에서 수정';
  entries(draft)[1].rating=4;
  entries(latest)[0].stampType='navy';
  entries(latest)[1].stampType='meal';
  const merged=app.safe3wayMerge(shared(base),shared(app.sanitizeState(draft)),shared(latest));
  assert.deepEqual(entries(merged),[{...meal,stampType:'navy',memo:'구버전 기기에서 수정'},{...show,stampType:'meal',rating:4}]);
  assert.deepEqual(entries(app.decodeShared(app.encodeShared(merged))),entries(merged));
  const duplicate=structuredClone(older);
  entries(duplicate).push(meal);
  assert.throws(()=>app.sanitizeState(duplicate),/중복/);
  entries(older)[0].stampType='navy';
  assert.deepEqual(entries(app.sanitizeState(older))[0],{...meal,stampType:'navy'});
  older.records[places[0].id]={wishlist:false,visits:[entries(older)[0]]};
  assert.equal(app.sanitizeState(older).records[places[0].id].visits[0].id,'meal-v2-m-old-stage');
});
test('an oversized legacy ID is rejected before changing the stored visit',()=>{
  const {app,doc,submit}=boot(),r=addFood(app);
  const old={id:'v'.repeat(100),stampType:'uniqnote',precision:'unknown',date:'',performed:false,
    lootId:'',rating:0,memo:'옛 기록',song:'',with:'',createdAt:'2024-01-01T00:00:00.000Z'};
  app.state.records[r.id]={wishlist:false,visits:[old]};
  doc.cloud=true;
  app.visitForm(r.id,old.id);submit({stampType:'meal'},'');
  assert.match(doc.querySelector('#formError').textContent,/ID/);
  assert.deepEqual(app.state.records[r.id].visits,[old]);
});
test('meal edits merge safely and cannot be imported as a stage reward or moved off a restaurant',()=>{
  const {app,submit}=boot(),r=addFood(app);
  app.visitForm(r.id);submit({eatenMenu:'수제비'});
  const base=shared(app.state),left=structuredClone(base),right=structuredClone(base);
  assert.throws(()=>app.encodeShared({...base,records:[]}));
  assert.throws(()=>app.encodeShared({...base,records:null}));
  left.records[r.id].visits[0].eatenMenu='들깨 수제비';
  right.records[r.id].visits[0].memo='바닷가';
  const merged=app.safe3wayMerge(base,left,right).records[r.id].visits[0];
  assert.equal(merged.eatenMenu,'들깨 수제비');
  assert.equal(merged.memo,'바닷가');
  assert.equal(merged.stampType,'meal');
  const bad=structuredClone(app.state);
  bad.records[r.id].visits[0].lootId='special';
  assert.throws(()=>app.sanitizeState(bad));
  assert.throws(()=>app.encodeShared(bad));
  const misplaced=structuredClone(app.state);
  misplaced.records[places[0].id]=misplaced.records[r.id];
  assert.throws(()=>app.sanitizeState(misplaced));
  assert.throws(()=>app.encodeShared(misplaced));
});
test('navy itineraries sort by date and stay out of show counts, titles and loot',()=>{
  const {app,doc}=boot();
  for(const [i,date] of ['2015-01-12','2015-01-10'].entries()){
    const v={id:'navy-plan-example-'+i,stampType:'navy',date,precision:'day',performed:false,
      memo:'일정 '+i, with:'',song:'',rating:0,lootId:'',createdAt:new Date().toISOString()};
    app.state.records[places[i].id]={wishlist:false,visits:[v]};
  }
  const s=app.stats();
  assert.equal(s.plans.length,2);
  assert.equal(s.shows.length,0);
  assert.equal(s.tour.count,0);
  assert.equal(app.inventory().length,0);
  assert.deepEqual(app.decodeShared(app.encodeShared(app.state)),shared(app.state));
  app.filterPassport({dataset:{kind:'navy'}});
  const grid=doc.querySelector('#passportGrid');
  assert.match(grid.innerHTML,/NAVY TOUR/);
  assert.doesNotMatch(grid.innerHTML,/회 방문/);
  assert.match(grid.innerHTML,/일정 1[\s\S]+일정 0/);
  app.filterPassport({dataset:{kind:'show'}});
  assert.doesNotMatch(grid.innerHTML,/NAVY TOUR/);
});
