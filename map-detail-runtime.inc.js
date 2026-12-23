  // Detail map. A pin always points at a real, selectable coordinate. A pair of
  // notes opens the nearby stops. The count is available on focus, never on the map.
  function detailPinsForView({places,area,depth,zoom,width,height,explicit,pointOf}){
    const whole=!area&&!depth;
    // A very wide display can still show most of the country at zoom nine.
    const overview=whole&&!explicit&&(zoom<9||width*360/(256*2**zoom)>2.7);
    const marks=[], groups=[], hero=new Set(featured);
    const cells=Math.max(12,Math.min(46,width*height/23000));
    for(const place of places){
      if(!Number.isFinite(place.lat)||!Number.isFinite(place.lon))continue;
      const {base,seen,wish,layer}=pinLayers(place),chosen=selected===place.id;
      const gate=place.kind==='region'||place.isAdministrative;
      const special=hero.has(place.name)&&place.kind!=='uninhabited';
      const sight=isDestination(place);
      // Region diamonds remain navigation targets even when their names are off.
      if(!base&&!seen&&!wish&&layer!=='regions')continue;
      if(!sight&&!explicit&&!seen&&!wish&&!chosen&&place.kind!=='custom'){
        if(overview){
          // Keep the national silhouette clear, even on large retina displays.
          if(place.kind!=='region'&&!(place.kind==='inhabited'&&['울릉도','백령도','가거도'].includes(place.name)))continue;
        }else if(!depth){
          if(place.kind==='region')continue;
          if(place.kind==='uninhabited'&&zoom<13)continue;
          if(place.kind==='inhabited'&&!special&&zoom<11)continue;
          if(!gate&&!isIsland(place)&&zoom<11)continue;
        }
      }
      const {x,y}=pointOf(place);
      if(x<-20||x>width+20||y<-15||y>height+35)continue;
      const offscreen=x<0||x>width||y<0||y>height;
      // Respect the result list's existing search ranking within each tier.
      const tier=offscreen?9:chosen&&place.category==='restaurant'?-1:seen?0:chosen?1:wish?2:place.kind==='custom'?3:gate?4:special?5:place.kind==='uninhabited'?8:6;
      marks.push({place,x,y,gate,seen,wish,chosen,tier,named:base});
    }
    marks.sort((a,b)=>a.tier-b.tier);
    const density=Math.max(1,Math.min(2.6,Math.sqrt(marks.length/cells)));
    const gap=(zoom>14?44:zoom>=11?50:57)*density;
    for(const mark of marks){
      let nearest=null, distance=Infinity;
      for(const group of groups){
        const lead=group.lead;
        // Visited marks and seats of government keep finer spacing. Densely
        // clustered rocks and villages become one playable pair of notes.
        const spacing=lead.seen||mark.seen?62:overview?39:
          lead.gate&&mark.gate&&!whole&&!explicit?47:Math.max(48,gap);
        const dx=lead.x-mark.x,dy=lead.y-mark.y;
        if(Math.abs(dx)>=spacing||Math.abs(dy)>=spacing)continue;
        const d=dx*dx+dy*dy;
        if(d<spacing*spacing&&d<distance){nearest=group;distance=d;}
      }
      if(nearest)nearest.marks.push(mark);
      else groups.push({lead:mark,marks:[mark]});
    }
    return groups;
  }

  function detailGlyph(lead,many){
    if(!lead.seen&&!lead.wish){
      if(lead.place.kind==='region')return '<i class="province-diamond" aria-hidden="true"><b></b></i>';
      if(lead.place.isAdministrative){
        const tier=lead.place.name.endsWith('구')?'ward':lead.place.name.endsWith('시')?'city':'';
        return '<i class="district-dot '+tier+'" aria-hidden="true"></i>';
      }
      const symbol=travelSymbol(placeLayer(lead.place));
      if(symbol)return symbol;
    }
    const note=many?'<path d="M16.5 22.7V12L30 9v12.2c0 4.3-8.5 5.6-8.5 1.1 0-2.1 3.4-4 6.2-3.3v-6.2l-9 2.1v9.6c0 4.5-8.5 5.6-8.5 1 0-2.1 3.2-3.7 6.3-2.8Z"/>':'<path d="M21 22V10c3.5 1.6 8 2.4 7.7 7.8-1.9-1.4-3.6-2-5.1-2.2v8.1c-.6 5.7-11 6.2-10.3 1 .5-2.9 4.2-4.1 7.7-2.7Z"/>';
    const star='<path d="m21 9 3 6.5 7.1 1-5.2 5 1.3 7-6.2-3.4-6.2 3.4 1.3-7-5.2-5 7.1-1Z"/>';
    const fork='<path stroke="currentColor" style="stroke:var(--note)" d="M14 11v5a3 3 0 0 0 6 0v-5M17 11v14M27 25V11c-2 0-4 4-4 8h4" fill="none" stroke-width="1.7"/>';
    const face=lead.wish?star:(!many||lead.chosen)&&isRestaurant(lead.place)?fork:note;
    if(lead.seen)return stamp(lastVisit(lead.place.id),'tour-visit-seal')+(many?'<span class="tour-seal-stack" aria-hidden="true"><svg width="24" height="24" viewBox="4 4 34 30" fill="#ffdf8f">'+note+'</svg></span>':'');
    const main=lead.gate&&!many?
      '<path d="M9 38V6" stroke="#193147" stroke-width="4"/><path d="M9 37V6" stroke="#ffdd8f" stroke-width="1.6"/><path fill="var(--pin)" d="M10 6Q15 3.5 23 6T39 6l-5.5 9L39 23q-7 3-16 .5t-13 0Z" stroke="#193147" stroke-width="1.6"/><path fill="none" d="M11 7.5q5-2 12 0t13.7.5m-25.7 14q5-2 12 0t13 0" stroke="#ffecb6" stroke-width="1.1"/><g transform="translate(4 .3) scale(.78)" fill="var(--note)">'+face+'</g><circle cx="9" cy="5" r="2.7" stroke="#193147" stroke-width="1.2" fill="#ffdc72"/>':
      (many?'<path d="M24 2q14 0 15 14 0 9-15 21Q8 25 9 16 9 2 24 2Z" fill="#f2bc52" stroke="#173955" stroke-width="1.4"/>':'')+
      '<path d="M21 3.5C12 3.5 6 10 6 18c0 8.1 6.1 13 15 20.5C29.9 31 36 26.1 36 18 36 10 30 3.5 21 3.5Z" fill="var(--pin)" stroke="#193147" stroke-width="1.6"/><path d="M21 5.6C13.4 5.6 8 11 8 18c0 7.2 5.7 12.3 13 18 7.3-5.7 13-10.8 13-18 0-7-5.4-12.4-13-12.4Z" stroke="#fff1c4" stroke-width="1.5" fill="none"/><g fill="var(--note)">'+face+'</g>';
    return '<svg class="tour-pin-art" width="42" height="42" viewBox="0 0 42 42" aria-hidden="true" focusable="false" stroke-linejoin="round" stroke-linecap="round">'+main+'</svg>';
  }

  // Try four positions without forcing the text over another marker. Hidden
  // labels always remain accessible on pointer hover or keyboard focus.
  function arrangeDetailNames(groups,width,height){
    const used=groups.map(({lead})=>[lead.x-19,lead.y-(lead.seen?25:33),lead.x+19,lead.y+(lead.seen?25:4)]);
    for(const group of groups){
      const {lead,marks}=group,{x,y,seen}=lead;
      const layer=placeLayer(lead.place);
      const hint=lead.named&&(layer==='sights'||layer==='outings');
      group.hint=hint;
      // A cluster's caption names only places represented by its symbol.
      const names=layer==='regions'?[lead.place.name]:lead.named?[...new Set(
        marks.filter(m=>m.named&&placeLayer(m.place)===layer)
          .map(m=>m.place.administrativeName||m.place.name)
      )]:[];
      if(!names.length){group.name='';group.side='top';continue;}
      group.name=names.length===1?names[0]:names.length===2?names.join(' · '):names[0]+' 일대';
      const w=Math.min(222,Math.ceil(group.name.length*15)+9);
      if(hint||!lead.named){
        group.side=y<110?'bottom':'top';
        const safe=Math.min(117,width*.31+10);
        group.nudge=Math.max(safe-x,Math.min(0,width-safe-x));
        continue;
      }
      const inset=lead.gate&&!lead.wish?(lead.place.kind==='region'?19:10):0;
      const above=seen?30:inset||36,below=seen?29:inset||8,side=seen?31:inset||20,cy=y-(seen||inset?0:15);
      const opts=[
        ['top',x-w/2,y-above-23],['bottom',x-w/2,y+below],
        ['right',x+side,cy-12],['left',x-side-w,cy-12]
      ];
      group.side='top';
      for(const [sideName,l,t] of opts){
        if(l<4||l+w>width-4||t<5||t+23>height-5)continue;
        if(used.some(([a,b,c,d])=>l<c&&l+w>a&&t<d&&t+24>b))continue;
        group.side=sideName;group.show=true;used.push([l,t,l+w,t+24]);break;
      }
      if(!group.show&&y<75)group.side='bottom';
      group.nudge=group.show?0:Math.round(Math.max(w/2+5-x,Math.min(0,width-5-x-w/2)));
    }
  }

  function enterDetailGroup(group,zoom){
    const places=group.marks.map(m=>m.place);
    if(places.length===1){selectIsland(places[0].id,false);return;}
    const b=L.latLngBounds(places.map(i=>[i.lat,i.lon]));
    if(zoom>=15||map.getBoundsZoom(b,false,L.point(126,168))<=zoom+.5||
       (b.getNorth()-b.getSouth()<.00012&&b.getEast()-b.getWest()<.00012)){
      openDialog(`<h2 id="dialogTitle">가까이 있는 무대</h2>${places.map(i=>`<button class="island-row" data-island="${h(i.id)}"><span class="island-copy"><b>${h(i.administrativeName||i.name)}</b><br><span class="small">${h(placeLabel(i))} · ${h(kindLabel(i))}</span></span><span class="row-status">${visited(i.id)?'공연 완료':record(i.id).wishlist?'찜한 곳':''}</span></button>`).join('')}`);
    }else{
      map.fitBounds(b,{padding:[63,84],maxZoom:Math.min(16,zoom+3),animate:!matchMedia('(prefers-reduced-motion: reduce)').matches});
    }
  }

  function renderMarkers(){
    if(!map||!markers||currentView!=='map')return;
    markers.clearLayers();
    const zoom=map.getZoom(),area=$('#regionFilter').value==='all'?'':$('#regionFilter').value;
    const explicit=!!$('#searchInput').value.trim()||statusFilter!=='all'||$('#typeFilter').value!=='all';
    $('#mapScope').textContent=byId.get(activeDistrict)?.name||(area?area+' 여행':'유니크노트 전국투어');
    const {x:width,y:height}=map.getSize();
    if(!width||!height||!Number.isFinite(zoom))return;
    let places=filtered;
    // The structured list leaves deeper places to their own chapter. Keep
    // earned stamps, favourites and the current focus on the overview, too.
    if(!explicit){
      const expanded=new Map(filtered.map(i=>[i.id,i]));
      // Panning straight into a town should also reveal its stages, even
      // when the explorer still lists the administrative parent.
      if((mapLayers.sights||mapLayers.outings)&&!activeDistrict){
        const bounds=map.getBounds().pad(.15);
        for(const i of all){
          if((area&&i.region!==area)||!isDestination(i))continue;
          if(!area&&zoom<10&&!i.id.startsWith('poi-highlight-'))continue;
          if(Number.isFinite(i.lat)&&Number.isFinite(i.lon)&&bounds.contains([i.lat,i.lon]))expanded.set(i.id,i);
        }
      }
      for(const id of [...Object.keys(state.records),selected]){
        const i=byId.get(id);
        if(!i||expanded.has(id)||(!visited(id)&&!record(id).wishlist&&id!==selected))continue;
        if(area&&i.region!==area)continue;
        if(activeDistrict&&id!==activeDistrict&&!descendants(activeDistrict).has(id))continue;
        expanded.set(id,i);
      }
      places=[...expanded.values()];
    }
    const groups=detailPinsForView({places,area,depth:activeDistrict,zoom,width,height,explicit,
      pointOf:i=>map.latLngToContainerPoint([i.lat,i.lon])});
    arrangeDetailNames(groups,width,height);
    for(const group of groups){
      const {lead,marks}=group,{place:i,gate,seen,wish,chosen}=lead,many=marks.length>1;
      const areaPin=gate&&!seen&&!wish;
      const style='tour-pin'+(seen?' tour-sealed':areaPin?' tour-gate':' tour-stop')+
        (many?' tour-nearby':'')+(wish?' tour-wish':'')+(chosen?' tour-current':'')+
        (group.hint?' tour-place-hint':group.show?' tour-labeled':'')+' tour-name-'+group.side;
      const count=many?`<span class="tour-stop-count">${marks.length}곳 함께 보기</span>`:'';
      const name=group.name?`<span class="tour-stop-name" style="--name-shift:${group.nudge}px">${h(group.name)}${count}</span>`:'';
      const label=many?(group.name||i.region)+' · 가까운 장소 '+marks.length+'곳 보기':
        tourVenue(i)?placeLabel(i)+' 공연':i.name+' · '+placeLabel(i);
      const icon=L.divIcon({className:style,html:`<span class="tour-glyph">${detailGlyph(lead,many)}</span>`+name,
        iconSize:seen?[48,48]:[42,42],iconAnchor:seen?[24,24]:areaPin||(group.hint&&!wish)?[21,21]:[21,38]});
      const marker=L.marker([i.lat,i.lon],{icon,keyboard:true,alt:label,zIndexOffset:seen?300:chosen?250:0,riseOnHover:true}).addTo(markers);
      const el=marker.getElement();
      if(el){
        if(group.hint)el.dataset.symbol=placeLayer(i);
        el.dataset.layer=lead.seen?'stamps':lead.wish?'wishes':placeLayer(i);
        el.setAttribute('aria-label',label+(seen?' · '+stampSpec(lastVisit(i.id)).label+' 방문 도장':''));
        el.addEventListener('keydown',e=>{if((e.key===' '||e.key==='Enter')&&!e.repeat){e.preventDefault();e.stopPropagation();el.click();}});
      }
      marker.on('click',e=>{
        if(e.originalEvent)L.DomEvent.stopPropagation(e.originalEvent);
        if(pickLocation){pickLocation=false;$('#map').classList.remove('picking');newIslandForm(e.latlng);return;}
        enterDetailGroup(group,zoom);
      });
    }
  }
