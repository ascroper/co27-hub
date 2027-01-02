/* 《아슈라》 v2.0 — 문명식 턴제 대전략: 열일곱 영토, 다섯 가문, 건설·이동·공격·외교·화산 전술·AI 턴 */
(function () {
  'use strict';

  var STORY = window.ASHURA_STORY, IC = window.ASHURA_ICONS, AU = window.AshuraAudio, MP = window.AshuraMap;
  var HOUSES = STORY.HOUSES, PINS = STORY.PINS, ENDINGS = STORY.ENDINGS;
  var ui = IC.ui, crest = IC.crest;
  var SAVE_KEY = 'ashura.save.v2';
  var App = null;

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  /* ════════════════════ 세계 데이터 ════════════════════ */
  var RIVALS = ['karvas', 'valdron', 'seraphine', 'oren', 'halim'];
  var RIVALRY = {
    karvas: ['valdron', 'oren'], valdron: ['karvas', 'halim'], seraphine: ['oren', 'halim'],
    oren: ['seraphine', 'halim', 'karvas'], halim: ['seraphine', 'oren', 'valdron']
  };
  var BATTLE_TERR = { volcano: '화산 용암 협곡', coast: '해안 부두', snow: '설원 고개', desert: '사막 오아시스', plains: '평원 성문' };
  var TER_DEF = { volcano: 8, coast: 6, snow: 10, desert: 6, plains: 4 };

  /* 지도 핀을 그대로 영토로 쓴다 (17개) */
  var PDEF = {
    ashenkeep: { bt: 'coast', coast: true, capital: true, base: 10, goldBonus: 2 },
    forge: { bt: 'volcano', coast: false, capital: false, base: 8, goldBonus: 0 },
    gorge: { bt: 'volcano', coast: false, capital: false, base: 8, goldBonus: 0 },
    northgate: { bt: 'volcano', coast: true, capital: false, base: 8, goldBonus: 0 },
    karvas: { bt: 'volcano', coast: false, capital: true, base: 8, goldBonus: 2 },
    volcano: { bt: 'volcano', coast: false, capital: false, base: 8, goldBonus: 0 },
    'isle-moon': { bt: 'coast', coast: true, capital: true, base: 10, goldBonus: 4 },
    'isle-song': { bt: 'coast', coast: true, capital: false, base: 10, goldBonus: 0 },
    'isle-smuggle': { bt: 'coast', coast: true, capital: false, base: 10, goldBonus: 2 },
    'isle-storm': { bt: 'coast', coast: true, capital: false, base: 10, goldBonus: 0 },
    ironwall: { bt: 'snow', coast: false, capital: true, base: 6, goldBonus: 2 },
    frostport: { bt: 'snow', coast: true, capital: false, base: 6, goldBonus: 2 },
    snowpost: { bt: 'snow', coast: false, capital: false, base: 6, goldBonus: 0 },
    goldkeep: { bt: 'plains', coast: false, capital: true, base: 12, goldBonus: 4 },
    wheat: { bt: 'plains', coast: false, capital: false, base: 12, goldBonus: 4 },
    oasis: { bt: 'desert', coast: false, capital: true, base: 6, goldBonus: 2 },
    sandgate: { bt: 'desert', coast: false, capital: false, base: 6, goldBonus: 0 }
  };
  var ORDER = [];
  var PIN = {};
  PINS.forEach(function (p) { ORDER.push(p.id); PIN[p.id] = p; if (!PDEF[p.id]) PDEF[p.id] = { bt: 'plains', coast: false, capital: false, base: 8, goldBonus: 0 }; });

  var INIT = {
    ashenkeep: { owner: 'harzen', g: { spear: 160, archer: 90, heavy: 40 }, b: { wall: 1, forge: 0, barracks: 0, shipyard: 0, spy: 0 } },
    forge: { owner: 'harzen', g: { spear: 80, archer: 50, heavy: 20 }, b: { wall: 0, forge: 1, barracks: 0, shipyard: 0, spy: 0 } },
    gorge: { owner: null, g: { spear: 55, archer: 25, heavy: 0 }, b: { wall: 0, forge: 0, barracks: 0, shipyard: 0, spy: 0 } },
    karvas: { owner: 'karvas', g: { spear: 200, archer: 110, heavy: 80 }, b: { wall: 2, forge: 1, barracks: 1, shipyard: 0, spy: 0 } },
    northgate: { owner: 'karvas', g: { spear: 110, archer: 60, heavy: 30 }, b: { wall: 1, forge: 0, barracks: 0, shipyard: 0, spy: 0 } },
    volcano: { owner: null, g: { spear: 80, archer: 40, heavy: 90 }, b: { wall: 0, forge: 1, barracks: 0, shipyard: 0, spy: 0 } },
    'isle-moon': { owner: 'seraphine', g: { spear: 120, archer: 130, heavy: 30 }, b: { wall: 1, forge: 0, barracks: 0, shipyard: 1, spy: 0 } },
    'isle-song': { owner: 'seraphine', g: { spear: 60, archer: 70, heavy: 10 }, b: { wall: 0, forge: 0, barracks: 0, shipyard: 0, spy: 0 } },
    'isle-smuggle': { owner: 'seraphine', g: { spear: 70, archer: 50, heavy: 20 }, b: { wall: 0, forge: 0, barracks: 0, shipyard: 1, spy: 0 } },
    'isle-storm': { owner: 'seraphine', g: { spear: 60, archer: 60, heavy: 20 }, b: { wall: 0, forge: 0, barracks: 0, shipyard: 0, spy: 0 } },
    ironwall: { owner: 'valdron', g: { spear: 190, archer: 70, heavy: 80 }, b: { wall: 2, forge: 1, barracks: 0, shipyard: 0, spy: 0 } },
    frostport: { owner: 'valdron', g: { spear: 90, archer: 50, heavy: 30 }, b: { wall: 0, forge: 0, barracks: 0, shipyard: 1, spy: 0 } },
    snowpost: { owner: 'valdron', g: { spear: 70, archer: 60, heavy: 20 }, b: { wall: 1, forge: 0, barracks: 0, shipyard: 0, spy: 0 } },
    goldkeep: { owner: 'oren', g: { spear: 150, archer: 90, heavy: 40 }, b: { wall: 1, forge: 0, barracks: 1, shipyard: 0, spy: 0 } },
    wheat: { owner: 'oren', g: { spear: 80, archer: 40, heavy: 20 }, b: { wall: 0, forge: 0, barracks: 0, shipyard: 0, spy: 0 } },
    oasis: { owner: 'halim', g: { spear: 130, archer: 80, heavy: 40 }, b: { wall: 1, forge: 0, barracks: 0, shipyard: 0, spy: 0 } },
    sandgate: { owner: 'halim', g: { spear: 80, archer: 60, heavy: 20 }, b: { wall: 0, forge: 0, barracks: 0, shipyard: 0, spy: 0 } }
  };

  /* 연결: [a, b, kind, 'dam'이면 암석 둑 붕괴로 끊김] */
  var EDGES = [
    ['ashenkeep', 'forge', 'land'], ['ashenkeep', 'gorge', 'land'], ['forge', 'gorge', 'land'],
    ['gorge', 'karvas', 'land', 'dam'], ['gorge', 'northgate', 'land'], ['karvas', 'northgate', 'land'],
    ['karvas', 'volcano', 'land'], ['northgate', 'volcano', 'land'],
    ['ironwall', 'frostport', 'land'], ['ironwall', 'snowpost', 'land'], ['frostport', 'snowpost', 'land'],
    ['goldkeep', 'wheat', 'land'], ['oasis', 'sandgate', 'land'],
    ['isle-moon', 'isle-song', 'land'], ['isle-moon', 'isle-smuggle', 'land'], ['isle-moon', 'isle-storm', 'land'],
    ['isle-smuggle', 'isle-storm', 'land'], ['isle-song', 'isle-smuggle', 'land'],
    ['wheat', 'sandgate', 'land'],
    ['ashenkeep', 'frostport', 'sea'], ['ashenkeep', 'isle-moon', 'sea'], ['frostport', 'isle-moon', 'sea'],
    ['goldkeep', 'isle-moon', 'sea'], ['sandgate', 'isle-moon', 'sea'], ['goldkeep', 'ironwall', 'sea'],
    ['northgate', 'frostport', 'sea']
  ];
  var ADJ = {}; ORDER.forEach(function (id) { ADJ[id] = []; });
  var EDGE_MAP = {};
  EDGES.forEach(function (e, i) {
    var edge = { id: 'e' + i, a: e[0], b: e[1], kind: e[2], dam: e[3] === 'dam' };
    ADJ[e[0]].push({ to: e[1], kind: e[2], dam: edge.dam, edge: edge });
    ADJ[e[1]].push({ to: e[0], kind: e[2], dam: edge.dam, edge: edge });
    EDGE_MAP[e[0] + '|' + e[1]] = edge; EDGE_MAP[e[1] + '|' + e[0]] = edge;
  });

  var BUILD_ORDER = ['wall', 'forge', 'barracks', 'shipyard', 'spy'];
  var BUILDINGS = {
    wall: { name: '흑요석 성벽', icon: 'wall', max: 2, desc: '수비 방어 +15% (2단 +30%) · 전장에 성벽이 세워진다', cost: function (lv) { return lv === 0 ? { obsidian: 2 } : { obsidian: 3, gold: 20 }; } },
    forge: { name: '지열 대장간', icon: 'forge', max: 1, desc: '턴당 흑요석 +1 · 이곳에서 출병한 군대 공격 +12%', cost: function () { return { gold: 30, obsidian: 1 }; } },
    barracks: { name: '징병소', icon: 'tent', max: 1, desc: '턴당 증원 두 배 (+6 → +12)', cost: function () { return { gold: 35 }; } },
    shipyard: { name: '조선소', icon: 'ship', max: 1, coastal: true, desc: '턴당 금화 +4 · 바다를 건너는 공격 +15% (상륙 불이익 없음)', cost: function () { return { gold: 40 }; } },
    spy: { name: '첩보 탑', icon: 'tower', max: 1, desc: '턴당 첩보 +1 · 모든 적 영토의 병력을 정확히 본다', cost: function () { return { gold: 25 }; } }
  };

  var WEIGHT = { spear: 1.0, archer: 0.92, heavy: 1.25 };
  var TYPE_NAME = { spear: '창병', archer: '궁수', heavy: '중갑' };
  var TYPE_ICON = { spear: 'spear', archer: 'bow', heavy: 'armor' };

  /* ════════════════════ 상태 ════════════════════ */
  var S = null;
  var UI = { selected: null, busy: false, evq: [], panelBldOpen: false, lastResult: null, modalEv: false, flash: '' };

  function newState() {
    var provinces = {};
    ORDER.forEach(function (id) {
      var init = INIT[id];
      provinces[id] = { owner: init.owner, g: clone(init.g), b: clone(init.b), acted: false };
    });
    var diplo = {};
    RIVALS.forEach(function (h) { diplo[h] = { ally: false, napUntil: 0, payUntil: 0, war: false, tributeTurn: -1 }; });
    return {
      v: 2, turn: 1, phase: 'campaign', weather: 'clear',
      gold: 60, obsidian: 5, intel: 3,
      provinces: provinces,
      houses: { karvas: -70, valdron: 0, seraphine: 10, oren: -5, halim: 5 },
      diplo: diplo,
      flags: {}, chronicle: [], history: [], ending: null,
      stats: { battlesWon: 0, battlesLost: 0, conquered: 0, manual: 0, auto: 0, turns: 0, peak: 2, taken: 0 }
    };
  }

  function readSave() {
    try {
      var raw = localStorage.getItem(SAVE_KEY); if (!raw) return null;
      var o = JSON.parse(raw);
      if (!o || !o.state || o.state.v !== 2 || !o.state.provinces) return null;
      if (typeof o.state.turn !== 'number') return null;
      return o;
    } catch (e) { return null; }
  }
  function writeSave(stamp) {
    if (!S) return;
    S.stats.turns = S.turn; S.stats.peak = Math.max(S.stats.peak || 0, provincesOf('harzen').length);
    try { localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 2, state: S, updatedAt: Date.now() })); } catch (e) { /* ignore */ }
    if (stamp !== false && App) App.flashSaved();
  }
  function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ } }

  /* ════════════════════ 기본 helper ════════════════════ */
  function prov(id) { return S.provinces[id]; }
  function ownerOf(id) { return S.provinces[id].owner; }
  function pdef(id) { return PDEF[id]; }
  function total(f) { return (f.spear || 0) + (f.archer || 0) + (f.heavy || 0); }
  function power(f) { return (f.spear || 0) * WEIGHT.spear + (f.archer || 0) * WEIGHT.archer + (f.heavy || 0) * WEIGHT.heavy; }
  function zeroForce() { return { spear: 0, archer: 0, heavy: 0 }; }
  function addForce(a, b) { var o = clone(a); ['spear', 'archer', 'heavy'].forEach(function (t) { o[t] = (o[t] || 0) + (b[t] || 0); }); return o; }
  function subForce(a, b) { var o = clone(a); ['spear', 'archer', 'heavy'].forEach(function (t) { o[t] = Math.max(0, (o[t] || 0) - (b[t] || 0)); }); return o; }
  function scaleForce(f, frac) {
    var o = zeroForce();
    var tot = total(f); if (tot <= 0) return o;
    ['spear', 'archer', 'heavy'].forEach(function (t) { o[t] = Math.round((f[t] || 0) * frac); });
    if (frac > 0 && frac < 1 && tot >= 3 && total(o) === 0) o.spear = 1;
    return o;
  }
  function ensureMin(f, min) {
    var o = clone(f);
    ['spear', 'archer', 'heavy'].forEach(function (t) { o[t] = Math.max(0, Math.round(o[t] || 0)); });
    if (total(o) < min) o.spear += (min - total(o));
    return o;
  }
  function provincesOf(owner) { return ORDER.filter(function (id) { return S.provinces[id].owner === owner; }); }
  function hasProvinces(h) { return provincesOf(h).length > 0; }
  function houseName(h) { return h && HOUSES[h] ? HOUSES[h].name : '민병대'; }
  function houseColor(h) { return h && HOUSES[h] ? HOUSES[h].color : '#b9a88f'; }
  function josa(word, withB, withoutB) {
    var s = String(word == null ? '' : word); if (!s) return withoutB;
    var c = s.charCodeAt(s.length - 1);
    if (c < 0xAC00 || c > 0xD7A3) return withoutB;
    return ((c - 0xAC00) % 28) ? withB : withoutB;
  }
  function hShort(h) { return (STORY.HOUSE_SHORT && STORY.HOUSE_SHORT[h]) || houseName(h); }
  function hSub(h) { var n = hShort(h); return n + josa(n, '이', '가'); }
  function hObj(h) { var n = hShort(h); return n + josa(n, '을', '를'); }
  function hWith(h) { var n = hShort(h); return n + josa(n, '과', '와'); }
  function hTo(h) { return hShort(h) + '에게'; }
  function playerProvinces() { return provincesOf('harzen'); }
  function playerHasSpy() { return playerProvinces().some(function (id) { return S.provinces[id].b.spy > 0; }); }
  function isAdjacent(a, b) {
    var list = ADJ[a] || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].to === b) return !(list[i].dam && S.flags.dam);
    }
    return false;
  }
  function edgeOf(a, b) { return EDGE_MAP[a + '|' + b] || null; }
  function relOf(h) { return S.houses[h] == null ? 0 : S.houses[h]; }
  function adjustRel(h, d) { S.houses[h] = clamp(relOf(h) + d, -100, 100); }
  function navLabel(v) { return v >= 75 ? '맹신' : v >= 45 ? '우호' : v >= 15 ? '온화' : v > -15 ? '중립' : v > -45 ? '경계' : '적대'; }

  function incomeOf(id) {
    var p = S.provinces[id], d = pdef(id);
    var gold = d.base + (d.capital ? 6 : 0) + (d.goldBonus || 0) + (p.b.shipyard ? 4 : 0);
    var obsidian = (p.b.forge ? 1 : 0) + (d.bt === 'volcano' ? 1 : 0);
    var intel = p.b.spy ? 1 : 0;
    return { gold: gold, obsidian: obsidian, intel: intel };
  }
  function reinforceOf(id) { return 6 + (S.provinces[id].b.barracks ? 6 : 0); }
  function addReinforce(g, n) {
    var sp = Math.round(n * 0.55), ar = Math.round(n * 0.3), hv = Math.max(0, n - sp - ar);
    g.spear += sp; g.archer += ar; g.heavy += hv;
  }
  function playerTroops() { return playerProvinces().reduce(function (a, id) { return a + total(S.provinces[id].g); }, 0); }

  /* ════════════════════ 전투력 견적 ════════════════════ */
  function estimateBattle(fromId, toId, send) {
    var fp = prov(fromId), tp = prov(toId);
    var atkOwner = fp.owner, defOwner = tp.owner;
    var atkIsPlayer = atkOwner === 'harzen';
    var atkBase = power(send), defBase = power(tp.g);
    var atkMul = 1, defMul = 1, mods = [];
    if (fp.b.forge) { atkMul *= 1.12; mods.push({ side: 'atk', text: '지열 대장간 +12%' }); }
    var terr = TER_DEF[pdef(toId).bt] || 0;
    if (terr) { defMul *= 1 + terr / 100; mods.push({ side: 'def', text: BATTLE_TERR[pdef(toId).bt] + ' 지형 +' + terr + '%' }); }
    if (tp.b.wall) { var w = tp.b.wall * 15; defMul *= 1 + w / 100; mods.push({ side: 'def', text: '흑요석 성벽 ' + tp.b.wall + '단 +' + w + '%' }); }
    if (!defOwner) { defMul *= 1.25; mods.push({ side: 'def', text: '민병 결집 +25%' }); }
    var edge = edgeOf(fromId, toId);
    if (edge && edge.kind === 'sea') {
      if (fp.b.shipyard) { atkMul *= 1.15; mods.push({ side: 'atk', text: '조선소 상륙 +15%' }); }
      else if (atkIsPlayer && S.weather === 'ashwind') { atkMul *= 1.08; mods.push({ side: 'atk', text: '재바람 항해 +8%' }); }
      else { atkMul *= 0.88; mods.push({ side: 'atk', text: '상륙 작전 −12%' }); }
      if (!atkIsPlayer && S.weather === 'ashwind') { atkMul *= 0.78; mods.push({ side: 'atk', text: '재바람에 돛이 흔들림 −22%' }); }
      if (tp.b.shipyard && defOwner === 'harzen') { defMul *= 1.12; mods.push({ side: 'def', text: '조선소 방비 +12%' }); }
    }
    if (atkIsPlayer && defOwner && S.diplo[defOwner] && S.diplo[defOwner].war) { atkMul *= 1.12; mods.push({ side: 'atk', text: '선전포고한 원수 +12%' }); }
    var atkScore = atkBase * Math.sqrt(atkMul), defScore = defBase * Math.sqrt(defMul);
    var winChance = 0;
    if (atkScore > 0 && defScore > 0) {
      var ap = Math.pow(atkScore, 2.2), dp = Math.pow(defScore, 2.2);
      winChance = ap / (ap + dp);
    } else if (atkScore > 0) winChance = 0.98;
    winChance = clamp(winChance, 0.02, 0.98);
    return { atkBase: atkBase, defBase: defBase, atkMul: atkMul, defMul: defMul, atkScore: atkScore, defScore: defScore, winChance: winChance, mods: mods, sea: !!(edge && edge.kind === 'sea') };
  }

  function autoResolve(est, send, defForce) {
    var atkWins = Math.random() < est.winChance;
    var as = Math.max(0.001, est.atkScore), ds = Math.max(0.001, est.defScore);
    if (atkWins) {
      var ratio = ds / as;
      var survFrac = clamp(0.80 - 0.25 * ratio, 0.32, 0.86);
      return { atkWins: true, atkSurv: ensureMin(scaleForce(send, survFrac), 3), defRem: zeroForce() };
    }
    var retFrac = clamp(0.34 * (as / ds), 0.08, 0.5);
    var lossFrac = clamp(0.42 * (as / ds), 0.12, 0.6);
    var defRem = scaleForce(defForce, 1 - lossFrac);
    if (total(defForce) >= 3 && total(defRem) < 1) defRem = ensureMin(zeroForce(), 1);
    return { atkWins: false, atkSurv: ensureMin(scaleForce(send, retFrac), 0), defRem: defRem };
  }

  function buildAttackSetup(fromId, toId, send, est, isPlayer) {
    var tp = prov(toId), fp = prov(fromId);
    var def = PIN[toId];
    return {
      provinceId: toId, title: def.name, terrain: pdef(toId).bt, terrainName: BATTLE_TERR[pdef(toId).bt],
      role: isPlayer ? 'attack' : 'defend',
      attackerName: houseName(fp.owner), defenderName: tp.owner ? houseName(tp.owner) : '민병대',
      playerForce: clone(send), enemyForce: clone(tp.g),
      playerHpMul: 1, playerDmgMul: est.atkMul, enemyHpMul: est.defMul, enemyDmgMul: 1,
      wallLevel: tp.b.wall || 0, gateHp: 130, gateMax: 130,
      enemyColor: tp.owner ? houseColor(tp.owner) : '#b9a88f', enemyGlow: '#ff9a5a'
    };
  }
  function buildDefenseSetup(toId, house, enemyForce, est) {
    var tp = prov(toId), def = PIN[toId];
    var gate = 130 + (tp.b.wall || 0) * 60;
    return {
      provinceId: toId, title: def.name, terrain: pdef(toId).bt, terrainName: BATTLE_TERR[pdef(toId).bt],
      role: 'defend', attackerName: houseName(house), defenderName: '하르젠 가',
      playerForce: clone(tp.g), enemyForce: clone(enemyForce),
      playerHpMul: est.defMul, playerDmgMul: 1, enemyHpMul: 1, enemyDmgMul: est.atkMul,
      wallLevel: tp.b.wall || 0, gateHp: gate, gateMax: gate,
      enemyColor: houseColor(house), enemyGlow: '#ff9a5a'
    };
  }

  /* ════════════════════ 지도 표식 ════════════════════ */
  var NS = 'http://www.w3.org/2000/svg';
  var edgeSvg = null, edgePaths = {}, marchLayer = null, damMark = null;

  function buildEdgeOverlay() {
    var world = MP.worldEl(); if (!world) return;
    var old = document.getElementById('edgeSvg'); if (old) old.remove();
    edgeSvg = document.createElementNS(NS, 'svg');
    edgeSvg.setAttribute('id', 'edgeSvg'); edgeSvg.setAttribute('class', 'edge-svg');
    edgeSvg.setAttribute('viewBox', '0 0 1344 756'); edgeSvg.setAttribute('aria-hidden', 'true');
    edgePaths = {};
    EDGES.forEach(function (e, i) {
      var edge = { id: 'e' + i, a: e[0], b: e[1], kind: e[2], dam: e[3] === 'dam' };
      var path = document.createElementNS(NS, 'path');
      path.setAttribute('d', edgeCurve(e[0], e[1], i));
      path.setAttribute('class', 'edge-base edge--' + e[2]);
      path.setAttribute('vector-effect', 'non-scaling-stroke');
      edgeSvg.appendChild(path);
      edgePaths[edge.id] = path;
    });
    // 암석 둑 붕괴 표식
    damMark = document.createElementNS(NS, 'g');
    damMark.setAttribute('id', 'damMark'); damMark.setAttribute('class', 'dam-mark');
    var pa = MP.pinPos('gorge'), pb = MP.pinPos('karvas');
    var mid = { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 };
    damMark.innerHTML = '<circle r="15" fill="rgba(14,10,8,.82)" stroke="rgba(224,121,61,.65)" stroke-width="1.2"/>' +
      '<path d="M-9 4 L-3 -6 L3 1 L8 -5 L10 5 L3 8 L-3 6 Z" fill="#2b1c14" stroke="#e0793d" stroke-width="1.2"/>' +
      '<path d="M-7 -2 L-2 -4 M3 -1 L7 1" stroke="#ffb066" stroke-width="1.2"/>' +
      '<path d="M-10 -10 L10 10" stroke="#c4412b" stroke-width="2.4" stroke-linecap="round"/>';
    damMark.setAttribute('transform', 'translate(' + mid.x.toFixed(1) + ',' + mid.y.toFixed(1) + ')');
    damMark.style.display = 'none';
    edgeSvg.appendChild(damMark);
    marchLayer = document.createElementNS(NS, 'g'); marchLayer.setAttribute('class', 'march-layer');
    edgeSvg.appendChild(marchLayer);
    var pinLayer = world.querySelector('#pinLayer');
    world.insertBefore(edgeSvg, pinLayer);
  }

  function edgeCurve(a, b, seed) {
    var pa = MP.pinPos(a), pb = MP.pinPos(b); if (!pa || !pb) return '';
    var dx = pb.x - pa.x, dy = pb.y - pa.y, len = Math.hypot(dx, dy) || 1;
    var bend = Math.min(34, len * 0.12) * (((seed || 0) % 2) ? 1 : -1);
    var cx = (pa.x + pb.x) / 2 - dy / len * bend, cy = (pa.y + pb.y) / 2 + dx / len * bend;
    return 'M' + pa.x + ' ' + pa.y + ' Q ' + cx.toFixed(1) + ' ' + cy.toFixed(1) + ' ' + pb.x + ' ' + pb.y;
  }

  function updateEdgeOverlay() {
    if (!edgeSvg) return;
    EDGES.forEach(function (e, i) {
      var path = edgePaths['e' + i]; if (!path) return;
      var edge = { id: 'e' + i, a: e[0], b: e[1], dam: e[3] === 'dam' };
      var cls = 'edge-base edge--' + e[2];
      var severed = edge.dam && !!S.flags.dam;
      if (severed) cls += ' is-severed';
      if (UI.selected && (edge.a === UI.selected || edge.b === UI.selected)) {
        var other = edge.a === UI.selected ? edge.b : edge.a;
        var canAct = ownerOf(UI.selected) === 'harzen' && !prov(UI.selected).acted && total(prov(UI.selected).g) > 0;
        if (severed) cls += ' is-cut';
        else if (canAct) cls += ownerOf(other) === 'harzen' ? ' is-target-ally' : ' is-target-enemy';
      }
      path.setAttribute('class', cls);
    });
    if (damMark) damMark.style.display = S.flags.dam ? '' : 'none';
  }

  function refreshMarks() {
    MP.clearPinMarks();
    if (!S) return;
    var canAct = UI.selected && ownerOf(UI.selected) === 'harzen' && !prov(UI.selected).acted && total(prov(UI.selected).g) > 0;
    ORDER.forEach(function (id) {
      var p = S.provinces[id];
      var marks = { selected: UI.selected === id, acted: p.owner === 'harzen' && p.acted && total(p.g) > 0 };
      if (UI.selected && id !== UI.selected && canAct && isAdjacent(UI.selected, id)) {
        marks.target = p.owner === 'harzen' ? 'ally' : 'enemy';
      }
      if (id === 'gorge' && S.flags.dam) marks.severed = true;
      MP.setPinMarks(id, marks);
    });
    updateEdgeOverlay();
  }

  function applyMapState() {
    ORDER.forEach(function (id) { MP.setPinOwner(id, S.provinces[id].owner); });
    MP.setWeather(S.weather === 'ashwind');
    MP.setBattlePin(null);
    refreshMarks();
  }

  function showMarch(fromId, toId, color, opts) {
    if (!marchLayer) return;
    opts = opts || {};
    var pa = MP.pinPos(fromId), pb = MP.pinPos(toId); if (!pa || !pb) return;
    var d = edgeCurve(fromId, toId, 0);
    var path = document.createElementNS(NS, 'path');
    path.setAttribute('d', d); path.setAttribute('fill', 'none');
    path.setAttribute('stroke', color || '#c4412b');
    path.setAttribute('stroke-width', opts.width || 3.4);
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-dasharray', '12 9');
    path.setAttribute('class', 'march-path');
    path.setAttribute('vector-effect', 'non-scaling-stroke');
    marchLayer.appendChild(path);
    // 화살촉
    var dx = pb.x - pa.x, dy = pb.y - pa.y, len = Math.hypot(dx, dy) || 1;
    var ux = dx / len, uy = dy / len;
    var ang = Math.atan2(uy, ux);
    var head = document.createElementNS(NS, 'polygon');
    var hx = pb.x, hy = pb.y, s = opts.size || 11;
    var pts = [[hx, hy], [hx - Math.cos(ang - 0.45) * s, hy - Math.sin(ang - 0.45) * s], [hx - Math.cos(ang + 0.45) * s, hy - Math.sin(ang + 0.45) * s]];
    head.setAttribute('points', pts.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' '));
    head.setAttribute('fill', color || '#c4412b'); head.setAttribute('class', 'march-head');
    marchLayer.appendChild(path); marchLayer.appendChild(head);
    setTimeout(function () { if (path.parentNode) path.parentNode.removeChild(path); if (head.parentNode) head.parentNode.removeChild(head); }, opts.ms || 1500);
  }

  function stampPin(id) {
    var el = document.querySelector('.pin[data-pin="' + id + '"]'); if (!el) return;
    el.classList.remove('is-stamp'); void el.offsetWidth; el.classList.add('is-stamp');
    setTimeout(function () { el.classList.remove('is-stamp'); }, 1000);
  }

  /* ════════════════════ HUD ════════════════════ */
  var prevHud = null;
  function updateHud() {
    if (!S) return;
    var mine = playerProvinces();
    var troops = playerTroops();
    var res = $('tbRes');
    if (res && !res.children.length) {
      res.innerHTML =
        '<span class="res" data-res="troops"><span class="res-ic">' + ui('swordCross') + '</span><span class="res-lab">병력</span><b class="res-val" id="res-troops">0</b></span>' +
        '<span class="res" data-res="gold"><span class="res-ic">' + ui('coin') + '</span><span class="res-lab">금화</span><b class="res-val" id="res-gold">0</b></span>' +
        '<span class="res" data-res="obsidian"><span class="res-ic">' + ui('obsidian') + '</span><span class="res-lab">흑요석</span><b class="res-val" id="res-obsidian">0</b></span>' +
        '<span class="res" data-res="intel"><span class="res-ic">' + ui('intel') + '</span><span class="res-lab">첩보</span><b class="res-val" id="res-intel">0</b></span>';
    }
    var vals = { troops: troops, gold: S.gold, obsidian: S.obsidian, intel: S.intel };
    ['troops', 'gold', 'obsidian', 'intel'].forEach(function (k) {
      var el = $('res-' + k); if (!el) return;
      var v = vals[k];
      if (el.textContent !== String(v)) {
        if (prevHud && prevHud[k] !== v) {
          el.classList.remove('flash-up', 'flash-down'); void el.offsetWidth;
          el.classList.add(v > prevHud[k] ? 'flash-up' : 'flash-down');
        }
        el.textContent = v;
      }
    });
    prevHud = vals;
    var ch = $('tbChapter'); if (ch) ch.textContent = '턴 ' + S.turn + ' · 영토 ' + mine.length + ' / 17';
    var w = $('tbWeather');
    if (w) {
      if (S.weather === 'ashwind') { w.className = 'tb-weather is-ash'; w.innerHTML = ui('wind') + '<span>재바람</span>'; }
      else { w.className = 'tb-weather'; w.innerHTML = ui('sun') + '<span>맑은 하늘</span>'; }
    }
    updateTurnBar();
  }

  function updateTurnBar() {
    var btn = $('btnEndTurn'); if (!btn) return;
    btn.disabled = !!UI.busy;
    btn.classList.toggle('is-busy', !!UI.busy);
    var sub = $('turnSub');
    if (sub) sub.textContent = UI.busy ? '적군이 움직이고 있다' : '턴 ' + (S ? S.turn : 1);
  }

  /* ════════════════════ 영토 낱장 ════════════════════ */
  function garrisonHtml(id) {
    var p = prov(id), reveal = p.owner === 'harzen' || !p.owner || playerHasSpy();
    var rows = ['spear', 'archer', 'heavy'].map(function (t) {
      var v = p.g[t] || 0;
      var txt = reveal ? String(v) : (v <= 0 ? '0' : '약 ' + Math.max(10, Math.round(v / 10) * 10));
      return '<span class="gar-chip"><span class="gar-ic">' + ui(TYPE_ICON[t]) + '</span><span class="gar-lab">' + TYPE_NAME[t] + '</span><b>' + txt + '</b></span>';
    }).join('');
    var note = '';
    if (!reveal) note = '<div class="pd-note">첩보 탑을 세우면 적의 병력 수가 정확히 보인다.</div>';
    return '<div class="gar-row">' + rows + '</div>' + note;
  }

  function costHtml(cost) {
    return Object.keys(cost).map(function (k) {
      var have = k === 'gold' ? S.gold : k === 'obsidian' ? S.obsidian : S.intel;
      var lack = have < cost[k];
      return '<span class="cost-chip' + (lack ? ' is-lack' : '') + '">' + (k === 'gold' ? '금화' : k === 'obsidian' ? '흑요석' : '첩보') + ' ' + cost[k] + '</span>';
    }).join('');
  }
  function canAfford(cost) {
    return Object.keys(cost).every(function (k) {
      var have = k === 'gold' ? S.gold : k === 'obsidian' ? S.obsidian : S.intel;
      return have >= cost[k];
    });
  }

  function buildingRows(id) {
    var p = prov(id), d = pdef(id), mine = p.owner === 'harzen';
    var html = '';
    BUILD_ORDER.forEach(function (key) {
      var B = BUILDINGS[key]; var lv = p.b[key] || 0;
      if (!mine && lv <= 0) return; // 남의 영토는 지어진 것만 보여 준다
      var maxed = lv >= B.max;
      var coastalBlock = B.coastal && !d.coast;
      var cost = maxed ? null : B.cost(lv);
      var afford = cost ? canAfford(cost) : false;
      var lvTxt = B.max > 1 ? ('<span class="bld-lv">' + (lv >= 1 ? 'I' : '') + (lv >= 2 ? ' II' : '') + (lv === 0 ? '없음' : '') + '</span>') : (lv ? '<span class="bld-lv">지음</span>' : '<span class="bld-lv">없음</span>');
      var side = '';
      if (mine) {
        if (maxed) side = '<span class="bld-done">' + ui('check') + '최고</span>';
        else if (coastalBlock) side = '<span class="bld-no">바닷가에만</span>';
        else side = '<span class="bld-cost">' + costHtml(cost) + '</span><button type="button" class="build-medal' + (afford ? '' : ' is-poor') + '" data-build="' + key + '" aria-label="' + B.name + (key === 'wall' && lv > 0 ? ' 올리기' : ' 짓기') + '" title="' + B.name + (key === 'wall' && lv > 0 ? ' 올리기' : ' 짓기') + '"' + (afford ? '' : ' disabled') + '>' + ui('plus') + '</button>';
      }
      html += '<div class="bld-row' + (lv ? ' is-built' : '') + '">' +
        '<span class="bld-ic">' + ui(B.icon) + '</span>' +
        '<div class="bld-main"><div class="bld-name">' + B.name + ' ' + lvTxt + '</div><div class="bld-desc">' + B.desc + '</div></div>' +
        '<div class="bld-side">' + side + '</div></div>';
    });
    return html;
  }

  function drawerHtml(id) {
    var p = prov(id), d = pdef(id), pin = PIN[id];
    var owner = p.owner, house = owner ? HOUSES[owner] : null;
    var mine = owner === 'harzen';
    var canAct = mine && !p.acted && total(p.g) > 0;
    var inc = incomeOf(id);
    var html = '<div class="pd-sheet sheet"><div class="sheet-in"><div class="pd-body">';
    html += '<div class="pd-head"><span class="pd-crest">' + crest(owner || 'landmark') + '</span>' +
      '<div class="pd-title"><h3 class="pd-name">' + esc(pin.name) + '</h3>' +
      '<div class="pd-meta">' + esc(pin.region) + ' · ' + esc(BATTLE_TERR[d.bt]) + (d.capital ? ' · 수도' : '') + '</div>' +
      '<div class="pd-owner' + (mine ? ' is-mine' : owner ? ' is-rival' : ' is-free') + '">' + esc(house ? house.name : '어느 가문의 땅도 아님') + (owner && !mine ? ' · ' + navLabel(relOf(owner)) : '') + '</div></div>' +
      '<button type="button" class="pd-close" id="pdClose" aria-label="닫기">' + ui('close') + '</button></div>';
    if (pin.desc) html += '<p class="pd-desc">' + esc(pin.desc) + '</p>';
    // 병력
    html += '<div class="pd-sec"><div class="pd-sec-h">주둔 병력 <b>' + total(p.g) + '명</b></div>' + garrisonHtml(id) + '</div>';
    // 수입
    html += '<div class="pd-sec"><div class="pd-sec-h">턴당 수입</div><div class="inc-row">' +
      '<span class="inc-chip">' + ui('coin') + '금화 +' + inc.gold + '</span>' +
      '<span class="inc-chip">' + ui('obsidian') + '흑요석 +' + inc.obsidian + '</span>' +
      '<span class="inc-chip">' + ui('intel') + '첩보 +' + inc.intel + '</span>' +
      '<span class="inc-chip">' + ui('swordCross') + '증원 +' + reinforceOf(id) + '</span></div></div>';
    // 건설
    html += '<div class="pd-sec"><div class="pd-sec-h">' + (mine ? '건설 · 단련' : '지어진 것') + '</div><div class="bld-list">' + buildingRows(id) + '</div></div>';
    // 행동
    if (mine) {
      html += '<div class="pd-acts">' +
        (canAct
          ? '<p class="pd-hint">' + ui('target') + '<span>지도에서 <b>금빛 고리</b>가 켜진 이웃 영토를 누르면 병력을 옮기거나 공격한다.</span></p>'
          : (total(p.g) <= 0
            ? '<p class="pd-hint is-warn">' + ui('hourglass') + '<span>주둔 병력이 없어 움직일 수 없다. 턴이 지나면 증원된다.</span></p>'
            : '<p class="pd-hint is-dim">' + ui('hourglass') + '<span>이 주둔군은 이번 턴에 이미 한 몫을 했다. 다음 턴에 다시 움직인다.</span></p>')) +
        '<button type="button" class="link-btn pd-deselect" id="pdDeselect">선택 해제</button></div>';
    } else if (owner) {
      html += '<div class="pd-acts"><p class="pd-hint is-dim">' + ui('diplomacy') + '<span>' + esc((HOUSES[owner].ruler || '') + ' · ' + HOUSES[owner].title) + '</span></p></div>';
    }
    html += '</div></div></div>';
    return html;
  }

  function renderDrawer() {
    var dr = $('provDrawer'); if (!dr) return;
    if (!UI.selected || !S) { dr.classList.add('hidden'); dr.innerHTML = ''; return; }
    dr.innerHTML = drawerHtml(UI.selected);
    dr.classList.remove('hidden');
    var cl = $('pdClose'); if (cl) cl.addEventListener('click', function () { AU.sfx('tap'); deselect(); });
    var ds = $('pdDeselect'); if (ds) ds.addEventListener('click', function () { AU.sfx('tap'); deselect(); });
    Array.prototype.forEach.call(dr.querySelectorAll('[data-build]'), function (b) {
      b.addEventListener('click', function () { build(UI.selected, b.getAttribute('data-build')); });
    });
  }

  function select(id) {
    var changed = UI.selected !== id;
    UI.selected = id;
    renderDrawer();
    if (changed) {
      var portrait = window.innerWidth < window.innerHeight * 0.95;
      if (portrait) {
        // 세로 화면: 아래 시트에 가리지 않는 위쪽 지도 영역으로 핀을 데려온다
        var top = $('topbar'); var th = (top && getComputedStyle(top).display !== 'none') ? top.offsetHeight : 0;
        MP.pinToScreen(id, window.innerWidth * 0.5, th + 205);
      } else {
        // 가로 화면: 왼쪽 낱장 바깥 빈 영역 가운데로 핀과 이웃이 들어오게
        MP.focusPin(id, { zoom: 1.0 });
      }
    }
    refreshMarks();
  }
  function deselect() {
    UI.selected = null;
    var dr = $('provDrawer'); if (dr) { dr.classList.add('hidden'); dr.innerHTML = ''; }
    if (MP.clearActive) MP.clearActive();
    if (S) { refreshMarks(); MP.resetGameView(); }
  }

  /* ════════════════════ 건설 ════════════════════ */
  function build(id, key) {
    if (UI.busy) return;
    var p = prov(id), B = BUILDINGS[key], d = pdef(id);
    if (p.owner !== 'harzen') return;
    var lv = p.b[key] || 0;
    if (lv >= B.max) { App.showToast('이미 최고 단계다'); return; }
    if (B.coastal && !d.coast) { App.showToast('바닷가 영토에만 지을 수 있다'); return; }
    var cost = B.cost(lv);
    if (!canAfford(cost)) { App.showToast('자원이 모자란다'); AU.sfx('tap'); return; }
    if (cost.gold) S.gold -= cost.gold;
    if (cost.obsidian) S.obsidian -= cost.obsidian;
    if (cost.intel) S.intel -= cost.intel;
    p.b[key] = lv + 1;
    var msg = PIN[id].name + '에서 ' + B.name + (key === 'wall' ? ' ' + (lv + 1) + '단으로 올렸다' : josa(B.name, '을', '를') + ' 지었다');
    S.chronicle.push({ turn: S.turn, title: '건설', text: msg });
    AU.sfx(key === 'wall' ? 'seal' : key === 'forge' ? 'clash' : 'page');
    App.showToast(msg);
    MP.pulsePin(id);
    writeSave();
    updateHud();
    renderDrawer();
    refreshMarks();
  }

  /* ════════════════════ 핀 클릭 ════════════════════ */
  function onPin(id) {
    if (!S || UI.busy || (window.AshuraBattle && window.AshuraBattle.active())) return;
    if (App && App.isModalOpen()) return;
    if (UI.selected && UI.selected !== id) {
      var sp = prov(UI.selected);
      if (sp.owner === 'harzen' && !sp.acted && total(sp.g) > 0 && isAdjacent(UI.selected, id)) {
        if (ownerOf(id) === 'harzen') { AU.sfx('page'); openTransfer(UI.selected, id); return; }
        AU.sfx('page'); openAttack(UI.selected, id); return;
      }
    }
    if (UI.selected === id) { AU.sfx('tap'); deselect(); return; }
    AU.sfx('tap'); select(id);
  }

  /* ════════════════════ 이동 모달 ════════════════════ */
  function openTransfer(fromId, toId) {
    var fp = prov(fromId), tp = prov(toId);
    var max = total(fp.g); if (max <= 0) return;
    var frac = 0.5;
    function render() {
      var send = scaleForce(fp.g, frac);
      if (total(send) < 1) send = { spear: Math.min(fp.g.spear, 1), archer: 0, heavy: 0 };
      var body = '<div class="mv-head">' +
        '<div class="mv-side"><span class="mv-crest">' + crest('harzen') + '</span><div><b>' + PIN[fromId].name + '</b><small>보내는 곳 · ' + max + '명</small></div></div>' +
        '<span class="mv-arrow">' + ui('retreat') + '</span>' +
        '<div class="mv-side"><span class="mv-crest">' + crest('harzen') + '</span><div><b>' + PIN[toId].name + '</b><small>받는 곳 · ' + total(tp.g) + '명</small></div></div></div>';
      body += '<div class="mv-slider"><label for="mvRange">보낼 병력 <b>' + fracLabel(frac, max) + '</b></label>' +
        '<input type="range" id="mvRange" min="10" max="100" step="10" value="' + Math.round(frac * 100) + '" aria-label="보낼 병력 비율">' +
        '<div class="mv-quick">' + quickTabs([['0.5', '반절'], ['1', '전력']], frac) + '</div></div>';
      body += '<div class="force-prev"><span class="fchip">' + ui('spear') + '창병 <b>' + send.spear + '</b></span><span class="fchip">' + ui('bow') + '궁수 <b>' + send.archer + '</b></span><span class="fchip">' + ui('armor') + '중갑 <b>' + send.heavy + '</b></span>' +
        '<span class="fchip fchip--tot">보냄 <b>' + total(send) + '</b>명</span></div>';
      body += '<div class="m-actions"><button type="button" class="stamp-btn" id="mvGo">' + ui('seal') + '이동한다</button>' +
        '<button type="button" class="link-btn" id="mvCancel">그만둔다</button>' +
        '<button type="button" class="link-btn" id="mvSwitch">' + PIN[toId].name + ' 선택하기</button></div>';
      App.openModal({
        name: 'transfer', title: '병력 이동', body: body, onOpen: function (b) {
          var rg = b.querySelector('#mvRange');
          rg.addEventListener('input', function () { frac = parseInt(rg.value, 10) / 100; render(); });
          Array.prototype.forEach.call(b.querySelectorAll('.quick-btn'), function (q) {
            q.addEventListener('click', function () { frac = parseFloat(q.getAttribute('data-f')); render(); });
          });
          b.querySelector('#mvGo').addEventListener('click', function () { doTransfer(fromId, toId, frac); });
          b.querySelector('#mvCancel').addEventListener('click', function () { App.closeModal(); });
          b.querySelector('#mvSwitch').addEventListener('click', function () { App.closeModal(true); select(toId); });
        }
      });
    }
    render();
  }
  function quickTabs(defs, frac) {
    return defs.map(function (d) {
      var on = Math.abs(frac - parseFloat(d[0])) < 0.001;
      return '<button type="button" class="quick-btn' + (on ? ' is-on' : '') + '" data-f="' + d[0] + '" aria-pressed="' + on + '">' + d[1] + '</button>';
    }).join('');
  }
  function fracLabel(frac, max) {
    return Math.round(frac * 100) + '% (' + Math.max(1, Math.round(max * frac)) + '명)';
  }
  function doTransfer(fromId, toId, frac) {
    var fp = prov(fromId), tp = prov(toId);
    var send = scaleForce(fp.g, frac);
    if (total(send) < 1) { App.showToast('보낼 병력이 없다'); return; }
    fp.g = subForce(fp.g, send); fp.acted = true;
    tp.g = addForce(tp.g, send);
    App.closeModal(true);
    AU.sfx('march');
    showMarch(fromId, toId, '#e6c684', { ms: 1200 });
    MP.pulsePin(toId);
    S.chronicle.push({ turn: S.turn, title: '이동', text: PIN[fromId].name + ' → ' + PIN[toId].name + ' ' + total(send) + '명' });
    App.showToast(PIN[toId].name + josa(PIN[toId].name, '으로', '로') + ' ' + total(send) + '명을 보냈다');
    deselect(); writeSave(); updateHud();
  }

  /* ════════════════════ 공격 모달 ════════════════════ */
  function openAttack(fromId, toId) {
    var fp = prov(fromId), tp = prov(toId), fpin = PIN[fromId], tpin = PIN[toId];
    var max = total(fp.g); if (max <= 0) return;
    var frac = 1;
    function render() {
      var send = scaleForce(fp.g, frac);
      if (total(send) < 1) send = { spear: Math.min(fp.g.spear, 1), archer: 0, heavy: 0 };
      var est = estimateBattle(fromId, toId, send);
      var reveal = !tp.owner || playerHasSpy();
      var wc = Math.round(est.winChance * 100);
      var defOwner = tp.owner;
      var warn = '';
      if (defOwner && S.diplo[defOwner].ally) warn = '<div class="atk-warn">' + ui('wind') + '동맹을 배신하는 공격이다. 동맹은 깨지고 호감이 크게 떨어진다.</div>';
      else if (defOwner && S.diplo[defOwner].napUntil >= S.turn) warn = '<div class="atk-warn">' + ui('wind') + '불가침을 깨는 공격이다. 호감이 크게 떨어진다.</div>';
      var body = '<div class="atk-head">' +
        '<div class="atk-side"><span class="atk-crest">' + crest('harzen') + '</span><div><b>' + esc(fpin.name) + '</b><small>공격 · 하르젠 가</small></div></div>' +
        '<span class="atk-vs">' + ui('swordCross') + '</span>' +
        '<div class="atk-side atk-side--def"><span class="atk-crest">' + crest(defOwner || 'landmark') + '</span><div><b>' + esc(tpin.name) + '</b><small>' + esc(houseName(defOwner)) + ' · 수비</small></div></div></div>';
      body += warn;
      body += '<div class="atk-sec"><div class="atk-sec-h">보낼 병력 <b>' + total(send) + '명</b> <small>/ ' + max + '명</small></div>' +
        '<input type="range" id="atkRange" min="10" max="100" step="10" value="' + Math.round(frac * 100) + '" aria-label="보낼 병력 비율">' +
        '<div class="mv-quick">' + quickTabs([['1', '전력'], ['0.5', '반절'], ['0.3', '3할']], frac) + '</div>' +
        '<div class="force-prev"><span class="fchip">' + ui('spear') + '창병 <b>' + send.spear + '</b></span><span class="fchip">' + ui('bow') + '궁수 <b>' + send.archer + '</b></span><span class="fchip">' + ui('armor') + '중갑 <b>' + send.heavy + '</b></span></div></div>';
      var dg = ['spear', 'archer', 'heavy'].map(function (t) {
        var v = tp.g[t] || 0;
        return '<span class="fchip fchip--def">' + ui(TYPE_ICON[t]) + TYPE_NAME[t] + ' <b>' + (reveal ? v : (v ? '약 ' + Math.max(10, Math.round(v / 10) * 10) : 0)) + '</b></span>';
      }).join('');
      body += '<div class="atk-sec"><div class="atk-sec-h">수비 병력 <b>' + (reveal ? total(tp.g) + '명' : '약 ' + Math.round(total(tp.g) / 10) * 10 + '명') + '</b>' + (reveal ? '' : ' <small>· 첩보 탑을 세우면 정확히 보인다</small>') + '</div><div class="force-prev">' + dg + '</div>' +
        '<div class="mod-row">' + est.mods.map(function (m) { return '<span class="mod-chip mod--' + m.side + '">' + (m.side === 'atk' ? '공격 ' : '수비 ') + esc(m.text) + '</span>'; }).join('') + '</div></div>';
      body += '<div class="wc-box wc--' + (wc >= 70 ? 'good' : wc >= 45 ? 'even' : 'bad') + '"><span class="wc-lab">자동 전투 승산</span><b class="wc-num">' + wc + '<small>%</small></b><span class="wc-note">직접 지휘하면 지휘관 전술로 뒤집을 수 있다</span></div>';
      body += '<div class="m-actions atk-btns"><button type="button" class="stamp-btn" id="atkManual">' + ui('sword') + '직접 지휘</button>' +
        '<button type="button" class="stamp-btn stamp-btn--brass" id="atkAuto">' + ui('crown') + '자동 전투</button>' +
        '<button type="button" class="link-btn" id="atkCancel">그만둔다</button></div>';
      App.openModal({
        name: 'attack', title: '공격 — ' + tpin.name, body: body, onOpen: function (b) {
          var rg = b.querySelector('#atkRange');
          rg.addEventListener('input', function () { frac = parseInt(rg.value, 10) / 100; render(); });
          Array.prototype.forEach.call(b.querySelectorAll('.quick-btn'), function (q) {
            q.addEventListener('click', function () { frac = parseFloat(q.getAttribute('data-f')); render(); });
          });
          b.querySelector('#atkManual').addEventListener('click', function () { launchPlayerAttack(fromId, toId, scaleForce(fp.g, frac), 'manual'); });
          b.querySelector('#atkAuto').addEventListener('click', function () { launchPlayerAttack(fromId, toId, scaleForce(fp.g, frac), 'auto'); });
          b.querySelector('#atkCancel').addEventListener('click', function () { App.closeModal(); });
        }
      });
    }
    render();
  }

  function onAttackHouse(house) {
    if (!house) return;
    var d = S.diplo[house]; if (!d) return;
    var betrayed = false;
    if (d.ally) { d.ally = false; d.napUntil = 0; betrayed = true; adjustRel(house, -45); }
    else if (d.napUntil >= S.turn) { d.napUntil = 0; betrayed = true; adjustRel(house, -35); }
    else adjustRel(house, -25);
    d.payUntil = 0;
    if (betrayed && !S.flags.betrayed) { S.flags.betrayed = true; }
  }

  function launchPlayerAttack(fromId, toId, send, mode) {
    if (UI.busy) return;
    var fp = prov(fromId), tp = prov(toId);
    if (total(send) < 1 || total(send) > total(fp.g)) { App.showToast('보낼 병력이 모자란다'); return; }
    var est = estimateBattle(fromId, toId, send);
    var prevOwner = tp.owner;
    App.closeModal(true);
    fp.g = subForce(fp.g, send); fp.acted = true;
    var isManual = mode === 'manual';
    S.stats.isManualLast = isManual;
    onAttackHouse(prevOwner);
    deselect();
    UI.busy = true; updateHud(); refreshMarks();
    writeSave(false);

    if (!isManual) {
      S.stats.auto++;
      AU.sfx('march'); showMarch(fromId, toId, '#c4412b', { ms: 1200 });
      var out = autoResolve(est, send, tp.g);
      setTimeout(function () {
        UI.busy = false;
        if (out.atkWins) finishConquest(fromId, toId, out.atkSurv, 'auto', null);
        else finishAttackRepelled(fromId, toId, send, out.atkSurv, 'auto', null, out.defRem);
      }, 620);
      return;
    }
    S.stats.manual++;
    var setup = buildAttackSetup(fromId, toId, send, est, true);
    MP.setPinsLocked(true);
    if (App.setModalLock) App.setModalLock(false);
    AU.setMood('battle');
    window.AshuraBattle.start(setup, function (res) {
      MP.setPinsLocked(false);
      AU.setMood('council');
      UI.busy = false;
      var surv = ensureMin(res.survivors, res.retreat ? 0 : 1);
      if (res.victory) {
        finishConquest(fromId, toId, surv, 'manual', res);
      } else {
        finishAttackRepelled(fromId, toId, send, surv, 'manual', res, null);
      }
      updateHud();
    });
  }

  function finishConquest(fromId, toId, survivors, mode, res) {
    var tp = prov(toId), prevOwner = tp.owner;
    tp.owner = 'harzen';
    tp.g = ensureMin(survivors, 5);
    tp.acted = true;
    S.stats.conquered++; S.stats.battlesWon++;
    var msg = PIN[fromId].name + '에서 ' + PIN[toId].name + josa(PIN[toId].name, '을', '를') + ' 쳐들어가 손에 넣었다(' + (mode === 'manual' ? '직접 지휘' : '자동 전투') + '), ' + total(tp.g) + '명이 남았다';
    S.chronicle.push({ turn: S.turn, title: '함락', text: msg });
    MP.setPinOwner(toId, 'harzen');
    MP.pulsePin(toId); stampPin(toId);
    showMarch(fromId, toId, '#e0b45c', { ms: 1300, width: 4 });
    AU.sfx('horn');
    App.showToast(PIN[toId].name + josa(PIN[toId].name, '을', '를') + ' 손에 넣었다 — 하르젠의 깃발이 꽂혔다', 2600);
    // 가문 멸망 확인
    if (prevOwner && !hasProvinces(prevOwner)) onHouseFallen(prevOwner, true);
    // 사건 카드
    if (!S.flags.firstConquest) { S.flags.firstConquest = true; queueEvent('firstConquest', toId); }
    writeSave(); updateHud(); refreshMarks();
    afterActionCheck();
  }
  function finishAttackRepelled(fromId, toId, send, survivors, mode, res, defRem) {
    var fp = prov(fromId), tp = prov(toId);
    fp.g = addForce(fp.g, survivors);
    if (defRem) tp.g = ensureMin(defRem, 1);
    S.stats.battlesLost++;
    var msg = PIN[toId].name + josa(PIN[toId].name, '을', '를') + ' 뚫지 못했다(' + (mode === 'manual' ? '직접 지휘' : '자동 전투') + '), ' + total(survivors) + '명이 돌아왔다';
    S.chronicle.push({ turn: S.turn, title: '격퇴', text: msg });
    AU.sfx('ember');
    App.showToast(PIN[toId].name + josa(PIN[toId].name, '을', '를') + ' 뚫지 못했다 — ' + total(survivors) + '명이 돌아왔다', 2400);
    writeSave(); updateHud(); refreshMarks();
    afterActionCheck();
  }

  function onHouseFallen(house, byPlayer) {
    S.flags['fallen_' + house] = true;
    S.chronicle.push({ turn: S.turn, title: '멸망', text: houseName(house) + '의 깃발이 지도에서 사라졌다' });
    App.showToast(houseName(house) + '의 깃발이 지도에서 사라졌다', 2600);
    if (!S.flags.firstFall) { S.flags.firstFall = true; queueEvent('firstFall', house); }
  }

  /* ════════════════════ 외교 ════════════════════ */
  function allyAllowed(h) { return !S.diplo[h].war && !S.diplo[h].ally && relOf(h) >= 40; }
  function napAllowed(h) { return !S.diplo[h].ally && S.diplo[h].napUntil < S.turn && !S.diplo[h].war && relOf(h) >= 5; }

  function flashHtml() {
    if (!UI.flash) return '';
    var m = UI.flash; UI.flash = '';
    return '<div class="m-flash">' + ui('seal') + '<span>' + esc(m) + '</span></div>';
  }

  function openDiplomacy() {
    if (!S || UI.busy) return;
    var html = flashHtml() + '<p class="m-note">다섯 대륙의 가문과 손을 잡거나 등을 돌린다. 동맹은 턴마다 금화 5를 보태고, 불가침과 조공은 정해진 턴 동안 적의 칼을 거둔다. 뒤에서 무기를 들면 신뢰는 무너진다.</p>';
    RIVALS.forEach(function (h) {
      var H = HOUSES[h], rel = relOf(h), d = S.diplo[h];
      var alive = hasProvinces(h);
      var st = [];
      if (d.ally) st.push('<span class="dip-st is-ally">' + ui('alliance') + '동맹</span>');
      if (d.napUntil >= S.turn) st.push('<span class="dip-st">' + ui('scroll') + '불가침 · 턴 ' + d.napUntil + '까지</span>');
      if (d.payUntil >= S.turn) st.push('<span class="dip-st">' + ui('coin') + '조공 중 · 턴 ' + d.payUntil + '까지</span>');
      if (d.war) st.push('<span class="dip-st is-war">' + ui('sword') + '전쟁 중</span>');
      if (!alive) st.push('<span class="dip-st is-dead">' + ui('lock') + '깃발이 사라짐</span>');
      var w = Math.abs(rel) / 2, left = rel >= 0 ? 50 : 50 - w;
      html += '<div class="h-row dip-row' + (alive ? '' : ' is-dead') + '" data-house="' + h + '">' +
        '<span class="h-crest">' + crest(h) + '</span>' +
        '<div class="h-info"><div class="h-name">' + esc(H.name) + '<small>' + esc(H.ruler) + ' · ' + esc(H.title) + '</small></div>' +
        '<div class="h-desc">' + esc(H.desc) + '</div>' +
        '<div class="stance"><div class="st-bar"><i class="st-fill' + (rel >= 0 ? ' pos' : '') + '" style="left:' + left.toFixed(1) + '%;width:' + w.toFixed(1) + '%"></i></div>' +
        '<span class="st-label">' + navLabel(rel) + '</span><span class="st-num">' + rel + '</span></div>' +
        '<div class="dip-status">' + (st.length ? st.join('') : '<span class="dip-st is-none">맺은 약속 없음</span>') + '</div>' +
        (alive ? '<div class="dip-actions">' +
          '<button type="button" class="dip-btn' + (allyAllowed(h) && S.gold >= 20 ? ' is-ok' : '') + '" data-dip="ally" data-h="' + h + '"' + (allyAllowed(h) && S.gold >= 20 ? '' : ' disabled') + '>' + ui('alliance') + '동맹 <small>호감 40 · 금화 20</small></button>' +
          '<button type="button" class="dip-btn' + (napAllowed(h) && S.gold >= 15 ? ' is-ok' : '') + '" data-dip="nap" data-h="' + h + '"' + (napAllowed(h) && S.gold >= 15 ? '' : ' disabled') + '>' + ui('scroll') + '불가침 <small>호감 5 · 금화 15</small></button>' +
          '<button type="button" class="dip-btn' + (!d.ally && !d.war && d.tributeTurn !== S.turn && S.gold >= 25 ? ' is-ok' : '') + '" data-dip="tribute" data-h="' + h + '"' + (!d.ally && !d.war && d.tributeTurn !== S.turn && S.gold >= 25 ? '' : ' disabled') + '>' + ui('coin') + '조공 <small>금화 25 · 호감 +20</small></button>' +
          '<button type="button" class="dip-btn dip-btn--war' + (!d.war ? '' : '') + '" data-dip="war" data-h="' + h + '"' + (d.war ? ' disabled' : '') + '>' + ui('sword') + '선전포고</button>' +
          '<button type="button" class="dip-btn dip-btn--envoy" data-dip="envoy" data-h="' + h + '">사절의 말</button>' +
          '</div>' : '') +
        '</div></div>';
    });
    App.openModal({
      name: 'diplomacy', title: '외교 — 다섯 대륙의 눈', body: html, onOpen: function (b) {
        Array.prototype.forEach.call(b.querySelectorAll('[data-dip]'), function (btn) {
          btn.addEventListener('click', function () {
            var act = btn.getAttribute('data-dip'), h = btn.getAttribute('data-h');
            if (act === 'envoy') { AU.sfx('page'); openEnvoy(h); return; }
            if (act === 'ally') doAlly(h);
            else if (act === 'nap') doNap(h);
            else if (act === 'tribute') doTribute(h);
            else if (act === 'war') confirmWar(h);
          });
        });
      }
    });
  }

  function doAlly(h) {
    if (!allyAllowed(h) || S.gold < 20) return;
    S.gold -= 20; var d = S.diplo[h]; d.ally = true; d.napUntil = 0; d.war = false;
    adjustRel(h, 5);
    S.chronicle.push({ turn: S.turn, title: '동맹', text: hWith(h) + ' 동맹을 맺었다' });
    AU.sfx('seal');
    UI.flash = hWith(h) + ' 동맹을 맺었다 — 턴마다 금화 +5, 서로는 치지 않는다';
    if (!S.flags.firstAlly) { S.flags.firstAlly = true; queueEvent('firstAlly', h); }
    writeSave(); updateHud();
    openDiplomacy();
    afterActionCheck();
  }
  function doNap(h) {
    if (!napAllowed(h) || S.gold < 15) return;
    S.gold -= 15; var d = S.diplo[h]; d.napUntil = S.turn + 5; d.war = false;
    adjustRel(h, 6);
    S.chronicle.push({ turn: S.turn, title: '불가침', text: hWith(h) + ' 5턴 불가침을 맺었다' });
    AU.sfx('page');
    UI.flash = hWith(h) + ' 불가침 — 턴 ' + d.napUntil + '까지 서로 공격하지 않는다';
    writeSave(); updateHud();
    openDiplomacy();
    afterActionCheck();
  }
  function doTribute(h) {
    var d = S.diplo[h];
    if (d.ally || d.war || d.tributeTurn === S.turn || S.gold < 25) return;
    S.gold -= 25; d.tributeTurn = S.turn; d.payUntil = S.turn + 3;
    adjustRel(h, 20);
    S.chronicle.push({ turn: S.turn, title: '조공', text: houseName(h) + '에 조공 금화 25를 보냈다 (호감 +20)' });
    AU.sfx('token');
    UI.flash = houseName(h) + '에 조공을 보냈다 — 호감 +20, 3턴 동안 공격하지 않는다';
    writeSave(); updateHud();
    openDiplomacy();
  }
  function confirmWar(h) {
    App.openConfirm({
      title: '선전포고 — ' + houseName(h), text: hTo(h) + ' 공식으로 선전포고한다. 동맹과 불가침은 깨지고, 호감은 적대까지 떨어진다. 대신 그 가문을 치는 공격에는 명분이 서서 +12%의 힘이 실린다.',
      okLabel: '선전포고한다', cancelLabel: '그만둔다', onOk: function () {
        var d = S.diplo[h]; d.war = true; d.ally = false; d.napUntil = 0; d.payUntil = 0;
        if (relOf(h) > -45) adjustRel(h, -45 - relOf(h));
        S.chronicle.push({ turn: S.turn, title: '선전포고', text: houseName(h) + '에 선전포고했다' });
        AU.sfx('horn');
        UI.flash = houseName(h) + '에 선전포고 — 이 가문 공격에 +12%의 명분이 붙는다';
        writeSave(); updateHud();
        openDiplomacy();
      }
    });
  }

  function envoyTier(h, v) {
    if (h === 'karvas') return v <= -40 ? 'hostile' : (v < 15 ? 'neutral' : 'warm');
    return v < -15 ? 'hostile' : (v >= 25 ? 'warm' : 'neutral');
  }
  var ENVOY_ART = { karvas: 'karvas', valdron: 'valdron', seraphine: 'seraphine', oren: 'oren', halim: 'yasin' };
  function openEnvoy(h) {
    var H = HOUSES[h], rel = relOf(h);
    var line = STORY.ENVOY_LINES[h][envoyTier(h, rel)];
    var html = '<div class="envoy"><div class="envoy-art"><img src="assets/art/' + (ENVOY_ART[h] || h) + '.webp" alt="' + esc(H.ruler) + '" draggable="false"></div>' +
      '<div class="envoy-txt"><div class="envoy-name">' + esc(H.ruler) + '</div><div class="envoy-title">' + esc(H.name) + ' · ' + esc(H.title) + '</div>' +
      '<p class="envoy-quote">' + esc(line) + '</p>' +
      '<div class="stance"><div class="st-bar"><i class="st-fill' + (rel >= 0 ? ' pos' : '') + '" style="left:' + (rel >= 0 ? 50 : 50 + rel / 2).toFixed(1) + '%;width:' + (Math.abs(rel) / 2).toFixed(1) + '%"></i></div>' +
      '<span class="st-label">' + navLabel(rel) + '</span><span class="st-num">' + rel + '</span></div>' +
      '<div class="envoy-meta" style="margin-top:8px">' + esc(H.desc) + '</div>' +
      '<div class="m-actions"><button type="button" class="nav-medal" id="btnEnvoyBack" aria-label="외교로 돌아간다">' + ui('retreat') + '</button></div></div></div>';
    App.openModal({ name: 'envoy', title: '사절의 말', body: html, onOpen: function () {
      $('btnEnvoyBack').addEventListener('click', function () { AU.sfx('page'); openDiplomacy(); });
    } });
  }

  /* ════════════════════ 화산 전술 ════════════════════ */
  function openTactics() {
    if (!S || UI.busy) return;
    var damDone = !!S.flags.dam, ashOn = S.weather === 'ashwind';
    var html = flashHtml() + '<p class="m-note">동부 화산의 지형을 무기로 바꾼다. 둑은 한 번 무너지면 다시 쌓이지 않고, 재바람은 이번 턴 적이 바다를 건너올 때의 공격을 약하게 만든다.</p>';
    html += '<div class="tac-summary"><span class="tac-pill">' + (damDone ? '암석 둑 — 무너졌다' : '암석 둑 — 서 있다') + '</span>' +
      '<span class="tac-pill">' + (ashOn ? '재바람이 분다' : '맑은 하늘') + '</span>' +
      '<span class="tac-pill">용암 협곡 → 적관성 길 ' + (damDone ? '끊김' : '열림') + '</span></div>';
    html += '<div class="tac-card" data-tactic="dam"><span class="tac-ic">' + ui('dam') + '</span>' +
      '<div class="tac-main"><div class="tac-name">암석 둑 붕괴</div>' +
      '<div class="tac-desc">화산 위의 오래된 암석 둑을 무너뜨려 용암 협곡에서 적관성으로 가는 남쪽 진군로를 영구히 끊는다. 협곡에서 북관으로 도는 우회로는 남는다. 둑 아래 마을은 물에 잠긴다.</div>' +
      '<div class="tac-cost">대가 — 흑요석 2 · 되돌릴 수 없다</div></div>' +
      '<div class="tac-side">' + (damDone
        ? '<span class="tac-state no">이미 무너졌다</span>'
        : (S.obsidian >= 2
          ? '<button type="button" class="stamp-btn tac-use" data-use="dam">' + ui('seal') + '무너뜨린다</button>'
          : '<span class="tac-state no">흑요석이 모자란다</span>')) + '</div></div>';
    html += '<div class="tac-card" data-tactic="ash"><span class="tac-ic">' + ui('wind') + '</span>' +
      '<div class="tac-main"><div class="tac-name">재바람 부르기</div>' +
      '<div class="tac-desc">화산의 재를 하늘로 올려 이번 턴 내내 재바람이 분다. 적이 바다를 건너오면 돛이 흔들려 −22%, 아군은 바다를 건너도 상륙 불이익을 받지 않는다. (4턴마다 자연히 부는 재바람과 같은 효과)</div>' +
      '<div class="tac-cost">대가 — 첩보 2</div></div>' +
      '<div class="tac-side">' + (ashOn
        ? '<span class="tac-state no">이미 분다</span>'
        : (S.intel >= 2
          ? '<button type="button" class="stamp-btn tac-use" data-use="ash">' + ui('seal') + '부른다</button>'
          : '<span class="tac-state no">첩보가 모자란다</span>')) + '</div></div>';
    App.openModal({ name: 'tactics', title: '화산 전술', body: html, onOpen: function (b) {
      Array.prototype.forEach.call(b.querySelectorAll('[data-use]'), function (btn) {
        btn.addEventListener('click', function () {
          var id = btn.getAttribute('data-use');
          if (id === 'dam') confirmDam(); else if (id === 'ash') castAsh();
        });
      });
    } });
  }

  function confirmDam() {
    if (S.flags.dam || S.obsidian < 2) return;
    App.openConfirm({
      title: '암석 둑을 무너뜨릴 것인가', text: '되돌릴 수 없다. 용암 협곡에서 적관성으로 가는 길이 무너진 돌과 용암에 묻혀 영영 끊긴다. 협곡에서 북관으로 가는 우회로는 남는다.',
      okLabel: '무너뜨린다', cancelLabel: '그만둔다', onOk: function () {
        if (S.flags.dam || S.obsidian < 2) return;
        S.obsidian -= 2; S.flags.dam = true;
        S.chronicle.push({ turn: S.turn, title: '전술', text: '암석 둑을 무너뜨려 용암 협곡→적관성 남쪽 길을 끊었다' });
        AU.sfx('rumble');
        MP.pulsePin('gorge'); MP.pulsePin('karvas');
        UI.flash = '둑이 무너졌다 — 협곡에서 적관성으로 가는 길이 끊겼다';
        refreshMarks();
        writeSave(); updateHud();
        openTactics();
        queueEvent('damCollapse');
      }
    });
  }
  function castAsh() {
    if (S.weather === 'ashwind' || S.intel < 2) return;
    S.intel -= 2; S.weather = 'ashwind';
    S.chronicle.push({ turn: S.turn, title: '전술', text: '재바람을 불렀다 — 이번 턴 적의 바다 건너기 공격이 약해진다' });
    AU.sfx('ember');
    MP.setWeather(true);
    UI.flash = '재바람이 분다 — 적의 바다 건너기 공격이 약해진다';
    writeSave(); updateHud();
    openTactics();
  }

  /* ════════════════════ 연대기 ════════════════════ */
  function openChronicle(stateObj) {
    var st = stateObj || S; if (!st) return;
    var list = st.chronicle || [];
    var html = '';
    if (!list.length) html = '<div class="chron-empty">아직 연대기에 적힌 것이 없다. 첫 명령을 내리면 이곳에 기록된다.</div>';
    else {
      html = list.slice().reverse().map(function (c) {
        return '<div class="chron-item"><div class="chron-head">턴 ' + c.turn + ' · ' + esc(c.title || '기록') + '</div>' +
          '<div class="chron-text">' + esc(c.text || '') + '</div></div>';
      }).join('');
    }
    var foot = '<div class="m-actions">' + (list.length ? '<button type="button" class="stamp-btn stamp-btn--brass" id="btnExportChron">' + ui('export') + '연대기 내려받기</button>' : '') +
      '<button type="button" class="link-btn" id="btnChronClose">닫기</button></div>';
    App.openModal({ name: 'chronicle', title: '연대기 — 지나온 명령', body: html + foot, onOpen: function () {
      var ex = $('btnExportChron'); if (ex) ex.addEventListener('click', function () { exportChronicle(st); });
      var cl = $('btnChronClose'); if (cl) cl.addEventListener('click', function () { App.closeModal(); });
    } });
  }
  function exportChronicle(st) {
    try {
      var mine = ORDER.filter(function (id) { return st.provinces[id].owner === 'harzen'; });
      var data = {
        title: '아슈라 연대기 v2', exportedAt: new Date().toISOString(),
        ending: st.ending ? (ENDINGS[st.ending] ? ENDINGS[st.ending].title : st.ending) : null,
        turn: st.turn, gold: st.gold, obsidian: st.obsidian, intel: st.intel,
        provinces: mine.map(function (id) { return PIN[id].name; }),
        diplomacy: st.diplo, chronicle: st.chronicle
      };
      var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a'); a.href = url; a.download = 'ashura-chronicle.json';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
      App.showToast('연대기를 내려받았다'); AU.sfx('page');
    } catch (e) { App.showToast('연대기를 내려받지 못했다'); }
  }

  /* ════════════════════ 사건 카드 ════════════════════ */
  function evIntro() {
    return {
      kicker: '첫 장 — 재의 해안', title: '불이 지나간 자리', art: 'aren',
      paras: [
        '옛 화산어로 아슈라란, 불이 지나간 자리를 뜻한다. 화산의 재가 다섯 대륙에 내리던 날, 흑사항의 검은 절벽 위에서 하르젠의 당주 아렌이 낡은 깃발을 다시 세웠다.',
        '동쪽에는 카르바스의 적관성이, 남쪽 바다에는 초승달 상단의 배들이, 북쪽 설원에는 발드론의 창이, 서쪽 곡창과 남쪽 사막에는 오렌과 할림의 깃발이 서 있다. 작은 해안 가문이 이제 열일곱 영토의 판에 첫 수를 둔다.'
      ],
      bullets: [
        '영토를 누르면 병력을 옮기거나 공격하고, 건설로 성벽·대장간·징병소·조선소·첩보 탑을 세운다.',
        '<b>화산의 패왕</b> — 동부 화산 여섯 영토를 모두 차지하고 영토를 아홉 개 이상으로 넓힌다.',
        '<b>다섯 깃발의 맹약</b> — 세 가문 이상과 동맹을 맺고 영토 다섯 개를 얻는다.',
        '<b>붉은 해협의 화친</b> — 살아 있는 모든 가문과 불가침 이상을 맺고 영토 네 개를 지킨다.'
      ],
      btn: '전략 지도를 편다'
    };
  }
  function evFirstConquest(provId) {
    return {
      kicker: '첫 승전', title: '첫 깃발', art: 'aren',
      paras: ['하르젠의 파도 깃발이 ' + PIN[provId].name + ' 위에 꽂혔다. 해안의 개라 불리던 가문이 처음으로 남의 성벽 위에 자기 이름을 올렸다.',
        '적관성의 주인은 아직 이 소식을 듣지 못했거나, 들었지만 웃고 있을 것이다. 어느 쪽이든 이제 판은 달라졌다.'],
      bullets: [], btn: '지도를 이어 본다'
    };
  }
  function evFirstAlly(h) {
    return {
      kicker: '맹약의 첫 인장', title: '맹약의 첫 인장', art: ENVOY_ART[h] || 'aren',
      paras: [hWith(h) + '의 약속에 양쪽 인장이 찍혔다. ' + ((HOUSES[h] ? HOUSES[h].ruler : '사절') + josa(HOUSES[h] ? HOUSES[h].ruler : '사절', '은', '는')) + ' 잔을 들며 말했다. "약속을 지키는 자의 등 뒤에는 우리의 깃발이 선다."',
        '동맹은 턴마다 금화 5를 보태고, 서로의 성문을 두드리지 않는다.'],
      bullets: [], btn: '맹약을 새긴다'
    };
  }
  function evFirstFall(h) {
    return {
      kicker: '무너진 가문', title: '무너진 가문', art: ENVOY_ART[h] || 'karvas',
      paras: [houseName(h) + '의 마지막 깃발이 내려갔다. 다섯 대륙이 서로의 국경을 재던 시절의 이름 하나가 이제 지도 위에서 사라졌다.',
        '남은 가문들은 그 소식을 저마다 다른 얼굴로 들었다. 두려움으로, 계산으로, 또는 오래 참았던 야심으로.'],
      bullets: [], btn: '지도를 본다'
    };
  }
  function evDamCollapse() {
    return {
      kicker: '되돌릴 수 없는 선택', title: '둑이 무너진 밤', art: 'karvas',
      paras: ['화산 위의 오래된 암석 둑이 부서지는 소리는 천둥보다 낮았다. 검은 물이 협곡으로 쏟아져 적관성으로 가는 남쪽 길을 통째로 삼켰고, 둑 아래 마을의 불빛도 함께 잦아들었다.',
        '재바람이 부는 날이면 물 위로 식어 가는 용암이 붉게 보인다. 길은 끊겼고, 다시 이어지지 않는다.'],
      bullets: [], btn: '긴 밤을 보낸다'
    };
  }
  function evTurn10() {
    return {
      kicker: '열 번째 계절', title: '열 번째 계절', art: 'valdron',
      paras: ['열 번째 계절이 왔다. 처음 흑사항의 작은 성채에 서 있던 깃발은 이제 여러 성문 위에서 펄럭인다. 다섯 대륙의 가문들도 이 해안의 이름을 더는 해안의 개라 부르지 않는다.',
        '누군가는 왕좌를 꿈꾸고, 누군가는 긴 탁자를 꿈꾼다. 그리고 누군가는 아직 이 모든 것이 재 위에 쌓은 모래성이라 믿는다.'],
      bullets: [], btn: '계속 나아간다'
    };
  }

  function queueEvent(key, arg) {
    UI.evq.push({ key: key, arg: arg });
    setTimeout(showNextEvent, 220);
  }
  function eventContent(ev) {
    if (ev.key === 'firstConquest') return evFirstConquest(ev.arg);
    if (ev.key === 'firstAlly') return evFirstAlly(ev.arg);
    if (ev.key === 'firstFall') return evFirstFall(ev.arg);
    if (ev.key === 'damCollapse') return evDamCollapse();
    if (ev.key === 'turn10') return evTurn10();
    return evIntro();
  }
  function onModalClosed() {
    if (UI.evq.length && App && App.getMode() === 'game' && !(window.AshuraBattle && window.AshuraBattle.active())) setTimeout(showNextEvent, 160);
  }
  function showNextEvent() {
    if (!UI.evq.length) { UI.modalEv = false; return; }
    if (App.getMode() !== 'game') { UI.modalEv = false; return; }
    // 다른 모달이나 전투가 끝나면 그때 이어서 띄운다 (onModalClosed가 다시 불러 준다)
    if (App.isModalOpen()) return;
    if (window.AshuraBattle && window.AshuraBattle.active()) return;
    if (UI.busy) return;
    UI.modalEv = true;
    var ev = UI.evq.shift();
    var c = eventContent(ev);
    var html = '<div class="ev-card">' +
      (c.art ? '<div class="ev-art"><img src="assets/art/' + c.art + '.webp" alt="" draggable="false"></div>' : '') +
      '<div class="ev-txt"><div class="ev-kicker">' + esc(c.kicker) + '</div>' +
      '<div class="ev-paras">' + c.paras.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') + '</div>' +
      (c.bullets && c.bullets.length ? '<ul class="ev-list">' + c.bullets.map(function (b) { return '<li>' + b + '</li>'; }).join('') + '</ul>' : '') +
      '<div class="m-actions"><button type="button" class="stamp-btn" id="evNext">' + ui('seal') + esc(c.btn) + '</button></div>' +
      '</div></div>';
    App.openModal({ name: 'event', title: c.title, body: html, onOpen: function () {
      $('evNext').addEventListener('click', function () {
        AU.sfx('seal'); App.closeModal(true);
        S.chronicle.push({ turn: S.turn, title: '사건', text: c.title });
        writeSave();
        setTimeout(showNextEvent, 120);
      });
    } });
  }

  /* ════════════════════ 턴 종료 · 수입 · AI ════════════════════ */
  function collectIncome() {
    var gold = 0, obs = 0, intel = 0, reinf = 0;
    ORDER.forEach(function (id) {
      var p = S.provinces[id]; if (!p.owner) return;
      var inc = incomeOf(id);
      if (p.owner === 'harzen') { gold += inc.gold; obs += inc.obsidian; intel += inc.intel; }
      var r = reinforceOf(id);
      addReinforce(p.g, r);
      if (p.owner === 'harzen') reinf += r;
    });
    var allyGold = 0;
    RIVALS.forEach(function (h) {
      if (S.diplo[h].ally && hasProvinces(h)) { allyGold += 5; S.houses[h] = Math.min(100, relOf(h) + 2); }
    });
    gold += allyGold; intel += 1;
    S.gold += gold; S.obsidian += obs; S.intel += intel;
    return { gold: gold, obsidian: obs, intel: intel, reinforce: reinf, allyGold: allyGold };
  }

  function aiMayAttackPlayer(h) {
    var d = S.diplo[h];
    if (d.ally) return false;
    if (d.napUntil >= S.turn) return false;
    if (d.payUntil >= S.turn) return false;
    return d.war || relOf(h) <= -25;
  }

  function aiBuild(h) {
    var mine = provincesOf(h); if (!mine.length) return;
    if (Math.random() > 0.34) return;
    var pick = mine[Math.floor(Math.random() * mine.length)];
    var p = prov(pick), d = pdef(pick);
    var options = BUILD_ORDER.filter(function (k) {
      var B = BUILDINGS[k];
      return (p.b[k] || 0) < B.max && !(B.coastal && !d.coast);
    });
    if (!options.length) return;
    var key = options[Math.floor(Math.random() * options.length)];
    p.b[key] = (p.b[key] || 0) + 1;
    S.chronicle.push({ turn: S.turn, title: '소문', text: hSub(h) + ' ' + PIN[pick].name + '에 ' + BUILDINGS[key].name + josa(BUILDINGS[key].name, '을', '를') + ' 세웠다' });
    App.showToast(hSub(h) + ' ' + PIN[pick].name + '에 ' + BUILDINGS[key].name + josa(BUILDINGS[key].name, '을', '를') + ' 세웠다', 1700);
    MP.pulsePin(pick);
  }

  function aiConsolidate(h, mine) {
    // 국경에 닿지 않은 후방 영토의 병력을 가장 약한 국경으로 옮긴다
    var rear = null, front = null;
    mine.forEach(function (id) {
      var border = ADJ[id].some(function (e) { return !(e.dam && S.flags.dam) && prov(e.to).owner !== h; });
      if (border) { if (!front || total(prov(id).g) < total(prov(front).g)) front = id; }
      else { if (!rear || total(prov(id).g) > total(prov(rear).g)) rear = id; }
    });
    if (!rear || !front) return;
    if (total(prov(rear).g) < 60) return;
    var send = scaleForce(prov(rear).g, 0.35);
    prov(rear).g = subForce(prov(rear).g, send);
    prov(front).g = addForce(prov(front).g, send);
  }

  function findBestAIAttack(h) {
    var best = null;
    provincesOf(h).forEach(function (fid) {
      var fp = prov(fid); if (total(fp.g) < 70) return;
      var frac = S.diplo[h].war ? 0.72 : 0.6;
      var send = scaleForce(fp.g, frac); if (total(send) < 30) return;
      ADJ[fid].forEach(function (e) {
        if (e.dam && S.flags.dam) return;
        var tid = e.to, tp = prov(tid);
        if (tp.owner === h) return;
        if (tp.owner === 'harzen') { if (!aiMayAttackPlayer(h)) return; }
        else if (tp.owner) { if (!(RIVALRY[h] && RIVALRY[h].indexOf(tp.owner) >= 0)) return; }
        var est = estimateBattle(fid, tid, send);
        var score = est.winChance;
        if (tp.owner === 'harzen' && S.diplo[h].war) score += 0.07;
        if (!tp.owner) score += 0.04;
        if (tp.owner !== 'harzen' && tp.owner) score -= 0.03;
        if (!best || score > best.score) best = { fid: fid, tid: tid, send: send, est: est, score: score, frac: frac };
      });
    });
    return best;
  }

  function promptDefense(house, fromId, toId, send, est, prevOwner) {
    return new Promise(function (resolve) {
      var tp = prov(toId), def = PIN[toId], reveal = playerHasSpy();
      var wcDef = Math.round((1 - est.winChance) * 100);
      var html = '<div class="atk-head">' +
        '<div class="atk-side"><span class="atk-crest">' + crest(house) + '</span><div><b>' + esc(PIN[fromId].name) + '</b><small>' + esc(houseName(house)) + ' · 침공</small></div></div>' +
        '<span class="atk-vs">' + ui('swordCross') + '</span>' +
        '<div class="atk-side atk-side--def"><span class="atk-crest">' + crest('harzen') + '</span><div><b>' + esc(def.name) + '</b><small>하르젠 가 · 수비</small></div></div></div>';
      html += '<p class="m-note">' + esc(houseName(house)) + '의 군대가 ' + esc(def.name) + josa(def.name, '으로', '로') + ' 밀려온다. 성문을 지킬 것인가, 직접 칼을 잡을 것인가.</p>';
      var ag = ['spear', 'archer', 'heavy'].map(function (t) { var v = send[t] || 0; return '<span class="fchip fchip--def">' + ui(TYPE_ICON[t]) + TYPE_NAME[t] + ' <b>' + (reveal ? v : '약 ' + Math.max(10, Math.round(v / 10) * 10)) + '</b></span>'; }).join('');
      var dg = ['spear', 'archer', 'heavy'].map(function (t) { return '<span class="fchip">' + ui(TYPE_ICON[t]) + TYPE_NAME[t] + ' <b>' + (tp.g[t] || 0) + '</b></span>'; }).join('');
      html += '<div class="atk-sec"><div class="atk-sec-h">적 침공 병력 <b>' + (reveal ? total(send) + '명' : '약 ' + Math.round(total(send) / 10) * 10 + '명') + '</b></div><div class="force-prev">' + ag + '</div>' +
        '<div class="mod-row">' + est.mods.map(function (m) { return '<span class="mod-chip mod--' + (m.side === 'atk' ? 'def' : 'atk') + '">' + (m.side === 'atk' ? '적 ' : '아군 ') + esc(m.text) + '</span>'; }).join('') + '</div></div>';
      html += '<div class="atk-sec"><div class="atk-sec-h">아군 수비 병력 <b>' + total(tp.g) + '명</b> · 성벽 ' + (tp.b.wall || 0) + '단</div><div class="force-prev">' + dg + '</div></div>';
      html += '<div class="wc-box wc--' + (wcDef >= 70 ? 'good' : wcDef >= 45 ? 'even' : 'bad') + '"><span class="wc-lab">자동 수비 승산</span><b class="wc-num">' + wcDef + '<small>%</small></b><span class="wc-note">직접 지휘하면 성벽과 지휘관 전술로 더 버틸 수 있다</span></div>';
      html += '<div class="m-actions atk-btns"><button type="button" class="stamp-btn" id="defManual">' + ui('sword') + '직접 지휘</button>' +
        '<button type="button" class="stamp-btn stamp-btn--brass" id="defAuto">' + ui('crown') + '자동 전투</button></div>';
      App.openModal({
        name: 'defense', title: '적의 침공 — ' + def.name, body: html, lock: true, onOpen: function (b) {
          b.querySelector('#defManual').addEventListener('click', function () {
            AU.sfx('seal'); App.closeModal(true);
            var setup = buildDefenseSetup(toId, house, send, est);
            MP.setPinsLocked(true);
            AU.setMood('battle');
            window.AshuraBattle.start(setup, function (res) {
              MP.setPinsLocked(false);
              AU.setMood('council');
              S.stats.manual++;
              resolve({ mode: 'manual', res: res });
            });
          });
          b.querySelector('#defAuto').addEventListener('click', function () {
            AU.sfx('seal'); App.closeModal(true); S.stats.auto++;
            resolve({ mode: 'auto' });
          });
        }
      });
    });
  }

  async function aiLaunchAttack(h, cand) {
    var fp = prov(cand.fid), tp = prov(cand.tid), prevOwner = tp.owner;
    fp.g = subForce(fp.g, cand.send);
    var col = houseColor(h);
    showMarch(cand.fid, cand.tid, col, { ms: 1500 });
    MP.pulsePin(cand.tid);
    AU.sfx('march');
    App.showToast(hSub(h) + ' ' + PIN[cand.tid].name + josa(PIN[cand.tid].name, '을', '를') + ' 쳐들어왔다', 1900);
    S.chronicle.push({ turn: S.turn, title: '적군', text: hSub(h) + ' ' + PIN[cand.fid].name + '에서 ' + PIN[cand.tid].name + josa(PIN[cand.tid].name, '을', '를') + ' 쳐들어왔다' });
    await sleep(720);

    if (prevOwner === 'harzen') {
      var choice = await promptDefense(h, cand.fid, cand.tid, cand.send, cand.est, prevOwner);
      var outcome;
      if (choice.mode === 'manual') {
        var r = choice.res;
        outcome = { atkWins: !r.victory, atkSurv: ensureMin(r.enemySurvivors, r.victory ? 0 : 2), defRem: ensureMin(r.survivors, r.retreat ? 0 : 1) };
      } else {
        outcome = autoResolve(cand.est, cand.send, tp.g);
      }
      applyDefenseOutcome(h, cand.fid, cand.tid, outcome, choice.mode);
    } else {
      var out = autoResolve(cand.est, cand.send, tp.g);
      applyAIAttackOutcome(h, cand.fid, cand.tid, out, prevOwner);
    }
    await sleep(360);
  }

  function applyDefenseOutcome(h, fromId, toId, outcome, mode) {
    var fp = prov(fromId), tp = prov(toId);
    if (outcome.atkWins) {
      tp.owner = h; tp.g = ensureMin(outcome.atkSurv, 5); tp.acted = true;
      S.stats.battlesLost++;
      S.chronicle.push({ turn: S.turn, title: '수성 패배', text: PIN[toId].name + ' 수비(' + (mode === 'manual' ? '직접 지휘' : '자동 전투') + ') 끝에 빼앗겼다' });
      MP.setPinOwner(toId, h); MP.pulsePin(toId);
      stampPin(toId);
      showMarch(fromId, toId, houseColor(h), { ms: 1200, width: 4 });
      AU.sfx('rumble');
      App.showToast(PIN[toId].name + josa(PIN[toId].name, '이', '가') + ' ' + hTo(h) + ' 넘어갔다', 2600);
    } else {
      fp.g = addForce(fp.g, outcome.atkSurv);
      tp.g = ensureMin(outcome.defRem, 3);
      S.stats.battlesWon++;
      S.chronicle.push({ turn: S.turn, title: '수성 승리', text: PIN[toId].name + ' 수비(' + (mode === 'manual' ? '직접 지휘' : '자동 전투') + ') → 적 격퇴, 아군 ' + total(tp.g) + '명' });
      AU.sfx('victory');
      App.showToast(PIN[toId].name + josa(PIN[toId].name, '을', '를') + ' 지켜냈다 — 적 ' + hObj(h) + ' 몰아냈다', 2600);
    }
    writeSave(); updateHud();
    if (UI.selected) renderDrawer();
  }

  function applyAIAttackOutcome(h, fromId, toId, out, prevOwner) {
    var fp = prov(fromId), tp = prov(toId);
    if (out.atkWins) {
      tp.owner = h; tp.g = ensureMin(out.atkSurv, 5); tp.acted = true;
      MP.setPinOwner(toId, h); MP.pulsePin(toId); stampPin(toId);
      S.chronicle.push({ turn: S.turn, title: '함락', text: hSub(h) + ' ' + PIN[toId].name + josa(PIN[toId].name, '을', '를') + ' 차지했다' });
      App.showToast(hSub(h) + ' ' + PIN[toId].name + josa(PIN[toId].name, '을', '를') + ' 차지했다', 1900);
      if (prevOwner && !hasProvinces(prevOwner)) onHouseFallen(prevOwner, false);
    } else {
      fp.g = addForce(fp.g, out.atkSurv);
      tp.g = ensureMin(out.defRem, 1);
      App.showToast(houseName(h) + '의 공격을 ' + PIN[toId].name + '에서 막아 냈다', 1700);
    }
  }

  async function aiHouseTurn(h) {
    if (!hasProvinces(h)) return;
    aiBuild(h);
    await sleep(140);
    if (!hasProvinces(h)) return;
    var best = findBestAIAttack(h);
    if (best && best.score >= 0.60) {
      await aiLaunchAttack(h, best);
    } else {
      aiConsolidate(h, provincesOf(h));
    }
  }

  async function endTurn() {
    if (!S || UI.busy || S.ending) return;
    if (window.AshuraBattle && window.AshuraBattle.active()) return;
    if (App.isModalOpen()) return;
    UI.busy = true; deselect(); updateHud();
    AU.sfx('seal');

    // 1) 수입 · 증원
    var inc = collectIncome();
    var endMsg = '금화 +' + inc.gold + ' · 흑요석 +' + inc.obsidian + ' · 첩보 +' + inc.intel + ' · 증원 +' + inc.reinforce + (inc.allyGold ? ' (동맹 +' + inc.allyGold + ')' : '');
    S.chronicle.push({ turn: S.turn, title: '수입', text: endMsg });
    App.showToast('턴 ' + S.turn + ' 마무리 — ' + endMsg, 2300);
    updateHud(); writeSave(); deselect();
    await sleep(780);

    // 2) AI 가문들의 턴
    if (S.turn >= 2) {
      var houses = RIVALS.filter(hasProvinces);
      for (var i = 0; i < houses.length; i++) {
        await aiHouseTurn(houses[i]);
        if (!hasProvinces('harzen')) break;
      }
    }
    // 3) 새 턴
    if (!hasProvinces('harzen')) {
      UI.busy = false;
      finishGame('ashes');
      return;
    }
    S.turn++;
    S.weather = (S.turn % 4 === 0) ? 'ashwind' : 'clear';
    MP.setWeather(S.weather === 'ashwind');
    playerProvinces().forEach(function (id) { S.provinces[id].acted = false; });
    // 전쟁 중 호감 회복 없음, 조공·불가침은 턴이 지나며 자연 만료
    writeSave(); updateHud();
    if (UI.selected) renderDrawer();
    UI.busy = false;
    updateTurnBar();
    App.showToast('턴 ' + S.turn + ' 시작 — ' + (S.weather === 'ashwind' ? '재바람이 분다' : '맑은 하늘'), 1700);
    if (S.turn === 10 && !S.flags.evTurn10) { S.flags.evTurn10 = true; queueEvent('turn10'); }
    afterActionCheck();
  }

  function afterActionCheck() {
    if (!S || S.ending) return;
    var id = victoryCheck();
    if (id) { finishGame(id); return; }
    refreshMarks();
  }

  function victoryCheck() {
    var mine = playerProvinces(); var n = mine.length;
    if (n === 0) return 'ashes';
    var eastAll = ['ashenkeep', 'forge', 'gorge', 'northgate', 'karvas', 'volcano'].every(function (id) { return S.provinces[id].owner === 'harzen'; });
    if (eastAll && n >= 9) return 'overlord';
    var rivalsAlive = RIVALS.filter(hasProvinces);
    var allies = rivalsAlive.filter(function (h) { return S.diplo[h].ally; });
    if (allies.length >= 3 && n >= 5) return 'pact';
    if (n >= 4 && rivalsAlive.length > 0 && rivalsAlive.every(function (h) { return S.diplo[h].ally || S.diplo[h].napUntil >= S.turn || S.diplo[h].payUntil >= S.turn; })) return 'accord';
    return null;
  }

  /* ════════════════════ 결말 ════════════════════ */
  function endingAdapter(s) {
    var allies = RIVALS.filter(function (h) { return s.diplo[h].ally; });
    var flags = {};
    if (s.flags.dam) flags.dam = true;
    if (allies.indexOf('halim') >= 0) flags.halimJoined = true;
    if (allies.indexOf('seraphine') >= 0) flags.seraphineBond = true;
    if (allies.indexOf('valdron') >= 0) flags.northPeace = true;
    if (allies.indexOf('oren') >= 0) flags.orenFold = true;
    if (s.provinces.karvas && s.provinces.karvas.owner === 'harzen') flags.karvasExecuted = true;
    var troops = ORDER.filter(function (id) { return s.provinces[id].owner === 'harzen'; }).reduce(function (a, id) { return a + total(s.provinces[id].g); }, 0);
    return { flags: flags, tac: { dam: !!s.flags.dam }, res: { loyalty: 55, troops: troops }, houses: s.houses };
  }

  function finishGame(id) {
    if (!S) return;
    S.ending = id;
    UI.busy = false; UI.evq = []; UI.modalEv = false;
    deselect();
    writeSave(false);
    App.closeModal(true);
    showEndingFor(S, id);
  }

  function showEndingFor(s, id) {
    var en = ENDINGS[id] || ENDINGS.ashes;
    var mine = ORDER.filter(function (p) { return s.provinces[p].owner === 'harzen'; });
    var allies = RIVALS.filter(function (h) { return s.diplo[h].ally && s.provinces && hasProvincesIn(s, h); });
    var stats = [
      ['턴', s.turn], ['영토', mine.length], ['동맹', allies.length],
      ['싸움', (s.stats ? s.stats.battlesWon : 0) + '승 ' + (s.stats ? s.stats.battlesLost : 0) + '패'], ['남긴 기록', s.chronicle.length]
    ];
    var chron = (s.chronicle || []).slice(-5).map(function (c) { return '턴 ' + c.turn + ' — ' + c.text; });
    App.showEnding(en.id || id, en, endingAdapter(s), stats, chron, s);
  }
  function hasProvincesIn(s, h) { return ORDER.some(function (id) { return s.provinces[id].owner === h; }); }

  /* ════════════════════ 진입 · 복원 ════════════════════ */
  function enterCampaign() {
    prevHud = null;
    App.closeModal(true);
    App.setMode('game');
    MP.setCinematic(false);
    MP.setPinsLocked(false);
    applyMapState();
    updateHud();
    App.resetMapView();
    var dr = $('provDrawer'); if (dr) { dr.classList.add('hidden'); dr.innerHTML = ''; }
    UI.busy = false; UI.selected = null;
    App.requestMood('council');
  }

  function newGame() {
    S = newState();
    UI.evq = []; UI.modalEv = false;
    enterCampaign();
    writeSave(false);
    S.flags.intro = true;
    queueEvent('intro');
  }

  function loadState(state) {
    if (!state || state.v !== 2) { newGame(); return; }
    S = state;
    ORDER.forEach(function (id) { if (!S.provinces[id]) S.provinces[id] = { owner: null, g: clone(INIT[id].g), b: clone(INIT[id].b), acted: false }; });
    RIVALS.forEach(function (h) { if (!S.diplo[h]) S.diplo[h] = { ally: false, napUntil: 0, payUntil: 0, war: false, tributeTurn: -1 }; });
    if (typeof S.stats.manual !== 'number') S.stats.manual = 0;
    S.stats.auto = S.stats.auto || 0;
    if (S.ending) { showEndingFor(S, S.ending); return; }
    UI.evq = []; UI.modalEv = false;
    enterCampaign();
  }

  function stop() {
    deselect();
    S = null; UI.busy = false; UI.evq = []; UI.modalEv = false;
    if (edgeSvg) { edgeSvg.remove(); edgeSvg = null; }
    MP.setPinsLocked(false);
  }

  function active() { return !!S && App && App.getMode() === 'game'; }

  /* ════════════════════ 초기화 ════════════════════ */
  function init(app) {
    App = app;
    buildEdgeOverlay();
    $('btnEndTurn').addEventListener('click', function () { if (!UI.busy) endTurn(); });
    var di = $('turnIc'); if (di) di.innerHTML = ui('hourglass');
  }

  /* ════════════════════ 검사용 ════════════════════ */
  function snapshot() {
    var owners = {};
    if (S) ORDER.forEach(function (id) { var o = S.provinces[id].owner || 'neutral'; owners[o] = (owners[o] || 0) + 1; });
    return {
      turn: S ? S.turn : null, phase: S ? S.phase : null, busy: UI.busy, selected: UI.selected,
      res: S ? { troops: playerTroops(), gold: S.gold, obsidian: S.obsidian, intel: S.intel } : null,
      gold: S ? S.gold : null, obsidian: S ? S.obsidian : null, intel: S ? S.intel : null, troops: S ? playerTroops() : null,
      weather: S ? S.weather : null, ending: S ? S.ending : null, dam: S ? !!S.flags.dam : false,
      owners: owners, mine: S ? playerProvinces() : [],
      houses: S ? clone(S.houses) : null, diplo: S ? clone(S.diplo) : null,
      flags: S ? Object.keys(S.flags).filter(function (k) { return S.flags[k]; }) : [],
      chronicle: S ? S.chronicle.length : 0, stats: S ? clone(S.stats) : null,
      evq: UI.evq.length, modalEv: !!UI.modalEv,
      provinces: S ? clone(S.provinces) : null,
      battle: window.AshuraBattle ? window.AshuraBattle.snapshot() : null
    };
  }

  window.AshuraStrategy = {
    init: init, newGame: newGame, loadState: loadState, stop: stop, active: active, onPin: onPin, onModalClosed: onModalClosed,
    endTurn: endTurn, openDiplomacy: openDiplomacy, openTactics: openTactics, openChronicle: openChronicle,
    exportChronicle: exportChronicle, snapshot: snapshot,
    state: function () { return S; }, select: select, deselect: deselect, build: build,
    save: function () { writeSave(); }, readSave: readSave,
    estimate: estimateBattle, victoryCheck: victoryCheck,
    _ui: UI, _debug: function () { return { S: S, UI: UI }; }, _isAdjacent: isAdjacent, _edgeOf: edgeOf
  };
})();
