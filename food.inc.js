  // Personal restaurant stops use the same permanent place IDs as the passport.
  function isRestaurant(p){return p?.kind==='custom'&&p.category==='restaurant';}
  function foodPin(lat,lon){return Number.isFinite(lat)&&lat>=31&&lat<=40&&Number.isFinite(lon)&&lon>=123&&lon<=133;}
  function foodOptionalFields(p){
    const cuisine=plain(p.cuisine,60).trim();
    return {category:'restaurant',...(cuisine?{cuisine}:{}),menu:plain(p.menu,120).trim(),mapUrl:safeFoodUrl(p.mapUrl),address:plain(p.address,300).trim()};
  }
  const foodDistricts=DATA.filter(p=>p.isAdministrative).sort((a,b)=>Number(!!b.parentAdminCode)-Number(!!a.parentAdminCode)||b.name.length-a.name.length);
  const foodBorders=new Map((window.ADMIN_BOUNDARIES?.features||[]).map(f=>[f.properties.id,f.geometry]));
  function foodInShape(geo,x,y){
    if(!geo)return false;
    function inside(ring){
      let inside=false;
      for(let j=ring.length-1,i=0;i<ring.length;j=i++){
        const [ax,ay]=ring[i],[bx,by]=ring[j];
        if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)inside=!inside;
      }
      return inside;
    }
    return (geo.type==='Polygon'?[geo.coordinates]:geo.coordinates).some(poly=>inside(poly[0])&&!poly.slice(1).some(inside));
  }
  function foodArea(address,lat,lon){
    if(foodPin(lat,lon)){
      const p=foodDistricts.find(d=>{
        const b=d.bounds;
        return b&&lon>=b[0]&&lat>=b[1]&&lon<=b[2]&&lat<=b[3]&&foodInShape(foodBorders.get(d.id),lon,lat);
      });
      if(p)return {region:p.region,parentId:p.id};
    }
    const parts=String(address||'').trim().replace(/^대한민국\s+/,'').split(/[\s,]+/).slice(0,4);
    const first=parts[0],possible=new Set(foodDistricts.filter(d=>[d.region,d.province,d.region+'시',...(d.legacyProvinceNames||[])].includes(first)).map(d=>d.region));
    const region=possible.size===1?[...possible][0]:'';
    const matches=foodDistricts.filter(d=>(!possible.size||possible.has(d.region))&&parts.includes(d.name));
    const p=matches.length===1?matches[0]:matches.find(d=>d.parentAdminCode&&parts.includes(d.city));
    return {region:p?.region||region,parentId:p?.id||''};
  }
  function foodPlace(data){
    const lat=data.lat,lon=data.lon,has=foodPin(lat,lon);
    const district=byId.get(data.parentId),parent=district?.isAdministrative?district:null;
    const region=parent?.region||(PROVINCES.includes(data.region)?data.region:'기타');
    return {kind:'custom',id:data.id||'custom-'+uid(),name:plain(data.name,100).trim(),...foodOptionalFields(data),
      region,province:parent?.province||region,city:parent?.displayName||'',parentId:parent?.id||null,adminCode:parent?.adminCode||null,
      lat:has?lat:null,lon:has?lon:null,source:'내 식당 기록',sourceUrl:''};
  }
  function foodList(){return state.customIslands.filter(isRestaurant).reverse();}
  function foodKeys(p){
    const name=normal(p.name),keys=[];
    if(p.mapUrl){
      keys.push('url|'+p.mapUrl);
      const match=/^https?:\/\/(?:place\.map\.kakao\.com\/|map\.kakao\.com\/link\/map\/)(\d+)\/?(?:[?#]|$)/i.exec(p.mapUrl);
      if(match)keys.push('kakao|'+match[1]);
    }
    if(p.address)keys.push('addr|'+JSON.stringify([name,normal(p.address)]));
    if(foodPin(p.lat,p.lon))keys.push('pin|'+name+'|'+p.lat.toFixed(5)+'|'+p.lon.toFixed(5));
    return keys.length?keys:['name|'+JSON.stringify([name,p.region,p.parentId])];
  }
  function foodDuplicate(p){
    const ks=new Set(foodKeys(p));
    return foodList().find(q=>q.id!==p.id&&foodKeys(q).some(k=>ks.has(k)));
  }
  function foodCommit(stops){
    const updated=new Map(state.customIslands.map(p=>[p.id,p]));
    for(const p of stops)updated.set(p.id,p);
    if(updated.size>1000)throw new Error(`직접 추가한 장소는 식당을 포함해 1,000곳까지 저장해요. 현재 ${1000-state.customIslands.length}곳을 더 추가할 수 있어요.`);
    const added=stops.filter(p=>!byId.has(p.id));
    state.customIslands=[...updated.values()];rebuild();
    for(const p of added)foodAddToActiveList(p.id);
    const ok=save();
    populateRegions();refreshAll();return ok;
  }
  function foodAreaLabel(p){return p.region==='기타'?'지역 미지정':[p.region,p.city].filter(Boolean).join(' ');}
  function foodUrlLabel(url){return {kakao:'카카오맵',google:'구글 지도',naver:'네이버지도'}[foodLinkProvider(new URL(url))]||'지도';}
  function foodExternal(url,title,extra=''){
    return `<a ${extra} href="${h(url)}" rel="noopener noreferrer" target="_blank">${h(title)}<svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M8 4H4v12h12v-4m-8 0 8-8m-6 0h6v6"/></svg></a>`;
  }
  function foodDetails(p){
    return `<div class="dine-info">${foodSavedPhoto(p,true)}${p.cuisine?`<p><b>음식 종류</b> ${h(p.cuisine)}</p>`:''}${p.menu?`<p><b>대표 메뉴</b> ${h(p.menu)}</p>`:''}
      ${p.mapUrl?'<div class="dine-links">'+foodExternal(p.mapUrl,foodUrlLabel(p.mapUrl)+'에서 열기')+'</div>':''}
      <button class="secondary" data-action="food-lists" data-id="${h(p.id)}">목록에 담기</button>
      <button class="secondary" data-action="food-edit" data-id="${h(p.id)}">식당 정보 수정</button>
      <button class="text-button" data-action="food-home">내 식당 목록</button></div>`;
  }
  function foodHeader(title,action=''){
    return `<header class="dine-head"><span>${wicon('food')} UNIQNOTE &nbsp; / &nbsp; FOOD DIARY</span><h2 id="dialogTitle">${h(title)}</h2>${action}</header>`;
  }
  function foodButton(key,label,style='',id=''){
    return `<button type="button" class="dn-btn ${style}" data-dine="${key}" data-id="${h(id)}">${label}</button>`;
  }
  let foodMap=null,foodBatch=null;
  function foodCleanup(){
    cancelDiningLookup?.();cancelDiningLookup=null;
    if(foodMap){foodMap.remove();foodMap=null;}
    foodBatch=null;
  }
  function foodPage(content){
    foodCleanup();
    openDialog(`<div id="foodBook">${content}</div>`);
    $('#foodBook').addEventListener('click',foodAction);
  }
  function showFoodPin(id){
    const p=byId.get(id);
    if(!isRestaurant(p))return;
    selectIsland(id,true,true,true);
    if(foodPin(p.lat,p.lon)&&!baseTiles&&location.protocol!=='file:'&&navigator.onLine!==false)toggleTiles();
  }
  function foodHome(showList=false,message='',resume){
    const list=foodList();
    if(!list.length&&!showList){
      foodPage(foodHeader('나의 식당',foodButton('new','＋ 직접 추가','dn-light'))+`
        <div class="dn-main" id="dnEmptyHome">
          ${message?`<p role="status" class="dn-banner">${h(message)}</p>`:''}
          ${restaurantSearchBox()}
          ${foodListBar()}
          ${diningPicks()}
          <div class="dn-row">${foodButton('import','목록 가져오기','dn-text')}${openMapCredit()}</div>
        </div>`);
      bindRestaurantSearch();bindFoodListBar();
      return;
    }
    const count=list.filter(p=>mealVisits(p.id).length).length;
    foodPage(foodHeader('나의 식당',foodButton('new','＋ 직접 추가','dn-light'))+`
      <div class="dn-main">
        ${message?`<p role="status" class="dn-banner">${h(message)}</p>`:''}
        ${restaurantSearchBox()}
        ${foodListBar()}
        <div class="dn-toolbar"><input type="search" id="dnSearch" placeholder="이름, 메뉴, 주소" aria-label="저장한 식당 검색">
          <select id="dnFilter" aria-label="식당 상태"><option value="all">전체 ${list.length}</option><option value="seen">다녀온 곳 ${count}</option><option value="saved">도장 전 ${list.length-count}</option></select></div>
        <div class="dn-row"><span id="dnCount" aria-live="polite"></span>${foodButton('import','목록 가져오기','dn-text')}</div>
        <div id="dnCards"></div>
        <button class="dn-btn dn-outline" id="dnMore" type="button" hidden>더 보기</button>
        ${openMapCredit()}

      </div>`);
    bindRestaurantSearch();bindFoodListBar();
    let max=resume?.max||18;
    if(resume){
      $('#dnSearch').value=resume.query;
      $('#dnFilter').value=resume.filter;
    }
    function draw(){
      const q=normal($('#dnSearch').value),filter=$('#dnFilter').value;
      const picks=list.filter(p=>foodInActiveList(p)&&(!q||normal([p.name,p.address,p.cuisine,p.menu,p.region,p.province,p.city,...record(p.id).visits.map(v=>v.eatenMenu)].join(' ')).includes(q))&&(filter==='all'||!!mealVisits(p.id).length===(filter==='seen')));
      $('#dnCount').textContent=fmt(picks.length)+'곳';
      $('#dnCards').innerHTML=picks.slice(0,max).map(p=>{
        const v=newestVisit(mealVisits(p.id)),location=foodAreaLabel(p),photo=foodSavedPhoto(p);
        return `<article class="dn-card"><div class="dn-copy">
          <small>${h(location)}${v?'　·　'+h(dateLabel(v)):'　·　도장 전'}</small>
          <h3>${h(p.name)}</h3>
          ${p.cuisine||p.menu?`<p class="dn-menu">${h([p.cuisine,p.menu].filter(Boolean).join(' · '))}</p>`:''}${v?.eatenMenu?`<p>먹은 메뉴　${h(v.eatenMenu)}</p>`:''}
          ${foodListsFor(p.id).length?`<p class="dn-memberships">${h(foodListsFor(p.id).join(' · '))}</p>`:''}${p.address?`<p>${h(p.address)}</p>`:''}
          </div><div class="dn-mementos">${photo}${v?stamp(v,'visit-mini-stamp'):photo?'':wicon('food')}</div>
          <div class="dn-controls">
            ${p.mapUrl?foodExternal(p.mapUrl,foodUrlLabel(p.mapUrl)):''}
            ${foodButton('lists','목록에 담기','dn-text',p.id)}
            ${foodButton('show',foodPin(p.lat,p.lon)?'핀 보기':'상세 기록','dn-text',p.id)}
            <button type="button" class="dn-btn dn-text" data-dine="edit" data-id="${h(p.id)}" aria-expanded="false">수정</button>
            ${foodButton('visit',v?'식당 도장 더 찍기':'식당 도장 찍기','dn-dark',p.id)}
          </div></article>`;
      }).join('')||'<div class="dn-blank">조건에 맞는 식당이 없어요.</div>';
      $('#dnMore').hidden=picks.length<=max;
    }
    $('#dnSearch').oninput=$('#dnFilter').onchange=()=>{max=18;draw();};
    $('#dnMore').onclick=()=>{max+=18;draw();};draw();
    if(resume){
      const button=$$('#dnCards [data-dine="edit"]').find(b=>b.dataset.id===resume.id);
      button?.focus({preventScroll:true});
      button?.closest('.dn-card').scrollIntoView({block:'nearest'});
    }
  }
  // Only edits launched from the diary return to the filtered card list.
  function foodListPosition(id){
    if(!$('#dnCards'))return;
    return {id,query:$('#dnSearch').value,filter:$('#dnFilter').value,max:Math.max(18,$$('#dnCards .dn-card').length)};
  }
  function foodVisitRows(visits){
    return [...visits].sort(recentVisitFirst).map((v,index)=>{
      const summary=[v.eatenMenu,v.memo||v.with].filter(Boolean).join(' · ')||stampSpec(v).label;
      return `<button type="button" class="dn-btn dn-history-row" data-edit-visit="${h(v.id)}">
        <small>${String(visits.length-index).padStart(2,'0')}</small>
        <span><strong>${h(dateLabel(v))}</strong><span>${h(summary)}</span></span>${wicon('next')}</button>`;
    }).join('');
  }
  function foodEditMenu(trigger,p){
    const wasOpen=trigger.getAttribute('aria-expanded')==='true';
    const close=()=>{
      $('#dnEditMenu')?.remove();
      const open=$('#dnCards [data-dine="edit"][aria-expanded="true"]');
      open?.setAttribute('aria-expanded','false');
      open?.removeAttribute('aria-controls');
    };
    close();
    if(wasOpen||!isRestaurant(p))return;
    const {id}=p, visits=record(id).visits;
    const menu=document.createElement('div');
    menu.id='dnEditMenu';
    menu.setAttribute('role','group');
    menu.setAttribute('aria-label',p.name+' 수정');
    menu.innerHTML=`<div class="dn-edit-options">
      <button type="button" class="dn-btn" data-edit-info>${wicon('food')}식당 정보 수정</button>
      <button type="button" class="dn-btn" data-edit-history ${!visits.length?'disabled':visits.length>1?'aria-expanded="false" aria-controls="dnHistory"':''}>
        ${wicon('stamp')}방문 기록 수정${visits.length===1?'':'<small>'+(visits.length?fmt(visits.length)+'건':'기록 없음')+'</small>'}
      </button></div>
      <div id="dnHistory" role="group" aria-label="수정할 방문 기록" hidden></div>`;
    trigger.setAttribute('aria-expanded','true');
    trigger.setAttribute('aria-controls',menu.id);
    trigger.closest('.dn-card').appendChild(menu);
    const info=$('[data-edit-info]',menu),history=$('[data-edit-history]',menu),rows=$('#dnHistory',menu);
    info.onclick=()=>foodEdit(id);
    history.onclick=()=>{
      if(!visits.length)return;
      if(visits.length===1){visitForm(id,visits[0].id);return;}
      if(!rows.childElementCount)rows.innerHTML=foodVisitRows(visits);
      rows.hidden=!rows.hidden;
      history.setAttribute('aria-expanded',String(!rows.hidden));
      if(!rows.hidden){
        $('button',rows).focus({preventScroll:true});
        menu.scrollIntoView({block:'nearest'});
      }
    };
    rows.onclick=e=>{
      const b=e.target.closest('[data-edit-visit]');
      if(b)visitForm(id,b.dataset.editVisit);
    };
    menu.onkeydown=e=>{
      if(e.key!=='Escape')return;
      e.preventDefault();e.stopPropagation();
      close();trigger.focus();
    };
    info.focus({preventScroll:true});
    menu.scrollIntoView({block:'nearest'});
  }
  function foodOptions(region,parentId){
    return '<option value="">시·군·구 선택</option>'+foodDistricts.filter(d=>d.region===region).sort((a,b)=>a.displayName.localeCompare(b.displayName,'ko')).map(d=>`<option value="${h(d.id)}" ${d.id===parentId?'selected':''}>${h(d.displayName)}</option>`).join('');
  }
  function foodEdit(id,suggestion,selectedHit,selectedSource){
    const resume=id&&foodListPosition(id);
    const edit=byId.get(id),p=isRestaurant(edit)?edit:suggestion?{...suggestion,id:undefined}:{};
    const r=PROVINCES.includes(p.region)?p.region:'';
    const back=foodButton('list','내 식당','dn-light');
    foodPage(foodHeader(p.id?'식당 정보 수정':'식당 추가',back)+`<form class="dn-main" id="dnForm" autocomplete="off">
      ${restaurantSearchBox()}
      <div id="dnSelected">${kakaoPreview(selectedHit,selectedSource||(!selectedHit&&p))}</div>
      <label for="dnName">식당 이름</label>
      <input id="dnName" required maxlength="100" placeholder="상호만 입력해도 저장할 수 있어요" value="${h(p.name)}">
      <label for="dnCuisine">음식 종류 <small>선택</small></label><input id="dnCuisine" list="dnCuisineOptions" placeholder="한식, 이탈리아 요리, 카페 등" maxlength="60" value="${h(p.cuisine)}">
      <datalist id="dnCuisineOptions">${['한식','중식','일식','양식','분식','고깃집','해산물','카페','베이커리'].map(c=>`<option value="${c}"></option>`).join('')}</datalist>
      <label for="dnMenu">대표 메뉴 <small>선택</small></label><input id="dnMenu" placeholder="이 집의 대표 요리" maxlength="120" value="${h(p.menu)}">
      <div id="dnChoices" role="group" aria-label="메뉴판에서 고르기"></div>
      <label for="dnAddr">주소 <small>선택</small></label><input id="dnAddr" placeholder="주소를 넣으면 지역을 찾아요" maxlength="300" value="${h(p.address)}">
      <div class="dn-pair"><select id="dnRegion" aria-label="식당 시도"><option value="">시·도 선택</option>${PROVINCES.map(v=>`<option ${v===r?'selected':''}>${v}</option>`).join('')}</select>
        <select id="dnDistrict" aria-label="식당 시군구">${foodOptions(r,p.parentId)}</select></div>
      <details id="dnPinArea"><summary id="dnPointLabel"></summary>
        <div class="dn-pair dn-point"><input aria-label="위도와 경도" id="dnPoint" placeholder="위도, 경도" value="${foodPin(p.lat,p.lon)?p.lat+', '+p.lon:''}">${foodButton('clear-pin','핀 지우기','dn-text')}</div>
        <div id="dnMap" aria-label="식당 위치 선택 지도"></div><p class="dn-muted">지도를 확대해 식당 위치를 누르거나 위도와 경도를 붙여넣으세요.</p>
      </details>
      <details id="dnShareArea"><summary>지도 공유 내용 붙여넣기</summary>
        <textarea aria-label="지도 공유 내용" id="dnShare" rows="2" placeholder="네이버지도 · 카카오맵 · 구글 지도" maxlength="12000">${h(p.mapUrl||'')}</textarea>
      </details>
      <div id="dnHint" role="status" class="dn-hint"></div>
      <div id="dnError" role="alert"></div>
      <div class="dn-buttons"><button type="submit" class="dn-btn dn-outline" value="save">${p.id?'수정 저장':'식당만 저장'}</button>
      <button type="submit" class="dn-btn dn-dark" value="stamp">${wicon('stamp')} 저장 후 식당 도장 찍기</button></div>
      ${p.id?foodButton('delete','이 식당 삭제','dn-delete',p.id):''}
    </form>`);
    if(resume)$('#foodBook [data-dine="list"]').onclick=e=>{e.stopPropagation();foodHome(true,'',resume);};
    const form=$('#dnForm'),share=$('#dnShare'),name=$('#dnName'),addr=$('#dnAddr'),region=$('#dnRegion'),district=$('#dnDistrict'),point=$('#dnPoint'),hint=$('#dnHint'),error=$('#dnError');
    let marker=null,initialShare=p.mapUrl||'',last={name:'',address:'',url:initialShare},shareError=false;
    const menu=$('#dnMenu'),choices=$('#dnChoices');
    function offerMenus(source){
      choices.replaceChildren();
      for(const dish of source?.menuChoices||[]){
        const button=document.createElement('button');
        button.type='button';button.textContent=dish;
        button.onclick=()=>{
          const previous=menu.value.trim();
          if(previous.split(/,\s*/).includes(dish))return;
          const next=previous?previous+', '+dish:dish;
          if(next.length<=menu.maxLength)menu.value=next;
          menu.focus();
        };
        choices.appendChild(button);
      }
    }
    offerMenus(selectedSource);
    name.oninput=()=>choices.replaceChildren();
    const pointValue=()=>{const m=point.value.trim().match(/^(\d{1,2}(?:\.\d+)?)\s*[,，\s]\s*(\d{3}(?:\.\d+)?)$/);return m&&foodPin(+m[1],+m[2])?[+m[1],+m[2]]:null;};
    function refreshPin(center=false){
      const pin=pointValue(),area=byId.get(district.value)||REGIONS.find(d=>d.region===region.value);
      $('#dnPointLabel').textContent=pin?'지도에 핀 지정됨 · 위치 수정':'지도에 핀 찍기 · 선택';
      if(!foodMap)return;
      if(marker){marker.remove();marker=null;}
      if(pin)marker=L.circleMarker(pin,{radius:8,weight:3,color:'#fff',fillColor:'#c44124',fillOpacity:1,interactive:false}).addTo(foodMap);
      if(center){
        if(pin)foodMap.setView(pin,16,{animate:false});
        else if(area)foodMap.setView([area.lat,area.lon],district.value?12:9,{animate:false});
        else foodMap.setView([36.2,127.9],6,{animate:false});
      }
    }
    let inferred='';
    function autoArea(){
      const [lat,lon]=pointValue()||[null,null],a=foodArea(addr.value,lat,lon);
      if(a.region){region.value=inferred=a.region;district.innerHTML=foodOptions(a.region,a.parentId);}
      else if(inferred&&region.value===inferred){region.value=inferred='';district.innerHTML=foodOptions('');}
    }
    addr.oninput=()=>{autoArea();refreshPin(true);};
    region.onchange=()=>{inferred='';district.innerHTML=foodOptions(region.value);refreshPin(true);};
    district.onchange=()=>{inferred='';refreshPin(true);};
    point.oninput=()=>{autoArea();refreshPin(true);};
    $('[data-dine="clear-pin"]',form).onclick=()=>{point.value='';autoArea();refreshPin(true);};
    share.oninput=()=>{
      choices.replaceChildren();
      $('#dnSelected').replaceChildren();
      const info=parseFoodShare(share.value);
      shareError=!!share.value.trim()&&!info.url&&!info.name&&!info.address&&info.lat==null;
      const stale=last.url&&info.url!==last.url;
      if(stale){point.value='';if(addr.value===last.address)addr.value='';if(name.value===last.name)name.value='';}
      if(info.name&&(!name.value||name.value===last.name))name.value=info.name;
      if(info.address&&(!addr.value||addr.value===last.address))addr.value=info.address;
      if(foodPin(info.lat,info.lon))point.value=info.lat+', '+info.lon;
      last=info;autoArea();refreshPin(true);
      hint.textContent=shareError?'지도 공유 내용을 한 곳씩 넣어 주세요.':!share.value.trim()?'':info.url&&!info.name?'지도 링크를 연결했어요. 식당 이름과 주소를 확인해 주세요.':info.lat!=null?'핀 좌표를 읽었어요. 식당 위치를 확인해 주세요.':'읽어 온 식당 정보를 확인해 주세요.';
    };
    $('#dnPinArea').ontoggle=e=>{
      if(!e.target.isConnected||!e.target.open)return;
      if(foodMap){foodMap.invalidateSize();return;}
      foodMap=L.map('dnMap',{minZoom:5,maxZoom:19,scrollWheelZoom:false,maxBounds:[[30.8,122],[40.5,134]],attributionControl:true});
      foodMap.attributionControl.setPrefix(false);refreshPin(true);
      foodMap.createPane('foodBase').style.zIndex='175';
      L.geoJSON(window.TRAVEL_REGIONS,{pane:'foodBase',interactive:false,style:{color:'#7f9c96',weight:1,fillColor:'#f6f1dc',fillOpacity:1}}).addTo(foodMap);
      if(location.protocol!=='file:'&&navigator.onLine!==false){
        const tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>'}).addTo(foodMap);
        let errors=0;tiles.on('tileerror',()=>{if(++errors===4&&foodMap?.hasLayer(tiles)){tiles.remove();hint.textContent='거리 지도를 불러오지 못했어요. 좌표는 직접 넣을 수 있어요.';}});
      }else foodMap.attributionControl.addAttribution('© OpenStreetMap · 거리 지도는 웹에서 제공');
      foodMap.on('click',e=>{const {lat,lng}=e.latlng;if(!foodPin(lat,lng))return;point.value=lat.toFixed(6)+', '+lng.toFixed(6);autoArea();refreshPin();});
    };
    let autoCuisine=p.id?'':p.cuisine||'',autoMenu=p.id?'':p.menu||'';
    bindRestaurantSearch({
      fallback:()=>[region.value,byId.get(district.value)?.displayName,name.value.trim()].filter(Boolean).join(' '),
      fill(it,hit,source){
        $('#dnSelected').innerHTML=kakaoPreview(hit,source);
        const linkOnly=!!hit&&!source;
        if(!linkOnly||!p.id)name.value=it.name;
        if(!linkOnly||!p.id)addr.value=it.address;
        const category=$('#dnCuisine');
        if(!category.value||category.value===autoCuisine)category.value=autoCuisine=it.cuisine||'';
        if(!menu.value||menu.value===autoMenu)menu.value=autoMenu=it.menu||'';
        offerMenus(source);
        if(!linkOnly||!p.id)point.value=foodPin(it.lat,it.lon)?it.lat+', '+it.lon:'';
        shareError=false;hint.textContent='';error.textContent='';
        last={name:it.name,address:it.address,url:it.mapUrl};
        share.value=it.mapUrl;
        if(!linkOnly||!p.id){region.value=inferred='';district.innerHTML=foodOptions('');autoArea();refreshPin(true);}
        name.focus();
      }
    });
    refreshPin();
    if(suggestion?.pickPin)$('#dnPinArea').open=true;
    form.onsubmit=e=>{
      e.preventDefault();error.textContent='';
      if(shareError){error.textContent='지도 공유 내용을 확인하거나 지우고 저장해 주세요.';$('#dnShareArea').open=true;share.focus();return;}
      if(!name.value.trim()){error.textContent='식당 이름을 입력해 주세요.';name.focus();return;}
      if(point.value.trim()&&!pointValue()){error.textContent='국내 위도와 경도를 순서대로 확인해 주세요.';$('#dnPinArea').open=true;point.focus();return;}
      const [lat,lon]=pointValue()||[null,null];
      const next=foodPlace({id:p.id,name:name.value,cuisine:$('#dnCuisine').value,menu:$('#dnMenu').value,address:addr.value,mapUrl:last.url,region:region.value,parentId:district.value,lat,lon});
      const same=foodDuplicate(next);
      if(same){
        error.innerHTML=`이미 ‘${h(same.name)}’ 식당을 저장했어요. ${foodButton('edit','저장한 식당 열기','dn-text',same.id)}`;
        return;
      }
      try{
        const stored=foodCommit([next]);foodCleanup();
        if(e.submitter?.value==='stamp'){visitForm(next.id);return;}
        if(!resume&&stored&&foodPin(next.lat,next.lon)){showFoodPin(next.id);return;}
        foodHome(true,stored?(resume?'식당 정보를 수정했어요.':''):'브라우저에 저장할 수 없어 기록 관리에서 백업이 필요해요.',resume);
      }catch(err){error.textContent=err.message;}
    };
  }

  function foodImport(){
    foodPage(foodHeader('목록 가져오기',foodButton('list','돌아가기','dn-light'))+`<div class="dn-main">
      <p>구글 지도에서 저장한 장소 중 식당만 골라 추가할 수 있어요. 방문 도장은 따로 찍어요.</p>
      <div class="dn-file"><label for="dnFile">저장 목록 선택</label><input id="dnFile" type="file" accept=".csv,.tsv,.geojson,.json">
      <p class="dn-muted">압축을 푼 CSV·TSV·GeoJSON 파일을 선택해 주세요. 최대 5MB까지 이 기기에서 읽어요.</p></div>
      <details class="dn-how"><summary>구글 지도 목록 내보내기와 파일 형식</summary>
        <p>${foodExternal('https://takeout.google.com/','Google Takeout')}에서 ‘저장됨’을 선택해 내보내고 압축을 푼 뒤 목록 CSV를 골라요. 별표 표시한 장소의 GeoJSON도 읽을 수 있어요.</p>
        <p>직접 만든 목록은 첫 행에 ‘식당명, 주소, 지도 링크, 메뉴’를 쓰고 UTF-8로 저장해 주세요. 식당명만 있어도 돼요.</p>
        <p>이동 경로 파일은 읽지 않아요. 목록의 장소가 모두 식당인지는 직접 확인해 주세요.</p></details>
      <div id="dnError" role="alert"></div><div id="dnBatch"></div></div>`);
    const input=$('#dnFile'),error=$('#dnError'),target=$('#dnBatch');
    input.onchange=async()=>{
      const file=input.files[0];if(!file)return;
      error.textContent='';target.innerHTML='';foodBatch=null;
      try{
        if(file.size>5*1024*1024)throw new Error('5MB 이하의 파일을 선택해 주세요.');
        const raw=await file.text();if(!input.isConnected||file!==input.files[0])return;
        const rows=parseFoodBatch(raw),known=new Set(foodList().flatMap(foodKeys)),choices=[];
        for(const item of rows){
          const p=foodPlace({...item,...foodArea(item.address,item.lat,item.lon),mapUrl:item.url});
          const ks=foodKeys(p);
          if(ks.some(k=>known.has(k)))continue;
          for(const k of ks)known.add(k);
          choices.push(p);
        }
        if(!choices.length)throw new Error('읽은 장소가 모두 내 식당에 있어요.');
        foodBatch={choices,marked:new Set()};
        target.innerHTML=`<p>추가할 수 있는 장소 ${fmt(choices.length)}곳</p><input type="search" aria-label="가져올 식당 검색" id="dnChoose" placeholder="식당 이름이나 주소로 좁히기"><div class="dn-row">${foodButton('check','검색 결과 전체 선택','dn-text')}${foodButton('uncheck','선택 모두 해제','dn-text')}</div><div id="dnItems"></div><div class="dn-row">${foodButton('more','더 보기','dn-text')}<button type="button" class="dn-btn dn-dark" data-dine="accept" disabled>선택한 식당 추가</button></div>`;
        $('#dnChoose').oninput=()=>foodChoices();foodChoices();
      }catch(e){error.textContent=e.message||'파일을 읽을 수 없어요.';}
    };
  }
  function foodChoices(more=false){
    const b=foodBatch;if(!b)return;
    const q=normal($('#dnChoose').value);
    b.visible=b.choices.map((p,i)=>({p,i})).filter(({p})=>normal([p.name,p.address,p.menu].join(' ')).includes(q));
    b.max=more?b.max+60:60;
    $('[data-dine="more"]').hidden=b.visible.length<=b.max;
    const target=$('#dnItems');
    target.innerHTML=b.visible.slice(0,b.max).map(({p,i})=>`<label><input type="checkbox" data-row="${i}" ${b.marked.has(i)?'checked':''}>
      <span>${h(p.name)}<small>${h(p.address||foodAreaLabel(p))}</small></span></label>`).join('')||'검색 결과가 없어요.';
    target.onchange=e=>{const n=Number(e.target.dataset.row);if(e.target.checked)b.marked.add(n);else b.marked.delete(n);foodMarked();};
    foodMarked();
  }
  function foodMarked(){
    const n=foodBatch.marked.size,button=$('[data-dine="accept"]');
    button.textContent=fmt(n)+'곳 추가';button.disabled=!n||state.customIslands.length+n>1000;
    $('#dnError').textContent=n&&button.disabled?'직접 추가한 장소가 1,000곳을 넘어요. 선택을 줄여 주세요.':'';
  }
  function foodAction(e){
    const b=e.target.closest('[data-dine]');if(!b)return;
    const id=b.dataset.id,p=byId.get(id),batch=foodBatch;
    switch(b.dataset.dine){
      case 'suggest':{
        const query=$('#dnNaverQuery');query.value=b.dataset.id;query.oninput();$('#dnNaverSearchBtn').click();break;
      }
      case 'new':foodEdit();break;
      case 'list':foodHome();break;
      case 'edit':foodEditMenu(b,p);break;
      case 'lists':foodListPicker(id);break;
      case 'show':showFoodPin(id);break;
      case 'visit':visitForm(id);break;
      case 'delete':
        if(!isRestaurant(p))return;
        foodCleanup();
        confirmAction('식당을 삭제할까요?',p.name+'의 방문 기록과 도장도 함께 삭제돼요.','식당 삭제',()=>{
          state.customIslands=state.customIslands.filter(x=>x.id!==id);delete state.records[id];if(selected===id)closeDetail();
          rebuild();save();populateRegions();refreshAll();foodHome();
        });break;
      case 'import':foodImport();break;
      case 'more':foodChoices(true);break;
      case 'check':case 'uncheck':
        if(b.dataset.dine==='check')for(const {i} of batch.visible)batch.marked.add(i);
        else batch.marked.clear();
        $$('#dnItems input').forEach(box=>{box.checked=batch.marked.has(+box.dataset.row);});foodMarked();break;
      case 'accept':
        try{
          const rows=[...batch.marked].map(n=>batch.choices[n]);
          const ok=foodCommit(rows);foodHome(true,ok?fmt(rows.length)+'곳을 내 식당에 추가했어요.':'기록 관리에서 백업해 주세요. 자동 저장이 제한됐어요.');
        }catch(err){$('#dnError').textContent=err.message;}
        break;
    }
  }

