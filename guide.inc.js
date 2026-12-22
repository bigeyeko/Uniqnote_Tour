  // The place guide only reads the public place catalogue. Personal places stay private.
  const GUIDEBOOK=/* @guide_data */{};
  const hasGuide=p=>!!p&&(isIsland(p)||p.kind==='poi'||p.kind==='village');
  const guideLocation=p=>[p.region,p.city,p.district].filter((s,n,a)=>s&&a.indexOf(s)===n).join(' ');
  const guidePoint=p=>Number.isFinite(p.lat)&&Number.isFinite(p.lon);
  const guidePick=['전주한옥마을','정방폭포','광한루원','울릉도','임실치즈테마파크','낙안읍성','선유도','국립중앙박물관','한국민속촌','죽녹원','오동도','백남준아트센터','순천만국가정원','선암사','천지연폭포','외고산옹기마을'];
  let guideState=null,guideEntries=null,guideDialog=null,geoPromise=null;
  const guideBad=new Set();
  function guidePhotos(p){return GUIDEBOOK.photos[p.id]||[];}
  function guideType(p){
    return isIsland(p)?'islands':p.kind==='village'?'village':['museum','art-gallery'].includes(p.category)?'culture':'sights';
  }
  function guideCatalogue(){
    if(!guideEntries)guideEntries=DATA.filter(hasGuide).map(p=>{
      const pics=guidePhotos(p),rank=guidePick.indexOf(p.name);
      return {p,rank:rank>=0&&pics[0]?.file?rank:pics[0]?.file?30:pics.length?40:p.kind==='uninhabited'?60:50,
        key:normal([p.name,guideLocation(p),p.address,p.province,...(p.aliases||[])].join(' '))};
    }).sort((a,b)=>a.rank-b.rank||a.p.name.localeCompare(b.p.name,'ko'));
    return guideEntries;
  }
  function guideLink(url,label){
    if(!/^https?:\/\/[^ "']+$/i.test(url||''))return '';
    return `<a href="${h(url)}" target="_blank" rel="noopener noreferrer">${h(label)}<span aria-hidden="true"> ↗</span></a>`;
  }
  function guideCredit(img,small=false){
    const title=img.title+' · '+img.author+(img.contentId?'':' · Wikimedia Commons');
    return `${guideLink(img.source,small?img.author:title)}${img.licenseUrl!==img.source?' · '+guideLink(img.licenseUrl,img.license):small?'':' · '+h(img.license)}${img.file&&!small?' · 축소 및 WebP 변환':''}`;
  }
  function guideSetup(scopeId){
    const scope=byId.get(scopeId);
    guideState={scope:scope?.isAdministrative?scope.id:'',region:scope?.region||'',q:'',cat:'',photo:false,page:0,id:'',pos:0,scroll:0,mode:'index',stack:[]};
    if(!guideDialog){
      const d=guideDialog=document.createElement('dialog');d.id='fieldGuide';d.setAttribute('aria-label','명소 자료');document.body.append(d);
      d.addEventListener('click',guideClick);
      d.addEventListener('input',e=>{
        const g=guideState,t=e.target,key=t.dataset.field;if(!key)return;
        if(key==='region')g.scope='';
        g[key]=key==='photo'?t.checked:t.value;g.page=0;guideResults();
      });
      d.addEventListener('cancel',e=>{if(guideState.mode==='full'){e.preventDefault();guideSheet();}});
      d.addEventListener('close',()=>{
        if(d.open)return;
        d.replaceChildren();
        if(location.hash.startsWith('#guide'))try{history.replaceState(null,'',location.pathname+location.search);}catch{}
      });
      d.addEventListener('keydown',e=>{
        if(e.target.matches('input,select,textarea')||guideState.mode==='index')return;
        if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
          e.preventDefault();guideStep(e.key==='ArrowRight'?1:-1);
        }
      });
    }
  }
  function guideFrame(body,view='index'){
    const d=guideDialog,g=guideState;
    g.mode=view;
    d.className='fg-'+view;
    d.innerHTML=`<header class="fg-bar"><div>${view==='index'?`<strong>${wicon('camera')} 명소</strong>`:`<button type="button" data-fg="back">${wicon('prev')}${view==='full'?'자료 보기':g.stack.length?'이전 명소':'명소 목록'}</button>`}</div>
    <span>UNIQNOTE &nbsp; / &nbsp; FIELD GUIDE</span>
    <button type="button" data-fg="close" aria-label="명소 자료 닫기">${wicon('cross')}</button></header>
    <div class="fg-body">${body}</div>`;
    if(!d.open)d.showModal();
    d.scrollTop=0;
    $('[data-fg="close"]',d).focus({preventScroll:true});
  }
  function openGuideIndex(scopeId){guideSetup(scopeId);guideIndex();}
  function openGuidePlace(id){guideSetup();guideShow(id);}
  function guideIndex(){
    const g=guideState;
    guideFrame(`<div class="fg-filter">
      <label class="fg-query">${wicon('search')}<input type="search" aria-label="명소 검색" placeholder="명소, 지역, 마을 검색" data-field="q" value="${h(g.q)}"></label>
      <select aria-label="명소 지역" data-field="region"><option value="">전국</option>${PROVINCES.map(s=>`<option ${g.region===s?'selected':''}>${s}</option>`).join('')}</select>
      <select aria-label="명소 종류" data-field="cat">${[['','모든 종류'],['sights','관광지'],['culture','박물관·미술관'],['village','마을'],['islands','섬']].map(([k,v])=>`<option value="${k}" ${g.cat===k?'selected':''}>${v}</option>`).join('')}</select>
      <label class="fg-check"><input type="checkbox" data-field="photo" ${g.photo?'checked':''}>사진만</label>
    </div><div class="fg-results"></div>`);
    guideResults();
    $('.fg-body',guideDialog).scrollTop=g.scroll;
  }
  function guideResults(){
    const g=guideState,region=g.region,q=normal(g.q),scope=byId.get(g.scope),under=scope?descendants(scope.id):null;
    const matches=guideCatalogue().filter(({p,key})=>(!under||under.has(p.id))&&(!region||p.region===region)&&(!g.cat||guideType(p)===g.cat)&&(!g.photo||guidePhotos(p).some(i=>!guideBad.has(i.url)))&&(!q||key.includes(q)));
    if(q)matches.sort((a,b)=>Number(normal(b.p.name)===q)-Number(normal(a.p.name)===q)||Number(normal(b.p.name).startsWith(q))-Number(normal(a.p.name).startsWith(q)));
    const pages=Math.ceil(matches.length/8);g.page=Math.max(0,Math.min(pages-1,g.page));
    const page=matches.slice(g.page*8,g.page*8+8);
    const paging=pages>1?`<div class="fg-page"><button data-fg="prev" aria-label="이전 페이지" ${g.page===0?'disabled':''}>${wicon('prev')}</button><span>${g.page+1} / ${pages}</span><button data-fg="next" aria-label="다음 페이지" ${g.page===pages-1?'disabled':''}>${wicon('next')}</button></div>`:'';
    $('.fg-results',guideDialog).innerHTML=`<div class="fg-count"><div aria-live="polite">${scope?`<button data-fg="unscope">${h(scope.name)} ×</button> `:''}${fmt(matches.length)}곳</div>${paging}</div>
      <div class="fg-cards">${page.map(({p})=>`<article>
        <button data-fg="place" data-id="${h(p.id)}" aria-label="${h(p.name+' · '+guideLocation(p))}">
        <span class="fg-thumb"></span><span class="fg-tag">${h(guideLocation(p))}${visited(p.id)?' · 방문':''}</span><b>${h(p.name)}</b></button>
        <small></small></article>`).join('')}</div>
      ${page.length?'':`<div class="fg-none">조건에 맞는 장소가 없어요.<button data-fg="reset">전체 명소 보기</button></div>`}
      <div class="fg-foot">${page.length?'장소를 누르면 안내 자료와 주변 명소를 볼 수 있어요.':''}${paging}</div>`;
    $$('.fg-cards article',guideDialog).forEach((el,n)=>guideThumb(el,page[n].p));
  }
  function guideThumb(el,p){
    const img=guidePhotos(p).find(i=>!guideBad.has(i.url)),box=$('.fg-thumb',el),caption=$('small',el);
    if(img){
      const pic=new Image();pic.alt='';pic.referrerPolicy='no-referrer';pic.decoding='async';
      pic.onerror=()=>{guideBad.add(img.url);if(el.isConnected)guideThumb(el,p);};
      box.replaceChildren(pic);box.classList.toggle('fg-fit',!!img.contentId);
      caption.innerHTML=guideCredit(img,true);pic.src=img.url;
    }else{
      box.innerHTML=guidePoint(p)?'<canvas width="520" height="320"></canvas>':`<span>${h(guideLocation(p))}</span>`;
      caption.innerHTML=guidePoint(p)?guideMapCredit():'좌표 미확인';
      if(guidePoint(p))drawGuideMap($('canvas',box),p,true);
    }
  }
  function guideShow(id){
    const i=byId.get(id);if(!hasGuide(i))return;
    const g=guideState;
    if(g.mode==='index')g.scroll=$('.fg-body',guideDialog)?.scrollTop||0;
    g.id=id;g.pos=guidePhotos(i).findIndex(t=>!guideBad.has(t.url));guideSheet();
  }
  function guideFacts(p){
    const info=GUIDEBOOK.facts[p.id]||{},facts=(info.facts||[]).slice();
    let text=(info.blurb||p.description||'').trim().replace(/^농어촌체험휴양마을 표준데이터에 수록된 마을\.?\s*(체험 예시[:：]?\s*)?/,'');
    if(/^(Y|N|#?NAME\??|휴관\s*중|[0-9./ -]+|없음|해당없음|미정|없음\.)$/i.test(text)||text===p.name)text='';
    if(p.category==='experience-village'&&text&&!info.blurb){facts.unshift(['체험 예시',text]);text='';}
    if(isIsland(p)){
      if(p.areaM2)facts.push(['면적',areaLabel(p.areaM2)]);
      if(p.shorelineKm)facts.push(['해안선',p.shorelineKm+' km']);
      if(p.landConnection)facts.push(['육지 연결',p.landConnection]);
      if(p.ferryService)facts.push(['여객선',p.ferryService]);
      if(p.management)facts.push(['관리 유형',p.management]);
      if(p.kind==='uninhabited')text='무인도서의 관리 유형과 실제 입도 가능 여부는 다를 수 있어요.';
    }
    if(p.address)facts.push(['주소',p.address]);
    if(p.coordinateRole)facts.push(['위치 기준',p.coordinateRole]);
    return {text,facts,url:info.url||p.websiteUrl};
  }
  function guideNear(p){
    if(!guidePoint(p))return [];
    const rad=Math.PI/180;
    const distance=i=>12742*Math.asin(Math.sqrt(Math.sin((i.lat-p.lat)*rad/2)**2+Math.cos(p.lat*rad)*Math.cos(i.lat*rad)*Math.sin((i.lon-p.lon)*rad/2)**2));
    return guideCatalogue().filter(({p:i})=>i.id!==p.id&&i.name!==p.name&&guidePoint(i)&&i.kind!=='uninhabited'&&Math.abs(i.lat-p.lat)<.46&&Math.abs(i.lon-p.lon)<.6).map(({p:i})=>({i,d:distance(i)})).filter(x=>x.d<50).sort((a,b)=>a.d-b.d).slice(0,3);
  }
  function guideSheet(){
    const g=guideState,i=byId.get(g.id),{text,facts,url}=guideFacts(i),near=guideNear(i),sea=GUIDEBOOK.sea[i.id],coords=guidePoint(i);
    const key=[guideLocation(i),i.name].filter(Boolean).join(' ');
    const links=[guideLink(url,GUIDEBOOK.facts[i.id]?.url?'관련 자료':'장소 안내'),coords?guideLink('https://map.kakao.com/link/map/'+encodeURIComponent(i.name)+','+i.lat+','+i.lon,'카카오맵'):'',sea?guideLink(sea,'어촌 체험 사진 원문'):'',guidePhotos(i).length?guideLink('https://search.naver.com/search.naver?where=image&query='+encodeURIComponent(key),'사진 더 찾기'):''].filter(Boolean);
    const asOf=i.referenceDate||i.referenceYear&&i.referenceYear+'년';
    guideFrame(`<article class="fg-detail"><div class="fg-content">
      <div class="fg-caption"><span class="fg-tag">${h(guideLocation(i))} &nbsp; / &nbsp; ${h(kindLabel(i))}</span><h2>${h(i.name)}</h2></div>
      <div class="fg-scene"></div>
      <div class="fg-notes">
        ${text?`<p class="fg-text">${h(text)}</p>`:''}
        <dl>${facts.map(([k,v])=>`<div><dt>${h(k)}</dt><dd>${h(v)}</dd></div>`).join('')}</dl>
        <div class="fg-links">${links.join('')}</div>
        <div class="fg-ref">${guideLink(i.sourceUrl,i.source||'공공데이터 원문')||h(i.source||'')}${asOf?' · '+h(asOf)+' 기준':''}</div>
      </div></div>
      ${near.length?`<section class="fg-near"><h3>주변 명소 <small>직선거리</small></h3><div>${near.map(({i,d})=>`<button data-fg="place" data-id="${h(i.id)}"><b>${h(i.name)}</b><span>${d<1?Math.round(d*1000)+' m':d.toFixed(1)+' km'} ${wicon('next')}</span></button>`).join('')}</div></section>`:''}
    </article><footer class="fg-cta"><button data-fg="wish" aria-pressed="${record(i.id).wishlist}">${record(i.id).wishlist?'★ 찜 완료':'☆ 찜'}</button>
    <button data-fg="map">${wicon('map')}상세 지도</button><button data-fg="stamp">${wicon('stamp')}${visited(i.id)?'다시 도장 찍기':'도장 찍기'}</button></footer>`,'sheet');
    guideScene();
  }


  function guideMapCredit(){return guideLink('https://www.openstreetmap.org/copyright','© OpenStreetMap 기여자 · ODbL');}
  function guideScene(){
    const d=guideDialog,g=guideState,p=byId.get(g.id),pics=guidePhotos(p),img=pics[g.pos],full=g.mode==='full';
    const pane=$('.fg-scene',d);
    const count=pics.length,coords=guidePoint(p);
    const tabs=pics.map((item,n)=>`<button data-fg="slide" data-num="${n}" aria-pressed="${g.pos===n}">자료사진${count>1?' '+(n+1):''}</button>`).join('')+(coords?`<button data-fg="slide" data-num="-1" aria-pressed="${!img}">위치 지도</button>`:'');
    pane.innerHTML=`<div class="fg-switch">${tabs}${!img&&!coords?'<b>위치 정보</b>':''}
      ${(img||coords)?`<button data-fg="full" class="fg-grow">${full?'축소':'크게 보기'} <span aria-hidden="true">${full?'−':'＋'}</span></button>`:''}</div>
    ${img||coords?`<button class="fg-picture" data-fg="full" aria-label="${full?'축소':'확대'} · ${h(p.name)}">
      ${img?'':`<canvas width="${full?1440:960}" height="${full?960:640}" aria-label="${h(p.name)} 주변 위치 지도"></canvas>`}
    </button>`:`<div class="fg-missing">${h(guideLocation(p))}<small>정확한 지도 위치는 확인되지 않았어요.</small></div>`}
    <div class="fg-source">${img?guideCredit(img):coords?guideMapCredit()+' · <button type="button" data-fg="osm" title="간략화된 공개 지도 데이터 내려받기">지도 자료 ↓</button> &nbsp; · &nbsp; '+p.lat.toFixed(4)+'° N &nbsp; '+p.lon.toFixed(4)+'° E':''}</div>
    <div class="fg-message" role="status"></div>`;
    const note=$('.fg-message',pane);
    if(img){
      const box=$('.fg-picture',pane),pic=new Image();pic.alt=img.title+' 자료사진';pic.referrerPolicy='no-referrer';
      if(!img.file)note.textContent='사진을 불러오고 있어요.';
      pic.onload=()=>{note.textContent='';guideBad.delete(img.url);};
      pic.onerror=()=>{
        if(!box.isConnected||d.open===false)return;
        guideBad.add(img.url);g.pos=pics.findIndex(x=>!guideBad.has(x.url));guideScene();
        $('.fg-message',pane).innerHTML='온라인 사진을 불러오지 못했어요. '+guideLink(img.file?img.source:img.url,'사진 원문');
      };
      box.replaceChildren(pic);pic.src=img.url;
    }else{
      if(coords)drawGuideMap($('canvas',pane),p);
      if(!pics.length)note.innerHTML='등록된 자료사진이 없어요. '+guideLink('https://search.naver.com/search.naver?where=image&query='+encodeURIComponent(guideLocation(p)+' '+p.name),'사진 더 찾기');
      else if(pics.every(x=>guideBad.has(x.url)))note.textContent='사진 탭을 누르면 온라인 사진을 다시 불러와요.';
    }
  }
  function guideStep(step){
    const g=guideState,p=byId.get(g.id),pics=guidePhotos(p);
    const frames=pics.map((_,i)=>i);if(guidePoint(p))frames.push(-1);
    if(!frames.length)return;
    g.pos=frames[(frames.indexOf(g.pos)+step+frames.length)%frames.length];guideScene();
  }
  function guideClick(e){
    const d=guideDialog,g=guideState,b=e.target.closest('[data-fg]');
    if(!b){
      if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}
      return;
    }
    const action=b.dataset.fg;
    switch(action){
      case 'close':d.close();break;
      case 'back':
        if(g.mode==='full')guideSheet();
        else if(g.stack.length){Object.assign(g,g.stack.pop());guideSheet();}
        else guideIndex();
        break;
      case 'place':
        if(g.mode==='sheet')g.stack.push({id:g.id,pos:g.pos});
        guideShow(b.dataset.id);break;
      case 'unscope':g.scope='';g.page=0;guideResults();break;
      case 'reset':openGuideIndex();break;
      case 'prev':case 'next':
        g.page+=action==='prev'?-1:1;guideResults();$('.fg-body',d).scrollTop=0;
        $('.fg-count',d)?.scrollIntoView({block:'nearest'});break;
      case 'slide':g.pos=+b.dataset.num;guideScene();$('.fg-switch button[aria-pressed="true"]',d)?.focus({preventScroll:true});break;
      case 'full':
        if(g.mode==='full')guideSheet();
        else{guideFrame(`<div class="fg-scene"></div>`,'full');guideScene();}
        break;
      case 'stamp':{
        const id=g.id;
        d.close();visitForm(id);
        $('#appDialog').addEventListener('close',()=>{if(!stageOpen&&g===guideState&&!d.open)guideSheet();},{once:true});
        break;
      }
      case 'osm':
        download(new Blob([Uint8Array.from(atob(GUIDEBOOK.atlas),c=>c.charCodeAt(0))],{type:'application/gzip'}),'Korea-atlas-OSM-ODbL.json.gz');break;
      case 'map':d.close();selectIsland(g.id,true,true,true);break;
      case 'wish':{
        const r=record(g.id);r.wishlist=!r.wishlist;state.records[g.id]=r;save();refreshAll();
        b.setAttribute('aria-pressed',String(r.wishlist));b.textContent=r.wishlist?'★ 찜 완료':'☆ 찜';break;
      }
    }
  }
  // Local position plates from a simplified OSM extract. Decode lazily, once per session.
  async function guideGeometry(){
    const bytes=Uint8Array.from(atob(GUIDEBOOK.atlas),c=>c.charCodeAt(0));
    const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    const data=await new Response(stream).json(),labels=data.pop();
    for(const layer of data)for(const line of layer){
      let l=Infinity,b=Infinity,r=-Infinity,t=-Infinity,x=0,y=0;
      for(let n=0;n<line.length;n+=2){
        x+=line[n];y+=line[n+1];line[n]=x;line[n+1]=y;
        l=Math.min(x,l);r=Math.max(x,r);b=Math.min(y,b);t=Math.max(y,t);
      }
      line.bounds=[l,b,r,t];
    }
    return {data,labels};
  }
  async function drawGuideMap(canvas,p,thumb=false){
    let atlas;
    try{atlas=await (geoPromise??=guideGeometry());}
    catch(err){if(canvas.isConnected){const label=document.createElement('span');label.textContent=guideLocation(p)+' · '+p.lat.toFixed(4)+'° N, '+p.lon.toFixed(4)+'° E';canvas.replaceWith(label);}return;}
    if(!canvas.isConnected)return;
    const c=canvas.getContext('2d'),w=canvas.width,hgt=canvas.height,s=w/(thumb?430:720);
    const cx=(p.lon-123)*5000,cy=(p.lat-31)*5000;
    const span=isIsland(p)?Math.min(112,Math.max(4.8,3.55*Math.sqrt((p.areaM2||0)/1e6))):p.kind==='village'&&p.category!=='heritage-village'?16:10;
    const sy=w*111.195/span/5000,sx=sy*Math.cos(p.lat*Math.PI/180),x=v=>(v-cx)*sx+w/2,y=v=>(cy-v)*sy+hgt/2;
    const left=cx-w/2/sx,right=cx+w/2/sx,bottom=cy-hgt/2/sy,top=cy+hgt/2/sy;
    c.fillStyle='#b6d9dd';c.fillRect(0,0,w,hgt);c.lineCap='round';c.lineJoin='round';
    function layer(i,fill,ink,width){
      c.beginPath();
      for(const line of atlas.data[i]){
        const [l,b,r,t]=line.bounds;
        if(l>right||r<left||b>top||t<bottom)continue;
        c.moveTo(x(line[0]),y(line[1]));
        for(let k=2;k<line.length;k+=2)c.lineTo(x(line[k]),y(line[k+1]));
        if(i<3)c.closePath();
      }
      if(fill){c.fillStyle=fill;c.fill();}
      if(ink){c.strokeStyle=ink;c.lineWidth=width*s;c.stroke();}
    }
    layer(0,'#efe9d4','#88b7bd',1.7);layer(1,'#c6d9b2');layer(2,'#acd3d8');layer(3,null,'#92c6cf',2.6);
    const line=Math.max(.45,Math.min(1.2,11/span));
    layer(4,null,'#d2c7ad',3*line);layer(4,null,'#fffcf4',1.9*line);
    layer(5,null,'#d5b47d',4*line);layer(5,null,'#fff8e2',2.4*line);layer(6,null,'#e2a457',4.7*line);layer(6,null,'#ffe6aa',2*line);
    c.textAlign='center';c.textBaseline='middle';c.lineWidth=4*s;
    const text=(title,u,v,size,color,weight=600)=>{
      c.font=weight+' '+size*s+'px sans-serif';c.strokeStyle='#fffdf1e8';c.strokeText(title,u,v);c.fillStyle=color;c.fillText(title,u,v);
    };
    const blocks=[[w/2-65*s,hgt/2-58*s,w/2+65*s,hgt/2+35*s]];
    for(const [lon,lat,name,tier] of atlas.labels){
      const u=x((lon-123)*5000),v=y((lat-31)*5000);
      if(u<20*s||v<24*s||u>w-20*s||v>hgt-52*s||u>w-82*s&&v<99*s||name===p.name)continue;
      const title=(tier===4?'△ ':'')+name,sz=tier<=1?19:tier===4?13:15;
      const half=(sz*title.length/2+9)*s;
      if(u-half<0||u+half>w||blocks.some(([a,b,xx,yy])=>u+half>a&&u-half<xx&&v+14*s>b&&v-14*s<yy))continue;
      blocks.push([u-half,v-16*s,u+half,v+16*s]);text(title,u,v,sz,tier===4?'#557457':'#465c64',tier<3?700:500);
      if(blocks.length>14)break;
    }
    const km=span>60?10:span>25?5:span>12?2:span>6?1:.5,bar=w*km/span;
    c.save();c.translate(23*s,hgt-23*s);c.strokeStyle='#223d50';c.lineWidth=2*s;c.beginPath();c.moveTo(0,-6*s);c.lineTo(0,0);c.lineTo(bar,0);c.lineTo(bar,-6*s);c.stroke();text(km<1?'500 m':km+' km',bar/2,-16*s,13,'#173547');c.restore();
    text('N',w-34*s,22*s,15,'#173547');
    c.save();c.translate(w-34*s,33*s);c.scale(s,s);c.fillStyle='#18374d';c.beginPath();c.moveTo(0,0);c.lineTo(8,26);c.lineTo(0,21);c.lineTo(-8,26);c.fill();c.restore();
    c.translate(w/2,hgt/2);c.scale(s,s);c.fillStyle='#123350';c.lineWidth=2.7;c.strokeStyle='#fff9e6';
    c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-6,-9,-18,-19,-18,-29);c.arc(0,-29,18,Math.PI,2*Math.PI);c.bezierCurveTo(18,-19,6,-9,0,0);c.fill();c.stroke();
    c.beginPath();c.arc(0,-29,7,0,Math.PI*2);c.fillStyle='#fbd58a';c.fill();
    if(!thumb)text(p.name.length>19?p.name.slice(0,18)+'…':p.name,0,19,18,'#122d40',800);
  }

