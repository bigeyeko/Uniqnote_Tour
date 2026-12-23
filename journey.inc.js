  // The illustrated overworld and the detailed geographic atlas share place IDs.
  const artStops = [
    ['region-seoul',757,202,'한강의 야상곡','west'],
    ['region-incheon',631,243,'부두에 남은 휘파람','west'],
    ['region-gyeonggi',819,272,'성곽을 따라 걷는 왈츠','east'],
    ['region-gangwon',1018,201,'풍차 너머의 아침','east'],
    ['kidi-287201023',482,207,'바다에 머무는 저녁빛','west'],
    ['kidi-287201024',502,214,'작은 포구의 노래','east'],
    ['dokdo-seodo',1435,283,'대한봉에 이는 바람','west'],
    ['dokdo-dongdo',1451,286,'첫 햇살을 맞는 등대','east'],
    ['kidi-479401001',1310,243,'절벽에 부서지는 파도','east'],
    ['region-chungbuk',901,332,'호수에 번지는 화음','east'],
    ['region-chungnam',663,367,'노을이 물든 서해','west'],
    ['region-sejong',767,379,'금강 위의 작은 소절','west'],
    ['region-daejeon',824,431,'기차가 지나간 오후','east'],
    ['region-gyeongbuk',1048,389,'석탑에 내려앉은 달빛','east'],
    ['region-daegu',955,469,'골목 끝의 재즈 클럽','west'],
    ['region-ulsan',1114,504,'고래를 부르는 노래','east'],
    ['region-busan',1043,617,'다리 아래 일렁이는 빛','east'],
    ['region-gyeongnam',898,581,'남해의 작은 푸가','west'],
    ['region-jeju',543,811,'바람이 건네는 전주곡','east'],
    ['region-jeonnam',655,655,'섬과 섬 사이의 쉼표','west'],
    ['region-gwangju',759,594,'빛고을의 저녁 산책','east'],
    ['region-jeonbuk',736,491,'기와지붕 위의 봄','west'],
    ['kidi-521301004',580,495,'물결을 타는 멜로디','west']
  ];
  const worldIconPaths = {
    layers:'<path d="m2 8 10-5 10 5-10 5-10-5Zm0 4 10 5 10-5M2 16l10 5 10-5"/>',
    book:'<path d="M3 5Q8 3 12 6Q16 3 21 5V19Q16 17 12 20Q8 17 3 19Z"/><path d="M12 6V20M6 8.5l3 .5m-3 3 3 .5m6-3.5 3-.5m-3 4 3-.5"/>',
    food:'<path d="M3 3v5a4 4 0 0 0 8 0V3M7 3v18M20 21V3c-3 0-5 5-5 10h5"/>',
    camera:'<path d="M2 7h5l2-3h6l2 3h5v13H2z"/><circle cx="12" cy="13" r="4"/><path d="M18 10h1"/>',
    chest:'<path d="M2 11V8.5Q2 5 6 5H18Q22 5 22 8.5V11M2 11H22V19H2Z M6 5V19M18 5V19"/><path d="M10 10H14V14H10Z" fill="currentColor"/>',
    medal:'<path d="M4 3h6l4 6-4 1Zm16 0h-6l-2 3m6 0-3 4"/><circle cx="12" cy="15" r="6.4"/><path d="m12 11.5 1.1 2.3 2.5.3-1.8 1.8.4 2.5-2.2-1.2-2.2 1.2.4-2.5-1.8-1.8 2.5-.3Z" fill="currentColor" stroke="none"/>',
    menu:'<path d="M3 5H21M3 12H21M3 19H21"/>',
    sound:'<path d="M3 9H7L12 5V19L7 15H3ZM16 8Q20 12 16 16M19 5Q26 12 19 19"/>',
    mute:'<path d="M3 9H7L12 5V19L7 15H3ZM16 9L22 15M16 15L22 9"/>',
    search:'<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/>',
    map:'<path d="M2 5L9 3L15 5L22 3V19L15 21L9 19L2 21ZM9 4V19M15 5V20"/>',
    compass:'<circle cx="12" cy="12" r="9"/><path d="M16 7L13.4 13.4L7 16L10 10Z"/><path d="M12 1V3M12 21V23M1 12H3M21 12H23"/>',
    piano:'<path d="M2 5H22V19H2Z M7 13V19M12 13V19M17 13V19"/><path d="M7 5V13M12 5V13M17 5V13" stroke-width="2.7"/>',
    notes:'<path d="M8 17V6L20 3V14M8 10L20 7"/><ellipse cx="5" cy="17.5" rx="3.3" ry="2.5" transform="rotate(-18 5 17.5)" fill="currentColor"/><ellipse cx="17" cy="14.5" rx="3.3" ry="2.5" transform="rotate(-18 17 14.5)" fill="currentColor"/>',
    stamp:'<path d="M9 9Q7 3 12 3Q17 3 15 9L14 12Q21 12 21 17H3Q3 12 10 12ZM4 21H20"/>',
    plus:'<path d="M4 12H20M12 4V20"/>',minus:'<path d="M4 12H20"/>',cross:'<path d="M5 5L19 19M5 19L19 5"/>',
    star:'<path d="M12 2L14.9 8.7L22 9.3L16.5 14.3L18.2 21.5L12 17.5L5.8 21.5L7.5 14.3L2 9.3L9.1 8.7Z" fill="currentColor"/>',
    next:'<path d="M9 5l7 7-7 7"/>',prev:'<path d="M15 5l-7 7 7 7"/>',
    play:'<path d="m7 4 13 8-13 8z" fill="currentColor"/>', stop:'<path fill="currentColor" d="M6 6H18V18H6Z"/>',
    eye:'<path d="M1.5 12Q12 -3 22.5 12Q12 27 1.5 12Z"/><circle cx="12" cy="12" r="3.7"/>'
  };
  function wicon(name){return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">'+worldIconPaths[name]+'</svg>';}
  let tuneCtx=null,tuneNodes=[];
  window.tourSound=true;
  try{window.tourSound=localStorage.getItem('uniqnote-effects')!=='off';}catch{}
  function soundMode(on){
    window.tourSound=!!on;
    try{localStorage.setItem('uniqnote-effects',on?'on':'off');}catch{}
    const key=$('#worldSound');if(key){key.innerHTML=wicon(on?'sound':'mute');key.title=on?'게임 소리 끄기':'게임 소리 켜기';key.setAttribute('aria-label',key.title);key.setAttribute('aria-pressed',String(on));}
    if(!on)stopTune();
  }
  window.addEventListener('tour-sound-change',e=>soundMode(e.detail));
  function tourPiano(midi,delay=0,duration=.7,volume=.06){
    if(!window.tourSound)return;
    try{
      tuneCtx??=new (window.AudioContext||window.webkitAudioContext)();
      if(tuneCtx.state==='suspended')tuneCtx.resume().catch(()=>{});
      const t=tuneCtx.currentTime+delay+.008,hz=440*Math.pow(2,(midi-69)/12);
      [1,2,3,4.002].forEach((pitch,i)=>{
        const o=tuneCtx.createOscillator(),g=tuneCtx.createGain(),len=duration*(1-i*.15);
        o.frequency.value=hz*pitch;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(volume*[1,.23,.12,.04][i],t+.009);
        g.gain.exponentialRampToValueAtTime(.0001,t+len);o.connect(g);g.connect(tuneCtx.destination);
        tuneNodes.push(o);o.onended=()=>{o.disconnect();g.disconnect();tuneNodes=tuneNodes.filter(x=>x!==o);};o.start(t);o.stop(t+len+.04);
      });
    }catch{}
  }
  function stopTune(){
    for(const n of tuneNodes)try{n.stop();}catch{}tuneNodes=[];
  }
  const uqSeas=[
    {name:'연평도',art:'yeonpyeong',x:490,y:209,ids:['kidi-287201023','kidi-287201024']},
    {name:'독도',art:'dokdo',x:1443,y:284,ids:['dokdo-seodo','dokdo-dongdo']}
  ];
  function showIslets(sea) {
    const img=$('[data-art="'+sea.art+'"]');
    const options=sea.ids.map(id=>`<button type="button" class="secondary" data-shore="${id}">${h(byId.get(id).name)}${visited(id)?' ✓':''}</button>`).join('');
    openDialog(`<div class="page-eyebrow">UNIQNOTE · ISLANDS</div><h2 id="dialogTitle">${sea.name}</h2>
      <div class="uqSeascape"><img alt="${sea.name}" /></div>
      <div class="uqShores">${options}</div>`);
    $('.uqSeascape img').src=img.src;
    $$('.uqShores button').forEach(el=>el.addEventListener('click',()=>{closeDialog();chooseSpot(el.dataset.shore);}));
  }
  const hereId=id=>artStops.find(s=>s[0]===id)?.[0]||REGIONS.find(r=>r.region===byId.get(id)?.region)?.id||'region-seoul';
  let spotlight='region-seoul',worldMode=false,travelFrom='',mapMotionUntil=0;
  let tripX=0,tripY=0,scale=1,baseW=0,baseH=0,frameW=0,frameH=0;
  const worldReduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  // The artwork and the survey data use different projections. Interpolate the
  // existing stops onto a local equirectangular chart, then zoom on real points.
  const chartScaleMax=32;
  const chartStep=(z,a,b)=>{const t=Math.max(0,Math.min(1,(z-a)/(b-a)));return t*t*(3-2*t);};
  const chartX=lon=>(lon-127.5)*Math.cos(36*Math.PI/180);
  const chartY=lat=>35.9-lat;
  const chartBlend=z=>chartStep(z,1.34,2.42);
  const firstCities=new Map([
    ['춘천시',[881,158]],['강릉시',[1052,222]],['원주시',[919,257]],['수원시',[757,278]],
    ['천안시',[746,329]],['청주시',[832,355]],['충주시',[940,305]],['안동시',[1022,342]],
    ['포항시',[1134,417]],['경주시',[1091,456]],['전주시',[762,483]],['군산시',[678,458]],
    ['순천시',[808,624]],['목포시',[637,626]],['진주시',[849,562]],['창원시',[958,577]],
    ['서귀포시',[553,838]],['속초시',[987,127]],
    ['파주시',[696,146]],['포천시',[828,130]],['안산시',[696,276]],
    ['평택시',[714,317]],['제천시',[968,276]],['동해시',[1096,267]],
    ['보령시',[639,417]],['남원시',[809,548]],['여수시',[829,671]],
    ['구미시',[961,407]],['통영시',[912,661]],['김해시',[994,551]]
  ]);
  let chartPaths,chartPlaces,chartCanvas,chartContext,chartLabels,chartHud,chartStops;
  let freePan=false,viewFrame=0,paintedView=null,wheelFrame=0;
  function chartPoint(place,w,hh,mix,art){
    const x=w/2+chartX(place.lon)*hh/6.2, y=hh/2+chartY(place.lat)*hh/6.2;
    if(!art||mix===1)return [x,y];
    return [x*mix+art[0]*w/1672*(1-mix),y*mix+art[1]*hh/941*(1-mix)];
  }
  function chartShape(f){
    const {geometry:g,properties}=f,path=new Path2D();
    let west=Infinity,north=Infinity,east=-Infinity,south=-Infinity;
    for(const rings of g.type==='Polygon'?[g.coordinates]:g.coordinates)for(const ring of rings){
      for(let j=0;j<ring.length;j++){
        const x=chartX(ring[j][0]),y=chartY(ring[j][1]);
        if(j)path.lineTo(x,y);else path.moveTo(x,y);
        west=Math.min(west,x);east=Math.max(east,x);north=Math.min(north,y);south=Math.max(south,y);
      }
      path.closePath();
    }
    return {path,west,east,north,south,id:properties.id,parent:properties.parentAdminCode};
  }
  function prepareChart(){
    // Reuse the detailed map's bundled geometry. Bounding boxes keep islands
    // and districts outside the viewport out of the paint loop.
    const neighbours=window.BASEMAP_DATA.features.filter(f=>f.properties.iso3!=='KOR').map(chartShape);
    const regions=window.TRAVEL_REGIONS.features.map((f,i)=>({
      ...chartShape(f),tint:['#81c8a4','#76bbaa','#aad299','#78bfaf','#93cc9d','#9bcead'][i%6],
      districts:window.ADMIN_BOUNDARIES.features.filter(d=>d.properties.regionId===f.properties.id).map(chartShape)
    }));
    const islets=(window.COAST_DATA?.features||[]).map(chartShape);
    return {neighbours,regions,islets};
  }
  function drawChart(cx,cy,unit,z,mix){
    const c=chartContext;
    if(!mix){chartCanvas.hidden=true;return;}
    chartPaths??=prepareChart();
    chartCanvas.hidden=false;
    const dpr=Math.min(window.devicePixelRatio||1,2,Math.sqrt(4200000/(frameW*frameH)));
    const cw=Math.ceil(frameW*dpr),ch=Math.ceil(frameH*dpr);
    if(chartCanvas.width!==cw||chartCanvas.height!==ch){
      chartCanvas.width=cw;chartCanvas.height=ch;
      chartCanvas.style.width=frameW+'px';chartCanvas.style.height=frameH+'px';
    }
    chartCanvas.style.opacity=mix;
    c.setTransform(dpr,0,0,dpr,0,0);
    const sea=c.createLinearGradient(0,0,frameW*.65,frameH);
    sea.addColorStop(0,'#074c81');sea.addColorStop(.62,'#086b97');sea.addColorStop(1,'#08456d');
    c.fillStyle=sea;c.fillRect(0,0,frameW,frameH);
    c.translate(cx,cy);c.scale(unit,unit);c.lineJoin='round';
    const west=(-cx-15)/unit,north=(-cy-15)/unit,east=(frameW-cx+15)/unit,south=(frameH-cy+15)/unit;
    const visible=p=>p.west<east&&p.east>west&&p.north<south&&p.south>north;
    const stroke=(p,color,width)=>{c.lineWidth=width/unit;c.strokeStyle=color;c.stroke(p.path);};
    const fill=(p,color)=>{c.fillStyle=color;c.fill(p.path,'evenodd');};
    const grid=unit>1500?.05:unit>620?.1:unit>300?.25:.5;
    c.beginPath();
    for(let x=Math.floor(west/grid)*grid;x<east;x+=grid){c.moveTo(x,north);c.lineTo(x,south);}
    for(let y=Math.floor(north/grid)*grid;y<south;y+=grid){c.moveTo(west,y);c.lineTo(east,y);}
    c.strokeStyle='#a0e4ea21';c.lineWidth=.7/unit;c.stroke();
    const land=chartPaths.regions.filter(visible);
    for(const p of chartPaths.neighbours)if(visible(p)){fill(p,'#538e87');stroke(p,'#a4caba',1.5);}
    for(const p of land){stroke(p,'#4bded02e',17);stroke(p,'#89eacc55',6);}
    for(const p of chartPaths.islets){
      if(!visible(p)||(p.east-p.west+p.south-p.north)*unit<.8)continue;
      fill(p,'#75b993');stroke(p,'#c5ebc1',.65);
    }
    for(const p of land){
      const tint=c.createLinearGradient(p.west,p.north,p.east,p.south);
      tint.addColorStop(0,p.tint);tint.addColorStop(1,'#4e9c8b');
      fill(p,tint);
      if(z>2.05){
        // Clip county polygons to land. Some coastal boundaries extend out to sea.
        c.save();c.clip(p.path,'evenodd');c.globalAlpha=chartStep(z,2.05,3.1);
        for(const [index,d] of p.districts.entries()){
          if(!visible(d)||(d.parent&&z<4))continue;
          if(!d.parent)fill(d,['#10464710','#ffe99927','#ffffff0c','#446e5409'][index%4]);
          stroke(d,d.parent?'#fdfae770':'#fdfae79e',d.parent ? .65 : .95);
        }
        c.restore();
      }
    }
    for(const p of land){stroke(p,'#1b61618c',2.3);stroke(p,'#fff6cf',1.15);}
    c.resetTransform();
  }
  function chartCandidates(places){
    const entries=[],order=[...firstCities.keys()];
    for(const p of places){
      if(!Number.isFinite(p.lat)||!Number.isFinite(p.lon)||p.kind==='region'||artStops.some(v=>v[0]===p.id))continue;
      const {base,seen,wish}=pinLayers(p);
      if(!base&&!seen&&!wish)continue;
      const major=p.isAdministrative&&firstCities.get(p.name);
      let level,kind;
      if(major){level=1.16;kind='city';}
      else if(p.isAdministrative){
        if(p.administrativeTypeCode==='single_tier_city')continue;
        level=p.parentAdminCode?4.2:p.name.endsWith('구')?3.25:p.name.endsWith('군')?2.32:1.86;
        kind=level<2?'city':'district';
      }else if(p.kind==='custom'){level=2.5;kind=p.category==='restaurant'?'food':'saved';}
      else if(p.kind==='inhabited'){level=featured.includes(p.name)?2.1:4.6;kind='isle';}
      else if(p.kind==='poi'||p.kind==='village'){
        level=p.id.startsWith('poi-highlight-')?3.75:p.kind==='poi'?6:8;kind='sight';
      }else if(p.kind==='uninhabited'){level=13;kind='isle';}
      else continue;
      if(seen||wish||kind==='food')level=Math.min(level,2.05);
      if(!base)kind='mark';
      const priority=p.kind==='custom'||seen||wish?0:major?1+order.indexOf(p.name)/100:level;
      entries.push({p,level,kind,major,priority,seen,wish});
    }
    return entries.sort((a,b)=>a.level-b.level);
  }
  function chartLayout(places,z,w,hh,mix,left,top,width,height,used){
    const layouts=new Map(),small=width<700,visible=[],focus=chartStep(z,5,10);
    const density=1-.70*(1-chartStep(z,1.35,2.65));
    const maxLabels=Math.max(5,Math.ceil(width*height*density/(small?24500:33300)));
    for(const {p,kind,level,major,priority,seen,wish} of places){
      if(level>=z)break;
      let [x,y]=chartPoint(p,w,hh,mix,major);
      x+=left;y+=top;
      if(x<7||x>width-7||y<16||y>height-21)continue;
      const local=Math.hypot((x-width/2)/width,(y-height/2)/height);
      // Reserve room for nearby landmarks as the user drills down into a city.
      const proximity=Math.floor(local*6)*1.25*focus;
      const detail=kind==='sight'?Math.min(4.4,level-1.6)*focus:0;
      const rank=priority===0?0:priority+proximity-detail;
      visible.push({p,x,y,kind,level,rank,seen,wish});
    }
    visible.sort((a,b)=>a.rank-b.rank);
    const slotCount=Math.ceil(maxLabels*(.25+.4*chartStep(z,8,18)));
    let sights=0;
    for(const {p,x,y,kind,level,seen,wish} of visible){
      if(layouts.size>=maxLabels)break;
      const suggestion=kind==='sight'&&!seen&&!wish;
      if(suggestion&&sights>=slotCount)continue;
      const limit=small?8:13;
      const label=kind==='mark'?'':p.name.length>limit+1?p.name.slice(0,limit)+'…':p.name;
      const size=(kind==='city'?14:13)-(small?1:0);
      const anchored=seen||wish||kind==='food'||kind==='sight';
      const boxW=kind==='mark'||kind==='sight'?36:Math.ceil(label.length*size+(seen?48:anchored?36:27)),halfH=seen||kind==='sight'?18:15,tip=13;
      const options=anchored?[[x-boxW/2,y-halfH,x+boxW/2,y+halfH]]:[
        [x-tip,y-halfH,x-tip+boxW,y+halfH],
        [x+tip-boxW,y-halfH,x+tip,y+halfH],
        [x-boxW/2,y-46,x+boxW/2,y+5],
        [x-boxW/2,y-5,x+boxW/2,y+46]
      ];
      // Use a short leader to keep records near the player selectable. The tip,
      // not the displaced button centre, marks the original location.
      if(anchored&&!suggestion)for(const gap of [10,26,44,62]){
        options.push([x+gap,y-halfH,x+gap+boxW,y+halfH],
          [x-gap-boxW,y-halfH,x-gap,y+halfH],
          [x-boxW/2,y+gap,x+boxW/2,y+gap+halfH*2],
          [x-boxW/2,y-gap-halfH*2,x+boxW/2,y-gap]);
      }
      for(const [side,r] of options.entries()){
        if(r[0]<3||r[2]>width-3||r[1]<3||r[3]>height-3)continue;
        if(used.some(([l,t,b,d])=>r[2]+3>l&&r[0]-3<b&&r[3]+3>t&&r[1]-3<d))continue;
        if(suggestion)sights++;
        const px=anchored?(r[0]+r[2])/2:x,py=anchored?(r[1]+r[3])/2:y;
        const distance=side&&anchored?Math.max(r[0]-x,x-r[2],r[1]-y,y-r[3]):0;
        used.push(r);layouts.set(p.id,{p,x:px,y:py,label,side,size,kind,seen,wish,anchored,distance,alpha:chartStep(z,level,level+.15)});
        break;
      }
    }
    return layouts;
  }
  const visiblePlaces=new Map();
  function placeChartLabels(z,w,hh,mix,left,top,blocked){
    if(z>1.16)chartPlaces??=chartCandidates(all);
    const next=chartLayout(chartPlaces||[],z,w,hh,mix,left,top,frameW,frameH,blocked);
    for(const [id,button] of visiblePlaces){
      if(!next.has(id)){button.remove();visiblePlaces.delete(id);}
    }
    for(const [id,{p,x,y,label,side,size,kind,seen,wish,anchored,distance,alpha}] of next){
      let b=visiblePlaces.get(id);
      if(!b){
        b=document.createElement('button');b.type='button';b.dataset.chartPlace=id;
        visiblePlaces.set(id,b);chartLabels.appendChild(b);
      }
      // Only change a caption or its logo when the underlying pin changes.
      const visit=seen&&lastVisit(id);
      if(b._pin!==p||b._visit!==visit||b._kind!==kind||b._wish!==wish||b._size!==size){
        b._pin=p;b._visit=visit;b._kind=kind;b._wish=wish;b._size=size;
        b.className='chart-place chart-'+kind+(kind==='sight'?' tour-place-hint':'')+(seen?' has-seal':'')+(wish?' has-wish':'');
        b.dataset.ward=p.isAdministrative&&p.name.endsWith('구')?'yes':'no';
        b.style.fontSize=size+'px';
        b.textContent=kind==='sight'?'':label;
        const icon=seen?stamp(visit,'chart-seal'):wish?wicon('star'):kind==='sight'?travelSymbol(placeLayer(p)):kind==='food'?wicon('food'):'';
        if(icon)b.insertAdjacentHTML('afterbegin',icon+'<i aria-hidden="true" class="chart-leader"></i>');
        if(kind==='sight'){
          b.dataset.symbol=placeLayer(p);
          b.insertAdjacentHTML('beforeend','<span class="place-hint" aria-hidden="true">'+h(p.name)+'</span>');
        }
        const name=tourVenue(p)?(p.city||p.region)+' 공연':p.name;
        b.setAttribute('aria-label',p.region+' '+name+(seen?' 방문 도장':'')+(p.isAdministrative?' 지역 탐험':' 상세 보기'));
      }
      if(kind==='sight'){
        const safe=Math.min(117,frameW*.31+10);
        const nudge=Math.max(safe-x,Math.min(0,frameW-safe-x));
        b.style.setProperty('--hint-x',nudge+'px');b.dataset.below=y<104?'yes':'no';
      }
      if(anchored){
        b.dataset.side='centre';
        b.dataset.leader=distance?['left','right','up','down'][(side-1)%4]:'';
        b.style.setProperty('--reach',distance+'px');
      }else{
        b.dataset.side=['east','west','north','south'][side];
        delete b.dataset.leader;
      }
      b.style.left=x+'px';b.style.top=y+'px';b.style.opacity=alpha;
    }
  }
  function mapPosition(id=spotlight,z=scale){
    const [key,x,y]=artStops.find(s=>s[0]===id)||artStops[0];
    const [u,v]=chartPoint(byId.get(key),baseW,baseH,chartContext?chartBlend(z):0,[x,y]);
    return [u/baseW,v/baseH];
  }
  function paintJourney(view){
    paintedView=view;
    const {x,y,z}=view,board=$('#tourBoard'),portrait=frameW/frameH<.87;
    const mix=chartContext?chartBlend(z):0,full=mix===1;
    const w=baseW*z,hh=baseH*z,cx=frameW/2+x,cy=frameH*(portrait?.44:.5)+y;
    const left=cx-w/2,top=cy-hh/2;
    // At high zoom keep the actual drawing surface at viewport size. Enlarging a
    // masked bitmap to 32× would exceed mobile GPU texture limits.
    board.classList.toggle('charted',full);
    board.classList.toggle('local-pins',z>=2.2);
    board.classList.toggle('projecting',mix>0);
    board.style.width=(full?frameW:w)+'px';board.style.height=(full?frameH:hh)+'px';
    board.style.transform=full?'none':'translate3d('+left+'px,'+top+'px,0)';
    if(chartContext){
      if(mix){chartCanvas.style.left=(full?0:-left)+'px';chartCanvas.style.top=(full?0:-top)+'px';}
      drawChart(cx,cy,hh/6.2,z,mix);
    }
    const blocked=chartHud?.slice()||[];
    for(const {b,key,art,sea} of chartStops){
      const here=sea?sea.ids.includes(spotlight):key===spotlight;
      const [u,v]=chartPoint(byId.get(here?spotlight:key),w,hh,mix,art);
      const sx=left+u,sy=top+v;
      const posX=full?sx+'px':u/w*100+'%',posY=full?sy+'px':v/hh*100+'%';
      b.style.left=posX;b.style.top=posY;
      if(here){
        const actor=$('#playerFigure');
        actor.style.left=posX;actor.style.top=posY;
        const halfWidth=portrait?32:47;
        blocked.push([sx-halfWidth,sy-Math.min(165,Math.max(80,frameH*.14)),sx+halfWidth,sy+(portrait?35:48)]);
      }else{
        const wide=key.startsWith('region-')?mapLayers.regions:mapLayers.islands;
        const size=portrait?17:21;
        blocked.push([sx-(wide?72:size),sy-size,sx+(wide?72:size),sy+(wide?43:size)]);
      }
    }
    placeChartLabels(z,w,hh,mix,left,top,blocked);
    $('#journey').classList.toggle('show-chart',z>1.16);
    $('#uqEast').hidden=!mapLayers.islands||z>1.001||!portrait||left+w*1452/1672<frameW-43;
  }
  function shiftPicture(follow=false,animate=false){
    const board=$('#tourBoard'),frame=$('#journey');
    if(!board||!frame||frame.hidden)return;
    frameW=frame.clientWidth;frameH=frame.clientHeight;
    if(!frameW||!frameH)return;
    const portrait=frameW/frameH<.87,wide=frameW/frameH>2.03;
    baseH=portrait?Math.max(Math.min(frameW*1.53,frameH*.78),frameH*.70):frameH;
    baseW=portrait?baseH*1.52:wide?frameW:Math.max(frameW,baseH*1.44);
    const w=baseW*scale,hh=baseH*scale,[fx,fy]=mapPosition();
    if(follow){
      freePan=false;tripX=(.5-fx)*w;tripY=(.5-fy)*hh;
      if(scale===1&&!portrait&&fx>.25&&fx<.74)tripX=0;
    }
    const xRange=Math.max(0,(w-frameW)/2),yRange=Math.max(0,(hh-frameH*(portrait?.76:1))/2);
    tripX=Math.min(xRange,Math.max(-xRange,tripX));tripY=Math.min(yRange,Math.max(-yRange,tripY));
    if(chartContext&&scale>=2.42){
      const unit=hh/6.2;
      tripX=Math.min(-chartX(124.4)*unit,Math.max(-chartX(132.05)*unit,tripX));
      tripY=Math.min(-chartY(38.72)*unit,Math.max(-chartY(33)*unit,tripY));
    }
    if(!chartHud||!paintedView||follow){
      chartHud=$$('.tour-brand,.tour-nav,.tour-zoom,#uqHandbook,.tour-tools,.tour-scene,.tour-finder',frame)
        .map(el=>{const b=el.getBoundingClientRect();return [b.left-6,b.top-6,b.right+6,b.bottom+6];});
      chartHud.push([0,frameH-28,frameW,frameH]);
    }
    $('#tourZoomOut').disabled=scale<=1;$('#tourZoomIn').disabled=scale>=(chartContext?chartScaleMax:2.8);
    if(viewFrame)cancelAnimationFrame(viewFrame);
    viewFrame=0;
    const start=paintedView,end={x:tripX,y:tripY,z:scale};
    if(!start||!animate||worldReduced()){paintJourney(end);return;}
    // Wheel events can arrive more often than display frames. Always sample
    // the most recent target in the pending frame instead of starving it.
    const then=performance.now(),duration=380;
    const tick=now=>{
      if(!worldMode)return;
      const t=Math.min(1,Math.max(0,(now-then)/duration)),ease=1-(1-t)**3;
      const lerp=k=>start[k]+(end[k]-start[k])*ease;
      paintJourney(t===1?end:{x:lerp('x'),y:lerp('y'),z:lerp('z')});
      viewFrame=t<1?requestAnimationFrame(tick):0;
    };
    viewFrame=requestAnimationFrame(tick);
  }
  function artZoom(factor,x,y,wheel=false){
    const prev=scale;scale=Math.min(chartContext?chartScaleMax:2.8,Math.max(1,scale*factor));
    if(scale===prev)return;
    const zoom=scale/prev;
    if(x!=null||freePan){
      freePan=true;
      tripX=tripX*zoom+(x==null?0:x-frameW/2)*(1-zoom);
      tripY=tripY*zoom+(y==null?0:y-frameH*(frameW/frameH<.87?.44:.5))*(1-zoom);
    }
    if(wheel&&!worldReduced()){
      if(!wheelFrame)wheelFrame=requestAnimationFrame(()=>{
        wheelFrame=0;
        if(worldMode)shiftPicture(!freePan||scale===1);
      });
    }else shiftPicture(!freePan||scale===1,x==null);
  }
  function openChartPlace(id){
    const p=byId.get(id);if(!p)return;
    freePan=true;
    if(p.isAdministrative){spotlight=hereId(id);focusDistrict(id);}
    else selectIsland(id,true,true,true);
    if(!worldReduced())$('#appMain').animate?.([{opacity:.12,transform:'scale(.98)'},{opacity:1,transform:'none'}],{duration:320,easing:'ease-out'});
  }
  function bindTravelDrag(){
    chartCanvas=$('#tourTerrain');chartLabels=$('#tourPlaces');
    chartContext=typeof Path2D!=='undefined'&&window.TRAVEL_REGIONS&&window.ADMIN_BOUNDARIES&&window.BASEMAP_DATA?chartCanvas.getContext('2d'):null;
    chartStops=$$('#tourStops button').map(b=>{
      const sea=uqSeas.find(s=>s.art===b.dataset.sea),key=sea?.ids[0]||b.dataset.stop;
      const art=sea?[sea.x,sea.y]:artStops.find(s=>s[0]===key).slice(1,3);
      return {b,key,art,sea};
    });
    const layer=$('#journeyField'),fingers=new Map();let lastPinch=0,moved=false;
    layer.addEventListener('pointerdown',e=>{
      if(e.button!==0)return;
      if(viewFrame&&paintedView){
        cancelAnimationFrame(viewFrame);viewFrame=0;scale=paintedView.z;tripX=paintedView.x;tripY=paintedView.y;
      }
      fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(fingers.size===1)moved=false;
      if(fingers.size===2){const [a,b]=fingers.values();lastPinch=Math.hypot(a.x-b.x,a.y-b.y);moved=true;}
    });
    window.addEventListener('pointermove',e=>{
      const pos=fingers.get(e.pointerId);if(!pos||!worldMode)return;
      if(!moved&&Math.hypot(pos.x-e.clientX,pos.y-e.clientY)<5)return;
      moved=true;const dx=e.clientX-pos.x,dy=e.clientY-pos.y;pos.x=e.clientX;pos.y=e.clientY;
      if(fingers.size>1){
        const [a,b]=fingers.values(),dist=Math.hypot(a.x-b.x,a.y-b.y);
        if(lastPinch>0)artZoom(dist/lastPinch,(a.x+b.x)/2,(a.y+b.y)/2);
        lastPinch=dist;
      }else{freePan=true;tripX+=dx;tripY+=dy;shiftPicture();}
      layer.classList.add('moving');
    });
    const release=e=>{if(!fingers.has(e.pointerId))return;fingers.delete(e.pointerId);if(!fingers.size){layer.classList.remove('moving');if(moved)mapMotionUntil=performance.now()+180;}};
    window.addEventListener('pointerup',release);window.addEventListener('pointercancel',release);
    window.addEventListener('blur',()=>{fingers.clear();layer.classList.remove('moving');});
    layer.addEventListener('wheel',e=>{e.preventDefault();artZoom(Math.exp(-Math.min(180,Math.max(-180,e.deltaY*(e.deltaMode===1?18:e.deltaMode===2?frameH:1)))*.0025),e.clientX,e.clientY,true);},{passive:false});
    layer.addEventListener('click',e=>{
      if(performance.now()<mapMotionUntil)return;
      const place=e.target.closest('[data-chart-place]');
      if(place){openChartPlace(place.dataset.chartPlace);return;}
      const coast=e.target.closest('[data-sea]');if(coast){showIslets(uqSeas.find(a=>a.art===coast.dataset.sea));return;}
      const target=e.target.closest('[data-stop]');
      if(target){const id=target.dataset.stop;if(id===spotlight)enterAtlas('area');else chooseSpot(id);return;}
      if(chartContext&&paintedView?.z>1.5)return;
      const b=$('#tourBoard').getBoundingClientRect(),x=(e.clientX-b.left)*1672/b.width,y=(e.clientY-b.top)*941/b.height;
      let nearest,dist=Infinity;for(const p of artStops){const d=Math.hypot(p[1]-x,p[2]-y);if(d<dist){nearest=p;dist=d;}}
      const sea=uqSeas.find(a=>a.ids.includes(nearest?.[0]));if(sea){if(dist<40)showIslets(sea);return;}
      if(nearest&&dist<115){if(nearest[0]===spotlight)enterAtlas('area');else chooseSpot(nearest[0]);}
    });
    layer.addEventListener('focusin',e=>{
      if(!e.target.matches('[data-stop]:focus-visible,[data-sea]:focus-visible'))return;
      const b=e.target.getBoundingClientRect();
      if(b.x<36||b.x>frameW-50||b.y<82||b.y>frameH-130){
        const item=chartStops.find(s=>s.b===e.target);
        if(item){const [x,y]=mapPosition(item.key);freePan=true;tripX=(.5-x)*baseW*scale;tripY=(.5-y)*baseH*scale;shiftPicture(false,true);}
      }
    });
    window.addEventListener('resize',()=>{
      if(!worldMode)return;
      chartHud=null;paintedView=null;
      for(const b of visiblePlaces.values())b.remove();
      visiblePlaces.clear();shiftPicture(true);
    });
  }
  function syncJourney(refreshChart=true){
    if(!$('#journey'))return;
    chartPlaces=null;chartHud=null;
    const s=stats(),counts=new Map(),regionVisits=new Map();
    for(const i of s.islands){if(navyPlan(lastVisit(i.id)))continue;counts.set(i.region,(counts.get(i.region)||0)+1);const v=lastVisit(i.id),prev=regionVisits.get(i.region);if(!prev||(v.date||'')>(prev.date||'')||v.date===prev.date&&v.createdAt>prev.createdAt)regionVisits.set(i.region,v);}
    $('#worldStamps').textContent=fmt(s.count);
    const current=byId.get(spotlight);
    for(const sea of uqSeas){
      const b=$('[data-sea="'+sea.art+'"]'),here=sea.ids.includes(spotlight);
      b.classList.toggle('here',here);b.querySelector('span').textContent=here?current.name:sea.name;
    }
    for(const btn of $$('#tourBoard [data-stop]')){
      const id=btn.dataset.stop,i=byId.get(id),isHere=id===spotlight;
      const visit=mapLayers.stamps&&(lastVisit(id)||(i.kind==='region'&&regionVisits.get(i.region)));
      btn.classList.toggle('region-summary',!!visit&&!visited(id));
      btn.classList.toggle('stamped',!!visit);btn.classList.toggle('here',isHere);
      btn.setAttribute('aria-pressed',String(isHere));btn.setAttribute('aria-label',i.name+(isHere?' 지역 열기':' 선택')+(visit?' · 방문 도장 있음':''));
      const sign=$('.seal-mini',btn);
      if(visit){const mark=stampSpec(visit);sign.innerHTML=mark.logo?'<img alt="" src="'+h(mark.logo)+'">':'<b>해군<br>홍보단</b>';}else sign.textContent='';
    }
    const stop=artStops.find(s=>s[0]===spotlight),name=current.name;
    $('#spotName').textContent=name;$('#spotTitle').textContent=stop[3];
    const localCount=counts.get(current.region)||0;
    $('#spotRecord').textContent=navyPlan(lastVisit(spotlight))?'해군 일정':visited(spotlight)?'방문 완료':(current.kind==='region'&&localCount?localCount+'곳 방문':'');
    $('#areaButton').innerHTML=wicon('map')+(current.kind==='region'?'지역 탐험':'섬 둘러보기');

    $('#playButton').innerHTML=wicon('stamp')+(visited(spotlight)?'도장 더 찍기':'도장 찍기');
    $('#playerFigure').classList.toggle('flipped',stop[1]/1672>.59);
    const prev=artStops.find(s=>s[0]===travelFrom);
    if(prev&&prev!==stop){
      const controlX=(stop[1]+prev[1])*.5,controlY=Math.min(stop[2],prev[2])-Math.min(Math.abs(stop[1]-prev[1])*.28,85);
      $('#tourRoute').setAttribute('d','M'+prev[1]+','+prev[2]+' Q'+controlX+','+controlY+' '+stop[1]+','+stop[2]);
    }else $('#tourRoute').setAttribute('d','');
    if(refreshChart&&worldMode&&scale>1.16&&!viewFrame)shiftPicture();
  }
  function chooseSpot(id,withSound=true){
    if(!artStops.some(s=>s[0]===id))return;
    const prior=spotlight;if(prior!==id)travelFrom=prior;spotlight=id;
    if(withSound){const n=artStops.findIndex(s=>s[0]===id);[0,7,12].forEach((note,j)=>tourPiano(60+[0,2,4,7,9][n%5]+note,j*.09,.62,.036));}
    syncJourney(false);shiftPicture(true,true);
    const actor=$('#playerFigure');actor.classList.remove('arrive');void actor.offsetWidth;actor.classList.add('arrive');
    const route=$('#tourLine');route.classList.remove('sailing');void route.offsetWidth;route.classList.add('sailing');
    const panel=$('.tour-scene');panel.classList.remove('pick');void panel.offsetWidth;panel.classList.add('pick');
  }
  function setOverworld(show){
    if(!$('#journey'))return;
    worldMode=!!show;
    document.body.classList.toggle('on-tour',worldMode);
    $('#journey').hidden=!worldMode;
    for(const el of [$('.app-header'),$('#appMain')])el.inert=worldMode;
    if(worldMode){syncJourney(false);shiftPicture(!freePan);}
    else requestAnimationFrame(()=>{map?.invalidateSize({pan:false});if(currentView==='map'){renderMarkers();updateRelief();}});
  }
  function backToWorld(){
    closeDialog();if(stageOpen)window.UniqnoteStage?.close();
    pickLocation=false;$('#map').classList.remove('picking');closeDetail();
    if(currentView!=='map')switchView('map');
    setOverworld(true);
  }
  function enterAtlas(mode='all'){
    const spot=byId.get(spotlight);setOverworld(false);
    if(currentView!=='map')switchView('map');
    if(mode==='area'){
      if(spot.kind==='region')focusRegion(spot.id);
      else{selectIsland(spot.id,true,true);}
    }else{exitRegion();if(mode==='search'){
      if(matchMedia('(max-width:760px)').matches){document.body.classList.add('mobile-list');$('#toggleList').setAttribute('aria-expanded','true');$('#toggleList span').textContent='닫기';}
      $('#searchInput').focus();
    }}
  }
  function setJourney(){
    const uiButton=(action,icon,label,att='')=>`<button type="button" data-tour="${action}" ${att} aria-label="${label}" title="${label}">${wicon(icon)}</button>`;

    const latest=stats().islands.filter(i=>!navyPlan(lastVisit(i.id))).sort((a,b)=>lastVisit(b.id).createdAt.localeCompare(lastVisit(a.id).createdAt))[0];
    spotlight=hereId(latest?.id||'region-seoul');
    const world=document.createElement('section');world.id='journey';world.setAttribute('aria-label','유니크노트 음악 여행 월드맵');world.hidden=true;
    world.innerHTML=`<div id="journeyField"><div id="tourBoard">
      <!-- @geography -->
      <div id="tourOcean" aria-hidden="true"></div>
      <canvas id="tourTerrain" hidden aria-hidden="true"></canvas>
      <svg viewBox="0 0 1672 941" id="tourLine" aria-hidden="true" preserveAspectRatio="none"><path id="tourRoute" fill="none" stroke-width="3.4" stroke="#fff7ce" stroke-linecap="round" stroke-dasharray="2 10"/></svg>
      <div id="tourStops">${artStops.filter(p=>!uqSeas.some(sea=>sea.ids.includes(p[0]))).map(([id,x,y,,align],n)=>{
        const i=byId.get(id);
        return `<button class="tour-stop ${align||''}" type="button" data-stop="${id}" style="left:${x/1672*100}%;top:${y/941*100}%;--d:-${(n*1.57%3.6).toFixed(2)}s">
          <i aria-hidden="true" class="beacon"><b></b></i><span class="seal-mini" aria-hidden="true"></span><span class="stop-label">${h(i.name)}</span></button>`;
      }).join('')}${uqSeas.map(sea=>`<button type="button" class="uqSea" data-sea="${sea.art}" style="left:${sea.x/1672*100}%;top:${sea.y/941*100}%" aria-label="${sea.name} 섬 선택"><span>${sea.name}</span></button>`).join('')}</div>
      <div id="playerFigure" aria-hidden="true"><i></i><div class="figureArt"><img alt=""><span class="play-spark">♪</span><span class="play-spark second">♫</span></div></div>
    </div><div id="tourPlaces" role="group" aria-label="지도에서 찾은 여행지"></div></div>
    <small class="chart-credit"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a> · <a href="https://www.geonames.org/" target="_blank" rel="noopener">GeoNames</a> · Natural Earth</small>
    <button type="button" id="uqEast" data-tour="dokdo" aria-label="독도 서도와 동도로 이동" hidden><img alt="">독도 ${wicon('next')}</button>
    <div class="sea-shade" aria-hidden="true"></div>
    <div class="tour-brand"><div class="tour-word"><div class="tour-monogram" aria-hidden="true"><svg viewBox="0 0 84 136" fill="currentColor"><path d="M11 33a31 31 0 0 1 62 0H11M2 32h80v4H2Z"/><path d="M13 35a29 29 0 0 0 58 0" fill="none" stroke="currentColor" stroke-width="4"/><circle cx="30" cy="46" r="3.7"/><circle cx="54" cy="46" r="3.7"/><path d="M13 72h23v57h35v5H13ZM39 72h4v57h-4z"/><circle cx="52" cy="85" r="4"/><circle cx="52" cy="114" r="4"/></svg></div><h1><b>UNIQNOTE</b><span>WORLD TOUR</span></h1></div>
      <div class="tour-stats">
        <button type="button" data-tour="passport" aria-label="방문 도장" title="방문 도장">${wicon('stamp')}<span>여권 기록</span> <b id="worldStamps">0</b><span>곳</span></button>
      </div>
    </div>
    <nav class="tour-nav" aria-label="투어 메뉴">
      ${[['guide','camera','명소'],['food','food','식당'],['passport','book','여행 도감'],['loot','chest','전리품'],['collections','medal','칭호']].map(([key,icon,title])=>`<button type="button" data-tour="${key}">${wicon(icon)}<span>${title}</span></button>`).join('')}
      <div class="tour-tools">${uiButton('music','notes','유니크노트 음악 재생','id="uqMusicToggle" aria-expanded="false"')}${uiButton('sound','sound','게임 소리 끄기','id="worldSound"')}${uiButton('menu','menu','기록 관리')}</div>
    </nav>
    <div class="tour-scene" aria-live="polite">
      <div class="tour-flagline"><i></i> PIANO TOUR <i></i></div>
      <div class="tour-location">${uiButton('prev','prev','이전 무대')}<h2 id="spotName"></h2>${uiButton('next','next','다음 무대')}<span id="spotRecord"></span></div>
      <div class="spot-sub"><span id="spotTitle"></span></div>
      <div class="tour-actions">
        <button type="button" id="playButton" data-tour="visit"></button><button type="button" id="areaButton" data-tour="area"></button>
      </div>

    </div>
    <div class="tour-zoom">
      <button id="uqHandbook" type="button" data-action="help" title="여행 수첩 펼치기" aria-label="사용법 · 여행 수첩 펼치기" aria-haspopup="dialog">
<svg aria-hidden="true" viewBox="0 0 36 38" fill="none" stroke-linejoin="round" stroke-linecap="round"><rect x="6" y="3.5" width="26" height="31" rx="3" fill="#884332" stroke="#ffdc93" stroke-width="1.5"/><path d="M9 31.5h21V34H9a1.25 1.25 0 0 1 0-2.5Z" fill="#fae8c3"/><path fill="#dc9159" d="M22 30h5v7l-2.5-1.8L22 37z"/><rect x="10" y="7" width="19" height="20" rx="1" stroke="#e2b567"/><path d="M4 9h5M4 15h5M4 21h5M4 27h5" stroke="#ffebbd" stroke-width="2.4"/><path d="M20 20v-9c0 2 5 2.5 4 6" stroke="#ffefbb" stroke-width="1.7"/><ellipse cx="17.5" cy="20.5" rx="3.1" ry="2.3" fill="#ffefbb" transform="rotate(-20 17.5 20.5)"/></svg>
<span>사용법</span></button>
      ${uiButton('layers','layers','지도 표시','id="worldLayers" aria-expanded="false" aria-controls="worldOptions"')}
      ${uiButton('zoom-in','plus','지도 확대','id="tourZoomIn"')}
      ${uiButton('zoom-out','minus','지도 축소','id="tourZoomOut"')}
      ${uiButton('reset','compass','선택한 무대로 돌아가기 · 배율 초기화')}
    </div>
    ${layerMenu('worldOptions')}
    <div class="tour-finder"><button data-tour="search" type="button">${wicon('search')} 장소 찾기</button><button data-tour="atlas" type="button">${wicon('map')} 상세 지도</button></div>
    `;
    document.body.prepend(world);
    bindLayerMenu($('#worldLayers'),$('#worldOptions'));
    $('#uqEast img').src=$('[data-art="dokdo"]').src;
    $$('.tour-zoom [data-tour]').forEach(b=>b.removeAttribute('title'));
    $('.figureArt img').src=window.GAME_ASSETS.standing;
    const shining=[[21,26],[26,50],[28,18],[74,23],[76,50],[86,62],[71,78],[44,87],[38,77],[19,57],[75,57],[63,82],[21,70],[84,40],[36,5],[58,87],[31,39],[18,45],[19,20],[73,36],[27,73],[83,53],[40,90],[71,42],[30,15],[15,36],[67,84],[30,67],[16,31],[79,68],[25,61],[74,64]];
    $('#tourOcean').innerHTML=shining.map(([x,y],n)=>`<i style="left:${x}%;top:${y}%;animation-delay:-${(n*1.32%5).toFixed(2)}s;width:${5+n%5*2}px"></i>`).join('');
    $('#appDialog').addEventListener('close',stopTune);
    document.addEventListener('click',e=>{
      const btn=e.target.closest('[data-tour]');if(!btn)return;const key=btn.dataset.tour;
      if(key==='guide'){openGuideIndex();return;}
      if(key==='dokdo'){showIslets(uqSeas[1]);return;}
      if(key==='food'){foodHome();return;}
      if(['passport','loot','collections'].includes(key)){switchView(key);return;}
      if(key==='area'){enterAtlas('area');return;}
      if(key==='search'||key==='atlas'){enterAtlas(key);return;}
      if(key==='visit'){selected=spotlight;visitForm(spotlight);return;}
      if(key==='menu'){manageDialog();return;}
      if(key==='sound'){soundMode(!window.tourSound);tourPiano(76);return;}
      if(key==='prev'||key==='next'){const n=artStops.findIndex(p=>p[0]===spotlight);chooseSpot(artStops[(n+(key==='next'?1:-1)+artStops.length)%artStops.length][0]);return;}
      if(key==='zoom-in'||key==='zoom-out'){artZoom(key==='zoom-in'?1.35:1/1.35);return;}
      if(key==='reset'){scale=1;shiftPicture(true,true);return;}
      if(key==='home'){backToWorld();return;}
    });
    document.addEventListener('keydown',e=>{
      if(e.defaultPrevented||$('#fieldGuide')?.open||$('#appDialog').open||stageOpen||e.altKey||e.metaKey||e.ctrlKey||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;
      if(worldMode){
        if(!$('#worldOptions').hidden)return;
        if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();$('[data-tour="'+(e.key==='ArrowLeft'?'prev':'next')+'"]').click();}
        if(e.key==='+'||e.key==='='||e.key==='-'){e.preventDefault();artZoom(e.key==='-'?1/1.35:1.35);}
        if(e.key==='/'){e.preventDefault();enterAtlas('search');}
        if(e.key==='Escape'){scale=1;shiftPicture(true,true);}
      }else if(e.key==='Escape'&&!pickLocation&&$('#detailPanel').hidden&&!document.body.classList.contains('mobile-list'))backToWorld();
    });
    bindTravelDrag();soundMode(window.tourSound);setOverworld(true);
  }
