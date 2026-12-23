/* Focused final data/runtime checks. Executes unchanged functions extracted
   from app-game.js in a Node VM; never creates a browser or mutates the app. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const root=__dirname;
const read=name=>JSON.parse(fs.readFileSync(path.join(__dirname,name),'utf8'));
const src=fs.readFileSync(path.join(root,'app-game.js'),'utf8')
  .replace(/\/\* @include (food(?:-lists)?\.inc\.js) \*\//g,(_,file)=>fs.readFileSync(path.join(root,file),'utf8'));
const data=read('data/places.json'),loot=read('game-loot-expanded.json');
const prior=read('data/ids-v4.1.1.json');
const oldData=prior.places.map(id=>({id})),oldLoot=prior.loot.map(id=>({id}));
function actualFunction(name){
  const start=src.indexOf('  function '+name+'(');
  if(start<0)throw Error('Missing actual function '+name);
  const end=name==='sanitizeState'?src.indexOf('\n  try{\n    const embedded=',start):src.indexOf('\n  function ',start+3);
  if(end<0)throw Error('Function boundary not found: '+name);
  return src.slice(start,end);
}
function actualDeclaration(name){const line=src.split('\n').find(line=>line.startsWith('  const '+name+' '));if(!line)throw Error('Missing actual declaration '+name);return line;}
const sandbox={DATA:data,LOOT:loot,crypto:crypto.webcrypto,state:{schemaVersion:1,records:{},customIslands:[]},all:[],byId:new Map(),childIds:new Map(),descendantsCache:new Map(),lootById:new Map(loot.map(l=>[l.id,l]))};
vm.createContext(sandbox);
const functions=['today','validDate','cleanVisit','cleanStampImage','isRestaurant','cleanFoodLists','sanitizeState','rebuild','descendants','ancestry','record','navyPlan','showVisit','lootOptions','lootFor'];
vm.runInContext(['plain','uid','PROVINCES','EMPTY'].map(actualDeclaration).concat(functions.map(actualFunction),'rebuild();').join('\n'),sandbox,{filename:'actual-app-functions.js'});
const checks=[];
function check(name,pass,detail){checks.push({name,pass:!!pass,detail});}
const byId=new Map(data.map(i=>[i.id,i])),byCode=new Map(data.filter(i=>i.isAdministrative).map(i=>[i.adminCode,i]));
const firstRewards=[
 ['poi-highlight-jeonju-hanok-village','loot-jeonbuk-hanji','전주 한지'],
 ['poi-highlight-namwon-gwanghalluwon','loot-jeonbuk-namwon-woodcraft','남원 목기'],
 ['poi-highlight-imsil-cheese-theme-park','loot-jeonbuk-imsil-cheese','임실 치즈']
];
for(const [placeId,expectedId,expectedName] of firstRewards){
  const place=byId.get(placeId),reward=place&&sandbox.lootFor(place),chain=place?sandbox.ancestry(place).map(x=>({id:x.id,name:x.name,adminCode:x.adminCode||null})):[];
  check('first-reward:'+placeId,reward?.id===expectedId,{place:place?.name,expected:expectedName,actual:reward?.name,actualId:reward?.id,ancestry:chain});
}
const rewardsForCode=code=>sandbox.lootOptions(byCode.get(code)).map(l=>l.id);
check('tomato-not-seoul-gangseo',!rewardsForCode('11500').includes('loot-gi-086')&&rewardsForCode('26440').includes('loot-gi-086'),{seoulGangseo:rewardsForCode('11500'),busanGangseo:rewardsForCode('26440')});
check('ilsan-yeolmu-not-deogyang',!rewardsForCode('41281').includes('loot-gi-115')&&['41285','41287'].every(c=>rewardsForCode(c).includes('loot-gi-115')),{deogyang:rewardsForCode('41281'),ilsanEast:rewardsForCode('41285'),ilsanWest:rewardsForCode('41287')});
const peanut=loot.find(l=>l.id==='loot-udo-peanut'),allowed=new Set(peanut?.islandIds||[]);
const peanutRecipients=data.filter(i=>sandbox.lootOptions(i).some(l=>l.id==='loot-udo-peanut')).map(i=>i.id);
const realUdo=byId.get('kidi-501101006'),sameNameOtherId={...realUdo,id:'custom-same-name-udo-probe'};
const fakeGetsPeanut=sandbox.lootOptions(sameNameOtherId).some(l=>l.id==='loot-udo-peanut');
check('udo-peanut-only-explicit-island-ids',peanutRecipients.length===allowed.size&&peanutRecipients.every(id=>allowed.has(id))&&!fakeGetsPeanut,{allowedIds:[...allowed],actualRecipients:peanutRecipients,sameNameDifferentIdReceivesPeanut:fakeGetsPeanut});
const coverage=[...byCode.values()].map(a=>{const ids=sandbox.descendants(a.id);const children=data.filter(i=>ids.has(i.id));return {adminCode:a.adminCode,name:a.fullAdministrativeName,pois:children.filter(i=>i.kind==='poi').length,villages:children.filter(i=>i.kind==='village').length};});
const empty=coverage.filter(x=>x.pois+x.villages===0);
check('269-admin-areas-have-destination-descendants',coverage.length===269&&!empty.length,{administrativeCount:coverage.length,areasWithPoiOrVillage:coverage.length-empty.length,areasWithStrictPoi:coverage.filter(x=>x.pois>0).length,minimumDestinationCount:Math.min(...coverage.map(x=>x.pois+x.villages)),emptyAreas:empty});
const oldIds=new Set(oldData.map(i=>i.id)),oldLootIds=new Set(oldLoot.map(i=>i.id)),currentIds=new Set(data.map(i=>i.id)),currentLootIds=new Set(loot.map(i=>i.id));
check('all-prior-place-and-loot-ids-retained',[...oldIds].every(id=>currentIds.has(id))&&[...oldLootIds].every(id=>currentLootIds.has(id)),{priorPlaceCount:oldIds.size,priorLootCount:oldLootIds.size,missingPlaceIds:[...oldIds].filter(id=>!currentIds.has(id)),missingLootIds:[...oldLootIds].filter(id=>!currentLootIds.has(id))});
const backup={schemaVersion:1,passportId:'uniqnote-korea-1',owner:'기존 여권 확인',updatedAt:'2026-12-12T00:00:00.000Z',records:{},customIslands:[]};
const legacyLoot=[...oldLootIds];
for(const [n,id] of [...oldIds].entries())backup.records[id]={wishlist:n%2===0,visits:[{id:'probe-visit-'+n,precision:'unknown',date:'',memo:'기존 추억',with:'',song:'',rating:0,lootId:legacyLoot[n%legacyLoot.length],performed:true,createdAt:'2026-12-12T00:00:00.000Z'}]};
let clean=null,backupError=null;try{clean=sandbox.sanitizeState(backup);}catch(error){backupError=error.message;}
const backupKept=clean&&Object.entries(backup.records).every(([id,r])=>clean.records[id]?.wishlist===r.wishlist&&clean.records[id]?.visits[0]?.id===r.visits[0].id&&clean.records[id]?.visits[0]?.lootId===r.visits[0].lootId&&clean.records[id]?.visits[0]?.memo===r.visits[0].memo);
check('sanitizeState-loads-all-prior-place-records-and-loot',backupKept,{submittedRecords:oldIds.size,acceptedRecords:clean?Object.keys(clean.records).length:0,acceptedLootKinds:clean?new Set(Object.values(clean.records).flatMap(r=>r.visits.map(v=>v.lootId))).size:0,error:backupError});
const output={passed:checks.every(x=>x.pass),scope:'Final focused Node VM execution of unchanged application functions; no browser and no app mutation.',applicationSHA256:crypto.createHash('sha256').update(src).digest('hex'),dataCount:data.length,administrativeCount:byCode.size,lootCount:loot.length,executedFunctions:functions,checks};
const out=path.join(__dirname,'national-runtime-final-checks.json');fs.writeFileSync(out,JSON.stringify(output,null,2)+'\n');
console.log(JSON.stringify({passed:output.passed,dataCount:output.dataCount,administrativeCount:output.administrativeCount,lootCount:output.lootCount,checks:checks.map(x=>({name:x.name,pass:x.pass})),resultFile:path.basename(out)},null,2));
if(!output.passed)process.exitCode=1;
