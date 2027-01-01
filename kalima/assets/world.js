/* 《칼리마》 — 두 태양의 사구 · 절차적 텍스처 · 지형 · 하늘 · 유목민 전초기지 · 유적 · FX (Three.js r128) */
(function (global) {
  'use strict';
  const T = global.THREE;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  /* ───────── 사구 높이 ───────── */
  function raw(x, z) {
    return Math.sin(x * 0.021 + z * 0.013) * 3.5 + Math.sin(z * 0.030 - x * 0.016 + 1.7) * 2.6 +
      Math.sin(x * 0.058 + z * 0.045 + 0.4) * 0.85 + Math.sin(z * 0.0075 + 0.6) * 2.1;
  }
  const SITES = [
    { id: 'camp', x: 0, z: 0, r: 24 },
    { id: 'ruinA', x: -54, z: -44, r: 14 },
    { id: 'ruinB', x: 60, z: -32, r: 14 },
    { id: 'ruinC', x: 14, z: 72, r: 14 },
  ];
  SITES.forEach((s) => { s.y = raw(s.x, s.z); });
  const WORLD_R = 116;
  function h(x, z) {
    let y = raw(x, z);
    for (let i = 0; i < SITES.length; i++) {
      const s = SITES[i], d = Math.hypot(x - s.x, z - s.z);
      if (d < s.r * 2.4) { const w = 1 - smooth(d, s.r * 0.85, s.r * 2.3); y = y * (1 - w) + s.y * w; }
    }
    return y;
  }
  const DUNE = { h, raw, SITES, WORLD_R };

  /* ───────── 절차적 텍스처 ───────── */
  function rng(seed) { let s = seed || 1; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
  function cnv(w, hh, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = hh;
    const g = c.getContext('2d'); draw(g, w, hh);
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; t.encoding = T.sRGBEncoding;
    return t;
  }
  /* v2.5 · 햇살 골드 + 가는 펜선 바람결 등고선 (셀 셰이딩 사구) */
  function texSand() {
    return cnv(512, 512, (g, w, hh) => {
      const r = rng(77);
      g.fillStyle = '#f7c47d'; g.fillRect(0, 0, w, hh);
      // 부드러운 큰 결(모래 능선의 햇빛/그늘 넓은 띠)
      for (let i = 0; i < 7; i++) {
        const y0 = i * 74 + 16;
        const grd = g.createLinearGradient(0, y0 - 26, 0, y0 + 26);
        grd.addColorStop(0, 'rgba(255,236,196,0)'); grd.addColorStop(0.45, 'rgba(255,238,200,0.22)'); grd.addColorStop(0.55, 'rgba(226,168,96,0.10)'); grd.addColorStop(1, 'rgba(255,236,196,0)');
        g.fillStyle = grd; g.beginPath(); g.moveTo(0, y0 + 14);
        for (let x = 0; x <= w; x += 16) g.lineTo(x, y0 + Math.sin(x * 0.018 + i * 1.7) * 16 + Math.sin(x * 0.05 + i) * 4);
        g.lineTo(w, y0 + 52); for (let x = w; x >= 0; x -= 16) g.lineTo(x, y0 + 38 + Math.sin(x * 0.018 + i * 1.7) * 16 + Math.sin(x * 0.05 + i) * 4);
        g.closePath(); g.fill();
      }
      // 가는 펜선 바람결 등고선 (어둡고 따뜻한 황토선 + 바로 위 크림 하이라이트)
      for (let y = -24; y < hh + 24; y += 9) {
        const amp = 7 + Math.sin(y * 0.041) * 5, ph = y * 0.096;
        const wav = (xx, off) => y + off + Math.sin(xx * 0.024 + ph) * amp + Math.sin(xx * 0.058 + ph * 1.7) * 2.4;
        g.lineWidth = 1.2; g.strokeStyle = 'rgba(178,122,58,0.16)';
        g.beginPath(); for (let x = -8; x <= w + 8; x += 8) { const yy = wav(x, 0); if (x === -8) g.moveTo(x, yy); else g.lineTo(x, yy); } g.stroke();
        g.lineWidth = 1.1; g.strokeStyle = 'rgba(255,246,222,0.26)';
        g.beginPath(); for (let x = -8; x <= w + 8; x += 8) { const yy = wav(x, 2.6); if (x === -8) g.moveTo(x, yy); else g.lineTo(x, yy); } g.stroke();
        // 성기게 끊긴 짧은 펜 자국
        if (y % 45 === 0) { g.lineWidth = 0.9; g.strokeStyle = 'rgba(160,104,46,0.2)'; for (let x = (y * 7) % 110; x < w; x += 130) { g.beginPath(); g.moveTo(x, wav(x, 6.5)); for (let k = 8; k <= 30; k += 8) g.lineTo(x + k, wav(x + k, 6.5) + Math.sin(k) * 0.6); g.stroke(); } }
      }
      const img = g.getImageData(0, 0, w, hh), d = img.data;
      for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * 13; d[i] += n; d[i + 1] += n * 0.9; d[i + 2] += n * 0.7; }
      g.putImageData(img, 0, 0);
      for (let i = 0; i < 200; i++) { g.fillStyle = r() > 0.5 ? 'rgba(150,98,40,0.16)' : 'rgba(255,250,232,0.3)'; g.beginPath(); g.arc(r() * w, r() * hh, 0.5 + r() * 1.1, 0, 6.3); g.fill(); }
    });
  }
  /* v2.5 · 풍화된 테라코타 석재 — 벽돌 격자 대신 부드러운 얼룩·균열·정(+) 자국 */
  function texStone(seed, base) {
    return cnv(256, 256, (g, w, hh) => {
      const r = rng(seed);
      g.fillStyle = base || '#d79a7a'; g.fillRect(0, 0, w, hh);
      for (let i = 0; i < 26; i++) {
        const x = r() * w, y = r() * hh, rad = 18 + r() * 46;
        const gr = g.createRadialGradient(x, y, 0, x, y, rad);
        gr.addColorStop(0, r() > 0.5 ? 'rgba(120,62,40,0.10)' : 'rgba(255,228,196,0.12)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, 6.3); g.fill();
      }
      for (let i = 0; i < 5; i++) { let x = r() * w, y = r() * hh; g.strokeStyle = 'rgba(96,50,32,0.2)'; g.lineWidth = 0.8 + r() * 0.6; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 26; y += (r() - 0.25) * 14; g.lineTo(x, y); } g.stroke(); }
      for (let i = 0; i < 90; i++) { const x = r() * w, y = r() * hh; g.strokeStyle = r() > 0.5 ? 'rgba(255,232,204,0.10)' : 'rgba(96,52,34,0.08)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 6 + r() * 8, y + (r() - 0.5) * 2); g.stroke(); }
      const img = g.getImageData(0, 0, w, hh), d = img.data;
      for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * 12; d[i] += n; d[i + 1] += n * 0.9; d[i + 2] += n * 0.8; }
      g.putImageData(img, 0, 0);
    });
  }
  function texCloth(seed, base) {
    return cnv(128, 128, (g, w, hh) => {
      const r = rng(seed);
      g.fillStyle = base || '#d8c39a'; g.fillRect(0, 0, w, hh);
      for (let y = 0; y < hh; y += 2) { g.fillStyle = `rgba(0,0,0,${0.03 + r() * 0.05})`; g.fillRect(0, y, w, 1); }
      for (let x = 0; x < w; x += 3) { g.fillStyle = `rgba(255,255,255,${0.02 + r() * 0.05})`; g.fillRect(x, 0, 1, hh); }
      for (let i = 0; i < 3; i++) { g.fillStyle = 'rgba(60,30,10,0.10)'; g.fillRect(0, 26 + i * 38, w, 3); }
    });
  }
  function texWood() {
    return cnv(128, 128, (g, w, hh) => {
      const r = rng(31);
      g.fillStyle = '#a9825a'; g.fillRect(0, 0, w, hh);
      for (let x = 0; x < w; x += 22) {
        g.fillStyle = 'rgba(48,24,6,0.32)'; g.fillRect(x, 0, 2, hh);
        for (let k = 0; k < 5; k++) { g.strokeStyle = `rgba(70,40,14,${0.12 + r() * 0.14})`; g.lineWidth = 0.8 + r(); g.beginPath(); const x0 = x + 4 + r() * 16; g.moveTo(x0, -4); for (let y = 0; y <= hh + 8; y += 16) g.lineTo(x0 + Math.sin(y * 0.06 + k) * 2 + (r() - 0.5), y); g.stroke(); }
      }
    });
  }
  function texMetal(seed, base) {
    return cnv(128, 128, (g, w, hh) => {
      const r = rng(seed);
      g.fillStyle = base || '#8b7a5c'; g.fillRect(0, 0, w, hh);
      for (let i = 0; i < 160; i++) { g.strokeStyle = r() > 0.5 ? 'rgba(255,244,210,0.20)' : 'rgba(40,24,8,0.16)'; g.lineWidth = 0.6 + r(); const y = r() * hh; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + (r() - 0.5) * 4); g.stroke(); }
      for (let i = 0; i < 22; i++) { g.fillStyle = 'rgba(50,34,10,0.14)'; g.beginPath(); g.arc(r() * w, r() * hh, 1 + r() * 2, 0, 6.3); g.fill(); }
    });
  }
  function texGlow() {
    return cnv(128, 128, (g, w, hh) => {
      const gr = g.createRadialGradient(w / 2, hh / 2, 0, w / 2, hh / 2, w / 2);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.75)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, hh);
    });
  }
  function texSoft() {
    return cnv(64, 64, (g, w, hh) => {
      const gr = g.createRadialGradient(w / 2, hh / 2, 0, w / 2, hh / 2, w / 2);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, hh);
    });
  }
  function texGlyph(seed) {
    return cnv(256, 256, (g, w, hh) => {
      const r = rng(seed || 5); g.clearRect(0, 0, w, hh);
      g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineCap = 'round';
      const cx = w / 2, cy = hh / 2;
      g.lineWidth = 5; g.beginPath(); g.arc(cx, cy, 92, 0, 6.283); g.stroke();
      g.lineWidth = 2.5; g.beginPath(); g.arc(cx, cy, 74, 0, 6.283); g.stroke();
      g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, 34, 0, 6.283); g.stroke();
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * 6.283, r1 = 78, r2 = 90 + (i % 3) * 0;
        g.lineWidth = 3; g.beginPath(); g.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); g.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2); g.stroke();
        if (i % 2 === 0) { g.save(); g.translate(cx + Math.cos(a) * 54, cy + Math.sin(a) * 54); g.rotate(a + 1.57); g.lineWidth = 2.4; g.beginPath(); g.moveTo(-7, -7); g.lineTo(7, 0); g.lineTo(-7, 7); g.stroke(); g.restore(); }
      }
      // 안쪽 룬 획
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * 6.283 + 0.3; g.save(); g.translate(cx + Math.cos(a) * 18, cy + Math.sin(a) * 18); g.rotate(a); g.lineWidth = 3; g.beginPath(); g.moveTo(-6, -6); g.lineTo(6, 0); g.lineTo(-6, 6); g.stroke(); g.beginPath(); g.moveTo(-6, 0); g.lineTo(8, 0); g.stroke(); g.restore();
      }
      g.beginPath(); g.arc(cx, cy, 7, 0, 6.283); g.fill();
      void r;
    });
  }
  function texRipple() {
    return cnv(256, 256, (g, w, hh) => {
      g.fillStyle = '#1d7d86'; g.fillRect(0, 0, w, hh);
      for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(190,245,240,${0.06 + (i % 4) * 0.03})`; g.lineWidth = 1.4; g.beginPath(); for (let x = 0; x <= w; x += 8) { const y = (i * 13) % hh + Math.sin(x * 0.06 + i) * 4; if (x === 0) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke(); }
      for (let i = 0; i < 8; i++) { g.fillStyle = 'rgba(230,255,250,0.10)'; g.beginPath(); g.ellipse((i * 71) % w, (i * 97) % hh, 30, 6, 0.2, 0, 6.3); g.fill(); }
    });
  }

  /* ───────── 하늘 · 환경 (v2.5 셀 팔레트 — 크림·피치·라벤더 하늘 + 쌍둥이 백색-연노랑 태양) ───────── */
  const ENV = {
    day: { skyTop: 0x93adea, skyBot: 0xf9e1d2, fog: 0xf2d6c2, fogNear: 55, fogFar: 240, fogD: 0.0040, sun: 0xfff0cc, sunI: 0.80, sunDir: [0.46, 0.66, 0.40], hemiSky: 0xfff0d8, hemiGnd: 0xd08a80, hemiI: 0.26, star: 0, discA: 0xfffce8, discB: 0xfff3c8, discI: 1, amb: 0xf4c2a8, ambI: 0.1 },
    dusk: { skyTop: 0x6a5c9e, skyBot: 0xffb488, fog: 0xeaa27a, fogNear: 42, fogFar: 190, fogD: 0.0052, sun: 0xffc086, sunI: 0.64, sunDir: [-0.82, 0.24, -0.5], hemiSky: 0xffbb8e, hemiGnd: 0x8a5648, hemiI: 0.26, star: 0.22, discA: 0xfff0c8, discB: 0xffc890, discI: 1, amb: 0xb06a58, ambI: 0.12 },
    night: { skyTop: 0x0b1230, skyBot: 0x2a3458, fog: 0x1c2644, fogNear: 34, fogFar: 180, fogD: 0.0062, sun: 0xa8bcf0, sunI: 0.44, sunDir: [-0.3, 0.72, -0.62], hemiSky: 0x5a70a8, hemiGnd: 0x2c2a44, hemiI: 0.22, star: 1, discA: 0xf2f6ff, discB: 0xbcd0ff, discI: 0.75, amb: 0x3a4878, ambI: 0.14 },
  };
  function envColors(e) {
    const o = {};
    for (const k in e) { if (typeof e[k] === 'number' && /^0x/.test('0x' + e[k].toString(16)) && [0x2c6ba6, 0xffe2a8, 0xecc78b, 0xfff0cf, 0xffe4b0, 0x9a6a36, 0xfff2c4, 0xffc070, 0x6b4a2a, 0x050a1c, 0x8fa8e8, 0xdfe6ff].indexOf(e[k]) >= 0) o[k] = new T.Color(e[k]); }
    return o;
  }

  /* ───────── 재질 · 메시 도우미 ───────── */
  const tex = {};
  /* v2.5 · 셀 셰이딩 양자화 램프 (NearestFilter) — 3~4단 계조 */
  function makeGradient(stops) {
    // coord.x = dotNL*0.5+0.5 → 16칸: 앞 8칸(역광)은 깊은 그림자, 뒤 8칸(정면광)을 3단 계조로 나눈다
    const full = [];
    for (let i = 0; i < 8; i++) full.push(stops[0]);
    for (let i = 0; i < 3; i++) full.push(stops[1]);
    for (let i = 0; i < 3; i++) full.push(stops[2]);
    for (let i = 2; i < 8; i++) full.push(stops[3]);
    const data = new Uint8Array(full.length * 4);
    for (let i = 0; i < full.length; i++) { const v = Math.round(clamp(full[i], 0, 1) * 255); data[i * 4] = v; data[i * 4 + 1] = v; data[i * 4 + 2] = v; data[i * 4 + 3] = 255; }
    const t = new T.DataTexture(data, full.length, 1, T.RGBAFormat);
    t.minFilter = T.NearestFilter; t.magFilter = T.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
    return t;
  }
  function initTextures() {
    tex.gradient = makeGradient([0.28, 0.56, 0.82, 1.0]);
    tex.sand = texSand(); tex.sand.repeat.set(52, 52);
    tex.stone = texStone(11, '#d79a7a'); tex.stoneDark = texStone(23, '#b07a62'); tex.stoneLight = texStone(37, '#e8b898');
    tex.cloth = texCloth(7, '#ffffff'); tex.clothFine = texCloth(13, '#f2ece0');
    tex.wood = texWood(); tex.brass = texMetal(9, '#e0aa58'); tex.steel = texMetal(17, '#b6bcc4'); tex.obsidian = texMetal(41, '#4a4038');
    tex.glow = texGlow(); tex.soft = texSoft(); tex.glyph = texGlyph(5); tex.glyphB = texGlyph(19); tex.ripple = texRipple(); tex.ripple.repeat.set(2, 2);
    return tex;
  }
  /* v2.5 · 툰 셰이딩 공통 재질 — 전 캐릭터 · 유적 · 천막 · 바위 · 소품에 일괄 적용 */
  function M(opt) { return new T.MeshToonMaterial(Object.assign({ color: 0xffffff, gradientMap: tex.gradient }, opt)); }
  function mesh(geo, mat, x, y, z) { const m = new T.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); return m; }
  function setShadow(root, cast, recv) { root.traverse((o) => { if (o.isMesh && !o.userData.inkHull) { o.castShadow = cast !== false; o.receiveShadow = recv !== false; } }); }

  /* ───────── v2.5 · 잉크 윤곽선 (Inverted Hull + EdgesGeometry 펜선) ───────── */
  const INK = 0x2b1e16;
  let _inkMat = null, _inkLineMat = null;
  function inkMat() { if (!_inkMat) { _inkMat = new T.MeshBasicMaterial({ color: INK, side: T.BackSide, fog: true, toneMapped: false }); _inkMat.userData.shared = true; } return _inkMat; }
  function inkLineMat() { if (!_inkLineMat) { _inkLineMat = new T.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.7, fog: true, toneMapped: false }); _inkLineMat.userData.shared = true; } return _inkLineMat; }
  // 뒤집힌 껍질(BackSide 스케일 압출) — 같은 지오메트리를 공유해 추가 정점 없이 얇은 먹선을 만든다
  function inkHull(o, k) {
    if (!o || !o.isMesh || !o.geometry || o.userData.inkHull) return null;
    const child = new T.Mesh(o.geometry, inkMat());
    child.scale.setScalar(k || 1.03);
    child.castShadow = false; child.receiveShadow = false; child.userData.inkHull = true;
    o.add(child);
    return child;
  }
  // 꺾이는 모서리 펜선 스케치 (건축물용)
  function inkEdges(o, th) {
    if (!o || !o.isMesh || !o.geometry || o.userData.inkEdge) return null;
    let eg;
    try { eg = new T.EdgesGeometry(o.geometry, th == null ? 30 : th); } catch (e) { return null; }
    if (!eg.attributes.position || eg.attributes.position.count === 0) { eg.dispose(); return null; }
    const ls = new T.LineSegments(eg, inkLineMat());
    ls.castShadow = false; ls.receiveShadow = false; ls.userData.inkEdge = true;
    o.add(ls);
    return ls;
  }
  // 한 오브젝트 트리를 훑어 툰 메시에만 윤곽선을 입힌다 (발광·반투명·얇은 천·작은 부품은 제외)
  function inkify(root, opts) {
    opts = opts || {};
    const list = [];
    root.traverse((o) => { if (o.isMesh && !o.userData.inkHull && !o.userData.inkEdge && !o.userData.inked) list.push(o); });
    for (const o of list) {
      const m = o.material;
      if (!m || !m.isMeshToonMaterial) continue;
      if (m.transparent && (m.opacity == null || m.opacity < 0.95)) continue;
      const geo = o.geometry; if (!geo) continue;
      if (!geo.boundingSphere) geo.computeBoundingSphere();
      const r = (geo.boundingSphere && geo.boundingSphere.radius) || 0;
      if (r < (opts.minR == null ? 0.085 : opts.minR)) continue;
      if (geo.type === 'PlaneGeometry' || geo.type === 'CircleGeometry' || geo.type === 'RingGeometry') continue;
      const k = opts.fixed ? (opts.scale || 1.03) : clamp(1 + (opts.t || 0.018) / Math.max(r, 0.05), 1.012, opts.maxScale || 1.05);
      if (inkHull(o, k)) o.userData.inked = true;
    }
  }
  // 건축·소품용: 상자형은 모서리 펜선, 둥근 실루엣은 얇은 먹선 껍질
  function inkBuild(root, opts) {
    opts = opts || {};
    const list = [];
    root.traverse((o) => { if (o.isMesh && !o.userData.inkHull && !o.userData.inkEdge && !o.userData.inked) list.push(o); });
    for (const o of list) {
      const m = o.material;
      if (!m || !m.isMeshToonMaterial) continue;
      if (m.transparent && (m.opacity == null || m.opacity < 0.95)) continue;
      const geo = o.geometry; if (!geo) continue;
      if (!geo.boundingSphere) geo.computeBoundingSphere();
      const r = (geo.boundingSphere && geo.boundingSphere.radius) || 0;
      if (r < (opts.minR == null ? 0.2 : opts.minR)) continue;
      const tp = geo.type;
      const boxy = tp === 'BoxGeometry' || tp === 'ExtrudeGeometry' || (tp === 'ConeGeometry' && geo.parameters && geo.parameters.radialSegments <= 4);
      if (boxy && opts.edges !== false) { if (inkEdges(o, opts.th == null ? 30 : opts.th)) { o.userData.inked = true; continue; } }
      if (opts.hull === false) continue;
      if (tp === 'PlaneGeometry' || tp === 'CircleGeometry' || tp === 'RingGeometry') continue;
      const k = clamp(1 + (opts.t || 0.02) / Math.max(r, 0.05), 1.012, opts.maxScale || 1.05);
      if (inkHull(o, k)) o.userData.inked = true;
    }
  }

  /* ───────── 하늘 만들기 ───────── */
  function buildSky(scene) {
    const skyMat = new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new T.Color(0x2c6ba6) }, bot: { value: new T.Color(0xffe2a8) }, off: { value: 0.02 }, curve: { value: 0.56 } },
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 bot; uniform float off; uniform float curve; varying vec3 vP; void main(){ float hgt = normalize(vP).y; float k = pow(max(hgt + off, 0.0), curve); gl_FragColor = vec4(mix(bot, top, clamp(k,0.0,1.0)), 1.0); }',
    });
    const sky = new T.Mesh(new T.SphereGeometry(430, 24, 14), skyMat);
    sky.frustumCulled = false; scene.add(sky);

    const dA = new T.Mesh(new T.CircleGeometry(13, 44), new T.MeshBasicMaterial({ color: 0xfff0b4, fog: false, transparent: true, opacity: 1, depthWrite: false }));
    const dB = new T.Mesh(new T.CircleGeometry(10, 40), new T.MeshBasicMaterial({ color: 0xffe7a0, fog: false, transparent: true, opacity: 0.98, depthWrite: false }));
    const gA = new T.Sprite(new T.SpriteMaterial({ map: tex.glow, color: 0xfff0cc, transparent: true, opacity: 0.5, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
    gA.scale.set(40, 40, 1);
    const gB = new T.Sprite(new T.SpriteMaterial({ map: tex.glow, color: 0xffe4a6, transparent: true, opacity: 0.4, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
    gB.scale.set(32, 32, 1);
    scene.add(gA, gB, dA, dB);

    const starGeo = new T.BufferGeometry();
    const N = 420, sp = new Float32Array(N * 3), r = rng(101);
    for (let i = 0; i < N; i++) {
      const a = r() * 6.283, e = Math.acos(0.08 + r() * 0.92), R = 400;
      sp[i * 3] = R * Math.sin(e) * Math.cos(a); sp[i * 3 + 1] = R * Math.cos(e); sp[i * 3 + 2] = R * Math.sin(e) * Math.sin(a);
    }
    starGeo.setAttribute('position', new T.BufferAttribute(sp, 3));
    const stars = new T.Points(starGeo, new T.PointsMaterial({ color: 0xdfe8ff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    stars.frustumCulled = false; scene.add(stars);
    return { sky, skyMat, dA, dB, gA, gB, stars };
  }

  /* ───────── 지형 ───────── */
  function buildTerrain(scene) {
    const SIZE = 540, SEG = 104;
    const geo = new T.PlaneGeometry(SIZE, SIZE, SEG, SEG);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const col = new Float32Array(pos.count * 3);
    const cLo = new T.Color(0xdecbb0), cHi = new T.Color(0xfff2dc), c = new T.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i), y = h(x, z);
      pos.setY(i, y);
      const dx = h(x + 1.6, z) - h(x - 1.6, z), dz = h(x, z + 1.6) - h(x, z - 1.6);
      const k = clamp(0.42 + (-dx * 0.5 + dz * 0.3) * 0.5 + (y - raw(x, z)) * 0.02, 0, 1);
      c.copy(cLo).lerp(cHi, k);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new T.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    const mat = M({ map: tex.sand, vertexColors: true, color: 0xffffff });
    const m = new T.Mesh(geo, mat); m.receiveShadow = true; m.name = 'terrain';
    scene.add(m);
    return m;
  }

  /* ───────── 건축 · 소품 ───────── */
  function buildTent(colorHex, trimHex) {
    const g = new T.Group();
    const clothMat = M({ map: tex.cloth, color: colorHex, side: T.DoubleSide });
    const trimMat = M({ map: tex.cloth, color: trimHex, side: T.DoubleSide });
    const woodMat = M({ map: tex.wood, color: 0xb08a60 });
    const ropeMat = M({ color: 0x6b5232 });
    // 깔개
    g.add(mesh(new T.CylinderGeometry(3.05, 3.12, 0.07, 12), trimMat, 0, 0.035, 0));
    // 천막 몸체(10각 원뿔대) + 아래 도포(처마)
    const body = mesh(new T.CylinderGeometry(0.26, 2.55, 3.05, 10, 1, true), clothMat, 0, 1.56, 0); g.add(body);
    const skirt = mesh(new T.CylinderGeometry(2.55, 3.0, 0.9, 10, 1, true), trimMat, 0, 0.48, 0); g.add(skirt);
    const band = mesh(new T.TorusGeometry(2.555, 0.055, 6, 20), woodMat, 0, 1.0, 0); band.rotation.x = Math.PI / 2; g.add(band);
    const roofCap = mesh(new T.ConeGeometry(0.42, 0.62, 10), trimMat, 0, 3.38, 0); g.add(roofCap);
    // 중앙 장대
    g.add(mesh(new T.CylinderGeometry(0.065, 0.085, 4.1, 7), woodMat, 0, 2.05, 0));
    // 밧줄 4가닥 + 말뚝
    for (const s of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const a = new T.Vector3(s[0] * 1.9, 1.35, s[1] * 1.9), b = new T.Vector3(s[0] * 4.05, 0.08, s[1] * 4.05);
      const dir = new T.Vector3().subVectors(b, a), len = dir.length();
      const rope = mesh(new T.CylinderGeometry(0.024, 0.024, 1, 5), ropeMat, 0, 0, 0);
      rope.position.copy(a).addScaledVector(dir, 0.5); rope.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize()); rope.scale.y = len; g.add(rope);
      g.add(mesh(new T.CylinderGeometry(0.085, 0.05, 0.42, 6), woodMat, s[0] * 4.05, 0.16, s[1] * 4.05));
    }
    // 출입구(앞쪽 +z): 어두운 문 + 젖힌 천 + 차양
    const door = mesh(new T.ConeGeometry(1.05, 2.3, 8, 1, false, Math.PI * 0.75, Math.PI * 0.5), M({ color: 0x1a110a }), 0, 1.0, 0.1); door.scale.z = 1.12; door.scale.x = 1.12; door.rotation.y = Math.PI; g.add(door);
    const awning = mesh(new T.PlaneGeometry(2.0, 1.75, 4, 4), trimMat, 0, 1.82, 3.05); awning.rotation.x = -0.85; g.add(awning);
    for (const sx of [-0.95, 0.95]) g.add(mesh(new T.CylinderGeometry(0.05, 0.06, 2.1, 6), woodMat, sx, 1.05, 3.72));
    // 깃발
    const flagMat = M({ map: tex.cloth, color: trimHex, side: T.DoubleSide });
    const flag = mesh(new T.PlaneGeometry(1.25, 0.6, 6, 2), flagMat, 0.68, 3.72, 0); g.add(flag);
    inkBuild(g, { minR: 0.5, t: 0.06, th: 30, maxScale: 1.07 });
    setShadow(g, true, true);
    return { g, flag };
  }

  function buildPalm(seed) {
    const r = rng(seed || 3);
    const g = new T.Group();
    const trunkMat = M({ map: tex.wood, color: 0x9a7a4e });
    const leafMat = M({ color: 0x2b6a2e, side: T.DoubleSide });
    const leafMat2 = M({ color: 0x3d7f34, side: T.DoubleSide });
    const H = 4.6 + r() * 1.8, seg = 6, bend = (r() - 0.5) * 1.6, bendZ = (r() - 0.5) * 1.2;
    let x = 0, y = 0, z = 0;
    for (let i = 0; i < seg; i++) {
      const t = i / (seg - 1), rr = 0.19 - t * 0.07, segH = H / seg;
      const nx = bend * t * t, nz = bendZ * t * t;
      const drum = mesh(new T.CylinderGeometry(rr * 0.92, rr * 1.08, segH * 1.04, 7), trunkMat, nx, (i + 0.5) * segH, nz);
      drum.rotation.z = -Math.atan2(bend * 2 * t, H) * 0.6; drum.rotation.x = Math.atan2(bendZ * 2 * t, H) * 0.6;
      g.add(drum); x = nx; z = nz; y = H;
    }
    const crown = new T.Group(); crown.position.set(x, y, z); g.add(crown);
    crown.add(mesh(new T.SphereGeometry(0.32, 8, 6), M({ color: 0x6b5a2a }), 0, -0.1, 0));
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * 6.283 + r() * 0.3, len = 2.9 + r() * 1.0, droop = 0.75 + r() * 0.5;
      const leafGeo = new T.PlaneGeometry(0.46, len, 1, 7);
      const p = leafGeo.attributes.position;
      for (let k = 0; k < p.count; k++) { const yy = p.getY(k) + len / 2; const t = yy / len; p.setZ(k, -droop * t * t * 1.9); p.setX(k, p.getX(k) * (1 - t * 0.86)); }
      leafGeo.computeVertexNormals(); leafGeo.translate(0, len / 2, 0);
      const leaf = new T.Mesh(leafGeo, i % 2 ? leafMat : leafMat2);
      leaf.rotation.order = 'YXZ'; leaf.rotation.y = a; leaf.rotation.x = 1.3 + r() * 0.2; crown.add(leaf);
    }
    inkify(g, { minR: 0.16, t: 0.045, maxScale: 1.09 });
    setShadow(g, true, false);
    return g;
  }

  function buildCampfire() {
    const g = new T.Group();
    const stoneMat = M({ map: tex.stoneDark, color: 0xa89478 });
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283, s = 0.28 + (i % 3) * 0.05; const st = mesh(new T.DodecahedronGeometry(s, 0), stoneMat, Math.cos(a) * 0.82, 0.14, Math.sin(a) * 0.82); st.scale.y = 0.72; st.rotation.set(i, i * 2, i * 0.5); g.add(st); }
    const woodMat = M({ map: tex.wood, color: 0x7a5a3a });
    for (let i = 0; i < 4; i++) { const a = i / 4 * 3.1416 + 0.2; const lg = mesh(new T.CylinderGeometry(0.11, 0.13, 1.35, 6), woodMat, 0, 0.28, 0); lg.rotation.z = Math.PI / 2 - 0.42; lg.rotation.y = a; g.add(lg); }
    // 숯 + 불씨
    const ember = mesh(new T.DodecahedronGeometry(0.5, 0), new T.MeshBasicMaterial({ color: 0xff6a1c }), 0, 0.16, 0); ember.scale.y = 0.35; g.add(ember);
    // 불꽃(스프라이트 3겹)
    const flames = [];
    for (let i = 0; i < 3; i++) {
      const s = new T.Sprite(new T.SpriteMaterial({ map: tex.glow, color: i === 0 ? 0xffd060 : (i === 1 ? 0xff8a28 : 0xff4a12), transparent: true, opacity: 0.95 - i * 0.15, blending: T.AdditiveBlending, depthWrite: false }));
      s.position.set((i - 1) * 0.1, 0.64 + i * 0.16, (i % 2) * 0.08); s.scale.set(2.05 - i * 0.34, 2.6 - i * 0.34, 1); g.add(s); flames.push(s);
    }
    const halo = new T.Sprite(new T.SpriteMaterial({ map: tex.glow, color: 0xff9a3c, transparent: true, opacity: 0.4, blending: T.AdditiveBlending, depthWrite: false })); halo.position.set(0, 0.9, 0); halo.scale.set(6.5, 6.5, 1); g.add(halo); g.userData.halo = halo;
    const light = new T.PointLight(0xff9a4a, 1.0, 30, 2); light.position.set(0, 1.35, 0); g.add(light);
    // 삼각 화덕 거치대 + 주전자
    const ironMat = M({ map: tex.steel, color: 0x5b5750 });
    for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283 + 0.5; const leg = mesh(new T.CylinderGeometry(0.035, 0.045, 2.0, 6), ironMat, Math.cos(a) * 0.42, 0.95, Math.sin(a) * 0.42); leg.rotation.z = Math.cos(a) * 0.22; leg.rotation.x = -Math.sin(a) * 0.22; g.add(leg); }
    const bar = mesh(new T.CylinderGeometry(0.022, 0.022, 0.85, 5), ironMat, 0, 1.9, 0); bar.rotation.z = Math.PI / 2; g.add(bar);
    const kettle = mesh(new T.SphereGeometry(0.22, 8, 6), M({ map: tex.brass, color: 0xc89a4a }), 0, 1.42, 0); kettle.scale.set(1, 0.9, 1); g.add(kettle);
    g.add(mesh(new T.CylinderGeometry(0.07, 0.16, 0.2, 8), ironMat, 0, 1.26, 0));
    inkify(g, { minR: 0.24, t: 0.035, maxScale: 1.08 });
    setShadow(g, true, false); light.castShadow = false;
    return { g, flames, light, ember };
  }

  function buildMerchant() {
    const g = new T.Group();
    const robeMat = M({ map: tex.cloth, color: 0x2c5f66 });
    const robeMat2 = M({ map: tex.cloth, color: 0xd9b26a });
    const skin = M({ color: 0xb9815a }); const dark = M({ color: 0x2a1a10 });
    const brass = M({ map: tex.brass, color: 0xd8aa58 });
    // 발치 천막 바닥
    g.add(mesh(new T.CylinderGeometry(0.62, 0.74, 0.06, 12), M({ map: tex.cloth, color: 0x7a3a30 }), 0, 0.03, 0));
    // 로브 몸통
    const body = mesh(new T.CylinderGeometry(0.26, 0.48, 1.36, 10), robeMat, 0, 0.74, 0); g.add(body);
    const sash = mesh(new T.TorusGeometry(0.33, 0.06, 6, 14), robeMat2, 0, 1.08, 0); sash.rotation.x = Math.PI / 2; g.add(sash);
    const sashTail = mesh(new T.PlaneGeometry(0.26, 0.8, 2, 4), robeMat2, 0.12, 0.62, 0.36); sashTail.rotation.x = -0.12; g.add(sashTail);
    // 팔 (상인은 허리 앞에서 주머니를 만진다)
    for (const s of [-1, 1]) {
      const arm = new T.Group(); arm.position.set(s * 0.33, 1.28, 0); g.add(arm);
      arm.add(mesh(new T.CylinderGeometry(0.1, 0.14, 0.56, 8), robeMat, 0, -0.26, 0.04)); arm.rotation.x = -0.85; arm.rotation.z = s * 0.28;
      arm.add(mesh(new T.SphereGeometry(0.075, 8, 6), skin, 0, -0.56, 0.04));
    }
    // 머리 + 터번 + 수염
    const head = new T.Group(); head.position.set(0, 1.62, 0); g.add(head);
    head.add(mesh(new T.SphereGeometry(0.17, 12, 10), skin, 0, 0, 0));
    const turban = mesh(new T.TorusGeometry(0.165, 0.085, 8, 16), M({ map: tex.cloth, color: 0xe8e0cc }), 0, 0.085, 0); turban.rotation.x = Math.PI / 2; turban.scale.y = 1.05; head.add(turban);
    head.add(mesh(new T.SphereGeometry(0.1, 8, 6), M({ map: tex.cloth, color: 0xe8e0cc }), 0.05, 0.17, 0));
    const beard = mesh(new T.ConeGeometry(0.12, 0.3, 8), M({ color: 0xe6e0d2 }), 0, -0.17, 0.09); beard.rotation.x = Math.PI; head.add(beard);
    head.add(mesh(new T.SphereGeometry(0.022, 6, 5), dark, -0.06, 0.03, 0.152)); head.add(mesh(new T.SphereGeometry(0.022, 6, 5), dark, 0.06, 0.03, 0.152));
    // 등에 진 행상 꾸러미 + 목걸이
    g.add(mesh(new T.SphereGeometry(0.3, 8, 6), M({ map: tex.cloth, color: 0x8a5a2c }), 0, 1.24, -0.36));
    const pendant = mesh(new T.OctahedronGeometry(0.07, 0), brass, 0, 1.2, 0.3); g.add(pendant);
    inkify(g, { fixed: true, scale: 1.03, minR: 0.06 });
    setShadow(g, true, false);
    return { g, head, pendant };
  }

  function buildStall() {
    const g = new T.Group();
    const wood = M({ map: tex.wood, color: 0xa87e52 });
    const clothA = M({ map: tex.cloth, color: 0x8e3a2a, side: T.DoubleSide }), clothB = M({ map: tex.cloth, color: 0xe0c48a, side: T.DoubleSide });
    // 기둥 4개 + 차양 천 조각들
    const px = 1.55, pz = 1.15;
    for (const s of [[-px, -pz], [px, -pz], [-px, pz], [px, pz]]) { g.add(mesh(new T.CylinderGeometry(0.055, 0.07, 2.75, 6), wood, s[0], 1.37, s[1])); }
    for (let i = 0; i < 5; i++) {
      const strip = mesh(new T.PlaneGeometry(0.72, 3.5, 2, 4), i % 2 ? clothA : clothB, -1.4 + i * 0.7, 2.68, 0);
      strip.rotation.x = -Math.PI / 2 + 0.08; strip.rotation.z = 0.02; g.add(strip);
    }
    // 카운터 상판 + 베니어 천 + 상자들
    g.add(mesh(new T.BoxGeometry(2.9, 0.12, 0.8), wood, 0, 1.0, 0.65));
    g.add(mesh(new T.PlaneGeometry(2.8, 0.78, 6, 1), M({ map: tex.cloth, color: 0x9a3a2c, side: T.DoubleSide }), 0, 0.6, 0.98));
    for (const s of [-1.25, 1.25]) g.add(mesh(new T.BoxGeometry(0.1, 1.0, 0.1), wood, s, 0.5, 0.65));
    // 진열 물품: 물약병, 두루마리, 황동 그릇, 향신료 더미
    const glass = M({ color: 0x6fe0c0, emissive: 0x1a6a58, transparent: true, opacity: 0.92 });
    for (let i = 0; i < 3; i++) { const x = -0.95 + i * 0.3; const b = mesh(new T.SphereGeometry(0.11, 8, 6), glass, x, 1.18, 0.6); b.scale.y = 1.2; g.add(b); g.add(mesh(new T.CylinderGeometry(0.035, 0.045, 0.14, 6), glass, x, 1.32, 0.6)); }
    const brass = M({ map: tex.brass, color: 0xd0a04e });
    g.add(mesh(new T.SphereGeometry(0.2, 10, 6, 0, 6.283, 0, 1.2), brass, 0.55, 1.06, 0.62));
    for (let i = 0; i < 3; i++) { const s = mesh(new T.CylinderGeometry(0.045, 0.045, 0.5, 7), M({ map: tex.cloth, color: [0xc9622a, 0x7a2c5a, 0xc9a23a][i] }), -0.2 + i * 0.14, 1.1, 0.76); s.rotation.z = 1.2 + i * 0.2; s.rotation.y = 0.3; g.add(s); }
    for (let i = 0; i < 4; i++) g.add(mesh(new T.ConeGeometry(0.17, 0.3, 8), M({ color: [0xd07a2a, 0xb83a2a, 0xd8b44a, 0x7a8a3a][i] }), 0.95 + (i % 2) * 0.18, 1.18 + Math.floor(i / 2) * 0.02, 0.5 - Math.floor(i / 2) * 0.2 + (i % 2) * 0.08));
    // 바닥 양탄자 (앞쪽)
    const rug = mesh(new T.PlaneGeometry(3.8, 2.6, 8, 6), M({ map: tex.cloth, color: 0x9c3d2c, side: T.DoubleSide }), 0, 0.045, 2.25); rug.rotation.x = -Math.PI / 2; g.add(rug);
    const rug2 = mesh(new T.PlaneGeometry(2.2, 1.4, 4, 3), M({ map: tex.cloth, color: 0x2f6a66, side: T.DoubleSide }), 0, 0.055, 2.3); rug2.rotation.x = -Math.PI / 2; g.add(rug2);
    // 황동 등롱 2개
    const lamps = [];
    for (const s of [-px, px]) { const lp = mesh(new T.SphereGeometry(0.13, 8, 6), new T.MeshBasicMaterial({ color: 0xffcf70 }), s, 2.3, pz - 0.05); g.add(lp); lamps.push(lp); const ls = new T.Sprite(new T.SpriteMaterial({ map: tex.glow, color: 0xffb44a, transparent: true, opacity: 0.8, blending: T.AdditiveBlending, depthWrite: false })); ls.position.copy(lp.position); ls.scale.set(1.5, 1.5, 1); g.add(ls); lamps.push(ls); }
    inkBuild(g, { minR: 0.3, t: 0.045, th: 30, maxScale: 1.07 });
    setShadow(g, true, true);
    return { g, lamps };
  }

  function buildArch() {
    const g = new T.Group();
    const stone = M({ map: tex.stone, color: 0xcbb08a }), stone2 = M({ map: tex.stoneLight, color: 0xd8c09a });
    // 좌우 기둥: 4개의 돌 블록 + 주두
    for (const s of [-1, 1]) {
      const px = s * 3.3;
      for (let i = 0; i < 4; i++) { const b = mesh(new T.BoxGeometry(1.5 - i * 0.06, 1.05, 1.5 - i * 0.06), i % 2 ? stone : stone2, px, 0.55 + i * 1.08, 0); b.rotation.y = (i % 2) * 0.03; g.add(b); }
      g.add(mesh(new T.BoxGeometry(1.86, 0.34, 1.86), stone, px, 4.55, 0));
      g.add(mesh(new T.BoxGeometry(1.66, 0.3, 1.66), stone, px, 4.86, 0));
    }
    // 반원 아치: 토러스 절반 + 쐐기돌
    const arch = mesh(new T.TorusGeometry(3.3, 0.62, 8, 22, Math.PI), stone, 0, 5.0, 0); g.add(arch);
    const archTrim = mesh(new T.TorusGeometry(3.3, 0.7, 6, 22, Math.PI), stone2, 0, 5.0, 0); archTrim.scale.set(1, 1, 0.55); g.add(archTrim);
    // 꼭대기 장식
    g.add(mesh(new T.BoxGeometry(0.6, 1.1, 0.7), stone, 0, 9.05, 0));
    const disc = mesh(new T.CircleGeometry(0.34, 16), new T.MeshBasicMaterial({ color: 0xf0a63c, side: T.DoubleSide }), 0, 9.15, 0.36); g.add(disc);
    // 무너진 수로: 아치에서 오른쪽으로 이어지는 돌 수로 + 기둥
    const aq = new T.Group(); g.add(aq);
    for (let i = 0; i < 3; i++) {
      const x = 5.6 + i * 4.0;
      aq.add(mesh(new T.BoxGeometry(1.1, 3.2, 1.1), stone, x, 1.6, 0));
      aq.add(mesh(new T.BoxGeometry(1.5, 0.3, 1.5), stone2, x, 3.28, 0));
    }
    for (let i = 0; i < 2; i++) {
      const x = 5.6 + i * 4.0, ch = mesh(new T.BoxGeometry(4.1, 0.55, 1.35), stone2, x + 2.0, 3.6, 0); aq.add(ch);
      aq.add(mesh(new T.BoxGeometry(3.8, 0.16, 0.72), M({ color: 0x35281c }), x + 2.0, 3.9, 0));
    }
    // 떨어진 수로 조각
    const fallen = mesh(new T.BoxGeometry(3.2, 0.55, 1.3), stone, 14.6, 0.4, 3.6); fallen.rotation.z = 0.3; fallen.rotation.y = 0.5; aq.add(fallen);
    const fallen2 = mesh(new T.BoxGeometry(1.5, 0.5, 1.2), stone2, 16.2, 0.3, 5.0); fallen2.rotation.z = -0.2; fallen2.rotation.y = -0.4; aq.add(fallen2);
    inkBuild(g, { minR: 0.4, t: 0.06, th: 30, maxScale: 1.05 });
    setShadow(g, true, true);
    return g;
  }

  function buildRuinPillar(height, broken, seed) {
    const r = rng(seed || 7), g = new T.Group();
    const stone = M({ map: tex.stone, color: 0xc2a67c }), stone2 = M({ map: tex.stoneLight, color: 0xd4bc94 }), dark = M({ map: tex.stoneDark, color: 0xc79a80 });
    g.add(mesh(new T.BoxGeometry(1.25, 0.34, 1.25), stone2, 0, 0.17, 0));
    g.add(mesh(new T.BoxGeometry(1.02, 0.26, 1.02), stone, 0, 0.47, 0));
    const body = Math.max(0.8, height - 0.6);
    const col = mesh(new T.CylinderGeometry(0.41, 0.45, body, 10, 1), stone2, 0, 0.6 + body / 2, 0); g.add(col);
    const ring1 = mesh(new T.TorusGeometry(0.45, 0.028, 5, 10), dark, 0, 0.6 + body * 0.32, 0); ring1.rotation.x = Math.PI / 2; g.add(ring1);
    const ring2 = mesh(new T.TorusGeometry(0.43, 0.024, 5, 10), dark, 0, 0.6 + body * 0.68, 0); ring2.rotation.x = Math.PI / 2; g.add(ring2);
    if (!broken) {
      g.add(mesh(new T.CylinderGeometry(0.62, 0.44, 0.34, 10), stone, 0, 0.6 + body + 0.17, 0));
      g.add(mesh(new T.BoxGeometry(1.36, 0.26, 1.36), stone2, 0, 0.6 + body + 0.47, 0));
    } else {
      const top = mesh(new T.CylinderGeometry(0.2, 0.42, 0.5, 10), stone, 0.12, 0.6 + body + 0.08, 0); top.rotation.z = 0.45; g.add(top);
      const chunk = mesh(new T.DodecahedronGeometry(0.3 + r() * 0.15, 0), stone2, -0.7, 0.3, 0.5); chunk.rotation.set(r(), r() * 3, r()); g.add(chunk);
    }
    inkBuild(g, { minR: 0.25, t: 0.05, th: 30, maxScale: 1.06 });
    setShadow(g, true, true);
    return g;
  }

  function buildRuinDais() {
    const g = new T.Group();
    const stone = M({ map: tex.stone, color: 0xc4a87c }), stone2 = M({ map: tex.stoneLight, color: 0xd6be96 }), dark = M({ map: tex.stoneDark, color: 0x9c6e58 });
    g.add(mesh(new T.CylinderGeometry(7.2, 7.6, 0.3, 20), stone2, 0, 0.15, 0));
    g.add(mesh(new T.CylinderGeometry(5.4, 5.7, 0.26, 20), stone, 0, 0.4, 0));
    g.add(mesh(new T.CylinderGeometry(2.6, 2.9, 0.24, 16), stone2, 0, 0.64, 0));
    const ring = mesh(new T.TorusGeometry(4.1, 0.09, 5, 28), dark, 0, 0.56, 0); ring.rotation.x = Math.PI / 2; g.add(ring);
    // 바닥 룬 홈
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; const groove = mesh(new T.BoxGeometry(2.2, 0.03, 0.12), dark, Math.cos(a) * 3.3, 0.545, Math.sin(a) * 3.3); groove.rotation.y = -a; g.add(groove); }
    inkify(g, { minR: 0.55, t: 0.05, maxScale: 1.02 });
    setShadow(g, true, true);
    return g;
  }

  /* v2.5 · 청록빛 봉인 오벨리스크 — 에메랄드/시안(#72f2eb) 결정 기둥 + 얇은 룬 테두리 + 먼 곳에서도 빛나는 빛기둥 */
  const SEAL_TEAL = 0x72f2eb, SEAL_TEAL_ON = 0x9dffe2;
  function buildSeal() {
    const g = new T.Group();
    // 3단 받침: 묵직한 석조 단 위에 결정이 솟는다
    const baseMat = M({ map: tex.stone, color: 0xd8b596 }), baseDark = M({ map: tex.stoneDark, color: 0xa8806a });
    g.add(mesh(new T.BoxGeometry(2.35, 0.34, 2.35), baseMat, 0, 0.17, 0));
    g.add(mesh(new T.BoxGeometry(1.8, 0.3, 1.8), baseDark, 0, 0.49, 0));
    g.add(mesh(new T.CylinderGeometry(0.72, 0.9, 0.24, 8), baseMat, 0, 0.76, 0));
    // 결정 몸체(4각 기둥) + 뾰족한 꼭대기 — 살짝 푸른 빛을 머금은 반투명 결정
    const crysMat = new T.MeshPhongMaterial({ color: 0x7df4ec, emissive: 0x1fb2bc, emissiveIntensity: 1.0, shininess: 110, specular: 0xffffff, transparent: true, opacity: 0.95 });
    const prismG = new T.CylinderGeometry(0.19, 0.5, 3.15, 4, 1); prismG.rotateY(Math.PI / 4);
    const body = mesh(prismG, crysMat, 0, 2.45, 0); g.add(body);
    const tipG = new T.ConeGeometry(0.269, 1.12, 4, 1); tipG.rotateY(Math.PI / 4);
    const tip = mesh(tipG, crysMat, 0, 4.58, 0); g.add(tip);
    // 결정 오벨리스크의 잉크 윤곽선 (뒤집힌 껍질)
    inkHull(body, 1.018); inkHull(tip, 1.022);
    // 결정 내부를 타고 흐르는 밝은 심지
    const coreMat = new T.MeshBasicMaterial({ color: 0x9df6f0, transparent: true, opacity: 0.34, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false });
    g.add(mesh(new T.CylinderGeometry(0.045, 0.13, 3.2, 6), coreMat, 0, 2.5, 0));
    const coreTip = mesh(new T.ConeGeometry(0.085, 0.86, 6), coreMat, 0, 4.6, 0); g.add(coreTip);
    // 얇은 룬 테두리: 바닥 룬 원판 + 기둥을 감싸는 두 겹의 가는 링
    const glyphMat = new T.MeshBasicMaterial({ map: tex.glyph, color: SEAL_TEAL, transparent: true, opacity: 0.7, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
    const gFloor = mesh(new T.PlaneGeometry(3.9, 3.9), glyphMat, 0, 0.92, 0); gFloor.rotation.x = -Math.PI / 2; g.add(gFloor);
    const ringMat = new T.MeshBasicMaterial({ color: SEAL_TEAL, transparent: true, opacity: 0.72, blending: T.AdditiveBlending, depthWrite: false });
    const ringA = mesh(new T.TorusGeometry(0.98, 0.02, 6, 36), ringMat, 0, 1.72, 0); ringA.rotation.x = Math.PI / 2; g.add(ringA);
    const ringB = mesh(new T.TorusGeometry(0.74, 0.016, 6, 30), ringMat, 0, 3.42, 0); ringB.rotation.x = Math.PI / 2; g.add(ringB);
    const halo = new T.Sprite(new T.SpriteMaterial({ map: tex.glow, color: SEAL_TEAL, transparent: true, opacity: 0.42, blending: T.AdditiveBlending, depthWrite: false }));
    halo.position.set(0, 2.7, 0); halo.scale.set(3.8, 5.6, 1); g.add(halo);
    const halo2 = new T.Sprite(new T.SpriteMaterial({ map: tex.glow, color: 0x9ffbf3, transparent: true, opacity: 0.42, blending: T.AdditiveBlending, depthWrite: false }));
    halo2.position.set(0, 4.4, 0); halo2.scale.set(1.7, 1.7, 1); g.add(halo2);
    const light = new T.PointLight(SEAL_TEAL, 0.55, 18, 2); light.position.set(0, 2.4, 0); g.add(light);
    inkify(g, { minR: 0.3, t: 0.045, maxScale: 1.04 });
    setShadow(g, true, true);
    [gFloor, ringA, ringB].forEach((m) => { m.castShadow = false; });
    return { g, glyphMat, ringMat, halo, halo2, light, crysMat, coreMat, ringA, ringB, gFloor };
  }

  function buildStele(seed) {
    const g = new T.Group();
    const stone = M({ map: tex.stoneLight, color: 0xd0b68c }), dark = M({ map: tex.obsidian, color: 0x5a4c3c });
    g.add(mesh(new T.BoxGeometry(1.5, 0.4, 1.0), dark, 0, 0.2, 0));
    const slab = mesh(new T.BoxGeometry(1.15, 2.35, 0.3), stone, 0, 1.55, 0); slab.rotation.z = 0.05; g.add(slab);
    const cap = mesh(new T.CylinderGeometry(0.58, 0.62, 0.3, 10, 1, false, 0, Math.PI), stone, 0, 2.72, 0); cap.rotation.x = Math.PI / 2; cap.rotation.z = Math.PI / 2; g.add(cap);
    // 룬 문장 (발광 청록)
    const runeMat = new T.MeshBasicMaterial({ map: tex.glyphB, color: 0x66d8cc, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
    const rune = mesh(new T.PlaneGeometry(0.82, 0.82), runeMat, 0.035, 1.95, 0.17); rune.rotation.z = -0.05; g.add(rune);
    for (let i = 0; i < 4; i++) { const line = mesh(new T.PlaneGeometry(0.62 - i * 0.06, 0.05), runeMat, 0.035, 1.3 - i * 0.17, 0.17); line.rotation.z = -0.05; g.add(line); }
    const glow = new T.Sprite(new T.SpriteMaterial({ map: tex.glow, color: 0x5ad0c8, transparent: true, opacity: 0.28, blending: T.AdditiveBlending, depthWrite: false }));
    glow.position.set(0, 1.8, 0.3); glow.scale.set(2.6, 2.6, 1); g.add(glow);
    inkBuild(g, { minR: 0.3, t: 0.045, th: 30, maxScale: 1.06 });
    setShadow(g, true, true);
    return { g, runeMat, glow };
  }

  function buildCrystal() {
    const g = new T.Group();
    const m1 = M({ color: 0x8ff2ea, emissive: 0x1f9a96, transparent: true, opacity: 0.94 });
    const m2 = M({ color: 0xffe2a0, emissive: 0xa8661c, transparent: true, opacity: 0.94 });
    const spec = [[0, 1.35, 0, 0.46, 2.5, 0, 0, m1], [0.62, 0.7, 0.25, 0.32, 1.5, 0.36, 0.18, m2], [-0.6, 0.65, -0.2, 0.3, 1.4, -0.36, 0.3, m1]];
    for (const sp of spec) { const c = mesh(new T.ConeGeometry(sp[3], sp[4], 6), sp[7], sp[0], sp[1], sp[2]); c.rotation.z = sp[5]; c.rotation.x = sp[6]; g.add(c); }
    const rockMat = M({ map: tex.stoneDark, color: 0x8a7c68 });
    for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283 + 0.4; const rk = mesh(new T.DodecahedronGeometry(0.3 + (i % 2) * 0.1, 0), rockMat, Math.cos(a) * 0.72, 0.14, Math.sin(a) * 0.72); rk.scale.y = 0.7; rk.rotation.set(i, i * 1.7, 0); g.add(rk); }
    const halo = new T.Sprite(new T.SpriteMaterial({ map: tex.glow, color: 0x6fe0d8, transparent: true, opacity: 0.6, blending: T.AdditiveBlending, depthWrite: false }));
    halo.position.set(0, 1.3, 0); halo.scale.set(4.2, 4.2, 1); g.add(halo);
    const light = new T.PointLight(0x5fd8d0, 0.34, 10, 2); light.position.set(0, 1.4, 0); g.add(light);
    inkify(g, { minR: 0.28, t: 0.04, maxScale: 1.08 });
    return { g, halo, light, mats: [m1, m2] };
  }

  /* ───────── 대장간 화덕 · 모루 · 기록관의 서안 (v2.0) ───────── */
  function buildForge() {
    const g = new T.Group();
    const stone = M({ map: tex.stoneDark, color: 0x8a7760 }), stone2 = M({ map: tex.stone, color: 0xa08a6a });
    // 돌 화덕 몸체 + 굴뚝
    g.add(mesh(new T.BoxGeometry(1.35, 0.95, 1.05), stone, 0, 0.47, 0));
    g.add(mesh(new T.BoxGeometry(1.5, 0.16, 1.2), stone2, 0, 0.97, 0));
    g.add(mesh(new T.BoxGeometry(0.52, 1.5, 0.46), stone, -0.32, 1.65, -0.22));
    g.add(mesh(new T.BoxGeometry(0.64, 0.14, 0.58), stone2, -0.32, 2.44, -0.22));
    // 아궁이 입 + 숯불 + 불꽃 스프라이트
    const mouth = mesh(new T.BoxGeometry(0.62, 0.44, 0.06), M({ color: 0x1a0e08 }), 0.1, 0.42, 0.53); g.add(mouth);
    const coal = mesh(new T.BoxGeometry(0.56, 0.16, 0.1), new T.MeshBasicMaterial({ color: 0xff6a1c }), 0.1, 0.28, 0.55); g.add(coal);
    const flames = [];
    for (let i = 0; i < 2; i++) {
      const s = new T.Sprite(new T.SpriteMaterial({ map: tex.glow, color: i ? 0xff8a28 : 0xffd060, transparent: true, opacity: 0.85 - i * 0.15, blending: T.AdditiveBlending, depthWrite: false }));
      s.position.set(0.1 + (i - 0.5) * 0.12, 0.52 + i * 0.06, 0.6); s.scale.set(0.85 - i * 0.14, 1.05 - i * 0.14, 1); g.add(s); flames.push(s);
    }
    const halo = new T.Sprite(new T.SpriteMaterial({ map: tex.glow, color: 0xff9a3c, transparent: true, opacity: 0.5, blending: T.AdditiveBlending, depthWrite: false })); halo.position.set(0.1, 0.55, 0.5); halo.scale.set(2.4, 2.4, 1); g.add(halo);
    const light = new T.PointLight(0xff8a3a, 0.55, 11, 2); light.position.set(0.1, 0.75, 0.75); g.add(light);
    // 풀무(가죽 주머니 + 나무 손잡이)
    const bel = new T.Group(); bel.position.set(-0.95, 0.55, 0.35); g.add(bel);
    const bag = mesh(new T.SphereGeometry(0.26, 10, 8), M({ map: tex.cloth, color: 0x6a4526 }), 0, 0, 0); bag.scale.set(0.8, 0.62, 1.25); bel.add(bag);
    const bput = mesh(new T.CylinderGeometry(0.03, 0.045, 0.9, 6), M({ map: tex.steel, color: 0x5a5650 }), 0.34, 0.1, 0.25); bput.rotation.z = 1.15; bput.rotation.y = -0.5; bel.add(bput);
    bel.add(mesh(new T.CylinderGeometry(0.03, 0.035, 0.44, 6), M({ map: tex.wood, color: 0x8a6a44 }), 0, 0.26, -0.32));
    bel.rotation.y = 0.35;
    inkBuild(g, { minR: 0.24, t: 0.045, th: 30, maxScale: 1.07 });
    setShadow(g, true, true); flames.forEach((f) => { f.castShadow = false; }); halo.castShadow = false; light.castShadow = false;
    return { g, flames, halo, light, coal };
  }
  function buildAnvil() {
    const g = new T.Group();
    const stump = M({ map: tex.wood, color: 0x6f5234 });
    g.add(mesh(new T.CylinderGeometry(0.3, 0.34, 0.46, 10), stump, 0, 0.23, 0));
    const iron = M({ map: tex.steel, color: 0x5e5b58, emissive: 0x161514 });
    g.add(mesh(new T.BoxGeometry(0.32, 0.12, 0.3), iron, 0, 0.52, 0));
    g.add(mesh(new T.BoxGeometry(0.72, 0.16, 0.26), iron, 0, 0.66, 0));
    const horn = mesh(new T.ConeGeometry(0.11, 0.36, 8), iron, 0.5, 0.66, 0); horn.rotation.z = -Math.PI / 2; g.add(horn);
    g.add(mesh(new T.BoxGeometry(0.28, 0.1, 0.24), iron, 0, 0.79, 0));
    // 담금질 물통
    const tub = mesh(new T.CylinderGeometry(0.24, 0.2, 0.3, 10), M({ map: tex.wood, color: 0x5a4128 }), -0.62, 0.15, 0.2); g.add(tub);
    const water = mesh(new T.CircleGeometry(0.2, 12), M({ color: 0x62c6cc, emissive: 0x124c54 }), -0.62, 0.285, 0.2); water.rotation.x = -Math.PI / 2; g.add(water);
    // 무기 거치대 (완성된 칼 두 자루)
    const rack = new T.Group(); rack.position.set(0.35, 0, -0.5); rack.rotation.y = 0.5; g.add(rack);
    const wood = M({ map: tex.wood, color: 0x8a6a44 });
    for (const sx of [-0.34, 0.34]) rack.add(mesh(new T.CylinderGeometry(0.03, 0.035, 1.05, 6), wood, sx, 0.52, 0));
    rack.add(mesh(new T.CylinderGeometry(0.025, 0.025, 0.8, 6), wood, 0, 0.92, 0));
    for (const sx of [-0.12, 0.14]) { const bl = mesh(new T.BoxGeometry(0.075, 0.72, 0.016), M({ color: 0xcdd2d8 }), sx, 0.62, 0.02); bl.rotation.z = sx * 0.5; rack.add(bl); rack.add(mesh(new T.BoxGeometry(0.16, 0.03, 0.04), M({ map: tex.brass, color: 0xd2a24e }), sx, 0.27, 0.02)); }
    inkBuild(g, { minR: 0.16, t: 0.035, th: 30, maxScale: 1.08 });
    setShadow(g, true, true); water.castShadow = false;
    return { g };
  }
  function buildStudy() {
    const g = new T.Group();
    const wood = M({ map: tex.wood, color: 0x8a6a44 });
    // 낮은 서안 + 두루마리 · 먹물병 · 등롱
    g.add(mesh(new T.BoxGeometry(1.15, 0.07, 0.58), wood, 0, 0.36, 0));
    for (const sx of [-0.48, 0.48]) for (const sz of [-0.2, 0.2]) g.add(mesh(new T.BoxGeometry(0.07, 0.34, 0.07), wood, sx, 0.17, sz));
    const paper = M({ map: tex.cloth, color: 0xf6ecd2, side: T.DoubleSide });
    const open = mesh(new T.PlaneGeometry(0.62, 0.4, 3, 2), paper, -0.12, 0.405, 0.02); open.rotation.x = -Math.PI / 2; g.add(open);
    for (let i = 0; i < 3; i++) { const sc = mesh(new T.CylinderGeometry(0.04, 0.04, 0.44, 7), i % 2 ? paper : M({ map: tex.cloth, color: 0xd8bc84 }), 0.36, 0.43, -0.14 + i * 0.12); sc.rotation.x = Math.PI / 2; g.add(sc); }
    const ink = mesh(new T.CylinderGeometry(0.055, 0.065, 0.1, 8), M({ map: tex.obsidian, color: 0x2c2a2a }), -0.48, 0.45, -0.16); g.add(ink);
    const lampG = new T.Group(); lampG.position.set(0.48, 0.4, -0.2); g.add(lampG);
    lampG.add(mesh(new T.CylinderGeometry(0.02, 0.03, 0.34, 6), M({ map: tex.brass, color: 0xc79a4c }), 0, 0.17, 0));
    lampG.add(mesh(new T.SphereGeometry(0.11, 8, 6), new T.MeshBasicMaterial({ color: 0xffd68a }), 0, 0.4, 0));
    const ls = new T.Sprite(new T.SpriteMaterial({ map: tex.glow, color: 0xffc46a, transparent: true, opacity: 0.6, blending: T.AdditiveBlending, depthWrite: false })); ls.position.set(0, 0.4, 0); ls.scale.set(1.2, 1.2, 1); lampG.add(ls);
    // 스크롤 꽂이 선반
    const shelf = new T.Group(); shelf.position.set(-0.86, 0, -0.06); shelf.rotation.y = 0.25; g.add(shelf);
    shelf.add(mesh(new T.BoxGeometry(0.5, 0.05, 0.34), wood, 0, 0.62, 0)); shelf.add(mesh(new T.BoxGeometry(0.5, 0.05, 0.34), wood, 0, 0.98, 0));
    for (const sx of [-0.21, 0.21]) shelf.add(mesh(new T.BoxGeometry(0.05, 1.0, 0.05), wood, sx, 0.5, 0));
    for (let i = 0; i < 4; i++) shelf.add(mesh(new T.CylinderGeometry(0.04, 0.04, 0.32, 7), i % 2 ? paper : M({ map: tex.cloth, color: 0xc8a86a }), -0.15 + i * 0.1, 0.85, 0));
    inkBuild(g, { minR: 0.2, t: 0.035, th: 30, maxScale: 1.08 });
    setShadow(g, true, true); ls.castShadow = false;
    return { g, lamp: lampG };
  }

  /* ───────── 월드 조립 ───────── */
  function buildWorld(scene) {
    initTextures();
    const sky = buildSky(scene);
    const terrain = buildTerrain(scene);

    const lights = {};
    lights.hemi = new T.HemisphereLight(0xfff1e0, 0xd9998a, 0.26); scene.add(lights.hemi);
    lights.sun = new T.DirectionalLight(0xfff3da, 0.74); lights.sun.position.set(50, 80, 32); scene.add(lights.sun); scene.add(lights.sun.target);
    lights.amb = new T.AmbientLight(0xf0c4ae, 0.1); scene.add(lights.amb);
    // 역광 림 라이트 — 해 반대편에서 차가운 빛을 비춰 캐릭터·구조물의 윤곽을 살린다
    lights.rim = new T.DirectionalLight(0xb9d0ff, 0.14); scene.add(lights.rim); scene.add(lights.rim.target);
    lights.sun.castShadow = true; lights.sun.shadow.mapSize.set(1024, 1024);
    const sc = lights.sun.shadow.camera; sc.left = -30; sc.right = 30; sc.top = 30; sc.bottom = -30; sc.near = 1; sc.far = 170;
    lights.sun.shadow.bias = -0.0008;
    sc.updateProjectionMatrix();

    const colliders = [];   // {x,z,r}
    const camBlockers = []; // 카메라 전용 3D 장애물 {x,z,r,y0,y1} — 카메라가 돌기둥·비석·천막 안으로 파고들지 않게
    const CB = (x, z, r, y0, y1) => { camBlockers.push({ x, z, r, y0, y1 }); };
    const interact = [];    // {id,kind,x,z,r,label,data}
    const updateList = [];  // (dt,t)=>void

    const campY = SITES[0].y;
    const camp = new T.Group(); camp.position.set(0, campY, 0); scene.add(camp);
    const C = (x, z) => new T.Vector3(x, 0, z); // 캠프 내부 좌표(로컬 y=0 지면)

    /* ── 개울가 오아시스 ── */
    const pond = new T.Group(); pond.position.set(11.5, 0, -10.5); camp.add(pond);
    const wet = mesh(new T.CircleGeometry(10.5, 28), M({ color: 0xa9824e }), 0, 0.035, 0); wet.rotation.x = -Math.PI / 2; pond.add(wet);
    const bank = mesh(new T.TorusGeometry(7.6, 0.55, 6, 28), M({ map: tex.sand, color: 0xc9a674 }), 0, 0.05, 0); bank.rotation.x = Math.PI / 2; bank.scale.z = 0.35; pond.add(bank);
    const waterMat = M({ map: tex.ripple, color: 0x86e0dc, emissive: 0x16606b, transparent: true, opacity: 0.92 });
    const water = mesh(new T.CircleGeometry(7.4, 32), waterMat, 0, 0.1, 0); water.rotation.x = -Math.PI / 2; pond.add(water);
    // 물 위 연꽃 잎 몇 점
    for (let i = 0; i < 6; i++) { const a = i * 1.13, rr = 2.2 + (i % 3) * 1.3; const pad = mesh(new T.CircleGeometry(0.42, 10), M({ color: 0x3f7d4a, side: T.DoubleSide }), Math.cos(a) * rr, 0.115, Math.sin(a) * rr); pad.rotation.x = -Math.PI / 2; pond.add(pad); }
    colliders.push({ x: 11.5, z: -10.5, r: 7.9, soft: true });
    updateList.push((dt) => { tex.ripple.offset.x += dt * 0.018; tex.ripple.offset.y += dt * 0.012; water.position.y = 0.1 + Math.sin(performance.now() * 0.0012) * 0.025; });

    /* ── 야자수 5그루 (물가 주변 + 캠프 가장자리) ── */
    const palms = [[4.6, -14.2, 2], [18.4, -6.0, 5], [17.2, -16.6, 9], [8.0, -19.2, 4], [-9.5, 8.4, 7]];
    for (const p of palms) {
      const px = p[0], pz = p[1];
      // 캠프 로컬 좌표 → 월드 좌표계 지면 높이 근사(캠프 평탄 반경 밖이면 DUNE.h)
      const wx = px, wz = pz, wy = h(wx, wz) - campY;
      const palm = buildPalm(p[2]); palm.position.set(px, wy, pz); palm.rotation.y = p[2] * 1.3; camp.add(palm);
      colliders.push({ x: wx, z: wz, r: 0.5 });
      CB(wx, wz, 0.42, wy + campY - 0.2, wy + campY + 6.8);
    }

    /* ── 천막 3채 ── */
    const tents = [
      { x: -7.6, z: -6.4, ry: 0.55, c: 0x9a3f2a, t: 0xe2b25e },
      { x: -1.2, z: -11.4, ry: 0.08, c: 0x2f5f6e, t: 0xd9a858 },
      { x: 5.0, z: 7.8, ry: 3.55, c: 0x7a5a2c, t: 0xc9603a },
    ];
    const flags = [];
    for (const tn of tents) {
      const tent = buildTent(tn.c, tn.t);
      tent.g.position.set(tn.x, h(tn.x, tn.z) - campY, tn.z); tent.g.rotation.y = tn.ry; camp.add(tent.g);
      flags.push(tent.flag);
      colliders.push({ x: tn.x, z: tn.z, r: 2.7 });
      { const gy = h(tn.x, tn.z); // 원뿔 천막을 높이별 원통 4단으로 근사
        CB(tn.x, tn.z, 2.5, gy - 0.2, gy + 1.25); CB(tn.x, tn.z, 2.0, gy + 1.25, gy + 2.45);
        CB(tn.x, tn.z, 1.2, gy + 2.45, gy + 4.0); CB(tn.x, tn.z, 0.55, gy + 4.0, gy + 4.6); }
    }

    /* ── 고대 석조 아치 + 무너진 수로 (캠프 서쪽) ── */
    const arch = buildArch(); arch.position.set(-19.5, h(-19.5, -1.5) - campY, -2.0); arch.rotation.y = 0.42; camp.add(arch);
    colliders.push({ x: -19.5 + 3.3 * Math.cos(0.42), z: -2.0 - 3.3 * Math.sin(0.42), r: 1.15 });
    colliders.push({ x: -19.5 - 3.3 * Math.cos(0.42), z: -2.0 + 3.3 * Math.sin(0.42), r: 1.15 });
    for (let i = 0; i < 3; i++) { const lx = 5.6 + i * 4.0; colliders.push({ x: -19.5 + lx * Math.cos(0.42), z: -2.0 - lx * Math.sin(0.42), r: 0.9 }); }
    { // 아치 기둥 · 반원 링 · 수로 기둥/상판을 카메라 장애물로 등록
      const aX = -19.5, aZ = -2.0, aY = h(-19.5, -1.5), c42 = Math.cos(0.42), s42 = Math.sin(0.42);
      for (const sx of [-1, 1]) CB(aX + sx * 3.3 * c42, aZ - sx * 3.3 * s42, 1.12, aY - 0.2, aY + 10.0);
      for (const deg of [30, 60, 90, 120, 150]) { const a = deg * Math.PI / 180, lx = 3.3 * Math.cos(a), ly = 5.0 + 3.3 * Math.sin(a); CB(aX + lx * c42, aZ - lx * s42, 0.68, aY + ly - 0.7, aY + ly + 0.7); }
      for (let i = 0; i < 3; i++) { const lx = 5.6 + i * 4.0, wx = aX + lx * c42, wz = aZ - lx * s42; CB(wx, wz, 0.82, h(wx, wz) - 0.2, h(wx, wz) + 4.3); }
      for (let i = 0; i < 2; i++) { const cxs = 5.6 + i * 4.0 + 2.0; for (const off of [-1.4, 0, 1.4]) { const lx = cxs + off, wx = aX + lx * c42, wz = aZ - lx * s42; CB(wx, wz, 0.8, aY + 3.25, aY + 4.25); } }
    }

    /* ── 모닥불 (휴식·회복·세이브) ── */
    const fire = buildCampfire(); fire.g.position.set(0.5, 0, 3.2); camp.add(fire.g);
    colliders.push({ x: 0.5, z: 3.2, r: 0.95, soft: true });
    interact.push({ id: 'fire', kind: 'fire', x: 0.5, z: 3.2, r: 3.6, label: '모닥불에서 쉬기', data: fire });
    // 화덕 주변 통나무 의자 2개
    const logMat = M({ map: tex.wood, color: 0x8f6a42 });
    for (const s of [[-2.4, 4.3, 0.5], [2.9, 2.6, -0.3]]) { const lg = mesh(new T.CylinderGeometry(0.34, 0.36, 1.7, 10), logMat, s[0], 0.33, s[1]); lg.rotation.z = Math.PI / 2; lg.rotation.y = s[2]; camp.add(lg); colliders.push({ x: s[0], z: s[1], r: 0.7 }); }
    updateList.push((dt, t) => {
      for (let i = 0; i < fire.flames.length; i++) { const f = fire.flames[i]; const k = 1 + Math.sin(t * (7 + i * 2.3) + i * 1.7) * 0.12; f.scale.set((2.05 - i * 0.34) * k, (2.6 - i * 0.34) * (0.9 + 0.2 * Math.sin(t * 9 + i)), 1); }
      fire.light.intensity = 1.0 + Math.sin(t * 11) * 0.12 + Math.sin(t * 17.3) * 0.08;
      if (fire.g.userData.halo) fire.g.userData.halo.material.opacity = 0.34 + Math.sin(t * 5.2) * 0.07;
      fire.ember.material.color.setHSL(0.045 + Math.sin(t * 5) * 0.01, 1, 0.45 + Math.sin(t * 13) * 0.06);
    });

    /* ── 상인 NPC + 좌판 (캠프 동쪽) ── */
    const stall = buildStall(); stall.g.position.set(7.0, 0, 4.0); stall.g.rotation.y = -2.45; camp.add(stall.g);
    const merch = buildMerchant(); merch.g.position.set(7.0 - 0.4 * Math.cos(0.7) * 0.0, 0, 4.0); merch.g.position.set(6.2, 0, 3.2); merch.g.rotation.y = 2.35; camp.add(merch.g);
    colliders.push({ x: 7.0, z: 4.0, r: 1.5 });
    colliders.push({ x: 6.2, z: 3.2, r: 0.55 });
    CB(7.0, 4.0, 1.45, campY - 0.2, campY + 3.0); CB(6.2, 3.2, 0.5, campY - 0.2, campY + 2.15);
    // 행상인 머리 위 상호작용 표식 (은은하게 떠오르는 황동 다이아몬드)
    const markG = new T.Group(); markG.position.set(6.2, 2.42, 3.2); camp.add(markG);
    const markD = mesh(new T.OctahedronGeometry(0.085, 0), new T.MeshBasicMaterial({ color: 0xffd88a }), 0, 0, 0); markD.scale.y = 1.35; markG.add(markD);
    const markRing = mesh(new T.TorusGeometry(0.2, 0.012, 5, 18), new T.MeshBasicMaterial({ color: 0xffc46a, transparent: true, opacity: 0.7 }), 0, 0, 0); markRing.rotation.x = Math.PI / 2; markG.add(markRing);
    const markGlow = new T.Sprite(new T.SpriteMaterial({ map: tex.glow, color: 0xffc46a, transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false })); markGlow.scale.set(1.15, 1.15, 1); markG.add(markGlow);
    updateList.push((dt, t) => { markG.position.y = 2.42 + Math.sin(t * 1.8) * 0.08; markD.rotation.y = t * 1.1; markRing.rotation.z = t * 0.8; markGlow.material.opacity = 0.42 + Math.sin(t * 2.4) * 0.14; });
    interact.push({ id: 'shop', kind: 'shop', x: 6.9, z: 4.6, r: 3.4, label: '행상인과 거래하기', data: merch });
    updateList.push((dt, t) => { merch.head.rotation.y = Math.sin(t * 0.7) * 0.22; merch.head.position.y = 1.62 + Math.sin(t * 1.9) * 0.012; merch.pendant.rotation.y = t * 1.2; });

    /* ── v2.0 · 퀘스트 NPC 3인 + 새 천막/소품 ── */
    const npcs = {};
    function placeNpc(id, kind, x, z, ry, label) {
      const obj = KC.buildNpc(kind);
      const wy = h(x, z) - campY;
      obj.g.position.set(x, wy, z); obj.g.rotation.y = ry; camp.add(obj.g);
      colliders.push({ x, z, r: 0.5 }); CB(x, z, 0.45, wy + campY - 0.2, wy + campY + 2.1);
      npcs[id] = { id, x, z, y: wy + campY, markY: obj.markY, obj };
      updateList.push((dt, t) => obj.animate(dt, t, {}));
      if (label) interact.push({ id: 'npc_' + id, kind: 'npc', npc: id, x, z, r: 3.1, label, data: obj });
      return obj;
    }
    // 1) 장로 할림 — 모닥불 곁
    placeNpc('elder', 'elder', -2.9, 0.9, 0.98, '장로 할림과 이야기하기');
    {
      const rug = mesh(new T.PlaneGeometry(2.9, 2.0, 6, 4), M({ map: tex.cloth, color: 0x8a3a2a, side: T.DoubleSide }), -2.6, 0.045, 1.3); rug.rotation.x = -Math.PI / 2; rug.rotation.z = 0.18; camp.add(rug);
      const rug2 = mesh(new T.PlaneGeometry(2.0, 1.2, 4, 3), M({ map: tex.cloth, color: 0x2f6a66, side: T.DoubleSide }), -2.6, 0.055, 1.3); rug2.rotation.x = -Math.PI / 2; rug2.rotation.z = 0.18; camp.add(rug2);
      const cush = mesh(new T.CylinderGeometry(0.36, 0.4, 0.16, 10), M({ map: tex.cloth, color: 0xc8a05a }), -3.45, 0.1, 1.9); camp.add(cush);
      // 작은 황동 화로 등롱
      const lampBase = mesh(new T.CylinderGeometry(0.1, 0.16, 0.5, 8), M({ map: tex.obsidian, color: 0x4a4038 }), -4.3, 0.25, -0.3); camp.add(lampBase);
      const lampGlow = mesh(new T.SphereGeometry(0.11, 8, 6), new T.MeshBasicMaterial({ color: 0xffd27a }), -4.3, 0.58, -0.3); camp.add(lampGlow);
      const lgs = new T.Sprite(new T.SpriteMaterial({ map: tex.glow, color: 0xffb44a, transparent: true, opacity: 0.6, blending: T.AdditiveBlending, depthWrite: false })); lgs.position.set(-4.3, 0.58, -0.3); lgs.scale.set(1.3, 1.3, 1); camp.add(lgs);
      updateList.push((dt, t) => { lgs.material.opacity = 0.45 + Math.sin(t * 3.1) * 0.14; });
      colliders.push({ x: -4.3, z: -0.3, r: 0.25 });
    }
    // 2) 대장장이 무나 — 화덕·모루 천막 (캠프 남서쪽)
    const forgeTent = buildTent(0x4a3528, 0xd06a2a);
    forgeTent.g.position.set(-10.2, h(-10.2, 9.6) - campY, 9.6); forgeTent.g.rotation.y = 2.2; camp.add(forgeTent.g); flags.push(forgeTent.flag);
    colliders.push({ x: -10.2, z: 9.6, r: 2.6 });
    { const gy = h(-10.2, 9.6); CB(-10.2, 9.6, 2.5, gy - 0.2, gy + 1.25); CB(-10.2, 9.6, 2.0, gy + 1.25, gy + 2.45); CB(-10.2, 9.6, 1.2, gy + 2.45, gy + 4.0); CB(-10.2, 9.6, 0.55, gy + 4.0, gy + 4.6); }
    const forge = buildForge(); forge.g.position.set(-8.1, h(-8.1, 7.2) - campY, 7.2); forge.g.rotation.y = 2.25; camp.add(forge.g);
    colliders.push({ x: -8.1, z: 7.2, r: 0.95 }); { const fy = h(-8.1, 7.2); CB(-8.1, 7.2, 0.9, fy - 0.2, fy + 1.1); CB(-8.4, 7.5, 0.4, fy + 1.1, fy + 2.5); }
    updateList.push((dt, t) => {
      for (let i = 0; i < forge.flames.length; i++) { const k = 1 + Math.sin(t * (7.5 + i * 2.1)) * 0.16; forge.flames[i].scale.set((0.85 - i * 0.14) * k, (1.05 - i * 0.14) * (0.9 + 0.2 * Math.sin(t * 8.4 + i)), 1); }
      forge.light.intensity = 0.55 + Math.sin(t * 10.5) * 0.1; forge.halo.material.opacity = 0.42 + Math.sin(t * 4.6) * 0.08;
      forge.coal.material.color.setHSL(0.045 + Math.sin(t * 4.4) * 0.01, 1, 0.45 + Math.sin(t * 12) * 0.06);
    });
    const anvil = buildAnvil(); anvil.g.position.set(-4.9, h(-4.9, 7.6) - campY, 7.6); anvil.g.rotation.y = -0.5; camp.add(anvil.g);
    colliders.push({ x: -4.9, z: 7.6, r: 0.62 }); { const ay = h(-4.9, 7.6); CB(-4.9, 7.6, 0.55, ay - 0.2, ay + 1.1); }
    placeNpc('muna', 'muna', -6.2, 7.8, 2.25, '대장장이 무나와 이야기하기');
    // 3) 기록관 야신 — 오아시스 물가 천막 (캠프 동쪽)
    const scribeTent = buildTent(0x2a4a6a, 0x3aa39c);
    scribeTent.g.position.set(17.6, h(17.6, -1.4) - campY, -1.4); scribeTent.g.rotation.y = -2.55; camp.add(scribeTent.g); flags.push(scribeTent.flag);
    colliders.push({ x: 17.6, z: -1.4, r: 2.6 });
    { const gy = h(17.6, -1.4); CB(17.6, -1.4, 2.5, gy - 0.2, gy + 1.25); CB(17.6, -1.4, 2.0, gy + 1.25, gy + 2.45); CB(17.6, -1.4, 1.2, gy + 2.45, gy + 4.0); CB(17.6, -1.4, 0.55, gy + 4.0, gy + 4.6); }
    const study = buildStudy(); study.g.position.set(15.4, h(15.4, -3.7) - campY, -3.7); study.g.rotation.y = -1.35; camp.add(study.g);
    colliders.push({ x: 15.4, z: -3.7, r: 0.7 }); { const sy = h(15.4, -3.7); CB(15.4, -3.7, 0.62, sy - 0.2, sy + 1.15); }
    placeNpc('yasin', 'yasin', 14.4, -2.2, -1.42, '기록관 야신과 이야기하기');
    // 물가 돌계단 (기록관 자리 옆 작은 포구)
    { const steps = new T.Group(); steps.position.set(13.2, h(13.2, -5.2) - campY, -5.2); steps.rotation.y = -0.75; camp.add(steps);
      for (let i = 0; i < 3; i++) steps.add(mesh(new T.BoxGeometry(1.4 - i * 0.2, 0.16, 0.5), M({ map: tex.stoneLight, color: 0xcdb792 }), 0, 0.08 + i * 0.0, i * 0.46)); }

    /* ── 깃발 펄럭임 ── */
    updateList.push((dt, t) => { for (const f of flags) { f.rotation.y = Math.sin(t * 2.3 + f.id) * 0.35; f.rotation.z = Math.sin(t * 3.1) * 0.08; } });

    /* ── 유적 3곳: 봉인 비석 + 무너진 기둥들 ── */
    const seals = [];
    const sealDefs = [
      { site: SITES[1], name: '서쪽 봉인', ring: 11, pillars: [[-6.5, -5.0, 4.4, 0], [6.8, -4.6, 2.3, 1], [-7.2, 4.2, 1.8, 1], [6.4, 5.6, 4.2, 0], [-0.5, -8.4, 2.0, 1], [1.2, 8.6, 3.4, 0]] },
      { site: SITES[2], name: '북동 봉인', ring: 11, pillars: [[-6.0, 5.2, 4.3, 0], [6.6, 4.4, 3.6, 0], [-7.0, -3.8, 2.1, 1], [6.2, -5.6, 1.5, 1], [0.4, -8.6, 2.7, 1], [-0.8, 8.4, 4.0, 0]] },
      { site: SITES[3], name: '남쪽 봉인', ring: 11, pillars: [[-6.4, -4.4, 3.9, 0], [6.2, -5.0, 2.4, 1], [-6.8, 5.0, 1.7, 1], [6.8, 4.8, 4.4, 0], [-0.2, -8.2, 3.2, 0], [0.6, 8.8, 1.9, 1]] },
    ];
    sealDefs.forEach((sd, idx) => {
      const s = sd.site, g = new T.Group(); g.position.set(s.x, s.y, s.z); scene.add(g);
      g.add(buildRuinDais());
      const seal = buildSeal(); g.add(seal.g); seal.g.position.y = 0.72; colliders.push({ x: s.x, z: s.z, r: 1.25 });
      CB(s.x, s.z, 1.15, s.y - 0.2, s.y + 6.2);
      // 아직 깨우지 않은 봉인에서 하늘로 솟는 빛기둥 (먼 곳에서도 목표가 보인다)
      const beamG = new T.Group(); beamG.position.set(s.x, s.y, s.z); scene.add(beamG);
      const beamOuter = new T.Mesh(new T.CylinderGeometry(0.42, 1.1, 46, 14, 1, true), new T.MeshBasicMaterial({ color: 0x63e6e0, transparent: true, opacity: 0.10, depthWrite: false, side: T.DoubleSide, fog: false }));
      beamOuter.position.y = 23.2; beamG.add(beamOuter);
      const beamInner = new T.Mesh(new T.CylinderGeometry(0.14, 0.38, 44, 12, 1, true), new T.MeshBasicMaterial({ color: 0x45d6d2, transparent: true, opacity: 0.22, depthWrite: false, side: T.DoubleSide, fog: false }));
      beamInner.position.y = 22.2; beamG.add(beamInner);
      const beamCore = new T.Mesh(new T.CylinderGeometry(0.05, 0.10, 16, 8, 1, true), new T.MeshBasicMaterial({ color: 0xd6fffb, transparent: true, opacity: 0.5, depthWrite: false, side: T.DoubleSide, fog: false }));
      beamCore.position.y = 9.4; beamG.add(beamCore);
      sd.pillars.forEach((p, i) => { const pil = buildRuinPillar(p[2], !!p[3], 20 + idx * 13 + i * 3); pil.position.set(p[0], 0.3, p[1]); pil.rotation.y = i * 0.8; g.add(pil); colliders.push({ x: s.x + p[0], z: s.z + p[1], r: 0.85 }); CB(s.x + p[0], s.z + p[1], 0.72, s.y - 0.2, s.y + p[2] + 1.05); });
      // 주변 잔해 블록
      const rubbleMat = M({ map: tex.stone, color: 0xb59a72 });
      const rr = rng(70 + idx);
      for (let i = 0; i < 9; i++) { const a = rr() * 6.283, d = 7.8 + rr() * 3.5; const b = mesh(new T.BoxGeometry(0.8 + rr() * 0.9, 0.5 + rr() * 0.4, 0.7 + rr() * 0.6), rubbleMat, Math.cos(a) * d, 0.22, Math.sin(a) * d); b.rotation.set(rr() * 0.4, rr() * 3, rr() * 0.4); g.add(b); }
      // 두 번째 기둥 배열 (바깥쪽)
      const outer = buildRuinPillar(2.8, true, 55 + idx); outer.position.set(15.5, h(s.x + 15.5, s.z) - s.y, 2); g.add(outer);
      CB(s.x + 15.5, s.z + 2, 0.6, h(s.x + 15.5, s.z) - 0.2, h(s.x + 15.5, s.z) + 3.5);
      const sealState = { def: sd, worldX: s.x, worldZ: s.z, worldY: s.y, seal, glyphMat: seal.glyphMat, ringMat: seal.ringMat, halo: seal.halo, halo2: seal.halo2, light: seal.light, crysMat: seal.crysMat, coreMat: seal.coreMat, gFloor: seal.gFloor, ringA: seal.ringA, ringB: seal.ringB, beamG, beamOuter, beamInner, beamCore, active: false, pos: new T.Vector3(s.x, s.y + 0.72, s.z) };
      seals.push(sealState);
      interact.push({ id: 'seal' + idx, kind: 'seal', x: s.x, z: s.z, r: 4.6, label: sd.name + ' 조사하기', data: sealState });
      updateList.push((dt, t) => {
        const on = sealState.active;
        const c = on ? SEAL_TEAL_ON : SEAL_TEAL;
        const pulse = 0.86 + Math.sin(t * 1.7 + idx * 1.3) * 0.14;
        sealState.glyphMat.color.setHex(c).offsetHSL(0, 0, Math.sin(t * 2.2 + idx) * 0.06);
        sealState.glyphMat.opacity = (on ? 0.9 : 0.62) * pulse;
        sealState.ringMat.color.setHex(c);
        sealState.ringMat.opacity = (on ? 0.85 : 0.6) * pulse;
        sealState.halo.material.color.setHex(c);
        sealState.halo.material.opacity = (on ? 0.34 : 0.26) * pulse;
        sealState.halo2.material.opacity = (0.24 + Math.sin(t * 4.1 + idx) * 0.1) * (on ? 1.1 : 0.8);
        sealState.crysMat.emissive.setHex(on ? 0x25c8a8 : 0x16a8b4);
        sealState.crysMat.color.setHex(on ? 0x8dffe0 : 0x7df4ec);
        sealState.light.color.setHex(c); sealState.light.intensity = (on ? 0.72 : 0.5) + Math.sin(t * 3.3 + idx) * 0.08;
        sealState.gFloor.rotation.z = t * 0.14 + idx;
        sealState.ringA.rotation.z = t * 0.35; sealState.ringB.rotation.z = -t * 0.5;
        sealState.ringA.position.y = 1.72 + Math.sin(t * 1.3 + idx) * 0.06; sealState.ringB.position.y = 3.42 + Math.sin(t * 1.1 + idx + 1) * 0.06;
        sealState.beamG.visible = !on;
        if (!on) {
          sealState.beamOuter.material.opacity = 0.085 * pulse; sealState.beamInner.material.opacity = 0.19 * pulse; sealState.beamCore.material.opacity = 0.42 * pulse;
          sealState.beamOuter.rotation.y = t * 0.12; sealState.beamInner.rotation.y = -t * 0.2;
        }
      });
    });

    /* ── 태양 결정 광맥 6곳 ── */
    const crystals = [];
    const crystalSpots = [[-16, 15], [24, 16], [-34, 8], [34, -12], [-30, -30], [28, 46]];
    crystalSpots.forEach((cs, i) => {
      const [cx, cz] = cs, cy = h(cx, cz);
      const cr = buildCrystal(); cr.g.position.set(cx, cy, cz); cr.g.rotation.y = i * 1.7; scene.add(cr.g);
      colliders.push({ x: cx, z: cz, r: 0.85 }); CB(cx, cz, 0.8, cy - 0.2, cy + 2.9);
      const state = { idx: i, x: cx, z: cz, y: cy, g: cr.g, halo: cr.halo, light: cr.light, scale: 1, respawn: 0 };
      crystals.push(state);
      interact.push({ id: 'crystal' + i, kind: 'crystal', x: cx, z: cz, r: 2.6, label: '태양 결정 채굴하기', data: state });
    });
    updateList.push((dt, t) => {
      for (const c of crystals) {
        const target = c.respawn > 0 ? 0.12 : 1;
        c.scale += (target - c.scale) * Math.min(1, dt * 4);
        c.g.scale.setScalar(c.scale);
        c.g.rotation.y += dt * 0.25;
        c.halo.material.opacity = (0.45 + Math.sin(t * 2.4 + c.idx) * 0.15) * c.scale;
        c.light.intensity = 0.34 * c.scale;
      }
    });

    /* ── 고대 비석 3기 (세계관 조각) ── */
    const steles = [];
    const steleSpots = [
      { x: 13.5, z: 13.5, ry: -0.4, id: 'stele0', title: '첫 번째 비석 — 두 태양의 아이', text: '태양이 둘이었던 시절, 사구는 강을 품었다.\n하나가 기울자 강은 모래가 되고, 사람들은 물을 따라 걷기 시작했다.\n그들이 남긴 첫 번째 약속은 —— 목마름을 서로 나누는 일.' },
      { x: -36.5, z: -27.0, ry: 0.5, id: 'stele1', title: '두 번째 비석 — 잠든 파수꾼', text: '우리는 봉인을 지키려 기계를 세웠다.\n기계는 잊지 않았고, 우리는 잊었다.\n지금 유적을 도는 것은 유산이 아니라, 끝나지 않은 명령이다.' },
      { x: 41.5, z: -20.0, ry: -0.9, id: 'stele2', title: '세 번째 비석 — 순례자의 길', text: '물 한 통과 망토 한 벌이면 사구를 건널 수 있다.\n단, 해가 둘이 함께 질 때는 모래폭풍이 길을 삼킨다.\n돌아오는 자에게 오아시스의 불은 언제나 꺼지지 않는다.' },
    ];
    steleSpots.forEach((sp, i) => {
      const sy = h(sp.x, sp.z);
      const st = buildStele(30 + i); st.g.position.set(sp.x, sy, sp.z); st.g.rotation.y = sp.ry; scene.add(st.g);
      colliders.push({ x: sp.x, z: sp.z, r: 0.75 }); CB(sp.x, sp.z, 0.68, sy - 0.2, sy + 3.25);
      const state = { ...st, x: sp.x, z: sp.z, idx: i };
      steles.push(state);
      interact.push({ id: sp.id, kind: 'stele', x: sp.x, z: sp.z, r: 2.5, label: '비석 읽기', data: { title: sp.title, text: sp.text, idx: i } });
    });

    /* ── 모래폭풍 경계 ── */
    const stormN = 700, stormGeo = new T.BufferGeometry(), sPos = new Float32Array(stormN * 3), sCol = new Float32Array(stormN * 3);
    const sr = rng(303), tmpC = new T.Color();
    for (let i = 0; i < stormN; i++) {
      const a = sr() * 6.283, R = WORLD_R + 2 + sr() * 14, x = Math.cos(a) * R, z = Math.sin(a) * R;
      sPos[i * 3] = x; sPos[i * 3 + 1] = h(x, z) + 0.5 + sr() * 16; sPos[i * 3 + 2] = z;
      tmpC.setHSL(0.1, 0.5, 0.62 + sr() * 0.22); sCol[i * 3] = tmpC.r; sCol[i * 3 + 1] = tmpC.g; sCol[i * 3 + 2] = tmpC.b;
    }
    stormGeo.setAttribute('position', new T.BufferAttribute(sPos, 3)); stormGeo.setAttribute('color', new T.BufferAttribute(sCol, 3));
    const stormMat = new T.PointsMaterial({ size: 2.6, map: tex.soft, vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false, sizeAttenuation: true });
    const storm = new T.Points(stormGeo, stormMat); storm.frustumCulled = false; scene.add(storm);

    /* ── 환경 적용 ── */
    const cur = { fogD: 0.0040, top: new T.Color(), bot: new T.Color(), fog: new T.Color(), sun: new T.Color(), sunI: 0, sunNear: 0, sunFar: 0, hemiSky: new T.Color(), hemiGnd: new T.Color(), hemiI: 0, star: 0, discA: new T.Color(), discB: new T.Color(), discI: 1, amb: new T.Color(), ambI: 0 };
    let envInit = false, envFrom = null, envTo = null, envK = 1, envDur = 1.6;
    function envTarget(name) { const e = ENV[name] || ENV.day; return { fogD: e.fogD, top: new T.Color(e.skyTop), bot: new T.Color(e.skyBot), fog: new T.Color(e.fog), sun: new T.Color(e.sun), sunI: e.sunI, sunNear: e.fogNear, sunFar: e.fogFar, sunDir: new T.Vector3(e.sunDir[0], e.sunDir[1], e.sunDir[2]).normalize(), hemiSky: new T.Color(e.hemiSky), hemiGnd: new T.Color(e.hemiGnd), hemiI: e.hemiI, star: e.star, discA: new T.Color(e.discA), discB: new T.Color(e.discB), discI: e.discI, amb: new T.Color(e.amb), ambI: e.ambI }; }
    function snapCur(t) {
      cur.top.copy(t.top); cur.bot.copy(t.bot); cur.fog.copy(t.fog); cur.sun.copy(t.sun); cur.sunI = t.sunI; cur.sunNear = t.sunNear; cur.sunFar = t.sunFar; cur.fogD = t.fogD;
      cur.hemiSky.copy(t.hemiSky); cur.hemiGnd.copy(t.hemiGnd); cur.hemiI = t.hemiI; cur.star = t.star; cur.discA.copy(t.discA); cur.discB.copy(t.discB); cur.discI = t.discI; cur.amb.copy(t.amb); cur.ambI = t.ambI;
      cur.sunDir = t.sunDir.clone();
    }
    function setTime(name, instant) {
      const t = envTarget(name);
      if (instant || !envInit) { snapCur(t); envInit = true; envFrom = t; envTo = t; envK = 1; }
      else { envFrom = envTargetFromCur(); envTo = t; envK = 0; }
      applyEnv();
    }
    function envTargetFromCur() { return { fogD: cur.fogD, top: cur.top.clone(), bot: cur.bot.clone(), fog: cur.fog.clone(), sun: cur.sun.clone(), sunI: cur.sunI, sunNear: cur.sunNear, sunFar: cur.sunFar, sunDir: cur.sunDir.clone(), hemiSky: cur.hemiSky.clone(), hemiGnd: cur.hemiGnd.clone(), hemiI: cur.hemiI, star: cur.star, discA: cur.discA.clone(), discB: cur.discB.clone(), discI: cur.discI, amb: cur.amb.clone(), ambI: cur.ambI }; }
    function applyEnv() {
      sky.skyMat.uniforms.top.value.copy(cur.top); sky.skyMat.uniforms.bot.value.copy(cur.bot);
      scene.fog.color.copy(cur.fog); scene.fog.density = cur.fogD;
      lights.hemi.color.copy(cur.hemiSky); lights.hemi.groundColor.copy(cur.hemiGnd); lights.hemi.intensity = cur.hemiI;
      lights.sun.color.copy(cur.sun); lights.sun.intensity = cur.sunI;
      lights.amb.color.copy(cur.amb); lights.amb.intensity = cur.ambI;
      const d = cur.sunDir;
      const dist = 380;
      const dax = d.x * dist, day = (0.035 + d.y * 0.075) * dist, daz = d.z * dist;
      const hAz = Math.atan2(dax, daz), hLen = Math.hypot(dax, daz);
      sky.dA.position.set(dax, day, daz);
      sky.dB.position.set(Math.sin(hAz + 0.132) * hLen, day * 0.88, Math.cos(hAz + 0.132) * hLen);
      sky.gA.position.copy(sky.dA.position); sky.gB.position.copy(sky.dB.position);
      sky.dA.lookAt(0, 0, 0); sky.dB.lookAt(0, 0, 0);
      sky.dA.material.color.copy(cur.discA); sky.dB.material.color.copy(cur.discB); sky.gA.material.color.copy(cur.discA); sky.gB.material.color.copy(cur.discB);
      sky.dA.material.opacity = cur.discI; sky.dB.material.opacity = cur.discI * 0.96; sky.gA.material.opacity = cur.discI * 0.075; sky.gB.material.opacity = cur.discI * 0.06;
      sky.stars.material.opacity = cur.star;
      if (lights.rim) { lights.rim.intensity = 0.15 + 0.03 * (1 - cur.star); }
    }
    scene.fog = new T.FogExp2(0xf2d6c2, 0.0040);

    /* ── 프레임 업데이트 ── */
    let time = 0;
    function update(dt, t, playerPos) {
      time = t;
      if (envK < 1 && envTo) {
        envK = Math.min(1, envK + dt / envDur); const k = envK * envK * (3 - 2 * envK);
        cur.top.copy(envFrom.top).lerp(envTo.top, k); cur.bot.copy(envFrom.bot).lerp(envTo.bot, k); cur.fog.copy(envFrom.fog).lerp(envTo.fog, k);
        cur.sun.copy(envFrom.sun).lerp(envTo.sun, k); cur.sunI = lerp(envFrom.sunI, envTo.sunI, k); cur.sunNear = lerp(envFrom.sunNear, envTo.sunNear, k); cur.sunFar = lerp(envFrom.sunFar, envTo.sunFar, k); cur.fogD = lerp(envFrom.fogD, envTo.fogD, k);
        cur.hemiSky.copy(envFrom.hemiSky).lerp(envTo.hemiSky, k); cur.hemiGnd.copy(envFrom.hemiGnd).lerp(envTo.hemiGnd, k); cur.hemiI = lerp(envFrom.hemiI, envTo.hemiI, k);
        cur.star = lerp(envFrom.star, envTo.star, k); cur.discA.copy(envFrom.discA).lerp(envTo.discA, k); cur.discB.copy(envFrom.discB).lerp(envTo.discB, k); cur.discI = lerp(envFrom.discI, envTo.discI, k);
        cur.amb.copy(envFrom.amb).lerp(envTo.amb, k); cur.ambI = lerp(envFrom.ambI, envTo.ambI, k);
        cur.sunDir.copy(envFrom.sunDir).lerp(envTo.sunDir, k).normalize();
        applyEnv();
      }
      // 그림자 카메라를 플레이어 주변으로
      if (playerPos) {
        const sd = cur.sunDir; const R = 60;
        lights.sun.position.set(playerPos.x + sd.x * R, playerPos.y + sd.y * R + 6, playerPos.z + sd.z * R);
        lights.sun.target.position.set(playerPos.x, playerPos.y, playerPos.z);
        if (lights.rim) { lights.rim.position.set(playerPos.x - sd.x * 46, playerPos.y + 22, playerPos.z - sd.z * 46); lights.rim.target.position.set(playerPos.x, playerPos.y + 1.0, playerPos.z); }
      }
      // 폭풍 입자 회전
      storm.rotation.y = t * 0.012;
      for (let i = 0; i < updateList.length; i++) updateList[i](dt, t);
    }
    setTime('day', true);

    /* ── FX (스프라이트 파티클 풀) ── */
    const fx = (function () {
      const pool = [], N = 300;
      for (let i = 0; i < N; i++) {
        const sp = new T.Sprite(new T.SpriteMaterial({ map: tex.glow, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0 }));
        sp.visible = false; scene.add(sp);
        pool.push({ sp, life: 0, max: 1, vx: 0, vy: 0, vz: 0, g: 0, s0: 1, s1: 1, op: 1, drag: 0 });
      }
      let cursor = 0;
      function emit(o) {
        // o: {x,y,z,vx,vy,vz,life,size,size1,color,op,grav,drag,add,map}
        let p = null;
        for (let k = 0; k < N; k++) { const q = pool[(cursor + k) % N]; if (q.life <= 0) { p = q; cursor = (cursor + k + 1) % N; break; } }
        if (!p) { p = pool[cursor]; cursor = (cursor + 1) % N; }
        p.sp.material.map = o.map || tex.glow;
        p.sp.material.blending = o.add === false ? T.NormalBlending : T.AdditiveBlending;
        p.sp.material.color.setHex(o.color == null ? 0xffd27a : o.color);
        p.sp.material.rotation = o.rot || 0;
        p.sp.position.set(o.x, o.y, o.z); p.sp.scale.setScalar(o.size || 0.4); p.sp.visible = true;
        p.life = p.max = o.life || 0.6; p.vx = o.vx || 0; p.vy = o.vy || 0; p.vz = o.vz || 0; p.g = o.grav == null ? 0 : o.grav;
        p.s0 = o.size || 0.4; p.s1 = o.size1 == null ? p.s0 * 0.2 : o.size1; p.op = o.op == null ? 1 : o.op; p.drag = o.drag || 0; p.rotV = o.rotV || 0;
        return p;
      }
      function update(dt) {
        for (let i = 0; i < N; i++) {
          const p = pool[i]; if (p.life <= 0) continue;
          p.life -= dt; if (p.life <= 0) { p.sp.visible = false; p.sp.material.opacity = 0; continue; }
          const k = 1 - p.life / p.max;
          p.vy -= p.g * dt; if (p.drag) { const f = Math.max(0, 1 - p.drag * dt); p.vx *= f; p.vz *= f; p.vy *= f; }
          p.sp.position.x += p.vx * dt; p.sp.position.y += p.vy * dt; p.sp.position.z += p.vz * dt;
          const s = lerp(p.s0, p.s1, k); p.sp.scale.setScalar(s);
          p.sp.material.opacity = p.op * (1 - k * k);
          if (p.rotV) p.sp.material.rotation += p.rotV * dt;
        }
      }
      return { emit, update };
    })();

    return { DUNE, SITES, WORLD_R, tex, sky, terrain, lights, camp, fire, merch, stall, flags, seals, crystals, steles, colliders, camBlockers, interact, storm, fx, update, setTime, ENV, cur, campY, npcs };
  }

  global.KW = { DUNE, SITES, WORLD_R, ENV, rawH: raw, buildWorld, tex, initTextures, inkify, inkBuild, inkHull, inkEdges, INK, SEAL_TEAL };
})(window);
