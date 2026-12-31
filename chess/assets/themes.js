/*
 * 한판 체스 — 보드·배경 테마 4종 (적월 · 심우주 · 빙하 · 흑금)
 * 브라우저 전용: window.ChessThemes
 */
(function (root) {
  'use strict';

  function rgba(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  var LIST = {
    crimson: {
      id: 'crimson', name: '적월', desc: '붉은 일식 + 떨어지는 꽃잎',
      accent: '#FF8A75', accent2: '#FFCE7A', accentInk: '#20090A', text: '#FBF0E8', muted: '#DCC0B6',
      panel: 'rgba(22,9,11,0.88)', panelSolid: '#1A0C0F', line: 'rgba(255,214,190,0.24)', ring: '#FF5D5D', focus: '#FFD27A',
      bg0: '#140609', bg1: '#2E0B12',
      sqLight: '#EBC9B6', sqDark: '#5E1B24', coordLight: '#6A2B23', coordDark: '#F2D6C8',
      lastTint: 'rgba(255,196,110,0.42)', selTint: 'rgba(255,218,140,0.58)',
      dot: 'rgba(255,246,232,0.95)', dotEdge: 'rgba(60,16,18,0.55)', capRing: 'rgba(255,206,122,0.95)',
      pLight: { fill: '#F8EDDD', stroke: '#3B1417' },
      pDark: { fill: '#1C0F14', stroke: '#F0C68F' },
      evalWhite: '#F6E9DA', evalBlack: '#2A1016', evalTrack: 'rgba(255,255,255,0.16)',
      fx: { slash: '#7DF0FF', slash2: '#FF5C93', glow: '#FF6B4A', pop: '#FFD27A' }
    },
    space: {
      id: 'space', name: '심우주', desc: '보라 블랙홀 링 + 별빛 성운',
      accent: '#C4A6FF', accent2: '#8FD8FF', accentInk: '#150A2E', text: '#F2EEFF', muted: '#CFC4EA',
      panel: 'rgba(14,10,36,0.88)', panelSolid: '#100B2A', line: 'rgba(196,166,255,0.26)', ring: '#FF5D8F', focus: '#C4A6FF',
      bg0: '#07051A', bg1: '#150B3A',
      sqLight: '#C3B2F2', sqDark: '#2A1D52', coordLight: '#3A2A6E', coordDark: '#DED3FA',
      lastTint: 'rgba(143,216,255,0.42)', selTint: 'rgba(196,166,255,0.60)',
      dot: 'rgba(240,236,255,0.95)', dotEdge: 'rgba(28,18,66,0.55)', capRing: 'rgba(196,166,255,0.95)',
      pLight: { fill: '#F1ECFF', stroke: '#2A1B55' },
      pDark: { fill: '#150F33', stroke: '#C4A6FF' },
      evalWhite: '#EFEAFF', evalBlack: '#1A1238', evalTrack: 'rgba(255,255,255,0.16)',
      fx: { slash: '#8FE8FF', slash2: '#D68BFF', glow: '#9A6BFF', pop: '#B6E4FF' }
    },
    glacier: {
      id: 'glacier', name: '빙하', desc: '청록 달빛 + 눈송이·오로라',
      accent: '#7FE9DB', accent2: '#A9D8FF', accentInk: '#04211F', text: '#EEFAFA', muted: '#BFD9DC',
      panel: 'rgba(6,24,29,0.88)', panelSolid: '#081E24', line: 'rgba(150,230,225,0.24)', ring: '#FF6B6B', focus: '#7FE9DB',
      bg0: '#04141A', bg1: '#0B3340',
      sqLight: '#D3ECEA', sqDark: '#1F4E5A', coordLight: '#1D4C54', coordDark: '#CFEFF0',
      lastTint: 'rgba(150,255,240,0.40)', selTint: 'rgba(127,233,219,0.58)',
      dot: 'rgba(240,255,254,0.95)', dotEdge: 'rgba(12,46,54,0.55)', capRing: 'rgba(169,216,255,0.95)',
      pLight: { fill: '#F2FBFA', stroke: '#123B44' },
      pDark: { fill: '#0C2730', stroke: '#9BE8DE' },
      evalWhite: '#EAFBFA', evalBlack: '#0E3038', evalTrack: 'rgba(255,255,255,0.16)',
      fx: { slash: '#9FF7FF', slash2: '#7FE9DB', glow: '#5FD8E8', pop: '#C4F4FF' }
    },
    gold: {
      id: 'gold', name: '흑금', desc: '클래식 블랙 & 골드 라운지',
      accent: '#F0C36A', accent2: '#FFE2A8', accentInk: '#211503', text: '#FAF1DF', muted: '#D9C8A6',
      panel: 'rgba(20,15,8,0.88)', panelSolid: '#15100A', line: 'rgba(240,195,106,0.28)', ring: '#FF6B5A', focus: '#F0C36A',
      bg0: '#0B0805', bg1: '#1C150C',
      sqLight: '#E6D5AE', sqDark: '#1F1910', coordLight: '#4E3D1E', coordDark: '#EBD9A8',
      lastTint: 'rgba(240,195,106,0.42)', selTint: 'rgba(240,195,106,0.58)',
      dot: 'rgba(255,246,224,0.95)', dotEdge: 'rgba(40,30,10,0.55)', capRing: 'rgba(240,195,106,0.95)',
      pLight: { fill: '#F8EFDC', stroke: '#3A2A10' },
      pDark: { fill: '#17120A', stroke: '#F0C36A' },
      evalWhite: '#F7EEDA', evalBlack: '#241C10', evalTrack: 'rgba(255,255,255,0.16)',
      fx: { slash: '#FFE9A8', slash2: '#F0C36A', glow: '#F5B942', pop: '#FFE2A8' }
    }
  };

  var ORDER = ['crimson', 'space', 'glacier', 'gold'];

  /* ───────────── 배경 캔버스 ───────────── */

  function seeded(n) {
    var x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  function makeBg(canvas) {
    var ctx = canvas.getContext('2d');
    var dpr = 1, W = 0, H = 0;
    var themeId = 'crimson';
    var stat = document.createElement('canvas');
    var sctx = stat.getContext('2d');
    var parts = null;
    var raf = 0, running = false, lastTs = 0, t0 = 0;

    function buildParticles(id) {
      var arr = [];
      var i, n;
      if (id === 'crimson') {
        n = 26;
        for (i = 0; i < n; i++) {
          arr.push({
            x: seeded(i * 3.1 + 1), y: seeded(i * 7.7 + 2), r: 5 + seeded(i * 1.3) * 8,
            vy: 0.024 + seeded(i * 2.2) * 0.036, sway: 14 + seeded(i * 5.5) * 30,
            ph: seeded(i * 9.1) * 6.28, rs: (seeded(i * 4.4) - 0.5) * 2.4, a: 0.5 + seeded(i * 6.6) * 0.4
          });
        }
      } else if (id === 'space') {
        n = 110;
        for (i = 0; i < n; i++) {
          arr.push({
            x: seeded(i * 2.3 + 5), y: seeded(i * 6.1 + 3), r: 0.6 + seeded(i * 3.3) * 1.5,
            ph: seeded(i * 8.8) * 6.28, sp: 0.6 + seeded(i * 4.9) * 1.8, a: 0.35 + seeded(i * 1.9) * 0.6
          });
        }
      } else if (id === 'glacier') {
        n = 42;
        for (i = 0; i < n; i++) {
          arr.push({
            x: seeded(i * 2.7 + 4), y: seeded(i * 5.3 + 1), r: 1 + seeded(i * 3.1) * 1.9,
            vy: 0.03 + seeded(i * 1.7) * 0.04, sway: 10 + seeded(i * 4.3) * 24,
            ph: seeded(i * 7.9) * 6.28, a: 0.5 + seeded(i * 6.3) * 0.45
          });
        }
      } else {
        n = 24;
        for (i = 0; i < n; i++) {
          arr.push({
            x: seeded(i * 3.7 + 2), y: seeded(i * 5.9 + 6), r: 1.2 + seeded(i * 2.9) * 2.4,
            vy: -(0.008 + seeded(i * 1.5) * 0.016), sway: 8 + seeded(i * 4.1) * 20,
            ph: seeded(i * 8.3) * 6.28, sp: 0.4 + seeded(i * 3.9) * 1.1, a: 0.3 + seeded(i * 5.1) * 0.45
          });
        }
      }
      return arr;
    }

    function drawStatic(id) {
      var th = LIST[id];
      var g = sctx;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      var m = Math.min(W, H);
      var grad = g.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, th.bg0);
      grad.addColorStop(0.42, th.bg1);
      grad.addColorStop(1, th.bg0);
      g.fillStyle = grad;
      g.fillRect(0, 0, W, H);
      var i, rg;

      if (id === 'crimson') {
        rg = g.createRadialGradient(W * 0.24, H * 0.56, 0, W * 0.24, H * 0.56, m * 0.75);
        rg.addColorStop(0, 'rgba(190,40,44,0.30)'); rg.addColorStop(1, 'rgba(190,40,44,0)');
        g.fillStyle = rg; g.fillRect(0, 0, W, H);
        rg = g.createRadialGradient(W * 0.86, H * 0.86, 0, W * 0.86, H * 0.86, m * 0.6);
        rg.addColorStop(0, 'rgba(140,26,40,0.30)'); rg.addColorStop(1, 'rgba(140,26,40,0)');
        g.fillStyle = rg; g.fillRect(0, 0, W, H);
        // 붉은 일식
        var ex = W * 0.79, ey = H * 0.14, er = m * 0.17;
        rg = g.createRadialGradient(ex, ey, er * 0.8, ex, ey, er * 3.2);
        rg.addColorStop(0, 'rgba(255,104,70,0.62)'); rg.addColorStop(0.4, 'rgba(255,80,60,0.20)'); rg.addColorStop(1, 'rgba(255,80,60,0)');
        g.fillStyle = rg; g.beginPath(); g.arc(ex, ey, er * 3.2, 0, 6.2832); g.fill();
        g.beginPath(); g.arc(ex, ey, er * 1.04, 0, 6.2832); g.strokeStyle = 'rgba(255,150,110,0.9)'; g.lineWidth = Math.max(1.5, m * 0.006); g.stroke();
        g.beginPath(); g.arc(ex, ey, er, 0, 6.2832); g.fillStyle = '#090203'; g.fill();
        g.beginPath(); g.arc(ex, ey, er * 0.96, 0, 6.2832); g.strokeStyle = 'rgba(255,205,160,0.5)'; g.lineWidth = 1; g.stroke();
      } else if (id === 'space') {
        rg = g.createRadialGradient(W * 0.2, H * 0.62, 0, W * 0.2, H * 0.62, m * 0.8);
        rg.addColorStop(0, 'rgba(96,52,210,0.28)'); rg.addColorStop(1, 'rgba(96,52,210,0)');
        g.fillStyle = rg; g.fillRect(0, 0, W, H);
        rg = g.createRadialGradient(W * 0.84, H * 0.78, 0, W * 0.84, H * 0.78, m * 0.72);
        rg.addColorStop(0, 'rgba(40,96,220,0.24)'); rg.addColorStop(1, 'rgba(40,96,220,0)');
        g.fillStyle = rg; g.fillRect(0, 0, W, H);
        rg = g.createRadialGradient(W * 0.12, H * 0.10, 0, W * 0.12, H * 0.10, m * 0.5);
        rg.addColorStop(0, 'rgba(190,80,230,0.18)'); rg.addColorStop(1, 'rgba(190,80,230,0)');
        g.fillStyle = rg; g.fillRect(0, 0, W, H);
        // 블랙홀
        var bx = W * 0.5, by = H * 0.125, br = m * 0.115;
        rg = g.createRadialGradient(bx, by, br * 0.9, bx, by, br * 4);
        rg.addColorStop(0, 'rgba(170,120,255,0.45)'); rg.addColorStop(0.45, 'rgba(120,80,255,0.14)'); rg.addColorStop(1, 'rgba(120,80,255,0)');
        g.fillStyle = rg; g.beginPath(); g.arc(bx, by, br * 4, 0, 6.2832); g.fill();
        g.save();
        g.translate(bx, by); g.scale(1, 0.42); g.rotate(-0.22);
        var ring, cols = ['rgba(150,110,255,0.95)', 'rgba(220,140,255,0.9)', 'rgba(120,200,255,0.9)', 'rgba(160,120,255,0.85)'];
        for (i = 0; i < 4; i++) {
          ring = g.createLinearGradient(-br * 2.4, 0, br * 2.4, 0);
          ring.addColorStop(0, 'rgba(120,90,255,0)'); ring.addColorStop(0.35, cols[i]); ring.addColorStop(0.65, cols[(i + 1) % 4]); ring.addColorStop(1, 'rgba(120,90,255,0)');
          g.beginPath(); g.ellipse(0, 0, br * (1.55 + i * 0.22), br * (1.55 + i * 0.22), 0, 0, 6.2832);
          g.strokeStyle = ring; g.lineWidth = Math.max(1.4, br * (0.20 - i * 0.03)); g.stroke();
        }
        g.restore();
        g.beginPath(); g.arc(bx, by, br, 0, 6.2832); g.fillStyle = '#030208'; g.fill();
        g.beginPath(); g.arc(bx, by, br * 1.02, 0, 6.2832); g.strokeStyle = 'rgba(210,180,255,0.85)'; g.lineWidth = Math.max(1.2, m * 0.004); g.stroke();
      } else if (id === 'glacier') {
        rg = g.createRadialGradient(W * 0.2, H * 0.14, 0, W * 0.2, H * 0.14, m * 0.6);
        rg.addColorStop(0, 'rgba(110,230,225,0.30)'); rg.addColorStop(1, 'rgba(110,230,225,0)');
        g.fillStyle = rg; g.fillRect(0, 0, W, H);
        rg = g.createRadialGradient(W * 0.8, H * 0.9, 0, W * 0.8, H * 0.9, m * 0.7);
        rg.addColorStop(0, 'rgba(40,120,190,0.24)'); rg.addColorStop(1, 'rgba(40,120,190,0)');
        g.fillStyle = rg; g.fillRect(0, 0, W, H);
        // 달
        var mx = W * 0.2, my = H * 0.14, mr = m * 0.085;
        rg = g.createRadialGradient(mx, my, mr * 0.6, mx, my, mr * 4.2);
        rg.addColorStop(0, 'rgba(200,250,248,0.5)'); rg.addColorStop(1, 'rgba(200,250,248,0)');
        g.fillStyle = rg; g.beginPath(); g.arc(mx, my, mr * 4.2, 0, 6.2832); g.fill();
        g.beginPath(); g.arc(mx, my, mr, 0, 6.2832); g.fillStyle = '#D9F6F2'; g.fill();
        g.beginPath(); g.arc(mx - mr * 0.25, my - mr * 0.1, mr * 0.2, 0, 6.2832); g.fillStyle = 'rgba(150,205,205,0.55)'; g.fill();
        g.beginPath(); g.arc(mx + mr * 0.3, my + mr * 0.3, mr * 0.14, 0, 6.2832); g.fill();
      } else {
        // 흑금: 아래 중앙에서 퍼지는 금빛 부채꼴 + 보케
        rg = g.createRadialGradient(W * 0.5, H * 0.92, 0, W * 0.5, H * 0.92, m * 0.95);
        rg.addColorStop(0, 'rgba(240,190,95,0.26)'); rg.addColorStop(0.5, 'rgba(200,150,70,0.08)'); rg.addColorStop(1, 'rgba(200,150,70,0)');
        g.fillStyle = rg; g.fillRect(0, 0, W, H);
        g.save();
        g.translate(W * 0.5, H * 1.08);
        for (i = -7; i <= 7; i++) {
          var ang = i * 0.115;
          var len = m * 1.5;
          var lg = g.createLinearGradient(0, 0, Math.sin(ang) * len, -Math.cos(ang) * len);
          lg.addColorStop(0, 'rgba(240,200,120,0.20)'); lg.addColorStop(1, 'rgba(240,200,120,0)');
          g.strokeStyle = lg; g.lineWidth = i % 2 === 0 ? 3 : 1.4;
          g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(ang) * len, -Math.cos(ang) * len); g.stroke();
        }
        g.restore();
        // 좌우 아치 라인
        g.strokeStyle = 'rgba(240,195,106,0.18)'; g.lineWidth = 1.5;
        g.strokeRect(m * 0.09, m * 0.06, W - m * 0.18, H - m * 0.12);
        g.strokeStyle = 'rgba(240,195,106,0.10)';
        g.strokeRect(m * 0.11, m * 0.08, W - m * 0.22, H - m * 0.16);
      }
    }

    function resize() {
      dpr = Math.min(root.devicePixelRatio || 1, 1.5);
      W = root.innerWidth; H = root.innerHeight;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
      stat.width = canvas.width; stat.height = canvas.height;
      drawStatic(themeId);
    }

    function drawFrame(ts) {
      if (!running) return;
      raf = requestAnimationFrame(drawFrame);
      if (ts - lastTs < 30) return;
      var dt = lastTs ? Math.min(0.1, (ts - lastTs) / 1000) : 0.016;
      lastTs = ts;
      if (!t0) t0 = ts;
      var t = (ts - t0) / 1000;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(stat, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var m = Math.min(W, H);
      var i, p;
      if (themeId === 'crimson') {
        for (i = 0; i < parts.length; i++) {
          p = parts[i];
          p.y += p.vy * dt; p.ph += dt * 0.8;
          if (p.y > 1.08) { p.y = -0.08; p.x = seeded(i * 17.3 + t) ; }
          var px = p.x * W + Math.sin(p.ph) * p.sway;
          var py = p.y * H;
          var ang = Math.sin(p.ph * 0.7) * 0.9 + p.rs * p.y * 4;
          ctx.save();
          ctx.translate(px, py); ctx.rotate(ang);
          ctx.globalAlpha = p.a * (0.75 + 0.25 * Math.sin(p.ph * 1.3));
          ctx.fillStyle = '#FF6A58';
          ctx.beginPath();
          ctx.moveTo(0, -p.r);
          ctx.quadraticCurveTo(p.r * 0.9, -p.r * 0.2, 0, p.r);
          ctx.quadraticCurveTo(-p.r * 0.9, -p.r * 0.2, 0, -p.r);
          ctx.fill();
          ctx.restore();
        }
      } else if (themeId === 'space') {
        for (i = 0; i < parts.length; i++) {
          p = parts[i];
          var a = p.a * (0.35 + 0.65 * Math.abs(Math.sin(t * p.sp + p.ph)));
          ctx.globalAlpha = a;
          ctx.fillStyle = i % 5 === 0 ? '#C9B2FF' : (i % 7 === 0 ? '#9FD8FF' : '#FFFFFF');
          ctx.beginPath(); ctx.arc(p.x * W, p.y * H, p.r, 0, 6.2832); ctx.fill();
        }
        ctx.globalAlpha = 1;
      } else if (themeId === 'glacier') {
        // 오로라 리본 3줄
        for (i = 0; i < 3; i++) {
          var bx = W * (0.42 + i * 0.16), bw = m * (0.16 + i * 0.03), amp = m * (0.07 + i * 0.02);
          var sp = 0.32 + i * 0.11, ph = i * 2.1;
          ctx.beginPath();
          var y, k;
          for (k = 0; k <= 10; k++) {
            y = H * (0.02 + k * 0.055);
            var x = bx + Math.sin(y * 0.012 + t * sp + ph) * amp;
            if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
          for (k = 10; k >= 0; k--) {
            y = H * (0.02 + k * 0.055);
            var x2 = bx + bw + Math.sin(y * 0.012 + t * sp + ph + 0.6) * amp;
            ctx.lineTo(x2, y);
          }
          ctx.closePath();
          var ag = ctx.createLinearGradient(0, 0, 0, H * 0.6);
          ag.addColorStop(0, i === 1 ? 'rgba(120,200,255,0.18)' : 'rgba(90,235,205,0.20)');
          ag.addColorStop(1, 'rgba(90,235,205,0)');
          ctx.fillStyle = ag;
          ctx.fill();
        }
        for (i = 0; i < parts.length; i++) {
          p = parts[i];
          p.y += p.vy * dt; p.ph += dt * 0.9;
          if (p.y > 1.06) { p.y = -0.06; p.x = seeded(i * 13.7 + t); }
          ctx.globalAlpha = p.a;
          ctx.fillStyle = '#E8FBFF';
          ctx.beginPath(); ctx.arc(p.x * W + Math.sin(p.ph) * p.sway, p.y * H, p.r, 0, 6.2832); ctx.fill();
        }
        ctx.globalAlpha = 1;
      } else {
        for (i = 0; i < parts.length; i++) {
          p = parts[i];
          p.y += p.vy * dt; p.ph += dt * (0.5 + p.sp * 0.4);
          if (p.y < -0.06) { p.y = 1.06; p.x = seeded(i * 11.3 + t); }
          var al = p.a * (0.45 + 0.55 * Math.abs(Math.sin(t * p.sp + p.ph)));
          ctx.globalAlpha = al;
          ctx.fillStyle = '#F2CC7C';
          ctx.beginPath(); ctx.arc(p.x * W + Math.sin(p.ph) * p.sway, p.y * H, p.r, 0, 6.2832); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    }

    function setTheme(id) {
      if (!LIST[id]) id = 'crimson';
      themeId = id;
      parts = buildParticles(id);
      if (W) drawStatic(id);
    }

    function start() {
      if (running) return;
      running = true; lastTs = 0;
      if (!W) resize();
      raf = requestAnimationFrame(drawFrame);
    }
    function stop() { running = false; cancelAnimationFrame(raf); }

    parts = buildParticles(themeId);
    return { setTheme: setTheme, resize: resize, start: start, stop: stop, element: canvas };
  }

  /* ───────────── CSS 변수 적용 ───────────── */

  function applyCss(id) {
    var th = LIST[id] || LIST.crimson;
    var el = document.documentElement;
    el.setAttribute('data-theme', th.id);
    var map = {
      '--accent': th.accent, '--accent-2': th.accent2, '--accent-ink': th.accentInk,
      '--text': th.text, '--muted': th.muted, '--panel': th.panel, '--panel-solid': th.panelSolid,
      '--line': th.line, '--ring': th.ring, '--focus': th.focus, '--bg0': th.bg0,
      '--sq-light': th.sqLight, '--sq-dark': th.sqDark
    };
    for (var k in map) el.style.setProperty(k, map[k]);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', th.bg0);
    return th;
  }

  function next(id) {
    var i = ORDER.indexOf(id);
    return ORDER[(i + 1) % ORDER.length];
  }

  root.ChessThemes = {
    order: ORDER, list: LIST, get: function (id) { return LIST[id] || LIST.crimson; },
    next: next, applyCss: applyCss, makeBg: makeBg, rgba: rgba
  };
})(typeof self !== 'undefined' ? self : this);
