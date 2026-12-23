  // Local display preferences never change a shared passport or the place list.
  function mapPreference(key,defaultValue){
    try{
      const value=localStorage.getItem('uq-map-'+key);
      if(value==='on'||value==='off')return value==='on';
    }catch{}
    return defaultValue;
  }
  function rememberMap(key,on){
    try{localStorage.setItem('uq-map-'+key,on?'on':'off');}catch{}
  }
  // Both maps read the same local switches. The saved record and its label are
  // separate layers, e.g. a restaurant can show a stamp without its name.
  const layerGroups=[
    ['지역명',[
      ['regions','시·도',false],['districts','시·군·구',true],['islands','섬 이름',true]
    ]],
    ['내 기록',[
      ['food','맛집',true],['stamps','방문 도장',true],['wishes','가고 싶은 곳',true],['saved','직접 추가한 곳',true]
    ]],
    ['둘러보기',[
      ['sights','명소',false,'관광지·공원'],['outings','가볼 만한 곳',false,'전시·체험마을']
    ]]
  ];
  const geographicKeys=layerGroups[0][1].map(([key])=>key);
  const layerDefaults=Object.fromEntries(layerGroups.flatMap(([,rows])=>rows.map(([key,,on])=>[key,on])));
  const mapLayers=Object.fromEntries(Object.entries(layerDefaults).map(([key,on])=>
    [key,mapPreference(key,key==='outings'?mapPreference('sights',on):on)]));
  let showRelief=mapPreference('relief',true);
  function tourVenue(p){
    return p.kind==='custom'&&/^custom-uniqnote-tour-\d{4}-\d{2}-\d{2}$/.test(p.id);
  }
  function placeLayer(p){
    if(p.kind==='region')return 'regions';
    if(p.isAdministrative||p.kind==='locality')return 'districts';
    if(p.kind==='custom')return p.category==='restaurant'?'food':tourVenue(p)?'':'saved';
    if(p.kind==='village'||['museum','art-gallery'].includes(p.category))return 'outings';
    if(p.kind==='poi')return 'sights';
    return 'islands';
  }
  function pinLayers(p){
    const layer=placeLayer(p),base=!!mapLayers[layer];
    const seen=mapLayers.stamps&&visited(p.id),wish=mapLayers.wishes&&record(p.id).wishlist;
    return {layer,base,seen,wish};
  }
  // Place symbols work at either map scale without covering the surrounding names.
  function travelSymbol(layer){
    const icons={
      outings:'<path d="M9 32V5" stroke="#342522" stroke-width="4"/><path d="M9 32V5" stroke="#ffe5a6" stroke-width="2"/><path d="M10 6Q16 2 23 6Q28 8 34 5L30 12L34 19Q28 22 21 19Q16 17 10 20Z" fill="#9f1f34" stroke="#fff3d6" stroke-width="1.7"/><path d="m20 8 1.6 3.2 3.5.5-2.5 2.4.6 3.4-3.2-1.6-3 1.6.6-3.4-2.5-2.4 3.4-.5Z" fill="#ffe6a8"/><circle cx="9" cy="5" r="2.1" fill="#ffe19a"/>',
      sights:'<path d="M7 9h5l2.4-4h9L26 9h5a3 3 0 0 1 3 3v14a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V12a3 3 0 0 1 3-3Z" fill="#2c2b2a" stroke="#fff1d0" stroke-width="2"/><circle cx="19" cy="19" r="6.1" fill="#4d5252" stroke="#ffdc8c" stroke-width="2.3"/><circle cx="17" cy="17" r="1.7" fill="white"/><path stroke="#fff" stroke-width="2" d="M27 13h3"/>'
    };
    return icons[layer]?'<svg class="travel-symbol" viewBox="0 0 38 38" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+icons[layer]+'</svg>':'';
  }
  // Touch has no hover. Intercept just the first tap on a symbol, leaving
  // pointer movement, drag, subsequent activation and keyboard clicks intact.
  function bindMapHints(){
    let pressed=null,shown=null;
    function clear(){
      shown?.classList.remove('show-hint');shown=null;
    }
    const enable=e=>e.target.closest('.tour-place-hint')?.classList.remove('hint-dismissed');
    document.addEventListener('pointerover',enable,true);
    document.addEventListener('focusin',enable,true);
    document.addEventListener('pointerdown',e=>{
      enable(e);
      pressed=e.pointerType==='touch'?e.target.closest('.tour-place-hint'):null;
      if(shown!==pressed)clear();
    },true);
    document.addEventListener('pointercancel',()=>{pressed=null;},true);
    document.addEventListener('click',e=>{
      const target=pressed;pressed=null;
      if(!target||pickLocation||!e.detail||target!==e.target.closest('.tour-place-hint'))return;
      if(target===shown){clear();return;}
      e.preventDefault();e.stopPropagation();
      shown=target;shown.classList.add('show-hint');
    },true);
    document.addEventListener('keydown',e=>{
      if(e.key!=='Escape')return;
      const pin=shown||document.querySelector('.tour-place-hint:is(:focus-visible,:hover):not(.hint-dismissed)');
      if(!pin)return;
      e.preventDefault();e.stopPropagation();
      pin.classList.add('hint-dismissed');clear();
    },true);
  }
  function layerMenu(id,atlas=false){
    const rows=layerGroups.map(([title,options])=>`<div class="layer-section" role="group" aria-label="${title}">
      <div class="layer-title"><strong>${title}</strong>${options===layerGroups[0][1]?'<button type="button" data-layer-geography></button>':''}</div>${options.map(([key,label,,hint])=>`<button type="button" data-layer="${key}" aria-pressed="${mapLayers[key]}">
        ${hint?travelSymbol(key):''}${label}${hint?`<small>${hint}</small>`:''}<i aria-hidden="true"></i></button>`).join('')}</div>`).join('');
    return `<div class="layer-menu" id="${id}" role="group" aria-label="지도 표시" hidden>
      <div class="layer-head"><b>지도 표시</b><button type="button" data-layer-reset>기본값</button>
      <button type="button" data-layer-close aria-label="지도 표시 닫기">${wicon('cross')}</button></div>
      <div class="layer-scroll">${rows}${atlas?`<div class="layer-section"><strong>배경</strong>
        <button type="button" id="toggleRelief" aria-pressed="${showRelief}">지형 음영<i aria-hidden="true"></i></button>
        <button type="button" id="toggleTiles" aria-pressed="false">거리 지도<i aria-hidden="true"></i></button></div>`:''}</div>
    </div>`;
  }
  function syncMapLayers(){
    for(const b of $$('.layer-menu [data-layer]'))b.setAttribute('aria-pressed',String(mapLayers[b.dataset.layer]));
    const geo=geographicKeys.some(key=>mapLayers[key]);
    for(const b of $$('[data-layer-geography]'))b.textContent=geo?'모두 숨기기':'모두 표시';
    $('#journey')?.classList.toggle('hide-geo',!geo);
    $('#journey')?.classList.toggle('all-names',mapLayers.regions);
    $('#journey')?.classList.toggle('hide-isle-names',!mapLayers.islands);
    $('#map').classList.toggle('labels-visible',true);
    $('#map').classList.toggle('hide-region-names',!mapLayers.regions);
    $('#map').classList.toggle('hide-district-names',!mapLayers.districts);
  }
  function bindLayerMenu(trigger,options){
    const close=()=>{options.hidden=true;trigger.setAttribute('aria-expanded','false');};
    trigger.addEventListener('click',()=>{
      options.hidden=!options.hidden;trigger.setAttribute('aria-expanded',String(!options.hidden));
      if(!options.hidden&&trigger.matches(':focus-visible'))$('[data-layer]',options).focus({preventScroll:true});
    });
    const outside=e=>{if(!options.hidden&&!options.contains(e.target)&&!trigger.contains(e.target))close();};
    document.addEventListener('pointerdown',outside);
    document.addEventListener('focusin',outside);
    document.addEventListener('keydown',e=>{
      if(!options.hidden&&e.key==='Escape'){e.preventDefault();close();trigger.focus({preventScroll:true});}
    },true);
    options.addEventListener('click',e=>{
      const b=e.target.closest('button');
      if(!b)return;
      if(b.hasAttribute('data-layer-close')){close();trigger.focus({preventScroll:true});return;}
      const key=b.dataset.layer;
      if(b.hasAttribute('data-layer-reset')){
        Object.assign(mapLayers,layerDefaults);
        for(const [id,on] of Object.entries(mapLayers))rememberMap(id,on);
        if(!worldMode){
          showRelief=true;rememberMap('relief',true);
          if(baseTiles)toggleTiles();else updateRelief();
        }
      }else if(b.hasAttribute('data-layer-geography')){
        const on=!geographicKeys.some(id=>mapLayers[id]);
        for(const id of geographicKeys){mapLayers[id]=on;rememberMap(id,on);}
      }else if(Object.hasOwn(mapLayers,key)){
        mapLayers[key]=!mapLayers[key];rememberMap(key,mapLayers[key]);
      }else return;
      syncMapLayers();
      if(worldMode){syncJourney(false);shiftPicture();}else renderMarkers();
    });
    syncMapLayers();
  }
  function installAtlasControls(){
    bindMapHints();
    const shuffle='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7"><path d="M3 6h2c6 0 8 12 14 12h2m-3-3 3 3-3 3M3 18h2q3 0 5-3.5M14 9c1.5-2 2.5-3 5-3h2m-3-3 3 3-3 3"/></svg>';
    const top=$('.map-top');
    top.insertAdjacentHTML('beforeend',`
      <div class="atlas-tools atlas-glass">
        <button type="button" id="atlasSettings" aria-expanded="false" aria-controls="atlasOptions">${wicon('layers')}지도 표시</button>
      </div>${layerMenu('atlasOptions',true)}`);
    $('#fitKorea').classList.add('atlas-glass');
    $('#mapView').insertAdjacentHTML('beforeend',`
      <div class="atlas-actions atlas-glass" role="group" aria-label="여행 도구">
        <button type="button" data-action="food-home">${wicon('food')}식당</button>
        <button type="button" data-action="manual-island" aria-label="장소 직접 추가">${wicon('plus')}장소 추가</button>
        <button type="button" data-action="random" aria-label="다음 여행 뽑기" title="다음 여행 뽑기">${shuffle}<span>다음 여행</span></button>
      </div>`);
    bindLayerMenu($('#atlasSettings'),$('#atlasOptions'));
    $('#toggleRelief').addEventListener('click',()=>{
      showRelief=!!baseTiles||!showRelief;rememberMap('relief',showRelief);
      if(showRelief&&baseTiles)toggleTiles();
      updateRelief();
    });
    $('#toggleTiles').addEventListener('click',toggleTiles);
  }
  // Images use exact Web Mercator tile bounds. Both layers are local to Pages
  // and sit above the regional fills but below street tiles and hit targets.
  const reliefLayers=[
    {name:'korea',bounds:[[31.952162238024968,122.34375],[40.44694705960049,133.59375]]},
    {name:'seoul',bounds:[[37.33522435930639,126.650390625],[37.82280243352756,127.353515625]]}
  ];
  function syncVectorFill(){
    // Keep interactive polygons for hit testing. Avoid drawing their clipped
    // northern edge or a second coastline under the feathered terrain.
    const base=reliefLayers[0].layer;
    const loaded=base&&map.hasLayer(base)&&base.getElement()?.naturalWidth;
    map.getPane('atlas').style.opacity=showRelief&&!baseTiles&&loaded?'0':'1';
  }
  function updateRelief(){
    $('#toggleTiles').setAttribute('aria-pressed',String(!!baseTiles));
    const active=showRelief&&!baseTiles;
    $('#toggleRelief').setAttribute('aria-pressed',String(active));
    if(!map||!map.getPane('relief'))return;
    map.getPane('relief').style.display=active?'':'none';
    syncVectorFill();
    if(!active||worldMode||currentView!=='map'||!$('#journey'))return;
    const zoom=map.getZoom(),bounds=map.getBounds();
    for(const spec of reliefLayers){
      const seoul=spec.name==='seoul';
      const show=bounds.intersects(spec.bounds)&&(!seoul||zoom>=10);
      if(!show){
        if(spec.layer&&map.hasLayer(spec.layer))spec.layer.remove();
        continue;
      }
      if(!spec.layer){
        spec.layer=L.imageOverlay('relief/'+spec.name+'.webp',spec.bounds,{
          pane:'relief',interactive:false,opacity:0,zIndex:seoul?2:1,alt:''
        }).on('load',e=>{e.target.setOpacity(spec.opacity);syncVectorFill();}).on('error',e=>{
          // A standalone export can still display the original offline vector map.
          e.target.remove();spec.layer=null;
          if(!seoul){showRelief=false;updateRelief();}
        });
      }
      spec.opacity=seoul?Math.min(1,.42+.58*(zoom-10)):.95;
      if(!map.hasLayer(spec.layer))spec.layer.addTo(map);
      if(spec.layer.getElement()?.complete)spec.layer.setOpacity(spec.opacity);
    }
    syncVectorFill();
  }
