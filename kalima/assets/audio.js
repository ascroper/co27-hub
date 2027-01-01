/* 《칼리마》 — OST 풀 매니저(6곡 · 셔플 · 2초 크로스페이드) + 레이어드 Web Audio 효과음 */
(function (global) {
  'use strict';
  const POOLS = {
    dunes: ['assets/ost-dunes-1.mp3', 'assets/ost-dunes-2.mp3'],
    ruins: ['assets/ost-ruins-1.mp3', 'assets/ost-ruins-2.mp3'],
    combat: ['assets/ost-combat-1.mp3', 'assets/ost-combat-2.mp3'],
  };
  const ALL = [];
  for (const k in POOLS) POOLS[k].forEach((src, i) => ALL.push({ pool: k, idx: i, src }));

  const settings = { ostOn: true, ostVol: 0.75, sfxOn: true, sfxVol: 0.8 };
  let ac = null, master = null, sfxGain = null, noiseBuf = null;
  let unlocked = false;

  /* ── OST: 두 덱 크로스페이드 ── */
  const decks = [makeDeck(), makeDeck()];
  let active = 0, current = { pool: null, idx: -1, trackSrc: null };
  let fadeTimer = null, switching = false;
  let lastPlayed = { dunes: -1, ruins: -1, combat: -1 };
  const playLog = [];
  const preload = {};
  function makeDeck() { const a = new Audio(); a.preload = 'auto'; a.volume = 0; a.loop = false; a.crossOrigin = 'anonymous'; return a; }
  function initTracks() {
    ALL.forEach((t) => { if (!preload[t.src]) { const a = new Audio(); a.preload = 'auto'; a.src = t.src; preload[t.src] = a; } });
    decks.forEach((d) => { d.src = POOLS.dunes[0]; });
    decks[0].addEventListener('ended', () => { if (!switching && current.pool) nextInPool(); });
    decks[1].addEventListener('ended', () => { if (!switching && current.pool) nextInPool(); });
    decks[0].addEventListener('timeupdate', () => onTime(decks[0]));
    decks[1].addEventListener('timeupdate', () => onTime(decks[1]));
  }
  const CROSS = 2.0;
  function onTime(d) {
    if (switching || !current.pool || d !== decks[active]) return;
    if (!d.duration || !isFinite(d.duration)) return;
    if (d.duration - d.currentTime <= CROSS + 0.05) nextInPool();
  }
  function pickNext(pool, avoidIdx) {
    const arr = POOLS[pool]; if (!arr) return 0;
    if (arr.length === 1) return 0;
    let i = Math.floor(Math.random() * arr.length);
    if (i === avoidIdx) i = (i + 1) % arr.length;
    if (i === lastPlayed[pool] && arr.length > 1) i = (i + 1) % arr.length;
    return i;
  }
  function baseVol() { return settings.ostOn ? settings.ostVol * 0.62 : 0; }
  function fadeDeck(d, from, to, ms, done) {
    const t0 = performance.now();
    clearInterval(d._fade);
    d._fade = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / ms);
      d.volume = Math.max(0, Math.min(1, from + (to - from) * k));
      if (k >= 1) { clearInterval(d._fade); d._fade = null; if (done) done(); }
    }, 40);
  }
  function stopAllDecks(ms) {
    decks.forEach((d) => { if (!d.paused) fadeDeck(d, d.volume, 0, ms || 600, () => { try { d.pause(); } catch (e) {} }); });
  }
  function nextInPool() {
    if (!current.pool) return;
    const pool = current.pool, idx = pickNext(pool, current.idx);
    crossTo(pool, idx);
  }
  function crossTo(pool, idx) {
    const src = POOLS[pool][idx], next = 1 - active, prev = decks[active];
    switching = true;
    lastPlayed[pool] = idx; current = { pool, idx, trackSrc: src };
    const nd = decks[next];
    try { nd.pause(); } catch (e) {}
    nd.src = src; nd.currentTime = 0; nd.volume = 0;
    const go = () => {
      const pr = nd.play();
      if (pr && pr.catch) pr.catch(() => {});
      fadeDeck(prev, prev.volume, 0, CROSS * 1000, () => { try { prev.pause(); } catch (e) {} });
      fadeDeck(nd, 0, baseVol(), CROSS * 1000);
      active = next; switching = false;
      playLog.push({ t: Math.round(performance.now()), pool, idx, src });
      if (playLog.length > 40) playLog.shift();
    };
    if (nd.readyState >= 1) go(); else { nd.addEventListener('canplay', go, { once: true }); setTimeout(() => { if (switching) go(); }, 900); }
  }
  function setPool(pool) {
    if (!pool) return;
    if (current.pool === pool) return;
    if (!unlocked) { current.pool = pool; return; }
    const idx = pickNext(pool, -1);
    crossTo(pool, idx);
    // 이전 풀이 남아 있는 덱 정지
    switching = true; setTimeout(() => { switching = false; }, 80);
  }
  function playStory(on, backPool) {
    if (!unlocked) return;
    if (on) {
      if (current.pool === 'ruins' && current.idx === 0 && decks[active] && !decks[active].paused) return;
      current.pool = 'ruins'; crossTo('ruins', 0); switching = true; setTimeout(() => { switching = false; }, 80);
    } else if (backPool) {
      current.pool = null; setPool(backPool);
    }
  }
  function startOst() {
    if (!unlocked) return;
    if (!current.pool) current.pool = 'dunes';
    if (current.idx < 0) crossTo(current.pool, pickNext(current.pool, -1));
    else { const d = decks[active]; const p = d.play(); if (p && p.catch) p.catch(() => {}); fadeDeck(d, d.volume, baseVol(), 600); }
  }
  function applyOstVolume() { if (unlocked && !switching) { const d = decks[active]; if (!d.paused) fadeDeck(d, d.volume, baseVol(), 250); } }
  function toggleOstPause(pause) { if (!unlocked) return; const d = decks[active]; if (pause) { fadeDeck(d, d.volume, 0, 350, () => { try { d.pause(); } catch (e) {} }); } else { const p = d.play(); if (p && p.catch) p.catch(() => {}); fadeDeck(d, d.volume, baseVol(), 450); } }

  /* ── Web Audio 효과음 ── */
  function ensureCtx() {
    if (ac) return ac;
    const AC = global.AudioContext || global.webkitAudioContext; if (!AC) return null;
    ac = new AC();
    master = ac.createGain(); master.gain.value = 0.9; master.connect(ac.destination);
    sfxGain = ac.createGain(); sfxGain.gain.value = settings.sfxOn ? settings.sfxVol : 0; sfxGain.connect(master);
    const len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    let s = 12345; for (let i = 0; i < len; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 2147483647) * 2 - 1; }
    noiseBuf = buf;
    return ac;
  }
  function env(g, t0, a, d, peak, end) { g.gain.cancelScheduledValues(t0); g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(peak, t0 + a); g.gain.exponentialRampToValueAtTime(Math.max(0.0001, end || 0.0001), t0 + a + d); }
  function tone(type, f0, f1, dur, peak, t0, dest, lp) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = type;
    o.frequency.setValueAtTime(f0, t0); if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    let node = o; if (lp) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; o.connect(f); node = f; }
    node.connect(g); g.connect(dest || sfxGain); env(g, t0, Math.min(0.012, dur * 0.15), dur, peak);
    o.start(t0); o.stop(t0 + dur + 0.05); return o;
  }
  function noise(dur, peak, t0, type, f0, f1, q, dest) {
    const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const f = ac.createBiquadFilter(); f.type = type || 'bandpass'; f.Q.value = q || 1;
    f.frequency.setValueAtTime(f0, t0); if (f1 && f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    const g = ac.createGain(); src.connect(f); f.connect(g); g.connect(dest || sfxGain);
    env(g, t0, Math.min(0.01, dur * 0.15), dur, peak);
    src.start(t0, Math.random() * 1.5); src.stop(t0 + dur + 0.05); return src;
  }
  function sfx(name, o) {
    if (!settings.sfxOn || !unlocked) return;
    if (!ensureCtx()) return;
    if (ac.state === 'suspended') { try { ac.resume(); } catch (e) {} }
    const t = ac.currentTime + 0.001, p = (o && o.p) || 1;
    switch (name) {
      case 'hit': // 금속 타격 4겹: 강철 울림 + 저역 타격 + 모래 파편 + 상승 삭
        noise(0.14, 0.5 * p, t, 'bandpass', 2100, 900, 1.4); tone('triangle', 1650 + Math.random() * 250, 1100, 0.16, 0.16 * p, t); tone('sine', 190, 62, 0.18, 0.6 * p, t); noise(0.22, 0.22 * p, t + 0.02, 'highpass', 3600, 5200, 0.8);
        break;
      case 'heavy': noise(0.2, 0.55 * p, t, 'bandpass', 1200, 380, 1.3); tone('sine', 130, 42, 0.32, 0.85 * p, t); tone('sawtooth', 320, 150, 0.14, 0.14 * p, t, null, 900); break;
      case 'slash': noise(0.2, 0.34 * p, t, 'bandpass', 520, 2500, 1.8); noise(0.12, 0.16 * p, t + 0.03, 'highpass', 3000, 5200, 0.9); break;
      case 'heavySwing': noise(0.28, 0.4 * p, t, 'bandpass', 260, 1200, 1.5); tone('sine', 88, 50, 0.26, 0.4 * p, t); break;
      case 'dodge': noise(0.26, 0.36 * p, t, 'highpass', 700, 3400, 1.2); noise(0.2, 0.2 * p, t, 'bandpass', 500, 1800, 2); break;
      case 'step': noise(0.06, 0.13 * p, t, 'lowpass', 520, 240, 0.8); tone('sine', 96, 60, 0.07, 0.14 * p, t); break;
      case 'bell': tone('sine', 880, 880, 1.0, 0.24 * p, t); tone('sine', 1322, 1322, 0.8, 0.15 * p, t); tone('triangle', 2644, 2600, 0.45, 0.07 * p, t); tone('sine', 660, 668, 1.15, 0.1 * p, t); break;
      case 'coin': tone('sine', 1568, 1568, 0.22, 0.2 * p, t); tone('sine', 2093, 2090, 0.3, 0.16 * p, t + 0.07); tone('triangle', 3136, 3100, 0.16, 0.05 * p, t + 0.07); break;
      case 'buy': tone('sine', 1046, 1046, 0.18, 0.18 * p, t); tone('sine', 1568, 1568, 0.3, 0.16 * p, t + 0.09); noise(0.1, 0.1 * p, t, 'bandpass', 2600, 3800, 2); break;
      case 'ui': tone('sine', 620, 520, 0.07, 0.13 * p, t); noise(0.04, 0.07 * p, t, 'bandpass', 2400, 1800, 1.5); break;
      case 'open': tone('sine', 392, 523, 0.16, 0.13 * p, t); noise(0.14, 0.08 * p, t, 'bandpass', 900, 2400, 1.4); break;
      case 'hurt': tone('sine', 150, 58, 0.26, 0.7 * p, t); noise(0.16, 0.34 * p, t, 'lowpass', 700, 250, 0.9); tone('sawtooth', 220, 90, 0.14, 0.1 * p, t, null, 600); break;
      case 'levelup': tone('sawtooth', 261, 261, 1.1, 0.16 * p, t, null, 1500); tone('sawtooth', 392, 392, 1.1, 0.13 * p, t + 0.14, null, 1500); tone('sawtooth', 523, 523, 1.3, 0.13 * p, t + 0.28, null, 1700); tone('sine', 1046, 1046, 1.4, 0.09 * p, t + 0.42); noise(0.5, 0.12 * p, t, 'highpass', 4200, 6200, 0.7); break;
      case 'seal': tone('sine', 110, 108, 1.8, 0.5 * p, t); tone('sine', 165, 165, 1.5, 0.26 * p, t); tone('triangle', 440, 436, 1.2, 0.1 * p, t); noise(1.0, 0.24 * p, t, 'bandpass', 320, 140, 1.2); noise(0.5, 0.1 * p, t + 0.05, 'highpass', 3000, 5200, 0.8); break;
      case 'mine': tone('sine', 1318, 1318, 0.5, 0.16 * p, t); tone('sine', 1760, 1760, 0.45, 0.13 * p, t + 0.05); tone('triangle', 2637, 2637, 0.3, 0.07 * p, t + 0.1); noise(0.18, 0.2 * p, t, 'bandpass', 1800, 700, 1.4); break;
      case 'enemyShoot': tone('sawtooth', 420, 120, 0.3, 0.16 * p, t, null, 900); noise(0.24, 0.2 * p, t, 'bandpass', 900, 300, 1.6); break;
      case 'enemyDie': tone('sine', 120, 36, 0.5, 0.8 * p, t); noise(0.5, 0.4 * p, t, 'lowpass', 1400, 260, 0.9); noise(0.3, 0.2 * p, t + 0.05, 'bandpass', 3200, 1600, 1.1); break;
      case 'dodgeHit': noise(0.1, 0.2 * p, t, 'bandpass', 1400, 3000, 2); tone('sine', 760, 1300, 0.1, 0.08 * p, t); break;
      case 'quest': tone('sine', 220, 220, 1.6, 0.32 * p, t); tone('sine', 330, 330, 1.4, 0.18 * p, t + 0.1); tone('triangle', 660, 660, 1.2, 0.1 * p, t + 0.2); tone('sine', 880, 880, 1.0, 0.08 * p, t + 0.32); break;
      case 'stele': tone('sine', 196, 196, 1.4, 0.2 * p, t); tone('triangle', 294, 294, 1.2, 0.1 * p, t + 0.08); noise(0.7, 0.1 * p, t, 'bandpass', 500, 220, 1.5); break;
      default: break;
    }
  }

  /* ── 환경 앰비언스 (모래 바람 · 칼바람 · 모닥불) ── */
  let amb = null;
  function startAmbience() {
    if (!unlocked || amb || !ensureCtx()) return;
    const mkLayer = (type, f, q, g0) => { const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true; const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = ac.createGain(); g.gain.value = g0; src.connect(fl); fl.connect(g); g.connect(master); src.start(); return { fl, g }; };
    const wind = mkLayer('bandpass', 420, 0.7, 0.0), cold = mkLayer('bandpass', 1850, 1.6, 0.0), fire = mkLayer('lowpass', 760, 0.6, 0.0);
    const rumble = mkLayer('lowpass', 130, 0.5, 0.0);
    amb = { wind, cold, fire, rumble, t: 0 };
  }
  function setAmbience(o) {
    if (!amb) return;
    const k = (settings.sfxOn ? settings.sfxVol : 0) * 0.16;
    const g = (node, v) => node.g.gain.setTargetAtTime(Math.max(0, v), ac.currentTime, 0.25);
    g(amb.wind, k * (o.wind || 0)); g(amb.cold, k * (o.cold || 0)); g(amb.fire, k * (o.fire || 0)); g(amb.rumble, k * (o.storm || 0));
    amb.t = (o.t || 0);
  }

  function unlock() {
    if (unlocked) return;
    unlocked = true;
    ensureCtx(); if (ac && ac.state === 'suspended') { try { ac.resume(); } catch (e) {} }
    startAmbience(); startOst();
  }
  function setSettings(s) {
    Object.assign(settings, s || {});
    if (sfxGain) sfxGain.gain.value = settings.sfxOn ? settings.sfxVol : 0;
    applyOstVolume();
  }
  function state() {
    const d = decks[active];
    const ready = {};
    ALL.forEach((t) => { const a = preload[t.src]; ready[t.src] = a ? a.readyState : 0; });
    return {
      unlocked, pool: current.pool, idx: current.idx, src: current.trackSrc, playing: !!d && !d.paused, paused: !d || d.paused,
      time: d ? Math.round((d.currentTime || 0) * 10) / 10 : 0, duration: d && isFinite(d.duration) ? Math.round(d.duration * 10) / 10 : 0,
      volume: d ? Math.round(d.volume * 100) / 100 : 0, switching, decks: decks.map((x) => ({ src: x.src.split('/').pop(), paused: x.paused, volume: Math.round(x.volume * 100) / 100, readyState: x.readyState })),
      readyStates: ready, tracks: ALL.map((t) => t.src), playLog: playLog.slice(-12), settings: Object.assign({}, settings),
    };
  }
  initTracks();
  global.KA = { POOLS, ALL, unlock, setPool, setSettings, sfx, setAmbience, state, toggleOstPause, startOst, startAmbience, playStory, _settings: settings };
})(window);
