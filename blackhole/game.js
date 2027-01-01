/* 《블랙홀》 — 3D 중력 도시 삼키기 아케이드 (Three.js r128 + 자체 합성 Web Audio) */
(function () {
  'use strict';

  var T = window.THREE;
  var appEl = document.getElementById('app');
  var canvas = document.getElementById('gl');
  var $ = function (id) { return document.getElementById(id); };

  if (!T) {
    var d = document.querySelector('.t-desc');
    if (d) d.textContent = '3D 엔진을 불러오지 못했다. 새로고침 해 줘.';
    return;
  }
  var BH = window.BHAudio || null;

  /* ───────────────────────── 공용 도우미 ───────────────────────── */
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function damp(a, b, k, dt) { return a + (b - a) * (1 - Math.exp(-k * dt)); }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function fmt(n) { return Math.round(n).toLocaleString('ko-KR'); }

  /* 저장소 */
  function lsGet(k, def) {
    try { var v = localStorage.getItem(k); return v == null ? def : JSON.parse(v); } catch (e) { return def; }
  }
  function lsSet(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 저장 불가 환경 */ }
  }

  /* ───────────────────────── 상수 ───────────────────────── */
  var THRESH = [0, 55, 270, 900, 1900, 3600];       // 레벨별 도달 질량
  var RADII = [0, 1.0, 1.8, 2.9, 4.5, 6.9, 10.4];   // 레벨별 블랙홀 반지름
  var LV_NAMES = ['', '티끌', '골목', '동네', '번화가', '도시', '수평선'];
  var FEVER_DUR = 8;
  var FREE_RESPAWN = 26;
  var MODES = {
    classic: { name: '클래식', dur: 90, rivals: 0, desc: '90초 안에 닿는 대로 삼킨다. 작은 것부터.' },
    free: { name: '자유', dur: 0, rivals: 0, desc: '시간 제한 없이 천천히. 도시가 비면 새 동네가 다시 생긴다.' },
    rival: { name: '라이벌', dur: 75, rivals: 3, desc: 'AI 블랙홀 3개와 75초 순위 대결. 큰 것부터 노려라.' }
  };
  var SKIN_ORDER = ['solar', 'aurora', 'violet', 'glacier'];
  var SKIN_DEF = {
    solar: { name: '태양', a: '#ffb347', b: '#fff1b8', hint: '기본 색' },
    aurora: { name: '오로라', a: '#33f0c0', b: '#6aa8ff', hint: '누적 60개 흡수하면 열린다' },
    violet: { name: '보라', a: '#b07cff', b: '#ff7ae0', hint: '피버를 3번 터뜨리면 열린다' },
    glacier: { name: '빙하', a: '#6fd3ff', b: '#e9fbff', hint: '한 판에서 6단계에 오르면 열린다' }
  };
  var ACHV = [
    { id: 'first', name: '첫 포식', desc: '무언가 하나를 처음 삼켰다' },
    { id: 'combo8', name: '콤보 장인', desc: '콤보 ×8에 도달했다' },
    { id: 'fever', name: '황금 시간', desc: '피버를 터뜨렸다' },
    { id: 'swallow100', name: '도시 정복', desc: '한 판에서 100개를 삼켰다' },
    { id: 'landmark', name: '랜드마크 포식', desc: '대관람차·등대·네온 타워를 삼켰다' },
    { id: 'lv6', name: '수평선까지', desc: '블랙홀을 6단계까지 키웠다' }
  ];

  /* 테마 */
  var THEMES = {
    sunset: {
      key: 'sunset', name: '노을 시티', seed: 1171,
      accent: '#ffb347', accentSoft: 'rgba(255,179,71,.24)', accentInk: '#1a0f00',
      skyTop: '#1c2452', skyHorizon: '#ff9e58', sunGlow: '#ffd08a', sunPow: 260, sunAmt: 1,
      sunDir: [-0.66, 0.36, 0.54], sunLight: '#ffb878', sunInt: 1.62,
      hemiSky: '#ffd3a8', hemiGround: '#5d3446', hemiInt: 0.5,
      fogColor: 0xf5a469, exposure: 1.1,
      emissiveK: 0.62,
      facades: ['#ecd0aa', '#e2b98f', '#f4dcbd'], windowDark: '#6a4a3f', litColors: ['#ffd98a', '#ffe9b8', '#ffb45e', '#fff2cc'],
      roofs: ['#7c4034', '#613c3c', '#9c5a44', '#57435a', '#8a5a3a'],
      walls: ['#d97757', '#f2e3c6', '#8fcfb6', '#e8866a', '#e8c184', '#c97b8a', '#f4d7b0', '#a85a4b'],
      accents: ['#e8866a', '#2f8f83', '#f2c14e', '#c94f6d', '#4a90a4', '#7a5aa8'],
      trees: ['#6b9648', '#84a84f', '#4e7d4a', '#d99a3c'],
      vehicles: ['#e2574c', '#f2a65a', '#4a90a4', '#f4e2c8', '#7c5c8a', '#3d6b5e', '#d9b23c'],
      steel: '#4c3a3c', wood: '#a2673f',
      waterBig: 0xcf7450, stars: 70, sunScale: 150, sunOp: 0.8, sparkle: '#ffe2b8',
      ground: {
        water: '#cf7450', waterLine: '#f7b27a', ground: '#a5553f',
        blocks: ['#c2634a', '#d07a52', '#a84f3b', '#bb6a4d'], park: '#6f9152', plaza: '#e8c898',
        road: '#e9cda9', roadEdge: '#8a4433', lane: '#fff3dc'
      }
    },
    harbor: {
      key: 'harbor', name: '바다 항구', seed: 2243,
      accent: '#59d8ff', accentSoft: 'rgba(89,216,255,.24)', accentInk: '#04202c',
      skyTop: '#1a66c2', skyHorizon: '#9fd8f5', sunGlow: '#ffffff', sunPow: 420, sunAmt: 0.6,
      sunDir: [0.42, 0.8, 0.42], sunLight: '#ffeccc', sunInt: 1.28,
      hemiSky: '#9ccbe8', hemiGround: '#31485a', hemiInt: 0.46,
      fogColor: 0x8ec6e2, exposure: 0.93,
      emissiveK: 0.3,
      facades: ['#dbe6eb', '#c2d8e2', '#cbdce4'], windowDark: '#567f9a', litColors: ['#bfe8ff', '#dff6ff', '#ffe0a0', '#b0e2ff'],
      roofs: ['#31506a', '#234468', '#3f6179', '#a84f3f', '#2f737b'],
      walls: ['#e4ebee', '#3fa2dd', '#f26b58', '#f2b93a', '#1f9285', '#234666', '#d6e2e8', '#e07855'],
      accents: ['#ff7f6e', '#2fa89a', '#ffcc4d', '#2b4c6f', '#e85d75', '#3d8fd1'],
      trees: ['#4ea85c', '#6fbf6a', '#2f8f5c', '#77c9a0'],
      vehicles: ['#e85d5d', '#3d8fd1', '#f5c542', '#f2f2ea', '#3d4d5c', '#39a97c'],
      steel: '#3e4a56', wood: '#b98a5a',
      waterBig: 0x1b83c6, stars: 0, sunScale: 90, sunOp: 0.55, sparkle: '#ffffff',
      ground: {
        water: '#1b88cc', waterLine: '#8fdcff', ground: '#7d9fb0',
        blocks: ['#9fc0cf', '#89aec0', '#b7d0d9', '#7da4b8'], park: '#5a995b', plaza: '#d9c9a3',
        road: '#48697a', roadEdge: '#36525f', lane: '#eef4f7'
      }
    },
    neon: {
      key: 'neon', name: '네온 야경', seed: 3319,
      accent: '#ff5bd6', accentSoft: 'rgba(255,91,214,.24)', accentInk: '#22001a',
      skyTop: '#05071c', skyHorizon: '#39106b', sunGlow: '#b98bff', sunPow: 480, sunAmt: 0.55,
      sunDir: [-0.42, 0.62, 0.66], sunLight: '#8fa8ff', sunInt: 0.95,
      hemiSky: '#5950c4', hemiGround: '#0c0a1c', hemiInt: 0.46,
      fogColor: 0x151040, exposure: 1.2,
      emissiveK: 1.9,
      facades: ['#161d48', '#1f1b4d', '#121d3c'], windowDark: '#0a0e26', litColors: ['#38f2ff', '#ff42d1', '#ffe14a', '#8dff5a', '#9b7bff'],
      roofs: ['#0c0f2a', '#141033', '#0b1a2c'],
      walls: ['#1b2148', '#2a1d52', '#102b3f', '#251a3e', '#16254d', '#312050'],
      accents: ['#38f2ff', '#ff42d1', '#ffe14a', '#8dff5a', '#9b7bff', '#ff7a45'],
      trees: ['#3ee6c4', '#6f7bff', '#d05bff', '#33c9e8'],
      vehicles: ['#ff4f7a', '#37d6ff', '#f7e158', '#9b7bff', '#e8e8ff', '#4dffa8'],
      steel: '#2a2c55', wood: '#3a2a5c',
      waterBig: 0x070920, stars: 380, sunScale: 46, sunOp: 0.35, sparkle: '#8fd4ff',
      ground: {
        water: '#070920', waterLine: '#1b2f7a', ground: '#101335',
        blocks: ['#171a44', '#1c194e', '#131d40', '#1f193b'], park: '#0f373d', plaza: '#241f5a',
        road: '#1a1e50', roadEdge: '#0a0c26', lane: '#38f2ff'
      }
    }
  };

  /* 오브젝트 종류 (req: 삼키는 데 필요한 블랙홀 반지름, rad: 충돌 반지름) */
  var TYPES = {
    cone: { b: bCone, req: 0.9, rad: 0.28, pts: 5, tier: 1 },
    mailbox: { b: bMailbox, req: 0.9, rad: 0.36, pts: 8, tier: 1 },
    bin: { b: bBin, req: 0.9, rad: 0.34, pts: 8, tier: 1 },
    hydrant: { b: bHydrant, req: 0.9, rad: 0.3, pts: 6, tier: 1 },
    bench: { b: bBench, req: 0.95, rad: 0.62, pts: 10, tier: 1 },
    bike: { b: bBike, req: 0.95, rad: 0.55, pts: 12, tier: 1 },
    signal: { b: bSignal, req: 1.0, rad: 0.4, pts: 10, tier: 1 },
    lamp: { b: bLamp, req: 1.7, rad: 0.55, pts: 18, tier: 2 },
    tree: { b: bTree, req: 1.7, rad: 0.75, pts: 16, tier: 2 },
    kiosk: { b: bKiosk, req: 1.7, rad: 0.72, pts: 24, tier: 2 },
    stall: { b: bStall, req: 1.75, rad: 0.82, pts: 26, tier: 2 },
    car: { b: bCar, req: 1.75, rad: 1.0, pts: 30, tier: 2 },
    taxi: { b: bTaxi, req: 1.75, rad: 1.0, pts: 34, tier: 2 },
    busstop: { b: bBusStop, req: 2.7, rad: 1.25, pts: 55, tier: 3 },
    bus: { b: bBus, req: 2.75, rad: 1.9, pts: 70, tier: 3 },
    truck: { b: bTruck, req: 2.75, rad: 1.5, pts: 75, tier: 3 },
    foodtruck: { b: bFoodtruck, req: 2.75, rad: 1.45, pts: 80, tier: 3 },
    container: { b: bContainer, req: 2.8, rad: 1.3, pts: 60, tier: 3 },
    yacht: { b: bYacht, req: 2.7, rad: 1.5, pts: 70, tier: 3 },
    shop: { b: bShop, req: 4.3, rad: 1.7, pts: 140, tier: 4 },
    cafe: { b: bCafe, req: 4.3, rad: 1.6, pts: 130, tier: 4 },
    gas: { b: bGas, req: 4.3, rad: 1.7, pts: 150, tier: 4 },
    apartment: { b: bApartment, req: 4.3, rad: 1.85, pts: 190, tier: 4 },
    hotel: { b: bHotel, req: 6.7, rad: 2.3, pts: 380, tier: 5 },
    dept: { b: bDept, req: 6.7, rad: 2.6, pts: 450, tier: 5 },
    clock: { b: bClock, req: 6.7, rad: 1.5, pts: 360, tier: 5 },
    skyscraper: { b: bSkyscraper, req: 6.7, rad: 1.9, pts: 420, tier: 5 },
    crane: { b: bCrane, req: 6.7, rad: 2.2, pts: 340, tier: 5 },
    ferris: { b: bFerris, req: 10.2, rad: 4.3, pts: 1500, tier: 6, landmark: true },
    lighthouse: { b: bLighthouse, req: 10.2, rad: 1.6, pts: 1200, tier: 6, landmark: true },
    neonTower: { b: bNeonTower, req: 10.2, rad: 2.0, pts: 1400, tier: 6, landmark: true }
  };

  /* ───────────────────────── 렌더러 · 장면 ───────────────────────── */
  var renderer, scene, camera;
  var VW = 0, VH = 0, quality = 2;
  try {
    renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  } catch (e1) {
    try {
      renderer = new T.WebGLRenderer({ canvas: canvas, antialias: false, alpha: false });
    } catch (e2) {
      try {
        var ctx = canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
        if (!ctx) throw new Error('webgl_context_null');
        renderer = new T.WebGLRenderer({ canvas: canvas, context: ctx, antialias: false });
      } catch (e3) {
        var d2 = document.querySelector('.t-desc');
        if (d2) d2.textContent = '이 앱 화면에서 3D(WebGL)가 차단됐어 (' + (e3 && e3.message ? e3.message : 'unknown') + ').';
        return;
      }
    }
  }
  renderer.setClearColor(0x07070f, 1);
  renderer.outputEncoding = T.sRGBEncoding;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;

  scene = new T.Scene();
  camera = new T.PerspectiveCamera(52, 1, 0.8, 1400);

  /* 공유 지오메트리 */
  var G = {
    box: new T.BoxGeometry(1, 1, 1),
    cyl: new T.CylinderGeometry(0.5, 0.5, 1, 10),
    taper: new T.CylinderGeometry(0.38, 0.5, 1, 12),
    cone: new T.ConeGeometry(0.5, 1, 12),
    sph: new T.SphereGeometry(0.5, 10, 8),
    torus: new T.TorusGeometry(0.5, 0.1, 6, 20),
    wheel: new T.TorusGeometry(0.5, 0.075, 6, 18),
    bigRing: new T.TorusGeometry(1, 0.022, 6, 60),
    circle: new T.CircleGeometry(1, 40),
    ring: new T.RingGeometry(0.86, 1, 56)
  };

  /* 재질 캐시 */
  var matCache = new Map();
  function mat(hex, o) {
    o = o || {};
    var key = hex + '|' + (o.r === undefined ? '' : o.r) + '|' + (o.m === undefined ? '' : o.m) + '|' + (o.e === undefined ? '' : o.e) + '|' + (o.ei === undefined ? '' : o.ei) + (o.flat ? '|f' : '');
    var m = matCache.get(key);
    if (!m) {
      m = new T.MeshStandardMaterial({
        color: hex,
        roughness: o.r === undefined ? 0.82 : o.r,
        metalness: o.m === undefined ? 0.04 : o.m,
        emissive: o.e === undefined ? 0x000000 : o.e,
        emissiveIntensity: o.ei === undefined ? 1 : o.ei,
        flatShading: !!o.flat
      });
      matCache.set(key, m);
    }
    return m;
  }
  var glowCache = new Map();
  function glow(hex) {
    var m = glowCache.get(hex);
    if (!m) {
      m = new T.MeshBasicMaterial({ color: hex, toneMapped: false });
      glowCache.set(hex, m);
    }
    return m;
  }

  /* 메시 도우미 (y 는 중심 높이) */
  function bx(parent, m, w, h, d, x, y, z, ry) {
    var o = new T.Mesh(G.box, m);
    o.scale.set(w, h, d); o.position.set(x, y, z);
    if (ry) o.rotation.y = ry;
    parent.add(o); return o;
  }
  function cy(parent, m, d, h, x, y, z, geo) {
    var o = new T.Mesh(geo || G.cyl, m);
    o.scale.set(d, h, d); o.position.set(x, y, z);
    parent.add(o); return o;
  }
  function cn(parent, m, d, h, x, y, z) {
    var o = new T.Mesh(G.cone, m);
    o.scale.set(d, h, d); o.position.set(x, y, z);
    parent.add(o); return o;
  }
  function sp(parent, m, d, x, y, z) {
    var o = new T.Mesh(G.sph, m);
    o.scale.set(d, d, d); o.position.set(x, y, z);
    parent.add(o); return o;
  }

  /* ───────────────────────── 텍스처 ───────────────────────── */
  function makeRadialTexture(size, hard) {
    var c = document.createElement('canvas'); c.width = c.height = size;
    var g = c.getContext('2d');
    var gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    if (hard) { gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); }
    else { gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(0.22, 'rgba(255,255,255,.5)'); gr.addColorStop(0.55, 'rgba(255,255,255,.14)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); }
    g.fillStyle = gr; g.fillRect(0, 0, size, size);
    var tx = new T.CanvasTexture(c);
    return tx;
  }
  var TEX_DOT = makeRadialTexture(48, true);
  var TEX_HALO = makeRadialTexture(128, false);
  // 강착원반 바깥 번짐용 도넛 글로우 (가운데 구멍은 검게 유지)
  var TEX_RINGHALO = (function () {
    var size = 128, c = document.createElement('canvas'); c.width = c.height = size;
    var g = c.getContext('2d');
    var gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,0)');
    gr.addColorStop(0.36, 'rgba(255,255,255,0)');
    gr.addColorStop(0.5, 'rgba(255,255,255,.5)');
    gr.addColorStop(0.62, 'rgba(255,255,255,.32)');
    gr.addColorStop(0.82, 'rgba(255,255,255,.1)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, size, size);
    return new T.CanvasTexture(c);
  })();

  var clockTexCache = null;
  function clockTexture() {
    if (clockTexCache) return clockTexCache;
    var c = document.createElement('canvas'); c.width = c.height = 128;
    var g = c.getContext('2d');
    g.fillStyle = '#f6edd6'; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = '#3a2b2b'; g.lineWidth = 9; g.beginPath(); g.arc(64, 64, 54, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = '#3a2b2b';
    for (var i = 0; i < 12; i++) {
      var a = i / 12 * Math.PI * 2;
      g.lineWidth = i % 3 === 0 ? 5 : 2.5;
      g.beginPath();
      g.moveTo(64 + Math.cos(a) * 40, 64 + Math.sin(a) * 40);
      g.lineTo(64 + Math.cos(a) * 48, 64 + Math.sin(a) * 48);
      g.stroke();
    }
    g.lineCap = 'round';
    g.lineWidth = 6; g.beginPath(); g.moveTo(64, 64); g.lineTo(64 - 20, 64 - 16); g.stroke();
    g.lineWidth = 4; g.beginPath(); g.moveTo(64, 64); g.lineTo(64 + 28, 64 - 22); g.stroke();
    g.fillStyle = '#3a2b2b'; g.beginPath(); g.arc(64, 64, 6, 0, Math.PI * 2); g.fill();
    clockTexCache = new T.CanvasTexture(c);
    clockTexCache.encoding = T.sRGBEncoding;
    return clockTexCache;
  }

  function makeGroundTexture(key) {
    var T_ = THEMES[key], Gc = T_.ground;
    var S = 1024, c = document.createElement('canvas'); c.width = c.height = S;
    var x = c.getContext('2d');
    var W = 340, k = S / W, cx = S / 2, cy = S / 2;
    var rnd = mulberry32(T_.seed);
    x.fillStyle = Gc.water; x.fillRect(0, 0, S, S);
    // 물결
    x.strokeStyle = Gc.waterLine; x.lineWidth = 1.3;
    for (var i = 0; i < 80; i++) {
      var wx = rnd() * S, wy = rnd() * S, wl = 16 + rnd() * 80;
      x.globalAlpha = 0.18 + rnd() * 0.35;
      x.beginPath(); x.moveTo(wx, wy); x.lineTo(wx + wl, wy + (rnd() - 0.5) * 4); x.stroke();
    }
    x.globalAlpha = 1;
    // 섬
    x.beginPath(); x.arc(cx, cy, 158 * k, 0, Math.PI * 2); x.fillStyle = Gc.ground; x.fill();
    x.save(); x.beginPath(); x.arc(cx, cy, 158 * k, 0, Math.PI * 2); x.clip();
    // 구역 블록
    var rings = [[10, 40], [40, 76], [76, 116], [116, 154]];
    var segs = 14;
    for (var ri = 0; ri < rings.length; ri++) {
      var rg = rings[ri];
      for (var s = 0; s < segs; s++) {
        var a0 = s / segs * Math.PI * 2 + ri * 0.13;
        var a1 = (s + 1) / segs * Math.PI * 2 + ri * 0.13;
        var p = rnd();
        var col = Gc.blocks[(rnd() * Gc.blocks.length) | 0];
        if (p < 0.13) col = Gc.park; else if (p < 0.2) col = Gc.plaza;
        x.beginPath();
        x.arc(cx, cy, (rg[1] - 2.8) * k, a0 + 0.014, a1 - 0.014);
        x.arc(cx, cy, (rg[0] + 2.8) * k, a1 - 0.014, a0 + 0.014, true);
        x.closePath();
        x.fillStyle = col; x.globalAlpha = key === 'neon' ? 0.95 : 0.82; x.fill();
      }
    }
    x.globalAlpha = 1;
    // 미세 노이즈
    for (var j = 0; j < 1100; j++) {
      var na = rnd() * Math.PI * 2, nd = Math.sqrt(rnd()) * 156;
      x.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.05)';
      var sz = 1 + rnd() * 2.4;
      x.fillRect(cx + Math.cos(na) * nd * k, cy + Math.sin(na) * nd * k, sz, sz);
    }
    // 방사형 큰길 8
    x.lineCap = 'round';
    for (var a = 0; a < 8; a++) {
      var ang = a / 8 * Math.PI * 2 + 0.21;
      x.strokeStyle = Gc.road; x.lineWidth = 4.6 * k;
      x.beginPath();
      x.moveTo(cx + Math.cos(ang) * 10 * k, cy + Math.sin(ang) * 10 * k);
      x.lineTo(cx + Math.cos(ang) * 157 * k, cy + Math.sin(ang) * 157 * k);
      x.stroke();
    }
    // 순환 도로
    var rrList = [14, 40, 76, 116, 150];
    for (var q = 0; q < rrList.length; q++) {
      x.beginPath(); x.arc(cx, cy, rrList[q] * k, 0, Math.PI * 2);
      x.strokeStyle = Gc.road; x.lineWidth = (rrList[q] === 150 ? 2.6 : 4.4) * k; x.stroke();
    }
    // 중앙 광장
    x.beginPath(); x.arc(cx, cy, 6.2 * k, 0, Math.PI * 2); x.fillStyle = Gc.plaza; x.fill();
    // 차선 · 네온
    if (key === 'neon') {
      x.globalAlpha = 0.9; x.lineWidth = 0.5 * k;
      for (var n = 0; n < rrList.length; n++) {
        x.strokeStyle = n % 2 ? '#ff42d1' : '#38f2ff';
        x.beginPath(); x.arc(cx, cy, rrList[n] * k, 0, Math.PI * 2); x.stroke();
      }
      for (var m = 0; m < 8; m++) {
        var ang2 = m / 8 * Math.PI * 2 + 0.21;
        x.strokeStyle = m % 2 ? '#38f2ff' : '#ff42d1';
        x.beginPath();
        x.moveTo(cx + Math.cos(ang2) * 10 * k, cy + Math.sin(ang2) * 10 * k);
        x.lineTo(cx + Math.cos(ang2) * 157 * k, cy + Math.sin(ang2) * 157 * k);
        x.stroke();
      }
      x.globalAlpha = 1;
    } else {
      x.setLineDash([3 * k, 3.6 * k]);
      x.strokeStyle = Gc.lane; x.globalAlpha = 0.72; x.lineWidth = 0.5 * k;
      var lanes = [40, 76, 116];
      for (var l = 0; l < lanes.length; l++) { x.beginPath(); x.arc(cx, cy, lanes[l] * k, 0, Math.PI * 2); x.stroke(); }
      x.setLineDash([]); x.globalAlpha = 1;
    }
    x.restore();
    // 섬 테두리
    x.beginPath(); x.arc(cx, cy, 158 * k, 0, Math.PI * 2); x.strokeStyle = Gc.roadEdge; x.lineWidth = 1.7 * k; x.stroke();
    // 네온 외곽 격자
    if (key === 'neon') {
      x.strokeStyle = 'rgba(84,116,255,.16)'; x.lineWidth = 1;
      var step = 12 * k;
      for (var gv = (S / 2) % step; gv < S; gv += step) {
        x.beginPath(); x.moveTo(gv, 0); x.lineTo(gv, S); x.stroke();
        x.beginPath(); x.moveTo(0, gv); x.lineTo(S, gv); x.stroke();
      }
    }
    var tex = new T.CanvasTexture(c);
    tex.encoding = T.sRGBEncoding;
    try { tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); } catch (e) { /* 무시 */ }
    return tex;
  }

  var facadeCache = {};
  function facades(key) {
    if (facadeCache[key]) return facadeCache[key];
    var T_ = THEMES[key];
    var arr = [];
    for (var v = 0; v < 3; v++) {
      var S = 128;
      var c = document.createElement('canvas'); c.width = c.height = S;
      var g = c.getContext('2d');
      var e = document.createElement('canvas'); e.width = e.height = S;
      var ge = e.getContext('2d');
      var rnd = mulberry32(T_.seed * 7 + v * 101 + 5);
      g.fillStyle = T_.facades[v]; g.fillRect(0, 0, S, S);
      g.fillStyle = 'rgba(0,0,0,.1)'; g.fillRect(0, 0, S, 5); g.fillRect(0, S - 5, S, 5);
      ge.fillStyle = '#000'; ge.fillRect(0, 0, S, S);
      var cols = 4 + (v % 2), rows = 6, mx = 10, my = 12;
      var cw = (S - mx * 2) / cols, ch = (S - my * 2) / rows;
      for (var r = 0; r < rows; r++) {
        for (var ci = 0; ci < cols; ci++) {
          var wx2 = mx + ci * cw + cw * 0.17, wy2 = my + r * ch + ch * 0.15;
          var ww = cw * 0.66, wh = ch * 0.64;
          var lit = rnd() < (key === 'neon' ? 0.62 : (key === 'sunset' ? 0.46 : 0.38));
          var col = T_.litColors[(rnd() * T_.litColors.length) | 0];
          g.fillStyle = lit ? col : T_.windowDark;
          g.fillRect(wx2, wy2, ww, wh);
          if (lit) { ge.fillStyle = col; ge.fillRect(wx2, wy2, ww, wh); }
        }
      }
      var map = new T.CanvasTexture(c); map.encoding = T.sRGBEncoding;
      var emap = new T.CanvasTexture(e); emap.encoding = T.sRGBEncoding;
      var side = new T.MeshStandardMaterial({
        map: map, emissiveMap: emap, emissive: 0xffffff, emissiveIntensity: T_.emissiveK,
        roughness: 0.86, metalness: 0.04
      });
      var roof = mat(T_.roofs[v % T_.roofs.length], { r: 0.9 });
      arr.push({ side: side, roof: roof });
    }
    facadeCache[key] = arr;
    return arr;
  }
  function bld(g, th, variant, w, h, d, yBase, x, z) {
    var f = facades(th.key)[variant % 3];
    var m = new T.Mesh(G.box, [f.side, f.side, f.roof, f.roof, f.side, f.side]);
    m.scale.set(w, h, d);
    m.position.set(x || 0, (yBase || 0) + h / 2, z || 0);
    g.add(m);
    return m;
  }
  function pick(arr, rnd) { return arr[(rnd() * arr.length) | 0]; }

  /* ───────────────────────── 오브젝트 빌더 ───────────────────────── */
  function bCone(g) {
    bx(g, mat('#2c2c34', { r: 0.9 }), 0.44, 0.06, 0.44, 0, 0.03, 0);
    cn(g, mat('#ff7a2a', { r: 0.55 }), 0.36, 0.6, 0, 0.36, 0);
    cy(g, mat('#f5f1e8', { r: 0.6 }), 0.2, 0.09, 0, 0.33, 0);
  }
  function bMailbox(g, th, rnd) {
    var col = th.key === 'neon' ? '#ff5a6e' : '#d94036';
    cy(g, mat('#34363c', { r: 0.8 }), 0.13, 0.5, 0, 0.25, 0);
    bx(g, mat(col, { r: 0.6 }), 0.56, 0.42, 0.44, 0, 0.7, 0);
    sp(g, mat(col, { r: 0.6 }), 0.56, 0, 0.92, 0).scale.set(0.56, 0.3, 0.44);
    bx(g, mat('#ffffff', { r: 0.5 }), 0.3, 0.1, 0.02, 0, 0.74, 0.23);
  }
  function bBin(g, th, rnd) {
    var col = th.key === 'neon' ? '#2b8f9c' : '#2f6e5e';
    cy(g, mat(col, { r: 0.7 }), 0.54, 0.62, 0, 0.31, 0);
    cy(g, mat('#22262c', { r: 0.6 }), 0.6, 0.09, 0, 0.66, 0);
    cy(g, mat('#3c424a', { r: 0.6 }), 0.16, 0.08, 0, 0.74, 0);
  }
  function bHydrant(g, th, rnd) {
    var col = th.key === 'neon' ? '#ff4f7a' : '#d63a2e';
    cy(g, mat(col, { r: 0.55 }), 0.3, 0.46, 0, 0.23, 0);
    sp(g, mat(col, { r: 0.55 }), 0.32, 0, 0.5, 0);
    bx(g, mat(col, { r: 0.55 }), 0.56, 0.11, 0.13, 0, 0.32, 0);
    cy(g, mat('#f2c14e', { r: 0.5 }), 0.14, 0.08, 0, 0.64, 0);
  }
  function bBench(g, th, rnd) {
    var wood = mat(th.wood, { r: 0.85 }), iron = mat(th.steel, { r: 0.6, m: 0.4 });
    bx(g, wood, 1.15, 0.07, 0.34, 0, 0.42, 0);
    bx(g, wood, 1.15, 0.26, 0.06, 0, 0.63, -0.17);
    bx(g, iron, 0.07, 0.4, 0.32, -0.48, 0.21, 0);
    bx(g, iron, 0.07, 0.4, 0.32, 0.48, 0.21, 0);
  }
  function bBike(g, th, rnd) {
    var fr = mat(pick(th.accents, rnd), { r: 0.5, m: 0.3 });
    var tire = mat('#1d1f25', { r: 0.9 });
    var w1 = new T.Mesh(G.wheel, tire); w1.scale.setScalar(0.64); w1.position.set(-0.36, 0.34, 0); g.add(w1);
    var w2 = new T.Mesh(G.wheel, tire); w2.scale.setScalar(0.64); w2.position.set(0.36, 0.34, 0); g.add(w2);
    bx(g, fr, 0.62, 0.06, 0.06, 0, 0.55, 0);
    var tube = bx(g, fr, 0.06, 0.5, 0.06, -0.08, 0.46, 0); tube.rotation.z = 0.5;
    var tube2 = bx(g, fr, 0.06, 0.54, 0.06, 0.16, 0.44, 0); tube2.rotation.z = -0.45;
    bx(g, mat('#23252b', { r: 0.8 }), 0.2, 0.05, 0.1, -0.2, 0.7, 0);
    bx(g, mat('#23252b', { r: 0.8 }), 0.05, 0.05, 0.32, 0.36, 0.69, 0);
  }
  function bSignal(g, th) {
    cy(g, mat('#33363c', { r: 0.7, m: 0.3 }), 0.11, 1.9, 0, 0.95, 0);
    bx(g, mat('#23262c', { r: 0.7 }), 0.3, 0.66, 0.26, 0, 2.08, 0);
    sp(g, glow('#ff4b3e'), 0.17, 0, 2.28, 0.14);
    sp(g, glow('#ffd24a'), 0.17, 0, 2.08, 0.14);
    sp(g, glow('#4dff8a'), 0.17, 0, 1.88, 0.14);
  }
  function bLamp(g, th) {
    var dark = mat('#2f3238', { r: 0.7, m: 0.3 });
    cy(g, dark, 0.13, 2.7, 0, 1.35, 0);
    bx(g, dark, 0.74, 0.08, 0.08, 0.3, 2.66, 0);
    bx(g, mat('#2f3238', { r: 0.7 }), 0.34, 0.1, 0.26, 0.62, 2.58, 0);
    bx(g, glow(th.key === 'neon' ? '#ffe6a8' : '#fff2c4'), 0.24, 0.06, 0.18, 0.62, 2.51, 0);
  }
  function bTree(g, th, rnd) {
    var trunk = mat('#6b4a32', { r: 0.9 });
    var leaf = mat(pick(th.trees, rnd), { r: 0.85, flat: true });
    cy(g, trunk, 0.26, 0.9, 0, 0.45, 0);
    if (rnd() < 0.5) {
      sp(g, leaf, 1.3, 0, 1.42, 0);
      sp(g, leaf, 0.98, 0.08, 2.0, 0.05);
      sp(g, leaf, 0.66, -0.06, 2.48, 0);
    } else {
      cn(g, leaf, 1.2, 1.15, 0, 1.3, 0);
      cn(g, leaf, 0.9, 0.95, 0, 2.08, 0);
      cn(g, leaf, 0.58, 0.72, 0, 2.72, 0);
    }
  }
  function bKiosk(g, th, rnd) {
    var c1 = pick(th.accents, rnd), c2 = pick(th.accents, rnd);
    bx(g, mat(c1, { r: 0.7 }), 1.02, 0.62, 0.72, 0, 0.31, 0);
    bx(g, mat('#2a2d33', { r: 0.8 }), 1.04, 0.2, 0.06, 0, 0.42, 0.37);
    bx(g, mat(c2, { r: 0.6 }), 1.18, 0.08, 0.88, 0, 0.7, 0.02).rotation.x = -0.12;
    bx(g, glow('#fff4cf'), 0.72, 0.16, 0.05, 0, 0.62, 0.4);
  }
  function bStall(g, th, rnd) {
    var c1 = pick(th.accents, rnd), c2 = pick(th.accents, rnd);
    bx(g, mat(c1, { r: 0.75 }), 1.1, 0.5, 0.7, 0, 0.3, 0);
    bx(g, mat('#3a3d44', { r: 0.8 }), 1.14, 0.06, 0.74, 0, 0.58, 0);
    var pole = mat('#2f3238', { r: 0.7 });
    bx(g, pole, 0.05, 1.3, 0.05, -0.62, 0.65, -0.4);
    bx(g, pole, 0.05, 1.3, 0.05, 0.62, 0.65, -0.4);
    bx(g, pole, 0.05, 1.3, 0.05, -0.62, 0.65, 0.4);
    bx(g, pole, 0.05, 1.3, 0.05, 0.62, 0.65, 0.4);
    bx(g, mat(c2, { r: 0.6 }), 1.5, 0.09, 1.0, 0, 1.36, 0);
    bx(g, mat(pick(th.accents, rnd), { r: 0.6 }), 0.3, 0.16, 0.26, -0.3, 0.68, 0.05);
    bx(g, mat(pick(th.accents, rnd), { r: 0.6 }), 0.26, 0.22, 0.24, 0.08, 0.71, -0.05);
    bx(g, mat(pick(th.accents, rnd), { r: 0.6 }), 0.3, 0.14, 0.26, 0.34, 0.67, 0.08);
  }
  function carBody(g, th, rnd, bodyHex, taxi) {
    var paint = mat(bodyHex, { r: 0.35, m: 0.35 });
    var glassM = mat('#22303e', { r: 0.2, m: 0.55 });
    bx(g, mat('#1b1d23', { r: 0.8 }), 1.94, 0.22, 0.96, 0, 0.2, 0);
    bx(g, paint, 1.9, 0.36, 0.92, 0, 0.48, 0);
    bx(g, glassM, 1.04, 0.34, 0.82, -0.08, 0.82, 0);
    bx(g, paint, 0.96, 0.08, 0.86, -0.08, 0.99, 0);
    if (taxi) bx(g, glow('#fff8d8'), 0.36, 0.14, 0.2, -0.1, 1.1, 0);
  }
  function bCar(g, th, rnd) { carBody(g, th, rnd, pick(th.vehicles, rnd), false); }
  function bTaxi(g, th, rnd) { carBody(g, th, rnd, th.key === 'neon' ? '#ffe14a' : '#f7c531', true); }
  function bBus(g, th, rnd) {
    var c = pick(th.accents, rnd);
    var glassM = mat('#26384a', { r: 0.15, m: 0.6 });
    bx(g, mat('#1b1d23', { r: 0.8 }), 3.7, 0.28, 1.58, 0, 0.26, 0);
    bx(g, mat(c, { r: 0.42, m: 0.25 }), 3.62, 0.52, 1.52, 0, 0.66, 0);
    bx(g, glassM, 3.5, 0.44, 1.56, 0, 1.1, 0);
    bx(g, mat(c, { r: 0.5 }), 3.56, 0.14, 1.46, 0, 1.39, 0);
  }
  function bTruck(g, th, rnd) {
    var c = pick(th.accents, rnd), box = pick(th.walls, rnd);
    bx(g, mat('#1b1d23', { r: 0.8 }), 2.7, 0.26, 1.34, 0, 0.25, 0);
    bx(g, mat(c, { r: 0.45, m: 0.25 }), 0.98, 0.92, 1.36, 1.0, 0.84, 0);
    bx(g, mat('#26384a', { r: 0.2, m: 0.5 }), 0.1, 0.38, 1.2, 1.48, 1.02, 0);
    bx(g, mat(box, { r: 0.7 }), 1.78, 1.28, 1.42, -0.44, 1.02, 0);
    bx(g, mat(c, { r: 0.5 }), 1.8, 0.08, 1.44, -0.44, 1.68, 0);
  }
  function bFoodtruck(g, th, rnd) {
    var c = pick(th.accents, rnd), c2 = pick(th.accents, rnd);
    bx(g, mat('#1b1d23', { r: 0.8 }), 2.56, 0.24, 1.32, 0, 0.24, 0);
    bx(g, mat(c, { r: 0.45, m: 0.2 }), 2.46, 1.02, 1.32, -0.04, 0.86, 0);
    bx(g, mat('#26384a', { r: 0.2, m: 0.5 }), 0.5, 0.44, 1.2, 1.02, 1.02, 0);
    bx(g, mat('#3a3d44', { r: 0.8 }), 1.3, 0.06, 0.5, -0.2, 1.2, 0.86);
    bx(g, mat(c2, { r: 0.6 }), 1.4, 0.08, 0.62, -0.2, 1.46, 0.82).rotation.x = 0.16;
    bx(g, glow('#fff2c0'), 1.0, 0.26, 0.06, -0.2, 1.66, 0.5);
  }
  function bBusStop(g, th, rnd) {
    var c = pick(th.accents, rnd);
    var steel = mat('#3a424c', { r: 0.6, m: 0.35 });
    bx(g, mat(c, { r: 0.5 }), 2.24, 0.1, 1.06, 0, 1.72, 0);
    bx(g, steel, 0.09, 1.7, 0.09, -0.95, 0.85, -0.36);
    bx(g, steel, 0.09, 1.7, 0.09, 0.95, 0.85, -0.36);
    bx(g, mat('#2c4258', { r: 0.15, m: 0.5 }), 2.1, 1.16, 0.06, 0, 0.98, -0.5);
    bx(g, mat(th.wood, { r: 0.85 }), 1.5, 0.08, 0.36, -0.1, 0.5, -0.2);
    cy(g, steel, 0.08, 1.9, 1.22, 0.95, 0.34);
    bx(g, glow('#fff2c0'), 0.46, 0.34, 0.07, 1.22, 1.82, 0.34);
  }
  function bContainer(g, th, rnd) {
    var c = pick(['#ff7f4a', '#2fa89a', '#f2c14e', '#3d8fd1', '#e85d75', '#8b5cf6'], rnd);
    bx(g, mat(c, { r: 0.6, m: 0.15 }), 2.36, 1.06, 1.18, 0, 0.54, 0);
    bx(g, mat('#2a2d33', { r: 0.7 }), 2.4, 0.07, 1.22, 0, 1.08, 0);
    bx(g, mat(c, { r: 0.6 }), 0.1, 1.02, 1.24, -0.6, 0.54, 0);
    bx(g, mat(c, { r: 0.6 }), 0.1, 1.02, 1.24, 0.6, 0.54, 0);
  }
  function bYacht(g, th, rnd) {
    var hull = mat('#eef3f6', { r: 0.4, m: 0.1 });
    var c = pick(th.accents, rnd);
    bx(g, hull, 2.9, 0.5, 1.02, 0, 0.3, 0);
    bx(g, mat(c, { r: 0.5 }), 2.94, 0.1, 1.06, 0, 0.12, 0);
    bx(g, mat('#e8eef2', { r: 0.5 }), 1.9, 0.24, 0.86, -0.2, 0.66, 0);
    bx(g, hull, 1.0, 0.42, 0.72, -0.45, 0.96, 0);
    cy(g, mat('#d7dde2', { r: 0.5 }), 0.08, 1.9, 0.35, 1.55, 0);
    bx(g, mat(c, { r: 0.6 }), 0.04, 0.3, 0.44, 0.35, 2.4, 0.1);
  }
  function bShop(g, th, rnd) {
    var c = pick(th.accents, rnd);
    bld(g, th, 0, 2.4, 1.95, 2.2, 0);
    bx(g, mat(c, { r: 0.6 }), 2.34, 0.12, 0.56, 0, 1.08, 1.3);
    bx(g, glow(th.key === 'neon' ? c : '#fff3cc'), 1.88, 0.34, 0.08, 0, 1.72, 1.14);
    bx(g, mat('#2a2d33', { r: 0.8 }), 0.72, 0.3, 0.62, 0.5, 2.08, -0.4);
  }
  function bCafe(g, th, rnd) {
    var c = pick(th.accents, rnd);
    bld(g, th, 1, 2.2, 1.5, 2.0, 0);
    bx(g, glow(th.key === 'neon' ? c : '#fff0c8'), 1.42, 0.28, 0.08, 0, 1.24, 1.02);
    cy(g, mat('#3a3d44', { r: 0.7 }), 0.07, 1.32, 0.86, 0.66, 0.92);
    cn(g, mat(c, { r: 0.6 }), 1.14, 0.36, 0.86, 1.46, 0.92);
    cy(g, mat('#e8dcc8', { r: 0.7 }), 0.56, 0.08, 0.86, 0.56, 0.92);
  }
  function bApartment(g, th, rnd) {
    bld(g, th, 2, 2.5, 3.5, 2.4, 0);
    bx(g, mat(pick(th.roofs, rnd), { r: 0.9 }), 2.62, 0.16, 2.52, 0, 3.58, 0);
    cy(g, mat('#c9d1d6', { r: 0.7 }), 0.72, 0.56, -0.52, 4.0, -0.3);
    cy(g, mat('#3a3d44', { r: 0.6 }), 0.05, 0.8, 0.72, 4.05, 0.42);
    bx(g, mat('#22303e', { r: 0.2, m: 0.5 }), 0.72, 0.6, 0.1, 0, 0.3, 1.22);
  }
  function bGas(g, th, rnd) {
    var c = pick(th.accents, rnd);
    var steel = mat('#e9eef1', { r: 0.6, m: 0.2 });
    cy(g, steel, 0.16, 1.5, -1.25, 0.75, -0.85);
    cy(g, steel, 0.16, 1.5, 1.25, 0.75, -0.85);
    cy(g, steel, 0.16, 1.5, -1.25, 0.75, 0.85);
    cy(g, steel, 0.16, 1.5, 1.25, 0.75, 0.85);
    bx(g, mat(c, { r: 0.5 }), 3.1, 0.18, 2.34, 0, 1.58, 0);
    bx(g, mat('#ffffff', { r: 0.5 }), 3.0, 0.08, 2.2, 0, 1.45, 0);
    bx(g, glow(th.key === 'neon' ? c : '#fff2c8'), 1.0, 0.44, 0.12, 0, 1.92, 1.02);
    bx(g, mat('#f1f4f6', { r: 0.6 }), 0.42, 0.72, 0.32, -0.55, 0.36, 0.3);
    bx(g, glow('#4dff8a'), 0.24, 0.16, 0.04, -0.55, 0.5, 0.47);
    bx(g, mat('#f1f4f6', { r: 0.6 }), 0.42, 0.72, 0.32, 0.55, 0.36, 0.3);
    bx(g, glow('#4dff8a'), 0.24, 0.16, 0.04, 0.55, 0.5, 0.47);
  }
  function bSkyscraper(g, th, rnd) {
    var c = pick(th.accents, rnd);
    bld(g, th, 0, 2.4, 6.4, 2.4, 0);
    bld(g, th, 1, 1.5, 1.3, 1.5, 6.4);
    cy(g, mat('#3d434c', { r: 0.6, m: 0.4 }), 0.1, 1.3, 0, 8.35, 0);
    sp(g, glow(c), 0.24, 0, 9.05, 0);
    if (th.key === 'neon') {
      bx(g, glow(c), 0.14, 5.9, 0.06, 0, 3.3, 1.21);
      bx(g, glow(pick(th.accents, rnd)), 0.06, 5.9, 0.14, 1.21, 3.3, 0);
    }
  }
  function bHotel(g, th, rnd) {
    var c = pick(th.accents, rnd);
    bld(g, th, 1, 3.4, 3.9, 2.6, 0);
    bx(g, mat(pick(th.roofs, rnd), { r: 0.9 }), 3.52, 0.16, 2.72, 0, 3.98, 0);
    bx(g, glow(th.key === 'neon' ? c : '#fff2cc'), 2.7, 0.5, 0.12, 0, 4.3, 0.6);
    bx(g, mat(c, { r: 0.6 }), 1.5, 0.12, 0.74, 0, 1.06, 1.5);
    bx(g, mat('#22303e', { r: 0.2, m: 0.5 }), 1.1, 0.86, 0.1, 0, 0.43, 1.31);
  }
  function bDept(g, th, rnd) {
    var c = pick(th.accents, rnd), c2 = pick(th.accents, rnd);
    bld(g, th, 2, 4.4, 3.5, 3.2, 0);
    bx(g, mat(c2, { r: 0.6 }), 4.52, 0.16, 3.32, 0, 1.22, 0);
    bx(g, glow(th.key === 'neon' ? c : '#fff2cc'), 3.2, 0.56, 0.12, 0, 3.8, 0.98);
    bx(g, mat('#22303e', { r: 0.2, m: 0.5 }), 1.6, 0.9, 0.1, 0, 0.45, 1.62);
    bx(g, mat(pick(th.roofs, rnd), { r: 0.9 }), 3.0, 0.22, 2.0, 0, 3.6, -0.3);
  }
  function bClock(g, th, rnd) {
    var stone = mat(pick(th.walls.concat(th.roofs), rnd), { r: 0.9 });
    bx(g, stone, 1.7, 4.4, 1.7, 0, 2.2, 0);
    bx(g, mat(pick(th.roofs, rnd), { r: 0.85 }), 1.86, 0.22, 1.86, 0, 4.42, 0);
    var cm = new T.MeshBasicMaterial({ map: clockTexture() });
    var f1 = new T.Mesh(G.circle, cm); f1.scale.setScalar(0.62); f1.position.set(0, 3.65, 0.87); g.add(f1);
    var f2 = new T.Mesh(G.circle, cm); f2.scale.setScalar(0.62); f2.position.set(0, 3.65, -0.87); f2.rotation.y = Math.PI; g.add(f2);
    cn(g, mat(pick(th.roofs, rnd), { r: 0.8 }), 2.0, 1.4, 0, 5.2, 0);
    cy(g, mat('#3a3d44', { r: 0.6, m: 0.4 }), 0.1, 0.9, 0, 6.3, 0);
    sp(g, glow(th.key === 'neon' ? '#ffe14a' : '#ffd98a'), 0.26, 0, 6.8, 0);
    if (th.key === 'neon') bx(g, glow('#38f2ff'), 1.74, 0.1, 1.74, 0, 1.4, 0);
  }
  function bFerris(g, th, rnd) {
    var steel = mat('#d9dee3', { r: 0.5, m: 0.45 });
    var steel2 = mat(pick(th.accents, rnd), { r: 0.5, m: 0.2 });
    var legL = bx(g, steel, 0.26, 5.7, 0.26, -1.32, 2.35, -0.35); legL.rotation.z = -0.5;
    var legR = bx(g, steel, 0.26, 5.7, 0.26, 1.32, 2.35, -0.35); legR.rotation.z = 0.5;
    var legL2 = bx(g, steel, 0.26, 5.7, 0.26, -1.32, 2.35, 0.35); legL2.rotation.z = -0.5;
    var legR2 = bx(g, steel, 0.26, 5.7, 0.26, 1.32, 2.35, 0.35); legR2.rotation.z = 0.5;
    bx(g, steel, 2.4, 0.24, 0.24, 0, 1.15, 0);
    var w = new T.Group(); w.position.set(0, 4.62, 0); g.add(w);
    var rim1 = new T.Mesh(G.bigRing, glow(th.key === 'neon' ? '#ff42d1' : '#ffe2b0')); rim1.scale.setScalar(4.25); rim1.position.z = 0.26; w.add(rim1);
    var rim2 = new T.Mesh(G.bigRing, glow(th.key === 'neon' ? '#38f2ff' : '#ffe2b0')); rim2.scale.setScalar(4.25); rim2.position.z = -0.26; w.add(rim2);
    var rim3 = new T.Mesh(G.bigRing, steel); rim3.scale.setScalar(3.1); w.add(rim3);
    for (var i = 0; i < 8; i++) {
      var spk = bx(w, steel, 0.1, 8.3, 0.1, 0, 0, 0);
      spk.rotation.z = i * Math.PI / 8;
    }
    var hub = cy(w, steel2, 0.62, 0.8, 0, 0, 0, G.cyl); hub.rotation.x = Math.PI / 2;
    for (var k2 = 0; k2 < 8; k2++) {
      var a = k2 * Math.PI / 4 + Math.PI / 8;
      var gx = Math.cos(a) * 4.25, gy = Math.sin(a) * 4.25;
      bx(w, mat(pick(th.accents, rnd), { r: 0.5 }), 0.72, 0.64, 0.56, gx, gy, 0);
    }
    g.userData.spin = w;
    bx(g, mat('#3a3d44', { r: 0.7 }), 2.2, 0.3, 1.5, 0, 0.15, -0.4);
  }
  function bLighthouse(g, th, rnd) {
    var white = mat('#eef2f4', { r: 0.7 });
    var red = mat('#d93d33', { r: 0.6 });
    cy(g, white, 2.3, 1.7, 0, 0.85, 0, G.taper);
    cy(g, red, 1.86, 1.55, 0, 2.45, 0, G.taper);
    cy(g, white, 1.52, 1.5, 0, 3.97, 0, G.taper);
    cy(g, mat('#2f3238', { r: 0.6 }), 1.56, 0.22, 0, 4.82, 0);
    cy(g, glow('#fff3c4'), 1.02, 1.0, 0, 5.42, 0);
    cy(g, mat('#2f3238', { r: 0.6 }), 1.3, 0.14, 0, 5.98, 0);
    cn(g, red, 1.4, 0.86, 0, 6.48, 0);
    sp(g, glow('#fff3c4'), 0.3, 0, 7.0, 0);
    bx(g, mat('#2a2d33', { r: 0.7 }), 0.5, 0.9, 0.12, 0, 0.5, 1.16);
  }
  function bCrane(g, th, rnd) {
    var c = mat(th.key === 'harbor' ? '#f2a53c' : '#f2b84a', { r: 0.55, m: 0.25 });
    var dark = mat('#33363c', { r: 0.6, m: 0.3 });
    bx(g, c, 0.3, 5.2, 0.3, -1.05, 2.6, 0);
    bx(g, c, 0.3, 5.2, 0.3, 1.05, 2.6, 0);
    bx(g, c, 2.5, 0.26, 0.3, 0, 1.4, 0);
    bx(g, c, 2.5, 0.26, 0.3, 0, 4.95, 0);
    bx(g, dark, 5.6, 0.3, 0.4, 1.35, 5.45, 0);
    bx(g, dark, 1.0, 0.86, 0.66, -1.5, 5.1, 0);
    bx(g, mat('#e8edf0', { r: 0.6 }), 0.86, 0.86, 0.86, 0.25, 4.5, 0);
    bx(g, glow(th.key === 'neon' ? '#38f2ff' : '#fff2c0'), 0.5, 0.34, 0.9, 0.25, 4.56, 0);
    cy(g, dark, 0.06, 2.3, 3.45, 4.25, 0);
    bx(g, c, 0.44, 0.34, 0.3, 3.45, 3.04, 0);
  }
  function bNeonTower(g, th, rnd) {
    var c1 = '#38f2ff', c2 = '#ff42d1', c3 = '#ffe14a';
    bld(g, th, 0, 2.9, 7.6, 2.9, 0);
    bx(g, glow(c1), 0.18, 6.9, 0.08, 0, 3.9, 1.47);
    bx(g, glow(c2), 0.08, 6.9, 0.18, 1.47, 3.9, 0);
    bx(g, glow(c1), 0.08, 6.9, 0.18, -1.47, 3.9, 0);
    boxRingY(g, glow(c2), 2.25, 5.55);
    boxRingY(g, glow(c3), 1.9, 7.62);
    cy(g, mat('#3d434c', { r: 0.6, m: 0.4 }), 0.12, 2.0, 0, 8.7, 0);
    sp(g, glow(c3), 0.46, 0, 9.8, 0);
    bx(g, glow(c2), 1.9, 0.5, 0.08, 0, 1.2, 1.48);
  }
  function boxRingY(g, m, radius, y) {
    var o = new T.Mesh(G.torus, m);
    var s = radius / 0.6;
    o.scale.set(s, s, s * 0.6);
    o.rotation.x = Math.PI / 2;
    o.position.y = y;
    g.add(o);
    return o;
  }

  /* ───────────────────────── 도시 배치 ───────────────────────── */
  function cityPlan(key) {
    var P = [];
    var add = function (t, n, r0, r1) { P.push({ t: t, n: n, r0: r0, r1: r1 }); };
    add('cone', 2, 3.7, 7.5); add('mailbox', 2, 3.7, 8); add('bin', 2, 3.7, 8); add('hydrant', 2, 4, 9.5);
    add('bench', 2, 4, 10); add('bike', 2, 4, 10.5); add('signal', 2, 6, 15);
    add('bench', 2, 4.5, 15); add('cone', 2, 4.5, 16); add('bike', 2, 5, 17); add('bin', 2, 5, 18);
    add('cone', 5, 8, 55); add('mailbox', 4, 8, 52); add('bin', 4, 8, 56); add('hydrant', 4, 8, 48);
    add('bench', 5, 8, 60); add('bike', 5, 8, 60); add('signal', 4, 10, 70);
    add('lamp', 7, 7, 85); add('tree', 9, 6, 86); add('kiosk', 5, 10, 82); add('stall', 5, 12, 82);
    add('car', 9, 12, 96); add('taxi', 6, 12, 96);
    add('bus', 5, 20, 112); add('truck', 4, 20, 112); add('foodtruck', 4, 20, 106); add('busstop', 4, 18, 96);
    add('shop', 6, 30, 122); add('cafe', 5, 30, 122); add('apartment', 6, 36, 134); add('gas', 4, 36, 126);
    add('skyscraper', 5, 58, 143); add('hotel', 4, 55, 141); add('dept', 3, 60, 141); add('clock', 2, 60, 136);
    if (key === 'sunset') {
      add('ferris', 3, 104, 147); add('skyscraper', 2, 70, 142); add('tree', 6, 20, 70);
    } else if (key === 'harbor') {
      add('yacht', 6, 140, 153); add('container', 6, 55, 146); add('crane', 4, 96, 147);
      add('lighthouse', 2, 106, 146); add('container', 3, 30, 80); add('bus', 2, 24, 90);
    } else {
      add('neonTower', 3, 104, 147); add('clock', 2, 70, 138); add('skyscraper', 2, 70, 142); add('shop', 3, 24, 70);
    }
    return P;
  }

  function placeObjAt(env, typeId, x, z, ry, rnd, base) {
    var spec = TYPES[typeId], th = THEMES[env.key];
    var g = new T.Group();
    spec.b(g, th, rnd, env);
    g.position.set(x, 0, z);
    g.rotation.y = ry;
    g.scale.setScalar(base);
    g.traverse(function (o) { if (o.isMesh) o.castShadow = true; });
    if (g.userData.spin) env.spinners.push({ node: g.userData.spin, speed: 0.2 + rnd() * 0.18 });
    env.objectsRoot.add(g);
    var obj = { g: g, x: x, z: z, rad: spec.rad * base, req: spec.req, pts: spec.pts, spec: spec, type: typeId, state: 0, base: base, spin: 0 };
    env.objects.push(obj);
    return obj;
  }

  function populate(env, seedExtra) {
    var key = env.key, rnd = mulberry32((THEMES[key].seed + (seedExtra || 0) * 977 + 13) >>> 0);
    var placed = [];
    var tryPlace = function (rad, r0, r1) {
      for (var a = 0; a < 26; a++) {
        var ang = rnd() * Math.PI * 2;
        var rr = Math.sqrt(r0 * r0 + (r1 * r1 - r0 * r0) * rnd());
        var x = Math.cos(ang) * rr, z = Math.sin(ang) * rr;
        if (rr < 3.0 + rad) continue;
        if (rr + rad > 153) continue;
        var ok = true;
        for (var j = 0; j < placed.length; j++) {
          var p = placed[j], ddx = p.x - x, ddz = p.z - z;
          var min = (p.rad + rad) * 1.02 + 0.55;
          if (ddx * ddx + ddz * ddz < min * min) { ok = false; break; }
        }
        if (ok) return { x: x, z: z };
      }
      return null;
    };
    var items = cityPlan(key);
    for (var ii = 0; ii < items.length; ii++) {
      var it = items[ii], spec = TYPES[it.t];
      for (var n = 0; n < it.n; n++) {
        var pos = tryPlace(spec.rad, it.r0, it.r1);
        if (!pos) continue;
        var base = 0.94 + rnd() * 0.14;
        var ry;
        if (it.t === 'ferris' || it.t === 'neonTower' || it.t === 'crane' || it.t === 'clock') ry = 0;
        else if (spec.tier >= 4) ry = ((rnd() * 4) | 0) * Math.PI / 2;
        else if (spec.rad >= 0.9) ry = rnd() * Math.PI * 2;
        else ry = (rnd() - 0.5) * 1.6;
        placeObjAt(env, it.t, pos.x, pos.z, ry, rnd, base);
        placed.push({ x: pos.x, z: pos.z, rad: spec.rad * base });
      }
    }
    env.placed = placed;
  }

  function clearCity(env) {
    for (var i = 0; i < env.objects.length; i++) env.objectsRoot.remove(env.objects[i].g);
    env.objects.length = 0;
    env.spinners.length = 0;
  }

  function respawnEndless(env) {
    var key = env.key, rnd = mulberry32((Date.now() & 0xffff) + env.objects.length * 31 + 7);
    // 사라진 오브젝트 정리
    for (var i = env.objects.length - 1; i >= 0; i--) {
      if (env.objects[i].state === 2) { env.objectsRoot.remove(env.objects[i].g); env.objects.splice(i, 1); }
    }
    var lv = state.level;
    var pool = ['cone', 'mailbox', 'bin', 'hydrant', 'bench', 'bike', 'signal', 'lamp', 'tree', 'kiosk', 'stall', 'car', 'taxi'];
    if (lv >= 2) pool.push('car', 'taxi', 'kiosk', 'stall');
    if (lv >= 3) pool.push('bus', 'truck', 'foodtruck', 'busstop');
    if (lv >= 5) pool.push('shop', 'cafe');
    var r0 = Math.min(38, dispR * 3 + 16), r1 = 150;
    for (var n = 0; n < 30; n++) {
      var typeId = pool[(rnd() * pool.length) | 0];
      var spec = TYPES[typeId];
      for (var a = 0; a < 20; a++) {
        var ang = rnd() * Math.PI * 2;
        var rr = Math.sqrt(r0 * r0 + (r1 * r1 - r0 * r0) * rnd());
        var x = Math.cos(ang) * rr, z = Math.sin(ang) * rr;
        if (rr + spec.rad > 152) continue;
        var ok = true;
        for (var j = 0; j < env.objects.length; j++) {
          var o = env.objects[j];
          if (o.state === 2) continue;
          var dx = o.x - x, dz = o.z - z, min = (o.rad + spec.rad) * 1.02 + 0.5;
          if (dx * dx + dz * dz < min * min) { ok = false; break; }
        }
        if (!ok) continue;
        var base = 0.94 + rnd() * 0.14;
        var ry = spec.rad >= 0.9 ? rnd() * Math.PI * 2 : (rnd() - 0.5) * 1.6;
        placeObjAt(env, typeId, x, z, ry, rnd, base);
        freeLeft++;
        break;
      }
    }
  }

  /* ───────────────────────── 환경(테마) ───────────────────────── */
  var envs = {}, activeEnv = null;

  function makeSky(T_) {
    var geo = new T.SphereGeometry(460, 24, 14);
    var m = new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false,
      uniforms: {
        uTop: { value: new T.Color(T_.skyTop) },
        uHor: { value: new T.Color(T_.skyHorizon) },
        uSun: { value: new T.Color(T_.sunGlow) },
        uSunDir: { value: new T.Vector3().fromArray(T_.sunDir).normalize() },
        uSunPow: { value: T_.sunPow },
        uSunAmt: { value: T_.sunAmt }
      },
      vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 uTop; uniform vec3 uHor; uniform vec3 uSun; uniform vec3 uSunDir; uniform float uSunPow; uniform float uSunAmt; varying vec3 vD;' +
        'void main(){ vec3 d = normalize(vD); float h = clamp(d.y + 0.05, 0.0, 1.0); vec3 col = mix(uHor, uTop, pow(h, 0.48));' +
        ' float s = max(dot(d, uSunDir), 0.0); col += uSun * (pow(s, uSunPow) * 1.7 + pow(s, 9.0) * 0.35) * uSunAmt;' +
        ' col += uSun * exps(-abs(d.y) * 18.0) * 0.2 * uSunAmt;'.replace('exps', 'exp') +
        ' gl_FragColor = vec4(col, 1.0); }'
    });
    var mesh = new T.Mesh(geo, m);
    mesh.frustumCulled = false;
    mesh.renderOrder = -10;
    return mesh;
  }

  function makeStars(count, T_) {
    var pos = new Float32Array(count * 3);
    var rnd = mulberry32(90210 + count);
    for (var i = 0; i < count; i++) {
      var u = rnd() * Math.PI * 2, v = 0.06 + rnd() * 0.94;
      var y = v, s = Math.sqrt(Math.max(0, 1 - y * y));
      var r = 440;
      pos[i * 3] = Math.cos(u) * s * r; pos[i * 3 + 1] = y * r; pos[i * 3 + 2] = Math.sin(u) * s * r;
    }
    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    var m = new T.PointsMaterial({ color: 0xffffff, size: 2.3, sizeAttenuation: false, map: TEX_DOT, transparent: true, opacity: count > 200 ? 0.9 : 0.5, depthWrite: false, blending: T.AdditiveBlending, fog: false });
    var p = new T.Points(geo, m);
    p.frustumCulled = false;
    p.renderOrder = -9;
    return p;
  }

  function buildEnv(key) {
    var T_ = THEMES[key];
    var root = new T.Group();
    var env = { key: key, T: T_, root: root, objects: [], spinners: [], objectsRoot: new T.Group(), placed: [], fog: new T.Fog(T_.fogColor, 60, 320) };
    root.add(env.objectsRoot);

    root.add(makeSky(T_));
    if (T_.stars > 0) root.add(makeStars(T_.stars, T_));

    // 해 · 달 스프라이트
    var sunSpr = new T.Sprite(new T.SpriteMaterial({ map: TEX_HALO, color: T_.sunGlow, transparent: true, opacity: T_.sunOp, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
    var sd = new T.Vector3().fromArray(T_.sunDir).normalize();
    sunSpr.position.copy(sd).multiplyScalar(400);
    sunSpr.scale.set(T_.sunScale, T_.sunScale, 1);
    root.add(sunSpr);
    env.sunPos = sd;

    // 조명
    var hemi = new T.HemisphereLight(T_.hemiSky, T_.hemiGround, T_.hemiInt);
    root.add(hemi);
    env.hemi = hemi;
    var sun = new T.DirectionalLight(T_.sunLight, T_.sunInt);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 5;
    sun.shadow.camera.far = 420;
    sun.shadow.camera.left = -60; sun.shadow.camera.right = 60;
    sun.shadow.camera.top = 60; sun.shadow.camera.bottom = -60;
    sun.shadow.bias = -0.0009;
    if ('normalBias' in sun.shadow) sun.shadow.normalBias = 0.03;
    sun.shadow.camera.updateProjectionMatrix();
    root.add(sun);
    root.add(sun.target);
    env.sun = sun;
    env.shadowHalf = 60;

    // 먼 바다 · 땅
    var water = new T.Mesh(new T.PlaneGeometry(1500, 1500), new T.MeshStandardMaterial({ color: T_.waterBig, roughness: 0.42, metalness: key === 'neon' ? 0.1 : 0.25 }));
    water.rotation.x = -Math.PI / 2; water.position.y = -0.09;
    root.add(water);
    env.water = water;

    var ground = new T.Mesh(new T.PlaneGeometry(340, 340), new T.MeshStandardMaterial({ map: makeGroundTexture(key), roughness: 0.94, metalness: 0 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = 0;
    ground.receiveShadow = true;
    root.add(ground);
    env.ground = ground;

    // 물가 반짝임
    if (key !== 'neon') {
      var cnt = 90, sp = new Float32Array(cnt * 3);
      var rnd = mulberry32(T_.seed * 3 + 1);
      for (var i = 0; i < cnt; i++) {
        var ang = rnd() * Math.PI * 2, rr = 162 + rnd() * 30;
        sp[i * 3] = Math.cos(ang) * rr; sp[i * 3 + 1] = 0.06; sp[i * 3 + 2] = Math.sin(ang) * rr;
      }
      var sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(sp, 3));
      var sm = new T.PointsMaterial({ color: T_.sparkle, size: 1.5, map: TEX_DOT, transparent: true, opacity: 0.75, depthWrite: false, blending: T.AdditiveBlending });
      var spark = new T.Points(sg, sm); spark.frustumCulled = false;
      root.add(spark);
      env.sparkles = spark;
    }
    facades(key);
    return env;
  }

  function applyTheme(key) {
    state.theme = key;
    var env = envs[key];
    if (!env) { env = buildEnv(key); envs[key] = env; }
    if (activeEnv && activeEnv !== env) scene.remove(activeEnv.root);
    if (!env.root.parent) scene.add(env.root);
    activeEnv = env;
    scene.fog = env.fog;
    renderer.toneMappingExposure = env.T.exposure;
    var rs = document.documentElement.style;
    rs.setProperty('--accent', env.T.accent);
    rs.setProperty('--accent-soft', env.T.accentSoft);
    rs.setProperty('--accent-ink', env.T.accentInk);
    if (!env.objects.length) populate(env, runSeed);
    objects = env.objects;
    spinners = env.spinners;
    // 강제 품질 반영
    env.sun.castShadow = quality >= 1;
    updateRecordLine();
  }

  /* ───────────────────────── 블랙홀 비주얼 ───────────────────────── */
  function createHoleVisual(aHex, bHex, isPlayer) {
    var g = new T.Group();
    var core = new T.Mesh(G.circle, new T.MeshBasicMaterial({ color: 0x000000, fog: false }));
    core.rotation.x = -Math.PI / 2; core.position.y = 0.1; g.add(core);

    var funnelGeo = new T.ConeGeometry(1.0, 1.6, 36, 1, true);
    var funnel = new T.Mesh(funnelGeo, new T.MeshBasicMaterial({ color: 0x000000, side: T.DoubleSide, fog: false }));
    funnel.rotation.x = Math.PI; funnel.position.y = 0.04 - 0.8; g.add(funnel);

    var rimMat = new T.MeshBasicMaterial({ color: aHex, fog: false, toneMapped: false });
    var rim = new T.Mesh(new T.TorusGeometry(1.02, 0.065, 8, 72), rimMat);
    rim.rotation.x = -Math.PI / 2; rim.position.y = 0.115; g.add(rim);

    var rim2Mat = new T.MeshBasicMaterial({ color: bHex, fog: false, toneMapped: false, transparent: true, opacity: 0.9 });
    var rim2 = new T.Mesh(new T.TorusGeometry(1.5, 0.022, 6, 72), rim2Mat);
    rim2.rotation.x = -Math.PI / 2; rim2.position.y = 0.105; g.add(rim2);

    var diskMat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false,
      uniforms: {
        uTime: { value: 0 },
        uColA: { value: new T.Color(aHex) },
        uColB: { value: new T.Color(bHex) },
        uIntensity: { value: 0.62 }
      },
      vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform float uTime; uniform vec3 uColA; uniform vec3 uColB; uniform float uIntensity; varying vec2 vP;' +
        'void main(){ float r = length(vP); float a = atan(vP.y, vP.x);' +
        ' float inner = 0.94; float outer = 2.4;' +
        ' float band = smoothstep(inner, inner + 0.14, r) * (1.0 - smoothstep(outer - 0.65, outer, r));' +
        ' float arms = 0.5 + 0.5 * sin(a * 2.0 + log(max(r, 0.2)) * 7.0 - uTime * 3.6);' +
        ' float fine = 0.5 + 0.5 * sin(a * 5.0 - r * 15.0 + uTime * 6.5);' +
        ' float streak = pow(arms * (0.5 + 0.5 * fine), 1.7);' +
        ' float edge = smoothstep(inner, inner + 0.06, r) * (1.0 - smoothstep(outer - 0.3, outer, r));' +
        ' float glow = band * (0.3 + 1.2 * streak);' +
        ' vec3 col = mix(uColA, uColB, clamp(streak * 0.95, 0.0, 1.0));' +
        ' col += vec3(1.0) * pow(streak, 6.0) * 0.18;' +
        ' gl_FragColor = vec4(col * glow * uIntensity, clamp(glow, 0.0, 1.0) * edge); }'
    });
    var disk = new T.Mesh(new T.RingGeometry(0.9, 2.4, 96, 1), diskMat);
    disk.rotation.x = -Math.PI / 2; disk.position.y = 0.085; disk.renderOrder = 3;
    g.add(disk);

    var haloMat = new T.MeshBasicMaterial({ map: TEX_RINGHALO, color: aHex, transparent: true, opacity: 0.6, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false, toneMapped: false });
    var halo = new T.Mesh(new T.RingGeometry(0.98, 2.75, 72, 1), haloMat);
    halo.rotation.x = -Math.PI / 2; halo.position.y = 0.062; halo.renderOrder = 1;
    g.add(halo);

    return { group: g, coreMat: core.material, rimMat: rimMat, rim2Mat: rim2Mat, diskMat: diskMat, haloMat: haloMat, halo: halo, isPlayer: !!isPlayer };
  }

  var playerVis = createHoleVisual(SKIN_DEF.solar.a, SKIN_DEF.solar.b, true);
  scene.add(playerVis.group);
  var holeLight = new T.PointLight(0xffb347, 1.0, 26, 1.6);
  holeLight.position.set(0, 3, 0);
  scene.add(holeLight);

  var rivalDefs = [
    { name: '불꽃', a: '#ff4d6d', b: '#ffc2a8', hex: '#ff4d6d' },
    { name: '물결', a: '#3fd2ff', b: '#c8f4ff', hex: '#3fd2ff' },
    { name: '번개', a: '#8dff5a', b: '#f2ffc4', hex: '#8dff5a' }
  ];
  var rivalVis = [];
  for (var ri = 0; ri < 3; ri++) {
    var rv = createHoleVisual(rivalDefs[ri].a, rivalDefs[ri].b, false);
    rv.group.visible = false;
    scene.add(rv.group);
    rivalVis.push(rv);
  }

  /* 궤도 입자 */
  var ORB_N = 64;
  var orbPos = new Float32Array(ORB_N * 3);
  var orbData = [];
  (function () {
    var rnd = mulberry32(4242);
    for (var i = 0; i < ORB_N; i++) {
      orbData.push({ a: rnd() * Math.PI * 2, r: 1.0 + rnd() * 1.5, sp: 0.7 + rnd() * 1.2, y: rnd() * 0.5 });
    }
  })();
  var orbGeo = new T.BufferGeometry();
  orbGeo.setAttribute('position', new T.BufferAttribute(orbPos, 3));
  var orbMat = new T.PointsMaterial({ color: 0xffc46b, size: 0.5, map: TEX_DOT, transparent: true, opacity: 0.85, depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: true });
  var orbPoints = new T.Points(orbGeo, orbMat);
  orbPoints.frustumCulled = false;
  scene.add(orbPoints);

  /* 충격파 링 풀 */
  var waves = [];
  (function () {
    for (var i = 0; i < 6; i++) {
      var m = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false, toneMapped: false });
      var mesh = new T.Mesh(G.ring, m);
      mesh.rotation.x = -Math.PI / 2; mesh.position.y = 0.14; mesh.visible = false; mesh.renderOrder = 4;
      scene.add(mesh);
      waves.push({ mesh: mesh, mat: m, t: 0, dur: 1, r0: 1, r1: 2, op: 1, active: false });
    }
  })();
  function spawnWave(x, z, r0, r1, dur, colorHex, op) {
    for (var i = 0; i < waves.length; i++) {
      var w = waves[i];
      if (!w.active) {
        w.active = true; w.t = 0; w.dur = dur; w.r0 = r0; w.r1 = r1; w.op = op;
        w.mesh.position.x = x; w.mesh.position.z = z;
        w.mat.color.set(colorHex);
        w.mesh.visible = true;
        w.mesh.scale.setScalar(r0);
        w.mat.opacity = op;
        return;
      }
    }
  }

  /* 흡수 불꽃 파티클 풀 */
  var SPK_N = 220;
  var spkPos = new Float32Array(SPK_N * 3), spkCol = new Float32Array(SPK_N * 3);
  var spk = [];
  (function () {
    for (var i = 0; i < SPK_N; i++) { spk.push({ life: 0, max: 1, vx: 0, vy: 0, vz: 0, r: 1, g: 0, b: 1 }); spkPos[i * 3 + 1] = -999; }
  })();
  var spkGeo = new T.BufferGeometry();
  spkGeo.setAttribute('position', new T.BufferAttribute(spkPos, 3));
  spkGeo.setAttribute('color', new T.BufferAttribute(spkCol, 3));
  var spkMat = new T.PointsMaterial({ size: 0.5, map: TEX_DOT, vertexColors: true, transparent: true, opacity: 1, depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: true });
  var spkPoints = new T.Points(spkGeo, spkMat);
  spkPoints.frustumCulled = false;
  scene.add(spkPoints);
  var spkCursor = 0;
  var tmpColA = new T.Color(), tmpColB = new T.Color();
  function spawnSparks(x, z, count, colA, colB, speed, radius) {
    tmpColA.set(colA); tmpColB.set(colB);
    for (var n = 0; n < count; n++) {
      var idx = spkCursor;
      spkCursor = (spkCursor + 1) % SPK_N;
      var p = spk[idx];
      var a = Math.random() * Math.PI * 2, rr = (radius || 1) * (0.5 + Math.random() * 0.6);
      p.life = p.max = 0.45 + Math.random() * 0.5;
      p.vx = Math.cos(a) * (speed || 3) * (0.4 + Math.random() * 0.9);
      p.vz = Math.sin(a) * (speed || 3) * (0.4 + Math.random() * 0.9);
      p.vy = 1.2 + Math.random() * (speed || 3) * 0.9;
      var cmix = Math.random();
      p.r = lerp(tmpColA.r, tmpColB.r, cmix); p.g = lerp(tmpColA.g, tmpColB.g, cmix); p.b = lerp(tmpColA.b, tmpColB.b, cmix);
      spkPos[idx * 3] = x + Math.cos(a) * rr * 0.5;
      spkPos[idx * 3 + 1] = 0.15;
      spkPos[idx * 3 + 2] = z + Math.sin(a) * rr * 0.5;
    }
    spkGeo.attributes.position.needsUpdate = true;
  }

  /* ───────────────────────── 상태 ───────────────────────── */
  var state = {
    screen: 'title', theme: 'sunset', mode: 'classic', skin: 'solar',
    score: 0, mass: 0, level: 1, comboCount: 0, comboTimer: 0, maxComboMult: 1, maxComboCount: 0,
    fever: false, feverGauge: 0, feverTime: 0, runFevers: 0,
    timeLeft: 90, elapsed: 0, swallows: 0,
    hitstop: 0, shake: 0, endedBy: '',
    newAchv: [], newSkins: [], rivals: [], resultRank: null, won: false
  };
  var hole = { x: 0, z: 0, vx: 0, vz: 0 };
  var dispR = 2.3;
  var objects = [], spinners = [];
  var freeLeft = 0;
  var runSeed = 1;
  var timeNow = 0;

  /* 설정 */
  var settings = lsGet('bh.settings', null) || { bgm: true, sfx: true, bgmVol: 70, sfxVol: 80 };
  if (typeof settings.bgm !== 'boolean') settings.bgm = true;
  if (typeof settings.sfx !== 'boolean') settings.sfx = true;
  if (typeof settings.bgmVol !== 'number') settings.bgmVol = 70;
  if (typeof settings.sfxVol !== 'number') settings.sfxVol = 80;
  function saveSettings() { lsSet('bh.settings', settings); }
  function applyAudioSettings() {
    if (!BH) return;
    BH.setMusicVol(settings.bgmVol / 100);
    BH.setSfxVol(settings.sfxVol / 100);
    BH.setMusicOn(settings.bgm);
    BH.setSfxOn(settings.sfx);
  }

  /* 스킨 */
  function unlockedSkins() {
    var arr = lsGet('bh.skins', ['solar']);
    if (!Array.isArray(arr)) arr = ['solar'];
    if (arr.indexOf('solar') < 0) arr.push('solar');
    return arr;
  }
  function refreshSkins(save) {
    var have = unlockedSkins();
    var total = lsGet('bh.total', 0), fev = lsGet('bh.fevers', 0), lv6 = !!lsGet('bh.lv6', 0);
    var add = [];
    if (total >= 60 && have.indexOf('aurora') < 0) { have.push('aurora'); add.push('aurora'); }
    if (fev >= 3 && have.indexOf('violet') < 0) { have.push('violet'); add.push('violet'); }
    if (lv6 && have.indexOf('glacier') < 0) { have.push('glacier'); add.push('glacier'); }
    if (save && add.length) lsSet('bh.skins', have);
    return add;
  }
  function applySkin() {
    state.skin = SKIN_ORDER.indexOf(state.skin) >= 0 ? state.skin : 'solar';
    var s = SKIN_DEF[state.skin];
    playerVis.rimMat.color.set(s.a);
    playerVis.rim2Mat.color.set(s.b);
    playerVis.diskMat.uniforms.uColA.value.set(s.a);
    playerVis.diskMat.uniforms.uColB.value.set(s.b);
    playerVis.haloMat.color.set(s.a);
    orbMat.color.set(s.a);
    var sHex = s.a;
    document.documentElement.style.setProperty('--skin', sHex);
    updateSkinUI();
  }

  /* ───────────────────────── DOM ───────────────────────── */
  var el = {
    title: $('title'), hud: $('hud'), pause: $('pause'), result: $('result'), sheet: $('sheet'),
    score: $('score'), combo: $('combo'), swallowed: $('swallowed'), levelName: $('levelName'),
    timer: $('timer'), timerLabel: $('timerLabel'), timerWrap: $('timerWrap'),
    rivals: $('rivals'), feverBox: $('feverBox'), feverLabel: $('feverLabel'), feverPct: $('feverPct'), feverBar: $('feverBar'),
    levelBanner: $('levelBanner'), lbMain: $('lbMain'), toasts: $('toasts'), hint: $('hint'), hintText: $('hintText'),
    stick: $('stick'), stickKnob: $('stickKnob'), cursor: $('cursor'),
    feverVignette: $('feverVignette'), flash: $('flash'),
    mapSel: $('mapSel'), modeSel: $('modeSel'), modeDesc: $('modeDesc'),
    recBest: $('recBest'), recTotal: $('recTotal'), skinSel: $('skinSel'), skinName: $('skinName'), skinHint: $('skinHint'),
    startBtn: $('startBtn'), btnAchv: $('btnAchv'), btnSettings: $('btnSettings'), btnHelp: $('btnHelp'),
    pauseScore: $('pauseScore'), pauseSwallow: $('pauseSwallow'), btnResume: $('btnResume'), btnRestart: $('btnRestart'), btnQuit: $('btnQuit'), pauseBtn: $('pauseBtn'),
    btnPauseAchv: $('btnPauseAchv'), btnPauseSettings: $('btnPauseSettings'), btnPauseHelp: $('btnPauseHelp'),
    rKicker: $('rKicker'), rTitle: $('rTitle'), rScore: $('rScore'), rBest: $('rBest'), rSwallow: $('rSwallow'), rCombo: $('rCombo'),
    rLevel: $('rLevel'), rFever: $('rFever'), rRank: $('rRank'), rAchv: $('rAchv'), againBtn: $('againBtn'), homeBtn: $('homeBtn'),
    sheetClose: $('sheetClose'), tabAchv: $('tab-achv'), tabSet: $('tab-set'), tabHelp: $('tab-help'),
    toggleBgm: $('toggleBgm'), toggleSfx: $('toggleSfx'), volBgm: $('volBgm'), volSfx: $('volSfx'),
    volBgmVal: $('volBgmVal'), volSfxVal: $('volSfxVal'), btnResetSave: $('btnResetSave')
  };
  var lbSmall = el.levelBanner.querySelector('.lb-small');

  function bestKey() { return 'bh.best.' + state.theme + '.' + state.mode; }
  function updateRecordLine() {
    var b = lsGet(bestKey(), 0);
    el.recBest.textContent = fmt(b);
    el.recTotal.textContent = fmt(lsGet('bh.total', 0));
  }
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }

  /* 토스트 · 배너 */
  function toast(text) {
    var d = document.createElement('div');
    d.className = 'toast';
    d.textContent = text;
    el.toasts.appendChild(d);
    while (el.toasts.children.length > 4) el.toasts.removeChild(el.toasts.firstChild);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 2950);
  }
  var bannerTimer = 0;
  function showBanner(kicker, main) {
    lbSmall.textContent = kicker;
    el.lbMain.textContent = main;
    el.levelBanner.classList.remove('show');
    void el.levelBanner.offsetWidth;
    el.levelBanner.classList.add('show');
  }
  function flash() {
    el.flash.classList.remove('on');
    void el.flash.offsetWidth;
    el.flash.classList.add('on');
  }
  function popCombo() {
    el.combo.classList.remove('pop');
    void el.combo.offsetWidth;
    el.combo.classList.add('pop');
  }

  /* ───────────────────────── 업적 ───────────────────────── */
  function earnAchv(id) {
    var got = lsGet('bh.achv', {});
    if (!got || typeof got !== 'object') got = {};
    if (got[id]) return;
    got[id] = 1;
    lsSet('bh.achv', got);
    var def = null;
    for (var i = 0; i < ACHV.length; i++) if (ACHV[i].id === id) def = ACHV[i];
    if (def) {
      state.newAchv.push(def.name);
      toast('업적 · ' + def.name);
      if (BH) BH.sfx.comboUp(8);
    }
  }

  /* ───────────────────────── UI: 타이틀 ───────────────────────── */
  function buildSkinDots() {
    var unlocked = unlockedSkins();
    el.skinSel.innerHTML = '';
    SKIN_ORDER.forEach(function (id) {
      var s = SKIN_DEF[id];
      var b = document.createElement('button');
      b.className = 'dot' + (state.skin === id ? ' on' : '') + (unlocked.indexOf(id) < 0 ? ' lock' : '');
      b.setAttribute('data-skin', id);
      b.setAttribute('aria-label', s.name + (unlocked.indexOf(id) < 0 ? ' (잠김)' : ''));
      b.innerHTML = '<i style="--c1:' + s.a + ';--c2:' + s.b + '"></i>';
      b.addEventListener('click', function () {
        if (unlockedSkins().indexOf(id) < 0) {
          el.skinHint.textContent = s.name + ' — ' + s.hint;
          if (BH) BH.sfx.blocked();
          return;
        }
        state.skin = id;
        lsSet('bh.skin', id);
        applySkin();
        if (BH) BH.sfx.skin();
      });
      el.skinSel.appendChild(b);
    });
  }
  function updateSkinUI() {
    var s = SKIN_DEF[state.skin];
    el.skinName.textContent = s.name;
    var unlocked = unlockedSkins();
    el.skinHint.textContent = unlocked.indexOf(state.skin) >= 0 ? s.hint : (s.name + ' — ' + s.hint);
    var dots = el.skinSel.children;
    for (var i = 0; i < dots.length; i++) {
      var id = dots[i].getAttribute('data-skin');
      dots[i].classList.toggle('on', id === state.skin);
      dots[i].classList.toggle('lock', unlocked.indexOf(id) < 0);
    }
  }
  function setOpt(row, attr, val) {
    var btns = row.querySelectorAll('.opt');
    for (var i = 0; i < btns.length; i++) {
      var on = btns[i].getAttribute(attr) === val;
      btns[i].classList.toggle('on', on);
      btns[i].setAttribute('aria-selected', on ? 'true' : 'false');
    }
  }
  function selectMap(key) {
    if (!THEMES[key] || state.screen !== 'title') return;
    if (state.theme === key) return;
    lsSet('bh.theme', key);
    setOpt(el.mapSel, 'data-map', key);
    applyTheme(key);
    if (BH) BH.sfx.ui();
  }
  function selectMode(mode) {
    if (!MODES[mode] || state.screen !== 'title') return;
    state.mode = mode;
    lsSet('bh.mode', mode);
    setOpt(el.modeSel, 'data-mode', mode);
    el.modeDesc.textContent = MODES[mode].desc;
    updateRecordLine();
    if (BH) BH.sfx.ui();
  }

  /* 업적/설정/안내 시트 */
  function renderAchvList() {
    var got = lsGet('bh.achv', {}) || {};
    var html = '';
    for (var i = 0; i < ACHV.length; i++) {
      var a = ACHV[i];
      html += '<div class="achv-row' + (got[a.id] ? ' got' : '') + '"><i class="achv-mark"></i><div><b>' + a.name + '</b><span>' + a.desc + '</span></div></div>';
    }
    el.tabAchv.innerHTML = html;
  }
  function setSheetTab(tab) {
    var tabs = el.sheet.querySelectorAll('.tab-btn');
    for (var i = 0; i < tabs.length; i++) tabs[i].classList.toggle('on', tabs[i].getAttribute('data-tab') === tab);
    el.tabAchv.classList.toggle('hidden', tab !== 'achv');
    el.tabSet.classList.toggle('hidden', tab !== 'set');
    el.tabHelp.classList.toggle('hidden', tab !== 'help');
  }
  function openSheet(tab) {
    renderAchvList();
    syncSettingsUI();
    el.btnResetSave.textContent = '기록 지우기';
    resetArmed = 0;
    setSheetTab(tab || 'achv');
    el.sheet.classList.remove('hidden');
    if (BH) BH.sfx.ui();
  }
  function closeSheet() { el.sheet.classList.add('hidden'); }

  var resetArmed = 0, resetTimer = 0;
  function syncSettingsUI() {
    el.toggleBgm.classList.toggle('on', settings.bgm);
    el.toggleBgm.setAttribute('aria-checked', settings.bgm ? 'true' : 'false');
    el.toggleSfx.classList.toggle('on', settings.sfx);
    el.toggleSfx.setAttribute('aria-checked', settings.sfx ? 'true' : 'false');
    el.volBgm.value = settings.bgmVol; el.volBgmVal.textContent = settings.bgmVol;
    el.volSfx.value = settings.sfxVol; el.volSfxVal.textContent = settings.sfxVol;
  }
  function resetAllRecords() {
    // 기록(최고 점수·누적·업적·해금 색)만 지운다. 설정·무대·모드 선택은 유지.
    try {
      var keys = [];
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (!k || k.indexOf('bh.') !== 0) continue;
        if (k === 'bh.settings' || k === 'bh.theme' || k === 'bh.mode' || k === 'bh.played') continue;
        keys.push(k);
      }
      for (var j = 0; j < keys.length; j++) localStorage.removeItem(keys[j]);
    } catch (e) { /* 무시 */ }
    lsSet('bh.skins', ['solar']);
    state.skin = 'solar';
    lsSet('bh.skin', 'solar');
    applySkin();
    buildSkinDots();
    updateSkinUI();
    updateRecordLine();
    renderAchvList();
    el.btnResetSave.textContent = '기록 지우기';
  }

  /* ───────────────────────── 입력 ───────────────────────── */
  var ptr = { active: false, id: -1, type: '', ox: 0, oy: 0, nx: 0, ny: 0, mag: 0, sx: 0, sy: 0 };
  var mouse = { x: 0, y: 0, has: false, at: 0 };
  var keys = {};
  var MAXSTICK = 52, MAXSTICK_MOUSE = 70;

  function stickShow(x, y) {
    el.stick.style.left = x + 'px';
    el.stick.style.top = y + 'px';
    el.stick.classList.add('on');
    el.stickKnob.style.transform = 'translate(0px,0px)';
  }
  function stickMove(dx, dy) {
    el.stickKnob.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px)';
  }
  function stickHide() { el.stick.classList.remove('on'); }

  canvas.addEventListener('pointerdown', function (e) {
    if (state.screen !== 'playing') return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    ptr.active = true; ptr.id = e.pointerId; ptr.type = e.pointerType;
    ptr.ox = e.clientX; ptr.oy = e.clientY;
    ptr.sx = e.clientX; ptr.sy = e.clientY;
    ptr.nx = 0; ptr.ny = 0; ptr.mag = 0;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
    if (e.pointerType !== 'mouse') {
      stickShow(ptr.ox, ptr.oy);
      hideHint();
    }
  }, { passive: true });

  window.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'mouse') {
      mouse.x = e.clientX; mouse.y = e.clientY; mouse.has = true; mouse.at = timeNow;
    }
    if (!ptr.active || e.pointerId !== ptr.id) return;
    var maxR = ptr.type === 'mouse' ? MAXSTICK_MOUSE : MAXSTICK;
    var dx = e.clientX - ptr.ox, dy = e.clientY - ptr.oy;
    var len = Math.sqrt(dx * dx + dy * dy);
    var cl = Math.min(len, maxR);
    if (len > 0.001) {
      ptr.nx = dx / len; ptr.ny = dy / len;
      ptr.mag = Math.min(1, len / maxR);
    } else { ptr.nx = 0; ptr.ny = 0; ptr.mag = 0; }
    if (ptr.type !== 'mouse') stickMove(ptr.nx * cl, ptr.ny * cl);
  }, { passive: true });

  function ptrEnd(e) {
    if (!ptr.active || e.pointerId !== ptr.id) return;
    ptr.active = false; ptr.id = -1; ptr.mag = 0; ptr.nx = 0; ptr.ny = 0;
    stickHide();
  }
  window.addEventListener('pointerup', ptrEnd, { passive: true });
  window.addEventListener('pointercancel', ptrEnd, { passive: true });

  window.addEventListener('keydown', function (e) {
    var k = e.key;
    if (k === 'Escape') {
      if (!el.sheet.classList.contains('hidden')) { closeSheet(); return; }
      if (state.screen === 'playing') { pauseGame(); return; }
      if (state.screen === 'paused') { resumeGame(); return; }
      return;
    }
    if (k === 'ArrowUp' || k === 'ArrowDown' || k === 'ArrowLeft' || k === 'ArrowRight' || k === ' ') {
      if (state.screen === 'playing') e.preventDefault();
    }
    keys[k] = true;
    if (k === 'w' || k === 'W') keys['w'] = true;
  });
  window.addEventListener('keyup', function (e) { keys[e.key] = false; if (e.key === 'w' || e.key === 'W') keys['w'] = false; });
  window.addEventListener('blur', function () { keys = {}; ptr.active = false; ptr.mag = 0; stickHide(); });

  var rayV = new T.Vector3();
  function groundPointFromScreen(sx, sy) {
    var nx = (sx / VW) * 2 - 1, ny = -(sy / VH) * 2 + 1;
    rayV.set(nx, ny, 0.5).unproject(camera);
    rayV.sub(camera.position).normalize();
    if (rayV.y > -0.0001) return null;
    var t = -camera.position.y / rayV.y;
    if (t < 0 || t > 2000) return null;
    return { x: camera.position.x + rayV.x * t, z: camera.position.z + rayV.z * t };
  }

  /* ───────────────────────── 루프용 타이머/효과 ───────────────────────── */
  var camShake = 0;

  function updateEffects(dt, rdt) {
    // 충격파
    for (var i = 0; i < waves.length; i++) {
      var w = waves[i]; if (!w.active) continue;
      w.t += dt;
      var p = w.t / w.dur;
      if (p >= 1) { w.active = false; w.mesh.visible = false; continue; }
      var e = 1 - Math.pow(1 - p, 3);
      w.mesh.scale.setScalar(w.r0 + (w.r1 - w.r0) * e);
      w.mat.opacity = w.op * Math.pow(1 - p, 1.6);
    }
    // 불꽃 파티클
    var any = false;
    for (var s = 0; s < SPK_N; s++) {
      var p2 = spk[s]; var idx = s * 3;
      if (p2.life <= 0) continue;
      any = true;
      p2.life -= dt;
      if (p2.life <= 0) { spkPos[idx + 1] = -999; spkCol[idx] = spkCol[idx + 1] = spkCol[idx + 2] = 0; continue; }
      spkPos[idx] += p2.vx * dt; spkPos[idx + 1] += p2.vy * dt; spkPos[idx + 2] += p2.vz * dt;
      p2.vy -= 7.5 * dt;
      if (spkPos[idx + 1] < 0.05) { spkPos[idx + 1] = 0.05; p2.vy *= -0.35; p2.vx *= 0.7; p2.vz *= 0.7; }
      var f = p2.life / p2.max;
      spkCol[idx] = p2.r * f; spkCol[idx + 1] = p2.g * f; spkCol[idx + 2] = p2.b * f;
    }
    if (any) {
      spkGeo.attributes.position.needsUpdate = true;
      spkGeo.attributes.color.needsUpdate = true;
    }
    // 궤도 입자
    if (dt > 0) {
      var rr = Math.max(0.5, dispR);
      var cx = hole.x, cz = hole.z;
      for (var o = 0; o < ORB_N; o++) {
        var d = orbData[o];
        d.r -= (0.32 + (2.4 - d.r) * 0.55) * dt * (state.fever ? 1.7 : 1);
        d.a += d.sp * dt * (0.9 + (2.4 - d.r) * 1.4) * (state.fever ? 1.8 : 1);
        if (d.r < 0.96) { d.r = 2.35 + Math.random() * 0.25; d.a = Math.random() * Math.PI * 2; d.y = Math.random() * 0.5; }
        var wr = d.r * rr;
        orbPos[o * 3] = cx + Math.cos(d.a) * wr;
        orbPos[o * 3 + 1] = 0.1 + (d.r - 1) * 0.16 * rr * 0.4 + d.y * 0.12;
        orbPos[o * 3 + 2] = cz + Math.sin(d.a) * wr;
      }
      orbGeo.attributes.position.needsUpdate = true;
      orbPoints.material.size = clamp(rr * 0.26, 0.22, 1.9);
    }
    // 물가 반짝임 · 회전 구조물
    if (activeEnv) {
      if (activeEnv.sparkles) activeEnv.sparkles.material.opacity = 0.5 + 0.3 * Math.sin(timeNow * 2.2);
      for (var k = 0; k < activeEnv.spinners.length; k++) {
        var spn = activeEnv.spinners[k];
        spn.node.rotation.z += spn.speed * dt;
      }
    }
  }
  /* ───────────────────────── 게임 진행 ───────────────────────── */
  function comboMult(c) {
    if (c >= 16) return 12;
    if (c >= 11) return 8;
    if (c >= 7) return 4;
    if (c >= 4) return 2;
    return 1;
  }
  function multIdx(m) {
    return m >= 12 ? 5 : m >= 8 ? 4 : m >= 4 ? 3 : m >= 2 ? 2 : 0;
  }
  function featherColorA() {
    if (state.fever && state.screen === 'playing') return '#ffc02e';
    return SKIN_DEF[state.skin].a;
  }
  function featherColorB() {
    if (state.fever && state.screen === 'playing') return '#fff6c8';
    return SKIN_DEF[state.skin].b;
  }

  function resetRun() {
    var m = MODES[state.mode];
    state.score = 0; state.mass = 0; state.level = 1;
    state.comboCount = 0; state.comboTimer = 0; state.maxComboMult = 1; state.maxComboCount = 0;
    state.fever = false; state.feverGauge = 0; state.feverTime = 0; state.runFevers = 0;
    state.timeLeft = m.dur; state.elapsed = 0; state.swallows = 0;
    state.hitstop = 0; state.newAchv = []; state.newSkins = []; state.resultRank = null; state.won = false;
    hole.x = 0; hole.z = 0; hole.vx = 0; hole.vz = 0;
    dispR = RADII[1];
    camShake = 0;
    for (var i = 0; i < waves.length; i++) { waves[i].active = false; waves[i].mesh.visible = false; }
    for (var s = 0; s < SPK_N; s++) { spk[s].life = 0; spkPos[s * 3 + 1] = -999; spkCol[s * 3] = spkCol[s * 3 + 1] = spkCol[s * 3 + 2] = 0; }
    spkGeo.attributes.position.needsUpdate = true; spkGeo.attributes.color.needsUpdate = true;
    if (BH) BH.setFever(false);
    el.feverVignette.classList.remove('on');
    el.feverBox.classList.remove('hot');
    el.feverLabel.textContent = '피버 게이지';
  }

  function startGame() {
    if (BH) { BH.unlock(); BH.sfx.ui(); }
    closeSheet();
    el.title.classList.add('hidden');
    el.result.classList.add('hidden');
    el.pause.classList.add('hidden');
    el.sheet.classList.add('hidden');

    runSeed++;
    clearCity(activeEnv);
    populate(activeEnv, runSeed);
    objects = activeEnv.objects; spinners = activeEnv.spinners;
    freeLeft = objects.length;
    resetRun();

    // 라이벌 준비
    state.rivals = [];
    if (MODES[state.mode].rivals > 0) {
      var ang = [0.55, 2.75, 4.75];
      for (var i = 0; i < 3; i++) {
        var def = rivalDefs[i];
        state.rivals.push({
          id: i, name: def.name, hex: def.hex, a: def.a,
          x: Math.cos(ang[i]) * 16, z: Math.sin(ang[i]) * 16, vx: 0, vz: 0,
          r: 1.0, dispR: 1.0, mass: 0, level: 1, score: 0, swallows: 0,
          target: null, retarget: 0, eatCd: 0, wanderA: ang[i], vis: rivalVis[i]
        });
        rivalVis[i].group.visible = true;
        rivalVis[i].group.position.set(state.rivals[i].x, 0, state.rivals[i].z);
        rivalVis[i].group.scale.setScalar(1.0);
      }
    } else {
      for (var v = 0; v < 3; v++) rivalVis[v].group.visible = false;
    }

    // HUD
    el.hud.classList.remove('hidden');
    el.timerLabel.textContent = state.mode === 'free' ? '경과 시간' : '남은 시간';
    el.timerWrap.classList.remove('low');
    el.rivals.classList.toggle('hidden', state.mode !== 'rival');
    if (state.mode === 'rival') buildRivalRows();
    hudCache = {};

    state.screen = 'playing';
    camOrbitActive = false;
    hideHint();
    // 첫 실행 안내
    var played = lsGet('bh.played', 0);
    if (!played) {
      var coarse = false;
      try { coarse = window.matchMedia('(pointer: coarse)').matches; } catch (e) { /* 무시 */ }
      el.hintText.textContent = coarse ? '화면을 끌어 굴리기 · 작은 것부터 삼킨다' : '마우스나 방향키로 굴리기 · 작은 것부터 삼킨다';
      el.hint.classList.remove('off');
      hintTimer = 8;
      lsSet('bh.played', 1);
    }
    applySkin();
    if (BH) { BH.setFever(false); BH.setDucked(false); BH.startMusic(); }
    lastFrame = performance.now();
  }

  function buildRivalRows() {
    var list = [{ id: 'me', name: '나', hex: SKIN_DEF[state.skin].a }].concat(state.rivals.map(function (r) { return { id: 'r' + r.id, name: r.name, hex: r.hex }; }));
    el.rivals.innerHTML = '';
    rivalRows = [];
    list.forEach(function (c, idx) {
      var row = document.createElement('div');
      row.className = 'rv' + (c.id === 'me' ? ' me' : '');
      row.style.color = c.hex;
      row.innerHTML = '<span class="rk">–</span><i></i><span class="nm" style="color:#fff">' + c.name + '</span><span class="sc" style="color:#fff">0</span>';
      el.rivals.appendChild(row);
      rivalRows.push({ root: row, rk: row.querySelector('.rk'), sc: row.querySelector('.sc'), data: c });
    });
  }
  var rivalRows = [];

  var hudCache = {};
  function setText(node, key, val) {
    if (hudCache[key] !== val) { hudCache[key] = val; node.textContent = val; }
  }

  function pauseGame() {
    if (state.screen !== 'playing') return;
    state.screen = 'paused';
    ptr.active = false; ptr.mag = 0; stickHide(); keys = {};
    el.pauseScore.textContent = fmt(state.score);
    el.pauseSwallow.textContent = state.swallows;
    el.pause.classList.remove('hidden');
    if (BH) BH.setDucked(true);
  }
  function resumeGame() {
    if (state.screen !== 'paused') return;
    el.pause.classList.add('hidden'); el.sheet.classList.add('hidden');
    state.screen = 'playing';
    lastFrame = performance.now();
    if (BH) BH.setDucked(false);
  }
  function goHome() {
    el.result.classList.add('hidden');
    el.pause.classList.add('hidden');
    el.hud.classList.add('hidden');
    el.title.classList.remove('hidden');
    state.screen = 'title';
    state.rivals = [];
    for (var v = 0; v < 3; v++) rivalVis[v].group.visible = false;
    if (BH) { BH.stopMusic(); BH.setFever(false); }
    el.feverVignette.classList.remove('on');
    // 타이틀 배경 도시 새로
    clearCity(activeEnv);
    populate(activeEnv, 0);
    objects = activeEnv.objects; spinners = activeEnv.spinners;
    hole.x = 0; hole.z = 0; hole.vx = 0; hole.vz = 0;
    camOrbit = true;
    dispR = 3.0;
    buildSkinDots();
    applySkin();
    refreshSkins(true);
    buildSkinDots();
    updateSkinUI();
    updateRecordLine();
  }

  function endRun(reason) {
    if (state.screen !== 'playing' && state.screen !== 'paused') return;
    state.screen = 'result';
    state.endedBy = reason || 'time';
    ptr.active = false; ptr.mag = 0; stickHide(); keys = {};
    hideHint();
    el.hud.classList.add('hidden');
    el.pause.classList.add('hidden');
    if (state.fever) { state.fever = false; if (BH) BH.setFever(false); }
    el.feverVignette.classList.remove('on');

    // 기록 저장
    var prevBest = lsGet(bestKey(), 0);
    var isNew = state.score > prevBest;
    if (isNew) lsSet(bestKey(), Math.round(state.score));
    var total = lsGet('bh.total', 0) + state.swallows;
    lsSet('bh.total', total);
    var fev = lsGet('bh.fevers', 0) + state.runFevers;
    lsSet('bh.fevers', fev);
    if (state.level >= 6) lsSet('bh.lv6', 1);
    state.newSkins = refreshSkins(true);

    var mName = MODES[state.mode].name, tName = THEMES[state.theme].name;
    el.rKicker.textContent = mName + ' · ' + tName;
    var titleText = '도시를 삼켰다';
    if (state.mode === 'rival') {
      var list = [{ id: 'me', name: '나', hex: SKIN_DEF[state.skin].a, score: Math.round(state.score), me: true }]
        .concat(state.rivals.map(function (r) { return { id: 'r' + r.id, name: r.name, hex: r.hex, score: Math.round(r.score), me: false }; }));
      list.sort(function (a, b) { return b.score - a.score; });
      var myRank = 1;
      for (var i = 0; i < list.length; i++) if (list[i].me) myRank = i + 1;
      state.resultRank = myRank;
      state.won = myRank === 1;
      titleText = myRank === 1 ? '1위 · 도시의 지배자' : myRank === 2 ? '2위 · 한 끗 차이' : myRank === 3 ? '3위 · 아직 부족하다' : '4위 · 다음엔 더 크게';
      el.rRank.classList.remove('hidden');
      var rh = '';
      for (var k2 = 0; k2 < list.length; k2++) {
        var c = list[k2];
        rh += '<div class="rv' + (c.me ? ' me' : '') + '" style="color:' + c.hex + '"><span class="rk">' + (k2 + 1) + '</span><i></i><span class="nm" style="color:#fff">' + c.name + '</span><span class="sc" style="color:#fff">' + fmt(c.score) + '</span></div>';
      }
      el.rRank.innerHTML = rh;
      if (BH) BH.sfx.gameOver(myRank === 1);
    } else {
      el.rRank.classList.add('hidden');
      if (state.mode === 'free') titleText = '수고했어, 힐링 완료';
      else if (isNew && state.score > 0) titleText = '새 기록!';
      else if (state.score <= 0) titleText = '다음엔 꼭 삼키자';
      if (BH) BH.sfx.gameOver(isNew || state.mode === 'free');
    }
    el.rTitle.textContent = titleText;
    el.rScore.textContent = fmt(state.score);
    el.rBest.innerHTML = (isNew ? '<span class="new">새 기록</span>' : '') + '최고 기록 <b>' + fmt(Math.max(prevBest, Math.round(state.score))) + '</b>';
    el.rSwallow.textContent = state.swallows + '개';
    el.rCombo.textContent = '×' + state.maxComboMult;
    el.rLevel.textContent = state.level + '단계 · ' + LV_NAMES[state.level];
    el.rFever.textContent = state.runFevers + '번';
    var lines = '';
    for (var a = 0; a < state.newAchv.length; a++) lines += '<div class="line">새 업적 <b>' + state.newAchv[a] + '</b></div>';
    for (var s = 0; s < state.newSkins.length; s++) lines += '<div class="line">새 블랙홀 색 <b>' + SKIN_DEF[state.newSkins[s]].name + '</b></div>';
    el.rAchv.innerHTML = lines;
    el.result.classList.remove('hidden');
    if (BH) BH.stopMusic();
    updateRecordLine();
  }

  function startFever() {
    state.fever = true; state.feverTime = FEVER_DUR; state.runFevers++;
    earnAchv('fever');
    if (BH) { BH.setFever(true); BH.sfx.feverStart(); }
    el.feverVignette.classList.add('on');
    el.feverBox.classList.add('hot');
    el.feverLabel.textContent = '피버 발동!';
    camShake = Math.max(camShake, 0.8);
    showBanner('황금 과부하', '피버!');
    var s = SKIN_DEF[state.skin];
    spawnWave(hole.x, hole.z, dispR, dispR * 6.5, 0.8, '#ffc23d', 0.6);
    spawnSparks(hole.x, hole.z, 18, '#ffc23d', '#fff6c8', 6, dispR);
  }
  function endFever() {
    state.fever = false; state.feverGauge = 0; state.feverTime = 0;
    if (BH) BH.setFever(false);
    el.feverVignette.classList.remove('on');
    el.feverBox.classList.remove('hot');
    el.feverLabel.textContent = '피버 게이지';
  }

  function levelUp() {
    state.level++;
    var lv = state.level;
    state.hitstop = 0.08;
    camShake = Math.max(camShake, 1.0);
    flash();
    var col = featherColorA();
    spawnWave(hole.x, hole.z, dispR * 0.9, dispR * 9, 1.15, col, 0.55);
    spawnWave(hole.x, hole.z, dispR * 1.15, dispR * 4.6, 0.6, '#ffefd2', 0.3);
    spawnSparks(hole.x, hole.z, 20, col, '#ffffff', 7, dispR);
    if (BH) BH.sfx.levelUp(lv);
    showBanner('레벨 업', lv + '단계 · ' + LV_NAMES[lv]);
    if (lv >= 6) earnAchv('lv6');
  }

  function swallowObject(o) {
    o.state = 2;
    o.g.visible = false;
    freeLeft--;
    state.swallows++;
    state.mass += o.pts;
    state.comboCount++;
    state.comboTimer = 2.0;
    if (state.comboCount > state.maxComboCount) state.maxComboCount = state.comboCount;
    var mult = comboMult(state.comboCount);
    if (mult > state.maxComboMult) {
      state.maxComboMult = mult;
      if (mult >= 2) {
        popCombo();
        if (BH) BH.sfx.comboUp(mult);
        if (mult >= 8) earnAchv('combo8');
      }
    }
    var gain = Math.round(o.pts * mult * (state.fever ? 1.5 : 1));
    state.score += gain;
    if (!state.fever) {
      state.feverGauge = Math.min(100, state.feverGauge + 2.0 + o.pts / 55);
      if (state.feverGauge >= 100) startFever();
    }
    var colA = featherColorA(), colB = featherColorB();
    spawnSparks(o.x, o.z, o.spec.tier >= 4 ? 10 : 5, colA, colB, 2.6 + o.spec.tier * 0.5, Math.max(0.5, dispR * 0.8));
    spawnWave(hole.x, hole.z, dispR * 0.72, dispR * 2.15, 0.34, colA, 0.32);
    if (BH) {
      BH.sfx.swallow(o.rad * 2.3, multIdx(mult));
      if (o.rad >= 1.9) BH.sfx.rumble();
    }
    if (o.spec.tier >= 4) camShake = Math.max(camShake, 0.45 + o.spec.tier * 0.1);
    if (state.swallows === 1) earnAchv('first');
    if (o.spec.landmark) earnAchv('landmark');
    if (state.swallows === 100) earnAchv('swallow100');
    hideHint();
    while (state.level < 6 && state.mass >= THRESH[state.level]) levelUp();
    // 자유 모드: 도시가 비면 새 동네
    if (state.mode === 'free' && freeLeft <= FREE_RESPAWN && state.screen === 'playing') {
      respawnEndless(activeEnv);
    }
  }

  function sfxBlocked() { if (BH) BH.sfx.blocked(); }

  function updateHud(scr) {
    if (scr !== 'playing' && scr !== 'paused') return;
    if (scr !== 'playing') return;
    setText(el.score, 'score', fmt(state.score));
    var mult = comboMult(state.comboCount);
    setText(el.combo, 'combo', '×' + mult);
    if (hudCache.hot !== (mult > 1)) { hudCache.hot = mult > 1; el.combo.classList.toggle('hot', mult > 1); }
    setText(el.swallowed, 'sw', '' + state.swallows);
    setText(el.levelName, 'lv', state.level + '단계 ' + LV_NAMES[state.level]);
    if (state.mode === 'free') {
      var s = Math.floor(state.elapsed);
      setText(el.timer, 'timer', pad2(Math.floor(s / 60)) + ':' + pad2(s % 60));
    } else {
      var sec = Math.max(0, Math.ceil(state.timeLeft));
      setText(el.timer, 'timer', '' + sec);
      if (hudCache.low !== (sec <= 10)) { hudCache.low = sec <= 10; el.timerWrap.classList.toggle('low', sec <= 10); }
    }
    // 피버 게이지
    var pct = state.fever ? Math.round(clamp(state.feverTime / FEVER_DUR, 0, 1) * 100) : Math.round(state.feverGauge);
    if (hudCache.pct !== pct) {
      hudCache.pct = pct;
      el.feverBar.style.width = pct + '%';
      el.feverPct.textContent = pct + '%';
      if (state.fever) el.feverLabel.textContent = '피버 발동!';
    }
    // 라이벌 순위
    if (state.mode === 'rival' && rivalRows.length && timeNow - (hudCache.rvAt || 0) > 0.25) {
      hudCache.rvAt = timeNow;
      var list = [{ id: 'me', score: state.score }].concat(state.rivals.map(function (r) { return { id: 'r' + r.id, score: r.score }; }));
      list.sort(function (a, b) { return b.score - a.score; });
      var ranks = {};
      for (var i = 0; i < list.length; i++) ranks[list[i].id] = i + 1;
      for (var j = 0; j < rivalRows.length; j++) {
        var rr = rivalRows[j];
        rr.rk.textContent = ranks[rr.data.id];
        rr.sc.textContent = fmt(rr.data.id === 'me' ? state.score : state.rivals[+rr.data.id.slice(1)].score);
      }
    }
  }

  var hintTimer = 0;
  function hideHint() {
    if (!el.hint.classList.contains('off')) el.hint.classList.add('off');
    hintTimer = 0;
  }

  /* ───────────────────────── 플레이 업데이트 ───────────────────────── */
  function updatePlay(dt, rdt) {
    // 타이머 · 콤보
    if (state.mode !== 'free') {
      state.timeLeft -= dt;
      if (state.timeLeft <= 0) { state.timeLeft = 0; endRun('time'); return; }
    } else {
      state.elapsed += dt;
    }
    if (state.comboCount > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.comboCount = 0;
    }
    if (state.fever) {
      state.feverTime -= dt;
      if (state.feverTime <= 0) endFever();
    }
    if (hintTimer > 0) { hintTimer -= rdt; if (hintTimer <= 0) hideHint(); }

    // 조향
    var kx = 0, kz = 0;
    if (keys['ArrowLeft'] || keys['a'] || keys['A']) kx -= 1;
    if (keys['ArrowRight'] || keys['d'] || keys['D']) kx += 1;
    if (keys['ArrowUp'] || keys['w'] || keys['W']) kz -= 1;
    if (keys['ArrowDown'] || keys['s'] || keys['S']) kz += 1;
    var sx = 0, sz = 0;
    if (kx !== 0 || kz !== 0) {
      var kl = Math.sqrt(kx * kx + kz * kz);
      sx = kx / kl; sz = kz / kl;
    } else if (ptr.active && ptr.type !== 'mouse' && ptr.mag > 0.06) {
      sx = ptr.nx * ptr.mag; sz = ptr.ny * ptr.mag;
    } else if (mouse.has && !(ptr.active && ptr.type !== 'mouse')) {
      var gp = groundPointFromScreen(mouse.x, mouse.y);
      if (gp) {
        var gx = gp.x - hole.x, gz = gp.z - hole.z;
        var gd = Math.sqrt(gx * gx + gz * gz);
        if (gd > dispR * 0.32) {
          var gm = clamp(gd / (dispR * 1.7 + 0.6), 0, 1);
          sx = gx / gd * gm; sz = gz / gd * gm;
        }
      }
    }
    var feverK = state.fever ? 1.32 : 1;
    var spd = (10.2 + dispR * 0.72) * feverK;
    var kk = 1 - Math.exp(-dt * 10);
    hole.vx += (sx * spd - hole.vx) * kk;
    hole.vz += (sz * spd - hole.vz) * kk;
    hole.x += hole.vx * dt;
    hole.z += hole.vz * dt;
    var hr = Math.sqrt(hole.x * hole.x + hole.z * hole.z);
    var lim = 152;
    if (hr > lim) { hole.x *= lim / hr; hole.z *= lim / hr; hr = lim; }

    // 성장(레벨) 반지름
    var targetR = RADII[state.level];
    dispR = damp(dispR, targetR, 7.5, dt);

    // 오브젝트
    var pr = dispR;
    var pullMul = state.fever ? 1.5 : 1;
    var pullBase = pr * 4.0 * pullMul + 1.6;
    var holeX = hole.x, holeZ = hole.z;
    for (var i = 0; i < objects.length; i++) {
      var o = objects[i];
      if (o.state === 2) continue;
      var dx = holeX - o.x, dz = holeZ - o.z;
      var d2 = dx * dx + dz * dz;
      if (o.state === 0) {
        var pullRange = pullBase + o.rad;
        if (d2 > (pullRange + 30) * (pullRange + 30)) continue;
        var d = Math.sqrt(d2) || 0.001;
        if (pr >= o.req) {
          if (d < pullRange) {
            o.state = 1;
            o.spin = (Math.random() < 0.5 ? -1 : 1) * (0.9 + Math.random() * 2.6);
          }
        } else {
          var block = pr + o.rad * 0.82;
          if (d < block) {
            var nx0 = dx / d, nz0 = dz / d;
            var push = (block - d) * 0.65;
            hole.x += nx0 * push; hole.z += nz0 * push; holeX = hole.x; holeZ = hole.z;
            hole.vx *= 0.7; hole.vz *= 0.7;
            sfxBlocked();
          }
        }
      }
      if (o.state === 1) {
        var dd = Math.sqrt(d2) || 0.001;
        var nx = dx / dd, nz = dz / dd;
        var prange = pullBase + o.rad;
        var close = Math.max(0, 1 - dd / prange);
        var osp = (pr * 2.4 + 3.2) + pr * 6.5 * close;
        var sw = osp * 0.6 * Math.min(1, dd / (pr * 2.4 + 0.5));
        var vx = nx * osp - nz * sw;
        var vz = nz * osp + nx * sw;
        o.x += vx * dt; o.z += vz * dt;
        var swallowAt = Math.max(0.34 * pr, o.rad * 0.3) + 0.12;
        if (dd < swallowAt) { swallowObject(o); continue; }
        var nd = Math.sqrt((hole.x - o.x) * (hole.x - o.x) + (hole.z - o.z) * (hole.z - o.z)) || 0.001;
        var tk = clamp(1 - nd / (pr * 1.9 + o.rad + 0.6), 0, 1);
        var scl = o.base * (1 - 0.92 * Math.pow(tk, 1.35));
        o.g.position.set(o.x, -0.22 * tk * Math.min(1.2, o.rad * 0.5), o.z);
        o.g.scale.setScalar(Math.max(0.03, scl));
        o.g.rotation.y += o.spin * dt * (1 + tk * 3.2);
        var ux = (hole.x - o.x) / nd, uz = (hole.z - o.z) / nd;
        o.g.rotation.x = uz * tk * 1.05;
        o.g.rotation.z = -ux * tk * 1.05;
      }
    }

    // 라이벌
    if (state.rivals.length) updateRivals(dt);

    // 카메라 흔들림
    if (camShake > 0.001) camShake *= Math.exp(-rdt * 5.5); else camShake = 0;
  }

  function updateRivals(dt) {
    var rs = state.rivals;
    for (var i = 0; i < rs.length; i++) {
      var ai = rs[i];
      if (ai.eatCd > 0) ai.eatCd -= dt;
      ai.retarget -= dt;
      if (ai.retarget <= 0 || !ai.target || ai.target.state !== 0) {
        ai.retarget = 0.22;
        var best = null, bd = 1e12;
        for (var j = 0; j < objects.length; j++) {
          var o = objects[j];
          if (o.state !== 0 || !o.g.visible) continue;
          if (ai.dispR < o.req) continue;
          var ddx = o.x - ai.x, ddz = o.z - ai.z;
          var q = ddx * ddx + ddz * ddz;
          if (q < bd) { bd = q; best = o; }
        }
        ai.target = best;
      }
      var tx = ai.x, tz = ai.z;
      if (ai.target) { tx = ai.target.x; tz = ai.target.z; }
      else {
        ai.wanderA += dt * 0.5;
        tx = Math.cos(ai.wanderA) * 28; tz = Math.sin(ai.wanderA) * 28;
      }
      var dx = tx - ai.x, dz = tz - ai.z;
      var d = Math.sqrt(dx * dx + dz * dz) || 1;
      var spd = ai.eatCd > 0 ? 3.2 : (7.8 + ai.dispR * 1.0);
      var k = 1 - Math.exp(-dt * 5);
      ai.vx += (dx / d * spd - ai.vx) * k;
      ai.vz += (dz / d * spd - ai.vz) * k;
      ai.x += ai.vx * dt; ai.z += ai.vz * dt;
      var rr = Math.sqrt(ai.x * ai.x + ai.z * ai.z);
      if (rr > 150) { ai.x *= 150 / rr; ai.z *= 150 / rr; }
      if (ai.target && ai.eatCd <= 0) {
        var t = ai.target;
        var dtx = t.x - ai.x, dtz = t.z - ai.z;
        if (dtx * dtx + dtz * dtz < Math.pow(ai.dispR * 0.8 + t.rad * 0.28, 2)) {
          t.state = 2; t.g.visible = false; freeLeft--;
          ai.mass += t.pts; ai.swallows++;
          ai.score += Math.round(t.pts * 0.95);
          ai.eatCd = 0.14;
          ai.target = null;
          spawnSparks(ai.x, ai.z, 4, ai.a, '#ffffff', 3, Math.max(0.6, ai.dispR));
          spawnWave(ai.x, ai.z, ai.dispR * 0.7, ai.dispR * 2.0, 0.3, ai.a, 0.45);
          if (state.mode === 'free' && freeLeft <= FREE_RESPAWN) respawnEndless(activeEnv);
        }
      }
      var lv = 1;
      while (lv < 5 && ai.mass >= THRESH[lv]) lv++;
      ai.level = lv;
      ai.dispR = damp(ai.dispR, RADII[lv], 5, dt);
      ai.vis.group.position.set(ai.x, 0, ai.z);
      ai.vis.group.scale.setScalar(ai.dispR);
      ai.vis.diskMat.uniforms.uTime.value += dt * 1.25;
    }
  }

  /* ───────────────────────── 타이틀 업데이트 ───────────────────────── */
  function updateTitle(rdt) {
    hole.x = 0; hole.z = 0; hole.vx = 0; hole.vz = 0;
    dispR = damp(dispR, 3.0 + Math.sin(timeNow * 1.1) * 0.14, 2.2, rdt);
    if (camShake > 0.001) camShake *= Math.exp(-rdt * 5.5); else camShake = 0;
  }

  /* ───────────────────────── 블랙홀 비주얼 갱신 ───────────────────────── */
  var colTmp = new T.Color();
  function updateHoleVisual(dt, rdt) {
    playerVis.group.position.set(hole.x, 0, hole.z);
    playerVis.group.scale.setScalar(dispR);
    var feverOn = state.fever && state.screen === 'playing';
    var s = SKIN_DEF[state.skin];
    var ca = feverOn ? '#ffc02e' : s.a;
    var cb = feverOn ? '#fff6c8' : s.b;
    playerVis.rimMat.color.set(ca);
    playerVis.rim2Mat.color.set(cb);
    playerVis.diskMat.uniforms.uColA.value.set(ca);
    playerVis.diskMat.uniforms.uColB.value.set(cb);
    playerVis.diskMat.uniforms.uTime.value += rdt * (feverOn ? 2.0 : 1);
    playerVis.diskMat.uniforms.uIntensity.value = feverOn ? 0.95 : 0.62;
    playerVis.haloMat.color.set(ca);
    playerVis.haloMat.opacity = 0.5 + 0.1 * Math.sin(timeNow * 3) + (feverOn ? 0.2 : 0);
    orbMat.color.set(ca);
    holeLight.color.set(ca);
    holeLight.intensity = (activeEnv && activeEnv.key === 'neon' ? 1.15 : 0.85) * (feverOn ? 1.45 : 1);
    holeLight.distance = 18 + dispR * 5;
    holeLight.position.set(hole.x, 2.5 + dispR * 0.4, hole.z);
  }

  /* ───────────────────────── 카메라 ───────────────────────── */
  var cam = {
    cur: new T.Vector3(0, 40, 88),
    look: new T.Vector3(0, 0, 0),
    curDist: 60,
    orbitA: 0.7
  };
  var camOrbit = true, camOrbitActive = true;

  function updateCamera(rdt, scr) {
    var aspect = VW / Math.max(1, VH);
    var tanY = Math.tan(camera.fov * Math.PI / 360);
    var tanX = tanY * aspect;
    var tp = new T.Vector3(), tl = new T.Vector3();
    if (scr === 'title') {
      cam.orbitA += rdt * 0.045;
      var rad = aspect < 1 ? 56 : 76;
      tp.set(Math.cos(cam.orbitA) * rad, 27 + Math.sin(cam.orbitA * 0.7) * 2.5, Math.sin(cam.orbitA) * rad);
      tl.set(0, 3, 0);
      cam.cur.x = damp(cam.cur.x, tp.x, 2.0, rdt);
      cam.cur.y = damp(cam.cur.y, tp.y, 2.0, rdt);
      cam.cur.z = damp(cam.cur.z, tp.z, 2.0, rdt);
      cam.look.x = damp(cam.look.x, tl.x, 3, rdt);
      cam.look.y = damp(cam.look.y, tl.y, 3, rdt);
      cam.look.z = damp(cam.look.z, tl.z, 3, rdt);
      cam.curDist = cam.cur.distanceTo(new T.Vector3(0, 0, 0));
    } else {
      var dV = dispR / (0.19 * tanY);
      var dH = dispR / (0.205 * tanX);
      var d = Math.max(dV, dH);
      d = clamp(d, 7.5, 320);
      cam.curDist = damp(cam.curDist, d, 4.2, rdt);
      var pitch = 54 * Math.PI / 180;
      var cy = Math.sin(pitch) * cam.curDist, cz = Math.cos(pitch) * cam.curDist;
      tp.set(hole.x, cy, hole.z + cz);
      tl.set(hole.x, 0.4, hole.z - cam.curDist * 0.085);
      var k = 1 - Math.exp(-rdt * 5.2);
      cam.cur.x += (tp.x - cam.cur.x) * k;
      cam.cur.y += (tp.y - cam.cur.y) * k;
      cam.cur.z += (tp.z - cam.cur.z) * k;
      var k2 = 1 - Math.exp(-rdt * 6.5);
      cam.look.x += (tl.x - cam.look.x) * k2;
      cam.look.y += (tl.y - cam.look.y) * k2;
      cam.look.z += (tl.z - cam.look.z) * k2;
    }
    camera.position.copy(cam.cur);
    if (camShake > 0.001) {
      var sh = camShake * cam.curDist * 0.014;
      camera.position.x += (Math.random() - 0.5) * 2 * sh;
      camera.position.y += (Math.random() - 0.5) * 2 * sh * 0.7;
      camera.position.z += (Math.random() - 0.5) * 2 * sh;
    }
    camera.lookAt(cam.look);
    camera.updateMatrixWorld();

    // 안개 · 그림자 초점
    if (activeEnv) {
      var env = activeEnv;
      env.fog.near = cam.curDist * (scr === 'title' ? 1.1 : 1.25);
      env.fog.far = cam.curDist * (scr === 'title' ? 3.4 : 3.9);
      var fx = scr === 'title' ? 0 : hole.x, fz = scr === 'title' ? 0 : hole.z;
      env.sun.position.set(fx + env.sunPos.x * 150, env.sunPos.y * 150, fz + env.sunPos.z * 150);
      env.sun.target.position.set(fx, 0, fz);
      var half = clamp(cam.curDist * 1.3, 26, 150);
      if (Math.abs(half - env.shadowHalf) > 2.5) {
        env.shadowHalf = half;
        var sc = env.sun.shadow.camera;
        sc.left = -half; sc.right = half; sc.top = half; sc.bottom = -half;
        sc.updateProjectionMatrix();
      }
    }
  }

  /* ───────────────────────── 성능 · 해상도 ───────────────────────── */
  var fpsEma = 60, adaptAt = 0, lastFrame = 0;
  var lockQuality = /[?&]q=high/.test(location.search);
  function adaptQuality(now) {
    if (lockQuality) return;
    if (now < adaptAt + 2400) return;
    adaptAt = now;
    if (state.screen === 'paused' || document.hidden) return;
    if (fpsEma < 38 && quality > 0) {
      quality--;
      if (quality === 1) {
        // 그림자 끔
        for (var k in envs) if (envs.hasOwnProperty(k)) { envs[k].sun.castShadow = false; }
        if (activeEnv) activeEnv.sun.castShadow = false;
      } else if (quality === 0) {
        if (renderer.shadowMap.enabled) renderer.shadowMap.enabled = false;
        resize();
      }
    }
  }

  function targetDpr() {
    var d = Math.min(window.devicePixelRatio || 1, 2);
    if (quality <= 0) d = Math.min(d, 1.3);
    return d;
  }
  function resize() {
    var w = appEl.clientWidth || window.innerWidth || 390;
    var h = appEl.clientHeight || window.innerHeight || 844;
    VW = w; VH = h;
    renderer.setPixelRatio(targetDpr());
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', function () { setTimeout(resize, 120); });
  if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);

  document.addEventListener('visibilitychange', function () {
    if (document.hidden && state.screen === 'playing') pauseGame();
  });

  /* ───────────────────────── 메인 루프 ───────────────────────── */
  function frame(nowMs) {
    requestAnimationFrame(frame);
    var rawDt = (nowMs - lastFrame) / 1000;
    lastFrame = nowMs;
    if (!(rawDt > 0)) return;
    var rdt = rawDt > 0.05 ? 0.05 : rawDt;
    timeNow += rdt;
    if (rawDt > 0.002 && rawDt < 1.5) fpsEma = fpsEma * 0.9 + (1 / rawDt) * 0.1;
    adaptQuality(nowMs);
    if ((frame.n = (frame.n || 0) + 1) % 45 === 0) {
      if (VW !== (appEl.clientWidth || window.innerWidth) || VH !== (appEl.clientHeight || window.innerHeight)) resize();
    }

    var scr = state.screen;
    var dt = rdt;
    if (state.hitstop > 0) { state.hitstop -= rdt; dt = rdt * 0.06; }

    if (scr === 'playing') updatePlay(dt, rdt);
    else if (scr === 'title') updateTitle(rdt);

    var fxDt = scr === 'paused' ? 0 : (scr === 'playing' ? dt : rdt);
    updateHoleVisual(rdt, rdt);
    updateEffects(fxDt, rdt);
    updateCamera(rdt, scr);
    updateHud(scr);

    // 커서 링 (PC)
    if (scr === 'playing' && mouse.has && timeNow - mouse.at < 2.5 && !ptr.active) {
      el.cursor.classList.add('on');
      el.cursor.style.transform = 'translate(' + mouse.x + 'px,' + mouse.y + 'px)';
    } else if (el.cursor.classList.contains('on') && !(scr === 'playing' && mouse.has && timeNow - mouse.at < 2.5)) {
      el.cursor.classList.remove('on');
    }

    renderer.render(scene, camera);
  }

  /* ───────────────────────── UI 바인딩 ───────────────────────── */
  el.mapSel.addEventListener('click', function (e) {
    var b = e.target.closest('[data-map]');
    if (b) selectMap(b.getAttribute('data-map'));
  });
  el.modeSel.addEventListener('click', function (e) {
    var b = e.target.closest('[data-mode]');
    if (b) selectMode(b.getAttribute('data-mode'));
  });
  el.startBtn.addEventListener('click', startGame);
  el.btnAchv.addEventListener('click', function () { openSheet('achv'); });
  el.btnSettings.addEventListener('click', function () { openSheet('set'); });
  el.btnHelp.addEventListener('click', function () { openSheet('help'); });
  el.btnPauseAchv.addEventListener('click', function () { openSheet('achv'); });
  el.btnPauseSettings.addEventListener('click', function () { openSheet('set'); });
  el.btnPauseHelp.addEventListener('click', function () { openSheet('help'); });
  el.sheetClose.addEventListener('click', closeSheet);
  el.sheet.addEventListener('click', function (e) { if (e.target === el.sheet) closeSheet(); });
  el.sheet.querySelectorAll('.tab-btn').forEach(function (b) {
    b.addEventListener('click', function () { setSheetTab(b.getAttribute('data-tab')); if (BH) BH.sfx.ui(); });
  });
  el.pauseBtn.addEventListener('click', pauseGame);
  el.btnResume.addEventListener('click', resumeGame);
  el.btnRestart.addEventListener('click', function () { el.pause.classList.add('hidden'); startGame(); });
  el.btnQuit.addEventListener('click', function () { endRun('quit'); });
  el.againBtn.addEventListener('click', startGame);
  el.homeBtn.addEventListener('click', goHome);

  el.toggleBgm.addEventListener('click', function () {
    settings.bgm = !settings.bgm; saveSettings(); applyAudioSettings(); syncSettingsUI();
    if (BH) BH.sfx.ui();
  });
  el.toggleSfx.addEventListener('click', function () {
    settings.sfx = !settings.sfx; saveSettings(); applyAudioSettings(); syncSettingsUI();
    if (BH) BH.sfx.ui();
  });
  el.volBgm.addEventListener('input', function () {
    settings.bgmVol = +el.volBgm.value; el.volBgmVal.textContent = settings.bgmVol;
    saveSettings(); applyAudioSettings();
  });
  el.volSfx.addEventListener('input', function () {
    settings.sfxVol = +el.volSfx.value; el.volSfxVal.textContent = settings.sfxVol;
    saveSettings(); applyAudioSettings();
  });
  el.btnResetSave.addEventListener('click', function () {
    if (resetArmed) {
      resetArmed = 0;
      if (resetTimer) clearTimeout(resetTimer);
      resetAllRecords();
      el.btnResetSave.textContent = '기록을 지웠다';
    } else {
      resetArmed = 1;
      el.btnResetSave.textContent = '한 번 더 누르면 전부 지운다';
      if (resetTimer) clearTimeout(resetTimer);
      resetTimer = setTimeout(function () { resetArmed = 0; el.btnResetSave.textContent = '기록 지우기'; }, 3200);
    }
  });
  window.addEventListener('pointerdown', function () { if (BH) BH.unlock(); }, { passive: true });

  /* ───────────────────────── QA · 디버그 훅 (읽기 전용) ───────────────────────── */
  window.__blackhole = {
    snapshot: function () {
      var targets = [];
      var pr = dispR;
      for (var i = 0; i < objects.length; i++) {
        var o = objects[i];
        if (o.state !== 0 || !o.g.visible) continue;
        if (pr < o.req) continue;
        var d = Math.hypot(o.x - hole.x, o.z - hole.z);
        targets.push({ x: +o.x.toFixed(2), z: +o.z.toFixed(2), d: +d.toFixed(2), req: o.req, rad: o.rad, type: o.type, tier: o.spec.tier });
      }
      targets.sort(function (a, b) { return a.d - b.d; });
      return {
        screen: state.screen, theme: state.theme, mode: state.mode, skin: state.skin,
        score: Math.round(state.score), mass: Math.round(state.mass), level: state.level, r: +dispR.toFixed(3),
        combo: state.comboCount, maxMult: state.maxComboMult, mult: comboMult(state.comboCount),
        fever: state.fever, feverGauge: +state.feverGauge.toFixed(1), feverTime: +state.feverTime.toFixed(2),
        timeLeft: +state.timeLeft.toFixed(2), elapsed: +state.elapsed.toFixed(2), swallows: state.swallows, endedBy: state.endedBy,
        freeLeft: freeLeft, totalObjects: objects.length,
        hole: { x: +hole.x.toFixed(2), z: +hole.z.toFixed(2) },
        targets: targets.slice(0, 8),
        best: lsGet(bestKey(), 0), total: lsGet('bh.total', 0),
        achv: lsGet('bh.achv', {}), skins: unlockedSkins(), newSkins: state.newSkins, newAchv: state.newAchv.slice(),
        rivals: state.rivals.map(function (r) { return { name: r.name, x: +r.x.toFixed(1), z: +r.z.toFixed(1), score: r.score, r: +r.dispR.toFixed(2), swallows: r.swallows }; }),
        fps: Math.round(fpsEma), quality: quality, dpr: renderer.getPixelRatio(),
        shadows: !!(activeEnv && activeEnv.sun.castShadow), shadowMapOn: renderer.shadowMap.enabled, shadowMapMade: !!(activeEnv && activeEnv.sun.shadow && activeEnv.sun.shadow.map),
        canvas: { w: canvas.width, h: canvas.height, cw: VW, ch: VH },
        evidence: { landmarks: objects.filter(function (o) { return o.spec.landmark; }).length }
      };
    },
    project: function (x, z) {
      var v = new T.Vector3(x, 0, z).project(camera);
      return { x: (v.x * 0.5 + 0.5) * VW, y: (-v.y * 0.5 + 0.5) * VH, behind: v.z > 1 };
    },
    settings: function () { return settings; }
  };

  /* ───────────────────────── 부팅 ───────────────────────── */
  state.theme = THEMES[lsGet('bh.theme', 'sunset')] ? lsGet('bh.theme', 'sunset') : 'sunset';
  state.mode = MODES[lsGet('bh.mode', 'classic')] ? lsGet('bh.mode', 'classic') : 'classic';
  var savedSkin = lsGet('bh.skin', 'solar');
  state.skin = SKIN_ORDER.indexOf(savedSkin) >= 0 ? savedSkin : 'solar';
  if (unlockedSkins().indexOf(state.skin) < 0) state.skin = 'solar';

  resize();
  setOpt(el.mapSel, 'data-map', state.theme);
  setOpt(el.modeSel, 'data-mode', state.mode);
  el.modeDesc.textContent = MODES[state.mode].desc;
  applyTheme(state.theme);
  applySkin();
  buildSkinDots();
  updateSkinUI();
  updateRecordLine();
  applyAudioSettings();
  syncSettingsUI();
  refreshSkins(true);
  buildSkinDots();
  updateSkinUI();

  // 타이틀 카메라 시작점
  cam.cur.set(Math.cos(cam.orbitA) * 72, 29, Math.sin(cam.orbitA) * 72);
  cam.look.set(0, 3, 0);
  dispR = 3.0;
  lastFrame = performance.now();
  requestAnimationFrame(frame);
})();
