  // Keep the original private save and an exported HTML snapshot separate from Wix.
  const SYNC_KEY = 'uniqnote-tour-sync-override-v1';
  const syncDefaults = window.TOUR_SYNC_CONFIG || {};
  const syncAddress = String(syncDefaults.apiBase || '').trim().replace(/\/+$/, '');
  const webBuild = location.protocol !== 'file:' && snapshot?.schemaVersion !== 1 &&
    /^https:\/\/[a-z0-9.-]+(?::\d+)?\/_functions$/i.test(syncAddress);
  const canConnect = webBuild && syncDefaults.sharedPassport === true;
  const canSearchNaver = webBuild && syncDefaults.naverSearch === true;
  function readSyncPreference() {
    let pref;
    try { pref = JSON.parse(localStorage.getItem(SYNC_KEY)); } catch {}
    // Only send records to the address in the build. Older overrides can opt out.
    const allowed = pref?.apiBase === undefined || pref.apiBase === syncAddress;
    return {
      apiBase: canConnect && allowed ? syncAddress : '',
      autoSync: pref?.autoSync ?? (syncDefaults.autoSync !== false),
      naverDisplay: Math.min(5, Math.max(1, Math.trunc(+syncDefaults.naverDisplay || 5)))
    };
  }
  const syncCfg = readSyncPreference();
  function getSyncConfig() { return syncCfg; }
  function cloudEnabled() { return !!syncCfg.apiBase; }
  function sharedPart({owner, records, customIslands, foodLists}) {
    return structuredClone({owner, records, customIslands, ...(foodLists?.length ? {foodLists} : {})});
  }
  function asPassport(raw) {
    return sanitizeState({...EMPTY, ...sharedPart(raw), stampAssets:state.stampAssets,
      updatedAt:new Date().toISOString()});
  }

  const syncPrefix = 'uniqnote-tour-shared-v1:' + syncAddress + ':';
  const draftPrefix = syncPrefix + 'draft:';
  let draftKey = draftPrefix + uid();
  let syncBase = sharedPart(EMPTY), syncVersion = -1, syncDirty = false;
  let syncQueue = Promise.resolve(), syncTimer, syncSending = false, syncBlocked = '';
  let syncMessage = '이 기기에 저장됨', lastWarning = '';
  function cloudStatus(message, warning=false) {
    syncMessage = message;
    const badge = $('#saveStatus'), label = $('#appDialog')?.open && $('#syncStatusText');
    if (badge) {
      badge.textContent = message;
      badge.classList.toggle('save-warning', warning);
    }
    if (label) label.textContent = message;
    const manage = $('#appDialog')?.open && $('#uqManageState');
    if (manage) manage.textContent = message;
    if (warning && syncDirty && message !== lastWarning && !label) toast(message, 4800);
    lastWarning = warning ? message : '';
  }

  // Each tab keeps an independent outbox and can recover it after a refresh.
  // A closed tab's unsent edits remain available in the settings as a JSON backup.
  function keepDraft() {
    try {
      if (syncDirty) {
        localStorage.setItem(draftKey, JSON.stringify({version:syncVersion, base:syncBase,
          edits:sharedPart(state), updatedAt:state.updatedAt}));
        try { sessionStorage.setItem(syncPrefix+'current', draftKey); } catch {}
      } else {
        localStorage.removeItem(draftKey);
        try { sessionStorage.removeItem(syncPrefix+'current'); } catch {}
      }
      return true;
    } catch { return false; }
  }
  function restoreShared() {
    const stampAssets = state.stampAssets;
    state = {...structuredClone(EMPTY), stampAssets};
    try {
      const logo = localStorage.getItem(syncPrefix+'logo');
      if (logo !== null) state.stampAssets = {navy:cleanStampImage(logo)};
    } catch {}
    try {
      const key = sessionStorage.getItem(syncPrefix+'current');
      if (!key?.startsWith(draftPrefix)) return;
      const draft = JSON.parse(localStorage.getItem(key));
      if (!draft || !Number.isSafeInteger(draft.version) || draft.version < -1) return;
      const base = sharedPart(asPassport(draft.base)), edits = asPassport(draft.edits);
      syncBase = base;
      syncVersion = draft.version;
      state = edits;
      syncDirty = true;
      draftKey = key;
    } catch {
      // Leave incomplete drafts untouched for manual recovery.
    }
  }
  function syncCanRefreshFood() {
    return $('#appDialog')?.open && ($('#dnCards') || $('#dnEmptyHome')) && !$('#dnNaverQuery')?.value;
  }
  function syncEditing() {
    return stageOpen || pickLocation || ($('#appDialog')?.open && !$('#syncForm') && !syncCanRefreshFood());
  }
  if (cloudEnabled()) {
    restoreShared();
    cloudStatus('공동 여권 확인 중');
    const poll = () => {
      if (!document.hidden && !syncEditing() && !syncBlocked && !syncSending) cloudPull(true);
    };
    window.setInterval(poll, 15000);
    window.addEventListener('online', poll);
    // Don't leave a debounced save behind when a tab is backgrounded or closed.
    // Writes already in flight use the same queue and check for further edits.
    let flushing=false;
    const flush = () => {
      if (flushing || syncSending || syncBlocked || !syncDirty || !syncCfg.autoSync) return;
      flushing=true;
      cloudPushNow().finally(()=>{flushing=false;});
    };
    document.addEventListener('visibilitychange', () => document.hidden ? flush() : poll());
    window.addEventListener('pagehide', flush);
  }

  const syncErrors = {
    invalid:'저장할 수 없는 기록이 있어요. 편집본을 백업해 주세요.',
    bulk:'여러 기록은 한 번에 삭제할 수 없어요.',
    size:'저장 용량을 초과했어요. 편집본을 백업해 주세요.',
    busy:'다른 변경을 저장 중이에요. 잠시 후 다시 시도해 주세요.',
    CONFLICT:'같은 기록이 수정됐어요. 기록 관리에서 편집본을 백업해 주세요.'
  };
  function syncError(code) {
    return Object.assign(new Error(code), {code});
  }
  async function syncRequest(path, options={}) {
    const control = new AbortController();
    const timeout = setTimeout(() => control.abort(), 15000);
    try {
      const res = await fetch(syncAddress+path, {cache:'no-store', credentials:'omit',
        signal:control.signal, ...options});
      const data = await res.json();
      if (!data || typeof data !== 'object') throw syncError('retry');
      if (!res.ok && !['race','busy'].includes(data.key)) throw syncError(data.key || 'retry');
      return data;
    } finally { clearTimeout(timeout); }
  }
  async function syncPayload(version, raw) {
    let encoded;
    try { encoded = encodeShared(raw); } catch { throw syncError('invalid'); }
    const json = JSON.stringify({version, state:encoded});
    const utf8 = new TextEncoder();
    if (utf8.encode(json).length <= 500000) return json;
    const bytes = utf8.encode(JSON.stringify(encoded));
    if (bytes.length > 820000 || typeof CompressionStream === 'undefined') throw syncError('size');
    const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'));
    const compressed = new Uint8Array(await new Response(stream).arrayBuffer());
    let binary = '';
    for (let i=0; i<compressed.length; i+=16384) {
      binary += String.fromCharCode(...compressed.subarray(i,i+16384));
    }
    const compressedState = btoa(binary);
    if (compressedState.length > 430000) throw syncError('size');
    return JSON.stringify({version, compressedState});
  }
  function requireRevision(packet) {
    if (!Number.isSafeInteger(packet.version) || packet.version < 0 || packet.version < syncVersion) {
      throw syncError('retry');
    }
  }
  function reconcile(packet, backupFirst=false) {
    requireRevision(packet);
    const latest = sharedPart(asPassport(decodeShared(packet.state)));
    const combined = syncDirty && !backupFirst
      ? safe3wayMerge(syncBase, sharedPart(state), latest) : latest;
    const next = asPassport(combined);
    if (backupFirst && syncDirty) {
      exportJSON();
      // Retain the previous outbox even if the browser blocks the download.
      draftKey = draftPrefix + uid();
    }
    syncBase = latest;
    syncVersion = packet.version;
    state = next;
    syncDirty = JSON.stringify(sharedPart(state)) !== JSON.stringify(syncBase);
    syncBlocked = '';
    keepDraft();
    rebuild();
    if (selected && !byId.has(selected)) closeDetail();
    populateRegions();
    refreshAll();
    if (syncCanRefreshFood()) {
      if ($('#dnEmptyHome')) return foodHome();
      const query = $('#dnSearch').value, filter = $('#dnFilter').value;
      foodHome(true);
      $('#dnSearch').value = query;
      $('#dnFilter').value = filter;
      $('#dnSearch').oninput();
    }
  }
  async function syncRead(backupFirst=false, silent=false) {
    const version = backupFirst ? -1 : syncVersion;
    const packet = await syncRequest('/tourState?version='+version);
    if (packet.key === 'same' && packet.version === version && version >= 0) return;
    if (packet.key !== 'ok') throw syncError(packet.key);
    // A form may have opened while this poll was on the network.
    if (silent && !syncDirty && syncVersion >= 0 && syncEditing()) return;
    reconcile(packet, backupFirst);
  }
  async function syncWrite() {
    if (syncVersion < 0) await syncRead();
    for (let retry=0; syncDirty && retry<4; retry++) {
      const sent = sharedPart(state), version = syncVersion;
      const body = await syncPayload(version, sent);
      // Keep small writes alive across navigation. Larger bodies use the regular
      // transport, never discarding the outbox until the server acknowledges.
      const keepalive = new TextEncoder().encode(body).length <= 60*1024;
      const packet = await syncRequest('/tourState', {method:'POST',
        headers:{'Content-Type':'application/json'}, body, keepalive});
      if (packet.key === 'busy') {
        await new Promise(resolve => setTimeout(resolve, 1100));
      } else if (packet.key === 'race') {
        reconcile(packet);
      } else if (packet.key === 'saved') {
        requireRevision(packet);
        syncBase = sent;
        syncVersion = packet.version;
        // Edits made between request and acknowledgement still need sending.
        syncDirty = JSON.stringify(sharedPart(state)) !== JSON.stringify(sent);
        keepDraft();
        if (syncDirty) await new Promise(resolve => setTimeout(resolve, 1000));
      } else {
        throw syncError(packet.key);
      }
    }
    if (syncDirty) throw syncError('busy');
  }
  function syncOperation(task) {
    if (!cloudEnabled()) return Promise.resolve({ok:false, unconfigured:true});
    syncQueue = syncQueue.then(async () => {
      syncSending = true;
      try {
        await task();
        syncBlocked = '';
        cloudStatus(syncDirty ? '전송 대기 중' : '공동 여권');
        return {ok:true, version:syncVersion};
      } catch (err) {
        const code = err?.code || 'retry';
        syncBlocked = Object.hasOwn(syncErrors, code) && code !== 'busy' ? code : '';
        const message = (syncBlocked || code === 'busy') ? syncErrors[code] : (syncDirty ? '저장 대기 중 · 연결되면 다시 시도해요.' : '공동 여권에 연결하지 못했어요.');
        cloudStatus(message, true);
        return {ok:false, error:message};
      } finally { syncSending = false; }
    });
    return syncQueue;
  }
  function cloudPull(silent=false, backupFirst=false) {
    return syncOperation(async () => {
      await syncRead(backupFirst, silent);
      if (syncDirty && syncCfg.autoSync) await syncWrite();
    });
  }
  function cloudPushNow() {
    clearTimeout(syncTimer);
    return syncOperation(syncWrite);
  }
  function cloudSchedulePush() {
    if (!cloudEnabled()) return false;
    let stored = true;
    try { localStorage.setItem(syncPrefix+'logo', state.stampAssets.navy); }
    catch { stored = false; }
    syncDirty = syncSending || JSON.stringify(sharedPart(state)) !== JSON.stringify(syncBase);
    if (!keepDraft()) stored = false;
    clearTimeout(syncTimer);
    if (syncDirty && syncCfg.autoSync) syncTimer = setTimeout(cloudPushNow, 550);
    cloudStatus(stored ? (syncDirty ? '전송 대기 중' : '공동 여권') : '기기 저장 실패 · 백업이 필요해요.', !stored);
    return stored;
  }

  async function cloudSearchNaver(query) {
    if (!canSearchNaver) return {ok:false, error:'네이버 검색이 연결되지 않았어요.'};
    const q = String(query || '').trim();
    if (!q) return {ok:false, error:'상호나 지역을 입력해 주세요.'};
    if (q.length > 180) return {ok:false, error:'검색어를 180자 이내로 입력해 주세요.'};
    try {
      const data = await syncRequest('/naverLocal?query='+encodeURIComponent(q)+'&display='+syncCfg.naverDisplay);
      if (data.ok && Array.isArray(data.items)) return {ok:true, items:data.items, total:data.total};
    } catch (err) {
      if (err?.code === 'unconfigured') return {ok:false, error:'네이버 검색이 아직 연결되지 않았어요.'};
      if (err?.code === 'limit') return {ok:false, error:'네이버 검색 한도에 도달했어요.'};
    }
    return {ok:false, error:'네이버 검색에 연결하지 못했어요.'};
  }

  function syncDialog() {
    const shared = cloudEnabled();
    const backups = [];
    try {
      for (let i=0; i<localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key.startsWith(draftPrefix) || key === draftKey) continue;
        const draft = JSON.parse(localStorage.getItem(key));
        if (draft?.edits) backups.push(draft);
      }
    } catch {}
    openDialog(`<div class="page-eyebrow">UNIQNOTE · WORLD TOUR</div>
      <h2 id="dialogTitle">공동 여권 설정</h2>
      <form id="syncForm" class="dn-main" style="padding:10px 0 0">
        <p role="status" id="syncStatusText">${h(syncMessage)}</p>
        ${shared ? `<label style="display:flex;align-items:center;gap:8px">
          <input id="syncAuto" type="checkbox" ${syncCfg.autoSync ? 'checked' : ''} style="width:auto;min-height:0"> 자동 저장
        </label>` : ''}
        <div class="manage-grid">
          ${shared ? `<button type="button" class="primary" id="syncPushBtn">지금 저장</button>
            <button type="button" class="secondary" id="syncPullBtn">새로고침</button>
            ${syncDirty ? '<button type="button" class="secondary" id="syncResetBtn">편집본 백업 후 서버 기록 열기</button>' : ''}` : ''}
          ${canConnect ? `<button type="button" class="secondary" id="syncTestBtn">연결 확인</button>
            <button type="button" class="secondary" id="syncMode">${shared ? '이 기기 여권 열기' : '공동 여권 열기'}</button>` : ''}
        </div>
        ${backups.length ? `<details><summary>미전송 편집본</summary>${backups.map((d,i)=>
          `<button type="button" class="text-button" data-draft="${i}">${h((d.updatedAt||'').slice(0,16).replace('T',' '))} · JSON</button>`
        ).join('')}</details>` : ''}
        <div class="form-actions"><button type="button" class="secondary" data-action="manage">기록 관리로</button></div>
      </form>`);
    const status = $('#syncStatusText');
    const preference = (enabled, autoSync) => {
      try {
        localStorage.setItem(SYNC_KEY, JSON.stringify({apiBase:enabled ? syncAddress : '', autoSync}));
        return true;
      } catch {
        status.textContent = '기기 설정을 저장할 수 없어요.';
        return false;
      }
    };
    for (const button of $$('#syncForm [data-draft]')) {
      button.onclick = () => {
        const draft = backups[Number(button.dataset.draft)];
        const saved = {...EMPTY, ...sharedPart(draft.edits), updatedAt:draft.updatedAt};
        download(new Blob([JSON.stringify(saved)], {type:'application/json'}), 'Uniqnote_Draft_'+today()+'.json');
      };
    }
    if (shared) {
      $('#syncAuto').onchange = e => {
        if (preference(true,e.target.checked)) {
          syncCfg.autoSync = e.target.checked;
          clearTimeout(syncTimer);
          if (syncCfg.autoSync && syncDirty) cloudPushNow();
        } else e.target.checked = syncCfg.autoSync;
      };
      $('#syncPushBtn').onclick = () => cloudPushNow();
      $('#syncPullBtn').onclick = () => cloudPull();
      if ($('#syncResetBtn')) $('#syncResetBtn').onclick = () => cloudPull(false,true);
    }
    if (!canConnect) return;
    $('#syncTestBtn').onclick = async () => {
      try {
        const info = await syncRequest('/health');
        if (info.ok) { status.textContent = '서버 연결됨'; return; }
      } catch {}
      status.textContent = '연결 실패';
    };
    $('#syncMode').onclick = () => {
      if (syncSending) { status.textContent = '서버 응답을 기다리고 있어요.'; return; }
      if (syncDirty && !keepDraft()) { status.textContent = '편집본을 보관할 수 없어요. 먼저 백업해 주세요.'; return; }
      if (preference(!shared,syncCfg.autoSync)) {
        clearTimeout(syncTimer);
        location.reload();
      }
    };
  }
