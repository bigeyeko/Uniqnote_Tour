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
  let showSights=mapPreference('sights',false),showRelief=mapPreference('relief',true);
  function syncSightButtons(){
    for(const b of $$('[data-sight-switch]')){
      b.setAttribute('aria-pressed',String(showSights));
      b.setAttribute('aria-label',showSights?'명소 숨기기':'명소 표시');
    }
  }
  function flipSights(){
    showSights=!showSights;
    rememberMap('sights',showSights);
    syncSightButtons();
    if(worldMode)shiftPicture();else renderMarkers();
  }
  function installAtlasControls(){
    const gear='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7"><path d="m2 8 10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5"/></svg>';
    const shuffle='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7"><path d="M3 6h2c6 0 8 12 14 12h2m-3-3 3 3-3 3M3 18h2q3 0 5-3.5M14 9c1.5-2 2.5-3 5-3h2m-3-3 3 3-3 3"/></svg>';
    const top=$('.map-top');
    const option=(id,name,icon,active)=>`<button type="button" class="atlas-option" id="${id}" aria-pressed="${active}" aria-controls="map">${wicon(icon)}${name}<i aria-hidden="true"></i></button>`;
    top.insertAdjacentHTML('beforeend',`
      <div class="atlas-tools atlas-glass" role="group" aria-label="지도 보기">
        <button type="button" id="toggleSights" data-sight-switch aria-controls="map">${wicon('camera')}명소<i aria-hidden="true"></i></button>
        <button type="button" id="atlasSettings" aria-label="지도 설정" aria-expanded="false" aria-controls="atlasOptions">${gear}</button>
      </div>
      <div class="atlas-glass" id="atlasOptions" role="group" aria-label="지도 설정" hidden>
        ${option('toggleLabels','지역 이름','eye',labelsVisible)}
        ${option('toggleRelief','지형 음영','compass',showRelief)}
        ${option('toggleTiles','거리 지도','map',false)}
      </div>`);
    $('#fitKorea').classList.add('atlas-glass');
    $('#mapView').insertAdjacentHTML('beforeend',`
      <div class="atlas-actions atlas-glass" role="group" aria-label="여행 도구">
        <button type="button" data-action="food-home">${wicon('food')}식당</button>
        <button type="button" data-action="manual-island" aria-label="장소 직접 추가">${wicon('plus')}장소 추가</button>
        <button type="button" data-action="random" aria-label="다음 여행 뽑기" title="다음 여행 뽑기">${shuffle}<span>다음 여행</span></button>
      </div>`);
    const options=$('#atlasOptions'),trigger=$('#atlasSettings');
    function close(){options.hidden=true;trigger.setAttribute('aria-expanded','false');}
    trigger.addEventListener('click',()=>{
      options.hidden=!options.hidden;trigger.setAttribute('aria-expanded',String(!options.hidden));
    });
    const outside=e=>{if(!options.hidden&&!options.contains(e.target)&&!trigger.contains(e.target))close();};
    document.addEventListener('pointerdown',outside);
    document.addEventListener('focusin',outside);
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!options.hidden){close();trigger.focus();}});
    $('#toggleSights').addEventListener('click',flipSights);
    $('#toggleLabels').addEventListener('click',()=>{
      labelsVisible=!labelsVisible;
      $('#map').classList.toggle('labels-visible',labelsVisible);
      $('#toggleLabels').setAttribute('aria-pressed',String(labelsVisible));
      renderMarkers();
    });
    $('#toggleRelief').addEventListener('click',()=>{
      showRelief=!!baseTiles||!showRelief;rememberMap('relief',showRelief);
      if(showRelief&&baseTiles)toggleTiles();
      updateRelief();
    });
    $('#toggleTiles').addEventListener('click',toggleTiles);
    syncSightButtons();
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
