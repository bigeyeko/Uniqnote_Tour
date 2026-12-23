// Exercise the actual generated Velo method against an in-memory CMS.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync,deflateSync } from 'node:zlib';
import { Buffer } from 'node:buffer';
const read = name => readFileSync(new URL(name,import.meta.url),'utf8');
const source=read('wix-backend/uniqnotePass.web.js');
const zip = data=>deflateSync(Buffer.from(JSON.stringify(data))).toString('base64');
const wish=()=>({wishlist:true,visits:[]});
const before={owner:'유니크노트',records:{p6789:wish(),p0:wish()},customIslands:[]};
const cms=[{_id:'pass-44',versionNumber:44,payload:zip(before)}];
const wixData={
  query(table){assert.equal(table,'UniqnoteSharedPass');return this;},
  descending(key){assert.equal(key,'versionNumber');return this;},
  limit(n){assert.equal(n,1);return this;},
  async find(opts){assert.ok(opts.consistentRead);return {items:cms.slice(-1)};},
  async insert(table,row){assert.equal(table,'UniqnoteSharedPass');assert.equal(row._id,'pass-'+row.versionNumber);cms.push(row);}
};
const passport=new Function('wixData','webMethod','Permissions','inflateSync','deflateSync','Buffer',
  source.replace(/^import .*;$/gm,'').replace('export const passport','const passport')+'\nreturn passport;'
)(wixData,(_,fn)=>fn,{Anyone:'anyone'},inflateSync,deflateSync,Buffer);
const readV=async(supportsFood=true)=>passport({op:'read',version:-1,supportsFood});
const write=async(version,state,supportsFood=true)=>passport({op:'write',version,state,supportsFood});
const data=JSON.parse(read('data/places.json'));
const {encodeShared,decodeShared}=new Function('DATA',read('food-links.inc.js').split('  function foodSearchUrl(')[0]+read('shared-validation.inc.js')+read('shared-codec.inc.js')+'\nreturn {encodeShared,decodeShared}')(data);
const ids=data.map(p=>p.id);
assert.equal(ids[6789],'dokdo-seodo');assert.equal(ids[6790],'dokdo-dongdo');
const full={...before,records:Object.fromEntries(ids.map(id=>[id,wish()]))};
assert.deepEqual(decodeShared(encodeShared(full)),full);
const state=decodeShared((await readV()).state);
const food={id:'custom-sample',kind:'custom',category:'restaurant',name:'테스트 식당',address:'',lat:null,lon:null,
 menu:'수제비',mapUrl:'https://map.naver.com/p/search/food',region:'기타',province:'기타',city:'',adminCode:null,parentId:null,source:'내 식당 기록',sourceUrl:''};
state.customIslands.push(food);
state.records[food.id]={wishlist:false,visits:[{id:'visit1',stampType:'navy',precision:'unknown',date:'',rating:4,
  performed:true,memo:'test',with:'',song:'',lootId:'memory-note',createdAt:'2023-01-01T00:00:00.000Z'}]};
const legacyFood=structuredClone(state);
assert.deepEqual(decodeShared(encodeShared(state)),legacyFood);
assert.deepEqual(encodeShared({...state,foodLists:[]}),encodeShared(legacyFood));
food.cuisine=' ';
state.records[food.id].visits[0].eatenMenu='';
assert.deepEqual(decodeShared(encodeShared(state)),legacyFood);
food.cuisine='한식';
state.records[food.id].visits[0].eatenMenu='들깨 수제비';
state.foodLists=[{id:'list-first',name:'서울 공연',placeIds:[food.id]},
  {id:'list-second',name:'또 갈 집',placeIds:[food.id]},
  {id:'list-empty',name:'다음 여행',placeIds:[]}];
