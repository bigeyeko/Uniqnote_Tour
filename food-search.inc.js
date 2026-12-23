  // Public facts are bundled with the map. Nothing new is added to the Wix schema.
  const diningData=/* @food_catalog */{};
  const tourFoodCredit='https://www.data.go.kr/data/15101578/openapi.do';
  const diningIcon=name=>typeof wicon==='function'?wicon(name):'';
  const foodToken=s=>normal(s||'').replace(/[^가-힣a-z0-9]/g,'');
  const diningTypes=[
    ['베이커리',/베이커리|제과점|빵집|소보로|소보루|호두과자|단팥빵|크루아상|소금빵|마늘빵|베이글|바게트|식빵|도넛/],
    ['카페',/카페|커피|아메리카노|라떼|라테|에스프레소|카푸치노|밀크티|스무디|빙수|에이드|티하우스|드립커피|케이크|젤라[토또]|아이스크림|팥빙수|브런치카페|찻집|크로플|쌍화차|대추차|마카롱|스타벅스/],
    ['중식',/짬뽕|짜장|자장면|마라탕|탕수육|딤섬|중화요리|훠궈|양꼬치|유산슬|중국집|깐풍기|고추잡채/],
    ['일식',/초밥|스시|라멘|오마카세|돈[까가]스|돈카츠|규동|텐동|우동|사시미|소바|이자카야|카이센동|야키토리|장어덮밥|타코야키|규카츠/],
    ['양식',/파스타|스파게티|스테이크|리[조소]또|피자|뇨[끼키]|라자냐|브런치|샌드위치|햄버거|버거|비스트로|봉골레|알리오올리오|까르보나라|오믈렛|감바스|이탈리안|프렌치레스토랑/],
    ['분식',/떡볶이|김밥|떡튀순|쫄면|분식|핫도그/],
    ['동남아 요리',/팟타이|쌀국수|똠[양얌]|분짜|월남쌈|나시고[렝랭]/],
    ['한식',/한정식|한식|한우|보쌈|떡갈비|불고기|김치|갈비|누룽지|순대|추어탕|장어구이|갈치|백숙|국밥|막국수|수제비|칼국수|냉면|콩국수|잔치국수|고기국수|비빔국수|비빔밥|쌈밥|솥밥|돌솥|백반|게장|순두부|두부전골|삼겹|오겹|돼지구이|목살|오리구이|육회|해장국|곰탕|닭볶음|닭한마리|삼계탕|설렁탕|된장|감자탕|곱창|막창|대창|족발|산채|도토리묵|오리탕|찌개|청국장|불백|보리밥|제육|찜닭|곰국|황태|시래기|떡국|육개장|덮밥정식|전복죽|곰취|도라지|황태구이|청국장|수육|부대찌개|해물파전|감자전|메밀전병|돼지국밥/],
    ['해산물',/횟집|물회|회덮밥|모[둠듬]회|생선회|활어|꽃게|해물탕|조개구이|낙지|아귀찜|아구찜|대게|굴구이|랍스터|매운탕|해물찜|전복구이/]
  ];
  function cuisineFor(name,menu){
    for(const text of [menu,name]){const key=foodToken(text);if(!key)continue;const hit=diningTypes.find(([,re])=>re.test(key));if(hit)return hit[0];}
    return '';
  }
  let diningIndex,photoIndex,seoulMenus,seoulOptions;
  function foodPhotoKey(p){return foodPin(p.lat,p.lon)?[foodToken(p.name),p.lat.toFixed(5),p.lon.toFixed(5)].join('|'):'';}
  function indexDiningPhoto(name,address,lat,lon,path){
    const token=foodToken(name);
    if(!token||!foodPin(lat,lon)||!/^\d{2}\/\d+_image[0-9_]+\.(?:jpe?g|png|gif|bmp)$/i.test(path))return '';
    const url='https://tong.visitkorea.or.kr/cms/resource/'+path;
    if(!photoIndex.has(token))photoIndex.set(token,[]);
    photoIndex.get(token).push({address,lat,lon,url});
    return url;
  }
  function diningRows(){
    if(!diningIndex){
      photoIndex=new Map();
      diningIndex=(diningData.stops||[]).map(([code,name,address,lat,lon,category,menu,path])=>{
        const photo=indexDiningPhoto(name,address,lat,lon,path);
        const cuisine=category||cuisineFor(name,menu);
        const item={name,address,lat,lon,menu,cuisine,photo,code,inferred:!!cuisine&&!category};
        const title=foodToken(name);
        return {title,item,all:title+' '+foodToken(address)+' '+foodToken(menu)+' '+foodToken(cuisine)};
      });
      for(const row of diningData.photos||[])indexDiningPhoto(...row);
    }
    return diningIndex;
  }
  // Resolve against public location data at render time. Never put a remote
  // photo URL or the live search response into a shared passport record.
  function diningPhotoFor(place){
    if(!place?.name||!foodPin(place.lat,place.lon))return '';
    diningRows();
    const token=foodToken(place.name);
    const rows=photoIndex.get(token);
    if(!rows?.length)return '';
    const road=shopStreet(place.address),urls=new Set();
    for(const row of rows){
      const other=shopStreet(row.address);
      if(road&&other&&road!==other)continue;
      const metres=Math.hypot((row.lat-place.lat)*111195,(row.lon-place.lon)*89000);
      if(metres<=(road&&other?100:20))urls.add(row.url);
    }
    return urls.size===1?[...urls][0]:'';
  }
  function diningFind(term){
    const tokens=term.trim().split(/\s+/).map(foodToken).filter(Boolean);
    if(!tokens.length)return [];
    const name=foodToken(term),found=[];
    for(const row of diningRows()){
      if(!tokens.every(s=>row.all.includes(s)))continue;
      const exact=row.title===name, first=row.title.startsWith(name);
      const rank=(exact?500:first?220:row.title.includes(name)?120:0)+
        tokens.reduce((v,s)=>v+(row.title===s?70:row.title.includes(s)?30:0),0)+
        (row.item.menu?6:0)+(row.item.photo?7:0)+(row.item.cuisine?1:0);
      found.push({rank,item:row.item});
    }
    return found.sort((a,b)=>b.rank-a.rank).slice(0,45).map(hit=>hit.item);
  }
  // The Seoul file only gives a district, never pin its landmarks as restaurants.
  async function readDiningBook(encoded){
    if(!encoded||typeof DecompressionStream==='undefined')return {};
    try{
      const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
      const data=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      return await new Response(data).json();
    }catch{return {};}
  }
  function seoulMenuBook(){
    return seoulMenus??=readDiningBook(diningData.seoul);
  }
  function seoulMenu(item,book){
    const region=foodArea(item.address,item.lat,item.lon),d=byId.get(region.parentId);
    if(d?.region!=='서울')return '';
    return plain(book[d.name+'|'+foodToken(item.name)],120);
  }
  // Look up the district from the independent pin. Seoul's landmark coordinates
  // are never restaurant coordinates. A menu list alone is not a signature dish.
  async function seoulDetails(item,hit){
    const d=byId.get(foodArea(item.address,item.lat,item.lon).parentId);
    if(d?.region!=='서울')return item;
    const [menus,options]=await Promise.all([seoulMenuBook(),seoulOptions??=readDiningBook(diningData.seoulOptions)]);
    const prefix=d.name+'|',name=foodToken(item.name);
    let key=prefix+name,branch='';
    // For a shop filed without a branch, require a full public branch name in
    // the same district as well as a verified street and building number.
    if(hit&&!item.code&&shopStreet(item.address)&&shopStreet(item.address)===shopStreet(hit.address)){
      const full=foodToken(hit.name),entry=options[prefix+full];
      if(full.length>name.length&&full.startsWith(name)&&entry?.[0]&&foodToken(entry[0])===full){
        key=prefix+full;branch=entry[0];
      }
    }
    const menu=plain(menus[key],120).trim();
    return {...item,name:branch||item.name,menu,cuisine:item.cuisine||cuisineFor(item.name,menu),
      menuChoices:menu?[]:options[key]?.[1]||[]};
  }
  function diningPhoto(photo,name,large=false){
    // TourAPI's firstImage and firstImage2 pair is checked in the photo packer.
    const src=large&&photo?photo.replace('_image3_','_image2_'):photo;
    const fallback=src!==photo?` data-thumbnail="${h(photo)}"`:'';
    return `<span class="dn-photo"${large?'':' aria-hidden="true"'}>${diningIcon('food')}${src?`<img src="${h(src)}"${fallback} referrerpolicy="no-referrer" loading="${large?'eager':'lazy'}" decoding="async" alt="${h(name)} 대표 사진" title="한국관광공사 · TourAPI">`:''}</span>`;
  }
  function foodPhotoFailed(e){
    const img=e.target;
    if(img?.tagName!=='IMG'||!img.parentElement?.classList.contains('dn-photo'))return;
    if(img.dataset?.thumbnail){
      const url=img.dataset.thumbnail;
      delete img.dataset.thumbnail;
      img.src=url;
    }else img.remove();
  }
  window.addEventListener?.('error',foodPhotoFailed,true);
  function foodSavedPhoto(p,large=false){
    const url=diningPhotoFor(p);
    if(!url)return '';
    const picture=diningPhoto(url,p.name,large);
    return large?`<figure class="dn-venue">${picture}<figcaption><a href="${tourFoodCredit}" target="_blank" rel="noopener noreferrer">한국관광공사 · TourAPI</a></figcaption></figure>`:picture;
  }
  function diningPicks(){
    const picks=['403053','2010199','623223'].map(id=>diningRows().find(r=>r.item.code===id)?.item).filter(Boolean);
    if(!picks.length)return '';
    return `<section class="dn-picks"><h3>지역별 대표 메뉴</h3><div>${picks.map(p=>`<button type="button" data-dine="suggest" data-id="${h(p.name)}">${diningPhoto(p.photo,p.name)}<span>${h(p.address.split(' ')[0].startsWith('서울')?'서울':p.address.split(' ')[1].replace(/시$/,''))}</span><strong>${h(p.menu)}</strong></button>`).join('')}</div></section>`;
  }
  function useKakaoPlaces(){return typeof hasKakaoSearch==='function'&&hasKakaoSearch();}
  function restaurantSearchBox(){
    return `<section class="dn-naver-box" aria-label="식당 검색">
      <label for="dnNaverQuery">식당 찾기</label>
      <div class="dn-naver-bar">${diningIcon('search')}
        <input id="dnNaverQuery" type="search" enterkeyhint="search" autocomplete="off" maxlength="180" placeholder="지역, 식당 이름, 대표 메뉴">
        <button type="button" class="dn-btn dn-dark" id="dnNaverSearchBtn">${useKakaoPlaces()?'카카오맵 검색':'지도 검색'}</button>
      </div>
      ${canSearchNaver?'<button type="button" class="dn-live" id="dnNaverLive">네이버 검색 결과 보기</button>':''}
      <div id="dnMapShortcuts" role="group" aria-label="다른 지도에서 검색"></div>
      <div id="dnNaverStatus" role="status" class="dn-hint"></div>
      <div id="dnNaverResults" class="dn-naver-results"></div>
    </section>`;
  }
  // Occasional, explicit place searches only. Never send the passport or the user's position.
  async function openFoodSearch(term,controller=new AbortController()){
    const url=new URL('https://photon.komoot.io/api/');
    url.searchParams.set('q',term);
    url.searchParams.set('countrycode','KR');
    url.searchParams.set('limit','10');
    for(const tag of ['amenity:restaurant','amenity:cafe','amenity:fast_food','amenity:bar','amenity:pub','shop:bakery','amenity:ice_cream']){
      url.searchParams.append('osm_tag',tag);
    }
    const timer=setTimeout(()=>controller.abort(),10000);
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
        const menu=plain(p.firstmenu||p['menu:signature'],120).trim();
        items.push({name:p.name,address,lat,lon,cuisine,menu});
      }
      const book=items.some(p=>p.address.includes('서울')&&!p.menu)?await seoulMenuBook():{};
      for(const p of items){
        if(!p.menu)p.menu=seoulMenu(p,book);
        if(!p.cuisine){p.cuisine=cuisineFor(p.name,p.menu);p.inferred=!!p.cuisine;}
      }
      return {ok:true,items};
    }catch{return {ok:false,error:'지도에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.'};}
    finally{clearTimeout(timer);}
  }
  function openMapCredit(){
    return '<span class="dn-credits"><a class="dn-credit" href="https://www.data.go.kr/data/15083033/fileData.do" target="_blank" rel="noopener noreferrer">소상공인시장진흥공단</a><a class="dn-credit" href="'+tourFoodCredit+'" target="_blank" rel="noopener noreferrer">한국관광공사 · TourAPI</a><a class="dn-credit" href="https://www.data.go.kr/data/15084242/fileData.do" target="_blank" rel="noopener noreferrer">부산광역시</a><a class="dn-credit" href="https://www.data.go.kr/data/15098046/fileData.do" target="_blank" rel="noopener noreferrer">서울관광재단</a><a class="dn-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors · ODbL</a></span>';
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
    const {lat,lon}=it;
    if(!foodPin(lat,lon))return null;
    return foodPlace({name,address,cuisine:it.cuisine,menu:it.menu,lat,lon,...foodArea(address,lat,lon)});
  }
  function mergeDiningResults(local,remote){
    const nearby=(a,b)=>foodToken(a.name)===foodToken(b.name)&&Math.hypot((a.lat-b.lat)*111000,(a.lon-b.lon)*87000)<60;
    const items=local.slice();
    for(const it of remote)if(!items.some(a=>nearby(a,it)))items.push(it);
    return items;
  }
  // The result is a transient preview. The editable draft carries only the user's
  // query, independent catalogue/OSM fields and an official place link.
  function kakaoDraft(term,hit,source){
    const own=source&&restaurantResult(source);
    return {...(own||foodPlace({name:term.slice(0,100)})),mapUrl:safeFoodUrl(hit.mapUrl)};
  }
  function kakaoPreview(hit,source){
    const photo=diningPhotoFor(source)||diningPhotoFor(hit);
    if(!hit&&!photo)return '';
    const place=hit||source;
    return `<div class="dn-selection">
      ${photo?`<figure>${diningPhoto(photo,place.name,true)}<figcaption>사진 · 한국관광공사</figcaption></figure>`:''}
      <div>${hit?`<small>카카오맵 · ${h(hit.cuisine)}</small>`:''}
      <strong>${h(place.name)}</strong>
      ${place.address?`<span>${h(place.address)}</span>`:''}
      ${hit?.phone?`<span>${h(hit.phone)}</span>`:''}
      ${hit?foodExternal(hit.mapUrl,photo?'카카오맵에서 보기':'카카오맵에서 사진 보기'):''}</div>
    </div>${hit&&!source?'<p class="dn-linked">카카오맵 링크와 아래에 적은 내용을 저장해요.</p>':''}`;
  }
  let cancelDiningLookup;
  function bindRestaurantSearch({fill,fallback}={}){
    const q=$('#dnNaverQuery'),go=$('#dnNaverSearchBtn'),status=$('#dnNaverStatus'),box=$('#dnNaverResults');
    if(!q||!go)return;
    const live=$('#dnNaverLive'),shortcuts=$('#dnMapShortcuts');
    function showShortcuts(term){
      if(!shortcuts)return;
      shortcuts.innerHTML=term?[['naver','네이버지도'],['kakao','카카오맵'],['google','구글 지도']].map(([id,label])=>
        foodExternal(foodSearchUrl(id,term),label,'title="'+label+'에서 검색 · 새 창"')).join(''):'';
    }
    const kakao=useKakaoPlaces();
    let generation=0,entries=[],timer,controller,last='',count=7,kHits=[],sources=[];
    cancelDiningLookup=()=>{++generation;controller?.abort();clearTimeout(timer);kHits=[];sources=[];};
    function manual(term){
      if(fill)return;
      const manualText='<button class="dn-btn dn-outline" type="button" data-pick="manual">지도에 직접 찍기</button>';
      if(box.insertAdjacentHTML)box.insertAdjacentHTML('beforeend',manualText);
      else box.innerHTML+=manualText;
      box.querySelector('[data-pick="manual"]').onclick=()=>foodEdit(null,{name:term.slice(0,100),pickPin:true});
    }
    function paint(items){
      entries=items;
      const liveRows=kHits.slice(0,count).map((hit,i)=>{
        const source=sources[i];
        const exists=!fill&&foodList().some(p=>p.mapUrl===hit.mapUrl);
        return `<button type="button" class="dn-match" data-match="k${i}" data-pick="preview">
          ${diningPhoto(diningPhotoFor(source)||diningPhotoFor(hit),hit.name)}
          <span class="dn-naver-item">
            <span class="dn-result-name"><strong>${h(hit.name)}</strong><span class="dn-category">${h(hit.cuisine)}</span></span>
            ${source?.menu?`<span class="dn-result-menu"><span>대표</span> ${h(source.menu)}</span>`:''}
            <small>${h(hit.address)}</small>
            ${hit.phone?`<small>${h(hit.phone)}</small>`:''}
          </span><span class="dn-save-match">${exists?'기록 보기':fill?'정보 채우기':'선택'}</span></button>`;
      }).join('');
      const title=liveRows?`<div class="dn-source-title"><span>카카오맵</span><small>${kHits.length}곳</small></div>`:'';
      box.innerHTML=title+liveRows+(liveRows&&items.length?'<div class="dn-source-title">다른 검색 결과</div>':'')+entries.slice(0,count).map((it,i)=>{
        const place=restaurantResult(it);
        if(!place)return '';
        const label=fill?'정보 채우기':foodDuplicate(place)?'핀 보기':'선택';
        const category=it.cuisine?`<span class="dn-category" title="${it.inferred?'상호·메뉴 기준 분류':'음식 종류'}">${h(it.cuisine)}</span>`:'';
        return `<button type="button" class="dn-match" data-match="${i}" data-pick="preview">
          ${diningPhoto(diningPhotoFor(it),place.name)}<span class="dn-naver-item">
            <span class="dn-result-name"><strong>${h(place.name)}</strong>${category}</span>
            ${place.menu?`<span class="dn-result-menu"><span>대표</span> ${h(place.menu)}</span>`:''}
            <small>${h(place.address||foodAreaLabel(place))}</small>
          </span><span class="dn-save-match">${label}</span></button>`;
      }).join('')+(Math.max(items.length,kHits.length)>count?'<button type="button" class="dn-btn dn-text" data-match="more">검색 결과 더 보기</button>':'')+
        ((items.length||liveRows)&&fill?openMapCredit():'');
    }
    function reset(){
      ++generation;clearTimeout(timer);controller?.abort();kHits=[];sources=[];showShortcuts('');
      box.replaceChildren();status.textContent='';go.disabled=false;if(live)live.disabled=false;entries=[];last='';count=7;
    }
    // Typing stays local. Only the search button or Enter starts network requests.
    q.oninput=()=>{
      reset();
      const id=generation,term=q.value.trim();
      showShortcuts(term);
      if(!diningData.stops||foodToken(term).length<2)return;
      timer=setTimeout(()=>{
        if(id!==generation||!q.isConnected)return;
        const picks=diningFind(term);
        if(picks.length)paint(picks);
      },130);
    };
    async function search(naver=false){
      if(go.disabled)return;
      const term=q.value.trim()||fallback?.()||'';
      if(!term){q.focus();return;}
      reset();last=term;showShortcuts(term);const id=generation;
      go.disabled=true;if(live)live.disabled=true;
      const local=naver?[]:diningFind(term);
      if(local.length)paint(local);
      status.textContent=kakao&&!naver?'카카오맵 검색 중…':local.length?'':'검색 중…';
      controller=new AbortController();
      const current=()=>id===generation&&q.isConnected;
      // The independent lookup receives the original user query only. A late
      // response may enrich unselected rows but must never update an open form.
      const network=naver?cloudSearchNaver(term):openFoodSearch(term,controller);
      if(kakao&&!naver){
        const hits=await kakaoFind(term,controller.signal);
        if(!current())return;
        kHits=hits.items;
        go.disabled=false;if(live)live.disabled=false;
        const render=remote=>{
          sources=kHits.map(hit=>kakaoMatch(hit,remote));
          const items=mergeDiningResults(local,remote).filter(p=>!sources.includes(p));
          status.textContent=hits.ok?(kHits.length?'':'카카오맵 검색 결과가 없어요.'):hits.error;
          paint(items);manual(term);
        };
        render([]);
        const independent=await network;
        if(current()&&independent.items?.length)render(independent.items);
        return;
      }
      const result=await network;
      if(id!==generation||!q.isConnected)return;
      go.disabled=false;if(live)live.disabled=false;
      if(naver){
        status.textContent=result.ok?(result.items.length?'NAVER 검색 결과':'네이버 검색 결과가 없어요.'):result.error;
        box.innerHTML=result.ok&&result.items.length?naverLiveResults(result.items):'';
        return;
      }
      const items=mergeDiningResults(local,result.items||[]);
      if(!items.length){status.textContent=result.ok?'검색 결과가 없어요. 지역명을 함께 입력해 보세요.':result.error;manual(term);return;}
      status.textContent='';
      if(!local.length||items.length!==local.length)paint(items);
      manual(term);
    }
    box.onclick=async e=>{
      const b=e.target.closest('[data-match]');if(!b||b.disabled)return;
      if(b.dataset.match==='more'){count+=8;paint(entries);manual(last||q.value.trim());return;}
      const isLive=/^k\d+$/.test(b.dataset.match);
      const ix=Number(isLive?b.dataset.match.slice(1):b.dataset.match);
      const hit=isLive?kHits[ix]:null;
      if(isLive?!hit:!entries[ix])return;
      const id=++generation;
      controller?.abort();clearTimeout(timer);
      let source=isLive?sources[ix]:entries[ix];
      if(hit&&diningData.directory&&(!source||!shopStreet(source.address))){
        status.textContent='식당 정보 확인 중…';
        b.disabled=true;
        try{
          const shop=await lookupShop(hit,diningData.directory);
          if(shop)source=source?{...source,...shop,cuisine:shop.cuisine||source.cuisine}:shop;
        }catch{/* Keep an independent match if a tile is temporarily unavailable. */}
        if(id!==generation||!q.isConnected)return;
      }
      if(source&&!source.menu&&diningData.seoulOptions&&source.address?.includes('서울')){
        b.disabled=true;
        source=await seoulDetails(source,hit);
        if(id!==generation||!q.isConnected)return;
      }
      const item=hit?kakaoDraft(last,hit,source):restaurantResult(source);
      if(!item)return;
      reset();
      if(fill){q.value='';fill(item,hit,source);return;}
      // Merely opening a search result must never change the shared diary or a list.
      const existing=foodDuplicate(item);
      if(existing){showFoodPin(existing.id);return;}
      foodEdit(null,item,hit,source);
    };
    go.onclick=()=>search();
    if(live)live.onclick=()=>search(true);
    q.onkeydown=e=>{
      if(e.key==='Enter'&&!e.isComposing){e.preventDefault();search();}
    };
  }
