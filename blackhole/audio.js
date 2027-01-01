/* 블랙홀 — 자체 합성 사운드 엔진 (Web Audio API, 외부 음원 없음) */
(function () {
  'use strict';
  var AC = window.AudioContext || window.webkitAudioContext;

  var eng = {
    ctx: null, master: null, comp: null, musicFilter: null, musicBus: null, sfxBus: null,
    noise: null,
    musicOn: true, sfxOn: true, musicVol: 0.7, sfxVol: 0.8,
    playing: false, fever: false, ducked: false,
    timer: null, nextTime: 0, step: 0,
    drone: null, lastAt: {}
  };

  var BARS = [
    { bass: 33, chord: [57, 60, 64, 69] }, // Am
    { bass: 33, chord: [57, 60, 64, 72] }, // Am (high)
    { bass: 29, chord: [53, 57, 60, 65] }, // F
    { bass: 36, chord: [48, 55, 60, 64] }, // C
    { bass: 29, chord: [53, 57, 60, 65] }, // F
    { bass: 31, chord: [55, 59, 62, 67] }, // G
    { bass: 38, chord: [50, 57, 62, 65] }, // Dm
    { bass: 28, chord: [52, 56, 59, 64] }  // E
  ];
  var BAR_COUNT = BARS.length;
  var STEPS = BAR_COUNT * 16;

  function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  function ensure() {
    if (eng.ctx) return eng.ctx;
    if (!AC) return null;
    try {
      var ctx = new AC();
      eng.ctx = ctx;
      eng.master = ctx.createGain();
      eng.master.gain.value = 0.88;
      eng.comp = ctx.createDynamicsCompressor();
      try {
        eng.comp.threshold.value = -15;
        eng.comp.knee.value = 22;
        eng.comp.ratio.value = 5;
        eng.comp.attack.value = 0.004;
        eng.comp.release.value = 0.22;
      } catch (e) { /* 구형 브라우저 */ }
      eng.master.connect(eng.comp);
      eng.comp.connect(ctx.destination);

      eng.musicFilter = ctx.createBiquadFilter();
      eng.musicFilter.type = 'lowpass';
      eng.musicFilter.frequency.value = 6200;
      eng.musicFilter.Q.value = 0.5;
      eng.musicFilter.connect(eng.master);

      eng.musicBus = ctx.createGain();
      eng.musicBus.gain.value = 0;
      eng.musicBus.connect(eng.musicFilter);

      eng.sfxBus = ctx.createGain();
      eng.sfxBus.gain.value = eng.sfxOn ? eng.sfxVol : 0;
      eng.sfxBus.connect(eng.master);

      var len = Math.floor(ctx.sampleRate * 1.2);
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      eng.noise = buf;
      return ctx;
    } catch (e) {
      eng.ctx = null;
      return null;
    }
  }

  function now() { return eng.ctx ? eng.ctx.currentTime : 0; }

  /* ───── 기본 발음 도우미 ───── */
  function osc(type, f0, f1, t, dur, vol, attack, dest) {
    var ctx = eng.ctx;
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(1, f0), t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + (attack || 0.008));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || eng.sfxBus);
    o.start(t); o.stop(t + dur + 0.06);
    return o;
  }

  function noise(t, dur, vol, ftype, freq, q, dest, freqTo) {
    var ctx = eng.ctx;
    var src = ctx.createBufferSource();
    src.buffer = eng.noise;
    var f = ctx.createBiquadFilter();
    f.type = ftype || 'lowpass';
    f.frequency.setValueAtTime(freq || 1000, t);
    if (freqTo) f.frequency.exponentialRampToValueAtTime(Math.max(20, freqTo), t + dur);
    if (q) f.Q.value = q;
    var g = ctx.createGain();
    g.gain.setValueAtTime(Math.max(0.0002, vol), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(dest || eng.sfxBus);
    src.start(t, Math.random() * 0.3); src.stop(t + dur + 0.06);
    return f;
  }

  /* ───── 배경음: 시네마틱 신스 오케스트라 ───── */
  function stepDur() { return 60 / (eng.fever ? 112 : 84) / 4; }

  function pad(bar, t, len) {
    var ctx = eng.ctx, chord = bar.chord;
    for (var i = 0; i < chord.length; i++) {
      var fr = mtof(chord[i]);
      var f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.Q.value = 0.4;
      f.frequency.setValueAtTime(620, t);
      f.frequency.linearRampToValueAtTime(1700, t + len * 0.5);
      f.frequency.linearRampToValueAtTime(1200, t + len);
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.052, t + 0.55);
      g.gain.setValueAtTime(0.052, t + Math.max(0.6, len - 0.45));
      g.gain.linearRampToValueAtTime(0.0001, t + len + 0.75);
      f.connect(g); g.connect(eng.musicBus);
      for (var k = 0; k < 2; k++) {
        var o = ctx.createOscillator();
        o.type = k ? 'sawtooth' : 'triangle';
        o.frequency.value = fr;
        o.detune.value = k ? 9 : -7;
        var og = ctx.createGain();
        og.gain.value = k ? 0.35 : 0.9;
        o.connect(og); og.connect(f);
        o.start(t); o.stop(t + len + 0.95);
      }
    }
  }

  function brass(bar, t, dur, v) {
    var ctx = eng.ctx, chord = bar.chord;
    var notes = [chord[0], chord[3]];
    for (var i = 0; i < notes.length; i++) {
      var fr = mtof(notes[i]);
      var f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.Q.value = 1.1;
      f.frequency.setValueAtTime(320, t);
      f.frequency.exponentialRampToValueAtTime(2300, t + 0.06);
      f.frequency.exponentialRampToValueAtTime(720, t + Math.max(0.12, dur));
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.105 * v, t + 0.035);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.34);
      f.connect(g); g.connect(eng.musicBus);
      var o1 = ctx.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = fr; o1.detune.value = -5;
      var o2 = ctx.createOscillator(); o2.type = 'square'; o2.frequency.value = fr; o2.detune.value = 6;
      var g2 = ctx.createGain(); g2.gain.value = 0.3;
      o1.connect(f); o2.connect(g2); g2.connect(f);
      o1.start(t); o2.start(t); o1.stop(t + dur + 0.45); o2.stop(t + dur + 0.45);
    }
  }

  function kick(t, v) {
    var ctx = eng.ctx;
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(132, t);
    o.frequency.exponentialRampToValueAtTime(41, t + 0.19);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5 * v, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(g); g.connect(eng.musicBus);
    o.start(t); o.stop(t + 0.34);
  }

  function snare(t) {
    noise(t, 0.14, 0.1, 'bandpass', 1900, 0.8, eng.musicBus);
    osc('triangle', 190, 120, t, 0.09, 0.08, 0.004, eng.musicBus);
  }

  function hat(t, v) {
    noise(t, 0.045, v, 'highpass', 7200, 0.6, eng.musicBus);
  }

  function pluck(freq, t, v) {
    var ctx = eng.ctx;
    var f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.setValueAtTime(3200, t); f.frequency.exponentialRampToValueAtTime(900, t + 0.2);
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.075 * v, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    f.connect(g); g.connect(eng.musicBus);
    var o1 = ctx.createOscillator(); o1.type = 'triangle'; o1.frequency.value = freq;
    var o2 = ctx.createOscillator(); o2.type = 'square'; o2.frequency.value = freq; o2.detune.value = 5;
    var g2 = ctx.createGain(); g2.gain.value = 0.22;
    o1.connect(f); o2.connect(g2); g2.connect(f);
    o1.start(t); o2.start(t); o1.stop(t + 0.3); o2.stop(t + 0.3);
  }

  function softHigh(midi, t, len) {
    var ctx = eng.ctx;
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = mtof(midi);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.026, t + len * 0.4);
    g.gain.linearRampToValueAtTime(0.0001, t + len + 0.5);
    o.connect(g); g.connect(eng.musicBus);
    o.start(t); o.stop(t + len + 0.6);
  }

  var ARP_PAT = [0, 1, 2, 3, 2, 1];

  function scheduleStep(s, t) {
    var sd = stepDur();
    var bar = BARS[Math.floor(s / 16) % BAR_COUNT];
    var b = s % 16;
    var chord = bar.chord;

    if (b === 0) {
      if (eng.drone) {
        var d = eng.drone;
        var bass = mtof(bar.bass);
        d.oSub.frequency.setTargetAtTime(bass * 0.5, t, 0.12);
        d.oMid.frequency.setTargetAtTime(bass, t, 0.12);
        d.oSaw.frequency.setTargetAtTime(bass, t, 0.12);
      }
      pad(bar, t, sd * 16);
      softHigh(chord[3] + 12, t, sd * 16);
    }
    if (b === 0) brass(bar, t, sd * 4.2, 1);
    else if (b === 8) brass(bar, t, sd * 2.4, 0.72);

    if (b === 0 || b === 8) kick(t, b === 0 ? 1 : 0.72);
    if (eng.fever && (b === 6 || b === 14)) kick(t, 0.5);
    if (eng.fever && (b === 4 || b === 12)) snare(t);

    if (eng.fever) hat(t, b % 4 === 2 ? 0.07 : 0.042);
    else if (b % 2 === 1) hat(t, (b === 7 || b === 15) ? 0.06 : 0.036);

    if (eng.fever || b % 2 === 0) {
      var seq = eng.fever ? Math.floor(s) : Math.floor(s / 2);
      var n = chord[ARP_PAT[seq % ARP_PAT.length]] + (eng.fever ? 24 : 12);
      pluck(mtof(n), t, eng.fever ? 1.15 : 0.85);
    }
  }

  function makeDrone() {
    var ctx = eng.ctx;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.linearRampToValueAtTime(0.2, ctx.currentTime + 1.4);
    g.connect(eng.musicBus);
    var oSub = ctx.createOscillator(); oSub.type = 'sine'; oSub.frequency.value = mtof(33 - 12);
    var oMid = ctx.createOscillator(); oMid.type = 'triangle'; oMid.frequency.value = mtof(33);
    var oSaw = ctx.createOscillator(); oSaw.type = 'sawtooth'; oSaw.frequency.value = mtof(33);
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 170; lp.Q.value = 0.7;
    var gSub = ctx.createGain(); gSub.gain.value = 0.85;
    var gMid = ctx.createGain(); gMid.gain.value = 0.5;
    var gSaw = ctx.createGain(); gSaw.gain.value = 0.32;
    oSub.connect(gSub); gSub.connect(g);
    oMid.connect(gMid); gMid.connect(g);
    oSaw.connect(lp); lp.connect(gSaw); gSaw.connect(g);
    oSub.start(); oMid.start(); oSaw.start();
    eng.drone = { g: g, oSub: oSub, oMid: oMid, oSaw: oSaw };
  }

  function killDrone() {
    if (!eng.drone) return;
    var d = eng.drone;
    try { d.oSub.stop(); d.oMid.stop(); d.oSaw.stop(); } catch (e) { /* 이미 멈춤 */ }
    try { d.g.disconnect(); } catch (e) { /* 무시 */ }
    eng.drone = null;
  }

  function applyGain() {
    if (!eng.ctx) return;
    var active = eng.playing && eng.musicOn;
    var base = eng.musicVol * 0.82 * (eng.fever ? 1.1 : 1) * (eng.ducked ? 0.3 : 1);
    var t = eng.ctx.currentTime;
    try {
      eng.musicBus.gain.setTargetAtTime(active ? base : 0, t, 0.1);
      eng.sfxBus.gain.setTargetAtTime(eng.sfxOn ? eng.sfxVol : 0, t, 0.03);
      eng.musicFilter.frequency.setTargetAtTime(eng.fever ? 15500 : 6200, t, 0.25);
    } catch (e) { /* 무시 */ }
  }

  function tick() {
    if (!eng.ctx || !eng.playing || !eng.musicOn) return;
    if (eng.ctx.state !== 'running') return;
    var ctx = eng.ctx;
    var guard = 0;
    var ahead = ctx.currentTime + 0.14;
    while (eng.nextTime < ahead && guard++ < 20) {
      if (eng.nextTime < ctx.currentTime - 0.15) eng.nextTime = ctx.currentTime + 0.04;
      try { scheduleStep(eng.step, eng.nextTime); } catch (e) { /* 한 음 실패는 넘어감 */ }
      eng.step = (eng.step + 1) % STEPS;
      eng.nextTime += stepDur();
    }
  }

  function startScheduler() {
    if (eng.timer) clearInterval(eng.timer);
    eng.timer = setInterval(tick, 25);
    tick();
  }
  function stopScheduler() {
    if (eng.timer) { clearInterval(eng.timer); eng.timer = null; }
  }

  /* ───── 효과음 ───── */
  function sfxReady() {
    return !!(eng.ctx && eng.sfxOn && eng.ctx.state === 'running');
  }
  function cool(name, ms) {
    var t = (window.performance && performance.now) ? performance.now() : Date.now();
    if (eng.lastAt[name] && t - eng.lastAt[name] < ms) return false;
    eng.lastAt[name] = t;
    return true;
  }

  function brassHit(freq, t, dur, vol) {
    var ctx = eng.ctx;
    var f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.Q.value = 1;
    f.frequency.setValueAtTime(500, t);
    f.frequency.exponentialRampToValueAtTime(3200, t + 0.05);
    f.frequency.exponentialRampToValueAtTime(1200, t + dur);
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
    g.gain.setValueAtTime(vol, t + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.3);
    f.connect(g); g.connect(eng.sfxBus);
    var o1 = ctx.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = freq; o1.detune.value = -6;
    var o2 = ctx.createOscillator(); o2.type = 'square'; o2.frequency.value = freq; o2.detune.value = 7;
    var g2 = ctx.createGain(); g2.gain.value = 0.4;
    o1.connect(f); o2.connect(g2); g2.connect(f);
    o1.start(t); o2.start(t); o1.stop(t + dur + 0.4); o2.stop(t + dur + 0.4);
  }

  var api = {
    unlock: function () {
      var ctx = ensure();
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        try { ctx.resume().then(function () { applyGain(); }); } catch (e) { /* 무시 */ }
      }
      applyGain();
    },
    supported: function () { return !!AC; },
    startMusic: function () {
      var ctx = ensure();
      if (!ctx) return;
      this.unlock();
      eng.playing = true;
      eng.ducked = false;
      eng.step = 0;
      eng.nextTime = ctx.currentTime + 0.08;
      if (!eng.drone) makeDrone();
      applyGain();
      startScheduler();
    },
    stopMusic: function () {
      eng.playing = false;
      stopScheduler();
      killDrone();
      applyGain();
    },
    setDucked: function (d) {
      eng.ducked = !!d;
      applyGain();
    },
    setFever: function (f) {
      eng.fever = !!f;
      applyGain();
    },
    setMusicOn: function (on) {
      eng.musicOn = !!on;
      if (eng.ctx) {
        if (eng.musicOn && eng.playing) {
          eng.nextTime = Math.max(eng.nextTime, eng.ctx.currentTime + 0.05);
          startScheduler();
        } else {
          stopScheduler();
        }
      }
      applyGain();
    },
    setMusicVol: function (v) { eng.musicVol = Math.max(0, Math.min(1, v)); applyGain(); },
    setSfxOn: function (on) { eng.sfxOn = !!on; applyGain(); },
    setSfxVol: function (v) { eng.sfxVol = Math.max(0, Math.min(1, v)); applyGain(); },

    sfx: {
      swallow: function (size, multIdx) {
        if (!sfxReady()) return;
        var t = now(), pm = 1 + Math.min(multIdx || 0, 5) * 0.065;
        if (size < 1.25) {
          osc('sine', 520 * pm, 1220 * pm, t, 0.11, 0.16, 0.004);
          osc('triangle', 1040 * pm, 2400 * pm, t, 0.07, 0.05, 0.003);
          noise(t, 0.045, 0.05, 'highpass', 2600, 0.5);
        } else if (size < 3.4) {
          osc('sine', 290 * pm, 640 * pm, t, 0.1, 0.2, 0.005);
          osc('sine', 640 * pm, 230 * pm, t + 0.085, 0.21, 0.2, 0.005);
          osc('triangle', 145 * pm, 290 * pm, t, 0.24, 0.1, 0.005);
          noise(t, 0.14, 0.07, 'bandpass', 720, 1.1);
        } else {
          osc('sine', 168, 46, t, 0.44, 0.42, 0.005);
          osc('triangle', 330 * pm, 118, t, 0.22, 0.13, 0.004);
          noise(t, 0.34, 0.22, 'lowpass', 430, 0.8);
        }
      },
      comboUp: function (mult) {
        if (!sfxReady() || !cool('combo', 60)) return;
        var t = now();
        var base = 620 * Math.pow(1.122, Math.min(mult, 12) * 0.8);
        osc('triangle', base, base, t, 0.12, 0.11, 0.004);
        osc('triangle', base * 1.5, base * 1.5, t + 0.07, 0.16, 0.1, 0.004);
      },
      rumble: function () {
        if (!sfxReady() || !cool('rumble', 140)) return;
        var t = now();
        noise(t, 0.75, 0.28, 'lowpass', 170, 0.7);
        osc('sine', 56, 30, t, 0.7, 0.32, 0.02);
        osc('sine', 112, 48, t, 0.35, 0.14, 0.01);
      },
      levelUp: function (level) {
        if (!sfxReady()) return;
        var t = now();
        var tones = [220, 329.63, 440, 523.25, 659.25, 880];
        var start = Math.min(tones.length - 4, Math.max(0, (level || 2) - 2));
        for (var i = 0; i < 4; i++) {
          brassHit(tones[start + i], t + i * 0.085, 0.34, 0.16);
        }
        osc('sine', 110, 30, t, 0.8, 0.42, 0.008);
        noise(t, 0.7, 0.16, 'bandpass', 2600, 0.6, null, 240);
        osc('sine', 1760, 2640, t + 0.3, 0.35, 0.06, 0.01);
      },
      feverStart: function () {
        if (!sfxReady()) return;
        var t = now();
        var ctx = eng.ctx;
        var o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(150, t);
        o.frequency.exponentialRampToValueAtTime(1500, t + 0.55);
        f.type = 'bandpass'; f.Q.value = 1.4;
        f.frequency.setValueAtTime(380, t);
        f.frequency.exponentialRampToValueAtTime(3200, t + 0.55);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.22, t + 0.1);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.62);
        o.connect(f); f.connect(g); g.connect(eng.sfxBus);
        o.start(t); o.stop(t + 0.7);
        var ch = [440, 554.37, 659.25, 880];
        for (var i = 0; i < ch.length; i++) brassHit(ch[i], t + 0.52 + i * 0.02, 0.5, 0.12);
        noise(t + 0.5, 0.5, 0.1, 'highpass', 5200, 0.5);
      },
      gameOver: function (win) {
        if (!sfxReady()) return;
        var t = now();
        var seq = win ? [440, 554.37, 659.25, 880] : [392, 440, 523.25];
        var gap = win ? 0.13 : 0.2;
        for (var i = 0; i < seq.length; i++) brassHit(seq[i], t + i * gap, 0.36, 0.15);
        var end = t + seq.length * gap;
        var chord = win ? [440, 554.37, 659.25, 880] : [440, 523.25, 659.25];
        for (var j = 0; j < chord.length; j++) brassHit(chord[j], end, win ? 1.15 : 0.9, 0.11);
        osc('sine', 96, 34, t, 0.7, 0.3, 0.01);
        osc('sine', 96, 34, end, 0.8, 0.3, 0.01);
        if (win) noise(end, 1.2, 0.09, 'highpass', 4800, 0.4);
      },
      blocked: function () {
        if (!sfxReady() || !cool('blocked', 340)) return;
        var t = now();
        osc('sine', 98, 52, t, 0.12, 0.1, 0.004);
        noise(t, 0.08, 0.05, 'lowpass', 260, 0.6);
      },
      ui: function () {
        if (!sfxReady()) return;
        var t = now();
        osc('triangle', 880, 1100, t, 0.05, 0.05, 0.003);
      },
      skin: function () {
        if (!sfxReady()) return;
        var t = now();
        osc('sine', 660, 990, t, 0.16, 0.09, 0.005);
        osc('sine', 990, 1320, t + 0.06, 0.2, 0.07, 0.005);
      }
    }
  };

  window.BHAudio = api;
})();
