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
  var st = { sfx: true, bgm: false, track: -1, vol: 0.6 };
  var bag = [], players = [], reverb = null, pluckCache = {};
  var bgm = { timer: 0 };

  /* 8분음표 격자. chords: 마디별 [베이스, 구성음...], arp: 구성음 순번(-1=쉼), mel: 4마디 선율(0=쉼) */
  var TRACKS = [
    { name: '새벽의 서재', bpm: 76, ins: 'guitar', rep: 3, pad: 0.035,
      chords: [[45,57,60,64,69],[41,57,60,65,69],[48,55,60,64,67],[43,55,59,62,67],[45,57,60,64,69],[38,57,62,65,69],[40,56,59,64,68],[45,57,60,64,69]],
      arp: [0,1,2,3,2,1,2,1], mel: [[76,0,0,0,74,0,72,0],[69,0,0,0,0,0,0,0],[72,0,0,74,0,0,76,0],[74,0,0,0,0,0,0,0]] },
    { name: '유리 정원', bpm: 58, ins: 'piano', rep: 2, pad: 0.10,
      chords: [[38,57,61,64,66],[35,57,62,66,69],[43,59,62,66,71],[45,57,61,64,69],[38,57,61,64,66],[42,57,61,64,69],[43,59,62,66,69],[45,57,59,64,69]],
      arp: [0,-1,2,-1,3,-1,1,-1], mel: [[0,0,78,0,0,0,0,0],[0,0,0,0,76,0,0,0],[0,0,74,0,0,73,0,0],[0,0,0,0,0,0,0,0]] },
    { name: '긴 복도', bpm: 84, ins: 'piano', rep: 3, pad: 0.085,
      chords: [[36,60,63,67,72],[32,60,63,68,72],[39,58,63,67,70],[34,58,62,65,70],[36,60,63,67,72],[41,60,65,68,72],[32,60,63,68,72],[31,59,62,67,71]],
      arp: [0,2,1,2,0,2,1,2], mel: [[67,0,0,0,0,0,0,0],[68,0,0,0,0,0,72,0],[70,0,0,0,0,0,0,0],[65,0,0,0,62,0,0,0]] },
    { name: '달빛 하프', bpm: 92, ins: 'harp', rep: 3, pad: 0.05, steps: 6,
      chords: [[41,60,65,69,72],[40,60,64,67,72],[38,57,62,65,69],[34,58,62,65,70],[41,60,65,69,72],[45,60,64,69,72],[34,58,62,65,70],[36,60,64,67,70]],
      arp: [0,1,2,3,2,1], mel: [[81,0,0,79,0,0],[76,0,0,0,0,0],[77,0,0,76,0,74],[74,0,0,0,0,0]] },
    { name: '마지막 수', bpm: 72, ins: 'piano', rep: 3, pad: 0.11, drum: true,
      chords: [[38,57,62,65,69],[34,58,62,65,70],[43,55,58,62,67],[45,57,61,64,69],[38,57,62,65,69],[41,57,60,65,69],[43,58,62,67,70],[45,57,61,64,69]],
      arp: [0,-1,-1,1,2,-1,-1,-1], mel: [[74,0,0,0,77,0,76,0],[74,0,0,0,0,0,0,0],[70,0,0,0,74,0,72,0],[73,0,0,0,0,0,0,0]] }
  ];
  var XF = 6;   // 곡 전환 크로스페이드(초)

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
    // 잔향: 감쇠 노이즈 임펄스
    duck = ctx.createGain(); duck.connect(bgmBus);
    reverb = ctx.createConvolver();
    var n = Math.floor(ctx.sampleRate * 2.6), ir = ctx.createBuffer(2, n, ctx.sampleRate);
    for (var c = 0; c < 2; c++) { var q = ir.getChannelData(c); for (var k = 0; k < n; k++) q[k] = (Math.random() * 2 - 1) * Math.pow(1 - k / n, 3); }
    reverb.buffer = ir;
    var wet = ctx.createGain(); wet.gain.value = 0.28; reverb.connect(wet); wet.connect(duck);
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
        case 'boom':   // 타격 정지 순간
          tone({ f: 130, f2: 30, type: 'sine', t: t, dur: 0.9, vol: 0.8 });
          noise({ t: t, dur: 0.09, vol: 0.5, type: 'highpass', freq: 2400 });
          noise({ t: t, dur: 0.7, vol: 0.35, type: 'lowpass', freq: 900, freq2: 80 });
          break;
        case 'charge': noise({ t: t, dur: 0.6, vol: 0.18, type: 'bandpass', freq: 250, freq2: 3200, q: 2 }); break;
        case 'debris':
          for (var k = 0; k < 9; k++) noise({ t: t + k * 0.06 + Math.random() * 0.04, dur: 0.05, vol: 0.16 - k * 0.014, freq: 900 + Math.random() * 2600, q: 5 });
          break;
        case 'land': woodKnock(t, 1.5, 0.7); tone({ f: 82, f2: 40, type: 'sine', t: t, dur: 0.35, vol: 0.6 }); break;
        case 'heart': [0, 0.22].forEach(function (d) { tone({ f: 70, f2: 36, type: 'sine', t: t + d, dur: 0.22, vol: 0.7 }); }); break;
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

  /* ───────────── 배경음: 오리지널 5곡 · 셔플 · 크로스페이드 ───────────── */
  function out(node, dest, send) {
    node.connect(dest);
    if (send) { var s = ctx.createGain(); s.gain.value = send; node.connect(s); s.connect(reverb); }
  }
  // Karplus–Strong 발현음(기타·하프) — 음높이별로 한 번 만들어 재사용
  function pluck(t, m, vol, bright, dest) {
    var key = m + ':' + bright, buf = pluckCache[key];
    if (!buf) {
      var sr = ctx.sampleRate, N = Math.round(sr / midi(m)), len = Math.floor(sr * 2.4);
      buf = pluckCache[key] = ctx.createBuffer(1, len, sr);
      var d = buf.getChannelData(0), prev = 0, i;
      for (i = 0; i < N; i++) { prev += (Math.random() * 2 - 1 - prev) * bright; d[i] = prev; }
      for (i = N; i < len; i++) d[i] = 0.498 * (d[i - N] + d[i - N + 1]);
      for (i = 0; i < len; i++) d[i] *= 1 - i / len;
    }
    var src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = buf; g.gain.value = vol; src.connect(g); out(g, dest, 0.5); src.start(t);
  }
  function voice(t, f, dur, type, vol, attack, dest, send, cutoff) {
    var o = ctx.createOscillator(), g = ctx.createGain(), last = o;
    o.type = type; o.frequency.value = f;
    if (cutoff) { var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = cutoff; o.connect(lp); last = lp; }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    last.connect(g); out(g, dest, send);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function note(ins, t, m, vol, dest) {
    if (ins === 'piano') {
      var f = midi(m);
      voice(t, f, 2.2, 'sine', vol * 0.5, 0.008, dest, 0.6);
      voice(t, f * 2.001, 1.1, 'sine', vol * 0.14, 0.008, dest, 0.6);
      voice(t, f * 3.004, 0.5, 'sine', vol * 0.05, 0.006, dest, 0.4);
    } else pluck(t, m, vol * (ins === 'harp' ? 0.5 : 0.62), ins === 'harp' ? 0.75 : 0.45, dest);
  }
  function schedule(p) {
    var tr = TRACKS[p.track], n = tr.steps || 8, sd = 60 / tr.bpm / 2;
    var t = p.next, s = p.step % n, bar = Math.floor(p.step / n), ch = tr.chords[bar % 8], g = p.gain;
    var inner = bar >= 4 && bar < p.bars - 4;       // 도입·마무리는 선율 없이
    if (s === 0) {
      voice(t, midi(ch[0]), sd * n * 1.05, 'sine', 0.22, 0.05, g, 0);
      if (tr.pad) for (var i = 1; i < 4; i++) [0.997, 1.003].forEach(function (d) {
        voice(t, midi(ch[i]) * d, sd * n * 1.5, 'sawtooth', tr.pad * 0.28, sd * n * 0.5, g, 0.7, 900);
      });
    }
    var a = tr.arp[s];
    if (a >= 0) note(tr.ins, t + Math.random() * 0.012, ch[a + 1], (s === 0 ? 0.34 : 0.24) * (0.9 + Math.random() * 0.2), g);
    var m = inner && tr.mel[bar % 4][s];
    if (m) note(tr.ins === 'guitar' ? 'guitar' : 'piano', t, m, 0.36, g);
    if (tr.drum && inner && (s === 0 || s === 5)) voice(t, s ? 62 : 54, 0.5, 'sine', s ? 0.2 : 0.34, 0.004, g, 0.3);
    p.step++; p.next += sd;
  }
  function pick() {
    if (!bag.length) {
      bag = TRACKS.map(function (_, i) { return i; });
      for (var i = bag.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), x = bag[i]; bag[i] = bag[j]; bag[j] = x; }
      if (bag[bag.length - 1] === st.track) bag.unshift(bag.pop());   // 방금 곡이 바로 또 나오지 않게
    }
    return bag.pop();
  }
  function startTrack(fade) {
    var i = pick(), tr = TRACKS[i], g = ctx.createGain(), t = ctx.currentTime + 0.08;
    var bars = 8 * tr.rep, steps = bars * (tr.steps || 8);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(1, t + fade);
    g.connect(duck);
    st.track = i;
    players.push({ track: i, gain: g, step: 0, steps: steps, bars: bars, next: t, end: t + steps * 30 / tr.bpm, fading: false });
  }
  function bgmTick() {
    var now0 = ctx.currentTime, cur = players[players.length - 1];
    if (cur && !cur.fading && now0 > cur.end - XF) {
      cur.fading = true;
      cur.gain.gain.cancelScheduledValues(now0);
      cur.gain.gain.setValueAtTime(cur.gain.gain.value, now0);
      cur.gain.gain.linearRampToValueAtTime(0.0001, cur.end);
      startTrack(XF);
    }
    players = players.filter(function (p) {
      if (p.next < ctx.currentTime - 0.5) p.next = ctx.currentTime + 0.05;
      while (p.step < p.steps && p.next < ctx.currentTime + 0.25) schedule(p);
      if (now0 < p.end + 3) return true;
      p.gain.disconnect(); return false;
    });
  }
  function level(v, tc) {
    if (!ctx) return;
    bgmBus.gain.cancelScheduledValues(ctx.currentTime); bgmBus.gain.setTargetAtTime(Math.max(v, 0.0001), ctx.currentTime, tc);
  }
  function bgmStart() {
    if (!ensure() || bgm.timer) return;
    level(st.vol, 0.1); startTrack(1.5);
    bgm.timer = setInterval(bgmTick, 60);
  }
  function bgmStop() {
    if (!bgm.timer) return;
    clearInterval(bgm.timer); bgm.timer = 0;
    players.forEach(function (p) { p.gain.gain.cancelScheduledValues(ctx.currentTime); p.gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08); });
    players = [];
  }
  if (root.document) root.document.addEventListener('visibilitychange', function () {
    if (!ctx) return;
    if (root.document.hidden) ctx.suspend(); else ctx.resume();
  });

  var api = {
    TRACKS: TRACKS,
    unlock: function () { ensure(); },
    sfx: sfx,
    setSfx: function (on) { st.sfx = !!on; },
    setBgm: function (on) { st.bgm = !!on; if (st.bgm) bgmStart(); else bgmStop(); },
    setVolume: function (v) { st.vol = Math.max(0, Math.min(1, +v || 0)); if (bgm.timer) level(st.vol, 0.05); },
    duck: function (on) { if (ctx && duck) duck.gain.setTargetAtTime(on ? 0.25 : 1, ctx.currentTime, 0.12); },
    state: function () { return { sfx: st.sfx, bgm: st.bgm, track: st.track, volume: st.vol, playing: !!bgm.timer, ctxState: ctx ? ctx.state : 'none' }; }
  };
  root.HanpanAudio = api;
})(typeof self !== 'undefined' ? self : this);
