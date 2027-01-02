/* 《아슈라》 — 2.5D 살아 있는 전쟁 지도: 핀·뱃길·행군로·구름 그림자·바다 반짝임·불티·재바람 */
(function () {
  'use strict';

  var STORY = window.ASHURA_STORY;
  var ICONS = window.ASHURA_ICONS;
  var PINS = STORY.PINS, ROUTES = STORY.ROUTES;
  var W = 1344, H = 756;

  var M = {
    vp: null, tiltEl: null, world: null, img: null, canvas: null, svg: null, pinLayer: null,
    ctx: null, pins: {}, pinEls: {}, routes: {}, tokens: [], routePaths: {},
    view: { x: 0, y: 0, z: 0.6 }, target: null, vpW: 0, vpH: 0,
    activePin: null, hotRoute: null, ashOn: false, battlePin: null, cinematic: false,
    reduced: false, onPin: null, getCenter: null,
    tilt: { nx: 0, ny: 0, tx: 0, ty: 0 },
    seaPts: [], clouds: [], embers: [], smoke: [], ash: [], cloudSprite: null,
    lastT: 0, started: false, time: 0, pointers: new Map(), dragging: false, moved: false, dragLast: null, pinch: null, ready: false
  };

  function $(id) { return document.getElementById(id); }

  /* ───────── 초기화 ───────── */
  function init(opts) {
    M.vp = $(opts.viewport); M.tiltEl = $(opts.tilt); M.world = $(opts.world); M.img = $(opts.img);
    M.canvas = $(opts.canvas); M.svg = $(opts.svg); M.pinLayer = $(opts.pinLayer);
    M.onPin = opts.onPin || function () { };
    M.getCenter = opts.getCenter || function () { return { cx: M.vpW / 2, cy: M.vpH / 2 }; };
    M.ctx = M.canvas.getContext('2d');
    M.cloudSprite = makeCloudSprite();

    buildPins();
    buildRoutes();
    bindInput();
    window.addEventListener('resize', function () { resize(); });
    window.addEventListener('orientationchange', function () { setTimeout(resize, 180); });
    document.addEventListener('visibilitychange', function () { M.lastT = 0; });
    if (M.img.complete && M.img.naturalWidth) onImgReady(); else M.img.addEventListener('load', onImgReady);
    requestAnimationFrame(frame);
  }

  function onImgReady() {
    resize();
    buildSeaPoints();
    M.ready = true;
    M.world.classList.add('is-ready');
  }

  function resize() {
    M.vpW = M.vp.clientWidth; M.vpH = M.vp.clientHeight;
    if (!M.view.z) { M.view.z = coverZ(); centerOn(null, false); }
    else { clampView(); }
    apply();
  }

  function coverZ() { return Math.max(M.vpW / W, M.vpH / H); }
  function containZ() { return Math.min(M.vpW / W, M.vpH / H) * 0.985; }
  function minZ() { var portrait = M.vpW < M.vpH * 0.95; return portrait ? coverZ() * 1.05 : Math.min(containZ(), coverZ()) * 0.94; }
  function maxZ() { return Math.max(coverZ() * 2.3, 1.75); }

  /* ───────── 핀 ───────── */
  function buildPins() {
    var html = '';
    PINS.forEach(function (p) {
      var major = p.type === 'capital';
      var owner = p.owner ? STORY.HOUSES[p.owner] : null;
      var ownerName = owner ? owner.name : '어느 가문의 땅도 아님';
      html += '<button type="button" class="pin ' + (major ? 'pin--major' : 'pin--minor') + (p.owner ? '' : ' pin--landmark') + '"' +
        ' data-pin="' + p.id + '" style="left:' + (p.x / W * 100).toFixed(2) + '%;top:' + (p.y / H * 100).toFixed(2) + '%"' +
        ' aria-label="' + p.name + ' — ' + p.region + ', ' + ownerName + '">' +
        '<span class="pin-crest">' + ICONS.crest(p.owner || 'landmark') + '</span>' +
        '<span class="pin-label">' + p.name + '</span>' +
        '</button>';
      M.pins[p.id] = p;
    });
    M.pinLayer.innerHTML = html;
    Array.prototype.forEach.call(M.pinLayer.querySelectorAll('.pin'), function (el) {
      M.pinEls[el.getAttribute('data-pin')] = el;
      el.addEventListener('click', function (ev) {
        ev.stopPropagation();
        if (M.moved || M.pinsLocked) return;
        M.onPin(el.getAttribute('data-pin'));
      });
    });
  }

  /* ───────── 길과 토큰 ───────── */
  function buildRoutes() {
    var ns = 'http://www.w3.org/2000/svg';
    var gR = document.createElementNS(ns, 'g'); gR.setAttribute('class', 'routes');
    var gT = document.createElementNS(ns, 'g'); gT.setAttribute('class', 'tokens');
    ROUTES.forEach(function (r) {
      var path = document.createElementNS(ns, 'path');
      path.setAttribute('d', r.d);
      path.setAttribute('class', 'route route--' + r.kind);
      path.setAttribute('id', 'route-' + r.id);
      path.setAttribute('vector-effect', 'non-scaling-stroke');
      gR.appendChild(path);
      M.routePaths[r.id] = path;
      M.routes[r.id] = r;
      if (r.token) {
        var g = document.createElementNS(ns, 'g');
        g.setAttribute('class', 'token token--' + r.token);
        g.innerHTML = r.token === 'ship'
          ? '<path d="M-8 2 H8 L5 6 H-5 Z" fill="#2a1c11" stroke="#e9d9b8" stroke-width=".6"/><path d="M0 -9 V2 M0 -9 C5 -7 6 -4 0 -1 Z" fill="#efe2c4" stroke="#2a1c11" stroke-width=".5"/>'
          : (r.token === 'fleet'
            ? '<path d="M-11 3 H11 L8 7 H-8 Z" fill="#1c2733" stroke="#dbe8f4" stroke-width=".6"/><path d="M-4 -10 V3 M-4 -10 C1 -8 2 -5 -4 -2 Z" fill="#f2f6fa" stroke="#1c2733" stroke-width=".5"/><path d="M4 -8 V3 M4 -8 C8 -6 9 -4 4 -1 Z" fill="#dbe8f4" stroke="#1c2733" stroke-width=".5"/>'
            : '<path d="M0 -11 V5" stroke="#2a1c11" stroke-width="1.6" stroke-linecap="round"/><path d="M0 -11 H9 L6.5 -8 L9 -5 H0 Z" fill="#a82f20" stroke="#2a1c11" stroke-width=".7"/>');
        gT.appendChild(g);
        M.tokens.push({ el: g, path: path, route: r, len: 0, offset: r.start || 0 });
      }
    });
    M.svg.appendChild(gR); M.svg.appendChild(gT);
  }

  /* ───────── 바다 표본 · 구름 · 불티 ───────── */
  function makeCloudSprite() {
    var c = document.createElement('canvas'); c.width = 256; c.height = 160;
    var x = c.getContext('2d');
    [[94, 84, 86, 46], [168, 70, 74, 40], [132, 100, 96, 42]].forEach(function (b) {
      var g = x.createRadialGradient(b[0], b[1], 0, b[0], b[1], b[2]);
      g.addColorStop(0, 'rgba(18,14,10,0.55)'); g.addColorStop(0.55, 'rgba(18,14,10,0.28)'); g.addColorStop(1, 'rgba(18,14,10,0)');
      x.save(); x.translate(b[0], b[1]); x.scale(1, b[3] / b[2]); x.translate(-b[0], -b[1]);
      x.fillStyle = g; x.beginPath(); x.arc(b[0], b[1], b[2], 0, Math.PI * 2); x.fill(); x.restore();
    });
    return c;
  }

  function buildSeaPoints() {
    try {
      var off = document.createElement('canvas'); off.width = 168; off.height = 95;
      var o = off.getContext('2d'); o.drawImage(M.img, 0, 0, 168, 95);
      var d = o.getImageData(0, 0, 168, 95).data;
      function isSea(x, y) {
        var ix = Math.max(0, Math.min(167, Math.floor(x / W * 168)));
        var iy = Math.max(0, Math.min(94, Math.floor(y / H * 95)));
        var i = (iy * 168 + ix) * 4;
        var r = d[i], g = d[i + 1], b = d[i + 2];
        return (b - r) >= 26 && b >= g - 4 && b > 70;
      }
      var pts = []; var tries = 0; var seed = 20270102;
      function rnd() { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }
      var small = Math.min(window.innerWidth || 1280, window.innerHeight || 800) < 520;
      var want = small ? 100 : 150;
      while (pts.length < want && tries < 4000) {
        tries++;
        var x = 40 + rnd() * (W - 80), y = 30 + rnd() * (H - 60);
        if (isSea(x, y)) pts.push({ x: x, y: y, ph: rnd() * 6.28, sp: 0.8 + rnd() * 1.8, len: 3 + rnd() * 5 });
      }
      M.seaPts = pts;
    } catch (e) { M.seaPts = []; }
    var s2 = 771;
    function r2() { s2 = (s2 * 1103515245 + 12345) % 2147483648; return s2 / 2147483648; }
    M.clouds = [];
    for (var i = 0; i < 6; i++) M.clouds.push({ x: r2() * (W + 400) - 200, y: 60 + r2() * (H - 120), s: 0.9 + r2() * 0.9, v: 5 + r2() * 9 });
  }

  function stepFx(dt) {
    if (M.reduced) return;
    var t = M.time;
    // 불티 · 연기
    var sources = [{ x: 1052, y: 207, r: 8, s: 1 }, { x: 1162, y: 147, r: 8, s: 1.15 }];
    if (M.battlePin && M.pins[M.battlePin] && M.pins[M.battlePin].type !== 'landmark') {
      var bp = M.pins[M.battlePin]; sources.push({ x: bp.x, y: bp.y - 6, r: 12, s: 0.7 });
    }
    var maxEmbers = (Math.min(window.innerWidth || 1280, window.innerHeight || 800) < 520) ? 100 : 150;
    var maxSmoke = (Math.min(window.innerWidth || 1280, window.innerHeight || 800) < 520) ? 30 : 46;
    sources.forEach(function (src, si) {
      if (M.embers.length < maxEmbers && Math.random() < dt * (14 * src.s)) {
        M.embers.push({ x: src.x + (Math.random() - 0.5) * src.r * 2, y: src.y + (Math.random() - 0.5) * 4, vx: (Math.random() - 0.5) * 7, vy: -(16 + Math.random() * 26), life: 0, max: 1.7 + Math.random() * 1.9, rad: 0.8 + Math.random() * 1.5, ph: Math.random() * 6.28 });
      }
      if (M.smoke.length < maxSmoke && Math.random() < dt * (5.5 * src.s)) {
        M.smoke.push({ x: src.x + (Math.random() - 0.5) * 8, y: src.y - 4, vx: 5 + Math.random() * 8, vy: -(10 + Math.random() * 12), rad: 5 + Math.random() * 4, grow: 9 + Math.random() * 8, life: 0, max: 3.2 + Math.random() * 2.6 });
      }
    });
    for (var i = M.embers.length - 1; i >= 0; i--) {
      var p = M.embers[i]; p.life += dt;
      if (p.life > p.max) { M.embers.splice(i, 1); continue; }
      p.x += (p.vx + Math.sin(t * 1.8 + p.ph) * 11) * dt; p.y += p.vy * dt; p.vy *= 0.996;
    }
    for (var j = M.smoke.length - 1; j >= 0; j--) {
      var s = M.smoke[j]; s.life += dt;
      if (s.life > s.max) { M.smoke.splice(j, 1); continue; }
      s.x += s.vx * dt; s.y += s.vy * dt; s.rad += s.grow * dt;
    }
    // 구름 그림자
    M.clouds.forEach(function (c) { c.x += c.v * dt; if (c.x > W + 260) c.x = -260; });
    // 재바람 입자
    if (M.ashOn) {
      while (M.ash.length < 120) {
        M.ash.push({ x: Math.random() * (W + 300), y: Math.random() * H, sp: 110 + Math.random() * 160, len: 12 + Math.random() * 34, ph: Math.random() * 6.28, a: 0.08 + Math.random() * 0.24, sw: 6 + Math.random() * 18 });
      }
      for (var k = M.ash.length - 1; k >= 0; k--) {
        var a = M.ash[k]; a.x -= a.sp * dt; a.y += Math.sin(t * 1.6 + a.ph) * a.sw * dt;
        if (a.x < -80) { a.x = W + 40 + Math.random() * 160; a.y = Math.random() * H; }
      }
    } else if (M.ash.length) { M.ash.length = 0; }
  }

  function drawFx() {
    var ctx = M.ctx, t = M.time;
    ctx.clearRect(0, 0, W, H);
    // 구름 그림자
    for (var c = 0; c < M.clouds.length; c++) {
      var cl = M.clouds[c];
      ctx.globalAlpha = 0.34;
      ctx.drawImage(M.cloudSprite, cl.x - 140 * cl.s, cl.y - 88 * cl.s, 280 * cl.s, 176 * cl.s);
    }
    ctx.globalAlpha = 1;
    if (M.reduced) { ctx.clearRect(0, 0, W, H); return; }
    // 바다 반짝임
    ctx.lineCap = 'round';
    for (var i = 0; i < M.seaPts.length; i++) {
      var sp = M.seaPts[i];
      var v = Math.sin(t * sp.sp + sp.ph);
      var a = Math.pow(Math.max(0, v), 5) * 0.62;
      if (a < 0.02) continue;
      ctx.strokeStyle = 'rgba(240,248,255,' + a.toFixed(3) + ')';
      ctx.lineWidth = 1.25;
      ctx.beginPath(); ctx.moveTo(sp.x - sp.len / 2, sp.y); ctx.lineTo(sp.x + sp.len / 2, sp.y); ctx.stroke();
    }
    // 연기
    for (var s = 0; s < M.smoke.length; s++) {
      var sm = M.smoke[s]; var k = sm.life / sm.max;
      var al = (1 - k) * 0.16 * Math.min(1, k * 6);
      var grd = ctx.createRadialGradient(sm.x, sm.y, 0, sm.x, sm.y, sm.rad);
      grd.addColorStop(0, 'rgba(34,28,24,' + al.toFixed(3) + ')');
      grd.addColorStop(1, 'rgba(34,28,24,0)');
      ctx.fillStyle = grd; ctx.beginPath(); ctx.arc(sm.x, sm.y, sm.rad, 0, 6.283); ctx.fill();
    }
    // 불티
    for (var e = 0; e < M.embers.length; e++) {
      var em = M.embers[e]; var ke = em.life / em.max;
      var al2 = Math.sin(Math.min(1, ke) * Math.PI) * 0.95;
      var g = Math.floor(120 + 110 * (1 - ke));
      var r2 = 255;
      ctx.fillStyle = 'rgba(' + r2 + ',' + Math.floor(90 + 120 * (1 - ke)) + ',40,' + al2.toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(em.x, em.y, em.rad, 0, 6.283); ctx.fill();
    }
    // 재바람
    if (M.ashOn) {
      for (var a = 0; a < M.ash.length; a++) {
        var p = M.ash[a];
        ctx.strokeStyle = 'rgba(226,220,208,' + p.a.toFixed(3) + ')';
        ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + p.len, p.y - p.len * 0.16); ctx.stroke();
      }
    }
  }

  /* ───────── 위치·확대 ───────── */
  /* .map-tilt가 inset:-5% + scale(1.045)로 한 겹 더 기울어져 있어서, 화면에 실제로 보이는 영역은
     지도 좌표에서 [0..화면폭]이 아니라 왼쪽으로 2.85% 밀린 95.7% 폭이다.
     이 보이는 영역을 기준으로 가장자리를 잡아야 어떤 화면 크기에서도 뒤쪽 배경 띠가 새지 않는다. */
  var TILT_SCALE = 1.045, TILT_INSET = 0.05;
  function visRect() {
    var sw = M.vpW, sh = M.vpH, k = 1 / TILT_SCALE, padX = 12, padY = 10;
    return {
      x0: sw / 2 - (sw / 2) * k - TILT_INSET * sw - padX,
      x1: sw / 2 + (sw / 2) * k - TILT_INSET * sw + padX,
      y0: sh / 2 - (sh / 2) * k - TILT_INSET * sh - padY,
      y1: sh / 2 + (sh / 2) * k - TILT_INSET * sh + padY
    };
  }
  function edgeMargin(span, view) { return 0.03 * view + 16; }
  function clampAxis(coord, span, r0, r1, view) {
    var vr = r1 - r0;
    if (span <= vr) return r0 + (vr - span) / 2;
    var m = Math.min(edgeMargin(0, view), (span - vr) / 2);
    return Math.min(r0 - m, Math.max(r1 - span + m, coord));
  }
  /* 아주 낮은 가로 화면(844×390 등)에서는 덮기 영역의 위쪽 여유를 20px 더 준다:
     상단 바에 가리지 않고 북쪽 영토(화산의 심장·북관) 핀까지 화면에 들어오게 하려는 것. 지도 위 가장자리는 화면 밖이라 빈틈은 보이지 않는다. */
  function ySlack() { return (M.vpW >= M.vpH * 0.95) ? 110 : 170; }
  function clampView() {
    var sw = W * M.view.z, sh = H * M.view.z, vr = visRect();
    var portrait = M.vpW < M.vpH * 0.95;
    M.view.x = clampAxis(M.view.x, sw, vr.x0, vr.x1, M.vpW);
    if (sh <= vr.y1 - vr.y0) {
      // 세로 화면에서는 지도 띠가 화면보다 작을 수 있다 — 그때는 위아래로 자유롭게 밀 수 있게(띠가 화면 안에 머무는 선에서)
      M.view.y = portrait ? Math.max(vr.y0, Math.min(vr.y1 - sh, M.view.y)) : vr.y0 + ((vr.y1 - vr.y0) - sh) / 2;
    } else {
      var my = Math.min(edgeMargin(H, M.vpH), (sh - (vr.y1 - vr.y0)) / 2);
      M.view.y = Math.min(vr.y0 - my + ySlack(), Math.max(vr.y1 - sh + my, M.view.y));
    }
  }
  /* 목표 지점도 같은 규칙으로 미리 다듬는다 — 닿을 수 없는 목표를 두면 카메라가 영원히 ‘움직이는 중’이 된다 */
  function clampTarget(tv) {
    var sw = W * tv.z, sh = H * tv.z, vr = visRect();
    var portrait = M.vpW < M.vpH * 0.95;
    var out = { x: clampAxis(tv.x, sw, vr.x0, vr.x1, M.vpW), y: tv.y, z: tv.z };
    if (sh <= vr.y1 - vr.y0) out.y = portrait ? Math.max(vr.y0, Math.min(vr.y1 - sh, tv.y)) : vr.y0 + ((vr.y1 - vr.y0) - sh) / 2;
    else {
      var my = Math.min(edgeMargin(H, M.vpH), (sh - (vr.y1 - vr.y0)) / 2);
      out.y = Math.min(vr.y0 - my + ySlack(), Math.max(vr.y1 - sh + my, tv.y));
    }
    return out;
  }

  /* 핀을 화면의 (sx, sy) 쪽으로 데려온다 (확대는 그대로) */
  function pinToScreen(id, sx, sy) {
    var p = M.pins[id]; if (!p || M.cinematic) return;
    M.target = clampTarget({ x: sx - p.x * M.view.z, y: sy - p.y * M.view.z, z: M.view.z });
  }
  function clearActive() { setActivePin(null); }

  function apply() {
    if (M.vp && (M.vp.scrollLeft || M.vp.scrollTop)) { M.vp.scrollLeft = 0; M.vp.scrollTop = 0; }
    M.world.style.transform = 'translate3d(' + M.view.x.toFixed(2) + 'px,' + M.view.y.toFixed(2) + 'px,0) scale(' + M.view.z.toFixed(5) + ')';
    M.world.style.setProperty('--iz', (1 / M.view.z).toFixed(5));
  }

  function centerOn(pin, instant, zoomMul) {
    var z, x, y;
    if (!pin || pin === 'all') {
      z = containZ();
      x = (M.vpW - W * z) / 2; y = (M.vpH - H * z) / 2;
    } else {
      var p = M.pins[pin];
      if (!p) { z = coverZ(); x = (M.vpW - W * z) / 2; y = (M.vpH - H * z) / 2; }
      else {
        var baseZ = Math.min(maxZ(), coverZ() * (zoomMul || 1.16));
        var c = M.getCenter();
        var zz = baseZ;
        if (p.x < W - 1) zz = Math.max(zz, (M.vpW - c.cx) / (W - p.x));
        if (p.x > 1) zz = Math.max(zz, c.cx / p.x);
        if (p.y < H - 1) zz = Math.max(zz, (M.vpH - c.cy) / (H - p.y));
        if (p.y > 1) zz = Math.max(zz, c.cy / p.y);
        z = Math.min(maxZ(), zz);
        x = c.cx - p.x * z; y = c.cy - p.y * z;
      }
    }
    var tv = clampTarget({ x: x, y: y, z: z });
    if (instant) { M.view.x = tv.x; M.view.y = tv.y; M.view.z = tv.z; clampView(); apply(); M.target = null; }
    else { M.target = tv; }
  }

  function focusPin(pin, opts) {
    opts = opts || {};
    if (M.cinematic) return;
    setActivePin(pin === 'all' ? null : pin);
    centerOn(pin || 'all', false, opts.zoom);
  }

  function setActivePin(id) {
    if (M.activePin && M.pinEls[M.activePin]) M.pinEls[M.activePin].classList.remove('is-active');
    M.activePin = id;
    if (id && M.pinEls[id]) M.pinEls[id].classList.add('is-active');
  }

  function pulsePin(id) {
    var el = M.pinEls[id]; if (!el) return;
    el.classList.remove('is-pulse'); void el.offsetWidth; el.classList.add('is-pulse');
  }

  function setHotRoute(id) {
    if (M.hotRoute && M.routePaths[M.hotRoute]) M.routePaths[M.hotRoute].classList.remove('is-hot');
    M.hotRoute = id;
    if (id && M.routePaths[id]) M.routePaths[id].classList.add('is-hot');
  }

  function zoomBy(factor, cx, cy) {
    if (M.cinematic) return;
    var z0 = M.view.z; var z1 = Math.max(minZ(), Math.min(maxZ(), z0 * factor));
    var px = (cx - M.view.x) / z0, py = (cy - M.view.y) / z0;
    M.view.z = z1; M.view.x = cx - px * z1; M.view.y = cy - py * z1;
    clampView(); apply(); M.target = null;
  }

  function cineCam(t) {
    var cz = Math.max(coverZ() * 1.6, 1.3);
    var cx = M.vpW * 0.62, cy = M.vpH * 0.5;
    var px = 985 + Math.sin(t * 0.045) * 18;
    var py = 300 + Math.cos(t * 0.035) * 10;
    var vr = visRect();
    var x = cx - px * cz, y = cy - py * cz;
    x = clampAxis(x, W * cz, vr.x0, vr.x1, M.vpW);
    y = clampAxis(y, H * cz, vr.y0, vr.y1, M.vpH);
    return { z: cz, x: x, y: y };
  }

  function setCinematic(on) {
    M.cinematic = !!on;
    if (on) {
      var c = cineCam(M.time);
      M.view.z = c.z; M.view.x = c.x; M.view.y = c.y;
      clampView(); apply();
      M.target = null;
    } else { M.target = null; }
  }

  /* ───────── 입력 ───────── */
  function bindInput() {
    var vp = M.vp;
    // 핀에 초점이 가면 overflow:hidden 상자가 몰래 스크롤되어 지도가 밀린다 — 항상 0으로 되돌린다.
    vp.addEventListener('scroll', function () { if (vp.scrollLeft || vp.scrollTop) { vp.scrollLeft = 0; vp.scrollTop = 0; } });
    vp.addEventListener('pointerdown', function (ev) {
      if (ev.target.closest && ev.target.closest('.pin, .map-ctl, .narrative, .topbar, .modal, .title-ui')) return;
      if (M.cinematic) return;
      vp.setPointerCapture && vp.setPointerCapture(ev.pointerId);
      M.pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      M.moved = false;
      if (M.pointers.size === 1) { M.dragging = true; M.dragLast = { x: ev.clientX, y: ev.clientY }; }
      else if (M.pointers.size === 2) { M.dragging = false; startPinch(); }
    });
    vp.addEventListener('pointermove', function (ev) {
      if (ev.target === M.vp || !ev.target.closest) { /* noop */ }
      var pt = M.pointers.get(ev.pointerId);
      if (pt) { pt.x = ev.clientX; pt.y = ev.clientY; }
      if (M.pointers.size === 2 && M.pinch && !M.cinematic) {
        var arr = Array.from(M.pointers.values());
        var dist = Math.hypot(arr[0].x - arr[1].x, arr[0].y - arr[1].y);
        var mid = { x: (arr[0].x + arr[1].x) / 2, y: (arr[0].y + arr[1].y) / 2 };
        var ratio = dist / (M.pinch.dist || dist);
        var rect = M.vp.getBoundingClientRect();
        var z0 = M.view.z;
        var z1 = Math.max(minZ(), Math.min(maxZ(), z0 * ratio));
        var px = (M.pinch.mid.x - rect.left - M.view.x) / z0, py = (M.pinch.mid.y - rect.top - M.view.y) / z0;
        M.view.z = z1; M.view.x = (mid.x - rect.left) - px * z1; M.view.y = (mid.y - rect.top) - py * z1;
        M.pinch = { dist: dist, mid: mid };
        M.moved = true; clampView(); apply(); M.target = null;
        return;
      }
      if (M.dragging && M.dragLast) {
        var dx = ev.clientX - M.dragLast.x, dy = ev.clientY - M.dragLast.y;
        if (Math.abs(dx) + Math.abs(dy) > 0) { if (Math.abs(ev.clientX - M.dragLast.x) > 2) M.moved = true; }
        if (M.moved) { M.view.x += dx; M.view.y += dy; clampView(); apply(); M.target = null; }
        M.dragLast = { x: ev.clientX, y: ev.clientY };
      }
    });
    function end(ev) {
      M.pointers.delete(ev.pointerId);
      if (M.pointers.size < 2) M.pinch = null;
      if (M.pointers.size === 0) { M.dragging = false; M.dragLast = null; setTimeout(function () { M.moved = false; }, 30); }
    }
    vp.addEventListener('pointerup', end); vp.addEventListener('pointercancel', end);
    vp.addEventListener('pointerleave', function (ev) { if (ev.pointerType === 'mouse' && M.dragging) end(ev); });
    vp.addEventListener('wheel', function (ev) {
      if (M.cinematic) return;
      ev.preventDefault();
      var rect = M.vp.getBoundingClientRect();
      zoomBy(Math.exp(-ev.deltaY * 0.0013), ev.clientX - rect.left, ev.clientY - rect.top);
    }, { passive: false });
    vp.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });
    // 시선 따라 미세한 기울기
    window.addEventListener('pointermove', function (ev) {
      if (M.reduced) { M.tilt.tx = 0; M.tilt.ty = 0; return; }
      var nx = (ev.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      var ny = (ev.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      M.tilt.tx = nx; M.tilt.ty = ny;
    });
  }

  function startPinch() {
    var arr = Array.from(M.pointers.values());
    M.pinch = { dist: Math.hypot(arr[0].x - arr[1].x, arr[0].y - arr[1].y), mid: { x: (arr[0].x + arr[1].x) / 2, y: (arr[0].y + arr[1].y) / 2 } };
  }

  /* ───────── 프레임 ───────── */
  function frame(now) {
    if (!M.lastT) M.lastT = now;
    var dt = Math.min(0.05, (now - M.lastT) / 1000); M.lastT = now;
    M.time += dt;
    var t = M.time;

    if (M.cinematic) {
      // 표제 화면: 화산 대륙을 향한 느린 영화식 이동 (어떤 화면 크기에서도 지도가 화면을 꽉 채운다)
      var cam = cineCam(t);
      var cz = cam.z * (1 + Math.sin(t * 0.05) * 0.018);
      M.view.z += (cz - M.view.z) * Math.min(1, dt * 2.2);
      var kx = Math.min(1, dt * 2.2);
      M.view.x += (cam.x - M.view.x) * kx;
      M.view.y += (cam.y - M.view.y) * kx;
      clampView();
    } else if (M.target) {
      var k = Math.min(1, dt * 5.5);
      M.view.x += (M.target.x - M.view.x) * k;
      M.view.y += (M.target.y - M.view.y) * k;
      M.view.z += (M.target.z - M.view.z) * k;
      if (Math.abs(M.target.x - M.view.x) < 0.4 && Math.abs(M.target.y - M.view.y) < 0.4 && Math.abs(M.target.z - M.view.z) < 0.002) {
        M.view.x = M.target.x; M.view.y = M.target.y; M.view.z = M.target.z; M.target = null;
      }
      clampView();
    }
    apply();

    // 시선 기울기 (2.5D)
    if (M.tiltEl) {
      var kt = Math.min(1, dt * 3);
      M.tilt.nx += (M.tilt.tx - M.tilt.nx) * kt; M.tilt.ny += (M.tilt.ty - M.tilt.ny) * kt;
      var rx = 6.2 - M.tilt.ny * 1.3, ry = M.tilt.nx * 1.4;
      var tx = -M.tilt.nx * 5, ty = -M.tilt.ny * 3.5;
      M.tiltEl.style.transform = 'translate3d(' + tx.toFixed(2) + 'px,' + ty.toFixed(2) + 'px,0) rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg) scale(1.045)';
    }

    // 토큰 이동
    for (var i = 0; i < M.tokens.length; i++) {
      var tk = M.tokens[i];
      try {
        if (!tk.len) tk.len = tk.path.getTotalLength();
        var len = tk.len; if (!len) continue;
        var dist = ((t * tk.route.speed + tk.offset * len) % len + len) % len;
        var pt = tk.path.getPointAtLength(dist);
        var pt2 = tk.path.getPointAtLength((dist + 2) % len);
        var ang = Math.atan2(pt2.y - pt.y, pt2.x - pt.x) * 180 / Math.PI;
        if (tk.route.token === 'banner') {
          tk.el.setAttribute('transform', 'translate(' + pt.x.toFixed(1) + ',' + pt.y.toFixed(1) + ') scale(0.92)');
        } else {
          tk.el.setAttribute('transform', 'translate(' + pt.x.toFixed(1) + ',' + pt.y.toFixed(1) + ') rotate(' + (ang * 0.35).toFixed(1) + ')');
        }
      } catch (e) { /* path not ready */ }
    }

    stepFx(dt);
    drawFx();
    requestAnimationFrame(frame);
  }

  /* ───────── v2.0 대전략 표식 ───────── */
  function setPinOwner(id, owner) {
    var el = M.pinEls[id]; var p = M.pins[id]; if (!el || !p) return;
    p.owner = owner || null;
    var crestEl = el.querySelector('.pin-crest');
    if (crestEl) crestEl.innerHTML = ICONS.crest(owner || 'landmark');
    el.classList.toggle('pin--landmark', !owner);
    el.classList.toggle('pin--major', p.type === 'capital' || p.type === 'volcano');
    var ownerName = owner && STORY.HOUSES[owner] ? STORY.HOUSES[owner].name : '어느 가문의 땅도 아님';
    el.setAttribute('aria-label', p.name + ' — ' + p.region + ', ' + ownerName);
  }
  function setPinMarks(id, marks) {
    var el = M.pinEls[id]; if (!el) return;
    marks = marks || {};
    el.classList.toggle('is-selected', !!marks.selected);
    el.classList.remove('is-target-ally', 'is-target-enemy');
    if (marks.target === 'ally') el.classList.add('is-target-ally');
    if (marks.target === 'enemy') el.classList.add('is-target-enemy');
    el.classList.toggle('is-acted', !!marks.acted);
    el.classList.toggle('is-severed', !!marks.severed);
  }
  function clearPinMarks() {
    Object.keys(M.pinEls).forEach(function (id) { setPinMarks(id, {}); });
  }
  function refreshPinLabels() {
    Object.keys(M.pinEls).forEach(function (id) {
      var p = M.pins[id], el = M.pinEls[id]; if (!p || !el) return;
      var lbl = el.querySelector('.pin-label'); if (lbl) lbl.textContent = p.name;
    });
  }
  function setPinLabel(id, text) {
    var el = M.pinEls[id]; if (!el) return;
    var lbl = el.querySelector('.pin-label'); if (lbl) lbl.textContent = text;
  }
  function lockPins(on) { M.pinsLocked = !!on; }

  /* ───────── 대전략 기본 시야: 가로는 지도를 꽉 채우고, 세로는 동부 화산을 비춘다 ───────── */
  function resetGameView(instant) {
    if (M.cinematic) return;
    var portrait = M.vpW < M.vpH * 0.95;
    var z, x, y;
    var vr = visRect();
    if (portrait) {
      // v2.1 — 세로 화면: 지도가 화면 밖까지 꽉 차고(아래쪽 빈 띠 없음), 북관·적관성 등 동부 화산 핀이 상단 바 아래로 온다
      z = Math.max(minZ(), Math.min(maxZ(), coverZ() * 1.18));
      var tbP = document.getElementById('topbar');
      var thP = (tbP && getComputedStyle(tbP).display !== 'none') ? tbP.offsetHeight : 0;
      x = (vr.x0 + vr.x1) / 2 - 985 * z;
      y = (thP + 100) - 195 * z;
    } else {
      z = coverZ();
      x = (vr.x0 + vr.x1) / 2 - W * z / 2;
      y = (vr.y0 + vr.y1) / 2 - H * z / 2;
      // 북쪽 핀(설원 초소·화산의 심장 등)이 상단 바 아래로 내려오도록 지도를 살짝 내린다 — 실제 화면 좌표를 재서 맞춘다.
      var tb = document.getElementById('topbar');
      var th = (tb && getComputedStyle(tb).display !== 'none') ? tb.offsetHeight : 0;
      if (th > 0 && M.world) {
        var probe = clampTarget({ x: x, y: y, z: z });
        var prev = { x: M.view.x, y: M.view.y, z: M.view.z };
        var minTop = function () { var t = 1e9; for (var id in M.pinEls) { var r = M.pinEls[id].getBoundingClientRect(); if (r.top < t) t = r.top; } return t; };
        M.view.x = probe.x; M.view.y = probe.y; M.view.z = probe.z; apply();
        var p0 = minTop(), w0 = M.world.getBoundingClientRect().top;
        M.view.y = probe.y + 12; apply();
        var p1 = minTop(), w1 = M.world.getBoundingClientRect().top;
        var slopeP = (p1 - p0) / 12, slopeW = (w1 - w0) / 12, dy = 0;
        if (p0 < th + 8 && slopeP > 0.01) dy = (th + 8 - p0) / slopeP;
        if (slopeW > 0.01) { var maxDy = (th + 1 - w0) / slopeW; if (dy > maxDy) dy = maxDy; }
        if (dy > 0) y = probe.y + dy;
        M.view.x = prev.x; M.view.y = prev.y; M.view.z = prev.z; apply();
      }
    }
    var tv = clampTarget({ x: x, y: y, z: z });
    if (instant) { M.view.z = tv.z; M.view.x = tv.x; M.view.y = tv.y; apply(); M.target = null; }
    else { M.target = tv; }
  }

  /* ───────── 외부 제어 ───────── */
  function setWeather(ash) {
    M.ashOn = !!ash;
    var ov = $('ashOverlay'); if (ov) ov.classList.toggle('is-on', M.ashOn);
    M.vp.classList.toggle('is-ash', M.ashOn);
  }
  function setBattlePin(id) { M.battlePin = id || null; }
  function setReduced(v) { M.reduced = !!v; if (M.reduced) { M.tilt.tx = 0; M.tilt.ty = 0; } }
  function jumpPin(id, opts) { centerOn(id || 'all', true, opts && opts.zoom); setActivePin(id === 'all' ? null : id); }

  function snapshot() {
    return { x: M.view.x, y: M.view.y, z: M.view.z, active: M.activePin, ash: M.ashOn, cinematic: M.cinematic, pins: Object.keys(M.pinEls).length, ready: M.ready, seaPts: M.seaPts.length, moving: !!M.target };
  }

  window.AshuraMap = {
    init: init, resize: resize, focusPin: focusPin, pulsePin: pulsePin, setHotRoute: setHotRoute,
    zoomBy: zoomBy, setCinematic: setCinematic, setWeather: setWeather, setBattlePin: setBattlePin,
    setReduced: setReduced, jumpPin: jumpPin, zoomAround: function (f) { zoomBy(f, M.vpW / 2, M.vpH / 2); },
    resetView: function () { centerOn(null, false); }, resetGameView: resetGameView, snapshot: snapshot, _M: M,
    setPinOwner: setPinOwner, setPinMarks: setPinMarks, clearPinMarks: clearPinMarks,
    setPinLabel: setPinLabel, refreshPinLabels: refreshPinLabels, setPinsLocked: lockPins,
    pinToScreen: pinToScreen, clearActive: clearActive,
    worldEl: function () { return M.world; }, pinPos: function (id) { var p = M.pins[id]; return p ? { x: p.x, y: p.y } : null; },
    viewportSize: function () { return { w: M.vpW, h: M.vpH, z: M.view.z }; }
  };
})();
