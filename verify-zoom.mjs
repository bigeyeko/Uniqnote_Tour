import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const json=file=>JSON.parse(read(file)), all=json('data/places.json'), byId=new Map(all.map(p=>[p.id,p]));
const controls=read('map-controls.inc.js');
const layerCode=controls.split('  function layerMenu(')[0];
const regionData={
  TRAVEL_REGIONS:json('data/travel-regions.geojson'),
  BASEMAP_DATA:json('data/basemap-data.geojson'),
  COAST_DATA:json('data/coast-data.geojson'),
  ADMIN_BOUNDARIES:json('national-admin-boundaries-integrated.geojson')
};
// Exercise the production wheel, pinch, click and layout code without browser storage.
function makeChart(width,height){
  const listeners={},labels=[],nodes=new Map();
  const shape=()=>({
    dataset:{},style:{setProperty(){}},insertAdjacentHTML(where,html){this.html=(this.html||'')+html;},classList:{toggle(){},remove(){},add(){}},setAttribute(){},
    addEventListener(key,fn){listeners[key]=fn;},
    appendChild(n){labels.push(n);},remove(){labels.splice(labels.indexOf(this),1);}
  });
  const $=s=>{if(!nodes.has(s))nodes.set(s,shape());return nodes.get(s);};
  const frame=$('#journey');frame.clientWidth=width;frame.clientHeight=height;
  const ctx=new Proxy({createLinearGradient(){return {addColorStop(){}};}},{get:(o,k)=>o[k]??(()=>{})});
  $('#tourTerrain').getContext=()=>ctx;
  let stops=[],opened;
  // Reserve the header, stage card, action row and zoom controls.
  const hud=width<700?
    [[0,0,width,104],[0,height-223,width,height],[width-46,height*.48-133,width,height*.48+74]]:
    [[0,0,300,128],[735,0,width,92],[0,height-300,390,height],[915,height-126,width,height],[width-90,height*.5-168,width,height*.5+96]];
  const $$=q=>q==='#tourStops button'?stops:hud.map(([left,top,right,bottom])=>({getBoundingClientRect:()=>({left,top,right,bottom})}));
  const api=runInNewContext(layerCode+read('journey.inc.js')+`
    worldMode=true;mapLayers.sights=mapLayers.outings=true;
    ({
      artStops,uqSeas,chartBlend,chartCandidates,chartLayout,bindTravelDrag,shiftPicture,
      artZoom,openChartPlace,mapPosition,
      sights(value){mapLayers.sights=mapLayers.outings=value;chartPlaces=null;shiftPicture();},
      reset(){scale=1;shiftPicture(true);},
      jump(id,z){spotlight=id;scale=z;shiftPicture(true);},
      get view(){return paintedView},
      get regions(){return chartPaths.regions}
    })`,{
      $, $$,all,byId,h:String,record:()=>({}),REGIONS:all.filter(p=>p.kind==='region'),featured:['우도','백령도'],
      document:{createElement:shape},window:{...shape(),...regionData},
      Path2D:class {moveTo(){}lineTo(){}closePath(){}},visited:()=>false,
      performance:{now:()=>500},matchMedia:()=>({matches:true}),
      focusDistrict:id=>{opened=['district',id];}, selectIsland:(...args)=>{opened=['place',...args];}
    });
  stops=api.artStops.filter(p=>!api.uqSeas.some(s=>s.ids.includes(p[0]))).map(a=>({...shape(),dataset:{stop:a[0]}}))
    .concat(api.uqSeas.map(s=>({...shape(),dataset:{sea:s.art}})));
  api.bindTravelDrag();api.shiftPicture(true);
  return {api,labels,$,listeners,get opened(){return opened;}};
}
for(const [width,height] of [[1280,720],[375,812],[320,660]]){
  const test=makeChart(width,height),{api,labels,$,listeners}=test;
  assert.equal(labels.length,0);assert.ok($('#tourTerrain').hidden);
  const summary=[];
  const step=()=>{api.artZoom(1.35);summary.push(labels.length);};
  step();
  assert.ok(labels.some(b=>b.className.includes('chart-city')));
  assert.ok(api.chartBlend(api.view.z)<.01);
  step();step();
  assert.equal(api.chartBlend(api.view.z),1);assert.ok(!$('#tourTerrain').hidden);
  assert.ok(summary[2]>summary[0]);
  assert.ok(labels.some(b=>b.className.includes('chart-district')));
  assert.equal(api.regions.length,17);
  assert.equal(api.regions.flatMap(p=>p.districts).length,269);
  const city=labels.find(b=>b.className.includes('chart-city'));
  assert.ok(city);listeners.click({target:{closest:selector=>selector==='[data-chart-place]'?city:null}});
  assert.deepEqual(test.opened,['district',city.dataset.chartPlace]);
  step();step();step();step();step();
  assert.ok(labels.some(b=>byId.get(b.dataset.chartPlace).isAdministrative));
  assert.ok(labels.some(b=>b.className.includes('chart-sight')));
  api.sights(false);
  assert.ok(labels.every(b=>!b.className.includes('chart-sight')));
  assert.ok(labels.some(b=>byId.get(b.dataset.chartPlace).isAdministrative));
  api.sights(true);
  const poi=labels.find(b=>b.className.includes('chart-sight'));
  assert.ok(poi.className.includes('tour-place-hint'));
  assert.ok(['sights','outings'].includes(poi.dataset.symbol));
  assert.equal(poi.textContent,'');
  assert.match(poi.html,/class="travel-symbol"/);
  assert.match(poi.html,/class="place-hint"/);
  api.openChartPlace(poi.dataset.chartPlace);
  assert.deepEqual(test.opened,['place',poi.dataset.chartPlace,true,true,true]);
  const pos=api.view;
  listeners.wheel({deltaY:-200,clientX:width/2,clientY:height/2,preventDefault(){}});
  assert.ok(api.view.z>pos.z);
  listeners.pointerdown({pointerId:1,button:0,clientX:50,clientY:60});
  listeners.pointerdown({pointerId:2,button:0,clientX:100,clientY:60});
  listeners.pointermove({pointerId:2,clientX:70,clientY:60});
  assert.ok(api.view.z<pos.z);
  listeners.pointerup({pointerId:2});listeners.pointerup({pointerId:1});
  for(const [id] of api.artStops){
    api.jump(id,16);
    const [x,y]=api.mapPosition();
    assert.ok(Number.isFinite(x)&&Number.isFinite(y));
    assert.equal(new Set(labels.map(b=>b.dataset.chartPlace)).size,labels.length);
    for(const b of labels){
      assert.ok(byId.has(b.dataset.chartPlace));
      assert.ok(parseFloat(b.style.left)>0&&parseFloat(b.style.left)<width);
      assert.ok(parseFloat(b.style.top)>0&&parseFloat(b.style.top)<height);
    }
  }
  api.artZoom(100);assert.equal(api.view.z,32);assert.ok($('#tourZoomIn').disabled);
  api.reset();assert.equal(api.view.z,1);assert.ok($('#tourZoomOut').disabled);
  assert.equal(labels.length,0);assert.ok($('#tourTerrain').hidden);
  console.log('Zoom OK',width,height,summary.join(', '));
}

