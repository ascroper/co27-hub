/*
 * 한판 체스 — 3D 킬모션 컷신 6종 + 체크메이트 컷신 3종 (Canvas 2D, 외부 라이브러리 0)
 * window.ChessCutscene
 */
(function (root) {
  'use strict';
  var P = root.ChessPieces;
  var TAU = Math.PI * 2;

  var KILL_STYLES = [
    { id: 'slash', name: '참격', desc: '대각 네온 슬래시' },
    { id: 'shockwave', name: '일식 충격파', desc: '붉은 링 수축·폭발' },
    { id: 'lightning', name: '낙뢰', desc: '도약 강타 + 번개' },
    { id: 'shatter', name: '파편 붕괴', desc: '잡힌 말 산산조각' },
    { id: 'starlight', name: '성광', desc: '황금 광선 빔' },
    { id: 'vortex', name: '암영 흡수', desc: '보라 소용돌이' }
  ];
  // 기물별 기본 매핑 (잡히는 기물 기준)
  var DEFAULT_BY_PIECE = { p: 'shatter', n: 'slash', b: 'starlight', r: 'shockwave', q: 'vortex', k: 'slash' };
  var MATE_SCENES = [
    { id: 'crown', name: '왕관 균열', desc: '킹이 유리처럼 금이 가며 파쇄' },
    { id: 'eclipse', name: '일식 붕괴', desc: '검은 일식에 잠기며 잔광으로 소멸' },
    { id: 'throne', name: '왕좌 전복', desc: '기울어진 3D 속에서 킹이 쓰러짐' }
  ];

  var FONT = '"Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", "Noto Sans CJK KR", sans-serif';

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, p) { return a + (b - a) * p; }
  function easeOut(p) { return 1 - Math.pow(1 - p, 3); }
  function easeIn(p) { return p * p * p; }
  function easeInOut(p) { return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; }
  function easeOutBack(p) { var c = 1.6; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); }
  function hash(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function hash2(n) { var x = Math.sin(n * 269.5 + 183.3) * 43758.5453; return x - Math.floor(x); }

  var canvas = null, ctx = null, W = 0, H = 0, dpr = 1;
  var state = null; // { spec, opts, start, dur, onDone, done }
  var raf = 0;

  function init(cv) {
    canvas = cv;
    ctx = canvas.getContext('2d');
    canvas.addEventListener('pointerdown', function () { skip(); });
  }

  function resize() {
    dpr = Math.min(root.devicePixelRatio || 1, 2);
    W = root.innerWidth; H = root.innerHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  }

  function isActive() { return !!(state && !state.done); }

  function play(spec, opts, onDone) {
    if (!canvas) return null;
    if (state && !state.done) finish();
    resize();
    var dur = (opts && opts.duration) || (spec.kind === 'kill' ? 2600 : 5200);
    if (spec.kind === 'kill') dur *= WEIGHT[(spec.attacker || 'wp')[1]] || 1;   // 무거운 기물일수록 길게
    state = { spec: spec, opts: opts || {}, start: performance.now(), dur: dur, onDone: onDone, done: false, cue: 0 };
    canvas.hidden = false;
    canvas.classList.add('on');
    document.documentElement.classList.add('cutscene-on');
    raf = requestAnimationFrame(tick);
    return api;
  }

  function tick(now) {
    if (!state || state.done) return;
    raf = requestAnimationFrame(tick);
    var t = clamp((now - state.start) / state.dur, 0, 1);
    var cues = CUES[state.spec.kind];
    while (state.cue < cues.length && t >= cues[state.cue][0]) {
      if (state.opts.onPhase) state.opts.onPhase(cues[state.cue][1]);
      state.cue++;
    }
    draw(t);
    if (t >= 1) finish();
  }

  function finish() {
    if (!state || state.done) return;
    state.done = true;
    cancelAnimationFrame(raf);
    canvas.hidden = true;
    canvas.classList.remove('on');
    document.documentElement.classList.remove('cutscene-on');
    var cb = state.onDone;
    state = null;
    if (typeof cb === 'function') cb();
  }

  function skip() {
    if (!state || state.done) return;
    // 건너뛰기: 마지막 장면을 잠깐 보여 주고 끝낸다
    finish();
  }

  /* ───────────── 공통 그리기 ───────────── */

  function drawPopup(txt, cx, cy, size, color, p) {
    if (p <= 0 || (state && state.noPopup)) return;
    var sc = 0.6 + 0.4 * easeOutBack(clamp(p / 0.45, 0, 1)) + 0.18 * (1 - clamp(p / 0.45, 0, 1));
    var a = clamp(p / 0.25, 0, 1) * (1 - clamp((p - 0.82) / 0.18, 0, 1) * 0.0);
    var y = cy - 26 * easeOut(clamp(p, 0, 1));
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(cx, y);
    ctx.scale(sc, sc);
    ctx.font = '900 ' + size + 'px ' + FONT;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 18;
    ctx.lineWidth = Math.max(5, size * 0.14);
    ctx.strokeStyle = 'rgba(10,4,4,0.85)';
    ctx.strokeText(txt, 0, 0);
    ctx.shadowBlur = 0;
    var g = ctx.createLinearGradient(0, -size * 0.55, 0, size * 0.55);
    g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.5, color); g.addColorStop(1, color);
    ctx.fillStyle = g;
    ctx.fillText(txt, 0, 0);
    ctx.restore();
  }

  function drawSpotlight(cx, cy, R, th, glowCol) {
    // 어둠 베일
    ctx.fillStyle = 'rgba(3,2,4,0.66)';
    ctx.fillRect(0, 0, W, H);
    // 스포트라이트 — glowCol 은 'r,g,b' 문자열로 받는다
    var g = ctx.createRadialGradient(cx, cy, R * 0.1, cx, cy, R * 2.9);
    g.addColorStop(0, 'rgba(' + glowCol + ',0.36)');
    g.addColorStop(0.55, 'rgba(' + glowCol + ',0.10)');
    g.addColorStop(1, 'rgba(' + glowCol + ',0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // 바닥 타원
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = 'rgba(' + glowCol + ',0.35)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + R * 0.98, R * 1.25, R * 0.22, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    // 회전 링
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(performance.now() / 1800);
    ctx.strokeStyle = 'rgba(' + glowCol + ',0.5)';
    ctx.lineWidth = 2;
    ctx.setLineDash([R * 0.28, R * 0.22]);
    ctx.beginPath(); ctx.arc(0, 0, R * 2.05, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  function drawSpeedLines(cx, cy, R, alpha, seed) {
    if (alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineCap = 'round';
    for (var i = 0; i < 18; i++) {
      var a = hash(seed + i * 3.3) * TAU;
      var r0 = R * (1.7 + hash(seed + i * 7.1) * 1.6);
      var r1 = r0 + R * (0.5 + hash(seed + i * 5.2) * 0.9);
      ctx.lineWidth = 1 + hash(seed + i * 2.4) * 2.2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.stroke();
    }
    ctx.restore();
  }

  function victimPal(spec, th) {
    var c = spec.victim ? spec.victim[0] : 'b';
    return c === 'w' ? th.pLight : th.pDark;
  }

  function burstSparks(cx, cy, R, p, color, n, seed, spread) {
    if (p <= 0 || p >= 1) return;
    ctx.save();
    for (var i = 0; i < n; i++) {
      var a = hash(seed + i * 2.7) * TAU;
      var d = R * (0.3 + hash(seed + i * 4.1) * (spread || 1.6)) * easeOut(p);
      var r = R * (0.03 + hash(seed + i * 6.3) * 0.045) * (1 - p * 0.7);
      ctx.globalAlpha = (1 - p) * 0.95;
      ctx.fillStyle = color;
      ctx.shadowColor = color; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.85, r, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  /* ───────────── 킬모션 6종 ───────────── */

  function killSlash(cx, cy, R, S, t, spec, th) {
    var pal = victimPal(spec, th);
    var fx = th.fx;
    var cut = -0.62;
    ctx.save();
    ctx.shadowColor = fx.slash; ctx.shadowBlur = 26 * Math.min(1, t / 0.2);
    ctx.translate(cx, cy);
    if (t < 0.3) ctx.translate(Math.sin(t * 110) * 2.5 * (t / 0.3), 0);
    ctx.translate(-cx, -cy);
    ctx.restore();

    // 참격선 3개
    var angles = [cut, 0.32, -1.32];
    var starts = [0.18, 0.23, 0.28];
    for (var k = 0; k < 3; k++) {
      var q = clamp((t - starts[k]) / 0.16, 0, 1);
      if (q <= 0) continue;
      var a = angles[k];
      var len = R * 2.6 * easeOut(q);
      var dx = Math.cos(a) * len / 2, dy = Math.sin(a) * len / 2;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.globalAlpha = (1 - clamp((t - 0.55) / 0.25, 0, 1));
      ctx.strokeStyle = k === 0 ? fx.slash : (k === 1 ? fx.slash2 : '#FFFFFF');
      ctx.shadowColor = fx.slash; ctx.shadowBlur = 24;
      ctx.lineWidth = k === 0 ? R * 0.085 : R * 0.05;
      ctx.globalAlpha *= 0.55;
      ctx.beginPath(); ctx.moveTo(cx - dx, cy - dy); ctx.lineTo(cx + dx, cy + dy); ctx.stroke();
      ctx.globalAlpha = ctx.globalAlpha / 0.55;
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = k === 0 ? R * 0.028 : R * 0.016; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.moveTo(cx - dx, cy - dy); ctx.lineTo(cx + dx, cy + dy); ctx.stroke();
      ctx.restore();
    }

    // 반으로 갈라지는 기물
    var sp = clamp((t - 0.32) / 0.5, 0, 1);
    var off = easeOut(sp) * R * 0.62;
    var alpha = 1 - clamp((t - 0.66) / 0.3, 0, 1);
    if (alpha > 0) {
      var nx = -Math.sin(cut), ny = Math.cos(cut); // 절단선의 법선
      for (var side = -1; side <= 1; side += 2) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(cut);
        ctx.beginPath();
        // 회전 좌표계에서 위쪽 절반(y < -off) / 아래쪽 절반(y > off)만 잘라 낸다
        if (side === -1) ctx.rect(-R * 2.5, -off - R * 2.5, R * 5, R * 2.5);
        else ctx.rect(-R * 2.5, off, R * 5, R * 2.5);
        ctx.clip();
        ctx.rotate(-cut);
        ctx.translate(-cx + side * nx * off, -cy + side * ny * off);
        P.draw(ctx, spec.victim, cx, cy, S, pal, { alpha: alpha });
        ctx.restore();
      }
    }
    burstSparks(cx, cy, R, clamp((t - 0.3) / 0.6, 0, 1), fx.slash, 16, 11, 2.2);
    drawPopup('+' + spec.points, cx, cy + R * 0.1, Math.round(R * 0.95), fx.pop, clamp((t - 0.46) / 0.54, 0, 1));
  }

  function killShockwave(cx, cy, R, S, t, spec, th) {
    var pal = victimPal(spec, th);
    var fx = th.fx;
    var p1 = clamp(t / 0.46, 0, 1);
    var red = fx.glow;

    // 수축하는 붉은 링 2겹
    for (var k = 0; k < 2; k++) {
      var q = clamp((t - k * 0.05) / 0.44, 0, 1);
      if (q <= 0 || t > 0.5) continue;
      var rr = lerp(R * (2.4 - k * 0.5), R * 0.1, easeIn(q));
      ctx.save();
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = red; ctx.shadowColor = red; ctx.shadowBlur = 28;
      ctx.lineWidth = lerp(2, R * 0.16, q);
      ctx.beginPath(); ctx.arc(cx, cy, rr, 0, TAU); ctx.stroke();
      ctx.strokeStyle = '#FFE2C8'; ctx.shadowBlur = 8; ctx.lineWidth = Math.max(1, lerp(1, R * 0.035, q));
      ctx.beginPath(); ctx.arc(cx, cy, rr, 0, TAU); ctx.stroke();
      ctx.restore();
    }
    // 기물: 수축 중 진동, 폭발 순간 소멸
    if (t < 0.52) {
      var vib = t < 0.44 ? Math.sin(t * 140) * 3.5 * p1 : 0;
      var sc = t < 0.44 ? 1 - 0.10 * p1 : 1 - 0.1 + 0.25 * clamp((t - 0.44) / 0.08, 0, 1);
      var al = 1 - clamp((t - 0.45) / 0.07, 0, 1);
      P.draw(ctx, spec.victim, cx + vib, cy, S * sc, pal, { alpha: al });
    }
    // 폭발
    if (t >= 0.44) {
      var e = clamp((t - 0.44) / 0.34, 0, 1);
      var er = lerp(R * 0.25, R * 2.7, easeOut(e));
      ctx.save();
      ctx.globalAlpha = (1 - e) * 0.9;
      var bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, er);
      bg.addColorStop(0, 'rgba(255,240,220,0.9)');
      bg.addColorStop(0.45, 'rgba(255,110,80,0.55)');
      bg.addColorStop(1, 'rgba(255,80,60,0)');
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.arc(cx, cy, er, 0, TAU); ctx.fill();
      ctx.globalAlpha = (1 - e) * 0.95;
      ctx.strokeStyle = red; ctx.shadowColor = red; ctx.shadowBlur = 26;
      ctx.lineWidth = lerp(R * 0.14, 1.5, e);
      ctx.beginPath(); ctx.arc(cx, cy, er, 0, TAU); ctx.stroke();
      ctx.restore();
      burstSparks(cx, cy, R, e, '#FF9A6A', 20, 23, 2.6);
    }
    drawSpeedLines(cx, cy, R, clamp((t - 0.42) / 0.1, 0, 1) * (1 - clamp((t - 0.6) / 0.25, 0, 1)) * 0.55, 5);
    drawPopup('+' + spec.points, cx, cy + R * 0.1, Math.round(R * 0.95), fx.pop, clamp((t - 0.6) / 0.4, 0, 1));
  }

  function killLightning(cx, cy, R, S, t, spec, th) {
    var pal = victimPal(spec, th);
    var fx = th.fx;
    var blue = '#9FD8FF', white = '#FFFFFF';

    // 도약 → 강타
    var hop = 0;
    var tilt = 0;
    if (t < 0.28) { hop = easeOut(t / 0.28) * R * 0.62; tilt = -0.22 * easeOut(t / 0.28); }
    else if (t < 0.4) { hop = R * 0.62 * (1 - easeIn((t - 0.28) / 0.12)); tilt = -0.22 * (1 - (t - 0.28) / 0.12) + 0.12 * ((t - 0.28) / 0.12); }
    else { hop = 0; tilt = 0.12 * (1 - clamp((t - 0.4) / 0.12, 0, 1)); }

    // 낙뢰 (0.2~0.56)
    if (t >= 0.2 && t <= 0.6) {
      var lf = Math.floor(t * 46);
      var la = t < 0.4 ? 1 : 1 - clamp((t - 0.42) / 0.18, 0, 1);
      var topY = cy - R * 2.2;
      for (var b = 0; b < 3; b++) {
        var sx = cx + (hash(lf * 1.7 + b * 5.3) - 0.5) * R * 1.5;
        var ex = cx + (hash(lf * 2.9 + b * 3.1) - 0.5) * R * 0.5;
        var ey = cy - hop - S * 0.28;
        ctx.save();
        ctx.globalAlpha = la;
        ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        for (var pass = 0; pass < 2; pass++) {
          ctx.beginPath();
          ctx.moveTo(sx, topY);
          var segs = 8;
          for (var i = 1; i <= segs; i++) {
            var p = i / segs;
            var jx = (hash(lf * 4.3 + i * 7.9 + b * 11.1) - 0.5) * R * 0.55;
            ctx.lineTo(lerp(sx, ex, p) + (i < segs ? jx : 0), lerp(topY, ey, p));
          }
          if (pass === 0) {
            ctx.strokeStyle = blue; ctx.lineWidth = R * 0.11; ctx.globalAlpha = la * 0.45;
            ctx.shadowColor = blue; ctx.shadowBlur = 26;
          } else {
            ctx.strokeStyle = white; ctx.lineWidth = R * 0.035; ctx.globalAlpha = la; ctx.shadowBlur = 10;
          }
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // 기물
    var al = 1 - clamp((t - 0.52) / 0.12, 0, 1);
    if (al > 0) {
      var sq = 1;
      if (t >= 0.4) sq = 1 - 0.16 * (1 - clamp((t - 0.4) / 0.08, 0, 1));
      P.draw(ctx, spec.victim, cx, cy - hop, S * sq, pal, { alpha: al, rot: tilt });
      // 균열선
      if (t >= 0.4) {
        ctx.save();
        ctx.globalAlpha = clamp((t - 0.4) / 0.05, 0, 1) * al;
        ctx.strokeStyle = '#DFF3FF'; ctx.lineWidth = 2.4; ctx.shadowColor = blue; ctx.shadowBlur = 12;
        for (var c = 0; c < 5; c++) {
          var a0 = hash(c * 7.7 + 1) * TAU;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(a0) * S * 0.16, cy + Math.sin(a0) * S * 0.16);
          ctx.lineTo(cx + Math.cos(a0 + 0.4) * S * 0.30, cy + Math.sin(a0 + 0.4) * S * 0.30);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
    // 착탄 섬광
    if (t >= 0.4 && t < 0.55) {
      ctx.save();
      ctx.globalAlpha = 0.55 * (1 - (t - 0.4) / 0.15);
      ctx.fillStyle = '#DDF1FF';
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
    if (t >= 0.4) {
      // 충격 링
      var e = clamp((t - 0.4) / 0.3, 0, 1);
      ctx.save();
      ctx.globalAlpha = (1 - e) * 0.9;
      ctx.strokeStyle = blue; ctx.shadowColor = blue; ctx.shadowBlur = 22; ctx.lineWidth = R * 0.06 * (1 - e) + 1;
      ctx.beginPath(); ctx.ellipse(cx, cy + R * 1.0, R * (0.4 + 1.9 * easeOut(e)), R * (0.1 + 0.34 * easeOut(e)), 0, 0, TAU); ctx.stroke();
      ctx.restore();
      burstSparks(cx, cy, R, e, blue, 14, 31, 2.3);
    }
    drawSpeedLines(cx, cy, R, clamp((t - 0.38) / 0.08, 0, 1) * (1 - clamp((t - 0.56) / 0.25, 0, 1)) * 0.5, 9);
    drawPopup('+' + spec.points, cx, cy + R * 0.1, Math.round(R * 0.95), fx.pop, clamp((t - 0.56) / 0.44, 0, 1));
  }

  function makeShards() {
    var arr = [];
    var n = 12;
    for (var i = 0; i < n; i++) {
      var a0 = (i / n) * TAU + (hash(i * 3.1) - 0.5) * 0.25;
      var a1 = ((i + 1) / n) * TAU + (hash(i * 5.7) - 0.5) * 0.25;
      var cx0 = 50 + (hash(i * 2.3) - 0.5) * 14, cy0 = 52 + (hash(i * 4.9) - 0.5) * 14;
      var r0 = 34 + hash(i * 6.1) * 18, r1 = 34 + hash(i * 8.3) * 18;
      arr.push({
        pts: [[cx0, cy0], [50 + Math.cos(a0) * r1, 52 + Math.sin(a0) * r1], [50 + Math.cos(a1) * r0, 52 + Math.sin(a1) * r0]],
        dir: (a0 + a1) / 2, sp: 0.7 + hash(i * 9.7) * 1.1, rot: (hash(i * 11.3) - 0.5) * 7, jit: hash(i * 13.1)
      });
    }
    return arr;
  }

  function killShatter(cx, cy, R, S, t, spec, th) {
    var pal = victimPal(spec, th);
    var fx = th.fx;
    var shards = makeShards();
    var sc = S / 100;
    if (t < 0.16) {
      // 진동 + 금 가기
      var sh = Math.sin(t * 190) * 3.5 * (t / 0.16);
      P.draw(ctx, spec.victim, cx + sh, cy, S, pal);
      ctx.save();
      ctx.globalAlpha = clamp(t / 0.16, 0, 1);
      ctx.strokeStyle = '#FFF4E0'; ctx.shadowColor = fx.pop; ctx.shadowBlur = 10; ctx.lineWidth = 2.2;
      for (var c = 0; c < 6; c++) {
        var a = hash(c * 3.7 + 2) * TAU;
        ctx.beginPath(); ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * S * 0.12, cy + Math.sin(a) * S * 0.12);
        ctx.lineTo(cx + Math.cos(a + 0.5) * S * (0.16 + 0.18 * clamp(t / 0.16, 0, 1)), cy + Math.sin(a + 0.5) * S * (0.16 + 0.18 * clamp(t / 0.16, 0, 1)));
        ctx.stroke();
      }
      ctx.restore();
      drawPopup('+' + spec.points, cx, cy + R * 0.1, Math.round(R * 0.95), fx.pop, clamp((t - 0.14) / 0.6, 0, 1) * 0.0);
      return;
    }
    var e = clamp((t - 0.16) / 0.84, 0, 1);
    var ee = easeOut(e);
    var grav = R * 1.15 * e * e;
    var alphaAll = 1 - clamp((e - 0.6) / 0.36, 0, 1);
    // 폭발 섬광
    if (e < 0.18) {
      ctx.save();
      ctx.globalAlpha = (1 - e / 0.18) * 0.5;
      var fg = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 1.8);
      fg.addColorStop(0, 'rgba(255,240,220,0.9)'); fg.addColorStop(1, 'rgba(255,200,150,0)');
      ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(cx, cy, R * 1.8, 0, TAU); ctx.fill();
      ctx.restore();
    }
    for (var i = 0; i < shards.length; i++) {
      var s = shards[i];
      var dist = R * 1.25 * s.sp * ee;
      var ox = Math.cos(s.dir) * dist;
      var oy = Math.sin(s.dir) * dist * 0.9 + grav * (0.5 + s.jit * 0.6);
      var rot = s.rot * e;
      ctx.save();
      ctx.globalAlpha = alphaAll;
      ctx.translate(cx + ox, cy + oy);
      ctx.rotate(rot);
      ctx.scale(sc, sc);
      ctx.translate(-50, -50);
      var clip = new Path2D();
      clip.moveTo(s.pts[0][0], s.pts[0][1]);
      clip.lineTo(s.pts[1][0], s.pts[1][1]);
      clip.lineTo(s.pts[2][0], s.pts[2][1]);
      clip.closePath();
      ctx.clip(clip);
      P.draw(ctx, spec.victim, 50, 50, 100, pal, { shadow: false });
      ctx.restore();
    }
    burstSparks(cx, cy, R, clamp(e / 0.8, 0, 1), fx.pop, 16, 41, 2.4);
    drawPopup('+' + spec.points, cx, cy + R * 0.1, Math.round(R * 0.95), fx.pop, clamp((t - 0.5) / 0.5, 0, 1));
  }

  function killStarlight(cx, cy, R, S, t, spec, th) {
    var pal = victimPal(spec, th);
    var fx = th.fx;
    var gold = '#FFD98A';
    var squash = 1;
    // 빛줄기
    var bp = clamp(t / 0.3, 0, 1) * (1 - clamp((t - 0.42) / 0.25, 0, 1));
    if (bp > 0) {
      ctx.save();
      ctx.globalAlpha = bp;
      var bw = R * (0.7 + 0.25 * Math.sin(t * 40));
      var bg = ctx.createLinearGradient(cx - bw, 0, cx + bw, 0);
      bg.addColorStop(0, 'rgba(255,220,140,0)');
      bg.addColorStop(0.5, 'rgba(255,236,180,0.75)');
      bg.addColorStop(1, 'rgba(255,220,140,0)');
      ctx.fillStyle = bg;
      ctx.fillRect(cx - bw, 0, bw * 2, cy + R * 0.9);
      // 별빛 광선
      ctx.translate(cx, cy);
      ctx.rotate(t * 1.2);
      ctx.strokeStyle = gold; ctx.shadowColor = gold; ctx.shadowBlur = 20;
      for (var i = 0; i < 8; i++) {
        var a = i * Math.PI / 4;
        var len = R * (i % 2 === 0 ? 1.9 : 1.25) * (0.6 + 0.4 * bp);
        ctx.lineWidth = i % 2 === 0 ? 3 : 1.6;
        ctx.globalAlpha = bp * 0.85;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * R * 0.25, Math.sin(a) * R * 0.25); ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len); ctx.stroke();
      }
      ctx.restore();
    }
    // 기물
    var al = 1 - clamp((t - 0.36) / 0.26, 0, 1);
    if (al > 0) {
      P.draw(ctx, spec.victim, cx, cy, S, pal, { alpha: al });
      if (t > 0.3) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = clamp((t - 0.3) / 0.1, 0, 1) * (0.35 + 0.3 * Math.sin(t * 60));
        P.draw(ctx, spec.victim, cx, cy, S, { fill: 'rgba(255,225,150,0.9)', stroke: 'rgba(255,240,200,1)' }, { shadow: false, flat: true });
        ctx.restore();
      }
    }
    // 황금 입자 상승
    if (t >= 0.32 && t < 0.9) {
      var e = (t - 0.32) / 0.58;
      ctx.save();
      for (var m = 0; m < 26; m++) {
        var mx = cx + (hash(m * 3.3 + 7) - 0.5) * S * 1.2;
        var my = cy + S * 0.35 - easeOut(e) * R * (1.5 + hash(m * 5.1) * 1.3) - hash(m * 7.7) * S * 0.3;
        var mr = R * (0.025 + hash(m * 9.1) * 0.04);
        ctx.globalAlpha = (1 - e) * 0.95;
        ctx.fillStyle = m % 3 === 0 ? '#FFFFFF' : gold;
        ctx.shadowColor = gold; ctx.shadowBlur = 10;
        ctx.beginPath(); ctx.arc(mx, my + Math.sin(e * 20 + m) * 4, mr, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
    // 링 확산
    if (t >= 0.34) {
      var q = clamp((t - 0.34) / 0.36, 0, 1);
      ctx.save();
      ctx.globalAlpha = (1 - q) * 0.9;
      ctx.strokeStyle = gold; ctx.shadowColor = gold; ctx.shadowBlur = 22; ctx.lineWidth = R * 0.05 * (1 - q) + 1;
      ctx.beginPath(); ctx.arc(cx, cy, lerp(R * 0.3, R * 2.1, easeOut(q)), 0, TAU); ctx.stroke();
      ctx.restore();
    }
    if (t >= 0.34 && t < 0.5) {
      ctx.save(); ctx.globalAlpha = 0.5 * (1 - (t - 0.34) / 0.16);
      ctx.fillStyle = '#FFF3D0'; ctx.fillRect(0, 0, W, H); ctx.restore();
    }
    drawPopup('+' + spec.points, cx, cy + R * 0.1, Math.round(R * 0.95), fx.pop, clamp((t - 0.58) / 0.42, 0, 1));
  }

  function killVortex(cx, cy, R, S, t, spec, th) {
    var pal = victimPal(spec, th);
    var fx = th.fx;
    var purple = '#B388FF', deep = '#6B3FE0';

    // 배경 보랏빛 글로우
    var bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 2.2);
    bg.addColorStop(0, 'rgba(150,90,255,0.42)'); bg.addColorStop(0.5, 'rgba(110,60,230,0.16)'); bg.addColorStop(1, 'rgba(90,40,200,0)');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(cx, cy, R * 2.2, 0, TAU); ctx.fill();

    // 소용돌이 팔 3개
    ctx.save();
    ctx.translate(cx, cy);
    var rot = t * 7.5;
    ctx.lineCap = 'round';
    for (var arm = 0; arm < 3; arm++) {
      var base = rot + arm * TAU / 3;
      for (var pass = 0; pass < 2; pass++) {
        ctx.beginPath();
        for (var i = 0; i <= 34; i++) {
          var th0 = i / 34 * 4.6;
          var rr = R * 0.05 * Math.exp(0.52 * th0);
          var a = base + th0;
          if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr * 0.92);
          else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr * 0.92);
        }
        if (pass === 0) { ctx.strokeStyle = deep; ctx.lineWidth = R * 0.13; ctx.globalAlpha = 0.45; ctx.shadowColor = purple; ctx.shadowBlur = 24; }
        else { ctx.strokeStyle = purple; ctx.lineWidth = R * 0.04; ctx.globalAlpha = 0.9; ctx.shadowBlur = 10; }
        ctx.stroke();
      }
    }
    ctx.restore();

    // 중심 블랙 코어
    var coreR = R * 0.17 * (1 + 0.12 * Math.sin(t * 30));
    ctx.save();
    ctx.fillStyle = '#0A0414';
    ctx.shadowColor = purple; ctx.shadowBlur = 30;
    ctx.beginPath(); ctx.arc(cx, cy, coreR, 0, TAU); ctx.fill();
    ctx.restore();

    // 기물: 빨려 들어가며 회전·축소
    var pull = clamp(t / 0.64, 0, 1);
    var sc = 1 - easeIn(pull) * 0.97;
    var al = 1 - clamp((pull - 0.82) / 0.18, 0, 1);
    if (al > 0) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(pull * pull * 9);
      var ox = lerp(0, R * 0.02, pull), oy = lerp(0, R * 0.06, pull);
      // 잔상
      for (var g = 3; g >= 1; g--) {
        ctx.save(); ctx.rotate(-g * 0.35 * pull);
        ctx.globalAlpha = al * 0.16;
        P.draw(ctx, spec.victim, ox, oy, S * sc * (1 + g * 0.04), pal, { shadow: false });
        ctx.restore();
      }
      ctx.globalAlpha = al;
      P.draw(ctx, spec.victim, ox, oy, S * sc, pal, { shadow: false });
      ctx.restore();
    }
    // 끌려가는 입자
    if (t < 0.7) {
      ctx.save();
      for (var m = 0; m < 18; m++) {
        var a2 = hash(m * 3.1 + 9) * TAU + rot * 1.6;
        var rad = R * (1.9 - 1.6 * pull) * (0.6 + hash(m * 5.3) * 0.7);
        ctx.globalAlpha = 0.8 * (1 - pull * 0.5);
        ctx.fillStyle = m % 2 ? purple : '#E6D4FF';
        ctx.beginPath(); ctx.arc(cx + Math.cos(a2) * rad, cy + Math.sin(a2) * rad * 0.9, R * 0.025, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
    // 마무리 섬광
    if (t >= 0.64) {
      var q = clamp((t - 0.64) / 0.24, 0, 1);
      ctx.save();
      ctx.globalAlpha = (1 - q) * 0.9;
      ctx.strokeStyle = purple; ctx.shadowColor = purple; ctx.shadowBlur = 26; ctx.lineWidth = R * 0.07 * (1 - q) + 1;
      ctx.beginPath(); ctx.arc(cx, cy, lerp(R * 0.1, R * 1.9, easeOut(q)), 0, TAU); ctx.stroke();
      ctx.restore();
    }
    drawPopup('+' + spec.points, cx, cy + R * 0.1, Math.round(R * 0.95), fx.pop, clamp((t - 0.64) / 0.36, 0, 1));
  }

  var KILL_FN = { slash: killSlash, shockwave: killShockwave, lightning: killLightning, shatter: killShatter, starlight: killStarlight, vortex: killVortex };

  /* ───────────── 체크메이트 타이틀 ───────────── */

  function drawMateTitle(t, startT, th) {
    if (t < startT) return;
    var p = clamp((t - startT) / 0.16, 0, 1);
    var fs = Math.min(W * 0.135, H * 0.17, 104);
    ctx.save();
    ctx.translate(W / 2, H * 0.5);
    var sc = 1.4 - 0.4 * easeOutBack(p);
    ctx.scale(sc, sc);
    ctx.globalAlpha = Math.min(1, p * 2.5);
    ctx.font = '900 ' + fs + 'px ' + FONT;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.shadowColor = th.accent; ctx.shadowBlur = 30;
    ctx.lineWidth = Math.max(5, fs * 0.1);
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.strokeText('체크메이트', 0, 0);
    ctx.shadowBlur = 18;
    var g = ctx.createLinearGradient(0, -fs * 0.55, 0, fs * 0.55);
    g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.5, th.accent2); g.addColorStop(1, th.accent);
    ctx.fillStyle = g;
    ctx.fillText('체크메이트', 0, 0);
    ctx.shadowBlur = 0;
    var lw = fs * 3.4 * easeOut(p);
    ctx.fillStyle = th.accent;
    ctx.fillRect(-lw / 2, fs * 0.74, lw, Math.max(2, fs * 0.05));
    ctx.restore();
  }

  function mateBackdrop(th, t) {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#050304'); g.addColorStop(0.5, th.bg1); g.addColorStop(1, '#040203');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // 회전하는 빛살
    ctx.save();
    ctx.translate(W / 2, H * 0.5);
    ctx.rotate(t * 0.35);
    var n = 12, rad = Math.max(W, H);
    for (var i = 0; i < n; i++) {
      var a = i / n * TAU;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(' + hexRgb(th.accent) + ',0.055)' : 'rgba(' + hexRgb(th.accent2) + ',0.03)';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); ctx.lineTo(Math.cos(a + 0.16) * rad, Math.sin(a + 0.16) * rad); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    var vg = ctx.createRadialGradient(W / 2, H * 0.46, Math.min(W, H) * 0.2, W / 2, H * 0.46, Math.max(W, H) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.72)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  }

  function hexRgb(hex) {
    var n = parseInt(hex.slice(1), 16);
    return ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255);
  }

  /* ───────────── 체크메이트 3종 ───────────── */

  var CRACKS = null;
  function buildCracks() {
    if (CRACKS) return CRACKS;
    CRACKS = [];
    var seeds = [[58, 22], [42, 28], [52, 46], [36, 56], [64, 64], [48, 72], [46, 10], [69, 48], [30, 40], [54, 34]];
    for (var i = 0; i < seeds.length; i++) {
      var pts = [[seeds[i][0], seeds[i][1]]];
      var x = seeds[i][0], y = seeds[i][1];
      var ang = hash(i * 3.1) * TAU;
      for (var k = 0; k < 7; k++) {
        ang += (hash(i * 7.7 + k * 3.3) - 0.5) * 1.5;
        var len = 4 + hash(i * 5.1 + k * 2.3) * 8;
        x += Math.cos(ang) * len; y += Math.sin(ang) * len;
        pts.push([clamp(x, 22, 78), clamp(y, 6, 94)]);
      }
      CRACKS.push(pts);
    }
    return CRACKS;
  }

  function drawCracks(cx, cy, S, p, color, lw, glow) {
    var cracks = buildCracks();
    var sc = S / 100;
    ctx.save();
    ctx.translate(cx - S / 2, cy - S / 2);
    ctx.scale(sc, sc);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = color; ctx.lineWidth = lw / sc * 2.2;
    ctx.shadowColor = glow; ctx.shadowBlur = 14;
    for (var i = 0; i < cracks.length; i++) {
      var pts = cracks[i];
      var total = pts.length - 1;
      var shown = p * total;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (var k = 1; k <= total; k++) {
        if (k <= shown) { ctx.lineTo(pts[k][0], pts[k][1]); }
        else if (k - 1 < shown) {
          var f = shown - (k - 1);
          ctx.lineTo(lerp(pts[k - 1][0], pts[k][0], f), lerp(pts[k - 1][1], pts[k][1], f));
          break;
        } else break;
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function makeMateShards() {
    var arr = [];
    var n = 16;
    for (var i = 0; i < n; i++) {
      var a0 = (i / n) * TAU, a1 = ((i + 1) / n) * TAU;
      var cx0 = 50 + (hash(i * 2.9 + 1) - 0.5) * 22, cy0 = 52 + (hash(i * 4.1 + 3) - 0.5) * 22;
      arr.push({ pts: [[cx0, cy0], [50 + Math.cos(a0) * 72, 52 + Math.sin(a0) * 78], [50 + Math.cos(a1) * 72, 52 + Math.sin(a1) * 78]], dir: (a0 + a1) / 2, sp: 0.5 + hash(i * 8.3) * 0.9, rot: (hash(i * 6.7) - 0.5) * 5 });
    }
    return arr;
  }
  var MATE_SHARDS = null;

  function mateCrown(t, th, pal, cx, cy, S, R) {
    var TS = 0.6;
    // 킹 실루엣 (등장 → 금 가기)
    var inP = clamp(t / 0.12, 0, 1);
    var sc = (0.9 + 0.1 * easeOut(inP)) * (1 + 0.03 * clamp(t / 0.5, 0, 1));
    if (t < 0.5) {
      // 뒤로 퍼지는 후광
      var hg = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 2.6);
      hg.addColorStop(0, 'rgba(' + hexRgb(th.accent) + ',0.26)'); hg.addColorStop(1, 'rgba(' + hexRgb(th.accent) + ',0)');
      ctx.fillStyle = hg; ctx.fillRect(0, 0, W, H);
      ctx.save();
      ctx.translate(cx, cy); ctx.rotate(Math.sin(t * 26) * 0.012 * clamp((t - 0.14) / 0.2, 0, 1)); ctx.translate(-cx, -cy);
      P.draw(ctx, 'k', cx, cy, S * sc, pal, { alpha: inP });
      ctx.restore();
      var cp = clamp((t - 0.13) / 0.36, 0, 1);
      if (cp > 0) drawCracks(cx, cy, S * sc, cp, '#EDF6FF', 2.6, th.accent2);
      // 파편 칩
      if (cp > 0.5) {
        ctx.save();
        for (var i = 0; i < 10; i++) {
          var a = hash(i * 3.3) * TAU, d = S * 0.32 * (cp - 0.5) * 2 * (0.4 + hash(i * 5.1));
          ctx.globalAlpha = clamp((cp - 0.5) * 4, 0, 1);
          ctx.fillStyle = '#F4FAFF';
          ctx.beginPath(); ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 1.1 - (cp - 0.5) * 30 * hash(i * 7.7), S * 0.014, 0, TAU); ctx.fill();
        }
        ctx.restore();
      }
    } else {
      // 파쇄
      if (!MATE_SHARDS) MATE_SHARDS = makeMateShards();
      var e = clamp((t - 0.5) / 0.5, 0, 1);
      if (e < 0.16) {
        ctx.save(); ctx.globalAlpha = (1 - e / 0.16) * 0.8;
        var fg = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 2.4);
        fg.addColorStop(0, '#FFFFFF'); fg.addColorStop(0.4, 'rgba(' + hexRgb(th.accent2) + ',0.6)'); fg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = fg; ctx.fillRect(0, 0, W, H); ctx.restore();
      }
      var ee = easeOut(e);
      var scl = (S * sc) / 100;
      for (var k = 0; k < MATE_SHARDS.length; k++) {
        var s = MATE_SHARDS[k];
        var dist = R * 1.7 * s.sp * ee;
        ctx.save();
        ctx.globalAlpha = 1 - clamp((e - 0.55) / 0.42, 0, 1);
        ctx.translate(cx + Math.cos(s.dir) * dist, cy + Math.sin(s.dir) * dist * 0.92 + R * 0.5 * e * e);
        ctx.rotate(s.rot * e);
        ctx.scale(scl, scl);
        ctx.translate(-50, -50);
        var clip = new Path2D();
        clip.moveTo(s.pts[0][0], s.pts[0][1]); clip.lineTo(s.pts[1][0], s.pts[1][1]); clip.lineTo(s.pts[2][0], s.pts[2][1]); clip.closePath();
        ctx.clip(clip);
        P.draw(ctx, 'k', 50, 50, 100, pal, { shadow: false });
        ctx.restore();
      }
    }
    drawMateTitle(t, TS, th);
  }

  function mateEclipse(t, th, pal, cx, cy, S, R) {
    var TS = 0.63;
    var maxR = Math.sqrt(W * W + H * H) * 0.52;
    var ep = easeInOut(clamp((t - 0.04) / 0.52, 0, 1));
    var er = lerp(R * 0.16, maxR, ep);
    // 킹: 등장 후 잔광으로 소멸
    var inP = clamp(t / 0.12, 0, 1);
    var fade = 1 - clamp((t - 0.2) / 0.34, 0, 1);
    if (fade > 0) {
      var ksc = S * (0.94 + 0.1 * t);
      ctx.save();
      ctx.shadowColor = '#FFB870'; ctx.shadowBlur = 34;
      for (var g = 4; g >= 1; g--) {
        ctx.globalAlpha = fade * (g === 4 ? 1 : 0.14);
        P.draw(ctx, 'k', cx, cy - g * 7, ksc * (1 + g * 0.008), pal, { alpha: 1, shadow: false });
      }
      ctx.restore();
      // 잔광 입자
      var mp = clamp((t - 0.3) / 0.45, 0, 1);
      if (mp > 0) {
        ctx.save();
        for (var m = 0; m < 26; m++) {
          var mx = cx + (hash(m * 3.1) - 0.5) * S * 1.1;
          var my = cy + S * 0.3 - easeOut(mp) * R * (1.2 + hash(m * 5.7) * 1.4);
          ctx.globalAlpha = (1 - mp) * 0.9;
          ctx.fillStyle = m % 3 === 0 ? '#FFFFFF' : '#FFC27A';
          ctx.shadowColor = '#FFB060'; ctx.shadowBlur = 12;
          ctx.beginPath(); ctx.arc(mx, my, R * (0.02 + hash(m * 7.3) * 0.03), 0, TAU); ctx.fill();
        }
        ctx.restore();
      }
    }
    // 검은 일식
    if (ep > 0.02) {
      // 코로나 링 (일식 가장자리)
      var ringA = 1 - clamp((t - 0.56) / 0.2, 0, 1) * 0.65;
      ctx.save();
      ctx.globalAlpha = ringA;
      ctx.strokeStyle = '#FF9A5A'; ctx.shadowColor = '#FF7A4A'; ctx.shadowBlur = 46; ctx.lineWidth = Math.max(4, er * 0.035);
      ctx.beginPath(); ctx.arc(cx, cy, er, 0, TAU); ctx.stroke();
      ctx.strokeStyle = '#FFE6C4'; ctx.lineWidth = Math.max(1.5, er * 0.012); ctx.shadowBlur = 14;
      ctx.beginPath(); ctx.arc(cx, cy, er, 0, TAU); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#030204';
      ctx.beginPath(); ctx.arc(cx, cy, er - 1, 0, TAU); ctx.fill();
      // 다이아몬드 링 (일식 직후 반짝점)
      if (t > 0.5) {
        var dp = clamp((t - 0.5) / 0.12, 0, 1) * (1 - clamp((t - 0.85) / 0.15, 0, 1));
        ctx.save();
        ctx.globalAlpha = dp;
        ctx.fillStyle = '#FFF4DC'; ctx.shadowColor = '#FFC27A'; ctx.shadowBlur = 30;
        ctx.beginPath(); ctx.arc(cx, cy - er * 0.985, Math.max(2.5, er * 0.03), 0, TAU); ctx.fill();
        ctx.restore();
      }
      // 일식에 삼켜진 뒤에도 검은 화면만 남지 않도록 — 잔광 물결과 떠도는 불씨
      if (t > 0.52) {
        var rp = clamp((t - 0.52) / 0.48, 0, 1);
        ctx.save();
        for (var rr = 0; rr < 3; rr++) {
          var q = clamp(rp * 1.2 - rr * 0.22, 0, 1);
          if (q <= 0) continue;
          ctx.globalAlpha = (1 - q) * 0.4;
          ctx.strokeStyle = '#FF9A5A'; ctx.shadowColor = '#FF7A4A'; ctx.shadowBlur = 18;
          ctx.lineWidth = Math.max(1.5, R * 0.02 * (1 - q) + 1);
          ctx.beginPath(); ctx.arc(cx, cy, R * (0.5 + 1.9 * easeOut(q)) + rr * R * 0.18, 0, TAU); ctx.stroke();
        }
        for (var em = 0; em < 22; em++) {
          var ea = hash(em * 3.3 + 5) * TAU;
          var ed = R * (0.4 + hash(em * 5.1) * 1.7) * (0.55 + 0.45 * rp);
          ctx.globalAlpha = (1 - rp) * 0.75;
          ctx.fillStyle = em % 3 === 0 ? '#FFE2B8' : '#FF9A5A';
          ctx.shadowColor = '#FF8A4A'; ctx.shadowBlur = 10;
          ctx.beginPath(); ctx.arc(cx + Math.cos(ea) * ed, cy + Math.sin(ea) * ed * 0.92 - rp * R * 0.5 * hash(em * 7.7), R * (0.016 + hash(em * 9.3) * 0.024), 0, TAU); ctx.fill();
        }
        ctx.restore();
      }
    }
    drawMateTitle(t, TS, th);
  }

  function mateThrone(t, th, pal, cx, cy, S, R) {
    var TS = 0.66;
    // 3D 바닥 격자
    ctx.save();
    var hz = cy + R * 0.72, vpX = cx, vpY = cy - R * 1.5;
    ctx.strokeStyle = 'rgba(' + hexRgb(th.accent) + ',0.18)'; ctx.lineWidth = 1.2;
    for (var i = 0; i < 7; i++) {
      var yy = hz + (H - hz) * Math.pow(i / 6, 1.35);
      ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(W, yy); ctx.stroke();
    }
    for (var k = -6; k <= 6; k++) {
      var bx = cx + k * Math.max(W, 420) * 0.14;
      ctx.beginPath(); ctx.moveTo(vpX, vpY); ctx.lineTo(bx, H + 40); ctx.stroke();
    }
    ctx.restore();
    // 카메라 슬로우 줌
    var zoom = 0.9 + 0.32 * easeInOut(t);
    var fq = clamp((t - 0.06) / 0.5, 0, 1);
    var ang = easeIn(fq) * 1.42;
    // 바운스
    if (t > 0.56) { var bq = clamp((t - 0.56) / 0.44, 0, 1); ang = 1.42 - Math.sin(bq * Math.PI * 3) * 0.06 * (1 - bq); }
    // 넘어가는 동안 축을 왼쪽·위로 옮겨 넘어진 킹이 화면 안 가운데에 남도록
    var pivotX = cx - R * 0.95 * Math.sin(Math.min(ang, 1.42));
    var pivotY = cy + R * (0.96 - 1.74 * easeIn(fq));
    // 그림자
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.beginPath(); ctx.ellipse(cx + R * 0.2, cy + R * 1.05, R * (1.05 + 0.2 * fq), R * 0.2, 0, 0, TAU); ctx.fill();
    ctx.restore();
    // 킹
    ctx.save();
    ctx.translate(pivotX, pivotY);
    ctx.scale(zoom, zoom);
    ctx.rotate(ang);
    ctx.translate(-pivotX, -pivotY);
    // 원근 기울기
    ctx.transform(1, 0, -0.12 * fq, 1, 0.12 * fq * pivotY, 0);
    P.draw(ctx, 'k', cx, cy, S, pal);
    ctx.restore();
    // 착지 먼지
    if (t > 0.56 && t < 0.95) {
      var dp = (t - 0.56) / 0.39;
      ctx.save();
      for (var d = 0; d < 16; d++) {
        var dx = cx + R * 0.3 + (hash(d * 3.7) - 0.5) * R * 2.2 * easeOut(dp);
        var dy = cy + R * 0.98 - hash(d * 5.9) * R * 0.45 * easeOut(dp) + dp * dp * R * 0.2;
        ctx.globalAlpha = (1 - dp) * 0.5;
        ctx.fillStyle = 'rgba(' + hexRgb(th.accent2) + ',0.7)';
        ctx.beginPath(); ctx.arc(dx, dy, R * (0.05 + hash(d * 7.1) * 0.06), 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
    // 강조 스포트
    var sg = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 2.8);
    sg.addColorStop(0, 'rgba(' + hexRgb(th.accent) + ',0.16)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H);
    drawMateTitle(t, TS, th);
  }

  var MATE_FN = { crown: mateCrown, eclipse: mateEclipse, throne: mateThrone };

  /* ───────────── 프레임 ───────────── */

  /* ───────────── 연출 감독: 돌진 → 타격 정지 → 슬로우모션 → 착지·여운 ───────────── */
  var WEIGHT = { p: 0.85, n: 1, b: 1, r: 1.15, q: 1.3, k: 1 };
  var DEBRIS = { p: 16, n: 22, b: 20, r: 32, q: 40, k: 22 };
  var CUES = {
    kill: [[0, 'charge'], [0.30, 'impact'], [0.44, 'debris'], [0.90, 'land']],
    mate: [[0, 'heart'], [0.12, 'heart'], [0.25, 'impact'], [0.34, 'debris'], [0.80, 'finale']]
  };
  function seg(t, a, b) { return clamp((t - a) / (b - a), 0, 1); }

  function shockwaves(x, y, R, t, t0, color) {
    for (var k = 0; k < 3; k++) {
      var q = seg(t, t0 + k * 0.05, t0 + 0.34 + k * 0.07);
      if (q <= 0 || q >= 1) continue;
      var rx = R * (0.3 + (4.4 - k * 0.7) * easeOut(q));
      ctx.save();
      ctx.globalAlpha = (1 - q) * 0.9; ctx.strokeStyle = k ? color : '#FFFFFF'; ctx.lineWidth = R * 0.16 * (1 - q) + 1;
      ctx.beginPath(); ctx.ellipse(x, y + R * 0.9, rx, rx * 0.28, 0, 0, TAU); ctx.stroke();
      ctx.restore();
    }
  }
  function debris(x, y, R, s, n, pal, fade) {   // s = 타격 뒤 '느린 시간'(초). 중력·바닥 반동
    ctx.save();
    ctx.globalAlpha = fade; ctx.fillStyle = pal.fill; ctx.strokeStyle = pal.stroke; ctx.lineWidth = 1.5;
    for (var i = 0; i < n; i++) {
      var a = hash(i * 3.7) * TAU, v = R * (0.8 + hash(i * 5.1) * 3), vz = R * (1 + hash2(i * 2.9) * 5), g = R * 8;
      var h = R * 0.9 + vz * s - g * s * s / 2;
      if (h < 0) h = Math.abs(Math.sin(s * 9 + i)) * R * 0.08;
      var depth = Math.sin(a), r = R * (0.05 + hash(i * 8.3) * 0.11) * (1 + depth * 0.35);
      ctx.save();
      ctx.translate(x + Math.cos(a) * v * s, y + R * 0.9 + depth * v * s * 0.3 - h);
      ctx.rotate(a + s * (4 + hash(i) * 8));
      ctx.beginPath(); ctx.moveTo(-r, -r * 0.7); ctx.lineTo(r, -r * 0.2); ctx.lineTo(-r * 0.2, r); ctx.closePath();
      ctx.fill(); ctx.stroke(); ctx.restore();
    }
    ctx.restore();
  }
  function light(x, y, rad, rgb, a) {
    if (a <= 0) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    var g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)');
    ctx.fillStyle = g; ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2); ctx.restore();
  }
  function camera(x, y, zoom, shake) {
    var n = performance.now();
    ctx.translate(x + Math.sin(n * 0.093) * shake, y + Math.cos(n * 0.117) * shake);
    ctx.scale(zoom, zoom); ctx.translate(-x, -y);
  }
  /* 공격 기물의 위치(R 단위)와 회전. 기물마다 접근 방식이 다르다 */
  function attackerPose(type, t) {
    var u = seg(t, 0, 0.30), e = easeIn(u), x, y, rot = 0;
    var C = { p: [-0.85, 0.1], n: [-0.55, -0.45], b: [0.65, -0.5], r: [-1.05, 0], q: [-0.15, -0.6], k: [-0.85, 0] }[type] || [-0.9, 0];
    if (type === 'n') { x = lerp(-3, C[0], u); y = lerp(1, C[1], u) - Math.sin(u * Math.PI) * 2.1; rot = lerp(-0.7, 0.35, u); }
    else if (type === 'b') { x = lerp(3, C[0], e); y = lerp(-2.8, C[1], e); rot = -0.4; }
    else if (type === 'r') { x = lerp(-3.8, C[0], e); y = 0; rot = 0.06 * u; }
    else if (type === 'q') {
      var up = easeOut(seg(u, 0, 0.65)), down = easeIn(seg(u, 0.72, 1));
      x = lerp(-1.8, C[0], up); y = lerp(lerp(0.6, -2.4, up), C[1], down); rot = down * 0.25;
    } else { x = lerp(-3, C[0], e); y = -Math.sin(u * Math.PI) * 0.5; rot = 0.25 * e; }
    var back = easeOut(seg(t, 0.42, 0.62)), fall = easeIn(seg(t, 0.78, 0.90));
    if (t > 0.42) {   // 튕겨 올라 공중에 머물다가 빈 자리에 내려찍는다
      x = lerp(lerp(x, C[0] * 1.5, back), 0, fall);
      y = lerp(lerp(y, -1.35 - seg(t, 0.62, 0.78) * 0.15, back), 0, fall);
      rot = lerp(rot * (1 - back), 0, fall);
    }
    return { x: x, y: y, rot: rot };
  }

  function directKill(t, spec, th, cx, cy, R, S) {
    var type = (spec.attacker || 'wp')[1], calm = state.calm;
    var glowMap = { slash: hexRgb(th.fx.slash), shockwave: '255,110,80', lightning: '140,200,255', shatter: hexRgb(th.fx.pop), starlight: '255,205,120', vortex: '165,110,255' };
    var rgb = glowMap[spec.style] || '255,150,110', color = 'rgb(' + rgb + ')';
    drawSpotlight(cx, cy, R, th, rgb);
    var hit = seg(t, 0.30, 0.42), zoom = t < 0.30 ? 1 + 0.12 * easeInOut(t / 0.30) : t < 0.42 ? 1.24 : lerp(1.24, 1, easeOut(seg(t, 0.42, 0.75)));
    var shake = calm ? 0 : (t >= 0.30 ? R * 0.14 * Math.pow(1 - seg(t, 0.30, 0.65), 2) : 0) + R * 0.1 * Math.sin(seg(t, 0.90, 1) * Math.PI);
    ctx.save();
    camera(cx, cy, calm ? 1 : zoom, shake);
    // 원래 스타일 효과의 시간을 늘려서 재생: 타격 구간은 정지, 이후는 느리게 시작
    // 스타일마다 원본에서 기물이 부서지기 시작하는 시점(I). 타격 전에는 절대 넘기지 않는다
    var I = { slash: 0.32, shockwave: 0.44, lightning: 0.40, shatter: 0.16, starlight: 0.36, vortex: 0.2 }[spec.style] || 0.32;
    var fxT = t < 0.30 ? lerp(0, I - 0.01, t / 0.30) : t < 0.42 ? I - 0.01 + 0.03 * hit : lerp(I + 0.02, 1, Math.pow(seg(t, 0.42, 1), 1.35));
    state.noPopup = true;
    (KILL_FN[spec.style] || KILL_FN.slash)(cx, cy, R, S, fxT, spec, th);
    state.noPopup = false;
    shockwaves(cx, cy, R, t, 0.42, color);
    var slow = seg(t, 0.42, 1) * 1.15;
    if (t >= 0.42) debris(cx, cy, R, slow, DEBRIS[type], victimPal(spec, th), 1 - seg(t, 0.85, 1));
    var pal = (spec.attacker || 'w')[0] === 'w' ? th.pLight : th.pDark;
    for (var k = (t < 0.30 ? 3 : 0); k >= 0; k--) {   // 돌진 잔상
      var o = attackerPose(type, t - k * 0.022), sq = Math.sin(seg(t, 0.90, 0.97) * Math.PI) * 0.14;
      ctx.save();
      ctx.translate(cx + o.x * R, cy + o.y * R); ctx.rotate(o.rot); ctx.scale(1 + sq, 1 - sq);
      P.draw(ctx, spec.attacker, 0, 0, S * 0.94, pal, { alpha: k ? 0.16 : 1 });
      ctx.restore();
    }
    shockwaves(cx, cy, R * 0.7, t, 0.90, color);   // 착지 먼지 링
    light(cx, cy, R * 4.5, rgb, t >= 0.30 ? 0.85 * (1 - seg(t, 0.32, 0.72)) : 0.25 * seg(t, 0.1, 0.30));
    ctx.restore();
    if (t >= 0.30 && t < 0.36 && !calm) { ctx.fillStyle = 'rgba(255,255,255,' + 0.6 * (1 - seg(t, 0.30, 0.36)) + ')'; ctx.fillRect(0, 0, W, H); }
    drawPopup('+' + spec.points, cx, cy - R * 1.35, Math.round(R * 0.95), th.fx.pop, seg(t, 0.62, 0.92));
  }

  function directMate(t, spec, th) {
    var pal = spec.winnerColor === 'w' ? { fill: '#16121C', stroke: '#F0C68F' } : { fill: '#F3E9D8', stroke: '#3A1417' };
    var cx = W / 2, cy = H * 0.44, R = Math.min(W, H) * 0.26, calm = state.calm, rgb = hexRgb(th.accent2);
    mateBackdrop(th, t);
    var ray = seg(t, 0.25, 0.5);
    if (ray > 0) {   // 회전하는 광선
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(t * 1.4); ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(' + rgb + ',' + 0.11 * ray + ')';
      for (var i = 0; i < 12; i++) { ctx.rotate(TAU / 12); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W + H, -(W + H) * 0.07); ctx.lineTo(W + H, (W + H) * 0.07); ctx.fill(); }
      ctx.restore();
    }
    var zoom = t < 0.25 ? 1 + 0.2 * easeIn(t / 0.25) : t < 0.33 ? 1.2 : lerp(1.2, 1, easeInOut(seg(t, 0.33, 0.8)));
    ctx.save();
    camera(cx, cy, calm ? 1 : zoom, calm || t < 0.25 ? 0 : R * 0.16 * Math.pow(1 - seg(t, 0.25, 0.6), 2));
    for (var k = 0; k < 2 && t < 0.25; k++) {   // 심장 박동: 조여 오는 링
      var q = seg(t, k * 0.12, k * 0.12 + 0.12);
      if (q > 0 && q < 1) { ctx.globalAlpha = q; ctx.strokeStyle = th.accent; ctx.lineWidth = 3 + 5 * q; ctx.beginPath(); ctx.arc(cx, cy, R * (3 - 2.2 * q), 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
    }
    var st = t < 0.25 ? lerp(0, 0.18, t / 0.25) : t < 0.33 ? 0.19 : lerp(0.19, 1, seg(t, 0.33, 0.95));
    (MATE_FN[spec.scene] || MATE_FN.crown)(st, th, pal, cx, cy, R * 2.2, R);
    shockwaves(cx, cy, R, t, 0.33, th.accent);
    shockwaves(cx, cy, R * 1.2, t, 0.55, th.accent2);
    if (t >= 0.33) debris(cx, cy, R * 0.8, seg(t, 0.33, 1) * 1.6, 40, pal, 1 - seg(t, 0.82, 1));
    light(cx, cy, R * 4, rgb, t >= 0.25 ? 0.9 * (1 - seg(t, 0.27, 0.6)) : 0);
    ctx.restore();
    var em = seg(t, 0.6, 0.75);   // 여운: 금빛 불씨
    for (var j = 0; j < 60 && em > 0; j++) {
      ctx.globalAlpha = em * (0.35 + hash(j * 3) * 0.6); ctx.fillStyle = j % 3 ? th.accent2 : '#FFFFFF';
      ctx.fillRect(hash(j * 7.7) * W + Math.sin(t * 9 + j) * 12, ((hash2(j * 4.1) + t * (0.35 + hash(j) * 0.5)) % 1) * H, 2 + hash(j * 2) * 3, 2 + hash(j * 2) * 5);
    }
    ctx.globalAlpha = seg(t, 0.80, 0.86);
    ctx.font = '800 ' + Math.round(R * 0.26) + 'px ' + FONT; ctx.textAlign = 'center'; ctx.fillStyle = '#FFFFFF';
    ctx.fillText((spec.winnerColor === 'w' ? '백' : '흑') + '의 승리', cx, H * 0.5 + Math.min(W * 0.135, H * 0.17, 104) * 1.35);
    ctx.globalAlpha = 1;
    if (t >= 0.25 && t < 0.31 && !calm) { ctx.fillStyle = 'rgba(255,255,255,' + 0.65 * (1 - seg(t, 0.25, 0.31)) + ')'; ctx.fillRect(0, 0, W, H); }
  }

  function draw(t) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    var spec = state.spec, th = state.opts.theme || root.ChessThemes.get('crimson');
    state.calm = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (spec.kind === 'kill') {
      var R = Math.min(W, H) * 0.2;
      directKill(t, spec, th, W / 2, H * 0.48, R, R * 1.75);
    } else directMate(t, spec, th);
  }

  var api = {
    init: init,
    play: play,
    skip: skip,
    isActive: isActive,
    KILL_STYLES: KILL_STYLES,
    DEFAULT_BY_PIECE: DEFAULT_BY_PIECE,
    MATE_SCENES: MATE_SCENES,
    // 테스트용: 특정 시점의 프레임을 직접 그린다
    _drawAt: function (spec, opts, tNorm) {
      if (!ctx) return;
      resize();
      state = { spec: spec, opts: opts || {}, start: 0, dur: 1, onDone: null, done: false };
      canvas.hidden = false; canvas.classList.add('on');
      draw(tNorm);
      state.done = true; canvas.hidden = true; canvas.classList.remove('on'); state = null;
    },
    // QA·스크린샷용: 특정 시점 프레임을 멈춰서 보여 준다 (skip()으로 닫기)
    _hold: function (spec, opts, tNorm) {
      if (!ctx) return;
      resize();
      cancelAnimationFrame(raf);
      state = { spec: spec, opts: opts || {}, start: 0, dur: 1, onDone: null, done: false, held: true };
      canvas.hidden = false; canvas.classList.add('on');
      draw(clamp(tNorm, 0, 1));
    }
  };
  root.ChessCutscene = api;
})(typeof self !== 'undefined' ? self : this);
