/* 《칼리마》 — 두 태양 아래의 순례 · 게임 본체 (상태 · 입력 · 전투 · AI · 퀘스트 · 상점 · 세이브 · UI) */
(function () {
  'use strict';
  const T = window.THREE, KW = window.KW, KC = window.KC, KA = window.KA;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.prototype.slice.call(document.querySelectorAll(s));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const angDiff = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
  const ICON = (id, cls) => '<svg class="ic ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true"><use href="#' + id + '"/></svg>';

  const SAVE_KEY = 'kalima.save.v1';
  const DYES = [
    { id: 'default', name: '본래 빛', price: 0, hex: null, art: '#c98a48', art2: '#8a5628', desc: '순례자의 원래 망토' },
    { id: 'teal', name: '단청', price: 80, hex: 0x2e8f8a, art: '#3aa39c', art2: '#1c6b68', desc: '오아시스 물빛 단청' },
    { id: 'crimson', name: '홍토', price: 80, hex: 0xb23a2a, art: '#c24532', art2: '#84261b', desc: '붉은 흙의 홍토' },
    { id: 'gold', name: '황금', price: 90, hex: 0xd9a441, art: '#e3b24e', art2: '#a67827', desc: '두 태양의 황금' },
    { id: 'obsidian', name: '흑요석', price: 90, hex: 0x2a2420, art: '#3b3430', art2: '#1c1816', desc: '유적의 흑요석' },
  ];
  const SHOP_UPGRADE_BASE = 100, SHOP_UPGRADE_STEP = 60, SHOP_POTION = 60, POTION_MAX = 5;
  const TIME_NAMES = { day: '뜨거운 낮', dusk: '황혼', night: '별밤' };
  const TIME_ICON = { day: 'i-sun', dusk: 'i-dusk', night: 'i-moon' };
  const QUEST = { title: '유적의 봉인', desc: '메마른 땅 세 곳에 잠든 봉인을 조사하고, 봉인을 지키는 파수꾼을 처치해 보세요.', seals: 3, kills: 4, reward: 150 };

  const ZONES = [
    { id: 'camp', r: 34, x: 0, z: 0, kicker: '구역', title: '유목민 전초기지', sub: '오아시스 캠프 · 모닥불과 행상인' },
    { id: 'ruinA', r: 26, x: -54, z: -44, kicker: '유적', title: '고대 유적', sub: '서쪽 봉인 · 잠든 아치' },
    { id: 'ruinB', r: 26, x: 60, z: -32, kicker: '유적', title: '고대 유적', sub: '북동 봉인 · 부서진 신전' },
    { id: 'ruinC', r: 26, x: 14, z: 72, kicker: '유적', title: '고대 유적', sub: '남쪽 봉인 · 침묵의 제단' },
    { id: 'dunes', r: 999, x: 0, z: 0, kicker: '구역', title: '황금 사구', sub: '두 태양의 평원' },
  ];
  function zoneAt(x, z) { for (const zn of ZONES) { if (Math.hypot(x - zn.x, z - zn.z) < zn.r) return zn; } return ZONES[ZONES.length - 1]; }
  function showRegion(zn) { noticeEnqueue({ kind: 'region', zn }); }
  function showRegionNow(zn) {
    const el = $('#region'); if (!el) return;
    el.querySelector('.rg-kicker').textContent = zn.kicker; $('#region-title').textContent = zn.title; $('#region-sub').textContent = zn.sub;
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  }
  // 선택 화면 무대: 캠프에서 멀리 떨어진 트인 사구 (-30, 30) — 천막·기둥이 시야에 절대 들어오지 않는다
  const SELECT_STAGE = { x: -30, z: 30, ry: 0.4, camX: 2.15, camZ: 3.62, camH: 1.52, lookY: 1.02, fov: 46, heroFrac: 0.66 };
  function selectStageY() { return KW.DUNE.h(SELECT_STAGE.x, SELECT_STAGE.z); }
  const ENEMY_DEFS = [
    { kind: 'drone', x: -44, z: -34, home: 'ruinA' }, { kind: 'drone', x: -60, z: -50, home: 'ruinA' }, { kind: 'soldier', x: -50, z: -54, home: 'ruinA' }, { kind: 'soldier', x: -62, z: -38, home: 'ruinA' },
    { kind: 'drone', x: 50, z: -22, home: 'ruinB' }, { kind: 'soldier', x: 67, z: -38, home: 'ruinB' }, { kind: 'drone', x: 64, z: -25, home: 'ruinB' },
    { kind: 'soldier', x: 8, z: 64, home: 'ruinC' }, { kind: 'drone', x: 21, z: 80, home: 'ruinC' }, { kind: 'soldier', x: 22, z: 66, home: 'ruinC' },
    { kind: 'drone', x: -30, z: 22, home: 'field' }, { kind: 'soldier', x: 33, z: 10, home: 'field' },
    { kind: 'elite', x: 14, z: 65.6, home: 'ruinC' },
  ];

  function freshSave() {
    return {
      v: 1, started: false, char: 'karin', lv: 1, xp: 0, solarite: 30, hp: null, potions: 0, upgrade: 0, dye: 'default', dyes: ['default'],
      seals: [false, false, false], kills: 0, questDone: false, steles: [false, false, false], time: 'day', pos: null,
      settings: { ostOn: true, ostVol: 0.75, sfxOn: true, sfxVol: 0.8, sens: 1, shake: true, quality: 'mid' },
      playTime: 0,
    };
  }
  let sv = freshSave();
  function loadSave() {
    try { const raw = localStorage.getItem(SAVE_KEY); if (!raw) return null; const o = JSON.parse(raw); if (!o || o.v !== 1) return null; const base = freshSave(); base.settings = Object.assign(base.settings, o.settings || {}); const m = Object.assign(base, o); m.settings = Object.assign(base.settings, o.settings || {}); if (!Array.isArray(m.seals) || m.seals.length !== 3) m.seals = [false, false, false]; if (!Array.isArray(m.steles) || m.steles.length !== 3) m.steles = [false, false, false]; if (m.hp == null) m.hp = 100; return m; } catch (e) { return null; }
  }
  let saveT = 0, savedT = 0, lastSavedAt = 0;
  function showSaved() {
    const el = $('#saved'); if (!el) return;
    const now = performance.now(); if (now - lastSavedAt < 600) return; lastSavedAt = now;
    el.classList.add('on'); clearTimeout(savedT); savedT = setTimeout(() => el.classList.remove('on'), 1300);
  }
  function saveNow() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(sv)); } catch (e) {} if (G.ready) showSaved(); }
  function saveSoon() { if (saveT) return; saveT = setTimeout(() => { saveT = 0; saveNow(); }, 150); }

  /* ───────── 전역 상태 ───────── */
  const G = {
    screen: 'title', modal: null, ready: false, quality: 'mid',
    hero: null, heroKey: 'karin', atk: 0, maxHp: 100, maxSt: 100, maxEn: 100, hp: 100, st: 100, en: 100, lv: 1, xp: 0,
    pos: new T.Vector3(1.5, 0, 6.5), yaw: Math.PI, vel: new T.Vector3(), phase: 0, moveAmt: 0,
    camYaw: Math.PI, camPitch: 0.44, camDist: 6.6, camShift: 0, camBoom: 6.6, eliteGhost: 1,
    atkSt: null, skSt: null, dodgeSt: null, comboTimer: 0, comboIdx: 0, hurtT: 0, iframeT: 0, deadT: 0,
    hitstop: 0, shake: 0, combatT: 0, time: 'day', t: 0, playTime: 0, lastCamInput: -10,
    enemies: [], projs: [], slashes: [], dmgPool: [], enemiesBuilt: false,
    curInteract: null, interactHold: 0, stepT: 0, windT: 0, ambT: 0, saveTick: 0, toastT: 0, fade: 0,
    keys: {}, joy: { active: false, id: null, ox: 0, oy: 0, dx: 0, dy: 0 }, camDrag: { active: false, id: null, x: 0, y: 0, moved: 0, t: 0, button: 0, downX: 0, downY: 0 },
    orbitA: 0.35, selA: 0, firstPlayHint: false,
    airY: 0, vy: 0, onGround: true, sprint: false, sprintKey: false, joyLen: 0, skDash: null, pointerLocked: false, shiftDownAt: 0, landT: 0, fov: 54,
  };

  let renderer, scene, camera, world, canvas;
  let VW = 1, VH = 1;

  /* ───────── 방위 나침반 ───────── */
  let cpItems = [];
  function initCompass() {
    const box = $('#cp-items'); if (!box) return;
    cpItems = [];
    const add = (cls, html, bearing, ref) => { const el = document.createElement('span'); el.className = 'cp-i ' + cls; el.innerHTML = html || ''; box.appendChild(el); cpItems.push({ el, bearing: bearing || 0, ref: ref || null, kind: cls }); };
    for (const [b, t] of [[0, '북'], [Math.PI / 2, '동'], [Math.PI, '남'], [-Math.PI / 2, '서']]) add('card', t, b);
    for (const [b, t] of [[Math.PI / 4, '북동'], [-Math.PI / 4, '북서'], [Math.PI * 0.75, '남동'], [-Math.PI * 0.75, '남서']]) add('card minor', t, b);
    for (let deg = 15; deg < 360; deg += 15) { if (deg % 45 === 0) continue; add('tick', '', deg * Math.PI / 180); }
    add('mk camp', '', 0, { x: 0, z: 3.2 });
    for (let i = 0; i < 3; i++) add('mk seal', '', 0, { seal: i });
    for (let i = 0; i < 3; i++) add('mk stele', '', 0, { stele: i });
  }
  function updateCompass() {
    if (!cpItems.length || G.screen !== 'play') return;
    const fwdX = -Math.sin(G.camYaw), fwdZ = -Math.cos(G.camYaw);
    const viewB = Math.atan2(fwdX, -fwdZ); // 북 = -Z, 동 = +X
    const HALF = 1.08;
    for (let i = 0; i < cpItems.length; i++) {
      const it = cpItems[i]; let bearing = it.bearing, op = 1;
      if (it.ref) {
        let wx, wz, vis = true;
        if (it.ref.seal != null) { const sl = world.seals[it.ref.seal]; if (sl.active) vis = false; wx = sl.worldX; wz = sl.worldZ; it.el.classList.toggle('done', !!sv.seals[it.ref.seal]); }
        else if (it.ref.stele != null) { const stl = world.steles[it.ref.stele]; wx = stl.x; wz = stl.z; }
        else { wx = it.ref.x; wz = it.ref.z; }
        if (!vis) { it.el.style.opacity = '0'; continue; }
        const dx = wx - G.pos.x, dz = wz - G.pos.z, dist = Math.hypot(dx, dz);
        if (dist < 3.2) { it.el.style.opacity = '0'; continue; }
        bearing = Math.atan2(dx, -dz); op = clamp(1.15 - dist / 150, 0.4, 1);
      }
      const rel = angDiff(bearing, viewB);
      if (Math.abs(rel) > HALF) { it.el.style.opacity = '0'; continue; }
      it.el.style.left = (50 + (rel / HALF) * 50).toFixed(2) + '%';
      it.el.style.opacity = String((op * (1 - Math.pow(Math.abs(rel) / HALF, 4))).toFixed(2));
    }
  }

  /* ───────── 초기화 ───────── */
  const LORE = [
    '태양이 둘이었던 시절, 사구는 강을 품었다.',
    '모래는 모든 발자국을 지우고, 바람은 모든 이름을 부른다.',
    '오아시스의 불은 꺼지지 않는다 — 돌아오는 자가 있는 한.',
    '유적은 잊혀진 것이 아니라, 아직 명령을 기다리는 것이다.',
    '물 한 통과 망토 한 벌이면 사구를 건널 수 있다.',
    '두 태양이 함께 질 때, 진짜 순례가 시작된다.',
  ];
  const IS_TOUCH = (('ontouchstart' in window) || (navigator.maxTouchPoints || 0) > 0);
  function initCore() {
    canvas = $('#gl');
    renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false });
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
    renderer.setClearColor(0x2c6ba6, 1);
    scene = new T.Scene();
    camera = new T.PerspectiveCamera(54, 1, 0.1, 950);
    world = KW.buildWorld(scene);
    sv = loadSave() || freshSave();
    G.time = sv.time || 'day';
    applySettingsToAudio();
    bindUI();
    initCompass();
    initEnemyBars();
    if (!IS_TOUCH) { const pr = $('#prompt'); if (pr) pr.classList.add('show-key'); }
    resize();
    window.addEventListener('resize', resize);
    if (!canvas.__ctxH) {
      canvas.__ctxH = true;
      canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); window.__ctxLost = (window.__ctxLost || 0) + 1; (window.__ctxLog = window.__ctxLog || []).push('lost@' + Math.round(performance.now())); try { if (G.screen === 'play') { sv.pos = { x: G.pos.x, z: G.pos.z, yaw: G.yaw }; sv.hp = Math.max(1, Math.round(G.hp)); sv.time = G.time; localStorage.setItem(SAVE_KEY, JSON.stringify(sv)); sessionStorage.setItem('kalima.resume', '1'); } } catch (err) {} });
      const recover = () => {
        (window.__ctxLog = window.__ctxLog || []).push('restored@' + Math.round(performance.now())); window.__ctxRestored = (window.__ctxRestored || 0) + 1;
        try {
          // r128은 컨텍스트 복구 뒤 텍스처·지오메트리 버퍼를 자동 재업로드하지 않아 검게 남는다 — 전부 다시 올린다
          for (const k in world.tex) { const t = world.tex[k]; if (t && t.isTexture) t.needsUpdate = true; }
          scene.traverse((o) => {
            if (o.isMesh || o.isSprite || o.isPoints) {
              if (o.geometry && o.geometry.dispose) o.geometry.dispose();
              const ms = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
              ms.forEach((m) => { m.needsUpdate = true; if (m.map && m.map.isTexture) m.map.needsUpdate = true; });
            }
          });
          renderer.shadowMap.needsUpdate = true;
          applyQuality(sv.settings.quality || 'mid');
          if (G.screen === 'play') ribbon('화면을 다시 그렸어요', '사구가 잠시 숨을 고른 뒤 돌아왔어요', 'i-eye');
        } catch (err) { window.__ctxErr = String(err && err.stack || err); }
        setTimeout(() => { try { for (const k in world.tex) { const t = world.tex[k]; if (t && t.isTexture) t.needsUpdate = true; } applyQuality(sv.settings.quality || 'mid'); } catch (err) { window.__ctxErr = String(err && err.stack || err); } }, 400);
        // r128은 복구 후 일부 재질이 검게 남는다 — 상태를 저장해 두고 깨끗하게 다시 시작한다
        try { if (sessionStorage.getItem('kalima.resume')) { setTimeout(() => location.reload(), 80); return; } } catch (err) {}
      };
      canvas.addEventListener('webglcontextrestored', recover);
    }
    setHero(sv.char || 'karin');
    setScreen('title', true);
    applyQuality(sv.settings.quality || 'mid');
    refreshTitle();
    requestAnimationFrame(frame);
  }
  /* ───────── 로딩 화면 팁 · 세계관 · 잡담 자동 회전 ───────── */
  const LOAD_TIPS = [
    { k: '팁', t: '공격을 세 번 이어 누르면 캐릭터마다 다른 마무리 일격이 나가요.' },
    { k: '팁', t: '모닥불에서 쉬면 체력이 채워지고 현재 진행이 자동으로 저장돼요.' },
    { k: '팁', t: '우측 화면을 끌면 시점이 돌아가고, PC에선 화면을 클릭하면 마우스로 둘러볼 수 있어요.' },
    { k: '팁', t: '기력이 25 이상 모이면 캐릭터 고유 기술을 쓸 수 있어요.' },
    { k: '팁', t: '하늘로 솟은 빛기둥을 따라가면 아직 깨우지 않은 봉인을 찾을 수 있어요.' },
    { k: '팁', t: '스태미나가 남아 있을 때 Shift를 누르고 있거나 조이스틱을 끝까지 밀면 더 빠르게 달려요.' },
    { k: '팁', t: '회피는 잠깐 무적이에요. 큰 공격이 날아오면 타이밍을 맞춰 흘려 보내세요.' },
    { k: '팁', t: '남쪽 유적의 정예 파수꾼은 아주 강해요. 준비가 됐을 때 도전해요.' },
    { k: '세계관', t: '두 태양 중 하나가 저물어도, 모래 밑의 열기는 밤새 식지 않습니다.' },
    { k: '세계관', t: '행상인은 세상의 끝이 아니라, 봉인이 꺼져 가는 길목마다 좌판을 폅니다.' },
    { k: '세계관', t: '고대 비석 세 기에는 사구의 시작과 끝이 조각되어 있습니다.' },
    { k: '세계관', t: '봉인이 잠들면 유적의 파수꾼도 함께 잠듭니다. 지금은 그들이 깨어 있는 중이지요.' },
    { k: '잡담', t: '사막에 오래 서 있으면 신발에 모래가 들어올 것 같죠. 걱정 마세요, 이건 게임이니까요.' },
    { k: '잡담', t: '파수꾼은 친절하지 않습니다. 대화 대신 태양탄으로 인사하는 편이에요.' },
    { k: '잡담', t: '행상인의 주전자는 늘 비어 있습니다. 물은 사구에서 제일 비싼 물건이니까요.' },
    { k: '잡담', t: '모닥불 옆에 앉아 있으면 가끔, 정말로 쉬고 싶어집니다.' },
  ];
  let tipTimer = 0, tipIdx = -1;
  function showLoadTip(i) {
    const kEl = $('#ld-tip-k'), tEl = $('#ld-tip-t'); if (!kEl || !tEl) return;
    tipIdx = ((i % LOAD_TIPS.length) + LOAD_TIPS.length) % LOAD_TIPS.length;
    const tip = LOAD_TIPS[tipIdx];
    tEl.classList.remove('on');
    setTimeout(() => { const k2 = $('#ld-tip-k'), t2 = $('#ld-tip-t'); if (!k2 || !t2 || !tipTimer) return; k2.textContent = tip.k; t2.textContent = tip.t; t2.classList.add('on'); }, 110);
  }
  function advanceLoadTip() { if (!tipTimer) return; if (KA.sfx) KA.sfx('ui', { p: 0.5 }); showLoadTip(tipIdx + 1); if (tipTimer) { clearInterval(tipTimer); tipTimer = setInterval(() => { showLoadTip(tipIdx + 1); }, 2200); } }
  function startLoadingTips() {
    if (tipTimer) return;
    tipTimer = setInterval(() => { showLoadTip(tipIdx + 1); }, 2200);
    showLoadTip(0);
  }
  function stopLoadingTips() { if (tipTimer) { clearInterval(tipTimer); tipTimer = 0; } }
  async function boot() {
    const fill = $('#ld-fill'), pct = $('#ld-pct'), step = $('#ld-step'), el = $('#loading');
    if (el) el.addEventListener('pointerdown', () => { if (tipTimer) advanceLoadTip(); });
    startLoadingTips();
    G.loading = { p: 4, t: '사구의 지도를 펼치는 중' };
    const setLoad = (p, t) => { G.loading = { p, t: t || (G.loading && G.loading.t) }; if (fill) fill.style.width = p + '%'; if (pct) pct.textContent = Math.round(p) + '%'; if (t && step) step.textContent = t; };
    const nf = (ms) => new Promise((r) => requestAnimationFrame(() => setTimeout(r, ms == null ? 0 : ms)));
    setLoad(8, '사구의 지도를 펼치는 중'); await nf(40); await nf(30);
    setLoad(20, '서체를 불러오는 중');
    try { await Promise.race([Promise.all([document.fonts.load('700 32px "Gowun Batang"'), document.fonts.load('400 15px "IBM Plex Sans KR"'), document.fonts.load('700 20px "Barlow Condensed"')]), new Promise((r) => setTimeout(r, 1100))]); } catch (e) {}
    setLoad(36, '모래와 바람을 빚는 중'); await nf(30);
    initCore();
    setLoad(68, '모닥불을 피우는 중'); await nf(30);
    try { renderer.render(scene, camera); } catch (e) {}
    setLoad(84, '악기를 조율하는 중');
    await Promise.race([new Promise((res) => { const t0 = performance.now(); const chk = () => { let n = 0; try { const rs = KA.state().readyStates; n = Object.values(rs).filter((v) => v >= 2).length; } catch (e) {} if (n >= 4 || performance.now() - t0 > 1500) res(); else setTimeout(chk, 80); }; chk(); }), new Promise((r) => setTimeout(r, 1700))]);
    setLoad(100, '준비 완료'); await nf(60); await new Promise((r) => setTimeout(r, 280));
    stopLoadingTips();
    if (el) { el.classList.add('done'); setTimeout(() => { el.style.display = 'none'; }, 760); }
    G.ready = true; window.__ready = true;
    try { if (sessionStorage.getItem('kalima.resume')) { sessionStorage.removeItem('kalima.resume'); const s2 = loadSave(); if (s2 && s2.started) { setTimeout(() => { try { continueFlow(); } catch (err) {} }, 200); } } } catch (err) {}
  }
  function resize() {
    VW = window.innerWidth; VH = window.innerHeight;
    renderer.setSize(VW, VH, false);
    camera.aspect = VW / VH; camera.updateProjectionMatrix();
    document.body.classList.toggle('portrait', VH > VW);
  }

  function applySettingsToAudio() {
    const s = sv.settings;
    KA.setSettings({ ostOn: s.ostOn, ostVol: s.ostVol, sfxOn: s.sfxOn, sfxVol: s.sfxVol });
  }
  function applyQuality(q) {
    // 레티나·모바일 고해상도: 보통/높음은 픽셀 비율 2까지 실제 해상도로 그린다 (낮음만 1.0)
    const Q = { low: { pr: 1.0, shadow: false, size: 256 }, mid: { pr: 2, shadow: true, size: 1024 }, high: { pr: 2, shadow: true, size: 2048 } }[q] || { pr: 2, shadow: true, size: 1024 };
    G.quality = q; sv.settings.quality = q;
    const pr = Math.min(window.devicePixelRatio || 1, Q.pr);
    renderer.setPixelRatio(pr);
    renderer.shadowMap.enabled = !!Q.shadow;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    world.lights.sun.castShadow = !!Q.shadow;
    const smap = world.lights.sun.shadow;
    if (smap.mapSize.x !== Q.size) { smap.mapSize.set(Q.size, Q.size); if (smap.map) { smap.map.dispose(); smap.map = null; } }
    scene.traverse((o) => { if (o.isMesh && o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach((m) => { m.needsUpdate = true; }); } });
    resize();
  }

  /* ───────── 주인공 ───────── */
  function disposeObj(root) {
    if (!root) return;
    root.traverse((o) => {
      if (o.geometry && o.geometry.dispose) o.geometry.dispose();
      const ms = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
      ms.forEach((m) => { if (m && m.dispose) m.dispose(); }); // 공유 텍스처(world.tex)는 건드리지 않는다
    });
  }
  function setHero(kind) {
    if (G.hero) { scene.remove(G.hero.g); disposeObj(G.hero.g); G.hero = null; }
    G.heroKey = kind; G.hero = KC.buildHero(kind);
    G.hero.g.visible = true;
    scene.add(G.hero.g);
    // 화면별 무대 위치 (선택 화면에서 캐릭터를 바꿔도 같은 사구 위에 서도록)
    if (G.screen === 'select') { G.hero.g.position.set(SELECT_STAGE.x, selectStageY(), SELECT_STAGE.z); G.hero.g.rotation.y = SELECT_STAGE.ry; }
    else if (G.screen === 'title') { G.hero.g.position.set(3.7, KW.DUNE.h(3.7, 5.5), 5.5); G.hero.g.rotation.y = -2.2; }
    else if (G.screen === 'play') { G.hero.g.position.copy(G.pos); G.hero.g.rotation.y = G.yaw; }
    applyDye();
    refreshHeroDerived();
  }
  function applyDye() {
    const d = DYES.find((x) => x.id === sv.dye) || DYES[0];
    const base = G.hero.def.cloak;
    G.hero.setCloakColor(d.hex == null ? base : d.hex);
  }
  function refreshHeroDerived() {
    const def = G.hero.def;
    G.lv = sv.lv;
    G.maxHp = Math.round(def.hp + (sv.lv - 1) * 10);
    G.atk = def.atk + (sv.lv - 1) * 1.5 + sv.upgrade * 3;
    G.maxSt = 100; G.maxEn = 100;
    if (G.screen !== 'play') { G.hp = G.maxHp; G.st = G.maxSt; G.en = G.maxEn; }
  }
  function xpNeed(lv) { return 70 + (lv - 1) * 55; }

  /* ───────── 화면 전환 ───────── */
  function setScreen(name, instant) {
    if (name !== 'play' && document.pointerLockElement) { try { document.exitPointerLock(); } catch (err) {} }
    G.screen = name;
    document.body.dataset.screen = name;
    G.atkSt = null; G.skSt = null; G.dodgeSt = null; G.hurtT = 0;
    hideAllModals();
    if (name === 'title') {
      world.setTime('dusk', true);
      G.hero.g.position.set(3.7, KW.DUNE.h(3.7, 5.5), 5.5); G.hero.g.rotation.y = -2.2;
      G.orbitA = 1.37;
      KA.setPool('dunes');
      clearEnemies();
    } else if (name === 'select') {
      world.setTime('day', true);
      G.hero.g.position.set(SELECT_STAGE.x, selectStageY(), SELECT_STAGE.z); G.hero.g.rotation.y = SELECT_STAGE.ry;
      G.selA = 0.4;
      KA.setPool('ruins');
      clearEnemies();
      refreshSelect();
    } else if (name === 'play') {
      world.setTime(G.time, true);
      applyWorldState();
      buildEnemies();
      const sp = sv.pos && isFinite(sv.pos.x) ? sv.pos : { x: 1.0, z: 11.6 };
      G.pos.set(sp.x, KW.DUNE.h(sp.x, sp.z), sp.z); G.yaw = sv.pos && isFinite(sv.pos.yaw) ? sv.pos.yaw : Math.atan2(0.5 - 1.0, 3.2 - 11.6);
      G.hp = clamp(sv.hp == null ? G.maxHp : sv.hp, 1, G.maxHp); G.st = G.maxSt; G.en = G.maxEn;
      G.camYaw = G.yaw + Math.PI; G.camPitch = 0.42; G.camDist = 6.6; G.camBoom = 6.6;
      G.deadT = 0; G.deadShown = false; G.combatT = 0; G.iframeT = 1.2; G.vel.set(0, 0, 0);
      G.airY = 0; G.vy = 0; G.onGround = true; G.sprint = false; G.skDash = null; G.landT = 0; G.fov = 54;
      $('#death').classList.remove('on');
      G.zone = zoneAt(G.pos.x, G.pos.z); G.zoneT = 1.9; G.zoneShownAt = -99;
      KA.setPool('dunes');
      updateHud();
    }
  }
  function applyWorldState() {
    for (let i = 0; i < 3; i++) { const s = world.seals[i]; s.active = !!sv.seals[i]; }
    world.setTime(G.time, true);
  }

  /* ───────── 적 ───────── */
  const HOME_R = 13;
  function clearEnemies() {
    G.enemies.forEach((e) => { scene.remove(e.obj.g); disposeObj(e.obj.g); });
    G.enemies = [];
    G.projs.forEach((p) => scene.remove(p.sp)); G.projs = [];
    G.slashes.forEach((s) => scene.remove(s.mesh)); G.slashes = [];
  }
  function buildEnemies() {
    clearEnemies();
    const defs = ENEMY_DEFS;
    for (let i = 0; i < defs.length; i++) {
      const d = defs[i];
      const obj = d.kind === 'drone' ? KC.buildDrone() : (d.kind === 'elite' ? KC.buildElite() : KC.buildSoldier());
      const y = KW.DUNE.h(d.x, d.z);
      obj.g.position.set(d.x, y, d.z);
      scene.add(obj.g);
      const maxHp = d.kind === 'drone' ? 52 : (d.kind === 'elite' ? 640 : 86);
      const radius = d.kind === 'elite' ? 1.65 : 0.85;
      const e = { id: i, kind: d.kind, x: d.x, z: d.z, y, hx: d.x, hz: d.z, yaw: d.kind === 'elite' ? Math.PI : Math.random() * 6.28, hp: maxHp, maxHp, ghost: maxHp, radius,
        state: 'idle', t: 0, cool: Math.random() * 1.5, dead: false, respawn: 0, obj, phase: Math.random() * 6, move: 0, flash: 0, kb: new T.Vector3(), wind: 0, hitT: 0,
        barH: (obj.height || 2) + 0.4, baseScale: d.kind === 'elite' ? 2.1 : 1 };
      G.enemies.push(e);
    }
    G.enemiesBuilt = true;
  }
  function enemyShowBar(e) { return e.hp < e.maxHp && !e.dead; }

  function updateEnemies(dt) {
    const p = G.pos;
    for (let i = 0; i < G.enemies.length; i++) {
      const e = G.enemies[i], o = e.obj;
      // 부활
      if (e.dead) {
        e.respawn -= dt;
        if (e.respawn <= 0) { e.dead = false; e.hp = e.maxHp; e.ghost = e.maxHp; e.x = e.hx; e.z = e.hz; e.state = 'idle'; e.cool = 1.5; o.g.visible = true; o.g.scale.setScalar(e.baseScale || 1); o.g.rotation.set(0, 0, 0); e.obj.g.position.set(e.x, KW.DUNE.h(e.x, e.z), e.z); if (e.kind === 'elite') G.eliteGhost = 1; }
        continue;
      }
      const dx = p.x - e.x, dz = p.z - e.z, dist = Math.hypot(dx, dz);
      const tx = dx / (dist || 1), tz = dz / (dist || 1);
      let wantMove = 0, dirx = 0, dirz = 0;
      const aggroR = e.home === 'field' ? 12 : (e.kind === 'elite' ? 18 : 15);
      if (G.screen === 'play' && G.deadT <= 0 && dist < aggroR) { if (e.state === 'idle') e.state = 'chase'; if (e.home !== 'field') G.combatT = Math.max(G.combatT, 1.2); }
      if (e.state !== 'idle' && dist > 30) { e.state = 'return'; }
      if (e.state === 'chase' || e.state === 'return' || e.state === 'wind') {
        // 이동
        if (e.state === 'return') {
          const hx = e.hx - e.x, hz = e.hz - e.z, hd = Math.hypot(hx, hz);
          if (hd < 1.2) { e.state = 'idle'; e.hp = e.maxHp; } else { dirx = hx / hd; dirz = hz / hd; wantMove = 1; }
        } else if (e.kind === 'drone') {
          // 드론은 6~9 거리 유지
          if (dist > 8.5) { dirx = tx; dirz = tz; wantMove = 1; }
          else if (dist < 4.2) { dirx = -tx; dirz = -tz; wantMove = 0.8; }
          if (e.state === 'chase' && e.cool <= 0 && dist < 14) { e.state = 'wind'; e.t = 0; }
        } else if (e.kind === 'elite') {
          if (dist > 4.1) { dirx = tx; dirz = tz; wantMove = 1; }
          if (e.state === 'chase' && e.cool <= 0 && dist < 6.3) { e.state = 'wind'; e.t = 0; }
        } else {
          if (dist > 2.25) { dirx = tx; dirz = tz; wantMove = 1; }
          if (e.state === 'chase' && e.cool <= 0 && dist < 3.3) { e.state = 'wind'; e.t = 0; }
        }
      }
      if (e.state === 'wind') {
        const windDur = e.kind === 'drone' ? 0.72 : (e.kind === 'elite' ? 0.9 : 0.55);
        e.t += dt; e.wind = clamp(e.t / windDur, 0, 1);
        e.yaw += angDiff(Math.atan2(tx, tz), e.yaw) * Math.min(1, dt * 6);
        if (e.t >= windDur) { enemyStrike(e, dist, tx, tz); e.state = 'chase'; e.cool = e.kind === 'drone' ? 2.3 : (e.kind === 'elite' ? 2.4 : 1.5); e.wind = 0; }
      } else {
        e.wind = Math.max(0, e.wind - dt * 4);
        e.cool -= dt;
        if (wantMove > 0) {
          const sp = e.kind === 'drone' ? 3.1 : (e.kind === 'elite' ? 2.7 : 3.5);
          e.x += dirx * sp * wantMove * dt; e.z += dirz * sp * wantMove * dt;
          e.yaw += angDiff(Math.atan2(dirx, dirz), e.yaw) * Math.min(1, dt * 5);
          e.move = lerp(e.move, wantMove, Math.min(1, dt * 8));
        } else e.move = lerp(e.move, 0, Math.min(1, dt * 8));
        if (e.state === 'chase' && dist > 26) e.state = 'return';
        if (e.state === 'idle' && dist < 12) { e.yaw += angDiff(Math.atan2(tx, tz), e.yaw) * Math.min(1, dt * 2.5); }
      }
      // 넉백 감쇠
      if (e.kb.lengthSq() > 0.001) { e.x += e.kb.x * dt; e.z += e.kb.z * dt; e.kb.multiplyScalar(Math.max(0, 1 - dt * 7)); }
      // 충돌(플레이어·적)로 밀려나지 않게 최소 거리
      const minD = e.kind === 'elite' ? 2.5 : 1.3;
      if (dist < minD && !e.dead && G.deadT <= 0) { e.x -= tx * (minD - dist) * 0.5; e.z -= tz * (minD - dist) * 0.5; }
      if (e.ghost < e.hp) e.ghost = e.hp; else if (e.ghost > e.hp) e.ghost = Math.max(e.hp, e.ghost - e.maxHp * 0.28 * dt);
      // 월드 경계
      const rr = Math.hypot(e.x, e.z); if (rr > KW.WORLD_R - 4) { e.x *= (KW.WORLD_R - 4) / rr; e.z *= (KW.WORLD_R - 4) / rr; }
      // 지형 밀착
      const gy = KW.DUNE.h(e.x, e.z);
      e.y = gy; o.g.position.set(e.x, gy, e.z); o.g.rotation.y = e.yaw;
      o.g.visible = G.screen === 'play' && dist < 95 && !e.dead;
      e.flash = Math.max(0, e.flash - dt * 4);
      e.hitT = Math.max(0, e.hitT - dt);
      e.phase = (e.phase || 0) + dt * (2.2 + e.move * 4.2) * (e.move > 0.05 ? 1 : 0.0);
      o.animate(dt, G.t + e.id * 1.3, { move: e.move, phase: e.phase, wind: e.wind, flash: e.flash });
    }
  }
  function enemyStrike(e, dist, tx, tz) {
    if (e.kind === 'drone') {
      // 에너지탄 발사
      spawnProjectile({ x: e.x + tx * 0.6, y: KW.DUNE.h(e.x, e.z) + 1.5, z: e.z + tz * 0.6, vx: tx * 10.5, vy: 0, vz: tz * 10.5, life: 2.2, dmg: 10, from: 'enemy', color: 0xff8a3a, size: 1.0 });
      KA.sfx('enemyShoot', { p: 0.8 });
    } else if (e.kind === 'elite') {
      // 정예의 큰 내려베기 (사거리 6.4, 넓은 부채꼴)
      if (dist < 6.5) {
        KA.sfx('heavySwing', { p: 0.95 }); KA.sfx('heavy', { p: 0.7 });
        const ey = KW.DUNE.h(e.x, e.z);
        addSlash(e.x, ey + 0.2, e.z, e.yaw, 2.3, 5.8, 0xff6a3a, 0.34, 2.3);
        if (G.deadT <= 0 && G.iframeT <= 0 && Math.abs(angDiff(Math.atan2(tx, tz), e.yaw + Math.PI)) < 1.45) damagePlayer(25, e.x, e.z);
        G.shake = Math.max(G.shake, 0.5);
      } else { KA.sfx('heavySwing', { p: 0.5 }); }
      e.x += tx * 1.1; e.z += tz * 1.1;
    } else {
      // 근접 일격 (사거리 3.2, 부채꼴)
      if (dist < 3.3) {
        KA.sfx('heavySwing', { p: 0.7 });
        addSlash(e.x, KW.DUNE.h(e.x, e.z), e.z, e.yaw, 1.6, 2.9, 0xff7a3a, 0.26);
        if (G.deadT <= 0 && G.iframeT <= 0 && Math.abs(angDiff(Math.atan2(tx, tz), e.yaw + Math.PI)) < 1.2) {
          damagePlayer(16, e.x, e.z);
        }
      } else { KA.sfx('heavySwing', { p: 0.45 }); }
      // 전방 돌진
      e.x += tx * 0.6; e.z += tz * 0.6;
    }
  }

  /* ───────── 데미지 · 피해 ───────── */
  function damagePlayer(dmg, fx, fz) {
    if (G.deadT > 0 || G.iframeT > 0 || G.screen !== 'play') return;
    const def = G.hero.def;
    const real = Math.max(1, Math.round(dmg * def.dmgTake));
    G.hp -= real; G.iframeT = 0.7; G.hurtT = 0.35; G.shake = Math.max(G.shake, 0.5);
    KA.sfx('hurt', { p: 0.8 });
    const px = G.pos.x, pz = G.pos.z; const dx = px - fx, dz = pz - fz, d = Math.hypot(dx, dz) || 1;
    G.vel.x += (dx / d) * 5.5; G.vel.z += (dz / d) * 5.5;
    addDmgNum(px, KW.DUNE.h(px, pz) + 1.9, pz, '-' + real, 'hurt');
    updateHud();
    if (G.hp <= 0) { G.hp = 0; playerDown(); }
  }
  function playerDown() {
    G.deadT = 999; G.deadShown = false; G.atkSt = null; G.skSt = null; G.dodgeSt = null; G.vel.set(0, 0, 0);
    KA.sfx('seal', { p: 0.55 });
    setTimeout(() => { if (G.deadT > 0 && G.screen === 'play') { const d = $('#death'); if (d) d.classList.add('on'); G.deadShown = true; } }, 480);
  }
  function reviveAtCamp() {
    if (G.deadT <= 0 || G.screen !== 'play') return;
    // 잃는 것은 일부뿐 — 솔라라이트 15%, 현재 경험치 15% (레벨은 그대로)
    const lostSol = Math.floor(sv.solarite * 0.15), lostXp = Math.floor(sv.xp * 0.15);
    sv.solarite -= lostSol; sv.xp -= lostXp;
    G.pos.set(1.0, KW.DUNE.h(1.0, 5.6), 5.6); G.yaw = Math.atan2(0.5 - 1.0, 3.2 - 5.6); G.camYaw = G.yaw + Math.PI; G.camPitch = 0.42;
    G.hp = G.maxHp; G.st = G.maxSt; G.en = G.maxEn; G.iframeT = 2.2; G.deadT = 0; G.deadShown = false; G.combatT = 0; G.airY = 0; G.vy = 0; G.onGround = true; G.skDash = null;
    G.enemies.forEach((e) => { if (!e.dead) { e.x = e.hx; e.z = e.hz; e.state = 'idle'; e.hp = e.maxHp; e.kb.set(0, 0, 0); } });
    $('#death').classList.remove('on');
    sv.pos = { x: G.pos.x, z: G.pos.z, yaw: G.yaw }; sv.hp = G.hp; saveNow(); updateHud();
    ribbon('모닥불에서 깨어났어요', (lostSol || lostXp) ? ('솔라라이트 -' + lostSol + ' · 경험치 -' + lostXp) : '여정은 이어져요', 'i-flame');
    KA.sfx('quest', { p: 0.6 });
  }
  function quickTravelCamp() {
    G.pos.set(1.0, KW.DUNE.h(1.0, 5.6), 5.6); G.yaw = Math.atan2(0.5 - 1.0, 3.2 - 5.6); G.camYaw = G.yaw + Math.PI; G.camPitch = 0.42; G.vel.set(0, 0, 0);
    G.enemies.forEach((e) => { if (!e.dead && e.home !== 'field') { e.x = e.hx; e.z = e.hz; e.state = 'idle'; } });
    G.combatT = 0; G.iframeT = 1.5; G.airY = 0; G.vy = 0; G.onGround = true; G.skDash = null;
    sv.pos = { x: G.pos.x, z: G.pos.z, yaw: G.yaw }; saveNow(); updateHud();
    ribbon('모닥불로 귀환', '오아시스 전초기지 · 불이 너를 반겨요', 'i-flame');
  }
  function hurtEnemy(e, dmg, dirx, dirz, kb, big) {
    if (e.dead) return;
    e.hp -= dmg; e.flash = 1; e.hitT = 0.3;
    e.kb.x += dirx * kb; e.kb.z += dirz * kb;
    if (e.state === 'idle') e.state = 'chase';
    if (e.home !== 'field') G.combatT = Math.max(G.combatT, 2.2);
    const y = e.y + (e.obj.hitY || (e.kind === 'drone' ? 1.5 : 1.4));
    addDmgNum(e.x, y, e.z, String(Math.round(dmg)), big ? 'crit' : 'hit');
    for (let i = 0; i < 8; i++) { const a = Math.random() * 6.28, sp = 2 + Math.random() * 4; world.fx.emit({ x: e.x, y, z: e.z, vx: Math.cos(a) * sp, vy: 1 + Math.random() * 3, vz: Math.sin(a) * sp, life: 0.4 + Math.random() * 0.3, size: 0.28, size1: 0.05, color: 0xffc060, op: 0.9, grav: 9 }); }
    if (e.hp <= 0) killEnemy(e);
  }
  function killEnemy(e) {
    e.dead = true; e.state = 'dead'; e.respawn = e.kind === 'elite' ? 150 : 42 + Math.random() * 10; e.hp = 0;
    e.obj.g.visible = false;
    const y = e.y + (e.obj.hitY || (e.kind === 'drone' ? 1.5 : 1.2));
    for (let i = 0; i < 22; i++) { const a = Math.random() * 6.28, sp = 3 + Math.random() * 7; world.fx.emit({ x: e.x, y, z: e.z, vx: Math.cos(a) * sp, vy: 2 + Math.random() * 5, vz: Math.sin(a) * sp, life: 0.6 + Math.random() * 0.5, size: 0.5, size1: 0.08, color: i % 3 ? 0xff9a3a : 0xffe0a0, op: 1, grav: 10 }); }
    world.fx.emit({ x: e.x, y, z: e.z, life: 0.35, size: 4.5, size1: 1.0, color: 0xffb050, op: 0.9 });
    KA.sfx('enemyDie', { p: 0.85 }); G.shake = Math.max(G.shake, 0.55);
    const gain = e.kind === 'drone' ? 26 : (e.kind === 'elite' ? 200 : 40), sol = e.kind === 'drone' ? 3 + Math.floor(Math.random() * 3) : (e.kind === 'elite' ? 45 : 5 + Math.floor(Math.random() * 3));
    addXp(gain);
    sv.solarite += sol; KA.sfx('coin', { p: 0.7 });
    if (e.kind === 'elite') { banner('유적의 거병을 쓰러뜨렸어요', '남쪽 봉인을 지키던 정예 파수꾼 · +' + sol + ' 솔라라이트'); toast('+' + sol + ' 솔라라이트 · 경험치 +' + gain); }
    else toast('+' + sol + ' 솔라라이트 · 경험치 +' + gain);
    if (!sv.questDone) {
      sv.kills = Math.min(999, sv.kills + 1);
      if (sv.kills >= QUEST.kills && sv.seals.every(Boolean)) completeQuest();
    }
    checkQuest();
    saveSoon(); updateHud();
  }
  function addXp(n) {
    sv.xp += n;
    while (sv.xp >= xpNeed(sv.lv)) { sv.xp -= xpNeed(sv.lv); sv.lv++; refreshHeroDerived(); G.hp = G.maxHp; G.en = G.maxEn; G.st = G.maxSt; banner('LV ' + sv.lv, '순례자의 힘이 한층 깊어졌어요 — 최대 체력과 공격력이 올랐어요'); ribbon('레벨 ' + sv.lv, '최대 체력 · 공격력 상승 · 체력이 가득 찼어요', 'i-flare'); KA.sfx('levelup', { p: 0.85 }); for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28; world.fx.emit({ x: G.pos.x, y: G.pos.y + 0.2, z: G.pos.z, vx: Math.cos(a) * 2.5, vy: 2 + Math.random() * 4, vz: Math.sin(a) * 2.5, life: 1.0 + Math.random() * 0.5, size: 0.5, size1: 0.05, color: 0xffe08a, op: 0.95, grav: -1.5 }); } }
    updateHud();
  }
  function checkQuest() {
    if (sv.questDone) return;
    if (sv.kills >= QUEST.kills && sv.seals.every(Boolean)) completeQuest();
  }
  function completeQuest() {
    if (sv.questDone) return;
    sv.questDone = true; sv.solarite += QUEST.reward;
    banner('유적의 봉인 — 완수', '세 봉인이 잠에서 깨어났어요 · 보상 ' + QUEST.reward + ' 솔라라이트');
    ribbon('의뢰 완수 — 유적의 봉인', '보상 ' + QUEST.reward + ' 솔라라이트', 'i-scroll');
    KA.sfx('quest', { p: 0.9 }); saveNow(); updateHud();
  }

  /* ───────── 투사체 · 참격 이펙트 ───────── */
  function spawnProjectile(o) {
    const mat = new T.SpriteMaterial({ map: KW.tex.glow, color: o.color || 0xffd27a, transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false });
    const sp = new T.Sprite(mat); sp.position.set(o.x, o.y, o.z); sp.scale.set(o.size || 1, o.size || 1, 1); scene.add(sp);
    G.projs.push({ x: o.x, y: o.y, z: o.z, vx: o.vx, vy: o.vy || 0, vz: o.vz, life: o.life || 2, max: o.life || 2, dmg: o.dmg, from: o.from, radius: o.radius || 0.7, pierce: !!o.pierce, hitSet: {}, color: o.color || 0xffd27a, sp, size: o.size || 1, arc: o.arc || 0, homing: !!o.homing });
  }
  function addSlash(x, y, z, yaw, inner, outer, color, dur, arc) {
    arc = arc || 1.9;
    const geo = new T.RingGeometry(inner, outer, 18, 1, 0, arc);
    const mat = new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false });
    const mesh = new T.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2; mesh.rotation.z = -yaw - arc / 2;
    mesh.position.set(x, y, z);
    scene.add(mesh);
    G.slashes.push({ mesh, t: 0, dur: dur || 0.22, outer });
  }
  function updateProjectiles(dt) {
    for (let i = G.projs.length - 1; i >= 0; i--) {
      const p = G.projs[i]; p.life -= dt;
      if (p.from === 'player' && p.homing) {
        let best = null, bd = 1e9;
        for (const e of G.enemies) { if (e.dead) continue; const d = Math.hypot(e.x - p.x, e.z - p.z); if (d < bd && d < 22) { bd = d; best = e; } }
        if (best) {
          const ty = best.y + (best.obj.hitY || 1.2), tx = best.x - p.x, tz2 = best.z - p.z, ty2 = ty - p.y;
          const spd0 = Math.hypot(p.vx, p.vy, p.vz) || 1; const cur = Math.atan2(p.vx, p.vz), want = Math.atan2(tx, tz2);
          let da = want - cur; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
          const na = cur + clamp(da, -5.4 * dt, 5.4 * dt);
          const spd1 = Math.min(19, spd0 + 26 * dt);
          p.vx = Math.sin(na) * spd1; p.vz = Math.cos(na) * spd1; p.vy += clamp(ty2, -3, 3) * dt * 2.4;
        } else p.vy += (1.6 - p.y) * dt * 0.8;
        if (Math.random() < dt * 40) world.fx.emit({ x: p.x, y: p.y, z: p.z, vx: (Math.random() - 0.5) * 0.8, vy: 0.2, vz: (Math.random() - 0.5) * 0.8, life: 0.32, size: 0.55, size1: 0.05, color: 0xffd884, op: 0.85 });
      }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const k = clamp(p.life / p.max, 0, 1);
      p.sp.position.set(p.x, p.y, p.z);
      p.sp.material.opacity = Math.min(1, k * 2.2);
      if (p.life <= 0) { scene.remove(p.sp); p.sp.material.dispose(); G.projs.splice(i, 1); continue; }
      if (p.from === 'player') {
        for (const e of G.enemies) {
          if (e.dead) continue; if (p.hitSet[e.id]) continue;
          const dy = (e.y + (e.obj.hitY || (e.kind === 'drone' ? 1.5 : 1.2))) - p.y;
          if (Math.hypot(e.x - p.x, e.z - p.z) < p.radius + e.radius && Math.abs(dy) < 2.6) {
            p.hitSet[e.id] = true;
            const d = Math.hypot(p.vx, p.vz) || 1;
            hurtEnemy(e, p.dmg * (0.85 + Math.random() * 0.3), p.vx / d, p.vz / d, 1.4, Math.random() < 0.25);
            G.shake = Math.max(G.shake, 0.22);
            if (!p.pierce) { scene.remove(p.sp); p.sp.material.dispose(); G.projs.splice(i, 1); break; }
          }
        }
      } else {
        if (G.deadT <= 0 && Math.hypot(G.pos.x - p.x, G.pos.z - p.z) < 0.95 && Math.abs((G.pos.y + 1.0) - p.y) < 1.6) {
          damagePlayer(p.dmg, p.x, p.z);
          scene.remove(p.sp); p.sp.material.dispose(); G.projs.splice(i, 1); continue;
        }
      }
    }
    for (let i = G.slashes.length - 1; i >= 0; i--) {
      const s = G.slashes[i]; s.t += dt; const k = s.t / s.dur;
      s.mesh.material.opacity = Math.max(0, 0.9 * (1 - k)); s.mesh.scale.setScalar(1 + k * 0.25);
      if (k >= 1) { scene.remove(s.mesh); s.mesh.geometry.dispose(); s.mesh.material.dispose(); G.slashes.splice(i, 1); }
    }
  }

  /* ───────── 플레이어 행동 ───────── */
  function canAct() { return G.screen === 'play' && !G.modal && G.deadT <= 0; }
  function startAttack(combo) {
    const def = G.hero.def;
    const dur = def.style === 'great' ? 0.56 : (def.style === 'spear' ? 0.46 : (def.style === 'dual' ? 0.34 : 0.42));
    G.atkSt = { t: 0, dur, combo: combo % 3, hit: false, queue: false, sfxDone: false };
    G.comboIdx = combo % 3; G.comboTimer = 0.95;
  }
  function pressAttack() {
    if (!canAct()) return;
    if (G.skSt || G.dodgeSt) return;
    if (G.atkSt) { if (G.atkSt.t / G.atkSt.dur > 0.32) G.atkSt.queue = true; return; }
    startAttack(G.comboTimer > 0 ? G.comboIdx : 0);
  }
  function doAttackHit(combo) {
    const def = G.hero.def, style = def.style;
    const range = def.range, arc = def.arc;
    const fx = Math.sin(G.yaw), fz = Math.cos(G.yaw);
    const mult = def.combo[combo];
    let hitAny = false;
    const dmgBase = G.atk * mult;
    for (const e of G.enemies) {
      if (e.dead) continue;
      const dx = e.x - G.pos.x, dz = e.z - G.pos.z, d = Math.hypot(dx, dz);
      const useRange = range + e.radius;
      if (d > useRange) continue;
      const dot = (dx * fx + dz * fz) / (d || 1);
      const ang = Math.acos(clamp(dot, -1, 1));
      if (ang > arc / 2 && d > 1.2) continue;
      const crit = Math.random() < def.crit;
      const dmg = dmgBase * (0.92 + Math.random() * 0.16) * (crit ? 1.65 : 1) * (combo === 2 ? 1.0 : 1.0);
      hurtEnemy(e, dmg, dx / (d || 1), dz / (d || 1), style === 'great' ? 2.6 : (style === 'spear' ? 2.2 : 1.5), crit || combo === 2);
      hitAny = true;
      const hy = KW.DUNE.h(e.x, e.z) + (e.obj.hitY || (e.kind === 'drone' ? 1.5 : 1.3));
      for (let i = 0; i < 6; i++) { const a = Math.random() * 6.28, sp = 1.5 + Math.random() * 3.5; world.fx.emit({ x: e.x, y: hy, z: e.z, vx: Math.cos(a) * sp, vy: 1 + Math.random() * 2, vz: Math.sin(a) * sp, life: 0.35, size: 0.4, size1: 0.04, color: 0xfff0c8, op: 0.95, grav: 5 }); }
    }
    // 참격 아크 + 소리
    const col = G.heroKey === 'karin' ? 0xd8f0ff : G.heroKey === 'tarek' ? 0xffb07a : G.heroKey === 'sera' ? 0x9ff2ea : 0xffe0a0;
    const y0 = KW.DUNE.h(G.pos.x, G.pos.z) + 1.12;
    if (style === 'spear') {
      for (let i = 0; i < 5; i++) world.fx.emit({ x: G.pos.x + fx * (0.9 + i * 0.55), y: y0, z: G.pos.z + fz * (0.9 + i * 0.55), vx: fx * 2, vy: 0, vz: fz * 2, life: 0.24, size: 0.55, size1: 0.1, color: col, op: 0.9 });
    } else if (style === 'great' && combo === 2) {
      addSlash(G.pos.x + fx * 0.6, y0 - 0.1, G.pos.z + fz * 0.6, G.yaw, 0.9, range + 0.3, col, 0.28, 1.5);
    } else {
      addSlash(G.pos.x + fx * 0.35, y0, G.pos.z + fz * 0.35, G.yaw + (combo === 1 ? 0.15 : 0) * (style === 'dual' ? 1 : 0), range * 0.25, range + 0.25, col, style === 'great' ? 0.3 : 0.22, Math.min(2.7, arc * 0.95));
    }
    KA.sfx(style === 'great' ? 'heavySwing' : 'slash', { p: 0.85 });
    if (hitAny) {
      G.hitstop = 0.05; G.shake = Math.max(G.shake, style === 'great' || combo === 2 ? 0.55 : 0.35);
      KA.sfx(style === 'great' || combo === 2 ? 'heavy' : 'hit', { p: 0.9 });
    } else {
      const px = G.pos.x + fx * 1.6, pz = G.pos.z + fz * 1.6;
      for (let i = 0; i < 4; i++) world.fx.emit({ x: px + (Math.random() - 0.5) * 0.6, y: KW.DUNE.h(px, pz) + 0.1, z: pz + (Math.random() - 0.5) * 0.6, vx: (Math.random() - 0.5) * 2, vy: 0.5 + Math.random(), vz: (Math.random() - 0.5) * 2, life: 0.4, size: 0.45, size1: 0.9, color: 0xe8c890, op: 0.4, add: false, map: KW.tex.soft, grav: 2 });
    }
  }
  function pressSkill() {
    if (!canAct()) return;
    if (G.atkSt || G.skSt || G.dodgeSt) return;
    if (G.en < 25) { toast('기력이 모자라요'); KA.sfx('ui', { p: 0.5 }); return; }
    G.en -= 25;
    const type = G.hero.def.skillKey;
    G.skSt = { t: 0, dur: type === 'spin' ? 0.92 : (type === 'pierce' ? 0.72 : 0.74), type, fired: false };
    if (type === 'bolt') { G.vy = Math.max(G.vy, 5.6); G.onGround = false; G.airY = Math.max(G.airY, 0.001); }      // 세라: 공중으로 떠오르며
    if (type === 'spin') { G.vy = 8.8; G.onGround = false; G.airY = Math.max(G.airY, 0.001); }                     // 도란: 높이 뛰었다가 내려찍기
    G.shake = Math.max(G.shake, 0.3);
    KA.sfx(type === 'bolt' ? 'enemyShoot' : (type === 'wind' ? 'slash' : 'heavySwing'), { p: 0.8 });
    updateHud();
  }
  function addTunnelRing(x, y, z, yaw, radius, color, dur) {
    const geo = new T.RingGeometry(radius * 0.56, radius, 14, 1);
    const mat = new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.72, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false });
    const mesh = new T.Mesh(geo, mat); mesh.rotation.y = yaw; mesh.position.set(x, y, z); scene.add(mesh);
    G.slashes.push({ mesh, t: 0, dur: dur || 0.4, outer: radius });
    return mesh;
  }
  function fireSkill(type) {
    const fx = Math.sin(G.yaw), fz = Math.cos(G.yaw), def = G.hero.def;
    const y0 = G.pos.y + 1.0;
    if (type === 'wind') {
      // 카린: 앞으로 쏜살같이 파고들며 청록 바람칼날 3겹 돌진
      G.skDash = { t: 0, dur: 0.27, dx: fx, dz: fz, dist: 5.4 };
      for (let l = 0; l < 3; l++) {
        const off = (l - 1) * 0.22;
        const a = G.yaw + off, sx = Math.sin(a), sz = Math.cos(a);
        spawnProjectile({ x: G.pos.x + sx * 1.1, y: y0 + 0.15 + l * 0.12, z: G.pos.z + sz * 1.1, vx: sx * 21, vy: 0, vz: sz * 21, life: 0.5, dmg: G.atk * 1.5, from: 'player', radius: 1.55, pierce: true, color: l === 1 ? 0x2fd8ff : 0x1fb8c8, size: 1.5 });
        addSlash(G.pos.x + sx * (0.5 + l * 0.25), y0 + 0.1 + l * 0.42, G.pos.z + sz * (0.5 + l * 0.25), a, 0.75, 3.3, l === 1 ? 0x35e0ff : 0x1fc8d0, 0.46, 1.95);
      }
      KA.sfx('slash', { p: 1 }); KA.sfx('heavySwing', { p: 0.55 }); KA.sfx('dodge', { p: 0.7 });
    } else if (type === 'pierce') {
      // 타렉: 9m 일직선 관통 찌르기 + 붉은 충격파 터널
      let hits = 0;
      for (const e of G.enemies) {
        if (e.dead) continue;
        const dx = e.x - G.pos.x, dz = e.z - G.pos.z, along = dx * fx + dz * fz, perp = Math.abs(dx * fz - dz * fx);
        if (along > -0.5 && along < 9.5 && perp < 1.6 + e.radius * 0.4) { hurtEnemy(e, G.atk * 2.35, fx, fz, 3.2, true); hits++; }
      }
      for (let i = 0; i < 12; i++) { const d = 0.9 + i * 0.74; addTunnelRing(G.pos.x + fx * d, y0, G.pos.z + fz * d, G.yaw, 0.3 + i * 0.05, i % 2 ? 0xff4a22 : 0xff9a3a, 0.62 + i * 0.015); }
      for (let i = 0; i < 14; i++) world.fx.emit({ x: G.pos.x + fx * (1 + i * 0.68), y: y0 + (Math.random() - 0.5) * 0.3, z: G.pos.z + fz * (1 + i * 0.68), vx: fx * 9, vy: 0.2, vz: fz * 9, life: 0.32, size: 1.3, size1: 0.2, color: 0xff8a5a, op: 0.9 });
      G.shake = Math.max(G.shake, 0.7); KA.sfx('heavy', { p: 1 });
      if (hits) G.hitstop = 0.06;
    } else if (type === 'bolt') {
      // 세라: 떠오르며 부유 태양석 구체 5발이 적을 쫓아간다
      for (let i = 0; i < 5; i++) {
        const a = G.yaw + (i - 2) * 0.5, sx = Math.sin(a), sz = Math.cos(a);
        spawnProjectile({ x: G.pos.x + sx * 1.0, y: G.pos.y + 1.5, z: G.pos.z + sz * 1.0, vx: sx * 7, vy: 1.5, vz: sz * 7, life: 1.8, dmg: G.atk * 1.05, from: 'player', radius: 0.95, pierce: false, color: 0xffd884, size: 1.35, homing: true });
      }
      for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28; world.fx.emit({ x: G.pos.x + Math.cos(a) * 0.8, y: G.pos.y + 0.5, z: G.pos.z + Math.sin(a) * 0.8, vx: Math.cos(a) * 1.2, vy: 2.2, vz: Math.sin(a) * 1.2, life: 0.7, size: 0.4, size1: 0.05, color: 0xffe2a0, op: 0.9, grav: -1.5 }); }
      KA.sfx('mine', { p: 0.85 }); KA.sfx('enemyShoot', { p: 0.7 });
    } else if (type === 'spin') {
      // 도란: 공중에서 내려찍어 거대한 충격파 균열 링 + 광역 넉백
      G.airY = 0; G.vy = 0; G.onGround = true;
      const cx = G.pos.x, cz = G.pos.z, cy = KW.DUNE.h(cx, cz);
      let hits = 0;
      for (const e of G.enemies) {
        if (e.dead) continue;
        const dx = e.x - cx, dz = e.z - cz, d = Math.hypot(dx, dz);
        if (d < 6.6 + e.radius) { hurtEnemy(e, G.atk * 2.2, dx / (d || 1), dz / (d || 1), 5.2, true); hits++; }
      }
      addSlash(cx, cy + 0.2, cz, 0, 0.8, 4.2, 0xffd68a, 0.46, Math.PI * 2 - 0.02);
      addSlash(cx, cy + 0.26, cz, 1.2, 1.5, 6.6, 0xffb25a, 0.56, Math.PI * 2 - 0.02);
      addSlash(cx, cy + 0.3, cz, 2.6, 2.4, 6.9, 0xfff0c0, 0.4, Math.PI * 2 - 0.02);
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * 6.28 + 0.2;
        for (let s2 = 0; s2 < 5; s2++) { const d = 0.8 + s2 * 1.15; world.fx.emit({ x: cx + Math.cos(a) * d, y: cy + 0.1, z: cz + Math.sin(a) * d, vx: Math.cos(a) * 2.5, vy: 1.4 + s2 * 0.35, vz: Math.sin(a) * 2.5, life: 0.6 + s2 * 0.06, size: 0.55, size1: 0.08, color: s2 % 2 ? 0xffc46a : 0xff8a4a, op: 0.98, grav: 5 }); }
      }
      for (let i = 0; i < 24; i++) { const a = i / 24 * 6.28; world.fx.emit({ x: cx + Math.cos(a) * 1.0, y: cy + 0.15, z: cz + Math.sin(a) * 1.0, vx: Math.cos(a) * 9, vy: 1.2, vz: Math.sin(a) * 9, life: 0.5, size: 0.85, size1: 0.1, color: 0xffe0a0, op: 0.95, grav: 2 }); }
      G.shake = Math.max(G.shake, 1.05); KA.sfx('heavy', { p: 1 }); KA.sfx('seal', { p: 0.5 }); KA.sfx('slash', { p: 0.8 });
      if (hits) G.hitstop = 0.07;
    }
  }
  function pressDodge() {
    if (!canAct()) return;
    if (G.dodgeSt || G.deadT > 0) return;
    const def = G.hero.def, cost = def.dodgeCost;
    if (G.st < cost) { toast('기력이 모자라요'); return; }
    G.st -= cost;
    let dx = 0, dz = 0;
    const mv = moveInput();
    if (mv.len > 0.15) { dx = mv.x; dz = mv.z; G.yaw = Math.atan2(dx, dz); }
    else { dx = Math.sin(G.yaw); dz = Math.cos(G.yaw); }
    G.dodgeSt = { t: 0, dur: 0.24, dx, dz, dist: 4.6 };
    G.iframeT = Math.max(G.iframeT, 0.4);
    G.atkSt = null; G.skSt = null;
    KA.sfx('dodge', { p: 0.85 });
    for (let i = 0; i < 7; i++) world.fx.emit({ x: G.pos.x + (Math.random() - 0.5) * 0.5, y: KW.DUNE.h(G.pos.x, G.pos.z) + 0.12, z: G.pos.z + (Math.random() - 0.5) * 0.5, vx: -dx * 3 + (Math.random() - 0.5) * 2, vy: 0.6 + Math.random(), vz: -dz * 3 + (Math.random() - 0.5) * 2, life: 0.45, size: 0.5, size1: 1.0, color: 0xe8d0a4, op: 0.5, add: false, map: KW.tex.soft, grav: 1 });
    updateHud();
  }
  function pressJump() {
    if (!canAct() || G.deadT > 0) return;
    if (!G.onGround) return;
    G.vy = 6.6; G.onGround = false; G.airY = Math.max(G.airY, 0.001);
    KA.sfx('dodge', { p: 0.55 });
    for (let i = 0; i < 7; i++) world.fx.emit({ x: G.pos.x + (Math.random() - 0.5) * 0.45, y: G.pos.y + 0.06, z: G.pos.z + (Math.random() - 0.5) * 0.45, vx: (Math.random() - 0.5) * 1.8, vy: 0.5 + Math.random() * 0.9, vz: (Math.random() - 0.5) * 1.8, life: 0.42, size: 0.35, size1: 0.95, color: 0xe8d0a4, op: 0.45, add: false, map: KW.tex.soft, grav: 1.5 });
  }
  function usePotion() {
    if (G.screen !== 'play' || G.deadT > 0) return;
    if (sv.potions <= 0) { toast('회복약이 없어요 — 행상인에게서 살 수 있어요'); KA.sfx('ui', { p: 0.5 }); return; }
    if (G.hp >= G.maxHp) { toast('체력이 이미 가득해요'); return; }
    sv.potions--; G.hp = Math.min(G.maxHp, G.hp + 45); KA.sfx('buy', { p: 0.8 });
    const y = KW.DUNE.h(G.pos.x, G.pos.z) + 1.2;
    for (let i = 0; i < 10; i++) { const a = Math.random() * 6.28; world.fx.emit({ x: G.pos.x, y, z: G.pos.z, vx: Math.cos(a) * 1.3, vy: 1 + Math.random() * 2, vz: Math.sin(a) * 1.3, life: 0.7, size: 0.4, size1: 0.06, color: 0x7ff2c8, op: 0.9, grav: -2 }); }
    ribbon('회복약', '체력을 45만큼 채웠어요 · 남은 회복약 ' + sv.potions + '개', 'i-flask'); saveSoon(); updateHud();
  }

  /* ───────── 입력 ───────── */
  function moveInput() {
    let ix = 0, iz = 0;
    const K = G.keys;
    if (K.KeyW || K.ArrowUp) iz += 1; if (K.KeyS || K.ArrowDown) iz -= 1;
    if (K.KeyD || K.ArrowRight) ix += 1; if (K.KeyA || K.ArrowLeft) ix -= 1;
    if (G.joy.active) { ix += G.joy.dx; iz += -G.joy.dy; }
    let len = Math.hypot(ix, iz); if (len > 1) { ix /= len; iz /= len; len = 1; }
    if (len < 0.12) return { x: 0, z: 0, len: 0 };
    const fx = -Math.sin(G.camYaw), fz = -Math.cos(G.camYaw), rx = Math.cos(G.camYaw), rz = -Math.sin(G.camYaw);
    let wx = rx * ix + fx * iz, wz = rz * ix + fz * iz;
    const wl = Math.hypot(wx, wz) || 1;
    return { x: wx / wl, z: wz / wl, len: Math.min(1, len) };
  }

  function bindUI() {
    // 타이틀
    $('#btn-new').addEventListener('click', () => { KA.unlock(); KA.sfx('ui'); startNewFlow(); });
    $('#btn-continue').addEventListener('click', () => { KA.unlock(); KA.sfx('ui'); continueFlow(); });
    $('#btn-settings-title').addEventListener('click', () => { KA.unlock(); KA.sfx('open'); openModal('settings'); });
    $('#btn-guide-title').addEventListener('click', () => { KA.unlock(); KA.sfx('open'); openModal('guide'); });
    // 선택
    $$('#char-list .cl-item').forEach((b) => b.addEventListener('click', () => {
      if (b.dataset.char === G.heroKey) return;
      KA.unlock(); KA.sfx('ui'); setHero(b.dataset.char); refreshSelect();
    }));
    $('#btn-back-title').addEventListener('click', () => { KA.sfx('ui'); if (G.reselect) { G.reselect = false; setScreen('play'); } else { setScreen('title'); refreshTitle(); } });
    $('#btn-choose').addEventListener('click', () => { KA.unlock(); KA.sfx('open'); chooseHero(); });
    // HUD
    $('#btn-pause').addEventListener('click', () => { KA.sfx('open'); openModal('pause'); });
    $('#btn-potion').addEventListener('click', () => { usePotion(); });
    // 액션 버튼
    bindPress($('#btn-attack'), pressAttack);
    bindPress($('#btn-dodge'), pressDodge);
    bindPress($('#btn-skill'), pressSkill);
    bindPress($('#btn-jump'), pressJump);
    bindPress($('#btn-interact'), () => { if (G.curInteract) doInteract(G.curInteract); });
    // 모달 닫기/동적 버튼
    $('#modal').addEventListener('click', onModalClick);
    // 필로그: 화면 탭 → 다음 컷, 건너뛰기 버튼
    $('#prologue').addEventListener('click', () => { if (prologueState) prologueState.next(); });
    $('#btn-skip').addEventListener('click', (e) => { e.stopPropagation(); if (prologueState) prologueState.finish(); });
    // 회전 안내
    $('#btn-rotate-continue').addEventListener('click', () => { document.body.dataset.rotated = '1'; KA.unlock(); KA.sfx('ui'); });
    // 사망 → 모닥불에서 깨어나기
    $('#btn-revive').addEventListener('click', () => { KA.sfx('open'); reviveAtCamp(); });
    // 키보드
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', () => { G.keys = {}; G.joy.active = false; G.camDrag.active = false; G.sprintKey = false; });
    // 브라우저 메뉴(저장 등) · 길게 누르기 메뉴를 앱 전체에서 막는다
    ['contextmenu', 'selectstart', 'dragstart'].forEach((ev) => {
      document.addEventListener(ev, (e) => {
        if (ev === 'dragstart' && e.target && e.target.closest && e.target.closest('#modal')) return;
        e.preventDefault();
      }, { capture: true, passive: false });
    });
    const appEl = $('#app');
    if (appEl) appEl.addEventListener('contextmenu', (e) => e.preventDefault());
    // 캔버스 + 오른쪽 시점 영역: 드래그 시점 회전 / 클릭 공격 / PC 포인터 락
    canvas.addEventListener('pointerdown', onCanvasDown);
    const cz = $('#cam-zone');
    if (cz) cz.addEventListener('pointerdown', onCanvasDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp); window.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('wheel', (e) => { if (G.screen === 'play') { e.preventDefault(); G.camDist = clamp(G.camDist + Math.sign(e.deltaY) * 0.5, 4.6, 9.0); } }, { passive: false });
    // PC 포인터 락(마우스 이동만으로 시점 회전) — ESC · 모달 · 화면 전환 시 자동 해제
    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === canvas;
      const was = G.pointerLocked; G.pointerLocked = locked;
      if (locked) G.lockStarted = true;
      else if (was && G.screen === 'play' && !G.modal && G.deadT <= 0) openModal('pause');
    });
    document.addEventListener('pointerlockerror', () => { G.pointerLocked = false; });
    document.addEventListener('mousemove', (e) => {
      if (!G.pointerLocked || G.screen !== 'play' || G.modal) return;
      const sp = sv.settings.sens || 1;
      const mx = e.movementX || 0, my = e.movementY || 0;
      if (!mx && !my) return;
      G.camYaw -= mx * 0.0026 * sp; G.camPitch = clamp(G.camPitch + my * 0.0022 * sp, 0.08, 1.06); G.lastCamInput = G.t;
    });
    document.addEventListener('mousedown', (e) => {
      if (!G.pointerLocked || G.screen !== 'play' || G.modal) return;
      if (e.button === 0) pressAttack(); else if (e.button === 2) pressDodge();
    });
    // 조이스틱
    const jz = $('#joy-zone'), jb = $('#joy-base');
    jz.addEventListener('pointerdown', (e) => {
      if (G.screen !== 'play' || G.modal) return;
      e.preventDefault(); KA.unlock();
      const r = jz.getBoundingClientRect();
      G.joy.active = true; G.joy.id = e.pointerId; G.joy.ox = e.clientX; G.joy.oy = e.clientY; G.joy.dx = 0; G.joy.dy = 0;
      jb.style.left = (G.joy.ox - r.left) + 'px'; jb.style.top = (G.joy.oy - r.top) + 'px'; jb.classList.add('on'); $('#joy-knob').style.transform = 'translate(-50%,-50%)';
      try { jz.setPointerCapture(e.pointerId); } catch (err) {}
    });
    // 첫 상호작용에서 오디오 잠금 해제
    window.addEventListener('pointerdown', () => { KA.unlock(); }, { once: true });
    // 안내/상태 등 정적 버튼 위임
    document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-act]'); if (b) onAction(b, e); });
  }
  function bindPress(el, fn) {
    if (!el) return;
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); KA.unlock(); el.classList.add('down'); fn(); });
    el.addEventListener('pointerup', () => el.classList.remove('down'));
    el.addEventListener('pointerleave', () => el.classList.remove('down'));
    el.addEventListener('pointercancel', () => el.classList.remove('down'));
  }
  function requestPointerLock() {
    if (IS_TOUCH || G.pointerLocked || G.modal || G.screen !== 'play') return;
    try { const p = canvas.requestPointerLock && canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) {}
  }
  function onKeyDown(e) {
    const K = G.keys;
    if (G.screen === 'play' && G.deadT > 0 && !G.deadShown) return;
    if (G.screen === 'play' && G.deadT > 0 && G.deadShown && (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyE')) { e.preventDefault(); reviveAtCamp(); return; }
    if (e.code === 'Escape') { e.preventDefault(); if (G.screen === 'play') { if (G.modal) closeModal(); else openModal('pause'); } else if (G.modal) closeModal(); return; }
    if (G.screen !== 'play') return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'AltLeft', 'AltRight'].indexOf(e.code) >= 0) e.preventDefault();
    if (e.repeat) { K[e.code] = true; return; }
    K[e.code] = true;
    if (G.modal) return;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { G.shiftDownAt = performance.now(); G.sprintKey = true; }
    else if (e.code === 'Space') { e.preventDefault(); pressJump(); }
    else if (e.code === 'KeyC' || e.code === 'AltLeft' || e.code === 'AltRight') { pressDodge(); }
    else if (e.code === 'KeyQ' || e.code === 'KeyF') { pressSkill(); }
    else if (e.code === 'KeyE') { if (G.curInteract) doInteract(G.curInteract); }
    else if (e.code === 'KeyR') { usePotion(); }
    else if (e.code === 'KeyJ') { pressAttack(); }
  }
  function onKeyUp(e) {
    G.keys[e.code] = false;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      const held = performance.now() - (G.shiftDownAt || 0);
      G.sprintKey = false; G.shiftDownAt = 0;
      if (held < 220 && G.screen === 'play' && !G.modal) pressDodge(); // Shift 짧게 탭 = 회피, 길게 누르면 달리기
    }
  }
  function onCanvasDown(e) {
    if (G.screen !== 'play' || G.modal) return;
    const mouse = e.pointerType === 'mouse';
    if (mouse && e.button === 0) requestPointerLock();
    const c = G.camDrag;
    c.active = true; c.id = e.pointerId; c.x = e.clientX; c.y = e.clientY; c.downX = e.clientX; c.downY = e.clientY; c.moved = 0; c.t = performance.now(); c.button = e.button; c.mouse = mouse; c.locked = G.pointerLocked; c.target = e.currentTarget;
    try { (e.currentTarget || canvas).setPointerCapture(e.pointerId); } catch (err) {}
    if (e.button === 2 || e.pointerType === 'touch') e.preventDefault();
  }
  function onPointerMove(e) {
    const j = G.joy;
    if (j.active && e.pointerId === j.id) {
      const dx = e.clientX - j.ox, dy = e.clientY - j.oy, len = Math.hypot(dx, dy), R = 58;
      const k = len > R ? R / len : 1; const kx = dx * k, ky = dy * k;
      j.dx = kx / R; j.dy = ky / R;
      G.joyLen = Math.min(1, len / R);
      $('#joy-knob').style.transform = 'translate(-50%,-50%) translate(' + kx + 'px,' + ky + 'px)';
      return;
    }
    const c = G.camDrag;
    if (c.active && e.pointerId === c.id && !G.pointerLocked) {
      const dx = e.clientX - c.x, dy = e.clientY - c.y; c.x = e.clientX; c.y = e.clientY;
      c.moved += Math.abs(dx) + Math.abs(dy);
      if (G.screen === 'play' && !G.modal) {
        const s = sv.settings.sens || 1;
        G.camYaw -= dx * 0.0058 * s; G.camPitch = clamp(G.camPitch + dy * 0.0040 * s, 0.08, 1.06); G.lastCamInput = G.t;
      }
    }
  }
  function onPointerUp(e) {
    const j = G.joy;
    if (j.active && e.pointerId === j.id) { j.active = false; j.id = null; j.dx = 0; j.dy = 0; G.joyLen = 0; $('#joy-base').classList.remove('on'); $('#joy-knob').style.transform = 'translate(-50%,-50%)'; }
    const c = G.camDrag;
    if (c.active && e.pointerId === c.id) {
      const dt = performance.now() - c.t;
      const wasClick = c.moved < 8 && dt < 420 && c.button === 0;
      const wasRightTap = c.moved < 8 && dt < 320 && c.button === 2;
      c.active = false; c.id = null;
      if (G.screen === 'play' && !G.modal) {
        if (wasClick) pressAttack();
        else if (wasRightTap) pressDodge(); // 우클릭 짧은 탭 = 회피 (우클릭 드래그는 시점 회전)
      }
    }
  }

  /* ───────── 상호작용 ───────── */
  function findInteract() {
    let best = null, bd = 1e9;
    for (const it of world.interact) {
      if (it.kind === 'crystal') { if (it.data.respawn > 0) continue; }
      const d = Math.hypot(it.x - G.pos.x, it.z - G.pos.z);
      if (d < it.r && d < bd) { bd = d; best = it; }
    }
    return best;
  }
  function doInteract(it) {
    if (!it || G.deadT > 0) return;
    KA.unlock();
    if (it.kind === 'fire') { KA.sfx('bell', { p: 0.7 }); openModal('rest'); }
    else if (it.kind === 'shop') { KA.sfx('bell', { p: 0.9 }); openModal('shop'); }
    else if (it.kind === 'stele') { sv.steles[it.data.idx] = true; saveSoon(); KA.sfx('stele', { p: 0.9 }); openModal('stele', it.data); }
    else if (it.kind === 'seal') {
      const s = it.data, idx = s.def.site.id ? world.seals.indexOf(s) : 0;
      if (!s.active) {
        s.active = true; sv.seals[idx] = true;
        KA.sfx('seal', { p: 1 }); G.shake = Math.max(G.shake, 0.6);
        const px = s.worldX, pz = s.worldZ, py = KW.DUNE.h(px, pz) + 1.0;
        for (let i = 0; i < 30; i++) { const a = Math.random() * 6.28, r = 0.6 + Math.random() * 1.5; world.fx.emit({ x: px + Math.cos(a) * r, y: py + Math.random() * 2.6, z: pz + Math.sin(a) * r, vx: Math.cos(a) * 1.5, vy: 1.5 + Math.random() * 3, vz: Math.sin(a) * 1.5, life: 0.9 + Math.random() * 0.6, size: 0.55, size1: 0.06, color: 0x7ff0e0, op: 0.95, grav: -1.2 }); }
        banner(s.def.name + ' 조사 완료', '봉인이 잠에서 깨어났어요 (' + sv.seals.filter(Boolean).length + ' / 3)');
        ribbon('봉인 조사 — ' + s.def.name, sv.seals.filter(Boolean).length + ' / 3 · 유적의 봉인', 'i-seal');
        saveNow(); updateHud(); checkQuest();
      } else { toast('이미 조사한 봉인이에요'); }
    } else if (it.kind === 'crystal') {
      const c = it.data; c.respawn = 48;
      const gain = 4 + Math.floor(Math.random() * 4);
      sv.solarite += gain; KA.sfx('mine', { p: 0.9 }); KA.sfx('coin', { p: 0.6 });
      for (let i = 0; i < 16; i++) { const a = Math.random() * 6.28; world.fx.emit({ x: c.x, y: c.y + 1.0, z: c.z, vx: Math.cos(a) * 2.5, vy: 1 + Math.random() * 3, vz: Math.sin(a) * 2.5, life: 0.7 + Math.random() * 0.4, size: 0.4, size1: 0.04, color: i % 2 ? 0x8ff2e6 : 0xffd888, op: 0.95, grav: 6 }); }
      ribbon('태양 결정', '+' + gain + ' 솔라라이트 · 지닌 빛 ' + sv.solarite, 'i-crystal');
      saveSoon(); updateHud();
    }
  }

  /* ───────── 흐름: 새로 시작 · 이어하기 · 캐릭터 선택 ───────── */
  function refreshTitle() {
    const has = !!loadSave(), s = has ? loadSave() : null;
    const btnC = $('#btn-continue'), info = $('#title-save');
    if (has && s.started) { btnC.disabled = false; btnC.classList.remove('is-off'); info.innerHTML = '이어하기 — <b>' + KC.HEROES[s.char].name + '</b> · LV ' + s.lv + ' · 봉인 ' + (s.seals.filter(Boolean).length) + '/3 · ' + s.solarite + ' 솔라라이트'; }
    else { btnC.disabled = true; btnC.classList.add('is-off'); info.textContent = '아직 기록이 없어요. 첫 순례를 시작해 볼까요?'; }
  }
  function startNewFlow() {
    // 새로 시작: 기존 기록이 있으면 덮어쓰기 경고 대신 선택 화면으로, 확정은 캐릭터 선택 시
    setScreen('select');
  }
  function continueFlow() {
    const s = loadSave(); if (!s || !s.started) return;
    sv = s; G.time = sv.time || 'day';
    if (sv.char !== G.heroKey) setHero(sv.char);
    applySettingsToAudio(); applyQuality(sv.settings.quality || 'mid');
    fadeTo(() => setScreen('play'));
  }
  const PROLOGUE_LINES = [
    '두 개의 태양이 뜨는 땅, 칼리마.\n한때 푸르던 바다는 오래전 모래에 잠겼습니다.',
    '사막을 밝히던 세 곳의 봉인이 꺼져 가고,\n이제 남은 것은 유목민의 작은 불씨뿐입니다.',
    '봉인을 다시 깨우고 이 땅의 숨을 이어 주세요.\n당신의 여정이 여기서 시작됩니다.',
  ];
  let prologueState = null;
  function startPrologue(done) {
    const el = $('#prologue'), line = $('#pr-line'), dots = $('#pr-dots').children;
    if (!el) { if (done) done(); return; }
    const finish = () => {
      const d = prologueState && prologueState.done; prologueState = null;
      el.classList.remove('on'); el.setAttribute('aria-hidden', 'true');
      if (d) d();
    };
    prologueState = { i: -1, done };
    el.classList.add('on'); el.setAttribute('aria-hidden', 'false');
    const show = (i) => {
      prologueState.i = i;
      line.classList.remove('show');
      setTimeout(() => {
        if (!prologueState) return;
        line.innerHTML = PROLOGUE_LINES[i].split('\n').map((l) => '<span>' + l + '</span>').join('');
        line.classList.add('show');
      }, 140);
      for (let k = 0; k < dots.length; k++) dots[k].classList.toggle('on', k <= i);
    };
    prologueState.next = () => { if (!prologueState) return; if (prologueState.i >= PROLOGUE_LINES.length - 1) finish(); else { KA.sfx('ui', { p: 0.6 }); show(prologueState.i + 1); } };
    prologueState.finish = () => { KA.sfx('ui', { p: 0.5 }); finish(); };
    show(0);
  }
  function chooseHero() {
    if (G.reselect) {
      G.reselect = false;
      sv.char = G.heroKey; refreshHeroDerived(); G.hp = Math.max(1, Math.min(G.maxHp, G.hp)); G.st = G.maxSt; G.en = G.maxEn;
      applySettingsToAudio(); saveNow();
      fadeTo(() => setScreen('play'));
      setTimeout(() => ribbon(KC.HEROES[G.heroKey].name + ' — ' + KC.HEROES[G.heroKey].title, KC.HEROES[G.heroKey].skill + ' · ' + KC.HEROES[G.heroKey].trait, 'i-person'), 700);
      return;
    }
    sv = freshSave(); sv.char = G.heroKey; sv.started = true;
    if (G.pendingSettings) sv.settings = G.pendingSettings;
    sv.hp = null; sv.pos = null; G.time = sv.time || 'day';
    refreshHeroDerived(); G.hp = G.maxHp;
    applySettingsToAudio();
    const enter = () => {
      saveNow();
      fadeTo(() => setScreen('play'));
      setTimeout(() => { if (!G.firstPlayHint) { G.firstPlayHint = true; banner('칼리마 — 두 태양 아래의 순례', '사구의 전초기지에서 여정이 시작돼요'); } }, 500);
    };
    if (!sv.prologueDone) startPrologue(() => { sv.prologueDone = true; saveNow(); enter(); });
    else enter();
  }
  function fadeTo(fn) {
    const f = $('#fade'); f.classList.add('on');
    setTimeout(() => { fn(); setTimeout(() => f.classList.remove('on'), 60); }, 330);
  }
  function roParticle(name) { const c = name.charCodeAt(name.length - 1); return ((c - 0xac00) % 28) !== 0 ? '으로' : '로'; }
  function refreshSelect() {
    const def = G.hero.def;
    $$('#char-list .cl-item').forEach((b) => b.classList.toggle('sel', b.dataset.char === G.heroKey));
    $('#char-en').textContent = def.en;
    $('#char-name').textContent = def.name;
    $('#char-title').textContent = def.title;
    $('#char-intro').textContent = def.intro;
    $('#char-weapon').innerHTML = ICON('i-wpn-' + def.style, 'wpn-ic') + '<span>' + def.weapon + '</span>';
    $('#char-skill').textContent = def.skill;
    $('#char-trait').textContent = def.trait;
    const labels = ['체력', '공격', '속도', '기력'];
    $('#char-stats').innerHTML = def.statBars.map((v, i) => '<div class="cs-row"><span class="cs-l">' + labels[i] + '</span><span class="cs-bar">' + [1, 2, 3, 4, 5].map((n) => '<i class="' + (n <= v ? 'on' : '') + '"></i>').join('') + '</span></div>').join('');
    $('#btn-choose').innerHTML = ICON('i-wpn-' + def.style) + '<span>' + def.name + roParticle(def.name) + (G.reselect ? ' 바꾸기' : ' 시작') + '</span>';
    const bk = $('#btn-back-title'); if (bk) bk.querySelector('span').textContent = G.reselect ? '돌아가기' : '뒤로';
  }

  /* ───────── 모달 (헤더 고정 · 본문 스크롤 · 하단 버튼 고정) ───────── */
  function hideAllModals() { $('#modal').classList.remove('open'); G.modal = null; document.body.classList.remove('modal-open'); }
  function closeModal() { KA.sfx('ui', { p: 0.6 }); hideAllModals(); }
  function openModal(kind, data) {
    G.modal = kind; G.modalData = data || null;
    if (document.pointerLockElement) { try { document.exitPointerLock(); } catch (err) {} }
    const m = $('#modal');
    m.dataset.kind = kind;
    const r = renderModal(kind, data);
    $('#modal-head').innerHTML = '<div class="m-kicker">' + r.kicker + '</div><h2 class="m-title">' + r.title + '</h2>' + (r.sub ? '<p class="m-sub">' + r.sub + '</p>' : '');
    $('#modal-body').innerHTML = r.body || '';
    $('#modal-foot').innerHTML = r.foot || '';
    $('#modal-body').scrollTop = 0;
    m.classList.add('open'); document.body.classList.add('modal-open'); G.modalOpenedAt = performance.now();
    if (kind === 'settings') syncSettingsUI();
    updateHud();
  }
  function renderModal(kind, data) {
    const def = G.hero.def;
    const ART = (id, cls, vb, style) => '<svg class="' + cls + '" viewBox="' + (vb || '0 0 32 32') + '" aria-hidden="true"' + (style ? ' style="' + style + '"' : '') + '><use href="#' + id + '"/></svg>';
    if (kind === 'pause') {
      return { kicker: '일시정지', title: '숨을 고르는 시간', sub: '',
        body: '<div class="m-list">' +
          '<button class="m-row primary" data-act="close">' + ICON('i-play') + '<span>계속하기</span><small>Esc</small></button>' +
          '<button class="m-row" data-act="to-camp">' + ICON('i-flame') + '<span>모닥불로 귀환</span><small>오아시스 전초기지로 바로 돌아가요</small></button>' +
          '<button class="m-row" data-act="to-select">' + ICON('i-person') + '<span>캐릭터 선택</span><small>기록은 그대로, 순례자만 바꿔요</small></button>' +
          '<button class="m-row" data-act="open-settings">' + ICON('i-gear') + '<span>설정</span><small>소리와 화면을 바꿔요</small></button>' +
          '</div>' +
          '<div class="m-mini">' +
          '<button class="m-btn sm" data-act="open-status">' + ICON('i-person') + '<span>상태창</span></button>' +
          '<button class="m-btn sm" data-act="open-quest">' + ICON('i-scroll') + '<span>퀘스트 ' + (sv.questDone ? '완수' : sv.seals.filter(Boolean).length + '/3') + '</span></button>' +
          '<button class="m-btn sm" data-act="open-guide">' + ICON('i-compass') + '<span>조작 방법</span></button>' +
          '<button class="m-btn sm danger" data-act="to-title">' + ICON('i-back') + '<span>타이틀로</span></button>' +
          '</div>', foot: '' };
    }
    if (kind === 'status') {
      const bars = (lbl, val, max) => '<div class="m-stat"><span>' + lbl + '</span><b>' + Math.round(val) + (max ? ' / ' + Math.round(max) : '') + '</b></div>';
      const dy = DYES.find((d) => d.id === sv.dye) || DYES[0];
      return { kicker: '순례자', title: def.name + ' <em>LV ' + sv.lv + '</em>', sub: def.title + ' · ' + def.weapon,
        body: '<div class="m-cols">' +
          '<section><h3>능력치</h3>' + bars('체력', G.maxHp) + bars('공격력', G.atk) + bars('이동 속도', def.speed) + bars('기력 회복', def.energyRegen + ' / 초') + bars('치명타', Math.round(def.crit * 100) + '%') + bars('받는 피해', Math.round(def.dmgTake * 100) + '%') +
          '<div class="m-xp"><span>경험치</span><div class="xp-bar"><i style="width:' + Math.round(sv.xp / xpNeed(sv.lv) * 100) + '%"></i></div><b>' + sv.xp + ' / ' + xpNeed(sv.lv) + '</b></div></section>' +
          '<section><h3>장비</h3>' +
          '<div class="m-item">' + ICON('i-wpn-' + def.style, 'wpn-ic') + '<div><b>' + def.weapon + '</b><small>강화 +' + sv.upgrade + ' · 공격력 +' + sv.upgrade * 3 + '</small></div></div>' +
          '<div class="m-item">' + ART('i-cloak-dye', 'dye-ic', '0 0 36 36', '--dye:' + dy.art + ';--dye-2:' + dy.art2) + '<div><b>망토 — ' + dy.name + '</b><small>' + dy.desc + '</small></div></div>' +
          '<div class="m-item">' + ICON('i-flare') + '<div><b>기술 — ' + def.skill + '</b><small>기력 25를 써요</small></div></div>' +
          '<div class="m-item">' + ART('i-potion-art', 'shop-ic') + '<div><b>회복약 × ' + sv.potions + '</b><small>마시면 체력이 45만큼 회복돼요</small></div><button class="m-btn sm" data-act="use-potion"' + (sv.potions <= 0 || G.hp >= G.maxHp ? ' disabled' : '') + '>사용</button></div>' +
          '</section></div>',
        foot: '<button class="m-btn primary" data-act="close">닫기</button>' };
    }
    if (kind === 'quest') {
      const sc = sv.seals.filter(Boolean).length, kc = Math.min(QUEST.kills, sv.kills);
      const done = sv.questDone;
      const sealNames = ['서쪽 봉인', '북동 봉인', '남쪽 봉인'];
      return { kicker: done ? '완수한 의뢰' : '진행 중인 의뢰', title: QUEST.title, sub: QUEST.desc,
        body: '<div class="q-obj' + (sc >= 3 ? ' done' : '') + '">' + ICON(sc >= 3 ? 'i-check' : 'i-seal') + '<div><b>봉인 조사 ' + sc + ' / ' + QUEST.seals + '</b><small>' + sealNames.map((n, i) => n + (sv.seals[i] ? ' 완료' : ' 아직')).join(' · ') + '</small></div></div>' +
          '<div class="q-obj' + (kc >= QUEST.kills ? ' done' : '') + '">' + ICON(kc >= QUEST.kills ? 'i-check' : 'i-guardian') + '<div><b>파수꾼 처치 ' + kc + ' / ' + QUEST.kills + '</b><small>유적을 떠도는 파수꾼 드론과 사막 병사를 쓰러뜨려요</small></div></div>' +
          '<div class="q-rew">' + ICON('i-star') + '<span>보상</span><b>' + QUEST.reward + ' 솔라라이트</b>' + (done ? '<em>지급 완료</em>' : '') + '</div>' +
          '<p class="m-note">' + ICON('i-pin') + ' 고대 비석 ' + sv.steles.filter(Boolean).length + ' / 3 읽음 — 비석마다 이 세계의 이야기가 한 조각씩 새겨져 있어요.</p>',
        foot: '<button class="m-btn primary" data-act="close">닫기</button>' };
    }
    if (kind === 'settings') {
      const s = sv.settings;
      return { kicker: '설정', title: '소리와 화면', sub: '배경음악과 효과음, 화면 설정을 바꿀 수 있어요.',
        body: '<div class="set-grid">' +
          '<div class="set-sec"><h3>소리</h3>' +
          '<div class="set-row"><span>' + ICON('i-music') + ' 배경음악</span><button class="sw' + (s.ostOn ? ' on' : '') + '" role="switch" aria-checked="' + s.ostOn + '" data-act="toggle" data-k="ostOn" aria-label="배경음악"><i></i></button></div>' +
          '<div class="set-row"><span>배경음악 볼륨</span><input type="range" min="0" max="100" step="5" value="' + Math.round(s.ostVol * 100) + '" data-rng="ostVol" aria-label="배경음악 볼륨"><b id="val-ostVol">' + Math.round(s.ostVol * 100) + '</b></div>' +
          '<div class="set-row"><span>' + ICON('i-sound') + ' 효과음</span><button class="sw' + (s.sfxOn ? ' on' : '') + '" role="switch" aria-checked="' + s.sfxOn + '" data-act="toggle" data-k="sfxOn" aria-label="효과음"><i></i></button></div>' +
          '<div class="set-row"><span>효과음 볼륨</span><input type="range" min="0" max="100" step="5" value="' + Math.round(s.sfxVol * 100) + '" data-rng="sfxVol" aria-label="효과음 볼륨"><b id="val-sfxVol">' + Math.round(s.sfxVol * 100) + '</b></div>' +
          '</div>' +
          '<div class="set-sec"><h3>조작 · 화면</h3>' +
          '<div class="set-row"><span>' + ICON('i-eye') + ' 시점 감도</span><input type="range" min="50" max="200" step="10" value="' + Math.round(s.sens * 100) + '" data-rng="sens" aria-label="시점 감도"><b id="val-sens">' + s.sens.toFixed(1) + '×</b></div>' +
          '<div class="set-row"><span>' + ICON('i-shake') + ' 화면 흔들림</span><button class="sw' + (s.shake ? ' on' : '') + '" role="switch" aria-checked="' + s.shake + '" data-act="toggle" data-k="shake" aria-label="화면 흔들림"><i></i></button></div>' +
          '<div class="set-row"><span>' + ICON('i-gem') + ' 그래픽 품질</span><div class="seg">' + [['low', '낮음'], ['mid', '보통'], ['high', '높음']].map((q) => '<button class="' + (s.quality === q[0] ? 'on' : '') + '" data-act="quality" data-q="' + q[0] + '">' + q[1] + '</button>').join('') + '</div></div>' +
          '<div class="set-reset"><button class="m-btn danger" data-act="reset1">' + ICON('i-trash') + '<span id="reset-label">기록 초기화</span></button><small>모든 진행 기록이 삭제돼요.</small></div>' +
          '</div></div>',
        foot: '<button class="m-btn primary" data-act="close">닫기</button>' };
    }
    if (kind === 'shop') {
      const upPrice = SHOP_UPGRADE_BASE + sv.upgrade * SHOP_UPGRADE_STEP;
      const itemRow = (iconHtml, name, desc, price, act, disabled, tag, extra) => '<div class="shop-row' + (disabled ? ' off' : '') + '">' + iconHtml + '<div class="sh-info"><b>' + name + '</b><small>' + desc + '</small></div>' + (tag ? '<em class="sh-tag">' + tag + '</em>' : '') + '<button class="m-btn sm" data-act="' + act + '"' + (disabled ? ' disabled' : '') + '>' + (extra || (price + ' <i class="sh-sun"></i>')) + '</button></div>';
      const dyeRow = DYES.map((d) => {
        const owned = sv.dyes.indexOf(d.id) >= 0, cur = sv.dye === d.id;
        return '<div class="shop-row dye' + (!owned && sv.solarite < d.price ? ' off' : '') + '">' + ART('i-cloak-dye', 'shop-ic dye-ic', '0 0 36 36', '--dye:' + d.art + ';--dye-2:' + d.art2) + '<div class="sh-info"><b>망토 염색 — ' + d.name + '</b><small>' + d.desc + '</small></div>' + (cur ? '<em class="sh-tag">착용 중</em>' : owned ? '<button class="m-btn sm" data-act="dye" data-d="' + d.id + '">적용</button>' : '<button class="m-btn sm" data-act="dye" data-d="' + d.id + '"' + (sv.solarite < d.price ? ' disabled' : '') + '>' + d.price + ' <i class="sh-sun"></i></button>') + '</div>';
      }).join('');
      return { kicker: '행상인 · 오아시스 좌판', title: '사구의 물건들', sub: '지닌 솔라라이트 <b style="font-family:var(--f-n);font-size:1.25em;color:#2c190a">' + sv.solarite + '</b> — 필요한 것을 골라 보세요.',
        body: '<div class="shop-list">' +
          itemRow(ART('i-potion-art', 'shop-ic'), '회복약', '마시면 체력이 45만큼 회복돼요 · 최대 ' + POTION_MAX + '개', SHOP_POTION, 'buy-potion', sv.potions >= POTION_MAX || sv.solarite < SHOP_POTION, sv.potions + ' / ' + POTION_MAX) +
          itemRow(ART('i-upgrade-art', 'shop-ic'), '강화 물자', '무기를 벼려 공격력이 3만큼 올라요 · 다음 단계일수록 비싸져요', upPrice, 'buy-upgrade', sv.upgrade >= 5 || sv.solarite < upPrice, '강화 +' + sv.upgrade) +
          dyeRow +
          '</div>',
        foot: '<button class="m-btn primary" data-act="close">거래 끝내기</button>' };
    }
    if (kind === 'rest') {
      return { kicker: '모닥불 · 오아시스 전초기지', title: '불 곁의 휴식', sub: '모닥불 곁에서 쉬면 체력과 기력이 가득 차고, 여정이 기록돼요.',
        body: '<div class="m-list">' +
          '<button class="m-row primary" data-act="rest-heal">' + ICON('i-flame') + '<span>휴식하기</span><small>체력과 기력을 가득 채워요</small></button>' +
          '<div class="rest-time"><span>시간대</span><div class="seg">' + ['day', 'dusk', 'night'].map((tn) => '<button class="' + (G.time === tn ? 'on' : '') + '" data-act="time" data-t="' + tn + '">' + ICON(TIME_ICON[tn]) + TIME_NAMES[tn] + '</button>').join('') + '</div></div>' +
          '<button class="m-row" data-act="save">' + ICON('i-save') + '<span>기록 저장</span><small>지금 상태를 저장해요</small></button>' +
          '<button class="m-row" data-act="close">' + ICON('i-back') + '<span>떠나기</span><small>모닥불 곁을 떠나요</small></button>' +
          '</div>', foot: '' };
    }
    if (kind === 'stele' && data) {
      const lines = data.text.split('\n').map((l) => '<p>' + l + '</p>').join('');
      return { kicker: '고대 비석', title: data.title, sub: '', body: '<div class="stele-text">' + lines + '</div>', foot: '<button class="m-btn primary" data-act="close">비석 곁을 떠나기</button>' };
    }
    if (kind === 'guide') {
      return { kicker: '도움말', title: '조작 방법', sub: '',
        body: '<div class="m-cols"><section><h3>모바일 (가로 권장)</h3>' +
          '<div class="g-row">' + ICON('i-joy') + '<span>왼쪽 끌기 — 이동 · 끝까지 밀면 달리기</span></div>' +
          '<div class="g-row">' + ICON('i-eye') + '<span>오른쪽 빈 화면 끌기 — 시점 회전</span></div>' +
          '<div class="g-row">' + ICON('i-wpn-saber') + '<span><b>공격</b> — 연달아 누르면 3연격</span></div>' +
          '<div class="g-row">' + ICON('i-jump') + '<span><b>점프</b> — 공중에서도 공격 · 회피</span></div>' +
          '<div class="g-row">' + ICON('i-wind') + '<span><b>회피</b> — 잠깐 무적 (스태미나 소모)</span></div>' +
          '<div class="g-row">' + ICON('i-flare') + '<span><b>기술</b> — 기력 25, 캐릭터마다 다름</span></div>' +
          '<div class="g-row">' + ICON('i-hand') + '<span><b>상호작용</b> — 가까이 가면 자동 표시</span></div></section>' +
          '<section><h3>PC</h3><div class="g-keys">' +
          '<kbd>W A S D</kbd><span>이동</span>' +
          '<kbd>Shift 홀드</kbd><span>달리기 (스태미나 소모)</span>' +
          '<kbd>Space</kbd><span>점프 — 공중에서도 공격 · 회피</span>' +
          '<kbd>마우스 · 우클릭 드래그</kbd><span>시점 회전 (화면 클릭으로 고정)</span>' +
          '<kbd>좌클릭</kbd><span>공격 · 3연격</span>' +
          '<kbd>Shift 탭 · C · Alt</kbd><span>회피 (우클릭 짧게도 회피)</span>' +
          '<kbd>Q · F</kbd><span>기술 (기력 25)</span>' +
          '<kbd>E</kbd><span>상호작용</span>' +
          '<kbd>R · Esc</kbd><span>회복약 · 일시정지</span>' +
          '</div></section></div>',
        foot: '<button class="m-btn primary" data-act="close">알겠어요</button>' };
    }
    return { kicker: '', title: '', sub: '', body: '<p>준비 중</p>', foot: '' };
  }
  function syncSettingsUI() {
    const s = sv.settings;
    $$('#modal [data-rng]').forEach((el) => {
      const k = el.dataset.rng;
      const v = k === 'sens' ? s.sens * 100 : s[k] * 100;
      el.value = v;
      const out = $('#val-' + k); if (out) out.textContent = k === 'sens' ? s.sens.toFixed(1) + '×' : Math.round(v);
    });
    $$('#modal .sw').forEach((b) => { const on = !!s[b.dataset.k]; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
    $$('#modal [data-act="quality"]').forEach((b) => b.classList.toggle('on', b.dataset.q === s.quality));
    $$('#modal [data-act="reset1"]').forEach((b) => { b.classList.remove('armed'); b.innerHTML = ICON('i-trash') + '<span>기록 초기화</span>'; });
  }
  function onModalClick(e) {
    const sw = e.target.closest && e.target.closest('.sw');
    if (sw) { const k = sw.dataset.k; sv.settings[k] = !sv.settings[k]; applySettingsToAudio(); saveSoon(); syncSettingsUI(); KA.sfx('ui'); return; }
    if (e.target === $('#modal')) { if (performance.now() - (G.modalOpenedAt || 0) < 400) return; if (G.modal === 'stele' || G.modal === 'status' || G.modal === 'quest' || G.modal === 'guide' || G.modal === 'shop' || G.modal === 'rest') closeModal(); return; }
  }
  document.addEventListener('input', (e) => {
    const el = e.target; if (!el || !el.dataset || !el.dataset.rng) return;
    const k = el.dataset.rng, v = Number(el.value);
    if (k === 'sens') sv.settings.sens = clamp(v / 100, 0.5, 2); else sv.settings[k] = clamp(v / 100, 0, 1);
    const out = $('#val-' + k); if (out) out.textContent = k === 'sens' ? sv.settings.sens.toFixed(1) + '×' : Math.round(v);
    applySettingsToAudio(); saveSoon();
  });
  function onAction(b) {
    if (G.modal && performance.now() - (G.modalOpenedAt || 0) < 320 && b.closest('#modal-body')) return; // 모달이 열린 직후 같은 손가락의 클릭이 새 버튼에 닿는 것을 막는다
    const act = b.dataset.act;
    if (act === 'close') { closeModal(); return; }
    if (act === 'open-status') { openModal('status'); KA.sfx('open'); return; }
    if (act === 'open-quest') { openModal('quest'); KA.sfx('open'); return; }
    if (act === 'open-settings') { openModal('settings'); KA.sfx('open'); return; }
    if (act === 'open-guide') { openModal('guide'); KA.sfx('open'); return; }
    if (act === 'to-title') { saveNow(); hideAllModals(); G.reselect = false; fadeTo(() => { setScreen('title'); refreshTitle(); }); return; }
    if (act === 'to-camp') { hideAllModals(); fadeTo(() => { quickTravelCamp(); }); return; }
    if (act === 'to-select') {
      hideAllModals(); sv.pos = { x: G.pos.x, z: G.pos.z, yaw: G.yaw }; sv.hp = G.hp; saveNow();
      G.reselect = true; fadeTo(() => setScreen('select'));
      return;
    }
    if (act === 'use-potion') { usePotion(); if (G.modal === 'status') openModal('status'); return; }
    if (act === 'quality') { sv.settings.quality = b.dataset.q; applyQuality(b.dataset.q); saveSoon(); syncSettingsUI(); KA.sfx('ui'); return; }
    if (act === 'reset1') {
      if (!b.classList.contains('armed')) { b.classList.add('armed'); b.innerHTML = ICON('i-trash') + '<span>한 번 더 누르면 모두 지워져요</span>'; KA.sfx('ui'); }
      else { try { localStorage.removeItem(SAVE_KEY); } catch (err) {} sv = freshSave(); G.pendingSettings = null; location.reload(); }
      return;
    }
    if (act === 'buy-potion') {
      if (sv.potions >= POTION_MAX || sv.solarite < SHOP_POTION) return;
      sv.solarite -= SHOP_POTION; sv.potions++; KA.sfx('buy'); ribbon('회복약 × 1', '체력을 45만큼 채웠어요 · 남은 회복약 ' + sv.potions + '개', 'i-flask'); saveNow(); openModal('shop'); return;
    }
    if (act === 'buy-upgrade') {
      const price = SHOP_UPGRADE_BASE + sv.upgrade * SHOP_UPGRADE_STEP;
      if (sv.upgrade >= 5 || sv.solarite < price) return;
      sv.solarite -= price; sv.upgrade++; refreshHeroDerived(); KA.sfx('buy'); ribbon('무기 강화 +' + sv.upgrade, '공격력이 3만큼 올랐어요 · 지금 공격력 ' + Math.round(G.atk), 'i-anvil'); saveNow(); openModal('shop'); return;
    }
    if (act === 'dye') {
      const d = DYES.find((x) => x.id === b.dataset.d); if (!d) return;
      const owned = sv.dyes.indexOf(d.id) >= 0;
      if (!owned) { if (sv.solarite < d.price) return; sv.solarite -= d.price; sv.dyes.push(d.id); KA.sfx('buy'); ribbon('망토 염색 — ' + d.name, d.desc, 'i-cloak'); } else { KA.sfx('ui'); }
      sv.dye = d.id; applyDye(); saveNow(); openModal('shop'); return;
    }
    if (act === 'rest-heal') {
      G.hp = G.maxHp; G.st = G.maxSt; G.en = G.maxEn; sv.hp = G.hp; saveNow(); KA.sfx('quest', { p: 0.7 }); closeModal(); banner('휴식', '체력과 기력이 가득 찼어요 — 여정도 기록했어요'); updateHud(); return;
    }
    if (act === 'save') { sv.pos = { x: G.pos.x, z: G.pos.z, yaw: G.yaw }; sv.hp = G.hp; sv.time = G.time; saveNow(); KA.sfx('ui'); toast('기록했어요'); return; }
    if (act === 'time') {
      const tn = b.dataset.t; G.time = tn; sv.time = tn; world.setTime(tn, false); saveNow(); KA.sfx('bell', { p: 0.5 }); openModal('rest'); toast('시간대를 ' + TIME_NAMES[tn] + '으로 바꿨어요'); return;
    }
  }

  /* ───────── HUD · 토스트 · 배너 · 데미지 숫자 ───────── */
  function updateHud() {
    if (!G.hero) return;
    const def = G.hero.def;
    $('#hud-name').textContent = def.name;
    $('#hud-title').textContent = def.title;
    $('#hud-lv').textContent = 'LV ' + sv.lv;
    const hpP = clamp(G.hp / G.maxHp, 0, 1) * 100, stP = clamp(G.st / G.maxSt, 0, 1) * 100, enP = clamp(G.en / G.maxEn, 0, 1) * 100;
    $('#hp-fill').style.width = hpP + '%'; $('#hp-num').textContent = Math.max(0, Math.round(G.hp)) + ' / ' + G.maxHp;
    $('#st-fill').style.width = stP + '%'; $('#en-fill').style.width = enP + '%';
    $('#hp-bar').classList.toggle('low', hpP < 30);
    $('#en-num').textContent = Math.round(G.en);
    $('#hud-solarite-num').textContent = sv.solarite;
    $('#pot-count').textContent = sv.potions;
    $('#btn-potion').classList.toggle('empty', sv.potions <= 0);
    $('#skill-cd').style.height = (G.skSt ? 100 : 0) + '%';
    $('#btn-skill').classList.toggle('ready', G.en >= 25);
    $('#btn-interact').classList.toggle('on', !!G.curInteract);
    $('#interact-label').textContent = G.curInteract ? G.curInteract.label : '상호작용';
    $('#prompt').classList.toggle('on', !!G.curInteract);
    // 퀘스트 트래커
    const sc = sv.seals.filter(Boolean).length, kc = Math.min(QUEST.kills, sv.kills);
    $('#quest-state').textContent = sv.questDone ? '완수' : '진행 중';
    $('#quest-obj').innerHTML =
      '<div class="qo' + (sc >= 3 ? ' done' : '') + '"><i></i><span>봉인 조사 ' + sc + ' / 3</span></div>' +
      '<div class="qo' + (kc >= QUEST.kills ? ' done' : '') + '"><i></i><span>파수꾼 처치 ' + kc + ' / ' + QUEST.kills + '</span></div>';
    document.body.classList.toggle('in-combat', G.combatT > 0);
    document.body.dataset.time = G.time;
  }
  /* 중앙 안내(배너 · 지역 · 황동 띠 · 토스트)를 한 줄로 세워 어느 프레임에도 겹치지 않는다 */
  const NOTICE = { q: [], until: 0, timer: 0, dur: { banner: 2600, region: 3600, ribbon: 2300, toast: 2500 } };
  let ribbonTimer = null, bannerTimer = null;
  function noticeEnqueue(item) {
    if (item.kind === 'region') { for (let i = 0; i < NOTICE.q.length; i++) if (NOTICE.q[i].kind === 'region') { NOTICE.q[i] = item; noticePump(); return; } }
    NOTICE.q.push(item);
    if (NOTICE.q.length > 8) NOTICE.q.splice(0, NOTICE.q.length - 8);
    noticePump();
  }
  function noticePump() {
    if (NOTICE.timer) { clearTimeout(NOTICE.timer); NOTICE.timer = 0; }
    const now = performance.now();
    if (now < NOTICE.until) { NOTICE.timer = setTimeout(() => { NOTICE.timer = 0; noticePump(); }, Math.ceil(NOTICE.until - now) + 40); return; }
    if (!NOTICE.q.length) return;
    const item = NOTICE.q.shift();
    NOTICE.until = now + (NOTICE.dur[item.kind] || 2000);
    if (item.kind === 'banner') showBannerNow(item.title, item.sub);
    else if (item.kind === 'region') showRegionNow(item.zn);
    else if (item.kind === 'ribbon') showRibbonNow(item.title, item.sub, item.icon);
    else if (item.kind === 'toast') showToastNow(item.msg);
    NOTICE.timer = setTimeout(() => { NOTICE.timer = 0; noticePump(); }, Math.ceil(NOTICE.until - now) + 40);
  }
  function toast(msg) { noticeEnqueue({ kind: 'toast', msg }); }
  function ribbon(title, sub, icon) { noticeEnqueue({ kind: 'ribbon', title, sub, icon }); }
  function banner(title, sub) { noticeEnqueue({ kind: 'banner', title, sub }); }
  function showToastNow(msg) {
    const box = $('#toasts'); if (!box) return;
    const el = document.createElement('div'); el.className = 'toast'; el.textContent = msg; box.appendChild(el);
    setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 2400);
  }
  function showRibbonNow(title, sub, icon) {
    const el = $('#ribbon'); if (!el) return;
    $('#ribbon-title').textContent = title; $('#ribbon-sub').textContent = sub || '';
    const ic = $('#ribbon-ic'); if (ic && ic.firstElementChild) ic.firstElementChild.setAttribute('href', '#' + (icon || 'i-star'));
    el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
    clearTimeout(ribbonTimer); ribbonTimer = setTimeout(() => el.classList.remove('on'), 2300);
  }
  function showBannerNow(title, sub) {
    const b = $('#banner'); if (!b) return;
    $('#banner-title').textContent = title; $('#banner-sub').textContent = sub || '';
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
    clearTimeout(bannerTimer); bannerTimer = setTimeout(() => b.classList.remove('show'), 2600);
  }
  /* 몬스터 머리 위 체력바 + 정예 보스 바 */
  const EBAR_POOL = [];
  function initEnemyBars() {
    const box = $('#enemy-bars'); if (!box) return;
    for (let i = 0; i < 18; i++) { const el = document.createElement('div'); el.className = 'ebar'; el.innerHTML = '<i class="ebar-ghost"></i><i class="ebar-fill"></i>'; box.appendChild(el); EBAR_POOL.push({ el, f: el.children[1], g: el.children[0] }); }
  }
  function updateEnemyBars(dt) {
    let n = 0;
    if (G.screen === 'play') {
      const list = [];
      for (const e of G.enemies) {
        if (e.dead || e.kind === 'elite') continue;
        const d = Math.hypot(e.x - G.pos.x, e.z - G.pos.z);
        if (d > 30) continue;
        if (!(e.hp < e.maxHp) && d > 13) continue;
        list.push([d, e]);
      }
      list.sort((a, b) => a[0] - b[0]);
      for (let i = 0; i < list.length && n < EBAR_POOL.length; i++) {
        const d = list[i][0], e = list[i][1], b = EBAR_POOL[n];
        _v.set(e.x, e.y + e.barH, e.z).project(camera);
        if (_v.z > 1 || _v.z < -1) continue;
        const sx = (_v.x * 0.5 + 0.5) * VW, sy = (-_v.y * 0.5 + 0.5) * VH;
        if (sx < -40 || sx > VW + 40 || sy < -20 || sy > VH + 20) continue;
        const w = Math.round(clamp(96 - d * 1.7, 42, 84));
        const hpP = clamp(e.hp / e.maxHp, 0, 1) * 100, ghP = clamp((e.ghost == null ? e.hp : e.ghost) / e.maxHp, 0, 1) * 100;
        const op = e.hp < e.maxHp ? 1 : clamp(1.22 - d / 12, 0, 0.82);
        b.el.style.left = Math.round(sx) + 'px'; b.el.style.top = Math.round(sy) + 'px';
        b.el.style.width = w + 'px'; b.el.style.opacity = op.toFixed(2);
        b.f.style.width = hpP + '%'; b.g.style.width = ghP + '%';
        n++;
      }
    }
    for (let i = n; i < EBAR_POOL.length; i++) EBAR_POOL[i].el.style.opacity = '0';
    const bb = $('#bossbar');
    if (bb) {
      let show = false;
      const elite = G.enemies.find((e) => e.kind === 'elite');
      if (elite && G.screen === 'play') {
        const d = Math.hypot(elite.x - G.pos.x, elite.z - G.pos.z);
        show = !elite.dead && d < 34 && G.deadT <= 0 && !G.modal;
        if (show) {
          const hpP = clamp(elite.hp / elite.maxHp, 0, 1);
          if (G.eliteGhost < hpP) G.eliteGhost = hpP; else G.eliteGhost = Math.max(hpP, G.eliteGhost - 0.22 * dt);
          $('#bb-fill').style.width = (hpP * 100).toFixed(1) + '%';
          $('#bb-ghost').style.width = (G.eliteGhost * 100).toFixed(1) + '%';
        }
      }
      bb.classList.toggle('on', show);
      document.body.classList.toggle('boss-on', show);
    }
  }
  function addDmgNum(x, y, z, text, cls) {
    let el = G.dmgPool.find((d) => !d.busy);
    if (!el) { const div = document.createElement('div'); div.className = 'dmgnum'; $('#dmg-layer').appendChild(div); el = { el: div, busy: false, t: 0, x: 0, y: 0, z: 0, life: 0.8 }; G.dmgPool.push(el); }
    el.busy = true; el.t = 0; el.life = 0.85; el.x = x + (Math.random() - 0.5) * 0.5; el.y = y; el.z = z; el.step = 0;
    el.el.textContent = text; el.el.className = 'dmgnum ' + (cls || 'hit');
  }
  const _v = new T.Vector3();
  function updateDmgNums(dt) {
    for (const d of G.dmgPool) {
      if (!d.busy) continue;
      d.t += dt; const k = d.t / d.life;
      if (k >= 1) { d.busy = false; d.el.style.opacity = '0'; continue; }
      _v.set(d.x, d.y + k * 1.1, d.z).project(camera);
      if (_v.z > 1) { d.el.style.opacity = '0'; continue; }
      const sx = (_v.x * 0.5 + 0.5) * VW, sy = (-_v.y * 0.5 + 0.5) * VH;
      d.el.style.transform = 'translate(' + Math.round(sx) + 'px,' + Math.round(sy) + 'px) translate(-50%,-50%) scale(' + (0.7 + Math.min(1, k * 6) * 0.4) + ')';
      d.el.style.opacity = String(k < 0.7 ? 1 : (1 - k) / 0.3);
    }
  }

  /* ───────── 플레이 업데이트 ───────── */
  function updatePlay(dt) {
    const def = G.hero.def;
    const playing = G.screen === 'play' && !G.modal && G.deadT <= 0;
    G.playTime += dt; sv.playTime = (sv.playTime || 0) + dt;
    // 타이머
    if (G.comboTimer > 0) { G.comboTimer -= dt; if (G.comboTimer <= 0 && !G.atkSt) G.comboIdx = 0; }
    if (G.iframeT > 0) G.iframeT -= dt;
    if (G.hurtT > 0) G.hurtT -= dt;
    if (G.combatT > 0) G.combatT -= dt;
    // 이동 입력 · 달리기 판정 (PC Shift 홀드 / 모바일 조이스틱 끝까지 밀기)
    const mv = playing ? moveInput() : { x: 0, z: 0, len: 0 };
    const joyFull = G.joy.active && (G.joyLen || 0) > 0.93;
    const keySprint = !!(G.keys.ShiftLeft || G.keys.ShiftRight) && (performance.now() - (G.shiftDownAt || 0) > 160);
    G.sprint = !!(playing && G.onGround && !G.atkSt && !G.skSt && !G.dodgeSt && mv.len > 0.25 && (keySprint || joyFull) && G.st > 1.5);
    // 기력·스태미나 (달리면 스태미나 소모)
    if (G.sprint) G.st = Math.max(0, G.st - dt * 15);
    else G.st = Math.min(G.maxSt, G.st + dt * (def.speed * 2.6));
    if (!G.skSt) G.en = Math.min(G.maxEn, G.en + dt * def.energyRegen);
    G.moveAmt = lerp(G.moveAmt, (mv.len > 0 && !G.atkSt && !G.skSt ? 1 : 0) * (mv.len || 0), Math.min(1, dt * 10));
    let spd = 0;
    if (playing && G.dodgeSt) {
      const d = G.dodgeSt; d.t += dt; const k = d.t / d.dur;
      const v = d.dist / d.dur * (1 - k * 0.55);
      G.pos.x += d.dx * v * dt; G.pos.z += d.dz * v * dt; G.yaw = Math.atan2(d.dx, d.dz);
      if (d.t >= 1) G.dodgeSt = null;
      spd = 6;
    } else if (playing && mv.len > 0) {
      const slow = G.atkSt ? 0.28 : (G.skSt ? 0.35 : (G.onGround ? 1 : 0.82));
      spd = def.speed * slow * (mv.len > 0.95 ? 1 : mv.len + 0.15) * (G.sprint ? 1.45 : 1);
      G.pos.x += mv.x * spd * dt; G.pos.z += mv.z * spd * dt;
      const ty = Math.atan2(mv.x, mv.z);
      G.yaw += angDiff(ty, G.yaw) * Math.min(1, dt * (G.sprint ? 16 : 13));
    }
    // 카린 — 바람칼날 돌진
    if (playing && G.skDash) {
      const d = G.skDash; d.t += dt; const k = d.t / d.dur;
      if (k >= 1) G.skDash = null;
      else { const v = d.dist / d.dur * (1 - k * 0.35); G.pos.x += d.dx * v * dt; G.pos.z += d.dz * v * dt; spd = Math.max(spd, 6.5); }
    }
    // 넉백 속도
    if (G.vel.lengthSq() > 0.001) { G.pos.x += G.vel.x * dt; G.pos.z += G.vel.z * dt; G.vel.multiplyScalar(Math.max(0, 1 - dt * 8)); }
    // 충돌체 해소
    for (const c of world.colliders) {
      const dx = G.pos.x - c.x, dz = G.pos.z - c.z, d = Math.hypot(dx, dz), rr = c.r + 0.42;
      if (d < rr && d > 0.0001) { const push = (rr - d) * (c.soft ? 0.6 : 1); G.pos.x += dx / d * push; G.pos.z += dz / d * push; }
    }
    // 월드 경계 (모래폭풍)
    const rr = Math.hypot(G.pos.x, G.pos.z);
    if (rr > KW.WORLD_R - 1.5) { const k = (KW.WORLD_R - 1.5) / rr; G.pos.x *= k; G.pos.z *= k; if (!G._stormWarn || G.t - G._stormWarn > 6) { G._stormWarn = G.t; toast('모래폭풍이 길을 막고 있어요 — 사구 안쪽으로 돌아가요'); KA.sfx('dodge', { p: 0.4 }); } }
    // 중력 · 점프 체공 · 착지
    const groundY = KW.DUNE.h(G.pos.x, G.pos.z);
    if (!G.onGround) {
      G.vy -= 19 * dt; G.airY += G.vy * dt;
      if (G.airY <= 0) {
        G.airY = 0; G.vy = 0; G.onGround = true; G.landT = 0.2;
        KA.sfx('step', { p: 0.32 });
        for (let i = 0; i < 8; i++) { const a = Math.random() * 6.28; world.fx.emit({ x: G.pos.x + Math.cos(a) * 0.35, y: groundY + 0.08, z: G.pos.z + Math.sin(a) * 0.35, vx: Math.cos(a) * 2.2, vy: 0.5 + Math.random() * 0.8, vz: Math.sin(a) * 2.2, life: 0.45, size: 0.4, size1: 1.1, color: 0xe8d0a4, op: 0.42, add: false, map: KW.tex.soft, grav: 1.6 }); }
      }
    }
    if (G.landT > 0) G.landT = Math.max(0, G.landT - dt);
    G.pos.y = groundY + G.airY;
    // 걷기 위상
    if (spd > 0.1 && G.onGround) G.phase += dt * spd * 1.55;
    // 공격 진행
    if (G.atkSt) {
      const a = G.atkSt; a.t += dt; const k = a.t / a.dur;
      if (!a.hit && k >= 0.4) { a.hit = true; doAttackHit(a.combo); }
      if (k >= 1) { const q = a.queue, c = a.combo; G.atkSt = null; if (q) startAttack((c + 1) % 3); }
    }
    // 기술 진행
    if (G.skSt) {
      const s = G.skSt; s.t += dt; const k = s.t / s.dur;
      const fireAt = s.type === 'spin' ? 0.5 : (s.type === 'wind' ? 0.28 : 0.34);
      if (!s.fired && k >= fireAt) { s.fired = true; fireSkill(s.type); }
      if (k >= 1) G.skSt = null;
    }
    // 구역 판정 · 지역 배너
    const zn = zoneAt(G.pos.x, G.pos.z);
    if (!G.zone || zn.id !== G.zone.id) { G.zone = zn; G.zoneT = 0.5; }
    if (G.zoneT > 0 && G.deadT <= 0) { G.zoneT -= dt; if (G.zoneT <= 0 && (G.t - (G.zoneShownAt == null ? -99 : G.zoneShownAt)) > 5) { G.zoneShownAt = G.t; showRegion(G.zone); } }
    // 상호작용 대상
    G.curInteract = playing ? findInteract() : null;
    if (G.curInteract) {
      const it = G.curInteract, k = it.kind;
      const hy = KW.DUNE.h(it.x, it.z) + (k === 'fire' ? 2.6 : k === 'seal' ? 5.9 : k === 'stele' ? 3.6 : k === 'crystal' ? 3.0 : 3.4);
      _v.set(it.x, hy, it.z).project(camera);
      if (_v.z < 1) {
        const sx = clamp((_v.x * 0.5 + 0.5) * VW, 104, VW - 104), sy = clamp((-_v.y * 0.5 + 0.5) * VH, 168, VH - 110);
        const pr = $('#prompt'); pr.style.left = Math.round(sx) + 'px'; pr.style.top = Math.round(sy) + 'px';
      }
    }
    // 발자국 · 모래 먼지
    if (spd > 1 && playing && G.onGround) {
      G.stepT -= dt;
      if (G.stepT <= 0) {
        G.stepT = (def.style === 'great' ? 0.4 : 0.31) * (G.sprint ? 0.72 : 1); KA.sfx('step', { p: G.sprint ? 0.68 : 0.5 });
        world.fx.emit({ x: G.pos.x + (Math.random() - 0.5) * 0.3, y: G.pos.y + 0.08, z: G.pos.z + (Math.random() - 0.5) * 0.3, vx: (Math.random() - 0.5) * 1.2, vy: 0.5 + Math.random() * 0.6, vz: (Math.random() - 0.5) * 1.2, life: 0.5, size: 0.3, size1: G.sprint ? 1.15 : 0.75, color: 0xe8cf9e, op: G.sprint ? 0.6 : 0.42, add: false, map: KW.tex.soft, grav: 1.4 });
        if (G.sprint) for (let k = 0; k < 3; k++) world.fx.emit({ x: G.pos.x - Math.sin(G.yaw) * 0.3 + (Math.random() - 0.5) * 0.5, y: G.pos.y + 0.1 + Math.random() * 0.3, z: G.pos.z - Math.cos(G.yaw) * 0.3 + (Math.random() - 0.5) * 0.5, vx: -Math.sin(G.yaw) * 1.6 + (Math.random() - 0.5), vy: 0.6 + Math.random() * 0.7, vz: -Math.cos(G.yaw) * 1.6 + (Math.random() - 0.5), life: 0.55, size: 0.5, size1: 1.35, color: 0xecd6a8, op: 0.5, add: false, map: KW.tex.soft, grav: 1.1 });
      }
    }
    // 바람에 날리는 모래
    G.windT -= dt;
    if (G.windT <= 0) {
      G.windT = 0.11;
      const a = Math.random() * 6.28, r = 3 + Math.random() * 12;
      const x = G.pos.x + Math.cos(a) * r, z = G.pos.z + Math.sin(a) * r;
      world.fx.emit({ x, y: KW.DUNE.h(x, z) + 0.3 + Math.random() * 2.2, z, vx: 2.4 + Math.random() * 1.4, vy: 0.08, vz: 1.1 + Math.random() * 0.8, life: 1.5, size: 0.8, size1: 1.6, color: G.time === 'night' ? 0x9fb0d8 : 0xffe8bc, op: G.time === 'night' ? 0.16 : 0.26, add: false, map: KW.tex.soft });
    }
    // 모닥불 불똥
    const fdist = Math.hypot(G.pos.x - 0.5, G.pos.z - 3.2);
    if (fdist < 26 && Math.random() < dt * 22) {
      const fy = KW.DUNE.h(0.5, 3.2) + 0.7;
      world.fx.emit({ x: 0.5 + (Math.random() - 0.5) * 0.5, y: fy, z: 3.2 + (Math.random() - 0.5) * 0.5, vx: (Math.random() - 0.5) * 0.7 + 0.3, vy: 1.5 + Math.random() * 1.6, vz: (Math.random() - 0.5) * 0.7 + 0.2, life: 1.1 + Math.random() * 0.8, size: 0.2, size1: 0.0, color: Math.random() > 0.4 ? 0xffb24a : 0xff7a2a, op: 0.95, grav: -0.6 });
    }
    // 결정 반짝임
    for (const c of world.crystals) {
      const d = Math.hypot(c.x - G.pos.x, c.z - G.pos.z);
      if (d < 24 && c.respawn <= 0 && Math.random() < dt * 5) world.fx.emit({ x: c.x + (Math.random() - 0.5) * 1.2, y: c.y + 0.5 + Math.random() * 1.8, z: c.z + (Math.random() - 0.5) * 1.2, vx: 0, vy: 0.5, vz: 0, life: 0.9, size: 0.26, size1: 0.0, color: Math.random() > 0.5 ? 0x8ff2e6 : 0xffd888, op: 0.9 });
      if (c.respawn > 0) c.respawn -= dt;
    }
    // 적·투사체
    updateEnemies(dt); updateProjectiles(dt);
    // 주인공 애니메이션
    G.hero.g.position.set(G.pos.x, G.pos.y, G.pos.z);
    G.hero.g.rotation.y = G.yaw;
    const st = { move: G.moveAmt, phase: G.phase, attack: G.atkSt ? { k: G.atkSt.t / G.atkSt.dur, combo: G.atkSt.combo } : null, skill: G.skSt ? { k: G.skSt.t / G.skSt.dur, type: G.skSt.type } : null, dodge: G.dodgeSt ? G.dodgeSt.t / G.dodgeSt.dur : null, hurt: clamp(G.hurtT / 0.35, 0, 1), dead: G.deadT > 0, air: G.onGround ? 0 : clamp(G.airY / 1.05, 0.15, 1), sprint: G.sprint ? 1 : 0, landing: clamp(G.landT / 0.2, 0, 1) };
    G.hero.animate(dt, G.t, st);
    // 자동 저장
    G.saveTick += dt;
    if (G.saveTick > 4) { G.saveTick = 0; sv.pos = { x: G.pos.x, z: G.pos.z, yaw: G.yaw }; sv.hp = G.hp; sv.time = G.time; saveSoon(); }
  }

  /* ───────── 카메라 ───────── */
  function camRight(out) { out.set(Math.cos(G.camYaw), 0, -Math.sin(G.camYaw)); return out; }
  const _t1 = new T.Vector3(), _t2 = new T.Vector3(), _t3 = new T.Vector3();
  const CAM = { radius: 0.36, minBoom: 0.5, skin: 0.09, groundClear: 1.1, pivotY: 1.15, lookY: 1.42, terrainStep: 18 };
  /* 시점(플레이어)에서 목표 카메라까지: 유적 기둥·봉인 비석·아치·천막 등 3D 장애물 원통과 지형(+1.1m)을 훑어 허용 거리를 구한다 */
  function solveCameraBoom(px, py, pz, dx, dy, dz, maxDist) {
    let allowed = maxDist;
    const blockers = world.camBlockers || [];
    const a = dx * dx + dz * dz;
    if (a > 1e-6) {
      for (let i = 0; i < blockers.length; i++) {
        const b = blockers[i];
        const ox = px - b.x, oz = pz - b.z;
        const half = b.r + CAM.radius;
        const cq = ox * ox + oz * oz - half * half;
        const bq = 2 * (ox * dx + oz * dz);
        const disc = bq * bq - 4 * a * cq;
        if (disc <= 0) continue;
        const sq = Math.sqrt(disc);
        let tA = (-bq - sq) / (2 * a), tB = (-bq + sq) / (2 * a);
        if (cq <= 0) tA = 0;         // 시점이 이미 원통 안(플레이어가 구조물에 바짝 붙음)이면 지금부터 막힌 것으로 본다
        if (tA < 0) tA = 0;
        if (tB < 0 || tA > allowed) continue;
        if (tB > allowed) tB = allowed;
        const yA = py + dy * tA, yB = py + dy * tB;
        const ymin = b.y0 - CAM.radius, ymax = b.y1 + CAM.radius;
        if (Math.max(yA, yB) < ymin || Math.min(yA, yB) > ymax) continue;
        let tHit = tA;
        if (Math.abs(dy) > 1e-5) { const tY = dy > 0 ? (ymin - py) / dy : (ymax - py) / dy; if (tY > tA) tHit = Math.min(tB, tY); }
        if (tHit < allowed) allowed = Math.max(0, tHit - CAM.skin);
      }
    }
    const steps = CAM.terrainStep;
    for (let i = 1; i <= steps; i++) {
      const t = allowed * i / steps;
      const x = px + dx * t, y = py + dy * t, z = pz + dz * t;
      if (y < KW.DUNE.h(x, z) + CAM.groundClear) { allowed = Math.max(0, allowed * (i - 1) / steps); break; }
    }
    return Math.max(0, allowed);
  }
  function updateCamera(dt) {
    if (G.screen === 'title') {
      G.orbitA += dt * 0.04;
      const a = G.orbitA, cy = world.campY;
      const cx = Math.sin(a) * 31, cz = Math.cos(a) * 31, ch = 6.4 + Math.sin(a * 0.7) * 1.2;
      camera.position.set(cx, KW.DUNE.h(cx, cz) + ch, cz);
      camera.lookAt(0, cy + 4.6, 0);
      camera.fov = 54; camera.updateProjectionMatrix();
      return;
    }
    if (G.screen === 'select') {
      const hp = G.hero.g.position;
      G.hero.g.rotation.y += dt * 0.5;
      // 캠프에서 멀리 떨어진 트인 사구 무대. 지형 높이를 고정하고 시선은 고대 유적 원경으로 향한다
      const cx = hp.x + SELECT_STAGE.camX, cz = hp.z + SELECT_STAGE.camZ;
      let cy = hp.y + SELECT_STAGE.camH;
      const floor = KW.DUNE.h(cx, cz) + CAM.groundClear;
      if (cy < floor) cy = floor;
      camera.position.set(cx, cy, cz);
      _t1.set(hp.x, hp.y + SELECT_STAGE.lookY, hp.z);
      camera.lookAt(_t1); camera.updateMatrixWorld();
      const aspect = VW / VH;
      if (aspect > 1.2) {
        // 화면 폭과 무관하게 영웅을 오른쪽 66% 자리에 세운다 (좌측 패널 공간 확보)
        const halfTan = Math.tan((SELECT_STAGE.fov * Math.PI / 180) / 2) * aspect;
        const dist = camera.position.distanceTo(_t1);
        const shift = dist * (2 * SELECT_STAGE.heroFrac - 1) * halfTan;
        const fwd = _t2.copy(_t1).sub(camera.position).normalize();
        const right = _t3.crossVectors(fwd, camera.up).normalize();
        _t1.addScaledVector(right, -shift);
        camera.lookAt(_t1);
      }
      camera.fov = SELECT_STAGE.fov; camera.updateProjectionMatrix();
      return;
    }
    // play
    if (G.t - G.lastCamInput > 1.4 && (G.moveAmt > 0.3 || (G.combatT > 0 && G.enemies.some((e) => !e.dead && Math.hypot(e.x - G.pos.x, e.z - G.pos.z) < 9)))) {
      const want = G.yaw + Math.PI; // 카메라가 플레이어 뒤에 오도록
      G.camYaw += angDiff(want, G.camYaw) * Math.min(1, dt * 1.5);
    }
    const cp = Math.cos(G.camPitch), sp = Math.sin(G.camPitch);
    const maxBoom = G.camDist;
    const dirX = Math.sin(G.camYaw) * cp, dirY = sp, dirZ = Math.cos(G.camYaw) * cp;
    const px = G.pos.x, py = G.pos.y + CAM.pivotY, pz = G.pos.z;
    const allowed = solveCameraBoom(px, py, pz, dirX, dirY, dirZ, maxBoom);
    // 장애물 앞으로는 즉시 당기고, 막힘이 풀리면 부드럽게 되돌아온다
    if (allowed < G.camBoom) G.camBoom = allowed;
    else G.camBoom += (allowed - G.camBoom) * (1 - Math.exp(-5.5 * dt));
    G.camBoom = clamp(G.camBoom, Math.min(CAM.minBoom, maxBoom), maxBoom);
    let sx = 0, sy = 0;
    if (G.shake > 0.001) { const k = G.shake * (sv.settings.shake ? 1 : 0); sx = (Math.random() - 0.5) * k * 0.5; sy = (Math.random() - 0.5) * k * 0.5; G.shake *= Math.pow(0.001, dt); if (G.shake < 0.01) G.shake = 0; }
    const boom = G.camBoom;
    camera.position.set(px + dirX * boom + sx, py + dirY * boom + sy, pz + dirZ * boom);
    const minY = KW.DUNE.h(camera.position.x, camera.position.z) + CAM.groundClear;
    if (camera.position.y < minY) camera.position.y = minY;
    camera.lookAt(G.pos.x + sx * 0.3, G.pos.y + CAM.lookY + sy * 0.3, G.pos.z);
    if (G.hero) G.hero.g.visible = boom > 0.82;
    const targetFov = 54 + (G.sprint ? 5 : 0) + (G.skSt && G.skSt.type === 'wind' ? 3 : 0);
    G.fov += (targetFov - G.fov) * Math.min(1, dt * 6);
    camera.fov = G.fov; camera.updateProjectionMatrix();
  }

  function updateAudio(dt) {
    G.ambT -= dt;
    if (G.ambT > 0) return;
    G.ambT = 0.35;
    if (G.screen !== 'play') { KA.setAmbience({ wind: 0.35, cold: G.screen === 'select' ? 0.15 : 0, fire: 0.2 }); return; }
    const night = G.time === 'night';
    const fdist = Math.hypot(G.pos.x - 0.5, G.pos.z - 3.2);
    const nearCamp = Math.hypot(G.pos.x, G.pos.z) < 27;
    const nearRuin = world.seals.some((s) => Math.hypot(s.worldX - G.pos.x, s.worldZ - G.pos.z) < 20) || world.steles.some((s) => Math.hypot(s.x - G.pos.x, s.z - G.pos.z) < 12);
    const rr = Math.hypot(G.pos.x, G.pos.z);
    KA.setAmbience({ wind: 0.3 + G.moveAmt * 0.25, cold: night ? 0.5 : (nearRuin ? 0.25 : 0), fire: clamp(1 - fdist / 18, 0, 1) * 0.9, storm: clamp((rr - 95) / 20, 0, 1) });
    if (G.combatT > 0) KA.setPool('combat');
    else if (nearCamp || night || nearRuin) KA.setPool('ruins');
    else KA.setPool('dunes');
  }

  /* ───────── 메인 루프 ───────── */
  let lastT = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const real = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000)); lastT = now;
    G.t += real;
    let dt = real;
    if (G.hitstop > 0) { G.hitstop -= real; dt = 0.0001; }
    if (G.screen === 'play') {
      if (G.modal) { G.moveAmt = lerp(G.moveAmt, 0, Math.min(1, dt * 10)); }
      updatePlay(dt);
    } else {
      // 타이틀/선택: 주인공 호흡·망토
      if (G.hero) { G.hero.animate(dt, G.t, { move: 0.0, phase: 0, attack: null, skill: null, dodge: null, hurt: 0, dead: false }); }
      world.fx.update(dt);
    }
    world.update(dt, G.t, G.screen === 'play' ? G.pos : null);
    updateCamera(real);
    updateCompass();
    updateDmgNums(real);
    updateEnemyBars(real);
    updateAudio(dt);
    updateHud();
    renderer.render(scene, camera);
  }

  /* ───────── QA · 디버그 훅 ───────── */
  window.__kalima = {
    G, get world() { return world; }, sv: () => sv, get camera() { return camera; }, get scene() { return scene; }, get renderer() { return renderer; },
    state() {
      return {
        screen: G.screen, modal: G.modal, char: G.heroKey, lv: sv.lv, xp: sv.xp, solarite: sv.solarite, potions: sv.potions, upgrade: sv.upgrade, dye: sv.dye, seals: sv.seals.slice(), kills: sv.kills, questDone: sv.questDone,
        hp: Math.round(G.hp), maxHp: G.maxHp, atk: Math.round(G.atk * 10) / 10, st: Math.round(G.st), en: Math.round(G.en), time: G.time,
        pos: { x: Math.round(G.pos.x * 100) / 100, y: Math.round(G.pos.y * 100) / 100, z: Math.round(G.pos.z * 100) / 100 }, yaw: Math.round(G.yaw * 100) / 100,
        enemiesAlive: G.enemies.filter((e) => !e.dead).length, enemiesNear: G.enemies.filter((e) => !e.dead && Math.hypot(e.x - G.pos.x, e.z - G.pos.z) < 12).map((e) => ({ id: e.id, kind: e.kind, hp: e.hp, d: Math.round(Math.hypot(e.x - G.pos.x, e.z - G.pos.z)) })),
        interact: G.curInteract ? G.curInteract.kind + ':' + G.curInteract.id : null, projs: G.projs.length, quality: G.quality, settings: Object.assign({}, sv.settings), dmgPool: G.dmgPool.length,
        camYaw: Math.round(G.camYaw * 1000) / 1000, zone: G.zone ? G.zone.id : null, deadShown: !!G.deadShown, deadT: G.deadT, reselect: !!G.reselect, combatT: Math.round((G.combatT || 0) * 10) / 10,
        camPitch: Math.round(G.camPitch * 1000) / 1000, airY: +(G.airY || 0).toFixed(2), onGround: G.onGround !== false, sprint: !!G.sprint, locked: !!G.pointerLocked, fov: Math.round(G.fov || 54),
      };
    },
    tp(x, z) { G.pos.set(x, KW.DUNE.h(x, z), z); G.airY = 0; G.vy = 0; G.onGround = true; G.skDash = null; if (G.screen === 'play') { sv.pos = { x, z, yaw: G.yaw }; } },
    face(yaw) { G.yaw = yaw; G.camYaw = yaw + Math.PI; },
    setScreen, openModal, closeModal, pressAttack, pressSkill, pressDodge, pressJump, doInteract, usePotion,
    setSprint(on) { G.sprintKey = !!on; if (on) { G.keys.ShiftLeft = true; G.shiftDownAt = performance.now() - 999; } else { G.keys.ShiftLeft = false; G.shiftDownAt = 0; } },
    lockRequest() { requestPointerLock(); },
    setTime(t) { G.time = t; sv.time = t; world.setTime(t, false); },
    unlock() { KA.unlock(); },
    giveSol(n) { sv.solarite += n; updateHud(); },
    hurt(n) { G.iframeT = 0; G.deadT = 0; damagePlayer(n, G.pos.x + 1.2, G.pos.z); },
    revive() { reviveAtCamp(); },
    loading() { return G.loading || null; },
    enemies() { return G.enemies.map((e) => ({ id: e.id, kind: e.kind, x: e.x, z: e.z, hp: e.hp, state: e.state, dead: e.dead })); },
    audio: () => KA.state(),
    fonts() { try { return Array.from(document.fonts).filter((f) => f.status === 'loaded').map((f) => f.family + ' ' + f.weight); } catch (e) { return []; } },
    debugKill(n) { let c = 0; for (const e of G.enemies) { if (!e.dead && c < (n || 1)) { hurtEnemy(e, 9999, 0, 1, 0, true); c++; } } },
    prologue() { return prologueState ? { i: prologueState.i, n: PROLOGUE_LINES.length } : null; },
    skipPrologue() { if (prologueState) prologueState.finish(); },
    notice() { return { q: NOTICE.q.length, busy: performance.now() < NOTICE.until }; },
    boom() { return G.camBoom; },
    ebarCount() { return EBAR_POOL.filter((b) => parseFloat(b.el.style.opacity || '0') > 0.05).length; },
    setQuality(q) { applyQuality(q); },
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
