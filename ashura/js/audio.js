/* 《아슈라》 — 여덟 곡의 악장(2초 크로스페이드·중복 없는 무작위)과 결을 쌓은 효과음 */
(function () {
  'use strict';

  var STORY = window.ASHURA_STORY;
  var TRACKS = STORY.TRACKS;
  var SETTINGS_KEY = 'ashura.settings.v1';

  function trackById(id) { for (var i = 0; i < TRACKS.length; i++) if (TRACKS[i].id === id) return TRACKS[i]; return null; }
  function groupTracks(group) { return TRACKS.filter(function (t) { return t.group === group; }); }
  var MOOD_GROUP = { council: 'council', battle: 'battle', chant: 'chant', desert: 'desert', chronicle: 'chronicle' };

  var A = {
    settings: { bgmOn: true, sfxOn: true, bgmVol: 0.55, sfxVol: 0.7, followMood: true, shuffle: true, loop: true },
    ctx: null, noiseBuf: null,
    elA: null, elB: null, active: null, curId: null,
    moodGroup: 'chronicle', queue: [], qIndex: 0, history: {}, lastByGroup: {},
    fading: null, listeners: [], unlocked: false, manual: false, _battleRestore: null,
    XFADE: 2000
  };

  function loadSettings() {
    try {
      var raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        var o = JSON.parse(raw);
        ['bgmOn', 'sfxOn', 'followMood', 'shuffle', 'loop'].forEach(function (k) { if (typeof o[k] === 'boolean') A.settings[k] = o[k]; });
        ['bgmVol', 'sfxVol'].forEach(function (k) { if (typeof o[k] === 'number' && o[k] >= 0 && o[k] <= 1) A.settings[k] = o[k]; });
      }
    } catch (e) { /* ignore */ }
  }
  function saveSettings() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(A.settings)); } catch (e) { /* ignore */ } }

  function emit() {
    A.listeners.forEach(function (fn) { try { fn(); } catch (e) { /* ignore */ } });
  }
  function onChange(fn) { A.listeners.push(fn); }

  function ensureElements() {
    if (A.elA) return;
    A.elA = new Audio(); A.elB = new Audio();
    [A.elA, A.elB].forEach(function (el) {
      el.preload = 'auto'; el.volume = 0; el.setAttribute('playsinline', '');
    });
    A.elA.addEventListener('ended', onEnded);
    A.elB.addEventListener('ended', onEnded);
    [A.elA, A.elB].forEach(function (el) {
      el.addEventListener('timeupdate', function () { if (el === A.active) emit(); });
    });
    A.active = A.elA;
  }

  function onEnded() {
    if (!A.settings.loop && A.qIndex >= A.queue.length - 1) { emit(); return; }
    advance(1);
  }

  function buildQueue(group, startId) {
    var list = groupTracks(group).map(function (t) { return t.id; });
    if (!list.length) return [];
    if (startId && list.indexOf(startId) >= 0) {
      var rest = list.filter(function (id) { return id !== startId; });
      if (A.settings.shuffle) rest = shuffleArr(rest);
      return [startId].concat(rest);
    }
    var last = A.lastByGroup[group];
    var head = list.filter(function (id) { return id !== last; });
    if (!head.length) head = list.slice();
    if (A.settings.shuffle) head = shuffleArr(head);
    var tail = list.filter(function (id) { return head.indexOf(id) < 0; });
    return head.concat(tail);
  }

  function shuffleArr(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  function startGroup(group, opts) {
    opts = opts || {};
    A.moodGroup = group;
    A.queue = buildQueue(group, opts.startId || null);
    A.qIndex = 0;
    if (A.queue.length) playTrack(A.queue[0], { instant: opts.instant });
  }

  function cycleGroup(dir) {
    var ORDER = ['chant', 'council', 'battle', 'chronicle', 'desert'];
    var cur = trackById(A.curId);
    var gi = ORDER.indexOf(cur ? cur.group : A.moodGroup);
    if (gi < 0) gi = 0;
    var ng = ORDER[(gi + (dir > 0 ? 1 : ORDER.length - 1)) % ORDER.length];
    A.moodGroup = ng;
    A.settings.followMood = false;
    A.manual = true;
    A.queue = buildQueue(ng, null);
    A.qIndex = 0;
    if (A.queue.length) playTrack(A.queue[0]);
  }

  function advance(dir, opts) {
    opts = opts || {};
    if (!A.queue.length) return;
    if (A.queue.length <= 1) {
      if (opts.manual) { cycleGroup(dir); return; }
      if (dir > 0) {
        if (!A.settings.loop) { emit(); return; }
        playTrack(A.queue[0], { restart: true });
      }
      return;
    }
    if (dir > 0) {
      if (A.qIndex < A.queue.length - 1) { A.qIndex += 1; }
      else {
        if (!A.settings.loop) { emit(); return; }
        A.queue = buildQueue(A.moodGroup, null);
        A.qIndex = 0;
      }
    } else {
      if (A.qIndex > 0) { A.qIndex -= 1; }
      else if (opts.manual) { cycleGroup(-1); return; }
      else { playTrack(A.queue[0], { restart: true }); return; }
    }
    var id = A.queue[A.qIndex];
    if (id) playTrack(id);
  }

  function setVolumeSmooth(el, from, to, ms, done) {
    var t0 = performance.now();
    function step(now) {
      var t = Math.min(1, (now - t0) / ms);
      try { el.volume = Math.max(0, Math.min(1, from + (to - from) * t)); } catch (e) { /* ignore */ }
      if (t < 1) { A._vf = requestAnimationFrame(step); } else if (done) done();
    }
    A._vf = requestAnimationFrame(step);
  }

  function targetVol() { return A.settings.bgmOn ? A.settings.bgmVol : 0; }

  function playTrack(id, opts) {
    opts = opts || {};
    ensureElements();
    var tr = trackById(id);
    if (!tr) return;
    if (A.curId === id && A.active && !A.active.paused && !opts.restart) { return; }
    var out = A.active;
    var inc = (out === A.elA) ? A.elB : A.elA;
    var hadOut = out && A.curId && !out.paused && !opts.instant;
    A.history[id] = (A.history[id] || 0) + 1;
    A.lastByGroup[tr.group] = id;
    A.curId = id;
    A.active = inc;
    inc.src = tr.file;
    try { inc.currentTime = 0; } catch (e) { /* ignore */ }
    inc.volume = 0;
    if (!A.settings.bgmOn) {
      try { if (out && out !== inc) { out.pause(); out.volume = 0; } } catch (e) { /* ignore */ }
      emit();
      return;
    }
    var p = inc.play();
    if (p && p.catch) p.catch(function () { /* blocked until gesture */ });
    if (A._vf) cancelAnimationFrame(A._vf);
    var dur = opts.instant ? 0 : (hadOut ? A.XFADE : 700);
    if (dur === 0) {
      try { if (out && out !== inc) { out.pause(); out.volume = 0; } } catch (e) { /* ignore */ }
      try { inc.volume = targetVol(); } catch (e) { /* ignore */ }
    } else {
      var fromOut = out ? out.volume : 0;
      var outRef = out;
      var t0 = null;
      var toIn = targetVol();
      var fade = function (now) {
        if (t0 === null) t0 = now;
        var t = Math.min(1, (now - t0) / dur);
        var e = t * t * (3 - 2 * t);
        try { inc.volume = Math.max(0, Math.min(1, toIn * e)); } catch (er) { /* ignore */ }
        if (outRef && outRef !== inc && hadOut) { try { outRef.volume = Math.max(0, Math.min(1, fromOut * (1 - e))); } catch (er) { /* ignore */ } }
        if (t < 1) { A._vf = requestAnimationFrame(fade); }
        else if (outRef && outRef !== inc && hadOut) { try { outRef.pause(); outRef.volume = 0; } catch (er) { /* ignore */ } }
      };
      A._vf = requestAnimationFrame(fade);
    }
    emit();
  }

  function setMood(mood, opts) {
    var group = MOOD_GROUP[mood] || 'council';
    // 전투 악장은 사용자가 악장에서 곡을 직접 고른 뒤에도 반드시 끼어든다 — 전투가 끝나면 듣던 곡으로 돌아간다.
    if (mood === 'battle') {
      if (A._battleRestore == null && (!A.settings.followMood || A.manual)) {
        A._battleRestore = { id: A.curId };
      }
      if (A.curId && trackById(A.curId) && trackById(A.curId).group === group && A.active && !A.active.paused) { A.moodGroup = group; return; }
      startGroup(group, opts);
      return;
    }
    if (A._battleRestore) {
      var br = A._battleRestore; A._battleRestore = null;
      var bt = br.id ? trackById(br.id) : null;
      if (bt) {
        A.moodGroup = bt.group;
        A.queue = buildQueue(bt.group, bt.id);
        A.qIndex = 0;
        playTrack(bt.id);
        return;
      }
    }
    if (!A.settings.followMood) return;
    if (A.manual) { A.manual = false; }
    if (A.curId && trackById(A.curId) && trackById(A.curId).group === group && A.active && !A.active.paused) { A.moodGroup = group; return; }
    startGroup(group, opts);
  }

  /* ───── 사용자가 직접 고른 곡 ───── */
  function pick(id) {
    var tr = trackById(id); if (!tr) return;
    A._battleRestore = null;
    A.settings.followMood = false; saveSettings();
    A.manual = true;
    A.moodGroup = tr.group;
    A.queue = buildQueue(tr.group, id);
    A.qIndex = 0;
    playTrack(id);
  }

  function nextTrack() { if (!A.queue.length) { startGroup(A.moodGroup, { instant: false }); return; } advance(1, { manual: true }); }
  function prevTrack() { if (!A.queue.length) return; if (A.active && A.active.currentTime > 3) { try { A.active.currentTime = 0; } catch (e) { /* ignore */ } return; } advance(-1, { manual: true }); }
  function togglePlay() {
    ensureElements();
    if (!A.curId) { startGroup(A.moodGroup); return; }
    if (A.active && !A.active.paused) { A.active.pause(); emit(); }
    else if (A.active) { var p = A.active.play(); if (p && p.catch) p.catch(function () { }); emit(); }
  }
  function setBgmOn(v) {
    A.settings.bgmOn = !!v; saveSettings();
    ensureElements();
    if (!A.settings.bgmOn) {
      if (A._vf) { cancelAnimationFrame(A._vf); A._vf = 0; }
      try { if (A.active) { A.active.volume = 0; A.active.pause(); } } catch (e) { /* ignore */ }
    } else if (A.active && A.curId) {
      try { A.active.volume = targetVol(); var p = A.active.play(); if (p && p.catch) p.catch(function () { }); } catch (e) { /* ignore */ }
    }
    emit();
  }
  function setBgmVol(v) {
    A.settings.bgmVol = Math.max(0, Math.min(1, v)); saveSettings();
    ensureElements();
    if (A.settings.bgmOn && A.active) { try { A.active.volume = targetVol(); } catch (e) { } }
    emit();
  }
  function setSfxOn(v) { A.settings.sfxOn = !!v; saveSettings(); emit(); }
  function setSfxVol(v) { A.settings.sfxVol = Math.max(0, Math.min(1, v)); saveSettings(); emit(); }
  function setShuffle(v) { A.settings.shuffle = !!v; saveSettings(); emit(); }
  function setLoop(v) { A.settings.loop = !!v; saveSettings(); emit(); }
  function setFollowMood(v) {
    A.settings.followMood = !!v; saveSettings();
    if (A.settings.followMood) { A.manual = false; A._battleRestore = null; }
    emit();
  }

  /* ───── 효과음: 겹겹이 쌓은 Web Audio ───── */
  function unlock() {
    if (A.unlocked) { if (A.ctx && A.ctx.state === 'suspended') { A.ctx.resume(); } return; }
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        A.ctx = new AC();
        var len = Math.floor(A.ctx.sampleRate * 1.2);
        A.noiseBuf = A.ctx.createBuffer(1, len, A.ctx.sampleRate);
        var d = A.noiseBuf.getChannelData(0);
        for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      }
      A.unlocked = true;
    } catch (e) { A.ctx = null; }
  }

  function sfxGain(v) { return A.settings.sfxOn ? A.settings.sfxVol * v : 0; }

  function tone(opts) {
    var c = A.ctx; if (!c) return;
    var o = c.createOscillator(); var g = c.createGain();
    o.type = opts.type || 'sine';
    var now = c.currentTime + (opts.delay || 0);
    o.frequency.setValueAtTime(opts.f0, now);
    if (opts.f1 && opts.f1 !== opts.f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, opts.f1), now + (opts.glide || opts.dur));
    var v = sfxGain(opts.gain || 0.3);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), now + (opts.attack || 0.008));
    g.gain.exponentialRampToValueAtTime(0.0001, now + (opts.dur || 0.2));
    var node = o;
    if (opts.lp) { var f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = opts.lp; node.connect(f); node = f; }
    if (opts.bp) { var b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = opts.bp; b.Q.value = opts.q || 1; node.connect(b); node = b; }
    node.connect(g); g.connect(c.destination);
    o.start(now); o.stop(now + (opts.dur || 0.2) + 0.05);
  }

  function noise(opts) {
    var c = A.ctx; if (!c || !A.noiseBuf) return;
    var src = c.createBufferSource(); src.buffer = A.noiseBuf; src.loop = true;
    var f = c.createBiquadFilter(); f.type = opts.type || 'bandpass';
    f.frequency.setValueAtTime(opts.f0, c.currentTime); f.Q.value = opts.q || 1;
    if (opts.f1) f.frequency.exponentialRampToValueAtTime(opts.f1, c.currentTime + opts.dur);
    var g = c.createGain();
    var now = c.currentTime + (opts.delay || 0);
    var v = sfxGain(opts.gain || 0.2);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), now + (opts.attack || 0.02));
    g.gain.exponentialRampToValueAtTime(0.0001, now + (opts.dur || 0.25));
    src.connect(f); f.connect(g); g.connect(c.destination);
    src.start(now); src.stop(now + (opts.dur || 0.25) + 0.08);
  }

  var SFX = {
    seal: function () {
      noise({ type: 'lowpass', f0: 420, f1: 160, dur: 0.16, gain: 0.5, attack: 0.004 });
      tone({ type: 'sine', f0: 130, f1: 46, dur: 0.24, gain: 0.5, glide: 0.16 });
      tone({ type: 'triangle', f0: 880, f1: 420, dur: 0.05, gain: 0.08 });
    },
    page: function () {
      noise({ type: 'bandpass', f0: 950, f1: 3400, q: 0.9, dur: 0.3, gain: 0.24, attack: 0.05 });
      noise({ type: 'highpass', f0: 4200, dur: 0.12, gain: 0.06, delay: 0.14, attack: 0.03 });
    },
    clash: function () {
      noise({ type: 'highpass', f0: 2400, dur: 0.06, gain: 0.3, attack: 0.002 });
      tone({ type: 'square', f0: 1720, f1: 1380, dur: 0.16, gain: 0.09 });
      tone({ type: 'triangle', f0: 2480, f1: 2050, dur: 0.24, gain: 0.08 });
      tone({ type: 'sine', f0: 150, f1: 60, dur: 0.14, gain: 0.24, glide: 0.1 });
    },
    horn: function () {
      tone({ type: 'sawtooth', f0: 98, f1: 104, dur: 1.35, gain: 0.16, attack: 0.32, lp: 760 });
      tone({ type: 'sawtooth', f0: 147, f1: 152, dur: 1.2, gain: 0.11, attack: 0.36, lp: 900, delay: 0.05 });
      tone({ type: 'triangle', f0: 196, dur: 1.0, gain: 0.05, attack: 0.4, delay: 0.1 });
    },
    ember: function () {
      noise({ type: 'highpass', f0: 1500, f1: 2600, dur: 1.1, gain: 0.14, attack: 0.4 });
      noise({ type: 'bandpass', f0: 600, f1: 280, q: 0.7, dur: 1.0, gain: 0.1, attack: 0.3 });
    },
    token: function () {
      tone({ type: 'triangle', f0: 760, f1: 520, dur: 0.055, gain: 0.2 });
      noise({ type: 'bandpass', f0: 1500, q: 2.5, dur: 0.04, gain: 0.16, attack: 0.002 });
    },
    rumble: function () {
      noise({ type: 'lowpass', f0: 220, f1: 60, dur: 1.5, gain: 0.55, attack: 0.18 });
      tone({ type: 'sine', f0: 52, f1: 28, dur: 1.4, gain: 0.4, attack: 0.12, glide: 1.1 });
    },
    tap: function () { tone({ type: 'sine', f0: 1150, f1: 900, dur: 0.035, gain: 0.07 }); },
    /* ── v2.0 전투 효과음 ── */
    march: function () {
      noise({ type: 'lowpass', f0: 340, f1: 180, dur: 0.18, gain: 0.32, attack: 0.02 });
      tone({ type: 'sine', f0: 96, f1: 58, dur: 0.22, gain: 0.3, glide: 0.15 });
      noise({ type: 'lowpass', f0: 300, f1: 160, dur: 0.18, gain: 0.26, attack: 0.02, delay: 0.2 });
      tone({ type: 'sine', f0: 90, f1: 54, dur: 0.22, gain: 0.26, glide: 0.15, delay: 0.2 });
    },
    hornLong: function () {
      tone({ type: 'sawtooth', f0: 82, f1: 88, dur: 1.9, gain: 0.2, attack: 0.4, lp: 680 });
      tone({ type: 'sawtooth', f0: 123, f1: 130, dur: 1.7, gain: 0.14, attack: 0.45, lp: 820, delay: 0.06 });
      tone({ type: 'triangle', f0: 164, dur: 1.4, gain: 0.07, attack: 0.5, delay: 0.12 });
      noise({ type: 'bandpass', f0: 420, f1: 260, q: 0.8, dur: 1.3, gain: 0.1, attack: 0.35 });
    },
    twang: function () {
      tone({ type: 'triangle', f0: 520, f1: 240, dur: 0.09, gain: 0.12 });
      noise({ type: 'bandpass', f0: 2400, f1: 1300, q: 2.2, dur: 0.07, gain: 0.1, attack: 0.004 });
    },
    spearHit: function () {
      noise({ type: 'bandpass', f0: 1500, q: 1.6, dur: 0.06, gain: 0.16, attack: 0.003 });
      tone({ type: 'square', f0: 210, f1: 120, dur: 0.07, gain: 0.07 });
    },
    meteor: function () {
      noise({ type: 'lowpass', f0: 700, f1: 90, dur: 0.9, gain: 0.6, attack: 0.05 });
      tone({ type: 'sine', f0: 74, f1: 26, dur: 1.0, gain: 0.5, glide: 0.7, attack: 0.03 });
      noise({ type: 'highpass', f0: 1900, f1: 700, dur: 0.5, gain: 0.24, attack: 0.01, delay: 0.02 });
    },
    volley: function () {
      for (var i = 0; i < 5; i++) {
        noise({ type: 'bandpass', f0: 2600 - i * 240, f1: 900, q: 1.4, dur: 0.2, gain: 0.14, attack: 0.03, delay: i * 0.07 });
        tone({ type: 'triangle', f0: 700 - i * 60, f1: 300, dur: 0.08, gain: 0.05, delay: i * 0.09 });
      }
    },
    gust: function () {
      noise({ type: 'bandpass', f0: 420, f1: 1500, q: 0.6, dur: 1.3, gain: 0.25, attack: 0.3 });
      noise({ type: 'highpass', f0: 1800, f1: 3200, dur: 1.1, gain: 0.08, attack: 0.4, delay: 0.15 });
      tone({ type: 'sine', f0: 180, f1: 300, dur: 0.8, gain: 0.05, attack: 0.2 });
    },
    gateHit: function () {
      noise({ type: 'lowpass', f0: 260, f1: 90, dur: 0.25, gain: 0.42, attack: 0.006 });
      tone({ type: 'sine', f0: 88, f1: 44, dur: 0.26, gain: 0.34, glide: 0.2 });
    },
    victory: function () {
      tone({ type: 'sawtooth', f0: 131, dur: 0.9, gain: 0.13, attack: 0.08, lp: 900 });
      tone({ type: 'sawtooth', f0: 196, dur: 0.9, gain: 0.1, attack: 0.1, lp: 1100, delay: 0.12 });
      tone({ type: 'sawtooth', f0: 262, dur: 1.2, gain: 0.11, attack: 0.12, lp: 1400, delay: 0.26 });
      tone({ type: 'triangle', f0: 392, dur: 1.3, gain: 0.06, attack: 0.16, delay: 0.4 });
    },
    defeat: function () {
      tone({ type: 'sawtooth', f0: 147, f1: 98, dur: 1.2, gain: 0.12, attack: 0.1, lp: 700 });
      tone({ type: 'sawtooth', f0: 98, f1: 62, dur: 1.5, gain: 0.13, attack: 0.14, lp: 500, delay: 0.25 });
      noise({ type: 'lowpass', f0: 300, f1: 80, dur: 1.2, gain: 0.2, attack: 0.2, delay: 0.1 });
    }
  };

  function sfx(name) {
    if (!A.settings.sfxOn || A.settings.sfxVol <= 0) return;
    unlock();
    var fn = SFX[name] || SFX.tap;
    try { fn(); } catch (e) { /* ignore */ }
  }

  function state() {
    var tr = A.curId ? trackById(A.curId) : null;
    var playing = !!(A.active && !A.active.paused);
    var dur = (A.active && isFinite(A.active.duration)) ? A.active.duration : 0;
    var cur = (A.active && isFinite(A.active.currentTime)) ? A.active.currentTime : 0;
    return {
      curId: A.curId, title: tr ? tr.title : '', caption: tr ? tr.caption : '', group: tr ? tr.group : '',
      groupName: tr ? tr.groupName : '', playing: playing, time: cur, duration: dur,
      moodGroup: A.moodGroup, queue: A.queue.slice(), qIndex: A.qIndex, manual: A.manual,
      settings: JSON.parse(JSON.stringify(A.settings)), vol: A.active ? A.active.volume : 0, unlocked: A.unlocked
    };
  }

  loadSettings();

  window.AshuraAudio = {
    on: function () { ensureElements(); }, onChange: onChange, unlock: unlock,
    setMood: setMood, pick: pick, next: nextTrack, prev: prevTrack, togglePlay: togglePlay,
    setBgmOn: setBgmOn, setBgmVol: setBgmVol, setSfxOn: setSfxOn, setSfxVol: setSfxVol,
    setShuffle: setShuffle, setLoop: setLoop, setFollowMood: setFollowMood,
    sfx: sfx, state: state, trackById: trackById, TRACKS: TRACKS,
    _debug: A
  };
})();
