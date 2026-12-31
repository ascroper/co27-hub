/*
 * 한판 체스 — 오디오 (Web Audio 합성 100%, 저작권 0%)
 *  · 효과음: 나무 착지 '탁', 잡기 6종 변주, 체크 경고, 체크메이트 차임, 캐슬링 더블 탁, 승진
 *  · 배경음: NCS풍 오리지널 신스 3트랙 — 펄스 드리프트 / 미드나잇 웨이브 / 클린 글로우 (사이드체인 펌핑)
 * window.HanpanAudio
 */
(function (root) {
  'use strict';

  var ctx = null, master = null, sfxBus = null, bgmBus = null, padBus = null, duck = null, delayNode = null, delayGain = null;
  var noiseBuf = null;
  var st = { sfx: true, bgm: false, track: 0 };
  var bgm = { timer: 0, step: 0, nextTime: 0, bar: 0 };

  var TRACKS = [
    { id: 'pulse', name: '펄스 드리프트', bpm: 124, chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]],
      kick: [0, 4, 8, 12], snare: [4, 12], hat: [2, 6, 10, 14], hatVol: 0.16,
      bassPat: [0, 0, 12, 0, 0, 0, 12, 7], bassType: 'saw', bassVol: 0.30,
      padVol: 0.085, padCut: 1500, padType: 'saw',
      arpEvery: 1, arpPat: [0, 1, 2, 1, 0, 2, 1, 2, 0, 1, 2, 1, 2, 1, 0, 2], arpOct: 12, arpType: 'square', arpVol: 0.075, arpDecay: 0.11 },
    { id: 'midnight', name: '미드나잇 웨이브', bpm: 112, chords: [[50, 53, 57], [46, 50, 53], [41, 45, 48], [48, 52, 55]],
      kick: [0, 10], snare: [8], hat: [2, 6, 10, 14], hatVol: 0.10,
      bassPat: [0, -99, 0, -99, 0, -99, 7, -99, 0, -99, 12, -99, 0, -99, 7, -99], bassType: 'sine', bassVol: 0.40, bass16: true,
      padVol: 0.11, padCut: 1050, padType: 'saw',
      arpEvery: 2, arpPat: [0, 2, 1, 2, 0, 1, 2, 1], arpOct: 24, arpType: 'triangle', arpVol: 0.11, arpDecay: 0.24, echo: true },
    { id: 'glow', name: '클린 글로우', bpm: 100, chords: [[53, 57, 60], [48, 52, 55], [55, 59, 62], [57, 60, 64]],
      kick: [0, 8], snare: [], hat: [1, 3, 5, 7, 9, 11, 13, 15], hatVol: 0.07,
      bassPat: [0, 0, 7, 0, 0, 12, 7, 0], bassType: 'triangle', bassVol: 0.32,
      padVol: 0.10, padCut: 1800, padType: 'triangle',
      arpEvery: 2, arpPat: [0, 1, 2, 1, 0, 2, 1, 2], arpOct: 24, arpType: 'sine', arpVol: 0.14, arpDecay: 0.3, echo: true }
  ];

  function midi(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function now() { return ctx ? ctx.currentTime : 0; }

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} } return true; }
    var AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return false;
    try { ctx = new AC(); } catch (e) { ctx = null; return false; }
    master = ctx.createGain(); master.gain.value = 0.85; master.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.9; sfxBus.connect(master);
    bgmBus = ctx.createGain(); bgmBus.gain.value = 0.0; bgmBus.connect(master);
    padBus = ctx.createGain(); padBus.gain.value = 1.0;
    duck = ctx.createGain(); duck.gain.value = 1.0;
    padBus.connect(duck); duck.connect(bgmBus);
    // 에코(딜레이) — 트랙2·3 아르페지오용
    delayNode = ctx.createDelay(0.6); delayNode.delayTime.value = 0.33;
    delayGain = ctx.createGain(); delayGain.gain.value = 0.32;
    var fb = ctx.createGain(); fb.gain.value = 0.34;
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
    delayGain.connect(delayNode); delayNode.connect(lp); lp.connect(fb); fb.connect(delayNode); lp.connect(bgmBus);
    // 노이즈 버퍼
    var len = Math.floor(ctx.sampleRate * 0.5);
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = noiseBuf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }

  /* ───────────── 효과음 ───────────── */

  function tone(o) {
    // o: { f, f2, type, t, dur, vol, bus, attack, curve }
    if (!ctx) return;
    var t = o.t || now();
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f, t);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f2), t + o.dur);
    var v = o.vol == null ? 0.3 : o.vol;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + (o.attack || 0.006));
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    osc.connect(g); g.connect(o.bus || sfxBus);
    osc.start(t); osc.stop(t + o.dur + 0.02);
    return osc;
  }

  function noise(o) {
    // o: { t, dur, vol, freq, q, type, bus, freq2 }
    if (!ctx || !noiseBuf) return;
    var t = o.t || now();
    var src = ctx.createBufferSource(); src.buffer = noiseBuf;
    var flt = ctx.createBiquadFilter();
    flt.type = o.type || 'bandpass';
    flt.frequency.setValueAtTime(o.freq || 1200, t);
    if (o.freq2) flt.frequency.exponentialRampToValueAtTime(o.freq2, t + o.dur);
    flt.Q.value = o.q || 0.9;
    var g = ctx.createGain();
    var v = o.vol == null ? 0.3 : o.vol;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    src.connect(flt); flt.connect(g); g.connect(o.bus || sfxBus);
    src.start(t, Math.random() * 0.25); src.stop(t + o.dur + 0.02);
  }

  function woodKnock(t, vol, pitch) {
    var p = pitch || 1;
    tone({ f: 190 * p, f2: 92 * p, type: 'triangle', t: t, dur: 0.085, vol: 0.5 * vol });
    noise({ t: t, dur: 0.055, vol: 0.42 * vol, freq: 1500 * p, q: 1.4 });
    tone({ f: 820 * p, f2: 520 * p, type: 'sine', t: t, dur: 0.035, vol: 0.16 * vol });
  }

  var CAPTURE_SFX = [
    // 0 참격
    function (t) {
      noise({ t: t, dur: 0.16, vol: 0.4, type: 'highpass', freq: 3200, freq2: 900 });
      tone({ f: 1900, f2: 520, type: 'sawtooth', t: t, dur: 0.14, vol: 0.16 });
      tone({ f: 140, f2: 60, type: 'sine', t: t + 0.02, dur: 0.16, vol: 0.45 });
    },
    // 1 일식 충격파
    function (t) {
      tone({ f: 150, f2: 34, type: 'sine', t: t, dur: 0.42, vol: 0.6 });
      noise({ t: t, dur: 0.3, vol: 0.28, type: 'lowpass', freq: 520, freq2: 120 });
      noise({ t: t + 0.18, dur: 0.22, vol: 0.22, type: 'bandpass', freq: 1800, freq2: 400 });
    },
    // 2 낙뢰
    function (t) {
      for (var i = 0; i < 4; i++) noise({ t: t + i * 0.035, dur: 0.05, vol: 0.3, type: 'highpass', freq: 2500 + i * 400 });
      tone({ f: 2300, f2: 130, type: 'sawtooth', t: t + 0.1, dur: 0.2, vol: 0.2 });
      tone({ f: 120, f2: 40, type: 'sine', t: t + 0.1, dur: 0.3, vol: 0.55 });
    },
    // 3 파편 붕괴
    function (t) {
      tone({ f: 170, f2: 70, type: 'triangle', t: t, dur: 0.12, vol: 0.45 });
      for (var i = 0; i < 5; i++) noise({ t: t + 0.02 + i * 0.035, dur: 0.05, vol: 0.22 - i * 0.02, type: 'bandpass', freq: 2400 + i * 700, q: 2.2 });
    },
    // 4 성광
    function (t) {
      tone({ f: 620, f2: 1560, type: 'sine', t: t, dur: 0.24, vol: 0.24 });
      tone({ f: 1240, type: 'triangle', t: t + 0.08, dur: 0.26, vol: 0.14 });
      tone({ f: 1860, type: 'sine', t: t + 0.13, dur: 0.3, vol: 0.12 });
      noise({ t: t, dur: 0.3, vol: 0.12, type: 'highpass', freq: 5200 });
    },
    // 5 암영 흡수
    function (t) {
      tone({ f: 420, f2: 70, type: 'sawtooth', t: t, dur: 0.4, vol: 0.2 });
      tone({ f: 210, f2: 48, type: 'sine', t: t + 0.05, dur: 0.4, vol: 0.35 });
      noise({ t: t, dur: 0.36, vol: 0.14, type: 'bandpass', freq: 500, freq2: 160, q: 3 });
    }
  ];

  function sfx(name, arg) {
    if (!st.sfx) return;
    if (!ensure()) return;
    var t = now() + 0.005;
    try {
      switch (name) {
        case 'move': woodKnock(t, 1, 1); break;
        case 'moveSoft': woodKnock(t, 0.6, 1.15); break;
        case 'castle': woodKnock(t, 0.9, 1.05); woodKnock(t + 0.085, 0.9, 0.92); break;
        case 'capture': (CAPTURE_SFX[((arg | 0) % 6 + 6) % 6])(t); break;
        case 'check':
          tone({ f: 880, type: 'triangle', t: t, dur: 0.11, vol: 0.24 });
          tone({ f: 1174, type: 'triangle', t: t + 0.1, dur: 0.16, vol: 0.24 });
          break;
        case 'mate':
          [523, 659, 784, 1047, 1319].forEach(function (f, i) {
            tone({ f: f, type: 'triangle', t: t + i * 0.095, dur: 0.5, vol: 0.2 });
            tone({ f: f * 2, type: 'sine', t: t + i * 0.095, dur: 0.3, vol: 0.06 });
          });
          break;
        case 'promo':
          [660, 880, 1100, 1320].forEach(function (f, i) { tone({ f: f, type: 'sine', t: t + i * 0.05, dur: 0.16, vol: 0.18 }); });
          break;
        case 'ui': tone({ f: 520, f2: 420, type: 'sine', t: t, dur: 0.045, vol: 0.1 }); break;
        case 'illegal':
          tone({ f: 150, f2: 120, type: 'square', t: t, dur: 0.09, vol: 0.1 });
          break;
        case 'start':
          tone({ f: 440, type: 'triangle', t: t, dur: 0.1, vol: 0.18 });
          tone({ f: 660, type: 'triangle', t: t + 0.09, dur: 0.18, vol: 0.18 });
          break;
        case 'win':
          [392, 523, 659, 784].forEach(function (f, i) { tone({ f: f, type: 'triangle', t: t + i * 0.1, dur: 0.45, vol: 0.2 }); });
          break;
        default: break;
      }
    } catch (e) {}
  }

  /* ───────────── 배경음 (오리지널 신스 3트랙) ───────────── */

  function kickDrum(t, vol) {
    var osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(44, t + 0.12);
    g.gain.setValueAtTime(vol || 0.5, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
    osc.connect(g); g.connect(bgmBus);
    osc.start(t); osc.stop(t + 0.3);
  }
  function snareDrum(t, vol) {
    noise({ t: t, dur: 0.16, vol: vol || 0.22, type: 'bandpass', freq: 1900, q: 0.8, bus: bgmBus });
    tone({ f: 200, f2: 120, type: 'triangle', t: t, dur: 0.09, vol: 0.16, bus: bgmBus });
  }
  function hatDrum(t, vol) {
    noise({ t: t, dur: 0.035, vol: vol || 0.12, type: 'highpass', freq: 7200, bus: bgmBus });
  }
  function bassNote(t, m, dur, type, vol) {
    var osc = ctx.createOscillator(), g = ctx.createGain(), flt = ctx.createBiquadFilter();
    osc.type = type === 'saw' ? 'sawtooth' : type;
    osc.frequency.setValueAtTime(midi(m), t);
    flt.type = 'lowpass'; flt.frequency.setValueAtTime(type === 'saw' ? 420 : 600, t); flt.Q.value = 2;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(flt); flt.connect(g); g.connect(bgmBus);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
  function arpNote(t, m, dur, type, vol, echo) {
    var osc = ctx.createOscillator(), g = ctx.createGain(), flt = ctx.createBiquadFilter();
    osc.type = type;
    osc.frequency.setValueAtTime(midi(m), t);
    flt.type = 'lowpass'; flt.frequency.setValueAtTime(type === 'square' ? 2600 : 3600, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(flt); flt.connect(g); g.connect(bgmBus);
    if (echo && delayGain) g.connect(delayGain);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
  function padChord(t, chord, dur, type, vol, cut) {
    for (var i = 0; i < chord.length; i++) {
      for (var d = 0; d < 2; d++) {
        var osc = ctx.createOscillator(), g = ctx.createGain(), flt = ctx.createBiquadFilter();
        osc.type = type === 'saw' ? 'sawtooth' : type;
        osc.frequency.setValueAtTime(midi(chord[i]) * (d === 0 ? 0.996 : 1.004), t);
        flt.type = 'lowpass'; flt.frequency.setValueAtTime(cut, t); flt.Q.value = 0.8;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(vol / 2, t + 0.12);
        g.gain.setValueAtTime(vol / 2, t + dur - 0.08);
        g.gain.linearRampToValueAtTime(0.0001, t + dur);
        osc.connect(flt); flt.connect(g); g.connect(padBus);
        osc.start(t); osc.stop(t + dur + 0.03);
      }
    }
  }

  function scheduleStep(tr, step, t, stepDur) {
    var inBar = step % 16;
    var bar = Math.floor(step / 16) % tr.chords.length;
    var chord = tr.chords[bar];
    var i;
    // 드럼
    if (tr.kick.indexOf(inBar) >= 0) kickDrum(t, 0.5);
    if (tr.snare.indexOf(inBar) >= 0) snareDrum(t, 0.22);
    if (tr.hat.indexOf(inBar) >= 0) hatDrum(t, tr.hatVol);
    // 베이스
    if (tr.bass16) {
      var bi = (step % 16);
      var off = tr.bassPat[bi];
      if (off !== -99) bassNote(t, chord[0] - 24 + off, stepDur * 1.6, tr.bassType, tr.bassVol);
    } else if (inBar % 2 === 0) {
      var b8 = tr.bassPat[inBar / 2];
      if (b8 !== -99) bassNote(t, chord[0] - 24 + b8, stepDur * 1.7, tr.bassType, tr.bassVol);
    }
    // 아르페지오
    if (inBar % tr.arpEvery === 0) {
      var ai = Math.floor(inBar / tr.arpEvery) % tr.arpPat.length;
      var ci = tr.arpPat[ai] % 3;
      var note = chord[ci] + tr.arpOct;
      arpNote(t, note, tr.arpDecay + 0.08, tr.arpType, tr.arpVol, !!tr.echo);
    }
    // 패드 + 사이드체인 (마디 시작마다 코드, 박마다 펌핑)
    if (inBar === 0) padChord(t, chord, stepDur * 16 * 0.98, tr.padType, tr.padVol, tr.padCut);
    if (inBar % 4 === 0 && duck) {
      try {
        duck.gain.cancelScheduledValues(t);
        duck.gain.setValueAtTime(0.28, t);
        duck.gain.linearRampToValueAtTime(1.0, t + stepDur * 2.4);
      } catch (e) {}
    }
  }

  function bgmTick() {
    if (!ctx) return;
    var tr = TRACKS[st.track] || TRACKS[0];
    var stepDur = 60 / tr.bpm / 4;
    if (bgm.nextTime < ctx.currentTime - 0.3) bgm.nextTime = ctx.currentTime + 0.05; // 탭 전환 등으로 밀린 경우 보정
    var guard = 0;
    while (bgm.nextTime < ctx.currentTime + 0.14 && guard++ < 32) {
      try { scheduleStep(tr, bgm.step, bgm.nextTime, stepDur); } catch (e) {}
      bgm.step++;
      bgm.nextTime += stepDur;
    }
  }

  function bgmStart() {
    if (!ensure()) return;
    if (bgm.timer) return;
    bgm.step = 0;
    bgm.nextTime = ctx.currentTime + 0.08;
    try { bgmBus.gain.cancelScheduledValues(ctx.currentTime); bgmBus.gain.setTargetAtTime(0.52, ctx.currentTime, 0.08); } catch (e) {}
    bgm.timer = setInterval(bgmTick, 30);
  }
  function bgmStop() {
    if (bgm.timer) { clearInterval(bgm.timer); bgm.timer = 0; }
    if (ctx) { try { bgmBus.gain.cancelScheduledValues(ctx.currentTime); bgmBus.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.06); } catch (e) {} }
  }

  var api = {
    TRACKS: TRACKS,
    unlock: function () { ensure(); },
    sfx: sfx,
    setSfx: function (on) { st.sfx = !!on; },
    setBgm: function (on) { st.bgm = !!on; if (st.bgm) bgmStart(); else bgmStop(); },
    setTrack: function (i) { st.track = ((i % TRACKS.length) + TRACKS.length) % TRACKS.length; if (st.bgm) { bgmStop(); bgmStart(); } },
    state: function () { return { sfx: st.sfx, bgm: st.bgm, track: st.track, playing: !!bgm.timer, ctxState: ctx ? ctx.state : 'none' }; }
  };
  root.HanpanAudio = api;
})(typeof self !== 'undefined' ? self : this);
