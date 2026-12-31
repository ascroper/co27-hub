/*
 * ai.js — 《당구》 AI 대전 (4구 · 3구 · 8볼)
 * 가짜 치트·무작위 금지: BilliardsPhysics.Sim 복사본으로 후보 샷을 실제 시뮬레이션해 평가하고
 * 난이도(초급/중급/고급)에 따라 후보 수와 각도·파워 오차를 다르게 준다.
 *
 * 사용:
 *   BilliardsAI.choose(sim, { difficulty: 'easy'|'medium'|'hard', rng })
 *   → { angle, power, top, side, meta }
 *   BilliardsAI.evaluate(sim, shot) → 시뮬레이션 결과(실측)
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./physics.js'));
  else root.BilliardsAI = factory(root.BilliardsPhysics);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (BP) {
  'use strict';

  var TABLE = BP.TABLE, R = TABLE.R, POCKETS = BP.POCKETS;
  var HALF_X = TABLE.halfX, HALF_Z = TABLE.halfZ;
  var DEG = Math.PI / 180;

  var DIFF = {
    easy:   { key: 'easy',   label: '초급', errMin: 6.0, errMax: 9.0, powErr: 0.15, alt: 0.40,
              maxCand: { four: 40,  three: 48,  eight: 14 },  budgetMs: 900 },
    medium: { key: 'medium', label: '중급', errMin: 2.2, errMax: 3.5, powErr: 0.07, alt: 0.10,
              maxCand: { four: 84,  three: 96,  eight: 44 },  budgetMs: 1400 },
    hard:   { key: 'hard',   label: '고급', errMin: 0.4, errMax: 0.9, powErr: 0.03, alt: 0,
              maxCand: { four: 168, three: 252, eight: 130 }, budgetMs: 2200 }
  };

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function hypot(x, z) { return Math.sqrt(x * x + z * z); }
  function nowMs() {
    if (typeof performance !== 'undefined' && performance.now) return performance.now();
    return Date.now();
  }
  function angDiff(a, b) {
    var d = a - b;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  /* ── 물리 복사본으로 후보 샷 1개를 실제로 굴려본다 ── */
  function makeClone(sim) {
    return new BP.Sim({
      mode: sim.mode,
      practiceType: sim.practiceType || 'three',
      target: sim.target || 0,
      foulRule: sim.foulRule || 'minus1'
    });
  }
  function runCandidate(clone, base, cand, maxSeconds) {
    clone.restoreState(base);
    clone.events = [];
    var ok = clone.shoot({ angle: cand.angle, power: cand.power, top: cand.top || 0, side: cand.side || 0 });
    if (!ok) return null;
    var dt = 1 / 60, frames = 0, maxF = Math.round((maxSeconds || 9) * 60);
    while (clone.state === 'rolling' && frames < maxF) { clone.advance(dt); frames++; }
    if (clone.state === 'rolling') return { unfinished: true, result: null };
    return { result: clone.lastResult, frames: frames };
  }

  /* ── 기하 헬퍼 ── */
  function segClear(sim, x1, z1, x2, z2, ignoreA, ignoreB) {
    var dx = x2 - x1, dz = z2 - z1, len2 = dx * dx + dz * dz;
    if (len2 < 1e-12) return true;
    var len = Math.sqrt(len2);
    var md = 2 * R * 0.985;
    for (var i = 0; i < sim.balls.length; i++) {
      var b = sim.balls[i];
      if (b.pocketed || b === ignoreA || b === ignoreB) continue;
      var t = ((b.x - x1) * dx + (b.z - z1) * dz) / len2;
      if (t < 0) t = 0; else if (t > 1) t = 1;
      var px = x1 + dx * t, pz = z1 + dz * t;
      if (hypot(b.x - px, b.z - pz) < md) return false;
    }
    return true;
  }

  function legalEightTargets(sim) {
    var cue = sim.cueBall(), own = sim.groups[sim.turn], open = sim.isOpen, list = [];
    var onEight = !open && !!own && sim.remaining(own) === 0;
    for (var i = 0; i < sim.balls.length; i++) {
      var b = sim.balls[i];
      if (b === cue || b.kind !== 'object' || b.pocketed) continue;
      if (onEight) { if (b.num === 8) list.push(b); }
      else if (own) { if (b.group === own) list.push(b); }
      else if (b.num !== 8) list.push(b);
    }
    return { list: list, onEight: onEight };
  }

  /* 8볼: 남은 내 공(또는 오픈이면 아무 공) 중 지금 포켓 가능한 기하학적 경로가 있는가 */
  function openPotExists(sim, turn) {
    var cue = sim.cueBall(), open = sim.isOpen, own = sim.groups[turn];
    var onEight = !open && !!own && sim.remaining(own) === 0;
    for (var i = 0; i < sim.balls.length; i++) {
      var b = sim.balls[i];
      if (b === cue || b.kind !== 'object' || b.pocketed) continue;
      if (onEight) { if (b.num !== 8) continue; }
      else if (own) { if (b.group !== own) continue; }
      else if (b.num === 8) continue;
      for (var p = 0; p < POCKETS.length; p++) {
        var pk = POCKETS[p];
        var ux = pk.x - b.x, uz = pk.z - b.z, ul = hypot(ux, uz) || 1;
        ux /= ul; uz /= ul;
        var gx = b.x - ux * 2 * R, gz = b.z - uz * 2 * R;
        if (Math.abs(gx) > HALF_X - R || Math.abs(gz) > HALF_Z - R) continue;
        var cx = gx - cue.x, cz = gz - cue.z, cl = hypot(cx, cz) || 1;
        if (cl < 2 * R) continue;
        var cosCut = (cx / cl) * ux + (cz / cl) * uz;
        if (cosCut < 0.22) continue;
        if (!segClear(sim, cue.x, cue.z, gx, gz, cue, b)) continue;
        if (!segClear(sim, b.x, b.z, pk.x, pk.z, b, null)) continue;
        return true;
      }
    }
    return false;
  }

  /* ── 후보 생성: 8볼 ── */
  function genEight(sim, diff) {
    var out = [], cue = sim.cueBall();
    // 브레이크(첫 샷)
    if (sim.shotIndex === 0 && sim.mode !== 'practice' && isRacked(sim)) {
      var apex = sim.ballById('b1') || null;
      if (apex) {
        var ba = Math.atan2(apex.z - cue.z, apex.x - cue.x);
        [-0.03, -0.012, 0, 0.012, 0.03].forEach(function (o) {
          out.push({ angle: ba + o, power: 0.98, top: 0, side: 0, tag: 'break' });
        });
        return out;
      }
    }
    var tg = legalEightTargets(sim), list = tg.list.slice();
    list.sort(function (a, b) { return hypot(a.x - cue.x, a.z - cue.z) - hypot(b.x - cue.x, b.z - cue.z); });
    var pocketOrder = POCKETS.map(function (pk, i) { return { pk: pk, i: i }; });
    function addBall(b, powers) {
      var ordered = pocketOrder.slice().sort(function (p1, p2) {
        return hypot(p1.pk.x - b.x, p1.pk.z - b.z) - hypot(p2.pk.x - b.x, p2.pk.z - b.z);
      });
      for (var pi = 0; pi < ordered.length; pi++) {
        var pk = ordered[pi].pk;
        var ux = pk.x - b.x, uz = pk.z - b.z, ul = hypot(ux, uz) || 1;
        ux /= ul; uz /= ul;
        var gx = b.x - ux * 2 * R, gz = b.z - uz * 2 * R;
        if (Math.abs(gx) > HALF_X - R * 1.02 || Math.abs(gz) > HALF_Z - R * 1.02) continue;
        var cx = gx - cue.x, cz = gz - cue.z, cl = hypot(cx, cz) || 1;
        if (cl < 2 * R * 1.02) continue;
        var cosCut = (cx / cl) * ux + (cz / cl) * uz;
        if (cosCut < 0.14) continue;
        if (!segClear(sim, cue.x, cue.z, gx, gz, cue, b)) continue;
        var baseP = clamp(0.24 + (cl + ul) * 0.115 + (1 - cosCut) * 0.12, 0.26, 0.92);
        var ang = Math.atan2(cz, cx);
        for (var k = 0; k < powers.length; k++) {
          out.push({ angle: ang, power: clamp(baseP * powers[k], 0.12, 1), top: 0, side: 0, tag: 'pot', ball: b.num, pocket: ordered[pi].i });
        }
      }
    }
    var powers = diff === 'hard' ? [1, 0.82, 1.22] : diff === 'medium' ? [1, 1.2] : [1];
    var ballsToUse = diff === 'easy' ? list.slice(0, 3) : (diff === 'medium' ? list : list);
    for (var i = 0; i < ballsToUse.length; i++) addBall(ballsToUse[i], powers);

    // 안전타(직접 맞히기) — 포켓 후보가 없거나 막혔을 때 대비
    for (var t = 0; t < Math.min(list.length, 3); t++) {
      var tb = list[t];
      var ta = Math.atan2(tb.z - cue.z, tb.x - cue.x);
      var offs = diff === 'easy' ? [0] : [-0.05, 0, 0.05];
      for (var oi = 0; oi < offs.length; oi++) {
        out.push({ angle: ta + offs[oi], power: 0.36, top: 0, side: 0, tag: 'safe' });
      }
    }
    if (out.length === 0) {
      // 합법 목표가 하나도 없을 때(있기 어렵지만): 가장 가까운 공이라도 향한다
      for (var i2 = 0; i2 < sim.balls.length; i2++) {
        var b2 = sim.balls[i2];
        if (b2 === cue || b2.pocketed || b2.kind !== 'object') continue;
        out.push({ angle: Math.atan2(b2.z - cue.z, b2.x - cue.x), power: 0.4, top: 0, side: 0, tag: 'any' });
        break;
      }
    }
    return out;
  }
  function isRacked(sim) {
    // 브레이크 판별: 오브젝트 공이 모두 풋 스폿 뒤쪽에 뭉쳐 있는지
    var n = 0;
    for (var i = 0; i < sim.balls.length; i++) {
      var b = sim.balls[i];
      if (b.kind === 'object' && !b.pocketed && b.x > BP.POOL.footX - 0.02) n++;
    }
    return n >= 14;
  }

  /* ── 후보 생성: 4구 ── */
  function genFour(sim, diff) {
    var cue = sim.cueBall(), out = [];
    var stepDeg = diff === 'easy' ? 9 : diff === 'medium' ? 5 : 2.5;
    var powers = diff === 'easy' ? [0.45, 0.72] : diff === 'medium' ? [0.34, 0.55, 0.8] : [0.3, 0.45, 0.6, 0.8, 1.0];
    for (var i = 0; i < sim.balls.length; i++) {
      var red = sim.balls[i];
      if (red.kind !== 'red') continue;
      var a0 = Math.atan2(red.z - cue.z, red.x - cue.x);
      for (var o = -27; o <= 27.001; o += stepDeg) {
        for (var k = 0; k < powers.length; k++) {
          out.push({ angle: a0 + o * DEG, power: powers[k], top: 0, side: 0, tag: 'red', off: o });
        }
      }
    }
    // 쿠션 맞춰 들어가는 킥 후보(중급·고급)
    if (diff !== 'easy') {
      var walls = [
        { x: HALF_X - R, pts: [-0.45, -0.22, 0, 0.22, 0.45], axis: 'x' },
        { x: -(HALF_X - R), pts: [-0.45, -0.22, 0, 0.22, 0.45], axis: 'x' },
        { z: HALF_Z - R, pts: [-0.9, -0.45, 0, 0.45, 0.9], axis: 'z' },
        { z: -(HALF_Z - R), pts: [-0.9, -0.45, 0, 0.45, 0.9], axis: 'z' }
      ];
      for (var w = 0; w < walls.length; w++) {
        for (var p = 0; p < walls[w].pts.length; p++) {
          var tx = walls[w].axis === 'x' ? walls[w].x : walls[w].pts[p];
          var tz = walls[w].axis === 'x' ? walls[w].pts[p] : walls[w].z;
          var ang = Math.atan2(tz - cue.z, tx - cue.x);
          out.push({ angle: ang, power: diff === 'hard' ? 0.72 : 0.62, top: 0, side: 0, tag: 'kick' });
        }
      }
    }
    return out;
  }

  /* ── 후보 생성: 3구 ── */
  function genThree(sim, diff) {
    var out = [];
    var stepDeg = diff === 'easy' ? 12 : diff === 'medium' ? 7 : 4;
    var powers = diff === 'easy' ? [0.6, 0.92] : diff === 'medium' ? [0.5, 0.75, 1.0] : [0.48, 0.62, 0.8, 1.0];
    for (var a = 0; a < 360; a += stepDeg) {
      for (var k = 0; k < powers.length; k++) {
        out.push({ angle: a * DEG, power: powers[k], top: 0, side: 0, tag: 'sweep' });
      }
    }
    return out;
  }

  function pickEvenly(list, max) {
    if (list.length <= max) return list;
    var out = [], n = list.length;
    for (var i = 0; i < max; i++) out.push(list[Math.floor(i * n / max)]);
    return out;
  }

  /* ── 점수 ── */
  function scoreEight(clone, r, turn) {
    if (!r) return -1e9;
    if (r.gameOver) return r.winner === turn ? 1000000 : -1000000;
    if (r.foul) return -2000 - (r.foulReason === 'scratch' ? 400 : 0);
    var s = 10; // 합법 컨택
    var pots = r.pots || 0;
    if (r.assigned) { s += 700 + pots * 80; }
    else if (r.keepTurn) { s += 420 + pots * 110; }
    else if (pots > 0) s -= 60;
    if (r.keepTurn || r.assigned) {
      // 다음 샷 자리 보너스(지금 내 그룹으로 바로 넣을 수 있는 자리인가)
      clone.lastResult = r;
      s += openPotExists(clone, turn) ? 140 : 0;
    }
    return s;
  }
  function fourBothRedsReachable(clone, turn) {
    var cue = clone.cueBall(turn), opp = clone.balls[1 - turn];
    for (var i = 0; i < clone.balls.length; i++) {
      var red = clone.balls[i];
      if (red.kind !== 'red') continue;
      var dx = red.x - cue.x, dz = red.z - cue.z, l = hypot(dx, dz) || 1;
      if (l < 2 * R * 1.05) return false;
      if (!segClear(clone, cue.x, cue.z, red.x, red.z, cue, opp)) return false;
    }
    return true;
  }
  function scoreFour(clone, r, turn) {
    if (!r) return -1e9;
    if (r.foul) return -1500 - (r.penalty ? 0 : 0);
    if (r.scored) {
      var s = 1000 + Math.min(r.hitOrder ? r.hitOrder.length : 0, 3);
      if (fourBothRedsReachable(clone, turn)) s += 120;
      return s;
    }
    if (!r.hitOrder || r.hitOrder.length === 0) return -500;
    return 20;
  }
  function scoreThree(clone, r) {
    if (!r) return -1e9;
    if (r.scored) return 1000 + Math.min(r.cushions || 0, 9);
    if (!r.hitOrder || r.hitOrder.length === 0) return -500;
    return 25 + (r.hitOrder.length >= 2 ? 20 : 0) + Math.min(r.cushions || 0, 6) * 4;
  }

  /* ── 공개: evaluate(실측) ── */
  function evaluate(sim, shot, opts) {
    opts = opts || {};
    var clone = makeClone(sim);
    var base = sim.saveState();
    var res = runCandidate(clone, base, {
      angle: shot.angle, power: shot.power, top: shot.top || 0, side: shot.side || 0
    }, opts.maxSeconds || 10);
    if (!res || res.unfinished) return null;
    return res.result;
  }

  /* ── 공개: choose ── */
  function choose(sim, opts) {
    opts = opts || {};
    var diff = DIFF[opts.difficulty] || DIFF.medium;
    var rng = typeof opts.rng === 'function' ? opts.rng : Math.random;
    var t0 = nowMs();
    var budget = opts.budgetMs != null ? opts.budgetMs : diff.budgetMs;
    var type = sim.mode === 'practice' ? sim.practiceType : sim.mode;
    var turn = sim.turn;
    var clone = makeClone(sim);
    var base = sim.saveState();
    var maxSeconds = type === 'eight' ? 11 : 9;

    var cands;
    if (type === 'eight') cands = genEight(sim, diff.key);
    else if (type === 'four') cands = genFour(sim, diff.key);
    else cands = genThree(sim, diff.key);
    cands = pickEvenly(cands, diff.maxCand[type] || 60);

    var scored = [], evaluated = 0;
    for (var i = 0; i < cands.length; i++) {
      if (i > 0 && nowMs() - t0 > budget) break;
      var c = cands[i];
      var res = runCandidate(clone, base, c, maxSeconds);
      if (!res || res.unfinished) continue;
      evaluated++;
      var r = res.result;
      var sc;
      if (type === 'eight') sc = scoreEight(clone, r, turn);
      else if (type === 'four') sc = scoreFour(clone, r, turn);
      else sc = scoreThree(clone, r);
      scored.push({ cand: c, score: sc, result: r });
    }

    scored.sort(function (a, b) { return b.score - a.score; });

    var chosen = null, rank = 0;
    if (scored.length) {
      if (diff.alt > 0 && scored.length > 1 && rng() < diff.alt) {
        var topN = Math.min(3, scored.length);
        rank = 1 + Math.floor(rng() * (topN - 1));
        if (rank >= scored.length) rank = 0;
      }
      chosen = scored[rank];
    } else {
      // 후보 평가가 하나도 안 끝났을 때(시간 초과 등): 합법 공 방향으로 안전하게
      var cue = sim.cueBall(), tx = 0, tz = 0;
      if (type === 'eight') {
        var tg = legalEightTargets(sim);
        var tb = tg.list[0] || sim.balls[1];
        tx = tb.x - cue.x; tz = tb.z - cue.z;
      } else {
        for (var j = 0; j < sim.balls.length; j++) {
          if (sim.balls[j] !== cue) { tx = sim.balls[j].x - cue.x; tz = sim.balls[j].z - cue.z; break; }
        }
      }
      var fa = Math.atan2(tz, tx);
      return {
        angle: fa, power: 0.5, top: 0, side: 0,
        meta: { difficulty: diff.key, fallback: true, evaluated: 0, candidates: cands.length, ms: nowMs() - t0, score: null, intendedAngle: fa, intendedPower: 0.5, rank: 0 }
      };
    }

    var ca = chosen.cand;
    var errAbs = diff.errMin + rng() * (diff.errMax - diff.errMin);
    var errSign = rng() < 0.5 ? -1 : 1;
    var angleErr = errAbs * DEG * errSign;
    var pErr = (rng() * 2 - 1) * diff.powErr;
    var angle = ca.angle + angleErr;
    var power = clamp(ca.power * (1 + pErr), 0.12, 1);

    /* 실수 보정: 난이도 오차를 입힌 뒤에도 파울(4구 상대 수구·8볼 파울·조기 8번 패배)이 나는 샷은
     * 오차를 줄여 다시 본다. 그래도 파울이면 원래 고른 합법 후보 그대로 집는다 → 불법샷 0. */
    function badFinal(a, p) {
      if (type === 'three') return false;
      var rr = runCandidate(clone, base, { angle: a, power: p, top: ca.top || 0, side: ca.side || 0 }, maxSeconds);
      if (!rr || rr.unfinished) return false;
      var r = rr.result;
      if (type === 'three') return false;
      if (type === 'four') return !!r.foul;
      return !!(r.foul || (r.gameOver && r.winner !== turn));
    }
    var tries = 0;
    while (tries < 3 && badFinal(angle, power)) {
      tries++;
      angleErr *= 0.45; pErr *= 0.45;
      angle = ca.angle + angleErr;
      power = clamp(ca.power * (1 + pErr), 0.12, 1);
    }
    if (badFinal(angle, power)) { angle = ca.angle; power = clamp(ca.power, 0.12, 1); angleErr = 0; pErr = 0; }

    /* v1.4 3구 공 미스 보정: 난이도 오차를 입힌 각도가 모든 공을 빗나가면(허공샷)
     * 오차 크기는 그대로 두고 차순위 후보/오차 부호 반대로 한 공 이상은 맞히는 샷을 고른다. */
    if (type === 'three') {
      var hitsSome = function (a, p, tp, sd) {
        var rr = runCandidate(clone, base, { angle: a, power: p, top: tp || 0, side: sd || 0 }, maxSeconds);
        return !!(rr && !rr.unfinished && rr.result && rr.result.hitOrder && rr.result.hitOrder.length > 0);
      };
      if (!hitsSome(angle, power, ca.top, ca.side)) {
        var fixed = false;
        for (var altI = 1; altI <= 4 && !fixed; altI++) {
          var altRank = rank + altI;
          if (altRank >= scored.length) continue;
          var altC = scored[altRank].cand;
          var altA = altC.angle + angleErr, altP = clamp(altC.power * (1 + pErr), 0.12, 1);
          if (hitsSome(altA, altP, altC.top, altC.side)) { chosen = scored[altRank]; rank = altRank; ca = altC; angle = altA; power = altP; fixed = true; }
        }
        if (!fixed) {
          var flipA = ca.angle - angleErr;
          if (hitsSome(flipA, power, ca.top, ca.side)) { angleErr = -angleErr; angle = flipA; fixed = true; }
        }
      }
    }

    return {
      angle: angle, power: power, top: ca.top || 0, side: ca.side || 0,
      meta: {
        difficulty: diff.key, fallback: false,
        intendedAngle: ca.angle, intendedPower: ca.power,
        angleErrorDeg: angleErr / DEG, powerFactor: 1 + pErr, errorRetries: tries,
        tag: ca.tag || null, ball: ca.ball != null ? ca.ball : null, pocket: ca.pocket != null ? ca.pocket : null,
        score: chosen.score, rank: rank,
        evaluated: evaluated, candidates: cands.length, ms: nowMs() - t0,
        predicted: chosen.result ? {
          scored: !!chosen.result.scored, foul: !!chosen.result.foul, foulReason: chosen.result.foulReason || null,
          gameOver: !!chosen.result.gameOver, winner: chosen.result.winner == null ? null : chosen.result.winner,
          pots: chosen.result.pots != null ? chosen.result.pots : (chosen.result.hitOrder ? chosen.result.hitOrder.length : 0),
          reason: chosen.result.reason || null
        } : null
      }
    };
  }

  return {
    DIFF: DIFF,
    choose: choose,
    evaluate: evaluate,
    _internal: { makeClone: makeClone, runCandidate: runCandidate, legalEightTargets: legalEightTargets, openPotExists: openPotExists }
  };
});
