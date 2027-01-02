/* 《서울 지하철 직접 짓기》 — 시뮬레이션 · 렌더링 · 입력 엔진 */
(function () {
  'use strict';
  const D = window.METRO_DATA;
  const Audio = window.MetroAudio;
  const ST_BY_ID = {};
  D.STATIONS.forEach(function (s) { ST_BY_ID[s.id] = s; });

  const R = 11.5;               // 역 반지름 (world)
  const LANE_GAP = 9.4;         // 나란히 달리는 노선 간격
  const COL_W = 6.4;            // 노선 굵기
  const DAY_LEN = 12;           // 챌린지 하루 = 12초
  const TOUCH_MIN = 22;         // 최소 탭 반경 (screen px)

  const NIGHT_LINE = ['#3f8cf0', '#1fca72', '#ff9a40', '#35c2f5', '#b58ad3', '#a7b82c', '#e0c994', '#ff3a63'];

  const THEMES = {
    day: {
      paper: '#f1ecdf', paperHi: '#f8f4ea', paperLo: '#e8e1cf',
      ink: '#1b2a33', inkSoft: '#485862', inkFaint: 'rgba(27,42,51,.45)',
      roadMajor: 'rgba(110,94,68,.32)', roadThin: 'rgba(110,94,68,.21)',
      block: 'rgba(255,253,246,.18)', blockAlt: 'rgba(176,158,124,.024)',
      park: '#cfdabb', parkDot: '#a5b58c', parkText: '#6c7c5a',
      river: '#6bb7e8', riverHi: '#93d1f2', riverEdge: 'rgba(58,128,178,.40)', riverText: 'rgba(255,255,255,.88)',
      stationFill: '#fbf8f0', stationStroke: '#1b2a33', label: '#1b2a33', labelHalo: 'rgba(248,244,234,.95)',
      district: 'rgba(96,84,62,.32)', ghost: 'rgba(27,42,51,.38)', passenger: '#1b2a33',
      halo: '#f1ecdf', tunnel: '#f8f4ea', crimson: '#c4372c', shadow: 'rgba(40,30,15,.14)'
    },
    night: {
      paper: '#0d1b2c', paperHi: '#13253a', paperLo: '#091524',
      ink: '#e9eef4', inkSoft: '#a6b5c6', inkFaint: 'rgba(233,238,244,.45)',
      roadMajor: 'rgba(150,185,220,.22)', roadThin: 'rgba(140,170,200,.13)',
      block: 'rgba(180,215,250,.02)', blockAlt: 'rgba(0,0,0,.07)',
      park: '#123039', parkDot: '#1e4c53', parkText: '#4d777a',
      river: '#1b4f7f', riverHi: '#2a6ba8', riverEdge: 'rgba(120,190,245,.30)', riverText: 'rgba(200,232,255,.72)',
      stationFill: '#0f2134', stationStroke: '#eef3f8', label: '#e9eef4', labelHalo: 'rgba(11,24,39,.92)',
      district: 'rgba(150,182,215,.20)', ghost: 'rgba(233,238,244,.42)', passenger: '#e9eef4',
      halo: '#0d1b2c', tunnel: '#13253a', crimson: '#ff6a5c', shadow: 'rgba(0,0,0,.35)'
    }
  };

  // ── 작은 도구 ──────────────────────────────
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function pairKey(a, b) { return a < b ? a + '|' + b : b + '|' + a; }
  function roundRectPath(c, x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h); c.lineTo(x + r, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - r); c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
  }
  function shapePath(c, shape, x, y, r) {
    c.beginPath();
    if (shape === 'circle') { c.arc(x, y, r, 0, Math.PI * 2); }
    else if (shape === 'square') { const h = r * 0.84; c.rect(x - h, y - h, h * 2, h * 2); }
    else if (shape === 'triangle') { const q = r * 1.2; c.moveTo(x, y - q); c.lineTo(x + q * 0.92, y + q * 0.64); c.lineTo(x - q * 0.92, y + q * 0.64); c.closePath(); }
    else { const q = r * 1.22; c.moveTo(x, y - q); c.lineTo(x + q, y); c.lineTo(x, y + q); c.lineTo(x - q, y); c.closePath(); }
  }

  // ── 한강 기하 ──────────────────────────────
  function distSeg(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay; const l2 = dx * dx + dy * dy || 1;
    const t = clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1);
    const qx = ax + dx * t, qy = ay + dy * t;
    return Math.hypot(px - qx, py - qy);
  }
  function distPoly(pts, x, y) {
    let d = Infinity;
    for (let i = 0; i < pts.length - 1; i++) { const dd = distSeg(x, y, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y); if (dd < d) d = dd; }
    return d;
  }
  function inIsland(x, y) {
    for (const isl of D.ISLANDS) {
      const dx = x - isl.x, dy = y - isl.y; const cs = Math.cos(-isl.rot), sn = Math.sin(-isl.rot);
      const rx = dx * cs - dy * sn, ry = dx * sn + dy * cs;
      if ((rx * rx) / (isl.rx * isl.rx) + (ry * ry) / (isl.ry * isl.ry) < 1) return true;
    }
    return false;
  }
  function inRiver(x, y) {
    if (inIsland(x, y)) return false;
    if (distPoly(D.RIVER_MAIN, x, y) < D.RIVER_WIDTH / 2) return true;
    if (distPoly(D.RIVER_SAET, x, y) < D.SAET_WIDTH / 2) return true;
    return false;
  }
  const _runs = new Map();
  function pairRuns(a, b) {
    const key = pairKey(a, b);
    if (_runs.has(key)) return _runs.get(key);
    const A = a < b ? ST_BY_ID[a] : ST_BY_ID[b], B = a < b ? ST_BY_ID[b] : ST_BY_ID[a];
    const N = 90; const runs = []; let inRun = false, t0 = 0;
    for (let i = 0; i <= N; i++) {
      const t = i / N; const r = inRiver(A.x + (B.x - A.x) * t, A.y + (B.y - A.y) * t);
      if (r && !inRun) { inRun = true; t0 = t; }
      if (!r && inRun) { inRun = false; runs.push({ t0: t0, t1: (i - 1) / N }); }
    }
    if (inRun) runs.push({ t0: t0, t1: 1 });
    _runs.set(key, runs); return runs;
  }
  function bridgeKeysOf(linesLike) {
    const keys = new Set();
    linesLike.forEach(function (ln) {
      const n = ln.st.length; if (n < 2) return;
      const m = ln.loop ? n : n - 1;
      for (let k = 0; k < m; k++) {
        const a = ln.st[k], b = ln.st[(k + 1) % n];
        const rs = pairRuns(a, b);
        for (let i = 0; i < rs.length; i++) keys.add(pairKey(a, b) + '#' + i);
      }
    });
    return keys;
  }

  // ── 바탕 지도 굽기 ─────────────────────────
  function traceSmooth(g, pts) {
    g.beginPath(); g.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i].x + pts[i + 1].x) / 2, my = (pts[i].y + pts[i + 1].y) / 2;
      g.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
    }
    const l = pts[pts.length - 1]; g.lineTo(l.x, l.y);
  }
  function offsetPoly(pts, dist) {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      let dx = b.x - a.x, dy = b.y - a.y; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      out.push({ x: p.x - dy * dist, y: p.y + dx * dist });
    }
    return out;
  }
  function spawnText(g, text, x, y, spacing, font, color, stroke) {
    g.save(); g.font = font; g.textBaseline = 'middle';
    let w = 0; const ws = []; for (const ch of text) { const cw = g.measureText(ch).width; ws.push(cw); w += cw + spacing; } w -= spacing;
    let cx = x - w / 2;
    for (let i = 0; i < text.length; i++) {
      if (stroke) { g.strokeStyle = stroke; g.lineWidth = 3; g.lineJoin = 'round'; g.strokeText(text[i], cx, y); }
      g.fillStyle = color; g.fillText(text[i], cx, y); cx += ws[i] + spacing;
    }
    g.restore();
  }
  function traceRiverPath(g, pts) {
    g.beginPath(); g.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i].x + pts[i + 1].x) / 2, my = (pts[i].y + pts[i + 1].y) / 2;
      g.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
    }
    const l = pts[pts.length - 1]; g.lineTo(l.x, l.y);
  }
  const ARTERIALS_LATLNG = [
    [[126.905, 37.572], [126.935, 37.566], [126.960, 37.567], [126.985, 37.570], [127.010, 37.568], [127.035, 37.560], [127.060, 37.548]],
    [[126.985, 37.498], [127.005, 37.501], [127.030, 37.500], [127.055, 37.507], [127.080, 37.512], [127.106, 37.514]],
    [[126.972, 37.470], [126.985, 37.487], [126.998, 37.505], [127.003, 37.520], [127.010, 37.540], [127.012, 37.556], [127.015, 37.575]],
    [[126.945, 37.480], [126.970, 37.488], [126.990, 37.492], [127.010, 37.486], [127.035, 37.492], [127.060, 37.490]],
    [[126.860, 37.520], [126.880, 37.510], [126.898, 37.506], [126.920, 37.514], [126.945, 37.515], [126.965, 37.525]],
    [[126.876, 37.452], [126.888, 37.475], [126.893, 37.500], [126.905, 37.515], [126.930, 37.530], [126.955, 37.548], [126.975, 37.556]],
    [[127.035, 37.520], [127.042, 37.545], [127.055, 37.568], [127.066, 37.590], [127.058, 37.620], [127.065, 37.650]],
    [[127.010, 37.580], [127.030, 37.598], [127.050, 37.615], [127.075, 37.630], [127.090, 37.648]],
    [[126.890, 37.560], [126.910, 37.555], [126.935, 37.553], [126.955, 37.550], [126.975, 37.550]],
    [[126.800, 37.570], [126.830, 37.560], [126.870, 37.555], [126.895, 37.545]],
    [[127.060, 37.530], [127.085, 37.535], [127.105, 37.520], [127.125, 37.510]],
    [[126.970, 37.556], [126.985, 37.540], [127.000, 37.528], [127.020, 37.520], [127.045, 37.520]]
  ].map(function (ln) { return ln.map(function (p) { return { x: D.projX(p[0]), y: D.projY(p[1]) }; }); });

  function buildMapGeo() {
    const rnd = mulberry32(20270103); const wb = D.WORLD;
    const geo = { blotches: [], blocks: [], streets: [], parks: [], districts: [], bridges: [] };
    for (let i = 0; i < 36; i++) geo.blotches.push({ x: wb.x0 + rnd() * wb.w, y: wb.y0 + rnd() * wb.h, r: 90 + rnd() * 190, hi: i % 2 === 0 });
    // 도시 블록 + 가는 길
    const SP = 31, J = 8.5;
    const x0 = wb.x0 - 40, y0 = wb.y0 - 40, cols = Math.ceil((wb.w + 80) / SP) + 1, rows = Math.ceil((wb.h + 80) / SP) + 1;
    const nodes = [];
    for (let r = 0; r < rows; r++) { nodes.push([]); for (let c = 0; c < cols; c++) nodes[r].push({ x: x0 + c * SP + (rnd() - 0.5) * 2 * J, y: y0 + r * SP + (rnd() - 0.5) * 2 * J }); }
    for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) {
      const a = nodes[r][c], b = nodes[r][c + 1], d = nodes[r + 1][c + 1], e = nodes[r + 1][c];
      const cx = (a.x + b.x + d.x + e.x) / 4, cy = (a.y + b.y + d.y + e.y) / 4;
      const k = 0.9 + rnd() * 0.06;
      const pts = [[cx + (a.x - cx) * k, cy + (a.y - cy) * k], [cx + (b.x - cx) * k, cy + (b.y - cy) * k], [cx + (d.x - cx) * k, cy + (d.y - cy) * k], [cx + (e.x - cx) * k, cy + (e.y - cy) * k]];
      let minx = 1e9, miny = 1e9, maxx = -1e9, maxy = -1e9;
      pts.forEach(function (p) { minx = Math.min(minx, p[0]); maxx = Math.max(maxx, p[0]); miny = Math.min(miny, p[1]); maxy = Math.max(maxy, p[1]); });
      geo.blocks.push({ pts: pts, alt: rnd() < 0.09, x0: minx, y0: miny, x1: maxx, y1: maxy });
    }
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const n = nodes[r][c];
      if (c < cols - 1 && rnd() < 0.92) { const m = nodes[r][c + 1]; geo.streets.push([n.x, n.y, m.x, m.y]); }
      if (r < rows - 1 && rnd() < 0.92) { const m = nodes[r + 1][c]; geo.streets.push([n.x, n.y, m.x, m.y]); }
    }
    // 공원 · 산
    D.PARKS.forEach(function (p) {
      const px = D.projX(p.lng), py = D.projY(p.lat), pr = p.r * 37.7;
      const prnd = mulberry32(Math.round(px * 13 + py * 7));
      const blobs = [];
      for (let i = 0; i < 6; i++) { const a = prnd() * 6.283, d = prnd() * pr * 0.42; blobs.push({ x: px + Math.cos(a) * d, y: py + Math.sin(a) * d * 0.82, rx: pr * (0.42 + prnd() * 0.32), ry: pr * (0.34 + prnd() * 0.26) }); }
      const dots = []; const n = Math.round(clamp(pr * pr * 0.34, 6, 190));
      for (let i = 0; i < n; i++) { const a = prnd() * 6.283, d = Math.sqrt(prnd()) * pr * 0.78; dots.push([px + Math.cos(a) * d, py + Math.sin(a) * d * 0.8, 0.9 + prnd() * 1.1, 0.35 + prnd() * 0.35]); }
      geo.parks.push({ cx: px, cy: py, r: pr, blobs: blobs, dots: dots });
    });
    D.DISTRICTS.forEach(function (d) { geo.districts.push({ name: d.name, x: d.x, y: d.y }); });
    // 한강 다리들 (배경 도로)
    [126.812, 126.873, 126.898, 126.913, 126.930, 126.937, 126.947, 126.955, 126.971, 126.980, 126.996, 127.002, 127.017, 127.035, 127.052, 127.067, 127.084, 127.098, 127.120, 127.132, 127.150].forEach(function (lng) {
      let best = null, bd = 1e9; const tx = D.projX(lng);
      for (let i = 0; i < D.RIVER_MAIN.length - 1; i++) {
        const a = D.RIVER_MAIN[i], b = D.RIVER_MAIN[i + 1];
        if (tx >= Math.min(a.x, b.x) && tx <= Math.max(a.x, b.x)) {
          const t = (tx - a.x) / ((b.x - a.x) || 1); const x = lerp(a.x, b.x, t), y = lerp(a.y, b.y, t);
          if (Math.abs(x - tx) < bd) { bd = Math.abs(x - tx); best = { x: x, y: y, dx: (b.x - a.x), dy: (b.y - a.y) }; }
        }
      }
      if (!best) return;
      const l = Math.hypot(best.dx, best.dy) || 1; const nx = -best.dy / l, ny = best.dx / l; const ext = D.RIVER_WIDTH / 2 + 13;
      geo.bridges.push([best.x - nx * ext, best.y - ny * ext, best.x + nx * ext, best.y + ny * ext]);
    });
    return geo;
  }
  let mapGeo = null;
  let baseCurrent = { theme: null, tiles: null };

  function drawBaseTile(g, th, geo, tx, ty, tw, tht) {
    const hit = function (x0, y0, x1, y1) { return x1 >= tx && x0 <= tx + tw && y1 >= ty && y0 <= ty + tht; };
    g.fillStyle = th.paper; g.fillRect(tx, ty, tw, tht);
    // 종이 얼룩
    geo.blotches.forEach(function (b) {
      if (!hit(b.x - b.r, b.y - b.r, b.x + b.r, b.y + b.r)) return;
      const gr = g.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
      gr.addColorStop(0, b.hi ? th.paperHi : th.paperLo); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalAlpha = 0.35; g.fillStyle = gr; g.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2); g.globalAlpha = 1;
    });
    // 도시 블록
    geo.blocks.forEach(function (b) {
      if (!hit(b.x0, b.y0, b.x1, b.y1)) return;
      g.beginPath(); g.moveTo(b.pts[0][0], b.pts[0][1]); g.lineTo(b.pts[1][0], b.pts[1][1]); g.lineTo(b.pts[2][0], b.pts[2][1]); g.lineTo(b.pts[3][0], b.pts[3][1]); g.closePath();
      g.fillStyle = b.alt ? th.blockAlt : th.block; g.fill();
    });
    // 가는 길
    g.lineCap = 'round'; g.strokeStyle = th.roadThin; g.lineWidth = 1.0; g.beginPath();
    geo.streets.forEach(function (s) {
      if (!hit(Math.min(s[0], s[2]), Math.min(s[1], s[3]), Math.max(s[0], s[2]), Math.max(s[1], s[3]))) return;
      g.moveTo(s[0], s[1]); g.lineTo(s[2], s[3]);
    });
    g.stroke();
    // 간선 도로
    g.lineCap = 'round'; g.lineJoin = 'round';
    ARTERIALS_LATLNG.forEach(function (pts) {
      traceSmooth(g, pts); g.strokeStyle = th.roadMajor; g.lineWidth = 3.0; g.stroke();
      traceSmooth(g, pts); g.strokeStyle = th.paper; g.globalAlpha = 0.6; g.lineWidth = 0.9; g.stroke(); g.globalAlpha = 1;
    });
    // 내부순환로
    g.save(); g.translate(D.projX(126.976), D.projY(37.562)); g.rotate(0.06);
    g.beginPath(); g.ellipse(0, 0, 88, 58, 0, 0, Math.PI * 2); g.strokeStyle = th.roadMajor; g.lineWidth = 3.0; g.stroke();
    g.restore();
    // 강변북로 · 올림픽대로
    [1, -1].forEach(function (side) { traceSmooth(g, offsetPoly(D.RIVER_MAIN, side * (D.RIVER_WIDTH / 2 + 4.5))); g.strokeStyle = th.roadMajor; g.lineWidth = 2.2; g.stroke(); });
    // 배경 한강 다리
    g.strokeStyle = th.roadMajor; g.lineWidth = 2.4; g.beginPath();
    geo.bridges.forEach(function (b) { g.moveTo(b[0], b[1]); g.lineTo(b[2], b[3]); });
    g.stroke();
    // 한강 본류
    traceRiverPath(g, D.RIVER_MAIN);
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = th.riverEdge; g.lineWidth = D.RIVER_WIDTH + 2; g.stroke();
    g.strokeStyle = th.river; g.lineWidth = D.RIVER_WIDTH; g.stroke();
    g.globalAlpha = 0.5; g.strokeStyle = th.riverHi; g.lineWidth = D.RIVER_WIDTH * 0.34; g.stroke(); g.globalAlpha = 1;
    // 샛강
    traceRiverPath(g, D.RIVER_SAET);
    g.strokeStyle = th.riverEdge; g.lineWidth = D.SAET_WIDTH + 1.6; g.stroke();
    g.strokeStyle = th.river; g.lineWidth = D.SAET_WIDTH; g.stroke();
    // 여의도 섬
    D.ISLANDS.forEach(function (isl) {
      g.save(); g.translate(isl.x, isl.y); g.rotate(isl.rot);
      g.beginPath(); g.ellipse(0, 0, isl.rx, isl.ry, 0, 0, Math.PI * 2); g.fillStyle = th.paperHi; g.fill(); g.restore();
    });
    // 공원 · 산
    geo.parks.forEach(function (p) {
      if (!hit(p.cx - p.r, p.cy - p.r, p.cx + p.r, p.cy + p.r)) return;
      g.fillStyle = th.park;
      p.blobs.forEach(function (b) { g.beginPath(); g.ellipse(b.x, b.y, b.rx, b.ry, 0, 0, Math.PI * 2); g.fill(); });
      g.fillStyle = th.parkDot;
      p.dots.forEach(function (d) { g.globalAlpha = d[3]; g.beginPath(); g.arc(d[0], d[1], d[2], 0, Math.PI * 2); g.fill(); });
      g.globalAlpha = 1;
    });
    // 구 이름
    geo.districts.forEach(function (d) { if (d.x < tx - 60 || d.x > tx + tw + 60 || d.y < ty - 20 || d.y > ty + tht + 20) return; spawnText(g, d.name, d.x, d.y, 5, '600 12px Pretendard, "Apple SD Gothic Neo", sans-serif', th.district, th.paper); });
    // 한강 · 샛강 이름
    g.save(); g.translate(D.projX(126.972), D.projY(37.5082)); g.rotate(-0.06);
    spawnText(g, '한 강', 0, 0, 14, 'italic 700 15px Georgia, "Nanum Myeongjo", serif', th.riverText, null); g.restore();
    g.save(); g.translate(D.projX(126.927), D.projY(37.5148)); g.rotate(-0.04);
    spawnText(g, '샛강', 0, 0, 3, '600 8px Pretendard, sans-serif', th.riverText, null); g.restore();
  }
  function bakeBase(themeName) {
    if (baseCurrent.theme === themeName && baseCurrent.tiles) return baseCurrent.tiles;
    if (!mapGeo) mapGeo = buildMapGeo();
    const th = THEMES[themeName]; const S = 1.6, wb = D.WORLD;
    const TW = Math.ceil(wb.w / 3), TH = 600;
    const colsT = Math.ceil(wb.w / TW), rowsT = Math.ceil(wb.h / TH);
    const tiles = [];
    for (let r = 0; r < rowsT; r++) for (let c = 0; c < colsT; c++) {
      const x0 = wb.x0 + c * TW, y0 = wb.y0 + r * TH;
      const tw = Math.min(TW, wb.x0 + wb.w - x0), tht = Math.min(TH, wb.y0 + wb.h - y0);
      const cvT = document.createElement('canvas'); cvT.width = Math.round(tw * S); cvT.height = Math.round(tht * S);
      const g = cvT.getContext('2d'); g.scale(S, S); g.translate(-x0, -y0);
      drawBaseTile(g, th, mapGeo, x0, y0, tw, tht);
      tiles.push({ x: x0, y: y0, w: tw, h: tht, cv: cvT });
    }
    baseCurrent = { theme: themeName, tiles: tiles };
    return tiles;
  }

  // ── 노선 경로 만들기 ───────────────────────
  function lineStops(ln) { return ln.st.map(function (id) { return ST_BY_ID[id]; }); }
  function edgeKeyOf(ln, k) {
    const n = ln.st.length; const a = ln.st[k], b = ln.st[(k + 1) % n]; return pairKey(a, b);
  }
  function buildAllPaths(st) {
    const use = new Map();
    st.lines.forEach(function (ln) {
      const n = ln.st.length; if (n < 2) return;
      const m = ln.loop ? n : n - 1;
      for (let k = 0; k < m; k++) {
        const key = edgeKeyOf(ln, k); let arr = use.get(key); if (!arr) { arr = []; use.set(key, arr); }
        if (arr.indexOf(ln) < 0) arr.push(ln);
      }
    });
    use.forEach(function (arr, key) {
      const n = arr.length;
      arr.forEach(function (ln, idx) { if (!ln._off) ln._off = {}; ln._off[key] = (idx - (n - 1) / 2) * LANE_GAP; });
    });
    st.lines.forEach(buildLinePath);
  }
  function offsetPoint(ln, stationIdx, segK, stops) {
    const n = ln.st.length;
    const a = stops[segK], b = stops[(segK + 1) % n];
    let dx = b.x - a.x, dy = b.y - a.y; const len = Math.hypot(dx, dy) || 1;
    let nx = -dy / len, ny = dx / len;
    if (ln.st[segK] > ln.st[(segK + 1) % n]) { nx = -nx; ny = -ny; }
    const off = (ln._off && ln._off[pairKey(ln.st[segK], ln.st[(segK + 1) % n])]) || 0;
    const p = stops[stationIdx];
    return { x: p.x + nx * off, y: p.y + ny * off };
  }
  function buildLinePath(ln) {
    const stops = lineStops(ln); const n = stops.length;
    if (n < 2) { ln.path = null; ln._p2d = null; return; }
    const pts = [], cum = []; let total = 0;
    function push(x, y) {
      if (pts.length) { const p = pts[pts.length - 1]; total += Math.hypot(x - p[0], y - p[1]); }
      pts.push([x, y]); cum.push(total);
    }
    function corner(qin, ax, ay, qout, steps) {
      for (let i = 1; i <= steps; i++) { const t = i / steps, u = 1 - t; push(u * u * qin.x + 2 * u * t * ax + t * t * qout.x, u * u * qin.y + 2 * u * t * ay + t * t * qout.y); }
    }
    const Q = function (j, k) { return offsetPoint(ln, j, k, stops); };
    const stationArc = new Array(n).fill(0);
    if (!ln.loop) {
      const q0 = Q(0, 0); pts.push([q0.x, q0.y]); cum.push(0); total = 0; stationArc[0] = 0;
      for (let j = 1; j < n; j++) {
        const qin = Q(j, j - 1); push(qin.x, qin.y);
        if (j < n - 1) {
          const qout = Q(j, j); const before = pts.length;
          corner(qin, stops[j].x, stops[j].y, qout, 10);
          stationArc[j] = cum[before + 4];
        } else stationArc[j] = total;
      }
    } else {
      const qs = Q(0, n - 1); pts.push([qs.x, qs.y]); cum.push(0); total = 0;
      for (let j = 0; j < n; j++) {
        const qin = Q(j, (j - 1 + n) % n);
        if (j > 0) push(qin.x, qin.y);
        const qout = Q(j, j); const before = pts.length;
        corner(qin, stops[j].x, stops[j].y, qout, 10);
        stationArc[j] = cum[before + 4];
      }
      push(pts[0][0], pts[0][1]);
    }
    ln.path = { pts: pts, cum: cum, len: total, stationArc: stationArc };
    // Path2D 캐시
    const p2 = new Path2D(); p2.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) p2.lineTo(pts[i][0], pts[i][1]);
    ln._p2d = p2;
  }
  function segLen(ln, k) {
    const n = ln.st.length; const sa = ln.path.stationArc;
    if (!ln.loop) return Math.max(0.001, sa[Math.min(k + 1, n - 1)] - sa[k]);
    if (k === n - 1) return Math.max(0.001, (ln.path.len - sa[n - 1]) + sa[0]);
    return Math.max(0.001, sa[k + 1] - sa[k]);
  }
  function segArc(ln, k, t) {
    const n = ln.st.length; const sa = ln.path.stationArc; const len = ln.path.len;
    const from = sa[k]; const to = (ln.loop && k === n - 1) ? len + sa[0] : sa[k + 1];
    let a = from + (to - from) * t;
    if (a >= len) a -= len;
    return a;
  }
  function posAtArc(ln, arc) {
    const p = ln.path; const cum = p.cum; const len = p.len;
    arc = ((arc % len) + len) % len;
    let lo = 0, hi = cum.length - 1;
    while (lo < hi - 1) { const mid = (lo + hi) >> 1; if (cum[mid] <= arc) lo = mid; else hi = mid; }
    const a = p.pts[lo], b = p.pts[hi]; const span = (cum[hi] - cum[lo]) || 1; const t = clamp((arc - cum[lo]) / span, 0, 1);
    const a2 = p.pts[Math.min(cum.length - 1, hi + 2)], a1 = p.pts[Math.max(0, lo - 2)];
    return { x: lerp(a[0], b[0], t), y: lerp(a[1], b[1], t), ang: Math.atan2(a2[1] - a1[1], a2[0] - a1[0]) };
  }
  function trainArc(ln, tr) { return tr.dir > 0 ? segArc(ln, tr.seg, tr.t) : segArc(ln, tr.seg, 1 - tr.t); }
  function trainWorldPos(ln, tr) { if (!ln.path) return null; return posAtArc(ln, trainArc(ln, tr)); }
  function placeOnNearestArc(ln, tr, saved) {
    if (!ln.path || !saved) { tr.seg = 0; tr.t = 0; return; }
    const pts = ln.path.pts, cum = ln.path.cum; let bd = Infinity, bi = 0;
    for (let i = 0; i < pts.length; i++) { const d = (pts[i][0] - saved.x) * (pts[i][0] - saved.x) + (pts[i][1] - saved.y) * (pts[i][1] - saved.y); if (d < bd) { bd = d; bi = i; } }
    const arc = cum[bi]; const n = ln.st.length; const m = ln.loop ? n : n - 1; const sa = ln.path.stationArc; const len = ln.path.len;
    for (let k = 0; k < m; k++) {
      const from = sa[k]; const to = (ln.loop && k === n - 1) ? len + sa[0] : sa[k + 1];
      let a = arc; if (to > len && a < to - len) a += len;
      if (a >= from - 0.01 && a <= to + 0.01) {
        let tt = clamp((a - from) / ((to - from) || 1), 0, 0.999);
        tr.seg = k; tr.t = tr.dir < 0 ? 1 - tt : tt;
        if (ln.loop) { tr.dir = 1; tr.t = tt; }
        tr.state = 'run'; tr.dwell = 0;
        return;
      }
    }
    tr.seg = 0; tr.t = 0; tr.state = 'run';
  }

  // ── 상태 만들기 ────────────────────────────
  function makeStation(id) {
    return { passengers: [], spawnT: 0.8 + Math.random() * 2.6, jam: 0, pop: 1, pulse: 0, warnT: 0 };
  }
  function refreshShapes(st) {
    const count = {}; st.activeIds.forEach(function (id) { const sh = ST_BY_ID[id].shape; count[sh] = (count[sh] || 0) + 1; });
    st.shapeCount = count; st.shapes = Object.keys(count);
  }
  function refreshConnected(st) {
    const set = new Set(); st.lines.forEach(function (ln) { ln.st.forEach(function (id) { set.add(id); }); });
    st._conn = set;
  }
  function newState(mode) {
    const st = {
      mode: mode, screen: 'play', time: 0, delivered: 0, lines: [], activeColor: 0, speed: 1, hintDone: false,
      over: false, paused: false, upgradesPending: null, stations: {}, activeIds: D.STATIONS.slice(0, D.START_COUNT).map(function (s) { return s.id; }),
      everConnected: new Set(), revealQueue: 0, revealTimer: 0, shapeCount: {}, shapes: [], _conn: new Set(),
      upgrades: { carriage: 0, express: 0 }, bridgeCap: mode === 'sandbox' ? Infinity : 2, unlocked: mode === 'sandbox' ? 8 : 2,
      dayAbs: 1, dayT: 0, overStation: null, dayFlash: 0, _dirty: false
    };
    st.activeIds.forEach(function (id) { st.stations[id] = makeStation(id); });
    refreshShapes(st); refreshConnected(st);
    return st;
  }
  function makeTrain(seg, t, dir) { return { seg: seg || 0, t: t || 0, dir: dir || 1, dwell: 0, state: 'run', v: 0, load: [], flash: 0, ripple: 0, nextSeg: 0, nextDir: 1 }; }

  function makeAttract() {
    const st = newState('attract');
    st.screen = 'attract'; st.activeIds = D.STATIONS.map(function (s) { return s.id; });
    st.stations = {}; st.activeIds.forEach(function (id) { const s = makeStation(id); s.spawnT = 0.4 + Math.random() * 4; st.stations[id] = s; });
    st.unlocked = 8; st.bridgeCap = Infinity;
    refreshShapes(st);
    st.lines = D.DEMO_LINES.map(function (d) { return { ci: d.ci, st: d.st.slice(), loop: !!d.loop, trains: [] }; });
    buildAllPaths(st);
    st.lines.forEach(function (ln) {
      const segs = ln.loop ? ln.st.length : ln.st.length - 1;
      const cnt = ln.loop ? 3 : Math.max(1, Math.round(ln.st.length / 4));
      for (let i = 0; i < cnt; i++) {
        const tr = makeTrain(Math.floor(i * segs / cnt) % segs, 0.1 + (i % 2) * 0.35, 1);
        tr.v = 40; ln.trains.push(tr);
      }
    });
    refreshConnected(st);
    return st;
  }

  function trainVmax(st, ln) {
    if (st.mode === 'attract') return 44;
    const dayMul = st.mode === 'challenge' ? Math.min(1.5, 1 + 0.045 * (st.dayAbs - 1)) : 1;
    const exp = 1 + 0.22 * ((st.upgrades && st.upgrades.express) || 0);
    return 58 * dayMul * exp;
  }
  function trainCap(st) { return 6 + ((st.upgrades && st.upgrades.carriage) || 0) * 2; }
  function pickTarget(st, ownShape) {
    const cand = st.shapes.filter(function (sh) { return sh !== ownShape; });
    if (!cand.length) return null;
    let sum = 0; const ws = cand.map(function (sh) { const w = 1 / Math.pow(st.shapeCount[sh] || 1, 0.85); sum += w; return w; });
    let r = Math.random() * sum;
    for (let i = 0; i < cand.length; i++) { r -= ws[i]; if (r <= 0) return cand[i]; }
    return cand[cand.length - 1];
  }
  function shapeSetOfLine(ln) { const set = new Set(); ln.st.forEach(function (id) { set.add(ST_BY_ID[id].shape); }); return set; }
  function otherLineReaches(st, exclude, sid, shape) {
    for (const m of st.lines) {
      if (m === exclude || m.st.length < 2 || m.st.indexOf(sid) < 0) continue;
      if (shapeSetOfLine(m).has(shape)) return true;
    }
    return false;
  }
  function serveStation(st, ln, tr, stIdx) {
    const sid = ln.st[stIdx]; const s = st.stations[sid]; if (!s) return { boarded: 0, delivered: 0 };
    const shape = ST_BY_ID[sid].shape;
    const kept = []; let delivered = 0;
    for (let i = 0; i < tr.load.length; i++) { if (tr.load[i] === shape) delivered++; else kept.push(tr.load[i]); }
    const ls = shapeSetOfLine(ln);
    const stay = []; let transferred = 0;
    for (let i = 0; i < kept.length; i++) {
      const p = kept[i];
      if (!ls.has(p) && otherLineReaches(st, ln, sid, p)) { s.passengers.push(p); transferred++; }
      else stay.push(p);
    }
    tr.load = stay;
    if (delivered) { st.delivered += delivered; s.pulse = 1; if (Audio) Audio.sfx.deliver(delivered); }
    const cap = trainCap(st); let boarded = 0;
    for (let i = 0; i < s.passengers.length && tr.load.length < cap;) {
      const p = s.passengers[i];
      if (ls.has(p)) { tr.load.push(p); s.passengers.splice(i, 1); boarded++; } else i++;
    }
    if (boarded) { tr.flash = 1; if (Audio) for (let i = 0; i < Math.min(boarded, 4); i++) Audio.sfx.board((st.delivered + i + tr.seg) % 9, i * 0.055); }
    s.jam = 0;
    return { boarded: boarded, delivered: delivered };
  }
  function onArrive(st, ln, tr) {
    const n = ln.st.length; if (n < 2) return;
    let arrIdx = ln.loop ? (tr.seg + 1) % n : (tr.dir > 0 ? tr.seg + 1 : tr.seg);
    const res = serveStation(st, ln, tr, arrIdx);
    tr.ripple = 1;
    tr.dwell = 0.24 + Math.min(0.5, res.boarded * 0.05) + (res.delivered ? 0.07 : 0);
    tr.state = 'dwell';
    if (ln.loop) { tr.nextSeg = (tr.seg + 1) % n; tr.nextDir = 1; }
    else if (tr.dir > 0) { if (arrIdx >= n - 1) { tr.nextSeg = tr.seg; tr.nextDir = -1; } else { tr.nextSeg = arrIdx; tr.nextDir = 1; } }
    else { if (arrIdx <= 0) { tr.nextSeg = 0; tr.nextDir = 1; } else { tr.nextSeg = arrIdx - 1; tr.nextDir = -1; } }
  }

  function openUpgrade(st) {
    const dets = upgradeOptions(st);
    st.upgradesPending = dets;
    if (Audio) Audio.sfx.reveal();
    if (hooks.upgrade) hooks.upgrade(dets);
  }
  function upgradeOptions(st) {
    const pool = [];
    if (st.lines.length > 0) pool.push('train');
    if (st.unlocked < 8) pool.push('line');
    if ((st.upgrades.carriage || 0) < 3) pool.push('carriage');
    pool.push('bridge');
    if ((st.upgrades.express || 0) < 2) pool.push('express');
    // 섞기
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
    const out = pool.slice(0, 2);
    if (out.length < 2) out.push('bridge');
    return out;
  }
  function applyUpgrade(key) {
    const st = state; if (!st || !st.upgradesPending) return;
    if (st.upgradesPending.indexOf(key) < 0) return;
    let msg = '';
    if (key === 'train') {
      let best = null; st.lines.forEach(function (ln) { if (!best || ln.st.length > best.st.length) best = ln; });
      if (best) { const segs = best.loop ? best.st.length : best.st.length - 1; const tr = makeTrain(Math.floor(segs / 2), 0.2, 1); tr.v = 20; best.trains.push(tr); msg = D.LINE_COLORS[best.ci].name + '에 열차가 한 대 늘었습니다'; }
      else { st.bridgeCap += 1; msg = '한강 다리를 하나 받았습니다'; }
    } else if (key === 'line') { st.unlocked = Math.min(8, st.unlocked + 1); msg = D.LINE_COLORS[st.unlocked - 1].name + '이 열렸습니다'; }
    else if (key === 'carriage') { st.upgrades.carriage = (st.upgrades.carriage || 0) + 1; msg = '모든 열차에 객차가 붙었습니다'; }
    else if (key === 'bridge') { st.bridgeCap += 1; msg = '한강 다리를 하나 더 놓을 수 있습니다'; }
    else if (key === 'express') { st.upgrades.express = (st.upgrades.express || 0) + 1; msg = '열차가 더 빠르게 달립니다'; }
    st.upgradesPending = null;
    st.dayAbs += 1; st.dayT = 0; st.dayFlash = 1;
    if (Audio) Audio.sfx.upgrade();
    if (hooks.toast) hooks.toast(msg);
    st._dirty = true; if (hooks.onEdit) hooks.onEdit();
  }
  function gameOver(st, sid) {
    st.over = true; st.overStation = sid;
    if (Audio) Audio.sfx.gameover();
    if (hooks.gameOver) hooks.gameOver({ delivered: st.delivered, days: st.dayAbs, station: ST_BY_ID[sid].name });
  }

  function revealNext(st) {
    if (st.activeIds.length >= D.STATIONS.length) return;
    const meta = D.STATIONS[st.activeIds.length];
    st.activeIds.push(meta.id); st.stations[meta.id] = makeStation(meta.id);
    refreshShapes(st);
    if (st.mode !== 'attract' && Audio) Audio.sfx.reveal();
    if (hooks.onReveal) hooks.onReveal(meta.id);
    if (st.mode !== 'attract' && state === st && !cam.locked) { if (drag) st._fitWanted = true; else autoFit(st, false); }
  }

  function update(st, dtRaw) {
    if (!st || st.paused || st.over || st.upgradesPending) return;
    const dt = Math.min(0.06, dtRaw) * (st.speed || 1);
    st.time += dt;
    const isChallenge = st.mode === 'challenge';
    if (isChallenge) {
      st.dayT += dt / DAY_LEN;
      if (st.dayT >= 1) {
        if (st.dayAbs % 7 === 0) { st.dayT = 1; openUpgrade(st); return; }
        st.dayAbs += 1; st.dayT = 0; st.dayFlash = 1;
      }
      while (st.activeIds.length < D.STATIONS.length && st.time >= 10 + (st.activeIds.length - D.START_COUNT) * 9) revealNext(st);
    }
    if (st.mode === 'sandbox') {
      if (st.revealQueue > 0 && st.activeIds.length < D.STATIONS.length) {
        st.revealTimer -= dt;
        if (st.revealTimer <= 0) {
          st.revealQueue--; revealNext(st); st.revealTimer = 0.6;
          if (st.activeIds.length >= D.STATIONS.length) { st.revealQueue = 0; if (hooks.toast) hooks.toast('서울 30개 역이 모두 열렸습니다'); }
        }
      } else if (st.revealQueue > 0) st.revealQueue = 0;
    }
    if (st.dayFlash > 0) st.dayFlash = Math.max(0, st.dayFlash - dt * 1.2);
    // 역: 손님 생성 · 붐빔
    const baseInterval = st.mode === 'challenge' ? Math.max(2.0, 8.4 * Math.pow(0.94, st.dayAbs - 1)) : (st.mode === 'sandbox' ? 8.6 : 5.0);
    const grace = isChallenge ? Math.max(9, 24 - Math.floor((st.dayAbs - 1) / 7) * 2) : 0;
    for (let i = 0; i < st.activeIds.length; i++) {
      const id = st.activeIds[i]; const s = st.stations[id]; const meta = ST_BY_ID[id];
      if (s.pop > 0) s.pop = Math.max(0, s.pop - dt / 0.6);
      if (s.pulse > 0) s.pulse = Math.max(0, s.pulse - dt / 0.55);
      s.spawnT -= dt;
      if (s.spawnT <= 0) {
        if (s.passengers.length < D.QUEUE_CAP) { const p = pickTarget(st, meta.shape); if (p) s.passengers.push(p); }
        s.spawnT = baseInterval * (0.72 + Math.random() * 0.62);
      }
      if (isChallenge) {
        if (s.passengers.length > D.OVER_CAP) {
          s.jam += dt / grace;
          s.warnT -= dt;
          if (s.warnT <= 0) { s.warnT = 1.05; if (Audio) Audio.sfx.warn(Math.min(1, s.jam)); }
          if (s.jam >= 1) { if (state === st) gameOver(st, id); return; }
        } else if (s.jam > 0) s.jam = Math.max(0, s.jam - dt * 0.9);
      } else if (s.jam > 0) s.jam = 0;
    }
    // 열차
    for (let li = 0; li < st.lines.length; li++) {
      const ln = st.lines[li]; if (ln.st.length < 2 || !ln.path) continue;
      for (let ti = 0; ti < ln.trains.length; ti++) {
        const tr = ln.trains[ti];
        if (tr.flash > 0) tr.flash = Math.max(0, tr.flash - dt * 2.3);
        if (tr.ripple > 0) tr.ripple = Math.max(0, tr.ripple - dt * 1.8);
        if (tr.state === 'dwell') { tr.dwell -= dt; tr.v = 0; if (tr.dwell <= 0) { tr.seg = tr.nextSeg; tr.dir = tr.nextDir; tr.t = 0; tr.state = 'run'; } continue; }
        const sLen = segLen(ln, tr.seg);
        const remain = (1 - tr.t) * sLen;
        const vmax = trainVmax(st, ln);
        const vT = Math.min(vmax, Math.sqrt(2 * 112 * Math.max(0, remain - 0.5)) + 5);
        tr.v = Math.max(6, tr.v + clamp(vT - tr.v, -150 * dt, 120 * dt));
        tr.t += tr.v * dt / sLen;
        if (tr.t >= 1) { tr.t = 1; onArrive(st, ln, tr); }
      }
    }
  }

  // ── 편집 (노선 불변식 검사) ─────────────────
  function snapLines() { return state.lines.map(function (ln) { return { ci: ln.ci, st: ln.st.slice(), loop: ln.loop }; }); }
  function checkBridges(cand) { return state.bridgeCap === Infinity || bridgeKeysOf(cand).size <= state.bridgeCap; }
  function lineOfCi(ci) { for (const ln of state.lines) if (ln.ci === ci) return ln; return null; }
  function restructure(ln, newSt, newLoop) {
    const saved = ln.trains.map(function (tr) { return trainWorldPos(ln, tr); });
    ln.st = newSt; ln.loop = newLoop;
    const oldDir = ln.trains.map(function (tr) { return tr.dir; });
    buildAllPaths(state);
    ln.trains.forEach(function (tr, i) { tr.dir = oldDir[i]; if (ln.loop) tr.dir = 1; placeOnNearestArc(ln, tr, saved[i]); });
    refreshConnected(state);
    state._dirty = true; if (hooks.onEdit) hooks.onEdit();
  }
  function markConnected(ids) {
    ids.forEach(function (id) {
      if (!state.everConnected.has(id)) {
        state.everConnected.add(id);
        if (state.mode === 'sandbox') state.revealQueue = (state.revealQueue || 0) + 1;
      }
    });
    refreshConnected(state);
  }
  function pickFreeColor() { for (let ci = 0; ci < state.unlocked; ci++) if (!state.lines.some(function (l) { return l.ci === ci; })) return ci; return null; }
  function advanceColorAfterNew(ci) {
    const free = pickFreeColor();
    if (free != null) state.activeColor = free;
    if (hooks.onActive) hooks.onActive();
  }
  function setActive(ci, silent) {
    if (ci < 0 || ci >= state.unlocked) return;
    if (state.activeColor !== ci) { state.activeColor = ci; if (!silent && Audio) Audio.sfx.ui(); if (hooks.onActive) hooks.onActive(); }
  }
  function createLine(ci, a, b) {
    if (a === b) return false;
    const cand = snapLines(); cand.push({ ci: ci, st: [a, b], loop: false });
    if (!checkBridges(cand)) { if (Audio) Audio.sfx.error(); if (hooks.toast) hooks.toast('한강을 건널 다리가 부족합니다'); return false; }
    const ln = { ci: ci, st: [a, b], loop: false, trains: [makeTrain(0, 0, 1)] };
    state.lines.push(ln);
    buildAllPaths(state); refreshConnected(state);
    if (Audio) { Audio.sfx.connect(2); if (pairRuns(a, b).length) Audio.sfx.bridge(); }
    markConnected([a, b]);
    advanceColorAfterNew(ci);
    state._dirty = true; if (hooks.onEdit) hooks.onEdit();
    return true;
  }
  function extendLine(ln, anchorIdx, sid) {
    const n = ln.st.length; const atStart = anchorIdx === 0; const a = atStart ? ln.st[0] : ln.st[n - 1];
    if (ln.st.indexOf(sid) >= 0) return false;
    const cand = snapLines(); const cl = cand.find(function (x) { return x.ci === ln.ci; });
    if (atStart) cl.st.unshift(sid); else cl.st.push(sid);
    if (!checkBridges(cand)) { if (Audio) Audio.sfx.error(); if (hooks.toast) hooks.toast('한강을 건널 다리가 부족합니다'); return false; }
    restructure(ln, cl.st, ln.loop);
    if (Audio) Audio.sfx.connect(Math.min(9, ln.st.length));
    if (pairRuns(a, sid).length && Audio) Audio.sfx.bridge();
    markConnected([sid]);
    return true;
  }
  function closeLoop(ln) {
    if (ln.loop || ln.st.length < 3) return false;
    const cand = snapLines(); cand.find(function (x) { return x.ci === ln.ci; }).loop = true;
    if (!checkBridges(cand)) { if (Audio) Audio.sfx.error(); if (hooks.toast) hooks.toast('한강을 건널 다리가 부족합니다'); return false; }
    restructure(ln, ln.st.slice(), true);
    if (Audio) Audio.sfx.connect(9);
    return true;
  }
  function insertStation(ln, pos, sid) {
    if (ln.st.indexOf(sid) >= 0) return false;
    const cand = snapLines(); const cl = cand.find(function (x) { return x.ci === ln.ci; });
    pos = clamp(pos, 0, cl.st.length); cl.st.splice(pos, 0, sid);
    if (!checkBridges(cand)) { if (Audio) Audio.sfx.error(); if (hooks.toast) hooks.toast('한강을 건널 다리가 부족합니다'); return false; }
    restructure(ln, cl.st, ln.loop);
    if (Audio) Audio.sfx.connect(Math.min(9, ln.st.length));
    markConnected([sid]);
    return true;
  }
  function popEndpoint(ln, endIdx) {
    if (ln.st.length <= 2) return null;
    const arr = ln.st.slice(); const removed = endIdx === 0 ? arr.shift() : arr.pop();
    restructure(ln, arr, ln.loop);
    return removed;
  }
  function removeStationAt(ci, idx) {
    const ln = lineOfCi(ci); if (!ln || idx < 0 || idx >= ln.st.length) return;
    const removed = ln.st[idx]; const name = ST_BY_ID[removed].name;
    if (ln.st.length <= 2) { deleteLine(ci); return; }
    const arr = ln.st.slice(); arr.splice(idx, 1);
    restructure(ln, arr, ln.loop);
    if (Audio) Audio.sfx.retract();
    if (hooks.toast) hooks.toast(name + ' 역을 ' + D.LINE_COLORS[ci].name + '에서 뺐습니다');
  }
  function deleteLine(ci) {
    const ln = lineOfCi(ci); if (!ln) return;
    state.lines = state.lines.filter(function (l) { return l !== ln; });
    buildAllPaths(state); refreshConnected(state);
    if (Audio) Audio.sfx.retract();
    if (hooks.toast) hooks.toast(D.LINE_COLORS[ci].name + ' 노선을 지웠습니다');
    state._dirty = true; if (hooks.onEdit) hooks.onEdit();
  }

  // ── 직렬화 ────────────────────────────────
  function serialize() {
    if (!state || state.screen !== 'play') return null;
    const st = state;
    const out = {
      v: 1, mode: st.mode, time: st.time, delivered: st.delivered, activeColor: st.activeColor, speed: st.speed || 1, hintDone: !!st.hintDone,
      activeIds: st.activeIds.slice(), everConnected: Array.from(st.everConnected), stations: {},
      lines: st.lines.map(function (ln) {
        return { ci: ln.ci, st: ln.st.slice(), loop: !!ln.loop, trains: ln.trains.map(function (t) { return { seg: t.seg, t: t.t, dir: t.dir, load: t.load.slice(), state: t.state, dwell: t.dwell, nextSeg: t.nextSeg, nextDir: t.nextDir }; }) };
      })
    };
    st.activeIds.forEach(function (id) { const s = st.stations[id]; out.stations[id] = { p: s.passengers.slice(), sT: s.spawnT, jam: s.jam }; });
    out.unlocked = st.unlocked; out.bridgeCap = st.bridgeCap === Infinity ? 'inf' : st.bridgeCap;
    out.dayAbs = st.dayAbs; out.dayT = st.dayT; out.upgrades = Object.assign({}, st.upgrades);
    out.revealQueue = st.revealQueue || 0; out.revealTimer = st.revealTimer || 0;
    return out;
  }
  function deserialize(data) {
    if (!data || !data.mode) return null;
    const mode = data.mode === 'challenge' ? 'challenge' : 'sandbox';
    const st = newState(mode);
    st.time = data.time || 0; st.delivered = data.delivered || 0; st.activeColor = clamp(data.activeColor || 0, 0, 7); st.speed = data.speed === 2 ? 2 : 1; st.hintDone = !!data.hintDone;
    st.activeIds = (data.activeIds || []).filter(function (id) { return ST_BY_ID[id]; });
    if (st.activeIds.length < 4) st.activeIds = D.STATIONS.slice(0, D.START_COUNT).map(function (s) { return s.id; });
    st.stations = {};
    st.activeIds.forEach(function (id) { const sx = (data.stations && data.stations[id]) || {}; const s = makeStation(id); if (Array.isArray(sx.p)) s.passengers = sx.p.filter(function (p) { return p; }).slice(0, D.QUEUE_CAP); s.spawnT = sx.sT != null ? sx.sT : 2.5; s.jam = Math.min(0.9, sx.jam || 0); s.pop = 0; s.pulse = 0; st.stations[id] = s; });
    st.everConnected = new Set((data.everConnected || []).filter(function (id) { return ST_BY_ID[id]; }));
    if (mode === 'challenge') { st.dayAbs = Math.max(1, data.dayAbs || 1); st.dayT = clamp(data.dayT || 0, 0, 0.99); st.unlocked = clamp(data.unlocked || 2, 2, 8); st.bridgeCap = data.bridgeCap === 'inf' ? 2 : (data.bridgeCap || 2); st.upgrades = Object.assign({ carriage: 0, express: 0 }, data.upgrades || {}); }
    else { st.unlocked = 8; st.bridgeCap = Infinity; st.revealQueue = data.revealQueue || 0; st.revealTimer = data.revealTimer || 0; }
    st.lines = (data.lines || []).filter(function (l) { return l && Array.isArray(l.st) && l.st.length >= 2 && l.st.every(function (id) { return ST_BY_ID[id]; }) && l.ci >= 0 && l.ci < st.unlocked; }).map(function (l) {
      const trs = (l.trains && l.trains.length ? l.trains : [{ seg: 0, t: 0, dir: 1, load: [] }]).map(function (t) { const tr = makeTrain(t.seg | 0, t.t || 0, t.dir === -1 ? -1 : 1); tr.load = Array.isArray(t.load) ? t.load.slice() : []; tr.state = t.state === 'dwell' ? 'dwell' : 'run'; tr.dwell = t.dwell || 0; tr.nextSeg = t.nextSeg | 0; tr.nextDir = t.nextDir === -1 ? -1 : 1; tr.v = 20; return tr; });
      return { ci: l.ci, st: l.st.slice(), loop: !!l.loop, trains: trs };
    });
    // 같은 색 중복 방지
    const seen = new Set(); st.lines = st.lines.filter(function (l) { if (seen.has(l.ci)) return false; seen.add(l.ci); return true; });
    refreshShapes(st); refreshConnected(st); buildAllPaths(st);
    st.lines.forEach(function (ln) {
      const m = ln.loop ? ln.st.length : ln.st.length - 1;
      ln.trains.forEach(function (tr) { tr.seg = clamp(tr.seg, 0, m - 1); tr.t = clamp(tr.t, 0, 1); if (ln.loop) tr.dir = 1; tr.nextSeg = clamp(tr.nextSeg, 0, m - 1); });
    });
    return st;
  }

  // ── 카메라 · 화면 ──────────────────────────
  const cv = document.getElementById('stage');
  const ctx = cv.getContext('2d');
  let vw = window.innerWidth, vh = window.innerHeight, dpr = 1;
  const cam = { x: 540, y: 540, zoom: 0.8, tx: 540, ty: 540, tzoom: 0.8, locked: false };
  let theme = 'day';
  let state = null, attract = null;
  let drag = null;
  const pointers = new Map();
  let pinch = null;
  let titleCam = { x: 0, y: 0, zoom: 0.8, cx: 0, cy: 0 };
  const hooks = {};
  let simTime = 0;

  function computeLayout() {
    const small = vw < 700 || vh < 520;
    const bottomH = vh < 480 ? 70 : (vw < 640 ? 96 : 82);
    return { small: small, top: 54, bottom: bottomH, left: 14, right: 14 };
  }
  function usableRect() {
    const L = computeLayout();
    return { l: L.left, r: vw - L.right, t: L.top, b: vh - L.bottom, w: vw - L.left - L.right, h: vh - L.top - L.bottom };
  }
  function resize() {
    vw = window.innerWidth; vh = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr);
    cv.style.width = vw + 'px'; cv.style.height = vh + 'px';
    if (attract) { setupTitleCam(); }
    if (state && state.screen === 'play' && !cam.locked) autoFit(state, true);
  }
  function worldToScreen(x, y) { return { x: (x - cam.x) * cam.zoom + vw / 2, y: (y - cam.y) * cam.zoom + vh / 2 }; }
  function screenToWorld(sx, sy) { return { x: (sx - vw / 2) / cam.zoom + cam.x, y: (sy - vh / 2) / cam.zoom + cam.y }; }
  function autoFit(st, instant, far) {
    if (!st) return;
    const use = usableRect(); const pad = 92;
    let minx = 1e9, miny = 1e9, maxx = -1e9, maxy = -1e9;
    st.activeIds.forEach(function (id) { const m = ST_BY_ID[id]; minx = Math.min(minx, m.x); maxx = Math.max(maxx, m.x); miny = Math.min(miny, m.y); maxy = Math.max(maxy, m.y); });
    const bw = (maxx - minx) + pad * 2, bh = (maxy - miny) + pad * 2;
    const bcx = (minx + maxx) / 2, bcy = (miny + maxy) / 2;
    const fitZoom = Math.min(use.w / bw, use.h / bh);
    const small = vw < 700 || vh < 520;
    const mz = minZoomNow();
    const minAuto = far ? mz : Math.max(mz, small ? 0.60 : 0.40), maxAuto = far ? 1.2 : (small ? 1.04 : 1.2);
    const z = clamp(Math.max(fitZoom, minAuto), mz, maxAuto);
    const ucx = (use.l + use.r) / 2, ucy = (use.t + use.b) / 2;
    cam.tzoom = z;
    cam.tx = bcx - (ucx - vw / 2) / z;
    cam.ty = bcy - (ucy - vh / 2) / z;
    if (instant) { cam.zoom = cam.tzoom; cam.x = cam.tx; cam.y = cam.ty; }
  }
  function setupTitleCam() {
    // 서울 전역이 보이는 시점 (세로 폰은 도심 중심으로 조금 당김)
    const cx = (71 + 1072) / 2, cy = (125 + 957) / 2;
    const bw = 1001 + 70, bh = 832 + 70;
    const portrait = vh > vw * 1.15;
    let z = Math.min(vw / bw, vh / bh);
    if (portrait) { z = Math.max(z, 0.56); titleCam.cx = cx + 8; titleCam.cy = cy + 98; }
    else { z = clamp(z, 0.42, 1.02); titleCam.cx = cx; titleCam.cy = cy; }
    // 화면이 지도 바탕 밖으로 나가지 않게 (낮은 가로 화면)
    const wb = D.WORLD;
    z = Math.max(z, vw / (wb.w - 30), vh / (wb.h - 30));
    titleCam.x = titleCam.cx; titleCam.y = titleCam.cy; titleCam.zoom = z;
  }
  function stepCamera(dt, t) {
    let k = 1 - Math.exp(-dt * 6.5);
    if (!state || state.screen !== 'play') {
      const driftX = titleCam.cx + Math.sin(t * 0.07) * 7;
      const driftY = titleCam.cy + Math.cos(t * 0.055) * 5;
      const driftZ = titleCam.zoom * (1 + 0.022 * Math.sin(t * 0.045));
      cam.x += (driftX - cam.x) * Math.min(1, dt * 2.2);
      cam.y += (driftY - cam.y) * Math.min(1, dt * 2.2);
      cam.zoom += (driftZ - cam.zoom) * Math.min(1, dt * 2.2);
      return;
    }
    cam.x += (cam.tx - cam.x) * k; cam.y += (cam.ty - cam.y) * k; cam.zoom += (cam.tzoom - cam.zoom) * k;
  }
  function minZoomNow() { const wb = D.WORLD; return Math.max(0.28, vw / wb.w, vh / wb.h); }
  function zoomAt(sx, sy, factor, lock) {
    const before = screenToWorld(sx, sy);
    const nz = clamp(cam.zoom * factor, minZoomNow(), 2.6);
    cam.zoom = cam.tzoom = nz;
    const after = screenToWorld(sx, sy);
    cam.x += before.x - after.x; cam.y += before.y - after.y;
    cam.tx = cam.x; cam.ty = cam.y;
    if (lock !== false) cam.locked = true;
  }

  // ── 입력 ──────────────────────────────────
  function toCanvasXY(e) { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  function hitStation(wx, wy) {
    const hitR = Math.max(R + 7, TOUCH_MIN / cam.zoom);
    let best = null, bd = hitR;
    const ids = state.activeIds;
    for (let i = 0; i < ids.length; i++) {
      const m = ST_BY_ID[ids[i]]; const d = Math.hypot(m.x - wx, m.y - wy);
      if (d < bd) { bd = d; best = ids[i]; }
    }
    return best;
  }
  function canInteract() { return state && state.screen === 'play' && !state.paused && !state.over && !state.upgradesPending; }

  function onDown(e) {
    if (e.button != null && e.button !== 0) return;
    if (Audio) Audio.unlock();
    const p = toCanvasXY(e);
    pointers.set(e.pointerId, p);
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    if (!canInteract()) return;
    if (pointers.size === 2) {
      // 핀치 시작
      drag = null;
      const pts = Array.from(pointers.values());
      pinch = { d0: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1, z0: cam.zoom, cx: (pts[0].x + pts[1].x) / 2, cy: (pts[0].y + pts[1].y) / 2, w: screenToWorld((pts[0].x + pts[1].x) / 2, (pts[0].y + pts[1].y) / 2) };
      return;
    }
    if (pointers.size > 2) return;
    if (hooks.closeSlips) hooks.closeSlips();
    const w = screenToWorld(p.x, p.y);
    const sid = hitStation(w.x, w.y);
    if (sid) {
      state.hintDone = true;
      let ln = null;
      const act = lineOfCi(state.activeColor);
      if (act && act.st.indexOf(sid) >= 0) ln = act;
      if (!ln) ln = state.lines.find(function (l) { return l.st.indexOf(sid) >= 0; }) || null;
      let type = 'new', anchorIdx = -1;
      if (ln) {
        setActive(ln.ci, true);
        const n = ln.st.length;
        const atStart = ln.st[0] === sid, atEnd = ln.st[n - 1] === sid;
        if (!ln.loop && (atStart || atEnd)) { type = 'edit'; anchorIdx = atStart ? 0 : n - 1; }
        else { type = 'insert'; anchorIdx = ln.st.indexOf(sid); }
      } else {
        const used = state.lines.some(function (l) { return l.ci === state.activeColor; });
        const free = used ? pickFreeColor() : state.activeColor;
        if (free == null) {
          if (Audio) Audio.sfx.error();
          if (hooks.toast) hooks.toast('노선을 모두 썼어요 · 끝점을 끌어 늘리거나 주간 보상으로 새 노선을 얻으세요');
          if (hooks.flashPalette) hooks.flashPalette();
          return;
        }
        setActive(free, true); type = 'new';
      }
      drag = { type: type, ptrId: e.pointerId, ci: state.activeColor, anchorIdx: anchorIdx, from: sid, cur: { x: w.x, y: w.y }, startX: p.x, startY: p.y, hover: null, hoverValid: false, moved: 0 };
      if (hooks.onFirstDrag) hooks.onFirstDrag();
      return;
    }
    drag = { type: 'pan', ptrId: e.pointerId, startX: p.x, startY: p.y, camX: cam.x, camY: cam.y, moved: 0 };
  }
  function insertPosFor(ln, ai, sid) {
    const n = ln.st.length; const A = ST_BY_ID[ln.st[ai]], H = ST_BY_ID[sid];
    const px = ln.loop ? ln.st[(ai - 1 + n) % n] : (ai > 0 ? ln.st[ai - 1] : null);
    const nx = ln.loop ? ln.st[(ai + 1) % n] : (ai < n - 1 ? ln.st[ai + 1] : null);
    const angTo = function (id) { const m = ST_BY_ID[id]; return Math.atan2(m.y - A.y, m.x - A.x); };
    const angDiff = function (a, b) { let x = Math.abs(a - b) % (Math.PI * 2); return x > Math.PI ? Math.PI * 2 - x : x; };
    const ah = Math.atan2(H.y - A.y, H.x - A.x);
    const dp = px ? angDiff(ah, angTo(px)) : 99, dn = nx ? angDiff(ah, angTo(nx)) : 99;
    if (dp < dn) return ai;
    return (ai === n - 1 && !ln.loop) ? n : ai + 1;
  }
  function bridgeOkFor(drg, best, ln) {
    if (state.bridgeCap === Infinity) return true;
    if (!drg || !best) return true;
    const cand = snapLines();
    if (drg.type === 'new') cand.push({ ci: drg.ci, st: [drg.from, best], loop: false });
    else {
      const cl = cand.find(function (x) { return ln && x.ci === ln.ci; }); if (!cl) return true;
      if (drg.type === 'edit') { if (cl.st.indexOf(best) >= 0) cl.loop = true; else if (drg.anchorIdx === 0) cl.st.unshift(best); else cl.st.push(best); }
      else if (drg.type === 'insert') { const pos = insertPosFor(ln, drg.anchorIdx, best); cl.st.splice(clamp(pos, 0, cl.st.length), 0, best); }
    }
    return checkBridges(cand);
  }
  function updateHover() {
    if (!drag || (drag.type !== 'new' && drag.type !== 'edit' && drag.type !== 'insert')) return;
    const snapR = Math.max(24, 34 / cam.zoom);
    let best = null, bd = snapR;
    for (const id of state.activeIds) { const m = ST_BY_ID[id]; const d = Math.hypot(m.x - drag.cur.x, m.y - drag.cur.y); if (d < bd) { bd = d; best = id; } }
    const ln = drag.ci != null ? lineOfCi(drag.ci) : null;
    // 뒤로 당겨 줄이기
    if (drag.type === 'edit' && ln && !ln.loop && ln.st.length > 2 && best) {
      const n = ln.st.length; const nbIdx = drag.anchorIdx === n - 1 ? n - 2 : 1; const nbId = ln.st[nbIdx];
      if (best === nbId) {
        const removed = popEndpoint(ln, drag.anchorIdx);
        if (removed) {
          drag.anchorIdx = nbIdx === n - 2 ? ln.st.length - 1 : 0;
          drag.from = ln.st[drag.anchorIdx];
          drag.hover = null; drag.hoverValid = false;
          if (Audio) Audio.sfx.retract();
          return;
        }
      }
    }
    let valid = !!best && best !== drag.from;
    if (valid && ln) {
      if (drag.type === 'edit') {
        if (ln.st.indexOf(best) >= 0) {
          const other = drag.anchorIdx === 0 ? ln.st[ln.st.length - 1] : ln.st[0];
          valid = !ln.loop && ln.st.length >= 3 && best === other;
        }
      } else if (drag.type === 'insert') {
        valid = ln.st.indexOf(best) < 0;
      }
    }
    if (valid && !bridgeOkFor(drag, best, ln)) { valid = false; drag.bridgeBlocked = true; } else drag.bridgeBlocked = false;
    if (drag.hover !== best) {
      drag.hover = best; drag.hoverValid = valid;
      if (best) { if (Audio) Audio.sfx.snap(); try { if (navigator.vibrate) navigator.vibrate(8); } catch (err) {} }
    } else drag.hoverValid = valid;
  }
  function onMove(e) {
    const p = toCanvasXY(e);
    if (!pointers.has(e.pointerId)) {
      // 호버만 갱신 (마우스) — 비활성
      return;
    }
    pointers.set(e.pointerId, p);
    if (pinch && pointers.size >= 2) {
      const pts = Array.from(pointers.values());
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
      const z = clamp(pinch.z0 * (d / pinch.d0), minZoomNow(), 2.6);
      const mx = (pts[0].x + pts[1].x) / 2, my = (pts[0].y + pts[1].y) / 2;
      cam.zoom = cam.tzoom = z;
      cam.x = cam.tx = pinch.w.x - (mx - vw / 2) / z; cam.y = cam.ty = pinch.w.y - (my - vh / 2) / z;
      cam.locked = true;
      return;
    }
    if (!drag || drag.ptrId !== e.pointerId) return;
    drag.moved = Math.max(drag.moved, Math.hypot(p.x - drag.startX, p.y - drag.startY));
    if (drag.type === 'pan') {
      if (drag.moved < 4) return;
      cam.x = cam.tx = drag.camX - (p.x - drag.startX) / cam.zoom;
      cam.y = cam.ty = drag.camY - (p.y - drag.startY) / cam.zoom;
      cam.locked = true; return;
    }
    if (drag.moved < 5) return;
    drag.cur = screenToWorld(p.x, p.y);
    updateHover();
  }
  function applyDrop(d) {
    const ln = lineOfCi(d.ci);
    if (d.bridgeBlocked && d.hover) { if (Audio) Audio.sfx.error(); if (hooks.toast) hooks.toast('한강을 건널 다리가 부족합니다'); return; }
    if (d.type === 'new') {
      if (d.hover && d.hoverValid) createLine(d.ci, d.from, d.hover);
      return;
    }
    if (!ln) return;
    if (d.type === 'edit') {
      if (!d.hover || !d.hoverValid) return;
      if (ln.st.indexOf(d.hover) >= 0) closeLoop(ln);
      else extendLine(ln, d.anchorIdx, d.hover);
      return;
    }
    if (d.type === 'insert') {
      if (!(d.hover && d.hoverValid) || ln.st.indexOf(d.hover) >= 0) return;
      insertStation(ln, insertPosFor(ln, d.anchorIdx, d.hover), d.hover);
    }
  }
  function onUp(e) {
    const p = pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if (pinch) { if (pointers.size < 2) pinch = null; return; }
    if (!drag || drag.ptrId !== e.pointerId) return;
    const d = drag; drag = null;
    if (state && state._fitWanted) { state._fitWanted = false; if (!cam.locked && canInteract()) autoFit(state, false); }
    if (d.type === 'pan') { return; }
    if (!canInteract()) return;
    if (d.moved < 6) {
      // 탭: 노선 위 역이면 작은 메뉴
      const other = state.lines.find(function (l) { return l.st.indexOf(d.from) >= 0; });
      if (other) { setActive(other.ci, true); if (hooks.openStationSlip) hooks.openStationSlip(d.from, other.ci); }
      return;
    }
    applyDrop(d);
  }
  function onCancel(e) { pointers.delete(e.pointerId); if (pinch && pointers.size < 2) pinch = null; if (drag && drag.ptrId === e.pointerId) drag = null; if (state && state._fitWanted && !drag) { state._fitWanted = false; if (!cam.locked && canInteract()) autoFit(state, false); } }
  function onWheel(e) {
    if (!canInteract()) return;
    e.preventDefault();
    const p = toCanvasXY(e);
    const f = Math.exp(-e.deltaY * (e.ctrlKey ? 0.012 : 0.0016));
    zoomAt(p.x, p.y, f, true);
  }

  // ── 그리기 ────────────────────────────────
  function lineCol(ci) { return theme === 'night' ? NIGHT_LINE[ci] : D.LINE_COLORS[ci].color; }

  function drawPassengerShape(c, shape, x, y, r, fill) {
    shapePath(c, shape, x, y, r); c.fillStyle = fill; c.fill();
  }

  function drawLineLayer(st, th) {
    const c = ctx;
    // 1) 종이색 테두리(겹친 선 정리)
    st.lines.forEach(function (ln) {
      if (!ln._p2d) return;
      const active = st.screen === 'play' && ln.ci === st.activeColor;
      c.strokeStyle = th.halo; c.lineWidth = (active ? COL_W + 1.6 : COL_W) + 5.2; c.lineJoin = 'round'; c.lineCap = 'round';
      c.globalAlpha = 0.96; c.stroke(ln._p2d); c.globalAlpha = 1;
    });
    // 2) 색
    st.lines.forEach(function (ln) {
      if (!ln._p2d) return;
      const active = st.screen === 'play' && ln.ci === st.activeColor;
      c.strokeStyle = lineCol(ln.ci); c.lineWidth = active ? COL_W + 1.5 : COL_W; c.lineJoin = 'round'; c.lineCap = 'round';
      c.stroke(ln._p2d);
    });
  }
  function drawBridges(st, th) {
    const c = ctx; const done = new Set();
    st.lines.forEach(function (ln) {
      const n = ln.st.length; if (n < 2) return;
      const m = ln.loop ? n : n - 1;
      for (let k = 0; k < m; k++) {
        const a = ln.st[k], b = ln.st[(k + 1) % n];
        const rs = pairRuns(a, b);
        if (!rs.length) continue;
        const A = a < b ? ST_BY_ID[a] : ST_BY_ID[b], B = a < b ? ST_BY_ID[b] : ST_BY_ID[a];
        // 터널 점선 (색 위에 종이색 짧은 선)
        const flip = a < b ? false : true;
        rs.forEach(function (r0, ri) {
          let t0 = flip ? 1 - r0.t1 : r0.t0, t1 = flip ? 1 - r0.t0 : r0.t1;
          const ax = ST_BY_ID[a].x, ay = ST_BY_ID[a].y, bx = ST_BY_ID[b].x, by = ST_BY_ID[b].y;
          const p0x = lerp(ax, bx, t0 + 0.02), p0y = lerp(ay, by, t0 + 0.02), p1x = lerp(ax, bx, t1 - 0.02), p1y = lerp(ay, by, t1 - 0.02);
          c.save();
          const ln2 = Math.hypot(p1x - p0x, p1y - p0y) || 1; const nx = -(p1y - p0y) / ln2, ny = (p1x - p0x) / ln2;
          const off = (pairKey(a, b) && (ln._off && ln._off[pairKey(a, b)]) || 0);
          c.beginPath(); c.moveTo(p0x + nx * off, p0y + ny * off); c.lineTo(p1x + nx * off, p1y + ny * off);
          c.setLineDash([5.2, 6.2]); c.lineCap = 'butt'; c.lineWidth = 2.2; c.strokeStyle = th.tunnel; c.globalAlpha = 0.95; c.stroke();
          c.restore();
          const key = pairKey(a, b) + '#' + ri;
          if (done.has(key)) return; done.add(key);
          const mx = lerp(A.x, B.x, (r0.t0 + r0.t1) / 2), my = lerp(A.y, B.y, (r0.t0 + r0.t1) / 2);
          // 다리 아이콘: 작은 종이 원 + 아치
          c.beginPath(); c.arc(mx, my, 7.4, 0, Math.PI * 2); c.fillStyle = th.halo; c.fill();
          c.beginPath(); c.arc(mx, my, 7.4, 0, Math.PI * 2); c.strokeStyle = th.stationStroke; c.lineWidth = 1.3; c.stroke();
          c.beginPath(); c.moveTo(mx - 4.2, my + 2.2); c.lineTo(mx + 4.2, my + 2.2);
          c.moveTo(mx - 4.2, my + 2.2); c.lineTo(mx - 4.2, my + 0.4); c.moveTo(mx + 4.2, my + 2.2); c.lineTo(mx + 4.2, my + 0.4);
          c.moveTo(mx - 4.2, my + 1.4); c.quadraticCurveTo(mx, my - 4.4, mx + 4.2, my + 1.4);
          c.strokeStyle = th.stationStroke; c.lineWidth = 1.45; c.lineCap = 'round'; c.stroke();
        });
      }
    });
  }
  function drawStationShape(st, th, meta, s, x, y, scale) {
    const c = ctx; const rr = R * (scale || 1);
    shapePath(c, meta.shape, x, y, rr);
    c.fillStyle = th.stationFill; c.fill();
    c.lineJoin = 'round'; c.lineWidth = 2.9; c.strokeStyle = th.stationStroke; c.stroke();
  }
  function drawStations(st, th) {
    const c = ctx; const play = st.screen === 'play';
    // 장래 역(고스트) — 샌드박스에서만 다음 역 예고
    if (play && st.mode === 'sandbox' && st.activeIds.length < D.STATIONS.length) {
      const meta = D.STATIONS[st.activeIds.length];
      const pulse = 0.5 + 0.5 * Math.sin(simTime * 2.2);
      c.save(); c.globalAlpha = 0.34 + pulse * 0.18;
      shapePath(c, meta.shape, meta.x, meta.y, R);
      c.setLineDash([4.5, 4.5]); c.lineWidth = 2.0; c.strokeStyle = th.ghost; c.stroke(); c.setLineDash([]);
      c.restore();
    }
    st.activeIds.forEach(function (id) {
      const s = st.stations[id]; const meta = ST_BY_ID[id];
      const connected = st._conn.has(id);
      const scale = 1 + (s.pop > 0 ? 0.45 * s.pop : 0);
      // 붐빔 링
      if (s.jam > 0.001) {
        c.beginPath(); c.arc(meta.x, meta.y, R + 6.5, 0, Math.PI * 2); c.strokeStyle = th.crimson; c.globalAlpha = 0.2; c.lineWidth = 3.0; c.stroke(); c.globalAlpha = 1;
        c.beginPath(); c.arc(meta.x, meta.y, R + 6.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(s.jam, 0, 1)); c.strokeStyle = th.crimson; c.lineWidth = 3.0; c.lineCap = 'butt'; c.stroke();
      }
      // 도착 잔물결
      if (s.pulse > 0) {
        c.beginPath(); c.arc(meta.x, meta.y, R + 4 + (1 - s.pulse) * 18, 0, Math.PI * 2);
        c.strokeStyle = th.inkSoft; c.globalAlpha = s.pulse * 0.5; c.lineWidth = 2.0; c.stroke(); c.globalAlpha = 1;
      }
      // 등장 링
      if (s.pop > 0) {
        c.beginPath(); c.arc(meta.x, meta.y, R + 6 + (1 - s.pop) * 26, 0, Math.PI * 2);
        c.strokeStyle = th.ink; c.globalAlpha = s.pop * 0.45; c.lineWidth = 1.8; c.stroke(); c.globalAlpha = 1;
      }
      drawStationShape(st, th, meta, s, meta.x, meta.y, scale);
      // 아직 노선이 없는 역은 살짝 옅게
      if (play && !connected) { shapePath(c, meta.shape, meta.x, meta.y, R * scale); c.fillStyle = th.paper; c.globalAlpha = 0.5; c.fill(); c.globalAlpha = 1; }
      // 드래그 위치 표시 링
      if (play && drag && drag.hover === id && drag.type !== 'pan') {
        const ok = drag.hoverValid;
        c.beginPath(); c.arc(meta.x, meta.y, R + 8.5, 0, Math.PI * 2);
        c.strokeStyle = ok ? lineCol(drag.ci) : th.crimson; c.lineWidth = 3.0; c.stroke();
        if (!ok) { c.beginPath(); c.moveTo(meta.x - 7, meta.y - 7); c.lineTo(meta.x + 7, meta.y + 7); c.strokeStyle = th.crimson; c.lineWidth = 2.4; c.stroke(); }
      }
      // 손님 줄
      const q = s.passengers; if (q.length) {
        const jammed = s.passengers.length > D.OVER_CAP && st.mode === 'challenge';
        const col = jammed ? th.crimson : th.passenger;
        const x0 = meta.x + R + 6.5, y0 = meta.y - 5.2;
        for (let i = 0; i < q.length; i++) {
          const colI = i % 3, rowI = Math.floor(i / 3);
          drawPassengerShape(c, q[i], x0 + colI * 8.4, y0 + rowI * 8.4, 3.5, col);
        }
      }
    });
  }
  function drawTrains(st, th) {
    const c = ctx; const cap = trainCap(st);
    st.lines.forEach(function (ln) {
      if (!ln.path || ln.st.length < 2) return;
      for (let i = 0; i < ln.trains.length; i++) {
        const tr = ln.trains[i]; const pos = trainWorldPos(ln, tr); if (!pos) continue;
        const cols = 4, rows = Math.ceil(cap / cols);
        const w = 31, h = rows * 5.3 + 5.6;
        c.save(); c.translate(pos.x, pos.y);
        let ang = pos.ang; if (tr.dir < 0) ang += Math.PI;
        c.rotate(ang);
        roundRectPath(c, -w / 2, -h / 2, w, h, 4.6);
        c.strokeStyle = th.halo; c.lineWidth = 4.4; c.stroke();
        c.fillStyle = lineCol(ln.ci); c.fill();
        // 안쪽 승객 점
        for (let j = 0; j < Math.min(tr.load.length, cap); j++) {
          const cc = j % cols, rr = Math.floor(j / cols);
          const px = -w / 2 + 4.6 + cc * ((w - 9.2) / (cols - 1)) - 0.2;
          const py = -h / 2 + 4.4 + rr * 5.3;
          shapePath(c, tr.load[j], px, py, 2.15); c.fillStyle = 'rgba(255,255,255,.95)'; c.fill();
        }
        // 앞머리 표시
        c.beginPath(); c.moveTo(w / 2 - 3.2, -h * 0.2); c.lineTo(w / 2 - 3.2, h * 0.2); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1.2; c.stroke();
        c.restore();
        // 탑승 잔물결
        if (tr.ripple > 0) {
          c.beginPath(); c.arc(pos.x, pos.y, 10 + (1 - tr.ripple) * 18, 0, Math.PI * 2);
          c.strokeStyle = lineCol(ln.ci); c.globalAlpha = tr.ripple * 0.6; c.lineWidth = 2.2; c.stroke(); c.globalAlpha = 1;
        }
      }
    });
  }
  function drawDragPreview(st, th) {
    if (!drag || drag.type === 'pan' || !drag.cur) return;
    const c = ctx;
    const ln = drag.ci != null ? lineOfCi(drag.ci) : null;
    const fromMeta = ST_BY_ID[drag.from];
    let col = lineCol(drag.ci);
    let tx, ty, snapped = false;
    if (drag.hover && (drag.type === 'new' || drag.hoverValid)) { const hm = ST_BY_ID[drag.hover]; tx = hm.x; ty = hm.y; snapped = true; }
    else if (drag.hover && !drag.hoverValid) { const hm = ST_BY_ID[drag.hover]; tx = hm.x; ty = hm.y; snapped = true; }
    else { tx = drag.cur.x; ty = drag.cur.y; }
    const invalid = drag.hover && !drag.hoverValid && drag.type !== 'edit' ? true : (drag.hover && !drag.hoverValid);
    c.save();
    c.lineCap = 'round'; c.lineJoin = 'round';
    if (drag.type === 'edit' || drag.type === 'insert') {
      const lnP = ln.path;
      // 앵커 역에서만 미리보기
      if (invalid) { c.setLineDash([7, 6]); col = th.crimson; }
      c.beginPath(); c.moveTo(fromMeta.x, fromMeta.y); c.lineTo(tx, ty);
      c.strokeStyle = th.halo; c.lineWidth = COL_W + 5.2; c.globalAlpha = 0.92; c.stroke();
      c.strokeStyle = col; c.lineWidth = COL_W; c.globalAlpha = drag.hover && !drag.hoverValid ? 0.9 : 0.82; c.stroke();
    } else {
      if (invalid) { c.setLineDash([7, 6]); col = th.crimson; }
      c.beginPath(); c.moveTo(fromMeta.x, fromMeta.y); c.lineTo(tx, ty);
      c.strokeStyle = th.halo; c.lineWidth = COL_W + 5.2; c.globalAlpha = 0.92; c.stroke();
      c.strokeStyle = col; c.lineWidth = COL_W; c.globalAlpha = drag.hover && !drag.hoverValid ? 0.9 : 0.82; c.stroke();
    }
    c.setLineDash([]); c.globalAlpha = 1;
    // 끝점 손잡이
    c.beginPath(); c.arc(tx, ty, snapped ? 0 : 5.2, 0, Math.PI * 2); c.fillStyle = col; c.fill();
    c.beginPath(); c.arc(fromMeta.x, fromMeta.y, R + 7.5, 0, Math.PI * 2); c.strokeStyle = col; c.lineWidth = 2.6; c.stroke();
    c.restore();
  }
  function drawActiveHandles(st, th) {
    const c = ctx; if (st.screen !== 'play') return;
    const ln = lineOfCi(st.activeColor); if (!ln || ln.st.length < 2 || ln.loop) return;
    const isDragging = drag && drag.type !== 'pan' && drag.ci === ln.ci;
    [0, ln.st.length - 1].forEach(function (idx) {
      const m = ST_BY_ID[ln.st[idx]];
      if (isDragging && idx === drag.anchorIdx) return;
      c.beginPath(); c.arc(m.x, m.y, R + 6.5, 0, Math.PI * 2); c.strokeStyle = lineCol(ln.ci); c.lineWidth = 2.4; c.stroke();
      c.beginPath(); c.arc(m.x, m.y, R + 6.5, 0, Math.PI * 2); c.strokeStyle = th.halo; c.lineWidth = 0.9; c.globalAlpha = 0.0; c.stroke(); c.globalAlpha = 1;
    });
  }
  function drawHint(st, th) {
    if (st.screen !== 'play' || st.hintDone || st.lines.length > 0 || drag) return;
    if (st.mode === 'attract') return;
    const a = ST_BY_ID[st.activeIds[0]], b = ST_BY_ID[st.activeIds[1]];
    const c = ctx;
    const period = 1.9; const t = (simTime % period) / 1.25;
    const ease = function (x) { return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; };
    c.save();
    // 흐릿한 안내선
    c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.strokeStyle = lineCol(0); c.globalAlpha = 0.26; c.lineWidth = 5.2; c.lineCap = 'round'; c.stroke();
    const p = clamp(t, 0, 1);
    const x = lerp(a.x, b.x, ease(p)), y = lerp(a.y, b.y, ease(p));
    // 끌고 오는 손가락 점
    if (t < 1.05) {
      c.beginPath(); c.arc(x, y, 8.2, 0, Math.PI * 2); c.fillStyle = th.paperHi; c.fill(); c.strokeStyle = lineCol(0); c.lineWidth = 3.2; c.stroke();
      c.beginPath(); c.arc(x, y, 3.2, 0, Math.PI * 2); c.fillStyle = lineCol(0); c.fill();
    }
    // 출발역 파동
    const rp = (simTime % 1.6) / 1.6;
    c.beginPath(); c.arc(a.x, a.y, R + 5 + rp * 20, 0, Math.PI * 2); c.strokeStyle = lineCol(0); c.globalAlpha = (1 - rp) * 0.55; c.lineWidth = 2.4; c.stroke();
    // 도착역 파동
    if (t > 0.7) { const q = clamp((t - 0.7) / 0.7, 0, 1); c.beginPath(); c.arc(b.x, b.y, R + 5 + q * 16, 0, Math.PI * 2); c.strokeStyle = lineCol(0); c.globalAlpha = (1 - q) * 0.55; c.lineWidth = 2.4; c.stroke(); }
    c.restore();
  }
  function drawLabels(st, th) {
    if (st.screen !== 'play') return; // 표제 화면은 역 이름 없이 지도만 (깔끔한 표제)
    const title = false;
    const z = cam.zoom;
    let fs = z < 0.62 ? 11 : z < 0.92 ? 12 : 13;
    if (title) fs = 10.5;
    const c = ctx; c.save();
    c.font = '600 ' + fs + 'px Pretendard, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
    c.textBaseline = 'middle';
    const L = computeLayout();
    const hudTop = st.screen === 'play' ? L.top : 0, hudBot = st.screen === 'play' ? vh - L.bottom + 6 : vh - 10;
    const placed = [];
    const items = [];
    st.activeIds.forEach(function (id) {
      const m = ST_BY_ID[id]; const sp = worldToScreen(m.x, m.y);
      const rs = Math.max(R * z, 6.5);
      if (sp.x < -40 || sp.x > vw + 40 || sp.y < -30 || sp.y > vh + 30) return;
      const connected = st._conn.has(id);
      const hub = m.shape === 'circle' ? 1 : 0;
      items.push({ id: id, m: m, sp: sp, rs: rs, connected: connected, hub: hub, pri: (drag && drag.hover === id) ? 0 : (st.screen === 'play' && id === (st.lines.find(function (l) { return l.ci === st.activeColor; }) || { st: [] }).st[0] ? 1 : connected ? 2 : 3) });
    });
    items.sort(function (a, b) { return a.pri - b.pri || a.hub - b.hub || a.m.order - b.m.order; });
    // 역 원들이 차지하는 영역
    const circles = items.map(function (it) { return { x: it.sp.x, y: it.sp.y, r: it.rs, id: it.id }; });
    const rects = [];
    function hit(r) {
      for (let i = 0; i < rects.length; i++) { const q = rects[i]; if (r.x < q.x + q.w + 1.5 && r.x + r.w + 1.5 > q.x && r.y < q.y + q.h + 1.5 && r.y + r.h + 1.5 > q.y) return true; }
      for (let i = 0; i < circles.length; i++) {
        const q = circles[i]; if (q.id === r.id) continue;
        const cw = q.r + 1.5;
        if (r.x < q.x + cw && r.x + r.w > q.x - cw && r.y < q.y + cw && r.y + r.h > q.y - cw) return true;
      }
      return false;
    }
    for (let k = 0; k < items.length; k++) {
      const it = items[k]; const name = it.m.name; const tw = c.measureText(name).width; const th2 = fs + 3;
      const rs = it.rs;
      const cands = [
        { x: it.sp.x - tw / 2, y: it.sp.y + rs + 3.5, al: 'center' },
        { x: it.sp.x - tw / 2, y: it.sp.y - rs - th2 - 2.5, al: 'center' },
        { x: it.sp.x + rs + 5, y: it.sp.y - th2 / 2, al: 'left' },
        { x: it.sp.x - rs - 5 - tw, y: it.sp.y - th2 / 2, al: 'right' },
        { x: it.sp.x + rs * 0.68 + 2, y: it.sp.y + rs * 0.68 + 1, al: 'left' },
        { x: it.sp.x - rs * 0.68 - 2 - tw, y: it.sp.y + rs * 0.68 + 1, al: 'right' },
        { x: it.sp.x + rs * 0.68 + 2, y: it.sp.y - rs * 0.68 - th2 - 1, al: 'left' },
        { x: it.sp.x - rs * 0.68 - 2 - tw, y: it.sp.y - rs * 0.68 - th2 - 1, al: 'right' },
        { x: it.sp.x + rs + 5, y: it.sp.y - th2 / 2 - fs - 3, al: 'left' },
        { x: it.sp.x + rs + 5, y: it.sp.y + fs * 0.6, al: 'left' },
        { x: it.sp.x - rs - 5 - tw, y: it.sp.y - th2 / 2 - fs - 3, al: 'right' },
        { x: it.sp.x - rs - 5 - tw, y: it.sp.y + fs * 0.6, al: 'right' },
        { x: it.sp.x - tw / 2, y: it.sp.y + rs + th2 + 4, al: 'center' },
        { x: it.sp.x - tw / 2, y: it.sp.y - rs - th2 * 2 - 4, al: 'center' }
      ];
      let chosen = null;
      for (let ci = 0; ci < cands.length; ci++) {
        const cd = cands[ci]; const r = { x: cd.x - 1, y: cd.y - 1, w: tw + 2, h: th2 + 2, id: it.id };
        if (r.x < 4 || r.x + r.w > vw - 4) continue;
        if (r.y < hudTop + 2 || r.y + r.h > hudBot) continue;
        if (hit(r)) continue;
        chosen = { cd: cd, r: r }; break;
      }
      if (!chosen) continue;
      rects.push(chosen.r);
      const tx = chosen.cd.al === 'center' ? it.sp.x : chosen.cd.al === 'left' ? chosen.cd.x : chosen.cd.x + tw;
      const ty = chosen.cd.y + th2 / 2;
      c.textAlign = chosen.cd.al === 'center' ? 'center' : chosen.cd.al === 'left' ? 'left' : 'right';
      c.lineJoin = 'round'; c.lineWidth = 3.4; c.strokeStyle = th.labelHalo; c.globalAlpha = title ? 0.8 : 1;
      c.strokeText(name, tx, ty);
      c.fillStyle = th.label; c.globalAlpha = title ? 0.62 : (st.screen === 'play' && !it.connected ? 0.86 : 1);
      c.fillText(name, tx, ty);
      c.globalAlpha = 1;
    }
    // 화면 밖의 새 역 표시 (챌린지)
    if (st.screen === 'play') {
      st.activeIds.forEach(function (id) { if (st._conn.has(id)) return; const m = ST_BY_ID[id]; const sp = worldToScreen(m.x, m.y); if (sp.x >= 16 && sp.x <= vw - 16 && sp.y >= 60 && sp.y <= vh - L.bottom - 10) return; drawOffscreenMarker(m, sp, th, fs); });
    }
    c.restore();
  }
  function drawOffscreenMarker(m, sp, th, fs) {
    const c = ctx; const cx = vw / 2, cy = vh / 2; const dx = sp.x - cx, dy = sp.y - cy;
    const ang = Math.atan2(dy, dx); const mx = clamp(cx + Math.cos(ang) * (vw / 2 - 22), 20, vw - 20); const my = clamp(cy + Math.sin(ang) * (vh / 2 - 26), 66, vh - computeLayout().bottom - 16);
    c.save(); c.translate(mx, my); c.rotate(ang);
    c.beginPath(); c.moveTo(8, 0); c.lineTo(-5, -6.5); c.lineTo(-5, 6.5); c.closePath(); c.fillStyle = th.ink; c.globalAlpha = 0.75; c.fill(); c.restore();
    c.save(); c.font = '600 ' + fs + 'px Pretendard, sans-serif'; c.textBaseline = 'middle'; c.textAlign = 'center';
    const ty = my + (dy > 0 ? -14 : 14); c.lineJoin = 'round'; c.lineWidth = 3.4; c.strokeStyle = th.labelHalo; c.strokeText(m.name, mx, ty); c.fillStyle = th.label; c.fillText(m.name, mx, ty); c.restore();
  }

  function render(t, dt) {
    const st = (state && state.screen === 'play') ? state : attract;
    if (!st) return;
    const th = THEMES[theme];
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, vw, vh);
    ctx.fillStyle = th.paper; ctx.fillRect(0, 0, vw, vh);
    ctx.save();
    ctx.translate(vw / 2, vh / 2); ctx.scale(cam.zoom, cam.zoom); ctx.translate(-cam.x, -cam.y);
    const tiles = bakeBase(theme);
    ctx.imageSmoothingEnabled = true;
    for (let ti = 0; ti < tiles.length; ti++) { const t = tiles[ti]; ctx.drawImage(t.cv, t.x, t.y, t.w, t.h); }
    drawLineLayer(st, th);
    drawBridges(st, th);
    drawActiveHandles(st, th);
    drawStations(st, th);
    drawTrains(st, th);
    drawDragPreview(st, th);
    drawHint(st, th);
    ctx.restore();
    drawLabels(st, th);
    // 타이틀 화면의 옅은 비네트 (글자 가독성)
    if (st.screen !== 'play') {
      const g = ctx.createLinearGradient(0, vh * 0.35, 0, vh);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, theme === 'night' ? 'rgba(6,14,24,.55)' : 'rgba(241,236,223,.62)');
      ctx.fillStyle = g; ctx.fillRect(0, vh * 0.35, vw, vh * 0.65);
    }
  }

  // ── 메인 루프 ──────────────────────────────
  let lastTs = 0;
  function loop(ts) {
    const raw = lastTs ? (ts - lastTs) / 1000 : 0.016; lastTs = ts;
    const dt = Math.min(0.05, Math.max(0.0001, raw));
    simTime += dt;
    if (state && state.screen === 'play') update(state, dt);
    else if (attract) update(attract, dt);
    stepCamera(dt, simTime);
    render(simTime, dt);
    if (hooks.frame) hooks.frame(dt);
    if (state && state._dirty) { state._dirty = false; if (hooks.onDirty) hooks.onDirty(); }
    requestAnimationFrame(loop);
  }

  // ── 공개 API ──────────────────────────────
  const Engine = {
    hooks: hooks,
    init: function (opts) {
      opts = opts || {};
      theme = opts.theme === 'night' ? 'night' : 'day';
      attract = makeAttract();
      resize(); setupTitleCam();
      cam.x = titleCam.x; cam.y = titleCam.y; cam.zoom = titleCam.zoom;
      cv.addEventListener('pointerdown', onDown);
      cv.addEventListener('pointermove', onMove);
      cv.addEventListener('pointerup', onUp);
      cv.addEventListener('pointercancel', onCancel);
      cv.addEventListener('wheel', onWheel, { passive: false });
      cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      window.addEventListener('resize', resize);
      window.addEventListener('orientationchange', function () { setTimeout(resize, 120); });
      requestAnimationFrame(loop);
      return true;
    },
    startPlay: function (mode, saveData) {
      state = saveData ? deserialize(saveData) : newState(mode);
      if (!state) state = newState(mode);
      state.screen = 'play'; state.paused = false;
      drag = null; pointers.clear(); pinch = null; cam.locked = false;
      autoFit(state, true);
      if (Audio) Audio.setScene(state.mode, theme);
      return state;
    },
    toTitle: function () { if (state) state.screen = 'title'; drag = null; pointers.clear(); pinch = null; if (Audio) Audio.setScene('title', theme); },
    getState: function () { return state && state.screen === 'play' ? state : null; },
    getAttract: function () { return attract; },
    mode: function () { return state ? state.mode : 'sandbox'; },
    setPaused: function (v) { if (state) state.paused = !!v; if (!v) { drag = null; } },
    setSpeed: function (sp) { if (state) state.speed = sp === 2 ? 2 : 1; },
    toggleSpeed: function () { if (state) { state.speed = state.speed === 2 ? 1 : 2; if (Audio) Audio.sfx.ui(); } return state ? state.speed : 1; },
    setTheme: function (t) { theme = t === 'night' ? 'night' : 'day'; if (Audio) Audio.setTheme(theme); },
    getTheme: function () { return theme; },
    setActiveColor: function (ci) { if (!state) return; if (ci >= state.unlocked) { if (Audio) Audio.sfx.error(); if (hooks.toast) hooks.toast(D.LINE_COLORS[ci].name + '은 아직 잠겨 있습니다'); return; } setActive(ci); },
    deleteLine: deleteLine,
    removeStationAt: removeStationAt,
    applyUpgrade: applyUpgrade,
    autoFit: function (instant, far) { if (state) { cam.locked = false; autoFit(state, instant !== false, !!far); } },
    zoomBy: function (f) { zoomAt(vw / 2, vh / 2, f, true); },
    resize: resize,
    worldToScreen: worldToScreen,
    stationScreen: function (id) { const m = ST_BY_ID[id]; return worldToScreen(m.x, m.y); },
    serialize: serialize,
    bridgesInfo: function () {
      const st = state && state.screen === 'play' ? state : null; if (!st) return null;
      const used = bridgeKeysOf(st.lines).size;
      return { used: used, cap: st.bridgeCap, left: st.bridgeCap === Infinity ? Infinity : st.bridgeCap - used };
    },
    deserializeForTest: deserialize,
    restart: function (mode) { return Engine.startPlay(mode || (state ? state.mode : 'sandbox'), null); },
    // 테스트 · 디버그
    debug: {
      fastForward: function (sec) { const st = state; if (!st) return; let t = 0; const step = 1 / 30; while (t < sec && !st.over && !st.upgradesPending) { update(st, step); t += step; } return { t: t, over: st.over, pending: !!st.upgradesPending }; },
      forceRevealAll: function () { const st = state; if (!st) return; while (st.activeIds.length < D.STATIONS.length) revealNext(st); st.revealQueue = 0; },
      fillStation: function (id, n) { const st = state; const s = st.stations[id || st.activeIds[0]]; const m = ST_BY_ID[id || st.activeIds[0]]; s.passengers = []; for (let i = 0; i < (n || 8); i++) s.passengers.push(pickTarget(st, m.shape) || 'circle'); return s.passengers.length; },
      jamNow: function (id) { const st = state; const sid = id || st.activeIds[0]; const s = st.stations[sid]; const m = ST_BY_ID[sid]; while (s.passengers.length < D.OVER_CAP + 2) s.passengers.push(pickTarget(st, m.shape) || 'square'); s.jam = 0.985; return sid; },
      addBridges: function (n) { if (state) state.bridgeCap += (n || 1); },
      unlockAll: function () { if (state) state.unlocked = 8; },
      oneDayLeftOfWeek: function () { const st = state; st.dayAbs = 7; st.dayT = 0.996; return st.dayAbs; },
      dragInfo: function () { return drag ? { type: drag.type, ci: drag.ci, anchorIdx: drag.anchorIdx, from: drag.from, hover: drag.hover, hoverValid: drag.hoverValid } : null; },
      setHintDone: function (v) { if (state) state.hintDone = !!v; },
      placeLine: function (ci, ids, loop) { // 테스트용 직접 노선 만들기
        const st = state; if (!st) return false;
        const cand = snapLines(); cand.push({ ci: ci, st: ids.slice(), loop: !!loop });
        if (!checkBridges(cand)) return false;
        const ln = { ci: ci, st: ids.slice(), loop: !!loop, trains: [makeTrain(0, 0, 1)] };
        st.lines.push(ln); buildAllPaths(st); refreshConnected(st); markConnected(ids); st._dirty = true; return true;
      }
    },
    snap: function () {
      const st = state && state.screen === 'play' ? state : null;
      if (!st) {
        return { screen: 'title', theme: theme, attractLines: attract.lines.length, attractStations: attract.activeIds.length, attractTrains: attract.lines.reduce(function (a, l) { return a + l.trains.length; }, 0), cam: { x: cam.x, y: cam.y, zoom: cam.zoom } };
      }
      const used = bridgeKeysOf(st.lines).size;
      return {
        screen: 'play', mode: st.mode, theme: theme, time: +st.time.toFixed(2), delivered: st.delivered, dayAbs: st.dayAbs, dayT: +st.dayT.toFixed(3),
        stations: st.activeIds.length, connected: st._conn.size, lines: st.lines.map(function (ln) { return { ci: ln.ci, name: D.LINE_COLORS[ln.ci].name, count: ln.st.length, loop: !!ln.loop, st: ln.st.slice(), trains: ln.trains.map(function (t) { return { seg: t.seg, t: +t.t.toFixed(2), dir: t.dir, load: t.load.length, state: t.state }; }) }; }),
        pendingLoads: st.lines.reduce(function (a, l) { return a + l.trains.reduce(function (x, t) { return x + t.load.length; }, 0); }, 0),
        waiting: st.activeIds.reduce(function (a, id) { return a + st.stations[id].passengers.length; }, 0),
        activeColor: st.activeColor, unlocked: st.unlocked, bridgeCap: st.bridgeCap === Infinity ? 'inf' : st.bridgeCap, bridgesUsed: used, bridgesLeft: st.bridgeCap === Infinity ? 'inf' : st.bridgeCap - used,
        upgrades: Object.assign({}, st.upgrades), upgradesPending: st.upgradesPending ? st.upgradesPending.slice() : null, over: st.over, overStation: st.overStation, paused: st.paused, speed: st.speed, hintDone: !!st.hintDone, maxPassengers: Math.max.apply(null, st.activeIds.map(function (id) { return st.stations[id].passengers.length; })),
        cam: { x: +cam.x.toFixed(1), y: +cam.y.toFixed(1), zoom: +cam.zoom.toFixed(3), locked: cam.locked }
      };
    }
  };
  window.Metro = Engine;
})();
