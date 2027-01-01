/* 《태양 항해》 소리 엔진 — 진짜 오케스트라 MP3 배경음(크로스페이드) + 정밀 합성 효과음 */
(function (global) {
  'use strict';

  const BGM_SRC = { desert: 'assets/bgm-desert.mp3', boss: 'assets/bgm-boss.mp3' };
  const BGM_BASE = { desert: 0.78, boss: 0.9 };
  const CROSS_MS = 1100;

  let ctx = null, master = null, sfxBus = null, comp = null, noiseBuf = null;
  let unlocked = false;

  const cfg = { bgmOn: true, bgmVol: 0.7, sfxOn: true, sfxVol: 0.8 };
  let duckLevel = 1, duckTarget = 1;

  /* ── 배경음 (HTMLAudio 2트랙 크로스페이드) ── */
  const tracks = {};
  let activeBgm = null, wantBgm = null, bgmStarted = false;
  let fadeTimer = null;
  const fade = { desert: 0, boss: 0 };

  function makeTracks() {
    if (tracks.desert) return;
    for (const k of Object.keys(BGM_SRC)) {
      const a = new Audio(BGM_SRC[k]);
      a.loop = true;
      a.preload = 'auto';
      a.volume = 0;
      a.setAttribute('playsinline', '');
      a.addEventListener('error', () => { a.__err = (a.error && a.error.code) || -1; });
      tracks[k] = a;
    }
    document.addEventListener('visibilitychange', () => { tickDuck(); });
  }

  function bgmTargetVol(name) {
    if (!cfg.bgmOn || !name) return 0;
    return Math.max(0, Math.min(1, cfg.bgmVol * BGM_BASE[name] * duckLevel));
  }

  function startFade() {
    if (fadeTimer) return;
    const stepMs = 60;
    fadeTimer = setInterval(() => {
      const k = stepMs / CROSS_MS;
      let busy = false;
      for (const name of Object.keys(tracks)) {
        const want = (name === activeBgm && bgmStarted) ? 1 : 0;
        const cur = fade[name];
        let next = cur < want ? Math.min(want, cur + k) : Math.max(want, cur - k);
        fade[name] = next;
        const a = tracks[name];
        const tv = bgmTargetVol(name) * next;
        a.volume = Math.max(0, Math.min(1, tv));
        if (next <= 0 && want === 0 && !a.paused) { try { a.pause(); } catch (e) {} }
        if (next > 0.001 && a.paused && bgmStarted) { const p = a.play(); if (p && p.catch) p.catch(() => {}); }
        if (Math.abs(next - want) > 0.001) busy = true;
      }
      if (!busy) { clearInterval(fadeTimer); fadeTimer = null; }
    }, stepMs);
  }

  function playBgm(name) {
    makeTracks();
    wantBgm = name;
    if (!unlocked) return;
    if (activeBgm === name && bgmStarted) { startFade(); return; }
    activeBgm = name;
    bgmStarted = true;
    const a = tracks[name];
    if (a.readyState < 2 && a.load) { try { a.load(); } catch (e) {} }
    const p = a.play();
    if (p && p.catch) p.catch(() => {});
    startFade();
  }

  function stopBgm() {
    activeBgm = null; bgmStarted = false;
    startFade();
  }

  function setDuck(v) { duckTarget = v; tickDuck(); }
  function tickDuck() {
    duckLevel = duckTarget;
    if (tracks.desert || tracks.boss) {
      for (const name of Object.keys(tracks)) {
        const a = tracks[name];
        if (a) a.volume = Math.max(0, Math.min(1, bgmTargetVol(name) * fade[name]));
      }
      if (!fadeTimer && bgmStarted) {
        for (const name of Object.keys(tracks)) {
          const a = tracks[name];
          const want = name === activeBgm ? 1 : 0;
          if (want > 0 && fade[name] > 0 && a.paused) { const p = a.play(); if (p && p.catch) p.catch(() => {}); }
        }
      }
    }
  }

  /* ── Web Audio ── */
  function initCtx() {
    if (ctx) return true;
    try {
      const AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.9;
      comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.knee.value = 22; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.22;
      sfxBus = ctx.createGain(); sfxBus.gain.value = cfg.sfxVol;
      sfxBus.connect(comp); comp.connect(master); master.connect(ctx.destination);
      // white noise 2s
      const len = Math.floor(ctx.sampleRate * 2);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      return true;
    } catch (e) { ctx = null; return false; }
  }

  function unlock() {
    makeTracks();
    if (!initCtx()) return;
    if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
    if (!unlocked) {
      unlocked = true;
      if (wantBgm) { const n = wantBgm; activeBgm = null; bgmStarted = false; playBgm(n); }
    }
  }

  function now() { return ctx.currentTime; }
  function ok() { return ctx && ctx.state !== 'closed' && cfg.sfxOn && cfg.sfxVol > 0.001; }

  function env(g, t0, a, d, peak) {
    g.gain.cancelScheduledValues(t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d);
  }

  function tone(type, f0, f1, t0, a, d, vol, dest) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t0);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + a + d);
    env(g, t0, a, d, vol);
    o.connect(g); g.connect(dest || sfxBus);
    o.start(t0); o.stop(t0 + a + d + 0.05);
    return { o, g };
  }

  function noise(t0, dur, vol, fType, f0, f1, q, dest) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const flt = ctx.createBiquadFilter(); flt.type = fType || 'bandpass';
    flt.frequency.setValueAtTime(f0, t0);
    if (f1 && f1 !== f0) flt.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t0 + dur);
    flt.Q.value = q || 0.9;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + Math.min(0.03, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(flt); flt.connect(g); g.connect(dest || sfxBus);
    s.start(t0, Math.random() * 1.5); s.stop(t0 + dur + 0.05);
  }

  let windNodes = null;
  function startWind() {
    if (!initCtx()) return;
    if (windNodes) { windNodes.g.gain.setTargetAtTime(0.0001, now(), 0.15); return; }
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'bandpass'; lp.frequency.value = 520; lp.Q.value = 0.55;
    const lp2 = ctx.createBiquadFilter(); lp2.type = 'lowpass'; lp2.frequency.value = 2400;
    const g = ctx.createGain(); g.gain.value = 0.0001;
    const g2 = ctx.createGain(); g2.gain.value = 0.0001; // low rumble
    const s2 = ctx.createBufferSource(); s2.buffer = noiseBuf; s2.loop = true;
    const lpL = ctx.createBiquadFilter(); lpL.type = 'lowpass'; lpL.frequency.value = 190;
    s.connect(lp); lp.connect(lp2); lp2.connect(g); g.connect(sfxBus);
    s2.connect(lpL); lpL.connect(g2); g2.connect(sfxBus);
    s.start(0); s2.start(0, 0.7);
    windNodes = { s, lp, g, g2, lp2 };
    g.gain.setTargetAtTime(0.09, now(), 0.4);
    g2.gain.setTargetAtTime(0.05, now(), 0.4);
  }
  function wind(speedNorm, boosting) {
    if (!windNodes || !ctx) return;
    const t = now();
    const n = Math.max(0, Math.min(1.6, speedNorm));
    const vol = cfg.sfxOn ? 0.03 + n * 0.1 + (boosting ? 0.05 : 0) : 0.0001;
    windNodes.g.gain.setTargetAtTime(Math.max(0.0001, vol), t, 0.12);
    windNodes.g2.gain.setTargetAtTime(Math.max(0.0001, (cfg.sfxOn ? 0.025 + n * 0.06 : 0.0001)), t, 0.15);
    windNodes.lp.frequency.setTargetAtTime(360 + n * 900 + (boosting ? 420 : 0), t, 0.15);
    windNodes.lp2.frequency.setTargetAtTime(1500 + n * 1600, t, 0.2);
  }
  function stopWind() {
    if (!windNodes || !ctx) return;
    windNodes.g.gain.setTargetAtTime(0.0001, now(), 0.25);
    windNodes.g2.gain.setTargetAtTime(0.0001, now(), 0.25);
  }
  function resetWind() {
    if (!windNodes || !ctx) return;
    const t = now();
    windNodes.g.gain.setTargetAtTime(0.09, t, 0.3);
    windNodes.g2.gain.setTargetAtTime(0.05, t, 0.3);
  }

  /* ── 충전 루프 ── */
  let chargeNodes = null;
  function chargeStart() {
    if (!initCtx() || chargeNodes) return;
    const t = now();
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(150, t);
    const o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.setValueAtTime(300, t);
    const flt = ctx.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.setValueAtTime(700, t); flt.Q.value = 2.2;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.08);
    // shimmer
    const o3 = ctx.createOscillator(); o3.type = 'sine'; o3.frequency.setValueAtTime(900, t);
    const g3 = ctx.createGain(); g3.gain.setValueAtTime(0.0001, t);
    o.connect(flt); o2.connect(flt); flt.connect(g); g.connect(sfxBus);
    o3.connect(g3); g3.connect(sfxBus);
    o.start(t); o2.start(t); o3.start(t);
    chargeNodes = { o, o2, o3, flt, g, g3 };
  }
  function chargeUpdate(p) {
    if (!chargeNodes || !ctx) return;
    const t = now(); const k = Math.max(0, Math.min(1, p));
    chargeNodes.o.frequency.setTargetAtTime(150 + k * 640, t, 0.03);
    chargeNodes.o2.frequency.setTargetAtTime(300 + k * 1280, t, 0.03);
    chargeNodes.flt.frequency.setTargetAtTime(700 + k * 3600, t, 0.04);
    chargeNodes.g.gain.setTargetAtTime(cfg.sfxOn ? 0.07 + k * 0.09 : 0.0001, t, 0.04);
    chargeNodes.o3.frequency.setTargetAtTime(900 + k * 1700, t, 0.03);
    chargeNodes.g3.gain.setTargetAtTime(k >= 1 ? (0.035 + 0.015 * Math.sin(t * 26)) : 0.0001, t, 0.05);
  }
  function chargeStop() {
    if (!chargeNodes || !ctx) return;
    const n = chargeNodes; chargeNodes = null; const t = now();
    try {
      n.g.gain.cancelScheduledValues(t); n.g.gain.setTargetAtTime(0.0001, t, 0.03);
      n.g3.gain.setTargetAtTime(0.0001, t, 0.03);
      n.o.stop(t + 0.18); n.o2.stop(t + 0.18); n.o3.stop(t + 0.18);
    } catch (e) {}
  }

  /* ── 효과음 ── */
  function gate(step) {
    if (!ok()) return; const t = now();
    const scale = [0, 2, 4, 7, 9, 12, 14, 16];
    const base = 523.25 * Math.pow(2, (scale[Math.min(step, scale.length - 1)] || 0) / 12);
    noise(t, 0.55, 0.2, 'bandpass', 500, 3800, 1.1);          // 바람 가르기
    noise(t + 0.02, 0.9, 0.1, 'highpass', 5200, 4200, 0.7);   // 반짝임
    tone('triangle', base, base, t + 0.0, 0.01, 0.55, 0.16);
    tone('triangle', base * 1.5, base * 1.5, t + 0.06, 0.01, 0.5, 0.12);
    tone('sine', base * 2, base * 2, t + 0.12, 0.01, 0.6, 0.09);
    tone('sine', 98, 58, t, 0.02, 0.3, 0.22);                 // 공명 저음
  }

  function tapShot() {
    if (!ok()) return; const t = now();
    tone('sawtooth', 1250, 280, t, 0.004, 0.12, 0.1);
    noise(t, 0.14, 0.16, 'highpass', 1800, 900, 0.8);
    tone('sine', 210, 90, t, 0.004, 0.1, 0.12);
  }

  function blast(power) {
    if (!ok()) return; const t = now(); const p = Math.max(0.3, Math.min(1, power || 1));
    // 묵직한 저음
    tone('sine', 132, 30, t, 0.012, 0.55 + 0.25 * p, 0.5 * p + 0.2);
    tone('triangle', 88, 34, t + 0.01, 0.02, 0.5, 0.28 * p);
    // 모래 비산 노이즈: 저역 → 중역 → 고역 3층
    noise(t, 0.7 + 0.4 * p, 0.36 * p, 'lowpass', 900, 140, 0.7);
    noise(t, 0.42, 0.22 * p, 'bandpass', 1700, 420, 0.9);
    noise(t + 0.02, 0.55, 0.12 * p, 'highpass', 3200, 2600, 0.7);
    // 균열
    noise(t, 0.09, 0.24 * p, 'highpass', 2600, 1400, 0.6);
    tone('sawtooth', 240, 70, t, 0.005, 0.18, 0.12 * p);
  }

  function crystal(step) {
    if (!ok()) return; const t = now();
    const pent = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26];
    const f = 784 * Math.pow(2, (pent[Math.min(step, pent.length - 1)] || 0) / 12);
    tone('sine', f, f, t, 0.003, 0.34, 0.14);
    tone('sine', f * 2.01, f * 2.01, t, 0.003, 0.22, 0.07);
    tone('triangle', f * 2.98, f * 2.98, t + 0.01, 0.003, 0.14, 0.045);
    noise(t, 0.08, 0.09, 'highpass', 5200, 3600, 0.8);
  }

  function metal(step) {
    if (!ok()) return; const t = now();
    const f = 300 + (step || 0) * 18;
    tone('triangle', f, f * 0.92, t, 0.003, 0.28, 0.15);
    tone('triangle', f * 1.51, f * 1.5, t, 0.003, 0.2, 0.09);
    tone('sine', f * 2.43, f * 2.4, t, 0.002, 0.14, 0.06);
    noise(t, 0.07, 0.2, 'bandpass', 2400, 1200, 1.2);
    tone('sine', 120, 60, t, 0.004, 0.14, 0.18);
  }

  function stone(step) {
    if (!ok()) return; const t = now();
    noise(t, 0.5, 0.26, 'lowpass', 520, 110, 0.8);
    noise(t, 0.16, 0.16, 'bandpass', 1100, 400, 1.0);
    tone('sine', 96 - (step || 0) * 5, 42, t, 0.01, 0.32, 0.28);
  }

  function dash() {
    if (!ok()) return; const t = now();
    noise(t, 0.34, 0.3, 'bandpass', 420, 2600, 1.4);
    noise(t + 0.04, 0.4, 0.16, 'bandpass', 2400, 380, 1.2);
    tone('sawtooth', 320, 96, t, 0.01, 0.28, 0.07);
  }

  function hurt() {
    if (!ok()) return; const t = now();
    tone('sawtooth', 180, 48, t, 0.005, 0.3, 0.28);
    noise(t, 0.26, 0.3, 'lowpass', 700, 160, 0.8);
    tone('triangle', 90, 44, t, 0.004, 0.22, 0.2);
  }

  function pickup() {
    if (!ok()) return; const t = now();
    tone('sine', 1040, 1480, t, 0.004, 0.09, 0.055);
    tone('triangle', 1560, 2080, t + 0.02, 0.003, 0.07, 0.03);
  }

  function block() {
    if (!ok()) return; const t = now();
    tone('sine', 1320, 620, t, 0.002, 0.12, 0.12);
    noise(t, 0.1, 0.14, 'bandpass', 2800, 1600, 1.5);
  }

  function bossRoar() {
    if (!ok()) return; const t = now();
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(62, t); o.frequency.exponentialRampToValueAtTime(38, t + 1.5);
    o2.type = 'sawtooth'; o2.frequency.setValueAtTime(93, t); o2.frequency.exponentialRampToValueAtTime(54, t + 1.5);
    lfo.type = 'sine'; lfo.frequency.value = 17; lg.gain.value = 9;
    lfo.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency);
    const flt = ctx.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.setValueAtTime(340, t); flt.frequency.exponentialRampToValueAtTime(180, t + 1.5); flt.Q.value = 2.4;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.4, t + 0.18); g.gain.setValueAtTime(0.4, t + 0.9); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.7);
    o.connect(flt); o2.connect(flt); flt.connect(g); g.connect(sfxBus);
    o.start(t); o2.start(t); lfo.start(t); o.stop(t + 1.8); o2.stop(t + 1.8); lfo.stop(t + 1.8);
    noise(t, 1.5, 0.22, 'lowpass', 420, 120, 0.9);
  }

  function slam() {
    if (!ok()) return; const t = now();
    tone('sine', 74, 26, t, 0.01, 0.75, 0.55);
    noise(t, 0.75, 0.4, 'lowpass', 620, 90, 0.8);
    noise(t + 0.02, 0.3, 0.14, 'bandpass', 1500, 500, 0.9);
  }

  function fanfare() {
    if (!ok()) return; const t = now();
    const notes = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99];
    notes.forEach((f, i) => {
      const st = t + i * 0.11;
      const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), flt = ctx.createBiquadFilter();
      o.type = 'sawtooth'; o2.type = 'square'; o.frequency.value = f; o2.frequency.value = f / 2;
      flt.type = 'lowpass'; flt.frequency.setValueAtTime(600, st); flt.frequency.exponentialRampToValueAtTime(2600, st + 0.08); flt.frequency.exponentialRampToValueAtTime(900, st + 0.7);
      g.gain.setValueAtTime(0.0001, st); g.gain.exponentialRampToValueAtTime(0.11, st + 0.03); g.gain.setValueAtTime(0.11, st + 0.42); g.gain.exponentialRampToValueAtTime(0.0001, st + 0.95);
      o.connect(flt); o2.connect(flt); flt.connect(g); g.connect(sfxBus);
      o.start(st); o2.start(st); o.stop(st + 1.0); o2.stop(st + 1.0);
    });
    // 팀파니
    [130.8, 130.8, 196].forEach((f, i) => { const st = t + i * 0.22; tone('sine', f, f * 0.86, st, 0.005, 0.35, 0.28); noise(st, 0.16, 0.1, 'lowpass', 500, 200, 0.7); });
    noise(t, 1.1, 0.08, 'highpass', 5000, 3800, 0.6);
  }

  function zoneHorn() {
    if (!ok()) return; const t = now();
    [98, 147, 196].forEach((f, i) => tone('sawtooth', f, f, t + i * 0.04, 0.12, 1.3, 0.08));
    noise(t, 1.2, 0.12, 'bandpass', 400, 1600, 0.7);
  }

  function fail() {
    if (!ok()) return; const t = now();
    [392, 349.2, 293.7, 261.6, 196].forEach((f, i) => {
      const st = t + i * 0.16;
      tone('sawtooth', f, f, st, 0.02, 0.5, 0.08);
      tone('triangle', f, f, st, 0.02, 0.5, 0.08);
    });
    tone('sine', 65, 32, t, 0.05, 1.1, 0.3);
  }

  function click(pitch) {
    if (!ok()) return; const t = now();
    const k = pitch || 1;
    tone('triangle', 760 * k, 620 * k, t, 0.002, 0.06, 0.14);
    tone('sine', 1520 * k, 1240 * k, t, 0.002, 0.045, 0.07);
    noise(t, 0.045, 0.1, 'bandpass', 3200 * k, 2200, 1.4);
    tone('sine', 190, 120, t, 0.002, 0.05, 0.08);
  }

  function buy() {
    if (!ok()) return; const t = now();
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone('triangle', f, f, t + i * 0.065, 0.004, 0.28, 0.11));
    tone('sine', 130.8, 110, t, 0.01, 0.3, 0.2);
    noise(t + 0.22, 0.4, 0.05, 'highpass', 6000, 5000, 0.6);
  }

  function deny() {
    if (!ok()) return; const t = now();
    tone('sawtooth', 150, 118, t, 0.01, 0.15, 0.09);
    tone('sawtooth', 122, 98, t + 0.12, 0.01, 0.16, 0.08);
  }

  function setSettings(s) {
    if (!s) return;
    cfg.bgmOn = !!s.bgmOn; cfg.bgmVol = Math.max(0, Math.min(1, s.bgmVol));
    cfg.sfxOn = !!s.sfxOn; cfg.sfxVol = Math.max(0, Math.min(1, s.sfxVol));
    if (sfxBus && ctx) sfxBus.gain.setTargetAtTime(cfg.sfxOn ? cfg.sfxVol : 0.0001, now(), 0.03);
    if (windNodes && ctx) {
      windNodes.g.gain.setTargetAtTime(cfg.sfxOn ? 0.09 : 0.0001, now(), 0.15);
      windNodes.g2.gain.setTargetAtTime(cfg.sfxOn ? 0.05 : 0.0001, now(), 0.15);
    }
    tickDuck();
  }

  function bgmInfo() {
    makeTracks();
    const out = {};
    for (const k of Object.keys(tracks)) {
      const a = tracks[k];
      out[k] = { readyState: a.readyState, paused: a.paused, currentTime: +a.currentTime.toFixed(2), duration: isFinite(a.duration) ? +a.duration.toFixed(2) : null, volume: +a.volume.toFixed(3), error: a.__err || null, networkState: a.networkState };
    }
    return { active: activeBgm, started: bgmStarted, unlocked, ctx: ctx ? ctx.state : null, tracks: out };
  }

  makeTracks();

  global.Sound = {
    unlock, setSettings, playBgm, stopBgm, setDuck,
    startWind, wind, stopWind, resetWind,
    chargeStart, chargeUpdate, chargeStop,
    gate, tapShot, blast, crystal, metal, stone, dash, hurt, pickup, block,
    bossRoar, slam, fanfare, zoneHorn, fail, click, buy, deny,
    bgmInfo,
  };
})(window);
