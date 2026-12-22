  // Read only user-selected saved places. No network requests or visit inference.
  function parseFoodBatch(rawString){
    const badFormat='식당 목록 CSV 또는 저장한 장소 GeoJSON을 선택해 주세요. 이동 기록과 압축 파일은 지원하지 않아요.';
    if(typeof rawString!=='string'||!rawString.trim())throw new Error('목록이 비어 있어요.');
    if(rawString.length>5*1024*1024)throw new Error('파일을 5MB 이하로 나눠 주세요.');
    const raw=rawString.trim().replace(/^sep=[\t;,]\r?\n/i,'');
    if(raw.includes('\0')||raw.includes('\ufffd'))throw new Error('압축을 풀고 UTF-8 형식으로 저장한 파일을 선택해 주세요.');
    const clean=s=>typeof s==='string'?s.trim().replace(/[\u0000-\u001f]+/g,' '):'';
    const key=s=>clean(s).normalize('NFKC').toLowerCase().replace(/[\s_.-]+/g,'');
    const result=[],seen=new Set();
    function add(name,address,link,menu,lat,lon){
      const url=safeFoodUrl(clean(link));
      if(link&&!url&&!clean(address)&&!clean(menu)&&!lat&&!lon)return;
      const pin=url?parseFoodShare(url):{};
      name=clean(name)||clean(pin.name);
      if(!name)return;
      address=clean(address);
      const degree=v=>typeof v==='number'?v:/^[-+]?\d+(?:\.\d+)?$/.test(clean(v))?Number(v):NaN;
      let y=degree(lat),x=degree(lon);
      if(!Number.isFinite(y)||!Number.isFinite(x)||(x===0&&y===0)){y=pin.lat;x=pin.lon;}
      if(!Number.isFinite(y)||!Number.isFinite(x)){y=null;x=null;}
      else if(y<31||y>40||x<123||x>133)return;
      const ids=[];
      if(url)ids.push('link:'+url);
      if(address)ids.push('address:'+JSON.stringify([key(name),key(address)]));
      if(y!==null)ids.push('pin:'+JSON.stringify([key(name),y,x]));
      if(!ids.length)ids.push('name:'+key(name));
      if(ids.some(id=>seen.has(id)))return;
      for(const id of ids)seen.add(id);
      result.push({name,address,url,lat:y,lon:x,menu:clean(menu)});
    }
    if(/^[{\[]/.test(raw)){
      let data;
      try{data=JSON.parse(raw);}catch{throw new Error(badFormat);}
      if(data?.type!=='FeatureCollection'||!Array.isArray(data.features))throw new Error(badFormat);
      for(const feature of data.features){
        if(feature?.type!=='Feature'||(feature.geometry&&feature.geometry.type!=='Point'))continue;
        const p=feature.properties||{},loc=p.Location||p.location||p['위치']||{};
        const country=clean(loc['Country Code']||loc.country_code||loc['국가 코드']);
        if(country&&country.toUpperCase()!=='KR')continue;
        const point=feature.geometry?.coordinates,fallback=loc['Geo Coordinates']||loc.geo_coordinates||{};
        const coords=Array.isArray(point)&&point.length>=2?point:[fallback.Longitude??fallback.longitude,fallback.Latitude??fallback.latitude];
        add(loc.Name||loc.name||loc['이름']||p.Title||p.title||p.name||p.Name||p['제목']||p['식당명'],
          loc.Address||loc.address||loc['주소']||p.address||p.Address||p['주소'],
          p['Google Maps URL']||p.google_maps_url||p['Google 지도 URL']||p.URL||p.url||p['지도 링크'],
          p.menu||p['메뉴'],coords[1],coords[0]);
      }
    }else{
      // Quoted fields may contain commas, doubled quotes or several lines.
      const header=raw.split(/[\r\n]/,1)[0];
      const delimiter=['\t',',',';'].sort((a,b)=>header.split(b).length-header.split(a).length)[0];
      let row=[],field='',quoted=false,index=null;
      function accept(){
        if(!row.some(s=>s.trim()))return;
        if(!index){
          const cols=row.map(key);
          const column=(...names)=>cols.findIndex(col=>names.includes(col));
          index={
            name:column('식당명','식당이름','가게명','상호명','상호','이름','장소명','매장명','업체명','제목','title','name','placename','restaurant'),
            address:column('주소','지번주소','도로명주소','식당주소','address','formattedaddress','streetaddress'),
            url:column('지도링크','지도url','링크','공유링크','지도주소','google지도url','url','link','mapsurl','googlemapsurl','mapurl'),
            menu:column('메뉴','대표메뉴','추천메뉴','먹은메뉴','menu'),
            lat:column('위도','lat','latitude'),lon:column('경도','lng','lon','longitude')
          };
          if(index.name<0&&index.url<0)throw new Error('첫 줄에 식당명, 주소, 지도 링크, 메뉴 등 열 이름을 넣어 주세요.');
          return;
        }
        add(row[index.name],row[index.address],row[index.url],row[index.menu],row[index.lat],row[index.lon]);
      }
      for(let n=0;n<=raw.length;n++){
        const c=raw[n];
        if(quoted){
          if(c===undefined)throw new Error('따옴표가 닫히지 않은 항목이 있어요. CSV 파일을 확인해 주세요.');
          if(c!=='"')field+=c;
          else if(raw[n+1]==='"'){field+='"';n++;}
          else quoted=false;
        }else if(c==='"'&&!field.trim()){quoted=true;field='';}
        else if(c===delimiter||c==='\r'||c==='\n'||c===undefined){
          row.push(field);field='';
          if(c!==delimiter){accept();row=[];if(c==='\r'&&raw[n+1]==='\n')n++;}
        }else field+=c;
      }
    }
    if(!result.length)throw new Error('가져올 수 있는 국내 장소가 없어요. 식당 이름과 목록 형식을 확인해 주세요.');
    return result;
  }
