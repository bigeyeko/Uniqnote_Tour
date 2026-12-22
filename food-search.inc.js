  // Search results are suggestions. Only the chosen place enters the diary.
  function restaurantSearchBox(){
    return `<section class="dn-naver-box" aria-label="식당 검색">
      <label for="dnNaverQuery">식당 찾기</label>
      <div class="dn-naver-bar">
        <input id="dnNaverQuery" type="search" enterkeyhint="search" autocomplete="off" maxlength="180" placeholder="지역 또는 식당 이름">
        <button type="button" class="dn-btn dn-dark" id="dnNaverSearchBtn">지도 검색</button>
      </div>
      ${canSearchNaver?'<button type="button" class="dn-live" id="dnNaverLive">네이버 검색 결과 보기</button>':''}
      <div id="dnNaverStatus" role="status" class="dn-hint"></div>
      <div id="dnNaverResults" class="dn-naver-results"></div>
    </section>`;
  }
  // Occasional, explicit place searches only. Never send the passport or the user's position.
  async function openFoodSearch(term){
    const url=new URL('https://photon.komoot.io/api/');
    url.searchParams.set('q',term);
    url.searchParams.set('countrycode','KR');
    url.searchParams.set('limit','10');
    for(const tag of ['amenity:restaurant','amenity:cafe','amenity:fast_food','amenity:bar','amenity:pub','shop:bakery','amenity:ice_cream']){
      url.searchParams.append('osm_tag',tag);
    }
    const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),10000);
    try{
      const r=await fetch(url,{cache:'no-store',credentials:'omit',signal:controller.signal,referrerPolicy:'no-referrer'});
      if(!r.ok)throw Error('lookup');
      const {features}=await r.json();
      const items=[];
      for(const hit of features.slice(0,10)){
        const [lon,lat]=hit.geometry?.coordinates||[],p=hit.properties||{};
        if(!p.name||!foodPin(lat,lon)||p.countrycode?.toUpperCase()!=='KR')continue;
        const address=[...new Set([p.state,p.city,p.district,p.locality,p.street,p.housenumber].filter(Boolean))].join(' ');
        const cuisine=({cafe:'카페',bakery:'베이커리',ice_cream:'아이스크림',fast_food:'패스트푸드'})[p.osm_value]||'';
        items.push({name:p.name,address,lat,lon,cuisine});
      }
      return {ok:true,items};
    }catch{return {ok:false,error:'지도에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.'};}
    finally{clearTimeout(timer);}
  }
  function openMapCredit(){
    return '<a class="dn-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors · ODbL</a>';
  }
  function naverLiveResults(items){
    return items.map(item=>{
      let origin='';
      try{const u=new URL(item.link);if(['https:','http:'].includes(u.protocol)&&!u.username&&!u.password)origin=u.href;}catch{}
      const map=safeFoodUrl(item.mapUrl);
      return `<article class="dn-live-item">
        <strong>${h(item.name)}</strong> <small>${h(item.category)}</small>
        ${item.roadAddress?`<p>${h(item.roadAddress)}</p>`:''}
        ${item.address?`<p>${h(item.address)}</p>`:''}
        ${origin&&origin!==map?foodExternal(origin,'원본')+' ':''}${map?foodExternal(map,'네이버지도'):''}
      </article>`;
    }).join('')+'<a class="dn-credit" href="https://www.ncloud.com/product/applicationService/naverApiHub" target="_blank" rel="noopener noreferrer">Powered by NAVER Open API</a>';
  }
  function restaurantResult(it){
    const name=plain(it?.name,100).trim();
    if(!name)return null;
    const address=plain(it.roadAddress||it.address,300).trim();
    const {lat,lon}=it,area=foodArea(address,lat,lon);
    if(!foodPin(lat,lon))return null;
    return foodPlace({name,address,cuisine:it.cuisine,lat,lon,...area});
  }
  function bindRestaurantSearch({fill,fallback}={}){
    const q=$('#dnNaverQuery'),go=$('#dnNaverSearchBtn'),status=$('#dnNaverStatus'),box=$('#dnNaverResults');
    if(!q||!go)return;
    const live=$('#dnNaverLive');
    let generation=0,entries=[];
    function manual(term){
      if(fill)return;
      box.innerHTML='<button class="dn-btn dn-outline" type="button" data-pick="manual">지도에 직접 찍기</button>';
      box.querySelector('[data-pick="manual"]').onclick=()=>foodEdit(null,{name:term.slice(0,100),pickPin:true});
    }
    q.oninput=()=>{
      generation++;box.replaceChildren();status.textContent='';go.disabled=false;if(live)live.disabled=false;entries=[];
    };
    async function search(naver=false){
      if(go.disabled)return;
      const term=q.value.trim()||fallback?.()||'';
      if(!term){q.focus();return;}
      const id=++generation;
      entries=[];go.disabled=true;if(live)live.disabled=true;box.replaceChildren();status.textContent='검색 중…';
      const result=naver?await cloudSearchNaver(term):await openFoodSearch(term);
      if(id!==generation||!q.isConnected)return;
      go.disabled=false;if(live)live.disabled=false;
      if(!result.ok){status.textContent=result.error;if(!naver)manual(term);return;}
      if(naver){
        status.textContent=result.items.length?'NAVER 검색 결과':'네이버 검색 결과가 없어요.';
        box.innerHTML=result.items.length?naverLiveResults(result.items):'';
        return;
      }
      entries=result.items.map(restaurantResult).filter(Boolean);
      if(!entries.length){status.textContent='검색 결과가 없어요. 지역명을 함께 입력해 보세요.';manual(term);return;}
      status.textContent='';
      box.innerHTML=entries.map((place,i)=>{
        const label=fill?'정보 채우기':foodDuplicate(place)?'핀 보기':'핀 꽂기';
        return `<button type="button" class="dn-match" data-match="${i}" data-pick="${fill?'fill':'save'}">
          <span class="dn-naver-item"><strong>${h(place.name)}</strong><small>${h(place.address||foodAreaLabel(place))}</small></span>
          <span class="dn-save-match">${label}</span>
        </button>`;
      }).join('')+(fill?openMapCredit():'');
    }
    box.onclick=e=>{
      const b=e.target.closest('[data-match]');if(!b||b.disabled)return;
      const item=entries[Number(b.dataset.match)];
      if(!item)return;
      if(fill){fill(item);q.oninput();return;}
      const existing=foodDuplicate(item);
      b.disabled=true;
      try{
        if(existing){
          if(foodAddToActiveList(existing.id))save();
          showFoodPin(existing.id);
          return;
        }
        if(foodCommit([item]))showFoodPin(item.id);
        else foodHome(true,'기기 저장을 확인해 주세요.');
      }catch(err){status.textContent=err.message;b.disabled=false;}
    };
    go.onclick=()=>search();
    if(live)live.onclick=()=>search(true);
    q.onkeydown=e=>{
      if(e.key==='Enter'&&!e.isComposing){e.preventDefault();search();}
    };
  }
