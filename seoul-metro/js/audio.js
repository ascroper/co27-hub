/* 《서울 지하철 직접 짓기》 — 소리
   · BGM: 직접 생성한 오리지널 MP3 3곡(아침·밤·출근길)을 부드럽게 교차 페이드
   · 효과음: Web Audio 합성(우디 차임·마림바 플럭·다리 클릭·경고 틱). 외부 음원 없음. */
(function () {
  'use strict';
  const SCALE = [174.61, 196.00, 220.00, 261.63, 293.66, 349.23, 392.00, 440.00, 523.25, 587.33, 698.46, 783.99, 880.00, 1046.50, 1174.66];

  const A = {
    ctx: null, master: null, muted: false, unlocked: false, scene: 'title', theme: 'day',
    bgm: {}, vol: {}, raf: 0, unlockedAt: 0
  };

  function ensure() {
    if (A.ctx) return A.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      A.ctx = new AC();
      A.master = A.ctx.createGain();
      A.master.gain.value = 0.85;
      const comp = A.ctx.createDynamicsCompressor();
      comp.threshold.value = -16; comp.knee.value = 18; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.18;
      A.master.connect(comp); comp.connect(A.ctx.destination);
    } catch (e) { A.ctx = null; }
    return A.ctx;
  }

  function setupBgm() {
    if (A.bgm.morning) return;
    const c = ensure();
    ['morning', 'night', 'rush'].forEach(function (k) {
      const el = new Audio('assets/bgm-' + k + '.mp3');
      el.loop = true; el.preload = 'auto'; el.volume = 1;
      el.setAttribute('playsinline', '');
      let gain = null;
      if (c) {
        try { const src = c.createMediaElementSource(el); gain = c.createGain(); gain.gain.value = 0; src.connect(gain); gain.connect(A.master); } catch (e) { gain = null; el.volume = 0; }
      }
      A.bgm[k] = { el: el, gain: gain };
      A.vol[k] = 0;
    });
  }

  function pickTrack() {
    if (A.scene === 'challenge') return 'rush';
    if (A.theme === 'night') return 'night';
    if (A.scene === 'sandbox') return 'morning';
    return A.theme === 'night' ? 'night' : 'morning';
  }

  function applyVol(k) {
    const t = A.bgm[k]; if (!t) return;
    if (t.gain) { t.gain.gain.value = A.vol[k]; }
    else { t.el.volume = Math.max(0, Math.min(1, A.vol[k])); }
  }

  function fadeLoop() {
    if (A.raf) { cancelAnimationFrame(A.raf); A.raf = 0; }
    const target = (A.muted || !A.unlocked) ? 0 : 0.34;
    const want = pickTrack();
    // 첫 재생은 반드시 손짓 처리 안에서 바로 시작한다 (iOS 자동재생 규칙)
    if (A.unlocked && !A.muted && A.bgm[want]) {
      const el = A.bgm[want].el;
      if (el.paused) { const p = el.play(); if (p && p.catch) p.catch(function () {}); }
    }
    const step = function () {
      let active = false;
      Object.keys(A.bgm).forEach(function (k) {
        const tv = (k === want) ? target : 0;
        const d = tv - A.vol[k];
        if (Math.abs(d) > 0.004) {
          A.vol[k] = Math.max(0, Math.min(1, A.vol[k] + Math.sign(d) * Math.min(Math.abs(d), 0.03)));
          active = true;
        } else A.vol[k] = tv;
        applyVol(k);
        if (A.vol[k] <= 0 && !A.bgm[k].el.paused) A.bgm[k].el.pause();
      });
      if (active) A.raf = requestAnimationFrame(step);
      else A.raf = 0;
    };
    step();
  }

  A.unlock = function () {
    const c = ensure();
    if (c && c.state === 'suspended') { try { c.resume(); } catch (e) {} }
    setupBgm();
    A.unlocked = true;
    A.unlockedAt = performance.now();
    fadeLoop();
  };

  A.setScene = function (scene, theme) {
    A.scene = scene; if (theme) A.theme = theme;
    if (A.unlocked) fadeLoop();
  };
  A.setTheme = function (theme) { A.theme = theme; if (A.unlocked) fadeLoop(); };
  A.setMuted = function (m) {
    A.muted = !!m;
    if (A.unlocked) fadeLoop();
  };
  A.isMuted = function () { return A.muted; };

  // ── 합성 도우미 ─────────────────────────────
  function live() { return A.ctx && !A.muted && A.ctx.state === 'running'; }
  function tone(opt) {
    if (!live()) return;
    const c = A.ctx, t0 = c.currentTime + (opt.t || 0);
    const o = c.createOscillator(), g = c.createGain();
    o.type = opt.type || 'sine';
    o.frequency.setValueAtTime(opt.f, t0);
    if (opt.to) o.frequency.exponentialRampToValueAtTime(Math.max(20, opt.to), t0 + (opt.dur || 0.2));
    const peak = opt.g == null ? 0.2 : opt.g, a = opt.a == null ? 0.004 : opt.a, dur = opt.dur || 0.25;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + dur);
    let node = o;
    if (opt.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = opt.lp; o.connect(f); node = f; }
    node.connect(g); g.connect(A.master);
    o.start(t0); o.stop(t0 + a + dur + 0.03);
  }
  function noise(opt) {
    if (!live()) return;
    const c = A.ctx, t0 = c.currentTime + (opt.t || 0), dur = opt.dur || 0.03;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = c.createBufferSource(); s.buffer = buf;
    const f = c.createBiquadFilter(); f.type = opt.type || 'bandpass'; f.frequency.value = opt.f || 1800; f.Q.value = opt.q || 1.2;
    const g = c.createGain(); g.gain.value = opt.g == null ? 0.12 : opt.g;
    s.connect(f); f.connect(g); g.connect(A.master); s.start(t0);
  }
  function note(i) { return SCALE[Math.max(0, Math.min(SCALE.length - 1, i))]; }

  A.sfx = {
    ui: function () { noise({ f: 2400, q: 2, g: 0.045, dur: 0.025 }); tone({ f: 720, g: 0.035, dur: 0.04, type: 'sine' }); },
    snap: function () { tone({ f: 1320, g: 0.045, dur: 0.035, type: 'sine' }); noise({ f: 3600, q: 2, g: 0.025, dur: 0.018 }); },
    connect: function (step) {
      const f = note(6 + (step % 8)) * 2;
      tone({ f: f, type: 'triangle', g: 0.13, dur: 0.34, a: 0.003 });
      tone({ f: f * 2, type: 'sine', g: 0.045, dur: 0.16, a: 0.002 });
      tone({ f: f * 0.5, type: 'sine', g: 0.09, dur: 0.2 });
      noise({ f: 2200, q: 1, g: 0.05, dur: 0.02 });
    },
    retract: function () { tone({ f: 392, to: 262, type: 'triangle', g: 0.07, dur: 0.12 }); },
    board: function (step, delay) {
      const f = note(5 + (step % 9)) * 2;
      const t = delay || 0;
      tone({ f: f, type: 'sine', g: 0.11, dur: 0.26, a: 0.002, t: t });
      tone({ f: f * 3.93, type: 'sine', g: 0.028, dur: 0.07, a: 0.001, t: t });
      tone({ f: f * 9.8, type: 'sine', g: 0.012, dur: 0.03, a: 0.001, t: t });
    },
    deliver: function (n) {
      const base = 8 + Math.min(4, n || 1);
      tone({ f: note(base) * 2, type: 'sine', g: 0.09, dur: 0.3 });
      tone({ f: note(base + 2) * 2, type: 'sine', g: 0.07, dur: 0.4, t: 0.07 });
    },
    bridge: function () {
      noise({ f: 1500, q: 1.4, g: 0.16, dur: 0.035 });
      tone({ f: 680, to: 440, type: 'triangle', g: 0.13, dur: 0.09 });
      tone({ f: 110, to: 70, type: 'sine', g: 0.16, dur: 0.14 });
    },
    error: function () {
      tone({ f: 170, to: 130, type: 'sine', g: 0.12, dur: 0.14 });
      tone({ f: 150, to: 118, type: 'sine', g: 0.1, dur: 0.16, t: 0.11 });
      noise({ f: 260, q: 0.8, g: 0.05, dur: 0.06 });
    },
    reveal: function () {
      tone({ f: note(10), type: 'triangle', g: 0.075, dur: 0.3 });
      tone({ f: note(13), type: 'sine', g: 0.055, dur: 0.42, t: 0.08 });
    },
    warn: function (level) {
      tone({ f: 196, type: 'sine', g: 0.055 + 0.04 * (level || 0), dur: 0.11 });
      noise({ f: 500, q: 1, g: 0.02, dur: 0.03 });
    },
    upgrade: function () {
      [8, 12, 15].forEach(function (n, i) { tone({ f: note(n), type: 'triangle', g: 0.085, dur: 0.6, t: i * 0.07 }); });
      tone({ f: note(4), type: 'sine', g: 0.09, dur: 0.8 });
    },
    gameover: function () {
      [12, 10, 8, 5].forEach(function (n, i) { tone({ f: note(n), type: 'triangle', g: 0.1, dur: 0.5, t: i * 0.16 }); });
      tone({ f: 98, type: 'sine', g: 0.12, dur: 1.0, t: 0.1 });
    },
    start: function () {
      [6, 8, 10, 13].forEach(function (n, i) { tone({ f: note(n) * 2, type: 'sine', g: 0.07, dur: 0.3, t: i * 0.055 }); });
    }
  };

  window.MetroAudio = A;
})();