// Quiet mode suppresses unsaved sightseeing suggestions before clustering.
{
  const code=read('map-detail-runtime.inc.js').split('  function detailGlyph(')[0];
  const test=runInNewContext(layerCode+code+`
    options=>{Object.assign(mapLayers,options);return detailPinsForView({places,area:'서울',depth:'district',zoom:12,width:1024,height:640,explicit:false,
      pointOf:p=>({x:80+places.indexOf(p)*80,y:100})}).flatMap(g=>g.marks.map(m=>m.place.id))}
    `,{featured:[],selected:'selected',isDestination:p=>['poi','village','locality'].includes(p.kind),
       visited:id=>id==='stamp'||id.startsWith('custom-'),record:id=>({wishlist:id==='wish'}),
       places:['poi','village','stamp','wish','selected','custom','city','restaurant','custom-uniqnote-tour-2026-12-05'].map(id=>({
         id,lat:37.5,lon:127,kind:id.startsWith('custom-')||id==='restaurant'?'custom':['custom','village','city'].includes(id)?id:'poi',
         category:id==='restaurant'?'restaurant':'',isAdministrative:id==='city'
       }))});
  const tour='custom-uniqnote-tour-2026-12-05';
  assert.deepEqual([...test({})].sort(),['city','custom',tour,'restaurant','stamp','wish']);
  assert.equal(test({sights:true,outings:true}).length,9);
  assert.deepEqual([...test({sights:false,outings:false,food:false,districts:false,saved:false,wishes:false})].sort(),[tour,'stamp']);
  assert.equal(test({stamps:false}).length,0);
  assert.deepEqual([...test({outings:true})],['village']);
  assert(!test({sights:true,saved:true}).includes(tour));
  assert.deepEqual([...test({outings:false,sights:false,saved:false,food:true})],['restaurant']);
  for(const asset of ['korea','seoul']){
    assert.ok(controls.includes("name:'"+asset+"'"));
    const file=readFileSync(new URL('dist/relief/'+asset+'.webp',import.meta.url));
    assert.equal(file.subarray(8,12).toString(),'WEBP');
  }
}
