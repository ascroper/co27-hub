/*
 * 한판 체스 — 기물 벡터(Promise 없음, Path2D) — 100×100 상자 기준 오리지널 실루엣
 * 브라우저 전용: window.ChessPieces
 */
(function (root) {
  'use strict';
  var BASE = 'M30 93 H70 Q75 93 75 88 L71 82 H29 L25 88 Q25 93 30 93 Z';

  function circlePath(cx, cy, r) {
    return 'M' + (cx - r) + ' ' + cy + ' a' + r + ' ' + r + ' 0 1 0 ' + (2 * r) + ' 0 a' + r + ' ' + r + ' 0 1 0 ' + (-2 * r) + ' 0 Z';
  }

  var DEFS = {
    p: {
      body: [BASE,
        'M33 82 H67 C65 72 61 66 57 62 H43 C39 66 35 72 33 82 Z',
        'M40 62 H60 V55 H40 Z',
        circlePath(50, 43, 13)],
      fill: [], stroke: []
    },
    r: {
      body: [BASE,
        'M35 82 H65 L62 34 H38 Z',
        'M34 34 H66 V26 H34 Z',
        'M34 26 V12 H43 V19 H47 V12 H53 V19 H57 V12 H66 V26 Z'],
      fill: [], stroke: ['M40 47 H60']
    },
    n: {
      body: [BASE,
        'M36 82 C36 71 35 63 31 57 C27 52 24 48 26 43 C28 39 33 38 36 41 C37 35 41 31 45 27 L42 15 L52 24 C59 26 64 33 64 44 C64 56 60 64 60 71 L64 82 Z'],
      fill: [circlePath(43, 41, 2.8)], stroke: []
    },
    b: {
      body: [BASE,
        'M36 82 H64 C60 68 57 58 53 54 H47 C43 58 40 68 36 82 Z',
        'M41 54 H59 V48 H41 Z',
        'M50 13 C63 22 67 36 59 47 H41 C33 36 37 22 50 13 Z',
        circlePath(50, 9, 4.2)],
      fill: [], stroke: ['M57 27 L44 39']
    },
    q: {
      body: [BASE,
        'M38 82 H62 C59 69 55 59 52 55 H48 C45 59 41 69 38 82 Z',
        'M40 55 H60 V49 H40 Z',
        'M33 49 L28 26 L38 36 L40 20 L47 33 L50 15 L53 33 L60 20 L62 36 L72 26 L67 49 Z'],
      fill: [circlePath(28, 23, 3), circlePath(40, 17, 3), circlePath(50, 11.5, 3.8), circlePath(60, 17, 3), circlePath(72, 23, 3)],
      stroke: []
    },
    k: {
      body: [BASE,
        'M38 82 H62 C59 69 55 59 52 55 H48 C45 59 41 69 38 82 Z',
        'M40 55 H60 V49 H40 Z',
        'M33 49 L29 33 L39 41 L50 31 L61 41 L71 33 L67 49 Z',
        'M46.5 8 H53.5 V13 H58.5 V19 H53.5 V29 H46.5 V19 H41.5 V13 H46.5 Z'],
      fill: [], stroke: []
    }
  };

  var cache = null;

  function getPaths() {
    if (cache) return cache;
    cache = {};
    Object.keys(DEFS).forEach(function (t) {
      var d = DEFS[t];
      var body = new Path2D();
      d.body.forEach(function (p) { body.addPath(new Path2D(p)); });
      var fill = d.fill.map(function (p) { return new Path2D(p); });
      var stroke = d.stroke.map(function (p) { return new Path2D(p); });
      cache[t] = { body: body, fill: fill, stroke: stroke };
    });
    return cache;
  }

  /*
   * draw(ctx, piece, cx, cy, size, pal, opts)
   *   piece: 'wq' 같은 두 글자 | pal: { fill, stroke, lw?, accent? }
   *   opts: { shadow:boolean, alpha:number, rot:number, tilt:number, flat:boolean }
   */
  function draw(ctx, piece, cx, cy, size, pal, opts) {
    opts = opts || {};
    var type = piece.length === 2 ? piece[1] : piece;
    var P = getPaths()[type];
    if (!P) return;
    var s = size / 100;
    ctx.save();
    ctx.globalAlpha = opts.alpha == null ? 1 : opts.alpha;
    ctx.translate(cx, cy);
    if (opts.rot) ctx.rotate(opts.rot);
    if (opts.tilt) ctx.transform(1, 0, opts.tilt, 1, 0, 0);
    ctx.scale(s, s);
    ctx.translate(-50, -50);
    if (opts.shadow !== false) {
      ctx.fillStyle = 'rgba(0,0,0,0.30)';
      ctx.beginPath();
      ctx.ellipse(50, 90, 26, 4.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.fillStyle = pal.fill;
    ctx.fill(P.body);
    if (!opts.flat) {
      ctx.save();
      ctx.clip(P.body);
      var g = ctx.createLinearGradient(0, 6, 0, 96);
      g.addColorStop(0, 'rgba(255,255,255,0.26)');
      g.addColorStop(0.42, 'rgba(255,255,255,0.02)');
      g.addColorStop(1, 'rgba(0,0,0,0.22)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 100, 100);
      ctx.restore();
    }
    ctx.strokeStyle = pal.stroke;
    ctx.lineWidth = pal.lw || 2.6;
    ctx.stroke(P.body);
    var i;
    ctx.fillStyle = pal.stroke;
    for (i = 0; i < P.fill.length; i++) ctx.fill(P.fill[i]);
    ctx.strokeStyle = pal.stroke;
    ctx.lineWidth = 3.4;
    for (i = 0; i < P.stroke.length; i++) ctx.stroke(P.stroke[i]);
    ctx.restore();
  }

  root.ChessPieces = { draw: draw, getPaths: getPaths, TYPES: ['p', 'n', 'b', 'r', 'q', 'k'], pathsReady: getPaths };
})(typeof self !== 'undefined' ? self : this);
