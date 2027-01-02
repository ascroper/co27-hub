/* 《서울 지하철 직접 짓기》 — 화면 UI · 저장 · 시트 */
(function () {
  'use strict';
  const D = window.METRO_DATA, Engine = window.Metro, Audio = window.MetroAudio;
  const $ = function (id) { return document.getElementById(id); };
  const KEY = 'seoulmetro.v1';

  const DEFS = {
    train:    { name: '새 열차',   desc: '가장 긴 노선에 열차 한 대', icon: 'i-train' },
    line:     { name: '새 호선',   desc: '다음 호선 색을 엽니다', icon: 'i-line' },
    carriage: { name: '객차 추가', desc: '모든 열차에 칸 하나', icon: 'i-carriage' },
    bridge:   { name: '한강 다리', desc: '한강을 건널 다리 하나', icon: 'i-bridge' },
    express:  { name: '급행 운행', desc: '열차가 더 빠르게 달립니다', icon: 'i-express' }
  };

  let store = loadStore();
  let titleMode = store.lastMode === 'challenge' ? 'challenge' : 'sandbox';
  let confirmAction = null;
  let saveTimer = 0, toastTimer = 0, lastSaveAt = 0;
  let hudCache = {};
  const openSheets = [];

  function loadStore() {
    const base = { theme: 'day', muted: false, lastMode: 'sandbox', saves: {}, best: { score: 0, days: 0 } };
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return base;
      const o = JSON.parse(raw);
      if (o && typeof o === 'object') {
        base.theme = o.theme === 'night' ? 'night' : 'day';
        base.muted = !!o.muted;
        base.lastMode = o.lastMode === 'challenge' ? 'challenge' : 'sandbox';
        base.saves = o.saves && typeof o.saves === 'object' ? o.saves : {};
        base.best = o.best && typeof o.best === 'object' ? { score: o.best.score || 0, days: o.best.days || 0 } : base.best;
      }
    } catch (e) {}
    return base;
  }
  function saveStore() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {} }
  function saveNow() {
    const st = Engine.getState(); if (!st || st.over) return;
    try {
      const data = Engine.serialize();
      if (data) { store.saves[st.mode] = data; store.lastMode = st.mode; saveStore(); }
    } catch (e) {}
    lastSaveAt = performance.now();
  }
  function scheduleSave() { clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 420); }

  // ── 테마 · 소리 ───────────────────────────
  function applyTheme() {
    document.body.dataset.theme = store.theme;
    Engine.setTheme(store.theme);
    const m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', store.theme === 'night' ? '#0d1b2c' : '#f1ecdf');
    document.querySelectorAll('#segTheme button, #segTheme2 button').forEach(function (b) { b.classList.toggle('on', b.dataset.theme === store.theme); });
  }
  function setTheme(t) { store.theme = t === 'night' ? 'night' : 'day'; applyTheme(); saveStore(); }
  function applyMuted() {
    Audio.setMuted(store.muted);
    document.querySelectorAll('#segSound button, #segSound2 button').forEach(function (b) { b.classList.toggle('on', (b.dataset.sound === 'off') === store.muted); });
    const u = $('tSoundUse'); if (u) u.setAttribute('href', store.muted ? '#i-sound-off' : '#i-sound-on');
    const b = $('tSound'); if (b) b.setAttribute('aria-pressed', String(!!store.muted));
  }
  function setMuted(m) { store.muted = !!m; applyMuted(); saveStore(); }

  // ── 표제 ──────────────────────────────────
  function refreshTitle() {
    document.querySelectorAll('#modeToggle button').forEach(function (b) {
      const on = b.dataset.mode === titleMode; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on));
    });
    const sv = store.saves[titleMode];
    const hasSave = !!(sv && sv.activeIds && sv.activeIds.length >= 4);
    const note = $('modeNote'), label = $('tStartLabel'), reset = $('tReset');
    if (titleMode === 'sandbox') {
      note.textContent = hasSave ? '이어서 하기 — 역 ' + sv.activeIds.length + '개 · 운송 ' + (sv.delivered || 0) + '명' : '실패 없이 마음껏 잇고 늘리는 샌드박스';
    } else {
      note.textContent = hasSave ? '이어서 하기 — ' + (sv.dayAbs || 1) + '일차 · 운송 ' + (sv.delivered || 0) + '명' : '한 주마다 보상 · 역이 넘치면 운행 종료';
    }
    label.textContent = hasSave ? '이어하기' : '바로 시작';
    reset.classList.toggle('hidden', !hasSave);
  }
  function enterPlay() {
    document.body.dataset.screen = 'play';
    $('title').classList.add('hidden');
    $('hud').classList.remove('hidden');
    buildPalette(); hideSlip(); closeAllSheets(); hudCache = {};
    $('hudSpeed').classList.remove('fast');
  }
  function goTitle() {
    saveNow();
    Engine.toTitle();
    document.body.dataset.screen = 'title';
    $('hud').classList.add('hidden');
    $('title').classList.remove('hidden');
    hideSlip(); closeAllSheets();
    Audio.setScene('title', store.theme);
    refreshTitle();
  }
  function startMode(mode, forceNew) {
    Audio.unlock();
    let save = forceNew ? null : store.saves[mode];
    if (forceNew) delete store.saves[mode];
    if (save) { try { Engine.startPlay(mode, save); } catch (e) { save = null; } }
    if (!save) Engine.startPlay(mode, null);
    enterPlay();
    Audio.setScene(mode, store.theme);
    if (forceNew) Audio.sfx.start();
  }

  // ── 팔레트 ─────────────────────────────────
  function buildPalette() {
    const pal = $('palette'); pal.innerHTML = '';
    D.LINE_COLORS.forEach(function (lc, ci) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'disc'; b.dataset.ci = ci; b.setAttribute('aria-label', lc.name);
      const i = document.createElement('i'); i.style.setProperty('--c', lc.color); i.textContent = lc.no;
      b.appendChild(i); pal.appendChild(b);
      b.addEventListener('click', function () {
        const st = Engine.getState(); if (!st) return;
        Audio.unlock();
        if (ci >= st.unlocked) {
          Audio.sfx.error(); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake');
          showToast(lc.name + '은 아직 잠겨 있습니다 · 주간 보상으로 열립니다');
          return;
        }
        if (st.activeColor === ci) openLineSlip(ci);
        else Engine.setActiveColor(ci);
      });
    });
  }
  function updatePalette(st) {
    const discs = $('palette').children;
    for (let ci = 0; ci < discs.length; ci++) {
      const on = ci === st.activeColor, locked = ci >= st.unlocked;
      if (discs[ci]._on !== on) { discs[ci].classList.toggle('on', on); discs[ci]._on = on; }
      if (discs[ci]._lock !== locked) { discs[ci].classList.toggle('locked', locked); discs[ci]._lock = locked; }
    }
  }

  // ── 작은 문맥 메뉴 ─────────────────────────
  function hideSlip() { $('slip').classList.remove('show'); }
  function showSlip(html) { const el = $('slip'); el.innerHTML = html; el.classList.add('show'); }
  function openStationSlip(sid, ci) {
    const st = Engine.getState(); if (!st) return;
    const ln = st.lines.find(function (l) { return l.ci === ci; }); if (!ln) return;
    const idx = ln.st.indexOf(sid); if (idx < 0) return;
    const meta = D.STATIONS.find(function (s) { return s.id === sid; });
    const lc = D.LINE_COLORS[ci];
    showSlip(
      '<div class="slip-title"><span class="slip-dot" style="--c:' + lc.color + '"></span>' + meta.name + '</div>' +
      '<div class="slip-sub">' + lc.name + ' · 이 노선 역 ' + ln.st.length + '개 중 ' + (idx + 1) + '번째</div>' +
      '<div class="slip-actions"><button type="button" class="slip-btn danger" id="slipRemove">이 역 빼기</button><button type="button" class="slip-btn" id="slipClose">닫기</button></div>'
    );
    $('slipRemove').addEventListener('click', function () { Engine.removeStationAt(ci, idx); hideSlip(); });
    $('slipClose').addEventListener('click', hideSlip);
  }
  function openLineSlip(ci) {
    const st = Engine.getState(); if (!st) return;
    const ln = st.lines.find(function (l) { return l.ci === ci; });
    const lc = D.LINE_COLORS[ci];
    if (!ln) { showToast(lc.name + '은 아직 비어 있습니다 · 지도에서 역을 끌어 시작하세요'); return; }
    showSlip(
      '<div class="slip-title"><span class="slip-dot" style="--c:' + lc.color + '"></span>' + lc.name + '</div>' +
      '<div class="slip-sub">역 ' + ln.st.length + '개 · 열차 ' + ln.trains.length + '대' + (ln.loop ? ' · 순환' : '') + '</div>' +
      '<div class="slip-actions"><button type="button" class="slip-btn danger" id="slipDelete">이 노선 지우기</button><button type="button" class="slip-btn" id="slipClose">닫기</button></div>'
    );
    $('slipClose').addEventListener('click', hideSlip);
    $('slipDelete').addEventListener('click', function () { Engine.deleteLine(ci); hideSlip(); });
  }

  // ── 토스트 ────────────────────────────────
  function showToast(msg) {
    const el = $('toast'); if (!el || !msg) return;
    el.textContent = msg; el.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2400);
  }
  function toastHide() { $('toast').classList.remove('show'); }

  // ── 시트 ──────────────────────────────────
  function updateScrim() {
    const any = openSheets.length > 0;
    $('scrim').classList.toggle('show', any);
  }
  function openSheet(el) {
    if (openSheets.indexOf(el) < 0) openSheets.push(el);
    el.classList.add('show'); updateScrim();
  }
  function closeSheet(el) {
    const i = openSheets.indexOf(el); if (i >= 0) openSheets.splice(i, 1);
    el.classList.remove('show'); updateScrim();
  }
  function closeAllSheets() {
    openSheets.slice().forEach(function (el) { el.classList.remove('show'); });
    openSheets.length = 0; updateScrim();
  }
  function closeMenu() {
    closeSheet($('sheetMenu'));
    const st = Engine.getState();
    if (st && !st.over) Engine.setPaused(false);
  }
  function openMenu() {
    const st = Engine.getState(); if (!st) return;
    Engine.setPaused(true); hideSlip();
    $('menuModeSub').textContent = st.mode === 'sandbox' ? '자유 짓기' : '출퇴근 챌린지';
    $('menuSwitch').textContent = st.mode === 'sandbox' ? '출퇴근 챌린지로' : '자유 짓기로';
    $('menuSub').textContent = st.mode === 'sandbox' ? '노선망은 그대로 저장됩니다' : (st.dayAbs + '일차 · 한 주마다 보상이 옵니다');
    openSheet($('sheetMenu'));
  }
  function openConfirm(title, sub, okLabel, fn) {
    confirmAction = fn;
    const s = $('sheetConfirm');
    s.querySelector('.center-title').textContent = title;
    s.querySelector('.center-sub').textContent = sub;
    $('confirmOk').querySelector('span').textContent = okLabel || '초기화';
    openSheet(s);
  }
  // 노선 도감
  function buildCodex() {
    const box = $('codexList'); box.innerHTML = '';
    D.LINE_COLORS.forEach(function (lc) {
      const row = document.createElement('div'); row.className = 'codex-row';
      row.innerHTML = '<div class="codex-disc" style="--c:' + lc.color + '">' + lc.no + '</div>' +
        '<div><div class="codex-name">' + lc.name + '</div><div class="codex-course">' + lc.course + '</div><div class="codex-desc">' + lc.desc + '</div></div>';
      box.appendChild(row);
    });
  }
  // 주간 보상
  function openUpgrade(opts) {
    const st = Engine.getState(); if (!st) return;
    const week = Math.floor((st.dayAbs - 1) / 7) + 1;
    $('upgOverline').textContent = '주간 보상 · ' + week + '주차';
    const grid = $('upgGrid'); grid.innerHTML = '';
    opts.forEach(function (key) {
      const d = DEFS[key]; if (!d) return;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'upg-card'; b.dataset.key = key;
      b.innerHTML = '<svg class="ic"><use href="#' + d.icon + '"/></svg><div class="nm">' + d.name + '</div><div class="ds">' + d.desc + '</div>';
      b.addEventListener('click', function () {
        Audio.unlock(); Audio.sfx.ui();
        closeSheet($('sheetUpgrade'));
        Engine.applyUpgrade(key);
        updatePalette(Engine.getState());
        scheduleSave();
      });
      grid.appendChild(b);
    });
    openSheet($('sheetUpgrade'));
  }
  function openGameOver(info) {
    const prevBest = store.best.score || 0;
    const isBest = info.delivered > prevBest;
    if (isBest) { store.best = { score: info.delivered, days: info.days }; }
    delete store.saves.challenge; saveStore();
    $('overSub').innerHTML = info.station + '에 손님이 넘쳐 운행을 멈췄습니다' + (isBest ? ' <span class="newbest">새 최고 기록</span>' : '');
    $('overScore').textContent = info.delivered.toLocaleString();
    $('overDays').textContent = info.days + '일';
    $('overBest').textContent = Math.max(prevBest, info.delivered).toLocaleString();
    openSheet($('sheetOver'));
  }

  // ── HUD ───────────────────────────────────
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function updateHud(st, force) {
    if (st.delivered !== hudCache.delivered) { $('hudScore').textContent = st.delivered.toLocaleString(); hudCache.delivered = st.delivered; }
    if (st.mode !== hudCache.mode) {
      hudCache.mode = st.mode;
      $('hudDay').classList.toggle('hidden', st.mode !== 'challenge');
      $('hudMode').textContent = st.mode === 'challenge' ? '출퇴근 챌린지' : '자유 짓기';
      $('hudClock').classList.toggle('hidden', st.mode !== 'challenge');
    }
    if (st.mode === 'challenge') {
      const dayStr = st.dayAbs + '일차';
      if (dayStr !== hudCache.day) { $('hudDay').textContent = dayStr; hudCache.day = dayStr; }
      // 06:00 에서 시작해 자정까지 (하루)
      const totalMin = 6 * 60 + Math.min(0.9999, st.dayT) * 18 * 60;
      const hh = Math.floor(totalMin / 60), mm = Math.floor(totalMin % 60);
      const ts = pad2(hh) + ':' + pad2(mm);
      if (ts !== hudCache.time) {
        hudCache.time = ts; $('hudTime').textContent = ts;
        const C = 2 * Math.PI * 15;
        const arc = $('dialArc'); arc.style.strokeDasharray = C + ' ' + C; arc.style.strokeDashoffset = String(C * (1 - Math.min(1, Math.max(0, st.dayT))));
        $('dialH').style.transform = 'rotate(' + ((hh % 12) * 30 + mm * 0.5) + 'deg)';
        $('dialM').style.transform = 'rotate(' + (mm * 6) + 'deg)';
      }
    }
    if (st.speed !== hudCache.speed) {
      hudCache.speed = st.speed;
      $('hudSpeed').textContent = st.speed === 2 ? '2×' : '1×';
      $('hudSpeed').classList.toggle('fast', st.speed === 2);
    }
    const bi = Engine.bridgesInfo();
    if (bi) {
      const txt = bi.cap === Infinity ? '∞' : String(Math.max(0, bi.left));
      if (txt !== hudCache.bridge) { hudCache.bridge = txt; $('hudBridge').textContent = txt; }
      const out = bi.cap !== Infinity && bi.left <= 0;
      if (out !== hudCache.bridgeOut) { hudCache.bridgeOut = out; $('hudBridges').classList.toggle('out', out); }
    }
    updatePalette(st);
  }
  function frame() {
    const st = Engine.getState();
    if (st) {
      updateHud(st);
      if (performance.now() - lastSaveAt > 4000) saveNow();
    }
  }

  // ── 이벤트 연결 ───────────────────────────
  function bind() {
    // 표제
    document.querySelectorAll('#modeToggle button').forEach(function (b) {
      b.addEventListener('click', function () { Audio.unlock(); titleMode = b.dataset.mode; Audio.sfx.ui(); refreshTitle(); });
    });
    $('tStart').addEventListener('click', function () { Audio.unlock(); Audio.sfx.start(); startMode(titleMode, false); });
    $('tReset').addEventListener('click', function () {
      openConfirm('처음부터 시작할까요?', '저장해 둔 ' + (titleMode === 'sandbox' ? '자유 짓기' : '출퇴근 챌린지') + ' 노선망이 사라집니다.', '초기화', function () { startMode(titleMode, true); });
    });
    $('tSound').addEventListener('click', function () { Audio.unlock(); setMuted(!store.muted); });
    $('tCodex').addEventListener('click', function () { Audio.unlock(); Audio.sfx.ui(); openSheet($('sheetCodex')); });
    $('tSettings').addEventListener('click', function () { Audio.unlock(); Audio.sfx.ui(); openSheet($('sheetSettings')); });
    // 테마 · 소리 세그
    document.querySelectorAll('#segTheme button, #segTheme2 button').forEach(function (b) {
      b.addEventListener('click', function () { Audio.unlock(); Audio.sfx.ui(); setTheme(b.dataset.theme); });
    });
    document.querySelectorAll('#segSound button, #segSound2 button').forEach(function (b) {
      b.addEventListener('click', function () { Audio.unlock(); Audio.sfx.ui(); setMuted(b.dataset.sound === 'off'); });
    });
    // 닫기 버튼 · 바깥 클릭
    document.querySelectorAll('.sheet-close').forEach(function (b) {
      b.addEventListener('click', function () { Audio.sfx.ui(); const s = b.closest('.sheet'); closeSheet(s); });
    });
    $('scrim').addEventListener('click', function () {
      const top = openSheets[openSheets.length - 1]; if (!top) return;
      if (top.id === 'sheetUpgrade' || top.id === 'sheetOver') return;
      if (top.id === 'sheetMenu') closeMenu(); else closeSheet(top);
    });
    // 메뉴
    $('hudPause').addEventListener('click', function () { Audio.unlock(); Audio.sfx.ui(); openMenu(); });
    $('menuResume').addEventListener('click', function () { Audio.sfx.ui(); closeMenu(); });
    $('menuSwitch').addEventListener('click', function () {
      const st = Engine.getState(); if (!st) return;
      const target = st.mode === 'sandbox' ? 'challenge' : 'sandbox';
      saveNow(); closeSheet($('sheetMenu')); Engine.setPaused(false);
      const had = !!store.saves[target];
      startMode(target, false);
      showToast(target === 'challenge' ? (had ? '출퇴근 챌린지를 이어갑니다' : '출퇴근 챌린지 — 새로 시작합니다') : (had ? '자유 짓기를 이어갑니다' : '자유 짓기 — 새로 시작합니다'));
    });
    $('menuReset').addEventListener('click', function () {
      const st = Engine.getState(); if (!st) return;
      Audio.sfx.ui();
      openConfirm('처음부터 시작할까요?', (st.mode === 'sandbox' ? '자유 짓기' : '출퇴근 챌린지') + ' 노선망과 운송 기록이 사라집니다.', '초기화', function () {
        const mode = Engine.mode(); closeSheet($('sheetMenu')); Engine.setPaused(false);
        startMode(mode, true); showToast('처음부터 다시 시작합니다');
      });
    });
    $('menuHome').addEventListener('click', function () { Audio.sfx.ui(); closeSheet($('sheetMenu')); Engine.setPaused(false); goTitle(); });
    // 확인
    $('confirmCancel').addEventListener('click', function () { Audio.sfx.ui(); closeSheet($('sheetConfirm')); confirmAction = null; });
    $('confirmOk').addEventListener('click', function () { Audio.sfx.ui(); const fn = confirmAction; confirmAction = null; closeSheet($('sheetConfirm')); if (fn) fn(); });
    // 운행 종료
    $('overRetry').addEventListener('click', function () { Audio.sfx.ui(); closeSheet($('sheetOver')); startMode('challenge', true); showToast('다시 도전합니다'); });
    $('overHome').addEventListener('click', function () { Audio.sfx.ui(); closeSheet($('sheetOver')); goTitle(); });
    // 속도 · 확대
    $('hudSpeed').addEventListener('click', function () { Audio.unlock(); Engine.toggleSpeed(); });
    $('zoomIn').addEventListener('click', function () { Engine.zoomBy(1.28); });
    $('zoomOut').addEventListener('click', function () { Engine.zoomBy(1 / 1.28); });
    $('zoomFit').addEventListener('click', function () { Audio.sfx.ui(); Engine.autoFit(true, true); });
    // 키보드
    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        const top = openSheets[openSheets.length - 1];
        if (top) { if (top.id === 'sheetMenu') closeMenu(); else if (top.id !== 'sheetUpgrade' && top.id !== 'sheetOver') closeSheet(top); }
        else hideSlip();
        return;
      }
      const st = Engine.getState(); if (!st || openSheets.length) return;
      if (e.key === '+' || e.key === '=') Engine.zoomBy(1.25);
      else if (e.key === '-') Engine.zoomBy(1 / 1.25);
      else if (e.key === 'f' || e.key === 'F') Engine.autoFit(true, true);
      else if (e.key === 'p' || e.key === 'P') openMenu();
      else if (e.key === ' ') { e.preventDefault(); Engine.toggleSpeed(); }
    });
    window.addEventListener('pagehide', saveNow);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') saveNow(); });
  }

  // ── 훅 ────────────────────────────────────
  Engine.hooks.frame = frame;
  Engine.hooks.toast = showToast;
  Engine.hooks.onEdit = scheduleSave;
  Engine.hooks.onDirty = scheduleSave;
  Engine.hooks.onActive = function () { const st = Engine.getState(); if (st) updatePalette(st); };
  Engine.hooks.closeSlips = hideSlip;
  Engine.hooks.openStationSlip = openStationSlip;
  Engine.hooks.upgrade = openUpgrade;
  Engine.hooks.gameOver = openGameOver;
  Engine.hooks.flashPalette = function () { const p = $('palette'); p.classList.remove('shake'); void p.offsetWidth; p.classList.add('shake'); };

  // ── 시작 ──────────────────────────────────
  buildCodex();
  applyMuted();
  Engine.init({ theme: store.theme });
  applyTheme();
  refreshTitle();
  bind();
  window.addEventListener('beforeunload', saveNow);
  window.__ready = true;
})();
