/*
 * physics.js — 《당구 한판 3D》 물리·규칙 엔진 (UMD)
 * 브라우저에서는 window.BilliardsPhysics, Node 테스트에서는 module.exports 로 쓴다.
 *
 * 좌표: x = 장축(길이 2.84m), z = 단축(폭 1.42m), 단위 m.
 * 홀수 없는 캐롬 테이블(4구 / 3구 / 연습).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BilliardsPhysics = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var TABLE = Object.freeze({ halfX: 1.42, halfZ: 0.71, R: 0.036 });

  var FIXED_DT = 1 / 120;        // 고정 타임스텝
  var SUBSTEPS = 8;              // dt / 8 서브스텝 (터널링 방지)
  var MAX_SPEED = 5.4;           // 풀파워 초기 속도 m/s
  var MIN_SPEED = 0.5;
  /* v1.1 물리 튜닝 (국제식 캐롬 천 · 시모니스 기준)
   * v1.0 진단: ① 당점 0(중앙)이 '스턴'으로 계산돼 정면 충돌 뒤 수구가 3% 속도로 죽었고
   *           ② 구름 감속 0.36 + 쿠션 반발 0.78 이 너무 세서 중간 파워가 2쿠션 만에 멈췄다. */
  var ROLL_DECEL = 0.24;         // 구름 마찰(선형) 감속 m/s^2
  var DRAG_QUAD = 0.012;         // 속도 비례(제곱) 항 1/s — 빠를수록 조금 더 줄고 끝자락은 완만
  var EPS = 0.012;               // 정지 임계 속도 m/s
  var BALL_REST = 0.94;          // 공-공 반발계수
  var CUSHION_REST = 0.84;       // 쿠션 반발계수
  var CUSHION_TANGENT = 0.985;   // 쿠션 접선 감쇠
  /* 당점(상/하) → 첫 접촉 순간 스핀(접촉점 표면 속도 = 배율 × 충돌 전 속도)을 굴림으로 환산:
   *   v_final = (5·v_충돌후 + 2·s)/7
   *   top = 0  → 배율 1.0 (자연 굴림: 정면 충돌 뒤에도 약 31% 속도로 이어 굴러간다)
   *   top = +1 → 배율 2.5 (강한 밀어치기: 약 74%)
   *   top = -1 → 배율 -2.0 (끌어치기: 약 -55% 로 되돌아옴) */
  var SPIN_TOP_K = 1.5;          // 상단(밀어치기) 스핀 배율 1 + top*K
  var SPIN_DRAW_K = 3.0;         // 하단(끌어치기) 스핀 배율 1 + top*K (top=-1 → -2.0)
  var NATURAL_FOLLOW = 0.307;    // 참고용: 정면 충돌 시 자연 굴림 수구 속도 비율 (문서·테스트용 상수)
  var SIDE_CUSHION_K = 0.36;     // 좌우 회전이 쿠션 반사각에 주는 변화량
  var SIDE_CUSHION_DECAY = 0.62; // 쿠션 1회당 사이드 회전 잔존
  var BALL_TANGENT_K = 0.02;     // 공-공 접선 마찰 손실
  var MAX_CATCHUP = 0.5;         // 프레임당 시뮬레이션 최대 보정 시간
  var MAX_STEPS_PER_ADVANCE = 60;
  var GUIDE_BOUNCES = 2;

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function hypot(x, z) { return Math.sqrt(x * x + z * z); }

  var nextUid = 1;

  function makeBalls(mode) {
    var defs;
    if (mode === 'four') {
      defs = [
        { id: 'white', kind: 'cue', color: 'white', x: -0.71, z: 0.10 },
        { id: 'yellow', kind: 'cue', color: 'yellow', x: -0.71, z: -0.10 },
        { id: 'red1', kind: 'red', color: 'red', x: 1.02, z: 0.11 },
        { id: 'red2', kind: 'red', color: 'red', x: 1.02, z: -0.11 }
      ];
    } else {
      // 3구 및 3구 연습
      defs = [
        { id: 'white', kind: 'cue', color: 'white', x: -0.71, z: 0.10 },
        { id: 'yellow', kind: 'cue', color: 'yellow', x: -0.71, z: -0.10 },
        { id: 'red', kind: 'red', color: 'red', x: 1.02, z: 0.0 }
      ];
    }
    return defs.map(function (d) {
      return {
        uid: nextUid++,
        id: d.id, kind: d.kind, color: d.color,
        x: d.x, z: d.z, vx: 0, vz: 0,
        top: 0, side: 0,      // 당점: top +1 밀어치기(상단), -1 끌어치기(하단) / side +1 오른쪽
        shotDir: null
      };
    });
  }

  /* ─────────────────────────── Sim ─────────────────────────── */
  function Sim(opts) {
    opts = opts || {};
    this.mode = opts.mode || 'four';            // 'four' | 'three' | 'practice'
    this.practiceType = opts.practiceType || 'three';
    this.target = opts.target == null ? 0 : (opts.target | 0); // 0 = 목표 없음
    this.foulRule = opts.foulRule || 'minus1';  // 'minus1' | 'none'
    this.scores = [0, 0];
    this.turn = 0;
    this.state = 'aim';                          // 'aim' | 'rolling' | 'over' | 'striking'
    this.winner = null;
    this.lastResult = null;
    this.shotIndex = 0;
    this.practiceHits = 0;
    this.practiceShots = 0;
    this.onEvent = null;
    this.events = [];
    this.track = null;
    this.shotCue = null;
    this.balls = makeBalls(this._tableType());
  }

  Sim.prototype._tableType = function () {
    return this.mode === 'practice' ? this.practiceType : this.mode;
  };

  Sim.prototype.rack = function () {
    this.balls = makeBalls(this._tableType());
    this.state = 'aim';
    this.track = null;
    this.shotCue = null;
    for (var i = 0; i < this.balls.length; i++) {
      this.balls[i].vx = 0; this.balls[i].vz = 0; this.balls[i].top = 0; this.balls[i].side = 0;
    }
  };

  Sim.prototype.resetMatch = function () {
    this.scores = [0, 0];
    this.turn = 0;
    this.winner = null;
    this.lastResult = null;
    this.shotIndex = 0;
    this.practiceHits = 0;
    this.practiceShots = 0;
    this.rack();
  };

  Sim.prototype.cueBall = function (turn) {
    var t = turn == null ? this.turn : turn;
    return this.balls[t === 0 ? 0 : 1];
  };

  Sim.prototype.ballById = function (id) {
    for (var i = 0; i < this.balls.length; i++) if (this.balls[i].id === id) return this.balls[i];
    return null;
  };

  Sim.prototype._emit = function (evt) {
    evt.ts = Date.now();
    if (this.events.length < 400) this.events.push(evt);
    if (typeof this.onEvent === 'function') this.onEvent(evt);
  };

  /** 샷 시작. angle: 라디안 (x축 + = 0, z축 + = PI/2), power: 0..1, top/side: -1..1 */
  Sim.prototype.shoot = function (p) {
    if (this.state !== 'aim') return false;
    p = p || {};
    var power = clamp(p.power == null ? 0.5 : p.power, 0, 1);
    if (power < 0.04) return false;
    var cue = this.cueBall();
    var angle = p.angle == null ? 0 : p.angle;
    var speed = MIN_SPEED + power * (MAX_SPEED - MIN_SPEED);
    var dx = Math.cos(angle), dz = Math.sin(angle);
    cue.vx = dx * speed;
    cue.vz = dz * speed;
    cue.top = clamp(p.top || 0, -1, 1);
    cue.side = clamp(p.side || 0, -1, 1);
    cue.shotDir = { x: dx, z: dz };
    this.shotCue = cue;
    this.state = 'rolling';
    this.shotIndex++;
    if (this.mode === 'practice') this.practiceShots++;
    this.events = [];
    this.track = {
      cushions: 0,
      hitOrder: [],
      cushionsAtHit: [],
      oppCueHit: false,
      cueHits: 0,
      firstHit: null,
      spinUsed: false,
      dir: { x: dx, z: dz },
      startedAt: Date.now()
    };
    this._emit({ type: 'strike', speed: speed, power: power });
    return true;
  };

  Sim.prototype.isRolling = function () { return this.state === 'rolling'; };

  Sim.prototype._anyMoving = function () {
    for (var i = 0; i < this.balls.length; i++) {
      if (this.balls[i].vx !== 0 || this.balls[i].vz !== 0) return true;
    }
    return false;
  };

  /** 프레임 dt(초)를 고정 타임스텝으로 소화한다. */
  Sim.prototype.advance = function (dt) {
    if (this.state !== 'rolling') return;
    var remaining = Math.min(Math.max(dt, 0), MAX_CATCHUP);
    var steps = 0;
    while (remaining > 1e-9 && this.state === 'rolling' && steps < MAX_STEPS_PER_ADVANCE) {
      var step = Math.min(FIXED_DT, remaining);
      this._fixedStep(step);
      remaining -= step;
      steps++;
    }
  };

  Sim.prototype._fixedStep = function (dt) {
    var h = dt / SUBSTEPS;
    for (var s = 0; s < SUBSTEPS && this.state === 'rolling'; s++) this._substep(h);
    if (this.state === 'rolling' && !this._anyMoving()) this._finishShot();
  };

  Sim.prototype._substep = function (h) {
    var balls = this.balls, R = TABLE.R, i, j, b;
    for (i = 0; i < balls.length; i++) {
      b = balls[i];
      var sp = hypot(b.vx, b.vz);
      if (sp > 0) {
        // 선형 구름 마찰 + 약한 제곱 항, 정지 임계(EPS) 아래로 내려가면 0 (끝자락이 완만)
        var dec = (ROLL_DECEL + DRAG_QUAD * sp) * h;
        var ns = sp - dec;
        if (ns <= EPS) { b.vx = 0; b.vz = 0; }
        else { var k = ns / sp; b.vx *= k; b.vz *= k; }
      }
      if (b.side !== 0) {
        b.side *= Math.pow(0.996, h * 60);
        if (Math.abs(b.side) < 0.01) b.side = 0;
      }
      b.x += b.vx * h;
      b.z += b.vz * h;
    }
    for (i = 0; i < balls.length; i++) this._cushions(balls[i]);
    for (i = 0; i < balls.length; i++) {
      for (j = i + 1; j < balls.length; j++) this._collide(balls[i], balls[j]);
    }
    // 안전 클램프 (수치 오차로 공이 테이블 밖으로 못 나감)
    var lx = TABLE.halfX - R, lz = TABLE.halfZ - R;
    for (i = 0; i < balls.length; i++) {
      b = balls[i];
      if (b.x > lx) { b.x = lx; if (b.vx > 0) b.vx = 0; }
      else if (b.x < -lx) { b.x = -lx; if (b.vx < 0) b.vx = 0; }
      if (b.z > lz) { b.z = lz; if (b.vz > 0) b.vz = 0; }
      else if (b.z < -lz) { b.z = -lz; if (b.vz < 0) b.vz = 0; }
    }
  };

  Sim.prototype._cushions = function (b) {
    var R = TABLE.R, lx = TABLE.halfX - R, lz = TABLE.halfZ - R;
    if (b.x > lx) { b.x = lx; if (b.vx > 0) this._bounce(b, -1, 0); }
    else if (b.x < -lx) { b.x = -lx; if (b.vx < 0) this._bounce(b, 1, 0); }
    if (b.z > lz) { b.z = lz; if (b.vz > 0) this._bounce(b, 0, -1); }
    else if (b.z < -lz) { b.z = -lz; if (b.vz < 0) this._bounce(b, 0, 1); }
  };

  /** 쿠션 반사: 법선 반발 + 좌/우 회전(side)에 따른 접선 속도 변화 */
  Sim.prototype._bounce = function (b, nx, nz) {
    var vn = b.vx * nx + b.vz * nz;
    if (vn >= -1e-9) return;
    var tx = -nz, tz = nx;
    var vt = b.vx * tx + b.vz * tz;
    var speedIn = -vn;
    if (b.side !== 0) {
      vt += b.side * SIDE_CUSHION_K * speedIn;   // 회전이 반사 각도를 바꾼다
      b.side *= SIDE_CUSHION_DECAY;
      if (Math.abs(b.side) < 0.01) b.side = 0;
    }
    var vnOut = speedIn * CUSHION_REST;
    vt *= CUSHION_TANGENT;
    b.vx = nx * vnOut + tx * vt;
    b.vz = nz * vnOut + tz * vt;

    if (this.state === 'rolling' && b === this.shotCue) {
      this.track.cushions++;
      this._emit({ type: 'cushion', impact: speedIn, ball: b.id, count: this.track.cushions });
    } else {
      this._emit({ type: 'cushion', impact: speedIn, ball: b.id, count: null });
    }
  };

  Sim.prototype._collide = function (a, b) {
    var R = TABLE.R, minD = 2 * R;
    var dx = b.x - a.x, dz = b.z - a.z;
    var d2 = dx * dx + dz * dz;
    if (d2 >= minD * minD) return;
    var d = Math.sqrt(d2) || 1e-6;
    var nx = dx / d, nz = dz / d;
    var overlap = minD - d;
    a.x -= nx * overlap / 2; a.z -= nz * overlap / 2;
    b.x += nx * overlap / 2; b.z += nz * overlap / 2;
    var rvn = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
    if (rvn > -1e-9) return; // 멀어지는 중
    var impact = -rvn;
    var preA = hypot(a.vx, a.vz), preB = hypot(b.vx, b.vz);
    var j = -(1 + BALL_REST) * rvn / 2;   // 같은 질량, 운동량 보존
    var tx = -nz, tz = nx;
    var rvt = (b.vx - a.vx) * tx + (b.vz - a.vz) * tz;
    var jt = -rvt * BALL_TANGENT_K;
    a.vx -= j * nx + jt * tx; a.vz -= j * nz + jt * tz;
    b.vx += j * nx + jt * tx; b.vz += j * nz + jt * tz;

    this._afterContact(a, b, impact, preA);
    this._afterContact(b, a, impact, preB);
  };

  Sim.prototype._afterContact = function (hitter, other, impact, preSpeed) {
    var isCue = (this.state === 'rolling' && hitter === this.shotCue);
    this._emit({ type: 'ball', impact: impact, a: hitter.id, b: other.id, cue: isCue });
    if (!isCue) return;
    var t = this.track;
    if (other.kind === 'cue' && other.id !== hitter.id) t.oppCueHit = true;
    if (t.hitOrder.indexOf(other.id) === -1) {
      t.hitOrder.push(other.id);
      t.cushionsAtHit.push(t.cushions);
      if (t.hitOrder.length === 2) {
        this._emit({ type: 'second-hit', count: t.cushions, cushionsAtSecond: t.cushionsAtHit[1] });
      }
    }
    t.cueHits++;
    if (!t.firstHit) t.firstHit = other.id;

    // 당점(상/하)은 수구의 첫 공 접촉 순간 한 번만 작용.
    // 충돌 뒤에도 남아 있는 스핀(자연 굴림 포함)이 미끄럼 마찰을 거쳐 구름으로 바뀌는 최종 속도를 바로 반영한다:
    //   v_final = (5·v_after + 2·s)/7,  s = dir · preSpeed · (top>=0 ? 1+top·SPIN_TOP_K : 1+top·SPIN_DRAW_K)
    if (!t.spinUsed) {
      t.spinUsed = true;
      var top = hitter.top || 0;
      var mul = top >= 0 ? (1 + top * SPIN_TOP_K) : (1 + top * SPIN_DRAW_K);
      var u = t.dir;
      var sx = u.x * preSpeed * mul, sz = u.z * preSpeed * mul;
      hitter.vx = (5 * hitter.vx + 2 * sx) / 7;
      hitter.vz = (5 * hitter.vz + 2 * sz) / 7;
      hitter.top = 0;
    }
  };

  /** 3구 실시간 쿠션 카운트 (두 번째 공 접촉 시점에 고정) */
  Sim.prototype.cushionDisplay = function () {
    var t = this.track;
    if (!t) return { count: 0, need: 3, met: false, frozen: false };
    if (t.hitOrder.length >= 2) {
      var c = t.cushionsAtHit[1] || 0;
      return { count: c, need: 3, met: c >= 3, frozen: true };
    }
    return { count: t.cushions, need: 3, met: t.cushions >= 3, frozen: false };
  };

  Sim.prototype._finishShot = function () {
    var t = this.track, i;
    for (i = 0; i < this.balls.length; i++) {
      var b = this.balls[i];
      b.vx = 0; b.vz = 0; b.top = 0; b.side = 0;
    }
    var type = this._tableType();
    var second = t.cushionsAtHit.length >= 2 ? t.cushionsAtHit[1] : null;
    var res = {
      shot: this.shotIndex,
      mode: this.mode,
      type: type,
      cushions: t.cushions,
      cushionsAtSecond: second,
      hitOrder: t.hitOrder.slice(),
      oppCueHit: t.oppCueHit,
      scored: false, foul: false, penalty: 0,
      scorer: null, turnBefore: this.turn, nextTurn: this.turn,
      gameOver: false, winner: null, reason: '',
      scores: null
    };

    if (type === 'four') {
      var bothReds = true;
      for (i = 0; i < this.balls.length; i++) {
        if (this.balls[i].kind === 'red' && t.hitOrder.indexOf(this.balls[i].id) === -1) bothReds = false;
      }
      if (t.oppCueHit) { res.foul = true; res.reason = 'opp-cue'; }
      else if (bothReds) { res.scored = true; res.reason = 'both-reds'; }
      else if (t.hitOrder.length === 0) res.reason = 'miss-all';
      else res.reason = 'one-red';
    } else {
      if (t.hitOrder.length >= 2 && second !== null && second >= 3) { res.scored = true; res.reason = 'three-cushion'; }
      else if (t.hitOrder.length >= 2) res.reason = 'few-cushions';
      else if (t.hitOrder.length === 1) res.reason = 'one-ball';
      else res.reason = 'no-ball';
    }

    if (this.mode === 'practice') {
      if (res.scored) { this.practiceHits++; res.scorer = this.turn; }
      res.nextTurn = this.turn;
      res.scores = this.scores.slice();
      this.lastResult = res;
      this.state = 'aim';
      this._emit({ type: 'result', result: res });
      if (res.scored) this._emit({ type: 'point', practice: true });
      else this._emit({ type: 'miss' });
      return;
    }

    if (res.scored) {
      this.scores[this.turn] += 1;
      res.scorer = this.turn;
      if (this.target > 0 && this.scores[this.turn] >= this.target) {
        res.gameOver = true; res.winner = this.turn;
      }
    } else {
      if (res.foul) {
        res.penalty = this.foulRule === 'minus1' ? -1 : 0;
        if (res.penalty < 0) this.scores[this.turn] = Math.max(0, this.scores[this.turn] - 1);
      }
      if (!res.gameOver) res.nextTurn = 1 - this.turn;
    }
    this.turn = res.nextTurn;
    if (res.gameOver) { this.state = 'over'; this.winner = res.winner; }
    else this.state = 'aim';
    res.scores = this.scores.slice();
    this.lastResult = res;
    this._emit({ type: 'result', result: res });
    if (res.scored) this._emit({ type: 'point', practice: false });
    else if (res.foul) this._emit({ type: 'foul' });
    else this._emit({ type: 'miss' });
  };

  /** 공 위치를 id → [x, z] 맵으로 직접 배치 (프리셋·프리볼). 속도·회전 초기화. */
  Sim.prototype.placeBalls = function (map) {
    for (var id in map) {
      if (!Object.prototype.hasOwnProperty.call(map, id)) continue;
      var b = this.ballById(id);
      if (!b) continue;
      var p = map[id];
      var lx = TABLE.halfX - TABLE.R, lz = TABLE.halfZ - TABLE.R;
      b.x = clamp(p[0], -lx, lx); b.z = clamp(p[1], -lz, lz);
      b.vx = 0; b.vz = 0; b.top = 0; b.side = 0;
    }
    this.track = null; this.shotCue = null; this.events = [];
  };

  /** 연습 모드 되돌리기용 상태 저장/복원 (공 위치·점수·샷 수) */
  Sim.prototype.saveState = function () {
    return {
      balls: this.balls.map(function (b) { return { x: b.x, z: b.z, top: b.top, side: b.side }; }),
      turn: this.turn, scores: this.scores.slice(), winner: this.winner,
      lastResult: this.lastResult ? JSON.parse(JSON.stringify(this.lastResult)) : null,
      shotIndex: this.shotIndex, practiceHits: this.practiceHits, practiceShots: this.practiceShots
    };
  };

  Sim.prototype.restoreState = function (s) {
    if (!s) return false;
    for (var i = 0; i < this.balls.length && i < s.balls.length; i++) {
      var b = this.balls[i], c = s.balls[i];
      b.x = c.x; b.z = c.z; b.vx = 0; b.vz = 0; b.top = c.top || 0; b.side = c.side || 0;
    }
    this.state = 'aim';
    this.turn = s.turn;
    this.scores = s.scores.slice();
    this.winner = s.winner;
    this.lastResult = s.lastResult;
    this.shotIndex = s.shotIndex;
    this.practiceHits = s.practiceHits;
    this.practiceShots = s.practiceShots;
    this.track = null; this.shotCue = null; this.events = [];
    return true;
  };

  /* ─────────────────────── 예상 궤적 가이드 ─────────────────────── */
  /**
   * cue 공에서 angle 방향으로 수평선을 쏴서 첫 공 충돌(고스트볼) 또는
   * 쿠션 반사(GUIDE_BOUNCES 회)를 계산한다. 물리와 같은 반경/테이블 사용.
   */
  Sim.prototype.predict = function (angle) {
    var R = TABLE.R;
    var cue = this.cueBall();
    var out = { segments: [], ghost: null, obj: null, cueAfter: null, end: null };
    if (!cue || this.state !== 'aim') return out;
    var p = { x: cue.x, z: cue.z };
    var d = { x: Math.cos(angle), z: Math.sin(angle) };
    var lx = TABLE.halfX - R, lz = TABLE.halfZ - R;
    var bounce = 0;
    var totalLen = 0;
    var MAX_LEN = 12;
    var safety = 0;

    while (bounce <= GUIDE_BOUNCES && totalLen < MAX_LEN && safety++ < 8) {
      // 벽까지 거리
      var tw = Infinity, wallAxis = '', wallSign = 0;
      if (d.x > 1e-9) { var t1 = (lx - p.x) / d.x; if (t1 < tw) { tw = t1; wallAxis = 'x'; wallSign = 1; } }
      if (d.x < -1e-9) { var t2 = (-lx - p.x) / d.x; if (t2 < tw) { tw = t2; wallAxis = 'x'; wallSign = -1; } }
      if (d.z > 1e-9) { var t3 = (lz - p.z) / d.z; if (t3 < tw) { tw = t3; wallAxis = 'z'; wallSign = 1; } }
      if (d.z < -1e-9) { var t4 = (-lz - p.z) / d.z; if (t4 < tw) { tw = t4; wallAxis = 'z'; wallSign = -1; } }
      if (!(tw > 0)) break;

      // 공 충돌 탐색
      var bestT = tw, bestBall = null;
      for (var i = 0; i < this.balls.length; i++) {
        var b = this.balls[i];
        if (b === cue) continue;
        var ox = b.x - p.x, oz = b.z - p.z;
        var proj = ox * d.x + oz * d.z;
        if (proj <= 0) continue;
        var perp2 = ox * ox + oz * oz - proj * proj;
        var rr = (2 * R) * (2 * R);
        if (perp2 > rr) continue;
        var th = proj - Math.sqrt(Math.max(rr - perp2, 0));
        if (th <= 0 || th > bestT + 1e-7) continue;
        // 시작점이 이미 그 공과 겹쳐 있으면 무시
        if (ox * ox + oz * oz <= rr) continue;
        bestT = th; bestBall = b;
      }

      if (bestBall) {
        var gx = p.x + d.x * bestT, gz = p.z + d.z * bestT;
        out.segments.push({ x1: p.x, z1: p.z, x2: gx, z2: gz, kind: 'cue' });
        totalLen += bestT;
        out.ghost = { x: gx, z: gz };
        out.end = { x: gx, z: gz };
        // 오브젝트 볼 방향 = 중심선 (고스트 → 공 중심)
        var nx = bestBall.x - gx, nz = bestBall.z - gz;
        var nl = hypot(nx, nz) || 1;
        nx /= nl; nz /= nl;
        var objLen = 0.62;
        out.obj = {
          id: bestBall.id,
          dir: { x: nx, z: nz },
          x1: gx + nx * 2 * R, z1: gz + nz * 2 * R,
          x2: gx + nx * (2 * R + objLen), z2: gz + nz * (2 * R + objLen)
        };
        // 수구 절단 방향 (접선 성분)
        var dotn = d.x * nx + d.z * nz;
        var cx = d.x - nx * dotn, cz = d.z - nz * dotn;
        var cl = hypot(cx, cz);
        if (cl > 0.06) {
          cx /= cl; cz /= cl;
          var cueLen = 0.42;
          out.cueAfter = { dir: { x: cx, z: cz }, x1: gx, z1: gz, x2: gx + cx * cueLen, z2: gz + cz * cueLen };
        }
        break;
      }

      // 벽에 닿음
      var wx = p.x + d.x * tw, wz = p.z + d.z * tw;
      out.segments.push({ x1: p.x, z1: p.z, x2: wx, z2: wz, kind: bounce === 0 ? 'cue' : 'bounce' });
      totalLen += tw;
      out.end = { x: wx, z: wz };
      p.x = wx; p.z = wz;
      if (wallAxis === 'x') d.x = -d.x; else d.z = -d.z;
      bounce++;
    }
    return out;
  };

  return {
    TABLE: TABLE,
    FIXED_DT: FIXED_DT,
    SUBSTEPS: SUBSTEPS,
    MAX_SPEED: MAX_SPEED,
    MIN_SPEED: MIN_SPEED,
    ROLL_DECEL: ROLL_DECEL,
    DRAG_QUAD: DRAG_QUAD,
    EPS: EPS,
    BALL_REST: BALL_REST,
    CUSHION_REST: CUSHION_REST,
    CUSHION_TANGENT: CUSHION_TANGENT,
    SPIN_TOP_K: SPIN_TOP_K,
    SPIN_DRAW_K: SPIN_DRAW_K,
    NATURAL_FOLLOW: NATURAL_FOLLOW,
    SIDE_CUSHION_K: SIDE_CUSHION_K,
    SIDE_CUSHION_DECAY: SIDE_CUSHION_DECAY,
    Sim: Sim
  };
});
