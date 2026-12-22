  // Music is optional and private to this browser. Nothing in the passport owns the player.
  (() => {
    const toggle=$('#uqMusicToggle');
    if(!toggle)return;
    const featured=[
      {type:'video',id:'ZM57AFIo_tU',name:'Boy Meets Girl (feat. Jenyer)',label:'Boy Meets Girl'},
      {type:'video',id:'f5q5n4FvgmA',name:'고요한 아침과 늦은 밤 사이',label:'앨범 9곡'}
    ];
    const first=featured[0];
    const storageKey='uniqnote-tour-music-v1';
    let source=first, dock, frame, player, ready=false, resume=false, blocked=false;
    let audio, objectURL, tracks=[], track=0, compact=false, external=false;
    try{source=parseTourMusic(localStorage.getItem(storageKey))||first;}catch{}

    function setExpanded(open){
      toggle.setAttribute('aria-expanded',String(open));
      toggle.title=open?'음악 닫기':'유니크노트 음악 재생';
      toggle.setAttribute('aria-label',toggle.title);
    }
    function release(){
      resume=ready=false;
      const old=player;
      player=null;frame=null;
      old?.destroy();
      if(audio){
        audio.onended=audio.onerror=audio.onplay=audio.onpause=null;
        audio.pause();audio.removeAttribute('src');audio.load();
        URL.revokeObjectURL(objectURL);audio=null;objectURL=null;
      }
      dock.querySelector('.um-media').replaceChildren();
    }
    function setCompact(small){
      compact=small;
      dock.classList.toggle('um-small',small);
      if(small)dock.querySelector('details').open=false;
      const button=dock.querySelector('.um-size');
      button.title=small?'음악 창 펼치기':'음악 창 접기';
      button.setAttribute('aria-label',button.title);
      button.setAttribute('aria-expanded',String(!small));
      button.textContent=small?'＋':'−';
    }
    function mode(kind){
      external=kind==='link';
      dock.dataset.kind=kind;
      dock.querySelector('.um-original').textContent=external?'YouTube 탭에서 듣기 ↗':'한 줄로 듣기 · 새 탭 ↗';
    }
    function leaveForYouTube(){
      if(external)return;
      const link=dock.querySelector('.um-original');
      const url=new URL(link.href);
      const seconds=ready?Math.floor(player.getCurrentTime()):0;
      if(seconds>0&&url.pathname==='/watch')url.searchParams.set('t',seconds+'s');
      link.href=url.href;
      // A normal user-initiated link. The map has no player left in this mode.
      release();warn('');mode('link');setCompact(true);
    }
    function closeMusic(){
      release();tracks=[];dock.remove();dock=null;setExpanded(false);
      if(!toggle.closest('[hidden]'))toggle.focus({preventScroll:true});
    }
    function warn(message){
      if(message&&compact)setCompact(false);
      const status=dock.querySelector('.um-status');
      status.textContent=message;status.hidden=!message;
    }
    function playAudio(){
      const active=audio;
      active.play().catch(()=>{if(active===audio&&!blocked)warn('플레이어에서 재생을 눌러 주세요.');});
    }
    function playFile(index){
      release();mode('file');warn('');track=index;
      const file=tracks[track];
      dock.querySelector('.um-title').textContent=file.name.replace(/\.[^.]+$/,'');
      dock.querySelector('.um-next').hidden=tracks.length<2;
      dock.querySelector('.um-original').hidden=true;
      audio=document.createElement('audio');
      audio.controls=true;audio.setAttribute('aria-label','선택한 음악');
      audio.onplay=audio.onpause=()=>{
        const button=dock.querySelector('.um-play');
        button.setAttribute('aria-label',audio.paused?'음악 재생':'음악 일시정지');
        button.textContent=audio.paused?'▶':'Ⅱ';
      };
      audio.onended=()=>playFile((track+1)%tracks.length);
      audio.onerror=()=>warn('이 파일을 재생할 수 없어요. 다른 곡을 골라 주세요.');
      objectURL=URL.createObjectURL(file);audio.src=objectURL;
      dock.querySelector('.um-media').append(audio);
      if(!blocked)playAudio();
    }

    // The native iframe remains usable when the optional control API fails to load.
    function attachAPI(){
      if(!frame||player||!window.YT?.Player)return;
      const active=frame;
      player=new window.YT.Player(frame,{events:{
        onReady:e=>{
          if(frame!==active)return;
          ready=true;
          if(blocked)e.target.pauseVideo();
        },
        onStateChange:e=>{
          if(frame!==active||e.data!==1)return;
          if(blocked)e.target.pauseVideo();
          else{
            warn('');
            const currentID=new URL(e.target.getVideoUrl()||'',location.href).searchParams.get('v');
            const now=featured.find(song=>song.id===currentID);
            if(now&&source.type==='video'&&featured.some(song=>song.id===source.id)){
              dock.querySelector('.um-title').textContent=now.name;
              dock.querySelector('.um-original').href=tourMusicURL(now);
              frame.title='YouTube · '+now.name;
            }
          }
        },
        onError:()=>{if(frame===active)warn('여기서 재생할 수 없어요. YouTube에서 열거나 다른 곡을 골라 주세요.');}
      }});
    }
    function loadAPI(){
      if(window.YT?.Player){attachAPI();return;}
      if(document.getElementById('uqMusicAPI'))return;
      const prior=window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady=()=>{prior?.();attachAPI();};
      const script=document.createElement('script');
      script.id='uqMusicAPI';script.async=true;script.dataset.runtimeOnly='1';
      script.src='https://www.youtube.com/iframe_api';
      script.onerror=()=>script.remove();
      document.head.append(script);
    }
    function showVideo(autoplay){
      release();mode('youtube');tracks=[];warn('');
      const original=dock.querySelector('.um-original');
      original.href=tourMusicURL(source);original.hidden=false;
      dock.querySelector('.um-next').hidden=true;
      const start=featured.findIndex(song=>song.id===source.id&&source.type==='video');
      const title=start>=0?featured[start].name:source.type==='playlist'?'내 재생목록':'내가 고른 곡';
      dock.querySelector('.um-title').textContent=title;
      if(blocked)return;
      frame=document.createElement('iframe');
      frame.id='uqMusicFrame';frame.title='YouTube · '+title;
      frame.allow='autoplay; encrypted-media; fullscreen; picture-in-picture';
      frame.referrerPolicy='strict-origin-when-cross-origin';
      const url=new URL(tourMusicURL(source,true));
      if(start>=0){
        // Include the start ID in the queue too. The iframe API may cue playlist[0] on ready.
        const next=featured.slice(start).concat(featured.slice(0,start));
        url.searchParams.set('playlist',next.map(song=>song.id).join(','));
      }
      if(/^https?:$/.test(location.protocol))url.searchParams.set('origin',location.origin);
      if(autoplay)url.searchParams.set('autoplay','1');
      frame.src=url.href;
      dock.querySelector('.um-media').append(frame);
      loadAPI();
    }
    function chooseVideo(selection){
      source=selection;
      try{
        if(source.id===first.id)localStorage.removeItem(storageKey);
        else localStorage.setItem(storageKey,tourMusicURL(source));
      }catch{}
      dock.querySelector('details').open=false;
      dock.querySelector('input[type=url]').value='';
      showVideo(true);
    }
    function syncVisibility(){
      if(!dock)return;
      // Device audio may play under a notebook. A YouTube player must remain visible.
      const hide=!!document.querySelector('.uq-stage-overlay')||
        (!audio&&!external&&(document.hidden||!!document.querySelector('dialog[open]')));
      if(hide===blocked)return;
      blocked=hide;
      if(hide){
        if(audio){resume=!audio.paused;audio.pause();}
        else if(ready){
          resume=[1,3].includes(player.getPlayerState());
          player.pauseVideo();
        }else if(frame)release();
        dock.hidden=true;
      }else{
        dock.hidden=false;
        if(!frame&&!audio&&!external)showVideo(false);
        else if(resume){if(audio)playAudio();else player.playVideo();}
        resume=false;
      }
    }
    function openMusic(){
      blocked=compact=external=false;
      dock=document.createElement('aside');
      dock.id='uqMusicDock';dock.setAttribute('aria-label','여행 음악');
      dock.innerHTML=`
        <div class="um-head"><span aria-hidden="true">${wicon('notes')}</span>
          <strong class="um-title"></strong>
          <button type="button" class="um-play" aria-label="음악 재생">▶</button>
          <button type="button" class="um-skip" aria-label="다음 음악">▸▏</button>
          <button type="button" class="um-move" title="반대쪽으로 이동" aria-label="반대쪽으로 이동">↔</button>
          <button type="button" class="um-size" title="음악 창 접기" aria-label="음악 창 접기" aria-expanded="true">−</button>
          <button type="button" class="um-close" title="음악 닫기" aria-label="음악 닫기">${wicon('cross')}</button>
        </div>
        <div class="um-media"></div>
        <div class="um-status" role="status" hidden></div>
        <div class="um-foot">
          <a class="um-original" target="_blank" rel="noopener noreferrer">한 줄로 듣기 · 새 탭 ↗</a>
          <button class="um-next" type="button" hidden>다음 곡 ▸</button>
          <details><summary>음악 선택</summary>
            <form>
              <div class="um-picks">${featured.map(song=>'<button type="button">'+song.label+'</button>').join('')}</div>
              <div class="um-back"><button type="button">지도에서 다시 재생</button></div>
              <label for="umURL">YouTube Music · YouTube</label>
              <div><input id="umURL" type="url" placeholder="재생목록 또는 곡 링크" autocomplete="off" required>
              <button type="submit">적용</button></div>
              <div><button type="button" class="um-files">기기에서 고르기</button></div>
              <input type="file" accept="audio/*" multiple hidden>
            </form>
          </details>
        </div>`;
      document.body.append(dock);
      setExpanded(true);
      const find=s=>dock.querySelector(s);
      find('.um-size').onclick=()=>setCompact(!compact);
      find('.um-play').onclick=()=>{if(audio.paused)playAudio();else audio.pause();};
      find('.um-original').onclick=leaveForYouTube;
      find('.um-back button').onclick=()=>{find('details').open=false;showVideo(true);};
      find('.um-move').onclick=()=>dock.classList.toggle('um-other');
      find('.um-close').onclick=closeMusic;
      dock.querySelectorAll('.um-picks button').forEach((button,i)=>{
        button.onclick=()=>chooseVideo(featured[i]);
      });
      find('form').onsubmit=e=>{
        e.preventDefault();
        const url=find('input[type=url]'),selection=parseTourMusic(url.value);
        if(selection)chooseVideo(selection);
        else{url.setCustomValidity('YouTube 또는 YouTube Music의 공유 링크를 넣어 주세요.');url.reportValidity();}
      };
      find('input[type=url]').oninput=e=>e.target.setCustomValidity('');
      const picker=find('input[type=file]');
      find('.um-files').onclick=()=>picker.click();
      picker.onchange=()=>{
        if(!picker.files.length)return;
        tracks=Array.from(picker.files);picker.value='';
        find('details').open=false;playFile(0);
      };
      find('.um-next').onclick=find('.um-skip').onclick=()=>playFile((track+1)%tracks.length);
      dock.addEventListener('keydown',e=>{
        if(e.key!=='Escape')return;
        e.preventDefault();
        if(find('details').open)find('details').open=false;
        else closeMusic();
      });
      showVideo(true);
    }
    toggle.addEventListener('click',()=>dock?closeMusic():openMusic());
    document.addEventListener('visibilitychange',syncVisibility);
    const observer=new MutationObserver(changes=>{
      for(const change of changes)for(const el of change.addedNodes){
        if(el.nodeName==='DIALOG')observer.observe(el,{attributes:true,attributeFilter:['open']});
      }
      syncVisibility();
    });
    observer.observe(document.body,{childList:true});
    document.querySelectorAll('dialog').forEach(el=>observer.observe(el,{attributes:true,attributeFilter:['open']}));
  })();
