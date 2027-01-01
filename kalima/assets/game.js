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
    { id: 'default', name: '본래 빛', price: 0, hex: null, desc: '순례자의 원래 망토' },
    { id: 'teal', name: '단청', price: 80, hex: 0x2e8f8a, desc: '오아시스 물빛 단청' },
    { id: 'crimson', name: '홍토', price: 80, hex: 0xb23a2a, desc: '붉은 흙의 홍토' },
    { id: 'gold', name: '황금', price: 90, hex: 0xd9a441, desc: '두 태양의 황금' },
    { id: 'obsidian', name: '흑요석', price: 90, hex: 0x2a2420, desc: '유적의 흑요석' },
  ];
  const SHOP_UPGRADE_BASE = 100, SHOP_UPGRADE_STEP = 60, SHOP_POTION = 60, POTION_MAX = 5;
  const TIME_NAMES = { day: '뜨거운 낮', dusk: '황혼', night: '별밤' };
  const TIME_ICON = { day: 'i-sun', dusk: 'i-dusk', night: 'i-moon' };
  const QUEST = { title: '유적의 봉인', desc: '메마른 땅 세 곳에 잠든 봉인을 조사하고, 이를 지키는 파수꾼을 처치하라.', seals: 3, kills: 4, reward: 150 };

  const ZONES = [
    { id: 'camp', r: 34, x: 0, z: 0, kicker: '구역', title: '유목민 전초기지', sub: '오아시스 캠프 · 모닥불과 행상인' },
    { id: 'ruinA', r: 26, x: -54, z: -44, kicker: '유적', title: '고대 유적', sub: '서쪽 봉인 · 잠든 아치' },
    { id: 'ruinB', r: 26, x: 60, z: -32, kicker: '유적', title: '고대 유적', sub: '북동 봉인 · 부서진 신전' },
    { id: 'ruinC', r: 26, x: 14, z: 72, kicker: '유적', title: '고대 유적', sub: '남쪽 봉인 · 침묵의 제단' },
    { id: 'dunes', r: 999, x: 0, z: 0, kicker: '구역', title: '황금 사구', sub: '두 태양의 평원' },
  ];
  function zoneAt(x, z) { for (const zn of ZONES) { if (Math.hypot(x - zn.x, z - zn.z) < zn.r) return zn; } return ZONES[ZONES.length - 1]; }
  function showRegion(zn) {
    const el = $('#region'); if (!el) return;
    el.querySelector('.rg-kicker').textContent = zn.kicker; $('#region-title').textContent = zn.title; $('#region-sub').textContent = zn.sub;
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  }
  const ENEMY_DEFS = [
    { kind: 'drone', x: -44, z: -34, home: 'ruinA' }, { kind: 'drone', x: -60, z: -50, home: 'ruinA' }, { kind: 'soldier', x: -50, z: -54, home: 'ruinA' }, { kind: 'soldier', x: -62, z: -38, home: 'ruinA' },
    { kind: 'drone', x: 50, z: -22, home: 'ruinB' }, { kind: 'soldier', x: 67, z: -38, home: 'ruinB' }, { kind: 'drone', x: 64, z: -25, home: 'ruinB' },
    { kind: 'soldier', x: 8, z: 64, home: 'ruinC' }, { kind: 'drone', x: 21, z: 80, home: 'ruinC' }, { kind: 'soldier', x: 22, z: 66, home: 'ruinC' },
    { kind: 'drone', x: -30, z: 22, home: 'field' }, { kind: 'soldier', x: 33, z: 10, home: 'field' },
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
    camYaw: Math.PI, camPitch: 0.44, camDist: 6.6, camShift: 0,
    atkSt: null, skSt: null, dodgeSt: null, comboTimer: 0, comboIdx: 0, hurtT: 0, iframeT: 0, deadT: 0,
    hitstop: 0, shake: 0, combatT: 0, time: 'day', t: 0, playTime: 0, lastCamInput: -10,
    enemies: [], projs: [], slashes: [], dmgPool: [], enemiesBuilt: false,
    curInteract: null, interactHold: 0, stepT: 0, windT: 0, ambT: 0, saveTick: 0, toastT: 0, fade: 0,
    keys: {}, joy: { active: false, id: null, ox: 0, oy: 0, dx: 0, dy: 0 }, camDrag: { active: false, id: null, x: 0, y: 0, moved: 0, t: 0, button: 0, downX: 0, downY: 0 },
    orbitA: 0.35, selA: 0, firstPlayHint: false,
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
    renderer.setClearColor(0x2c6ba6, 1);
    scene = new T.Scene();
    camera = new T.PerspectiveCamera(54, 1, 0.1, 950);
    world = KW.buildWorld(scene);
    sv = loadSave() || freshSave();
    G.time = sv.time || 'day';
    applySettingsToAudio();
    bindUI();
    initCompass();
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
          if (G.screen === 'play') ribbon('화면을 다시 그렸다', '사구가 잠시 숨을 고르다 돌아왔다', 'i-eye');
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
  async function boot() {
    const fill = $('#ld-fill'), pct = $('#ld-pct'), step = $('#ld-step'), lore = $('#ld-lore'), el = $('#loading');
    if (lore) lore.textContent = LORE[Math.floor(Math.random() * LORE.length)];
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
    const Q = { low: { pr: 0.8, shadow: false, aa: false }, mid: { pr: 1.25, shadow: false, aa: false }, high: { pr: 2, shadow: true, aa: true } }[q] || { pr: 1.25, shadow: false };
    G.quality = q; sv.settings.quality = q;
    const pr = Math.min(window.devicePixelRatio || 1, Q.pr);
    renderer.setPixelRatio(pr);
    renderer.shadowMap.enabled = !!Q.shadow;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    world.lights.sun.castShadow = !!Q.shadow;
    world.lights.sun.shadow.mapSize.set(Q.shadow ? 512 : 256, Q.shadow ? 512 : 256);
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
    scene.add(G.hero.g);
    // 화면별 무대 위치 (선택 화면에서 캐릭터를 바꿔도 같은 사구 위에 서도록)
    if (G.screen === 'select') { G.hero.g.position.set(-30, KW.DUNE.h(-30, 30), 30); G.hero.g.rotation.y = 0.4; }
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
      G.hero.g.position.set(-30, KW.DUNE.h(-30, 30), 30); G.hero.g.rotation.y = 0.4;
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
      G.camYaw = G.yaw + Math.PI; G.camPitch = 0.42; G.camDist = 6.6;
      G.deadT = 0; G.deadShown = false; G.combatT = 0; G.iframeT = 1.2; G.vel.set(0, 0, 0);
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
      const d = defs[i], obj = d.kind === 'drone' ? KC.buildDrone() : KC.buildSoldier();
      const y = KW.DUNE.h(d.x, d.z);
      obj.g.position.set(d.x, y, d.z);
      scene.add(obj.g);
      const maxHp = d.kind === 'drone' ? 52 : 86;
      const e = { id: i, kind: d.kind, x: d.x, z: d.z, y, hx: d.x, hz: d.z, yaw: Math.random() * 6.28, hp: maxHp, maxHp, radius: d.kind === 'drone' ? 0.85 : 0.85,
        state: 'idle', t: 0, cool: Math.random() * 1.5, dead: false, respawn: 0, obj, phase: Math.random() * 6, move: 0, flash: 0, kb: new T.Vector3(), wind: 0, hitT: 0 };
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
        if (e.respawn <= 0) { e.dead = false; e.hp = e.maxHp; e.x = e.hx; e.z = e.hz; e.state = 'idle'; e.cool = 1.5; o.g.visible = true; o.g.scale.setScalar(1); o.g.rotation.set(0, 0, 0); e.obj.g.position.set(e.x, KW.DUNE.h(e.x, e.z), e.z); }
        continue;
      }
      const dx = p.x - e.x, dz = p.z - e.z, dist = Math.hypot(dx, dz);
      const tx = dx / (dist || 1), tz = dz / (dist || 1);
      let wantMove = 0, dirx = 0, dirz = 0;
      const aggroR = e.home === 'field' ? 12 : 15;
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
        } else {
          if (dist > 2.25) { dirx = tx; dirz = tz; wantMove = 1; }
          if (e.state === 'chase' && e.cool <= 0 && dist < 3.3) { e.state = 'wind'; e.t = 0; }
        }
      }
      if (e.state === 'wind') {
        e.t += dt; e.wind = clamp(e.t / (e.kind === 'drone' ? 0.72 : 0.55), 0, 1);
        e.yaw += angDiff(Math.atan2(tx, tz), e.yaw) * Math.min(1, dt * 6);
        if (e.t >= (e.kind === 'drone' ? 0.72 : 0.55)) { enemyStrike(e, dist, tx, tz); e.state = 'chase'; e.cool = e.kind === 'drone' ? 2.3 : 1.5; e.wind = 0; }
      } else {
        e.wind = Math.max(0, e.wind - dt * 4);
        e.cool -= dt;
        if (wantMove > 0) {
          const sp = e.kind === 'drone' ? 3.1 : 3.5;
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
      if (dist < 1.3 && !e.dead && G.deadT <= 0) { e.x -= tx * (1.3 - dist) * 0.5; e.z -= tz * (1.3 - dist) * 0.5; }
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
    G.hp = G.maxHp; G.st = G.maxSt; G.en = G.maxEn; G.iframeT = 2.2; G.deadT = 0; G.deadShown = false; G.combatT = 0;
    G.enemies.forEach((e) => { if (!e.dead) { e.x = e.hx; e.z = e.hz; e.state = 'idle'; e.hp = e.maxHp; e.kb.set(0, 0, 0); } });
    $('#death').classList.remove('on');
    sv.pos = { x: G.pos.x, z: G.pos.z, yaw: G.yaw }; sv.hp = G.hp; saveNow(); updateHud();
    ribbon('모닥불에서 깨어났다', (lostSol || lostXp) ? ('솔라라이트 -' + lostSol + ' · 경험치 -' + lostXp) : '여정은 계속된다', 'i-flame');
    KA.sfx('quest', { p: 0.6 });
  }
  function quickTravelCamp() {
    G.pos.set(1.0, KW.DUNE.h(1.0, 5.6), 5.6); G.yaw = Math.atan2(0.5 - 1.0, 3.2 - 5.6); G.camYaw = G.yaw + Math.PI; G.camPitch = 0.42; G.vel.set(0, 0, 0);
    G.enemies.forEach((e) => { if (!e.dead && e.home !== 'field') { e.x = e.hx; e.z = e.hz; e.state = 'idle'; } });
    G.combatT = 0; G.iframeT = 1.5;
    sv.pos = { x: G.pos.x, z: G.pos.z, yaw: G.yaw }; saveNow(); updateHud();
    ribbon('모닥불로 귀환', '오아시스 전초기지 · 불이 너를 맞이한다', 'i-flame');
  }
  function hurtEnemy(e, dmg, dirx, dirz, kb, big) {
    if (e.dead) return;
    e.hp -= dmg; e.flash = 1; e.hitT = 0.3;
    e.kb.x += dirx * kb; e.kb.z += dirz * kb;
    if (e.state === 'idle') e.state = 'chase';
    if (e.home !== 'field') G.combatT = Math.max(G.combatT, 2.2);
    const y = e.y + (e.kind === 'drone' ? 1.5 : 1.4);
    addDmgNum(e.x, y, e.z, String(Math.round(dmg)), big ? 'crit' : 'hit');
    for (let i = 0; i < 8; i++) { const a = Math.random() * 6.28, sp = 2 + Math.random() * 4; world.fx.emit({ x: e.x, y, z: e.z, vx: Math.cos(a) * sp, vy: 1 + Math.random() * 3, vz: Math.sin(a) * sp, life: 0.4 + Math.random() * 0.3, size: 0.28, size1: 0.05, color: 0xffc060, op: 0.9, grav: 9 }); }
    if (e.hp <= 0) killEnemy(e);
  }
  function killEnemy(e) {
    e.dead = true; e.state = 'dead'; e.respawn = 42 + Math.random() * 10; e.hp = 0;
    e.obj.g.visible = false;
    const y = e.y + (e.kind === 'drone' ? 1.5 : 1.2);
    for (let i = 0; i < 22; i++) { const a = Math.random() * 6.28, sp = 3 + Math.random() * 7; world.fx.emit({ x: e.x, y, z: e.z, vx: Math.cos(a) * sp, vy: 2 + Math.random() * 5, vz: Math.sin(a) * sp, life: 0.6 + Math.random() * 0.5, size: 0.5, size1: 0.08, color: i % 3 ? 0xff9a3a : 0xffe0a0, op: 1, grav: 10 }); }
    world.fx.emit({ x: e.x, y, z: e.z, life: 0.35, size: 4.5, size1: 1.0, color: 0xffb050, op: 0.9 });
    KA.sfx('enemyDie', { p: 0.85 }); G.shake = Math.max(G.shake, 0.55);
    const gain = e.kind === 'drone' ? 26 : 40, sol = e.kind === 'drone' ? 3 + Math.floor(Math.random() * 3) : 5 + Math.floor(Math.random() * 3);
    addXp(gain);
    sv.solarite += sol; KA.sfx('coin', { p: 0.7 });
    toast('+' + sol + ' 솔라라이트 · 경험치 +' + gain);
    if (!sv.questDone) {
      sv.kills = Math.min(999, sv.kills + 1);
      if (sv.kills >= QUEST.kills && sv.seals.every(Boolean)) completeQuest();
    }
    checkQuest();
    saveSoon(); updateHud();
  }
  function addXp(n) {
    sv.xp += n;
    while (sv.xp >= xpNeed(sv.lv)) { sv.xp -= xpNeed(sv.lv); sv.lv++; refreshHeroDerived(); G.hp = G.maxHp; G.en = G.maxEn; G.st = G.maxSt; banner('LV ' + sv.lv, '순례자의 힘이 깊어졌다 — 최대 체력과 공격력 상승'); ribbon('레벨 ' + sv.lv, '최대 체력 · 공격력 상승 · 체력이 가득 찼다', 'i-flare'); KA.sfx('levelup', { p: 0.85 }); for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28; world.fx.emit({ x: G.pos.x, y: G.pos.y + 0.2, z: G.pos.z, vx: Math.cos(a) * 2.5, vy: 2 + Math.random() * 4, vz: Math.sin(a) * 2.5, life: 1.0 + Math.random() * 0.5, size: 0.5, size1: 0.05, color: 0xffe08a, op: 0.95, grav: -1.5 }); } }
    updateHud();
  }
  function checkQuest() {
    if (sv.questDone) return;
    if (sv.kills >= QUEST.kills && sv.seals.every(Boolean)) completeQuest();
  }
  function completeQuest() {
    if (sv.questDone) return;
    sv.questDone = true; sv.solarite += QUEST.reward;
    banner('유적의 봉인 — 완수', '세 봉인이 잠에서 깨어났다 · 보상 ' + QUEST.reward + ' 솔라라이트');
    ribbon('의뢰 완수 — 유적의 봉인', '보상 ' + QUEST.reward + ' 솔라라이트', 'i-scroll');
    KA.sfx('quest', { p: 0.9 }); saveNow(); updateHud();
  }

  /* ───────── 투사체 · 참격 이펙트 ───────── */
  function spawnProjectile(o) {
    const mat = new T.SpriteMaterial({ map: KW.tex.glow, color: o.color || 0xffd27a, transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false });
    const sp = new T.Sprite(mat); sp.position.set(o.x, o.y, o.z); sp.scale.set(o.size || 1, o.size || 1, 1); scene.add(sp);
    G.projs.push({ x: o.x, y: o.y, z: o.z, vx: o.vx, vy: o.vy || 0, vz: o.vz, life: o.life || 2, max: o.life || 2, dmg: o.dmg, from: o.from, radius: o.radius || 0.7, pierce: !!o.pierce, hitSet: {}, color: o.color || 0xffd27a, sp, size: o.size || 1, arc: o.arc || 0 });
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
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const k = clamp(p.life / p.max, 0, 1);
      p.sp.position.set(p.x, p.y, p.z);
      p.sp.material.opacity = Math.min(1, k * 2.2);
      if (p.life <= 0) { scene.remove(p.sp); p.sp.material.dispose(); G.projs.splice(i, 1); continue; }
      if (p.from === 'player') {
        for (const e of G.enemies) {
          if (e.dead) continue; if (p.hitSet[e.id]) continue;
          const dy = (e.y + (e.kind === 'drone' ? 1.5 : 1.2)) - p.y;
          if (Math.hypot(e.x - p.x, e.z - p.z) < p.radius + e.radius && Math.abs(dy) < 2.2) {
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
      const hy = KW.DUNE.h(e.x, e.z) + (e.kind === 'drone' ? 1.5 : 1.3);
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
    if (G.en < 25) { toast('기력이 모자라다'); KA.sfx('ui', { p: 0.5 }); return; }
    G.en -= 25;
    const type = G.hero.def.skillKey;
    G.skSt = { t: 0, dur: type === 'spin' ? 0.82 : 0.7, type, fired: false };
    G.shake = Math.max(G.shake, 0.3);
    KA.sfx(type === 'bolt' ? 'enemyShoot' : (type === 'wind' ? 'slash' : 'heavySwing'), { p: 0.8 });
    updateHud();
  }
  function fireSkill(type) {
    const fx = Math.sin(G.yaw), fz = Math.cos(G.yaw), def = G.hero.def;
    const y0 = KW.DUNE.h(G.pos.x, G.pos.z) + 1.15;
    if (type === 'wind') {
      for (const off of [-0.32, 0, 0.32]) {
        const a = G.yaw + off, sx = Math.sin(a), sz = Math.cos(a);
        spawnProjectile({ x: G.pos.x + sx * 1.2, y: y0, z: G.pos.z + sz * 1.2, vx: sx * 16, vy: 0, vz: sz * 16, life: 0.62, dmg: G.atk * 1.5, from: 'player', radius: 1.5, pierce: true, color: 0xcfeaff, size: 2.0 });
      }
      KA.sfx('slash', { p: 1 }); KA.sfx('heavySwing', { p: 0.6 });
    } else if (type === 'pierce') {
      let hits = 0;
      for (const e of G.enemies) {
        if (e.dead) continue;
        const dx = e.x - G.pos.x, dz = e.z - G.pos.z, along = dx * fx + dz * fz, perp = Math.abs(dx * fz - dz * fx);
        if (along > -0.5 && along < 9.0 && perp < 1.5) { hurtEnemy(e, G.atk * 2.35, fx, fz, 3.2, true); hits++; }
      }
      for (let i = 0; i < 12; i++) world.fx.emit({ x: G.pos.x + fx * (1 + i * 0.7), y: y0, z: G.pos.z + fz * (1 + i * 0.7), vx: fx * 6, vy: 0, vz: fz * 6, life: 0.3, size: 0.9, size1: 0.15, color: 0xffc890, op: 0.9 });
      G.shake = Math.max(G.shake, 0.6); KA.sfx('heavy', { p: 1 });
      if (hits) G.hitstop = 0.06;
    } else if (type === 'bolt') {
      for (const off of [-0.16, 0, 0.16]) {
        const a = G.yaw + off, sx = Math.sin(a), sz = Math.cos(a);
        spawnProjectile({ x: G.pos.x + sx * 0.9, y: y0 + 0.15, z: G.pos.z + sz * 0.9, vx: sx * 24, vy: 0, vz: sz * 24, life: 0.95, dmg: G.atk * 1.4, from: 'player', radius: 0.95, pierce: false, color: 0x8ff5e8, size: 1.25 });
      }
      KA.sfx('mine', { p: 0.8 });
    } else if (type === 'spin') {
      let hits = 0;
      for (const e of G.enemies) {
        if (e.dead) continue;
        const dx = e.x - G.pos.x, dz = e.z - G.pos.z, d = Math.hypot(dx, dz);
        if (d < 3.7 + e.radius) { hurtEnemy(e, G.atk * 2.0, dx / (d || 1), dz / (d || 1), 3.0, true); hits++; }
      }
      addSlash(G.pos.x, y0, G.pos.z, G.yaw, 0.8, 3.9, 0xffd68a, 0.42, Math.PI * 2 - 0.02);
      addSlash(G.pos.x, y0 + 0.25, G.pos.z, G.yaw + 1.5, 1.2, 3.4, 0xfff0c0, 0.36, Math.PI * 2 - 0.02);
      for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28; world.fx.emit({ x: G.pos.x + Math.cos(a) * 1.2, y: y0 - 0.1, z: G.pos.z + Math.sin(a) * 1.2, vx: Math.cos(a) * 7, vy: 0.5, vz: Math.sin(a) * 7, life: 0.45, size: 0.7, size1: 0.1, color: 0xffe0a0, op: 0.9 }); }
      G.shake = Math.max(G.shake, 0.75); KA.sfx('heavy', { p: 1 }); KA.sfx('slash', { p: 0.8 });
      if (hits) G.hitstop = 0.06;
    }
  }
  function pressDodge() {
    if (!canAct()) return;
    if (G.dodgeSt || G.deadT > 0) return;
    const def = G.hero.def, cost = def.dodgeCost;
    if (G.st < cost) { toast('기력이 모자라다'); return; }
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
  function usePotion() {
    if (G.screen !== 'play' || G.deadT > 0) return;
    if (sv.potions <= 0) { toast('회복약이 없다 — 행상인에게서 살 수 있다'); KA.sfx('ui', { p: 0.5 }); return; }
    if (G.hp >= G.maxHp) { toast('체력이 이미 가득하다'); return; }
    sv.potions--; G.hp = Math.min(G.maxHp, G.hp + 45); KA.sfx('buy', { p: 0.8 });
    const y = KW.DUNE.h(G.pos.x, G.pos.z) + 1.2;
    for (let i = 0; i < 10; i++) { const a = Math.random() * 6.28; world.fx.emit({ x: G.pos.x, y, z: G.pos.z, vx: Math.cos(a) * 1.3, vy: 1 + Math.random() * 2, vz: Math.sin(a) * 1.3, life: 0.7, size: 0.4, size1: 0.06, color: 0x7ff2c8, op: 0.9, grav: -2 }); }
    ribbon('회복약', '체력 +45 · 남은 회복약 ' + sv.potions + '개', 'i-flask'); saveSoon(); updateHud();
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
    bindPress($('#btn-interact'), () => { if (G.curInteract) doInteract(G.curInteract); });
    // 모달 닫기/동적 버튼
    $('#modal').addEventListener('click', onModalClick);
    // 회전 안내
    $('#btn-rotate-continue').addEventListener('click', () => { document.body.dataset.rotated = '1'; KA.unlock(); KA.sfx('ui'); });
    // 사망 → 모닥불에서 깨어나기
    $('#btn-revive').addEventListener('click', () => { KA.sfx('open'); reviveAtCamp(); });
    // 키보드
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', (e) => { G.keys[e.code] = false; });
    window.addEventListener('blur', () => { G.keys = {}; G.joy.active = false; G.camDrag.active = false; });
    // 캔버스 포인터 (시점 · 클릭 공격)
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('pointerdown', onCanvasDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp); window.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('wheel', (e) => { if (G.screen === 'play') { e.preventDefault(); G.camDist = clamp(G.camDist + Math.sign(e.deltaY) * 0.5, 4.6, 9.0); } }, { passive: false });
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
  function onKeyDown(e) {
    const K = G.keys;
    if (G.screen === 'play' && G.deadT > 0 && !G.deadShown) return;
    if (G.screen === 'play' && G.deadT > 0 && G.deadShown && (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyE')) { e.preventDefault(); reviveAtCamp(); return; }
    if (e.code === 'Escape') { e.preventDefault(); if (G.screen === 'play') { if (G.modal) closeModal(); else openModal('pause'); } else if (G.modal) closeModal(); return; }
    if (G.screen !== 'play') return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.code) >= 0) e.preventDefault();
    if (e.repeat) { K[e.code] = true; return; }
    K[e.code] = true;
    if (G.modal) return;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'Space') { pressDodge(); }
    else if (e.code === 'KeyQ' || e.code === 'KeyF') { pressSkill(); }
    else if (e.code === 'KeyE') { if (G.curInteract) doInteract(G.curInteract); }
    else if (e.code === 'KeyR') { usePotion(); }
    else if (e.code === 'KeyJ') { pressAttack(); }
  }
  function onCanvasDown(e) {
    if (G.screen !== 'play' || G.modal) return;
    const c = G.camDrag;
    c.active = true; c.id = e.pointerId; c.x = e.clientX; c.y = e.clientY; c.downX = e.clientX; c.downY = e.clientY; c.moved = 0; c.t = performance.now(); c.button = e.button;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    if (e.button === 2) e.preventDefault();
  }
  function onPointerMove(e) {
    const j = G.joy;
    if (j.active && e.pointerId === j.id) {
      const dx = e.clientX - j.ox, dy = e.clientY - j.oy, len = Math.hypot(dx, dy), R = 58;
      const k = len > R ? R / len : 1; const kx = dx * k, ky = dy * k;
      j.dx = kx / R; j.dy = ky / R;
      $('#joy-knob').style.transform = 'translate(-50%,-50%) translate(' + kx + 'px,' + ky + 'px)';
      return;
    }
    const c = G.camDrag;
    if (c.active && e.pointerId === c.id) {
      const dx = e.clientX - c.x, dy = e.clientY - c.y; c.x = e.clientX; c.y = e.clientY;
      c.moved += Math.abs(dx) + Math.abs(dy);
      if (G.screen === 'play' && !G.modal) {
        const s = sv.settings.sens || 1;
        G.camYaw -= dx * 0.0046 * s; G.camPitch = clamp(G.camPitch + dy * 0.0034 * s, 0.08, 1.06); G.lastCamInput = G.t;
      }
    }
  }
  function onPointerUp(e) {
    const j = G.joy;
    if (j.active && e.pointerId === j.id) { j.active = false; j.id = null; j.dx = 0; j.dy = 0; $('#joy-base').classList.remove('on'); $('#joy-knob').style.transform = 'translate(-50%,-50%)'; }
    const c = G.camDrag;
    if (c.active && e.pointerId === c.id) {
      const wasClick = c.moved < 8 && (performance.now() - c.t) < 420 && c.button === 0;
      c.active = false; c.id = null;
      if (wasClick && G.screen === 'play' && !G.modal) pressAttack();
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
        banner(s.def.name + ' 조사 완료', '봉인이 잠에서 깨어난다 (' + sv.seals.filter(Boolean).length + ' / 3)');
        ribbon('봉인 조사 — ' + s.def.name, sv.seals.filter(Boolean).length + ' / 3 · 유적의 봉인', 'i-seal');
        saveNow(); updateHud(); checkQuest();
      } else { toast('이미 조사한 봉인이다'); }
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
    if (has && s.started) { btnC.disabled = false; btnC.classList.remove('is-off'); info.innerHTML = '이어하기 — <b>' + KC.HEROES[s.char].name + '</b> · LV ' + s.lv + ' · ' + (s.seals.filter(Boolean).length) + '/3 봉인 · ' + s.solarite + ' 솔라라이트'; }
    else { btnC.disabled = true; btnC.classList.add('is-off'); info.textContent = '아직 기록이 없다 — 첫 순례를 시작해 보자'; }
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
    saveNow();
    fadeTo(() => setScreen('play'));
    setTimeout(() => { if (!G.firstPlayHint) { G.firstPlayHint = true; banner('칼리마 — 두 태양 아래의 순례', '1단계 · 사구의 전초기지에서 여정이 시작된다'); } }, 500);
  }
  function fadeTo(fn) {
    const f = $('#fade'); f.classList.add('on');
    setTimeout(() => { fn(); setTimeout(() => f.classList.remove('on'), 60); }, 330);
  }
  function refreshSelect() {
    const def = G.hero.def;
    $$('#char-list .cl-item').forEach((b) => b.classList.toggle('sel', b.dataset.char === G.heroKey));
    $('#char-en').textContent = def.en;
    $('#char-name').textContent = def.name;
    $('#char-title').textContent = def.title;
    $('#char-intro').textContent = def.intro;
    $('#char-weapon').textContent = def.weapon;
    $('#char-skill').textContent = def.skill;
    $('#char-trait').textContent = def.trait;
    const labels = ['체력', '공격', '속도', '기력'];
    $('#char-stats').innerHTML = def.statBars.map((v, i) => '<div class="cs-row"><span class="cs-l">' + labels[i] + '</span><span class="cs-bar">' + [1, 2, 3, 4, 5].map((n) => '<i class="' + (n <= v ? 'on' : '') + '"></i>').join('') + '</span></div>').join('');
    $('#btn-choose').innerHTML = ICON('i-sword') + '<span>' + (G.reselect ? def.name + '(으)로 갈아탄다' : def.name + '으로 순례를 떠난다') + '</span>';
    const bk = $('#btn-back-title'); if (bk) bk.querySelector('span').textContent = G.reselect ? '돌아가기' : '타이틀';
  }

  /* ───────── 모달 ───────── */
  function hideAllModals() { $('#modal').classList.remove('open'); G.modal = null; document.body.classList.remove('modal-open'); }
  function closeModal() { KA.sfx('ui', { p: 0.6 }); hideAllModals(); }
  function openModal(kind, data) {
    G.modal = kind; G.modalData = data || null;
    const m = $('#modal');
    m.dataset.kind = kind;
    $('#modal-body').innerHTML = renderModal(kind, data);
    m.classList.add('open'); document.body.classList.add('modal-open'); G.modalOpenedAt = performance.now();
    if (kind === 'settings') syncSettingsUI();
    updateHud();
  }
  function renderModal(kind, data) {
    const def = G.hero.def;
    if (kind === 'pause') {
      return '<div class="m-kicker">일시정지</div><h2 class="m-title">숨을 고르는 시간</h2>' +
        '<div class="m-list">' +
        '<button class="m-row primary" data-act="close">' + ICON('i-play') + '<span>계속하기</span><small>Esc</small></button>' +
        '<button class="m-row" data-act="to-camp">' + ICON('i-flame') + '<span>모닥불로 귀환</span><small>오아시스 전초기지로 즉시</small></button>' +
        '<button class="m-row" data-act="to-select">' + ICON('i-person') + '<span>캐릭터 선택</span><small>기록을 지키며 순례자 교체</small></button>' +
        '<button class="m-row" data-act="open-settings">' + ICON('i-gear') + '<span>설정</span><small>소리 · 시점 · 화면</small></button>' +
        '</div>' +
        '<div class="m-mini">' +
        '<button class="m-btn sm" data-act="open-status">' + ICON('i-person') + '<span>상태창</span></button>' +
        '<button class="m-btn sm" data-act="open-quest">' + ICON('i-scroll') + '<span>퀘스트 ' + (sv.questDone ? '완수' : sv.seals.filter(Boolean).length + '/3') + '</span></button>' +
        '<button class="m-btn sm" data-act="open-guide">' + ICON('i-compass') + '<span>조작 안내</span></button>' +
        '<button class="m-btn sm danger" data-act="to-title">' + ICON('i-back') + '<span>타이틀로</span></button>' +
        '</div>';
    }
    if (kind === 'status') {
      const bars = (lbl, val, max, cls) => '<div class="m-stat"><span>' + lbl + '</span><b>' + Math.round(val) + (max ? ' / ' + Math.round(max) : '') + '</b></div>';
      return '<div class="m-kicker">순례자</div><h2 class="m-title">' + def.name + ' <em>LV ' + sv.lv + '</em></h2>' +
        '<p class="m-sub">' + def.title + ' · ' + def.weapon + '</p>' +
        '<div class="m-cols">' +
        '<section><h3>능력치</h3>' + bars('체력', G.maxHp) + bars('공격력', G.atk) + bars('이동 속도', def.speed) + bars('기력 회복', def.energyRegen + ' / 초') + bars('치명타', Math.round(def.crit * 100) + '%') + bars('받는 피해', Math.round(def.dmgTake * 100) + '%') +
        '<div class="m-xp"><span>경험치</span><div class="xp-bar"><i style="width:' + Math.round(sv.xp / xpNeed(sv.lv) * 100) + '%"></i></div><b>' + sv.xp + ' / ' + xpNeed(sv.lv) + '</b></div></section>' +
        '<section><h3>장비</h3>' +
        '<div class="m-item">' + ICON('i-sword') + '<div><b>' + def.weapon + '</b><small>강화 +' + sv.upgrade + ' · 공격력 +' + sv.upgrade * 3 + '</small></div></div>' +
        '<div class="m-item">' + ICON('i-cloak') + '<div><b>망토 — ' + (DYES.find((d) => d.id === sv.dye) || DYES[0]).name + '</b><small>' + (DYES.find((d) => d.id === sv.dye) || DYES[0]).desc + '</small></div></div>' +
        '<div class="m-item">' + ICON('i-flare') + '<div><b>기술 — ' + def.skill + '</b><small>기력 25 소모</small></div></div>' +
        '<div class="m-item">' + ICON('i-flask') + '<div><b>회복약 × ' + sv.potions + '</b><small>사용 시 체력 +45</small></div><button class="m-btn sm" data-act="use-potion"' + (sv.potions <= 0 || G.hp >= G.maxHp ? ' disabled' : '') + '>사용</button></div>' +
        '</section></div>';
    }
    if (kind === 'quest') {
      const sc = sv.seals.filter(Boolean).length, kc = Math.min(QUEST.kills, sv.kills);
      const done = sv.questDone;
      const sealNames = ['서쪽 봉인', '북동 봉인', '남쪽 봉인'];
      return '<div class="m-kicker">' + (done ? '완수한 의뢰' : '진행 중인 의뢰') + '</div><h2 class="m-title">' + QUEST.title + '</h2><p class="m-sub">' + QUEST.desc + '</p>' +
        '<div class="q-obj' + (sc >= 3 ? ' done' : '') + '">' + ICON(sc >= 3 ? 'i-check' : 'i-seal') + '<div><b>봉인 조사 ' + sc + ' / ' + QUEST.seals + '</b><small>' + sealNames.map((n, i) => (sv.seals[i] ? '완료 · ' : '미조사 · ') + n).join('　') + '</small></div></div>' +
        '<div class="q-obj' + (kc >= QUEST.kills ? ' done' : '') + '">' + ICON(kc >= QUEST.kills ? 'i-check' : 'i-guardian') + '<div><b>파수꾼 처치 ' + kc + ' / ' + QUEST.kills + '</b><small>유적을 도는 파수꾼 드론과 사막 병사를 쓰러뜨린다</small></div></div>' +
        '<div class="q-rew">' + ICON('i-star') + '<span>보상</span><b>' + QUEST.reward + ' 솔라라이트</b>' + (done ? '<em>지급 완료</em>' : '') + '</div>' +
        '<p class="m-note">' + ICON('i-pin') + ' 고대 비석 ' + sv.steles.filter(Boolean).length + ' / 3 읽음 — 비석은 세계관의 조각을 품고 있다.</p>';
    }
    if (kind === 'settings') {
      const s = sv.settings;
      return '<div class="m-kicker">설정</div><h2 class="m-title">순례의 규칙</h2>' +
        '<div class="set-grid">' +
        '<div class="set-sec"><h3>소리</h3>' +
        '<div class="set-row"><span>' + ICON('i-music') + ' OST</span><button class="sw' + (s.ostOn ? ' on' : '') + '" role="switch" aria-checked="' + s.ostOn + '" data-act="toggle" data-k="ostOn"><i></i></button></div>' +
        '<div class="set-row"><span>OST 볼륨</span><input type="range" min="0" max="100" step="5" value="' + Math.round(s.ostVol * 100) + '" data-rng="ostVol"><b id="val-ostVol">' + Math.round(s.ostVol * 100) + '</b></div>' +
        '<div class="set-row"><span>' + ICON('i-sound') + ' 효과음</span><button class="sw' + (s.sfxOn ? ' on' : '') + '" role="switch" aria-checked="' + s.sfxOn + '" data-act="toggle" data-k="sfxOn"><i></i></button></div>' +
        '<div class="set-row"><span>효과음 볼륨</span><input type="range" min="0" max="100" step="5" value="' + Math.round(s.sfxVol * 100) + '" data-rng="sfxVol"><b id="val-sfxVol">' + Math.round(s.sfxVol * 100) + '</b></div>' +
        '</div>' +
        '<div class="set-sec"><h3>조작 · 화면</h3>' +
        '<div class="set-row"><span>' + ICON('i-eye') + ' 시점 감도</span><input type="range" min="50" max="200" step="10" value="' + Math.round(s.sens * 100) + '" data-rng="sens"><b id="val-sens">' + s.sens.toFixed(1) + '×</b></div>' +
        '<div class="set-row"><span>' + ICON('i-shake') + ' 화면 흔들림</span><button class="sw' + (s.shake ? ' on' : '') + '" role="switch" aria-checked="' + s.shake + '" data-act="toggle" data-k="shake"><i></i></button></div>' +
        '<div class="set-row"><span>' + ICON('i-gem') + ' 그래픽 품질</span><div class="seg">' + [['low', '낮음'], ['mid', '보통'], ['high', '높음']].map((q) => '<button class="' + (s.quality === q[0] ? 'on' : '') + '" data-act="quality" data-q="' + q[0] + '">' + q[1] + '</button>').join('') + '</div></div>' +
        '</div></div>' +
        '<div class="set-reset"><button class="m-btn danger" data-act="reset1">' + ICON('i-trash') + '<span>2단계 기록 초기화</span></button><small>캐릭터 · 레벨 · 봉인 · 상점 기록이 모두 사라진다</small></div>' +
        '<div class="m-actions"><button class="m-btn primary" data-act="close">닫기</button></div>';
    }
    if (kind === 'shop') {
      const upPrice = SHOP_UPGRADE_BASE + sv.upgrade * SHOP_UPGRADE_STEP;
      const itemRow = (icon, name, desc, price, act, disabled, tag, extra) => '<div class="shop-row' + (disabled ? ' off' : '') + '">' + ICON(icon) + '<div class="sh-info"><b>' + name + '</b><small>' + desc + '</small></div>' + (tag ? '<em class="sh-tag">' + tag + '</em>' : '') + '<button class="m-btn sm" data-act="' + act + '"' + (disabled ? ' disabled' : '') + '>' + (extra || (price + ' <i class="sh-sun"></i>')) + '</button></div>';
      const dyeRow = DYES.map((d) => {
        const owned = sv.dyes.indexOf(d.id) >= 0, cur = sv.dye === d.id;
        return '<div class="shop-row dye' + (!owned && sv.solarite < d.price ? ' off' : '') + '">' + '<span class="dye-dot" style="--c:' + (d.hex == null ? '#c98a48' : '#' + d.hex.toString(16).padStart(6, '0')) + '"></span><div class="sh-info"><b>망토 염색 — ' + d.name + '</b><small>' + d.desc + '</small></div>' + (cur ? '<em class="sh-tag">착용 중</em>' : owned ? '<button class="m-btn sm" data-act="dye" data-d="' + d.id + '">적용</button>' : '<button class="m-btn sm" data-act="dye" data-d="' + d.id + '"' + (sv.solarite < d.price ? ' disabled' : '') + '>' + d.price + ' <i class="sh-sun"></i></button>') + '</div>';
      }).join('');
      return '<div class="m-kicker">행상인 · 오아시스 좌판</div><h2 class="m-title">사구의 물건들</h2>' +
        '<div class="shop-wallet">지닌 솔라라이트 <b>' + ICON('i-star') + ' ' + sv.solarite + '</b></div>' +
        '<div class="shop-list">' +
        itemRow('i-flask', '회복약', '마시면 체력 +45 · 최대 ' + POTION_MAX + '개', SHOP_POTION, 'buy-potion', sv.potions >= POTION_MAX || sv.solarite < SHOP_POTION, sv.potions + ' / ' + POTION_MAX) +
        itemRow('i-anvil', '강화 물자', '무기를 벼려 공격력 +3 · 다음 단계 가격 상승', upPrice, 'buy-upgrade', sv.upgrade >= 5 || sv.solarite < upPrice, '강화 +' + sv.upgrade) +
        dyeRow +
        '</div>' + '<div class="m-actions"><button class="m-btn primary" data-act="close">거래를 마친다</button></div>';
    }
    if (kind === 'rest') {
      return '<div class="m-kicker">모닥불 · 오아시스 전초기지</div><h2 class="m-title">불 곁의 휴식</h2>' +
        '<p class="m-sub">모닥불은 지친 몸을 추스르고, 여정을 기록한다.</p>' +
        '<div class="m-list">' +
        '<button class="m-row primary" data-act="rest-heal">' + ICON('i-flame') + '<span>휴식하기</span><small>체력 · 기력 완전 회복</small></button>' +
        '<div class="rest-time"><span>시간대</span><div class="seg">' + ['day', 'dusk', 'night'].map((tn) => '<button class="' + (G.time === tn ? 'on' : '') + '" data-act="time" data-t="' + tn + '">' + ICON(TIME_ICON[tn]) + TIME_NAMES[tn] + '</button>').join('') + '</div></div>' +
        '<button class="m-row" data-act="save">' + ICON('i-save') + '<span>기록 저장</span><small>지금 상태를 남긴다</small></button>' +
        '<button class="m-row" data-act="close">' + ICON('i-back') + '<span>떠나기</span><small>모닥불을 등지고</small></button>' +
        '</div>';
    }
    if (kind === 'stele' && data) {
      const lines = data.text.split('\n').map((l) => '<p>' + l + '</p>').join('');
      return '<div class="m-kicker">고대 비석</div><h2 class="m-title">' + data.title + '</h2><div class="stele-text">' + lines + '</div><div class="m-actions"><button class="m-btn primary" data-act="close">비석 앞을 떠난다</button></div>';
    }
    if (kind === 'guide') {
      return '<div class="m-kicker">조작 안내</div><h2 class="m-title">길을 걷는 법</h2>' +
        '<div class="m-cols"><section><h3>모바일 (가로 권장)</h3><div class="g-row">' + ICON('i-joy') + '<span>왼쪽 화면을 누르고 끌어 이동</span></div><div class="g-row">' + ICON('i-sword') + '<span>오른쪽 <b>공격</b> 버튼 — 세 번 연달아 누르면 3연격</span></div><div class="g-row">' + ICON('i-wind') + '<span><b>회피</b> — 바람 대시, 잠시 무적</span></div><div class="g-row">' + ICON('i-flare') + '<span><b>기술</b> — 기력 25를 써서 캐릭터 고유 기술</span></div><div class="g-row">' + ICON('i-hand') + '<span><b>상호작용</b> — 모닥불 · 행상인 · 비석 · 봉인 · 결정</span></div><div class="g-row">' + ICON('i-eye') + '<span>화면 오른쪽을 끌어 시점 회전</span></div></section>' +
        '<section><h3>PC</h3><div class="g-keys"><kbd>W A S D</kbd><span>이동</span><kbd>마우스 좌클릭</kbd><span>공격 (3연격)</span><kbd>우클릭 · 드래그</kbd><span>시점 회전</span><kbd>Shift · Space</kbd><span>회피</span><kbd>Q · F</kbd><span>기술</span><kbd>E</kbd><span>상호작용</span><kbd>R</kbd><span>회복약</span><kbd>Esc</kbd><span>일시정지</span></div></section></div>' +
        '<div class="m-actions"><button class="m-btn primary" data-act="close">알겠다</button></div>';
    }
    return '<p>준비 중</p>';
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
    $$('#modal [data-act="reset1"]').forEach((b) => { b.classList.remove('armed'); b.innerHTML = ICON('i-trash') + '<span>2단계 기록 초기화</span>'; });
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
      if (!b.classList.contains('armed')) { b.classList.add('armed'); b.innerHTML = ICON('i-trash') + '<span>정말 지우시겠습니까? 한 번 더 누르세요</span>'; KA.sfx('ui'); }
      else { try { localStorage.removeItem(SAVE_KEY); } catch (err) {} sv = freshSave(); G.pendingSettings = null; location.reload(); }
      return;
    }
    if (act === 'buy-potion') {
      if (sv.potions >= POTION_MAX || sv.solarite < SHOP_POTION) return;
      sv.solarite -= SHOP_POTION; sv.potions++; KA.sfx('buy'); ribbon('회복약 × 1', '체력 +45 · 남은 회복약 ' + sv.potions + '개', 'i-flask'); saveNow(); openModal('shop'); return;
    }
    if (act === 'buy-upgrade') {
      const price = SHOP_UPGRADE_BASE + sv.upgrade * SHOP_UPGRADE_STEP;
      if (sv.upgrade >= 5 || sv.solarite < price) return;
      sv.solarite -= price; sv.upgrade++; refreshHeroDerived(); KA.sfx('buy'); ribbon('무기 강화 +' + sv.upgrade, '공격력 +3 · 현재 공격력 ' + Math.round(G.atk), 'i-anvil'); saveNow(); openModal('shop'); return;
    }
    if (act === 'dye') {
      const d = DYES.find((x) => x.id === b.dataset.d); if (!d) return;
      const owned = sv.dyes.indexOf(d.id) >= 0;
      if (!owned) { if (sv.solarite < d.price) return; sv.solarite -= d.price; sv.dyes.push(d.id); KA.sfx('buy'); ribbon('망토 염색 — ' + d.name, d.desc, 'i-cloak'); } else { KA.sfx('ui'); }
      sv.dye = d.id; applyDye(); saveNow(); openModal('shop'); return;
    }
    if (act === 'rest-heal') {
      G.hp = G.maxHp; G.st = G.maxSt; G.en = G.maxEn; sv.hp = G.hp; saveNow(); KA.sfx('quest', { p: 0.7 }); closeModal(); banner('휴식', '체력과 기력이 가득 찼다 — 여정이 기록되었다'); updateHud(); return;
    }
    if (act === 'save') { sv.pos = { x: G.pos.x, z: G.pos.z, yaw: G.yaw }; sv.hp = G.hp; sv.time = G.time; saveNow(); KA.sfx('ui'); toast('기록했다'); return; }
    if (act === 'time') {
      const tn = b.dataset.t; G.time = tn; sv.time = tn; world.setTime(tn, false); saveNow(); KA.sfx('bell', { p: 0.5 }); openModal('rest'); toast('시간대 — ' + TIME_NAMES[tn]); return;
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
  function toast(msg) {
    const box = $('#toasts');
    const el = document.createElement('div'); el.className = 'toast'; el.textContent = msg; box.appendChild(el);
    while (box.children.length > 3) box.removeChild(box.firstChild);
    setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 2400);
  }
  let ribbonTimer = null;
  function ribbon(title, sub, icon) {
    const el = $('#ribbon'); if (!el) return;
    $('#ribbon-title').textContent = title; $('#ribbon-sub').textContent = sub || '';
    const ic = $('#ribbon-ic'); if (ic && ic.firstElementChild) ic.firstElementChild.setAttribute('href', '#' + (icon || 'i-star'));
    el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
    clearTimeout(ribbonTimer); ribbonTimer = setTimeout(() => el.classList.remove('on'), 2300);
  }
  let bannerTimer = null;
  function banner(title, sub) {
    const b = $('#banner'); $('#banner-title').textContent = title; $('#banner-sub').textContent = sub || '';
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
    clearTimeout(bannerTimer); bannerTimer = setTimeout(() => b.classList.remove('show'), 2600);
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
    // 기력·스태미나
    G.st = Math.min(G.maxSt, G.st + dt * (def.speed * 2.6));
    if (!G.skSt) G.en = Math.min(G.maxEn, G.en + dt * def.energyRegen);
    // 이동
    const mv = playing ? moveInput() : { x: 0, z: 0, len: 0 };
    G.moveAmt = lerp(G.moveAmt, (mv.len > 0 && !G.atkSt && !G.skSt ? 1 : 0) * (mv.len || 0), Math.min(1, dt * 10));
    let spd = 0;
    if (playing && G.dodgeSt) {
      const d = G.dodgeSt; d.t += dt; const k = d.t / d.dur;
      const v = d.dist / d.dur * (1 - k * 0.55);
      G.pos.x += d.dx * v * dt; G.pos.z += d.dz * v * dt; G.yaw = Math.atan2(d.dx, d.dz);
      if (d.t >= 1) G.dodgeSt = null;
      spd = 6;
    } else if (playing && mv.len > 0) {
      const slow = G.atkSt ? 0.28 : (G.skSt ? 0.35 : 1);
      spd = def.speed * slow * (mv.len > 0.95 ? 1 : mv.len + 0.15);
      G.pos.x += mv.x * spd * dt; G.pos.z += mv.z * spd * dt;
      const ty = Math.atan2(mv.x, mv.z);
      G.yaw += angDiff(ty, G.yaw) * Math.min(1, dt * 13);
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
    if (rr > KW.WORLD_R - 1.5) { const k = (KW.WORLD_R - 1.5) / rr; G.pos.x *= k; G.pos.z *= k; if (!G._stormWarn || G.t - G._stormWarn > 6) { G._stormWarn = G.t; toast('모래폭풍이 길을 막는다 — 사구 안쪽으로 돌아가라'); KA.sfx('dodge', { p: 0.4 }); } }
    G.pos.y = KW.DUNE.h(G.pos.x, G.pos.z);
    // 걷기 위상
    if (spd > 0.1) G.phase += dt * spd * 1.55;
    // 공격 진행
    if (G.atkSt) {
      const a = G.atkSt; a.t += dt; const k = a.t / a.dur;
      if (!a.hit && k >= 0.4) { a.hit = true; doAttackHit(a.combo); }
      if (k >= 1) { const q = a.queue, c = a.combo; G.atkSt = null; if (q) startAttack((c + 1) % 3); }
    }
    // 기술 진행
    if (G.skSt) {
      const s = G.skSt; s.t += dt; const k = s.t / s.dur;
      if (!s.fired && k >= 0.34) { s.fired = true; fireSkill(s.type); }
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
    if (spd > 1 && playing) {
      G.stepT -= dt;
      if (G.stepT <= 0) {
        G.stepT = def.style === 'great' ? 0.4 : 0.31; KA.sfx('step', { p: 0.5 });
        world.fx.emit({ x: G.pos.x + (Math.random() - 0.5) * 0.3, y: G.pos.y + 0.08, z: G.pos.z + (Math.random() - 0.5) * 0.3, vx: (Math.random() - 0.5) * 1.2, vy: 0.5 + Math.random() * 0.6, vz: (Math.random() - 0.5) * 1.2, life: 0.5, size: 0.3, size1: 0.75, color: 0xe8cf9e, op: 0.42, add: false, map: KW.tex.soft, grav: 1.4 });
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
    const st = { move: G.moveAmt, phase: G.phase, attack: G.atkSt ? { k: G.atkSt.t / G.atkSt.dur, combo: G.atkSt.combo } : null, skill: G.skSt ? { k: G.skSt.t / G.skSt.dur, type: G.skSt.type } : null, dodge: G.dodgeSt ? G.dodgeSt.t / G.dodgeSt.dur : null, hurt: clamp(G.hurtT / 0.35, 0, 1), dead: G.deadT > 0 };
    G.hero.animate(dt, G.t, st);
    // 자동 저장
    G.saveTick += dt;
    if (G.saveTick > 4) { G.saveTick = 0; sv.pos = { x: G.pos.x, z: G.pos.z, yaw: G.yaw }; sv.hp = G.hp; sv.time = G.time; saveSoon(); }
  }

  /* ───────── 카메라 ───────── */
  function camRight(out) { out.set(Math.cos(G.camYaw), 0, -Math.sin(G.camYaw)); return out; }
  const _t1 = new T.Vector3(), _t2 = new T.Vector3();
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
      camera.position.set(hp.x + 2.6, hp.y + 1.42, hp.z + 3.5);
      _t1.set(hp.x, hp.y + 1.0, hp.z);
      const wide = VW / VH > 1.25;
      const shift = wide ? 1.42 : 0;
      if (shift) {
        camera.lookAt(_t1);
        camera.updateMatrixWorld();
        const fwd = _t2.copy(_t1).sub(camera.position).normalize();
        const right = new T.Vector3().crossVectors(fwd, camera.up).normalize();
        _t1.addScaledVector(right, -shift);
      }
      camera.lookAt(_t1);
      camera.fov = 46; camera.updateProjectionMatrix();
      return;
    }
    // play
    if (G.t - G.lastCamInput > 1.4 && (G.moveAmt > 0.3 || (G.combatT > 0 && G.enemies.some((e) => !e.dead && Math.hypot(e.x - G.pos.x, e.z - G.pos.z) < 9)))) {
      const want = G.yaw + Math.PI; // 카메라가 플레이어 뒤에 오도록
      G.camYaw += angDiff(want, G.camYaw) * Math.min(1, dt * 1.5);
    }
    let dist = G.camDist; const cp = Math.cos(G.camPitch);
    // 카메라가 큰 구조물(천막·봉인 비석·기둥) 안에 파묻히거나, 플레이어와의 시야를 가리지 않도록 가까이 당긴다
    for (let pass = 0; pass < 5; pass++) {
      const dx = Math.sin(G.camYaw) * cp * dist, dz = Math.cos(G.camYaw) * cp * dist;
      const tx = G.pos.x + dx, tz = G.pos.z + dz;
      let blocked = false;
      for (let i = 0; i < world.colliders.length; i++) {
        const c = world.colliders[i]; if (c.soft) continue;
        const cx = c.x - G.pos.x, cz = c.z - G.pos.z;
        const len2 = dx * dx + dz * dz || 1;
        const tt = clamp((cx * dx + cz * dz) / len2, 0, 1.08); // 플레이어에서 카메라까지(약간 뒤까지) 선분 위 최근접점
        const qx = cx - dx * tt, qz = cz - dz * tt;
        if (tt > 0.12 && Math.hypot(qx, qz) < c.r + 0.55) { blocked = true; break; }
      }
      if (!blocked) break; dist = Math.max(2.8, dist * 0.64);
    }
    const ox = Math.sin(G.camYaw) * cp * dist, oz = Math.cos(G.camYaw) * cp * dist, oy = Math.sin(G.camPitch) * dist + 1.15;
    let sx = 0, sy = 0;
    if (G.shake > 0.001) { const k = G.shake * (sv.settings.shake ? 1 : 0); sx = (Math.random() - 0.5) * k * 0.5; sy = (Math.random() - 0.5) * k * 0.5; G.shake *= Math.pow(0.001, dt); if (G.shake < 0.01) G.shake = 0; }
    camera.position.set(G.pos.x + ox + sx, G.pos.y + oy + sy, G.pos.z + oz);
    const minY = KW.DUNE.h(camera.position.x, camera.position.z) + 0.7;
    if (camera.position.y < minY) camera.position.y = minY;
    camera.lookAt(G.pos.x + sx * 0.3, G.pos.y + 1.42 + sy * 0.3, G.pos.z);
    camera.fov = 54; camera.updateProjectionMatrix();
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
      };
    },
    tp(x, z) { G.pos.set(x, KW.DUNE.h(x, z), z); if (G.screen === 'play') { sv.pos = { x, z, yaw: G.yaw }; } },
    face(yaw) { G.yaw = yaw; G.camYaw = yaw + Math.PI; },
    setScreen, openModal, closeModal, pressAttack, pressSkill, pressDodge, doInteract, usePotion,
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
    setQuality(q) { applyQuality(q); },
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