assert.deepEqual(decodeShared(encodeShared(state)),state);
const other=structuredClone(state);
other.records[ids[1]]=other.records[food.id];
assert.ok(!('eatenMenu' in encodeShared(other).records.p1.visits[0]));
assert.deepEqual(await write(44,encodeShared(state)),{key:'saved',version:45});
assert.deepEqual((await readV(false)).state,before);
const legacy=await readV(false);
legacy.state.records.p6790=wish();
assert.equal((await write(45,legacy.state,false)).key,'saved');
const result=decodeShared((await readV()).state);
assert.deepEqual(result.customIslands[0],food);
assert.deepEqual(result.records[food.id],state.records[food.id]);
assert.deepEqual(result.foodLists,state.foodLists);
assert.ok(result.records['dokdo-dongdo'].wishlist);
assert.equal((await write(44,before)).key,'race');
assert.equal((await write(46,{...before,records:{}})).key,'bulk');
for(const invalid of [{...food,mapUrl:'javascript:1'},{...food,lat:37},{...food,category:'invalid'},
  {...food,cuisine:'가'.repeat(61)},{...food,menu:'가'.repeat(121)},{...food,cuisine:42}]){
  assert.equal((await write(46,{...before,customIslands:[invalid]})).key,'invalid');
}
const invalidOrder=encodeShared(state);
invalidOrder.records[food.id].visits[0].eatenMenu='가'.repeat(201);
assert.equal((await write(46,invalidOrder)).key,'invalid');
const first=state.foodLists[0];
const atLimit=Array.from({length:100},(_,i)=>({...first,id:'list-'+i,name:'여행 '+i}));
assert.equal(encodeShared({...state,foodLists:atLimit}).foodLists.length,100);
for(const foodLists of [null,{},[...atLimit,first],[first,first],[{...first,id:'custom-1'}],
  [{...first,name:' '}],[{...first,name:'가'.repeat(41)}],[{...first,placeIds:food.id}],
  [{...first,placeIds:[food.id,food.id]}],[{...first,placeIds:['p0']}],[{...first,placeIds:['custom-unknown']}]]) {
  assert.equal((await write(46,{...encodeShared(state),foodLists})).key,'invalid');
}
assert.equal((await write(46,{...encodeShared(result),foodLists:[]})).key,'bulk');
// An empty list still belongs to the shared passport even when it has no restaurants.
const emptyList=[state.foodLists[2]];
cms.push({_id:'pass-47',versionNumber:47,payload:zip({...before,foodLists:emptyList})});
const oldView=(await readV(false)).state;
assert.deepEqual(oldView,before);
oldView.records.p6790=wish();
assert.equal((await write(47,oldView,false)).key,'saved');
const afterLegacy=(await readV()).state;
assert.deepEqual(afterLegacy.foodLists,emptyList);
assert.equal((await write(48,{...afterLegacy,foodLists:[]})).key,'saved');
assert.equal('foodLists' in (await readV()).state,false);
// A food stamp must round-trip through the currently deployed v1 Wix contract.
// Even a legacy page editing other stamps must preserve all meal fields.
const dining=structuredClone(state);
const orders=dining.records[food.id].visits;
orders.push({...orders[0],id:'meal-v1-test',stampType:'meal',performed:false,lootId:'',eatenMenu:'칼국수'});
orders.push({...orders[0],id:'legacy-restaurant',stampType:'meal',song:'첫 곡',eatenMenu:'만두'});
orders.push({...orders[1],id:'meal-relabelled',stampType:'uniqnote'});
const encoded=encodeShared(dining);
assert.equal(encoded.records[food.id].visits[1].stampType,'uniqnote');
assert.equal(orders[1].stampType,'meal');
assert.equal(encoded.records[food.id].visits[2].lootId,orders[2].lootId);
assert.equal(encoded.records[food.id].visits[3].lootId,'');
assert.equal((await write(49,encoded)).key,'saved');
const older=(await readV(false)).state;
older.records.p2=wish();
assert.equal((await write(50,older,false)).key,'saved');
const savedDining=decodeShared((await readV()).state);
assert.deepEqual(savedDining.records[food.id].visits,orders);
assert.equal(savedDining.records[food.id].visits[0].stampType,'navy');
assert.equal(savedDining.records[food.id].visits[1].stampType,'meal');
const built=read('dist/index.html');
const deployed=JSON.parse(read('sync-config.json'));
assert.equal(deployed.apiBase,'https://www.onyourear.com/_functions');
assert.equal(deployed.sharedPassport,true);
assert.equal(deployed.autoSync,true);
assert.ok(built.includes(JSON.stringify(deployed)),'Shared passport configuration must be included in the deployed page');
for(const marker of ['id="uqIntro"','id="uqHandbook"','data-art="north"','data-art="dokdo"','data-art="jeju"','data-art="yeonpyeong"','id="uqNotice"','미수집 기념품','https://www.onyourear.com/_functions'])assert.ok(built.includes(marker),marker);
assert.ok(built.includes('<script id="initial-state" type="application/json">{}</script>'));
assert.ok(!/NAVER_CLIENT_(ID|SECRET)/.test(built));
for(const [,attr,js] of built.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/gi))if(!attr.includes('application/json'))new Function(js);
console.log('PASS · Built HTML, all 6791 IDs, legacy Wix read/edit, food stamps, validation, race, mass delete');
