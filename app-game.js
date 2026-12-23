'use strict';
(() => {
  const $ = (s, root=document) => root.querySelector(s);
  const $$ = (s, root=document) => [...root.querySelectorAll(s)];
  const h = v => String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const plain = (v,n=400) => typeof v === 'string' ? v.slice(0,n) : '';
  const uid = () => typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : Date.now().toString(36)+Math.random().toString(36).slice(2);
  const fmt = n => Number(n || 0).toLocaleString('ko-KR');
  const normal = s => String(s ?? '').normalize('NFKC').toLowerCase().replace(/\s/g,'');
  const LOGO = window.APP_LOGO;
  // Reuse the three built-in illustrations across markers, album, ticket and stage.
  // Long embedded image URLs must not be copied into thousands of card elements.
  const stampImages=new Map();
  function stampImage(type){
    if(stampImages.has(type))return stampImages.get(type);
    const source=window.GAME_ASSETS?.[type+'Stamp']||'';
    let url=source;
    if(window.URL?.createObjectURL&&/^data:image\/(png|webp);base64,/.test(source)){
      const [header,data]=source.split(',');
      const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
      url=URL.createObjectURL(new Blob([bytes],{type:header.slice(5,-7)}));
    }
    stampImages.set(type,url);
    return url;
  }
  const META = window.APP_METADATA;
  const DATA = window.ISLAND_DATA;
  const LOOT=window.GAME_LOOT||[];
  const REGIONS=DATA.filter(i=>i.kind==='region');
  const PROVINCES = ['서울','인천','경기','강원','충북','충남','대전','세종','전북','전남','광주','경북','경남','대구','부산','울산','제주'];
  const levels = [[0,'첫 항해 준비'],[1,'첫 무대의 주인공'],[5,'떠돌이 피아니스트'],[15,'전국투어 연주자'],[30,'여행의 음악가'],[60,'추억의 수집가'],[100,'투어 마에스트로'],[300,'전설의 피아니스트']];
  const featured = ['제주도','울릉도','거제도','강화도','진도','남해도','영종용유도','영종도','안면도','백령도','우도','독도','덕적도','청산도','욕지도','흑산도','홍도','거문도','소매물도','선유도','가거도'];
  const EMPTY = {schemaVersion:1,passportId:'uniqnote-korea-1',owner:'유니크노트',updatedAt:'',records:{},customIslands:[],foodLists:[],stampAssets:{navy:''}};
  let loadProblem = '', volatile = false, state, snapshot,stageOpen=false;
  try {snapshot=JSON.parse($('#initial-state')?.textContent || '{}');} catch {snapshot={};}
  function today(){const parts=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const get=t=>parts.find(p=>p.type===t)?.value;return `${get('year')}-${get('month')}-${get('day')}`;}
  function validDate(value,precision,allowFuture=false){
    if(precision==='unknown')return value==='';
    const now=today();
    if(precision==='year')return /^\d{4}$/.test(value) && +value>=1800 && (allowFuture || value<=now.slice(0,4));
    if(precision==='month')return /^\d{4}-(0[1-9]|1[0-2])$/.test(value) && +value.slice(0,4)>=1800 && (allowFuture || value<=now.slice(0,7));
    if(precision!=='day' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || +value.slice(0,4)<1800)return false;
    const date=new Date(value+'T12:00:00Z');
    return !isNaN(date) && date.toISOString().slice(0,10)===value && (allowFuture || value<=now);
  }
  function cleanVisit(v){
    if(!v || typeof v!=='object')throw new Error('방문 기록의 형식이 맞지 않아요.');
    if(!['day','month','year','unknown'].includes(v.precision))throw new Error('방문 날짜의 기억 범위가 올바르지 않아요.');
    if(typeof v.id!=='string'||!v.id.trim()||v.id.length>100)throw new Error('방문 기록 ID가 올바르지 않아요.');
    if(typeof v.date!=='string'||v.date.length>10||(v.precision==='unknown'&&v.date!==''))throw new Error('방문 날짜의 형식이 올바르지 않아요.');
    const precision=v.precision;
    const date=v.date;
    if(!validDate(date,precision))throw new Error('방문 기록에 존재하지 않거나 미래인 날짜가 있어요.');
    if(v.stampType!=null&&!['uniqnote','navy','meal'].includes(v.stampType))throw new Error('방문 도장 종류가 올바르지 않아요.');
    // A pre-existing concert can be relabelled without discarding its original reward.
    if(v.stampType==='meal'&&v.id.startsWith('meal-')&&(v.performed||v.lootId))throw new Error('식당 도장 정보가 올바르지 않아요.');
    const eatenMenu=plain(v.eatenMenu,200).trim();
    return {...(eatenMenu?{eatenMenu}:{}),id:plain(v.id,100)||uid(),precision,date,stampType:v.stampType||'uniqnote',memo:plain(v.memo,2000),with:plain(v.with,120),song:plain(v.song,200),rating:Math.max(0,Math.min(5,Math.round(Number(v.rating)||0))),lootId:plain(v.lootId,100),performed:!!v.performed,createdAt:plain(v.createdAt,40)||new Date().toISOString()};
  }
  function cleanStampImage(value){
    if(value==null||value==='')return '';
    if(typeof value!=='string'||value.length>850000||!/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value))throw new Error('해군홍보단 로고는 이 여권에서 등록한 이미지로 불러올 수 있어요.');
    return value;
  }
  function sanitizeState(raw){
    if(!raw || raw.schemaVersion!==1 || !raw.records || typeof raw.records!=='object' || Array.isArray(raw.records))throw new Error('이 여권에서 만든 백업 파일을 선택해 주세요.');
    const custom=[];
    for(const i of (Array.isArray(raw.customIslands)?raw.customIslands:[])){
      if(custom.length>=1000)throw new Error('추가 장소는 최대 1,000개까지 불러올 수 있어요.');
      if(!i || typeof i.id!=='string' || i.id.length>100 || !i.id.startsWith('custom-') || typeof i.name!=='string' || !i.name.trim())throw new Error('추가 장소의 이름 또는 ID가 올바르지 않아요.');
      const food=isRestaurant(i),noPin=food&&i.lat===null&&i.lon===null;
      const lat=noPin?null:Number(i.lat),lon=noPin?null:Number(i.lon);
      if(!noPin&&!foodPin(lat,lon))throw new Error('추가 장소의 좌표가 대한민국 지도 범위 밖에 있어요.');
      if(custom.some(x=>x.id===i.id))throw new Error('추가 장소 ID가 중복돼요.');
      const parent=DATA.find(d=>d.isAdministrative&&(d.id===i.parentId||d.adminCode===i.adminCode));
      const region=parent?.region||(PROVINCES.includes(i.region||i.province)?(i.region||i.province):'기타');
      custom.push({id:plain(i.id,100),name:plain(i.name,100),lat,lon,province:parent?.province||region,region,city:(food?parent?.displayName:parent?.name)||plain(i.city,100),parentId:parent?.id||null,adminCode:parent?.adminCode||null,kind:'custom',source:food?'내 식당 기록':'직접 추가',sourceUrl:'',address:plain(i.address,200),...(food?foodOptionalFields(i):{})});
    }
    const known=new Set([...DATA.map(i=>i.id),...custom.map(i=>i.id)]), records=Object.create(null);
    const restaurantIds=new Set(custom.filter(isRestaurant).map(i=>i.id));
    let visitsCount=0;
    for(const [id,record] of Object.entries(raw.records)){
      if(!known.has(id))throw new Error(`현재 목록에 없는 장소 기록(${id.slice(0,35)})이 있어요. 원본 백업을 보관해 주세요.`);
      if(!record || typeof record!=='object' || !Array.isArray(record.visits) || typeof record.wishlist!=='boolean')throw new Error('방문 목록의 형식이 맞지 않아요.');
      if(record.visits.length>500)throw new Error('한 장소의 방문 기록이 너무 많아요.');
      // A legacy client can leave a shared visit's wire ID in a JSON backup or unsent draft.
      const restore=restaurantIds.has(id)&&typeof diningVisitFormat==='function';
      const visits=record.visits.map(v=>cleanVisit(restore?diningVisitFormat(v,'backup'):v));
      const visitIds=new Set(visits.map(v=>v.id));
      if(!restaurantIds.has(id)&&visits.some(v=>v.stampType==='meal'))throw new Error('식당에만 식당 도장을 찍을 수 있어요.');
      if(visitIds.size!==visits.length)throw new Error('한 장소 안에서 방문 기록 ID가 중복돼요.');
      visitsCount+=visits.length;
      if(visitsCount>30000)throw new Error('백업 기록이 너무 커요.');
      records[id]={wishlist:!!record.wishlist,visits};
    }
    return {schemaVersion:1,passportId:plain(raw.passportId,100)||EMPTY.passportId,owner:plain(raw.owner,40)||'유니크노트',updatedAt:plain(raw.updatedAt,40),records,customIslands:custom,foodLists:cleanFoodLists(raw.foodLists,custom),stampAssets:{navy:cleanStampImage(raw.stampAssets?.navy)}};
  }
  try{
    const embedded=snapshot.schemaVersion===1?sanitizeState(snapshot):structuredClone(EMPTY);
    const saved=localStorage.getItem('uniqnote-island-passport-v1:'+embedded.passportId);
    if(saved){const s=sanitizeState(JSON.parse(saved));state=(embedded.updatedAt||'')>(s.updatedAt||'')?embedded:s;}else state=embedded;
  }catch(e){
    loadProblem=e.message || '이 브라우저의 자동 저장을 사용할 수 없어요.';
    try{state=snapshot.schemaVersion===1?sanitizeState(snapshot):structuredClone(EMPTY);}catch{state=structuredClone(EMPTY);}
    volatile=true;
  }
  let all=[],byId=new Map(),filtered=[],selected=null,activeDistrict=null,currentView='map',statusFilter='all',limit=60,map,markers,baseTiles=null,pickLocation=false,tileErrors=0,toastTimer,celebrateTimer,previousFocus;
  let passportFilter='all';
  let lootLimit=36,lootFilters={q:'',region:'all',kind:'all',owned:'all'};
  const childIds=new Map(),descendantsCache=new Map(),lootById=new Map(LOOT.map(l=>[l.id,l]));
  const regionLayers=new Map();let districtLayer=null;
  /* @include journey.inc.js */
  /* @include game-album.inc.js */
  /* @include guide.inc.js */
  /* @include food-links.inc.js */
  /* @include food-batch.inc.js */
  /* @include shared-validation.inc.js */
  /* @include shared-codec.inc.js */
  /* @include cloud-sync.inc.js */
  /* @include food-lists.inc.js */
  /* @include food-kakao.inc.js */
  /* @include food-search.inc.js */
  /* @include food.inc.js */
  function rebuild(){all=[...DATA,...state.customIslands];byId=new Map(all.map(i=>[i.id,i]));childIds.clear();descendantsCache.clear();for(const i of all){if(!i.parentId)continue;if(!childIds.has(i.parentId))childIds.set(i.parentId,[]);childIds.get(i.parentId).push(i.id);}}
  function descendants(id){if(descendantsCache.has(id))return descendantsCache.get(id);const result=new Set(),queue=[...(childIds.get(id)||[])];while(queue.length){const next=queue.pop();if(next===id||result.has(next))continue;result.add(next);queue.push(...(childIds.get(next)||[]));}descendantsCache.set(id,result);return result;}
  function ancestry(i){const items=[],seen=new Set();while(i&&!seen.has(i.id)){seen.add(i.id);items.push(i);i=byId.get(i.parentId);}return items;}
  function administrativeRoot(i){return ancestry(i).find(x=>x.isAdministrative&&!x.parentAdminCode)||ancestry(i).find(x=>x.isAdministrative);}
  function isIsland(i){return ['main','inhabited','uninhabited'].includes(i.kind);}
  function isDestination(i){return ['poi','village','locality'].includes(i.kind);}
  rebuild();
  function record(id){return state.records[id] || {wishlist:false,visits:[]};}
  function navyPlan(v){return v?.stampType==='navy'&&!v.performed&&v.id?.startsWith('navy-plan-');}
  function showVisit(v){return v.stampType!=='meal'&&!navyPlan(v);}
  function mealVisits(id){return record(id).visits.filter(v=>v.stampType==='meal');}
  function visited(id){return record(id).visits.length>0;}
  function dateLabel(v,short=false){if(!v||!v.date||v.precision==='unknown')return '날짜 미상';if(short)return v.date.replaceAll('-','.');const a=v.date.split('-');return a[0]+'년'+(a[1]?' '+Number(a[1])+'월':'')+(a[2]?' '+Number(a[2])+'일':'');}
  function recentVisitFirst(a,b){return (b.date||'').localeCompare(a.date||'')||b.createdAt.localeCompare(a.createdAt);}
  function newestVisit(visits){return [...visits].sort(recentVisitFirst)[0];}
  function lastVisit(id){return newestVisit(record(id).visits);}
  function kindLabel(i){if(isRestaurant(i))return '식당';if(tourVenue(i))return '공연 기록';return i.kind==='region'?'여행권역':i.isAdministrative?(i.administrativeType||'시·군·구'):i.kind==='village'?(i.categoryLabel||'마을'):i.kind==='poi'?(i.categoryLabel||'관광지'):i.kind==='locality'?'기존 여행 거점':i.kind==='city'?'도시':i.kind==='inhabited'?'유인섬':i.kind==='uninhabited'?'무인도서':i.kind==='main'?'제주 본도':i.kind==='custom'?'나만의 장소':'공개 지형';}
  function placeLabel(i){if(isRestaurant(i))return foodAreaLabel(i);return [i.province,i.city].filter(Boolean).join(' ')||'지역 미확인';}
  function shortRegion(i){return i.region || '기타';}
  function areaLabel(v){if(!v)return '자료 없음';return v>=1000000?(v/1000000).toLocaleString('ko-KR',{maximumFractionDigits:2})+' ㎢':fmt(Math.round(v))+' ㎡';}
  function save(){
    state.foodLists=cleanFoodLists(state.foodLists,state.customIslands);
    state.updatedAt=new Date().toISOString();
    if(cloudEnabled())return cloudSchedulePush();
    if(!volatile){try{localStorage.setItem('uniqnote-island-passport-v1:'+state.passportId,JSON.stringify(state));$('#saveStatus').textContent='이 기기에 저장됨';return true;}catch{volatile=true;}}
    $('#saveStatus').textContent='백업이 필요해요';$('#saveStatus').classList.add('save-warning');
    toast('브라우저 자동 저장을 사용할 수 없어요. 기록 관리에서 백업을 내려받아 주세요.',6500);return false;
  }
  function toast(message,ms=2800){clearTimeout(toastTimer);$('#toast').textContent=message;$('#toast').classList.add('show');toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),ms);}
  function stats(){
    const islands=all.filter(i=>visited(i.id));const visits=islands.flatMap(i=>record(i.id).visits);
    const meals=visits.filter(v=>v.stampType==='meal');
    const restaurants=islands.filter(i=>isRestaurant(i)&&mealVisits(i.id).length);
    // Retain old performances at restaurants. A new meal never unlocks a concert title.
    const plans=visits.filter(navyPlan),shows=visits.filter(showVisit);
    const stages=islands.filter(i=>record(i.id).visits.some(showVisit));
    const tour={count:stages.length,regions:new Set(stages.map(shortRegion).filter(r=>PROVINCES.includes(r))).size,
      repeats:stages.filter(i=>record(i.id).visits.filter(showVisit).length>1).length,
      songs:shows.filter(v=>v.song.trim()).length,memos:shows.filter(v=>v.memo.trim()).length,
      years:new Set(shows.filter(v=>v.date).map(v=>v.date.slice(0,4))).size};
    return {islands,visits,count:islands.length,meals,restaurants,shows,plans,tour};
  }
  function stampSpec(v){
    if(v?.stampType==='meal')return {type:'meal',label:'식당',logo:stampImage('food'),caption:'FOOD TOUR'};
    if(v?.stampType!=='navy')return {type:'uniqnote',label:'유니크노트',logo:stampImage('uniqnote')||LOGO,caption:'UNIQNOTE TOUR'};
    return {type:'navy',label:navyPlan(v)?'해군 일정':'해군홍보단',logo:state.stampAssets?.navy||stampImage('navy'),caption:navyPlan(v)?'NAVY TOUR':'NAVY PERFORMANCE'};
  }
  function stamp(v,extra=''){
    const s=stampSpec(v);
    const logo=s.logo?`<img src="${h(s.logo)}" alt="${h(s.label)} 방문 도장">`:`<span class="stamp-wordmark">${h(s.label)}</span>`;
    return `<span class="stamp-round stamp-${s.type} ${extra}" aria-label="${h(s.label+' 도장 · '+dateLabel(v))}">${logo}<span class="stamp-date">${h(dateLabel(v,true))}</span><span class="stamp-caption">${s.caption}</span></span>`;
  }
  function metrics(){
    const s=stats();let idx=0;levels.forEach((l,n)=>{if(s.tour.count>=l[0])idx=n;});const now=levels[idx],next=levels[idx+1];
    $('#visitedCount').textContent=fmt(s.count);$('#totalCount').textContent=fmt(all.length);$('#levelLabel').textContent=now[1];
    $('#levelProgress').style.width=(next?Math.min(100,(s.tour.count-now[0])/(next[0]-now[0])*100):100)+'%';
    $('#levelCaption').textContent=next?`${next[1]}까지 ${next[0]-s.tour.count}개`:'모든 탐험 칭호를 모았어요';
    $('#ownerName').textContent=state.owner+'의 여권';
    const counters=[['all','전체 장소',s.count],['show','공연 도장',s.shows.length],['meal','식당 도장',s.meals.length]];
    if(s.plans.length)counters.splice(2,0,['navy','해군 일정',s.plans.length]);
    else if(passportFilter==='navy')passportFilter='all';
    $('#passportStats').innerHTML=`<div class="stamp-filters" role="group" aria-label="도장 종류">
      ${counters.map(([key,label,count])=>`<button type="button" class="stat" data-action="passport-kind" data-kind="${key}" aria-pressed="${passportFilter===key}">
        <strong>${fmt(count)}</strong><span>${label}</span></button>`).join('')}
    </div><div class="stat"><strong>${inventory().length}</strong><span>전리품 종류</span></div>
    <div class="passport-actions"><button class="secondary" data-action="memory">추억 뽑기</button><button class="secondary" data-action="print">여권 인쇄</button></div>`;
  }
  function populateRegions(){const old=$('#regionFilter').value;const regions=[...new Set(all.map(shortRegion))].sort((a,b)=>PROVINCES.indexOf(a)-PROVINCES.indexOf(b));$('#regionFilter').innerHTML='<option value="all">모든 지역</option>'+regions.map(r=>`<option value="${h(r)}">${h(r)}</option>`).join('');if(regions.includes(old))$('#regionFilter').value=old;}
  function updateRegionExplorer(){
    const area=REGIONS.find(i=>i.region===$('#regionFilter').value),district=byId.get(activeDistrict),panel=$('#regionExplorer');
    document.body.classList.toggle('region-focused',!!area);panel.hidden=!area;

    if(!area)return;
    const scope=district?all.filter(i=>descendants(district.id).has(i.id)):all.filter(i=>i.region===area.region&&i.kind!=='region');
    const admins=scope.filter(i=>i.isAdministrative),direct=admins.filter(i=>district?i.parentId===district.id:!i.parentAdminCode);
    const sights=scope.filter(i=>i.kind==='poi'),villages=scope.filter(i=>i.kind==='village'),islands=scope.filter(isIsland);
    const parents=district?ancestry(district).filter(i=>i.isAdministrative).reverse():[];
    const crumbs=`<button class="text-button" data-action="exit-region">전국</button>${district?`<button class="text-button" data-action="focus-region" data-id="${h(area.id)}">${h(area.name)}</button>`:`<span>${h(area.name)}</span>`}`+parents.map((p,n)=>n===parents.length-1?`<span>${h(p.name)}</span>`:`<button class="text-button" data-action="focus-district" data-id="${h(p.id)}">${h(p.name)}</button>`).join('');
    const summary=[direct.length?`${direct.length}개 ${district?'하위 구역':'시·군·구'}`:'',!district&&admins.length>direct.length?`일반구 ${admins.length-direct.length}개`:'',sights.length?`관광지 ${fmt(sights.length)}곳`:'',villages.length?`마을 ${fmt(villages.length)}곳`:'',islands.length?`섬 ${fmt(islands.length)}개`:''].filter(Boolean).join(' · ');
    const id=district?.id||area.id;
    panel.innerHTML=`<nav class="region-breadcrumb" aria-label="현재 지역">${crumbs}</nav><h2>${h(district?.name||area.name+' 여행')}</h2><p class="region-explorer-summary">${h(summary||'수록된 장소 없음')}</p>${sights.length+villages.length+islands.length?`<button class="text-button browse-guide" data-action="scope-guide" data-id="${h(id)}">${wicon('camera')} 이 지역 명소 보기  ›</button>`:''}<div class="region-explorer-actions"><button class="primary district-record" data-action="region-record" data-id="${h(id)}">${h(district?.shortName||area.name)}에서 공연</button>${district?`<button class="secondary" data-action="district-souvenirs" data-id="${h(id)}">기념품 보기</button>`:''}</div>`;
  }
  function prepareExploration(){
    setOverworld(false);
    if(stageOpen)window.UniqnoteStage?.close();stageOpen=false;closeDialog();closeDetail();
    if(currentView!=='map')switchView('map');
    $('#searchInput').value='';$('#typeFilter').value='all';statusFilter='all';syncStatus();
  }
  function showExplorerList(){
    $('.island-list-scroll').scrollTop=0;
    if(matchMedia('(max-width:760px)').matches){document.body.classList.add('mobile-list');$('#toggleList').setAttribute('aria-expanded','true');$('#toggleList span').textContent='닫기';}
  }
  function focusRegion(id){
    const area=byId.get(id);if(area?.kind!=='region')return;
    prepareExploration();activeDistrict=null;$('#regionFilter').value=area.region;filterData();showExplorerList();
    const layer=regionLayers.get(id),points=all.filter(i=>i.region===area.region&&Number.isFinite(i.lat)&&Number.isFinite(i.lon));
    const bounds=layer?layer.getBounds():L.latLngBounds(points.map(i=>[i.lat,i.lon]));
    if(bounds.isValid())map.fitBounds(bounds,{paddingTopLeft:[55,125],paddingBottomRight:[55,70],maxZoom:10,animate:!matchMedia('(prefers-reduced-motion: reduce)').matches});
  }
  function focusDistrict(id){
    const district=byId.get(id);if(!district?.isAdministrative)return;
    prepareExploration();activeDistrict=id;$('#regionFilter').value=district.region;filterData();showExplorerList();
    const points=all.filter(i=>(i.id===id||descendants(id).has(i.id))&&Number.isFinite(i.lat)&&Number.isFinite(i.lon));
    if(points.length){const b=district.bounds,bounds=b?L.latLngBounds([[b[1],b[0]],[b[3],b[2]]]):L.latLngBounds(points.map(i=>[i.lat,i.lon]));map.fitBounds(bounds,{paddingTopLeft:[55,130],paddingBottomRight:[55,80],maxZoom:12,animate:!matchMedia('(prefers-reduced-motion: reduce)').matches});}
    else toast('이 지역의 지도 위치는 확인 중이에요. 목록에서 공연 기록을 남길 수 있어요.');
  }
  function exitRegion(){
    if(stageOpen)window.UniqnoteStage?.close();stageOpen=false;closeDetail();activeDistrict=null;
    $('#searchInput').value='';$('#regionFilter').value='all';$('#typeFilter').value='all';statusFilter='all';syncStatus();filterData();fitKorea();
  }
  function filterData(reset=true){
    if(reset)limit=60;
    const q=normal($('#searchInput').value),region=$('#regionFilter').value,type=$('#typeFilter').value;
    if(activeDistrict&&byId.get(activeDistrict)?.region!==region)activeDistrict=null;
    const within=activeDistrict?descendants(activeDistrict):null,structured=!q&&type==='all'&&statusFilter==='all';
    filtered=all.filter(i=>{
      if(region!=='all'&&shortRegion(i)!==region)return false;
      if(within&&!within.has(i.id))return false;
      if(region!=='all'&&i.kind==='region'&&type!=='region')return false;
      if(type!=='all'&&!(type==='restaurant'?isRestaurant(i):type==='city'?i.isAdministrative:type==='poi'?i.kind==='poi':i.kind===type||(type==='inhabited'&&i.kind==='main')))return false;
      if(statusFilter==='visited'&&!visited(i.id)||statusFilter==='wishlist'&&!record(i.id).wishlist)return false;
      if(i.legacyHidden&&!q&&statusFilter==='all'&&!visited(i.id))return false;
      if(structured){
        if(i.isAdministrative&&i.parentAdminCode&&i.parentId!==activeDistrict)return false;
        if(!activeDistrict&&isDestination(i))return false;
      }
      return !q||normal([i.name,...(tourVenue(i)?record(i.id).visits.map(v=>v.memo):[]),i.fullAdministrativeName,i.province,i.city,i.address,i.cuisine,i.menu,i.managementNo,...(i.aliases||[])].join(' ')).includes(q);
    });
    const rank=i=>i.kind==='region'?0:i.isAdministrative?1:i.kind==='poi'?2:i.kind==='village'?3:isIsland(i)?4:tourVenue(i)?5:isRestaurant(i)?6:7;
    filtered.sort((a,b)=>{
      if(q){const ae=normal(a.name)===q||normal(a.shortName)===q,be=normal(b.name)===q||normal(b.shortName)===q;if(ae!==be)return ae?-1:1;}
      if(statusFilter==='visited')return (lastVisit(b.id)?.date||'').localeCompare(lastVisit(a.id)?.date||'')||a.name.localeCompare(b.name,'ko');
      if(rank(a)!==rank(b))return rank(a)-rank(b);
      if(a.kind==='region'&&b.kind==='region')return PROVINCES.indexOf(a.region)-PROVINCES.indexOf(b.region);
      if(a.isAdministrative&&b.isAdministrative)return a.name.localeCompare(b.name,'ko')||a.region.localeCompare(b.region,'ko');
      const ai=featured.indexOf(a.name),bi=featured.indexOf(b.name);
      return (ai<0?999:ai)-(bi<0?999:bi)||(a.kind==='uninhabited')-(b.kind==='uninhabited')||a.name.localeCompare(b.name,'ko');
    });
    updateRegionExplorer();renderList();renderMarkers();renderDistrictBoundaries();
  }
  function renderList(){
    $('#resultsCount').textContent=fmt(filtered.length)+'개의 장소';
    const region=$('#regionFilter').value,groupFor=i=>isRestaurant(i)?'식당':tourVenue(i)?'공연 기록':i.isAdministrative?'시·군·구':i.kind==='poi'?'관광지·문화공간':i.kind==='village'?'마을':isIsland(i)?'섬':i.kind==='region'?'여행권역':'나의 장소';
    const counts=new Map();for(const i of filtered){const key=groupFor(i);counts.set(key,(counts.get(key)||0)+1);}let group='';
    const cityIcon='<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M3 21V9h7v12M10 21V3h11v18M1 21h22M6 12v2m0 3v2M14 7h3m-3 4h3m-3 4h3"/></svg>';
    const spotIcon='<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M4 10h16M5 10v10m4-10v10m6-10v10m4-10v10M3 21h18M3 9l9-6 9 6"/></svg>';
    const villageIcon='<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><path d="m2 11 7-6 7 6M4 10v10h10V10m-6 5h3v5M14 4l7 6v10h-4m-1-7h2m-2 3h2"/></svg>';
    const islandIcon='<svg width="25" height="23" viewBox="0 0 28 25" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M3 18c3-1 5-7 8-7 3 0 4 3 7 3 3 0 4 3 7 4M2 21c4 3 7-2 11 0s7-1 12 0M10 10l2-5 4 4"/></svg>';
    $('#islandList').innerHTML=filtered.slice(0,limit).map(i=>{
      const title=i.administrativeName||i.name,next=groupFor(i);let heading='';
      if(region!=='all'&&next!==group){group=next;heading=`<h3 class="place-group-title">${next}<span>${fmt(counts.get(next))}</span></h3>`;}
      const mark=stampSpec(lastVisit(i.id));
      const icon=visited(i.id)?(mark.logo?`<img src="${h(mark.logo)}" alt="${h(mark.label)} 방문">`:'<span class="navy-row-wordmark">해군<br>홍보단</span>'):isRestaurant(i)?wicon('food'):i.isAdministrative?cityIcon:i.kind==='poi'?spotIcon:i.kind==='village'?villageIcon:islandIcon;
      const parent=byId.get(i.parentId),locality=parent?.isAdministrative?parent.name:i.city;
      const meta=[shortRegion(i),i.kind==='main'?'':locality!==title?locality:'',kindLabel(i)].filter(Boolean).join(' · ');
      const status=i.kind==='region'?'둘러보기':i.isAdministrative?'장소 보기':visited(i.id)?'도장 '+record(i.id).visits.length:record(i.id).wishlist?'☆ 찜':'';
      return heading+`<button class="island-row ${i.kind==='region'?'region-entry':i.isAdministrative?'city-row':''} ${visited(i.id)?'visited':record(i.id).wishlist?'wishlist':''} ${selected===i.id?'selected':''}" data-island="${h(i.id)}" aria-label="${h(title+' '+placeLabel(i))}"><span class="island-icon">${icon}</span><span class="island-copy"><span class="island-name">${h(title)}</span><span class="island-meta">${h(meta)}</span>${!Number.isFinite(i.lat)||!Number.isFinite(i.lon)?'<span class="coordinate-badge">목록 기록 가능 · 위치 미확인</span>':''}</span><span class="row-status">${status}</span></button>`;
    }).join('')||`<div class="empty"><h3>이 조건에 맞는 장소가 없어요.</h3><button class="text-button" data-action="clear-place-filters">이 지역의 전체 장소</button>${activeDistrict?'<br><button class="text-button" data-action="manual-island">지도에 장소 직접 추가</button>':''}</div>`;
    $('#loadMore').hidden=limit>=filtered.length;$('#loadMore').textContent=`장소 더 보기 (${Math.min(limit,filtered.length)} / ${fmt(filtered.length)})`;
  }
  function initMap(){
    map=L.map('map',{zoomControl:true,minZoom:5,maxZoom:17,preferCanvas:true,zoomSnap:.5,maxBounds:[[30.8,121.5],[40.5,134.5]],maxBoundsViscosity:.7});
    map.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a>');
    map.createPane('atlas');map.getPane('atlas').style.zIndex=190;
    const basemap=L.geoJSON(window.BASEMAP_DATA,{pane:'atlas',interactive:false,style:{fillColor:'#c4d4ba',fillOpacity:1,color:'#728c64',weight:1.3}}).addTo(map);
    if(window.COAST_DATA)L.geoJSON(window.COAST_DATA,{pane:'atlas',interactive:false,style:{fillColor:'#b5cf88',fillOpacity:1,color:'#657c48',weight:1.1}}).addTo(map);
    map.attributionControl.addAttribution('해양수산부 · 한국섬진흥원 | <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a> · <a href="https://www.geonames.org/" target="_blank" rel="noopener">GeoNames</a> · Natural Earth · <a href="relief/SOURCES.txt" target="_blank" rel="noopener">Mapzen · USGS · NOAA</a>');
    if(window.TRAVEL_REGIONS){
      const colors=['#c3dba1','#d0dda2','#bad69e','#a8cc98','#cbdc9e','#c3d496','#a8d2a4','#d2dfa4'];
      L.geoJSON(window.TRAVEL_REGIONS,{pane:'atlas',style:feature=>({fillColor:colors[REGIONS.findIndex(r=>r.id===feature.properties.id)%colors.length]||'#c3dba1',fillOpacity:.86,color:'#84945c',weight:1.4}),onEachFeature:(feature,layer)=>{
        regionLayers.set(feature.properties.id,layer);
        layer.bindTooltip(h(byId.get(feature.properties.id)?.name||feature.properties.name||''),{sticky:true,direction:'top',offset:[0,-10],className:'map-region-name',opacity:1});
        layer.on('mouseover',()=>{if($('#regionFilter').value==='all')layer.setStyle({weight:2,color:'#4d5e49'});});
        layer.on('mouseout',()=>layer.setStyle({weight:1.4,color:'#84945c'}));
        layer.on('click',e=>{L.DomEvent.stopPropagation(e.originalEvent);if(pickLocation){pickLocation=false;$('#map').classList.remove('picking');newIslandForm(e.latlng);return;}focusRegion(feature.properties.id);});
      }}).addTo(map);
    }
    map.createPane('relief').style.zIndex=195;
    map.on('moveend zoomend',updateRelief);
    map.createPane('districts');map.getPane('districts').style.zIndex=220;
    districtLayer=L.layerGroup().addTo(map);markers=L.layerGroup().addTo(map);map.on('moveend zoomend',renderMarkers);
    map.on('click',e=>{if(pickLocation){pickLocation=false;$('#map').classList.remove('picking');newIslandForm(e.latlng);}});
    fitKorea();
    setTimeout(()=>map.invalidateSize(),120);
  }
  function renderDistrictBoundaries(){
    if(!map||!districtLayer||!window.ADMIN_BOUNDARIES)return;districtLayer.clearLayers();
    const region=$('#regionFilter').value;if(region==='all')return;
    const entries=window.ADMIN_BOUNDARIES.features.filter(f=>{const i=byId.get(f.properties.id);return i&&i.region===region&&(activeDistrict?i.id===activeDistrict||i.parentId===activeDistrict:!i.parentAdminCode);});
    L.geoJSON({type:'FeatureCollection',features:entries},{pane:'districts',style:f=>({color:'#405f61',opacity:.55,weight:f.properties.id===activeDistrict?1.5:.85,dashArray:'4 4',fillColor:'#fff',fillOpacity:f.properties.id===activeDistrict ? .04 : .015}),onEachFeature:(f,layer)=>{if(f.properties.id===activeDistrict)return;layer.bindTooltip(h(f.properties.name),{sticky:true,direction:'top',offset:[0,-10],className:'map-district-name',opacity:1});layer.on('mouseover',()=>layer.setStyle({weight:1.8,color:'#363e34',fillOpacity:.06}));layer.on('mouseout',()=>layer.setStyle({weight:.85,color:'#405f61',fillOpacity:.015}));layer.on('click',e=>{L.DomEvent.stopPropagation(e.originalEvent);if(pickLocation){pickLocation=false;$('#map').classList.remove('picking');newIslandForm(e.latlng);return;}focusDistrict(f.properties.id);});}}).addTo(districtLayer);
  }
  function fitKorea(){if(!map)return;map.fitBounds([[32.95,124.35],[38.65,132.0]],{padding:[35,42],animate:!matchMedia('(prefers-reduced-motion: reduce)').matches});}
  /* @include map-controls.inc.js */
  /* @include map-detail-runtime.inc.js */
  function lootOptions(i){
    if(i?.id==='dokdo-seodo'||i?.id==='dokdo-dongdo')return lootOptions(byId.get('kidi-479401003'));
    const local=LOOT.filter(l=>l.scope!=='game'&&((l.placeIds||[]).includes(i.id)||(l.islandIds||[]).includes(i.id)));
    if(local.length)return local;
    const chain=ancestry(i),codes=chain.filter(x=>x.isAdministrative).map(x=>x.adminCode);
    if(i.adminCode&&!codes.includes(i.adminCode))codes.unshift(i.adminCode);
    for(const code of codes){const matches=LOOT.filter(l=>l.scope!=='game'&&(l.adminCodes||[]).includes(code));if(matches.length)return matches;}
    const exact=LOOT.filter(l=>l.scope!=='game'&&!l.restrictToIslandIds&&l.region===i.region&&l.islandNames?.some(n=>i.name===n||(i.aliases||[]).includes(n))&&!(l.city&&i.city&&!i.city.includes(l.city)));
    if(exact.length)return exact;
    // Region-only visits get a sampler from that region. Exact localities keep their local matching rules.
    if(i.kind==='region'){
      const samples=LOOT.filter(l=>l.region===i.region&&l.scope!=='game'&&!l.restrictToIslandIds);
      samples.sort((a,b)=>Number(!!b.regionDefault)-Number(!!a.regionDefault));
      if(samples.length)return samples;
    }
    const postcard=codes.map(code=>lootById.get('postcard-'+code)).find(Boolean);
    return [postcard||lootById.get('memory-note')||{id:'memory-note',name:'여행의 음표',icon:'♫',category:'memory',region:'전국',scope:'game',shortDescription:'이 장소의 공연을 담은 게임 기념 카드예요.',sourceUrl:''}];
  }
  function lootFor(i){
    const options=lootOptions(i),r=record(i.id);
    return options[r.visits.filter(showVisit).length%options.length];
  }
  function inventory(){
    const bag=new Map();for(const i of all)for(const v of record(i.id).visits){
      if(!v.lootId)continue;const item=lootById.get(v.lootId)||{id:v.lootId,name:'이전 여행의 기념품',icon:'♫',category:'memory',scope:'game',region:'전국',shortDescription:'이전 버전에서 수집한 공연 기념품이에요.'};
      if(!bag.has(item.id))bag.set(item.id,{...item,count:0,places:new Set(),acquisitions:[]});
      const entry=bag.get(item.id);entry.count++;entry.places.add(i.name);entry.acquisitions.push({createdAt:v.createdAt,date:v.date,precision:v.precision,placeName:i.name});
    }
    return [...bag.values()];
  }
  function setupLootControls(){
    if($('#lootToolbar'))return;
    $('#lootGrid').insertAdjacentHTML('beforebegin',`<div class="loot-toolbar" id="lootToolbar"><label class="visually-hidden" for="lootSearch">기념품 검색</label><input class="loot-search" id="lootSearch" type="search" placeholder="수집한 기념품·지역 검색"><label class="visually-hidden" for="lootRegion">기념품 지역</label><select class="loot-filter" id="lootRegion"><option value="all">모든 지역</option>${PROVINCES.map(p=>`<option>${h(p)}</option>`).join('')}</select><label class="visually-hidden" for="lootKind">기념품 종류</label><select class="loot-filter" id="lootKind"><option value="all">모든 기념품</option><option value="specialty">실제 지역 특산품</option><option value="game">공연 기념 카드</option></select><label class="visually-hidden" for="lootOwned">수집 상태</label><select class="loot-filter" id="lootOwned"><option value="all">전체 수집 상태</option><option value="owned">수집한 카드</option><option value="missing">아직 못 모은 카드</option></select></div><p class="loot-results-count" id="lootResults" aria-live="polite"></p>`);
    $('#lootGrid').insertAdjacentHTML('afterend','<button id="lootMore" class="loot-load-more" type="button" hidden>카드 더 보기</button>');
    for(const [id,key,event] of [['lootSearch','q','input'],['lootRegion','region','change'],['lootKind','kind','change'],['lootOwned','owned','change']])$('#'+id).addEventListener(event,()=>{lootFilters[key]=$('#'+id).value;
      if(key==='owned'){
        const locked=lootFilters.owned==='missing';
        for(const [control,field,initial] of [['lootSearch','q',''],['lootRegion','region','all'],['lootKind','kind','all']]){
          const el=$('#'+control);el.disabled=locked;
          if(locked)el.value=lootFilters[field]=initial;
        }
      }
      lootLimit=36;renderLoot();});
    $('#lootMore').addEventListener('click',()=>{lootLimit+=36;renderLoot();});
  }
  function renderLoot(){
    setupLootControls();const bag=inventory(),owned=new Map(bag.map(x=>[x.id,x]));
    $('#lootSummary').innerHTML=`<strong>${bag.length}</strong> 종류 수집 <span>· ${bag.reduce((n,x)=>n+x.count,0)}개의 여행 기념품</span>`;
    const catalog=[...LOOT,...bag.filter(x=>!lootById.has(x.id))],q=normal(lootFilters.q);
    const filtersOn=!!q || lootFilters.region!=='all' || lootFilters.kind!=='all';
    const items=catalog.filter(l=>(!filtersOn||owned.has(l.id))&&(lootFilters.region==='all'||l.region===lootFilters.region)&&(lootFilters.kind==='all'||(lootFilters.kind==='game')===(l.scope==='game'))&&(lootFilters.owned==='all'||(lootFilters.owned==='owned')===owned.has(l.id))&&(!q||normal([l.name,l.originLabel,l.region,l.shortDescription].join(' ')).includes(q)));
    if(lootFilters.owned==='all')items.sort((a,b)=>Number(owned.has(b.id))-Number(owned.has(a.id)));
    $('#lootResults').textContent=`${fmt(items.length)}종의 카드`;
    const grid=$('#lootGrid');
    grid.innerHTML=items.slice(0,lootLimit).map(l=>window.UniqnoteLootCards.render(l,owned.get(l.id),catalog.indexOf(l))).join('')||'<div class="loot-empty"><h2>아직 이 조건의 카드가 없어요.</h2></div>';
    window.UniqnoteLootCards.bind(grid);$('#lootMore').hidden=lootLimit>=items.length;$('#lootMore').textContent=`카드 더 보기 (${Math.min(lootLimit,items.length)} / ${items.length})`;
  }
  function districtSouvenirs(id){
    const district=byId.get(id);if(!district)return;const items=lootOptions(district),owned=new Map(inventory().map(x=>[x.id,x]));
    openDialog(`<h2 id="dialogTitle">${h(district.name)}의 기념품</h2><div class="district-loot-preview">${items.map(l=>`<article><div>${window.UniqnoteLootCards.art(l)}</div><h3>${h(l.name)}</h3><p>${h(l.scope==='game'?'게임 속 공연 기념 카드':l.originLabel)}</p><span class="small">${owned.has(l.id)?'수집 '+owned.get(l.id).count+'개':'미수집'}</span>${l.sourceUrl?`<a href="${h(l.sourceUrl)}" target="_blank" rel="noopener">자료 출처</a>`:''}</article>`).join('')}</div><div class="form-actions"><button class="secondary" data-action="cancel-dialog">닫기</button><button class="primary" data-action="region-record" data-id="${h(id)}">이 지역에서 공연</button></div>`);
  }
  function openStageForPlace(id){
    const i=byId.get(id);if(!i||isRestaurant(i)||!window.UniqnoteStage)return;
    $('#detailPanel').hidden=true;
    const show=newestVisit(record(id).visits.filter(showVisit));
    window.UniqnoteStage.open({place:i,logo:LOGO,stamp:stampSpec(show),assets:window.GAME_ASSETS,loot:lootFor(i),visited:!!show,onRequestVisit:()=>visitForm(id),onReplay:(_place,replayedVisit)=>{const visit=replayedVisit||show;if(!visit||navyPlan(visit))return;window.UniqnoteStage.play({visit,stamp:stampSpec(visit),loot:lootById.get(visit?.lootId)||lootFor(i),replay:true});},onInfo:()=>{window.UniqnoteStage.close();if(worldMode){setOverworld(false);if(currentView!=='map')switchView('map');}selected=id;renderDetail();},onClose:()=>{stageOpen=false;syncJourney();}});
    stageOpen=true;
  }
  function selectIsland(id,fly=true,allowRegion=false,detailsOnly=false){
    setOverworld(false);
    if(!byId.has(id))return;
    if(byId.get(id).kind==='region'&&!allowRegion){focusRegion(id);return;}
    if(byId.get(id).isAdministrative&&!allowRegion){focusDistrict(id);return;}
    closeDialog();selected=id;spotlight=hereId(id);
    const chosen=byId.get(id),sameScope=id===activeDistrict||(chosen.kind==='region'&&chosen.region===$('#regionFilter').value);
    if(!filtered.some(i=>i.id===id)&&!sameScope){activeDistrict=chosen.isAdministrative?chosen.id:ancestry(chosen).find(p=>p.isAdministrative)?.id||null;$('#searchInput').value='';$('#regionFilter').value=PROVINCES.includes(chosen.region)?chosen.region:'all';$('#typeFilter').value='all';statusFilter='all';syncStatus();filterData();}
    if(currentView!=='map')switchView('map');
    document.body.classList.remove('mobile-list');$('#toggleList').setAttribute('aria-expanded','false');$('#toggleList span').textContent='장소 찾기';
    renderList();renderDetail();
    const i=byId.get(id);
    if(fly&&Number.isFinite(i.lat)&&Number.isFinite(i.lon)){
      const z=isRestaurant(i)?16:i.kind==='main'||i.areaM2>100000000?9:i.areaM2>10000000?10:12;
      const mapSize=map.getSize(),offset=mapSize.x>730?L.point(175,0):L.point(0,mapSize.y*.18);
      const target=map.unproject(map.project([i.lat,i.lon],z).add(offset),z);
      map.flyTo(target,z,{duration:.75,animate:!matchMedia('(prefers-reduced-motion: reduce)').matches});
    }else if(!isRestaurant(i)&&(!Number.isFinite(i.lat)||!Number.isFinite(i.lon)))toast('목록에는 있지만 지도 위치가 미확인인 장소예요. 도감 기록은 가능해요.',4000);
    if(!detailsOnly&&!isRestaurant(i)){
      if(hasGuide(i)){$('#detailPanel').hidden=true;openGuidePlace(id);}
      else openStageForPlace(id);
    }
  }
  function mealSummary(visits){
    const meals=visits.filter(v=>v.stampType==='meal').length,shows=visits.length-meals;
    return [meals&&'식당 도장 '+fmt(meals)+'개',shows&&'공연 도장 '+fmt(shows)+'개'].filter(Boolean).join(' · ');
  }
  function renderDetail(){
    if(!selected||!byId.has(selected))return;
    const i=byId.get(selected),r=record(i.id),seen=r.visits.length>0;
    const planOnly=seen&&r.visits.every(navyPlan);
    const coords=Number.isFinite(i.lat)&&Number.isFinite(i.lon)?`${i.lat.toFixed(5)}, ${i.lon.toFixed(5)}`:'좌표 미확인';
    const visits=[...r.visits].sort(recentVisitFirst);
    const facts=[['지역',placeLabel(i)],['종류',kindLabel(i)]];if(i.areaM2)facts.push(['면적',areaLabel(i.areaM2)]);
    if(i.population!=null)facts.push(['등록 인구',fmt(i.population)+'명']);
    if(i.landConnection)facts.push(['육지 연결',i.landConnection]);
    if(i.ferry)facts.push(['선박 운항',i.ferry]);
    if(i.management)facts.push(['관리 유형',i.management]);
    $('#detailPanel').innerHTML=`<div class="detail-topline"><span class="tag ${seen?'coral':''}">${seen?'나의 여권에 수록':kindLabel(i)}</span><button class="icon-button" data-action="close-detail" aria-label="장소 정보 닫기">×</button></div><h2>${h(i.name)}</h2><p class="detail-sub">${h(i.address||placeLabel(i))}</p>${seen?`<div class="detail-stamp">${stamp(lastVisit(i.id))}<span>${isRestaurant(i)?mealSummary(r.visits):planOnly?'해군 일정':`방문 ${r.visits.filter(showVisit).length}회`}</span></div>`:''}<div class="detail-actions"><button class="primary" data-action="visit" data-id="${h(i.id)}">${isRestaurant(i)?(mealVisits(i.id).length?'식당 도장 더 찍기':'식당 도장 찍기'):(seen&&!planOnly?'다시 공연하고 도장 찍기':'공연하고 도장 찍기')}</button><button class="secondary" data-action="wish" data-id="${h(i.id)}" aria-pressed="${r.wishlist}" aria-label="${r.wishlist?'찜 해제':'가고 싶은 장소로 찜'}">${r.wishlist?'★ 찜':'☆ 찜'}</button></div>${hasGuide(i)?`<button class="secondary full-width" data-action="place-guide" data-id="${h(i.id)}">명소 자료 보기</button>`:''}${isRestaurant(i)?foodDetails(i):''}<div class="detail-facts"><dl>${facts.map(([k,v])=>`<div><dt>${h(k)}</dt><dd>${h(v)}</dd></div>`).join('')}</dl></div><div class="detail-links">${i.sourceUrl?`<a href="${h(i.sourceUrl)}" target="_blank" rel="noopener">공식·원천 자료</a>`:''}<button class="text-button small" data-action="copy-coords" data-id="${h(i.id)}">좌표 복사</button></div><p class="small muted">${h(i.source||'')}<br>${h(coords)}${i.coordinateSource?' · '+h(i.coordinateSource):''}</p><h3>${planOnly?'해군 일정':seen?'이곳에서의 기억':'첫 번째 추억을 기다려요'}</h3>${visits.map(v=>`<article class="visit-item"><div class="visit-stamp-line">${stamp(v,'visit-mini-stamp')}<span>${h(stampSpec(v).label)}<small>${h(stampSpec(v).caption)}</small></span></div><div class="visit-head"><span class="visit-date">${h(dateLabel(v))}</span><span><button class="text-button" data-action="edit-visit" data-id="${h(i.id)}" data-visit="${h(v.id)}">수정</button> <button class="text-button" data-action="delete-visit" data-id="${h(i.id)}" data-visit="${h(v.id)}">삭제</button></span></div>${v.rating?`<span class="rating">${'★'.repeat(v.rating)}${'☆'.repeat(5-v.rating)}</span>`:''}${isRestaurant(i)&&v.eatenMenu?`<p><b>먹은 메뉴</b> ${h(v.eatenMenu)}</p>`:''}${v.with?`<p class="muted">함께: ${h(v.with)}</p>`:''}${v.memo?`<p class="visit-memo">${h(v.memo)}</p>`:''}${v.song?`<p class="song-line">♫ ${h(v.song)}</p>`:''}</article>`).join('')}${i.kind==='custom'?`<button class="danger-button full-width" data-action="delete-custom" data-id="${h(i.id)}">직접 추가한 장소 삭제</button>`:''}`;
    $('#detailPanel').hidden=false;
  }
  function closeDetail(){$('#detailPanel').hidden=true;selected=null;renderList();renderMarkers();}
  function openDialog(html){previousFocus=document.activeElement;$('#dialogBody').innerHTML=html;const dialog=$('#appDialog');if(!dialog.open)dialog.showModal();dialog.scrollTop=0;$('#dialogBody').scrollTop=0;}
  function closeDialog(){const d=$('#appDialog');if(d.open)d.close();}
  function stampChoices(v,editing,restaurant=false){
    if(restaurant&&!editing){
      const design=`<span class="seal-slot" data-seal="meal">${stamp({...v,stampType:'meal'})}</span>`;
      return `<div class="field full travel-picks meal-pick"><div class="travel-stamps">
        <button type="submit" name="imprint" value="meal" aria-label="식당 도장 찍기">${design}<strong>식당 도장 찍기</strong></button>
      </div></div>`;
    }
    const choices=[['uniqnote','유니크노트'],['navy','해군홍보단']];
    if(restaurant)choices.push(['meal','식당']);
    return `<fieldset class="field full travel-picks"><legend>${editing?'방문 도장':'도장 찍고 공연하기'}</legend>
      <div class="travel-stamps${restaurant?' dining-stamp-choices':''}">${choices.map(([type,label])=>{
        const design=`<span class="seal-slot" data-seal="${type}">${stamp({...v,stampType:type})}</span><strong>${label}</strong>`;
        return editing?`<label><input type="radio" name="stampType" value="${type}" ${(v.stampType||'uniqnote')===type?'checked':''}>${design}</label>`:
          `<button type="submit" name="imprint" value="${type}" aria-label="${label} 도장 찍기">${design}</button>`;
      }).join('')}</div>
      <div class="ticket-caption"><button type="button" class="text-button" data-action="upload-stamp-logo">로고 변경</button></div>
    </fieldset>`;
  }
  function refreshStampPreviews(){
    $$('[data-seal]').forEach(slot=>{slot.innerHTML=stamp({stampType:slot.dataset.seal,precision:$('#datePrecision').value,date:$('#dateValue').value||''});});

    const navyPreview=$('#navyLogoPreview');if(navyPreview)navyPreview.innerHTML=stamp({stampType:'navy',precision:'day',date:today()});
    const status=$('#navyLogoStatus');if(status)status.textContent=state.stampAssets.navy?'직접 등록한 로고':'대한민국해군 심벌';
    const remove=$('[data-action="remove-stamp-logo"]');if(remove)remove.hidden=!state.stampAssets.navy;
  }
  function stampLogoDialog(){
    openDialog(`<h2 id="dialogTitle">방문 도장</h2><div class="stamp-logo-grid"><section><h3>유니크노트</h3>${stamp({precision:'day',date:today()})}</section><section><h3>해군홍보단</h3><div id="navyLogoPreview"></div><p id="navyLogoStatus" aria-live="polite"></p><button class="secondary" data-action="upload-stamp-logo">로고 이미지 등록 · 변경</button><button class="text-button" data-action="remove-stamp-logo">대한민국해군 심벌로 복원</button></section><section><h3>식당</h3>${stamp({stampType:'meal',precision:'day',date:today()})}</section></div><div class="form-actions"><button class="primary" data-action="cancel-dialog">확인</button></div>`);refreshStampPreviews();
  }
  async function stampImageFromFile(file){
    if(file.size>8*1024*1024)throw new Error('8MB 이하의 로고 이미지를 선택해 주세요.');
    if(!/^image\/(png|jpeg|webp)$/.test(file.type)&&!(!file.type&&/\.(png|jpe?g|webp)$/i.test(file.name)))throw new Error('PNG·JPG·WebP 이미지 파일을 선택해 주세요.');
    const url=URL.createObjectURL(file);
    try{
      const img=await new Promise((resolve,reject)=>{const el=new Image();el.onload=()=>resolve(el);el.onerror=()=>reject(new Error('이미지를 읽을 수 없어요. 다른 로고 파일을 선택해 주세요.'));el.src=url;});
      if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>36000000)throw new Error('이미지가 너무 커요. 가로·세로를 줄인 로고를 선택해 주세요.');
      for(const side of [512,384,256]){const scale=Math.min(1,side/Math.max(img.naturalWidth,img.naturalHeight)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);const result=canvas.toDataURL('image/png');if(result.length<=850000)return cleanStampImage(result);}
      throw new Error('로고를 저장할 수 없어요. 더 작은 이미지로 다시 선택해 주세요.');
    }finally{URL.revokeObjectURL(url);}
  }
  function chooseStampLogo(){
    $('#stampLogoInput')?.remove();const input=document.createElement('input');input.type='file';input.id='stampLogoInput';input.accept='image/png,image/jpeg,image/webp';input.hidden=true;document.body.append(input);
    input.addEventListener('cancel',()=>input.remove(),{once:true});
    input.addEventListener('change',async()=>{const file=input.files[0];if(!file){input.remove();return;}try{const logo=await stampImageFromFile(file);state.stampAssets={navy:logo};const stored=save();refreshAll();refreshStampPreviews();toast(stored?'해군홍보단 로고를 등록했어요. 이전 해군홍보단 기록에도 적용돼요.':'로고를 적용했어요. 기록 관리에서 백업을 저장해 주세요.',4500);}catch(e){toast(e.message||'로고를 등록하지 못했어요.',5000);}finally{input.remove();}},{once:true});input.click();
  }
  function visitForm(id,visitId){
    const i=byId.get(id);if(!i)return;
    const existing=record(id).visits.find(v=>v.id===visitId);
    if(visitId&&!existing)return;
    const v=existing||{precision:'unknown',date:'',memo:'',with:'',song:'',rating:0};
    const restaurant=isRestaurant(i),newMeal=restaurant&&!existing;
    const returnToFood=restaurant&&$('#appDialog').open&&!!$('#foodBook');
    const resume=returnToFood&&existing&&foodListPosition(id);
    if(returnToFood)foodCleanup();
    openDialog(`<header class="visit-ticket-head"><div class="page-eyebrow">UNIQNOTE · ${restaurant?'FOOD TOUR':'TRAVEL PASS'}</div><h2 id="dialogTitle">${h(i.name)}${existing?(restaurant?' · 방문 기록 수정':' · 기억 수정'):''}</h2></header>
    <form id="visitForm" data-id="${h(id)}" data-visit="${h(visitId||'')}">
      <div class="form-grid">
        <div class="field"><label for="datePrecision">방문 날짜 <span class="muted">선택</span></label><select id="datePrecision" name="precision"><option value="unknown">날짜 없이 찍기</option><option value="year">연도만</option><option value="month">연·월</option><option value="day">연·월·일</option></select></div>
        <div class="field" id="dateField"><label for="dateValue">날짜 입력</label><input id="dateValue" name="date" value="${h(v.date)}"></div>
        ${isRestaurant(i)?`<div class="field full"><label for="eatenMenu">우리가 먹은 메뉴 <span class="muted">선택</span></label><input id="eatenMenu" name="eatenMenu" maxlength="200" placeholder="이날 주문한 메뉴" value="${h(v.eatenMenu)}"></div>`:''}
        <details class="field full visit-extras" ${existing&&(restaurant||v.memo||v.with||v.song||v.rating)?'open':''}><summary>추억 더 남기기</summary>
          <div class="form-grid">
            <div class="field full"><label for="visitMemo">한 줄 추억</label><textarea id="visitMemo" name="memo" maxlength="2000">${h(v.memo)}</textarea></div>
            <div class="field ${newMeal?'full':''}"><label for="visitWith">함께 간 사람</label><input id="visitWith" name="with" maxlength="120" value="${h(v.with)}"></div>
            ${newMeal?'':`<div class="field"><label for="visitSong">그날의 노래</label><input id="visitSong" name="song" maxlength="200" value="${h(v.song)}"></div>`}
            <div class="field full" ${existing||isRestaurant(i)?'':'hidden'}><label for="visitRating">${isRestaurant(i)?'식당 별점':'여행 별점'}</label><select id="visitRating" name="rating"><option value="0">없음</option>${[5,4,3,2,1].map(n=>`<option value="${n}" ${v.rating===n?'selected':''}>${'★'.repeat(n)}${'☆'.repeat(5-n)}</option>`).join('')}</select></div>
          </div>
        </details>
        ${stampChoices(v,!!existing,restaurant)}
      </div>
      <p class="error" id="formError" hidden></p>
      ${existing?'<div class="form-actions"><button type="button" class="secondary" data-action="cancel-dialog">취소</button><button type="submit" class="primary">기억 저장</button></div>':''}
    </form>`);
    $('#datePrecision').value=v.precision;syncDateInput(v.date);refreshStampPreviews();$('#datePrecision').addEventListener('change',()=>{syncDateInput('');refreshStampPreviews();});$('#dateValue').addEventListener('input',refreshStampPreviews);$$('input[name="stampType"]').forEach(input=>input.addEventListener('change',refreshStampPreviews));
    if(resume)$('#visitForm [data-action="cancel-dialog"]').onclick=e=>{e.stopPropagation();foodHome(true,'',resume);};
    $('#visitForm').addEventListener('submit',e=>{
      e.preventDefault();if(!existing&&!e.submitter?.value)return;const f=new FormData(e.target),precision=String(f.get('precision')),date=precision==='unknown'?'':String(f.get('date')||'');
      if(!validDate(date,precision)){$('#formError').hidden=false;$('#formError').textContent='존재하는 과거·오늘 날짜를 입력해 주세요. 정확히 기억나지 않으면 날짜 범위를 바꿀 수 있어요.';return;}
      const stampType=newMeal?'meal':String(existing?f.get('stampType')||existing.stampType:e.submitter.value);
      if(!['uniqnote','navy'].includes(stampType)&&!(restaurant&&stampType==='meal'))return;
      const visit=cleanVisit({...v,id:existing?.id||(newMeal?'meal-':'')+uid(),precision,date,stampType,
        eatenMenu:restaurant?f.get('eatenMenu')??v.eatenMenu:'',memo:f.get('memo')??v.memo,
        with:f.get('with')??v.with,song:f.get('song')??v.song,
        rating:f.get('rating')??v.rating,createdAt:existing?.createdAt||new Date().toISOString()});
      if(restaurant&&existing&&cloudEnabled()&&diningWireId(visit).length>100){
        $('#formError').hidden=false;$('#formError').textContent='이전 기록의 ID가 길어서 도장 종류를 바꿀 수 없어요. 기존 도장을 선택해 주세요.';return;
      }
      const r=record(id);
      if(!existing&&(r.visits.length>=500||stats().visits.length>=30000)){$('#formError').hidden=false;$('#formError').textContent='기록 한도에 도달했어요. 기록을 백업한 뒤 일부를 정리해 주세요.';return;}
      if(restaurant){
        if(existing)r.visits=r.visits.map(x=>x.id===existing.id?visit:x);
        else r.visits.push(visit);
        state.records[id]=r;
        const stored=save();
        refreshAll();
        const message=stored?(existing?'식당 기록을 수정했어요.':'식당 도장을 찍었어요.'):'저장 대기 중이에요. 기록 관리에서 백업해 주세요.';
        if(returnToFood)foodHome(true,message,resume);
        else {closeDialog();if(stored)toast(message);}
        return;
      }
      if(existing){r.visits=r.visits.map(x=>x.id===existing.id?visit:x);state.records[id]=r;save();closeDialog();refreshAll();toast('추억을 수정했어요.');}
      else{
        const loot=lootFor(i);visit.lootId=loot.id;visit.performed=true;closeDialog();
        if(!stageOpen)openStageForPlace(id);
        let committed=false;
        window.UniqnoteStage.play({visit,stamp:stampSpec(visit),loot,onComplete:()=>{if(committed)return;committed=true;const current=record(id);if(!current.visits.some(v=>v.id===visit.id))current.visits.push(visit);state.records[id]=current;const stored=save();refreshAll();return stored;}});
      }
    });
  }
  function syncDateInput(value){
    const precision=$('#datePrecision').value,input=$('#dateValue'),field=$('#dateField');field.hidden=precision==='unknown';input.required=precision!=='unknown';
    input.type=precision==='day'?'date':precision==='month'?'month':precision==='year'?'number':'text';
    input.min=precision==='day'?'1800-01-01':precision==='month'?'1800-01':'1800';input.max=precision==='day'?today():precision==='month'?today().slice(0,7):today().slice(0,4);input.value=value||'';
    if(precision==='year'){input.placeholder='예: 2018';input.inputMode='numeric';}else input.placeholder='';
  }
  function celebrate(i,v,before){
    clearTimeout(celebrateTimer);const count=stats().tour.count,newLevel=levels.find(l=>l[0]>before&&l[0]<=count);
    $('#celebration').innerHTML=`<div class="celebration-card">${stamp(v,'pulse-stamp')}<h2>${h(i.name)}, 기억에 저장.</h2><p>${newLevel?'새 칭호: '+h(newLevel[1]):'또 하나의 섬 이야기가 쌓였어요.'}</p></div>`;
    $('#celebration').hidden=false;$('#celebration').style.animation='none';void $('#celebration').offsetWidth;$('#celebration').style.animation='';celebrateTimer=setTimeout(()=>$('#celebration').hidden=true,2450);
  }
  function filterPassport(button){
    passportFilter=button.dataset.kind;
    for(const item of $$('#passportStats [data-kind]'))item.setAttribute('aria-pressed',String(item===button));
    renderPassport();enhanceAlbum('passport');
  }
  function renderPassport(){
    const items=[];
    for(const i of stats().islands){
      const visits=record(i.id).visits.filter(v=>passportFilter==='all'||passportFilter===(navyPlan(v)?'navy':v.stampType==='meal'?'meal':'show'));
      if(visits.length)items.push({i,visits,v:newestVisit(visits)});
    }
    items.sort((a,b)=>(passportFilter==='navy'?-1:1)*(b.v.date||'').localeCompare(a.v.date||'')||a.i.name.localeCompare(b.i.name,'ko'));
    const grid=$('#passportGrid');
    if(!items.length){
      const meals=passportFilter==='meal';
      grid.innerHTML=`<div class="passport-empty"><div class="empty-icon">♧</div>
        <h2>${meals?'첫 식당 도장을 남겨 볼까요?':'첫 페이지를 채워볼까요?'}</h2>
        ${meals?'<button class="secondary" data-action="food-home">식당 찾기</button>':'<button class="secondary" data-view="map">지도에서 장소 찾기</button>'}</div>`;
      return;
    }
    grid.innerHTML=items.map(({i,visits,v},n)=>`<button class="stamp-card" data-action="open-record" data-id="${h(i.id)}">
      <span class="stamp-card-top"><span>${h(stampSpec(v).caption)}</span><span>${String(n+1).padStart(3,'0')}</span></span>
      ${stamp(v)}<h3>${h(i.name)}</h3><p>${h(shortRegion(i)+' '+(i.city||''))} · ${visits.every(navyPlan)?'계획':visits.filter(x=>!navyPlan(x)).length+'회 방문'}</p>
      <span class="passport-stamp-types">${[...new Set(visits.map(x=>stampSpec(x).label))].map(label=>`<span>${h(label)}</span>`).join('')}</span>
      ${v.stampType==='meal'&&v.eatenMenu?`<p class="meal-menu">${h(v.eatenMenu)}</p>`:''}
      ${v.memo?`<p class="card-memo">${h(v.memo.slice(0,95))}</p>`:''}
      ${v.song?`<div class="song-tag">♫ ${h(v.song)}</div>`:''}</button>`).join('');
  }
  function badges(){const s=stats().tour;return [
    {name:'첫 발자국',desc:'첫 번째 장소에 도장을 남기기',icon:'◉',n:s.count,goal:1},
    {name:'작은 항해',desc:'서로 다른 장소 5곳의 기억 모으기',icon:'⛵',n:s.count,goal:5},
    {name:'나만의 군도',desc:'서로 다른 장소 15곳 다녀오기',icon:'◈',n:s.count,goal:15},
    {name:'여행의 음악가',desc:'서로 다른 장소 30곳 다녀오기',icon:'❋',n:s.count,goal:30},
    {name:'투어 마에스트로',desc:'서로 다른 장소 100곳 다녀오기',icon:'♜',n:s.count,goal:100},
    {name:'넓어지는 지도',desc:'3개 지역의 장소에 도장 남기기',icon:'⌖',n:s.regions,goal:3},
    {name:'다시 만난 섬',desc:'한 번 갔던 곳을 다시 방문하기',icon:'↻',n:s.repeats,goal:1},
    {name:'여행의 사운드트랙',desc:'여행 기억 3개에 노래 제목 적기',icon:'♫',n:s.songs,goal:3},
    {name:'기억을 쓰는 사람',desc:'여행 기억 5개에 추억 메모 남기기',icon:'✎',n:s.memos,goal:5},
    {name:'시간을 건너온 항해',desc:'서로 다른 3개 연도의 여행 기록하기',icon:'◷',n:s.years,goal:3}
  ];}
  function renderCollections(){
    $('#badgesGrid').innerHTML=badges().map(b=>`<article class="badge-card ${b.n>=b.goal?'unlocked':'locked'}"><div class="badge-emblem">${b.icon}</div><h3>${b.name}</h3><p>${b.desc}</p><div class="progress"><span style="width:${Math.min(100,b.n/b.goal*100)}%"></span></div><div class="badge-status"><span>${b.n>=b.goal?'획득한 컬렉션':'아직 발견하는 중'}</span><span>${Math.min(b.n,b.goal)} / ${b.goal}</span></div></article>`).join('');
    $('#regionProgress').innerHTML=[...new Set(all.map(shortRegion))].sort((a,b)=>PROVINCES.indexOf(a)-PROVINCES.indexOf(b)).map(region=>{const a=all.filter(i=>shortRegion(i)===region),n=a.filter(i=>visited(i.id)).length;return `<article class="region-card"><div class="region-top"><h3>${h(region)}</h3><span>${n} / ${fmt(a.length)}개 · ${(n/a.length*100).toFixed(1)}%</span></div><div class="progress"><span style="width:${n/a.length*100}%"></span></div></article>`;}).join('');
  }
  function switchView(view){
    setOverworld(false);
    if(!['map','passport','loot','collections'].includes(view))return;currentView=view;document.body.classList.remove('mobile-list');
    $('#sidebar').hidden=view!=='map';$('#mapView').hidden=view!=='map';$('#passportView').hidden=view!=='passport';$('#collectionsView').hidden=view!=='collections';$('#lootView').hidden=view!=='loot';
    $$('.nav-button').forEach(b=>{const active=b.dataset.view===view;b.classList.toggle('active',active);if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
    if(view==='map')setTimeout(()=>{map?.invalidateSize();renderMarkers();},30);else if(view==='passport')renderPassport();else if(view==='loot')renderLoot();else renderCollections();
    enhanceAlbum(view);
  }
  function refreshAll(){metrics();filterData(false);if(selected&&!stageOpen)renderDetail();if(currentView==='passport')renderPassport();if(currentView==='collections')renderCollections();if(currentView==='loot')renderLoot();enhanceAlbum(currentView);syncJourney();}
  function confirmAction(title,body,label,fn){openDialog(`<h2 id="dialogTitle">${h(title)}</h2><p>${h(body)}</p><div class="form-actions"><button class="secondary" data-action="cancel-dialog">취소</button><button class="danger-button" id="confirmButton">${h(label)}</button></div>`);$('#confirmButton').addEventListener('click',()=>{closeDialog();fn();});}
  function manageDialog(){
    openDialog(`<h2 id="dialogTitle">기록 관리</h2>
      <p class="uqRecordLine"><strong>${h(state.owner)}</strong><span role="status" id="uqManageState">${h($('#saveStatus').textContent)}</span></p>
      <div class="manage-grid"><button type="button" class="secondary" data-action="food-home">내 식당 · 목록 가져오기</button>${canConnect?'<button type="button" class="secondary" data-action="sync-settings">공동 여권 설정</button>':''}<button class="secondary" data-action="export-json">기록 백업 · JSON</button><button class="secondary" data-action="import-json">백업 불러오기</button><button class="secondary" data-action="export-html">기록 담은 HTML 저장</button><button class="secondary" data-action="export-csv">방문 목록 · CSV</button><button class="secondary" data-action="stamp-logos">방문 도장 · 로고 등록</button><button class="secondary" data-action="owner">여권 이름 바꾸기</button><button class="secondary" data-action="manual-island">지도에 장소 직접 추가</button><button class="secondary" data-action="help">여행 수첩</button></div>
      ${cloudEnabled()?'':'<div class="danger-zone"><button class="text-button" data-action="reset">여행 기록 초기화</button></div>'}
      <details id="uqNotice"><summary>이용 안내</summary>
        <p>${cloudEnabled()?'방문 기록과 식당은 로그인 없이 함께 보고 수정할 수 있어요. 등록한 도장 로고는 이 기기에만 보여요.':'현재 기록은 이 기기에만 저장돼요.'}</p>
        <p>그림 지도의 거리와 섬 크기는 실제와 다를 수 있어요. 백업에는 메모도 포함돼요.</p>
        <p>시작 화면과 지도 로고에는 Futura Medium을 사용했어요. 한글은 본명조, 넥슨 Lv.2 고딕, 본고딕으로 구성했어요.</p>
        <button type="button" class="text-button" data-action="sources">자료와 수록 범위 ›</button>
      </details>`);
  }
  function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
  function exportJSON(){download(new Blob([JSON.stringify({...state,exportedAt:new Date().toISOString()},null,2)],{type:'application/json;charset=utf-8'}),'Uniqnote_Island_Backup_'+today()+'.json');toast('백업 파일을 내려받았어요.');}
  function exportHTML(){
    const clone=document.documentElement.cloneNode(true);
    clone.querySelectorAll('#uqMusicDock,script[src*="youtube.com/"]').forEach(el=>el.remove());
    clone.querySelector('#journey')?.remove();clone.querySelector('#fieldGuide')?.remove();clone.querySelectorAll('#appMain,.app-header').forEach(el=>el.removeAttribute('inert'));
    clone.querySelector('#initial-state').textContent=JSON.stringify({...state,exportedAt:new Date().toISOString()}).replace(/</g,'\\u003c');
    clone.querySelector('#map').innerHTML='';clone.querySelector('#map').removeAttribute('class');clone.querySelector('#map').removeAttribute('style');
    clone.querySelector('#islandList').innerHTML='';clone.querySelector('#detailPanel').innerHTML='';clone.querySelector('#detailPanel').hidden=true;
    clone.querySelector('#dialogBody').innerHTML='';clone.querySelector('#appDialog').removeAttribute('open');clone.querySelector('#toast').textContent='';clone.querySelector('#toast').classList.remove('show');clone.querySelector('#celebration').innerHTML='';clone.querySelector('#celebration').hidden=true;
    clone.querySelector('body').className='opening-tour';clone.querySelector('#searchInput').value='';clone.querySelector('#regionFilter').value='all';clone.querySelector('#typeFilter').value='all';clone.querySelector('#lootGrid').innerHTML='';
    clone.querySelectorAll('script[data-runtime-only],script[src*="dapi.kakao.com/"],script[src*="kakaocdn.net/"],.map-extra,.atlas-tools,.atlas-actions,#atlasOptions,#typeFilter option[value=restaurant],#typeFilter option[value=custom],#typeFilter option[value=region],#typeFilter option[value=city],#typeFilter option[value=poi],#typeFilter option[value=village],#regionExplorer,#lootToolbar,.collection-tip,#lootResults,#lootMore,#backupFileInput,#stampLogoInput,.uniqnote-stage,.stage-overlay,#uniqnoteStage,.uq-stage,.uq-stage-overlay').forEach(n=>n.remove());
    clone.querySelectorAll('.leaflet-tooltip-pane,.leaflet-popup-pane').forEach(n=>n.remove());
    download(new Blob(['<!doctype html>\n'+clone.outerHTML],{type:'text/html;charset=utf-8'}),'Uniqnote_Island_Passport_'+today()+'.html');toast('방문 기록을 담은 HTML을 내려받았어요.');
  }
  function exportCSV(){
    const rows=[['장소 ID','장소 이름','지역','방문 날짜','날짜 범위','동행','추억','사운드트랙','별점','도장 종류','식당명','식당 주소','대표 메뉴','지도 링크','위도','경도','음식 종류','먹은 메뉴','저장 목록']];
    for(const i of all)for(const v of record(i.id).visits)rows.push([i.id,i.name,placeLabel(i),v.date,{day:'연월일',month:'연월',year:'연도',unknown:'미상'}[v.precision],v.with,v.memo,v.song,v.rating||'',stampSpec(v).label,...(isRestaurant(i)?[i.name,i.address,i.menu,i.mapUrl,i.lat,i.lon,i.cuisine||'',v.eatenMenu||'',foodListsFor(i.id).join(' · ')]:['','','','','','','','',''])]);
    const q=x=>'"'+String(x??'').replace(/^(?:[\s\u0000-\u001f]*[=+@-]|[\t\r\n])/,"'$&").replaceAll('"','""')+'"';
    download(new Blob(['\ufeff'+rows.map(row=>row.map(q).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}),'Uniqnote_Island_Visits_'+today()+'.csv');toast('방문 목록을 내려받았어요.');
  }
  function chooseImport(){
    $('#backupFileInput')?.remove();const input=document.createElement('input');input.type='file';input.id='backupFileInput';input.accept='.json,application/json';input.hidden=true;document.body.appendChild(input);
    input.addEventListener('change',async()=>{
      const file=input.files[0];if(!file)return;
      try{
        if(file.size>20*1024*1024)throw new Error('20MB 이하의 백업 파일을 선택해 주세요.');
        const incoming=sanitizeState(JSON.parse(await file.text()));const count=Object.values(incoming.records).filter(r=>r.visits.length).length;
        openDialog(`<h2 id="dialogTitle">백업을 합칠까요?</h2><p><b>${h(incoming.owner)}</b>의 여권에서 ${count}곳의 방문 기록을 찾았어요. 현재 기록을 유지하면서 새로운 기록을 합쳐요. 같은 방문은 백업 내용을 적용해요.</p>${incoming.stampAssets.navy?'<p class="small muted">백업에 담긴 해군홍보단 로고도 함께 적용돼요.</p>':''}<div class="form-actions"><button class="secondary" data-action="cancel-dialog">취소</button><button class="primary" id="mergeBackup">기록 합치기</button></div>`);
        $('#mergeBackup').addEventListener('click',()=>{
          try{
            const candidate=structuredClone(state),m=new Map(candidate.customIslands.map(i=>[i.id,i]));for(const i of incoming.customIslands)m.set(i.id,i);candidate.customIslands=[...m.values()];
            for(const [id,r] of Object.entries(incoming.records)){const cur=candidate.records[id]||{wishlist:false,visits:[]},vs=new Map(cur.visits.map(v=>[v.id,v]));for(const v of r.visits)vs.set(v.id,v);candidate.records[id]={wishlist:cur.wishlist||r.wishlist,visits:[...vs.values()]};}
            const lists=new Map(candidate.foodLists.map(l=>[l.id,l]));
            for(const l of incoming.foodLists){
              const old=lists.get(l.id);
              lists.set(l.id,{...l,placeIds:[...new Set([...(old?.placeIds||[]),...l.placeIds])]});
            }
            if(lists.size>100)throw Error('저장 목록은 100개까지 합칠 수 있어요.');
            candidate.foodLists=[...lists.values()];
            if(incoming.stampAssets.navy)candidate.stampAssets={navy:incoming.stampAssets.navy};
            if(stats().count===0||candidate.owner==='유니크노트')candidate.owner=incoming.owner;
            state=sanitizeState(candidate);rebuild();save();populateRegions();closeDialog();refreshAll();toast('백업 기록을 합쳤어요.');
          }catch(e){toast(e.message||'기록을 합칠 수 없어요. 기존 기록은 유지돼요.',6000);}
        });
      }catch(e){toast(e.message||'백업 파일을 읽을 수 없어요.',6500);}
    });input.click();
  }
  function ownerForm(){openDialog(`<h2 id="dialogTitle">누구의 여행 도감인가요?</h2><form id="ownerForm"><div class="field"><label for="ownerInput">여권 이름</label><input id="ownerInput" maxlength="40" required value="${h(state.owner)}"></div><div class="form-actions"><button class="primary" type="submit">이름 저장</button></div></form>`);$('#ownerForm').addEventListener('submit',e=>{e.preventDefault();const v=$('#ownerInput').value.trim();if(!v)return;state.owner=v;save();metrics();closeDialog();toast('여권 이름을 바꿨어요.');});}
  function sourcesDialog(){
    const noCoords=DATA.filter(i=>!Number.isFinite(i.lat)||!Number.isFinite(i.lon)).length;
    const actual=LOOT.filter(l=>l.scope!=='game').length,postcards=LOOT.filter(l=>l.scope==='game').length;
    openDialog(`<div class="page-eyebrow">ABOUT THIS ATLAS</div><h2 id="dialogTitle">자료와 수록 범위</h2><p><b>${fmt(DATA.length)}곳의 여행 장소</b>를 담았어요. 수집률은 이 여권에 수록된 목록을 기준으로 계산해요. 개인적으로 추가한 장소는 별도예요.</p><ul class="source-list"><li>지형 음영 · <a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noopener">Mapzen Terrain Tiles</a><br>GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey. Global ETOPO1 terrain data from the U.S. National Oceanic and Atmospheric Administration.</li><li>독도 동도·서도 <a href="https://dokdo.mofa.go.kr/kor/introduce/location.jsp" target="_blank" rel="noopener">외교부 독도</a> · <a href="https://nationalatlas.ngii.go.kr/pages/page_415.php" target="_blank" rel="noopener">대한민국 국가지도집</a></li><li><b>전국 시·군·구 ${fmt(META.administrativeCount)}개 탐색 항목</b><br>행정안전부 법정동 코드 전체자료의 ‘존재’ 항목을 전수 대조했어요. 배포본 기준일은 ${h(META.adminSourceDate)}이에요. 기초자치단체 ${META.autonomousMunicipalities}개, 일반구 ${META.nonAutonomousDistricts}개, 제주 행정시 2개와 세종 단층 항목 1개를 구분해서 담았어요. 일반구는 부모 시 안에서 펼쳐져요.<br><a href="https://www.code.go.kr/stdcode/regCodeL.do" target="_blank" rel="noopener">행정안전부 법정동 코드</a></li><li><b>관광지·체험마을 ${fmt(META.poiCount)}곳</b><br>전국 관광지·농어촌체험휴양마을·박물관미술관 표준자료와 확인된 공식 관광자료를 연결했어요. 중복은 합쳤고 주소와 좌표가 맞지 않는 항목은 제외했어요. 우리나라의 모든 관광지·모든 마을을 망라한 목록은 아니에요.<br><a href="https://www.data.go.kr/data/15021141/standard.do" target="_blank" rel="noopener">관광지 표준자료</a> · <a href="https://www.data.go.kr/data/15013113/standard.do" target="_blank" rel="noopener">체험휴양마을 표준자료</a> · <a href="https://www.data.go.kr/data/15017323/standard.do" target="_blank" rel="noopener">박물관미술관 표준자료</a></li><li><b>공식 섬 ${fmt(META.islandCount)}개</b><br>한국섬진흥원 유인섬 ${fmt(META.inhabitedCount)}개, 해양수산부 무인도서 ${fmt(META.uninhabitedCount)}개와 여행 기록용 제주 본도를 수록했어요. 무인도 관리 유형은 입도 허가를 뜻하지 않아요.<br><a href="https://kidi.re.kr/islandStatis" target="_blank" rel="noopener">한국섬진흥원</a> · <a href="https://uii.mof.go.kr/UII/mn/repo/stt/view.do" target="_blank" rel="noopener">해양수산부</a></li><li><b>여행권역과 현재 행정명</b><br>익숙하게 여행할 수 있도록 17개 여행권역을 유지했어요. 전남·광주 여행권역은 현재의 전남광주통합특별시 안에서 나누어 보여요. 여행권역 수와 현재 광역행정구역 수는 달라요. 기존 여권의 장소 ID와 방문 기록은 유지해요.</li><li><b>지역별 전리품</b><br>산지와 출처가 확인된 실제 지역 기념품 ${actual}종, 게임 속 공연 기념 카드 ${postcards}종이에요. 실제 특산품은 해당 산지에 연결하고, 자료가 확인되지 않은 지역에는 그 지역의 공연 엽서를 지급해요. 카드 뒷면에서 출처와 여행 날짜를 볼 수 있어요.</li><li><b>위치·지도</b><br>${h(META.coordinateNote||'')} ${noCoords?'좌표가 미확인된 '+noCoords+'곳은 목록에서 기록할 수 있고 지도에는 표시하지 않아요.':''}<br><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors · ODbL</a> / <a href="https://www.geonames.org/about.html" target="_blank" rel="noopener">GeoNames · CC BY 4.0</a> / <a href="https://www.naturalearthdata.com/about/terms-of-use/" target="_blank" rel="noopener">Natural Earth · Public domain</a></li><li>식당 정보와 사진 <a href="https://www.data.go.kr/data/15101578/openapi.do" target="_blank" rel="noopener">한국관광공사 TourAPI</a> · <a href="https://www.data.go.kr/data/15084242/fileData.do" target="_blank" rel="noopener">부산광역시</a> · <a href="https://www.data.go.kr/data/15098046/fileData.do" target="_blank" rel="noopener">서울관광재단</a></li><li>식당 정보는 수록 시점 기준이에요. 분류가 없는 곳은 상호와 메뉴로 음식 종류를 추정해요. 카카오맵 검색은 <a href="https://apis.map.kakao.com/" target="_blank" rel="noopener">카카오맵 오픈 API</a>로 장소 정보를 조회해요. 카카오맵에서 받은 정보 중에는 장소 링크만 저장해요. 다른 지도 검색은 <a href="https://photon.komoot.io/" target="_blank" rel="noopener">Photon</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors · ODbL</a></li></ul><p class="note-callout">업데이트 ${h(META.gameUpdatedAt)}. 데이터는 HTML에 담긴 고정본이에요. ${h(META.adminSourceDate)} 배포본 이후의 모든 행정 변경을 실시간 반영하는 지도는 아니에요. 대표 좌표와 단순화한 경계는 게임 탐색용이에요.</p><div class="form-actions">${noCoords?'<button class="secondary" data-action="unmapped">위치 미확인 '+noCoords+'곳 보기</button>':''}<button class="secondary" data-action="download-data">수록 데이터 JSON</button><button class="primary" data-action="cancel-dialog">확인</button></div>`);
  }
  /* @include handbook.inc.js */
  function newIslandForm(latlng){
    const current=byId.get(activeDistrict),defaultRegion=current?.region||($('#regionFilter').value!=='all'?$('#regionFilter').value:PROVINCES[0]);
    openDialog(`<h2 id="dialogTitle">이곳에 나만의 장소 추가</h2><p>${latlng.lat.toFixed(5)}, ${latlng.lng.toFixed(5)}</p><form id="newIslandForm"><div class="field"><label for="newIslandName">장소 이름</label><input id="newIslandName" required maxlength="100"></div><div class="field"><label for="newIslandRegion">여행권역</label><select id="newIslandRegion">${[...PROVINCES,'기타'].map(r=>`<option ${r===defaultRegion?'selected':''}>${h(r)}</option>`).join('')}</select></div><div class="field"><label for="newIslandDistrict">시·군·구 <span class="muted">선택</span></label><select id="newIslandDistrict"></select></div><p class="error" id="customError" hidden></p><div class="form-actions"><button class="secondary" type="button" data-action="cancel-dialog">취소</button><button class="primary" type="submit">추가하기</button></div></form>`);
    const fillDistricts=()=>{const choices=all.filter(i=>i.isAdministrative&&i.region===$('#newIslandRegion').value).sort((a,b)=>(a.fullAdministrativeName||a.name).localeCompare(b.fullAdministrativeName||b.name,'ko'));$('#newIslandDistrict').innerHTML='<option value="">지정하지 않음</option>'+choices.map(i=>`<option value="${h(i.id)}">${h((i.parentAdminCode?byId.get(i.parentId)?.name+' ':'')+i.name)}</option>`).join('');if(current&&current.region===$('#newIslandRegion').value)$('#newIslandDistrict').value=current.id;};
    fillDistricts();$('#newIslandRegion').addEventListener('change',fillDistricts);
    $('#newIslandForm').addEventListener('submit',e=>{e.preventDefault();const name=$('#newIslandName').value.trim(),region=$('#newIslandRegion').value,parent=byId.get($('#newIslandDistrict').value);if(!name)return;
      if(latlng.lat<31||latlng.lat>40||latlng.lng<123||latlng.lng>133){$('#customError').hidden=false;$('#customError').textContent='대한민국 주변 지도 범위 안에서 위치를 골라 주세요.';return;}
      if(state.customIslands.length>=1000){$('#customError').hidden=false;$('#customError').textContent='추가 장소는 최대 1,000개까지 기록할 수 있어요.';return;}
      const i={id:'custom-'+uid(),name,lat:+latlng.lat.toFixed(6),lon:+latlng.lng.toFixed(6),province:parent?.province||region,region,city:parent?.name||'',parentId:parent?.id||null,adminCode:parent?.adminCode||null,kind:'custom',source:'직접 추가',sourceUrl:'',address:''};
      if(state.customIslands.length>=1000){toast('직접 추가한 장소는 식당을 포함해 1,000곳까지 저장할 수 있어요.');return;}
      state.customIslands.push(i);rebuild();save();populateRegions();closeDialog();activeDistrict=parent?.id||null;$('#typeFilter').value='all';$('#regionFilter').value=region==='기타'?'all':region;$('#searchInput').value='';statusFilter='all';syncStatus();refreshAll();selectIsland(i.id);toast('나만의 장소를 지도에 추가했어요.');});
  }
  function toggleTiles(){
    if(baseTiles){map.removeLayer(baseTiles);baseTiles=null;updateRelief();return;}
    if(location.protocol==='file:'){toast('거리 지도는 웹 주소에서 열었을 때 사용할 수 있어요. 이 파일에서는 내장 여권 지도를 사용해 주세요.',6000);return;}
    tileErrors=0;baseTiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>'}).addTo(map);updateRelief();
    baseTiles.on('tileerror',()=>{if(++tileErrors===4){toast('거리 지도를 불러오지 못했어요. 내장 지도로 전환해요.',4500);if(baseTiles){map.removeLayer(baseTiles);baseTiles=null;updateRelief();}}});
  }
  function syncStatus(){$$('[data-status]').forEach(b=>{const a=b.dataset.status===statusFilter;b.classList.toggle('active',a);b.setAttribute('aria-pressed',String(a));});}
  function randomIsland(mode){
    if(mode==='memory'){const a=stats().islands;if(!a.length){toast('방문 도장을 찍으면 추억을 뽑을 수 있어요.');return;}selectIsland(a[Math.floor(Math.random()*a.length)].id,true,true);return;}
    const eligible=all.filter(i=>!i.legacyHidden&&!visited(i.id)&&(i.kind==='inhabited'||i.kind==='main'||i.isAdministrative||i.kind==='poi'||i.kind==='village')&&Number.isFinite(i.lat)&&Number.isFinite(i.lon));const wishes=eligible.filter(i=>record(i.id).wishlist),pool=wishes.length?wishes:eligible;
    if(!pool.length){toast('새로운 여행 후보를 모두 방문했어요.');return;}
    $('#searchInput').value='';$('#regionFilter').value='all';$('#typeFilter').value='all';statusFilter='all';syncStatus();filterData();selectIsland(pool[Math.floor(Math.random()*pool.length)].id);toast('다음 항해의 후보! 실제 방문 조건은 공식 자료에서 확인해 주세요.',4000);
  }
  const actions={
    'food-home':()=>foodHome(),'food-lists':b=>foodListPicker(b.dataset.id),'food-edit':b=>foodEdit(b.dataset.id),
    'scope-guide':b=>openGuideIndex(b.dataset.id),'place-guide':b=>openGuidePlace(b.dataset.id),
    'exit-region':exitRegion,'focus-region':b=>focusRegion(b.dataset.id),'focus-district':b=>focusDistrict(b.dataset.id),'district-souvenirs':b=>districtSouvenirs(b.dataset.id),'region-record':b=>selectIsland(b.dataset.id,false,true),
    'clear-place-filters':()=>{$('#searchInput').value='';$('#typeFilter').value='all';statusFilter='all';syncStatus();filterData();},
    unmapped:()=>openDialog('<h2 id="dialogTitle">위치 미확인 장소</h2>'+DATA.filter(i=>!Number.isFinite(i.lat)||!Number.isFinite(i.lon)).map(i=>`<button class="island-row" data-island="${h(i.id)}"><span class="island-copy"><span class="island-name">${h(i.name)}</span><span class="island-meta">${h(placeLabel(i))}</span></span></button>`).join('')),
    manage:manageDialog,'sync-settings':syncDialog,sources:sourcesDialog,help:helpDialog,owner:ownerForm,'stamp-logos':stampLogoDialog,'upload-stamp-logo':chooseStampLogo,'remove-stamp-logo':()=>{state.stampAssets={navy:''};save();refreshAll();refreshStampPreviews();toast('대한민국해군 심벌로 복원했어요.');},'cancel-dialog':closeDialog,'close-detail':closeDetail,
    visit:b=>visitForm(b.dataset.id),'edit-visit':b=>visitForm(b.dataset.id,b.dataset.visit),
    wish:b=>{const id=b.dataset.id,r=record(id);r.wishlist=!r.wishlist;state.records[id]=r;save();refreshAll();toast(r.wishlist?'가고 싶은 장소에 담았어요.':'찜을 해제했어요.');},
    'delete-visit':b=>confirmAction('이 방문 도장을 지울까요?',mealVisits(b.dataset.id).some(v=>v.id===b.dataset.visit)?'이날의 메뉴·별점·동행·메모도 함께 지워져요.':'이 날짜의 동행·메모·노래·전리품도 함께 지워져요.','방문 기록 삭제',()=>{const r=record(b.dataset.id);r.visits=r.visits.filter(v=>v.id!==b.dataset.visit);state.records[b.dataset.id]=r;save();refreshAll();toast('선택한 방문 기록을 지웠어요.');}),
    'delete-custom':b=>confirmAction('직접 추가한 장소를 지울까요?','이 장소의 방문 기록과 찜도 함께 지워져요.','장소와 기록 삭제',()=>{state.customIslands=state.customIslands.filter(i=>i.id!==b.dataset.id);delete state.records[b.dataset.id];rebuild();closeDetail();save();populateRegions();refreshAll();}),
    'export-json':exportJSON,'export-html':exportHTML,'export-csv':exportCSV,'import-json':chooseImport,
    'manual-island':()=>{closeDialog();if(stageOpen)window.UniqnoteStage?.close();stageOpen=false;switchView('map');closeDetail();document.body.classList.remove('mobile-list');$('#toggleList').setAttribute('aria-expanded','false');$('#toggleList span').textContent='장소 찾기';pickLocation=true;$('#map').classList.add('picking');toast('원하는 장소의 위치를 지도에서 클릭해 주세요. Esc로 취소할 수 있어요.',7000);},
    'download-data':()=>{download(new Blob([JSON.stringify({metadata:META,islands:DATA},null,2)],{type:'application/json;charset=utf-8'}),'Uniqnote_Island_Dataset.json');toast('수록 데이터를 내려받았어요.');},
    'reset-filters':exitRegion,'passport-kind':filterPassport,'open-record':b=>selectIsland(b.dataset.id,true,true,true),
    'copy-coords':async b=>{const i=byId.get(b.dataset.id);if(!Number.isFinite(i.lat)||!Number.isFinite(i.lon)){toast('확인된 좌표가 없어요.');return;}const text=i.lat.toFixed(6)+', '+i.lon.toFixed(6);try{await navigator.clipboard.writeText(text);toast('좌표를 복사했어요.');}catch{openDialog(`<h2 id="dialogTitle">섬 좌표</h2><p>아래 좌표를 선택해 복사할 수 있어요.</p><div class="field"><input readonly value="${h(text)}" aria-label="복사할 좌표"></div>`);}},
    memory:()=>randomIsland('memory'),random:()=>randomIsland('next'),
    print:()=>{closeDialog();switchView('passport');setTimeout(()=>window.print(),100);},
    reset:()=>{if(cloudEnabled())return;openDialog('<h2 id="dialogTitle">여권 기록 초기화</h2><p>모든 방문 도장, 추억, 찜, 직접 추가한 장소를 지워요. 먼저 백업을 내려받아 두세요.</p><button class="secondary" data-action="export-json">먼저 백업 내려받기</button><form id="resetForm"><div class="field" style="margin-top:20px"><label for="resetConfirm">계속하려면 ‘초기화’를 입력해 주세요.</label><input id="resetConfirm" required autocomplete="off"></div><div class="form-actions"><button class="secondary" type="button" data-action="cancel-dialog">취소</button><button class="danger-button" type="submit">기록 초기화</button></div></form>');$('#resetForm').addEventListener('submit',e=>{e.preventDefault();if($('#resetConfirm').value!=='초기화'){toast('초기화라는 글자를 정확히 입력해 주세요.');return;}state.records={};state.customIslands=[];rebuild();save();closeDialog();closeDetail();populateRegions();refreshAll();toast('여권 기록을 초기화했어요.');});}
  };
  document.addEventListener('click',e=>{const b=e.target.closest('[data-view],[data-status],[data-island],[data-action]');if(!b)return;
    if(b.dataset.view){e.preventDefault();if(b.dataset.view==='map'&&b.closest('.app-header'))backToWorld();else switchView(b.dataset.view);}
    else if(b.dataset.status){statusFilter=b.dataset.status;syncStatus();filterData();}
    else if(b.dataset.island)selectIsland(b.dataset.island);
    else if(actions[b.dataset.action])actions[b.dataset.action](b);
  });
  $('#closeDialog').addEventListener('click',closeDialog);$('#appDialog').addEventListener('click',e=>{if(e.target===$('#appDialog')){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeDialog();}});
  $('#appDialog').addEventListener('close',()=>{if(!window.UniqnoteStage?.getState()?.playing&&previousFocus?.isConnected)previousFocus.focus({preventScroll:true});});
  $('#searchInput').addEventListener('input',()=>filterData());$('#searchInput').addEventListener('keydown',e=>{if(e.key==='Enter'&&filtered.length)selectIsland(filtered[0].id);});
  $('#regionFilter').addEventListener('change',()=>{const value=$('#regionFilter').value,area=REGIONS.find(i=>i.region===value);if(area)focusRegion(area.id);else if(value==='all')exitRegion();else{prepareExploration();activeDistrict=null;filterData();const points=filtered.filter(i=>Number.isFinite(i.lat)&&Number.isFinite(i.lon));if(points.length)map.fitBounds(L.latLngBounds(points.map(i=>[i.lat,i.lon])),{padding:[55,100],maxZoom:12});}});
  $('#typeFilter').addEventListener('change',()=>filterData());$('#loadMore').addEventListener('click',()=>{limit+=60;renderList();});$('#fitKorea').addEventListener('click',exitRegion);
  $('#ownerButton').addEventListener('click',ownerForm);
  $('#toggleList').addEventListener('click',()=>{const open=document.body.classList.toggle('mobile-list');$('#toggleList').setAttribute('aria-expanded',String(open));$('#toggleList span').textContent=open?'닫기':'장소 찾기';});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&pickLocation){pickLocation=false;$('#map').classList.remove('picking');toast('장소 추가를 취소했어요.');}});
  window.addEventListener('beforeunload',e=>{if(volatile&&(state.customIslands.length||Object.keys(state.records).length)){e.preventDefault();e.returnValue='';}});
  installAtlasControls();
  $('#typeFilter').insertAdjacentHTML('beforeend','<option value="region">여행권역</option><option value="city">시·군·구</option><option value="poi">관광지·문화공간</option><option value="village">마을·체험마을</option><option value="restaurant">식당</option><option value="custom">나만의 장소</option>');
  $('.sidebar-intro').insertAdjacentHTML('afterend','<section class="region-explorer" id="regionExplorer" aria-label="선택한 지역 둘러보기" hidden></section>');
  document.documentElement.style.setProperty('--performer-image',`url("${window.GAME_ASSETS.standing}")`);
  populateRegions();metrics();filterData();initMap();switchView('map');setJourney();document.body.classList.remove('opening-tour');
  /* @include hd-map.inc.js */
  /* @include music-source.inc.js */
  /* @include music.inc.js */
  function guideRoute(){
    if(stageOpen||$('#appDialog').open)return;
    if(location.hash==='#food'){foodHome();return;}
    const target=location.hash.match(/^#guide(?:\/([a-zA-Z0-9_.-]+))?$/);
    if(!target)return;
    if(target[1]&&hasGuide(byId.get(target[1])))openGuidePlace(target[1]);
    else openGuideIndex();
  }
  $('#appDialog').addEventListener('close',()=>{
    if($('#appDialog').open)return;
    foodCleanup();
    $('#foodBook')?.remove();
    if(location.hash==='#food')try{history.replaceState(null,'',location.pathname+location.search);}catch{}
  });
  window.addEventListener('hashchange',guideRoute);
  if(cloudEnabled()){
    const firstRead=cloudPull(true);
    if(location.hash==='#food')firstRead.finally(guideRoute);
    else guideRoute();
  }else guideRoute();
  if(META.unmappedCount)$('.sidebar-foot>span').textContent='지도 '+fmt(META.mappedCount)+'곳 · 위치 미확인 '+META.unmappedCount+'곳';
  if(volatile){$('#saveStatus').textContent='백업이 필요해요';$('#saveStatus').classList.add('save-warning');setTimeout(()=>toast('저장된 기록을 읽지 못했거나 자동 저장이 제한돼요. '+loadProblem+' 기록 관리에서 백업을 보관해 주세요.',8000),600);}else if(!cloudEnabled()){try{localStorage.setItem('uniqnote-island-passport-v1:'+state.passportId,JSON.stringify(state));}catch{volatile=true;$('#saveStatus').textContent='백업이 필요해요';}}
})();
