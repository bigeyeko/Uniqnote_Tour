  // Load Places only after an explicit search. A shared load outlives a cancelled query.
  function hasKakaoSearch(){
    if(typeof window==='undefined')return false;
    const key=window.TOUR_SYNC_CONFIG?.kakaoJsKey;
    const origin=window.location?.origin||(typeof location!=='undefined'&&location.origin);
    return typeof key==='string'&&/^[0-9a-f]{32}$/.test(key)&&
      origin==='https://bigeyeko.github.io';
  }
  let kakaoLoader;
  function kakaoServices(){
    if(kakaoLoader)return kakaoLoader;
    kakaoLoader=new Promise((resolve,reject)=>{
      const ready=()=>window.kakao?.maps?.services;
      if(ready()?.Places&&ready().Status){resolve(ready());return;}
      const script=document.createElement('script');
      let done=false;
      function finish(ok){
        if(done)return;
        done=true;
        clearTimeout(timer);
        script.onload=script.onerror=null;
        if(ok&&ready()?.Places&&ready().Status)resolve(ready());
        else {script.remove();reject(Error('Kakao Maps'));}
      }
      const timer=setTimeout(()=>finish(false),8000);
      script.async=true;
      script.referrerPolicy='origin';
      script.setAttribute('data-runtime-only','');
      script.src='https://dapi.kakao.com/v2/maps/sdk.js?autoload=false&libraries=services&appkey='+window.TOUR_SYNC_CONFIG.kakaoJsKey;
      script.onerror=()=>finish(false);
      script.onload=()=>{
        try{window.kakao.maps.load(()=>finish(true));}
        catch{finish(false);}
      };
      try{document.head.appendChild(script);}catch{finish(false);}
    }).catch(err=>{kakaoLoader=null;throw err;});
    return kakaoLoader;
  }
  // These fields are for display only. Keep the response out of the passport.
  function kakaoResults(rows){
    const items=[],seen=new Set();
    const text=(v,n)=>typeof v==='string'?v.replace(/[\x00-\x1f\x7f]/g,' ').trim().slice(0,n):'';
    for(const row of rows){
      if(!row)continue;
      const group=row.category_group_code,parts=text(row.category_name,240).split(/\s*>\s*/);
      if(group!=='FD6'&&group!=='CE7'&&(group||parts[0]!=='음식점'))continue;
      const id=String(row.id??''),name=text(row.place_name,100);
      const lat=Number(row.y),lon=Number(row.x);
      if(!name||!/^\d{1,20}$/.test(id)||seen.has(id)||!foodPin(lat,lon))continue;
      const mapUrl='https://place.map.kakao.com/'+id;
      if(row.place_url){
        const parsed=/^https?:\/\/place\.map\.kakao\.com\/(\d+)\/?(?:[?#].*)?$/i.exec(row.place_url);
        if(!parsed||parsed[1]!==id)continue;
      }
      const address=text(row.road_address_name,300)||text(row.address_name,300);
      const phone=text(row.phone,32);
      const cuisine=parts.some(p=>/베이커리|제과점|빵집/.test(p))?'베이커리':
        group==='CE7'||parts.includes('카페')?'카페':
        (parts[0]==='음식점'?parts[1]:parts[0])?.slice(0,60)||'음식점';
      seen.add(id);
      items.push({name,address,lat,lon,cuisine,mapUrl,phone:/^[+()0-9 -]+$/.test(phone)?phone:''});
    }
    return items;
  }
  async function kakaoFind(term,signal){
    const failure=error=>({ok:false,items:[],error});
    const cancelled=failure('검색을 취소했어요.');
    const error=failure('카카오맵에 연결하지 못했어요. 다시 시도해 주세요.');
    if(signal?.aborted)return cancelled;
    if(!hasKakaoSearch())return failure('여기서는 카카오맵 검색을 사용할 수 없어요.');
    const query=typeof term==='string'?term.trim().slice(0,180):'';
    if(!query)return {ok:true,items:[]};
    return new Promise(resolve=>{
      let done=false;
      const abort=()=>finish(cancelled);
      const timer=setTimeout(()=>finish(error),12000);
      function finish(result){
        if(done)return;
        done=true;
        clearTimeout(timer);
        signal?.removeEventListener('abort',abort);
        resolve(result);
      }
      signal?.addEventListener('abort',abort,{once:true});
      kakaoServices().then(({Places,Status})=>{
        if(done)return;
        new Places().keywordSearch(query,(rows,status)=>{
          if(done)return;
          if(status===Status.ZERO_RESULT){finish({ok:true,items:[]});return;}
          if(status!==Status.OK||!Array.isArray(rows)){finish(error);return;}
          finish({ok:true,items:kakaoResults(rows)});
        },{size:15});
      }).catch(()=>finish(error));
    });
  }
  // Return the original independent row, never a spread or mutation of the search result.
  function kakaoMatch(item,independentItems=[]){
    const name=foodToken(item?.name);
    if(!name)return null;
    const road=p=>normal(p.address||'').replace(/^(서울|부산|대구|인천|광주|대전|울산|세종)(?:특별자치시|특별시|광역시)/,'$1')
      .replace(/\([가-힣0-9]+(?:동|가|리)\)$/,'');
    function samePlace(a,b){
      const address=road(a);
      if(/[로길]\d/.test(address)&&address===road(b))return true;
      if(!foodPin(a.lat,a.lon)||!foodPin(b.lat,b.lon))return false;
      const scale=Math.cos((a.lat+b.lat)*Math.PI/360);
      return Math.hypot(a.lat-b.lat,(a.lon-b.lon)*scale)*111195<=80;
    }
    const matches=p=>p!==item&&!p.mapUrl&&samePlace(item,p);
    const catalogue=diningRows().filter(row=>row.title===name&&matches(row.item)).map(row=>row.item);
    if(catalogue.length>1)return null;
    // A main store may be listed as '본점' only on one side. Require the same street number.
    if(!catalogue.length&&name.endsWith('본점')&&name.length>4){
      const base=name.slice(0,-2),addr=road(item);
      if(/[로길]\d/.test(addr)){
        const main=diningRows().filter(r=>r.title===base&&road(r.item)===addr&&!r.item.mapUrl);
        if(main.length===1)return main[0].item;
      }
    }
    const others=independentItems.filter(p=>p&&foodToken(p.name)===name&&matches(p));
    if(!catalogue.length)return others.length===1?others[0]:null;
    return others.every(p=>samePlace(catalogue[0],p))?catalogue[0]:null;
  }
