/*
 * 한판 체스 — AI (미니맥스 + 알파베타 + 기물 위치표 PST)
 * 난이도: easy(초급) / medium(중급) / hard(고급)
 * 브라우저: window.ChessAI · Node: module.exports
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'));
  else root.ChessAI = factory(root.ChessEngine);
})(typeof self !== 'undefined' ? self : this, function (E) {
  'use strict';

  var MATE = 100000;
  var INF = 1000000;

  var VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };

  // 기물 위치표(PST) — 흰색 시점, 인덱스 0 = a8 … 63 = h1
  var PST = {
    p: [
      0, 0, 0, 0, 0, 0, 0, 0,
      50, 50, 50, 50, 50, 50, 50, 50,
      10, 10, 20, 30, 30, 20, 10, 10,
      5, 5, 10, 25, 25, 10, 5, 5,
      0, 0, 0, 20, 20, 0, 0, 0,
      5, -5, -10, 0, 0, -10, -5, 5,
      5, 10, 10, -20, -20, 10, 10, 5,
      0, 0, 0, 0, 0, 0, 0, 0
    ],
    n: [
      -50, -40, -30, -30, -30, -30, -40, -50,
      -40, -20, 0, 0, 0, 0, -20, -40,
      -30, 0, 10, 15, 15, 10, 0, -30,
      -30, 5, 15, 20, 20, 15, 5, -30,
      -30, 0, 15, 20, 20, 15, 0, -30,
      -30, 5, 10, 15, 15, 10, 5, -30,
      -40, -20, 0, 5, 5, 0, -20, -40,
      -50, -40, -30, -30, -30, -30, -40, -50
    ],
    b: [
      -20, -10, -10, -10, -10, -10, -10, -20,
      -10, 0, 0, 0, 0, 0, 0, -10,
      -10, 0, 5, 10, 10, 5, 0, -10,
      -10, 5, 5, 10, 10, 5, 5, -10,
      -10, 0, 10, 10, 10, 10, 0, -10,
      -10, 10, 10, 10, 10, 10, 10, -10,
      -10, 5, 0, 0, 0, 0, 5, -10,
      -20, -10, -10, -10, -10, -10, -10, -20
    ],
    r: [
      0, 0, 0, 0, 0, 0, 0, 0,
      5, 10, 10, 10, 10, 10, 10, 5,
      -5, 0, 0, 0, 0, 0, 0, -5,
      -5, 0, 0, 0, 0, 0, 0, -5,
      -5, 0, 0, 0, 0, 0, 0, -5,
      -5, 0, 0, 0, 0, 0, 0, -5,
      -5, 0, 0, 0, 0, 0, 0, -5,
      0, 0, 0, 5, 5, 0, 0, 0
    ],
    q: [
      -20, -10, -10, -5, -5, -10, -10, -20,
      -10, 0, 0, 0, 0, 0, 0, -10,
      -10, 0, 5, 5, 5, 5, 0, -10,
      -5, 0, 5, 5, 5, 5, 0, -5,
      0, 0, 5, 5, 5, 5, 0, -5,
      -10, 5, 5, 5, 5, 5, 0, -10,
      -10, 0, 5, 0, 0, 0, 0, -10,
      -20, -10, -10, -5, -5, -10, -10, -20
    ],
    k: [
      -30, -40, -40, -50, -50, -40, -40, -30,
      -30, -40, -40, -50, -50, -40, -40, -30,
      -30, -40, -40, -50, -50, -40, -40, -30,
      -30, -40, -40, -50, -50, -40, -40, -30,
      -20, -30, -30, -40, -40, -30, -30, -20,
      -10, -20, -20, -20, -20, -20, -20, -10,
      20, 20, 0, 0, 0, 0, 20, 20,
      20, 30, 10, 0, 0, 10, 30, 20
    ],
    // 종반 킹: 중앙으로 적극적으로
    ke: [
      -50, -40, -30, -20, -20, -30, -40, -50,
      -30, -20, -10, 0, 0, -10, -20, -30,
      -30, -10, 20, 30, 30, 20, -10, -30,
      -30, -10, 30, 40, 40, 30, -10, -30,
      -30, -10, 30, 40, 40, 30, -10, -30,
      -30, -10, 20, 30, 30, 20, -10, -30,
      -30, -30, 0, 0, 0, 0, -30, -30,
      -50, -30, -30, -30, -30, -30, -30, -50
    ]
  };

  var DIFF = {
    easy: { depth: 1, quiesce: false, timeMs: 140, randomChance: 0.3, noise: 40 },
    medium: { depth: 3, quiesce: false, timeMs: 420, randomChance: 0, noise: 0 },
    hard: { depth: 4, quiesce: true, timeMs: 1000, randomChance: 0, noise: 0 }
  };

  // 흰색 기준 평가(센티폰)
  function evaluate(s) {
    var b = s.board;
    var score = 0;
    var nonPawn = 0;
    var i, p;
    for (i = 0; i < 64; i++) {
      p = b[i];
      if (p && p[1] !== 'p' && p[1] !== 'k') nonPawn += VAL[p[1]];
    }
    var endgame = nonPawn <= 2600;
    var wb = 0, bb = 0;
    for (i = 0; i < 64; i++) {
      p = b[i];
      if (!p) continue;
      var c = p[0], t = p[1];
      var idx = c === 'w' ? i : (i ^ 56);
      var table = t === 'k' ? (endgame ? PST.ke : PST.k) : PST[t];
      var v = VAL[t] + table[idx];
      if (c === 'w') { score += v; if (t === 'b') wb++; }
      else { score -= v; if (t === 'b') bb++; }
    }
    if (wb >= 2) score += 28;
    if (bb >= 2) score -= 28;
    return score;
  }

  function sideEval(s) { var e = evaluate(s); return s.turn === 'w' ? e : -e; }

  function mvvLva(m) {
    if (!m.captured) return m.promo ? 900 + VAL[m.promo] : 0;
    return 10000 + VAL[m.captured] * 10 - VAL[m.piece[1]];
  }

  function orderMoves(moves) {
    for (var i = 0; i < moves.length; i++) moves[i]._ord = mvvLva(moves[i]);
    moves.sort(function (a, b) { return b._ord - a._ord; });
    return moves;
  }

  function quiesce(s, alpha, beta, qd, ctx) {
    var stand = sideEval(s);
    if (qd <= 0) return stand;
    if (stand >= beta) return beta;
    if (stand > alpha) alpha = stand;
    var legal = E.legalMoves(s);
    if (!legal.length) return E.inCheck(s, s.turn) ? -MATE + (10 - qd) : 0;
    var caps = [];
    for (var i = 0; i < legal.length; i++) if (legal[i].captured || legal[i].promo) caps.push(legal[i]);
    orderMoves(caps);
    for (var j = 0; j < caps.length; j++) {
      var ns = E.makeMove(s, caps[j], true);
      var sc = -quiesce(ns, -beta, -alpha, qd - 1, ctx);
      if (sc >= beta) return beta;
      if (sc > alpha) alpha = sc;
    }
    return alpha;
  }

  function negamax(s, depth, alpha, beta, ply, ctx) {
    if ((++ctx.nodes & 255) === 0 && Date.now() > ctx.deadline) { ctx.aborted = true; return 0; }
    if (ctx.aborted) return 0;
    var legal = E.legalMoves(s);
    if (!legal.length) return E.inCheck(s, s.turn) ? -MATE + ply : 0;
    if (depth <= 0) {
      return ctx.quiesce ? quiesce(s, alpha, beta, 3, ctx) : sideEval(s);
    }
    if (s.halfmove >= 100) return 0;
    orderMoves(legal);
    var best = -INF;
    for (var i = 0; i < legal.length; i++) {
      var ns = E.makeMove(s, legal[i], true);
      var sc = -negamax(ns, depth - 1, -beta, -alpha, ply + 1, ctx);
      if (ctx.aborted) return 0;
      if (sc > best) best = sc;
      if (best > alpha) alpha = best;
      if (alpha >= beta) break;
    }
    return best;
  }

  // 루트 탐색(반복 심화). opts: { rng, timeMs, depth, quiesce, randomChance, noise }
  function searchBest(s, opts) {
    var legal = E.legalMoves(s);
    if (!legal.length) return null;
    var cfg = opts || {};
    var maxDepth = cfg.depth || 2;
    var ctx = {
      deadline: Date.now() + (cfg.timeMs || 500),
      quiesce: !!cfg.quiesce,
      aborted: false,
      nodes: 0
    };
    orderMoves(legal);
    var bestMove = legal[0];
    var bestScore = -INF;
    var reachedDepth = 0;
    for (var d = 1; d <= maxDepth; d++) {
      var alpha = -INF;
      var iterBest = null, iterScore = -INF;
      var scores = [];
      for (var i = 0; i < legal.length; i++) {
        var ns = E.makeMove(s, legal[i], true);
        var sc = -negamax(ns, d - 1, -INF, -alpha, 1, ctx);
        if (ctx.aborted) break;
        if (cfg.noise) sc += ((cfg.rng || Math.random)() * 2 - 1) * cfg.noise;
        scores.push(sc);
        if (sc > iterScore) { iterScore = sc; iterBest = legal[i]; }
        if (sc > alpha) alpha = sc;
      }
      if (ctx.aborted && d > 1) break;
      if (iterBest) {
        bestMove = iterBest; bestScore = iterScore; reachedDepth = d;
        // 이전 최선수를 맨 앞으로 (다음 깊이에서 빨리 잘라내기)
        var idx = legal.indexOf(iterBest);
        if (idx > 0) { legal.splice(idx, 1); legal.unshift(iterBest); }
      }
      if (bestScore >= MATE - 100) break;
      if (Date.now() > ctx.deadline) break;
      if (d >= 2 && legal.length * Math.pow(legal.length, 0.9) > 400000 && false) break;
    }
    return { move: bestMove, score: bestScore, depth: reachedDepth, nodes: ctx.nodes, legal: legal };
  }

  // 난이도별 최선수 선택 — 반환: move (합법 수)
  function chooseMove(s, level, opts) {
    var cfg = DIFF[level] || DIFF.medium;
    var o = {
      rng: (opts && opts.rng) || Math.random,
      timeMs: cfg.timeMs, depth: cfg.depth, quiesce: cfg.quiesce, noise: cfg.noise
    };
    var res = searchBest(s, o);
    if (!res) return null;
    var legal = E.legalMoves(s);
    // 초급: 가끔 다른 합법 수를 고른다(초보가 이길 여지를 주기 위해)
    if (cfg.randomChance > 0 && legal.length > 1 && o.rng() < cfg.randomChance) {
      var pick = legal[Math.floor(o.rng() * legal.length)];
      var same = legal.filter(function (m) { return m.from === res.move.from && m.to === res.move.to && m.promo === res.move.promo; });
      if (same.length) pick = legal[Math.floor(o.rng() * Math.max(1, legal.length - 1))];
      if (pick) return pick;
    }
    return res.move;
  }

  return {
    MATE: MATE,
    VAL: VAL,
    DIFF: DIFF,
    evaluate: evaluate,
    chooseMove: chooseMove,
    searchBest: searchBest
  };
});
