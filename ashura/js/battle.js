/* 《아슈라》 v2.0 — 실시간 협곡·공성 전투 (2D 캔버스, 지형별 절차 텍스처, 부대 지휘, 지휘관 전술 3종) */
(function () {
  'use strict';

  var IC = window.ASHURA_ICONS, AU = window.AshuraAudio;
  function $(id) { return document.getElementById(id); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function josa(word, withB, withoutB) {
    var s = String(word == null ? '' : word); if (!s) return withoutB;
    var c = s.charCodeAt(s.length - 1);
    if (c < 0xAC00 || c > 0xD7A3) return withoutB;
    return ((c - 0xAC00) % 28) ? withB : withoutB;
  }

  /* ───────── 부대 규격 (힘 = dps × √hp 로 균형) ───────── */
  var UNIT = {
    spear: { name: '창병', short: '창', hp: 1.15, dps: 0.092, range: 48, speed: 84, ranged: false, armor: 0.08, arrow: 0.35 },
    archer: { name: '궁수', short: '궁', hp: 0.78, dps: 0.102, range: 300, speed: 72, ranged: true, armor: 0.0, arrow: 0.0, shot: 0.115, interval: 1.05 },
    heavy: { name: '흑요석 중갑', short: '갑', hp: 1.70, dps: 0.094, range: 52, speed: 56, ranged: false, armor: 0.30, arrow: 0.45 }
  };
  var TYPES = ['spear', 'archer', 'heavy'];

  var SKILL = {
    gust: { name: '재바람', cd: 16, desc: '적을 늦추고 적 궁수의 명중을 떨어뜨린다' },
    meteor: { name: '용암 낙석', cd: 20, desc: '누른 자리로 거대한 불덩이를 떨어뜨린다' },
    volley: { name: '일제 사격', cd: 14, desc: '가장 빽빽한 적 무리에 화살을 쏟아 붓는다' }
  };

  var THEMES = {
    volcano: { name: '화산 용암 협곡', base: ['#2a1510', '#3a1e15', '#180c09'], accent: '#ff7f33', fog: 'rgba(60,20,10,.25)', particle: 'ember', dot: '#ffb066', scrim: 0.15 },
    coast: { name: '해안 부두', base: ['#26343a', '#3c4b4a', '#1b262a'], accent: '#7fd0c8', fog: 'rgba(12,34,44,.28)', particle: 'ash', dot: '#e8dfc8', scrim: 0.23 },
    snow: { name: '설원 고개', base: ['#8fa6bb', '#c6d6e4', '#6d8399'], accent: '#eef6ff', fog: 'rgba(200,225,245,.2)', particle: 'snow', dot: '#ffffff', scrim: 0.3 },
    desert: { name: '사막 오아시스', base: ['#8b6534', '#b98a4c', '#6e4c25'], accent: '#ffd58a', fog: 'rgba(120,80,30,.2)', particle: 'sand', dot: '#f3dcae', scrim: 0.25 },
    plains: { name: '평원 성문', base: ['#3d4a29', '#58683a', '#2c371d'], accent: '#d9c072', fog: 'rgba(20,30,12,.2)', particle: 'leaf', dot: '#d8e2a8', scrim: 0.24 }
  };

  /* v2.1 — 지형별 판화 전장 그림 (assets/battle-*.webp) */
  var BACKDROP_SRC = {
    volcano: 'assets/battle-volcano.webp', plains: 'assets/battle-plains.webp', snow: 'assets/battle-snow.webp',
    desert: 'assets/battle-desert.webp', coast: 'assets/battle-coast.webp'
  };
  var BACKDROPS = {};
  function getBackdrop(terrain) {
    var t = BACKDROP_SRC[terrain] ? terrain : 'volcano';
    if (BACKDROPS[t]) return BACKDROPS[t];
    var rec = { img: new Image(), ok: false, failed: false };
    rec.img.onload = function () {
      rec.ok = true;
      if (B.active && B.setup && (B.setup.terrain || 'volcano') === t) buildGround();
    };
    rec.img.onerror = function () { rec.failed = true; };
    rec.img.src = BACKDROP_SRC[t];
    BACKDROPS[t] = rec;
    return rec;
  }

  var B = {
    active: false, paused: false, speed: 1, time: 0, raf: 0, lastT: 0, ended: false,
    setup: null, onDone: null, result: null,
    W: 0, H: 0, u: 1, dpr: 1,
    canvas: null, ctx: null, ground: null, gctx: null,
    topH: 0, botH: 0, fieldTop: 0, fieldBot: 0, laneX: [0, 0, 0], frontY: 0, holdY: 0, spawnY: 0, gateY: 0, gateX: 0, gateW: 0,
    squads: [], arrows: [], sparks: [], texts: [], rings: [], meteors: [], volleys: [], scorch: [], parts: [],
    waves: [], waveIdx: -1, waveDelay: 0, waveTotal: 0,
    gate: { hp: 0, max: 0, flash: 0 },
    selected: null, aim: null, skills: { gust: { t: 0, left: 0 }, meteor: { t: 0, left: 0 }, volley: { t: 0, left: 0 } },
    gustT: 0, enemySlowT: 0, enemyMissT: 0, shake: 0, flashT: 0, hintT: 0,
    retryArm: 0, nextId: 1, throttle: {}, hoverX: -1, hoverY: -1, theme: null,
    bannerT: 0, noteT: 0, groundSeed: 1, reduced: false, backdrop: null, usingBackdrop: false
  };

  /* ───────── 시드 난수 (지형 텍스처) ───────── */
  function seeded(seed) {
    var s = seed >>> 0;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }

  function sfxThrottle(name, gap) {
    var now = performance.now();
    if (B.throttle[name] && now - B.throttle[name] < gap) return;
    B.throttle[name] = now;
    AU.sfx(name);
  }

  /* ───────── 부대 나누기 ───────── */
  function totalForce(f) { return (f.spear || 0) + (f.archer || 0) + (f.heavy || 0); }

  function splitWaves(force) {
    var total = totalForce(force);
    var n = total > 520 ? 3 : total > 240 ? 2 : 1;
    var shares = n === 1 ? [1] : n === 2 ? [0.56, 0.44] : [0.4, 0.34, 0.26];
    var waves = [];
    for (var i = 0; i < n; i++) {
      var w = { spear: 0, archer: 0, heavy: 0 };
      TYPES.forEach(function (t) { w[t] = Math.round((force[t] || 0) * shares[i]); });
      waves.push(w);
    }
    // 반올림 오차 보정
    TYPES.forEach(function (t) {
      var sum = waves.reduce(function (a, w) { return a + w[t]; }, 0);
      var diff = (force[t] || 0) - sum;
      if (diff !== 0) waves[n === 1 ? 0 : 0][t] += diff;
    });
    return waves.filter(function (w) { return totalForce(w) > 0; });
  }

  function makeWaveSquads(wave, waveIndex) {
    var out = [];
    TYPES.forEach(function (type) {
      var c = wave[type] || 0; if (c <= 0) return;
      var n = c > 240 ? 2 : 1;
      for (var i = 0; i < n; i++) {
        var power = Math.floor(c / n) + (i === 0 ? c % n : 0);
        if (power <= 0) continue;
        out.push({ type: type, power: power, wave: waveIndex, part: i, parts: n });
      }
    });
    return out;
  }

  function makePlayerSquads(force) {
    var out = [];
    TYPES.forEach(function (type) {
      var c = force[type] || 0; if (c <= 0) return;
      var n = c > 220 ? 2 : 1;
      for (var i = 0; i < n; i++) {
        var power = Math.floor(c / n) + (i === 0 ? c % n : 0);
        if (power <= 0) continue;
        out.push({ type: type, power: power });
      }
    });
    return out;
  }

  /* ───────── 레이아웃 ───────── */
  function layout() {
    var screen = $('battleScreen');
    B.W = screen.clientWidth || window.innerWidth;
    B.H = screen.clientHeight || window.innerHeight;
    B.dpr = Math.min(2, window.devicePixelRatio || 1);
    B.canvas.width = Math.round(B.W * B.dpr); B.canvas.height = Math.round(B.H * B.dpr);
    B.canvas.style.width = B.W + 'px'; B.canvas.style.height = B.H + 'px';
    var topEl = document.querySelector('#battleScreen .bt-top');
    var botEl = document.querySelector('#battleScreen .bt-bottom');
    B.topH = topEl ? topEl.offsetHeight : 44;
    B.botH = botEl ? botEl.offsetHeight : 96;
    var rib = $('btRibbon'); if (rib) rib.style.top = (B.topH + 6) + 'px';
    B.u = clamp(Math.min(B.W, B.H) / 520, 0.62, 1.4);
    B.fieldTop = B.topH + 58; // 상단 HUD 아래 전장 소식 띠(.bt-ribbon) 전용 자리를 비워 둔다
    B.fieldBot = B.H - B.botH - 4;
    var portrait = B.H > B.W * 1.15;
    B.laneX = portrait ? [B.W * 0.2, B.W * 0.5, B.W * 0.8] : [B.W * 0.2, B.W * 0.5, B.W * 0.8];
    var fh = B.fieldBot - B.fieldTop;
    B.frontY = B.fieldTop + fh * (portrait ? 0.36 : 0.34);
    B.holdY = B.fieldTop + fh * (portrait ? 0.58 : 0.58);
    B.spawnY = B.fieldTop + 30 * B.u;
    B.gateY = B.fieldBot - 6;
    B.gateX = B.W * 0.5;
    B.gateW = Math.min(150 * B.u, B.W * 0.46);
  }

  function figureOffsets(n0) {
    var cols = Math.min(5, Math.max(2, Math.ceil(Math.sqrt(n0 * 1.35))));
    var rows = Math.ceil(n0 / cols);
    var arr = [];
    for (var i = 0; i < n0; i++) {
      var r = Math.floor(i / cols), c = i % cols;
      arr.push({ dx: (c - (cols - 1) / 2), dy: (r - (rows - 1) / 2), ph: (i * 1.7) % 6.28 });
    }
    return arr;
  }

  function visualCount(power) { return clamp(Math.ceil(power / 9), 3, 18); }

  /* ───────── 부대 만들기 ───────── */
  function createSquad(def, side, idx, totalSameSide) {
    var U = UNIT[def.type];
    var isPlayer = side === 'player';
    var setUp = B.setup;
    var hpMul = isPlayer ? setUp.playerHpMul : setUp.enemyHpMul;
    var dmgMul = isPlayer ? setUp.playerDmgMul : setUp.enemyDmgMul;
    var hp = def.power * U.hp * hpMul;
    var sq = {
      id: B.nextId++, side: side, type: def.type, wave: def.wave || 0,
      power: def.power, hp: hp, maxHp: hp, hpMul: hpMul, dmgMul: dmgMul,
      x: 0, y: 0, tx: 0, ty: 0, lane: 1, assigned: false, post: 'hold',
      target: null, atkCd: rnd(0, 0.4), flash: 0, lunge: 0, dead: false,
      n0: visualCount(def.power), figs: null, ox: 0, orderFx: 0, moveT: 0, hitSfx: 0, idleT: 0,
      color: isPlayer ? '#e7dcc6' : (setUp.enemyColor || '#c4412b'),
      plate: isPlayer ? '#c4412b' : '#1b1410',
      outline: isPlayer ? '#17120d' : '#0d0907',
      glow: isPlayer ? '#f0b45c' : (setUp.enemyGlow || '#ff9a5a'),
      arrowRes: U.arrow || 0, armor: U.armor || 0, range: U.range, speed: U.speed
    };
    sq.figs = figureOffsets(sq.n0);
    return sq;
  }

  function placeNewSquad(sq, idx, total) {
    var lane, off = 0;
    if (sq.side === 'player') {
      var n = total;
      var x = B.W * 0.5 + (idx - (n - 1) / 2) * Math.min(84 * B.u, B.W * 0.16);
      sq.x = clamp(x, B.W * 0.1, B.W * 0.9);
      sq.y = B.gateY - 40 * B.u - (26 + (idx % 2) * 22) * B.u;
      sq.lane = nearestLane(sq.x);
      sq.tx = sq.x; sq.ty = sq.y;
    } else {
      lane = (idx + sq.wave) % 3;
      off = ((idx % 2) ? 1 : -1) * 24 * B.u;
      if (sq.parts > 1) off *= 1;
      sq.lane = lane; sq.ox = off;
      sq.x = B.laneX[lane] + off;
      sq.y = B.spawnY + (idx % 2) * 18 * B.u - 8 * B.u;
      sq.tx = sq.x; sq.ty = B.gateY - 20 * B.u;
    }
  }

  function nearestLane(x) {
    var bi = 0, bd = 1e9;
    for (var i = 0; i < 3; i++) { var d = Math.abs(B.laneX[i] - x); if (d < bd) { bd = d; bi = i; } }
    return bi;
  }

  function powerEff(sq) { return sq.dead ? 0 : sq.power * clamp(sq.hp / sq.maxHp, 0, 1); }

  /* ───────── 시작 ───────── */
  function start(setup, onDone) {
    stopLoop();
    B.setup = setup; B.onDone = onDone;
    B.canvas = $('battleCanvas');
    B.ctx = B.canvas.getContext('2d');
    B.canvas.style.touchAction = 'none';
    B.theme = THEMES[setup.terrain] || THEMES.volcano;
    B.backdrop = getBackdrop(setup.terrain);
    B.active = true; B.paused = false; B.speed = 1; B.time = 0; B.ended = false; B.result = null;
    B.arrows = []; B.sparks = []; B.texts = []; B.rings = []; B.meteors = []; B.volleys = []; B.scorch = []; B.parts = [];
    B.selected = null; B.aim = null; B.gustT = 0; B.enemySlowT = 0; B.enemyMissT = 0; B.shake = 0; B.flashT = 0; B.retryArm = 0;
    B.throttle = {}; B.nextId = 1; B.bannerT = 0; B.noteT = 0; B.hintT = 5.5; B._hint = null;
    B.skills = { gust: { left: 0 }, meteor: { left: 0 }, volley: { left: 0 } };
    B.waves = splitWaves(setup.enemyForce || { spear: 0, archer: 0, heavy: 0 });
    B.waveIdx = -1; B.waveDelay = 0.5; B.waveTotal = B.waves.length;
    B.gate = { hp: setup.gateHp, max: setup.gateHp, flash: 0 };

    var screen = $('battleScreen');
    screen.classList.remove('hidden');
    document.body.classList.add('mode-battle');
    layout();
    // 아군 부대 (자리는 HUD를 만든 뒤 다시 잡는다)
    var defs = makePlayerSquads(setup.playerForce || { spear: 0, archer: 0, heavy: 0 });
    B.squads = [];
    B.gate.hp = clamp(setup.gateHp, 1, 9999); B.gate.max = B.gate.hp;
    defs.forEach(function (d, i) { var sq = createSquad(d, 'player', i, defs.length); B.squads.push(sq); });
    buildHud();
    layout();
    buildGround();
    buildAmbient();
    defs.forEach(function (d, i) { placeNewSquad(B.squads[i], i, defs.length); });
    B.lastT = 0;
    B.raf = requestAnimationFrame(loop);
    AU.sfx('hornLong');
    showBanner(setup.role === 'defend' ? '수성전 — 성문을 사수하라' : '공성전 — 적을 모두 무찔러라', B.theme.name);
  }

  function stopLoop() { if (B.raf) cancelAnimationFrame(B.raf); B.raf = 0; }

  /* ───────── HUD 구성 ───────── */
  function buildHud() {
    var s = B.setup;
    $('btTerr').innerHTML = terrainIcon(s.terrain) + '<span>' + esc(s.terrainName || B.theme.name) + '</span>';
    $('btProv').textContent = s.title;
    $('btRole').textContent = s.role === 'defend' ? ('수비 · ' + (s.attackerName || '적군') + '의 침공') : ('공격 · ' + (s.defenderName || '적군'));
    $('btSpeed').innerHTML = IC.ui('fast') + '<b id="btSpeedTxt">1×</b>';
    $('btPause').innerHTML = IC.ui('pause');
    $('btRetreat').innerHTML = IC.ui('retreat') + '<span id="btRetreatTxt">철수</span>';
    $('btSpeed').classList.remove('is-on');
    $('btPause').classList.remove('is-on');
    // 부대 카드
    var cards = '';
    B.squads.forEach(function (sq) {
      cards += '<button type="button" class="bt-card" data-squad="' + sq.id + '" aria-label="' + UNIT[sq.type].name + ' 부대 선택">' +
        '<span class="bc-ic bc-ic--' + sq.type + '">' + IC.ui(typeIcon(sq.type)) + '</span>' +
        '<span class="bc-info"><span class="bc-name">' + UNIT[sq.type].name + '</span>' +
        '<span class="bc-num"><b data-sc-num="' + sq.id + '">' + sq.power + '</b></span>' +
        '<span class="bc-hp"><i data-sc-hp="' + sq.id + '"></i></span></span></button>';
    });
    $('btCards').innerHTML = cards;
    Array.prototype.forEach.call($('btCards').querySelectorAll('.bt-card'), function (btn) {
      btn.addEventListener('click', function () { selectSquad(parseInt(btn.getAttribute('data-squad'), 10), true); });
    });
    // 지휘관 전술
    var sk = '';
    ['gust', 'meteor', 'volley'].forEach(function (id) {
      sk += '<button type="button" class="bt-skill" data-skill="' + id + '" aria-label="' + SKILL[id].name + '">' +
        '<span class="bs-ic">' + IC.ui(id === 'gust' ? 'wind' : id === 'meteor' ? 'meteor' : 'volley') + '</span>' +
        '<span class="bs-name">' + SKILL[id].name + '</span>' +
        '<i class="bs-cd" data-cd="' + id + '"></i><em class="bs-num" data-cdnum="' + id + '"></em></button>';
    });
    $('btSkills').innerHTML = sk;
    Array.prototype.forEach.call($('btSkills').querySelectorAll('.bt-skill'), function (btn) {
      btn.addEventListener('click', function () { pressSkill(btn.getAttribute('data-skill')); });
    });
    $('btResult').classList.add('hidden');
    $('btResult').innerHTML = '';
    updateHud(true);
  }

  function terrainIcon(t) {
    return IC.ui(t === 'volcano' ? 'flame' : t === 'coast' ? 'ship' : t === 'snow' ? 'compass' : t === 'desert' ? 'sun' : 'banner');
  }
  function typeIcon(t) { return t === 'spear' ? 'spear' : t === 'archer' ? 'bow' : 'armor'; }

  var _lastHud = 0;
  function updateHud(force) {
    var now = performance.now();
    if (!force && now - _lastHud < 90) return;
    _lastHud = now;
    var enemyAlive = 0;
    B.squads.forEach(function (sq) { if (sq.side === 'enemy' && !sq.dead) enemyAlive += powerEff(sq); });
    for (var i = B.waveIdx + 1; i < B.waves.length; i++) if (i < B.waves.length) enemyAlive += totalForce(B.waves[i]);
    var enemyTotal = totalForce(B.setup.enemyForce || {});
    var curWave = B.waves.length ? clamp(B.waveIdx + 1, 1, B.waves.length) : 0;
    $('btWave').innerHTML = (B.waves.length > 1 ? '적 제<b>' + curWave + '</b>진 / ' + B.waves.length + ' · ' : '적 병력 ') + '<b>' + Math.ceil(enemyAlive) + '</b>';
    var bar = $('btEbar'); if (bar) bar.style.width = clamp(enemyAlive / Math.max(1, enemyTotal) * 100, 0, 100).toFixed(1) + '%';
    // 게이트
    var g = $('btGate'); if (g) {
      g.querySelector('i').style.width = clamp(B.gate.hp / B.gate.max * 100, 0, 100).toFixed(1) + '%';
      g.querySelector('b').textContent = Math.ceil(Math.max(0, B.gate.hp));
    }
    // 카드
    B.squads.forEach(function (sq) {
      if (sq.side !== 'player') return;
      var card = document.querySelector('.bt-card[data-squad="' + sq.id + '"]'); if (!card) return;
      var ratio = clamp(sq.hp / sq.maxHp, 0, 1);
      var hb = card.querySelector('[data-sc-hp]'); if (hb) hb.style.width = (ratio * 100).toFixed(1) + '%';
      var nb = card.querySelector('[data-sc-num]'); if (nb) nb.textContent = Math.ceil(powerEff(sq));
      card.classList.toggle('is-dead', sq.dead);
      card.classList.toggle('is-selected', B.selected === sq.id);
    });
    // 스킬 쿨다운
    ['gust', 'meteor', 'volley'].forEach(function (id) {
      var btn = document.querySelector('.bt-skill[data-skill="' + id + '"]'); if (!btn) return;
      var cd = B.skills[id].left;
      var max = SKILL[id].cd;
      btn.classList.toggle('is-ready', cd <= 0);
      btn.classList.toggle('is-aiming', B.aim === 'meteor' && id === 'meteor');
      var ov = btn.querySelector('[data-cd]'); if (ov) ov.style.setProperty('--p', (clamp(cd / max, 0, 1) * 100).toFixed(1) + '%');
      var num = btn.querySelector('[data-cdnum]'); if (num) num.textContent = cd > 0 ? Math.ceil(cd) : '';
    });
    var sp = $('btSpeedTxt'); if (sp) sp.textContent = B.speed + '×';
  }

  function showBanner(main, sub) {
    var el = $('btBanner'); if (!el) return;
    el.innerHTML = '<b>' + esc(main) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '');
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    B.bannerT = 2.4;
  }
  function showNote(text, color, dur) {
    if (B.bannerT > 0) return; // 시작 표어와 겹치지 않게
    var el = $('btNote'); if (!el) return;
    el.textContent = text;
    el.style.color = color || '';
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    B.noteT = dur || 1.6;
  }

  /* ───────── 전장 바닥: v2.1 판화 전장 그림 + (그림이 오기 전엔) 절차 지형 ───────── */
  function buildGround() {
    var c = document.createElement('canvas');
    c.width = Math.round(B.W * B.dpr); c.height = Math.round(B.H * B.dpr);
    var g = c.getContext('2d');
    g.setTransform(B.dpr, 0, 0, B.dpr, 0, 0);
    B.ground = c; B.gctx = g;
    var W = B.W, H = B.H, u = B.u, th = B.theme;
    var seed = B.groundSeed = (B.setup ? (B.setup.provinceId || '').length * 977 + (B.setup.terrain || 'v').charCodeAt(0) * 31 + 7 : 3);
    var r = seeded(seed + 101);
    var t = B.setup.terrain;
    var bd = B.backdrop;
    B.usingBackdrop = !!(bd && bd.ok && !bd.failed);

    if (B.usingBackdrop) {
      // 판화 그림을 비율을 지켜 화면 가득(cover) 깐다
      drawCover(g, bd.img, W, H);
      // 중앙 가독 스크림 — 밝은 지형일수록 짙게 (부대가 배경에 묻히지 않게)
      g.fillStyle = 'rgba(10,7,5,' + (th.scrim == null ? 0.22 : th.scrim).toFixed(2) + ')';
      g.fillRect(0, 0, W, H);
      // 위·아래는 HUD 뒤로 잠기게 어둡게
      var tg = g.createLinearGradient(0, 0, 0, B.fieldTop + 46 * u);
      tg.addColorStop(0, 'rgba(8,6,5,.84)'); tg.addColorStop(1, 'rgba(8,6,5,0)');
      g.fillStyle = tg; g.fillRect(0, 0, W, B.fieldTop + 46 * u);
      var bg2 = g.createLinearGradient(0, B.fieldBot - 74 * u, 0, H);
      bg2.addColorStop(0, 'rgba(8,6,5,0)'); bg2.addColorStop(1, 'rgba(8,6,5,.78)');
      g.fillStyle = bg2; g.fillRect(0, B.fieldBot - 74 * u, W, Math.max(0, H - (B.fieldBot - 74 * u)));
    } else {
      // 그림이 오기 전·실패 시: v2.0 절차 지형으로 바로 전장이 열리게 한다
      var grd = g.createLinearGradient(0, 0, 0, H);
      grd.addColorStop(0, th.base[2]); grd.addColorStop(0.42, th.base[0]); grd.addColorStop(1, th.base[1]);
      g.fillStyle = grd; g.fillRect(0, 0, W, H);
      var blobs = Math.round(260 * (W * H) / (1280 * 800));
      for (var i = 0; i < Math.max(120, blobs); i++) {
        var x = r() * W, y = r() * H, rad = (2 + r() * 9) * u;
        var dark = r() < 0.74;
        g.fillStyle = dark ? 'rgba(8,5,4,' + (0.05 + r() * 0.10).toFixed(3) + ')' : 'rgba(255,240,215,' + (0.012 + r() * 0.03).toFixed(3) + ')';
        g.beginPath(); g.ellipse(x, y, rad * 1.5, rad * (0.5 + r() * 0.6), r() * 3.14, 0, 6.283); g.fill();
      }
      for (var q = 0; q < 46; q++) {
        var qx = r() * W, qy = r() * H, qw = (12 + r() * 44) * u;
        g.strokeStyle = 'rgba(8,5,4,' + (0.08 + r() * 0.12).toFixed(3) + ')'; g.lineWidth = (0.8 + r() * 1.3) * u;
        g.beginPath(); g.moveTo(qx, qy); g.lineTo(qx + qw, qy + (r() - 0.5) * 4 * u); g.stroke();
      }
      for (var p = 0; p < 700; p++) {
        var px = r() * W, py = r() * H;
        g.fillStyle = r() < 0.55 ? 'rgba(0,0,0,.12)' : 'rgba(255,245,225,.05)';
        g.fillRect(px, py, 1.1 * u, 1.1 * u);
      }
      if (t === 'volcano') drawVolcanoGround(g, r);
      else if (t === 'coast') drawCoastGround(g, r);
      else if (t === 'snow') drawSnowGround(g, r);
      else if (t === 'desert') drawDesertGround(g, r);
      else drawPlainsGround(g, r);
      drawEnemyCamp(g);
      drawGateStatic(g);
      g.fillStyle = th.fog; g.fillRect(0, 0, W, H);
    }

    // 3개 협로 안내 — 부대가 어느 길로 가는지 읽히도록 살짝 눌러 준다
    for (var l = 0; l < 3; l++) {
      var lx = B.laneX[l];
      var lg = g.createLinearGradient(lx - 46 * u, 0, lx + 46 * u, 0);
      lg.addColorStop(0, 'rgba(0,0,0,0)'); lg.addColorStop(0.5, 'rgba(0,0,0,.14)'); lg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = lg; g.fillRect(lx - 46 * u, B.fieldTop, 92 * u, B.fieldBot - B.fieldTop);
    }
    // 가로 경계 표식 (전선·방어선) — 점선 띠
    g.save();
    g.strokeStyle = 'rgba(240,226,196,.18)'; g.lineWidth = 1; g.setLineDash([4 * u, 9 * u]);
    [B.frontY, B.holdY].forEach(function (yy) {
      g.beginPath(); g.moveTo(W * 0.05, yy); g.lineTo(W * 0.95, yy); g.stroke();
    });
    g.restore();

    // 수비측 성벽 (게임 표식 — 지어진 단수만큼)
    var wall = B.setup.wallLevel || 0;
    if (wall > 0) drawWall(g, wall);

    // 가장자리 그늘
    var vg = g.createRadialGradient(W / 2, H * 0.52, Math.min(W, H) * 0.3, W / 2, H * 0.52, Math.max(W, H) * 0.74);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(4,3,2,.5)');
    g.fillStyle = vg; g.fillRect(0, 0, W, H);
  }

  function drawCover(g, img, W, H) {
    var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    if (!iw || !ih) return;
    var sc = Math.max(W / iw, H / ih);
    var sw = Math.min(iw, W / sc), sh = Math.min(ih, H / sc);
    var sx = (iw - sw) / 2, sy = (ih - sh) * 0.48;
    g.drawImage(img, sx, sy, sw, sh, 0, 0, W, H);
  }

  function drawVolcanoGround(g, r) {
    var W = B.W, H = B.H, u = B.u;
    // 암반 층리
    g.save();
    for (var i = 0; i < 26; i++) {
      var y = B.fieldTop + r() * (B.fieldBot - B.fieldTop);
      g.strokeStyle = 'rgba(8,5,4,' + (0.12 + r() * 0.2).toFixed(3) + ')';
      g.lineWidth = (0.8 + r() * 1.6) * u;
      g.beginPath(); g.moveTo(0, y);
      for (var x = 0; x <= W; x += W / 8) g.lineTo(x, y + (r() - 0.5) * 16 * u);
      g.stroke();
    }
    g.restore();
    // 균열
    for (var c = 0; c < 12; c++) {
      var x0 = r() * W, y0 = B.fieldTop + r() * (B.fieldBot - B.fieldTop);
      g.strokeStyle = 'rgba(6,4,3,.55)'; g.lineWidth = (1 + r() * 1.4) * u;
      g.beginPath(); g.moveTo(x0, y0);
      var cx = x0, cy = y0;
      for (var k = 0; k < 5; k++) { cx += (r() - 0.5) * 60 * u; cy += (r() - 0.3) * 26 * u; g.lineTo(cx, cy); }
      g.stroke();
    }
    // 용암 균열 (빛나는 줄기)
    B.fissures = [];
    for (var f = 0; f < 4; f++) {
      var fx = W * (0.12 + f * 0.25 + (r() - 0.5) * 0.08), fy = B.frontY + (r() - 0.5) * 60 * u;
      var pts = [{ x: fx, y: fy }];
      var dir = r() < 0.5 ? 1 : -1;
      var px = fx, py = fy;
      for (var s = 0; s < 5; s++) { px += dir * (22 + r() * 34) * u; py += (r() - 0.5) * 30 * u; pts.push({ x: px, y: py }); }
      B.fissures.push({ pts: pts, ph: r() * 6.28 });
      g.save(); g.lineCap = 'round';
      g.strokeStyle = 'rgba(255,110,36,.20)'; g.lineWidth = 12 * u;
      g.beginPath(); pts.forEach(function (p, idx) { idx ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); }); g.stroke();
      g.strokeStyle = 'rgba(255,150,60,.85)'; g.lineWidth = 2.6 * u;
      g.beginPath(); pts.forEach(function (p, idx) { idx ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); }); g.stroke();
      g.strokeStyle = 'rgba(255,232,170,.95)'; g.lineWidth = 1 * u;
      g.beginPath(); pts.forEach(function (p, idx) { idx ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); }); g.stroke();
      g.restore();
    }
    // 검은 바위들
    for (var b = 0; b < 16; b++) {
      var bx = r() * W, by = B.fieldTop + r() * (B.fieldBot - B.fieldTop);
      if (Math.abs(bx - W / 2) < 70 * u && by > B.gateY - 90 * u) continue;
      var rr = (4 + r() * 9) * u;
      g.fillStyle = 'rgba(16,11,9,.9)'; g.beginPath(); g.ellipse(bx, by, rr, rr * 0.62, r(), 0, 6.283); g.fill();
      g.fillStyle = 'rgba(120,70,48,.35)'; g.beginPath(); g.ellipse(bx - rr * 0.2, by - rr * 0.22, rr * 0.5, rr * 0.26, 0, 0, 6.283); g.fill();
    }
  }

  function drawCoastGround(g, r) {
    var W = B.W, H = B.H, u = B.u;
    // 왼쪽·오른쪽 바다
    var seaW = Math.max(34 * u, W * 0.09);
    [0, 1].forEach(function (side) {
      var x0 = side ? W - seaW : 0;
      var sg = g.createLinearGradient(x0, 0, x0 + seaW, 0);
      sg.addColorStop(side ? 1 : 0, '#0e2b33'); sg.addColorStop(side ? 0 : 1, 'rgba(24,62,70,.0)');
      g.fillStyle = '#123039';
      g.beginPath();
      if (!side) { g.moveTo(0, 0); g.lineTo(seaW * 0.9, 0); g.lineTo(seaW * 1.15, H); g.lineTo(0, H); }
      else { g.moveTo(W, 0); g.lineTo(W - seaW * 0.9, 0); g.lineTo(W - seaW * 1.15, H); g.lineTo(W, H); }
      g.closePath(); g.fill();
      g.fillStyle = 'rgba(230,245,245,.35)';
      g.fillRect(side ? W - seaW * 0.9 - 1 : seaW * 0.9, 0, 2 * u, H);
    });
    // 부두 널판 (3개 협로)
    for (var l = 0; l < 3; l++) {
      var lx = B.laneX[l], pw = 54 * u;
      g.fillStyle = 'rgba(52,36,22,.55)'; g.fillRect(lx - pw / 2, B.fieldTop - 10, pw, B.fieldBot - B.fieldTop + 20);
      g.strokeStyle = 'rgba(18,12,8,.55)'; g.lineWidth = 1 * u;
      for (var y = B.fieldTop; y < B.fieldBot; y += 13 * u) { g.beginPath(); g.moveTo(lx - pw / 2, y); g.lineTo(lx + pw / 2, y); g.stroke(); }
      g.beginPath(); g.moveTo(lx - pw / 2, B.fieldTop); g.lineTo(lx - pw / 2, B.fieldBot); g.moveTo(lx + pw / 2, B.fieldTop); g.lineTo(lx + pw / 2, B.fieldBot); g.stroke();
    }
    // 젖은 돌 바닥 결
    for (var i = 0; i < 40; i++) {
      var bx = r() * W, by = B.fieldTop + r() * (B.fieldBot - B.fieldTop), rr = (6 + r() * 14) * u;
      g.fillStyle = 'rgba(10,20,22,' + (0.08 + r() * 0.1).toFixed(2) + ')';
      g.beginPath(); g.ellipse(bx, by, rr, rr * 0.45, 0, 0, 6.283); g.fill();
    }
    B.waterBands = { seaW: seaW };
  }

  function drawSnowGround(g, r) {
    var W = B.W, H = B.H, u = B.u;
    var sg = g.createLinearGradient(0, B.fieldTop, 0, B.fieldBot);
    sg.addColorStop(0, 'rgba(226,240,250,.75)'); sg.addColorStop(0.5, 'rgba(200,220,236,.5)'); sg.addColorStop(1, 'rgba(168,192,212,.6)');
    g.fillStyle = sg; g.fillRect(0, 0, W, H);
    // 눈더미 그늘
    for (var i = 0; i < 22; i++) {
      var x = r() * W, y = B.fieldTop + r() * (B.fieldBot - B.fieldTop), w = (40 + r() * 110) * u;
      g.fillStyle = 'rgba(96,124,150,' + (0.08 + r() * 0.12).toFixed(2) + ')';
      g.beginPath(); g.ellipse(x, y, w, w * 0.22, -0.12, 0, 6.283); g.fill();
      g.fillStyle = 'rgba(255,255,255,.22)';
      g.beginPath(); g.ellipse(x - w * 0.1, y - w * 0.07, w * 0.7, w * 0.12, -0.12, 0, 6.283); g.fill();
    }
    // 발자국 길
    for (var l = 0; l < 3; l++) {
      var lx = B.laneX[l];
      for (var y2 = B.fieldTop + 20; y2 < B.fieldBot - 20; y2 += 16 * u) {
        g.fillStyle = 'rgba(90,116,142,.35)';
        g.beginPath(); g.ellipse(lx + ((y2 / (16 * u)) % 2 ? 5 : -5) * u, y2, 3.2 * u, 1.9 * u, 0.3, 0, 6.283); g.fill();
      }
    }
    // 얼어붙은 소나무 실루엣 (가장자리)
    function pine(x, y, s) {
      g.fillStyle = 'rgba(30,48,64,.72)';
      g.beginPath(); g.moveTo(x, y - 52 * s); g.lineTo(x + 16 * s, y); g.lineTo(x - 16 * s, y); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(x, y - 70 * s); g.lineTo(x + 11 * s, y - 26 * s); g.lineTo(x - 11 * s, y - 26 * s); g.closePath(); g.fill();
      g.fillStyle = 'rgba(240,248,255,.55)';
      g.beginPath(); g.moveTo(x, y - 70 * s); g.lineTo(x + 6 * s, y - 46 * s); g.lineTo(x - 6 * s, y - 46 * s); g.closePath(); g.fill();
    }
    pine(W * 0.05, B.holdY, 0.9 * u); pine(W * 0.95, B.frontY + 30 * u, 1.0 * u); pine(W * 0.9, B.holdY + 20 * u, 0.7 * u); pine(W * 0.08, B.frontY - 20 * u, 0.72 * u);
  }

  function drawDesertGround(g, r) {
    var W = B.W, H = B.H, u = B.u;
    // 모래 물결
    for (var i = 0; i < 46; i++) {
      var y = r() * H, x = r() * W, w = (30 + r() * 90) * u;
      g.strokeStyle = r() < 0.5 ? 'rgba(70,44,18,.16)' : 'rgba(255,230,180,.18)';
      g.lineWidth = (1 + r() * 1.6) * u;
      g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + w * 0.3, y - 6 * u, x + w * 0.6, y + 6 * u, x + w, y); g.stroke();
    }
    // 오아시스 (왼쪽 아래)
    var ox = W * 0.13, oy = B.holdY + 30 * u, orad = 34 * u;
    var og = g.createRadialGradient(ox, oy, 2, ox, oy, orad * 1.4);
    og.addColorStop(0, '#2a8e8c'); og.addColorStop(0.7, '#1d6a70'); og.addColorStop(1, 'rgba(24,70,62,0)');
    g.fillStyle = og; g.beginPath(); g.ellipse(ox, oy, orad * 1.5, orad * 0.9, 0, 0, 6.283); g.fill();
    g.strokeStyle = 'rgba(160,230,210,.5)'; g.lineWidth = 1.2 * u; g.beginPath(); g.ellipse(ox, oy, orad * 1.1, orad * 0.62, 0, 0, 6.283); g.stroke();
    // 바위·선인장
    for (var b = 0; b < 10; b++) {
      var bx = r() * W, by = B.fieldTop + r() * (B.fieldBot - B.fieldTop);
      if (Math.abs(bx - W / 2) < 60 * u && by > B.gateY - 90 * u) continue;
      g.fillStyle = 'rgba(96,66,34,.75)'; g.beginPath(); g.ellipse(bx, by, 7 * u, 4 * u, r(), 0, 6.283); g.fill();
    }
    // 대상(隊商) 길
    for (var l = 0; l < 3; l++) {
      var lx = B.laneX[l];
      g.fillStyle = 'rgba(214,180,124,.22)'; g.fillRect(lx - 30 * u, B.fieldTop, 60 * u, B.fieldBot - B.fieldTop);
    }
  }

  function drawPlainsGround(g, r) {
    var W = B.W, H = B.H, u = B.u;
    // 밭이랑
    for (var i = 0; i < 60; i++) {
      var x = r() * W, y = B.fieldTop + r() * (B.fieldBot - B.fieldTop);
      g.strokeStyle = 'rgba(24,36,14,.18)'; g.lineWidth = 1 * u;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (30 + r() * 60) * u, y - 4 * u); g.stroke();
    }
    // 흙길
    for (var l = 0; l < 3; l++) {
      var lx = B.laneX[l];
      var lg = g.createLinearGradient(lx - 34 * u, 0, lx + 34 * u, 0);
      lg.addColorStop(0, 'rgba(126,98,58,0)'); lg.addColorStop(0.5, 'rgba(126,98,58,.42)'); lg.addColorStop(1, 'rgba(126,98,58,0)');
      g.fillStyle = lg; g.fillRect(lx - 34 * u, B.fieldTop, 68 * u, B.fieldBot - B.fieldTop);
    }
    // 풀숲
    for (var b = 0; b < 70; b++) {
      var bx = r() * W, by = B.fieldTop + r() * (B.fieldBot - B.fieldTop);
      g.strokeStyle = 'rgba(186,208,120,' + (0.18 + r() * 0.2).toFixed(2) + ')'; g.lineWidth = 1.2 * u;
      g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + (r() - 0.5) * 4 * u, by - (3 + r() * 4) * u); g.stroke();
    }
  }

  function drawWall(g, lv) {
    var W = B.W, u = B.u, y = B.frontY - 26 * u, h = (lv >= 2 ? 30 : 20) * u;
    var gap = 46 * u; // 중앙 길목
    var cx = W / 2;
    [[W * 0.06, cx - gap], [cx + gap, W * 0.94]].forEach(function (seg) {
      var x0 = seg[0], x1 = seg[1];
      // 바닥 그림자
      g.fillStyle = 'rgba(0,0,0,.42)'; g.fillRect(x0 + 2 * u, y + h, x1 - x0 - 4 * u, 6 * u);
      // 흑요석 몸체
      var wg = g.createLinearGradient(0, y, 0, y + h);
      wg.addColorStop(0, '#2c2521'); wg.addColorStop(0.45, '#1b1613'); wg.addColorStop(1, '#0d0a09');
      g.fillStyle = wg; g.fillRect(x0, y, x1 - x0, h);
      // 돌 블록 이음줄
      var rowsW = lv >= 2 ? 3 : 2, bh = h / rowsW, step = 16 * u;
      g.strokeStyle = 'rgba(126,114,100,.22)'; g.lineWidth = 1 * u;
      for (var row = 1; row < rowsW; row++) { g.beginPath(); g.moveTo(x0, y + bh * row); g.lineTo(x1, y + bh * row); g.stroke(); }
      for (var xb = x0 + step * 0.5, k2 = 0; xb < x1; xb += step, k2++) {
        var yy0 = y + (k2 % 2 ? 0 : bh);
        g.beginPath(); g.moveTo(xb, yy0); g.lineTo(xb, Math.min(y + h, yy0 + bh)); g.stroke();
      }
      // 윗면 놋쇠(2단은 불씨) 빛
      var eg = g.createLinearGradient(0, y, 0, y + 4 * u);
      eg.addColorStop(0, lv >= 2 ? 'rgba(255,150,80,.9)' : 'rgba(230,198,132,.78)'); eg.addColorStop(1, 'rgba(230,198,132,0)');
      g.fillStyle = eg; g.fillRect(x0, y, x1 - x0, 4 * u);
      // 성가퀴
      for (var x = x0 + step * 0.3; x < x1 - step * 0.5; x += step) {
        g.fillStyle = '#120e0c'; g.fillRect(x, y - 5 * u, step * 0.5, 5 * u);
        g.fillStyle = lv >= 2 ? 'rgba(255,150,80,.45)' : 'rgba(230,198,132,.32)'; g.fillRect(x, y - 5 * u, step * 0.5, 1.2 * u);
      }
    });
    // 성문 기둥 + 횃불
    g.fillStyle = '#221a15'; g.fillRect(cx - gap - 6 * u, y - 6 * u, 8 * u, h + 8 * u); g.fillRect(cx + gap - 2 * u, y - 6 * u, 8 * u, h + 8 * u);
    var fg = g.createRadialGradient(cx - gap - 2 * u, y - 8 * u, 0, cx - gap - 2 * u, y - 8 * u, 8 * u);
    fg.addColorStop(0, 'rgba(255,190,110,.95)'); fg.addColorStop(1, 'rgba(255,140,60,0)');
    g.fillStyle = fg; g.beginPath(); g.arc(cx - gap - 2 * u, y - 8 * u, 8 * u, 0, 6.283); g.fill();
    g.beginPath(); g.arc(cx + gap + 2 * u, y - 8 * u, 8 * u, 0, 6.283); g.fill();
  }

  function drawEnemyCamp(g) {
    var W = B.W, u = B.u, y = B.fieldTop;
    g.fillStyle = 'rgba(8,6,5,.78)'; g.fillRect(0, 0, W, y + 14 * u);
    g.fillStyle = 'rgba(220,170,90,.35)'; g.fillRect(0, y + 14 * u, W, 1 * u);
    // 천막 실루엣
    var n = 7;
    for (var i = 0; i < n; i++) {
      var x = W * (0.1 + i * 0.133);
      g.fillStyle = 'rgba(12,9,7,.85)';
      g.beginPath(); g.moveTo(x, y + 14 * u); g.lineTo(x + 15 * u, y - 4 * u); g.lineTo(x + 30 * u, y + 14 * u); g.closePath(); g.fill();
    }
    g.fillStyle = 'rgba(196,65,43,.8)';
    for (var k = 0; k < 4; k++) { var bx = W * (0.16 + k * 0.22); g.fillRect(bx, y - 16 * u, 2 * u, 18 * u); g.beginPath(); g.moveTo(bx + 2 * u, y - 16 * u); g.lineTo(bx + 12 * u, y - 12 * u); g.lineTo(bx + 2 * u, y - 8 * u); g.closePath(); g.fill(); }
  }

  function drawGateStatic(g) {
    var W = B.W, u = B.u, cx = B.gateX, by = B.gateY, w = B.gateW;
    // 성문 앞 길
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(cx, by - 8 * u, w * 0.8, 20 * u, 0, 0, 6.283); g.fill();
  }

  /* ───────── 환경 입자 ───────── */
  function buildAmbient() {
    B.parts = [];
    var t = B.setup.terrain;
    var n = B.reduced ? 16 : 46;
    for (var i = 0; i < n; i++) B.parts.push(newPart(t, true));
  }
  function newPart(t, initial) {
    var kind = B.theme.particle;
    var p = { kind: kind, x: Math.random() * B.W, y: initial ? rnd(B.fieldTop, B.fieldBot) : 0, ph: Math.random() * 6.28, s: rnd(0.6, 1.8), a: rnd(0.25, 0.8) };
    if (kind === 'ember') { p.x = Math.random() * B.W; p.y = initial ? rnd(B.fieldTop, B.fieldBot) : B.fieldBot + 8; p.vx = rnd(-8, 8); p.vy = rnd(-42, -16); }
    else if (kind === 'snow') { p.x = Math.random() * B.W; p.y = initial ? rnd(0, B.H) : -6; p.vx = rnd(-16, -4); p.vy = rnd(18, 42); }
    else if (kind === 'sand') { p.x = initial ? Math.random() * B.W : -10; p.y = rnd(B.fieldTop, B.fieldBot); p.vx = rnd(40, 110); p.vy = rnd(-6, 6); }
    else if (kind === 'leaf') { p.x = Math.random() * B.W; p.y = initial ? rnd(B.fieldTop, B.fieldBot) : -6; p.vx = rnd(-20, 6); p.vy = rnd(12, 30); }
    else { p.x = Math.random() * B.W; p.y = initial ? rnd(B.fieldTop, B.fieldBot) : B.fieldBot + 8; p.vx = rnd(-14, -3); p.vy = rnd(-18, -5); }
    return p;
  }
  function stepAmbient(dt) {
    var kind = B.theme.particle;
    for (var i = 0; i < B.parts.length; i++) {
      var p = B.parts[i];
      var windx = B.gustT > 0 ? 260 : 0;
      p.x += (p.vx + (kind === 'sand' ? 0 : 0) + windx * (kind === 'snow' || kind === 'leaf' || kind === 'ash' || kind === 'ember' ? 1.6 : 0.2)) * dt;
      p.y += (p.vy + Math.sin(B.time * 1.7 + p.ph) * 8) * dt;
      if (p.x > B.W + 20 || p.x < -20 || p.y > B.H + 20 || p.y < -20) B.parts[i] = newPart(B.setup.terrain, false);
    }
  }

  /* ───────── 입력 ───────── */
  function bindInput() {
    var cv = $('battleCanvas');
    function toLocal(ev) {
      var r = cv.getBoundingClientRect();
      return { x: ev.clientX - r.left, y: ev.clientY - r.top };
    }
    cv.addEventListener('pointermove', function (ev) {
      if (B.aim !== 'meteor') return;
      var p = toLocal(ev); B.hoverX = p.x; B.hoverY = p.y;
    });
    cv.addEventListener('pointerdown', function (ev) {
      ev.preventDefault();
      if (!B.active || B.ended || B.paused) return;
      var p = toLocal(ev);
      if (B.aim === 'meteor') { castMeteor(p.x, p.y); return; }
      // 부대 직접 클릭
      var hit = pickSquad(p.x, p.y);
      if (hit && hit.side === 'player') { selectSquad(hit.id, true); return; }
      if (B.selected) {
        var sq = squadById(B.selected);
        if (sq && !sq.dead) {
          commandSquad(sq, p.x, p.y);
          AU.sfx('tap');
          return;
        }
      }
      // 부대가 선택돼 있지 않으면 아군 부대가 가까울 때 선택
      if (hit && hit.side === 'player') selectSquad(hit.id, true);
    }, { passive: false });

    $('btSpeed').addEventListener('click', function () {
      B.speed = B.speed === 1 ? 2 : 1; AU.sfx('tap'); updateHud(true);
    });
    $('btPause').addEventListener('click', function () {
      if (B.ended) return; B.paused = !B.paused;
      var b = $('btPause'); b.classList.toggle('is-on', B.paused);
      b.innerHTML = IC.ui(B.paused ? 'play' : 'pause');
      AU.sfx('tap');
      if (!B.paused) B.lastT = 0;
    });
    $('btRetreat').addEventListener('click', function () {
      if (B.ended) return;
      if (B.retryArm > 0) { finishBattle(false, true); return; }
      B.retryArm = 2.6;
      $('btRetreatTxt').textContent = '한 번 더 누르면 물러난다';
      $('btRetreat').classList.add('is-armed');
      AU.sfx('tap');
    });
    $('btResult').addEventListener('click', function (ev) {
      if (ev.target.closest('#btDone')) finishDone();
    });
    function onResize() {
      if (!B.active) return;
      layout(); buildGround(); buildAmbient();
      B.squads.forEach(function (sq) {
        if (sq.side === 'player') {
          sq.x = clamp(sq.x, 8, B.W - 8); sq.y = clamp(sq.y, B.fieldTop + 10, B.gateY - 40 * B.u);
          if (sq.assigned) { sq.tx = B.laneX[sq.lane]; sq.ty = sq.post === 'front' ? B.frontY : B.holdY; }
          else { sq.tx = sq.x; sq.ty = sq.y; }
        } else { sq.x = B.laneX[sq.lane] + sq.ox; sq.ty = B.gateY - 20 * B.u; }
      });
      updateHud(true);
    }
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', function () { setTimeout(onResize, 220); });
  }

  function pickSquad(x, y) {
    var best = null, bd = 46 * B.u;
    for (var i = 0; i < B.squads.length; i++) {
      var sq = B.squads[i]; if (sq.dead) continue;
      var d = dist(x, y, sq.x, sq.y);
      if (d < bd) { bd = d; best = sq; }
    }
    return best;
  }

  function squadById(id) { for (var i = 0; i < B.squads.length; i++) if (B.squads[i].id === id) return B.squads[i]; return null; }

  function selectSquad(id, sound) {
    var sq = squadById(id); if (!sq || sq.dead || sq.side !== 'player') return;
    B.selected = id; B.aim = null;
    if (sound) AU.sfx('token');
    updateHud(true);
  }

  function commandSquad(sq, x, y) {
    var lane = nearestLane(x);
    var midY = (B.frontY + B.holdY) / 2;
    var post = y < midY ? 'front' : 'hold';
    sq.lane = lane; sq.post = post;
    sq.tx = B.laneX[lane]; sq.ty = post === 'front' ? B.frontY : B.holdY;
    sq.assigned = true; sq.orderFx = 0.55; sq.idleT = 0;
  }

  /* ───────── 지휘관 전술 ───────── */
  function pressSkill(id) {
    if (!B.active || B.ended || B.paused) return;
    if (B.skills[id].left > 0) { AU.sfx('tap'); return; }
    if (id === 'gust') { castGust(); }
    else if (id === 'volley') { castVolley(); }
    else if (id === 'meteor') {
      B.aim = B.aim === 'meteor' ? null : 'meteor';
      AU.sfx('tap');
    }
    updateHud(true);
  }

  function castGust() {
    B.skills.gust.left = SKILL.gust.cd;
    B.gustT = 2.2; B.enemySlowT = 5.0; B.enemyMissT = 5.0;
    AU.sfx('gust');
    for (var i = 0; i < 22; i++) {
      B.sparks.push({ kind: 'wind', x: -40 - Math.random() * B.W * 0.5, y: rnd(B.fieldTop, B.fieldBot), vx: rnd(420, 760), vy: rnd(-30, 30), life: 0, max: rnd(0.9, 1.5), len: rnd(40, 130) });
    }
    showNote('재바람이 분다', '#ffe2a0', 1.6);
  }

  function castVolley() {
    B.skills.volley.left = SKILL.volley.cd;
    // 가장 빽빽한 적 무리 찾기
    var best = null, bs = -1;
    for (var i = 0; i < B.squads.length; i++) {
      var sq = B.squads[i]; if (sq.side !== 'enemy' || sq.dead) continue;
      var s = 0;
      for (var j = 0; j < B.squads.length; j++) {
        var o = B.squads[j]; if (o.side !== 'enemy' || o.dead) continue;
        if (dist(sq.x, sq.y, o.x, o.y) < 110 * B.u) s += powerEff(o);
      }
      if (s > bs) { bs = s; best = sq; }
    }
    var cx = best ? best.x : B.W / 2, cy = best ? best.y : B.frontY;
    B.volleys.push({ x: cx, y: cy, t: 0, waves: 6, interval: 0.24, done: 0 });
    AU.sfx('volley');
  }

  function castMeteor(x, y) {
    B.aim = null;
    B.skills.meteor.left = SKILL.meteor.cd;
    B.meteors.push({ x: clamp(x, 20, B.W - 20), y: clamp(y, B.fieldTop + 10, B.gateY - 30), t: 0, delay: 0.74, fallen: false });
    updateHud(true);
  }

  function meteorImpact(m) {
    var R = 118 * B.u;
    B.shake = 18 * B.u; B.flashT = 0.22;
    AU.sfx('meteor');
    B.rings.push({ x: m.x, y: m.y, r: 8, max: R * 1.25, life: 0, dur: 0.55, color: '255,150,60' });
    for (var i = 0; i < 34; i++) {
      var a = Math.random() * 6.283, sp = rnd(60, 320) * B.u;
      B.sparks.push({ kind: 'ember', x: m.x, y: m.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, life: 0, max: rnd(0.4, 1.0), rad: rnd(1.4, 3.4) * B.u });
    }
    B.scorch.push({ x: m.x, y: m.y, r: R * 0.62, rot: Math.random() * 3 });
    B.squads.forEach(function (sq) {
      if (sq.side !== 'enemy' || sq.dead) return;
      if (dist(sq.x, sq.y, m.x, m.y) <= R) {
        var dmg = sq.maxHp * 0.42 + 14 * sq.hpMul;
        damageSquad(sq, dmg, 'meteor');
      }
    });
  }

  function applyVolleyWave(v) {
    var R = 98 * B.u;
    for (var i = 0; i < 14; i++) {
      var ang = Math.random() * 6.283, rr = Math.sqrt(Math.random()) * R;
      var tx = v.x + Math.cos(ang) * rr, ty = v.y + Math.sin(ang) * rr * 0.8;
      B.arrows.push({ x: tx + rnd(-30, 30), y: Math.max(B.fieldTop - 60, ty - 240 * B.u), sx: tx + rnd(-30, 30), sy: Math.max(B.fieldTop - 60, ty - 240 * B.u), tx: tx, ty: ty, t: 0, dur: 0.26, side: 'player', dmg: 0, volley: true });
    }
    B.squads.forEach(function (sq) {
      if (sq.side !== 'enemy' || sq.dead) return;
      if (dist(sq.x, sq.y, v.x, v.y) <= R) damageSquad(sq, sq.maxHp * 0.062, 'arrow');
    });
    sfxThrottle('twang', 90);
  }

  /* ───────── 피해 ───────── */
  function damageSquad(sq, dmg, kind) {
    if (sq.dead) return;
    var f = 1;
    if (kind === 'arrow' || kind === 'volley') f = 1 - (sq.arrowRes || 0);
    if (kind === 'melee') f = 1 - (sq.armor || 0);
    dmg = Math.max(0, dmg * f);
    sq.hp -= dmg; sq.flash = 0.14;
    if (dmg > 0.5) addSpark(sq.x + rnd(-8, 8), sq.y + rnd(-8, 8), kind === 'meteor' ? '255,140,60' : (sq.side === 'enemy' ? '255,190,120' : '255,120,90'));
    if (sq.hp <= 0) {
      sq.hp = 0; sq.dead = true;
      onSquadDead(sq);
    }
  }

  function onSquadDead(sq) {
    for (var i = 0; i < 9; i++) {
      var a = Math.random() * 6.283;
      B.sparks.push({ kind: 'ember', x: sq.x, y: sq.y, vx: Math.cos(a) * rnd(20, 90), vy: Math.sin(a) * rnd(20, 90) - 20, life: 0, max: rnd(0.3, 0.6), rad: rnd(1, 2.4) * B.u });
    }
    if (B.selected === sq.id) B.selected = null;
    if (sq.side === 'enemy') { B.shake = Math.max(B.shake, 4 * B.u); }
    updateHud(true);
  }

  function addSpark(x, y, rgb) {
    if (B.sparks.length > 220) return;
    B.sparks.push({ kind: 'spark', x: x, y: y, vx: rnd(-40, 40), vy: rnd(-80, -10), life: 0, max: 0.28, rgb: rgb || '255,210,140', rad: rnd(1, 2.2) * B.u });
  }
  function showFloat(text, x, y, color, dur) {
    B.texts.push({ text: text, x: x, y: y, life: 0, max: dur || 1.1, color: color || '#ffe2a0' });
  }

  /* ───────── 시뮬레이션 ───────── */
  function spawnWave(idx) {
    if (idx >= B.waves.length) return;
    var defs = makeWaveSquads(B.waves[idx], idx);
    var base = B.squads.length;
    defs.forEach(function (d, i) {
      var sq = createSquad(d, 'enemy', base + i, defs.length);
      placeNewSquad(sq, i, defs.length);
      sq.wave = idx;
      if (idx === 0 && B.waveTotal === 1) sq.part = i;
      B.squads.push(sq);
    });
    B.waveIdx = idx;
    if (B.waves.length > 1) {
      showNote(idx === 0 ? '적 제1진이 밀려온다' : idx === 1 ? '적 제2진이 밀려온다' : '적 마지막 진이 밀려온다', '#ffb07a', 1.5);
      AU.sfx('horn');
    }
    updateHud(true);
  }

  function step(dt) {
    B.time += dt;
    if (B.retryArm > 0) {
      B.retryArm -= dt;
      if (B.retryArm <= 0) { $('btRetreatTxt').textContent = '철수'; $('btRetreat').classList.remove('is-armed'); B.retryArm = 0; }
    }
    // 전술 쿨다운
    ['gust', 'meteor', 'volley'].forEach(function (id) { if (B.skills[id].left > 0) B.skills[id].left = Math.max(0, B.skills[id].left - dt); });
    if (B.gustT > 0) B.gustT = Math.max(0, B.gustT - dt);
    if (B.enemySlowT > 0) B.enemySlowT = Math.max(0, B.enemySlowT - dt);
    if (B.enemyMissT > 0) B.enemyMissT = Math.max(0, B.enemyMissT - dt);
    if (B.shake > 0) B.shake = Math.max(0, B.shake - dt * 46 * B.u);
    if (B.flashT > 0) B.flashT = Math.max(0, B.flashT - dt);
    if (B.bannerT > 0) { B.bannerT -= dt; if (B.bannerT <= 0) { var bn = $('btBanner'); if (bn) bn.classList.remove('show'); } }
    if (B.noteT > 0) { B.noteT -= dt; if (B.noteT <= 0) { var nt = $('btNote'); if (nt) nt.classList.remove('show'); } }
    if (B.hintT > 0) B.hintT = Math.max(0, B.hintT - dt);

    // 파도 소환
    if (B.waveIdx < B.waves.length - 1) {
      B.waveDelay -= dt;
      var aliveEnemy = 0;
      for (var i = 0; i < B.squads.length; i++) if (B.squads[i].side === 'enemy' && !B.squads[i].dead) aliveEnemy++;
      if (B.waveIdx < 0) { if (B.waveDelay <= 0) { spawnWave(0); B.waveDelay = 1.1; } }
      else if (aliveEnemy === 0) {
        if (B.waveDelay <= 0) { spawnWave(B.waveIdx + 1); B.waveDelay = 1.1; }
      }
    }

    // 낙석
    for (var m = B.meteors.length - 1; m >= 0; m--) {
      var mt = B.meteors[m]; mt.t += dt;
      if (!mt.fallen && mt.t >= mt.delay) { mt.fallen = true; meteorImpact(mt); }
      if (mt.t > mt.delay + 0.5) B.meteors.splice(m, 1);
    }
    // 일제 사격
    for (var v = B.volleys.length - 1; v >= 0; v--) {
      var vo = B.volleys[v]; vo.t += dt;
      while (vo.done < vo.waves && vo.t >= vo.done * vo.interval) { applyVolleyWave(vo); vo.done++; }
      if (vo.done >= vo.waves) B.volleys.splice(v, 1);
    }

    var slowMul = B.enemySlowT > 0 ? 0.5 : 1;

    // 부대 갱신
    for (var s = 0; s < B.squads.length; s++) {
      var sq = B.squads[s]; if (sq.dead) continue;
      if (sq.flash > 0) sq.flash = Math.max(0, sq.flash - dt);
      if (sq.orderFx > 0) sq.orderFx = Math.max(0, sq.orderFx - dt);
      if (sq.lunge > 0) sq.lunge = Math.max(0, sq.lunge - dt);
      var U = UNIT[sq.type];
      var isPlayer = sq.side === 'player';
      var maxSpeed = sq.speed * (isPlayer ? 1 : slowMul) * B.u;
      var dps = U.dps * powerEff(sq) * sq.dmgMul;

      if (isPlayer) {
        // 가장 가까운 적 찾기
        var near = null, nd = 1e9, anyEnemy = null, anyD = 1e9;
        for (var e = 0; e < B.squads.length; e++) {
          var en = B.squads[e]; if (en.side !== 'enemy' || en.dead) continue;
          var d = dist(sq.x, sq.y, en.x, en.y);
          if (d < anyD) { anyD = d; anyEnemy = en; }
          // 아군이 명령받은 자리 주변의 적을 우선
          var homeD = sq.assigned ? dist(en.x, en.y, sq.tx, sq.ty) : 0;
          var score = d + homeD * 0.55;
          if (d < (U.ranged ? U.range * B.u + 24 : 190 * B.u) && score < nd) { nd = score; near = en; }
        }
        if (U.ranged) {
          // 궁수: 자리 사수, 사거리 안의 적을 쏜다. 오래 적이 없으면 스스로 다가간다.
          if (sq.assigned) {
            if (dist(sq.x, sq.y, sq.tx, sq.ty) > 4) moveToward(sq, sq.tx, sq.ty, maxSpeed, dt);
          }
          sq.atkCd -= dt;
          if (near && sq.atkCd <= 0 && dist(sq.x, sq.y, near.x, near.y) <= U.range * B.u) {
            shootArrow(sq, near);
            sq.atkCd = U.interval; sq.idleT = 0;
          } else if (!near && anyEnemy) {
            sq.idleT += dt;
            if (sq.idleT > 2.6) moveToward(sq, anyEnemy.x, anyEnemy.y, maxSpeed * 0.85, dt);
          } else { sq.idleT = 0; }
        } else {
          // 근접: 사거리 안의 적과 교전, 아니면 지정 자리로. 오래 적이 없으면 스스로 추격한다.
          if (near && nd < 170 * B.u) {
            sq.idleT = 0; sq.target = near;
            var dd = dist(sq.x, sq.y, near.x, near.y);
            var reach = U.range * B.u + 8 * B.u;
            if (dd > reach) moveToward(sq, near.x, near.y, maxSpeed, dt);
            else {
              // 교전
              damageSquad(near, dps * dt, 'melee');
              if (sq.lunge <= 0) { sq.lunge = 0.5; if (Math.random() < 0.5) sfxThrottle('spearHit', 150); }
            }
          } else if (sq.assigned && dist(sq.x, sq.y, sq.tx, sq.ty) > 5) {
            moveToward(sq, sq.tx, sq.ty, maxSpeed, dt);
          } else {
            sq.idleT += dt;
            var wait = sq.assigned ? 2.2 : 1.4;
            if (anyEnemy && sq.idleT > wait) moveToward(sq, anyEnemy.x, anyEnemy.y, maxSpeed, dt);
          }
        }
      } else {
        // 적: 협로를 따라 성문으로 진군. 가까운 아군 부대가 있으면 교전.
        var gx = clamp(sq.x, B.gateX - B.gateW * 0.3, B.gateX + B.gateW * 0.3), gy = B.gateY - 20 * B.u;
        if (U.ranged) {
          var pn = null, pd = 1e9;
          for (var p2 = 0; p2 < B.squads.length; p2++) {
            var pl = B.squads[p2]; if (pl.side !== 'player' || pl.dead) continue;
            var dp = dist(sq.x, sq.y, pl.x, pl.y);
            if (dp < pd) { pd = dp; pn = pl; }
          }
          var gateDist = dist(sq.x, sq.y, gx, gy);
          sq.atkCd -= dt;
          if (pn && pd <= U.range * B.u) {
            if (sq.atkCd <= 0) { shootArrow(sq, pn); sq.atkCd = U.interval; }
          } else if (gateDist <= 285 * B.u) {
            if (sq.atkCd <= 0) { shootGate(sq, 0.45); sq.atkCd = U.interval; }
          } else {
            moveToward(sq, gx, gy, maxSpeed, dt);
          }
        } else {
          var pn2 = null, pd2 = 1e9;
          for (var p3 = 0; p3 < B.squads.length; p3++) {
            var pl2 = B.squads[p3]; if (pl2.side !== 'player' || pl2.dead) continue;
            var dp2 = dist(sq.x, sq.y, pl2.x, pl2.y);
            if (dp2 < pd2) { pd2 = dp2; pn2 = pl2; }
          }
          if (pn2 && pd2 < 110 * B.u) {
            var reach2 = U.range * B.u + 8 * B.u;
            if (pd2 > reach2) moveToward(sq, pn2.x, pn2.y, maxSpeed, dt);
            else {
              damageSquad(pn2, dps * dt, 'melee');
              if (sq.lunge <= 0) { sq.lunge = 0.5; if (Math.random() < 0.4) sfxThrottle('spearHit', 170); }
              if (pn2.hp <= 0 && pn2.dead) pn2 = null;
            }
          } else {
            var gd = dist(sq.x, sq.y, gx, gy);
            if (gd > 34 * B.u) moveToward(sq, gx, gy, maxSpeed, dt);
            else {
              // 성문 공격
              B.gate.hp -= dps * 0.95 * dt;
              B.gate.flash = 0.15;
              if (Math.random() < dt * 2.2) { AU.sfx('gateHit'); B.shake = Math.max(B.shake, 3.5 * B.u); addSpark(gx + rnd(-30, 30) * B.u, gy + rnd(-12, 6) * B.u, '255,180,110'); }
            }
          }
        }
      }
    }

    // 화살
    for (var a = B.arrows.length - 1; a >= 0; a--) {
      var ar = B.arrows[a]; ar.t += dt;
      if (ar.t >= ar.dur) {
        if (ar.gate) {
          if (ar.gateDmg > 0) {
            B.gate.hp -= ar.gateDmg; B.gate.flash = 0.12;
            addSpark(ar.tx, ar.ty, '255,190,120'); sfxThrottle('spearHit', 240);
          } else addSpark(ar.tx, ar.ty, '210,200,180');
        } else if (!ar.volley) {
          var tg = ar.target;
          if (ar.miss) { addSpark(ar.tx + rnd(-10, 10), ar.ty + rnd(-8, 8), '210,200,180'); }
          else if (tg && !tg.dead) {
            damageSquad(tg, ar.dmg, 'arrow');
            sfxThrottle('spearHit', 220);
          }
        }
        B.arrows.splice(a, 1);
      }
    }

    // 게이트 파괴 확인
    if (B.gate.flash > 0) B.gate.flash = Math.max(0, B.gate.flash - dt);
    if (B.gate.hp <= 0 && !B.ended) { B.gate.hp = 0; finishBattle(false, false); return; }

    // 승리 확인: 모든 파도 소환 완료 & 적 전멸
    if (B.waveIdx >= B.waves.length - 1) {
      var anyEnemy = false;
      for (var q = 0; q < B.squads.length; q++) if (B.squads[q].side === 'enemy' && !B.squads[q].dead) { anyEnemy = true; break; }
      if (!anyEnemy && B.time > 0.6) { finishBattle(true, false); return; }
    }
    if (B.squads.every(function (x) { return x.side !== 'player' || x.dead; }) && !B.ended) {
      // 아군 전멸 → 성문만 남음. 잠시 뒤 적이 성문을 부순다. (바로 패배 처리하지 않고 진행)
    }

    // 이펙트 갱신
    for (var k = B.sparks.length - 1; k >= 0; k--) {
      var sp = B.sparks[k]; sp.life += dt;
      if (sp.life > sp.max) { B.sparks.splice(k, 1); continue; }
      sp.x += (sp.vx || 0) * dt; sp.y += (sp.vy || 0) * dt;
      if (sp.kind === 'ember') sp.vy += 90 * dt;
    }
    for (var r2 = B.rings.length - 1; r2 >= 0; r2--) { var rg = B.rings[r2]; rg.life += dt; if (rg.life >= rg.dur) B.rings.splice(r2, 1); }
    for (var tx2 = B.texts.length - 1; tx2 >= 0; tx2--) { var tf = B.texts[tx2]; tf.life += dt; tf.y -= 18 * dt; if (tf.life >= tf.max) B.texts.splice(tx2, 1); }
    stepAmbient(dt);
  }

  function moveToward(sq, tx, ty, speed, dt) {
    var dx = tx - sq.x, dy = ty - sq.y, d = Math.hypot(dx, dy);
    if (d < 1.5) return;
    var stepLen = Math.min(d, speed * dt);
    sq.x += dx / d * stepLen; sq.y += dy / d * stepLen;
    sq.moveT += dt;
    sq.x = clamp(sq.x, 8, B.W - 8);
    sq.y = clamp(sq.y, B.fieldTop + 2, B.gateY - 8);
  }

  function shootArrow(sq, target) {
    var miss = false;
    var dmg = UNIT[sq.type].shot * powerEff(sq) * sq.dmgMul;
    if (sq.side === 'enemy' && B.enemyMissT > 0) {
      dmg *= 0.5;
      if (Math.random() < 0.45) miss = true;
    }
    var tx = target.x + rnd(-8, 8) * B.u, ty = target.y + rnd(-8, 8) * B.u;
    if (miss) { tx += rnd(-40, 40) * B.u; ty += rnd(-30, 30) * B.u; }
    var d = dist(sq.x, sq.y, tx, ty);
    B.arrows.push({ x: sq.x, y: sq.y - 8 * B.u, sx: sq.x, sy: sq.y - 8 * B.u, tx: tx, ty: ty, t: 0, dur: Math.max(0.18, d / 560), side: sq.side, dmg: dmg, target: target, miss: miss });
    sfxThrottle('twang', 120);
  }
  function shootGate(sq, factor) {
    var miss = false;
    var dmg = UNIT[sq.type].shot * powerEff(sq) * sq.dmgMul * factor;
    if (B.enemyMissT > 0) { dmg *= 0.5; if (Math.random() < 0.45) miss = true; }
    var tx = B.gateX + rnd(-B.gateW * 0.3, B.gateW * 0.3), ty = B.gateY - 16 * B.u;
    if (miss) { tx += rnd(-40, 40) * B.u; }
    var d = dist(sq.x, sq.y, tx, ty);
    B.arrows.push({ x: sq.x, y: sq.y - 8 * B.u, sx: sq.x, sy: sq.y - 8 * B.u, tx: tx, ty: ty, t: 0, dur: Math.max(0.18, d / 560), side: 'enemy', dmg: 0, gateDmg: miss ? 0 : dmg, gate: true, miss: miss });
    sfxThrottle('twang', 140);
  }

  /* ───────── 프레임 ───────── */
  function loop(now) {
    if (!B.active) return;
    if (!B.lastT) B.lastT = now;
    var raw = Math.min(0.05, (now - B.lastT) / 1000); B.lastT = now;
    if (!B.paused && !B.ended) {
      var total = raw * B.speed;
      var guard = 0;
      while (total > 0.0001 && guard < 4) { var st = Math.min(0.03, total); step(st); total -= st; guard++; if (B.ended) break; }
    }
    render();
    updateHud(false);
    B.raf = requestAnimationFrame(loop);
  }

  /* ───────── 그리기 ───────── */
  function render() {
    var ctx = B.ctx; if (!ctx) return;
    var W = B.W, H = B.H, u = B.u, t = B.time;
    ctx.setTransform(B.dpr, 0, 0, B.dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    var shx = 0, shy = 0;
    if (B.shake > 0.1) { shx = rnd(-1, 1) * B.shake; shy = rnd(-1, 1) * B.shake; }
    ctx.save();
    ctx.translate(shx, shy);
    // 지형
    if (B.ground) ctx.drawImage(B.ground, 0, 0, W, H);
    drawDynamicGround(ctx);
    // 길목 표식
    drawPosts(ctx);
    // 그림자·부대
    var sortable = B.squads.filter(function (s) { return !s.dead; }).sort(function (a, b) { return a.y - b.y; });
    // 성문은 부대보다 뒤에 그린다
    drawGateDynamic(ctx);
    // 부대 그림자 먼저 — 부대 대형 크기에 맞춘 부드러운 접지 그림자
    for (var s = 0; s < sortable.length; s++) {
      var sqi = sortable[s];
      var cols_i = Math.min(5, Math.max(2, Math.ceil(Math.sqrt(sqi.n0 * 1.35))));
      var rows_i = Math.ceil(sqi.n0 / cols_i);
      var shRx = ((cols_i - 1) * 7.8 * 0.5 + 6.5) * u, shRy = ((rows_i - 1) * 7.8 * 0.82 * 0.5 + 6) * u;
      ctx.save();
      ctx.translate(sqi.x, sqi.y + 6 * u); ctx.scale(1, shRy / shRx);
      var sg = ctx.createRadialGradient(0, 0, shRx * 0.2, 0, 0, shRx);
      sg.addColorStop(0, 'rgba(0,0,0,.52)'); sg.addColorStop(0.66, 'rgba(0,0,0,.26)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(0, 0, shRx, 0, 6.283); ctx.fill();
      ctx.restore();
    }
    // 화살
    drawArrows(ctx);
    // 부대
    for (var s2 = 0; s2 < sortable.length; s2++) drawSquad(ctx, sortable[s2]);
    // 낙석·고리
    drawMeteors(ctx);
    drawRings(ctx);
    // 입자
    drawSparks(ctx);
    drawAmbient(ctx);
    // 바람
    if (B.gustT > 0) drawGust(ctx);
    // 지휘 목표 표시 (조준)
    if (B.aim === 'meteor') drawAim(ctx);
    else if (B.selected && B.hoverX >= 0) { /* no hover on touch */ }
    // 안내 문구
    drawHints(ctx);
    // 플래시
    if (B.flashT > 0) { ctx.fillStyle = 'rgba(255,200,140,' + (B.flashT * 1.6).toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); }
    ctx.restore();
  }

  function drawDynamicGround(ctx) {
    var t = B.time, u = B.u, W = B.W, H = B.H;
    var terrain = B.setup ? B.setup.terrain : 'volcano';
    var fh = B.fieldBot - B.fieldTop;

    if (B.usingBackdrop) {
      if (terrain === 'volcano') {
        // 그림 속 용암 강줄기를 따라 맥동하는 빛
        var spots = [[0.03, 0.72, 0.10], [0.14, 0.30, 0.09], [0.26, 0.36, 0.07], [0.84, 0.34, 0.085], [0.95, 0.24, 0.07], [0.78, 0.68, 0.08], [0.96, 0.80, 0.09], [0.22, 0.78, 0.07]];
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (var i = 0; i < spots.length; i++) {
          var sp = spots[i];
          var a = 0.10 + 0.09 * Math.sin(t * 1.3 + i * 1.7);
          var gx = sp[0] * W, gy = sp[1] * H, rr = sp[2] * Math.max(W, H) * 0.9;
          var gr = ctx.createRadialGradient(gx, gy, 1, gx, gy, rr);
          gr.addColorStop(0, 'rgba(255,130,40,' + a.toFixed(3) + ')'); gr.addColorStop(1, 'rgba(255,80,20,0)');
          ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(gx, gy, rr, 0, 6.283); ctx.fill();
        }
        // 아래쪽 용암 지대의 열기
        var hh = 0.06 + 0.03 * Math.sin(t * 2.1);
        var hg = ctx.createLinearGradient(0, B.fieldBot - 80 * u, 0, B.fieldBot);
        hg.addColorStop(0, 'rgba(255,120,40,0)'); hg.addColorStop(1, 'rgba(255,120,40,' + hh.toFixed(3) + ')');
        ctx.fillStyle = hg; ctx.fillRect(0, B.fieldBot - 80 * u, W, 80 * u);
        ctx.restore();
      } else if (terrain === 'coast') {
        // 좌우 바다의 잔물결·거품
        ctx.save(); ctx.lineCap = 'round';
        for (var s = 0; s < 18; s++) {
          var side = s % 2;
          var ph = (t * 0.25 + s * 0.21) % 1;
          var yy = B.fieldTop + ph * fh;
          var edge = side ? W : 0, dir = side ? -1 : 1;
          var len = (10 + 16 * Math.sin(s * 1.9 + t)) * u;
          var x0 = edge + dir * (6 + 26 * ((s * 0.37) % 1)) * u;
          var al = Math.sin(ph * Math.PI) * 0.5;
          ctx.strokeStyle = 'rgba(214,242,238,' + al.toFixed(3) + ')'; ctx.lineWidth = 1.4 * u;
          ctx.beginPath(); ctx.moveTo(x0, yy); ctx.quadraticCurveTo(x0 + dir * len * 0.5, yy - 3 * u, x0 + dir * len, yy); ctx.stroke();
        }
        ctx.restore();
      } else if (terrain === 'snow') {
        // 설원에 낮게 깔려 흐르는 한기 안개
        ctx.save();
        for (var k = 0; k < 3; k++) {
          var yy2 = B.fieldTop + ((t * (10 + k * 6) + k * fh * 0.37) % (fh + 160 * u)) - 80 * u;
          var mg = ctx.createLinearGradient(0, yy2 - 60 * u, 0, yy2 + 60 * u);
          mg.addColorStop(0, 'rgba(236,246,255,0)'); mg.addColorStop(0.5, 'rgba(236,246,255,' + (0.07 + 0.03 * Math.sin(t + k)).toFixed(3) + ')'); mg.addColorStop(1, 'rgba(236,246,255,0)');
          ctx.fillStyle = mg; ctx.fillRect(0, yy2 - 60 * u, W, 120 * u);
        }
        ctx.restore();
      } else if (terrain === 'desert') {
        // 사막 위로 스치는 모래바람 띠
        ctx.save();
        for (var d2 = 0; d2 < 3; d2++) {
          var dx = ((t * (26 + d2 * 14)) % (W + 300 * u)) - 150 * u;
          var dg = ctx.createLinearGradient(dx - 180 * u, 0, dx + 180 * u, 0);
          dg.addColorStop(0, 'rgba(246,226,180,0)'); dg.addColorStop(0.5, 'rgba(246,226,180,' + (0.06 + 0.02 * Math.sin(t * 0.8 + d2)).toFixed(3) + ')'); dg.addColorStop(1, 'rgba(246,226,180,0)');
          ctx.fillStyle = dg; var dy = B.fieldTop + fh * (0.28 + d2 * 0.22);
          ctx.fillRect(dx - 180 * u, dy, 360 * u, 3 * u);
        }
        ctx.restore();
      } else {
        // 평원 — 천천히 지나가는 구름 그림자
        ctx.save();
        for (var c2 = 0; c2 < 3; c2++) {
          var cx = ((t * (16 + c2 * 7) + c2 * W * 0.37) % (W + 340 * u)) - 170 * u;
          var cy = B.fieldTop + fh * (0.25 + c2 * 0.25);
          ctx.save(); ctx.translate(cx, cy); ctx.scale(1, 0.45);
          var cg = ctx.createRadialGradient(0, 0, 2, 0, 0, 170 * u);
          cg.addColorStop(0, 'rgba(10,12,6,.16)'); cg.addColorStop(1, 'rgba(10,12,6,0)');
          ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(0, 0, 170 * u, 0, 6.283); ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }
      return;
    }

    // 절차 지형 대체제: 용암 균열 맥동
    if (B.fissures && terrain === 'volcano') {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      B.fissures.forEach(function (f) {
        var a = 0.22 + 0.2 * Math.sin(t * 1.6 + f.ph);
        ctx.strokeStyle = 'rgba(255,120,40,' + a.toFixed(3) + ')'; ctx.lineWidth = 7 * u;
        ctx.beginPath(); f.pts.forEach(function (p, i) { i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); }); ctx.stroke();
      });
      ctx.restore();
    }
    // 대체제: 바다 반짝임
    if (terrain === 'coast' && B.waterBands) {
      var seaW = B.waterBands.seaW;
      ctx.save(); ctx.strokeStyle = 'rgba(210,240,240,.35)'; ctx.lineWidth = 1.2 * u;
      for (var i2 = 0; i2 < 16; i2++) {
        var ph2 = (t * 0.5 + i2 * 0.37) % 1;
        var yy3 = B.fieldTop + ph2 * (B.fieldBot - B.fieldTop);
        var side2 = i2 % 2;
        var xx = side2 ? B.W - seaW * (0.2 + ((i2 * 0.13) % 0.6)) : seaW * (0.2 + ((i2 * 0.13) % 0.6));
        var a2 = Math.sin(ph2 * 3.14) * 0.5;
        ctx.globalAlpha = a2; ctx.beginPath(); ctx.moveTo(xx - 8 * u, yy3); ctx.lineTo(xx + 8 * u, yy3); ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawPosts(ctx) {
    var t = B.time, u = B.u;
    var sel = B.selected ? squadById(B.selected) : null;
    for (var l = 0; l < 3; l++) {
      var lx = B.laneX[l];
      [['front', B.frontY], ['hold', B.holdY]].forEach(function (post) {
        var x = lx, y = post[1];
        ctx.save();
        if (sel && !sel.dead) {
          var a = 0.55 + 0.35 * Math.sin(t * 4.2);
          ctx.strokeStyle = 'rgba(240,214,150,' + a.toFixed(3) + ')'; ctx.lineWidth = 1.6 * u;
          ctx.setLineDash([5 * u, 4 * u]); ctx.lineDashOffset = -t * 22 * u;
          ctx.beginPath(); ctx.arc(x, y, 20 * u, 0, 6.283); ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = 'rgba(240,214,150,.85)';
          ctx.save(); ctx.translate(x, y); ctx.rotate(0.785); ctx.fillRect(-4.2 * u, -4.2 * u, 8.4 * u, 8.4 * u); ctx.restore();
        } else {
          ctx.fillStyle = 'rgba(240,226,196,.18)';
          ctx.save(); ctx.translate(x, y); ctx.rotate(0.785); ctx.fillRect(-3 * u, -3 * u, 6 * u, 6 * u); ctx.restore();
        }
        ctx.restore();
      });
    }
    // 선택된 부대 → 지정 자리(가는 길) 점선
    if (sel && !sel.dead && sel.orderFx > 0) {
      ctx.save(); ctx.strokeStyle = 'rgba(255,226,160,' + (sel.orderFx * 1.5).toFixed(2) + ')'; ctx.lineWidth = 2 * u; ctx.setLineDash([6 * u, 5 * u]);
      ctx.beginPath(); ctx.moveTo(sel.x, sel.y); ctx.lineTo(sel.tx, sel.ty); ctx.stroke(); ctx.restore();
    }
  }

  function drawSquad(ctx, sq) {
    var u = B.u, t = B.time, U = UNIT[sq.type];
    var ratio = clamp(sq.hp / sq.maxHp, 0, 1);
    var vis = Math.max(1, Math.round(sq.n0 * ratio));
    var facing = sq.side === 'player' ? -1 : 1;
    var moving = Math.hypot(sq.x - sq.tx, sq.y - sq.ty) > 3 && !U.ranged;
    // 선택 고리
    if (B.selected === sq.id) {
      var a = 0.55 + 0.35 * Math.sin(t * 5);
      ctx.save(); ctx.strokeStyle = 'rgba(255,226,160,' + a.toFixed(2) + ')'; ctx.lineWidth = 2.2 * u;
      ctx.beginPath(); ctx.ellipse(sq.x, sq.y + 4 * u, 30 * u, 15 * u, 0, 0, 6.283); ctx.stroke(); ctx.restore();
    }
    var lunge = sq.lunge > 0 ? Math.sin((0.5 - sq.lunge) / 0.5 * Math.PI) : 0;
    var ox = 0, oy = 0;
    if (sq.target && !sq.target.dead && !U.ranged && sq.lunge > 0) {
      var dx = sq.target.x - sq.x, dy = sq.target.y - sq.y, dl = Math.hypot(dx, dy) || 1;
      ox = dx / dl * 4 * u * lunge; oy = dy / dl * 5 * u * lunge;
    }
    var sp = 7.8 * u;
    var fl = sq.flash > 0 ? clamp(sq.flash / 0.14, 0, 1) : 0;
    for (var i = 0; i < vis; i++) {
      var f = sq.figs[i];
      var bob = moving ? Math.sin(t * 11 + f.ph) * 1.1 * u : Math.sin(t * 2.4 + f.ph) * 0.35 * u;
      var x = sq.x + f.dx * sp + ox, y = sq.y + f.dy * sp * 0.82 + oy + bob;
      drawFigure(ctx, sq, x, y, facing, lunge);
      // 피격 섬광 — 부대 전체를 하얗게 덮지 않고 병사 하나하나가 번쩍이게
      if (fl > 0) {
        ctx.save(); ctx.globalAlpha = fl * 0.6; ctx.fillStyle = '#fff4dc';
        ctx.beginPath(); ctx.ellipse(x, y, 2.6 * u, 3.4 * u, 0, 0, 6.283); ctx.fill(); ctx.restore();
      }
    }
    // 체력 바 + 수
    var rows = Math.ceil(sq.n0 / Math.min(5, Math.max(2, Math.ceil(Math.sqrt(sq.n0 * 1.35)))));
    var topY = sq.y - (rows * sp * 0.82) / 2 - 14 * u;
    var bw = 38 * u, bh = 4.6 * u;
    ctx.save();
    ctx.fillStyle = 'rgba(8,6,5,.82)'; ctx.fillRect(sq.x - bw / 2 - 1, topY - 1, bw + 2, bh + 2);
    var barG = ctx.createLinearGradient(sq.x - bw / 2, 0, sq.x + bw / 2, 0);
    if (sq.side === 'player') { barG.addColorStop(0, '#c99a4c'); barG.addColorStop(1, '#f6dd9a'); }
    else { barG.addColorStop(0, '#9d3324'); barG.addColorStop(1, '#ff8a62'); }
    ctx.fillStyle = barG; ctx.fillRect(sq.x - bw / 2, topY, bw * ratio, bh);
    ctx.font = '700 ' + (11.5 * u).toFixed(1) + 'px "Barlow Condensed","IBM Plex Sans KR",sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    ctx.lineWidth = 2.6 * u; ctx.strokeStyle = 'rgba(8,6,5,.9)';
    var label = String(Math.ceil(powerEff(sq)));
    ctx.strokeText(label, sq.x, topY - 2 * u);
    ctx.fillStyle = sq.side === 'player' ? '#f7ebd2' : '#ffd0b8';
    ctx.fillText(label, sq.x, topY - 2 * u);
    // 종류 표식 (작은 글자)
    ctx.restore();
  }

  function hexRgb(h) {
    h = String(h || '#888888').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    if (isNaN(n)) return [136, 136, 136];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function shade(h, f) {
    var c = hexRgb(h);
    return 'rgb(' + c.map(function (v) { return Math.max(0, Math.min(255, Math.round(v + 255 * f))); }).join(',') + ')';
  }

  /* v2.1 — 판화 미니어처 병사: 투구·망토·방패·창·활을 갖춘 붓그림 토큰 (이모지·막대 금지) */
  function drawFigure(ctx, sq, x, y, facing, lunge) {
    var u = B.u;
    var heavy = sq.type === 'heavy', archer = sq.type === 'archer';
    var isPlayer = sq.side === 'player';
    var w = (heavy ? 4.7 : 3.5) * u, hgt = (heavy ? 5.5 : 4.5) * u;
    var ink = sq.outline;
    // 발밑 접지 그림자
    ctx.fillStyle = 'rgba(0,0,0,.46)';
    ctx.beginPath(); ctx.ellipse(x, y + hgt * 0.56, w * 0.95, 1.55 * u, 0, 0, 6.283); ctx.fill();

    // 몸통(망토·흉갑) — 어깨가 넓은 판화 실루엣
    ctx.fillStyle = heavy ? shade(sq.color, -0.26) : sq.color;
    ctx.beginPath();
    ctx.moveTo(x - w * 0.4, y + hgt * 0.55);
    ctx.lineTo(x - w * 0.54, y - hgt * 0.1);
    ctx.quadraticCurveTo(x - w * 0.52, y - hgt * 0.52, x - w * 0.24, y - hgt * 0.5);
    ctx.lineTo(x + w * 0.24, y - hgt * 0.5);
    ctx.quadraticCurveTo(x + w * 0.52, y - hgt * 0.52, x + w * 0.54, y - hgt * 0.1);
    ctx.lineTo(x + w * 0.4, y + hgt * 0.55);
    ctx.closePath(); ctx.fill();
    ctx.lineWidth = 1.05 * u; ctx.strokeStyle = ink; ctx.lineJoin = 'round'; ctx.stroke();
    // 왼쪽 어깨 하이라이트 (판화 붓결)
    ctx.strokeStyle = 'rgba(255,246,222,.34)'; ctx.lineWidth = 0.65 * u;
    ctx.beginPath(); ctx.moveTo(x - w * 0.38, y - hgt * 0.1); ctx.lineTo(x - w * 0.3, y - hgt * 0.42); ctx.stroke();
    // 가슴띠(진영 색)
    ctx.fillStyle = sq.plate;
    ctx.fillRect(x - w * 0.3, y - hgt * 0.06, w * 0.6, hgt * 0.2);
    ctx.strokeStyle = ink; ctx.lineWidth = 0.6 * u; ctx.strokeRect(x - w * 0.3, y - hgt * 0.06, w * 0.6, hgt * 0.2);

    // 머리·투구
    var hy = y - hgt * 0.5 - 1.95 * u;
    ctx.fillStyle = heavy ? '#3a3029' : (isPlayer ? shade(sq.color, 0.2) : sq.color);
    ctx.beginPath(); ctx.arc(x, hy, 1.95 * u, 0, 6.283); ctx.fill();
    ctx.lineWidth = 0.95 * u; ctx.strokeStyle = ink; ctx.stroke();
    // 투구 챙 그늘
    ctx.strokeStyle = 'rgba(14,10,8,.65)'; ctx.lineWidth = 0.7 * u;
    ctx.beginPath(); ctx.moveTo(x - 1.1 * u, hy + facing * 0.55 * u); ctx.lineTo(x + 1.1 * u, hy + facing * 0.55 * u); ctx.stroke();
    // 투구 장식 (진영 색)
    ctx.lineWidth = 1.2 * u; ctx.strokeStyle = isPlayer ? '#c4412b' : sq.glow;
    ctx.beginPath(); ctx.moveTo(x, hy - 1.7 * u); ctx.lineTo(x, hy - 3.0 * u); ctx.stroke();
    if (heavy) {
      ctx.lineWidth = 1.0 * u; ctx.strokeStyle = isPlayer ? '#e6c684' : sq.glow;
      ctx.beginPath(); ctx.moveTo(x - 1.5 * u, hy - 1.25 * u); ctx.lineTo(x - 2.5 * u, hy - 2.3 * u);
      ctx.moveTo(x + 1.5 * u, hy - 1.25 * u); ctx.lineTo(x + 2.5 * u, hy - 2.3 * u); ctx.stroke();
    }

    if (sq.type === 'spear') {
      // 창 — 어깨 위로 길게, 끝에 창날
      var px = x + w * 0.58;
      ctx.strokeStyle = '#eadcba'; ctx.lineWidth = 0.95 * u; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(px, y - facing * 2.6 * u); ctx.lineTo(px, y + facing * 8.8 * u); ctx.stroke();
      ctx.fillStyle = '#f7eed7';
      ctx.beginPath(); ctx.moveTo(px, y + facing * 9.7 * u); ctx.lineTo(px - 1.15 * u, y + facing * 7.8 * u); ctx.lineTo(px + 1.15 * u, y + facing * 7.8 * u); ctx.closePath(); ctx.fill();
      ctx.lineWidth = 0.55 * u; ctx.strokeStyle = ink; ctx.stroke();
      // 둥근 방패 (앞쪽)
      var sx = x - w * 0.18, sy = y + facing * 0.5 * u + 0.9 * u;
      ctx.fillStyle = sq.plate;
      ctx.beginPath(); ctx.arc(sx, sy, 2.45 * u, 0, 6.283); ctx.fill();
      ctx.lineWidth = 0.9 * u; ctx.strokeStyle = ink; ctx.stroke();
      ctx.lineWidth = 0.6 * u; ctx.strokeStyle = isPlayer ? '#f0c78c' : sq.glow;
      ctx.beginPath(); ctx.arc(sx, sy, 1.75 * u, 0, 6.283); ctx.stroke();
      ctx.fillStyle = isPlayer ? '#f6dd9a' : sq.glow;
      ctx.beginPath(); ctx.arc(sx, sy, 0.7 * u, 0, 6.283); ctx.fill();
    } else if (archer) {
      // 활 — 앞쪽 반원 + 시위 + 화살
      var cy2 = y + facing * 1.1 * u, rr = 3.15 * u;
      ctx.strokeStyle = isPlayer ? '#f0c78c' : sq.glow; ctx.lineWidth = 1.2 * u; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(x, cy2, rr, facing < 0 ? Math.PI : 0, facing < 0 ? Math.PI * 2 : Math.PI); ctx.stroke();
      ctx.strokeStyle = 'rgba(244,234,210,.8)'; ctx.lineWidth = 0.55 * u;
      ctx.beginPath(); ctx.moveTo(x - rr, cy2); ctx.lineTo(x + rr, cy2); ctx.stroke();
      ctx.strokeStyle = '#fbf1d9'; ctx.lineWidth = 0.85 * u;
      ctx.beginPath(); ctx.moveTo(x, cy2); ctx.lineTo(x, cy2 + facing * (rr + 1.4 * u)); ctx.stroke();
      ctx.fillStyle = '#fbf1d9';
      ctx.beginPath(); ctx.arc(x, cy2 + facing * (rr + 1.5 * u), 0.75 * u, 0, 6.283); ctx.fill();
      // 화살통 (허리)
      ctx.fillStyle = sq.plate; ctx.fillRect(x - w * 0.62, y + 0.6 * u, 1.5 * u, 2.4 * u);
      ctx.strokeStyle = ink; ctx.lineWidth = 0.55 * u; ctx.strokeRect(x - w * 0.62, y + 0.6 * u, 1.5 * u, 2.4 * u);
    } else {
      // 흑요석 중갑 — 커다란 방패 + 어깨판 + 불씨 문장
      ctx.fillStyle = '#221c18';
      ctx.fillRect(x - w * 0.62, y - hgt * 0.42, w * 1.24, 1.5 * u);
      ctx.strokeStyle = ink; ctx.lineWidth = 0.6 * u; ctx.strokeRect(x - w * 0.62, y - hgt * 0.42, w * 1.24, 1.5 * u);
      var shw = 4.9 * u, shh = 4.4 * u, shx = x - shw / 2, shy = y + facing * 0.4 * u - shh * 0.35;
      ctx.fillStyle = sq.plate;
      ctx.beginPath(); ctx.moveTo(shx, shy); ctx.lineTo(shx + shw, shy); ctx.lineTo(shx + shw * 0.86, shy + shh * 0.78); ctx.lineTo(shx + shw * 0.5, shy + shh); ctx.lineTo(shx + shw * 0.14, shy + shh * 0.78); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = ink; ctx.lineWidth = 0.95 * u; ctx.stroke();
      ctx.strokeStyle = isPlayer ? '#f0c78c' : sq.glow; ctx.lineWidth = 0.6 * u; ctx.stroke();
      ctx.fillStyle = sq.glow;
      ctx.beginPath(); ctx.arc(x, shy + shh * 0.45, 1.15 * u, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#fff2cf';
      ctx.beginPath(); ctx.arc(x, shy + shh * 0.45, 0.5 * u, 0, 6.283); ctx.fill();
    }
  }

  function drawArrows(ctx) {
    var u = B.u;
    for (var i = 0; i < B.arrows.length; i++) {
      var a = B.arrows[i];
      var k = clamp(a.t / a.dur, 0, 1);
      var x = lerp(a.sx, a.tx, k), y = lerp(a.sy, a.ty, k) - Math.sin(k * Math.PI) * 22 * u;
      var dx = a.tx - a.sx, dy = a.ty - a.sy, dl = Math.hypot(dx, dy) || 1;
      ctx.save();
      // 날아가는 궤적 — 뒤로 풀리는 잔상
      ctx.lineCap = 'round';
      ctx.strokeStyle = a.side === 'player' ? 'rgba(255,236,190,.30)' : 'rgba(255,150,120,.30)';
      ctx.lineWidth = 2.8 * u;
      ctx.beginPath(); ctx.moveTo(x - dx / dl * 24 * u, y - dy / dl * 24 * u); ctx.lineTo(x - dx / dl * 6 * u, y - dy / dl * 6 * u); ctx.stroke();
      ctx.strokeStyle = a.side === 'player' ? 'rgba(255,236,190,.95)' : 'rgba(255,150,120,.95)';
      ctx.lineWidth = 1.5 * u;
      ctx.beginPath(); ctx.moveTo(x - dx / dl * 9 * u, y - dy / dl * 9 * u); ctx.lineTo(x, y); ctx.stroke();
      ctx.fillStyle = a.side === 'player' ? '#ffeec2' : '#ffb08e';
      ctx.beginPath(); ctx.arc(x, y, 1.4 * u, 0, 6.283); ctx.fill();
      ctx.restore();
    }
  }

  function drawGateDynamic(ctx) {
    var u = B.u, cx = B.gateX, by = B.gateY, w = B.gateW, t = B.time;
    var ratio = clamp(B.gate.hp / B.gate.max, 0, 1);
    var h = 40 * u, x0 = cx - w / 2, fl = B.gate.flash > 0;
    ctx.save();
    // 성문 아래 그림자
    ctx.fillStyle = 'rgba(0,0,0,.42)';
    ctx.beginPath(); ctx.ellipse(cx, by + 2 * u, w * 0.56, 5 * u, 0, 0, 6.283); ctx.fill();
    // 돌 몸체
    var bg = ctx.createLinearGradient(0, by - h, 0, by);
    if (fl) { bg.addColorStop(0, '#8a6444'); bg.addColorStop(1, '#5a3f2a'); }
    else { bg.addColorStop(0, '#3a3029'); bg.addColorStop(0.5, '#27201b'); bg.addColorStop(1, '#16110e'); }
    ctx.fillStyle = bg; ctx.fillRect(x0, by - h, w, h);
    ctx.strokeStyle = 'rgba(230,198,132,.4)'; ctx.lineWidth = 1.15 * u; ctx.strokeRect(x0, by - h, w, h);
    // 돌 블록 이음줄
    ctx.strokeStyle = 'rgba(150,132,110,.2)'; ctx.lineWidth = 0.8 * u;
    for (var rw = 1; rw < 3; rw++) { ctx.beginPath(); ctx.moveTo(x0, by - h + rw * h / 3); ctx.lineTo(x0 + w, by - h + rw * h / 3); ctx.stroke(); }
    for (var kx = 1; kx < 8; kx++) {
      var bx2 = x0 + kx * w / 8;
      var yTop = by - h + ((kx % 2) ? 0 : h / 3), yBot = yTop + h / 3;
      ctx.beginPath(); ctx.moveTo(bx2, yTop); ctx.lineTo(bx2, yBot); ctx.stroke();
    }
    // 윗면 놋쇠 빛
    var tg = ctx.createLinearGradient(0, by - h, 0, by - h + 3.4 * u);
    tg.addColorStop(0, 'rgba(230,198,132,.75)'); tg.addColorStop(1, 'rgba(230,198,132,0)');
    ctx.fillStyle = tg; ctx.fillRect(x0, by - h, w, 3.4 * u);

    // 나무 문 (판자결 + 놋쇠 띠 + 고리)
    var dw = w * 0.46, dh = h * 0.82, dx = cx - dw / 2, dy = by - dh;
    var grd = ctx.createLinearGradient(dx, 0, dx + dw, 0);
    grd.addColorStop(0, '#1a1410'); grd.addColorStop(0.28, '#3c2e20'); grd.addColorStop(0.52, '#4a3928'); grd.addColorStop(0.76, '#3a2c1f'); grd.addColorStop(1, '#170f0c');
    ctx.fillStyle = grd; ctx.fillRect(dx, dy, dw, dh);
    ctx.strokeStyle = 'rgba(10,7,5,.8)'; ctx.lineWidth = 0.9 * u; ctx.strokeRect(dx, dy, dw, dh);
    ctx.strokeStyle = 'rgba(12,8,6,.6)'; ctx.lineWidth = 0.7 * u;
    for (var pi = 1; pi < 4; pi++) { var px2 = dx + pi * dw / 4; ctx.beginPath(); ctx.moveTo(px2, dy); ctx.lineTo(px2, by); ctx.stroke(); }
    // 놋쇠 띠 두 줄
    ctx.fillStyle = '#b08a4a';
    ctx.fillRect(dx, dy + 2 * u, dw, 2.4 * u);
    ctx.fillRect(dx, by - dh * 0.32, dw, 2.2 * u);
    ctx.fillStyle = 'rgba(255,226,160,.5)';
    ctx.fillRect(dx, dy + 2 * u, dw, 0.8 * u);
    // 문 고리
    ctx.strokeStyle = '#e6c684'; ctx.lineWidth = 1.2 * u;
    ctx.beginPath(); ctx.arc(cx - dw * 0.12, by - dh * 0.48, 1.8 * u, 0, 6.283); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + dw * 0.12, by - dh * 0.48, 1.8 * u, 0, 6.283); ctx.stroke();

    // 성가퀴 (돌니)
    for (var k = 0; k < 5; k++) {
      var bx3 = x0 + k * (w / 5) + 2 * u, bw3 = w / 5 - 4 * u;
      ctx.fillStyle = '#3a2e24'; ctx.fillRect(bx3, by - h - 5 * u, bw3, 5 * u);
      ctx.fillStyle = 'rgba(230,198,132,.4)'; ctx.fillRect(bx3, by - h - 5 * u, bw3, 1.1 * u);
    }

    // 깃대 + 붉은 깃발 (살랑임)
    var wave = Math.sin(t * 3.2) * 2.2 * u;
    ctx.strokeStyle = '#d9c69a'; ctx.lineWidth = 1.6 * u;
    ctx.beginPath(); ctx.moveTo(cx, by - h - 22 * u); ctx.lineTo(cx, by - h); ctx.stroke();
    ctx.fillStyle = '#c4412b';
    ctx.beginPath();
    ctx.moveTo(cx + 1.2 * u, by - h - 22 * u);
    ctx.quadraticCurveTo(cx + 8 * u, by - h - 20 * u + wave, cx + 15 * u, by - h - 17 * u + wave * 0.6);
    ctx.quadraticCurveTo(cx + 8 * u, by - h - 15 * u - wave * 0.4, cx + 1.2 * u, by - h - 12 * u);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(50,14,8,.65)'; ctx.lineWidth = 0.7 * u; ctx.stroke();
    ctx.fillStyle = 'rgba(255,226,160,.5)';
    ctx.beginPath(); ctx.arc(cx + 1.1 * u, by - h - 22 * u, 1.1 * u, 0, 6.283); ctx.fill();

    // 금 간 틈 (체력 낮을수록)
    if (ratio < 0.7) {
      ctx.strokeStyle = 'rgba(255,130,70,.8)'; ctx.lineWidth = 1.4 * u;
      ctx.beginPath(); ctx.moveTo(cx - w * 0.1, dy); ctx.lineTo(cx + w * 0.02, by - h * 0.5); ctx.lineTo(cx - w * 0.08, by - h * 0.25); ctx.stroke();
      if (ratio < 0.4) { ctx.beginPath(); ctx.moveTo(cx + w * 0.16, dy); ctx.lineTo(cx + w * 0.05, by - h * 0.55); ctx.lineTo(cx + w * 0.18, by - h * 0.2); ctx.stroke(); }
    }
    ctx.restore();
  }

  function drawMeteors(ctx) {
    var u = B.u;
    for (var i = 0; i < B.meteors.length; i++) {
      var m = B.meteors[i];
      if (m.fallen) continue;
      var k = clamp(m.t / m.delay, 0, 1);
      var R = 118 * u;
      // 목표 조준 고리
      ctx.save();
      ctx.strokeStyle = 'rgba(255,140,60,' + (0.4 + 0.4 * k).toFixed(2) + ')'; ctx.lineWidth = 2 * u;
      ctx.beginPath(); ctx.arc(m.x, m.y, R * k, 0, 6.283); ctx.stroke();
      ctx.setLineDash([6 * u, 6 * u]);
      ctx.beginPath(); ctx.arc(m.x, m.y, R, 0, 6.283); ctx.stroke();
      ctx.restore();
      // 떨어지는 불덩이
      var sx = m.x - 160 * u * (1 - k), sy = m.y - 420 * u * (1 - k);
      var grd = ctx.createRadialGradient(sx, sy, 2, sx, sy, 30 * u);
      grd.addColorStop(0, '#fff6d8'); grd.addColorStop(0.35, '#ffb347'); grd.addColorStop(0.75, 'rgba(255,90,30,.8)'); grd.addColorStop(1, 'rgba(255,60,20,0)');
      ctx.fillStyle = grd; ctx.beginPath(); ctx.arc(sx, sy, 30 * u * (0.5 + k * 0.7), 0, 6.283); ctx.fill();
      // 꼬리
      ctx.strokeStyle = 'rgba(255,150,70,.7)'; ctx.lineWidth = 9 * u * (0.4 + k * 0.6);
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - 78 * u * (0.4 + k), sy - 190 * u * (0.4 + k)); ctx.stroke();
    }
  }

  function drawRings(ctx) {
    for (var i = 0; i < B.rings.length; i++) {
      var r = B.rings[i]; var k = r.life / r.dur;
      ctx.save(); ctx.strokeStyle = 'rgba(' + r.color + ',' + (1 - k).toFixed(2) + ')'; ctx.lineWidth = (1 - k * 0.5) * 7 * B.u;
      ctx.beginPath(); ctx.arc(r.x, r.y, lerp(r.r, r.max, Math.sqrt(k)), 0, 6.283); ctx.stroke(); ctx.restore();
    }
    // 스코치 마크
    for (var s = 0; s < B.scorch.length; s++) {
      var sc = B.scorch[s];
      var g = ctx.createRadialGradient(sc.x, sc.y, 2, sc.x, sc.y, sc.r);
      g.addColorStop(0, 'rgba(10,6,4,.78)'); g.addColorStop(0.6, 'rgba(16,10,6,.45)'); g.addColorStop(1, 'rgba(20,12,8,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(sc.x, sc.y, sc.r, sc.r * 0.72, sc.rot, 0, 6.283); ctx.fill();
      ctx.strokeStyle = 'rgba(255,120,40,.3)'; ctx.lineWidth = 1.2 * B.u;
      ctx.beginPath(); ctx.moveTo(sc.x - sc.r * 0.5, sc.y); ctx.lineTo(sc.x + sc.r * 0.4, sc.y + sc.r * 0.1); ctx.stroke();
    }
  }

  function drawSparks(ctx) {
    var u = B.u;
    for (var i = 0; i < B.sparks.length; i++) {
      var sp = B.sparks[i]; var k = sp.life / sp.max;
      ctx.save();
      if (sp.kind === 'wind') {
        ctx.strokeStyle = 'rgba(232,226,212,' + ((1 - k) * 0.6).toFixed(2) + ')'; ctx.lineWidth = 1.6 * u;
        ctx.beginPath(); ctx.moveTo(sp.x, sp.y); ctx.lineTo(sp.x + sp.len, sp.y - sp.len * 0.14); ctx.stroke();
      } else if (sp.kind === 'ember') {
        ctx.fillStyle = 'rgba(255,' + Math.floor(160 + 70 * (1 - k)) + ',80,' + (1 - k).toFixed(2) + ')';
        ctx.beginPath(); ctx.arc(sp.x, sp.y, sp.rad, 0, 6.283); ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(' + sp.rgb + ',' + (1 - k).toFixed(2) + ')';
        ctx.beginPath(); ctx.arc(sp.x, sp.y, sp.rad * (1 - k * 0.5), 0, 6.283); ctx.fill();
      }
      ctx.restore();
    }
    // 떠오르는 글자
    for (var j = 0; j < B.texts.length; j++) {
      var tf = B.texts[j]; var a = clamp(1 - tf.life / tf.max, 0, 1);
      ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6);
      ctx.font = '700 ' + (16 * u).toFixed(1) + 'px "Gowun Batang","IBM Plex Sans KR",serif';
      ctx.textAlign = 'center'; ctx.lineWidth = 4 * u; ctx.strokeStyle = 'rgba(10,7,5,.85)';
      ctx.strokeText(tf.text, tf.x, tf.y); ctx.fillStyle = tf.color; ctx.fillText(tf.text, tf.x, tf.y);
      ctx.restore();
    }
  }

  function drawAmbient(ctx) {
    var kind = B.theme.particle;
    for (var i = 0; i < B.parts.length; i++) {
      var p = B.parts[i];
      ctx.save();
      if (kind === 'snow') { ctx.fillStyle = 'rgba(255,255,255,' + (p.a * 0.8).toFixed(2) + ')'; ctx.beginPath(); ctx.arc(p.x, p.y, 1.5 * p.s * B.u, 0, 6.283); ctx.fill(); }
      else if (kind === 'sand') { ctx.strokeStyle = 'rgba(240,214,168,' + (p.a * 0.42).toFixed(2) + ')'; ctx.lineWidth = B.u; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + 14 * p.s * B.u, p.y + 1); ctx.stroke(); }
      else if (kind === 'leaf') { ctx.fillStyle = 'rgba(214,196,110,' + (p.a * 0.6).toFixed(2) + ')'; ctx.beginPath(); ctx.ellipse(p.x, p.y, 2.2 * p.s * B.u, 1.1 * p.s * B.u, p.ph, 0, 6.283); ctx.fill(); }
      else if (kind === 'ember') { ctx.fillStyle = 'rgba(255,' + Math.floor(120 + 80 * Math.sin(p.ph + B.time * 4)) + ',50,' + (p.a * 0.75).toFixed(2) + ')'; ctx.beginPath(); ctx.arc(p.x, p.y, 1.4 * p.s * B.u, 0, 6.283); ctx.fill(); }
      else { ctx.fillStyle = 'rgba(226,220,206,' + (p.a * 0.4).toFixed(2) + ')'; ctx.beginPath(); ctx.arc(p.x, p.y, 1.2 * p.s * B.u, 0, 6.283); ctx.fill(); }
      ctx.restore();
    }
  }

  function drawGust(ctx) {
    var k = 1 - B.gustT / 2.2;
    ctx.save(); ctx.globalAlpha = 0.22 * Math.sin(Math.min(1, k * 1.2) * Math.PI);
    var g = ctx.createLinearGradient(0, 0, B.W, 0);
    g.addColorStop(0, 'rgba(230,222,204,0)'); g.addColorStop(0.5, 'rgba(230,222,204,.9)'); g.addColorStop(1, 'rgba(230,222,204,0)');
    ctx.fillStyle = g;
    for (var i = 0; i < 7; i++) { var y = B.fieldTop + ((i * 0.14 + k * 0.5) % 1) * (B.fieldBot - B.fieldTop); ctx.fillRect(0, y, B.W, 3 * B.u); }
    ctx.restore();
  }

  function drawAim(ctx) {
    var x = B.hoverX, y = B.hoverY; if (x < 0) { x = B.W / 2; y = B.frontY + 20 * B.u; }
    var R = 118 * B.u, t = B.time;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,150,70,.9)'; ctx.lineWidth = 2.2 * B.u;
    ctx.beginPath(); ctx.arc(x, y, R, 0, 6.283); ctx.stroke();
    ctx.setLineDash([7 * B.u, 6 * B.u]); ctx.lineDashOffset = -t * 26 * B.u;
    ctx.beginPath(); ctx.arc(x, y, R + 6 * B.u, 0, 6.283); ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath(); ctx.moveTo(x - 14 * B.u, y); ctx.lineTo(x + 14 * B.u, y); ctx.moveTo(x, y - 14 * B.u); ctx.lineTo(x, y + 14 * B.u); ctx.stroke();
    ctx.fillStyle = 'rgba(255,190,110,.95)';
    ctx.font = '700 ' + (13 * B.u).toFixed(1) + 'px "Gowun Batang","IBM Plex Sans KR",serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 3 * B.u; ctx.strokeStyle = 'rgba(10,7,5,.9)';
    ctx.strokeText('낙석을 떨어뜨릴 자리를 누른다', x, y - R - 12 * B.u);
    ctx.fillText('낙석을 떨어뜨릴 자리를 누른다', x, y - R - 12 * B.u);
    ctx.restore();
  }

  function drawHints(ctx) {
    var sel = B.selected ? squadById(B.selected) : null;
    var msg = '';
    if (B.aim === 'meteor') msg = '';
    else if (sel && !sel.dead) msg = UNIT[sel.type].name + ' 부대 — 협로의 빈 자리를 누르면 그리로 진군한다';
    else if (B.hintT > 0) msg = '부대를 누르고 협로를 누르면 그리로 진군한다 · 지휘관 전술로 판을 뒤집어라';
    var el = $('btHint'); if (!el) return;
    if (B._hint !== msg) { B._hint = msg; if (msg) el.textContent = msg; }
    // 시작 표어가 떠 있는 동안에는 겹치지 않게 안내 띠를 감춘다
    el.classList.toggle('show', !!msg && B.bannerT <= 0);
  }

  /* ───────── 결과 ───────── */
  function collectSurvivors(side, retreatFrac) {
    var out = { spear: 0, archer: 0, heavy: 0 };
    for (var i = 0; i < B.squads.length; i++) {
      var sq = B.squads[i]; if (sq.side !== side) continue;
      if (sq.dead) continue;
      out[sq.type] += powerEff(sq);
    }
    if (side === 'enemy') {
      // 아직 소환되지 않은 파도도 잔존 병력에 포함
      for (var w = B.waveIdx + 1; w < B.waves.length; w++) {
        TYPES.forEach(function (t) { out[t] += B.waves[w][t] || 0; });
      }
    }
    TYPES.forEach(function (t) { out[t] = Math.max(0, Math.round(out[t] * (retreatFrac == null ? 1 : retreatFrac))); });
    return out;
  }

  function finishBattle(victory, retreat) {
    if (B.ended) return;
    B.ended = true; B.paused = false;
    var frac = retreat ? 0.5 : 1;
    var surv = collectSurvivors('player', frac);
    var enemySurv = victory ? { spear: 0, archer: 0, heavy: 0 } : collectSurvivors('enemy', 1);
    var result = {
      victory: !!victory, retreat: !!retreat, survivors: surv, enemySurvivors: enemySurv,
      timeSec: Math.round(B.time * 10) / 10,
      retreatFrac: frac
    };
    B.result = result;
    AU.sfx(victory ? 'victory' : 'defeat');
    showResult(result);
    updateHud(true);
  }

  function showResult(r) {
    var el = $('btResult');
    var s = B.setup;
    var survTotal = totalForce(r.survivors);
    var html = '<div class="btr-card sheet"><div class="sheet-in"><div class="btr-body">' +
      '<div class="btr-kicker">' + (r.victory ? '전투 승리' : r.retreat ? '철수' : '전투 패배') + '</div>' +
      '<h2 class="btr-title">' + esc(r.victory ? (s.role === 'defend' ? '성문을 지켜냈다' : s.title + josa(s.title, '을', '를') + ' 손에 넣었다') : r.retreat ? '깃발을 거두고 물러났다' : (s.role === 'defend' ? s.title + josa(s.title, '이', '가') + ' 무너졌다' : '성문을 뚫지 못했다')) + '</h2>' +
      '<div class="btr-rule"></div>' +
      '<div class="btr-stats">' +
      '<div class="btr-row"><span>' + IC.ui('swordCross') + '남은 아군</span><b>' + survTotal + '명</b></div>' +
      '<div class="btr-types"><span>창병 ' + r.survivors.spear + '</span><span>궁수 ' + r.survivors.archer + '</span><span>중갑 ' + r.survivors.heavy + '</span></div>' +
      '<div class="btr-row"><span>' + IC.ui('hourglass') + '걸린 시간</span><b>' + r.timeSec + '초</b></div>' +
      '</div>' +
      '<button type="button" class="stamp-btn btr-done" id="btDone">' + IC.ui('seal') + '지도로 돌아간다</button>' +
      '</div></div></div>';
    el.innerHTML = html;
    el.classList.remove('hidden');
  }

  function finishDone() {
    var res = B.result;
    var cb = B.onDone;
    close();
    if (cb) cb(res);
  }

  function close() {
    stopLoop();
    B.active = false; B.ended = false;
    var screen = $('battleScreen'); if (screen) screen.classList.add('hidden');
    document.body.classList.remove('mode-battle');
    B.squads = []; B.arrows = []; B.sparks = []; B.texts = []; B.rings = []; B.meteors = []; B.volleys = [];
    B.result = null;
  }

  function snapshot() {
    var enemyAlive = 0, playerAlive = 0;
    B.squads.forEach(function (sq) { if (sq.dead) return; if (sq.side === 'enemy') enemyAlive += powerEff(sq); else playerAlive += powerEff(sq); });
    return {
      active: B.active, ended: B.ended, paused: B.paused, speed: B.speed, time: Math.round(B.time * 10) / 10,
      wave: B.waveIdx + 1, waves: B.waveTotal, enemyAlive: Math.round(enemyAlive), playerAlive: Math.round(playerAlive),
      gateHp: Math.round(B.gate.hp), gateMax: Math.round(B.gate.max), gateX: B.gateX, gateY: B.gateY,
      selected: B.selected, aim: B.aim,
      skills: { gust: B.skills.gust.left, meteor: B.skills.meteor.left, volley: B.skills.volley.left },
      meteorCount: B.meteors.length, scorch: B.scorch.length, volleys: B.volleys.length,
      laneX: B.laneX.slice(), frontY: B.frontY, holdY: B.holdY, fieldTop: B.fieldTop, fieldBot: B.fieldBot,
      squads: B.squads.map(function (sq) { return { id: sq.id, side: sq.side, type: sq.type, power: sq.power, eff: Math.round(powerEff(sq)), x: Math.round(sq.x), y: Math.round(sq.y), tx: Math.round(sq.tx), ty: Math.round(sq.ty), assigned: sq.assigned, lane: sq.lane, dead: sq.dead }; }),
      result: B.result ? JSON.parse(JSON.stringify(B.result)) : null
    };
  }

  window.AshuraBattle = {
    start: start, close: close, active: function () { return B.active; }, snapshot: snapshot,
    _debug: B, _cast: function (id, x, y) {
      if (id === 'meteor') { if (x == null) { B.aim = 'meteor'; return; } castMeteor(x, y); }
      else if (id === 'gust') castGust(); else if (id === 'volley') castVolley();
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bindInput); else bindInput();
})();
