/*
 * 한판 체스 — 규칙 엔진 (외부 의존성 0)
 * 보드 인덱스: 0 = a8 (흰색 시점 왼쪽 위) … 63 = h1
 * 기물 표기: 'wp','wn','wb','wr','wq','wk' / 'bp'…'bk' 또는 null
 * 브라우저: window.ChessEngine · Node: module.exports
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ChessEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var FILES = 'abcdefgh';
  var START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  var KNIGHT_OFF = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
  var KING_OFF = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
  var BISHOP_DIRS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  var ROOK_DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];

  function fileOf(i) { return i & 7; }
  function rankOf(i) { return 8 - (i >> 3); }
  function squareName(i) { return FILES[i & 7] + (8 - (i >> 3)); }
  function parseSquare(name) {
    if (!name || name.length !== 2) return -1;
    var f = FILES.indexOf(name[0]);
    var r = parseInt(name[1], 10);
    if (f < 0 || !(r >= 1 && r <= 8)) return -1;
    return (8 - r) * 8 + f;
  }
  function other(c) { return c === 'w' ? 'b' : 'w'; }
  function findKing(board, color) {
    var k = color + 'k';
    for (var i = 0; i < 64; i++) if (board[i] === k) return i;
    return -1;
  }

  /* ───────────── 상태 ───────────── */

  function positionKey(s) {
    var b = '';
    for (var i = 0; i < 64; i++) b += (s.board[i] || '.');
    return b + ' ' + s.turn + ' ' + (s.castling.K ? 'K' : '') + (s.castling.Q ? 'Q' : '') +
      (s.castling.k ? 'k' : '') + (s.castling.q ? 'q' : '') + ' ' + (s.ep == null ? '-' : s.ep);
  }

  function createState(board, turn, castling, ep, halfmove, fullmove) {
    var s = {
      board: board, turn: turn, castling: castling, ep: ep,
      halfmove: halfmove, fullmove: fullmove, repCounts: {}
    };
    s.repCounts[positionKey(s)] = 1;
    return s;
  }

  function newGame() { return fromFEN(START_FEN); }

  function fromFEN(fen) {
    var parts = String(fen).trim().split(/\s+/);
    var rows = parts[0].split('/');
    if (rows.length !== 8) throw new Error('잘못된 FEN: ' + fen);
    var board = new Array(64).fill(null);
    for (var r = 0; r < 8; r++) {
      var f = 0;
      for (var ci = 0; ci < rows[r].length; ci++) {
        var ch = rows[r][ci];
        if (ch >= '1' && ch <= '8') { f += +ch; }
        else {
          var color = ch === ch.toUpperCase() ? 'w' : 'b';
          board[r * 8 + f] = color + ch.toLowerCase();
          f++;
        }
      }
      if (f !== 8) throw new Error('잘못된 FEN 행: ' + rows[r]);
    }
    var turn = parts[1] === 'b' ? 'b' : 'w';
    var cs = parts[2] || '-';
    var castling = { K: cs.indexOf('K') >= 0, Q: cs.indexOf('Q') >= 0, k: cs.indexOf('k') >= 0, q: cs.indexOf('q') >= 0 };
    var ep = null;
    if (parts[3] && parts[3] !== '-') { var sq = parseSquare(parts[3]); if (sq >= 0) ep = sq; }
    var halfmove = parts[4] != null && parts[4] !== '' ? +parts[4] : 0;
    var fullmove = parts[5] != null && parts[5] !== '' ? +parts[5] : 1;
    return createState(board, turn, castling, ep, halfmove || 0, fullmove || 1);
  }

  function toFEN(s) {
    var rows = [];
    for (var r = 0; r < 8; r++) {
      var row = '', empty = 0;
      for (var f = 0; f < 8; f++) {
        var p = s.board[r * 8 + f];
        if (!p) { empty++; continue; }
        if (empty) { row += empty; empty = 0; }
        row += p[0] === 'w' ? p[1].toUpperCase() : p[1];
      }
      if (empty) row += empty;
      rows.push(row);
    }
    var cs = (s.castling.K ? 'K' : '') + (s.castling.Q ? 'Q' : '') + (s.castling.k ? 'k' : '') + (s.castling.q ? 'q' : '');
    return rows.join('/') + ' ' + s.turn + ' ' + (cs || '-') + ' ' + (s.ep == null ? '-' : squareName(s.ep)) + ' ' + s.halfmove + ' ' + s.fullmove;
  }

  /* ───────────── 공격 판정 ───────────── */

  function isAttacked(board, sq, by) {
    var f = sq & 7, r = sq >> 3;
    // 폰: 흰 폰은 위쪽(행 감소)으로 공격 → (r,f)를 공격하는 흰 폰은 r+1 행에 있다
    var pr = by === 'w' ? r + 1 : r - 1;
    if (pr >= 0 && pr < 8) {
      if (f > 0 && board[pr * 8 + f - 1] === by + 'p') return true;
      if (f < 7 && board[pr * 8 + f + 1] === by + 'p') return true;
    }
    var i, rr, ff, p;
    for (i = 0; i < 8; i++) {
      rr = r + KNIGHT_OFF[i][0]; ff = f + KNIGHT_OFF[i][1];
      if (rr >= 0 && rr < 8 && ff >= 0 && ff < 8 && board[rr * 8 + ff] === by + 'n') return true;
    }
    for (i = 0; i < 8; i++) {
      rr = r + KING_OFF[i][0]; ff = f + KING_OFF[i][1];
      if (rr >= 0 && rr < 8 && ff >= 0 && ff < 8 && board[rr * 8 + ff] === by + 'k') return true;
    }
    for (i = 0; i < 4; i++) {
      rr = r + ROOK_DIRS[i][0]; ff = f + ROOK_DIRS[i][1];
      while (rr >= 0 && rr < 8 && ff >= 0 && ff < 8) {
        p = board[rr * 8 + ff];
        if (p) { if (p[0] === by && (p[1] === 'r' || p[1] === 'q')) return true; break; }
        rr += ROOK_DIRS[i][0]; ff += ROOK_DIRS[i][1];
      }
    }
    for (i = 0; i < 4; i++) {
      rr = r + BISHOP_DIRS[i][0]; ff = f + BISHOP_DIRS[i][1];
      while (rr >= 0 && rr < 8 && ff >= 0 && ff < 8) {
        p = board[rr * 8 + ff];
        if (p) { if (p[0] === by && (p[1] === 'b' || p[1] === 'q')) return true; break; }
        rr += BISHOP_DIRS[i][0]; ff += BISHOP_DIRS[i][1];
      }
    }
    return false;
  }

  function inCheck(s, color) {
    var k = findKing(s.board, color);
    if (k < 0) return false;
    return isAttacked(s.board, k, other(color));
  }

  /* ───────────── 수도 생성 ───────────── */

  function pushPawn(moves, from, to, piece, capType, isPromo) {
    if (isPromo) {
      var promos = ['q', 'r', 'b', 'n'];
      for (var i = 0; i < promos.length; i++) {
        moves.push({ from: from, to: to, piece: piece, captured: capType, promo: promos[i], castle: null, ep: false, double: false });
      }
    } else {
      moves.push({ from: from, to: to, piece: piece, captured: capType, promo: null, castle: null, ep: false, double: false });
    }
  }

  function pseudoMoves(s, color) {
    var moves = [];
    var board = s.board;
    var opp = other(color);
    for (var i = 0; i < 64; i++) {
      var p = board[i];
      if (!p || p[0] !== color) continue;
      var t = p[1], f = i & 7, r = i >> 3;
      if (t === 'p') {
        var dir = color === 'w' ? -1 : 1;
        var startRow = color === 'w' ? 6 : 1;
        var promoRow = color === 'w' ? 0 : 7;
        var r1 = r + dir;
        if (r1 >= 0 && r1 < 8 && !board[r1 * 8 + f]) {
          pushPawn(moves, i, r1 * 8 + f, p, null, r1 === promoRow);
          var r2 = r + 2 * dir;
          if (r === startRow && r2 >= 0 && r2 < 8 && !board[r2 * 8 + f]) {
            moves.push({ from: i, to: r2 * 8 + f, piece: p, captured: null, promo: null, castle: null, ep: false, double: true });
          }
        }
        if (r1 >= 0 && r1 < 8) {
          for (var d = -1; d <= 1; d += 2) {
            var ff = f + d;
            if (ff < 0 || ff > 7) continue;
            var tgt = r1 * 8 + ff;
            var q = board[tgt];
            if (q && q[0] === opp) pushPawn(moves, i, tgt, p, q[1], r1 === promoRow);
            else if (!q && s.ep != null && tgt === s.ep) {
              moves.push({ from: i, to: tgt, piece: p, captured: 'p', promo: null, castle: null, ep: true, double: false });
            }
          }
        }
      } else if (t === 'n') {
        for (var k = 0; k < 8; k++) {
          var rr = r + KNIGHT_OFF[k][0], f2 = f + KNIGHT_OFF[k][1];
          if (rr < 0 || rr > 7 || f2 < 0 || f2 > 7) continue;
          var to1 = rr * 8 + f2, q1 = board[to1];
          if (!q1 || q1[0] === opp) moves.push({ from: i, to: to1, piece: p, captured: q1 ? q1[1] : null, promo: null, castle: null, ep: false, double: false });
        }
      } else if (t === 'b' || t === 'r' || t === 'q') {
        var dirs = t === 'b' ? BISHOP_DIRS : t === 'r' ? ROOK_DIRS : BISHOP_DIRS.concat(ROOK_DIRS);
        for (var di = 0; di < dirs.length; di++) {
          var r3 = r + dirs[di][0], f3 = f + dirs[di][1];
          while (r3 >= 0 && r3 < 8 && f3 >= 0 && f3 < 8) {
            var to2 = r3 * 8 + f3, q2 = board[to2];
            if (!q2) moves.push({ from: i, to: to2, piece: p, captured: null, promo: null, castle: null, ep: false, double: false });
            else {
              if (q2[0] === opp) moves.push({ from: i, to: to2, piece: p, captured: q2[1], promo: null, castle: null, ep: false, double: false });
              break;
            }
            r3 += dirs[di][0]; f3 += dirs[di][1];
          }
        }
      } else if (t === 'k') {
        for (var ki = 0; ki < 8; ki++) {
          var kr = r + KING_OFF[ki][0], kf = f + KING_OFF[ki][1];
          if (kr < 0 || kr > 7 || kf < 0 || kf > 7) continue;
          var kt = kr * 8 + kf, kq = board[kt];
          if (!kq || kq[0] === opp) moves.push({ from: i, to: kt, piece: p, captured: kq ? kq[1] : null, promo: null, castle: null, ep: false, double: false });
        }
        // 캐슬링: 킹·룩 미이동, 경로 비어 있음, 체크 통과 금지
        if (color === 'w' && i === 60) {
          if (s.castling.K && !board[61] && !board[62] && board[63] === 'wr' &&
            !isAttacked(board, 60, 'b') && !isAttacked(board, 61, 'b') && !isAttacked(board, 62, 'b')) {
            moves.push({ from: 60, to: 62, piece: p, captured: null, promo: null, castle: 'K', ep: false, double: false });
          }
          if (s.castling.Q && !board[59] && !board[58] && !board[57] && board[56] === 'wr' &&
            !isAttacked(board, 60, 'b') && !isAttacked(board, 59, 'b') && !isAttacked(board, 58, 'b')) {
            moves.push({ from: 60, to: 58, piece: p, captured: null, promo: null, castle: 'Q', ep: false, double: false });
          }
        } else if (color === 'b' && i === 4) {
          if (s.castling.k && !board[5] && !board[6] && board[7] === 'br' &&
            !isAttacked(board, 4, 'w') && !isAttacked(board, 5, 'w') && !isAttacked(board, 6, 'w')) {
            moves.push({ from: 4, to: 6, piece: p, captured: null, promo: null, castle: 'K', ep: false, double: false });
          }
          if (s.castling.q && !board[3] && !board[2] && !board[1] && board[0] === 'br' &&
            !isAttacked(board, 4, 'w') && !isAttacked(board, 3, 'w') && !isAttacked(board, 2, 'w')) {
            moves.push({ from: 4, to: 2, piece: p, captured: null, promo: null, castle: 'Q', ep: false, double: false });
          }
        }
      }
    }
    return moves;
  }

  function applyToBoard(board, m) {
    var b = board.slice();
    var p = b[m.from];
    b[m.from] = null;
    if (m.ep) {
      var capSq = m.to + (p[0] === 'w' ? 8 : -8);
      b[capSq] = null;
    }
    b[m.to] = m.promo ? p[0] + m.promo : p;
    if (m.castle) {
      var rank = p[0] === 'w' ? 56 : 0;
      if (m.castle === 'K') { b[rank + 5] = b[rank + 7]; b[rank + 7] = null; }
      else { b[rank + 3] = b[rank + 0]; b[rank + 0] = null; }
    }
    return b;
  }

  function legalMoves(s) {
    var out = [];
    var me = s.turn, opp = other(me);
    var pseudo = pseudoMoves(s, me);
    for (var i = 0; i < pseudo.length; i++) {
      var m = pseudo[i];
      var nb = applyToBoard(s.board, m);
      var ks = findKing(nb, me);
      if (ks < 0 || !isAttacked(nb, ks, opp)) out.push(m);
    }
    return out;
  }

  /* ───────────── 수 적용 ───────────── */

  // light=true: 검색 전용 — 반복 횟수(repCounts)를 복사하지 않는다
  function makeMove(s, move, light) {
    var b = applyToBoard(s.board, move);
    var p = s.board[move.from];
    var color = p[0];
    var castling = { K: s.castling.K, Q: s.castling.Q, k: s.castling.k, q: s.castling.q };
    if (p[1] === 'k') {
      if (color === 'w') { castling.K = false; castling.Q = false; }
      else { castling.k = false; castling.q = false; }
    }
    if (move.from === 63 || move.to === 63) castling.K = false;
    if (move.from === 56 || move.to === 56) castling.Q = false;
    if (move.from === 7 || move.to === 7) castling.k = false;
    if (move.from === 0 || move.to === 0) castling.q = false;
    var ep = move.double ? (move.from + move.to) / 2 : null;
    var halfmove = (p[1] === 'p' || move.captured) ? 0 : s.halfmove + 1;
    var fullmove = color === 'b' ? s.fullmove + 1 : s.fullmove;
    var ns = {
      board: b, turn: other(color), castling: castling, ep: ep,
      halfmove: halfmove, fullmove: fullmove, repCounts: s.repCounts
    };
    if (!light) {
      var rc = {};
      for (var k in s.repCounts) rc[k] = s.repCounts[k];
      ns.repCounts = rc;
      var key = positionKey(ns);
      rc[key] = (rc[key] || 0) + 1;
    }
    return ns;
  }

  /* ───────────── 기물 부족 · 상태 ───────────── */

  function isInsufficient(board) {
    var pieces = [];
    for (var i = 0; i < 64; i++) {
      var p = board[i];
      if (!p || p[1] === 'k') continue;
      pieces.push({ t: p[1], light: (((i >> 3) + (i & 7)) % 2) === 0 });
    }
    if (pieces.length === 0) return true;
    if (pieces.length === 1 && (pieces[0].t === 'b' || pieces[0].t === 'n')) return true;
    if (pieces.length >= 2) {
      var allB = true;
      for (var j = 0; j < pieces.length; j++) if (pieces[j].t !== 'b') { allB = false; break; }
      if (allB) {
        var same = true;
        for (var m = 1; m < pieces.length; m++) if (pieces[m].light !== pieces[0].light) { same = false; break; }
        if (same) return true;
      }
    }
    return false;
  }

  // 상태 판정: legalMoves를 이미 알고 있으면 legal 인자로 넘길 수 있다
  function gameStatus(s, legal) {
    var me = s.turn;
    var check = inCheck(s, me);
    var moves = legal || legalMoves(s);
    if (!moves.length) {
      if (check) {
        var w = other(me);
        return { over: true, check: true, result: w === 'w' ? '1-0' : '0-1', winner: w, reason: 'checkmate', legalCount: 0 };
      }
      return { over: true, check: false, result: '1/2-1/2', winner: null, reason: 'stalemate', legalCount: 0 };
    }
    if (s.halfmove >= 100) {
      return { over: true, check: check, result: '1/2-1/2', winner: null, reason: 'fifty', legalCount: moves.length };
    }
    for (var k in s.repCounts) {
      if (s.repCounts[k] >= 3) {
        return { over: true, check: check, result: '1/2-1/2', winner: null, reason: 'repetition', legalCount: moves.length };
      }
    }
    if (isInsufficient(s.board)) {
      return { over: true, check: check, result: '1/2-1/2', winner: null, reason: 'insufficient', legalCount: moves.length };
    }
    return { over: false, check: check, result: null, winner: null, reason: null, legalCount: moves.length };
  }

  /* ───────────── 표준 기보(SAN) ───────────── */

  function toSAN(s, move) {
    var p = s.board[move.from];
    var t = p[1];
    var san;
    if (move.castle) {
      san = move.castle === 'K' ? 'O-O' : 'O-O-O';
    } else if (t === 'p') {
      san = move.captured ? FILES[move.from & 7] + 'x' + squareName(move.to) : squareName(move.to);
      if (move.promo) san += '=' + move.promo.toUpperCase();
    } else {
      var all = legalMoves(s).filter(function (m) {
        return m.from !== move.from && m.to === move.to && s.board[m.from] && s.board[m.from][1] === t;
      });
      var dis = '';
      if (all.length) {
        var sameFile = all.some(function (m) { return (m.from & 7) === (move.from & 7); });
        var sameRank = all.some(function (m) { return (m.from >> 3) === (move.from >> 3); });
        if (!sameFile) dis = FILES[move.from & 7];
        else if (!sameRank) dis = String(8 - (move.from >> 3));
        else dis = squareName(move.from);
      }
      san = t.toUpperCase() + dis + (move.captured ? 'x' : '') + squareName(move.to);
    }
    var ns = makeMove(s, move, true);
    var opp = ns.turn;
    if (inCheck(ns, opp)) {
      var lm = legalMoves(ns);
      san += lm.length ? '+' : '#';
    }
    return san;
  }

  /* ───────────── 보조 ───────────── */

  function findMove(legal, from, to, promo) {
    var i;
    if (promo) {
      for (i = 0; i < legal.length; i++) {
        var m = legal[i];
        if (m.from === from && m.to === to && m.promo === promo) return m;
      }
      return null;
    }
    for (i = 0; i < legal.length; i++) {
      var n = legal[i];
      if (n.from === from && n.to === to) return n;
    }
    return null;
  }

  function pieceCounts(board, color) {
    var c = { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 };
    for (var i = 0; i < 64; i++) {
      var p = board[i];
      if (p && p[0] === color) c[p[1]]++;
    }
    return c;
  }

  // perft (테스트용)
  function perft(s, depth) {
    if (depth === 0) return 1;
    var moves = legalMoves(s);
    if (depth === 1) return moves.length;
    var n = 0;
    for (var i = 0; i < moves.length; i++) {
      n += perft(makeMove(s, moves[i], true), depth - 1);
    }
    return n;
  }

  return {
    START_FEN: START_FEN,
    FILES: FILES,
    newGame: newGame,
    fromFEN: fromFEN,
    toFEN: toFEN,
    positionKey: positionKey,
    squareName: squareName,
    parseSquare: parseSquare,
    fileOf: fileOf,
    rankOf: rankOf,
    other: other,
    findKing: findKing,
    isAttacked: isAttacked,
    inCheck: inCheck,
    pseudoMoves: pseudoMoves,
    legalMoves: legalMoves,
    makeMove: makeMove,
    gameStatus: gameStatus,
    isInsufficient: isInsufficient,
    toSAN: toSAN,
    findMove: findMove,
    pieceCounts: pieceCounts,
    perft: perft
  };
});
