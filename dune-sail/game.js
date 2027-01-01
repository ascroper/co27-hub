/* 《태양 항해》 — 사막 활주 3D 게임 본체 (로직 · 입력 · 전투 · 보스 · 저장 · UI) */
(function () {
  'use strict';
  const T = window.THREE;
  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  const DUNE = window.DUNE;

  function rng(seed) { let s = seed % 2147483647; if (s <= 0) s += 2147483646; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

  /* ═══════════ 데이터 정의 ═══════════ */
  const SAVE_KEY = 'dunesail_save_v1';
  const ZONES = [
    { id: 1, name: '황금 사구', goal: 1150, bossName: '황금 사구의 거신', bossHp: 110, scale: 1.75 },
    { id: 2, name: '무너진 신전', goal: 1450, bossName: '신전의 수호 거신', bossHp: 165, scale: 1.9 },
    { id: 3, name: '태양의 심장', goal: 1750, bossName: '태양의 심장 거신', bossHp: 225, scale: 2.05 },
  ];
  const CHARGE_COST = 30;
  const UPGRADES = [
    { key: 'sail', icon: 'i-sail', name: '바람 돛', desc: '활주 속도와 조향 반응이 좋아진다', costs: [0, 120, 280, 500, 820, 1300], eff: (lv) => `속도 +${(lv - 1) * 5.5}% · 조향 +${(lv - 1) * 7}%` },
    { key: 'cannon', icon: 'i-cannon', name: '태양포', desc: '폭발 반경·위력이 커지고 충전이 빨라진다', costs: [0, 130, 300, 540, 880, 1380], eff: (lv) => `위력 +${(lv - 1) * 13}% · 반경 ${(8.6 + 1.4 * (lv - 1)).toFixed(1)}m · 충전 ${(0.95 - 0.06 * (lv - 1)).toFixed(2)}초` },
    { key: 'hull', icon: 'i-shield', name: '청동 선체', desc: '최대 선체와 오아시스 회복량이 늘어난다', costs: [0, 110, 260, 470, 780, 1240], eff: (lv) => `최대 선체 ${100 + 20 * (lv - 1)} · 회복 ${8 + 4 * (lv - 1)}` },
    { key: 'magnet', icon: 'i-magnet', name: '호박석 자석', desc: '호박석을 끌어오는 범위와 획득량이 늘어난다', costs: [0, 110, 250, 460, 760, 1200], eff: (lv) => `수집 범위 ${(6 + 2 * (lv - 1)).toFixed(0)}m · 획득 +${(lv - 1) * 15}%` },
  ];
  const SKIN_ORDER = ['brass', 'obsidian', 'oasis', 'silver'];
  const SKINS = window.SKINS;
  const ACHS = [
    { id: 'first', name: '첫 항해', desc: '첫 번째 항해를 시작한다', goal: 1, get: (sv) => Math.min(1, sv.runs || 0) },
    { id: 'gate10', name: '바람을 타다', desc: '바람의 문을 누적 10회 통과한다', goal: 10, get: (sv) => sv.gates || 0 },
    { id: 'chain5', name: '연쇄 폭발', desc: '한 번의 태양포로 5연쇄 이상 터뜨린다', goal: 5, get: (sv) => sv.maxChain || 0 },
    { id: 'boss1', name: '사구의 지배자', desc: '1구역의 모래 거신을 격파한다', goal: 1, get: (sv) => Math.min(1, sv.clears || 0) },
    { id: 'boss2', name: '신전의 정복자', desc: '2구역의 모래 거신을 격파한다', goal: 2, get: (sv) => Math.min(2, sv.clears || 0) },
    { id: 'boss3', name: '태양의 심장', desc: '3구역까지 모두 돌파해 항해를 마친다', goal: 3, get: (sv) => Math.min(3, sv.clears || 0) },
    { id: 'amber1000', name: '호박석 수집가', desc: '호박석을 누적 1,000개 모은다', goal: 1000, get: (sv) => sv.totalAmber || 0 },
    { id: 'dist5000', name: '불굴의 선체', desc: '누적 5,000m를 활주한다', goal: 5000, get: (sv) => sv.totalDist || 0 },
  ];
  const CODEX = [
    { id: 'gate', name: '바람의 문', desc: '황금 고리. 통과하면 속도와 태양 에너지가 차오른다' },
    { id: 'crystal', name: '사막 결정 군집', desc: '호박석이 박힌 결정. 부수면 호박석이 쏟아진다' },
    { id: 'turret', name: '유적 포탑', desc: '봉인을 지키는 자동 석포. 모래탄을 쏜다' },
    { id: 'pillar', name: '봉인 기둥', desc: '황동 띠로 묶인 석주. 부수면 주변 봉인이 풀린다' },
    { id: 'drone', name: '순찰 파수꾼', desc: '회전 고리를 두른 부유 정찰기. 눈이 붉게 빛난다' },
    { id: 'mine', name: '모래 지뢰', desc: '모래에 반쯤 묻힌 가시 원반. 닿기 전에 쏴서 터뜨려라' },
    { id: 'vortex', name: '모래 회오리', desc: '치솟는 모래 소용돌이. 돌파로 뚫으면 흩어진다' },
    { id: 'oasis', name: '오아시스', desc: '선체를 손보고 호박석을 쓰는 정비소가 있는 물가' },
    { id: 'colossus', name: '모래 거신', desc: '구역의 끝을 지키는 거대한 모래 뼈 거인. 빛나는 코어가 약점' },
  ];
  const DEFAULT_SETTINGS = { bgmOn: true, bgmVol: 0.7, sfxOn: true, sfxVol: 0.8, sens: 1.0, shake: true, quality: 'auto' };
  function freshSave() {
    return {
      v: 1, amber: 0, totalAmber: 0, best: 0, bestDist: 0, totalDist: 0, kills: 0, gates: 0, maxCombo: 0, maxChain: 0,
      clears: 0, runs: 0, bestZone: 1, wins: 0,
      upgrades: { sail: 1, cannon: 1, hull: 1, magnet: 1 },
      skins: { brass: true, obsidian: false, oasis: false, silver: false }, skin: 'brass',
      ach: {}, codex: {}, settings: Object.assign({}, DEFAULT_SETTINGS),
    };
  }
  function loadSave() {
    const base = freshSave();
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return base;
      const o = JSON.parse(raw);
      if (!o || typeof o !== 'object') return base;
      for (const k of ['amber', 'totalAmber', 'best', 'bestDist', 'totalDist', 'kills', 'gates', 'maxCombo', 'maxChain', 'clears', 'runs', 'bestZone', 'wins']) if (typeof o[k] === 'number' && isFinite(o[k])) base[k] = o[k];
      if (o.upgrades) for (const k of Object.keys(base.upgrades)) base.upgrades[k] = clamp(Math.round(o.upgrades[k] || 1), 1, 6);
      if (o.skins) { for (const k of Object.keys(base.skins)) base.skins[k] = !!o.skins[k]; base.skins.brass = true; }
      if (o.skin && SKINS[o.skin] && base.skins[o.skin]) base.skin = o.skin;
      if (o.ach && typeof o.ach === 'object') base.ach = o.ach;
      if (o.codex && typeof o.codex === 'object') base.codex = o.codex;
      if (o.settings) base.settings = Object.assign(base.settings, o.settings);
      return base;
    } catch (e) { return base; }
  }
  let sv = loadSave();
  let saveTimer = null;
  function saveNow() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(sv)); } catch (e) {} }
  function saveSoon() { if (saveTimer) return; saveTimer = setTimeout(() => { saveTimer = null; saveNow(); }, 120); }

  /* ═══════════ DOM ═══════════ */
  const canvas = $('gl');
  const el = {
    hud: $('hud'), title: $('title'), pause: $('pause'), result: $('result'), sheet: $('sheet'), rotate: $('rotate'),
    sheetPanel: $('sheetPanel'), sheetKicker: $('sheetKicker'), sheetTitle: $('sheetTitle'), sheetExtra: $('sheetExtra'), sheetBody: $('sheetBody'),
    hudZone: $('hudZone'), hudZoneName: $('hudZoneName'), hudZoneFill: $('hudZoneFill'), hudDist: $('hudDist'), hudGoal: $('hudGoal'),
    score: $('score'), combo: $('combo'), hullFill: $('hullFill'), hullVal: $('hullVal'), energyFill: $('energyFill'), energyVal: $('energyVal'),
    hullMeter: $('hullMeter'), bossBar: $('bossBar'), bossName: $('bossName'), bossFill: $('bossFill'), bossSub: $('bossSub'),
    toasts: $('toasts'), banner: $('banner'), bannerK: $('bannerK'), bannerT: $('bannerT'), hint: $('hint'), hurt: $('hurt'), boostV: $('boostV'),
    stickZone: $('stickZone'), stickBase: $('stickBase'), stickKnob: $('stickKnob'), fireBtn: $('fireBtn'), dashBtn: $('dashBtn'),
    fireRing: $('fireRing'), dashRing: $('dashRing'), lock: $('lock'),
    titleSkinSub: $('titleSkinSub'), recBest: $('recBest'), recDist: $('recDist'), recAmber: $('recAmber'), sideSkinName: $('sideSkinName'), sideSw: $('sideSw'),
    startSub: $('startSub'), garageHint: $('garageHint'), achvHint: $('achvHint'),
    pauseScore: $('pauseScore'), pauseDist: $('pauseDist'),
    resKicker: $('resKicker'), resTitle: $('resTitle'), resScore: $('resScore'), resDist: $('resDist'), resCombo: $('resCombo'), resKills: $('resKills'), resAmber: $('resAmber'), resMsg: $('resMsg'),
  };

  /* ═══════════ 월드 생성 ═══════════ */
  function pickQuality(s) {
    if (s !== 'auto') return s;
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    const mem = navigator.deviceMemory || 4;
    if (!coarse && (window.devicePixelRatio || 1) >= 1 && Math.min(window.innerWidth, window.innerHeight) > 600) return 'high';
    if (mem >= 4) return 'medium';
    return 'low';
  }
  const world = new window.DesertWorld(canvas, { antialias: true });
  world.setQuality(pickQuality(sv.settings.quality));

  /* ═══════════ 상태 ═══════════ */
  const G = {
    mode: 'title', time: 0, hitstop: 0, shake: 0,
    zone: 1, phase: 'run', distInZone: 0, runDist: 0, score: 0, combo: 0, comboT: 0, bestCombo: 0, chain: 0, chainT: 0,
    kills: 0, runKills: 0, gates: 0, runGates: 0, amberRun: 0, runTime: 0, chainMax: 0,
    speed: 0, boostT: 0, dashT: 0, dashCd: 0, dashCdMax: 1.7, invuln: 0, charging: false, charge: 0, pressT: -1, pressFire: false, chargeToastDone: false, fireCd: 0,
    hull: 100, maxHull: 100, energy: 20,
    player: { x: 0, z: 0, y: 0, yaw: 0, roll: 0, pitch: 0, steer: 0, vx: 0, vz: 0, hover: 0 },
    hintT: 0, runId: 0,
  };
  const input = { sx: 0, sy: 0, keys: {}, stickId: null, stickOx: 0, stickOy: 0, stickDx: 0, stickDy: 0, mouseFire: false };
  let statsNow = null;
  function stats() {
    const u = sv.upgrades;
    return {
      speed: 31 * (1 + 0.055 * (u.sail - 1)), turn: 1 + 0.07 * (u.sail - 1),
      cannonDmg: 1 + 0.13 * (u.cannon - 1), blastR: 8.6 + 1.4 * (u.cannon - 1), chargeTime: Math.max(0.55, 0.95 - 0.06 * (u.cannon - 1)),
      maxHull: 100 + 20 * (u.hull - 1), heal: 8 + 4 * (u.hull - 1),
      magnetR: 6 + 2 * (u.magnet - 1), amberMul: 1 + 0.15 * (u.magnet - 1),
    };
  }
  function zoneDef() { return ZONES[G.zone - 1]; }

  /* ═══════════ 효과음 래퍼 ═══════════ */
  function sfx(name, a) { try { if (window.Sound && window.Sound[name]) window.Sound[name](a); } catch (e) {} }
  function applyAudioSettings() { if (window.Sound) window.Sound.setSettings(sv.settings); }

  /* ═══════════ 파티클 도우미 ═══════════ */
  const COL = {
    sand: new T.Color(0xe9c481), sandLight: new T.Color(0xffe9bd), sandDeep: new T.Color(0xc9954f),
    gold: new T.Color(0xffd27a), ember: new T.Color(0xff9a3c), white: new T.Color(0xfff6e0), red: new T.Color(0xff6a3d), teal: new T.Color(0x7fe0c9),
  };
  function emitSand(x, y, z, vx, vy, vz, color, size, life, opt) { world.emit(world.fxSand, x, y, z, vx, vy, vz, color, size, life, opt); }
  function emitGlow(x, y, z, vx, vy, vz, color, size, life, opt) { world.emit(world.fxGlow, x, y, z, vx, vy, vz, color, size, life, opt); }
  function burstSand(pos, n, power, color) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = (2 + Math.random() * 9) * power;
      emitSand(pos.x + (Math.random() - .5) * 1.5, pos.y + Math.random() * 1.2, pos.z + (Math.random() - .5) * 1.5,
        Math.cos(a) * sp, 3 + Math.random() * 9 * power, Math.sin(a) * sp, color || (Math.random() > .5 ? COL.sand : COL.sandLight), 0.9 + Math.random() * 1.8, 0.7 + Math.random() * 0.8, { g: 9, drag: 0.9, fade: 1.1, grow: 0.8 });
    }
  }
  function burstGlow(pos, n, power, color) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, el = Math.random() * Math.PI * 0.6, sp = (3 + Math.random() * 12) * power;
      emitGlow(pos.x, pos.y + Math.random() * 0.8, pos.z, Math.cos(a) * Math.cos(el) * sp, Math.sin(el) * sp + 2, Math.sin(a) * Math.cos(el) * sp, color || COL.gold, 0.35 + Math.random() * 0.55, 0.4 + Math.random() * 0.6, { g: 6, drag: 1.4, fade: 1.3 });
    }
  }

  /* ═══════════ 엔티티 풀 ═══════════ */
  const ents = [];
  const pools = { gate: [], crystal: [], turret: [], pillar: [], drone: [], mine: [], vortex: [], pickup: [], bolt: [], shot: [] };
  const landmarks = [];
  const titleProps = [];

  function newEnt(kind) {
    const w = world;
    let obj, extra = {};
    if (kind === 'gate') { obj = w.buildGate(); extra = { r: 5.3, cy: 6.2, tgtH: 6.2, glow: obj.halo }; }
    else if (kind === 'crystal') { obj = w.buildCrystal((Math.random() * 9999) | 0); extra = { hp: 1, rad: 3.4, tgtH: 1.8, h: 1.8 }; }
    else if (kind === 'turret') { obj = w.buildTurret(); extra = { hp: 3, rad: 2.0, tgtH: 3.9, h: 4.2 }; }
    else if (kind === 'pillar') { obj = w.buildPillar(); extra = { hp: 2, rad: 2.0, tgtH: 3.8, h: 4.2 }; }
    else if (kind === 'drone') { obj = w.buildDrone(); extra = { hp: 2, rad: 1.5, tgtH: 0.2, h: 0.4 }; }
    else if (kind === 'mine') { obj = w.buildMine(); extra = { hp: 1, rad: 1.9, tgtH: 0.8, h: 0.8 }; }
    else if (kind === 'vortex') { obj = w.buildVortex(); extra = { rad: 4.7, tgtH: 6 }; }
    else if (kind === 'pickup') { obj = w.buildPickup(); extra = {}; }
    else if (kind === 'bolt') { obj = w.buildBolt(); extra = {}; }
    else if (kind === 'shot') {
      const s = new T.Sprite(new T.SpriteMaterial({ map: world.tex.glow, color: 0xffe2a0, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.95 }));
      s.scale.set(2.6, 2.6, 1); s.visible = false; world.scene.add(s);
      obj = { sprite: s }; extra = { sprite: s };
    }
    const grp = obj && obj.isObject3D ? obj : (obj && obj.group ? obj.group : null);
    const e = Object.assign({ kind, obj, active: false, group: grp, x: 0, z: 0, y: 0 }, extra);
    return e;
  }
  function acquire(kind) {
    const pool = pools[kind];
    let e = pool.find((q) => !q.active);
    if (!e) { e = newEnt(kind); pool.push(e); if (e.group) world.scene.add(e.group); }
    e.active = true;
    if (e.group) e.group.visible = true; else if (e.obj && e.obj.visible !== undefined) e.obj.visible = true;
    return e;
  }
  function releaseEnt(e) {
    e.active = false;
    if (e.group) e.group.visible = false;
    else if (e.obj && e.obj.visible !== undefined) e.obj.visible = false;
    if (e.kind === 'shot' && e.obj.sprite) e.obj.sprite.visible = false;
  }
  function clearEnts() {
    for (const e of ents) releaseEnt(e);
    ents.length = 0;
    for (const k of Object.keys(pools)) if (k !== 'shot') for (const e of pools[k]) releaseEnt(e);
  }

  function addEnt(kind, x, z, o) {
    const e = acquire(kind);
    e.x = x; e.z = z;
    e.ground = DUNE.h(x, z);
    Object.assign(e, o || {});
    if (e.group) { e.group.position.set(x, e.ground + (e.yOff || 0), z); e.group.rotation.set(0, e.rotY || 0, 0); e.group.scale.setScalar(e.scale || 1); }
    if (kind === 'gate') { e.passed = false; e.spin = Math.random() * 6; e.cy = 6.15; e.obj.halo.material.opacity = 0.5; e.rotY = (Math.random() - 0.5) * 0.5; if (e.group) e.group.rotation.y = e.rotY; }
    if (kind === 'crystal') { e.hp = 1; e.seed = Math.random() * 10; }
    if (kind === 'turret') { e.hp = 3; e.fireT = 1.6 + Math.random() * 1.4; e.rotY = 0; }
    if (kind === 'pillar') { e.hp = 2; e.rotY = Math.random() * 0.8; }
    if (kind === 'drone') { e.hp = 2; e.baseX = x; e.baseZ = z; e.phase = Math.random() * 6; e.fireT = 1.8 + Math.random() * 1.5; e.hoverH = 3.6 + Math.random() * 1.2; }
    if (kind === 'mine') { e.hp = 1; e.blink = Math.random() * 6; }
    if (kind === 'vortex') { e.drift = (Math.random() - 0.5) * 4.5; e.rot = Math.random() * 6; }
    if (kind === 'pickup') {
      e.vx = (Math.random() - 0.5) * 7; e.vy = 5 + Math.random() * 5; e.vz = (Math.random() - 0.5) * 7;
      e.life = 14; e.yOff = 0.9; e.spin = Math.random() * 6; e.magnet = false; e.val = o && o.val ? o.val : 1;
    }
    if (kind !== 'pickup' && kind !== 'shot' && kind !== 'bolt') ents.push(e);
    else if (kind === 'bolt') ents.push(e);
    return e;
  }

  /* ═══════════ 코드덱스 / 업적 기록 ═══════════ */
  function seeCodex(id) { if (!sv.codex[id]) { sv.codex[id] = true; saveSoon(); } }
  function checkAchievements(silent) {
    let changed = false;
    for (const a of ACHS) {
      const v = a.get(sv);
      if (v >= a.goal && !sv.ach[a.id]) {
        sv.ach[a.id] = true; changed = true;
        if (!silent && G.mode === 'playing') toast(`업적 달성 · ${a.name}`, 'gold');
      }
    }
    if (changed) saveSoon();
    return changed;
  }

  /* ═══════════ UI: 토스트 · 배너 ═══════════ */
  function toast(text, cls) {
    const d = document.createElement('div');
    d.className = 'toast ' + (cls || '');
    d.textContent = text;
    el.toasts.appendChild(d);
    while (el.toasts.children.length > 4) el.toasts.removeChild(el.toasts.firstChild);
    setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, 1200);
  }
  function banner(k, t) {
    el.bannerK.textContent = k; el.bannerT.textContent = t;
    el.banner.classList.remove('show'); void el.banner.offsetWidth; el.banner.classList.add('show');
  }
  let hintTimer = null;
  function showHint(text, ms) {
    el.hint.textContent = text; el.hint.classList.add('on');
    if (hintTimer) clearTimeout(hintTimer);
    hintTimer = setTimeout(() => el.hint.classList.remove('on'), ms || 4200);
  }

  /* ═══════════ 타이틀 무대 ═══════════ */
  function buildTitleProps() {
    const defs = [
      ['arch', -36, -62, 1.25, 0.35], ['obelisk', 31, -50, 1.0, -0.5], ['obelisk', 38, -38, 0.82, 0.4],
      ['oasis', -30, -34, 0.95, 0.3], ['tower', 34, -72, 1.0, -0.4], ['rocks', 20, -24, 0.9, 0.2], ['statue', -44, -84, 1.0, 1.1],
      ['rocks', -20, -16, 0.6, 0.9],
    ];
    for (const [kind, x, z, sc, ry] of defs) {
      const b = world.buildLandmark(kind, (x * 13 + z * 7) | 0);
      const g = b.group;
      g.position.set(x, DUNE.h(x, z) - 0.25, z); g.rotation.y = ry; g.scale.setScalar(sc);
      world.scene.add(g); titleProps.push({ kind, b, g, x, z });
      if (kind === 'oasis') seeCodex('oasis');
    }
    // 타이틀 앞쪽 결정 군집 하나 (구도용)
    const cr = world.buildCrystal(4242);
    cr.group.position.set(13.5, DUNE.h(13.5, -21) - 0.1, -21); cr.group.scale.setScalar(0.85); world.scene.add(cr.group);
    titleProps.push({ kind: 'crystal', b: cr, g: cr.group, x: 13.5, z: -21 });
  }
  function animateTitleProps(dt, t) {
    for (const p of titleProps) {
      if (p.kind === 'tower') { p.b.rotor.rotation.z += dt * 1.6; }
      else if (p.kind === 'oasis') { for (const f of p.b.fronds) f.m.rotation.z = f.base + Math.sin(t * 1.7 + f.ph) * 0.09; }
      else if (p.kind === 'arch') { p.b.med.rotation.z += dt * 0.3; }
      else if (p.kind === 'statue') { p.b.gem.rotation.y += dt * 1.2; }
    }
  }

  /* ═══════════ 랜드마크 스포너 ═══════════ */
  let landCursorZ = 0, landSide = 1, landIdx = 0;
  const landRng = rng(20270101);
  function spawnLandmark(z) {
    landSide = -landSide;
    let kind;
    const ix = landIdx++ % 8;
    const table = { 1: ['arch', 'rocks', 'oasis', 'obelisk', 'rocks', 'tower', 'rocks', 'statue'], 2: ['arch', 'obelisk', 'aqueduct', 'statue', 'rocks', 'tower', 'arch', 'obelisk'], 3: ['obelisk', 'statue', 'tower', 'aqueduct', 'rocks', 'arch', 'rocks', 'obelisk'] }[G.zone] || ['rocks'];
    kind = table[(ix + (G.zone * 3)) % 8];
    const side = landSide;
    let x = side * (56 + landRng() * 16);
    let ry = side > 0 ? -Math.PI / 2 + (landRng() - 0.5) * 0.4 : Math.PI / 2 + (landRng() - 0.5) * 0.4;
    let zz = z + (landRng() - 0.5) * 12;
    if (kind === 'aqueduct') { x = side * 72; ry = side > 0 ? -Math.PI / 2 : Math.PI / 2; zz = z; }
    if (kind === 'rocks') { x = side * (48 + landRng() * 12); zz = z - 12; }
    const b = world.buildLandmark(kind, (landIdx * 7919 + 13) | 0);
    const g = b.group;
    g.position.set(x, DUNE.h(x, zz) - 0.28, zz); g.rotation.y = ry;
    const sc = kind === 'oasis' ? 0.95 : 0.9 + landRng() * 0.28;
    g.scale.setScalar(sc);
    world.scene.add(g);
    const rec = { kind, b, g, x, z: zz };
    landmarks.push(rec);
    return rec;
  }
  function clearLandmarks() {
    for (const l of landmarks) world.scene.remove(l.g);
    landmarks.length = 0;
  }
  function animateLandmarks(dt, t) {
    for (const p of landmarks) {
      if (p.kind === 'tower') p.b.rotor.rotation.z += dt * 1.8;
      else if (p.kind === 'oasis') { for (const f of p.b.fronds) f.m.rotation.x = Math.sin(t * 1.6 + f.ph) * 0.07; }
      else if (p.kind === 'arch') p.b.med.rotation.z += dt * 0.3;
      else if (p.kind === 'statue') p.b.gem.rotation.y += dt * 1.2;
    }
  }

  /* ═══════════ 구역 스포너 ═══════════ */
  let spawnCursor = 0, patternIdx = 0, spawnRng = rng(1);
  const SPAWN_AHEAD = 250;
  function resetSpawner() {
    spawnCursor = G.player.z - 95;
    patternIdx = 0;
    spawnRng = rng((Date.now() % 99991) + 7);
    landCursorZ = G.player.z - 110; landSide = 1; landIdx = 0;
    clearLandmarks();
  }
  function nextGap(base) { return base + spawnRng() * 14; }

  function spawnPattern() {
    const z = spawnCursor;
    const z2 = G.zone;
    const r = spawnRng;
    const roll = r();
    // 구역별 패턴 확률표
    const tables = {
      1: [['gates', 0.2], ['crystals', 0.26], ['turret', 0.12], ['pillars', 0.08], ['drone', 0.08], ['mines', 0.12], ['vortex', 0.06], ['rocksCrystal', 0.08]],
      2: [['gates', 0.16], ['crystals', 0.2], ['turret', 0.18], ['pillars', 0.12], ['drone', 0.12], ['mines', 0.1], ['vortex', 0.08], ['rocksCrystal', 0.04]],
      3: [['gates', 0.15], ['crystals', 0.16], ['turret', 0.17], ['pillars', 0.13], ['drone', 0.15], ['mines', 0.1], ['vortex', 0.14]],
    }[z2] || [];
    let acc = 0, pick = tables[tables.length - 1][0];
    for (const [name, p] of tables) { acc += p; if (roll <= acc) { pick = name; break; } }

    if (pick === 'gates') {
      // 바람의 문: 완만한 사인 곡선을 그리며 4~5개가 이어진다 (건축적 축)
      const n = 4 + (r() > 0.5 ? 1 : 0);
      const ph = r() * 6.28, amp = 14 + r() * 10, cx = (r() - 0.5) * 14;
      const spacing = 17;
      for (let i = 0; i < n; i++) {
        const x = clamp(cx + Math.sin(ph + i * 0.72) * amp, -36, 36);
        const e = addEnt('gate', x, z - i * spacing);
        e.passed = false;
      }
      G.lastGateZ = z - n * spacing;
      return spacing * n + nextGap(30);
    }
    if (pick === 'crystals') {
      const n = 2 + Math.floor(r() * 2);
      const side = r() > 0.5 ? 1 : -1;
      const cx = (r() - 0.5) * 26;
      for (let i = 0; i < n; i++) {
        const x = clamp(cx + side * (i * 10 + 2) + (r() - 0.5) * 3, -36, 36);
        addEnt('crystal', x, z - i * 9);
        seeCodex('crystal');
      }
      return 18 + nextGap(22);
    }
    if (pick === 'rocksCrystal') {
      const cx = (r() - 0.5) * 40;
      addEnt('crystal', cx, z); addEnt('crystal', clamp(cx + 9, -36, 36), z - 8);
      seeCodex('crystal');
      return 20 + nextGap(22);
    }
    if (pick === 'turret') {
      // 유적 포탑 진지: 좌우 한 쌍 + 가운데 봉인 기둥 (축대 위 배치)
      const spread = 13 + r() * 9;
      addEnt('turret', -spread, z, { rotY: 0.5 });
      addEnt('turret', spread, z - 4, { rotY: -0.5 });
      if (r() > 0.45) { addEnt('pillar', clamp((r() - 0.5) * 10, -8, 8), z - 22); seeCodex('pillar'); }
      addEnt('crystal', 0, z - 12);
      seeCodex('turret'); seeCodex('crystal'); seeCodex('pillar');
      return 36 + nextGap(26);
    }
    if (pick === 'pillars') {
      const spread = 12 + r() * 8;
      addEnt('pillar', -spread, z); addEnt('pillar', spread, z - 5);
      addEnt('crystal', 0, z - 18);
      seeCodex('pillar'); seeCodex('crystal');
      return 34 + nextGap(26);
    }
    if (pick === 'drone') {
      const n = G.zone >= 3 ? 2 : (r() > 0.5 ? 2 : 1);
      for (let i = 0; i < n; i++) addEnt('drone', (r() - 0.5) * 44, z - i * 14);
      seeCodex('drone');
      return 24 + nextGap(24);
    }
    if (pick === 'mines') {
      const n = 3 + Math.floor(r() * 2), baseX = (r() - 0.5) * 22, step = 8 + r() * 4;
      for (let i = 0; i < n; i++) addEnt('mine', clamp(baseX + (i - (n - 1) / 2) * step, -34, 34), z - (i % 2) * 6);
      seeCodex('mine');
      return 18 + nextGap(22);
    }
    if (pick === 'vortex') {
      const n = G.zone >= 3 ? 2 : 1;
      for (let i = 0; i < n; i++) addEnt('vortex', clamp((r() - 0.5) * 56, -34, 34), z - i * 26);
      seeCodex('vortex');
      return 30 + nextGap(24);
    }
    return nextGap(24);
  }

  function updateSpawner() {
    const pz = G.player.z;
    while (spawnCursor > pz - SPAWN_AHEAD) {
      const gap = spawnPattern();
      spawnCursor -= gap;
      if (++patternIdx % 2 === 0) { /* 랜드마크는 별도 커서 */ }
    }
    while (landCursorZ > pz - SPAWN_AHEAD - 40) {
      spawnLandmark(landCursorZ);
      landCursorZ -= 62 + landRng() * 46;
    }
    // 사거리 뒤로 지난 것 회수
    for (let i = ents.length - 1; i >= 0; i--) {
      const e = ents[i];
      if (!e.active) { ents.splice(i, 1); continue; }
      if (e.kind === 'bolt') continue;
      if (e.z > pz + 26) { releaseEnt(e); ents.splice(i, 1); }
    }
    for (let i = landmarks.length - 1; i >= 0; i--) {
      if (landmarks[i].z > pz + 60) { world.scene.remove(landmarks[i].g); landmarks.splice(i, 1); }
    }
  }

  /* ═══════════ 사격 · 조준 ═══════════ */
  let aimEnt = null, aimPos = new T.Vector3(), aimBoss = false;
  const _v1 = new T.Vector3(), _v2 = new T.Vector3(), _v3 = new T.Vector3();

  function entTargetPos(e, out) {
    return out.set(e.x, e.ground + (e.tgtH || 1.5) + (e.kind === 'drone' ? e.hoverH : 0), e.z);
  }
  function findAimTarget() {
    const p = G.player;
    if (G.phase === 'boss' || G.phase === 'bossDown') {
      if (G.boss && !G.boss.dead) {
        const cores = world.boss.cores;
        const c = cores[G.zone % cores.length] || cores[0];
        c.g.getWorldPosition(aimPos);
        aimBoss = true; aimEnt = null;
        return true;
      }
      aimBoss = false; aimEnt = null; return false;
    }
    let best = null, bestScore = 1e9, bestPos = null;
    for (const e of ents) {
      if (!e.active || e.kind === 'gate' || e.kind === 'vortex' || e.kind === 'bolt') continue;
      const dz = p.z - e.z;
      if (dz < 4 || dz > 112) continue;
      const dx = e.x - p.x;
      const limit = 16 + dz * 0.62;
      if (Math.abs(dx) > limit) continue;
      const ang = Math.abs(Math.atan2(dx, dz));
      const sc = ang * 115 + dz * 0.28;
      if (sc < bestScore) {
        bestScore = sc; best = e; bestPos = entTargetPos(e, new T.Vector3());
      }
    }
    aimBoss = false; aimEnt = best;
    if (best) { aimPos.copy(bestPos); return true; }
    return false;
  }
  function aimAheadPos(out) {
    const p = G.player;
    return out.set(clamp(p.x, -34, 34), DUNE.h(p.x, p.z - 58) + 3.2, p.z - 58);
  }
  function prowPos(out) {
    const p = G.player;
    return out.set(p.x - Math.sin(p.yaw) * 3.8, p.y + 0.35, p.z - Math.cos(p.yaw) * 3.8);
  }

  function updateAim(dt) {
    const has = findAimTarget();
    if (has && G.mode === 'playing') {
      _v1.copy(aimPos).project(world.camera);
      const w = window.innerWidth, h = window.innerHeight;
      const sx = (_v1.x * 0.5 + 0.5) * w, sy = (-_v1.y * 0.5 + 0.5) * h;
      const onScreen = _v1.z < 1 && sx > -40 && sx < w + 40 && sy > -40 && sy < h + 40;
      if (onScreen) {
        el.lock.style.transform = `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px)`;
        el.lock.classList.add('on');
        el.lock.classList.toggle('charged', G.charging && G.charge >= 0.999);
        el.lock.classList.toggle('boss', aimBoss);
      } else el.lock.classList.remove('on');
    } else el.lock.classList.remove('on');
  }

  function tapShot() {
    if (G.fireCd > 0) return;
    G.fireCd = 0.17;
    const has = findAimTarget();
    const from = prowPos(new T.Vector3());
    const target = has ? aimPos.clone() : aimAheadPos(new T.Vector3());
    const s = acquire('shot');
    s.active = true;
    s.pos = from.clone(); s.target = has ? { ent: aimEnt, boss: aimBoss, pos: target.clone() } : { pos: target.clone() };
    s.life = has ? 1.6 : 1.0; s.kind = 'shot';
    s.sprite.visible = true; s.sprite.position.copy(from);
    G.shots = G.shots || [];
    G.shots.push(s);
    sfx('tapShot');
  }
  function updateShots(dt) {
    if (!G.shots) return;
    for (let i = G.shots.length - 1; i >= 0; i--) {
      const s = G.shots[i];
      if (!s.active) { G.shots.splice(i, 1); continue; }
      s.life -= dt;
      if (s.target.ent && s.target.ent.active) entTargetPos(s.target.ent, s.target.pos);
      else if (s.target.boss && G.boss && !G.boss.dead && aimBoss) { /* 보스 코어는 현재 조준점 추적 */ _v2.copy(aimPos); s.target.pos.lerp(_v2, Math.min(1, dt * 6)); }
      const dir = _v1.copy(s.target.pos).sub(s.pos);
      const dist = dir.length();
      const step = 135 * dt;
      if (dist <= step + 1.2 || s.life <= 0) {
        s.pos.copy(s.target.pos);
        impactShot(s);
        s.active = false; s.sprite.visible = false; G.shots.splice(i, 1);
        continue;
      }
      dir.multiplyScalar(step / dist);
      s.pos.add(dir);
      s.sprite.position.copy(s.pos);
      // 꼬리 불꽃
      emitGlow(s.pos.x, s.pos.y, s.pos.z, -dir.x * 12 + (Math.random() - .5) * 2, (Math.random() - .5) * 2, -dir.z * 12 + (Math.random() - .5) * 2, COL.gold, 0.5 + Math.random() * 0.5, 0.22, { g: 0, drag: 2.2, fade: 1.4 });
    }
  }
  function impactShot(s) {
    const pos = s.target.pos;
    world.spawnFlash(pos.x, pos.y, pos.z, 0.9, 2.4, 0.2, 0xffcf7a);
    burstGlow(pos, 5, 0.6, COL.gold);
    if (s.target.boss && G.boss && !G.boss.dead) { damageBoss(2.6 * stats().cannonDmg * (1 + sv.upgrades.cannon * 0.0)); sfx('stone', 0); return; }
    const e = s.target.ent;
    if (e && e.active) damageEnt(e, 1, { src: 'tap' });
  }

  /* ── 충전 발사 (태양포) ── */
  function startCharge() {
    if (G.charging) return;
    G.charging = true; G.charge = 0; G.chargeToastDone = false;
    sfx('chargeStart');
  }
  function cancelCharge() { if (G.charging) { G.charging = false; G.charge = 0; sfx('chargeStop'); } }
  function releaseFire() {
    if (!G.charging) { tapShot(); return; }
    const p = G.charge;
    G.charging = false; G.charge = 0; sfx('chargeStop');
    if (p < 0.16) { tapShot(); return; }
    G.energy = Math.max(0, G.energy - CHARGE_COST);
    fireCharged(p);
  }
  function fireCharged(power) {
    const st = stats();
    const has = findAimTarget();
    const hit = has ? aimPos.clone() : aimAheadPos(new T.Vector3());
    const from = prowPos(new T.Vector3());
    const dir = _v1.copy(hit).sub(from).normalize();
    // 광선
    world.spawnBeam(from, hit, 0.22 + power * 0.2, 0xffa63c);
    world.spawnFlash(from.x, from.y, from.z, 0.6, 1.6, 0.2, 0xffb456);
    world.spawnFlash(hit.x, hit.y, hit.z, 1.2, 3.4 + power * 1.6, 0.3, 0xffa848);
    const gy = DUNE.h(hit.x, hit.z);
    world.spawnRing(hit.x, gy + 0.35, hit.z, 1.2, (st.blastR + 4) * (0.75 + power * 0.45), 0.62, 0xffb04a, 0.72);
    world.spawnRing(hit.x, gy + 0.5, hit.z, 0.6, (st.blastR + 1) * (0.7 + power * 0.4), 0.42, 0xffd27a, 0.55);
    const blastPos = new T.Vector3(hit.x, gy + 1.2, hit.z);
    burstSand(blastPos, 34 + Math.round(power * 14), 1.25 + power * 0.5, COL.sand);
    burstGlow(blastPos, 13, 0.9 + power * 0.6, COL.gold);
    for (let i = 0; i < 7; i++) {
      const a = Math.random() * Math.PI * 2, sp = 6 + Math.random() * 12;
      emitSand(hit.x, gy + 0.4, hit.z, Math.cos(a) * sp, 4 + Math.random() * 6, Math.sin(a) * sp, COL.sandDeep, 2.2 + Math.random() * 2.2, 0.9 + Math.random() * 0.5, { g: 8, drag: 1.1, fade: 1.0, grow: 1.2 });
    }
    G.hitstop = 0.06; G.shake = Math.max(G.shake, 0.55 + power * 0.5);
    sfx('blast', 0.55 + power * 0.45);
    const R = st.blastR * (0.72 + power * 0.42);
    const victims = [];
    if (G.phase === 'boss') {
      if (G.boss && !G.boss.dead) {
        const dmg = (24 + power * 24) * st.cannonDmg;
        damageBoss(dmg, true);
      }
      // 보스전에서 남은 볼트도 쓸어버린다
      for (const e of ents) if (e.active && e.kind === 'bolt' && _v2.set(e.x, e.fy !== undefined ? e.fy : e.y, e.z).distanceTo(hit) < R) { releaseEnt(e); }
      return;
    }
    for (const e of ents) {
      if (!e.active || e.kind === 'gate' || e.kind === 'vortex' || e.kind === 'bolt') continue;
      const d2 = Math.hypot(e.x - hit.x, e.z - hit.z);
      if (d2 <= R + (e.kind === 'crystal' ? 1.6 : 0.6)) victims.push({ e, d: d2 });
    }
    victims.sort((a, b) => a.d - b.d);
    G.chainQueue = G.chainQueue || [];
    victims.forEach((v, i) => {
      G.chainQueue.push({ t: G.time + i * 0.075, e: v.e, idx: i, total: victims.length, power });
    });
    if (victims.length >= 2) G.pendingChainToast = victims.length;
  }
  function updateChainQueue() {
    if (!G.chainQueue || !G.chainQueue.length) return;
    for (let i = 0; i < G.chainQueue.length; i++) {
      const q = G.chainQueue[i];
      if (G.time >= q.t) {
        G.chainQueue.splice(i, 1); i--;
        if (q.e && q.e.active) {
          const pos = entTargetPos(q.e, new T.Vector3());
          const gy = q.e.ground;
          world.spawnFlash(pos.x, gy + 1, pos.z, 1.1, 4.2 + q.idx * 0.3, 0.3, 0xffb456);
          world.spawnRing(pos.x, gy + 0.3, pos.z, 0.8, 6.5 + q.idx * 0.4, 0.45, 0xffe0a0, 0.85);
          burstSand(new T.Vector3(pos.x, gy + 0.8, pos.z), 16, 1.0, COL.sand);
          burstGlow(new T.Vector3(pos.x, gy + 1.2, pos.z), 10, 0.9, COL.gold);
          damageEnt(q.e, 99, { src: 'blast', chainIdx: q.idx, chainTotal: q.total });
          G.shake = Math.max(G.shake, 0.3);
        }
        if (q.idx === q.total - 1 && q.total >= 2) {
          const n = q.total;
          G.chain = Math.max(G.chain, n);
          if (n > (sv.maxChain || 0)) { sv.maxChain = n; }
          if (n >= 5) { toast(`연쇄 폭발 ×${n}!`, 'gold'); checkAchievements(); }
          else toast(`연쇄 폭발 ×${n}`, 'gold');
          G.score += n * 90;
        }
      }
    }
  }

  /* ═══════════ 피격 · 격파 ═══════════ */
  const SCORE = { crystal: 70, turret: 180, pillar: 150, drone: 140, mine: 60, vortex: 160, gate: 120 };
  const AMBER = { crystal: 4, turret: 4, pillar: 4, drone: 4, mine: 2, vortex: 3 };
  const AMBER_VAL = 2;
  function comboAdd(n) {
    G.combo += n; G.comboT = 3.2;
    if (G.combo > G.bestCombo) G.bestCombo = G.combo;
    const c = el.combo;
    c.textContent = '×' + G.combo;
    c.classList.add('on');
    c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop');
  }
  function resetCombo() {
    G.combo = 0; G.comboT = 0; el.combo.classList.remove('on');
  }
  function dropAmber(pos, n) {
    for (let i = 0; i < n; i++) {
      const p = addEnt('pickup', pos.x + (Math.random() - .5) * 2.2, pos.z + (Math.random() - .5) * 2.2, { val: AMBER_VAL });
      p.ground = DUNE.h(p.x, p.z);
      p.yOff = 0.8 + Math.random() * 0.8;
    }
    // ents에는 pickup이 안 들어가므로 별도 배열 관리 불필요 — pools.pickup에서 활성만 갱신
  }
  function spawnExplosion(pos, e) {
    if (e) seeCodex(e.kind);
  }
  function damageEnt(e, dmg, opt) {
    if (!e || !e.active) return false;
    opt = opt || {};
    if (e.kind === 'crystal' || e.kind === 'mine') e.hp = 0; else e.hp -= dmg;
    const pos = entTargetPos(e, new T.Vector3());
    const gy = e.ground;
    if (e.kind === 'turret' && e.hp > 0) { sfx('metal', 0); world.spawnFlash(pos.x, pos.y, pos.z, 1.0, 3.2, 0.18, 0xffd0a0); burstGlow(pos, 5, 0.5, COL.gold); return false; }
    if ((e.kind === 'drone' || e.kind === 'pillar') && e.hp > 0) { sfx(e.kind === 'drone' ? 'metal' : 'stone', 0); world.spawnFlash(pos.x, pos.y, pos.z, 1.0, 3.2, 0.18, 0xffd0a0); burstGlow(pos, 5, 0.5, COL.gold); return false; }
    // 격파
    let amberN = AMBER[e.kind] || 2;
    if (e.kind === 'mine') {
      // 지뢰는 주변 지뢰·결정을 연쇄 폭발시킨다
      const near = ents.filter((q) => q.active && q !== e && (q.kind === 'mine' || q.kind === 'crystal') && Math.hypot(q.x - e.x, q.z - e.z) < 9);
      for (const q of near) { if (q.kind === 'mine') { q.hp = 0; damageEnt(q, 99, { src: 'minechain' }); } else if (q.kind === 'crystal') { q.hp = 0; damageEnt(q, 99, { src: 'minechain' }); } }
      sfx('blast', 0.35);
    } else if (e.kind === 'crystal') sfx('crystal', Math.min(11, G.combo));
    else if (e.kind === 'turret' || e.kind === 'drone') sfx('metal', G.combo);
    else if (e.kind === 'pillar') sfx('stone', G.combo);
    else if (e.kind === 'vortex') sfx('dash');
    else sfx('stone', 0);

    // 시각 효과
    if (e.kind === 'crystal') {
      // 결정 파편: 유리 조각처럼 반짝이는 20~30개 + 모래
      burstGlow(pos, 18, 0.9, COL.ember);
      burstGlow(pos, 5, 1.2, COL.gold);
      burstSand(new T.Vector3(e.x, gy + 0.7, e.z), 14, 0.9, COL.sand);
      world.spawnRing(e.x, gy + 0.25, e.z, 0.6, 5.5, 0.4, 0xffd27a, 0.8);
    } else if (e.kind === 'vortex') {
      burstSand(new T.Vector3(e.x, gy + 3, e.z), 34, 1.3, COL.sandLight);
      burstSand(new T.Vector3(e.x, gy + 6, e.z), 18, 1.0, COL.sand);
    } else if (e.kind === 'mine') {
      burstGlow(new T.Vector3(e.x, gy + 1, e.z), 20, 1.5, COL.ember);
      burstSand(new T.Vector3(e.x, gy + 0.6, e.z), 22, 1.2, COL.sandDeep);
      world.spawnRing(e.x, gy + 0.25, e.z, 0.8, 8, 0.45, 0xffb060, 0.9);
      world.spawnFlash(e.x, gy + 1.4, e.z, 2.0, 7, 0.3, 0xffa64e);
    } else {
      burstGlow(pos, 16, 1.1, COL.gold);
      burstSand(new T.Vector3(e.x, gy + 0.7, e.z), 20, 1.1, COL.sand);
      world.spawnFlash(pos.x, pos.y, pos.z, 1.8, 7, 0.32, 0xffc46a);
      world.spawnRing(e.x, gy + 0.3, e.z, 0.8, 6.5, 0.45, 0xffd27a, 0.8);
    }
    dropAmber(pos, amberN);
    comboAdd(1);
    G.kills++; G.runKills++;
    const mult = 1 + Math.min(G.combo, 40) * 0.05;
    G.score += Math.round((SCORE[e.kind] || 50) * mult);
    releaseEnt(e);
    const ix = ents.indexOf(e); if (ix >= 0) ents.splice(ix, 1);
    return true;
  }
  function hurt(amount, msg) {
    if (G.invuln > 0 || G.dashT > 0 || G.mode !== 'playing' || G.phase === 'bossDown') return;
    G.hull -= amount; G.invuln = 1.15;
    G.shake = Math.max(G.shake, 0.75);
    sfx('hurt');
    el.hurt.classList.add('on');
    setTimeout(() => el.hurt.classList.remove('on'), 110);
    resetCombo();
    if (msg) toast(msg, 'red');
    if (G.hull <= 0) { G.hull = 0; finishRun(false, 'hull'); }
  }

  /* ═══════════ 적 탄 (볼트) ═══════════ */
  function fireBolt(x, y, z, tx, ty, tz, speed) {
    const e = acquire('bolt');
    e.active = true;
    const dx = tx - x, dy = ty - y, dz = tz - z;
    const d = Math.hypot(dx, dy, dz) || 1;
    e.x = x; e.z = z; e.fx = x; e.fy = y; e.fz = z;
    e.vx = dx / d * speed; e.vy = dy / d * speed; e.vz = dz / d * speed;
    e.life = 6; e.kind = 'bolt';
    e.group.position.set(x, y, z);
    ents.push(e);
    sfx('block');
    return e;
  }
  function updateBolts(dt) {
    const p = G.player;
    for (let i = ents.length - 1; i >= 0; i--) {
      const e = ents[i];
      if (!e.active || e.kind !== 'bolt') continue;
      e.life -= dt;
      e.fx += e.vx * dt; e.fy += e.vy * dt; e.fz += e.vz * dt;
      e.group.position.set(e.fx, e.fy, e.fz);
      e.x = e.fx; e.z = e.fz;
      emitGlow(e.fx, e.fy, e.fz, (Math.random() - .5) * 2, (Math.random() - .5) * 2, (Math.random() - .5) * 2, COL.ember, 0.8, 0.3, { g: 0, drag: 1, fade: 1.2 });
      if (!e.done && Math.hypot(e.fx - p.x, e.fy - (p.y + 0.4), e.fz - p.z) < 2.1) {
        e.done = true;
        world.spawnFlash(e.fx, e.fy, e.fz, 1.5, 6, 0.25, 0xff8a4a);
        burstGlow(new T.Vector3(e.fx, e.fy, e.fz), 10, 1, COL.ember);
        hurt(14);
        releaseEnt(e); ents.splice(i, 1); continue;
      }
      if (e.life <= 0 || e.fy < DUNE.h(e.fx, e.fz) - 0.5) {
        if (e.fy < DUNE.h(e.fx, e.fz) + 0.3) { burstSand(new T.Vector3(e.fx, DUNE.h(e.fx, e.fz) + 0.3, e.fz), 6, 0.7, COL.sand); }
        releaseEnt(e); ents.splice(i, 1);
      }
    }
  }

  /* ═══════════ 보스 ═══════════ */
  const BOSS_BASE_DIST = 58;
  function startBoss() {
    G.phase = 'boss';
    const zd = zoneDef();
    // 남아 있는 전방 오브젝트 정리
    for (const e of ents) if (e.kind !== 'bolt') releaseEnt(e);
    for (let i = ents.length - 1; i >= 0; i--) if (ents[i].kind !== 'bolt') ents.splice(i, 1);
    G.chainQueue = [];
    if (G.charging) cancelCharge();
    const p = G.player;
    G.arena = { x: clamp(p.x * 0.5, -10, 10), z: p.z - 26 };
    const b = world.boss;
    const sc = zd.scale;
    b.group.scale.setScalar(sc);
    b.group.visible = true;
    G.boss = { hp: zd.bossHp, max: zd.bossHp, t: 0, emerge: 0, state: 'emerge', atk: 2.2, lunge: 0, burrow: 0, vuln: false, hurtT: 0, wave: null, dead: false, phase2: false, originX: G.arena.x, originZ: G.arena.z - BOSS_BASE_DIST, slamT: 0, boltN: 0, headOff: 23, side: G.zone === 2 ? -1 : 1 };
    seeCodex('colossus');
    el.bossBar.classList.remove('hidden');
    el.bossName.textContent = zd.bossName;
    el.hudGoal.textContent = fmt(zd.goal);
    G.speed = Math.min(G.speed, 16);
    el.hint.classList.remove('on');
    banner('모래 거신 강림', zd.bossName);
    sfx('bossRoar');
    if (window.Sound) window.Sound.playBgm('boss');
    G.shake = 0.9;
  }
  function bossBaseGround() {
    const g = G.boss;
    const bx = g.originX, bz = g.originZ;
    return DUNE.h(bx, bz);
  }
  function bossHeadPos(out) {
    return world.boss.head.getWorldPosition(out);
  }
  function chooseBossAttack() {
    const b = G.boss, z = G.zone;
    const r = Math.random();
    const phase2 = b.hp < b.max * 0.5;
    b.phase2 = phase2;
    const wSlam = (z === 1 ? 0.28 : z === 2 ? 0.34 : 0.36) + (phase2 ? 0.08 : 0);
    const wBurrow = (z === 1 ? 0.16 : 0.2) + (phase2 ? 0.04 : 0);
    if (r < wSlam) { b.state = 'slam'; b.slamT = 0; b.wave = null; b.vuln = false; }
    else if (r < wSlam + wBurrow) { b.state = 'burrow'; b.vuln = false; }
    else {
      b.state = 'idle'; b.atk = 2.1;
      b.vuln = true;
      // 모래탄 일제사격
      const head = bossHeadPos(new T.Vector3());
      const p = G.player;
      const n = phase2 ? 5 : 3;
      const spread = 4.5;
      for (let i = 0; i < n; i++) {
        const off = (i - (n - 1) / 2) * spread;
        const tx = p.x + off + (Math.random() - .5) * 1.5, tz = p.z + (Math.random() - .5) * 4;
        const ty = DUNE.h(tx, tz) + 1.2;
        fireBolt(head.x + off * 0.4, head.y - 1.5, head.z, tx, ty, tz, 27 + z * 2);
      }
      b.atk = (phase2 ? 1.9 : 2.5);
    }
  }
  function updateBoss(dt) {
    const b = G.boss;
    if (!b) return;
    const w = world.boss;
    b.t += dt;
    if (b.hurtT > 0) b.hurtT -= dt;
    const gy = bossBaseGround();
    w.group.position.set(b.originX, gy - 1.5, b.originZ);
    if (b.state === 'emerge') {
      b.emerge = Math.min(1, b.emerge + dt / 2.3);
      if (b.emerge >= 1) { b.state = 'idle'; b.atk = 1.6; b.vuln = true; }
    } else if (b.state === 'idle') {
      b.atk -= dt;
      if (b.atk <= 0) chooseBossAttack();
    } else if (b.state === 'slam') {
      b.slamT += dt;
      b.lunge = Math.min(1, b.slamT / 0.45);
      if (b.slamT >= 0.45 && !b.wave) {
        b.wave = { r: 7, hit: false };
        const hz = b.originZ + b.headOff;
        world.spawnRing(b.originX, DUNE.h(b.originX, hz) + 0.4, hz, 4, 58, 1.75, 0xffb45a, 1);
        burstSand(new T.Vector3(b.originX, DUNE.h(b.originX, hz) + 0.6, hz), 40, 1.4, COL.sandDeep);
        G.shake = Math.max(G.shake, 0.7);
        sfx('slam');
      }
      if (b.slamT > 1.0) { b.lunge = Math.max(0, 1 - (b.slamT - 1.0) / 0.35); }
      if (b.slamT > 1.35) { b.state = 'idle'; b.atk = 2.0; b.lunge = 0; b.vuln = true; if (b.wave) { b.wave.gone = true; } }
      // 충격파 피해 판정
      if (b.wave && !b.wave.gone) {
        b.wave.r += dt * (52 / 1.75);
        const hz = b.originZ + b.headOff;
        const d = Math.hypot(G.player.x - b.originX, G.player.z - hz);
        if (!b.wave.hit && Math.abs(d - b.wave.r) < 3.0) {
          if (G.dashT > 0) { if (!b.wave.dodged) { b.wave.dodged = true; toast('충격파 돌파!', 'teal'); G.score += 200; } }
          else { b.wave.hit = true; hurt(22, '모래 충격파'); }
        }
        // 땅에서 솟는 모래 먼지 띠
        for (let k = 0; k < 2; k++) {
          const a = Math.random() * Math.PI * 2;
          const px = b.originX + Math.cos(a) * (b.wave.r + 29 * 0 );
          emitSand(b.originX + Math.cos(a) * b.wave.r, DUNE.h(b.originX + Math.cos(a) * b.wave.r, hz + Math.sin(a) * b.wave.r) + 0.4, hz + Math.sin(a) * b.wave.r, 0, 3 + Math.random() * 4, 0, COL.sand, 1.6 + Math.random(), 0.7, { g: 5, drag: 1.4, fade: 1.2, grow: 1.2 });
        }
      }
    } else if (b.state === 'burrow') {
      b.burrow = Math.min(1, b.burrow + dt / 0.55);
      if (b.burrow >= 1) {
        const shift = (Math.random() - 0.5) * 26;
        b.originX = clamp(G.arena.x + shift, -18, 18);
        b.originZ = G.arena.z - BOSS_BASE_DIST + (Math.random() - 0.5) * 12;
        b.state = 'rise'; b.burrow = 1;
        burstSand(new T.Vector3(b.originX, gy + 2, b.originZ + b.headOff), 30, 1.2, COL.sandDeep);
      }
    } else if (b.state === 'rise') {
      b.burrow = Math.max(0, b.burrow - dt / 0.7);
      if (b.burrow <= 0) { b.state = 'idle'; b.atk = 1.5; b.vuln = true; }
    }
    // 포즈
    world.poseBoss({ t: b.t, emerge: b.state === 'emerge' ? b.emerge : 1, sway: 1, lunge: b.lunge, burrow: b.burrow, vuln: b.vuln || b.state === 'emerge', hurt: b.hurtT > 0, side: b.side });
    // 머리 부근 모래먼지
    if (Math.random() < dt * 8 && b.emerge > 0.3) {
      const hp = bossHeadPos(_v1);
      const gy2 = DUNE.h(hp.x - 1, hp.z - 6);
      emitSand(hp.x - 1 + (Math.random() - .5) * 8, gy2 + 0.6, hp.z - 6 + (Math.random() - .5) * 4, (Math.random() - .5) * 4, 2 + Math.random() * 3, (Math.random() - .5) * 2, COL.sand, 1.8 + Math.random() * 1.6, 1.0, { g: 4, drag: 1.0, fade: 1.1, grow: 1.2 });
    }
    // HUD
    el.bossFill.style.transform = `scaleX(${clamp(b.hp / b.max, 0, 1)})`;
    el.bossSub.textContent = b.state === 'burrow' || b.state === 'rise' ? '거신이 땅속으로 숨었다 — 다시 솟는 순간을 노려라' : (b.phase2 ? '격노 상태 · 코어가 더 밝게 타오른다' : '약점 코어를 노려 태양포를 쏘아라');
  }
  function damageBoss(dmg, charged) {
    const b = G.boss;
    if (!b || b.dead) return;
    b.hp -= dmg; b.hurtT = 0.22;
    G.shake = Math.max(G.shake, charged ? 0.7 : 0.18);
    sfx(charged ? 'stone' : 'metal', 1);
    const core = world.boss.cores[(G.zone + 1) % world.boss.cores.length] || world.boss.cores[0];
    const p = core.g.getWorldPosition(new T.Vector3());
    if (charged) {
      burstGlow(p, 24, 1.4, COL.gold);
      burstSand(new T.Vector3(p.x, p.y, p.z), 18, 1.0, COL.sand);
      world.spawnFlash(p.x, p.y, p.z, 1.6, 5.5, 0.34, 0xffb456);
      toast(`코어 명중! -${Math.round(dmg)}`, 'gold');
      G.score += Math.round(dmg * 12);
    } else {
      burstGlow(p, 5, 0.7, COL.gold);
      G.score += Math.round(dmg * 6);
    }
    if (b.hp <= 0) { b.hp = 0; bossDefeat(); }
  }
  function bossDefeat() {
    const b = G.boss;
    b.dead = true; b.state = 'dead'; b.wave = null;
    G.phase = 'bossDown'; G.bossDownT = 2.9; G.bossBoomT = 0;
    el.bossFill.style.transform = 'scaleX(0)';
    sfx('fanfare');
    if (window.Sound) window.Sound.playBgm('desert');
    const zd = zoneDef();
    const bonus = 600 * G.zone + Math.round(G.bestCombo * 20);
    G.score += bonus;
    G.amberRun += 60 + 40 * G.zone;
    if (G.zone > sv.bestZone) sv.bestZone = G.zone;
    G.shake = 1.2; G.hitstop = 0.08;
    banner('거신 격파', `${zd.bossName}이(가) 모래로 무너졌다`);
    toast(`거신 격파 보상 +${fmt(bonus)}점`, 'gold');
  }
  function updateBossDown(dt) {
    G.bossDownT -= dt;
    G.bossBoomT -= dt;
    const w = world.boss, b = G.boss;
    if (G.bossBoomT <= 0 && G.bossDownT > 0.5 && b) {
      G.bossBoomT = 0.16;
      const seg = w.segs[(Math.random() * w.segs.length) | 0];
      const p = seg.g.getWorldPosition(new T.Vector3());
      p.x += (Math.random() - .5) * 6; p.z += (Math.random() - .5) * 6;
      world.spawnFlash(p.x, p.y, p.z, 3, 20, 0.42, 0xffd27a);
      world.spawnRing(p.x, DUNE.h(p.x, p.z) + 0.5, p.z, 1.5, 14, 0.5, 0xffd27a, 0.9);
      burstGlow(p, 22, 1.5, COL.gold);
      burstSand(p, 22, 1.3, COL.sand);
      sfx('blast', 0.5);
      G.shake = Math.max(G.shake, 0.5);
    }
    if (b) {
      b.emerge = Math.max(0, b.emerge - dt / 1.4);
      b.burrow = Math.min(1, b.burrow + dt / 1.6);
      world.poseBoss({ t: G.time, emerge: b.emerge, sway: 1, lunge: 0, burrow: b.burrow, vuln: false, hurt: true, side: b.side });
    }
    if (G.bossDownT <= 0) {
      world.boss.group.visible = false;
      G.boss = null;
      el.bossBar.classList.add('hidden');
      if (G.zone < 3) nextZone(); else finishRun(true, 'clear');
    }
  }
  function nextZone() {
    G.zone++;
    sv.clears = Math.max(sv.clears, G.zone - 1);
    checkAchievements();
    const zd = zoneDef();
    G.phase = 'run'; G.distInZone = 0;
    G.hull = Math.min(G.maxHull, G.hull + Math.round(G.maxHull * 0.35));
    G.energy = Math.min(100, G.energy + 30);
    G.player.z = G.player.z; // 현재 자리에서 이어서
    G.speed = 26; G.invuln = 1.0;
    world.setZone(G.zone, false);
    resetSpawner();
    spawnCursor = G.player.z - 70;
    el.hudZone.textContent = `${G.zone}구역`;
    el.hudZoneName.textContent = zd.name;
    el.hudGoal.textContent = fmt(zd.goal);
    banner(`제${G.zone}구역`, zd.name);
    sfx('zoneHorn');
    if (window.Sound) window.Sound.playBgm('desert');
    showHint(G.zone === 2 ? '무너진 신전 — 포탑과 봉인 기둥이 길을 막는다' : '태양의 심장 — 모든 것이 타오르는 마지막 구간', 3000);
  }

  /* ═══════════ 플레이 시작 · 종료 ═══════════ */
  function resetPlayer() {
    G.player.x = 0; G.player.z = 0; G.player.y = DUNE.h(0, 0) + 1.4; G.player.yaw = 0; G.player.roll = 0; G.player.pitch = 0; G.player.steer = 0; G.player.vx = 0; G.player.vz = 0;
    G.speed = 0; G.boostT = 0; G.dashT = 0; G.dashCd = 0; G.invuln = 1.2;
    G.charging = false; G.charge = 0; G.pressT = -1; G.pressFire = false; G.fireCd = 0;
    G.chainQueue = []; G.pendingChainToast = 0; G.shots = [];
    for (const k of Object.keys(hinted)) delete hinted[k];
    resetCombo(); G.chain = 0;
  }
  function startRun() {
    if (window.Sound) window.Sound.unlock();
    closeSheet(); hideRotateIfNeeded(true);
    statsNow = stats();
    Object.assign(G, {
      mode: 'playing', hitstop: 0, shake: 0, zone: 1, phase: 'run', distInZone: 0, runDist: 0, score: 0, combo: 0, comboT: 0, bestCombo: 0,
      kills: 0, runKills: 0, gates: 0, runGates: 0, amberRun: 0, runTime: 0, chainMax: 0, hintT: 4.5,
    });
    G.maxHull = statsNow.maxHull; G.hull = G.maxHull; G.energy = 22;
    G.runId++;
    resetPlayer();
    clearEnts(); clearLandmarks();
    for (const p of titleProps) p.g.visible = false;
    G.boss = null; el.bossBar.classList.add('hidden');
    world.boss.group.visible = false;
    world.setZone(1, true);
    world.setQuality(pickQuality(sv.settings.quality));
    resetSpawner();
    el.hudZone.textContent = '1구역'; el.hudZoneName.textContent = ZONES[0].name; el.hudGoal.textContent = fmt(ZONES[0].goal);
    el.title.classList.add('hidden'); el.result.classList.add('hidden'); el.pause.classList.add('hidden'); el.hud.classList.remove('hidden');
    sv.runs = (sv.runs || 0) + 1; saveSoon();
    checkAchievements(true);
    banner('제1구역', ZONES[0].name);
    showHint('왼쪽 끌기·WASD로 활주 · 오른쪽 버튼·Space로 발사, 길게 눌러 충전', 4600);
    sfx('zoneHorn');
    if (window.Sound) { window.Sound.resetWind(); window.Sound.playBgm('desert'); window.Sound.setDuck(1); }
    updateTitleRec();
  }
  function finishRun(victory, reason) {
    if (G.mode !== 'playing') return;
    cancelCharge();
    G.pendingFireRelease = false;
    // 기록 저장
    sv.totalDist = (sv.totalDist || 0) + G.runDist;
    sv.totalAmber = (sv.totalAmber || 0) + G.amberRun;
    sv.amber = (sv.amber || 0) + G.amberRun;
    sv.kills = (sv.kills || 0) + G.runKills;
    sv.gates = (sv.gates || 0) + G.runGates;
    if (G.score > sv.best) sv.best = G.score;
    if (G.runDist > sv.bestDist) sv.bestDist = Math.round(G.runDist);
    if (G.bestCombo > sv.maxCombo) sv.maxCombo = G.bestCombo;
    if (victory) {
      sv.clears = Math.max(sv.clears, 3); sv.wins = (sv.wins || 0) + 1; sv.bestZone = 3;
    } else {
      sv.clears = Math.max(sv.clears, G.zone - 1);
    }
    checkAchievements(true);
    saveNow();
    G.mode = 'result';
    if (window.Sound) { window.Sound.stopWind(); window.Sound.setDuck(0.5); if (!victory) window.Sound.stopBgm(); }
    el.lock.classList.remove('on');
    el.hud.classList.add('hidden');
    if (window.Sound) window.Sound.chargeStop && window.Sound.chargeStop();
    if (victory) {
      el.resKicker.textContent = '항해 완수';
      el.resTitle.textContent = '태양의 심장을 꿰뚫다';
      el.resMsg.textContent = '세 구역의 모래 거신이 모두 모래로 돌아갔다. 새 선체와 강화로 더 높은 점수에 도전해 보자.';
      sfx('fanfare');
    } else {
      el.resKicker.textContent = `${G.zone}구역 · ${zoneDef().name}`;
      el.resTitle.textContent = '모래에 잠들다';
      el.resMsg.textContent = '호박석은 그대로 남는다. 정비소에서 선체를 손보면 더 멀리 갈 수 있다.';
      sfx('fail');
    }
    el.resScore.textContent = fmt(G.score);
    el.resDist.textContent = fmt(G.runDist);
    el.resCombo.textContent = '×' + G.bestCombo;
    el.resKills.textContent = fmt(G.runKills);
    el.resAmber.textContent = '+' + fmt(G.amberRun);
    el.result.classList.remove('hidden');
    for (const p of titleProps) p.g.visible = true;
    world.skimmer.group.visible = false;
    updateTitleRec();
  }
  function quitToTitle() {
    if (G.mode === 'playing') finishRun(false, 'quit');
    G.mode = 'title'; G.phase = 'run';
    el.hud.classList.add('hidden'); el.pause.classList.add('hidden'); el.result.classList.add('hidden'); el.bossBar.classList.add('hidden');
    el.title.classList.remove('hidden');
    clearEnts(); clearLandmarks(); clearTimeout(hintTimer);
    G.boss = null; world.boss.group.visible = false;
    for (const p of titleProps) p.g.visible = true;
    world.setZone(1, true);
    world.setQuality(pickQuality(sv.settings.quality));
    if (window.Sound) { window.Sound.stopWind(); window.Sound.setDuck(1); window.Sound.playBgm('desert'); }
    updateTitleRec();
  }
  function pauseGame() {
    if (G.mode !== 'playing') return;
    cancelCharge(); G.pressFire = false; input.mouseFire = false; releaseStick();
    G.mode = 'paused';
    if (window.Sound) { window.Sound.setDuck(0.35); window.Sound.stopWind(); }
    el.pauseScore.textContent = fmt(G.score);
    el.pauseDist.textContent = fmt(G.runDist);
    el.pause.classList.remove('hidden');
    el.hint.classList.remove('on');
  }
  function resumeGame() {
    if (G.mode !== 'paused') return;
    closeSheet();
    G.mode = 'playing';
    if (window.Sound) { window.Sound.setDuck(1); window.Sound.resetWind(); }
    el.pause.classList.add('hidden');
  }

  /* ═══════════ 입력 ═══════════ */
  function releaseStick() {
    input.stickId = null; input.stickDx = 0; input.stickDy = 0;
    el.stickBase.classList.remove('on'); el.stickKnob.classList.remove('on');
    el.stickBase.style.left = ''; el.stickBase.style.top = ''; el.stickBase.style.bottom = ''; el.stickBase.style.margin = '';
    el.stickKnob.style.transform = '';
  }
  function stickStart(e) {
    if (G.mode !== 'playing') return;
    input.stickId = e.pointerId;
    const rect = el.stickZone.getBoundingClientRect();
    input.stickOx = e.clientX; input.stickOy = e.clientY;
    const bx = e.clientX - rect.left, by = e.clientY - rect.top;
    el.stickBase.style.left = bx + 'px'; el.stickBase.style.top = by + 'px'; el.stickBase.style.bottom = 'auto'; el.stickBase.style.margin = '-53px 0 0 -53px';
    el.stickBase.classList.add('on'); el.stickKnob.classList.add('on');
    el.stickKnob.style.transform = `translate(${e.clientX}px,${e.clientY}px)`;
    try { el.stickZone.setPointerCapture(e.pointerId); } catch (err) {}
    e.preventDefault();
  }
  function stickMove(e) {
    if (input.stickId !== e.pointerId) return;
    let dx = e.clientX - input.stickOx, dy = e.clientY - input.stickOy;
    const len = Math.hypot(dx, dy), max = 46;
    if (len > max) { dx = dx / len * max; dy = dy / len * max; }
    input.stickDx = dx / max; input.stickDy = -dy / max;
    // 살짝 원점도 따라오게(플로팅)
    el.stickKnob.style.transform = `translate(${input.stickOx + dx}px,${input.stickOy + dy}px)`;
    e.preventDefault();
  }
  function stickEnd(e) {
    if (input.stickId !== e.pointerId) return;
    releaseStick();
  }
  function readingInput() {
    let kx = 0, ky = 0;
    if (input.keys.left) kx -= 1; if (input.keys.right) kx += 1;
    if (input.keys.up) ky += 1; if (input.keys.down) ky -= 1;
    let sx = input.stickDx + kx, sy = input.stickDy + ky;
    const mag = Math.hypot(sx, sy);
    if (mag > 1) { sx /= mag; sy /= mag; }
    if (Math.abs(sx) < 0.1) sx = 0; if (Math.abs(sy) < 0.1) sy = 0;
    return { sx: sx * sv.settings.sens, sy: sy * sv.settings.sens, rawSx: sx, rawSy: sy };
  }
  function pressFireDown() {
    if (G.mode !== 'playing') return;
    if (G.pressFire) return;
    G.pressFire = true; G.pressT = G.time; G.chargeToastDone = false;
    el.fireBtn.classList.add('down');
  }
  function pressFireUp() {
    if (!G.pressFire) return;
    G.pressFire = false; G.pressT = -1;
    el.fireBtn.classList.remove('down');
    if (G.mode === 'playing') releaseFire();
  }
  function doDash() {
    if (G.mode !== 'playing' || G.dashCd > 0 || G.phase === 'bossDown') return;
    G.dashT = 0.42; G.dashCd = G.dashCdMax; G.invuln = Math.max(G.invuln, 0.5);
    G.shake = Math.max(G.shake, 0.25);
    sfx('dash');
    // 돌파 이펙트
    const p = G.player;
    const gy = DUNE.h(p.x, p.z);
    for (let i = 0; i < 16; i++) emitSand(p.x + (Math.random() - .5) * 2, gy + 0.3, p.z + 1 + Math.random() * 2, (Math.random() - .5) * 8, 2 + Math.random() * 4, 8 + Math.random() * 10, i % 2 ? COL.sand : COL.sandLight, 1.4 + Math.random() * 1.4, 0.55, { g: 6, drag: 1.4, fade: 1.1, grow: 1.2 });
    world.spawnRing(p.x, gy + 0.5, p.z, 1, 7, 0.35, 0x9ff0dd, 0.8);
  }

  // 조이스틱 포인터
  el.stickZone.addEventListener('pointerdown', stickStart);
  el.stickZone.addEventListener('pointermove', stickMove);
  el.stickZone.addEventListener('pointerup', stickEnd);
  el.stickZone.addEventListener('pointercancel', stickEnd);
  el.stickZone.addEventListener('lostpointercapture', stickEnd);

  // 발사 버튼
  el.fireBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (window.Sound) window.Sound.unlock(); pressFireDown(); try { el.fireBtn.setPointerCapture(e.pointerId); } catch (err) {} });
  el.fireBtn.addEventListener('pointerup', (e) => { e.preventDefault(); pressFireUp(); });
  el.fireBtn.addEventListener('pointercancel', () => pressFireUp());
  el.fireBtn.addEventListener('lostpointercapture', () => pressFireUp());
  el.fireBtn.addEventListener('contextmenu', (e) => e.preventDefault());
  // 돌파 버튼
  el.dashBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (window.Sound) window.Sound.unlock(); doDash(); el.dashBtn.classList.add('down'); });
  el.dashBtn.addEventListener('pointerup', () => el.dashBtn.classList.remove('down'));
  el.dashBtn.addEventListener('pointercancel', () => el.dashBtn.classList.remove('down'));

  // 캔버스(마우스·터치 오른쪽 영역)로도 발사
  canvas.addEventListener('pointerdown', (e) => {
    if (G.mode !== 'playing') return;
    if (window.Sound) window.Sound.unlock();
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const w = window.innerWidth, h = window.innerHeight;
    if (e.pointerType !== 'mouse' && e.clientX < w * 0.46 && e.clientY > h * 0.36) return; // 왼쪽 아래는 조이스틱 영역
    input.mouseFire = true; pressFireDown();
  });
  window.addEventListener('pointerup', () => { if (input.mouseFire) { input.mouseFire = false; pressFireUp(); } });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // 키보드
  const KEYMAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down' };
  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (window.Sound) window.Sound.unlock();
    if (KEYMAP[e.code]) { input.keys[KEYMAP[e.code]] = true; if (G.mode === 'playing') e.preventDefault(); return; }
    if (G.mode === 'playing') {
      if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) pressFireDown(); return; }
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyE') { e.preventDefault(); if (!e.repeat) doDash(); return; }
      if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); pauseGame(); return; }
    } else if (G.mode === 'paused') {
      if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); if (sheetOpen) closeSheet(); else resumeGame(); return; }
    } else if (G.mode === 'title') {
      if (e.code === 'Escape' && sheetOpen) closeSheet();
      if (e.code === 'Enter' && !sheetOpen && !e.repeat) startRun();
    }
    if (e.code === 'Escape' && sheetOpen) closeSheet();
  });
  window.addEventListener('keyup', (e) => {
    if (KEYMAP[e.code]) { input.keys[KEYMAP[e.code]] = false; return; }
    if (e.code === 'Space') { if (G.pressFire) pressFireUp(); }
  });
  window.addEventListener('blur', () => { input.keys = {}; input.mouseFire = false; if (G.pressFire) pressFireUp(); if (G.mode === 'playing') pauseGame(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && G.mode === 'playing') pauseGame(); });

  /* ═══════════ 시트 UI ═══════════ */
  let sheetOpen = false, sheetKind = null;
  const ICON = (id, cls) => `<svg class="ic ${cls || ''}" aria-hidden="true"><use href="#${id}"/></svg>`;
  function openSheet(kind) {
    if (G.mode === 'playing') pauseGame();
    sheetKind = kind; sheetOpen = true;
    renderSheet();
    el.sheet.classList.remove('hidden');
    el.sheetBody.scrollTop = 0;
    sfx('click', 1);
  }
  function closeSheet() {
    if (!sheetOpen) return;
    sheetOpen = false; sheetKind = null;
    el.sheet.classList.add('hidden');
    if (G.mode === 'title') { updateTitleRec(); if (window.Sound) window.Sound.setDuck(1); }
    if (G.mode === 'result') updateTitleRec();
  }
  function renderSheet() {
    if (sheetKind === 'garage') renderGarage();
    else if (sheetKind === 'achv') renderAchv();
    else if (sheetKind === 'settings') renderSettings();
    else if (sheetKind === 'help') renderHelp();
  }
  function pips(lv) { let s = '<span class="pips" aria-hidden="true">'; for (let i = 1; i <= 6; i++) s += `<i class="${i <= lv ? 'on' : ''}"></i>`; return s + '</span>'; }
  function renderGarage() {
    el.sheetKicker.textContent = '오아시스 정비소';
    el.sheetTitle.textContent = '선체 손질과 갈아입기';
    el.sheetExtra.innerHTML = `${ICON('i-gem')} <span>호박석</span> <b>${fmt(sv.amber)}</b>`;
    let h = '<div class="sh-sec">영구 강화</div>';
    for (const u of UPGRADES) {
      const lv = sv.upgrades[u.key];
      const max = lv >= 6;
      const cost = max ? 0 : u.costs[lv];
      const afford = !max && sv.amber >= cost;
      const nextEff = max ? '' : `<s> → ${u.eff(lv + 1)}</s>`;
      h += `<div class="up-row" data-up="${u.key}">
        <div class="up-info">
          <div class="up-name">${ICON(u.icon)} ${u.name} ${pips(lv)}</div>
          <div class="up-eff">${u.eff(lv)}${nextEff}<br><span style="opacity:.78">${u.desc}</span></div>
        </div>
        <button class="up-buy ${max ? '' : (afford ? '' : 'na')}" data-buy="${u.key}" ${max ? 'disabled' : ''} aria-label="${u.name} ${max ? '최고 등급' : '강화'}">${max ? '최고 등급' : `강화 <small>${ICON('i-gem')}${fmt(cost)}</small>`}</button>
      </div>`;
    }
    h += '<div class="sh-sec">선체 외형</div><div class="skin-grid">';
    for (const key of SKIN_ORDER) {
      const s = SKINS[key], owned = !!sv.skins[key], on = sv.skin === key;
      const sw = s.swatch.map((c) => `<i style="background:${c}"></i>`).join('');
      let state;
      if (on) state = `${ICON('i-check')} 장착 중`;
      else if (owned) state = '눌러서 장착';
      else state = `${ICON('i-lock')} ${ICON('i-gem')} ${fmt(s.cost)}`;
      h += `<button class="skin ${on ? 'on' : ''} ${owned ? '' : 'locked'}" data-skin="${key}" aria-label="${s.name}">
        <span class="sw" aria-hidden="true">${sw}</span>
        <span class="sname">${s.name}</span>
        <span class="ssub">${s.desc}</span>
        <span class="sstate ${owned ? '' : 'buy'}">${state}</span>
      </button>`;
    }
    h += '</div><p class="sh-note">호박석은 항해 중 결정 군집·유적·바람의 문·모래 거신을 통해 모은다. 강화와 외형은 항해가 끝나도 그대로 남는다.</p>';
    el.sheetBody.innerHTML = h;
  }
  function renderAchv() {
    el.sheetKicker.textContent = '기록과 격파 도감';
    el.sheetTitle.textContent = '업적 · 도감';
    const done = ACHS.filter((a) => sv.ach[a.id]).length;
    el.sheetExtra.innerHTML = `${ICON('i-sun')} <span>업적</span> <b>${done} / ${ACHS.length}</b>`;
    let h = '<div class="sh-sec">업적</div>';
    for (const a of ACHS) {
      const isDone = !!sv.ach[a.id], v = Math.min(a.goal, a.get(sv));
      h += `<div class="ach-row ${isDone ? 'done' : ''}">
        <span class="ach-mark"><span>${isDone ? ICON('i-check') : ''}</span></span>
        <div><div class="ach-name">${a.name}<span class="ach-prog">${fmt(v)} / ${fmt(a.goal)}</span></div><div class="ach-desc">${a.desc}</div></div>
      </div>`;
    }
    h += '<div class="sh-sec">사막 도감</div><div class="codex-grid">';
    for (const c of CODEX) {
      const seen = !!sv.codex[c.id];
      h += `<div class="cx-row ${seen ? '' : 'unk'}"><b>${seen ? c.name : '？？？'}</b><span>${seen ? c.desc : '아직 마주치지 않았다'}</span></div>`;
    }
    h += '</div>';
    el.sheetBody.innerHTML = h;
  }
  function renderSettings() {
    el.sheetKicker.textContent = '항해 설정';
    el.sheetTitle.textContent = '소리와 조작';
    el.sheetExtra.innerHTML = `${ICON('i-tune')} <span>바꾸면 바로 적용되고 자동 저장된다</span>`;
    const s = sv.settings;
    const sw = (id, on, label) => `<button class="sw-toggle" id="${id}" role="switch" aria-checked="${on}" aria-label="${label}"><i></i></button>`;
    const qbtn = (q, label) => `<button data-q="${q}" class="${s.quality === q ? 'on' : ''}">${label}</button>`;
    let h = '';
    h += `<div class="set-row"><div><div class="set-name">${ICON('i-note')} 배경음</div><div class="set-desc">오케스트라 모험곡과 결전곡</div></div>${sw('setBgmOn', s.bgmOn, '배경음 켜기 끄기')}</div>`;
    h += `<div class="set-row"><div><div class="set-name">${ICON('i-sound')} 배경음 크기</div><div class="set-desc">왼쪽일수록 작게, 오른쪽일수록 크게</div></div><div class="range-wrap"><input id="setBgmVol" type="range" min="0" max="100" step="1" value="${Math.round(s.bgmVol * 100)}" aria-label="배경음 크기"><span class="range-val" id="setBgmVolV">${Math.round(s.bgmVol * 100)}</span></div></div>`;
    h += `<div class="set-row"><div><div class="set-name">${ICON('i-sound')} 효과음</div><div class="set-desc">모래 활주, 태양포, 결정 파편 소리</div></div>${sw('setSfxOn', s.sfxOn, '효과음 켜기 끄기')}</div>`;
    h += `<div class="set-row"><div><div class="set-name">${ICON('i-bell')} 효과음 크기</div><div class="set-desc">왼쪽일수록 작게, 오른쪽일수록 크게</div></div><div class="range-wrap"><input id="setSfxVol" type="range" min="0" max="100" step="1" value="${Math.round(s.sfxVol * 100)}" aria-label="효과음 크기"><span class="range-val" id="setSfxVolV">${Math.round(s.sfxVol * 100)}</span></div></div>`;
    h += `<div class="set-row"><div><div class="set-name">${ICON('i-gauge')} 조작 감도</div><div class="set-desc">조이스틱과 키 조향의 민감도</div></div><div class="range-wrap"><input id="setSens" type="range" min="60" max="160" step="5" value="${Math.round(s.sens * 100)}" aria-label="조작 감도"><span class="range-val" id="setSensV">${s.sens.toFixed(2)}</span></div></div>`;
    h += `<div class="set-row"><div><div class="set-name">${ICON('i-shake')} 화면 흔들림</div><div class="set-desc">폭발과 피격 때의 카메라 진동</div></div>${sw('setShake', s.shake, '화면 흔들림 켜기 끄기')}</div>`;
    h += `<div class="set-row"><div><div class="set-name">${ICON('i-layers')} 그래픽 품질</div><div class="set-desc">해상도와 그림자 수준</div></div><div class="seg" id="setQuality">${qbtn('auto', '자동')}${qbtn('high', '높음')}${qbtn('medium', '보통')}${qbtn('low', '낮음')}</div></div>`;
    h += `<div class="danger-zone"><button class="danger-btn" id="setReset">${ICON('i-reset')} 기록 초기화 — 호박석·강화·업적 모두 지우기</button></div>`;
    el.sheetBody.innerHTML = h;

    const bindToggle = (id, key, cb) => {
      const b = $(id);
      b.addEventListener('click', () => { sv.settings[key] = !sv.settings[key]; b.setAttribute('aria-checked', String(sv.settings[key])); sfx('click', sv.settings[key] ? 1.1 : 0.85); if (cb) cb(); saveNow(); });
    };
    bindToggle('setBgmOn', 'bgmOn', () => applyAudioSettings());
    bindToggle('setSfxOn', 'sfxOn', () => applyAudioSettings());
    bindToggle('setShake', 'shake');
    const bv = $('setBgmVol'); bv.addEventListener('input', () => { sv.settings.bgmVol = +bv.value / 100; $('setBgmVolV').textContent = bv.value; applyAudioSettings(); saveSoon(); });
    bv.addEventListener('change', () => sfx('click', 1));
    const sv2 = $('setSfxVol'); sv2.addEventListener('input', () => { sv.settings.sfxVol = +sv2.value / 100; $('setSfxVolV').textContent = sv2.value; applyAudioSettings(); saveSoon(); });
    sv2.addEventListener('change', () => sfx('click', 1));
    const se = $('setSens'); se.addEventListener('input', () => { sv.settings.sens = +se.value / 100; $('setSensV').textContent = sv.settings.sens.toFixed(2); saveSoon(); });
    $('setQuality').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
      sv.settings.quality = b.dataset.q;
      $('setQuality').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
      world.setQuality(pickQuality(sv.settings.quality)); sfx('click', 1.1); saveNow();
    }));
    let resetArmed = false, resetTimer = null;
    $('setReset').addEventListener('click', () => {
      const b = $('setReset');
      if (!resetArmed) {
        resetArmed = true; b.classList.add('confirm'); b.innerHTML = `${ICON('i-reset')} 정말 초기화할까? 한 번 더 누르면 지워진다`;
        sfx('deny');
        resetTimer = setTimeout(() => { resetArmed = false; b.classList.remove('confirm'); b.innerHTML = `${ICON('i-reset')} 기록 초기화 — 호박석·강화·업적 모두 지우기`; }, 4000);
      } else {
        clearTimeout(resetTimer);
        const keepSettings = Object.assign({}, sv.settings);
        sv = freshSave(); sv.settings = keepSettings;
        saveNow(); world.skimmer.setSkin(sv.skin); updateTitleRec(); renderSettings();
        sfx('buy'); toast('기록을 초기화했다', 'gold');
      }
    });
  }
  function renderHelp() {
    el.sheetKicker.textContent = '조작 안내';
    el.sheetTitle.textContent = '항해하는 법';
    el.sheetExtra.innerHTML = `${ICON('i-helm')} <span>마우스 · 키보드 · 터치 모두 지원</span>`;
    let h = '';
    h += '<div class="sh-sec">조작</div>';
    h += `<div class="hw-row"><div class="hw-key"><span class="kbd">W A S D</span><span class="kbd">방향키</span></div><div class="hw-txt"><b>활주와 조향.</b> 좌우로 꺾어 사구를 달리고, 위로 밀면 속도가 오른다. 터치에서는 왼쪽 아래를 끌어 조종한다.</div></div>`;
    h += `<div class="hw-row"><div class="hw-key"><span class="kbd">Space</span><span class="kbd">마우스</span><span class="kbd">발사</span></div><div class="hw-txt"><b>태양포.</b> 톡 누르면 조준된 대상에게 빠른 태양탄이 날아간다. <b>길게 눌러 충전</b>하면 태양 에너지 30을 써서 초거대 광선이 터지고 주변까지 연쇄 폭발한다.</div></div>`;
    h += `<div class="hw-row"><div class="hw-key"><span class="kbd">Shift</span><span class="kbd">E</span><span class="kbd">돌파</span></div><div class="hw-txt"><b>돌파.</b> 잠깐 무적 상태로 앞으로 돌진한다. 모래 회오리와 적 탄막, 거신의 충격파를 뚫고 작은 것을 박살낸다.</div></div>`;
    h += `<div class="hw-row"><div class="hw-key"><span class="kbd">Esc</span><span class="kbd">P</span></div><div class="hw-txt"><b>일시정지.</b> 멈추고 설정을 바꾸거나 그만둘 수 있다.</div></div>`;
    h += '<div class="sh-sec">항해의 흐름</div>';
    h += `<div class="hw-row"><div class="hw-key"><span class="kbd">1 → 3</span></div><div class="hw-txt"><b>구역 돌파.</b> 거리 목표를 채우면 모래 거신이 솟아난다. 빛나는 <b>약점 코어</b>에 충전 태양포를 꽂아 격파하면 다음 구역이 열린다. 세 구역을 모두 돌파하면 항해 완수.</div></div>`;
    h += `<div class="hw-row"><div class="hw-key"><span class="kbd">황금 고리</span></div><div class="hw-txt"><b>바람의 문.</b> 고리를 통과하면 속도가 폭발하고 태양 에너지가 차오르며 콤보가 쌓인다.</div></div>`;
    h += `<div class="hw-row"><div class="hw-key"><span class="kbd">호박석</span></div><div class="hw-txt"><b>정비소 강화.</b> 결정·유적·거신에게서 호박석을 모아 바람 돛·태양포·청동 선체·호박석 자석을 Lv.6까지 올리고 선체 외형 4종을 해금한다.</div></div>`;
    h += '<p class="sh-note">조준은 자동이다. 앞쪽의 파괴할 대상 중 가장 가까운 쪽에 황금 다이아 표식이 붙고, 발사하면 그곳을 향해 날아간다.</p>';
    el.sheetBody.innerHTML = h;
  }
  // 시트 내부 클릭 위임
  el.sheetBody.addEventListener('click', (e) => {
    if (sheetKind === 'garage') {
      const buy = e.target.closest('[data-buy]');
      if (buy) {
        const key = buy.dataset.buy, u = UPGRADES.find((x) => x.key === key);
        const lv = sv.upgrades[key];
        if (lv >= 6) return;
        const cost = u.costs[lv];
        if (sv.amber >= cost) {
          sv.amber -= cost; sv.upgrades[key] = lv + 1; saveNow();
          sfx('buy'); renderSheet(); updateTitleRec();
          if (G.phase === 'run') statsNow = stats();
        } else { sfx('deny'); buy.animate([{ transform: 'translateX(-3px)' }, { transform: 'translateX(3px)' }, { transform: 'translateX(0)' }], { duration: 180 }); toast('호박석이 모자라다', 'red'); }
        return;
      }
      const sk = e.target.closest('[data-skin]');
      if (sk) {
        const key = sk.dataset.skin, s = SKINS[key];
        if (sv.skins[key]) {
          if (sv.skin !== key) { sv.skin = key; saveNow(); world.skimmer.setSkin(key); sfx('click', 1.05); renderSheet(); updateTitleRec(); }
          else sfx('click', 1);
        } else if (sv.amber >= s.cost) {
          sv.amber -= s.cost; sv.skins[key] = true; sv.skin = key; saveNow(); world.skimmer.setSkin(key); sfx('buy'); renderSheet(); updateTitleRec();
          toast(`${s.name} 해금!`, 'gold');
        } else { sfx('deny'); toast('호박석이 모자라다', 'red'); }
      }
    } else if (sheetKind === 'settings' && e.target.closest('#setBgmOn, #setSfxOn, #setShake')) {
      // handled individually
    }
  });

  /* ═══════════ 타이틀 갱신 ═══════════ */
  function updateTitleRec() {
    el.recBest.textContent = fmt(sv.best);
    el.recDist.textContent = fmt(sv.bestDist);
    el.recAmber.textContent = fmt(sv.amber);
    const s = SKINS[sv.skin] || SKINS.brass;
    el.sideSkinName.textContent = s.name;
    el.titleSkinSub.textContent = `${s.name} · ${s.desc}`;
    el.sideSw.innerHTML = SKIN_ORDER.map((k) => `<i style="background:${SKINS[k].swatch[1]}" class="${k === sv.skin ? 'on' : ''}" title="${SKINS[k].name}"></i>`).join('');
    const achDone = ACHS.filter((a) => sv.ach[a.id]).length;
    el.achvHint.textContent = `${achDone} / ${ACHS.length}`;
    const totalLv = UPGRADES.reduce((a, u) => a + sv.upgrades[u.key], 0);
    el.garageHint.textContent = `강화 ${totalLv} / 24`;
    el.startSub.textContent = `1구역 · ${ZONES[0].name}부터`;
  }

  /* ═══════════ 버튼 배선 ═══════════ */
  $('startBtn').addEventListener('click', () => { sfx('click', 1.1); startRun(); });
  $('btnGarage').addEventListener('click', () => openSheet('garage'));
  $('btnAchv').addEventListener('click', () => openSheet('achv'));
  $('btnSettings').addEventListener('click', () => openSheet('settings'));
  $('btnHelp').addEventListener('click', () => openSheet('help'));
  $('sheetClose').addEventListener('click', () => { sfx('click', 0.9); closeSheet(); });
  $('sheetScrim').addEventListener('click', () => closeSheet());
  $('pauseBtn').addEventListener('click', (e) => { e.stopPropagation(); sfx('click', 1); pauseGame(); });
  $('btnResume').addEventListener('click', () => { sfx('click', 1.05); resumeGame(); });
  $('btnPauseRestart').addEventListener('click', () => { sfx('click', 1); el.pause.classList.add('hidden'); startRun(); });
  $('btnPauseQuit').addEventListener('click', () => { sfx('click', 0.9); quitToTitle(); });
  $('btnPauseSettings').addEventListener('click', () => openSheet('settings'));
  $('btnRetry').addEventListener('click', () => { sfx('click', 1.1); startRun(); });
  $('btnResGarage').addEventListener('click', () => openSheet('garage'));
  $('btnResQuit').addEventListener('click', () => { sfx('click', 0.9); quitToTitle(); });
  $('btnRotateKeep').addEventListener('click', () => { portraitKeep = true; el.rotate.classList.add('hidden'); sfx('click', 1); });
  window.addEventListener('pointerdown', function firstUnlock() { if (window.Sound) window.Sound.unlock(); }, { once: false, capture: true });
  window.addEventListener('keydown', function firstUnlockK() { if (window.Sound) window.Sound.unlock(); }, { once: false, capture: true });

  /* 세로 회전 안내 */
  let portraitKeep = false;
  function checkRotate() {
    const portrait = window.innerHeight > window.innerWidth * 1.08 && window.innerWidth < 640;
    if (portrait && !portraitKeep) el.rotate.classList.remove('hidden');
    else el.rotate.classList.add('hidden');
  }
  function hideRotateIfNeeded(force) { if (force) { el.rotate.classList.add('hidden'); } }
  $('btnRotateKeep').textContent = '세로로 계속';

  /* ═══════════ 리사이즈 ═══════════ */
  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    world.resize(w, h);
    checkRotate();
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 120));

  /* ═══════════ 프레임 갱신 ═══════════ */
  const cam = { pos: new T.Vector3(8, 8, 16), look: new T.Vector3(0, 2, -10), fov: 62 };
  const _camPos = new T.Vector3(), _camLook = new T.Vector3();
  let hudCache = {};
  function setText(node, key, val) { if (hudCache[key] !== val) { hudCache[key] = val; node.textContent = val; } }

  const hinted = {};
  function contextualHints() {
    if (G.phase !== 'run' || G.hintT <= 0) return;
    const p = G.player;
    if (!hinted.gate) { for (const e of ents) if (e.active && e.kind === 'gate' && p.z - e.z < 85 && p.z - e.z > 30) { hinted.gate = true; showHint('황금 고리(바람의 문)를 통과하면 속도가 폭발하고 태양 에너지가 차오른다', 3200); break; } }
    if (!hinted.aim && aimEnt && (aimEnt.kind === 'crystal' || aimEnt.kind === 'turret')) { hinted.aim = true; showHint('황금 다이아 표식이 붙은 대상을 향해 발사가 자동 조준된다 · 톡 누르면 빠른 태양탄', 3200); }
    if (!hinted.charge && G.energy >= CHARGE_COST && !G.charging) { hinted.charge = true; showHint('태양 에너지가 30 이상이면 발사 버튼을 길게 눌러 충전 태양포를 쏠 수 있다', 3400); }
  }
  function updatePlay(dt, realDt) {
    const p = G.player;
    if (G.hintT > 0) G.hintT -= dt;
    const st = statsNow = stats();
    const inp = readingInput();
    G.runTime += dt;
    G.invuln = Math.max(0, G.invuln - dt);
    G.fireCd = Math.max(0, G.fireCd - dt);
    G.dashCd = Math.max(0, G.dashCd - dt);
    G.dashT = Math.max(0, G.dashT - dt);
    G.boostT = Math.max(0, G.boostT - dt);
    if (G.comboT > 0) { G.comboT -= dt; if (G.comboT <= 0) resetCombo(); }
    G.energy = Math.min(100, G.energy + dt * 2.2);

    // 발사 버튼: 누르고 있으면 충전 시작
    if (G.pressFire && !G.charging && G.pressT > 0 && G.time - G.pressT > 0.17) {
      if (G.energy >= CHARGE_COST) startCharge();
      else if (!G.chargeToastDone) { G.chargeToastDone = true; toast('태양 에너지가 모자라 빠른 발사만 나간다', 'teal'); }
    }
    if (G.charging) {
      G.charge = Math.min(1, G.charge + dt / st.chargeTime);
      sfx('chargeUpdate', G.charge);
      if (G.charge >= 0.999 && !G.chargeFullShown) { G.chargeFullShown = true; }
    } else G.chargeFullShown = false;

    if (G.phase === 'bossDown') {
      // 보스 붕괴 중: 활주 정지, 이동만
      G.speed = damp(G.speed, 0, 3, dt);
      updateArenaMove(dt, inp, st);
    } else if (G.phase === 'run') {
      // ── 활주 ──
      p.steer = damp(p.steer, clamp(inp.sx, -1, 1), 9, dt);
      const throttle = clamp(inp.sy, -1, 1);
      const boost = G.boostT > 0, dashing = G.dashT > 0;
      let target = st.speed * (1 + 0.16 * Math.max(0, throttle)) * (throttle < -0.25 ? 0.68 : 1) + (boost ? 13 : 0) + (dashing ? 30 : 0);
      G.speed = damp(G.speed, target, dashing ? 16 : 2.6, dt);
      const lat = 27 * st.turn * (1 + Math.max(0, throttle) * 0.15) * (dashing ? 0.35 : 1);
      p.x += p.steer * lat * dt;
      if (p.x > 40) { p.x = 40; }
      if (p.x < -40) { p.x = -40; }
      p.z -= G.speed * dt;
      const dist = G.speed * dt;
      G.distInZone += dist; G.runDist += dist;
      G.score += dist * (1 + Math.min(G.combo, 30) * 0.04);
      p.yaw = damp(p.yaw, p.steer * 0.34, 8, dt);
      p.roll = damp(p.roll, -p.steer * 0.46 - (G.charging ? 0.05 : 0), 7, dt);
      const sl = DUNE.slope(p.x, p.z);
      p.pitch = damp(p.pitch, Math.atan2(DUNE.h(p.x, p.z - 3.5) - DUNE.h(p.x, p.z + 3.5), 7) * 0.85 - 0.015 + (boost ? 0.045 : 0) + (throttle > 0.3 ? 0.02 : 0), 6, dt);
      G.hudDist = G.distInZone;
      if (G.distInZone >= zoneDef().goal) { startBoss(); }
    } else if (G.phase === 'boss') {
      updateArenaMove(dt, inp, st);
      // 거리에 따른 점수
      G.runDist += G.speed * dt * 0.4;
      G.score += dt * 12;
    }

    // 지면 높이
    const gy = DUNE.h(p.x, p.z);
    p.y = gy + 1.42 + Math.sin(G.time * 3.2) * 0.06 + (G.dashT > 0 ? 0.15 : 0);

    // 스키머 자세
    const sk = world.skimmer;
    sk.group.position.set(p.x, p.y, p.z);
    sk.group.rotation.set(p.pitch, p.yaw, p.roll, 'YXZ');
    const speedNorm = clamp((G.speed - 12) / 38, 0, 1.4);
    sk.animate(dt, G.time, speedNorm, p.steer, G.boostT > 0 || G.dashT > 0);
    // 모래 물보라 (쌍발)
    if (Math.random() < dt * (34 + speedNorm * 62) && G.speed > 8) {
      const back = 1.2;
      for (const sx of [-0.72, 0.72]) {
        const wx = p.x + Math.cos(p.yaw) * sx * 1.15 + Math.sin(p.yaw) * back;
        const wz = p.z + back * Math.cos(p.yaw) - Math.sin(p.yaw) * sx * 1.15;
        const wg = DUNE.h(wx, wz);
        emitSand(wx, wg + 0.25, wz, -Math.sin(p.yaw) * (2 + Math.random() * 4) + sx * 2.2 + (Math.random() - .5) * 2, 1.4 + Math.random() * 2.6 + speedNorm, Math.cos(p.yaw) * (6 + speedNorm * 12) + (Math.random() - .5) * 2,
          Math.random() > .78 ? COL.sandLight : COL.sand, 0.8 + Math.random() * 1.5 + speedNorm * 0.7, 0.55 + Math.random() * 0.55, { g: 7, drag: 1.0, fade: 1.1, grow: 1.5 });
      }
    }
    if (G.boostT > 0 && Math.random() < dt * 30) {
      emitGlow(p.x, p.y + 0.2, p.z + 2.5, (Math.random() - .5) * 3, (Math.random() - .5) * 2, 9 + Math.random() * 8, COL.gold, 0.8 + Math.random(), 0.4, { g: 0, drag: 1.6, fade: 1.4 });
    }
    if (G.dashT > 0 && Math.random() < dt * 60) {
      emitGlow(p.x, p.y + 0.3, p.z + 1.5, (Math.random() - .5) * 2, (Math.random() - .5) * 2, 14, COL.teal, 1.2, 0.32, { g: 0, drag: 1.6, fade: 1.3 });
    }

    // 첫 조우 도감
    if (G.phase === 'run') seeCodex('gate');

    // 엔티티 갱신
    updateEntities(dt);
    if (G.phase === 'run') updateSpawner();
    updateShots(dt);
    updateChainQueue();
    updateBolts(dt);
    if (G.phase === 'boss') updateBoss(dt);
    else if (G.phase === 'bossDown') updateBossDown(dt);
    updatePickups(dt);

    // 조준 & HUD
    updateAim(dt);
    contextualHints();
    updateHud();
    // 소리
    sfx('wind', speedNorm + (G.boostT > 0 ? 0.4 : 0) + (G.dashT > 0 ? 0.5 : 0), G.boostT > 0);
    // 현재 조준 대상이 있는지
    el.fireBtn.classList.toggle('full', G.charging && G.charge >= 0.999);
    el.fireRing.style.strokeDashoffset = G.charging ? String(1 - G.charge) : '1';
    el.dashRing.style.strokeDashoffset = String(1 - clamp(1 - G.dashCd / G.dashCdMax, 0, 1));
    el.dashBtn.classList.toggle('cool', G.dashCd > 0.05);
    el.boostV.classList.toggle('on', G.boostT > 0 || G.dashT > 0);
  }
  function updateArenaMove(dt, inp, st) {
    const p = G.player, A = G.arena;
    const mv = (26 + (sv.upgrades.sail - 1) * 1.1);
    const ax = clamp(inp.sx, -1, 1), az = clamp(inp.sy, -1, 1);
    const dashing = G.dashT > 0;
    const sp = mv * (dashing ? 1.7 : 1);
    p.vx = damp(p.vx, ax * sp, 9, dt); p.vz = damp(p.vz, -az * sp, 9, dt);
    p.x += p.vx * dt; p.z += p.vz * dt;
    // 원형 경기장 경계
    const dx = p.x - A.x, dz = p.z - A.z;
    const d = Math.hypot(dx, dz), R = 26;
    if (d > R) { p.x = A.x + dx / d * R; p.z = A.z + dz / d * R; }
    // 최소 거리 (보스 머리와 부딪히지 않게)
    if (p.z < A.z - 20) p.z = A.z - 20;
    if (p.x < A.x - 36) p.x = A.x - 36; if (p.x > A.x + 36) p.x = A.x + 36;
    const spd = Math.hypot(p.vx, p.vz);
    const gy = DUNE.h(p.x, p.z);
    if (spd > 2.5) p.yaw = damp(p.yaw, Math.atan2(-p.vx, -p.vz), 7, dt);
    p.roll = damp(p.roll, clamp(-p.vx / mv, -1, 1) * 0.4, 6, dt);
    p.pitch = damp(p.pitch, clamp(p.vz / mv, -1, 1) * 0.12 + Math.atan2(DUNE.h(p.x, p.z - 3.5) - DUNE.h(p.x, p.z + 3.5), 7) * 0.8, 6, dt);
    p.steer = damp(p.steer, ax, 8, dt);
    const st2 = st;
    if (spd > 4 && Math.random() < dt * 40) {
      emitSand(p.x + (Math.random() - .5) * 2, gy + 0.25, p.z + 1.4, (Math.random() - .5) * 3, 1.5 + Math.random() * 2.5, 4 + Math.random() * 5, Math.random() > .5 ? COL.sand : COL.sandLight, 1.1 + Math.random() * 1.4, 0.5, { g: 7, drag: 1.1, fade: 1.1, grow: 1.3 });
    }
  }

  function updateEntities(dt) {
    const p = G.player, pl = p.y;
    for (let i = ents.length - 1; i >= 0; i--) {
      const e = ents[i];
      if (!e.active) { ents.splice(i, 1); continue; }
      if (e.kind === 'bolt') continue;
      if (e.kind === 'gate') {
        e.spin += dt;
        e.obj.ring.rotation.z = e.spin * 0.5; e.obj.inner.rotation.z = -e.spin * 1.4;
        e.obj.halo.material.opacity = 0.45 + 0.15 * Math.sin(G.time * 3 + e.z);
        if (!e.passed && Math.abs(p.z - e.z) < 3.2) {
          const d = Math.hypot(p.x - e.x, (p.y + 0.4) - (e.ground + e.cy));
          if (d < 5.3) {
            e.passed = true;
            G.boostT = 2.6; G.energy = Math.min(100, G.energy + 28); G.invuln = Math.max(G.invuln, 0.5);
            G.gates++; G.runGates++; G.amberRun += 3;
            comboAdd(1);
            G.score += Math.round(SCORE.gate * (1 + Math.min(G.combo, 40) * 0.05));
            sfx('gate', Math.min(7, G.combo));
            const cp = new T.Vector3(e.x, e.ground + e.cy, e.z);
            world.spawnRing(e.x, e.ground + 0.5, e.z, 1.5, 11, 0.5, 0xffd27a, 0.9);
            world.spawnFlash(cp.x, cp.y, cp.z, 3, 14, 0.4, 0xffe2a0);
            burstGlow(cp, 18, 1.2, COL.gold);
            burstSand(new T.Vector3(e.x, e.ground + 0.5, e.z), 14, 0.9, COL.sand);
            toast(`바람의 문 · 속도 폭발!`, 'gold');
            G.shake = Math.max(G.shake, 0.3);
            releaseEnt(e); ents.splice(i, 1); continue;
          }
        }
      } else if (e.kind === 'crystal') {
        e.obj.crystals.forEach((c, k) => { c.rotation.y += dt * (0.2 + k * 0.04); });
        e.y = e.ground;
        // 몸통 충돌 없음(부딪혀도 부서지지 않게 통과) — 대신 지나가면 부술 수 있음
        if (p.z - e.z < 40 && p.z - e.z > 0 && !sv.codex.crystal) seeCodex('crystal');
      } else if (e.kind === 'turret') {
        const head = e.obj.head;
        // 플레이어를 향해 포신 회전
        const ang = Math.atan2(p.x - e.x, p.z - e.z);
        head.rotation.y = damp(head.rotation.y, ang + Math.PI, 2.5, dt);
        e.obj.eyeHalo.material.opacity = 0.6 + 0.3 * Math.sin(G.time * 5 + e.z);
        if (G.phase === 'run') {
          const dz = p.z - e.z;
          if (dz < 78 && dz > 6) {
            e.fireT -= dt;
            if (e.fireT <= 0) {
              e.fireT = (G.zone >= 3 ? 2.0 : 2.5) + Math.random() * 0.6;
              entTargetPos(e, _v1);
              const mz = new T.Vector3(0, 3.6, 1.0).applyAxisAngle(new T.Vector3(0, 1, 0), ang + Math.PI);
              fireBolt(e.x + mz.x, e.ground + 3.6, e.z + mz.z, p.x, p.y + 0.4, p.z, 24 + G.zone * 2);
            }
          }
          // 몸통 충돌
          if (Math.abs(p.z - e.z) < 2.4 && Math.hypot(p.x - e.x, 0) < 2.2) { hurt(12, '유적 포탑과 충돌'); p.x += (p.x >= e.x ? 1 : -1) * 3.5; }
        }
      } else if (e.kind === 'pillar') {
        e.obj.runeRing.rotation.z += dt * 0.7;
        e.obj.glyphA.material.opacity = 0.75 + 0.25 * Math.sin(G.time * 3 + e.z);
        if (Math.abs(p.z - e.z) < 2.2 && Math.hypot(p.x - e.x, 0) < 2.0) { hurt(12, '봉인 기둥과 충돌'); p.x += (p.x >= e.x ? 1 : -1) * 3.2; }
      } else if (e.kind === 'drone') {
        e.phase += dt;
        const hx = e.baseX + Math.sin(e.phase * 0.9) * 8;
        const hz = e.baseZ + Math.cos(e.phase * 0.6) * 3;
        e.x = hx; e.z = hz;
        const hy = DUNE.h(hx, hz) + e.hoverH + Math.sin(e.phase * 2.2) * 0.4;
        e.obj.group.position.set(hx, hy, hz);
        e.obj.ringA.rotation.x += dt * 2.4; e.obj.ringA.rotation.y += dt * 1.3;
        e.obj.ringB.rotation.z += dt * 2.0; e.obj.ringB.rotation.y -= dt * 1.1;
        e.obj.group.rotation.y = Math.atan2(p.x - hx, p.z - hz) + Math.PI;
        e.obj.eyeHalo.material.opacity = 0.65 + 0.35 * Math.sin(G.time * 7 + e.phase);
        if (G.phase === 'run') {
          const dz = p.z - e.z;
          if (dz < 72 && dz > 5) {
            e.fireT -= dt;
            if (e.fireT <= 0) {
              e.fireT = (G.zone >= 3 ? 1.8 : 2.4) + Math.random() * 0.8;
              fireBolt(hx, hy, hz, p.x + p.steer * 6, p.y + 0.4, p.z - 2, 26 + G.zone * 2);
            }
          }
        }
      } else if (e.kind === 'mine') {
        e.blink += dt;
        const k = 0.5 + 0.5 * Math.sin(e.blink * 5);
        e.obj.halo.material.opacity = 0.4 + 0.5 * k;
        e.obj.halo.scale.setScalar(2.0 + k * 0.9);
        if (G.phase === 'run' && Math.abs(p.z - e.z) < 2.3 && Math.hypot(p.x - e.x, 0) < 2.2) {
          if (G.dashT > 0) { damageEnt(e, 99, { src: 'dash' }); G.score += 120; }
          else { e.hp = 0; damageEnt(e, 99, { src: 'mine' }); if (G.hull > 0) G.hull = Math.max(1, G.hull - 14); }
          const ix = ents.indexOf(e); if (ix >= 0) ents.splice(ix, 1); continue;
        }
      } else if (e.kind === 'vortex') {
        e.rot += dt;
        e.x += e.drift * dt;
        if (e.x > 36) { e.x = 36; e.drift *= -1; } if (e.x < -36) { e.x = -36; e.drift *= -1; }
        e.obj.group.position.set(e.x, DUNE.h(e.x, e.z) - 0.2, e.z);
        e.obj.pts.rotation.y += dt * 3.6; e.obj.cone.rotation.y -= dt * 1.8;
        e.obj.baseRing.rotation.z += dt * 1.2;
        e.obj.group.scale.set(1 + 0.04 * Math.sin(e.rot * 3), 1, 1 + 0.04 * Math.cos(e.rot * 2.6));
        if (G.phase === 'run') {
          const d = Math.hypot(p.x - e.x, p.z - e.z);
          if (d < 5.2) {
            if (G.dashT > 0) {
              G.score += 220; comboAdd(1); toast('회오리 돌파!', 'teal');
              damageEnt(e, 99, { src: 'dash' });
              const ix = ents.indexOf(e); if (ix >= 0) ents.splice(ix, 1); continue;
            } else if (G.invuln <= 0) {
              hurt(12, '모래 회오리에 휩쓸림');
              p.x += (p.x >= e.x ? 1 : -1) * 6;
            }
          }
        }
      }
    }
  }
  function updatePickups(dt) {
    const p = G.player, st = statsNow;
    const list = pools.pickup;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (!e.active) continue;
      e.life -= dt; e.spin += dt * 3.5;
      const gy = DUNE.h(e.x, e.z);
      let y = e.ground + e.yOff;
      if (!e.landed) {
        e.vy -= 20 * dt; e.x += e.vx * dt; e.z += e.vz * dt; e.yOff += e.vy * dt;
        if (e.yOff < 0.85) { e.yOff = 0.85; e.vy = 0; e.vx *= 0.4; e.vz *= 0.4; e.landed = true; }
        e.ground = DUNE.h(e.x, e.z);
      } else {
        e.x += e.vx * dt; e.z += e.vz * dt; e.vx *= Math.exp(-3 * dt); e.vz *= Math.exp(-3 * dt);
        e.yOff = 0.85 + Math.sin(e.spin * 1.3 + e.life) * 0.15;
      }
      y = DUNE.h(e.x, e.z) + e.yOff;
      // 자석 흡수
      const dx = p.x - e.x, dz = p.z - e.z, dy = (p.y + 0.3) - y;
      const d = Math.hypot(dx, dz);
      if (d < st.magnetR || e.magnet) {
        e.magnet = true;
        const dd = Math.hypot(dx, dy, dz) || 1;
        const pull = (16 + (st.magnetR - Math.min(d, st.magnetR)) * 4.5) * dt;
        e.x += dx / dd * pull; e.z += dz / dd * pull; e.yOff += dy / dd * pull * 0.8 + 0.0;
        e.yOff = Math.max(0.85, e.yOff);
        e.ground = DUNE.h(e.x, e.z);
        if (dd < 1.9) {
          // 획득
          const gain = Math.max(1, Math.round((e.val || 1) * st.amberMul));
          G.amberRun += gain; G.energy = Math.min(100, G.energy + 1.2); G.score += 10;
          if (Math.random() < 0.5) sfx('pickup');
          e.active = false; e.obj.visible = false;
          continue;
        }
      }
      if (e.life <= 0) { e.active = false; e.obj.visible = false; continue; }
      e.obj.position.set(e.x, y, e.z);
      e.obj.rotation.y = e.spin; e.obj.rotation.x = Math.sin(e.spin * 0.7) * 0.25;
    }
  }

  function updateHud() {
    const zd = zoneDef();
    setText(el.score, 'score', fmt(G.score));
    if (G.phase === 'run') {
      const k = clamp(G.distInZone / zd.goal, 0, 1);
      el.hudZoneFill.style.width = (k * 100).toFixed(1) + '%';
      setText(el.hudDist, 'dist', fmt(G.distInZone));
      setText(el.hudGoal, 'goal', fmt(zd.goal));
    } else {
      el.hudZoneFill.style.width = '100%';
    }
    el.hullFill.style.transform = `scaleX(${clamp(G.hull / G.maxHull, 0, 1)})`;
    setText(el.hullVal, 'hull', String(Math.max(0, Math.ceil(G.hull))));
    el.hullMeter.classList.toggle('low', G.hull / G.maxHull < 0.3);
    el.energyFill.style.transform = `scaleX(${clamp(G.energy / 100, 0, 1)})`;
    setText(el.energyVal, 'energy', String(Math.floor(G.energy)));
  }

  function updateCameraPlay(dt) {
    const p = G.player, camW = world.camera;
    const walkingBoss = G.phase === 'boss' || G.phase === 'bossDown';
    const back = walkingBoss ? 17.0 : 13.2, up = walkingBoss ? 10.4 : 8.0;
    const drift = -p.steer * 2.6;
    _camPos.set(p.x + drift, p.y + up, p.z + back);
    const gy = DUNE.h(_camPos.x, _camPos.z) + 2.2;
    if (_camPos.y < gy) _camPos.y = gy;
    const k = 1 - Math.exp(-7.5 * dt);
    cam.pos.lerp(_camPos, k);
    _camLook.set(p.x + p.steer * 4.2, p.y + (walkingBoss ? 7.4 : 2.6), p.z - (walkingBoss ? 28 : 22));
    cam.look.lerp(_camLook, 1 - Math.exp(-8 * dt));
    let fovT = (window.innerWidth / window.innerHeight < 1 ? 76 : (window.innerWidth / window.innerHeight < 1.4 ? 69 : 63));
    fovT += (G.boostT > 0 ? 5 : 0) + (G.dashT > 0 ? 7 : 0) - (G.charging ? 3 : 0);
    cam.fov = damp(cam.fov, fovT, 4, dt);
    camW.fov = cam.fov; camW.updateProjectionMatrix();
    let sh = 0;
    if (G.shake > 0.001) {
      sh = sv.settings.shake ? G.shake : 0;
      G.shake = Math.max(0, G.shake - dt * 2.6);
    }
    const t = G.time;
    camW.position.set(cam.pos.x + (sh ? Math.sin(t * 73) * sh * 0.5 : 0), cam.pos.y + (sh ? Math.cos(t * 61) * sh * 0.4 : 0), cam.pos.z);
    camW.lookAt(cam.look.x + (sh ? Math.sin(t * 59) * sh * 0.3 : 0), cam.look.y + (sh ? Math.cos(t * 67) * sh * 0.3 : 0), cam.look.z);
  }

  function updateTitleScene(dt) {
    const t = G.time;
    const p = G.player;
    // 타이틀 구도: 사구 능선 위에 떠 있는 기체
    const sx = 0, sz = -8;
    const gy = DUNE.h(sx, sz);
    p.x = sx; p.z = sz; p.y = gy + 1.62 + Math.sin(t * 1.8) * 0.07;
    const sk = world.skimmer;
    sk.group.position.set(p.x, p.y, p.z);
    sk.group.rotation.set(0.015 + Math.sin(t * 1.1) * 0.015, 0.42 + Math.sin(t * 0.4) * 0.04, Math.sin(t * 0.8) * 0.03, 'YXZ');
    sk.animate(dt, t, 0.42, Math.sin(t * 0.5) * 0.15, false);
    // 천천히 불어오는 모래 먼지
    if (Math.random() < dt * 14) {
      const a = Math.random() * Math.PI * 2, r = 4 + Math.random() * 16;
      const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
      emitSand(x, DUNE.h(x, z) + 0.4, z, 3 + Math.random() * 3, 0.5 + Math.random() * 0.8, 1 + Math.random() * 2, COL.sandLight, 0.9 + Math.random() * 1.2, 1.4 + Math.random() * 1.2, { g: 0.4, drag: 0.2, fade: 1.2, grow: 0.8 });
    }
    // 카메라: 앞-오른쪽에서 천천히 흔들리며 기체를 비춘다. (기체는 오른쪽에, 글자는 왼쪽에)
    const ang = 1.48 + Math.sin(t * 0.07) * 0.16;
    const R = 10.4;
    const cxp = p.x + Math.sin(ang) * R, czp = p.z + Math.cos(ang) * R;
    const cyp = Math.max(DUNE.h(cxp, czp) + 2.2, p.y + 2.5 + Math.sin(t * 0.23) * 0.35);
    const k = 1 - Math.exp(-2.5 * dt);
    cam.pos.lerp(_v1.set(cxp, cyp, czp), k);
    cam.look.lerp(_v2.set(p.x - 3.5, p.y + 2.3, p.z + 0.6), k);
    cam.fov = damp(cam.fov, (window.innerWidth / window.innerHeight < 1 ? 74 : (window.innerWidth < 900 ? 60 : 50)), 3, dt);
    world.camera.fov = cam.fov; world.camera.updateProjectionMatrix();
    world.camera.position.copy(cam.pos); world.camera.lookAt(cam.look);
  }
  function updatePausedScene(dt) {
    // 멈춘 화면: 기체·깃발만 아주 약하게 숨 쉰다
    const t = G.time;
    const sk = world.skimmer;
    sk.animate(0, t, 0.2, 0, false);
    world.camera.position.copy(cam.pos); world.camera.lookAt(cam.look);
  }

  /* ═══════════ 메인 루프 ═══════════ */
  let last = 0;
  function frame(ts) {
    requestAnimationFrame(frame);
    if (!last) last = ts;
    let realDt = (ts - last) / 1000; last = ts;
    if (!isFinite(realDt)) realDt = 0.016;
    realDt = Math.min(0.05, Math.max(0.001, realDt));
    G.time += realDt;
    if (G.mode === 'playing') {
      let dt = realDt;
      if (G.hitstop > 0) { G.hitstop -= realDt; dt = realDt * 0.06; }
      updatePlay(dt, realDt);
      if (G.mode === 'playing') updateCameraPlay(realDt);
      animateLandmarks(realDt, G.time);
    } else if (G.mode === 'title' || G.mode === 'result') {
      if (G.mode === 'title') { updateTitleScene(realDt); animateTitleProps(realDt, G.time); }
      else { updateTitleScene(realDt); animateTitleProps(realDt, G.time); world.skimmer.group.visible = false; }
      if (G.mode === 'title') world.skimmer.group.visible = true;
    } else if (G.mode === 'paused') {
      updatePausedScene(realDt);
      animateLandmarks(realDt, G.time);
    }
    world.followSun(G.player.x, DUNE.h(G.player.x, G.player.z), G.player.z);
    world.updateTerrain(G.player.x, G.player.z);
    world.updateFX(realDt);
    world.updateEffects(realDt);
    world.updatePalette(realDt);
    world.render();
  }

  /* ═══════════ 초기화 ═══════════ */
  function init() {
    world.skimmer.setSkin(sv.skin);
    world.setZone(1, true);
    applyAudioSettings();
    buildTitleProps();
    resize();
    updateTitleRec();
    cam.pos.set(8, 9, 16); cam.look.set(-2, 4, -8);
    if (window.Sound) { window.Sound.setSettings(sv.settings); window.Sound.playBgm('desert'); }
    requestAnimationFrame(frame);
    window.__ready = true;
  }
  init();

  /* ═══════════ QA · 디버그 훅 ═══════════ */
  window.__dunesail = {
    state: G, save: sv, world, input, stats,
    snapshot() {
      return {
        mode: G.mode, phase: G.phase, zone: G.zone, score: Math.round(G.score), dist: Math.round(G.runDist), distInZone: Math.round(G.distInZone),
        combo: G.combo, bestCombo: G.bestCombo, hull: Math.round(G.hull), maxHull: G.maxHull, energy: Math.round(G.energy), speed: Math.round(G.speed * 10) / 10,
        charging: G.charging, charge: Math.round(G.charge * 100) / 100, amberRun: G.amberRun,
        player: { x: Math.round(G.player.x * 10) / 10, y: Math.round(G.player.y * 10) / 10, z: Math.round(G.player.z * 10) / 10 },
        ents: ents.filter((e) => e.active).map((e) => ({ kind: e.kind, x: Math.round(e.x), z: Math.round(e.z), hp: e.hp })),
        boss: G.boss ? { hp: Math.round(G.boss.hp), max: G.boss.max, state: G.boss.state, emerge: Math.round(G.boss.emerge * 100) / 100 } : null,
        aimEnt: aimEnt ? aimEnt.kind : null, aimBoss, shots: (G.shots || []).length,
        sheetOpen, sheetKind, portrait: !el.rotate.classList.contains('hidden'),
        hud: { zone: el.hudZone.textContent, zoneName: el.hudZoneName.textContent, dist: el.hudDist.textContent, score: el.score.textContent, combo: el.combo.textContent },
        audio: window.Sound ? window.Sound.bgmInfo() : null,
        save: { amber: sv.amber, upgrades: Object.assign({}, sv.upgrades), skin: sv.skin, skins: Object.assign({}, sv.skins), best: sv.best, bestDist: sv.bestDist, ach: Object.keys(sv.ach).filter((k) => sv.ach[k]) },
      };
    },
    start: startRun, pause: pauseGame, resume: resumeGame, quit: quitToTitle, finish: finishRun,
    openSheet, closeSheet, tapShot, doDash, fireCharged: (p) => fireCharged(p === undefined ? 1 : p),
    grantAmber(n) { sv.amber += n; saveNow(); updateTitleRec(); if (sheetOpen) renderSheet(); },
    setEnergy(v) { G.energy = v; },
    setInvuln(v) { G.invuln = v; },
    debugSpawn(kind, x, z, o) {
      const e = addEnt(kind, x, G.player.z + (z === undefined ? -28 : z), o || {});
      return { kind: e.kind, x: e.x, z: e.z };
    },
    teleport(dz) { G.player.z -= dz; resetSpawner(); },
    forceBoss() { G.distInZone = zoneDef().goal; startBoss(); },
    bossDamage(n) { damageBoss(n, true); },
    setZone(z) { G.zone = z; world.setZone(z, true); el.hudZone.textContent = `${z}구역`; el.hudZoneName.textContent = zoneDef().name; el.hudGoal.textContent = fmt(zoneDef().goal); },
    killBoss() { if (G.boss) { G.boss.hp = 1; damageBoss(50, true); } },
    setQuality(q) { sv.settings.quality = q; world.setQuality(pickQuality(q)); },
    resetSave() { sv = freshSave(); saveNow(); world.skimmer.setSkin(sv.skin); updateTitleRec(); },
  };
})();
