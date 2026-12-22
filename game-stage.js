/* UNIQNOTE miniature concert stage. Standalone: no network, libraries or persistence. */
(function () {
  'use strict';
  let current = null, serial = 0, audioContext = null;
  let soundEnabled = window.tourSound!==false;
  const reducedMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeImage = value => typeof value === 'string' && /^(data:image\/(?:png|webp|jpeg|gif|svg\+xml);|blob:)/i.test(value) ? value : '';
  const safeURL = value => { try { const u = new URL(value); return /^https?:$/.test(u.protocol) ? u.href : ''; } catch (_) { return ''; } };
  const q = (s, selector) => s.el.querySelector(selector);
  const alive = (s, run) => current === s && !s.closed && (!run || (s.run === run && !run.cancelled));
  function defer(s, run, fn, delay) {
    const handle = window.setTimeout(() => { s.timers.delete(handle); if (alive(s, run)) fn(); }, delay);
    s.timers.add(handle); return handle;
  }
  function clearTimers(s) { s.timers.forEach(window.clearTimeout); s.timers.clear(); }
  function dateText(visit) {
    if (!visit) return '날짜 미상';
    if (typeof visit === 'string') return visit.replace(/-/g, '.');
    if (visit.dateLabel) return String(visit.dateLabel);
    if (!visit.date || visit.precision === 'unknown') return '날짜 미상';
    const d = String(visit.date).split('-');
    if (visit.precision === 'year') return d[0] + '년';
    if (visit.precision === 'month') return d.slice(0, 2).join('.') ;
    return d.join('.');
  }
  function biome(place) {
    if(place.region==='서울'||place.province==='서울특별시')return 'city';
    if(['inhabited','uninhabited','main'].includes(place.kind)||['인천','제주','부산','울산'].includes(place.region))return 'coast';
    const locality=[place.city,place.province,place.address,place.name].filter(Boolean).join(' ');
    const coast=/강화군|옹진군|김포시|시흥시|안산시|화성시|평택시|아산시|당진시|서산시|태안군|홍성군|보령시|서천군|군산시|김제시|부안군|고창군|영광군|함평군|무안군|목포시|신안군|영암군|해남군|완도군|강진군|진도군|장흥군|보성군|고흥군|순천시|여수시|광양시|하동군|남해군|사천시|통영시|거제시|창원시|포항시|경주시|울진군|영덕군|울릉군|삼척시|동해시|강릉시|양양군|속초시|고성군|해수욕장|어촌|해안|갯벌/;
    return coast.test(locality)?'coast':'inland';
  }
  function soundLabel(s) {
    const button = q(s, '[data-stage="sound"]');
    button.setAttribute('aria-pressed', String(soundEnabled));
    button.innerHTML = '<span aria-hidden="true">' + (soundEnabled ? '♫' : '♪') + '</span><span>' + (soundEnabled ? '소리 켜짐' : '소리 꺼짐') + '</span>';
    button.setAttribute('aria-label', soundEnabled ? '연주 소리 끄기' : '연주 소리 켜기');
  }
  function primeAudio() {
    if (!soundEnabled) return Promise.resolve(null);
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return Promise.resolve(null);
    try {
      if (!audioContext || audioContext.state === 'closed') audioContext = new Audio();
      return Promise.resolve(audioContext.resume()).then(() => audioContext).catch(() => null);
    } catch (_) { return Promise.resolve(null); }
  }
  function stopAudio(s) {
    const sound = s.sound;
    if (!sound) return;
    try { sound.gain.gain.cancelScheduledValues(audioContext.currentTime); sound.gain.gain.setValueAtTime(0, audioContext.currentTime); } catch (_) {}
    sound.nodes.forEach(node => { try { node.stop(); } catch (_) {} });
    try { sound.gain.disconnect(); } catch (_) {}
    s.sound = null;
  }
  function piano(s, run) {
    if (!soundEnabled) return;
    primeAudio().then(ctx => {
      if (!ctx || !alive(s, run) || run.done || !soundEnabled) return;
      const offset = (performance.now() - run.musicStarted) / 1000;
      if (offset > 2.85) return;
      stopAudio(s);
      const gain = ctx.createGain();
      gain.gain.value = .48;
      gain.connect(ctx.destination);
      const sound = { gain, nodes: [] }; s.sound = sound;
      const start = ctx.currentTime + .03;
      function note(midi, at, duration, velocity) {
        if (at < offset - .03) return;
        const when = start + Math.max(0, at - offset);
        const freq = 440 * Math.pow(2, (midi - 69) / 12);
        [1, 2, 3].forEach((harmonic, i) => {
          const oscillator = ctx.createOscillator(), envelope = ctx.createGain();
          oscillator.type = 'sine'; oscillator.frequency.value = freq * harmonic;
          oscillator.detune.value = i === 1 ? 1.4 : 0;
          const level = velocity * [1, .23, .055][i];
          envelope.gain.setValueAtTime(.0001, when);
          envelope.gain.exponentialRampToValueAtTime(Math.max(.0002, level), when + .008);
          envelope.gain.exponentialRampToValueAtTime(.0001, when + duration);
          oscillator.connect(envelope); envelope.connect(gain);
          oscillator.start(when); oscillator.stop(when + duration + .03);
          oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); };
          sound.nodes.push(oscillator);
        });
      }
      // A swung five-note location motif followed by a short ii–V–I tag.
      const tune=motif(s.place), times=[0,.30,.46,.76,.92];
      tune.forEach((n,i)=>note(pitches[n]+12,times[i],i===4?.98:.74,i%2?.125:.145));
      [[77,1.38],[81,1.68],[79,1.84],[77,2.14],[76,2.30],[74,2.60],[72,2.76]]
        .forEach(([n,t],i)=>note(n,t,i===6?1.04:.65,.115));
      [[48,0],[55,.03],[59,.06],[64,.09],[50,1.38],[57,1.40],[60,1.42],[65,1.44],[43,1.84],[53,1.87],[59,1.90],[62,1.93],[48,2.76],[55,2.79],[64,2.82],[69,2.85],[74,2.88]]
        .forEach(([n,t])=>note(n,t,t<2.76?.8:.94,.062));
    });
  }
  function setStep(s, index, message) {
    q(s, '.uq-stage-live').textContent = message;
    s.el.dataset.phase = ['arrival','performance','stamp','finish'][index];
  }
  const pitches=[60,62,64,65,67,69,71,72];
  function motif(place) {
    const key = String(place.id || place.name || 'tour');
    let seed=2166136261;
    for (const character of key) seed=Math.imul(seed^character.codePointAt(0),16777619)>>>0;
    const shapes=[[0,2,4,2,0],[4,5,4,2,0],[2,4,5,4,7],[0,4,2,1,0],[5,4,2,1,0],[4,2,1,2,4],[2,4,7,5,4],[0,1,2,4,7],[4,5,7,4,2],[7,5,4,2,0],[2,1,0,2,4],[0,2,5,4,2]];
    const tune=shapes[seed%shapes.length].slice();
    const step=(seed>>>12)%4;
    const choices=[0,1,2,3,4,5,6,7].filter(x=>x!==tune[step+1]&&x!==tune[step-1]&&Math.abs(x-tune[step+1])<=4&&(step===0||Math.abs(x-tune[step-1])<=4));
    if (choices.length) tune[step]=choices[(seed>>>20)%choices.length];
    return tune;
  }
  function putImage(s, selector, src) {
    const img = q(s, selector), safe = safeImage(src);
    if (!img || !safe) return;
    img.onload = () => {
      if (!alive(s)) return;
      img.classList.add('is-loaded');
      if (selector === '.uq-stage-standing') s.el.classList.add('uq-has-standing');
      if (selector === '.uq-stage-playing-image') s.el.classList.add('uq-has-playing');
    };
    img.onerror = () => { img.classList.remove('is-loaded'); if (selector === '.uq-stage-standing') s.el.classList.remove('uq-has-standing'); if (selector === '.uq-stage-playing-image') s.el.classList.remove('uq-has-playing'); };
    img.src = safe;
    if (img.complete && img.naturalWidth) img.onload();
  }
  function normalizeStamp(s, value) {
    const stamp = value && typeof value === 'object' ? value : {};
    const type = stamp.type === 'navy' ? 'navy' : 'uniqnote';
    const label = type === 'navy' ? '해군홍보단' : '유니크노트';
    // The selected stamp supplies one symbol to the flag, stage and reward.
    const logo = safeImage(stamp.logo) || (type === 'uniqnote' ? safeImage(s.options.logo || s.assets.logo) : '');
    const caption = type === 'navy' ? 'NAVY PERFORMANCE' : 'UNIQNOTE TOUR';
    return { type, label, logo, caption };
  }
  function updateStamp(s) {
    const stamp = s.run && !s.run.cancelled ? s.run.stamp : normalizeStamp(s, s.options.stamp);
    s.stamp = stamp;
    s.el.classList.toggle('uq-has-logo', !!stamp.logo);
    s.el.classList.toggle('uq-stamp-navy', stamp.type === 'navy');
    s.el.dataset.stampType = stamp.type;
    s.el.querySelectorAll('.uq-stage-logo').forEach(img => {
      img.hidden = !stamp.logo;
      img.alt = stamp.label + ' 도장';
      if (stamp.logo) img.src = stamp.logo;
      else img.removeAttribute('src');
    });
    q(s, '.uq-stage-flag b').textContent = stamp.type === 'navy' ? '해군\n홍보단' : 'UNIQ\nNOTE';
    q(s, '.uq-stage-ground-stamp > b').textContent = stamp.type === 'navy' ? stamp.label : 'UNIQNOTE';
    q(s, '.uq-stage-header .uq-stage-eyebrow').textContent = stamp.caption;
    q(s, '.uq-stage-scene').setAttribute('aria-label', '야외무대 위 검은 모자를 쓴 피아니스트와 빨간 건반.'+(s.run&&!s.run.cancelled?' '+stamp.label+' 깃발과 방문 도장.':''));
    q(s, '.uq-stage-ground-stamp').setAttribute('aria-label', stamp.label + ' 방문 도장');
    q(s, '.uq-reward-seal b').textContent = stamp.type==='navy' ? stamp.label : 'UNIQNOTE';
    q(s, '.uq-reward-label').textContent = stamp.label;

  }
  function updateAssets(assets) {
    const s = current; if (!s) return false;
    s.assets = Object.assign({}, window.GAME_ASSETS || {}, s.assets, assets || {});
    putImage(s, '.uq-stage-standing', s.assets.standing);
    putImage(s, '.uq-stage-playing-image', s.assets.playing);
    updateStamp(s);
    return true;
  }
  function fallbackCharacter() {
    return '<div class="uq-avatar" aria-hidden="true"><i class="uq-avatar-hat"></i><i class="uq-avatar-head"><b></b></i><i class="uq-avatar-shirt"></i><i class="uq-avatar-jacket uq-avatar-jacket-left"></i><i class="uq-avatar-jacket uq-avatar-jacket-right"></i><i class="uq-avatar-arm uq-avatar-arm-left"></i><i class="uq-avatar-arm uq-avatar-arm-right"></i><i class="uq-avatar-leg uq-avatar-leg-left"></i><i class="uq-avatar-leg uq-avatar-leg-right"></i><i class="uq-avatar-shoe uq-avatar-shoe-left"></i><i class="uq-avatar-shoe uq-avatar-shoe-right"></i></div>';
  }
  function keyboard() {
    return '<div class="uq-stage-keyboard" aria-hidden="true"><i class="uq-keyboard-leg leg-one"></i><i class="uq-keyboard-leg leg-two"></i><div class="uq-keyboard-top"><span class="uq-keyboard-brand">nord stage</span><span class="uq-keyboard-knobs">● ● ▪ ●</span><div class="uq-keyboard-keys">' + Array.from({length:23}, (_,i) => '<i class="' + ([0,1,3,4,5].includes(i%7)?'has-black':'') + '"></i>').join('') + '</div></div><div class="uq-keyboard-front"><b>nord</b><span>STAGE</span></div></div>';
  }
  function open(options) {
    options = options || {};
    if (!options.place) throw new TypeError('UniqnoteStage.open requires place.');
    if (current && current.committing) return false;
    close('replace');
    soundEnabled=window.tourSound!==false;
    const s = { id: ++serial, options, place: options.place, assets: options.assets || {}, timers: new Set(), run: null, sound: null, closed: false, committing: false, focus: document.activeElement };
    const place = s.place, name = place.name || '이곳';
    const region = [place.province || place.region, place.city].filter(Boolean).join(' · ');
    const el = document.createElement('section'); s.el = el;
    el.className = 'uq-stage-overlay uq-biome-' + biome(place) + (reducedMotion.matches ? ' uq-reduced-motion' : '');
    el.setAttribute('role','dialog'); el.setAttribute('aria-modal','true'); el.setAttribute('aria-labelledby','uq-stage-title');
    el.innerHTML = `<div class="uq-stage-shell">
      <header class="uq-stage-header">
        <div><span class="uq-stage-eyebrow"></span><h2 id="uq-stage-title">${esc(name)}</h2><p>${esc(region)}</p></div>
        <div class="uq-stage-tools"><button type="button" class="uq-stage-sound" data-stage="sound"></button><button type="button" class="uq-stage-close" data-stage="close" aria-label="무대를 닫고 지도로 돌아가기">×</button></div>
      </header>
      <div class="uq-stage-scene" role="img">
        <div class="uq-stage-diorama">
          <div class="uq-stage-performer">${fallbackCharacter()}<img class="uq-stage-standing" alt="검은 페도라와 흰 재킷을 입은 피아니스트"><img class="uq-stage-playing-image" alt="빨간 전자건반을 연주하는 피아니스트"></div>
          ${keyboard()}
          <div class="uq-stage-notes" aria-hidden="true"><i>♪</i><i>♫</i><i>♩</i><i>♬</i></div>
          <div class="uq-stage-flag"><i></i><span><img class="uq-stage-logo" alt="" hidden><b></b></span></div>
          <div class="uq-stage-ground-stamp"><img class="uq-stage-logo" alt="" hidden><b></b><small></small></div>
          <div class="uq-stage-sparkles" aria-hidden="true">✦<i>✧</i><b>✦</b><em>✧</em></div>
        </div>
      </div>
      <footer class="uq-stage-footer">
        <div class="uq-stage-invite" hidden><span class="uq-stage-visit"></span></div>
        <div class="uq-stage-actions">
          <button type="button" class="uq-stage-primary" data-stage="request">도장 찍기</button>
          <button type="button" class="uq-stage-secondary" data-stage="info" ${typeof options.onInfo==='function'?'':'hidden'}>장소 정보</button>
          <button type="button" class="uq-stage-link" data-stage="replay" ${options.visited?'':'hidden'}>다시 듣기</button>
          <button type="button" class="uq-stage-link" data-stage="skip" hidden>건너뛰기</button>
        </div>
      </footer>
      <p class="uq-stage-live" aria-live="polite" aria-atomic="true"></p>
      </div>
      <div class="uq-stage-reward" hidden>
        <div class="uq-stage-reward-card" tabindex="-1">
          <span class="uq-stage-eyebrow">SOUVENIR</span>
          <div class="uq-stage-loot-icon" aria-hidden="true"></div><span class="uq-stage-loot-category"></span><h3></h3>
          <p class="uq-stage-loot-description"></p>
          <div class="uq-reward-visit">
            <div class="uq-reward-seal"><img class="uq-stage-logo" alt="" hidden><b></b></div>
            <div class="uq-reward-lines"><div class="uq-stage-loot-location"></div>
              <div><span class="uq-reward-label"></span><span aria-hidden="true"> · </span><span class="uq-reward-date"></span></div>
            </div>
          </div>
          <div class="uq-stage-reward-status" role="status"></div><a class="uq-stage-loot-source" target="_blank" rel="noopener noreferrer" hidden>이 지역 이야기</a>
          <div class="uq-stage-reward-actions">
            <button type="button" class="uq-stage-primary" data-stage="reward-close">지도 보기</button>
            <button type="button" class="uq-stage-secondary" data-stage="replay">다시 듣기</button>
          </div>
        </div>
      </div>`;
    document.body.appendChild(el); current = s;
    soundLabel(s); updateAssets(); setStep(s,0,'');
    s.handler = event => {
      const button = event.target.closest('[data-stage]'); if (!button || !el.contains(button) || button.disabled) return;
      const action = button.dataset.stage;
      if (action === 'close' || action === 'reward-close') { close(action === 'close' ? 'close' : 'complete'); return; }
      if (action === 'sound') { setSound(!soundEnabled); return; }
      if (action === 'skip') { if (s.run && !s.run.done) { clearTimers(s); stopAudio(s); s.el.classList.add('uq-is-stamping'); finish(s,s.run); } return; }
      if (action === 'request') {
        if (s.run && !s.run.done && !s.run.cancelled) return;
        primeAudio();
        if (typeof s.options.onRequestVisit === 'function') s.options.onRequestVisit(s.place);
        return;
      }
      if (action === 'info') { if (typeof s.options.onInfo === 'function') s.options.onInfo(s.place); return; }
      if (action === 'replay') {
        primeAudio();
        if (typeof s.options.onReplay === 'function') s.options.onReplay(s.place, s.run?.done ? s.run.visit : null);
        else play({ visit: typeof s.options.visited === 'object' ? s.options.visited : null, loot: s.options.loot, replay: true });
      }
    };
    el.addEventListener('click', s.handler);
    s.keys = event => {
      // Native date/info dialogs sit in the browser top layer and manage their own focus/Escape.
      if (!alive(s) || document.querySelector('dialog[open]')) return;
      if (event.key === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); close('escape'); }
      if (event.key === 'Tab') {
        const scope = q(s,'.uq-stage-reward').hidden ? el : q(s,'.uq-stage-reward');
        const nodes = Array.from(scope.querySelectorAll('button:not([disabled]),a[href],[tabindex="0"]')).filter(n => n.getClientRects().length);
        if (!nodes.length) { event.preventDefault(); return; }
        const first = nodes[0], last = nodes[nodes.length - 1];
        if (event.shiftKey && (document.activeElement === first || !scope.contains(document.activeElement))) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && (document.activeElement === last || !scope.contains(document.activeElement))) { event.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown',s.keys,true);
    defer(s,null,()=>{el.classList.add('uq-entered');q(s,'[data-stage="request"]').focus({preventScroll:true});},40);
    // The global image bundle may finish after the user opens the stage.
    defer(s,null,() => updateAssets(),1200);
    return true;
  }
  function busy(s, value) {
    s.committing = value;
    s.el.querySelectorAll('[data-stage="close"],[data-stage="reward-close"],[data-stage="replay"]').forEach(b => b.disabled = value);
  }
  function showReward(s, run, saved) {
    if (!alive(s,run)) return;
    const loot = run.loot || {};
    const reward = q(s,'.uq-stage-reward');
    const lootIcon = [loot.emoji, loot.icon].find(value => typeof value === 'string' && value.trim() && /[^\x00-\x7F]/.test(value));
    if(window.UniqnoteLootCards)q(s,'.uq-stage-loot-icon').innerHTML=window.UniqnoteLootCards.art(loot);else q(s,'.uq-stage-loot-icon').textContent=lootIcon?lootIcon.trim():'◇';
    const categoryLabel = { craft: '지역 공예품', food: '지역 먹거리' }[loot.category];
    q(s,'.uq-stage-loot-category').textContent = (loot.scope==='game'?'공연 기념 카드':window.UniqnoteLootCards?.categoryLabel(loot)) || categoryLabel || (typeof loot.category === 'string' && /[가-힣]/.test(loot.category) ? loot.category : '지역 기념품');
    q(s,'.uq-stage-reward-card h3').textContent = loot.name || s.place.name + '의 여행 조각';
    q(s,'.uq-stage-loot-description').textContent = loot.shortDescription || '';
    q(s,'.uq-stage-loot-location').textContent = s.place.name || '';
    q(s,'.uq-reward-date').textContent = dateText(run.visit);
    q(s,'.uq-reward-seal').setAttribute('aria-label',run.stamp.label+' · '+dateText(run.visit));
    q(s,'.uq-stage-reward-status').textContent = saved?'':'자동 저장 실패 · 기록 관리에서 백업해 주세요.';
    q(s,'.uq-stage-reward-card .uq-stage-eyebrow').textContent = run.replay?'ENCORE':saved?'SOUVENIR':'BACKUP';
    q(s,'[data-stage="reward-close"]').textContent = '지도 보기';
    const source = safeURL(loot.sourceUrl), link = q(s,'.uq-stage-loot-source');
    link.hidden = !source; if (source) link.href = source;
    reward.hidden = false;
    q(s,'.uq-stage-reward-card').focus();
  }
  function finish(s,run) {
    if (!alive(s,run) || run.done) return;
    run.done = true;
    clearTimers(s); stopAudio(s);
    s.el.classList.remove('uq-is-playing'); s.el.classList.add('uq-is-stamping','uq-is-complete');
    q(s,'[data-stage="skip"]').hidden = true;
    setStep(s,3,run.replay ? '다시 듣기 완료' : '기록 중');
    if (run.replay) { showReward(s,run,true); return; }
    // Mark completion BEFORE calling client code: re-entrant skip/close cannot commit twice.
    busy(s,true);
    let result;
    try { result = typeof run.onComplete === 'function' ? run.onComplete({ place:s.place, visit:run.visit, loot:run.loot, replay:false }) : false; }
    catch (error) { result = Promise.reject(error); }
    Promise.resolve(result).then(value => {
      if (!alive(s,run)) return;
      busy(s,false);
      const saved = value !== false;
      if (saved) { s.options.visited = run.visit || true; s.options.loot = run.loot; s.options.stamp = run.stamp; }
      setStep(s,3,saved ? '기념품 획득' : '자동 저장 실패');
      showReward(s,run,saved);
    }, () => {
      if (!alive(s,run)) return;
      busy(s,false); setStep(s,3,'자동 저장 실패'); showReward(s,run,false);
    });
  }
  function play(options) {
    const s = current; options = options || {};
    if (!s || s.closed || s.committing || (s.run && !s.run.done && !s.run.cancelled)) return false;
    clearTimers(s); stopAudio(s);
    const run = { id:++serial, visit:options.visit || null, loot:options.loot || s.options.loot || null, stamp:normalizeStamp(s, options.stamp || s.options.stamp), replay:!!options.replay, onComplete:options.onComplete, done:false, cancelled:false, musicStarted:0 };
    s.run=run;
    updateAssets();
    q(s,'.uq-stage-reward').hidden = true;
    s.el.classList.remove('uq-is-playing','uq-is-stamping','uq-is-complete'); s.el.classList.add('uq-entered','uq-is-setting');
    q(s,'.uq-stage-ground-stamp small').textContent = dateText(run.visit);
    q(s,'[data-stage="request"]').hidden = true;
    s.el.querySelectorAll('.uq-stage-footer [data-stage="replay"],.uq-stage-footer [data-stage="info"]').forEach(b => b.hidden = true);
    const skip = q(s,'[data-stage="skip"]'); skip.hidden = false;
    q(s,'.uq-stage-invite').hidden=false;
    q(s,'.uq-stage-visit').textContent=run.stamp.label+' · '+dateText(run.visit);
    setStep(s,1,run.replay?'다시 듣기':'연주 중');
    primeAudio();
    defer(s,run,()=>{s.el.classList.add('uq-is-playing');run.musicStarted=performance.now();piano(s,run);},220);
    defer(s,run,()=>{s.el.classList.remove('uq-is-playing');s.el.classList.add('uq-is-stamping');setStep(s,2,run.stamp.label+' 도장');},3080);
    defer(s,run,()=>finish(s,run),4100);
    skip.focus({preventScroll:true}); return true;
  }
  function setSound(enabled) {
    soundEnabled = !!enabled;
    if(window.tourSound!==soundEnabled){
      window.tourSound=soundEnabled;
      window.dispatchEvent(new CustomEvent('tour-sound-change',{detail:soundEnabled}));
    }
    const s = current;
    if (!s) return soundEnabled;
    soundLabel(s);
    if (!soundEnabled) stopAudio(s);
    else { primeAudio(); if (s.run && !s.run.done && s.run.musicStarted && s.el.classList.contains('uq-is-playing')) piano(s,s.run); }
    return soundEnabled;
  }
  function stop() {
    const s = current; if (!s || s.committing) return false;
    if (s.run) s.run.cancelled = true;
    clearTimers(s); stopAudio(s);
    s.run=null;
    updateStamp(s);
    s.el.classList.remove('uq-is-setting','uq-is-playing','uq-is-stamping','uq-is-complete');
    q(s,'.uq-stage-reward').hidden = true;
    q(s,'[data-stage="request"]').hidden = false;
    q(s,'.uq-stage-footer [data-stage="replay"]').hidden = !s.options.visited;
    q(s,'[data-stage="info"]').hidden = typeof s.options.onInfo !== 'function';
    q(s,'[data-stage="skip"]').hidden = true;
    q(s,'.uq-stage-invite').hidden=true;
    q(s,'.uq-stage-visit').textContent='';
    setStep(s,0,''); return true;
  }
  function close(reason) {
    const s = current; if (!s || s.committing) return false;
    s.closed = true; if (s.run) s.run.cancelled = true;
    clearTimers(s); stopAudio(s);
    document.removeEventListener('keydown',s.keys,true);
    s.el.removeEventListener('click',s.handler); s.el.remove(); current = null;
    if (s.focus && s.focus.isConnected && !document.querySelector('dialog[open]')) s.focus.focus({preventScroll:true});
    if (typeof s.options.onClose === 'function') s.options.onClose({ reason:reason || 'close', place:s.place, completed:!!(s.run && s.run.done) });
    return true;
  }
  window.UniqnoteStage = Object.freeze({ open, play, stop, close, setSound, setAssets:updateAssets, getState:() => current ? { place:current.place, active:true, playing:!!(current.run && !current.run.done && !current.run.cancelled), committing:current.committing, replay:!!(current.run && current.run.replay), sound:soundEnabled } : { active:false, sound:soundEnabled } });
})();
