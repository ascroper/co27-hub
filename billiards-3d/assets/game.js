/*
 * game.js — 《당구》 렌더링·입력·UI (Three.js r128 + assets/physics.js + assets/ai.js)
 * 외부 API·백엔드 없음. 모든 텍스처·사운드는 런타임에 로컬 생성.
 */
(function () {
  'use strict';

  var BP = window.BilliardsPhysics;
  var THREE = window.THREE;
  var $ = function (id) { return document.getElementById(id); };
  var clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };

  /* ═══════════════════════════ DOM ═══════════════════════════ */
  var el = {
    app: $('app'), stage: $('stage'), canvas: $('gl'), hud: $('hud'), dock: $('dock'),
    btnMenu: $('btnMenu'), p1card: $('p1card'), p2card: $('p2card'),
    p1name: $('p1name'), p2name: $('p2name'), p1sub: $('p1sub'), p2sub: $('p2sub'), p1score: $('p1score'), p2score: $('p2score'),
    p1dot: $('p1dot'), p2dot: $('p2dot'), p1balls: $('p1balls'), p2balls: $('p2balls'),
    modeTag: $('modeTag'), cushionPill: $('cushionPill'),
    toast: $('toast'), webglFail: $('webglFail'),
    stageTop: $('stageTop'), btnStats: $('btnStats'), statsChip: $('statsChip'), btnSet: $('btnSet'), sensChip: $('sensChip'),
    pracTools: $('pracTools'), btnLayout: $('btnLayout'), btnUndo: $('btnUndo'),
    pipWrap: $('pipWrap'), pip: $('pip'), fineAim: $('fineAim'),
    btnPull: $('btnPull'), pullLabel: $('pullLabel'), pullPct: $('pullPct'), streakBadge: $('streakBadge'), btnFree: $('btnFree'), freeLabel: $('freeLabel'),
    aimLeft: $('aimLeft'), aimRight: $('aimRight'),
    spinPad: $('spinPad'), spinBall: $('spinBall'), spinDot: $('spinDot'), spinLabel: $('spinLabel'),
    powerBar: $('powerBar'), pbFill: $('pbFill'), pbPct: $('pbPct'), pbLabel: $('pbLabel'),
    btnCam: $('btnCam'), camLabel: $('camLabel'), btnGuide: $('btnGuide'), guideLabel: $('guideLabel'),
    btnMute: $('btnMute'), muteLabel: $('muteLabel'), icoSoundOn: $('icoSoundOn'), icoSoundOff: $('icoSoundOff'),
    ovTitle: $('ovTitle'), ovQuick: $('ovQuick'), ovRoom: $('ovRoom'), ovPractice: $('ovPractice'),
    ovMenu: $('ovMenu'), ovResult: $('ovResult'), ovSettings: $('ovSettings'), ovStats: $('ovStats'), ovLayout: $('ovLayout'), ovAI: $('ovAI'),
    mQuick: $('mQuick'), mRoom: $('mRoom'), mPractice: $('mPractice'),
    quickMode: $('quickMode'), quickTarget: $('quickTarget'), quickCustomRow: $('quickCustomRow'), quickTargetRow: $('quickTargetRow'),
    quickCustom: $('quickCustom'), quickMinus: $('quickMinus'), quickPlus: $('quickPlus'),
    quickStart: $('quickStart'), quickHint: $('quickHint'),
    roomMode: $('roomMode'), roomTarget: $('roomTarget'), roomCustomRow: $('roomCustomRow'), roomTargetRow: $('roomTargetRow'), roomFoulRow: $('roomFoulRow'),
    roomCustom: $('roomCustom'), roomMinus: $('roomMinus'), roomPlus: $('roomPlus'),
    roomFoul: $('roomFoul'), roomCloth: $('roomCloth'), roomGuide: $('roomGuide'), roomCue: $('roomCue'),
    roomP1: $('roomP1'), roomP2: $('roomP2'), roomP1Tag: $('roomP1Tag'), roomP2Tag: $('roomP2Tag'), roomCode: $('roomCode'), btnCopyCode: $('btnCopyCode'),
    roomStart: $('roomStart'), roomHonest: $('roomHonest'),
    pracMode: $('pracMode'), pracCloth: $('pracCloth'), pracGuide: $('pracGuide'), pracStart: $('pracStart'),
    btnResume: $('btnResume'), btnMenuStats: $('btnMenuStats'), btnMenuLayout: $('btnMenuLayout'), btnMenuHome: $('btnMenuHome'),
    menuSens: $('menuSens'), menuSensVal: $('menuSensVal'), menuTrail: $('menuTrail'), menuPip: $('menuPip'), menuCue: $('menuCue'),
    setSens: $('setSens'), setSensVal: $('setSensVal'), setTrail: $('setTrail'), setPip: $('setPip'), setCue: $('setCue'), setClose: $('setClose'),
    statTable: $('statTable'), statLog: $('statLog'), statsClose: $('statsClose'),
    layoutHint: $('layoutHint'), btnLayoutReset: $('btnLayoutReset'), btnLayoutUndo: $('btnLayoutUndo'), layoutClose: $('layoutClose'),
    layoutKicker: $('layoutKicker'), layoutTitle: $('layoutTitle'), btnLayoutResetLabel: $('btnLayoutResetLabel'), btnLayoutResetSub: $('btnLayoutResetSub'),
    resTitle: $('resTitle'), resScore: $('resScore'), resMeta: $('resMeta'), resStats: $('resStats'), resLog: $('resLog'),
    resAgain: $('resAgain'), resHome: $('resHome'), resSeries: $('resSeries'),
    powerRail: $('powerRail'), prFill: $('prFill'), prPct: $('prPct'),
    aiThink: $('aiThink'), spinZoom: $('spinZoom'), zoomBall: $('zoomBall'), zoomDot: $('zoomDot'),
    spinZoomClose: $('spinZoomClose'), spinReset: $('spinReset'), spinKeep: $('spinKeep'),
    coach: $('coach'), coachSpot: $('coachSpot'), coachNote: $('coachNote'), coachStep: $('coachStep'),
    coachTitle: $('coachTitle'), coachText: $('coachText'), coachClose: $('coachClose'), coachNever: $('coachNever'), coachNext: $('coachNext'),
    spinTopAria: $('spinTopAria'), spinSideAria: $('spinSideAria'),
    mAI: $('mAI'), aiMode: $('aiMode'), aiDiff: $('aiDiff'), aiTarget: $('aiTarget'), aiTargetRow: $('aiTargetRow'),
    aiCustomRow: $('aiCustomRow'), aiCustom: $('aiCustom'), aiMinus: $('aiMinus'), aiPlus: $('aiPlus'), aiStart: $('aiStart'), aiHint: $('aiHint'),
    menuSensPreset: $('menuSensPreset'), setSensPreset: $('setSensPreset'),
    menuGuideLevel: $('menuGuideLevel'), setGuideLevel: $('setGuideLevel'), menuKeepSpin: $('menuKeepSpin'), setKeepSpin: $('setKeepSpin'),
    btnMenuHelp: $('btnMenuHelp')
  };

  var AI = window.BilliardsAI || null;

  if (!BP || !THREE) {
    el.webglFail.hidden = false;
    return;
  }

  /* ═══════════════════════════ 사운드 (Web Audio 합성) ═══════════════════════════ */
  var SFX = (function () {
    var ctx = null, master = null, noiseBuf = null, muted = false;
    function ensure() {
      if (muted) return null;
      try {
        if (!ctx) {
          var AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return null;
          ctx = new AC();
          master = ctx.createGain();
          master.gain.value = 0.55;
          var comp = ctx.createDynamicsCompressor();   // 브레이크처럼 겹칠 때 클리핑 방지
          comp.threshold.value = -10; comp.ratio.value = 4; comp.attack.value = 0.002; comp.release.value = 0.08;
          master.connect(comp); comp.connect(ctx.destination);
          var len = Math.floor(ctx.sampleRate * 0.5);
          noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
          var d = noiseBuf.getChannelData(0);
          for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        }
        if (ctx.state === 'suspended') { var p = ctx.resume(); if (p && p.catch) p.catch(function () {}); }
        return ctx;
      } catch (e) { return null; }
    }
    function tone(type, freq, freq2, t0, dur, peak) {
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t0);
      if (freq2) o.frequency.exponentialRampToValueAtTime(Math.max(freq2, 1), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t0 + Math.min(0.006, dur * 0.25));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(master);
      o.start(t0); o.stop(t0 + dur + 0.02);
    }
    function noise(t0, dur, type, freq, q, peak) {
      var src = ctx.createBufferSource(); src.buffer = noiseBuf;
      var f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      var g = ctx.createGain();
      g.gain.setValueAtTime(Math.max(peak, 0.0002), t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(f); f.connect(g); g.connect(master);
      src.start(t0, Math.random() * 0.2, dur + 0.02);
    }
    var lastBall = 0;
    function hit(type, f, f2, t0, dur, peak, atk) {
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t0);
      if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(Math.max(peak, 0.0002), t0 + (atk || 0.0006));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.01);
    }
    return {
      unlock: function () { ensure(); },
      setMuted: function (m) { muted = !!m; if (master) master.gain.value = muted ? 0 : 0.55; },
      isMuted: function () { return muted; },
      /* 페놀 공끼리: 2.6~5kHz 모달 '딱' + 1~3ms 접촉 클릭 */
      ball: function (impact, cue) {
        if (!ensure() || impact < 0.03) return;
        try {
          var t0 = ctx.currentTime;
          if (t0 - lastBall < 0.012 && impact < 1.2) return;   // 브레이크 때 뭉개짐 방지
          lastBall = t0;
          var s = clamp(impact / 5, 0, 1), v = (0.06 + 0.9 * Math.pow(s, 1.2)) * (cue ? 1 : 0.85);
          var f = (2550 + 550 * s) * (0.97 + Math.random() * 0.06);
          hit('sine', f, 0, t0, 0.034, 0.34 * v);
          hit('sine', f * 1.47, 0, t0, 0.020, 0.18 * v);
          hit('sine', f * 1.93, 0, t0, 0.012, 0.10 * v);
          noise(t0, 0.005, 'highpass', 4200, 0.7, 0.45 * v);
          hit('sine', 720, 520, t0, 0.016, 0.08 * v);
        } catch (e) {}
      },
      /* 고무 쿠션: 낮고 둔한 '퍽' */
      cushion: function (impact) {
        if (!ensure() || impact < 0.05) return;
        try {
          var t0 = ctx.currentTime, v = clamp(impact / 4.5, 0.04, 1);
          noise(t0, 0.07, 'lowpass', 240 + 190 * v, 0.7, 0.75 * v);
          hit('sine', 118, 58, t0, 0.095, 0.55 * v, 0.004);
        } catch (e) {}
      },
      /* 포켓: '톡' → 데굴데굴 → '톡' */
      pocket: function (isCue) {
        if (!ensure()) return;
        try {
          var t0 = ctx.currentTime, v = isCue ? 1 : 0.85;
          noise(t0, 0.05, 'lowpass', 700, 0.8, 0.45 * v);
          hit('sine', 210, 90, t0, 0.09, 0.45 * v);
          [0.10, 0.165, 0.22, 0.265, 0.30, 0.33].forEach(function (d, i) {
            var g = v * (0.30 - i * 0.035);
            noise(t0 + d, 0.035, 'bandpass', 420 - i * 25, 1.4, g);
            hit('sine', 150 - i * 8, 100, t0 + d, 0.035, g * 0.6);
          });
          hit('triangle', 820, 560, t0 + 0.40, 0.04, 0.18 * v);
          noise(t0 + 0.40, 0.03, 'bandpass', 1300, 2, 0.20 * v);
        } catch (e) {}
      },
      /* 큐 팁: 초크 마찰 + 짧은 목재·중고역 '탁' */
      strike: function (power) {
        if (!ensure()) return;
        try {
          var t0 = ctx.currentTime, v = 0.35 + power * 0.65;
          noise(t0, 0.009, 'bandpass', 3600, 0.9, 0.40 * v);
          noise(t0, 0.022, 'bandpass', 1750, 2.2, 0.55 * v);
          hit('triangle', 1120, 760, t0, 0.028, 0.22 * v);
          hit('sine', 540, 390, t0, 0.045, 0.34 * v);
          hit('sine', 165, 95, t0, 0.055, 0.22 * v, 0.003);
        } catch (e) {}
      },
      point: function () {
        if (!ensure()) return;
        try {
          var t0 = ctx.currentTime;
          tone('triangle', 880, 0, t0, 0.42, 0.22);
          tone('sine', 1760, 0, t0, 0.28, 0.08);
          tone('triangle', 1318.5, 0, t0 + 0.11, 0.55, 0.22);
          tone('sine', 2637, 0, t0 + 0.11, 0.32, 0.07);
        } catch (e) {}
      },
      foul: function () {
        if (!ensure()) return;
        try {
          var t0 = ctx.currentTime;
          tone('sawtooth', 196, 165, t0, 0.17, 0.11);
          tone('sawtooth', 147, 110, t0 + 0.17, 0.24, 0.11);
        } catch (e) {}
      }
    };
  })();

  /* ═══════════════════════════ 상태 ═══════════════════════════ */
  var SENS_MIN = 0.1, SENS_MAX = 1.5, SENS_DEFAULT = 0.5;
  var AIM_BASE_DEG_PER_PX = 0.15;   // 1.0× 감도에서 1px 드래그당 회전각(°) — v1.0(0.37°)의 40%
  var ARROW_KEY_DEG = 0.2;          // 키보드 ← → 한 번 (v1.4: 0.4° → 0.2°)
  var FINE_TAP_DEG = 0.1;           // v1.4: ◀ ▶ 탭 한 번 = 0.1° (0.25° → 0.1°)
  var FINE_HOLD_DELAY = 0.18;       // v1.4: 이 시간 안에 떼면 정확히 탭 한 번(0.1°)만
  var FINE_HOLD_START_DEG = 0.8;    // v1.4: 꾹 누르기 시작은 초미세 0.8°/s
  var FINE_HOLD_MAX_DEG = 14;       // v1.4: 점점 가속해 최대 14°/s
  var FINE_HOLD_TAU = 1.0;          // 가속 곡선 시간상수(초)
  var PULL_MAX = 0.34;              // 3D 큐대 최대 당김(m)
  var TRAIL_MAX = 360;
  var POWER_MIN = 0.09;             // v1.3 최소 발사 임계 — 표시 %(ceil)와 정확히 일치(9% 이상만 발사)
  var POWER_MIN_PCT = 9;
  var ARM_PX = 12;                  // 아래로 12px 이상 당겨야 발사 무장
  var GUIDE_LEVELS = ['simple', 'standard', 'full'];
  var AI_LABEL = { easy: '초급', medium: '중급', hard: '고급' };

  /* v1.3 발사 판정: 화면에 보이는 정수 %(올림)와 임계가 정확히 같은 규칙 */
  function powerPct(p) { return p <= 0 ? 0 : Math.min(100, Math.ceil(p * 100 - 1e-6)); }
  function currentPowerPct() { return powerPct(S.aim.power || 0); }

  var S = {
    screen: 'title',          // 'title' | 'game'
    curSheet: null,           // 'ovQuick' | 'ovRoom' | 'ovPractice' | 'ovMenu' | 'ovResult' | 'ovSettings' | 'ovStats' | 'ovLayout' | null
    camMode: 'top',           // 'top'(기본·v1.4) | 'aim' | 'free'
    guide: true,
    clothKey: 'blue',
    config: null,
    sim: null,
    aim: { angle: 0, view: 0, top: 0, side: 0, power: 0 },   // angle=목표, view=보간된 표시각
    striking: null,           // {t, dur, power}
    follow: null,             // {t, dur, power} 팔로우스루·리코일
    pulse: null,              // {t, dur} 임팩트 펄스
    powerDrag: null,
    pullMode: false,          // 당겨서 치기 모드 (화면 세로 드래그 = 큐대 당기기)
    pullDrag: null,
    orbit: { az: 0.72, pol: 0.98, dist: 3.65 },
    idleT: 0,
    finalCushion: null,       // 3구 결과 표시용 {count, met}
    aimHold: null,            // v1.4: ◀ ▶ 꾹 누름 {dir, t}
    resultTimer: 0,
    reducedMotion: false,
    sens: SENS_DEFAULT,
    trailOn: true,
    trail: [],                // 직전 샷 수구 궤적 [{x,z}]
    pip: true,
    cueSkin: 'maple',
    stats: null,
    undoState: null,
    undoLogLen: 0,
    freeBall: null,           // 파울 뒤 프리볼 {moving:false}
    guideLevel: 'standard',   // 'simple' | 'standard' | 'full'
    keepSpin: false,          // 당점 유지 (샷 뒤에도 top/side 유지)
    coachSeen: false,         // 온보딩 코치마크를 다시 보지 않기로 저장했는지
    coachStep: -1,            // 코치마크 현재 단계 (-1 = 꺼짐)
    spinZoom: false,          // 당점 확대 패드 열림
    series: null,             // 연전 전적 {key, w:[0,0]}
    ai: null,                 // AI 턴 상태 {phase, t, dur, shot}
    turnBannerTimer: 0
  };
  try { S.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

  var CLOTHS = {
    blue: { name: '시모니스 블루', base: '#1B55A0', edge: '#0F3A74' },
    green: { name: '에메랄드 그린', base: '#0F7A52', edge: '#08503A' },
    navy: { name: '로얄 네이비', base: '#1A3270', edge: '#0E1E48' }
  };
  var CAM_LABEL = { aim: '조준 뷰', top: '탑 뷰', free: '자유 회전' };
  var CUE_SKINS = {
    maple: { name: '클래식 메이플', shaft: ['#E7CDA2', '#D2AE78', '#B08B55'], grain: ['#8a6535', '#fff3dc'], butt: '#17120F', bgrain: ['#3a2a1c', '#000000'], ring: 0xBC8B3A, tip: 0x2A5DA8 },
    ebony: { name: '다크 에보니', shaft: ['#3D4452', '#2A303C', '#181C24'], grain: ['#11141a', '#7b8aa3'], butt: '#0B0C10', bgrain: ['#2a3140', '#000000'], ring: 0x9AA7BD, tip: 0x2A5DA8 },
    gold: { name: '골드 토너먼트', shaft: ['#F8E2A6', '#E6B54E', '#B57F14'], grain: ['#7a5310', '#fff4cf'], butt: '#17110A', bgrain: ['#7a5310', '#000000'], ring: 0xFBBF24, tip: 0x2A5DA8 }
  };
  var PRESETS = {
    chogu: { name: '초구', balls: { white: [-0.71, 0.10], yellow: [-0.71, -0.10], red: [1.02, 0.0] } },
    side: { name: '옆돌리기', balls: { white: [-0.95, 0.42], yellow: [0.50, 0.46], red: [1.05, -0.22] } },
    front: { name: '앞돌리기', balls: { white: [-0.95, -0.38], yellow: [0.30, -0.48], red: [0.98, 0.28] } }
  };

  try {
    if (localStorage.getItem('billiards3d.muted') === '1') { SFX.setMuted(true); }
    var sv = parseFloat(localStorage.getItem('billiards3d.sens'));
    if (isFinite(sv)) S.sens = clamp(Math.round(sv * 10) / 10, SENS_MIN, SENS_MAX);
    if (localStorage.getItem('billiards3d.trail') === '0') S.trailOn = false;
    if (localStorage.getItem('billiards3d.pip') === '0') S.pip = false;
    var sk = localStorage.getItem('billiards3d.cueSkin');
    if (sk && CUE_SKINS[sk]) S.cueSkin = sk;
    var gl = localStorage.getItem('billiards3d.guideLevel');
    if (gl && GUIDE_LEVELS.indexOf(gl) !== -1) S.guideLevel = gl;
    if (localStorage.getItem('billiards3d.keepSpin') === '1') S.keepSpin = true;
    if (localStorage.getItem('billiards3d.coach') === '1') S.coachSeen = true;
  } catch (e) {}

  /* ═══════════════════════════ Three.js 초기화 ═══════════════════════════ */
  var renderer = null;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: el.canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  } catch (e) {
    el.webglFail.hidden = false;
    return;
  }
  if (!renderer || !renderer.getContext()) { el.webglFail.hidden = false; return; }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  var maxAniso = renderer.capabilities.getMaxAnisotropy ? Math.min(renderer.capabilities.getMaxAnisotropy(), 8) : 1;

  var T = {
    halfX: BP.TABLE.halfX, halfZ: BP.TABLE.halfZ, R: BP.TABLE.R,
    cushD: 0.056, railW: 0.095, railH: 0.056, cushH: 0.042
  };
  T.railZX = T.halfX + T.cushD + T.railW / 2;   // 1.5235
  T.railZZ = T.halfZ + T.cushD + T.railW / 2;   // 0.8135
  T.outerX = T.halfX + T.cushD + T.railW;       // 1.571
  T.outerZ = T.halfZ + T.cushD + T.railW;       // 0.861
  T.longLen = T.halfX * 2 + (T.cushD + T.railW) * 2;  // 3.142
  T.shortLen = T.halfZ * 2 + T.cushD * 2;             // 1.532

  var scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0D1117);
  scene.fog = new THREE.Fog(0x0D1117, 8.5, 19);
  var camera = new THREE.PerspectiveCamera(42, 1, 0.05, 80);

  function buildEnvironment() {
    try {
      var envScene = new THREE.Scene();
      envScene.background = new THREE.Color(0x04060a);
      function panel(w, h, d, x, y, z, color) {
        var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: color }));
        m.position.set(x, y, z); envScene.add(m);
      }
      panel(6.5, 0.1, 2.4, 0, 4.2, 0, 0xe6eeff);
      panel(2.0, 0.1, 0.5, -2.4, 4.0, 0.4, 0xfff0d4);
      panel(2.0, 0.1, 0.5, 2.4, 4.0, 0.4, 0xfff0d4);
      panel(0.2, 3.0, 6, -5.5, 1.6, 0, 0x27447c);
      panel(0.2, 3.0, 6, 5.5, 1.6, 0, 0x6b4520);
      panel(10, 0.2, 10, 0, -2.2, 0, 0x080a0f);
      panel(5, 1.4, 0.2, 0, 1.4, -5.5, 0x2a1d10);
      var pmrem = new THREE.PMREMGenerator(renderer);
      var rt = pmrem.fromScene(envScene, 0.035, 0.1, 60);
      return rt.texture;
    } catch (e) { return null; }
  }
  scene.environment = buildEnvironment();

  /* ── 라이트 ── */
  scene.add(new THREE.HemisphereLight(0x4b5f8c, 0x05070b, 0.52));
  var spot = new THREE.SpotLight(0xfff1d8, 1.5, 0, 0.86, 0.62, 1);
  spot.position.set(0.05, 2.72, 0.34);
  spot.target.position.set(0, 0, 0);
  spot.castShadow = true;
  spot.shadow.mapSize.set(1024, 1024);
  spot.shadow.camera.near = 0.9;
  spot.shadow.camera.far = 5.2;
  spot.shadow.bias = -0.0007;
  spot.shadow.radius = 3;
  scene.add(spot); scene.add(spot.target);
  var fillLight = new THREE.DirectionalLight(0x6f8fc9, 0.30);
  fillLight.position.set(-2.6, 2.2, -1.4);
  scene.add(fillLight);
  var warmRim = new THREE.PointLight(0xffa24a, 0.42, 0, 1);
  warmRim.position.set(0, 1.15, -2.1);
  scene.add(warmRim);

  /* ── 캔버스 텍스처 생성기 ── */
  function canvasTex(w, h) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = maxAniso;
    return { c: c, x: c.getContext('2d'), t: t };
  }

  function makeWoodTexture(base, light, dark, seed) {
    var q = canvasTex(512, 128), x = q.x, W = 512, H = 128, s = seed || 11;
    function rnd() { s = (s * 16807) % 2147483647; return s / 2147483647; }
    x.fillStyle = base; x.fillRect(0, 0, W, H);
    for (var i = 0; i < 190; i++) {
      var y = rnd() * H, th = 0.6 + rnd() * 2.6, len = 40 + rnd() * 300, x0 = rnd() * W;
      x.globalAlpha = 0.05 + rnd() * 0.15;
      x.fillStyle = rnd() < 0.58 ? light : dark;
      x.fillRect(x0, y, len, th);
      if (x0 + len > W) x.fillRect(x0 - W, y, len, th);
    }
    x.globalAlpha = 0.09; x.fillStyle = '#ffffff';
    for (var k = 0; k < 4; k++) x.fillRect(0, rnd() * H, W, 1.4);
    x.globalAlpha = 1;
    q.t.needsUpdate = true;
    return q.t;
  }

  function makeClothCanvas(cloth) {
    var q = canvasTex(512, 512), x = q.x, SZ = 512;
    x.fillStyle = cloth.base; x.fillRect(0, 0, SZ, SZ);
    var cell = 4;
    for (var yy = 0; yy < SZ; yy += cell) {
      for (var xx = 0; xx < SZ; xx += cell) {
        var light = (((xx / cell) + (yy / cell)) & 1) === 0;
        x.fillStyle = light ? 'rgba(255,255,255,0.055)' : 'rgba(0,0,0,0.075)';
        x.fillRect(xx, yy, cell, cell);
      }
    }
    x.fillStyle = 'rgba(0,0,0,0.08)';
    for (var vx = 0; vx < SZ; vx += 24) x.fillRect(vx, 0, 1, SZ);
    x.fillStyle = 'rgba(255,255,255,0.045)';
    for (var vy = 0; vy < SZ; vy += 24) x.fillRect(0, vy, SZ, 1);
    for (var i = 0; i < 5200; i++) {
      x.globalAlpha = Math.random() * 0.06;
      x.fillStyle = Math.random() < 0.5 ? '#ffffff' : '#000000';
      x.fillRect(Math.random() * SZ, Math.random() * SZ, 1.6, 1.6);
    }
    x.globalAlpha = 1;
    q.t.needsUpdate = true;
    return q.t;
  }

  function makeVignetteTexture() {
    var c = document.createElement('canvas'); c.width = 256; c.height = 128;
    var x = c.getContext('2d');
    var g = x.createRadialGradient(128, 64, 10, 128, 64, 150);
    g.addColorStop(0, 'rgba(255,255,255,0.085)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.0)');
    g.addColorStop(1, 'rgba(0,0,0,0.26)');
    x.fillStyle = g; x.fillRect(0, 0, 256, 128);
    var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
    return t;
  }

  function makeBallTexture(color) {
    var q = canvasTex(512, 256), x = q.x, W = 512, H = 256;
    var pal = {
      white: { base: '#F4F0E5', ring: '#CFC6B0', dot: '#C7BDA6' },
      yellow: { base: '#F2B81E', ring: '#B07F0A', dot: '#C8950F' },
      red: { base: '#C81E1E', ring: '#7E0E0E', dot: '#8E1212' }
    }[color];
    x.fillStyle = pal.base; x.fillRect(0, 0, W, H);
    // 위·아래 극지방 살짝 어둡게
    var gg = x.createLinearGradient(0, 0, 0, H);
    gg.addColorStop(0, 'rgba(0,0,0,0.22)'); gg.addColorStop(0.22, 'rgba(0,0,0,0)');
    gg.addColorStop(0.78, 'rgba(0,0,0,0)'); gg.addColorStop(1, 'rgba(0,0,0,0.22)');
    x.fillStyle = gg; x.fillRect(0, 0, W, H);
    // 위도선(적도 + ±약 37°) — 굴러가는 게 보이도록
    x.fillStyle = pal.ring;
    x.globalAlpha = 0.68; x.fillRect(0, H * 0.5 - 2.5, W, 5);
    x.globalAlpha = 0.34; x.fillRect(0, H * 0.31 - 1.5, W, 3); x.fillRect(0, H * 0.69 - 1.5, W, 3);
    // 경선 2개
    x.globalAlpha = 0.30;
    x.fillRect(W * 0.25 - 1.5, 0, 3, H); x.fillRect(W * 0.75 - 1.5, 0, 3, H);
    // 스폿 점
    x.globalAlpha = 0.9; x.fillStyle = pal.dot;
    var dots = [[W * 0.25, H * 0.13, 7], [W * 0.75, H * 0.13, 7], [W * 0.25, H * 0.87, 7], [W * 0.75, H * 0.87, 7], [W * 0.5, H * 0.5, 6]];
    for (var d = 0; d < dots.length; d++) {
      x.beginPath(); x.arc(dots[d][0], dots[d][1], dots[d][2], 0, Math.PI * 2); x.fill();
    }
    x.globalAlpha = 1;
    q.t.needsUpdate = true;
    return q.t;
  }

  /* ── 8볼 공 텍스처(16개): 흰 수구 + 솔리드 1~7 + 흑8 + 스트라이프 9~15(중앙 컬러 띠) ── */
  var POOL_COLOR = { 1: '#F2C41E', 2: '#1E4FC2', 3: '#D3261F', 4: '#6A2C91', 5: '#E8771A', 6: '#158A4A', 7: '#7E1F2B', 8: '#17181C', 9: '#F2C41E', 10: '#1E4FC2', 11: '#D3261F', 12: '#6A2C91', 13: '#E8771A', 14: '#158A4A', 15: '#7E1F2B' };
  var GROUP_NUMS = { solid: [1, 2, 3, 4, 5, 6, 7], stripe: [9, 10, 11, 12, 13, 14, 15] };
  function groupName(g) { return g === 'solid' ? '솔리드' : g === 'stripe' ? '스트라이프' : '오픈 테이블'; }
  function foulLabel(r) {
    return r === 'scratch' ? '수구 포켓' : r === 'no-hit' ? '노컨택' : r === 'wrong-ball' ? '선접촉 반칙' : r === 'early-eight' ? '8번 조기 포켓' : '반칙';
  }

  function makePoolBallTexture(num) {
    var q = canvasTex(1024, 512), x = q.x, W = 1024, H = 512;
    var shade = x.createLinearGradient(0, 0, 0, H);
    if (num === 0) {
      // 수구: 아이보리 + 작은 붉은 스폿(굴러가는 회전이 보이도록)
      x.fillStyle = '#F4F0E5'; x.fillRect(0, 0, W, H);
      shade.addColorStop(0, 'rgba(0,0,0,0.20)'); shade.addColorStop(0.2, 'rgba(0,0,0,0)');
      shade.addColorStop(0.8, 'rgba(0,0,0,0)'); shade.addColorStop(1, 'rgba(0,0,0,0.20)');
      x.fillStyle = shade; x.fillRect(0, 0, W, H);
      x.fillStyle = 'rgba(186,58,44,0.72)';
      [[0.25, 0.5], [0.75, 0.5], [0.5, 0.28], [0.5, 0.72]].forEach(function (p) {
        x.beginPath(); x.arc(p[0] * W, p[1] * H, H * 0.03, 0, Math.PI * 2); x.fill();
      });
      q.t.needsUpdate = true; return q.t;
    }
    var col = POOL_COLOR[num] || '#cccccc';
    var stripe = num > 8;
    x.fillStyle = stripe ? '#F4F0E5' : col;
    x.fillRect(0, 0, W, H);
    if (stripe) {
      // 중앙 컬러 띠(적도 부근) — 위·아래는 흰 바탕
      var bh = H * 0.36;
      x.fillStyle = col; x.fillRect(0, H / 2 - bh / 2, W, bh);
      var edge = x.createLinearGradient(0, H / 2 - bh / 2, 0, H / 2 + bh / 2);
      edge.addColorStop(0, 'rgba(255,255,255,0.20)'); edge.addColorStop(0.5, 'rgba(255,255,255,0)'); edge.addColorStop(1, 'rgba(0,0,0,0.20)');
      x.fillStyle = edge; x.fillRect(0, H / 2 - bh / 2, W, bh);
    }
    // 극지방 음영(구체 느낌)
    x.fillStyle = shade;
    shade.addColorStop(0, 'rgba(0,0,0,0.30)'); shade.addColorStop(0.2, 'rgba(0,0,0,0)');
    shade.addColorStop(0.8, 'rgba(0,0,0,0)'); shade.addColorStop(1, 'rgba(0,0,0,0.30)');
    x.fillStyle = shade; x.fillRect(0, 0, W, H);
    // 숫자 원 배지 4개(적도에 균등 배치) — 어느 각도에서도 숫자가 보인다
    var badgeR = H * 0.152;
    [0.125, 0.375, 0.625, 0.875].forEach(function (u) {
      var cx = u * W, cy = H * 0.5;
      x.beginPath(); x.arc(cx, cy, badgeR, 0, Math.PI * 2); x.fillStyle = '#FFFFFF'; x.fill();
      x.lineWidth = Math.max(2, H * 0.012); x.strokeStyle = 'rgba(0,0,0,0.20)'; x.stroke();
      x.fillStyle = '#111318';
      x.font = '900 ' + Math.round(badgeR * 1.18) + 'px Arial, Helvetica, sans-serif';
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(String(num), cx, cy + badgeR * 0.07);
    });
    q.t.needsUpdate = true;
    return q.t;
  }

  function makeBlobTexture() {
    var c = document.createElement('canvas'); c.width = 128; c.height = 128;
    var x = c.getContext('2d');
    var g = x.createRadialGradient(64, 64, 4, 64, 64, 64);
    g.addColorStop(0, 'rgba(0,0,0,0.62)');
    g.addColorStop(0.55, 'rgba(0,0,0,0.34)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
    return t;
  }

  /* ── 재질 ── */
  var woodRailTex = makeWoodTexture('#3A2211', '#7C4F2C', '#1C0E07', 13);
  woodRailTex.repeat.set(1, 1);
  var woodDarkTex = makeWoodTexture('#2A190E', '#4E3018', '#120A05', 29);

  var clothMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.93, metalness: 0.0, envMapIntensity: 0.35 });
  var cushionMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d4, roughness: 0.88, metalness: 0.0, envMapIntensity: 0.35 });
  var railMat = new THREE.MeshStandardMaterial({ map: woodRailTex, color: 0xefe3d6, roughness: 0.46, metalness: 0.06, envMapIntensity: 0.65 });
  var apronMat = new THREE.MeshStandardMaterial({ map: woodDarkTex, color: 0xcfc6bd, roughness: 0.55, metalness: 0.05, envMapIntensity: 0.5 });
  var brassMat = new THREE.MeshStandardMaterial({ color: 0xBC8B3A, roughness: 0.34, metalness: 0.92, envMapIntensity: 1.0 });
  var sightMat = new THREE.MeshStandardMaterial({ color: 0xEFE6D2, roughness: 0.35, metalness: 0.25, emissive: 0x3a3222, emissiveIntensity: 0.55 });
  var floorMat = new THREE.MeshStandardMaterial({ color: 0x06090e, roughness: 0.97, metalness: 0.0, envMapIntensity: 0.12 });
  var wallMat = new THREE.MeshStandardMaterial({ color: 0x080c13, roughness: 1.0, metalness: 0.0 });

  var clothTex = null;
  var vigTex = null, vigMat = null;
  var cueTexShaft = null, cueTexButt = null, cueShaftMat = null, cueButtMat = null;
  function setCloth(key) {
    if (!CLOTHS[key]) key = 'blue';
    S.clothKey = key;
    var cloth = CLOTHS[key];
    clothTex = makeClothCanvas(cloth);
    clothTex.repeat.set(5.5, 2.75);
    clothMat.map = clothTex; clothMat.needsUpdate = true;
    var cTex = clothTex.clone(); cTex.needsUpdate = true; cTex.repeat.set(1, 1);
    cushionMat.map = cTex; cushionMat.color.set(0xcfcfcf); cushionMat.needsUpdate = true;
    if (typeof renderer !== 'undefined' && renderer) { /* noop */ }
  }

  /* ── 테이블 구성 ──
   * 캐롬(포켓 없음) 부품은 caromGroup, 8볼(포켓·6구간 레일) 부품은 poolGroup에 넣고
   * 모드에 따라 둘 중 하나만 보여준다. 천(베드)·스커트·다리·바닥·라운지는 공용. */
  var tableGroup = new THREE.Group();
  scene.add(tableGroup);
  var caromGroup = new THREE.Group();
  var poolGroup = new THREE.Group();
  tableGroup.add(caromGroup); tableGroup.add(poolGroup);
  poolGroup.visible = false;
  (function buildTable() {
    // 천(플레이 표면)
    var bed = new THREE.Mesh(new THREE.PlaneGeometry(T.halfX * 2, T.halfZ * 2), clothMat);
    bed.rotation.x = -Math.PI / 2;
    bed.receiveShadow = true;
    tableGroup.add(bed);
    // 테이블 전체에 한 번만 얹는 은은한 조명 비네트 (타일링 텍스처에는 넣지 않는다)
    vigTex = makeVignetteTexture();
    vigMat = new THREE.MeshBasicMaterial({ map: vigTex, transparent: true, depthWrite: false });
    var vig = new THREE.Mesh(new THREE.PlaneGeometry(T.halfX * 2, T.halfZ * 2), vigMat);
    vig.rotation.x = -Math.PI / 2; vig.position.y = 0.0008; vig.renderOrder = 0;
    tableGroup.add(vig);

    // 쿠션 4개 (캐롬 전용 — 8볼은 포켓 개구부가 열린 6구간 쿠션을 따로 그린다)
    var cLong = new THREE.BoxGeometry(T.halfX * 2, T.cushH, T.cushD);
    var cShort = new THREE.BoxGeometry(T.cushD, T.cushH, T.halfZ * 2 + T.cushD * 2);
    var cz = T.halfZ + T.cushD / 2, cx = T.halfX + T.cushD / 2;
    [[0, cz], [0, -cz]].forEach(function (p) {
      var m = new THREE.Mesh(cLong, cushionMat); m.position.set(p[0], T.cushH / 2, p[1]); m.receiveShadow = true; caromGroup.add(m);
    });
    [[cx, 0], [-cx, 0]].forEach(function (p) {
      var m = new THREE.Mesh(cShort, cushionMat); m.position.set(p[0], T.cushH / 2, p[1]); m.receiveShadow = true; caromGroup.add(m);
    });

    // 우드 레일
    var railLong = new THREE.BoxGeometry(T.longLen, T.railH, T.railW);
    var railShort = new THREE.BoxGeometry(T.railW, T.railH, T.shortLen);
    [[0, T.railZZ], [0, -T.railZZ]].forEach(function (p) {
      var m = new THREE.Mesh(railLong, railMat); m.position.set(p[0], T.railH / 2, p[1]); m.castShadow = true; m.receiveShadow = true; caromGroup.add(m);
    });
    [[T.railZX, 0], [-T.railZX, 0]].forEach(function (p) {
      var m = new THREE.Mesh(railShort, railMat); m.position.set(p[0], T.railH / 2, p[1]); m.castShadow = true; m.receiveShadow = true; caromGroup.add(m);
    });

    // 다이아몬드 사이트 (캐롬)
    var sightGeo = new THREE.PlaneGeometry(0.017, 0.017);
    for (var i = 1; i <= 7; i++) {
      var px = -T.halfX + i * (T.halfX * 2 / 8);
      [T.railZZ, -T.railZZ].forEach(function (pz) {
        var m = new THREE.Mesh(sightGeo, sightMat);
        m.position.set(px, T.railH + 0.0008, pz);
        m.rotation.x = -Math.PI / 2; m.rotation.z = Math.PI / 4;
        caromGroup.add(m);
      });
    }
    for (var j = 1; j <= 3; j++) {
      var pz2 = -T.halfZ + j * (T.halfZ * 2 / 4);
      [T.railZX, -T.railZX].forEach(function (pxx) {
        var m = new THREE.Mesh(sightGeo, sightMat);
        m.position.set(pxx, T.railH + 0.0008, pz2);
        m.rotation.x = -Math.PI / 2; m.rotation.z = Math.PI / 4;
        caromGroup.add(m);
      });
    }

    // 브러시드 황동 코너 장식 (캐롬)
    var cornerGeo = new THREE.BoxGeometry(0.108, T.railH + 0.004, 0.108);
    var capGeo = new THREE.CylinderGeometry(0.031, 0.035, 0.008, 24);
    [[T.railZX, T.railZZ], [T.railZX, -T.railZZ], [-T.railZX, T.railZZ], [-T.railZX, -T.railZZ]].forEach(function (p) {
      var m = new THREE.Mesh(cornerGeo, brassMat);
      m.position.set(p[0], T.railH / 2 + 0.002, p[1]); m.castShadow = true; caromGroup.add(m);
      var cap = new THREE.Mesh(capGeo, brassMat);
      cap.position.set(p[0], T.railH + 0.008, p[1]); caromGroup.add(cap);
    });
    // 레일 중앙 황동 인레이 (장쿠션 2곳 — 캐롬. 8볼은 이 자리가 사이드 포켓)
    [T.railZZ, -T.railZZ].forEach(function (pz) {
      var strip = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.002, 0.012), brassMat);
      strip.position.set(0, T.railH + 0.001, pz + (pz > 0 ? -0.028 : 0.028));
      caromGroup.add(strip);
    });

    // 스커트(아래 우드 프레임)
    var apron = new THREE.Mesh(new THREE.BoxGeometry(T.longLen, 0.125, T.outerZ * 2 + 0.004), apronMat);
    apron.position.set(0, -0.074, 0); apron.castShadow = true; apron.receiveShadow = true; tableGroup.add(apron);
    // 스커트 황동 라인
    var line1 = new THREE.Mesh(new THREE.BoxGeometry(T.longLen + 0.008, 0.008, T.outerZ * 2 + 0.012), brassMat);
    line1.position.set(0, -0.018, 0); tableGroup.add(line1);

    // 다리 4개
    var legGeo = new THREE.BoxGeometry(0.17, 0.60, 0.17);
    [[1.33, 0.66], [1.33, -0.66], [-1.33, 0.66], [-1.33, -0.66]].forEach(function (p) {
      var m = new THREE.Mesh(legGeo, apronMat);
      m.position.set(p[0], -0.435, p[1]); m.castShadow = true; tableGroup.add(m);
      var foot = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.03, 0.185), brassMat);
      foot.position.set(p[0], -0.705, p[1]); tableGroup.add(foot);
    });

    // 바닥
    var floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), floorMat);
    floor.rotation.x = -Math.PI / 2; floor.position.y = -0.72; floor.receiveShadow = true; scene.add(floor);

    // 라운지 뒷벽 + 따뜻한 필라이트 스트립
    var wall = new THREE.Mesh(new THREE.PlaneGeometry(18, 6), wallMat);
    wall.position.set(0, 2.0, -4.8); scene.add(wall);
    for (var k = -4; k <= 4; k++) {
      var stripM = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 2.6), new THREE.MeshBasicMaterial({ color: 0xffb066, transparent: true, opacity: 0.42 }));
      stripM.position.set(k * 1.15, 1.35, -4.74); scene.add(stripM);
    }
    // 좌우 벽면 은은한 패널
    var sideMat = new THREE.MeshStandardMaterial({ color: 0x03070c, roughness: 0.98, envMapIntensity: 0.2 });
    [[-6.5, 0], [6.5, 0]].forEach(function (p, idx) {
      var sw = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 5), sideMat);
      sw.position.set(p[0], 1.9, 0); sw.rotation.y = idx === 0 ? Math.PI / 2 : -Math.PI / 2; scene.add(sw);
    });
  })();

  /* ── 8볼(포켓볼) 테이블 부품: 포켓 개구부가 열린 6구간 레일·쿠션 + 가죽/어두운 드롭 웰 + 브러시드 황동 림 ── */
  (function buildPoolTable() {
    var halfX = T.halfX, halfZ = T.halfZ, cushD = T.cushD, railW = T.railW, railH = T.railH, cushH = T.cushH;
    var mC = 0.075, mS = 0.066;          // 포켓 개구부 반폭(레일 끝): 물리 개구부(cornerQ 0.0714 · sideQ 0.0624)와 맞춤
    var longSegs = [[-(halfX - mC), -mS], [mS, halfX - mC]];
    longSegs.forEach(function (sg) {
      var len = sg[1] - sg[0], mid = (sg[0] + sg[1]) / 2;
      [T.railZZ, -T.railZZ].forEach(function (pz) {
        var rail = new THREE.Mesh(new THREE.BoxGeometry(len, railH, railW), railMat);
        rail.position.set(mid, railH / 2, pz); rail.castShadow = true; rail.receiveShadow = true; poolGroup.add(rail);
        var cush = new THREE.Mesh(new THREE.BoxGeometry(len, cushH, cushD), cushionMat);
        cush.position.set(mid, cushH / 2, pz > 0 ? halfZ + cushD / 2 : -(halfZ + cushD / 2)); cush.receiveShadow = true; poolGroup.add(cush);
      });
    });
    var shortLen = 2 * (halfZ - mC);
    [T.railZX, -T.railZX].forEach(function (px) {
      var rail = new THREE.Mesh(new THREE.BoxGeometry(railW, railH, shortLen), railMat);
      rail.position.set(px, railH / 2, 0); rail.castShadow = true; rail.receiveShadow = true; poolGroup.add(rail);
      var cush = new THREE.Mesh(new THREE.BoxGeometry(cushD, cushH, shortLen), cushionMat);
      cush.position.set(px > 0 ? halfX + cushD / 2 : -(halfX + cushD / 2), cushH / 2, 0); cush.receiveShadow = true; poolGroup.add(cush);
    });
    // 다이아몬드 사이트(8볼 레일 — 중앙 사이드 포켓을 피해 3개씩)
    var sGeo = new THREE.PlaneGeometry(0.016, 0.016);
    [-0.355, 0.355, -0.71, 0.71, -1.065, 1.065].forEach(function (dx) {
      [T.railZZ, -T.railZZ].forEach(function (pz) {
        var m = new THREE.Mesh(sGeo, sightMat); m.position.set(dx, railH + 0.0008, pz); m.rotation.x = -Math.PI / 2; m.rotation.z = Math.PI / 4; poolGroup.add(m);
      });
    });
    [-0.355, 0, 0.355].forEach(function (dz) {
      [T.railZX, -T.railZX].forEach(function (px) {
        var m = new THREE.Mesh(sGeo, sightMat); m.position.set(px, railH + 0.0008, dz); m.rotation.x = -Math.PI / 2; m.rotation.z = Math.PI / 4; poolGroup.add(m);
      });
    });
    // 포켓: 어두운 드롭 웰 + 가죽 칼라 + 브러시드 황동 림
    var holeMat = new THREE.MeshBasicMaterial({ color: 0x04060a });
    var wellMat = new THREE.MeshBasicMaterial({ color: 0x010203, side: THREE.DoubleSide });
    var leatherMat = new THREE.MeshStandardMaterial({ color: 0x2a1a12, roughness: 0.68, metalness: 0.06, envMapIntensity: 0.6 });
    var brassRimMat = new THREE.MeshStandardMaterial({ color: 0xC99A45, roughness: 0.3, metalness: 0.92, envMapIntensity: 1.0 });
    function makePocket(px, pz, corner) {
      var rHole = corner ? 0.078 : 0.068;
      var rBrass = corner ? 0.069 : 0.060;
      var disc = new THREE.Mesh(new THREE.CircleGeometry(rHole, 40), holeMat);
      disc.rotation.x = -Math.PI / 2; disc.position.set(px, 0.0014, pz); poolGroup.add(disc);
      var well = new THREE.Mesh(new THREE.CylinderGeometry(rBrass * 0.95, rBrass * 0.78, 0.12, 30, 1, true), wellMat);
      well.position.set(px, -0.058, pz); poolGroup.add(well);
      var leather = new THREE.Mesh(new THREE.TorusGeometry(rHole - 0.0055, 0.0062, 10, 44), leatherMat);
      leather.rotation.x = Math.PI / 2; leather.position.set(px, 0.0036, pz); poolGroup.add(leather);
      var rim = new THREE.Mesh(new THREE.TorusGeometry(rBrass, 0.0062, 12, 48), brassRimMat);
      rim.rotation.x = Math.PI / 2; rim.position.set(px, 0.008, pz); rim.castShadow = true; poolGroup.add(rim);
    }
    BP.POCKETS.forEach(function (pk) { makePocket(pk.x, pk.z, pk.kind === 'corner'); });
  })();

  /* ── 펜던트 조명 3개 ── */
  var lampGroup = new THREE.Group();
  (function buildLamps() {
    var shadeMat = new THREE.MeshStandardMaterial({ color: 0x14251d, metalness: 0.65, roughness: 0.38, side: THREE.DoubleSide });
    var glowMat = new THREE.MeshBasicMaterial({ color: 0xffe7ba });
    var cordMat = new THREE.MeshStandardMaterial({ color: 0x15181d, roughness: 0.6 });
    [-0.95, 0, 0.95].forEach(function (lx) {
      var shade = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.20, 0.16, 28, 1, true), shadeMat);
      shade.position.set(lx, 1.98, 0); lampGroup.add(shade);
      var cap = new THREE.Mesh(new THREE.SphereGeometry(0.034, 14, 10), shadeMat);
      cap.position.set(lx, 2.065, 0); lampGroup.add(cap);
      var cord = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1.0, 6), cordMat);
      cord.position.set(lx, 2.56, 0); lampGroup.add(cord);
      var bulb = new THREE.Mesh(new THREE.CircleGeometry(0.165, 26), glowMat);
      bulb.rotation.x = Math.PI / 2; bulb.position.set(lx, 1.903, 0); lampGroup.add(bulb);
      // 조명 아래로 퍼지는 따뜻한 글로우 스프라이트 대용 원판
      var halo = new THREE.Mesh(new THREE.CircleGeometry(0.30, 26), new THREE.MeshBasicMaterial({ color: 0xffc980, transparent: true, opacity: 0.10, depthWrite: false }));
      halo.rotation.x = Math.PI / 2; halo.position.set(lx, 1.898, 0); lampGroup.add(halo);
    });
    scene.add(lampGroup);
  })();

  /* ── 공 ── */
  var ballGroup = new THREE.Group(); scene.add(ballGroup);
  var ballGeo = new THREE.SphereGeometry(T.R, 36, 24);
  var ballMats = {
    white: new THREE.MeshStandardMaterial({ map: makeBallTexture('white'), roughness: 0.15, metalness: 0.0, envMapIntensity: 1.0 }),
    yellow: new THREE.MeshStandardMaterial({ map: makeBallTexture('yellow'), roughness: 0.15, metalness: 0.0, envMapIntensity: 1.0 }),
    red: new THREE.MeshStandardMaterial({ map: makeBallTexture('red'), roughness: 0.15, metalness: 0.0, envMapIntensity: 1.0 })
  };
  var poolMats = [];
  for (var pm = 0; pm <= 15; pm++) {
    poolMats.push(new THREE.MeshStandardMaterial({ map: makePoolBallTexture(pm), roughness: 0.16, metalness: 0.0, envMapIntensity: 1.0 }));
  }
  function rebuildPoolTextures() {
    for (var i = 0; i <= 15; i++) { poolMats[i].map = makePoolBallTexture(i); poolMats[i].needsUpdate = true; }
  }
  var blobMat = new THREE.MeshBasicMaterial({ map: makeBlobTexture(), transparent: true, depthWrite: false, opacity: 0.85 });
  var blobGeo = new THREE.PlaneGeometry(T.R * 3.4, T.R * 3.4);
  var ballMap = new Map();
  var sinks = [];                 // 8볼 포켓 낙하 애니메이션 [{uid, t, dur, x0, z0, px, pz}]
  var _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
  var _qLift = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);

  function isEightCfg(c) { c = c || S.config; return !!(c && (c.mode === 'eight' || (c.mode === 'practice' && c.practiceType === 'eight'))); }
  function isEightSim() {
    var sim = S.sim; if (!sim) return false;
    return sim.mode === 'eight' || (sim.mode === 'practice' && sim.practiceType === 'eight');
  }
  function setTableStyle(eight) {
    caromGroup.visible = !eight;
    poolGroup.visible = !!eight;
  }
  function rebuildBalls() {
    while (ballGroup.children.length) ballGroup.remove(ballGroup.children[0]);
    ballMap.clear();
    sinks = [];
    var balls = S.sim ? S.sim.balls : [];
    var eight = isEightSim();
    setTableStyle(eight);
    for (var i = 0; i < balls.length; i++) {
      var b = balls[i];
      var mat = eight ? poolMats[b.num || 0] : (ballMats[b.color] || ballMats.white);
      var mesh = new THREE.Mesh(ballGeo, mat);
      mesh.castShadow = true;
      mesh.position.set(b.x, T.R, b.z);
      // 초기 텀블링 각도 (다 다르게 — 8볼은 숫자 배지가 보이도록 적도 중심으로 살짝)
      if (eight) mesh.quaternion.setFromEuler(new THREE.Euler(0.18 * ((i % 5) + 1), 0.7 * i + (b.num || 0) * 0.61, 0.12 * i));
      else mesh.quaternion.setFromEuler(new THREE.Euler(0.31 * (i + 1), 0.9 * i, 0.2 * i));
      var blob = new THREE.Mesh(blobGeo, blobMat);
      blob.quaternion.copy(_qLift);
      blob.position.set(b.x, 0.0016, b.z);
      blob.renderOrder = 1;
      ballGroup.add(mesh); ballGroup.add(blob);
      var hid = !!b.pocketed;
      mesh.visible = !hid; blob.visible = !hid;
      ballMap.set(b.uid, { mesh: mesh, blob: blob, hidden: hid });
    }
  }

  /* 8볼: 공이 포켓에 들어갈 때의 낙하 애니메이션 시작(포켓 중심으로 빨려 들어가며 아래로 사라짐) */
  function startSink(evt) {
    if (!S.sim) return;
    var b = S.sim.ballById(evt.ball);
    if (!b) return;
    var rec = ballMap.get(b.uid); if (!rec) return;
    sinks = sinks.filter(function (s) { return s.uid !== b.uid; });
    sinks.push({ uid: b.uid, t: 0, dur: S.reducedMotion ? 0.01 : 0.34, x0: evt.x, z0: evt.z, px: evt.px, pz: evt.pz });
  }

  /* ── 큐대 (스킨 3종: 클래식 메이플 / 다크 에보니 / 골드 토너먼트) ── */
  function makeCueShaftTex(skin) {
    var sk = CUE_SKINS[skin] || CUE_SKINS.maple;
    var cq = canvasTex(256, 64);
    (function (x) {
      var g = x.createLinearGradient(0, 0, 0, 64);
      g.addColorStop(0, sk.shaft[0]); g.addColorStop(0.5, sk.shaft[1]); g.addColorStop(1, sk.shaft[2]);
      x.fillStyle = g; x.fillRect(0, 0, 256, 64);
      for (var i = 0; i < 60; i++) {
        x.globalAlpha = 0.05 + Math.random() * 0.1;
        x.fillStyle = Math.random() < 0.5 ? sk.grain[0] : sk.grain[1];
        x.fillRect(Math.random() * 256, Math.random() * 64, 60 + Math.random() * 140, 1 + Math.random() * 2);
      }
      if (skin === 'gold') { // 토너먼트 골드: 샤프트 이음새에 엷은 골드 밴드
        x.globalAlpha = 0.35; x.fillStyle = '#FFF3C4';
        for (var b = 0; b < 3; b++) x.fillRect(0, 18 + b * 12, 256, 2);
      }
      x.globalAlpha = 1;
    })(cq.x);
    cq.t.needsUpdate = true;
    return cq.t;
  }
  function makeCueButtTex(skin) {
    var sk = CUE_SKINS[skin] || CUE_SKINS.maple;
    var cb = canvasTex(256, 64);
    (function (x) {
      x.fillStyle = sk.butt; x.fillRect(0, 0, 256, 64);
      for (var i = 0; i < 40; i++) {
        x.globalAlpha = 0.10 + Math.random() * 0.12;
        x.fillStyle = Math.random() < 0.5 ? sk.bgrain[0] : sk.bgrain[1];
        x.fillRect(Math.random() * 256, Math.random() * 64, 50 + Math.random() * 150, 1 + Math.random() * 2);
      }
      x.globalAlpha = 1;
    })(cb.x);
    cb.t.needsUpdate = true;
    return cb.t;
  }

  var cueGroup = new THREE.Group();
  var cueMats = null;
  (function buildCue() {
    cueTexShaft = makeCueShaftTex(S.cueSkin);
    cueTexButt = makeCueButtTex(S.cueSkin);

    var shaftMat = new THREE.MeshStandardMaterial({ map: cueTexShaft, roughness: 0.36, metalness: 0.05, envMapIntensity: 0.7 });
    var buttMat = new THREE.MeshStandardMaterial({ map: cueTexButt, roughness: 0.32, metalness: 0.15, envMapIntensity: 0.9 });
    cueShaftMat = shaftMat; cueButtMat = buttMat;
    var ferruleMat = new THREE.MeshStandardMaterial({ color: 0xF1EDE2, roughness: 0.3, metalness: 0.0 });
    var tipMat = new THREE.MeshStandardMaterial({ color: 0x2A5DA8, roughness: 0.7, metalness: 0.0, emissive: 0x000000, emissiveIntensity: 0 });
    var ringMat = new THREE.MeshStandardMaterial({ color: (CUE_SKINS[S.cueSkin] || CUE_SKINS.maple).ring, roughness: 0.34, metalness: 0.9, envMapIntensity: 1.0 });
    var capMat = new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.6 });
    cueMats = { shaft: shaftMat, butt: buttMat, ferrule: ferruleMat, tip: tipMat, ring: ringMat, cap: capMat };

    function seg(rTop, rBot, len, zEnd, mat) {
      // zEnd = 끝(팁 쪽) z 좌표. len 만큼 -Z 방향으로 뻗는다.
      var g = new THREE.CylinderGeometry(rTop, rBot, len, 18);
      g.rotateX(Math.PI / 2);      // +Y(작은 반지름) → +Z
      g.translate(0, 0, zEnd - len / 2);
      var m = new THREE.Mesh(g, mat); m.castShadow = true; cueGroup.add(m); return m;
    }
    seg(0.0061, 0.0062, 0.006, 0.006, tipMat);              // 팁 z [0, 0.006]
    seg(0.0063, 0.0064, 0.018, 0.0, ferruleMat);            // 훼룰 z [-0.018, 0]
    seg(0.0064, 0.0100, 0.92, -0.018, shaftMat);            // 샤프트 z [-0.938, -0.018]
    seg(0.0103, 0.0105, 0.014, -0.938, ringMat);            // 조인트 황동
    seg(0.0102, 0.0140, 0.50, -0.952, buttMat);             // 버트 z [-1.452, -0.952]
    seg(0.0128, 0.0128, 0.006, -1.16, ringMat);             // 버트 인레이
    seg(0.0134, 0.0134, 0.006, -1.36, ringMat);
    seg(0.0141, 0.0141, 0.012, -1.452, capMat);             // 버트 캡
  })();
  cueGroup.visible = false;
  scene.add(cueGroup);

  function applyCueSkin(key) {
    if (!CUE_SKINS[key]) key = 'maple';
    S.cueSkin = key;
    var sk = CUE_SKINS[key];
    if (!cueMats) return;
    cueTexShaft = makeCueShaftTex(key); cueTexButt = makeCueButtTex(key);
    cueShaftMat.map = cueTexShaft; cueShaftMat.needsUpdate = true;
    cueButtMat.map = cueTexButt; cueButtMat.needsUpdate = true;
    cueMats.ring.color.setHex(sk.ring); cueMats.ring.needsUpdate = true;
    cueMats.tip.color.setHex(sk.tip); cueMats.tip.needsUpdate = true;
    try { localStorage.setItem('billiards3d.cueSkin', key); } catch (e) {}
    ['menuCue', 'setCue', 'roomCue'].forEach(function (id) { if (el[id]) setOpt(id, key); });
    if (S.config) S.config.cueSkin = key;
  }

  /* ── 가이드선 ── */
  var guideGroup = new THREE.Group(); scene.add(guideGroup);
  function makeStrip(color, opacity) {
    var g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2);
    var m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: opacity, depthWrite: false }));
    m.renderOrder = 3; m.visible = false; guideGroup.add(m); return m;
  }
  var segStrip0 = makeStrip(0xF8FAFC, 0.86);
  var segStrip1 = makeStrip(0xF8FAFC, 0.54);
  var segStrip2 = makeStrip(0xF8FAFC, 0.30);
  var objStrip = makeStrip(0xFBBF24, 0.95);
  var cueStrip = makeStrip(0xF8FAFC, 0.50);
  var ghostRing = new THREE.Mesh(
    new THREE.RingGeometry(T.R - 0.0055, T.R + 0.0015, 56),
    new THREE.MeshBasicMaterial({ color: 0xFFFFFF, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false })
  );
  ghostRing.rotation.x = -Math.PI / 2; ghostRing.renderOrder = 4; ghostRing.visible = false;
  guideGroup.add(ghostRing);
  var ghostDot = new THREE.Mesh(
    new THREE.CircleGeometry(0.0085, 20),
    new THREE.MeshBasicMaterial({ color: 0xFBBF24, transparent: true, opacity: 0.95, depthWrite: false })
  );
  ghostDot.rotation.x = -Math.PI / 2; ghostDot.renderOrder = 5; ghostDot.visible = false;
  guideGroup.add(ghostDot);
  // 1차 쿠션 반사 지점 마커 (공을 맞히지 않을 때 첫 쿠션에 찍힌다)
  var bounceMark = new THREE.Mesh(
    new THREE.RingGeometry(0.020, 0.028, 32),
    new THREE.MeshBasicMaterial({ color: 0xFBBF24, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })
  );
  bounceMark.rotation.x = -Math.PI / 2; bounceMark.renderOrder = 4; bounceMark.visible = false;
  guideGroup.add(bounceMark);

  function setStrip(mesh, x1, z1, x2, z2, w) {
    var dx = x2 - x1, dz = z2 - z1, len = Math.sqrt(dx * dx + dz * dz);
    if (len < 0.008) { mesh.visible = false; return; }
    mesh.visible = true;
    mesh.position.set((x1 + x2) / 2, 0.004, (z1 + z2) / 2);
    mesh.rotation.set(0, -Math.atan2(dz, dx), 0);
    mesh.scale.set(len, 1, w);
  }
  var stripLine = 0.0085;

  function updateGuide() {
    var sim = S.sim;
    var show = !!(sim && sim.state === 'aim' && S.screen === 'game' && S.guide && !S.curSheet && !S.striking);
    guideGroup.visible = show;
    if (!show) return;
    var pr = sim.predict(S.aim.view, { top: S.aim.top, side: S.aim.side, power: S.aim.power || 0.5 });
    var lvl = S.guideLevel || 'standard';
    if (S.camMode === 'top' && lvl === 'full') lvl = 'standard'; // 탑 뷰 복잡함 감소: 최대 표준
    var maxSeg = lvl === 'simple' ? 1 : (lvl === 'standard' ? 2 : 3);
    var strips = [segStrip0, segStrip1, segStrip2];
    for (var i = 0; i < strips.length; i++) {
      var s = i < maxSeg ? pr.segments[i] : null;
      if (s) setStrip(strips[i], s.x1, s.z1, s.x2, s.z2, stripLine); else strips[i].visible = false;
    }
    if (pr.ghost) {
      ghostRing.visible = true; ghostDot.visible = true;
      ghostRing.position.set(pr.ghost.x, 0.0045, pr.ghost.z);
      ghostDot.position.set(pr.ghost.x, 0.005, pr.ghost.z);
    } else { ghostRing.visible = false; ghostDot.visible = false; }
    // 1차 쿠션 반사 마커 (간단 단계에서는 숨김)
    if (!pr.ghost && pr.segments.length && lvl !== 'simple') {
      var s0 = pr.segments[0];
      bounceMark.visible = true;
      bounceMark.position.set(s0.x2, 0.0048, s0.z2);
    } else bounceMark.visible = false;
    // 당기는 동안 고스트 링을 은은하게 펄스(차징)
    if (S.pullDrag && S.aim.power > 0.02) {
      var tp = performance.now() * 0.001;
      ghostRing.scale.setScalar(0.92 + 0.16 * S.aim.power + 0.05 * Math.sin(tp * 18) * S.aim.power);
    } else ghostRing.scale.setScalar(1);
    if (pr.obj) {
      var oe = clampToTable(pr.obj.x1, pr.obj.z1, pr.obj.x2, pr.obj.z2);
      setStrip(objStrip, pr.obj.x1, pr.obj.z1, oe[0], oe[1], 0.011);
    } else objStrip.visible = false;
    if (pr.cueAfter && lvl !== 'simple') {
      var ce = clampToTable(pr.cueAfter.x1, pr.cueAfter.z1, pr.cueAfter.x2, pr.cueAfter.z2);
      setStrip(cueStrip, pr.cueAfter.x1, pr.cueAfter.z1, ce[0], ce[1], 0.008);
    } else cueStrip.visible = false;
  }
  function clampToTable(x1, z1, x2, z2) {
    var lx = T.halfX - T.R, lz = T.halfZ - T.R;
    var dx = x2 - x1, dz = z2 - z1, t = 1;
    if (dx > 1e-9) t = Math.min(t, (lx - x1) / dx); else if (dx < -1e-9) t = Math.min(t, (-lx - x1) / dx);
    if (dz > 1e-9) t = Math.min(t, (lz - z1) / dz); else if (dz < -1e-9) t = Math.min(t, (-lz - z1) / dz);
    t = clamp(t, 0, 1);
    return [x1 + dx * t, z1 + dz * t];
  }

  /* ── 직전 샷 궤적 잔상 (수구 경로 리본) ── */
  var _trailPos = new Float32Array(TRAIL_MAX * 2 * 3);
  var _trailIdx = new Uint16Array((TRAIL_MAX - 1) * 6);
  (function () {
    for (var ti = 0; ti < TRAIL_MAX - 1; ti++) {
      var a = ti * 2;
      _trailIdx[ti * 6] = a; _trailIdx[ti * 6 + 1] = a + 1; _trailIdx[ti * 6 + 2] = a + 2;
      _trailIdx[ti * 6 + 3] = a + 1; _trailIdx[ti * 6 + 4] = a + 3; _trailIdx[ti * 6 + 5] = a + 2;
    }
  })();
  var _trailGeo = new THREE.BufferGeometry();
  _trailGeo.setAttribute('position', new THREE.BufferAttribute(_trailPos, 3));
  _trailGeo.setIndex(new THREE.BufferAttribute(_trailIdx, 1));
  _trailGeo.setDrawRange(0, 0);
  var trailMesh = new THREE.Mesh(_trailGeo, new THREE.MeshBasicMaterial({ color: 0xFBBF24, transparent: true, opacity: 0.44, depthWrite: false, side: THREE.DoubleSide }));
  trailMesh.frustumCulled = false; trailMesh.renderOrder = 2; trailMesh.visible = false;
  scene.add(trailMesh);

  function clearTrail() { S.trail.length = 0; _trailGeo.setDrawRange(0, 0); trailMesh.visible = false; }
  function sampleTrail() {
    var sim = S.sim;
    if (!sim || sim.state !== 'rolling' || !sim.track || !sim.shotCue) return;
    var cb = sim.shotCue;
    var tr = S.trail, last = tr[tr.length - 1];
    if (last && Math.hypot(cb.x - last.x, cb.z - last.z) < 0.03) return;
    if (tr.length >= TRAIL_MAX) return;
    tr.push({ x: cb.x, z: cb.z });
  }
  function renderTrail() {
    var on = S.trailOn && S.trail.length > 1;
    trailMesh.visible = on;
    if (!on) return;
    var tr = S.trail, n = Math.min(tr.length, TRAIL_MAX);
    var hw = 0.0055, y = 0.0050;
    for (var i = 0; i < n; i++) {
      var p = tr[i], p0 = tr[Math.max(0, i - 1)], p1 = tr[Math.min(n - 1, i + 1)];
      var dx = p1.x - p0.x, dz = p1.z - p0.z, l = Math.hypot(dx, dz) || 1;
      var nx = -dz / l * hw, nz = dx / l * hw;
      _trailPos[i * 6] = p.x + nx; _trailPos[i * 6 + 1] = y; _trailPos[i * 6 + 2] = p.z + nz;
      _trailPos[i * 6 + 3] = p.x - nx; _trailPos[i * 6 + 4] = y; _trailPos[i * 6 + 5] = p.z - nz;
    }
    _trailGeo.attributes.position.needsUpdate = true;
    _trailGeo.setDrawRange(0, (n - 1) * 6);
    _trailGeo.computeBoundingSphere();
  }

  /* ── 임팩트 펄스 (큐→수구 접촉 순간) ── */
  var pulseMesh = new THREE.Mesh(
    new THREE.RingGeometry(T.R * 0.86, T.R * 1.12, 44),
    new THREE.MeshBasicMaterial({ color: 0xFFF3C4, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })
  );
  pulseMesh.rotation.x = -Math.PI / 2; pulseMesh.renderOrder = 6; pulseMesh.visible = false;
  scene.add(pulseMesh);

  /* v1.3: 3D 수구 위 미세 당점 점(뒤에서 보이는 후면에 붉은 점) */
  var spinMark = new THREE.Mesh(
    new THREE.CircleGeometry(0.0085, 20),
    new THREE.MeshBasicMaterial({ color: 0xEF4444, transparent: true, opacity: 0.95, depthWrite: false })
  );
  spinMark.renderOrder = 7; spinMark.visible = false;
  scene.add(spinMark);
  var fxGeo = new THREE.CircleGeometry(1, 8), fxPool = [], fxNext = 0, shake = 0;
  for (var fi = 0; fi < 90; fi++) {
    var fm = new THREE.Mesh(fxGeo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    fm.rotation.x = -Math.PI / 2; fm.visible = false; scene.add(fm);
    fxPool.push({ m: fm, t: 0, dur: 0 });
  }
  function fxDot(x, z, color, size, dur, vx, vz, alpha) {
    var f = fxPool[fxNext = (fxNext + 1) % fxPool.length];
    f.t = 0; f.dur = dur; f.vx = vx; f.vz = vz; f.size = size; f.a = alpha;
    f.m.material.color.setHex(color); f.m.position.set(x, vx || vz ? T.R : 0.004, z); f.m.visible = true;
  }
  function sparks(x, z, n, color, speed) {
    if (S.reducedMotion) return;
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, v = speed * (0.4 + Math.random() * 0.8);
      fxDot(x, z, color, 0.008 + Math.random() * 0.006, 0.18 + Math.random() * 0.2, Math.cos(a) * v, Math.sin(a) * v, 1);
    }
  }
  function kick(a) { if (!S.reducedMotion) shake = Math.max(shake, a); }
  function updateFx(dt) {
    shake *= Math.exp(-dt * 16);
    if (S.sim && S.sim.state === 'rolling' && !S.curSheet && !S.reducedMotion) {
      S.sim.balls.forEach(function (b) {   // 빠른 공의 잔상
        if (!b.pocketed && b.vx * b.vx + b.vz * b.vz > 2.6) fxDot(b.x, b.z, 0x8fc4ff, T.R * 0.75, 0.16, 0, 0, 0.16);
      });
    }
    fxPool.forEach(function (f) {
      if (!f.m.visible) return;
      f.t += dt;
      var k = 1 - f.t / f.dur;
      if (k <= 0) { f.m.visible = false; return; }
      f.m.position.x += f.vx * dt; f.m.position.z += f.vz * dt;
      f.m.scale.setScalar(f.size * (0.4 + 0.6 * k));
      f.m.material.opacity = f.a * k;
    });
  }

  function triggerPulse(x, z) {
    S.pulse = { t: 0, dur: 0.30 };
    pulseMesh.position.set(x, 0.0055, z);
    pulseMesh.visible = true;
    pulseMesh.scale.setScalar(1);
    pulseMesh.material.opacity = 0.95;
  }
  function updatePulse(dt) {
    if (!S.pulse) { if (pulseMesh.visible) pulseMesh.visible = false; return; }
    S.pulse.t += dt;
    var p = Math.min(S.pulse.t / S.pulse.dur, 1);
    var e = 1 - Math.pow(1 - p, 2);
    pulseMesh.scale.setScalar(1 + 2.8 * e);
    pulseMesh.material.opacity = 0.95 * (1 - e);
    if (p >= 1) { S.pulse = null; pulseMesh.visible = false; }
  }

  /* ═══════════════════════════ 카메라 ═══════════════════════════ */
  var camCur = { pos: new THREE.Vector3(0, 1.7, 3.9), tgt: new THREE.Vector3(0, 0.05, 0), up: new THREE.Vector3(0, 1, 0), fov: 42 };
  var camDes = { pos: new THREE.Vector3(), tgt: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), fov: 42 };
  var stageW = 1, stageH = 1;
  var _tmpA = new THREE.Vector3(), _tmpB = new THREE.Vector3();

  function computeDesiredCamera(dt) {
    var aspect = stageW / Math.max(stageH, 1);
    var idle = (S.screen !== 'game') || !el.ovResult.hidden;
    if (idle) {
      // 타이틀/결과: 천천히 도는 라운지 카메라
      if (!S.reducedMotion) S.idleT += dt;
      var portrait = aspect < 0.95;
      var baseAz = portrait ? 0.42 : -0.82;
      var az = baseAz + Math.sin(S.idleT * 0.21) * 0.34;
      var rad = portrait ? 4.95 : 3.55;
      var h = portrait ? 1.86 : 1.5;
      camDes.pos.set(Math.cos(az) * rad, h, Math.sin(az) * rad);
      camDes.tgt.set(0, 0.02, 0);
      camDes.up.set(0, 1, 0);
      camDes.fov = portrait ? 46 : 40;
      return;
    }
    var sim = S.sim;
    var cue = sim ? sim.cueBall() : { x: 0, z: 0 };
    if (S.camMode === 'aim') {
      var dir = _tmpA.set(Math.cos(S.aim.view), 0, Math.sin(S.aim.view));
      var right = _tmpB.set(-dir.z, 0, dir.x);
      // 당기기(또는 파워 바 드래그·타격 순간)에는 카메라가 큐와 함께 뒤로 물러나
      // 당겨진 3D 큐대가 화면 밖으로 나가지 않고 그대로 보인다.
      var back = (S.pullDrag || S.powerDrag || S.striking) ? (S.aim.power || 0) * 0.42 : 0;
      if (aspect > 1.35) {
        // 가로: 뒤로 물러서고 높게 · 화각 넓게 — 테이블과 당겨진 큐대가 함께 넉넉히 들어온다
        camDes.pos.set(cue.x - dir.x * (0.84 + back) + right.x * 0.16, T.R + 0.34 + back * 0.18, cue.z - dir.z * (0.84 + back) + right.z * 0.16);
        camDes.tgt.set(cue.x + dir.x * 0.80, 0.012, cue.z + dir.z * 0.80);
        camDes.fov = 54;
      } else {
        camDes.pos.set(
          cue.x - dir.x * (0.76 + back) + right.x * 0.10,
          T.R + 0.30 + back * 0.2,
          cue.z - dir.z * (0.76 + back) + right.z * 0.10
        );
        camDes.tgt.set(cue.x + dir.x * 0.95, 0.012, cue.z + dir.z * 0.95);
        camDes.fov = aspect < 0.95 ? 48 : 42;
      }
      camDes.up.set(0, 1, 0);
    } else if (S.camMode === 'top') {
      // v1.4: 수직 탑뷰가 기본 시점. 테이블 외곽(레일 포함)이 화면을 꽉 채우고,
      // 가로는 위아래, 세로는 상단 칩·하단 미세 버튼 자리만 살짝 남긴다.
      var fovTop = 38;
      var tanH = Math.tan(THREE.Math.degToRad(fovTop) / 2);
      var landTop = stageW >= stageH;
      var padX = 8;
      var padY = landTop ? clamp(stageH * 0.018, 4, 10) : clamp(stageH * 0.072, 36, 60);
      var availW = Math.max(40, stageW - padX * 2), availH = Math.max(40, stageH - padY * 2);
      var visH;
      if (landTop) {
        // 화면 세로 = z(짧은 축), 가로 = x(긴 축)
        visH = Math.max((T.outerZ * 2) * stageH / availH, (T.outerX * 2) * stageH / availW);
        camDes.up.set(0, 0, -1);
      } else {
        // 화면 세로 = x(긴 축), 가로 = z(짧은 축)
        visH = Math.max((T.outerX * 2) * stageH / availH, (T.outerZ * 2) * stageH / availW);
        camDes.up.set(1, 0, 0);
      }
      camDes.pos.set(0, visH / (2 * tanH), 0);
      camDes.tgt.set(0, 0, 0);
      camDes.fov = fovTop;
    } else { // free
      var o = S.orbit;
      var od = o.dist * (aspect < 0.95 ? 1.3 : 1);
      camDes.pos.set(Math.sin(o.pol) * Math.sin(o.az) * od, Math.cos(o.pol) * od + 0.1, Math.sin(o.pol) * Math.cos(o.az) * od);
      camDes.tgt.set(0, 0.04, 0);
      camDes.up.set(0, 1, 0);
      camDes.fov = 42;
    }
  }

  function updateCamera(dt) {
    computeDesiredCamera(dt);
    var k = 1 - Math.exp(-dt * 9);
    camCur.pos.lerp(camDes.pos, k);
    camCur.tgt.lerp(camDes.tgt, k);
    camCur.up.lerp(camDes.up, k);
    if (camCur.up.lengthSq() < 1e-6) camCur.up.set(0, 1, 0);
    camCur.up.normalize();
    camCur.fov += (camDes.fov - camCur.fov) * k;
    camera.position.copy(camCur.pos);
    camera.up.copy(camCur.up);
    camera.lookAt(camCur.tgt);
    if (shake > 0.0004) { camera.position.x += (Math.random() - 0.5) * shake; camera.position.z += (Math.random() - 0.5) * shake; }
    if (Math.abs(camera.fov - camCur.fov) > 0.01) { camera.fov = camCur.fov; camera.updateProjectionMatrix(); }
    lampGroup.visible = S.camMode !== 'top' || S.screen !== 'game' || !el.ovResult.hidden;
  }

  /* ── WebGL 컨텍스트 손실 복구: 캔버스 텍스처·환경맵 재업로드 ── */
  var ctxLost = false, ctxRestores = 0, ctxTrace = [];
  el.canvas.addEventListener('webglcontextlost', function (e) {
    e.preventDefault();
    ctxLost = true;
  });
  el.canvas.addEventListener('webglcontextrestored', function () {
    ctxLost = false; ctxRestores++;
    ctxTrace.push('restore#start');
    try {
      // r128 은 복구 후 옛 WebGL 핸들을 재사용하므로, 캔버스 텍스처를 전부 새 인스턴스로 다시 만든다
      ballMats.white.map = makeBallTexture('white');
      ballMats.yellow.map = makeBallTexture('yellow');
      ballMats.red.map = makeBallTexture('red');
      ballMats.white.needsUpdate = true; ballMats.yellow.needsUpdate = true; ballMats.red.needsUpdate = true;
      rebuildPoolTextures();
      blobMat.map = makeBlobTexture(); blobMat.needsUpdate = true;
      railMat.map = makeWoodTexture('#3A2211', '#7C4F2C', '#1C0E07', 13); railMat.needsUpdate = true;
      apronMat.map = makeWoodTexture('#2A190E', '#4E3018', '#120A05', 29); apronMat.needsUpdate = true;
      vigTex = makeVignetteTexture(); if (vigMat) { vigMat.map = vigTex; vigMat.needsUpdate = true; }
      cueTexShaft = makeCueShaftTex(S.cueSkin); cueTexButt = makeCueButtTex(S.cueSkin);
      if (cueShaftMat) { cueShaftMat.map = cueTexShaft; cueShaftMat.needsUpdate = true; }
      if (cueButtMat) { cueButtMat.map = cueTexButt; cueButtMat.needsUpdate = true; }
      setCloth(S.clothKey); clothMat.needsUpdate = true; cushionMat.needsUpdate = true;
      ctxTrace.push('tex-rebuilt');
      scene.environment = buildEnvironment();
      ctxTrace.push('env:' + (scene.environment ? 'ok' : 'null'));
      scene.traverse(function (o) {
        if (!o.material) return;
        var ms = Array.isArray(o.material) ? o.material : [o.material];
        for (var j = 0; j < ms.length; j++) ms[j].needsUpdate = true;
      });
      ctxTrace.push('mats');
      if (renderer && renderer.shadowMap) renderer.shadowMap.needsUpdate = true;
      ctxTrace.push('done');
    } catch (err) { ctxTrace.push('err:' + (err && err.message)); }
    if (ctxTrace.length > 30) ctxTrace = ctxTrace.slice(-30);
  });

  /* ═══════════════════════════ 리사이즈 (세로↔가로 실시간 회전) ═══════════════════════════ */
  var _resizeRaf = 0;
  function resize() {
    var w = el.stage.clientWidth, h = el.stage.clientHeight;
    if (w < 2 || h < 2) return;
    if (w === stageW && h === stageH && renderer.getSize(new THREE.Vector2()).x === w) { /* noop */ }
    stageW = w; stageH = h;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (S.screen === 'game') syncFloatUI();
  }
  function queueResize() {
    if (_resizeRaf) return;
    _resizeRaf = requestAnimationFrame(function () { _resizeRaf = 0; resize(); });
  }
  if (window.ResizeObserver) new ResizeObserver(queueResize).observe(el.stage);
  window.addEventListener('resize', queueResize);
  window.addEventListener('orientationchange', function () {
    // iOS Safari는 회전 직후 한 번에 사이즈가 다 안 바뀐다 — 여러 번 확인
    queueResize(); setTimeout(resize, 80); setTimeout(resize, 220); setTimeout(resize, 480);
  });
  if (window.visualViewport) {
    try { window.visualViewport.addEventListener('resize', queueResize); } catch (e) {}
  }

  /* ═══════════════════════════ 토스트·HUD ═══════════════════════════ */
  var toastTimer = 0;
  function toast(msg, kind, ms) {
    el.toast.textContent = msg;
    el.toast.className = 'show ' + (kind || 'info');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.toast.className = ''; }, ms || 1900);
  }

  function popScore(turn, text, kind) {
    var card = turn === 0 ? el.p1card : el.p2card;
    var sp = document.createElement('span');
    sp.className = 'scorePop' + (kind === 'red' ? ' red' : '');
    sp.textContent = text;
    card.appendChild(sp);
    setTimeout(function () { if (sp.parentNode) sp.parentNode.removeChild(sp); }, 1000);
  }

  function updateHudStatic() {
    var c = S.config, sim = S.sim;
    if (!c || !sim) return;
    var eight = isEightCfg(c);
    document.body.classList.toggle('eight', eight);
    if (el.p1dot) { el.p1dot.className = 'bdot bdot-white'; el.p1dot.style.background = ''; }
    if (el.p2dot) { el.p2dot.className = 'bdot bdot-yellow'; el.p2dot.style.background = ''; }
    if (!eight) {
      // 8볼 HUD 흔적 정리(카롬으로 돌아왔을 때 p2sub·미니 도트·골드 라벨 초기화)
      el.p2sub.textContent = '노란공';
      el.p1sub.classList.remove('gold'); el.p2sub.classList.remove('gold');
      el.p1balls.hidden = true; el.p2balls.hidden = true;
      el.p1balls.innerHTML = ''; el.p2balls.innerHTML = '';
    }
    if (c.mode === 'practice') {
      el.p1name.textContent = '연습';
      el.p1sub.textContent = eight ? '8볼 · 넣은 공' : '흰공 · 성공';
      el.modeTag.textContent = (c.practiceType === 'three' ? '3구' : c.practiceType === 'four' ? '4구' : '8볼') + ' 연습';
      el.cushionPill.hidden = c.practiceType !== 'three';
    } else if (c.mode === 'eight') {
      el.p1name.textContent = c.names[0];
      el.p2name.textContent = c.names[1];
      el.modeTag.textContent = '8볼';
      el.cushionPill.hidden = true;
    } else {
      el.p1name.textContent = c.names[0];
      el.p2name.textContent = c.names[1];
      el.p1sub.textContent = '흰공';
      el.modeTag.textContent = (c.mode === 'four' ? '4구' : '3구') + ' · ' + c.target + '점';
      el.cushionPill.hidden = c.mode !== 'three';
    }
    updateHudScores();
  }

  function ballDotsHtml(sim, group) {
    var nums = GROUP_NUMS[group]; if (!nums || !sim) return '';
    var h = '';
    for (var i = 0; i < nums.length; i++) {
      var n = nums[i], b = sim.ballById('b' + n);
      var done = !!(b && b.pocketed);
      h += '<span class="pdot ' + group + (done ? ' done' : '') + '" style="--pc:' + POOL_COLOR[n] + '">' + n + '</span>';
    }
    return h;
  }
  /* 8볼 HUD 선수 아이콘(#p1dot/#p2dot): 오픈이면 흰/노란 구분, 그룹 배정 후엔 각자 그룹 스와치 */
  function applyEightPlayerDots(sim) {
    var gs = sim.groups || [null, null];
    var dots = [[el.p1dot, 0], [el.p2dot, 1]];
    for (var k = 0; k < dots.length; k++) {
      var d = dots[k][0], p = dots[k][1];
      if (!d) continue;
      var g = gs[p];
      if (g === 'solid') { d.className = 'bdot'; d.style.background = 'radial-gradient(circle at 35% 30%, #FFE9A0 0%, #F2C41E 48%, #B9870D 100%)'; }
      else if (g === 'stripe') { d.className = 'bdot'; d.style.background = 'linear-gradient(180deg, #1E4FC2 0 30%, #F4F0E5 30% 70%, #1E4FC2 70% 100%)'; }
      else { d.className = 'bdot ' + (p === 0 ? 'bdot-white' : 'bdot-yellow'); d.style.background = ''; }
    }
  }
  function updateEightHud() {
    var sim = S.sim, c = S.config;
    if (!sim || !c) return;
    applyEightPlayerDots(sim);
    if (c.mode === 'practice') {
      el.p1balls.hidden = true; el.p2balls.hidden = true;
      el.p1sub.classList.remove('gold'); el.p2sub.classList.remove('gold');
      return;
    }
    [0, 1].forEach(function (p) {
      var subEl = p === 0 ? el.p1sub : el.p2sub, ballsEl = p === 0 ? el.p1balls : el.p2balls;
      if (sim.isOpen) {
        subEl.textContent = '오픈 테이블'; subEl.classList.remove('gold');
        ballsEl.hidden = true; ballsEl.innerHTML = '';
        return;
      }
      var g = sim.groups[p];
      var rem = g ? sim.remaining(g) : 7;
      ballsEl.hidden = false;
      ballsEl.innerHTML = ballDotsHtml(sim, g);
      if (rem === 0) { subEl.textContent = '8번 공략!'; subEl.classList.add('gold'); }
      else { subEl.textContent = groupName(g); subEl.classList.remove('gold'); }
    });
  }

  function updateHudScores() {
    var sim = S.sim, c = S.config;
    if (!sim || !c) return;
    var eight = isEightCfg(c);
    if (c.mode === 'practice') {
      el.p1score.textContent = String(sim.practiceHits);
      el.p2score.textContent = '';
    } else if (c.mode === 'eight') {
      el.p1score.textContent = ''; el.p2score.textContent = '';
    } else {
      el.p1score.textContent = String(sim.scores[0]);
      el.p2score.textContent = String(sim.scores[1]);
    }
    if (eight) updateEightHud();
    var active = c.mode === 'practice' ? 0 : sim.turn;
    el.p1card.classList.toggle('active', active === 0);
    el.p2card.classList.toggle('active', active === 1);
  }

  var lastPillText = '';
  function updateCushionPill() {
    var sim = S.sim;
    if (!sim) { el.cushionPill.hidden = true; return; }
    var type = sim.mode === 'practice' ? sim.practiceType : sim.mode;
    if (type !== 'three') { el.cushionPill.hidden = true; return; }
    el.cushionPill.hidden = false;
    var d;
    if (sim.state === 'rolling' && sim.track) d = sim.cushionDisplay();
    else if (S.finalCushion) d = { count: S.finalCushion.count, need: 3, met: S.finalCushion.met, frozen: true };
    else d = { count: 0, need: 3, met: false, frozen: false };
    var txt = d.met ? ('쿠션 ' + d.count + '/3!') : ('쿠션 ' + d.count + '/3');
    if (txt !== lastPillText) { el.cushionPill.textContent = txt; lastPillText = txt; }
    el.cushionPill.classList.toggle('met', d.met);
    el.cushionPill.classList.toggle('fail', !d.met && d.frozen);
    el.cushionPill.classList.toggle('mid', !d.met && !d.frozen && d.count > 0);
  }

  /* ═══════════════════════════ 파워·당점 UI ═══════════════════════════ */
  function syncPowerUI() {
    var pct = currentPowerPct();
    el.pbFill.style.height = pct + '%';
    el.pbPct.textContent = pct + '%';
    el.powerBar.setAttribute('aria-valuenow', String(pct));
    if (el.prFill) el.prFill.style.height = pct + '%';
    if (el.prPct) el.prPct.textContent = pct + '%';
    if (el.powerRail) el.powerRail.setAttribute('aria-valuenow', String(pct));
    if (S.striking) el.pbLabel.textContent = '치는 중…';
    else if (S.powerDrag || S.pullDrag) el.pbLabel.textContent = pct > 0 ? '놓으면 타격!' : '↓ 당겨서 치기';
    else el.pbLabel.textContent = '↓ 당겨서 치기';
    if (S.pullDrag) {
      el.pullPct.hidden = false;
      el.pullPct.textContent = pct + '%';
      el.pullPct.classList.toggle('low', pct < 15);
    } else {
      el.pullPct.hidden = true;
    }
  }

  function setPowerEnabled(on) {
    el.powerBar.classList.toggle('disabled', !on);
    if (el.powerRail) el.powerRail.classList.toggle('disabled', !on);
    if (!on) { el.pbLabel.textContent = S.coachStep >= 0 ? '조작 안내 중…' : '공이 멈추면…'; }
    else syncPowerUI();
  }

  function syncSpinUI() {
    var top = S.aim.top || 0, side = S.aim.side || 0;
    el.spinDot.style.left = (50 + side * 38) + '%';
    el.spinDot.style.top = (50 - top * 38) + '%';
    if (el.zoomDot) { el.zoomDot.style.left = (50 + side * 38) + '%'; el.zoomDot.style.top = (50 - top * 38) + '%'; }
    var parts = [];
    if (top > 0.12) parts.push('상단'); else if (top < -0.12) parts.push('하단');
    if (side > 0.12) parts.push('우'); else if (side < -0.12) parts.push('좌');
    el.spinLabel.textContent = parts.length ? parts.join('·') : '당점';
    el.spinPad.setAttribute('data-valuetop', String(Math.round(top * 100)));
    el.spinPad.setAttribute('aria-valuetext', parts.length ? parts.join(' ') + ' 당점' : '무회전 (중앙)');
    if (el.spinTopAria) { el.spinTopAria.value = String(Math.round(top * 100)); el.spinTopAria.setAttribute('aria-valuenow', String(Math.round(top * 100))); }
    if (el.spinSideAria) { el.spinSideAria.value = String(Math.round(side * 100)); el.spinSideAria.setAttribute('aria-valuenow', String(Math.round(side * 100))); }
    if (el.spinKeep) {
      el.spinKeep.setAttribute('aria-pressed', S.keepSpin ? 'true' : 'false');
      el.spinKeep.textContent = S.keepSpin ? '당점 유지 ON' : '당점 유지 OFF';
    }
  }

  function syncCamUI() {
    el.camLabel.textContent = CAM_LABEL[S.camMode];
    el.btnCam.classList.toggle('on', S.camMode !== 'top');
    document.body.classList.toggle('cam-top', S.camMode === 'top');
    syncFloatUI();
  }

  var _mqlLand = null;
  try { _mqlLand = window.matchMedia('(max-height:480px) and (orientation:landscape)'); } catch (e) {}
  function isLandscapeRail() {
    if (_mqlLand) return _mqlLand.matches;
    return window.innerHeight <= 480 && window.innerWidth > window.innerHeight;
  }

  /* ── 무대 위 떠 있는 버튼·칩 표시 상태 ── */
  function syncFloatUI() {
    var inGame = S.screen === 'game' && !!S.sim;
    var playing = inGame && !S.curSheet;
    var isPractice = inGame && !!S.config && S.config.mode === 'practice';
    var aiTurn = !!(S.config && S.config.ai && S.sim && S.config.mode !== 'practice' && S.sim.turn === 1 && !S.sim.winner);
    el.stageTop.hidden = !playing;
    el.pracTools.hidden = !(playing && isPractice);
    el.fineAim.hidden = !playing || aiTurn;
    var fb = !!S.freeBall && playing && !aiTurn;
    el.btnFree.hidden = !fb;
    if (fb) {
      el.btnFree.classList.toggle('on', !!S.freeBall.moving);
      el.freeLabel.textContent = S.freeBall.moving ? '배치 완료' : '프리볼 옮기기';
    }
    el.btnPull.hidden = !(playing && !fb && !aiTurn);
    el.btnPull.classList.toggle('on', S.pullMode);
    el.btnPull.setAttribute('aria-pressed', S.pullMode ? 'true' : 'false');
    el.btnPull.setAttribute('aria-label', S.pullMode
      ? '당겨서 치기 모드 끄기 — 지금 켜짐. 위쪽 60% 좌우 드래그는 조준, 아래쪽 40% 아래로 당기면 타격'
      : '당겨서 치기 모드 켜기 — 화면 아래쪽을 아래로 당겼다 놓으면 쳐요');
    el.pullLabel.textContent = S.pullMode ? '당겨서 놓기' : '당겨서 치기';
    el.pipWrap.hidden = !(playing && S.pip && S.camMode !== 'top');
    el.btnUndo.disabled = !(isPractice && !!S.undoState && S.sim.state === 'aim' && !S.striking && !S.follow);
    if (!S.pullDrag) el.pullPct.hidden = true;
    if (el.powerRail) {
      el.powerRail.hidden = !(playing && isLandscapeRail());
      el.powerRail.classList.toggle('disabled', !canShoot());
    }
    if (el.spinZoom) el.spinZoom.hidden = !(S.spinZoom && playing);
    if (el.coach) el.coach.hidden = S.coachStep < 0;
  }
  function syncGuideUI() {
    el.btnGuide.classList.toggle('on', S.guide);
    el.btnGuide.classList.toggle('off', !S.guide);
    el.btnGuide.setAttribute('aria-pressed', S.guide ? 'true' : 'false');
  }
  function syncMuteUI() {
    var m = SFX.isMuted();
    el.btnMute.classList.toggle('on', !m);
    el.btnMute.classList.toggle('off', m);
    el.btnMute.setAttribute('aria-pressed', m ? 'true' : 'false');
    el.icoSoundOn.hidden = m;
    el.icoSoundOff.hidden = !m;
    el.muteLabel.textContent = m ? '음소거' : '소리';
  }

  /* ═══════════════════════════ 조준 감도 · 설정 ═══════════════════════════ */
  function radPerPx() { return AIM_BASE_DEG_PER_PX * S.sens * Math.PI / 180; }
  function syncPresetChips(id, v) {
    var cont = $(id); if (!cont) return;
    var bs = cont.querySelectorAll('.opt'), any = false;
    for (var i = 0; i < bs.length; i++) {
      var on = Math.abs(parseFloat(bs[i].dataset.val) - v) < 0.01;
      bs[i].classList.toggle('on', on); if (on) any = true;
    }
    if (!any) for (var j = 0; j < bs.length; j++) bs[j].classList.remove('on');
  }
  function syncSensUI() {
    var v = S.sens;
    el.sensChip.textContent = '감도 ' + v.toFixed(1) + '×';
    if (el.menuSens) el.menuSens.value = String(v);
    if (el.setSens) el.setSens.value = String(v);
    var txt = v.toFixed(1) + '× · ' + (AIM_BASE_DEG_PER_PX * v).toFixed(3) + '°/px';
    if (el.menuSensVal) el.menuSensVal.textContent = txt;
    if (el.setSensVal) el.setSensVal.textContent = txt;
    syncPresetChips('menuSensPreset', v);
    syncPresetChips('setSensPreset', v);
  }
  function setSens(v) {
    v = clamp(Math.round(v * 10) / 10, SENS_MIN, SENS_MAX);
    S.sens = v;
    try { localStorage.setItem('billiards3d.sens', String(v)); } catch (e) {}
    syncSensUI();
  }
  function syncGuideLevelUI() {
    setOpt('menuGuideLevel', S.guideLevel); setOpt('setGuideLevel', S.guideLevel);
  }
  function setGuideLevel(v) {
    if (GUIDE_LEVELS.indexOf(v) === -1) return;
    S.guideLevel = v;
    try { localStorage.setItem('billiards3d.guideLevel', v); } catch (e) {}
    syncGuideLevelUI(); updateGuide();
  }
  function syncKeepSpinUI() {
    setOpt('menuKeepSpin', S.keepSpin ? 'on' : 'off'); setOpt('setKeepSpin', S.keepSpin ? 'on' : 'off');
    if (el.spinKeep) { el.spinKeep.setAttribute('aria-pressed', S.keepSpin ? 'true' : 'false'); el.spinKeep.textContent = S.keepSpin ? '당점 유지 ON' : '당점 유지 OFF'; }
  }
  function setKeepSpin(on) {
    S.keepSpin = !!on;
    try { localStorage.setItem('billiards3d.keepSpin', on ? '1' : '0'); } catch (e) {}
    syncKeepSpinUI();
  }
  function syncToggleUI() {
    setOpt('menuTrail', S.trailOn ? 'on' : 'off'); setOpt('setTrail', S.trailOn ? 'on' : 'off');
    setOpt('menuPip', S.pip ? 'on' : 'off'); setOpt('setPip', S.pip ? 'on' : 'off');
    ['menuCue', 'setCue', 'roomCue'].forEach(function (id) { setOpt(id, S.cueSkin); });
    syncGuideLevelUI(); syncKeepSpinUI();
  }
  function setTrailOn(on) {
    S.trailOn = !!on;
    try { localStorage.setItem('billiards3d.trail', on ? '1' : '0'); } catch (e) {}
    syncToggleUI(); renderTrail();
  }
  function setPipOn(on) {
    S.pip = !!on;
    try { localStorage.setItem('billiards3d.pip', on ? '1' : '0'); } catch (e) {}
    syncToggleUI(); syncFloatUI();
  }

  /* ═══════════════════════════ 경기 기록 (이닝 · 하이런 · AVG · 파울) ═══════════════════════════ */
  function newStats() {
    return { innings: [1, 0], run: [0, 0], highRun: [0, 0], fouls: [0, 0], shotsBy: [0, 0], log: [], shots: 0, runP: 0, bestRunP: 0 };
  }
  function escHtml(s) {
    return String(s).replace(/[&<>"]/g, function (ch) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]; });
  }
  function showStreak(n) {
    el.streakBadge.textContent = n + '연속!';
    el.streakBadge.classList.remove('pop');
    void el.streakBadge.offsetWidth;
    el.streakBadge.classList.add('pop');
  }
  function recordStats(res) {
    var st = S.stats, c = S.config;
    if (!st || !c) return;
    st.shots = res.shot;
    var who = res.turnBefore;
    if (c.mode !== 'practice' && st.shotsBy) st.shotsBy[who]++;
    if (res.type === 'eight') {
      if (c.mode === 'practice') {
        if (res.pots > 0) { st.runP++; if (st.runP > st.bestRunP) st.bestRunP = st.runP; if (st.runP >= 2) showStreak(st.runP); }
        else st.runP = 0;
        var pt = res.pots > 0 ? (res.pots + '구 포켓' + (res.eightPotted ? ' (8번)' : ''))
          : (res.scratch ? '스크래치 (수구 포켓)' : (!res.firstHit ? '공을 못 맞힘' : '포켓 없음'));
        st.log.push({ n: res.shot, turn: 0, kind: res.pots > 0 ? 'score' : (res.scratch ? 'foul' : 'miss'), text: pt });
      } else {
        var txt, kind8, tag;
        if (res.gameOver && res.reason === 'eight-win') {
          st.run[who]++; if (st.run[who] > st.highRun[who]) st.highRun[who] = st.run[who];
          txt = '8번 공 합법 포켓 — 승리!'; kind8 = 'score';
        } else if (res.gameOver) {
          st.run[who] = 0;
          txt = res.reason === 'eight-scratch' ? '8번 + 스크래치 — 패배' : '8번 조기 포켓 — 패배';
          kind8 = 'foul';
        } else if (res.foul) {
          st.run[who] = 0; st.fouls[who]++;
          txt = '파울 (' + foulLabel(res.foulReason) + ') · 프리볼 ' + c.names[res.nextTurn];
          kind8 = 'foul';
        } else if (res.assigned) {
          st.run[who]++; if (st.run[who] > st.highRun[who]) st.highRun[who] = st.run[who];
          txt = groupName(res.assigned.group) + ' 배정! ' + res.pots + '구 포켓';
          kind8 = 'score';
        } else if (res.scored) {
          st.run[who]++; if (st.run[who] > st.highRun[who]) st.highRun[who] = st.run[who];
          txt = res.pots + '구 포켓 — 한 번 더';
          kind8 = 'score';
        } else {
          st.run[who] = 0;
          if (res.isBreak) txt = res.pots > 0 ? ('브레이크 ' + res.pots + '구 포켓 — 오픈 유지') : '브레이크 — 오픈 테이블';
          else if (res.openAfter) txt = '두 그룹 포켓 — 오픈 유지';
          else txt = res.pots > 0 ? '상대 공 포켓 — 턴 넘김' : '노득점';
          kind8 = 'miss';
        }
        st.log.push({ n: res.shot, turn: who, kind: kind8, text: txt });
        if (res.nextTurn !== who && !res.gameOver) st.innings[res.nextTurn]++;
      }
      if (st.log.length > 40) st.log.splice(0, st.log.length - 40);
      updateStatsChip();
      syncFloatUI();
      return;
    }
    if (c.mode === 'practice') {
      if (res.scored) { st.runP++; if (st.runP > st.bestRunP) st.bestRunP = st.runP; if (st.runP >= 2) showStreak(st.runP); }
      else st.runP = 0;
      var ptxt = res.scored
        ? ((res.type === 'four' ? '양 빨간공' : '3쿠션') + ' 성공')
        : (res.foul ? '파울 (상대 수구 접촉)' : (res.reason === 'few-cushions' ? '쿠션 부족 (' + (res.cushionsAtSecond || 0) + '/3)' : (res.reason === 'opp-cue' ? '파울' : '실패')));
      st.log.push({ n: res.shot, turn: 0, kind: res.scored ? 'score' : (res.foul || res.reason === 'opp-cue' ? 'foul' : 'miss'), text: ptxt });
    } else {
      if (res.scored) {
        st.run[who]++;
        if (st.run[who] > st.highRun[who]) st.highRun[who] = st.run[who];
        st.log.push({ n: res.shot, turn: who, kind: 'score', text: res.type === 'four' ? '양 빨간공 득점 +1' : '3쿠션 성공 +1 (쿠션 ' + res.cushionsAtSecond + '/3)' });
        if (st.run[who] >= 2) showStreak(st.run[who]);
      } else {
        st.run[who] = 0;
        if (res.foul) st.fouls[who]++;
        var mtxt = res.foul ? ('파울 (상대 수구 접촉)' + (res.penalty < 0 ? ' −1점' : ''))
          : (res.type === 'three' ? (res.reason === 'few-cushions' ? '쿠션 부족 (' + (res.cushionsAtSecond || 0) + '/3)' : '실패') : (res.reason === 'miss-all' ? '공을 못 맞힘' : '노득점'));
        st.log.push({ n: res.shot, turn: who, kind: res.foul ? 'foul' : 'miss', text: mtxt });
        if (res.nextTurn !== who && !res.gameOver) st.innings[res.nextTurn]++;
      }
    }
    if (st.log.length > 40) st.log.splice(0, st.log.length - 40);
    updateStatsChip();
    syncFloatUI();
  }
  function updateStatsChip() {
    var st = S.stats, c = S.config, sim = S.sim;
    if (!st || !c || !sim) return;
    if (c.mode === 'practice') {
      el.statsChip.textContent = '샷 ' + sim.practiceShots + ' · 성공 ' + sim.practiceHits;
    } else if (c.mode === 'eight') {
      if (sim.isOpen) el.statsChip.textContent = '오픈 테이블';
      else {
        var g = sim.groups[sim.turn];
        el.statsChip.textContent = g ? (groupName(g) + ' · 남은 ' + sim.remaining(g)) : '8볼';
      }
    } else {
      var p = sim.turn;
      var inn = Math.max(1, st.innings[p]);
      el.statsChip.textContent = '이닝 ' + st.innings[p] + ' · AVG ' + (sim.scores[p] / inn).toFixed(2);
    }
  }
  function eightSwatchHtml(group, p) {
    if (group === 'solid') return '<i class="bdot" style="background:radial-gradient(circle at 35% 30%, #FFE9A0 0%, #F2C41E 48%, #B9870D 100%)"></i>';
    if (group === 'stripe') return '<i class="bdot" style="background:linear-gradient(180deg, #1E4FC2 0 30%, #F4F0E5 30% 70%, #1E4FC2 70% 100%)"></i>';
    return '<i class="bdot ' + (p === 0 ? 'bdot-white' : 'bdot-yellow') + '"></i>';
  }
  function statsModel() {
    var c = S.config, sim = S.sim, st = S.stats;
    if (!c || !sim || !st) return { head: [], rows: [] };
    if (c.mode === 'practice') {
      var shots = sim.practiceShots, hits = sim.practiceHits;
      return {
        head: ['연습', '성공', '샷', '성공률', '최고 연속'],
        rows: [{ cls: 'p1', dot: 'white', name: '연습', vals: [hits, shots, (shots ? hits / shots : 0).toFixed(2), st.bestRunP] }]
      };
    }
    if (isEightCfg(c)) {
      return {
        head: ['선수', '그룹', '포켓', '남은 공', '파울', '샷'],
        rows: [0, 1].map(function (p) {
          var g = sim.groups[p];
          var rem = g ? sim.remaining(g) : null;
          return {
            cls: 'p' + (p + 1), dotHtml: eightSwatchHtml(g, p), name: c.names[p],
            vals: [g ? groupName(g) : '미정', g ? (7 - rem) : '—', rem == null ? '—' : rem, st.fouls[p], (st.shotsBy && st.shotsBy[p]) || 0]
          };
        })
      };
    }
    return {
      head: ['선수', '점수', '이닝', '하이런', 'AVG', '파울'],
      rows: [0, 1].map(function (p) {
        var inn = st.innings[p];
        return { cls: 'p' + (p + 1), dot: p === 0 ? 'white' : 'yellow', name: c.names[p], vals: [sim.scores[p], inn, st.highRun[p], (sim.scores[p] / Math.max(1, inn)).toFixed(2), st.fouls[p]] };
      })
    };
  }
  function statRowHtml(cells, isHead, cls) {
    var h = '<div class="stRow ' + (isHead ? 'stHead ' : '') + (cls || '') + '">';
    for (var i = 0; i < cells.length; i++) h += '<span class="' + (i === 0 ? 'stName' : 'stV') + '">' + cells[i] + '</span>';
    return h + '</div>';
  }
  function renderStatsSheet() {
    var m = statsModel(), st = S.stats, c = S.config;
    var html = statRowHtml(m.head.map(escHtml), true);
    m.rows.forEach(function (r) {
      var cells = [(r.dotHtml || ('<i class="bdot bdot-' + r.dot + '"></i>')) + escHtml(r.name)].concat(r.vals.map(escHtml));
      html += statRowHtml(cells, false, r.cls);
    });
    el.statTable.innerHTML = html;
    el.statTable.classList.toggle('eight', isEightCfg(c));
    if (!st || !st.log.length) { el.statLog.innerHTML = '<li class="empty">아직 친 샷이 없어요.</li>'; return; }
    var items = st.log.slice(-12).reverse();
    el.statLog.innerHTML = items.map(function (g) {
      var who = (c.mode === 'practice') ? '' : (c.names[g.turn] + ' · ');
      var tag = g.kind === 'score' ? '득점' : g.kind === 'foul' ? '파울' : '실패';
      return '<li class="' + g.kind + '"><span class="slNo">#' + g.n + '</span><span class="slTag">' + tag + '</span><span class="slTxt">' + escHtml(who + g.text) + '</span></li>';
    }).join('');
  }
  function renderResultStats() {
    var c = S.config, sim = S.sim, st = S.stats;
    if (!c || !sim || !st) return;
    var html = '';
    if (c.mode === 'practice') {
      html += statRowHtml(['연습', '샷', '최고 연속', '성공률'], true);
      html += statRowHtml(['<i class="bdot bdot-white"></i>연습', sim.practiceShots, st.bestRunP, (sim.practiceShots ? sim.practiceHits / sim.practiceShots : 0).toFixed(2)], false, 'p1');
    } else if (isEightCfg(c)) {
      html += statRowHtml(['선수', '그룹', '남은 공', '파울'], true);
      [0, 1].forEach(function (p) {
        var g = sim.groups[p]; var rem = g ? sim.remaining(g) : '—';
        html += statRowHtml([eightSwatchHtml(g, p) + escHtml(c.names[p]), g ? groupName(g) : '미정', rem, st.fouls[p]], false, 'p' + (p + 1));
      });
    } else {
      html += statRowHtml(['선수', '이닝', '하이런', 'AVG', '파울'], true);
      [0, 1].forEach(function (p) {
        var inn = st.innings[p];
        html += statRowHtml(['<i class="bdot bdot-' + (p === 0 ? 'white' : 'yellow') + '"></i>' + escHtml(c.names[p]), inn, st.highRun[p], (sim.scores[p] / Math.max(1, inn)).toFixed(2), st.fouls[p]], false, 'p' + (p + 1));
      });
    }
    el.resStats.innerHTML = html;
    el.resStats.classList.toggle('eight', isEightCfg(c));
    var logs = st.log.slice(-6);
    el.resLog.innerHTML = logs.map(function (g) {
      var who = (c.mode === 'practice') ? '' : (c.names[g.turn] + ' · ');
      return '<li class="' + g.kind + '"><span class="slNo">#' + g.n + '</span><span class="slTxt">' + escHtml(who + g.text) + '</span></li>';
    }).join('');
    el.resLog.hidden = !logs.length;
  }

  /* ═══════════════════════════ 연습 되돌리기 · 3쿠션 프리셋 ═══════════════════════════ */
  function applyPreset(key) {
    if (!S.sim || !S.config || S.config.mode !== 'practice' || S.sim.state !== 'aim') return;
    if (S.config.practiceType !== 'three') { toast('프리셋은 3구 연습에서 쓸 수 있어요', 'info', 1500); return; }
    var pr = PRESETS[key]; if (!pr) return;
    S.sim.placeBalls(pr.balls);
    S.sim.lastResult = null;
    S.finalCushion = null; S.undoState = null; S.follow = null; S.freeBall = null;
    clearTrail(); rebuildBalls(); autoAim();
    syncSpinUI(); syncPowerUI(); syncFloatUI(); updateCushionPill(); updateStatsChip();
    toast('배치: ' + pr.name, 'info', 1100);
  }
  function resetLayout() {
    if (!S.sim || !S.config || S.config.mode !== 'practice' || S.sim.state !== 'aim') return;
    S.sim.rack();
    S.sim.lastResult = null;
    S.finalCushion = null; S.undoState = null; S.undoMeta = null; S.follow = null; S.freeBall = null;
    clearTrail(); rebuildBalls(); autoAim();
    syncSpinUI(); syncPowerUI(); syncFloatUI(); updateCushionPill(); updateStatsChip(); updateHudStatic();
    toast(isEightCfg() ? '삼각 랙을 다시 세웠어요' : '배치를 처음 자리로 되돌렸어요', 'info', 1200);
  }
  function doUndo() {
    if (!S.sim || !S.config || S.config.mode !== 'practice' || !S.undoState || S.sim.state !== 'aim') return false;
    S.sim.restoreState(S.undoState);
    S.undoState = null;
    if (S.stats && S.undoMeta) {
      S.stats.log.length = Math.min(S.stats.log.length, S.undoMeta.logLen);
      S.stats.runP = S.undoMeta.runP;
      S.stats.bestRunP = S.undoMeta.bestRunP;
    }
    S.finalCushion = null; S.follow = null; S.freeBall = null;
    clearTrail(); rebuildBalls(); autoAim();
    syncSpinUI(); syncPowerUI(); syncFloatUI(); updateCushionPill(); updateStatsChip(); updateHudScores();
    toast('방금 샷을 되돌렸어요', 'info', 1200);
    return true;
  }

  /* ═══════════════════════════ 오버레이/화면 전환 ═══════════════════════════ */
  var SHEETS = ['ovQuick', 'ovAI', 'ovRoom', 'ovPractice', 'ovMenu', 'ovResult', 'ovSettings', 'ovStats', 'ovLayout', 'ovHelp'];
  el.ovHelp = $('ovHelp');
  function hideSheets() {
    SHEETS.forEach(function (id) { el[id].hidden = true; });
    S.curSheet = null;
  }
  function openSheet(id) {
    SHEETS.forEach(function (sid) { el[sid].hidden = sid !== id; });
    S.curSheet = id;
    $('call').className = '';
    el[id].style.animation = 'none'; void el[id].offsetWidth; el[id].style.animation = '';
    if (S.powerDrag) { S.powerDrag = null; S.aim.power = 0; }
    if (S.pullDrag) { S.pullDrag = null; S.aim.power = 0; }
    if (S.striking) { S.striking = null; }
    S.pullMode = false;
    S.spinZoom = false;
    if (S.coachStep >= 0) hideCoach();
    syncPowerUI();
    el.ovTitle.hidden = true;
    syncFloatUI();
  }
  function closeSheet() {
    hideSheets();
    if (S.screen === 'title') el.ovTitle.hidden = false;
    syncCamUI();
    if (S.screen === 'game') setPowerEnabled(canShoot());
    if (S.screen === 'game' && isAiControlledTurn() && !S.ai && S.sim && S.sim.state === 'aim') scheduleAiTurn();
  }

  function applyScreen() {
    var inGame = S.screen === 'game';
    document.body.classList.toggle('in-game', inGame);
    document.body.classList.toggle('practice', inGame && !!S.config && S.config.mode === 'practice');
    document.body.classList.toggle('eight', inGame && isEightCfg());
    el.hud.hidden = !inGame;
    el.dock.hidden = !inGame;
    el.ovTitle.hidden = inGame || !!S.curSheet;
    syncFloatUI();
  }

  function goTitle() {
    hideSheets();
    S.screen = 'title';
    S.config = null;
    S.striking = null; S.follow = null; S.pulse = null;
    S.powerDrag = null; S.pullDrag = null; S.pullMode = false; S.aimHold = null;
    S.finalCushion = null;
    S.undoState = null; S.undoMeta = null; S.stats = null; S.freeBall = null;
    S.spinZoom = false; S.series = null; S.seriesCounted = false;
    clearTimeout(S.turnBannerTimer); el.modeTag.classList.remove('turnNow');
    clearTimeout(S.resultTimer);
    clearAi();
    if (S.coachStep >= 0) hideCoach();
    clearTrail();
    S.sim = new BP.Sim({ mode: 'four' });
    S.sim.onEvent = null;
    rebuildBalls();
    applyScreen();
    lastPillText = '';
    updateCushionPill();
  }

  function startMatch(cfg) {
    S.config = cfg;
    clearAi();
    S.seriesCounted = false;
    if (S.series && S.series.key !== seriesKey(cfg)) S.series = null;
    S.sim = new BP.Sim({
      mode: cfg.mode, practiceType: cfg.practiceType || 'three',
      target: cfg.target || 0, foulRule: cfg.foulRule || 'minus1'
    });
    S.sim.onEvent = onSimEvent;
    S.guide = cfg.guide !== false;
    setCloth(cfg.cloth || 'blue');
    rebuildBalls();
    S.screen = 'game';
    S.camMode = 'top';   // v1.4: 수직 탑뷰가 기본 시점 (조준 뷰·자유 회전은 카메라 버튼으로)
    S.striking = null; S.follow = null; S.pulse = null;
    S.powerDrag = null; S.pullDrag = null; S.pullMode = false; S.aimHold = null;
    S.finalCushion = null;
    S.aim = { angle: 0, view: 0, top: 0, side: 0, power: 0 };
    S.stats = newStats();
    S.undoState = null; S.undoMeta = null; S.freeBall = null;
    S.spinZoom = false;
    clearTimeout(S.turnBannerTimer); el.modeTag.classList.remove('turnNow');
    clearTrail();
    clearTimeout(S.resultTimer);
    lastPillText = '';
    autoAim();
    hideSheets();
    applyScreen();
    updateHudStatic();
    syncGuideUI(); syncCamUI(); syncSpinUI(); syncPowerUI(); setPowerEnabled(true);
    syncSensUI(); syncToggleUI();
    updateCushionPill(); updateStatsChip();
    if (isEightCfg(cfg)) {
      if (cfg.mode === 'practice') toast('8볼 연습 시작 — 왼쪽 위 배치(삼각 랙 리셋)·되돌리기', 'info', 2400);
      else toast(cfg.names[0] + ' 차례 · 8볼 브레이크!', 'info', 1700);
    } else if (cfg.mode === 'practice') {
      toast((cfg.practiceType === 'three' ? '3구' : '4구') + ' 연습 시작 — 왼쪽 위 배치·되돌리기', 'info', 2200);
    } else {
      toast(cfg.names[0] + ' 차례 · ' + (cfg.mode === 'four' ? '4구 ' : '3구 ') + cfg.target + '점', 'info', 1700);
    }
    if (cfg.ai) toast('AI 대전 (' + (AI_LABEL[cfg.ai] || '중급') + ') — ' + cfg.names[0] + ' 차례', 'info', 1900);
    maybeShowCoach();
  }

  function autoAim() {
    var sim = S.sim;
    if (!sim) return;
    var cue = sim.cueBall();
    var target = null, best = 1e9, i;
    var eight = isEightSim();
    if (eight) {
      var wantGroup = sim.isOpen ? null : sim.groups[sim.turn];
      var onEight = !sim.isOpen && !!wantGroup && sim.remaining(wantGroup) === 0;
      for (i = 0; i < sim.balls.length; i++) {
        var eb = sim.balls[i];
        if (eb === cue || eb.kind !== 'object' || eb.pocketed) continue;
        if (onEight) { if (eb.num !== 8) continue; }
        else if (wantGroup) { if (eb.group !== wantGroup) continue; }
        else if (eb.num === 8) continue;
        var ed = Math.hypot(eb.x - cue.x, eb.z - cue.z);
        if (ed < best) { best = ed; target = eb; }
      }
      if (!target) {
        for (i = 0; i < sim.balls.length; i++) {
          var fb = sim.balls[i];
          if (fb === cue || fb.kind !== 'object' || fb.pocketed) continue;
          var fd = Math.hypot(fb.x - cue.x, fb.z - cue.z);
          if (fd < best) { best = fd; target = fb; }
        }
      }
    } else {
      for (i = 0; i < sim.balls.length; i++) {
        var b = sim.balls[i];
        if (b === cue || b.kind !== 'red') continue;
        var d = Math.hypot(b.x - cue.x, b.z - cue.z);
        if (d < best) { best = d; target = b; }
      }
      if (!target) {
        for (i = 0; i < sim.balls.length; i++) { if (sim.balls[i] !== cue) { target = sim.balls[i]; break; } }
      }
    }
    S.aim.angle = target ? Math.atan2(target.z - cue.z, target.x - cue.x) : 0;
    S.aim.view = S.aim.angle;
    if (!S.keepSpin) { S.aim.top = 0; S.aim.side = 0; }
    S.aim.power = 0;
    syncSpinUI(); syncPowerUI();
  }

  function isAiControlledTurn() {
    return !!(S.config && S.config.ai && S.config.mode !== 'practice' && S.sim && S.sim.mode !== 'practice' && S.sim.turn === 1);
  }
  function canShoot() {
    return !!(S.screen === 'game' && S.sim && S.sim.state === 'aim' && !S.striking && !S.curSheet && S.coachStep < 0 && !isAiControlledTurn());
  }

  /* ═══════════════════════════ 샷 흐름 ═══════════════════════════ */
  function startStrike(power, byAi) {
    if (!byAi && !canShoot()) return;
    if (power < POWER_MIN - 1e-9) return;
    var pw = clamp(power, POWER_MIN, 1);
    if (S.config && S.config.mode === 'practice') {
      S.undoState = S.sim.saveState();
      S.undoMeta = S.stats ? { logLen: S.stats.log.length, runP: S.stats.runP, bestRunP: S.stats.bestRunP } : null;
    }
    S.striking = { t: 0, dur: 0.26 - 0.09 * pw, power: pw };
    S.aim.power = pw;
    S.powerDrag = null; S.pullDrag = null;
    // v1.3: 당겨서 치기 모드는 샷 뒤에도 유지(상시 토글) — 시트를 열 때만 꺼진다
    S.freeBall = null; S.spinZoom = false;
    el.pullPct.hidden = true;
    if (!byAi) { try { if (navigator.vibrate) navigator.vibrate(12); } catch (e) {} }
    setPowerEnabled(false);
    syncPowerUI(); syncFloatUI();
    updateGuide();
  }

  function doShoot(power) {
    var sim = S.sim;
    if (!sim) return;
    var cue = sim.cueBall();
    var ok = sim.shoot({ angle: S.aim.view, power: power, top: S.aim.top, side: S.aim.side });
    S.striking = null;
    S.aim.power = 0;
    S.finalCushion = null;
    clearTrail();
    if (ok) {
      S.trail.push({ x: cue.x, z: cue.z });
      S.follow = { t: 0, dur: 0.42, power: power };
      kick(0.022 * power * power);
      triggerPulse(cue.x, cue.z);
      SFX.strike(power);
      updateGuide();
    }
    syncPowerUI();
    if (!ok) setPowerEnabled(canShoot());
  }

  function onSimEvent(evt) {
    var A = evt.a && S.sim.ballById(evt.a), B = evt.b && S.sim.ballById(evt.b);
    if (evt.type === 'ball') {
      // 한 번의 충돌이 두 이벤트(a↔b)로 오므로 한쪽만 소리·효과를 낸다
      if (evt.a > evt.b) return;
      SFX.ball(evt.impact, evt.cue);
      if (evt.impact > 0.5) sparks((A.x + B.x) / 2, (A.z + B.z) / 2, Math.min(14, 3 + Math.round(evt.impact * 3)), 0xfff1c4, 0.25 + evt.impact * 0.1);
      if (evt.impact > 2) kick(0.004 * evt.impact);
    } else if (evt.type === 'cushion') {
      SFX.cushion(evt.impact);
      var cb = S.sim.ballById(evt.ball);
      if (cb && evt.impact > 0.9) sparks(cb.x, cb.z, 5, 0x9fd8ff, 0.3);
    } else if (evt.type === 'pocket') {
      SFX.pocket(evt.cue);
      sparks(evt.px, evt.pz, 14, 0xffc857, 0.35);
      startSink(evt);
      if (isEightCfg()) { updateHudScores(); updateStatsChip(); }
    } else if (evt.type === 'result') {
      onResult(evt.result);
    } else if (evt.type === 'point') {
      SFX.point();
    } else if (evt.type === 'foul') {
      SFX.foul();
    }
  }

  /* 득점·파울·턴 전환은 무대 가운데 한 곳에서만 알린다(HUD 배너와 겹치지 않게) */
  function announce(msg, kind) {
    var box = $('call'), fl = $('flash'), parts = String(msg).split(/ — | · /);
    box.firstChild.textContent = parts.shift();
    box.lastChild.textContent = parts.join(' · ');
    box.className = kind || ''; fl.className = '';
    void box.offsetWidth;
    box.className = 'show ' + (kind || '');
    fl.className = kind === 'good' || kind === 'bad' ? kind : '';
  }

  function onResult(res) {
    var c = S.config, sim = S.sim;
    if (!c || !sim) return;
    updateHudScores();
    recordStats(res);
    var practice = c.mode === 'practice';
    var eight = res.type === 'eight';

    if (!eight) {
      if (res.scored && !practice) popScore(res.scorer, '+1', 'gold');
      if (res.foul && res.penalty < 0) popScore(res.turnBefore, '−1', 'red');
    }

    if (res.type === 'three') {
      S.finalCushion = { count: res.cushionsAtSecond == null ? res.cushions : res.cushionsAtSecond, met: res.scored };
    } else {
      S.finalCushion = null;
    }
    updateCushionPill();

    var msg = '', kind = 'info';
    if (eight) {
      onEightResult(res, practice, c);
      return;
    }
    if (practice) {
      if (res.scored) { msg = res.type === 'four' ? '득점! 양 빨간공 성공' : '득점! 3쿠션 성공'; kind = 'good'; }
      else if (res.type === 'four') msg = res.reason === 'opp-cue' ? '상대 수구 접촉 — 파울' : '빗나감 — 다시 시도';
      else msg = res.reason === 'few-cushions' ? ('쿠션 부족 (' + (res.cushionsAtSecond || 0) + '/3) — 다시') : '공 부족 — 다시 시도';
      if (!res.scored && res.reason === 'opp-cue') kind = 'bad';
    } else if (res.scored) {
      msg = res.type === 'four' ? '득점! +1 — 한 번 더' : ('3쿠션 성공! +1 (쿠션 ' + res.cushionsAtSecond + '/3)');
      kind = 'good';
    } else if (res.foul) {
      msg = res.penalty < 0
        ? ('파울 — 상대 수구 접촉, −1점 · ' + c.names[res.nextTurn] + ' 차례')
        : ('파울 — 상대 수구 접촉 · ' + c.names[res.nextTurn] + ' 차례');
      kind = 'bad';
    } else if (res.type === 'three') {
      msg = res.reason === 'few-cushions'
        ? ('쿠션 부족 (' + (res.cushionsAtSecond || 0) + '/3) · ' + c.names[res.nextTurn] + ' 차례')
        : ('실패 · ' + c.names[res.nextTurn] + ' 차례');
    } else {
      msg = res.reason === 'miss-all' ? ('공을 못 맞힘 · ' + c.names[res.nextTurn] + ' 차례') : ('노득점 · ' + c.names[res.nextTurn] + ' 차례');
    }
    announce(msg, kind, res.gameOver ? 2600 : 2100);

    if (res.gameOver) {
      clearTrail();   // v1.4: 경기 종료 → 친 자국 정리
      setPowerEnabled(false);
      S.resultTimer = setTimeout(function () { showResult(res.winner); }, 850);
      return;
    }
    if (practice) {
      S.aim.power = 0;
      syncPowerUI(); syncFloatUI();
      setPowerEnabled(true);
      return;
    }
    // 다음 샷 준비 (4구 파울이면 프리볼 기회)
    S.aim.power = 0;
    S.freeBall = res.foul ? { moving: false } : null;
    if (res.nextTurn !== res.turnBefore) {
      autoAim(); // 턴 교대: 새 수구 기준으로 자동 조준 (+ 당점 유지 OFF면 당점 초기화)
      notifyTurn(res.nextTurn);
      scheduleAiTurn();
    } else {
      if (!S.keepSpin) { S.aim.top = 0; S.aim.side = 0; } // 득점 후 턴 유지: 당점 유지 OFF면 초기화
      syncSpinUI();
    }
    scheduleAiTurn();
    syncPowerUI(); syncFloatUI(); updateStatsChip();
    setPowerEnabled(canShoot());
  }

  /* 8볼 샷 결과 연출·다음 샷 준비 */
  function onEightResult(res, practice, c) {
    var sim = S.sim;
    var msg = '', kind = 'info';
    if (!practice) {
      if (res.gameOver) popScore(res.winner, '승리', 'gold');
      else if (res.pots > 0) popScore(res.turnBefore, res.pots + '구', 'gold');
      else if (res.foul) popScore(res.turnBefore, '파울', 'red');
    }
    if (practice) {
      if (res.pots > 0) { msg = res.eightPotted ? ('8번 포켓! ' + res.pots + '구') : (res.pots + '구 포켓!'); kind = 'good'; }
      else if (res.scratch) { msg = '스크래치 — 수구를 헤드 자리로 되살렸어요'; kind = 'bad'; }
      else if (!res.firstHit) { msg = '공을 못 맞힘 — 다시 시도'; kind = 'info'; }
      else { msg = '포켓 없음 — 다시 시도'; kind = 'info'; }
    } else if (res.gameOver) {
      if (res.reason === 'eight-win') { msg = '8번 공 합법 포켓! ' + c.names[res.winner] + ' 승리!'; kind = 'good'; }
      else if (res.reason === 'eight-scratch') { msg = '8번 + 스크래치 — ' + c.names[res.winner] + ' 승리!'; kind = 'bad'; }
      else { msg = '8번 조기 포켓 — ' + c.names[res.winner] + ' 승리!'; kind = 'bad'; }
    } else if (res.foul) {
      msg = '파울 (' + foulLabel(res.foulReason) + ') — ' + c.names[res.nextTurn] + ' 프리볼';
      kind = 'bad';
    } else if (res.assigned) {
      msg = groupName(res.assigned.group) + ' 배정! ' + c.names[res.assigned.player] + ' · 한 번 더';
      kind = 'good';
    } else if (res.keepTurn) {
      msg = res.pots + '구 포켓! ' + c.names[res.nextTurn] + ' 계속';
      kind = 'good';
    } else if (res.openAfter) {
      msg = (res.isBreak && res.pots > 0 ? '브레이크 ' + res.pots + '구 포켓 — 오픈 유지' : (res.pots > 0 ? '두 그룹 포켓 — 오픈 유지' : (res.isBreak ? '브레이크 완료 — 오픈 테이블' : '노득점'))) + ' · ' + c.names[res.nextTurn] + ' 차례';
    } else {
      msg = (res.pots > 0 ? '상대 그룹 포켓 — 턴 넘김' : '노득점') + ' · ' + c.names[res.nextTurn] + ' 차례';
    }
    announce(msg, kind, res.gameOver ? 2600 : 2100);
    if (res.gameOver) {
      clearTrail();   // v1.4: 경기 종료 → 친 자국 정리
      setPowerEnabled(false);
      S.resultTimer = setTimeout(function () { showResult(res.winner); }, 850);
      return;
    }
    S.aim.power = 0;
    if (practice) {
      syncPowerUI(); syncFloatUI(); updateStatsChip(); updateHudScores();
      setPowerEnabled(true);
      return;
    }
    S.freeBall = res.foul ? { moving: false } : null;
    autoAim();   // 8볼: 포켓/그룹 변경 후 다음 합법 목표로 자동 조준(당점 초기화)
    if (res.nextTurn !== res.turnBefore) notifyTurn(res.nextTurn);
    scheduleAiTurn();
    syncPowerUI(); syncFloatUI(); updateStatsChip(); updateHudScores();
    setPowerEnabled(canShoot());
  }

  /* ═══════════════════════════ 턴 알림 · 연전 전적 ═══════════════════════════ */
  function notifyTurn(nextTurn) {
    var c = S.config; if (!c || c.mode === 'practice') return;
    clearTrail();   // v1.4: 턴이 넘어가면 이전 수구 궤적 잔상을 자동으로 완전히 삭제
    el.hud.classList.remove('turnFlash'); void el.hud.offsetWidth; el.hud.classList.add('turnFlash');
    var line = $('call').lastChild, who = (c.names[nextTurn] || ('P' + (nextTurn + 1))) + ' 차례';
    if (line.textContent.indexOf('차례') < 0) line.textContent = line.textContent ? line.textContent + ' · ' + who : who;
    try { if (navigator.vibrate) navigator.vibrate(25); } catch (e) {}
  }

  function seriesKey(c) {
    if (!c) return '';
    return [c.mode, c.practiceType || '', c.target || 0, c.ai || '', c.names ? c.names.join('|') : ''].join('#');
  }
  function renderSeries() {
    if (!el.resSeries) return;
    var c = S.config;
    if (!c || c.mode === 'practice' || !S.series || (S.series.w[0] + S.series.w[1]) === 0) {
      el.resSeries.hidden = true; el.resSeries.innerHTML = ''; return;
    }
    var w = S.series.w;
    el.resSeries.hidden = false;
    el.resSeries.innerHTML = '연전 전적 · <b>' + escHtml(c.names[0]) + ' ' + w[0] + '승 : ' + w[1] + '승 ' + escHtml(c.names[1]) + '</b>' +
      '<button type="button" class="rsReset" id="resSeriesReset">전적 초기화</button>';
    var rb = document.getElementById('resSeriesReset');
    if (rb) rb.addEventListener('click', function () {
      if (S.series) S.series.w = [0, 0];
      renderSeries();
      toast('연전 전적을 초기화했어요', 'info', 1300);
    });
  }

  /* ═══════════════════════════ AI 대전 ═══════════════════════════ */
  function syncAiThink() {
    if (!el.aiThink) return;
    if (!S.ai) { el.aiThink.hidden = true; return; }
    el.aiThink.hidden = false;
    el.aiThink.textContent = S.ai.phase === 'think' ? 'AI 생각 중…' : (S.ai.phase === 'pull' ? 'AI가 칩니다…' : 'AI 조준 중…');
    // (AI 표시 문구) — '칩니다'는 진행 상태 라벨로만
  }
  function scheduleAiTurn() {
    var c = S.config, sim = S.sim;
    if (!c || !c.ai || c.mode === 'practice' || !sim) return;
    if (sim.state !== 'aim' || sim.turn !== 1 || sim.winner != null) return;
    if (S.ai || !AI) return;
    S.ai = { phase: 'think', t: 0, dur: 0.5, shot: null };
    if (S.freeBall) S.freeBall = null;
    S.spinZoom = false;
    syncAiThink(); syncFloatUI(); setPowerEnabled(false);
  }
  function clearAi() { S.ai = null; syncAiThink(); }
  function angleDelta(a, b) {
    var d = a - b;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }
  function updateAi(dt) {
    if (!S.ai) return;
    var ai = S.ai, sim = S.sim, c = S.config;
    if (!sim || !c || S.curSheet || S.coachStep >= 0) return; // 시트·코치마크 열림 동안 잠시 멈춤
    if (sim.state !== 'aim' || sim.turn !== 1 || sim.winner != null) { clearAi(); syncFloatUI(); return; }
    ai.t += dt;
    if (ai.phase === 'think') {
      if (ai.t >= ai.dur) {
        var shot = null;
        try { shot = AI.choose(sim, { difficulty: c.ai }); } catch (e) { shot = null; }
        if (!shot) {
          var cue = sim.cueBall(), tx = 0, tz = 0;
          for (var i = 0; i < sim.balls.length; i++) { if (sim.balls[i] !== cue && !sim.balls[i].pocketed) { tx = sim.balls[i].x - cue.x; tz = sim.balls[i].z - cue.z; break; } }
          shot = { angle: Math.atan2(tz, tx), power: 0.5, top: 0, side: 0 };
        }
        ai.shot = shot;
        ai.phase = 'aim'; ai.t = 0;
        ai.from = S.aim.view; ai.delta = angleDelta(shot.angle, S.aim.view);
        ai.dur = clamp(Math.abs(ai.delta) / 1.5, 0.42, 1.2);
        S.aim.top = shot.top || 0; S.aim.side = shot.side || 0;
        S.aim.power = 0;
        syncSpinUI(); syncPowerUI(); syncAiThink();
      }
    } else if (ai.phase === 'aim') {
      var pp = Math.min(ai.t / ai.dur, 1);
      var ee = pp * pp * (3 - 2 * pp);
      S.aim.view = ai.from + ai.delta * ee;
      if (pp >= 1) {
        S.aim.angle = ai.shot.angle; S.aim.view = ai.shot.angle;
        ai.phase = 'pull'; ai.t = 0;
        ai.dur = 0.42 + 0.32 * ai.shot.power;
        syncAiThink();
      }
    } else if (ai.phase === 'pull') {
      var p = Math.min(ai.t / ai.dur, 1);
      var e = p * p * (3 - 2 * p);
      S.aim.power = (ai.shot.power || 0.5) * e;
      syncPowerUI();
      if (p >= 1) {
        var pw = ai.shot.power || 0.5;
        S.ai = null; syncAiThink();
        startStrike(pw, true);
      }
    }
  }

  function showResult(winner) {
    var c = S.config, sim = S.sim;
    if (!c || !sim) return;
    el.resTitle.textContent = c.names[winner] + ' 승리';
    el.resTitle.dataset.winner = String(winner);
    if (c.mode !== 'practice') {
      var skey = seriesKey(c);
      if (!S.series || S.series.key !== skey) S.series = { key: skey, w: [0, 0] };
      if (!S.seriesCounted) { S.series.w[winner]++; S.seriesCounted = true; }
    }
    if (isEightCfg(c)) {
      var r = sim.lastResult || {};
      var line = '승리';
      if (r.reason === 'eight-win') line = '8번 공 포켓!';
      else if (r.reason === 'eight-scratch') line = '8번 + 스크래치';
      else if (r.reason === 'eight-early' || r.reason === 'eight-early-foul') line = '8번 조기 포켓';
      el.resScore.textContent = line;
      el.resMeta.textContent = '8볼 · ' + sim.shotIndex + '샷';
      renderResultStats(); renderSeries();
      openSheet('ovResult');
      return;
    }
    el.resScore.textContent = sim.scores[0] + ' : ' + sim.scores[1];
    el.resMeta.textContent = (c.mode === 'four' ? '4구' : '3구') + ' · 목표 ' + c.target + '점 · ' + sim.shotIndex + '샷';
    renderResultStats(); renderSeries();
    openSheet('ovResult');
  }

  /* ═══════════════════════════ 설정 시트 데이터 ═══════════════════════════ */
  var TARGETS = { four: [5, 10, 15], three: [3, 5, 10] };
  var room = { mode: 'four', target: '10', foul: 'minus1', cloth: 'blue', guide: 'on', code: 'K7Q2' };
  var quick = { mode: 'four', target: '10' };
  var prac = { mode: 'three', cloth: 'blue', guide: 'on' };
  var aiCfg = { mode: 'four', diff: 'medium', target: '10' };

  function fillTargets(containerId, mode, selected) {
    var cont = $(containerId);
    cont.innerHTML = '';
    var list = TARGETS[mode].map(String).concat(['free']);
    if (list.indexOf(String(selected)) === -1) selected = String(TARGETS[mode][1]);
    list.forEach(function (v) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'opt' + (String(v) === String(selected) ? ' on' : '');
      b.dataset.val = v;
      b.textContent = v === 'free' ? '자유' : v + '점';
      cont.appendChild(b);
    });
    return String(selected);
  }
  function setOpt(containerId, val) {
    var bs = $(containerId).querySelectorAll('.opt');
    for (var i = 0; i < bs.length; i++) bs[i].classList.toggle('on', bs[i].dataset.val === String(val));
  }
  function getOpt(containerId) {
    var b = $(containerId).querySelector('.opt.on');
    return b ? b.dataset.val : null;
  }
  function readCustom(inputId) {
    var v = parseInt($(inputId).value, 10);
    if (!isFinite(v)) v = 7;
    return clamp(v, 1, 99);
  }
  function bindOpts(containerId, onChange) {
    $(containerId).addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('.opt') : null;
      if (!btn || !$(containerId).contains(btn) || btn.disabled) return;
      if ($(containerId).getAttribute('aria-disabled') === 'true') return;
      setOpt(containerId, btn.dataset.val);
      onChange(btn.dataset.val);
    });
  }
  function genCode() {
    var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', out = '';
    for (var i = 0; i < 4; i++) out += chars[Math.floor(Math.random() * chars.length)];
    return out;
  }

  /* ── 시트 열기 ── */
  function syncQuickModeUI() {
    var eight = quick.mode === 'eight';
    el.quickTargetRow.hidden = eight;
    el.quickCustomRow.hidden = eight || quick.target !== 'free';
    el.quickHint.textContent = eight
      ? '가이드선 ON · 시모니스 블루 · 오픈 테이블(첫 합법 포켓으로 솔리드/스트라이프 결정) · P1부터'
      : '가이드선 ON · 시모니스 블루 · P1(흰공)부터 시작해요';
  }
  function syncAiModeUI() {
    var eight = aiCfg.mode === 'eight';
    el.aiTargetRow.hidden = eight;
    el.aiCustomRow.hidden = eight || aiCfg.target !== 'free';
    var modeTxt = eight ? '8볼' : (aiCfg.mode === 'four' ? '4구 · 목표 ' + (aiCfg.target === 'free' ? readCustom('aiCustom') : aiCfg.target) + '점' : '3구 · 목표 ' + (aiCfg.target === 'free' ? readCustom('aiCustom') : aiCfg.target) + '점');
    el.aiHint.textContent = modeTxt + ' · ' + (AI_LABEL[aiCfg.diff] || '중급') + ' AI · 시모니스 블루 · 내가 먼저 쳐요';
  }
  function openAI() {
    setOpt('aiMode', aiCfg.mode); setOpt('aiDiff', aiCfg.diff);
    if (aiCfg.mode === 'eight') { aiCfg.target = null; }
    else { aiCfg.target = fillTargets('aiTarget', aiCfg.mode, aiCfg.target || (aiCfg.mode === 'four' ? '10' : '5')); }
    syncAiModeUI();
    openSheet('ovAI');
  }
  function openQuick() {
    setOpt('quickMode', quick.mode);
    if (quick.mode === 'eight') {
      quick.target = null;
    } else {
      quick.target = fillTargets('quickTarget', quick.mode, quick.target || (quick.mode === 'four' ? '10' : '5'));
    }
    syncQuickModeUI();
    openSheet('ovQuick');
  }
  function syncRoomModeUI() {
    var eight = room.mode === 'eight';
    el.roomTargetRow.hidden = eight;
    el.roomCustomRow.hidden = eight || room.target !== 'free';
    el.roomFoulRow.hidden = eight;
    if (el.roomP1Tag) el.roomP1Tag.innerHTML = eight ? '<i class="bdot bdot-cue"></i>P1 · 공용 수구' : '<i class="bdot bdot-white"></i>P1 · 흰공';
    if (el.roomP2Tag) el.roomP2Tag.innerHTML = eight ? '<i class="bdot bdot-cue"></i>P2 · 공용 수구' : '<i class="bdot bdot-yellow"></i>P2 · 노란공';
    syncRoomFoulState();
  }
  function openRoom() {
    room.code = genCode();
    el.roomCode.textContent = room.code;
    setOpt('roomMode', room.mode);
    if (room.mode === 'eight') {
      room.target = null;
    } else {
      room.target = fillTargets('roomTarget', room.mode, room.target || (room.mode === 'four' ? '10' : '5'));
    }
    setOpt('roomFoul', room.foul);
    setOpt('roomCloth', room.cloth);
    setOpt('roomGuide', room.guide);
    setOpt('roomCue', S.cueSkin);
    syncRoomModeUI();
    openSheet('ovRoom');
  }
  function openSettings() {
    syncSensUI(); syncToggleUI();
    openSheet('ovSettings');
  }
  function openStats() {
    renderStatsSheet();
    openSheet('ovStats');
  }
  function openLayout() {
    var isThree = !!(S.config && S.config.mode === 'practice' && S.config.practiceType === 'three');
    var isEightPrac = !!(S.config && S.config.mode === 'practice' && S.config.practiceType === 'eight');
    var prs = el.ovLayout.querySelectorAll('[data-preset]');
    for (var i = 0; i < prs.length; i++) prs[i].disabled = !isThree;
    if (isEightPrac) {
      el.layoutKicker.textContent = '8-BALL RACK';
      el.layoutTitle.textContent = '8볼 랙';
      el.layoutHint.textContent = '8볼 연습은 턴·승패 없이 삼각 랙을 다시 세워(삼각 랙 리셋) 공을 넣어 볼 수 있어요. 공이 멈춘 뒤에 눌러요.';
      el.btnLayoutResetLabel.textContent = '↺ 삼각 랙 리셋';
      el.btnLayoutResetSub.textContent = '15공 삼각 랙을 처음 자리로';
    } else {
      el.layoutKicker.textContent = '3-CUSHION LAYOUT';
      el.layoutTitle.textContent = '3쿠션 배치';
      el.layoutHint.textContent = isThree
        ? '프리셋을 고르면 공이 그 자리로 옮겨져요. 공이 멈춘 뒤에 눌러요.'
        : '프리셋은 3구 연습 전용이에요. 지금은 배치 리셋·되돌리기만 쓸 수 있어요.';
      el.btnLayoutResetLabel.textContent = '↺ 배치 리셋';
      el.btnLayoutResetSub.textContent = '처음(초구) 자리로';
    }
    el.btnLayoutUndo.disabled = !(S.undoState && S.sim && S.sim.state === 'aim');
    openSheet('ovLayout');
  }
  function syncRoomFoulState() {
    var dis = room.mode === 'three' || room.mode === 'eight';
    el.roomFoul.setAttribute('aria-disabled', dis ? 'true' : 'false');
    var bs = el.roomFoul.querySelectorAll('.opt');
    for (var i = 0; i < bs.length; i++) bs[i].disabled = dis;
  }
  function openPractice() {
    setOpt('pracMode', prac.mode);
    setOpt('pracCloth', prac.cloth);
    setOpt('pracGuide', prac.guide);
    openSheet('ovPractice');
  }

  /* ── 시트 옵션 바인딩 ── */
  bindOpts('quickMode', function (v) {
    quick.mode = v;
    if (v === 'eight') { quick.target = null; }
    else { quick.target = fillTargets('quickTarget', v, v === 'four' ? '10' : '5'); }
    syncQuickModeUI();
  });
  bindOpts('quickTarget', function (v) {
    quick.target = v;
    el.quickCustomRow.hidden = v !== 'free';
  });
  bindOpts('roomMode', function (v) {
    room.mode = v;
    if (v === 'eight') { room.target = null; }
    else { room.target = fillTargets('roomTarget', v, v === 'four' ? '10' : '5'); }
    syncRoomModeUI();
  });
  bindOpts('roomTarget', function (v) {
    room.target = v;
    el.roomCustomRow.hidden = v !== 'free';
  });
  bindOpts('roomFoul', function (v) { room.foul = v; });
  bindOpts('roomCloth', function (v) { room.cloth = v; });
  bindOpts('roomGuide', function (v) { room.guide = v; });
  bindOpts('roomCue', function (v) { applyCueSkin(v); });
  bindOpts('pracMode', function (v) { prac.mode = v; });
  bindOpts('pracCloth', function (v) { prac.cloth = v; });
  bindOpts('pracGuide', function (v) { prac.guide = v; });
  bindOpts('aiMode', function (v) {
    aiCfg.mode = v;
    if (v === 'eight') aiCfg.target = null;
    else aiCfg.target = fillTargets('aiTarget', v, v === 'four' ? '10' : '5');
    syncAiModeUI();
  });
  bindOpts('aiDiff', function (v) { aiCfg.diff = v; syncAiModeUI(); });
  bindOpts('aiTarget', function (v) { aiCfg.target = v; syncAiModeUI(); });
  bindOpts('setSensPreset', function (v) { setSens(parseFloat(v)); });
  bindOpts('menuSensPreset', function (v) { setSens(parseFloat(v)); });
  bindOpts('setGuideLevel', function (v) { setGuideLevel(v); });
  bindOpts('menuGuideLevel', function (v) { setGuideLevel(v); });
  bindOpts('setKeepSpin', function (v) { setKeepSpin(v === 'on'); });
  bindOpts('menuKeepSpin', function (v) { setKeepSpin(v === 'on'); });
  bindOpts('menuTrail', function (v) { setTrailOn(v === 'on'); });
  bindOpts('menuPip', function (v) { setPipOn(v === 'on'); });
  bindOpts('menuCue', function (v) { applyCueSkin(v); });
  bindOpts('setTrail', function (v) { setTrailOn(v === 'on'); });
  bindOpts('setPip', function (v) { setPipOn(v === 'on'); });
  bindOpts('setCue', function (v) { applyCueSkin(v); });

  /* ── 조준 감도 슬라이더 (메뉴 · 빠른 설정 두 곳 동기화) ── */
  ['menuSens', 'setSens'].forEach(function (id) {
    if (!el[id]) return;
    el[id].addEventListener('input', function () { setSens(parseFloat(el[id].value)); });
    el[id].addEventListener('change', function () { setSens(parseFloat(el[id].value)); });
  });

  function bindStepper(minusId, plusId, inputId) {
    el[minusId].addEventListener('click', function () {
      el[inputId].value = String(clamp(readCustom(inputId) - 1, 1, 99));
    });
    el[plusId].addEventListener('click', function () {
      el[inputId].value = String(clamp(readCustom(inputId) + 1, 1, 99));
    });
    el[inputId].addEventListener('change', function () {
      el[inputId].value = String(readCustom(inputId));
    });
  }
  bindStepper('quickMinus', 'quickPlus', 'quickCustom');
  bindStepper('roomMinus', 'roomPlus', 'roomCustom');
  bindStepper('aiMinus', 'aiPlus', 'aiCustom');
  el.aiCustom.addEventListener('input', syncAiModeUI);
  el.aiCustom.addEventListener('change', syncAiModeUI);

  /* ── 시작 버튼 ── */
  el.mQuick.addEventListener('click', openQuick);
  el.mAI.addEventListener('click', openAI);
  el.mRoom.addEventListener('click', openRoom);
  el.mPractice.addEventListener('click', openPractice);

  document.querySelectorAll('[data-close]').forEach(function (b) {
    b.addEventListener('click', function () { closeSheet(); });
  });

  el.quickStart.addEventListener('click', function () {
    var t = getOpt('quickTarget');
    var is8 = quick.mode === 'eight';
    var target = is8 ? 0 : (t === 'free' ? readCustom('quickCustom') : parseInt(t, 10));
    startMatch({
      mode: quick.mode, target: target, foulRule: quick.mode === 'four' ? 'minus1' : 'none', cloth: 'blue', guide: true,
      names: ['플레이어 1', '플레이어 2'], roomCode: null
    });
  });

  el.roomStart.addEventListener('click', function () {
    var t = getOpt('roomTarget');
    var is8 = room.mode === 'eight';
    var target = is8 ? 0 : (t === 'free' ? readCustom('roomCustom') : parseInt(t, 10));
    var n1 = (el.roomP1.value || '').trim().slice(0, 10) || '플레이어 1';
    var n2 = (el.roomP2.value || '').trim().slice(0, 10) || '플레이어 2';
    startMatch({
      mode: room.mode, target: target, foulRule: room.mode === 'four' ? room.foul : 'none',
      cloth: room.cloth, guide: room.guide !== 'off', names: [n1, n2],
      roomCode: room.code
    });
  });

  el.aiStart.addEventListener('click', function () {
    var t = getOpt('aiTarget');
    var is8 = aiCfg.mode === 'eight';
    var target = is8 ? 0 : (t === 'free' ? readCustom('aiCustom') : parseInt(t, 10));
    startMatch({
      mode: aiCfg.mode, target: target, foulRule: aiCfg.mode === 'four' ? 'minus1' : 'none', cloth: 'blue', guide: true,
      names: ['나', 'AI ' + (AI_LABEL[aiCfg.diff] || '중급')], ai: aiCfg.diff, roomCode: null
    });
  });

  el.pracStart.addEventListener('click', function () {
    startMatch({
      mode: 'practice', practiceType: prac.mode, target: 0, foulRule: 'none',
      cloth: prac.cloth, guide: prac.guide !== 'off', names: ['연습', '연습'], roomCode: null
    });
  });

  el.btnCopyCode.addEventListener('click', function () {
    var code = room.code;
    var done = function () { toast('방 코드 복사됨 · ' + code, 'good', 1400); };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code).then(done, function () { toast('코드: ' + code, 'info', 1500); });
      } else toast('코드: ' + code, 'info', 1500);
    } catch (e) { toast('코드: ' + code, 'info', 1500); }
  });

  el.resAgain.addEventListener('click', function () {
    if (S.config) startMatch(JSON.parse(JSON.stringify(S.config)));
  });
  el.resHome.addEventListener('click', goTitle);

  /* ── 메뉴 ── */
  el.btnMenu.addEventListener('click', function () {
    el.btnMenuLayout.hidden = !(S.config && S.config.mode === 'practice');
    syncSensUI(); syncToggleUI();
    openSheet('ovMenu');
  });
  el.btnResume.addEventListener('click', closeSheet);
  el.btnMenuStats.addEventListener('click', openStats);
  el.btnMenuLayout.addEventListener('click', openLayout);
  if (el.btnMenuHelp) el.btnMenuHelp.addEventListener('click', function () { openSheet('ovHelp'); });
  $('mHelp').addEventListener('click', function () { openSheet('ovHelp'); });
  el.ovHelp.addEventListener('click', function (e) {
    var t = e.target.closest('[data-help]'); if (!t) return;
    Array.prototype.forEach.call(el.ovHelp.querySelectorAll('[data-help]'), function (b) { b.setAttribute('aria-selected', String(b === t)); });
    Array.prototype.forEach.call(el.ovHelp.querySelectorAll('[data-page]'), function (p) { p.hidden = p.getAttribute('data-page') !== t.getAttribute('data-help'); });
  });
  el.btnMenuHome.addEventListener('click', function () { goTitle(); });

  /* ── 무대 위 칩·버튼 ── */
  el.btnStats.addEventListener('click', openStats);
  el.btnSet.addEventListener('click', openSettings);
  el.statsClose.addEventListener('click', closeSheet);
  el.setClose.addEventListener('click', closeSheet);
  el.layoutClose.addEventListener('click', closeSheet);
  el.btnLayout.addEventListener('click', openLayout);
  el.btnUndo.addEventListener('click', function () { doUndo(); });
  el.btnLayoutUndo.addEventListener('click', function () { if (doUndo()) closeSheet(); });
  el.btnLayoutReset.addEventListener('click', function () { resetLayout(); closeSheet(); });
  el.ovLayout.querySelectorAll('[data-preset]').forEach(function (b) {
    b.addEventListener('click', function () { if (b.disabled) return; applyPreset(b.dataset.preset); closeSheet(); });
  });
  el.pipWrap.addEventListener('click', function () {
    if (S.screen !== 'game' || !S.sim) return;
    if (S.camMode !== 'top') { S.camMode = 'top'; syncCamUI(); }
  });
  el.btnPull.addEventListener('click', function () {
    if (S.screen !== 'game' || S.curSheet) return;
    if (!canShoot()) return;
    S.pullMode = !S.pullMode;
    if (S.pullMode) {
      S.spinZoom = false;
      toast('위쪽 60% 좌우 드래그 = 조준 · 아래쪽 40% 아래로 당기면 타격', 'info', 2400);
    }
    syncFloatUI();
  });
  el.btnFree.addEventListener('click', function () {
    if (!S.freeBall) return;
    if (!S.freeBall.moving) {
      S.freeBall.moving = true;
      toast('테이블을 눌러 수구를 옮겨요 (다른 공·포켓과 겹치면 안 돼요)', 'info', 2400);
    } else {
      S.freeBall = null;
      S.sim.lastResult = null;
      if (isEightSim()) autoAim();
      toast('프리볼 배치 완료', 'good', 1200);
    }
    syncFloatUI();
    syncPowerUI();
  });

  /* ── 독 버튼 ── */
  var CAM_CYCLE = ['top', 'aim', 'free'];   // v1.4: 탑 뷰(기본) → 조준 뷰(3D) → 자유 회전
  el.btnCam.addEventListener('click', function () {
    var i = CAM_CYCLE.indexOf(S.camMode);
    S.camMode = CAM_CYCLE[(i + 1) % CAM_CYCLE.length];
    syncCamUI();
  });
  el.btnGuide.addEventListener('click', function () {
    S.guide = !S.guide;
    syncGuideUI();
    updateGuide();
    if (S.config) S.config.guide = S.guide;
  });
  el.btnMute.addEventListener('click', function () {
    var m = !SFX.isMuted();
    SFX.setMuted(m);
    try { localStorage.setItem('billiards3d.muted', m ? '1' : '0'); } catch (e) {}
    if (!m) SFX.unlock();
    syncMuteUI();
  });

  /* ═══════════════════════════ 입력: 조준 드래그 · 당겨서 치기 ═══════════════════════════ */
  var aimDrag = null, orbitDrag = null;
  var activePtrs = new Map(), pinch = null;

  /* v1.3: 안전영역(홈 인디케이터)을 뺀 "실제로 당길 수 있는 아래 끝"까지의 거리로 기준 range를 계산한다.
   * 시작 위치와 무관하게 화면 아래 끝까지 당기면 항상 100%에 닿는다. */
  var _sabProbe = null;
  function safeBottomPx() {
    if (!_sabProbe) {
      _sabProbe = document.createElement('div');
      _sabProbe.style.cssText = 'position:fixed;left:0;bottom:0;width:1px;height:env(safe-area-inset-bottom,0px);visibility:hidden;pointer-events:none;';
      document.body.appendChild(_sabProbe);
    }
    var h = _sabProbe.offsetHeight || 0;
    if (!h) { try { h = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sab')) || 0; } catch (e) { h = 0; } }
    return h || 0;
  }
  function travelRange(startY, base) {
    var avail = (window.innerHeight - safeBottomPx() - 1) - startY;
    return clamp(Math.min(base, avail), 36, base);
  }
  function vibrate(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }

  /* % 말풍선: 손가락 위(목표 공·고스트볼을 가리는 자리) 대신 손가락 옆에 띄운다 */
  function placePullPct(clientX, clientY) {
    var rect = el.stage.getBoundingClientRect();
    var w = el.pullPct.offsetWidth || 54;
    var y = clamp(clientY - rect.top, 26, rect.height - 26);
    var left = clientX - rect.left + 18;
    if (left + w > rect.width - 6) {
      el.pullPct.classList.add('left');
      left = clientX - rect.left - 18;
      if (left - w < 6) left = w + 6;
    } else el.pullPct.classList.remove('left');
    el.pullPct.style.left = left + 'px';
    el.pullPct.style.top = y + 'px';
  }
  function pullRangePx() { return clamp(stageH * 0.24, 120, 220); }

  /* 당겨서 치기: 동적 range + 12px 무장 + 9%(표시 ceil과 일치) 임계 */
  function beginPull(e) {
    S.pullDrag = { id: e.pointerId, startY: e.clientY, x: e.clientX, y: e.clientY, range: travelRange(e.clientY, pullRangePx()), maxDy: 0 };
    S.aim.power = 0;
    placePullPct(e.clientX, e.clientY);
    syncPowerUI();
  }
  function updatePull(e) {
    if (!S.pullDrag) return;
    var dy = e.clientY - S.pullDrag.startY;
    if (dy < 0) { endPull(true); return; }   // 위로 밀면 취소(원위치 복귀)
    if (dy > S.pullDrag.maxDy) S.pullDrag.maxDy = dy;
    S.aim.power = clamp(dy / S.pullDrag.range, 0, 1);
    S.pullDrag.x = e.clientX; S.pullDrag.y = e.clientY;
    placePullPct(e.clientX, e.clientY);
    syncPowerUI();
  }
  function endPull(cancel) {
    if (!S.pullDrag) return;
    var d = S.pullDrag;
    var p = S.aim.power;
    S.pullDrag = null;
    el.pullPct.hidden = true;
    if (!cancel && d.maxDy >= ARM_PX && powerPct(p) >= POWER_MIN_PCT && canShoot()) {
      startStrike(p);
    } else {
      if (!cancel && p > 0 && d.maxDy >= 4) toast('조금 더 당겨야 칠 수 있어요 (9% 이상 · 12px 이상)', 'info', 1200);
      S.aim.power = 0;
      syncPowerUI(); syncFloatUI();
    }
  }

  function canvasStageFracY(e) {
    var r = el.stage.getBoundingClientRect();
    return (e.clientY - r.top) / Math.max(r.height, 1);
  }

  el.canvas.addEventListener('pointerdown', function (e) {
    SFX.unlock();
    if (S.screen !== 'game' || S.curSheet) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    activePtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { el.canvas.setPointerCapture(e.pointerId); } catch (err) {}
    if (S.spinZoom) closeSpinZoom();
    if (S.freeBall && S.freeBall.moving) { tryPlaceFreeBall(e); e.preventDefault(); return; }
    // 자유 회전: 두 손가락 = 핀치 줌
    if (S.camMode === 'free' && activePtrs.size >= 2) {
      var pts = []; activePtrs.forEach(function (v) { pts.push(v); });
      var d0 = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
      pinch = { d0: d0, dist0: S.orbit.dist };
      orbitDrag = null; aimDrag = null;
      if (S.pullDrag) endPull(true);
      e.preventDefault(); return;
    }
    if (S.pullMode) {
      if (!canShoot()) return;
      // 아래쪽 40%도 일단 조준으로 받고, 첫 움직임이 '아래로'일 때만 당기기로 전환한다.
      aimDrag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: false, canPull: canvasStageFracY(e) >= 0.6 };
    } else if (S.camMode === 'free') {
      orbitDrag = { id: e.pointerId, x: e.clientX, y: e.clientY, az: S.orbit.az, pol: S.orbit.pol };
    } else if (canShoot()) {
      aimDrag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: false };
    }
    e.preventDefault();
  });

  el.canvas.addEventListener('pointermove', function (e) {
    if (activePtrs.has(e.pointerId)) { var ap = activePtrs.get(e.pointerId); ap.x = e.clientX; ap.y = e.clientY; }
    if (pinch && S.camMode === 'free' && activePtrs.size >= 2) {
      var pts = []; activePtrs.forEach(function (v) { pts.push(v); });
      var d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
      S.orbit.dist = clamp(pinch.dist0 * pinch.d0 / d, 2.4, 5.6);
      e.preventDefault(); return;
    }
    if (orbitDrag && e.pointerId === orbitDrag.id) {
      var dx = e.clientX - orbitDrag.x, dy = e.clientY - orbitDrag.y;
      S.orbit.az = orbitDrag.az - dx * 0.0075;
      S.orbit.pol = clamp(orbitDrag.pol - dy * 0.006, 0.42, 1.38);
      return;
    }
    if (S.pullDrag && e.pointerId === S.pullDrag.id) {
      if (!canShoot()) { endPull(true); return; }
      updatePull(e);
      e.preventDefault();
      return;
    }
    if (aimDrag && e.pointerId === aimDrag.id) {
      if (!canShoot()) { aimDrag = null; return; }
      if (Math.abs(e.clientX - aimDrag.sx) > 6 || Math.abs(e.clientY - aimDrag.sy) > 6) aimDrag.moved = true;
      if (aimDrag.canPull) {
        var tx = e.clientX - aimDrag.sx, ty = e.clientY - aimDrag.sy;
        if (Math.hypot(tx, ty) < 8) { e.preventDefault(); return; }
        if (ty > Math.abs(tx) * 1.2) {
          beginPull({ pointerId: aimDrag.id, clientX: aimDrag.sx, clientY: aimDrag.sy });
          aimDrag = null; updatePull(e); e.preventDefault(); return;
        }
        aimDrag.canPull = false;
      }
      var turn = aimTurnPx(aimDrag.x, aimDrag.y, e.clientX, e.clientY);
      aimDrag.x = e.clientX; aimDrag.y = e.clientY;
      // 감도: 1.0× = 0.15°/px, 기본 0.5× = 0.075°/px
      S.aim.angle += turn * radPerPx();
      if (S.aim.angle > Math.PI * 3) S.aim.angle -= Math.PI * 2;
      if (S.aim.angle < -Math.PI * 3) S.aim.angle += Math.PI * 2;
      e.preventDefault();
    }
  });

  /* 탑뷰: 수구를 중심으로 다이얼처럼 돌린다(상하·좌우 어느 방향 드래그든 먹힘). 그 외 시점: 좌우 드래그. */
  function aimTurnPx(x0, y0, x1, y1) {
    var dx = x1 - x0, dy = y1 - y0;
    if (S.camMode !== 'top') return dx;
    var cue = S.sim.cueBall(), r = el.canvas.getBoundingClientRect();
    _tmpA.set(cue.x, T.R, cue.z).project(camera);
    var rx = (x0 + x1) / 2 - (r.left + (_tmpA.x + 1) / 2 * r.width);
    var ry = (y0 + y1) / 2 - (r.top + (1 - _tmpA.y) / 2 * r.height);
    var len = Math.hypot(rx, ry);
    return len > 24 ? (rx * dy - ry * dx) / len : dx;
  }

  function endCanvasDrag(e) {
    activePtrs.delete(e.pointerId);
    if (activePtrs.size < 2) pinch = null;
    if (S.pullDrag && e.pointerId === S.pullDrag.id) { endPull(e.type === 'pointercancel'); return; }
    if (orbitDrag && e.pointerId === orbitDrag.id) orbitDrag = null;
    if (aimDrag && e.pointerId === aimDrag.id) {
      var wasTap = e.type === 'pointerup' && !aimDrag.moved && (performance.now() - aimDrag.t) < 420;
      aimDrag = null;
      if (wasTap && canShoot() && S.camMode !== 'free') tapToAim(e);
    }
  }
  el.canvas.addEventListener('pointerup', endCanvasDrag);
  el.canvas.addEventListener('pointercancel', endCanvasDrag);

  /* 테이블을 짧게 탭하면 그 지점을 향해 바로 조준 (Tap to Aim) */
  function tapToAim(e) {
    if (!S.sim || S.sim.state !== 'aim') return;
    var rect = el.canvas.getBoundingClientRect();
    _ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    _ray.setFromCamera(_ndc, camera);
    if (!_ray.ray.intersectPlane(_plane, _hitP)) return;
    if (Math.abs(_hitP.x) > T.halfX + 0.08 || Math.abs(_hitP.z) > T.halfZ + 0.08) return;
    var cue = S.sim.cueBall();
    var dx = _hitP.x - cue.x, dz = _hitP.z - cue.z;
    if (Math.hypot(dx, dz) < 0.14) return;
    S.aim.angle = Math.atan2(dz, dx);
  }

  el.canvas.addEventListener('wheel', function (e) {
    if (S.camMode !== 'free' || S.screen !== 'game') return;
    S.orbit.dist = clamp(S.orbit.dist + e.deltaY * 0.0022, 2.4, 5.6);
    e.preventDefault();
  }, { passive: false });

  /* ── 미세 조준 버튼 (◀ ▶) — v1.4: 탭 0.1°, 꾹 누르면 초미세 0.8°/s에서 점점 가속(최대 14°/s) ── */
  function bindHold(btn, dir) {
    btn.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      SFX.unlock();
      if (!canShoot()) return;
      try { btn.setPointerCapture(e.pointerId); } catch (err) {}
      S.aim.angle += dir * FINE_TAP_DEG * Math.PI / 180;   // 탭 한 번 = 0.1°
      S.aimHold = { dir: dir, t: 0, id: e.pointerId };
    });
    var stop = function (e) { if (S.aimHold && S.aimHold.dir === dir) S.aimHold = null; };
    btn.addEventListener('pointerup', stop);
    btn.addEventListener('pointercancel', stop);
    btn.addEventListener('lostpointercapture', stop);
  }
  bindHold(el.aimLeft, -1);
  bindHold(el.aimRight, 1);

  /* ═══════════════════════════ 입력: 파워 바(세로) · 가로 파워 레일 ═══════════════════════════ */
  function powerPointerDown(target, e, type) {
    if (!canShoot()) return false;
    var startY = e.clientY, range;
    if (type === 'rail') {
      var rr = el.powerRail.getBoundingClientRect();
      range = clamp(rr.bottom - startY, 36, rr.height);
    } else {
      range = travelRange(startY, clamp(window.innerHeight * 0.19, 96, 190));
    }
    S.powerDrag = { id: e.pointerId, startY: startY, range: range, type: type, maxDy: 0 };
    S.aim.power = 0;
    try { target.setPointerCapture(e.pointerId); } catch (err) {}
    syncPowerUI();
    return true;
  }
  function powerPointerMove(e) {
    if (!S.powerDrag || e.pointerId !== S.powerDrag.id) return false;
    if (!canShoot()) { S.powerDrag = null; S.aim.power = 0; syncPowerUI(); return false; }
    var dy = e.clientY - S.powerDrag.startY;
    if (dy < 0) { // 원위치 위로 되돌리면 취소
      S.powerDrag = null; S.aim.power = 0; syncPowerUI(); return false;
    }
    if (dy > S.powerDrag.maxDy) S.powerDrag.maxDy = dy;
    S.aim.power = clamp(dy / S.powerDrag.range, 0, 1);
    syncPowerUI();
    return true;
  }
  function endPower(e, cancel) {
    if (!S.powerDrag || e.pointerId !== S.powerDrag.id) return;
    var d = S.powerDrag;
    var p = S.aim.power;
    S.powerDrag = null;
    if (!cancel && e.type === 'pointerup' && d.maxDy >= ARM_PX && powerPct(p) >= POWER_MIN_PCT && canShoot()) {
      startStrike(p);
    } else {
      if (!cancel && e.type === 'pointerup' && p > 0 && canShoot() && d.maxDy >= 4) toast('조금 더 당겨야 칠 수 있어요 (9% 이상 · 12px 이상)', 'info', 1100);
      S.aim.power = 0;
      syncPowerUI();
    }
  }
  el.powerBar.addEventListener('pointerdown', function (e) {
    SFX.unlock();
    if (isLandscapeRail()) return; // 가로에서는 우측 세로 레일이 입력 담당, 하단 바는 % 미터
    if (powerPointerDown(el.powerBar, e, 'bar')) e.preventDefault();
  });
  el.powerBar.addEventListener('pointermove', function (e) { if (powerPointerMove(e)) e.preventDefault(); });
  el.powerBar.addEventListener('pointerup', function (e) { endPower(e, false); });
  el.powerBar.addEventListener('pointercancel', function (e) { endPower(e, true); });

  if (el.powerRail) {
    el.powerRail.addEventListener('pointerdown', function (e) {
      SFX.unlock();
      if (powerPointerDown(el.powerRail, e, 'rail')) e.preventDefault();
    });
    el.powerRail.addEventListener('pointermove', function (e) { if (powerPointerMove(e)) e.preventDefault(); });
    el.powerRail.addEventListener('pointerup', function (e) { endPower(e, false); });
    el.powerRail.addEventListener('pointercancel', function (e) { endPower(e, true); });
  }
  function powerKey(e) {
    if (!canShoot()) return;
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') { S.aim.power = clamp(S.aim.power + 0.06, 0, 1); syncPowerUI(); e.preventDefault(); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') { S.aim.power = clamp(S.aim.power - 0.06, 0, 1); syncPowerUI(); e.preventDefault(); }
    else if (e.key === 'Enter' || e.key === ' ') { if (powerPct(S.aim.power) >= POWER_MIN_PCT) startStrike(S.aim.power); e.preventDefault(); }
  }
  el.powerBar.addEventListener('keydown', powerKey);
  if (el.powerRail) el.powerRail.addEventListener('keydown', powerKey);

  /* ═══════════════════════════ 입력: 당점 미니 볼 · 확대 패드 (v1.4: rAF 연속 부동소수점 1:1 추적) ═══════════════════════════ */
  var spinDrag = null, spinTap = null, zoomDrag = null;
  var spinPending = null;            // 다음 frame()에서 반영할 최신 포인터 좌표 {rect, x, y}
  var SPIN_UI_R = 0.38;              // spinDot 시각 반경(볼 지름의 38% — CSS 의 left:50+side*38% 와 동일) → 손가락과 도트 1:1
  /* 반올림·스냅·데드존 없이 연속 실수 좌표로 원(반경 1) 안에 clamp */
  function applySpinFromRect(rect, clientX, clientY) {
    var cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2, range = rect.width * SPIN_UI_R;
    var sx = (clientX - cx) / range, sy = (clientY - cy) / range;
    var top = -sy, side = sx;
    var m = Math.sqrt(top * top + side * side);
    if (m > 1) { top /= m; side /= m; }
    S.aim.top = top;
    S.aim.side = side;
  }
  function queueSpin(rect, e) { spinPending = { rect: rect, x: e.clientX, y: e.clientY }; }
  function flushSpin() {
    if (!spinPending) return;
    var p = spinPending; spinPending = null;
    applySpinFromRect(p.rect, p.x, p.y);
    syncSpinUI();
  }
  function openSpinZoom() {
    if (S.screen !== 'game' || !S.sim || S.sim.state !== 'aim' || S.curSheet || S.coachStep >= 0) return;
    S.spinZoom = true; syncFloatUI(); syncSpinUI();
  }
  function closeSpinZoom() { if (!S.spinZoom) return; S.spinZoom = false; syncFloatUI(); }
  el.spinPad.addEventListener('pointerdown', function (e) {
    SFX.unlock();
    if (S.screen !== 'game' || !S.sim || S.sim.state !== 'aim' || S.curSheet) return;
    spinTap = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
    try { el.spinPad.setPointerCapture(e.pointerId); } catch (err) {}
    e.preventDefault();
  });
  el.spinPad.addEventListener('pointermove', function (e) {
    if (!spinTap || e.pointerId !== spinTap.id) return;
    if (!spinTap.moved) {
      if (Math.hypot(e.clientX - spinTap.x, e.clientY - spinTap.y) < 5) return;
      if (!canShoot()) { spinTap = null; return; }
      spinTap.moved = true;
      spinDrag = { id: e.pointerId, rect: el.spinBall.getBoundingClientRect() };
    }
    queueSpin(spinDrag.rect, e);   // rAF(frame)에서 한 번에 반영 → 끊김 없이 매끈하게
    e.preventDefault();
  });
  function endSpin(e) {
    if (spinTap && e.pointerId === spinTap.id) {
      var tap = e.type === 'pointerup' && !spinTap.moved;
      if (spinDrag) flushSpin();
      spinTap = null; spinDrag = null;
      if (tap) openSpinZoom();
    }
  }
  el.spinPad.addEventListener('pointerup', endSpin);
  el.spinPad.addEventListener('pointercancel', endSpin);
  el.spinPad.addEventListener('dblclick', function () {
    S.aim.top = 0; S.aim.side = 0; syncSpinUI();
  });
  el.spinPad.addEventListener('keydown', function (e) {
    if (S.screen !== 'game' || !S.sim || S.sim.state !== 'aim') return;
    var k = e.key;
    if (k === 'ArrowUp') S.aim.top = clamp(S.aim.top + 0.25, -1, 1);
    else if (k === 'ArrowDown') S.aim.top = clamp(S.aim.top - 0.25, -1, 1);
    else if (k === 'ArrowLeft') S.aim.side = clamp(S.aim.side - 0.25, -1, 1);
    else if (k === 'ArrowRight') S.aim.side = clamp(S.aim.side + 0.25, -1, 1);
    else if (k === 'Escape' || k === '0') { S.aim.top = 0; S.aim.side = 0; }
    else return;
    syncSpinUI();
    e.preventDefault();
  });

  /* 확대 패드(1.6배): 미니 볼을 짧게 탭하면 종이쪽지처럼 열린다 — 미니 볼과 같은 rAF 연속 추적 */
  if (el.zoomBall) {
    el.zoomBall.addEventListener('pointerdown', function (e) {
      SFX.unlock();
      if (!S.sim || S.sim.state !== 'aim' || S.curSheet) return;
      zoomDrag = { id: e.pointerId, rect: el.zoomBall.getBoundingClientRect() };
      try { el.zoomBall.setPointerCapture(e.pointerId); } catch (err) {}
      applySpinFromRect(zoomDrag.rect, e.clientX, e.clientY); syncSpinUI();
      e.preventDefault();
    });
    el.zoomBall.addEventListener('pointermove', function (e) {
      if (!zoomDrag || e.pointerId !== zoomDrag.id) return;
      queueSpin(zoomDrag.rect, e);
      e.preventDefault();
    });
    var endZoom = function (e) {
      if (zoomDrag && e.pointerId === zoomDrag.id) { flushSpin(); zoomDrag = null; }
    };
    el.zoomBall.addEventListener('pointerup', endZoom);
    el.zoomBall.addEventListener('pointercancel', endZoom);
  }
  if (el.spinZoomClose) el.spinZoomClose.addEventListener('click', closeSpinZoom);
  if (el.spinReset) el.spinReset.addEventListener('click', function () { S.aim.top = 0; S.aim.side = 0; syncSpinUI(); });
  if (el.spinKeep) el.spinKeep.addEventListener('click', function () { setKeepSpin(!S.keepSpin); });

  /* ═══════════════════════════ 온보딩 코치마크 (종이쪽지 3스텝) ═══════════════════════════ */
  var COACH_STEPS = [
    { title: '조준', text: '위에서 볼 때는 수구 둘레를 돌리듯 드래그해 조준해요. ◀ ▶ 버튼은 한 번에 0.1° 미세 조준, 꾸욱 누르면 점점 빠르게 돌아가요. 테이블을 짧게 탭하면 그쪽으로 바로 조준돼요.' },
    { title: '파워', text: '파워 바(가로에선 오른쪽 세로 레일)를 ↓ 당겼다 놓으면 공을 쳐요. [당겨서 치기]를 켜면 드래그는 조준이고, 아래쪽 40%에서 곧장 아래로 끌면 당기기예요.' },
    { title: '당점', text: '왼쪽 미니 볼의 빨간 점을 끌어 위·아래·좌·우 회전을 줘요. 볼을 탭하면 1.6배 확대 패드가 열려요.' }
  ];
  var coachTimer = 0;
  function coachSpotRect(step) {
    if (step === 0) {
      var sr = el.stage.getBoundingClientRect();
      return { left: sr.left + sr.width * 0.16, top: sr.top + sr.height * 0.30, width: sr.width * 0.68, height: sr.height * 0.36 };
    }
    var target = step === 1 ? ((isLandscapeRail() && el.powerRail) ? el.powerRail : el.powerBar) : el.spinBall;
    var r = target.getBoundingClientRect();
    return { left: r.left - 8, top: r.top - 8, width: r.width + 16, height: r.height + 16 };
  }
  function layoutCoach() {
    if (S.coachStep < 0) return;
    var sp = coachSpotRect(S.coachStep);
    el.coachSpot.style.left = sp.left + 'px'; el.coachSpot.style.top = sp.top + 'px';
    el.coachSpot.style.width = sp.width + 'px'; el.coachSpot.style.height = sp.height + 'px';
    var nh = el.coachNote.offsetHeight;
    if (isLandscapeRail()) {
      el.coachNote.style.left = '8px';
      el.coachNote.style.top = Math.max(6, Math.min(window.innerHeight - nh - 8, 56)) + 'px';
      el.coachNote.style.bottom = 'auto';
      el.coachNote.style.transform = 'rotate(-.5deg)';
    } else if (S.coachStep === 0) {
      var sr2 = el.stage.getBoundingClientRect();
      el.coachNote.style.left = '50%'; el.coachNote.style.transform = 'translateX(-50%) rotate(-.5deg)';
      el.coachNote.style.top = Math.max(8, sr2.top + 10) + 'px'; el.coachNote.style.bottom = 'auto';
    } else {
      var dockR = el.dock.getBoundingClientRect();
      el.coachNote.style.left = '50%'; el.coachNote.style.transform = 'translateX(-50%) rotate(-.5deg)';
      el.coachNote.style.bottom = (window.innerHeight - dockR.top + 12) + 'px'; el.coachNote.style.top = 'auto';
    }
  }
  function renderCoach() {
    if (S.coachStep < 0) { el.coach.hidden = true; return; }
    var st = COACH_STEPS[S.coachStep];
    el.coach.hidden = false;
    el.coachStep.textContent = (S.coachStep + 1) + ' / ' + COACH_STEPS.length;
    el.coachTitle.textContent = st.title;
    el.coachText.textContent = st.text;
    el.coachNext.textContent = S.coachStep === COACH_STEPS.length - 1 ? '알겠어요, 시작!' : '다음';
    layoutCoach();
  }
  function startCoach() {
    if (S.screen !== 'game' || !S.sim) return;
    if (S.pullDrag) endPull(true);
    if (S.powerDrag) { S.powerDrag = null; S.aim.power = 0; syncPowerUI(); }
    S.coachStep = 0; S.spinZoom = false; S.pullMode = false;
    renderCoach(); syncFloatUI();
  }
  function persistCoach() {
    S.coachSeen = true;
    try { localStorage.setItem('billiards3d.coach', '1'); } catch (e) {}
  }
  function hideCoach() {
    S.coachStep = -1; el.coach.hidden = true;
    syncFloatUI(); syncPowerUI();
  }
  function coachNext() {
    if (S.coachStep >= COACH_STEPS.length - 1) { persistCoach(); hideCoach(); return; }
    S.coachStep++; renderCoach();
  }
  function maybeShowCoach() {
    if (S.coachSeen) return;
    clearTimeout(coachTimer);
    coachTimer = setTimeout(function () {
      if (S.screen === 'game' && S.sim && !S.curSheet && S.coachStep < 0) startCoach();
    }, 260);
  }
  if (el.coachNext) el.coachNext.addEventListener('click', coachNext);
  if (el.coachNever) el.coachNever.addEventListener('click', function () { persistCoach(); hideCoach(); });
  if (el.coachClose) el.coachClose.addEventListener('click', hideCoach);
  window.addEventListener('resize', function () { if (S.coachStep >= 0) setTimeout(layoutCoach, 30); });

  /* 키보드: 데스크톱 조준 (← →) */
  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented) return;
    if (S.screen !== 'game' || S.curSheet) return;
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (!canShoot()) return;
    if (e.key === 'ArrowLeft') { S.aim.angle -= ARROW_KEY_DEG * Math.PI / 180; e.preventDefault(); }
    else if (e.key === 'ArrowRight') { S.aim.angle += ARROW_KEY_DEG * Math.PI / 180; e.preventDefault(); }
  });

  /* ═══════════════════════════ 프리볼 (파울 뒤 수구 옮기기) ═══════════════════════════ */
  var _ray = new THREE.Raycaster(), _ndc = new THREE.Vector2();
  var _plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -T.R), _hitP = new THREE.Vector3();
  function tryPlaceFreeBall(e) {
    if (!S.sim || S.sim.state !== 'aim') return;
    var rect = el.canvas.getBoundingClientRect();
    _ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    _ray.setFromCamera(_ndc, camera);
    if (!_ray.ray.intersectPlane(_plane, _hitP)) return;
    var R = T.R, lx = T.halfX - R, lz = T.halfZ - R;
    var x = clamp(_hitP.x, -lx, lx), z = clamp(_hitP.z, -lz, lz);
    var cue = S.sim.cueBall(), i, it, minD = 2 * R + 0.004;
    for (it = 0; it < 16; it++) {
      var pushed = false;
      for (i = 0; i < S.sim.balls.length; i++) {
        var b = S.sim.balls[i];
        if (b === cue || b.pocketed) continue;
        var dx = x - b.x, dz = z - b.z, d = Math.hypot(dx, dz);
        if (d < minD) {
          if (d < 1e-5) { dx = 1; dz = 0; d = 1; }
          x = b.x + dx / d * minD; z = b.z + dz / d * minD; pushed = true;
        }
      }
      x = clamp(x, -lx, lx); z = clamp(z, -lz, lz);
      if (!pushed) break;
    }
    var ok = true;
    for (i = 0; i < S.sim.balls.length; i++) {
      var bb = S.sim.balls[i]; if (bb === cue || bb.pocketed) continue;
      if (Math.hypot(x - bb.x, z - bb.z) < 2 * R - 1e-6) { ok = false; break; }
    }
    if (ok && isEightSim()) {
      for (i = 0; i < BP.POCKETS.length; i++) {
        var pk = BP.POCKETS[i];
        if (Math.hypot(x - pk.x, z - pk.z) < pk.r + R * 0.55) { ok = false; break; }
      }
    }
    if (!ok) { toast('다른 공·포켓과 겹치지 않는 자리로 옮겨요', 'info', 1300); return; }
    cue.x = x; cue.z = z; cue.vx = 0; cue.vz = 0;
    cue.top = 0; cue.side = 0;
    S.sim.lastResult = null;
  }

  /* ═══════════════════════════ 미니 탑뷰 (PiP) ═══════════════════════════ */
  var pipCtx = el.pip ? el.pip.getContext('2d') : null;
  function pipRound(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
  }
  function drawPip() {
    if (!pipCtx || el.pipWrap.hidden) return;
    var sim = S.sim; if (!sim) return;
    var W = el.pip.width, H = el.pip.height, m = 5, ctx = pipCtx;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#2a1a0d'; pipRound(ctx, 0, 0, W, H, 12); ctx.fill();
    var cloth = CLOTHS[S.clothKey] || CLOTHS.blue;
    ctx.fillStyle = cloth.base; ctx.fillRect(m, m, W - 2 * m, H - 2 * m);
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1; ctx.strokeRect(m + 0.5, m + 0.5, W - 2 * m - 1, H - 2 * m - 1);
    var s = (W - 2 * m) / (T.halfX * 2);
    function px(x) { return W / 2 + x * s; }
    function py(z) { return H / 2 + z * s; }
    var eightPip = isEightSim();
    if (eightPip) {
      ctx.fillStyle = '#05070a';
      for (var pp = 0; pp < BP.POCKETS.length; pp++) {
        var pk = BP.POCKETS[pp];
        ctx.beginPath(); ctx.arc(px(pk.x), py(pk.z), pk.kind === 'corner' ? 5 : 4, 0, Math.PI * 2); ctx.fill();
      }
    }
    if (S.trailOn && S.trail.length > 1) {
      ctx.strokeStyle = 'rgba(251,191,36,.6)'; ctx.lineWidth = 1.5; ctx.beginPath();
      for (var ti = 0; ti < S.trail.length; ti++) {
        var tp = S.trail[ti];
        if (ti === 0) ctx.moveTo(px(tp.x), py(tp.z)); else ctx.lineTo(px(tp.x), py(tp.z));
      }
      ctx.stroke();
    }
    if (sim.state === 'aim') {
      var pr = sim.predict(S.aim.view, { top: S.aim.top, side: S.aim.side });
      if (pr.segments.length) {
        var s0 = pr.segments[0];
        ctx.strokeStyle = 'rgba(248,250,252,.9)'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(px(s0.x1), py(s0.z1)); ctx.lineTo(px(s0.x2), py(s0.z2)); ctx.stroke();
      }
      if (pr.obj) {
        var oe = clampToTable(pr.obj.x1, pr.obj.z1, pr.obj.x2, pr.obj.z2);
        ctx.strokeStyle = 'rgba(251,191,36,.95)'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(px(pr.obj.x1), py(pr.obj.z1)); ctx.lineTo(px(oe[0]), py(oe[1])); ctx.stroke();
      }
      if (pr.ghost) {
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(px(pr.ghost.x), py(pr.ghost.z), Math.max(4, T.R * s), 0, Math.PI * 2); ctx.stroke();
      }
      if (pr.pocket != null && pr.end) {
        ctx.strokeStyle = '#FBBF24'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(px(pr.end.x), py(pr.end.z), 4.5, 0, Math.PI * 2); ctx.stroke();
      }
    }
    for (var i = 0; i < sim.balls.length; i++) {
      var b = sim.balls[i];
      if (b.pocketed) continue;
      var col = b.color === 'white' ? '#F4F0E5' : b.color === 'yellow' ? '#F2B81E' : b.color === 'red' ? '#DC2626' : (b.num === 0 ? '#F4F0E5' : POOL_COLOR[b.num]);
      var rr = Math.max(5, T.R * s * 1.15);
      ctx.beginPath(); ctx.arc(px(b.x), py(b.z), rr, 0, Math.PI * 2);
      if (eightPip && b.kind === 'object') {
        if (b.num === 8) {
          ctx.fillStyle = '#17181c'; ctx.fill();
          ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.stroke();
        } else if (b.group === 'stripe') {
          ctx.fillStyle = '#F4F0E5'; ctx.fill();
          ctx.lineWidth = 2.2; ctx.strokeStyle = col; ctx.stroke();
          ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.stroke();
        } else {
          ctx.fillStyle = col; ctx.fill();
          ctx.lineWidth = 1.1; ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.stroke();
        }
      } else {
        ctx.fillStyle = col; ctx.fill();
        ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.stroke();
      }
    }
  }

  /* ═══════════════════════════ 프레임 루프 ═══════════════════════════ */
  var _last = 0;
  var _v2 = new THREE.Vector3();

  function updateAimSmoothing(dt) {
    if (S.ai) return; // AI 턴에는 AI가 직접 조준각을 애니메이션한다
    var d = S.aim.angle - S.aim.view;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    if (Math.abs(d) < 0.00003) { S.aim.view = S.aim.angle; return; }
    S.aim.view += d * (1 - Math.exp(-dt * 24));
  }

  function updateBalls(dt) {
    var sim = S.sim;
    if (!sim) return;
    for (var i = 0; i < sim.balls.length; i++) {
      var b = sim.balls[i];
      var rec = ballMap.get(b.uid);
      if (!rec) continue;
      if (b.pocketed) {
        // 포켓으로 낙하 중
        var sk = null;
        for (var s = 0; s < sinks.length; s++) if (sinks[s].uid === b.uid) { sk = sinks[s]; break; }
        if (sk) {
          sk.t += dt;
          var p = Math.min(sk.t / sk.dur, 1);
          var e = p * p * (3 - 2 * p);
          var sx = sk.x0 + (sk.px - sk.x0) * e, sz = sk.z0 + (sk.pz - sk.z0) * e;
          rec.mesh.visible = true;
          rec.mesh.position.set(sx, T.R - e * (T.R + 0.085), sz);
          rec.mesh.scale.setScalar(1 - 0.26 * e);
          rec.mesh.rotateX(dt * 7 * (p < 0.8 ? 1 : 0));
          rec.blob.visible = p < 0.2;
          if (rec.blob.visible) rec.blob.position.set(sx, 0.0016, sz);
          if (p >= 1) {
            rec.mesh.visible = false; rec.blob.visible = false; rec.hidden = true; rec.mesh.scale.setScalar(1);
            sinks = sinks.filter(function (s2) { return s2.uid !== b.uid; });
          }
        } else if (!rec.hidden) {
          rec.mesh.visible = false; rec.blob.visible = false; rec.hidden = true;
        }
        continue;
      }
      // 테이블 위의 공(낙하 중이었다가 되살아난 수구 포함)
      if (rec.hidden || !rec.mesh.visible) {
        var had = false;
        for (var s3 = 0; s3 < sinks.length; s3++) if (sinks[s3].uid === b.uid) had = true;
        if (had) sinks = sinks.filter(function (s4) { return s4.uid !== b.uid; });
        rec.mesh.visible = true; rec.blob.visible = true; rec.mesh.scale.setScalar(1); rec.hidden = false;
      }
      rec.mesh.position.set(b.x, T.R, b.z);
      rec.blob.position.set(b.x, 0.0016, b.z);
      var sp = Math.sqrt(b.wx * b.wx + b.wz * b.wz);   // 끌어치기면 진행 반대로 돈다
      if (sp > 0.002 && dt > 0) {
        // 구름 회전: ω = (-vz, 0, vx)/R
        _v.set(-b.wz / sp, 0, b.wx / sp);
        _q.setFromAxisAngle(_v, (sp * dt) / T.R);
        rec.mesh.quaternion.premultiply(_q);
        if (b.side) {
          _q.setFromAxisAngle(_up, b.side * 5 * dt);
          rec.mesh.quaternion.premultiply(_q);
        }
      }
    }
  }

  function updateCue(dt) {
    var sim = S.sim;
    var show = !!(sim && S.screen === 'game' && !S.curSheet && (sim.state === 'aim' || S.striking || S.follow));
    cueGroup.visible = show;
    if (cueMats) cueMats.tip.emissiveIntensity = 0;
    if (!show) return;
    var cueBall = sim.cueBall();
    var dir = _v2.set(Math.cos(S.aim.view), 0, Math.sin(S.aim.view)).clone();
    var pull;
    if (S.striking) {
      var p = Math.min(S.striking.t / S.striking.dur, 1);
      var pw = S.striking.power, top = pw * PULL_MAX + 0.06 * pw;
      if (p < 0.45) pull = pw * PULL_MAX + 0.06 * pw * Math.sin(p / 0.45 * Math.PI / 2);
      else { var q = (p - 0.45) / 0.55, e = q * q * q; pull = top * (1 - e) - 0.022 * e; }
    } else if (S.follow) {
      var fp = Math.min(S.follow.t / S.follow.dur, 1);
      // 팔로우스루(앞으로 살짝 더) → 리코일(제자리로)
      pull = -0.022 - 0.12 * S.follow.power * (fp < 0.35 ? 1 - Math.pow(1 - fp / 0.35, 3) : 1 - 0.7 * (fp - 0.35) / 0.65);
    } else {
      pull = (S.aim.power || 0) * PULL_MAX;
    }
    var reach = T.R + 0.012 + pull + 0.006;
    var jitter = 0;
    if (S.pullDrag && S.aim.power > 0.03) {
      // 당기는 동안 미세 떨림 + 팁 글로우(차징)
      var tnow = performance.now() * 0.001;
      jitter = Math.sin(tnow * 56) * 0.0014 * S.aim.power;
      if (cueMats) { cueMats.tip.emissive.setHex(0x9fd8ff); cueMats.tip.emissiveIntensity = 0.4 + 1.6 * S.aim.power; }
    }
    var rx = -dir.z, rz = dir.x;
    cueGroup.position.set(cueBall.x - dir.x * reach + rx * jitter, T.R + 0.004, cueBall.z - dir.z * reach + rz * jitter);
    _tmpA.copy(cueGroup.position).add(dir);
    cueGroup.lookAt(_tmpA);
    cueGroup.rotateX(0.085);
  }

  function updateSpinMark() {
    var sim = S.sim;
    var on = !!(sim && sim.state === 'aim' && S.screen === 'game' && !S.curSheet && (Math.abs(S.aim.top) > 0.01 || Math.abs(S.aim.side) > 0.01));
    spinMark.visible = on;
    if (!on) return;
    var cb = sim.cueBall();
    var ds = Math.cos(S.aim.view), dzs = Math.sin(S.aim.view);
    var rxs = -dzs, rzs = ds;
    var kx = -ds + rxs * S.aim.side * 0.78, ky = S.aim.top * 0.78, kz = -dzs + rzs * S.aim.side * 0.78;
    var kl = Math.sqrt(kx * kx + ky * ky + kz * kz) || 1;
    spinMark.position.set(cb.x + (kx / kl) * T.R * 1.035, Math.max(T.R * 0.22, T.R + (ky / kl) * T.R * 1.035), cb.z + (kz / kl) * T.R * 1.035);
    spinMark.lookAt(camera.position);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    if (!_last) _last = now;
    var dt = Math.min((now - _last) / 1000, 0.25);
    _last = now;
    if (dt < 0) dt = 0;

    flushSpin();          // v1.4: 당점 드래그 — 프레임당 한 번, 연속 좌표로 반영
    updateAimSmoothing(dt);
    updateAi(dt);

    // 스트라이크·팔로우스루·임팩트 펄스
    if (S.striking) {
      S.striking.t += dt;
      if (S.striking.t >= S.striking.dur) doShoot(S.striking.power);
    }
    if (S.follow) {
      S.follow.t += dt;
      if (S.follow.t >= S.follow.dur) S.follow = null;
    }
    updatePulse(dt);
    updateFx(dt);

    // 물리 + 잔상 샘플
    if (S.sim && S.sim.state === 'rolling' && !S.curSheet) {
      S.sim.advance(dt);
      sampleTrail();
    }

    // 미세 조준 ◀ ▶ 꾹 누름 (v1.4: 0.18초 뒤부터 0.8°/s → 최대 14°/s로 부드럽게 가속)
    if (S.aimHold) {
      if (!canShoot()) S.aimHold = null;
      else {
        S.aimHold.t += dt;
        if (S.aimHold.t > FINE_HOLD_DELAY) {
          var hh = S.aimHold.t - FINE_HOLD_DELAY;
          var dps = FINE_HOLD_START_DEG + (FINE_HOLD_MAX_DEG - FINE_HOLD_START_DEG) * (1 - Math.exp(-hh / FINE_HOLD_TAU));
          var rate = S.aimHold.dir * dps * Math.PI / 180 * dt;
          if (S.camMode === 'free') {
            var cue = S.sim.cueBall();
            var deriv = snDeriv(cue, S.aim.view);
            if (Math.abs(deriv) > 0.05) S.aim.angle += (-rate) / deriv;
            else S.aim.angle += rate;
          } else {
            S.aim.angle += rate;
          }
        }
      }
    }

    updateBalls(dt);
    updateCue(dt);
    updateSpinMark();
    updateGuide();
    updateCamera(dt);
    renderTrail();
    drawPip();

    if (S.sim) {
      updateCushionPill();
      if (S.sim.state !== 'rolling') {
        var en = canShoot();
        if (el.powerBar.classList.contains('disabled') === en && !S.powerDrag) setPowerEnabled(en);
      }
    }
    renderer.render(scene, camera);
  }

  // 화면상 NDC 각도의 θ 미분 (자유 회전 카메라에서 좌우 버튼 방향 보정)
  function snDeriv(cue, theta) {
    function ang(t) {
      _tmpA.set(cue.x + Math.cos(t) * 0.4, 0.02, cue.z + Math.sin(t) * 0.4).project(camera);
      return Math.atan2(_tmpA.y, _tmpA.x);
    }
    var a0 = ang(theta), a1 = ang(theta + 0.05);
    var d = a1 - a0;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d / 0.05;
  }

  /* 테이블 외곽(레일 포함)과 안쪽 플레이 영역(천)의 현재 화면 픽셀 사각형 — 탑뷰 꽉 채움 검수용 */
  function tableScreenRect() {
    function rectOf(hx, hz) {
      var pts = [[hx, hz], [-hx, hz], [hx, -hz], [-hx, -hz]];
      var v = new THREE.Vector3();
      var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, out = false;
      for (var i = 0; i < pts.length; i++) {
        v.set(pts[i][0], 0.03, pts[i][1]).project(camera);
        if (Math.abs(v.x) > 1.001 || Math.abs(v.y) > 1.001) out = true;
        var px = (v.x * 0.5 + 0.5) * stageW, py = (-v.y * 0.5 + 0.5) * stageH;
        if (px < minX) minX = px; if (px > maxX) maxX = px; if (py < minY) minY = py; if (py > maxY) maxY = py;
      }
      return { x: +minX.toFixed(1), y: +minY.toFixed(1), w: +(maxX - minX).toFixed(1), h: +(maxY - minY).toFixed(1), out: out };
    }
    var o = rectOf(T.outerX, T.outerZ), cl = rectOf(T.halfX, T.halfZ);
    return {
      x: o.x, y: o.y, w: o.w, h: o.h, stageW: stageW, stageH: stageH, out: o.out,
      fillW: +(o.w / Math.max(stageW, 1)).toFixed(3), fillH: +(o.h / Math.max(stageH, 1)).toFixed(3),
      cloth: cl
    };
  }

  /* ═══════════════════════════ 디버그 훅 (읽기 전용) ═══════════════════════════ */
  function snapshot() {
    var sim = S.sim;
    var out = {
      screen: S.screen, sheet: S.curSheet, camMode: S.camMode, guide: S.guide, muted: SFX.isMuted(),
      cloth: S.clothKey, viewport: { w: stageW, h: stageH, dpr: Math.min(window.devicePixelRatio || 1, 2) },
      aim: { angle: S.aim.angle, view: S.aim.view, power: S.aim.power, powerPct: currentPowerPct(), top: S.aim.top, side: S.aim.side },
      sens: S.sens, pullMode: S.pullMode, pullDrag: !!S.pullDrag, trailOn: S.trailOn, trailLen: S.trail.length,
      trailVisible: !!trailMesh.visible, trailFirst: S.trail.length ? { x: +S.trail[0].x.toFixed(4), z: +S.trail[0].z.toFixed(4) } : null,
      aimHold: S.aimHold ? { dir: S.aimHold.dir, t: S.aimHold.t } : null,
      viewRect: tableScreenRect(),
      guideLevel: S.guideLevel, keepSpin: S.keepSpin, spinZoom: S.spinZoom, coachStep: S.coachStep, coachSeen: S.coachSeen,
      landscapeRail: isLandscapeRail(), spinMarkVisible: spinMark.visible,
      ai: S.ai ? { phase: S.ai.phase, difficulty: (S.config && S.config.ai) || null, shot: S.ai.shot ? { angle: S.ai.shot.angle, power: S.ai.shot.power } : null } : null,
      series: S.series ? { key: S.series.key, w: S.series.w.slice() } : null,
      pip: S.pip, pipVisible: !el.pipWrap.hidden, cueSkin: S.cueSkin,
      striking: !!S.striking, follow: !!S.follow, pulse: !!S.pulse,
      canUndo: !!(S.undoState && S.config && S.config.mode === 'practice'), freeBall: S.freeBall ? { moving: !!S.freeBall.moving } : null,
      ctxLost: ctxLost, ctxRestores: ctxRestores, ctxTrace: ctxTrace.slice(-8),
      camera: { mode: S.camMode, pos: [camera.position.x, camera.position.y, camera.position.z], fov: camera.fov, aspect: camera.aspect },
      orbit: { az: S.orbit.az, pol: S.orbit.pol, dist: S.orbit.dist },
      config: S.config ? JSON.parse(JSON.stringify(S.config)) : null,
      eight: isEightCfg(),
      stats: S.stats ? JSON.parse(JSON.stringify({ innings: S.stats.innings, run: S.stats.run, highRun: S.stats.highRun, fouls: S.stats.fouls, shotsBy: S.stats.shotsBy, shots: S.stats.shots, bestRunP: S.stats.bestRunP, log: S.stats.log.slice(-8) })) : null
    };
    if (sim) {
      out.sim = {
        mode: sim.mode, practiceType: sim.practiceType, state: sim.state, turn: sim.turn,
        scores: sim.scores.slice(), practiceHits: sim.practiceHits, practiceShots: sim.practiceShots, shotIndex: sim.shotIndex,
        winner: sim.winner, target: sim.target, foulRule: sim.foulRule,
        groups: sim.groups ? sim.groups.slice() : null, isOpen: sim.isOpen, ballInHand: sim.ballInHand,
        tableType: sim.mode === 'practice' ? sim.practiceType : sim.mode,
        balls: sim.balls.map(function (b) { return { id: b.id, kind: b.kind, num: b.num, group: b.group, x: b.x, z: b.z, vx: b.vx, vz: b.vz, top: b.top, side: b.side, pocketed: !!b.pocketed }; }),
        track: sim.track ? { cushions: sim.track.cushions, hitOrder: sim.track.hitOrder.slice(), cushionsAtHit: sim.track.cushionsAtHit.slice(), oppCueHit: sim.track.oppCueHit } : null,
        cushionUI: { count: sim.track ? sim.cushionDisplay().count : 0, met: sim.track ? sim.cushionDisplay().met : false },
        lastResult: sim.lastResult ? JSON.parse(JSON.stringify(sim.lastResult)) : null
      };
    }
    return out;
  }

  window.__BILLIARDS_DEBUG__ = Object.freeze({
    snapshot: snapshot,
    snapshotJSON: function () { return JSON.parse(JSON.stringify(snapshot())); }
  });

  /* ═══════════════════════════ 부팅 ═══════════════════════════ */
  function boot() {
    setCloth('blue');
    S.sim = new BP.Sim({ mode: 'four' });
    S.sim.onEvent = null;
    rebuildBalls();
    resize();
    applyScreen();
    syncGuideUI(); syncMuteUI(); syncCamUI(); syncSpinUI(); syncPowerUI(); syncSensUI(); syncToggleUI();
    syncGuideLevelUI(); syncKeepSpinUI();
    updateCushionPill();
    requestAnimationFrame(frame);
  }
  boot();

  // 테스트/외부 확인용: 리사이즈 후 한 번 더 (폰트·safe-area 반영)
  setTimeout(resize, 60);
  setTimeout(resize, 400);
})();
