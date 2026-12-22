  // Wix backend sync (shared server storage + Naver Local Search proxy)
  const SYNC_KEY = 'uniqnote-tour-sync-override-v1';
  const defaultSyncCfg = (window.TOUR_SYNC_CONFIG && typeof window.TOUR_SYNC_CONFIG === 'object') ? window.TOUR_SYNC_CONFIG : {};
  let syncPushTimer = null;
  let syncInFlight = false;
  let syncQueued = false;

  function normalizeApiBase(raw) {
    const s = String(raw || '').trim().replace(/\/+$/, '');
    if (!s) return '';
    if (!/^https?:\/\/[a-z0-9.-]+(?::\d+)?(?:\/.*)?$/i.test(s)) return '';
    return s;
  }

  function getSyncOverride() {
    try {
      const saved = JSON.parse(localStorage.getItem(SYNC_KEY) || '{}');
      return (saved && typeof saved === 'object') ? saved : {};
    } catch { return {}; }
  }

  function getSyncConfig() {
    const ov = getSyncOverride();
    const apiBase = normalizeApiBase(ov.apiBase !== undefined ? ov.apiBase : defaultSyncCfg.apiBase);
    const autoSync = ov.autoSync !== undefined ? !!ov.autoSync : defaultSyncCfg.autoSync !== false;
    const naverDisplay = Math.min(Math.max(Number(defaultSyncCfg.naverDisplay || 5), 1), 5);
    return { apiBase, autoSync, naverDisplay, hasOverride: ov.apiBase !== undefined };
  }

  function setSaveBadge(text, warn = false) {
    const el = $('#saveStatus');
    if (!el) return;
    el.textContent = text;
    el.classList.toggle('save-warning', !!warn);
  }

  function syncHeaders() {
    return { 'Content-Type': 'application/json' };
  }

  async function cloudPull(silent = false) {
    const cfg = getSyncConfig();
    if (!cfg.apiBase) {
      if (!silent) toast('먼저 서버 연동 주소를 입력해 주세요.');
      return { ok: false, unconfigured: true };
    }
    try {
      if (!silent) setSaveBadge('서버 확인 중…');
      const res = await fetch(cfg.apiBase + '/tourState', { method: 'GET', cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      if (!data?.ok) throw new Error(data?.error || '응답 형식 오류');
      if (data.empty || !data.state) {
        if (!silent) toast('서버에 아직 저장된 기록이 없어요. 현재 기록을 올릴 수 있어요.');
        setSaveBadge('이 기기에 저장됨');
        return { ok: true, empty: true };
      }
      const remote = sanitizeState(data.state);
      const localHasData = Object.keys(state.records).length > 0 || state.customIslands.length > 0;
      const remoteTime = remote.updatedAt || data.updatedAt || '';
      const localTime = state.updatedAt || '';
      if (!silent || !localHasData || remoteTime > localTime) {
        state = remote;
        rebuild();
        try { localStorage.setItem('uniqnote-island-passport-v1:' + state.passportId, JSON.stringify(state)); } catch {}
        populateRegions();
        refreshAll();
        setSaveBadge('서버에서 불러옴');
        if (!silent) toast('서버에 저장된 기록을 불러왔어요.');
        return { ok: true, updated: true, updatedAt: remoteTime };
      }
      setSaveBadge('서버와 동기화됨');
      return { ok: true, updated: false, updatedAt: localTime };
    } catch (err) {
      setSaveBadge('서버 연결 안 됨 · 기기에 저장됨', true);
      if (!silent) toast('서버 기록을 불러오지 못했어요: ' + (err.message || err), 4500);
      return { ok: false, error: err.message || String(err) };
    }
  }

  async function cloudPushNow(silent = false) {
    const cfg = getSyncConfig();
    if (!cfg.apiBase) {
      if (!silent) toast('먼저 서버 연동 주소를 입력해 주세요.');
      return { ok: false, unconfigured: true };
    }
    if (syncInFlight) { syncQueued = true; return { ok: true, queued: true }; }
    syncInFlight = true;
    try {
      setSaveBadge('서버 저장 중…');
      const res = await fetch(cfg.apiBase + '/tourState', {
        method: 'POST',
        headers: syncHeaders(),
        body: JSON.stringify({ state })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) throw new Error(data?.error || ('HTTP ' + res.status));
      setSaveBadge('서버에 저장됨');
      if (!silent) toast('서버에 기록을 저장했어요. 링크 있는 사람도 볼 수 있어요.');
      return { ok: true, updatedAt: data.updatedAt || state.updatedAt };
    } catch (err) {
      setSaveBadge('서버 저장 실패 · 기기에 저장됨', true);
      if (!silent) toast('서버에 저장하지 못했어요: ' + (err.message || err), 4500);
      return { ok: false, error: err.message || String(err) };
    } finally {
      syncInFlight = false;
      if (syncQueued) { syncQueued = false; cloudSchedulePush(); }
    }
  }

  function cloudSchedulePush() {
    const cfg = getSyncConfig();
    if (!cfg.apiBase || !cfg.autoSync) return;
    clearTimeout(syncPushTimer);
    setSaveBadge('서버 저장 대기…');
    syncPushTimer = setTimeout(() => { cloudPushNow(true); }, 1000);
  }

  async function cloudSearchNaver(query) {
    const cfg = getSyncConfig();
    if (!cfg.apiBase) return { ok: false, unconfigured: true, error: '네이버 검색을 쓰려면 먼저 기록 관리 → 서버 연동에서 Wix 주소를 연결해 주세요.' };
    const q = String(query || '').trim();
    if (!q) return { ok: false, error: '검색할 식당 이름이나 지역을 입력해 주세요.' };
    try {
      const url = `${cfg.apiBase}/naverLocal?query=${encodeURIComponent(q)}&display=${cfg.naverDisplay}`;
      const res = await fetch(url, { method: 'GET', cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) throw new Error(data?.error || ('HTTP ' + res.status));
      return { ok: true, items: Array.isArray(data.items) ? data.items : [], total: data.total || 0 };
    } catch (err) {
      return { ok: false, error: '네이버 검색 오류: ' + (err.message || err) };
    }
  }

  function syncDialog() {
    const cfg = getSyncConfig();
    openDialog(`<div class="page-eyebrow">SERVER SYNC &amp; NAVER SEARCH</div>
      <h2 id="dialogTitle">서버 연동 · 네이버 검색</h2>
      <p>Wix 홈페이지의 백엔드 주소(<code>/_functions</code>)를 연결하면 저장한 기록이 서버에 올라가 링크가 있는 사람도 볼 수 있고, 네이버 지역 검색도 바로 쓸 수 있어요.</p>
      <form id="syncForm" class="dn-main" style="padding:10px 0 0" autocomplete="off">
        <label for="syncApiBase">Wix 백엔드 주소</label>
        <input id="syncApiBase" type="url" placeholder="https://내도메인.com/_functions" value="${h(cfg.apiBase)}" style="width:100%;min-height:42px;padding:8px 10px;border:1px solid #d8cebb">
        <label style="display:flex;align-items:center;gap:8px;margin-top:10px;font-weight:500">
          <input id="syncAuto" type="checkbox" ${cfg.autoSync ? 'checked' : ''} style="width:auto;min-height:0"> 저장할 때마다 자동으로 서버에 올리기
        </label>
        <p id="syncStatusText" class="note-callout" style="margin:12px 0">
          ${cfg.apiBase ? '연결 주소가 설정돼 있어요. 아래 버튼으로 연결을 확인하거나 지금 동기화할 수 있어요.' : '아직 서버 주소가 비어 있어요. 지금은 이 브라우저에만 저장돼요.'}
        </p>
        <div class="manage-grid">
          <button type="submit" class="primary">주소 저장</button>
          <button type="button" class="secondary" id="syncTestBtn">연결 확인</button>
          <button type="button" class="secondary" id="syncPullBtn">서버에서 불러오기</button>
          <button type="button" class="secondary" id="syncPushBtn">지금 서버로 올리기</button>
        </div>
        <div class="form-actions" style="margin-top:14px">
          <button type="button" class="text-button" id="syncClearBtn">연동 해제 (이 기기만 사용)</button>
          <button type="button" class="secondary" data-action="manage">기록 관리로</button>
        </div>
      </form>`);
    const statusEl = $('#syncStatusText');
    const saveLocalOverride = (apiBase, autoSync) => {
      try { localStorage.setItem(SYNC_KEY, JSON.stringify({ apiBase, autoSync })); } catch {}
    };
    $('#syncForm').onsubmit = (e) => {
      e.preventDefault();
      const raw = $('#syncApiBase').value.trim();
      const apiBase = normalizeApiBase(raw);
      if (raw && !apiBase) { statusEl.textContent = 'https:// 로 시작하는 올바른 주소를 입력해 주세요.'; return; }
      saveLocalOverride(apiBase, $('#syncAuto').checked);
      statusEl.textContent = apiBase ? '주소를 저장했어요. 이제 저장과 네이버 검색이 이 서버와 연동돼요.' : '연동을 해제했어요. 이제 이 브라우저에만 저장돼요.';
      setSaveBadge(apiBase ? '서버 연동 설정됨' : '이 기기에 저장됨');
    };
    $('#syncTestBtn').onclick = async () => {
      const apiBase = normalizeApiBase($('#syncApiBase').value);
      if (!apiBase) { statusEl.textContent = '먼저 Wix 백엔드 주소를 입력해 주세요.'; return; }
      statusEl.textContent = '연결 확인 중…';
      try {
        const res = await fetch(apiBase + '/health', { cache: 'no-store' });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.ok) throw new Error('HTTP ' + res.status);
        saveLocalOverride(apiBase, $('#syncAuto').checked);
        statusEl.textContent = '연결 성공! Wix 백엔드가 정상 응답하고 있어요.';
      } catch (err) {
        statusEl.textContent = '연결 실패: ' + (err.message || err) + ' (Wix 배포 상태와 /_functions 주소를 확인해 주세요.)';
      }
    };
    $('#syncPullBtn').onclick = async () => {
      saveLocalOverride(normalizeApiBase($('#syncApiBase').value), $('#syncAuto').checked);
      const r = await cloudPull(false);
      if (r.ok) statusEl.textContent = r.empty ? '서버가 비어 있어요. 현재 기록을 올려 주세요.' : '서버 기록을 불러와 반영했어요.';
    };
    $('#syncPushBtn').onclick = async () => {
      saveLocalOverride(normalizeApiBase($('#syncApiBase').value), $('#syncAuto').checked);
      const r = await cloudPushNow(false);
      if (r.ok) statusEl.textContent = '현재 기록을 서버에 저장했어요.';
    };
    $('#syncClearBtn').onclick = () => {
      try { localStorage.removeItem(SYNC_KEY); } catch {}
      $('#syncApiBase').value = '';
      setSaveBadge('이 기기에 저장됨');
      statusEl.textContent = '브라우저 연동 설정을 지웠어요.';
    };
  }
