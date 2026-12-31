/*
 * physics.js — 《당구 한판 3D》 물리·규칙 엔진 (UMD)
 * 브라우저에서는 window.BilliardsPhysics, Node 테스트에서는 module.exports 로 쓴다.
 *
 * 좌표: x = 장축(길이 2.84m), z = 단축(폭 1.42m), 단위 m.
 * 캐롬(4구 / 3구 / 연습) + v1.2 8볼(포켓볼: 6포켓 · 16공 · 정식 규칙).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BilliardsPhysics = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var TABLE = Object.freeze({ halfX: 1.42, halfZ: 0.71, R: 0.036 });

  /* ── 8볼(포켓볼) 테이블 상수 ──
   * 포켓 6개: 코너 4 + 중앙 사이드 2. 포켓 중심은 레일 교차점(코너) / 중앙 단쿠션 위.
   * 공 중심이 포켓 중심에서 r 안에 들어오면 낙하한다. 공이 쿠션에 닿는 순간의 자리(법선으로 R)가
   * 이미 이 원 안이면 쿠션에서 반사하지 않고 개구부로 통과한다 → Q = sqrt(r² − R²). */
  var POOL = (function () {
    var R = TABLE.R, cornerR = 0.080, sideR = 0.072;
    return Object.freeze({
      cornerR: cornerR, sideR: sideR,
      cornerQ: Math.sqrt(cornerR * cornerR - R * R),
      sideQ: Math.sqrt(sideR * sideR - R * R),
      cueX: -1.05,                    // 브레이크 수구 자리(헤드 스트링 x=-0.71 뒤)
      headX: -TABLE.halfX / 2,        // 헤드 스트링
      footX: TABLE.halfX / 2          // 풋 스폿(삼각 랙 꼭짓점)
    });
  })();
  var POCKETS = Object.freeze([
    Object.freeze({ x: -TABLE.halfX, z: -TABLE.halfZ, r: POOL.cornerR, kind: 'corner' }),
    Object.freeze({ x: 0, z: -TABLE.halfZ, r: POOL.sideR, kind: 'side' }),
    Object.freeze({ x: TABLE.halfX, z: -TABLE.halfZ, r: POOL.cornerR, kind: 'corner' }),
    Object.freeze({ x: -TABLE.halfX, z: TABLE.halfZ, r: POOL.cornerR, kind: 'corner' }),
    Object.freeze({ x: 0, z: TABLE.halfZ, r: POOL.sideR, kind: 'side' }),
    Object.freeze({ x: TABLE.halfX, z: TABLE.halfZ, r: POOL.cornerR, kind: 'corner' })
  ]);
  /* 국제 표준 삼각 랙 배치(꼭짓점이 풋 스폿, 15공 밀집 삼각형).
   * 3열 가운데 = 8번, 뒤 코너 양끝 = 6(솔리드) · 9(스트라이프). */
  var RACK_ROWS = Object.freeze([[1], [2, 10], [11, 8, 3], [4, 12, 13, 5], [6, 14, 7, 15, 9]]);
  function ballGroupOf(num) {
    if (num === 8) return 'eight';
    if (num >= 1 && num <= 7) return 'solid';
    if (num >= 9 && num <= 15) return 'stripe';
    return null;
  }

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
  /* v1.4 쿠션 재정비: 접선(0.985)이 법선(0.84)보다 덜 죽어서 생기던 '반사각 왜곡'(입사 30° → 반사 34°,
   * 가이드선과 실제 궤적 불일치)을 없애기 위해 법선·접선을 같은 0.86으로 맞춰 입사각=반사각으로 만들고,
   * 빠른 쿠션감을 위해 0.84 → 0.86으로 살짝 올렸다. */
  var CUSHION_REST = 0.86;       // 쿠션 반발계수(법선·접선 공통) — 입사각 = 반사각
  var CUSHION_TANGENT = 0.86;    // 쿠션 접선 감쇠(법선과 동일 → 거울 반사)
  /* 당점(상/하) → 첫 접촉 순간 스핀(접촉점 표면 속도 = 배율 × 충돌 전 속도)을 굴림으로 환산:
   *   v_final = (5·v_충돌후 + 2·s)/7
   *   top = 0  → 배율 1.0 (자연 굴림: 정면 충돌 뒤에도 약 31% 속도로 이어 굴러간다)
   *   top = +1 → 배율 2.5 (강한 밀어치기: 약 74%)
   *   top = -1 → 배율 -2.0 (끌어치기: 약 -55% 로 되돌아옴) */
  var SPIN_TOP_K = 1.5;          // 상단(밀어치기) 스핀 배율 1 + top*K
  var SPIN_DRAW_K = 3.0;         // 하단(끌어치기) 스핀 배율 1 + top*K (top=-1 → -2.0)
  var NATURAL_FOLLOW = 0.307;    // 참고용: 정면 충돌 시 자연 굴림 수구 속도 비율 (문서·테스트용 상수)
  var SIDE_CUSHION_K = 0.30;     // v1.4: 좌우 회전 ±1이 쿠션 반사각을 휘게 하는 각(rad ≈ 17.2°)
  var SIDE_CUSHION_DECAY = 0.62; // 쿠션 1회당 사이드 회전 잔존
  var SIDE_CUSHION_LOSS = 0.06;  // v1.4: 풀 사이드 회전이 쿠션에서 잃는 속도 비율(에너지 생성 방지)
  var SIDE_CUSHION_MAX = 1.30;   // 반사각 회전 상한(rad) — 접선으로 꺾여도 공이 거의 되돌지 않게
  var BALL_TANGENT_K = 0.02;     // 공-공 접선 마찰 손실
  var MAX_CATCHUP = 0.5;         // 프레임당 시뮬레이션 최대 보정 시간
  var MAX_STEPS_PER_ADVANCE = 60;
  var GUIDE_BOUNCES = 2;

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function hypot(x, z) { return Math.sqrt(x * x + z * z); }

  var nextUid = 1;

  function makeBalls(mode) {
    var defs;
    if (mode === 'eight') {
      var R8 = TABLE.R;
      var dxRow = 2 * R8 * Math.sqrt(3) / 2 + 0.0008;   // 열 간격(밀집 삼각형)
      var dzCol = 2 * R8 + 0.0006;                       // 한 열 안 공 간격
      defs = [{ id: 'cue', kind: 'cue', color: 'cue', num: 0, group: 'cue', x: POOL.cueX, z: 0 }];
      var pos = {};
      for (var k = 0; k < RACK_ROWS.length; k++) {
        for (var ii = 0; ii < RACK_ROWS[k].length; ii++) {
          pos[RACK_ROWS[k][ii]] = [POOL.footX + k * dxRow, (ii - k / 2) * dzCol];
        }
      }
      for (var n = 1; n <= 15; n++) {
        defs.push({ id: 'b' + n, kind: 'object', color: 'n' + n, num: n, group: ballGroupOf(n), x: pos[n][0], z: pos[n][1] });
      }
      return defs.map(function (d) {
        return {
          uid: nextUid++,
          id: d.id, kind: d.kind, color: d.color, num: d.num, group: d.group,
          x: d.x, z: d.z, vx: 0, vz: 0,
          top: 0, side: 0, shotDir: null, pocketed: false
        };
      });
    }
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
        id: d.id, kind: d.kind, color: d.color, num: 0, group: null,
        x: d.x, z: d.z, vx: 0, vz: 0,
        top: 0, side: 0,      // 당점: top +1 밀어치기(상단), -1 끌어치기(하단) / side +1 오른쪽
        shotDir: null, pocketed: false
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
    this.groups = [null, null];       // 8볼: 선수별 그룹 'solid' | 'stripe' (null = 오픈 테이블)
    this.isOpen = true;               // 8볼: 오픈 테이블 여부
    this.ballInHand = false;          // 8볼: 다음 샷 전 프리볼(수구 아무 데나 배치)
    this.balls = makeBalls(this._tableType());
  }

  Sim.prototype._tableType = function () {
    return this.mode === 'practice' ? this.practiceType : this.mode;
  };

  Sim.prototype._isEight = function () { return this._tableType() === 'eight'; };

  Sim.prototype._resetEightState = function () {
    this.groups = [null, null]; this.isOpen = true; this.ballInHand = false;
  };

  Sim.prototype.rack = function () {
    this.balls = makeBalls(this._tableType());
    this.state = 'aim';
    this.track = null;
    this.shotCue = null;
    for (var i = 0; i < this.balls.length; i++) {
      this.balls[i].vx = 0; this.balls[i].vz = 0; this.balls[i].top = 0; this.balls[i].side = 0; this.balls[i].pocketed = false;
    }
    this._resetEightState();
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
    if (this._isEight()) return this.balls[0];
    var t = turn == null ? this.turn : turn;
    return this.balls[t === 0 ? 0 : 1];
  };

  /** 8볼: 해당 그룹(솔리드/스트라이프)에서 아직 테이블에 남은 공 수 */
  Sim.prototype.remaining = function (group) {
    var n = 0;
    for (var i = 0; i < this.balls.length; i++) {
      var b = this.balls[i];
      if (b.kind === 'object' && !b.pocketed && b.group === group) n++;
    }
    return n;
  };
  Sim.prototype.eightAlive = function () {
    var b = this.ballById('b8');
    return !!(b && !b.pocketed);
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
    if (this._isEight()) {
      this.track.pocketed = [];
      this.track.scratch = false;
      this.track.isBreak = this.shotIndex === 1;
      this.track.isOpenAtStart = this.isOpen;
      this.track.groupsAtStart = this.groups.slice();
      this.track.remainingAtStart = { solid: this.remaining('solid'), stripe: this.remaining('stripe') };
      this.track.turn = this.turn;
      this.ballInHand = false;
    }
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
    var eight = this._isEight();
    for (i = 0; i < balls.length; i++) {
      b = balls[i];
      if (b.pocketed) continue;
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
    // 8볼: 포켓 흡수 판정(6개 포켓 반경 진입 → 낙하·제거)
    if (eight) {
      for (i = 0; i < balls.length; i++) {
        b = balls[i];
        if (!b.pocketed) this._checkPockets(b);
      }
    }
    for (i = 0; i < balls.length; i++) {
      b = balls[i];
      if (!b.pocketed) this._cushions(b);
    }
    for (i = 0; i < balls.length; i++) {
      for (j = i + 1; j < balls.length; j++) this._collide(balls[i], balls[j]);
    }
    if (eight) {
      // 개구부로 통과한 공은 포켓 판정으로 사라진다. 수치 오차 대비 넉넉한 안전 한계만 둔다.
      var hx = TABLE.halfX + 0.05, hz = TABLE.halfZ + 0.05;
      for (i = 0; i < balls.length; i++) {
        b = balls[i];
        if (b.pocketed) continue;
        if (b.x > hx) b.x = hx; else if (b.x < -hx) b.x = -hx;
        if (b.z > hz) b.z = hz; else if (b.z < -hz) b.z = -hz;
      }
    } else {
      // 안전 클램프 (수치 오차로 공이 테이블 밖으로 못 나감)
      var lx = TABLE.halfX - R, lz = TABLE.halfZ - R;
      for (i = 0; i < balls.length; i++) {
        b = balls[i];
        if (b.x > lx) { b.x = lx; if (b.vx > 0) b.vx = 0; }
        else if (b.x < -lx) { b.x = -lx; if (b.vx < 0) b.vx = 0; }
        if (b.z > lz) { b.z = lz; if (b.vz > 0) b.vz = 0; }
        else if (b.z < -lz) { b.z = -lz; if (b.vz < 0) b.vz = 0; }
      }
    }
  };

  /* ── 8볼 포켓 ── */
  Sim.prototype._nearestPocket = function (x, z) {
    var best = 0, bd = Infinity;
    for (var i = 0; i < POCKETS.length; i++) {
      var dx = x - POCKETS[i].x, dz = z - POCKETS[i].z, d = dx * dx + dz * dz;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  };

  Sim.prototype._checkPockets = function (b) {
    for (var p = 0; p < POCKETS.length; p++) {
      var pk = POCKETS[p];
      var dx = b.x - pk.x, dz = b.z - pk.z;
      if (dx * dx + dz * dz < pk.r * pk.r) { this._pocket(b, p); return true; }
    }
    return false;
  };

  Sim.prototype._pocket = function (b, pocketIdx) {
    if (b.pocketed) return;
    var pk = POCKETS[pocketIdx];
    var cx = b.x, cz = b.z;                 // 마지막으로 공이 있던 자리(낙하 애니메이션 시작점)
    b.pocketed = true;
    b.vx = 0; b.vz = 0; b.top = 0; b.side = 0;
    b.x = pk.x; b.z = pk.z;
    var isCue = (this.state === 'rolling' && b === this.shotCue);
    if (this.track && this.state === 'rolling') {
      if (isCue) this.track.scratch = true;
      else if (b.kind === 'object') this.track.pocketed.push({ num: b.num, id: b.id, group: b.group, pocket: pocketIdx });
    }
    this._emit({ type: 'pocket', ball: b.id, num: b.num, pocket: pocketIdx, cue: !!isCue, x: cx, z: cz, px: pk.x, pz: pk.z });
  };

  Sim.prototype._cushionsEight = function (b) {
    var R = TABLE.R, lx = TABLE.halfX - R, lz = TABLE.halfZ - R;
    // 짧은 쿠션(x 벽): 코너 개구부에서만 반사하지 않는다
    if (b.x > lx) {
      if (Math.abs(b.z) > TABLE.halfZ - POOL.cornerQ) {
        if (b.x > lx + 0.06) this._pocket(b, this._nearestPocket(b.x, b.z));
      } else { b.x = lx; if (b.vx > 0) this._bounce(b, -1, 0); }
    } else if (b.x < -lx) {
      if (Math.abs(b.z) > TABLE.halfZ - POOL.cornerQ) {
        if (b.x < -lx - 0.06) this._pocket(b, this._nearestPocket(b.x, b.z));
      } else { b.x = -lx; if (b.vx < 0) this._bounce(b, 1, 0); }
    }
    if (b.pocketed) return;
    // 긴 쿠션(z 벽): 코너 2곳 + 중앙 사이드 1곳 개구부
    var openZ = (Math.abs(b.x) > TABLE.halfX - POOL.cornerQ) || (Math.abs(b.x) < POOL.sideQ);
    if (b.z > lz) {
      if (openZ) {
        if (b.z > lz + 0.06) this._pocket(b, this._nearestPocket(b.x, b.z));
      } else { b.z = lz; if (b.vz > 0) this._bounce(b, 0, -1); }
    } else if (b.z < -lz) {
      if (openZ) {
        if (b.z < -lz - 0.06) this._pocket(b, this._nearestPocket(b.x, b.z));
      } else { b.z = -lz; if (b.vz < 0) this._bounce(b, 0, 1); }
    }
  };

  Sim.prototype._cushions = function (b) {
    if (this._isEight()) { this._cushionsEight(b); return; }
    var R = TABLE.R, lx = TABLE.halfX - R, lz = TABLE.halfZ - R;
    if (b.x > lx) { b.x = lx; if (b.vx > 0) this._bounce(b, -1, 0); }
    else if (b.x < -lx) { b.x = -lx; if (b.vx < 0) this._bounce(b, 1, 0); }
    if (b.z > lz) { b.z = lz; if (b.vz > 0) this._bounce(b, 0, -1); }
    else if (b.z < -lz) { b.z = -lz; if (b.vz < 0) this._bounce(b, 0, 1); }
  };

  /** 쿠션 반사: 입사각=반사각(반발 0.86) + 좌/우 회전(side)은 반사각만 휘게 한다 */
  Sim.prototype._bounce = function (b, nx, nz) {
    var vn = b.vx * nx + b.vz * nz;
    if (vn >= -1e-9) return;
    var tx = -nz, tz = nx;
    var vt = b.vx * tx + b.vz * tz;
    var speedIn = -vn;
    var vnOut = speedIn * CUSHION_REST;
    var vtOut = vt * CUSHION_TANGENT;
    if (b.side !== 0) {
      // v1.4: 반사각을 side·K 만큼 회전(최대 ±1.30rad)시키고, 속도는 오히려 조금 줄인다.
      // (v1.3은 접선 속도를 얹어서 입사 30°·side +1에서 속도가 1.10배로 늘어나는 에너지 생성 버그가 있었다.)
      var ang = Math.atan2(vtOut, vnOut) + b.side * SIDE_CUSHION_K;
      if (ang > SIDE_CUSHION_MAX) ang = SIDE_CUSHION_MAX; else if (ang < -SIDE_CUSHION_MAX) ang = -SIDE_CUSHION_MAX;
      var sp = hypot(vnOut, vtOut) * (1 - SIDE_CUSHION_LOSS * Math.abs(b.side));
      vnOut = Math.cos(ang) * sp; vtOut = Math.sin(ang) * sp;
      b.side *= SIDE_CUSHION_DECAY;
      if (Math.abs(b.side) < 0.01) b.side = 0;
    }
    b.vx = nx * vnOut + tx * vtOut;
    b.vz = nz * vnOut + tz * vtOut;

    if (this.state === 'rolling' && b === this.shotCue) {
      this.track.cushions++;
      this._emit({ type: 'cushion', impact: speedIn, ball: b.id, count: this.track.cushions });
    } else {
      this._emit({ type: 'cushion', impact: speedIn, ball: b.id, count: null });
    }
  };

  Sim.prototype._collide = function (a, b) {
    if (a.pocketed || b.pocketed) return;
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
    // v1.4: 스핀 때문에 수구 속도가 충돌 전 속도를 넘어서는 에너지 과다(얇은 컷 + 풀 밀어치기 1.32×)를 상한으로 막음.
    if (!t.spinUsed) {
      t.spinUsed = true;
      var top = hitter.top || 0;
      var mul = top >= 0 ? (1 + top * SPIN_TOP_K) : (1 + top * SPIN_DRAW_K);
      var u = t.dir;
      var sx = u.x * preSpeed * mul, sz = u.z * preSpeed * mul;
      var nvx = (5 * hitter.vx + 2 * sx) / 7;
      var nvz = (5 * hitter.vz + 2 * sz) / 7;
      var nsp = hypot(nvx, nvz);
      if (nsp > preSpeed && nsp > 1e-9) { var sc = preSpeed / nsp; nvx *= sc; nvz *= sc; }
      hitter.vx = nvx; hitter.vz = nvz;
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

    if (type === 'eight') { this._finishEight(res, t); return; }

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

  /* ── 8볼 규칙 판정 ──
   * 오픈 테이블 → (브레이크 제외) 첫 합법 포켓이 한 그룹으로만 나오면 그 그룹 배정.
   * 파울 = ① 수구 포켓(스크래치) ② 아무 공도 안 맞힘 ③ 배정 후 상대 공·8번 선접촉(또는 오픈에서 8번 선접촉).
   * 파울 시 턴 교대 + 상대 프리볼. 8번 합법 포켓(자기 그룹 7개 모두 포켓 후) → 즉시 승리,
   * 자기 그룹이 남은 채 8번 포켓 또는 8번+스크래치 → 즉시 패배. */
  Sim.prototype._finishEight = function (res, t) {
    var shooter = this.turn;
    var pocketed = t.pocketed || [];
    var nums = pocketed.map(function (p) { return p.num; });
    var solids = 0, stripes = 0, eightPot = false;
    for (var i = 0; i < nums.length; i++) {
      if (nums[i] === 8) eightPot = true;
      else if (ballGroupOf(nums[i]) === 'solid') solids++;
      else if (ballGroupOf(nums[i]) === 'stripe') stripes++;
    }
    var beforeGroup = t.groupsAtStart[shooter];
    var openBefore = t.isOpenAtStart;
    var ownRemBefore = beforeGroup ? t.remainingAtStart[beforeGroup] : (t.remainingAtStart.solid + t.remainingAtStart.stripe);
    var firstBall = t.firstHit ? this.ballById(t.firstHit) : null;
    var foulReason = null;
    if (t.scratch) foulReason = 'scratch';
    else if (!firstBall) foulReason = 'no-hit';
    else {
      var fn = firstBall.num, legal;
      if (beforeGroup) {
        if (fn === 8) legal = ownRemBefore === 0;          // 8번은 자기 그룹을 다 넣은 뒤에만 먼저 맞힐 수 있다
        else legal = ballGroupOf(fn) === beforeGroup;
      } else {
        legal = fn !== 8;                                 // 오픈 테이블: 8번 선접촉은 파울
      }
      if (!legal) foulReason = 'wrong-ball';
    }

    res.type = 'eight';
    res.pot = pocketed.slice();
    res.pocketed = nums.slice();
    res.scratch = !!t.scratch;
    res.foul = !!foulReason;
    res.foulReason = foulReason;
    res.firstHit = firstBall ? firstBall.num : null;
    res.eightPotted = eightPot;
    res.groupsBefore = t.groupsAtStart.slice();
    res.openBefore = openBefore;
    res.isBreak = !!t.isBreak;
    res.solidsPotted = solids; res.stripesPotted = stripes;
    res.scored = false; res.penalty = 0; res.assigned = null;
    res.ballInHand = false; res.keepTurn = false; res.pots = nums.length;

    if (this.mode === 'practice') {
      // 8볼 연습: 턴·승패 부담 없음. 포켓한 공 수만 성공으로 쌓는다. 스크래치는 수구를 헤드 자리로 되살린다.
      res.foul = false; res.foulReason = null;
      res.scored = nums.length > 0;
      this.practiceHits += nums.length;
      if (t.scratch) this._respotCue(this.ballById('cue'));
      res.reason = nums.length ? (eightPot ? 'pot-eight' : 'pot') : (t.scratch ? 'scratch' : (firstBall ? 'no-pot' : 'no-hit'));
      res.nextTurn = this.turn;
      res.gameOver = false; res.winner = null;
      res.scores = this.scores.slice();
      this.lastResult = res;
      this.state = 'aim';
      this.ballInHand = false;
      this._emit({ type: 'result', result: res });
      if (nums.length) this._emit({ type: 'point', practice: true });
      else if (t.scratch) this._emit({ type: 'foul' });
      else this._emit({ type: 'miss' });
      return;
    }

    if (eightPot) {
      var legalWin = !foulReason && !!beforeGroup && ownRemBefore === 0;
      res.gameOver = true;
      if (legalWin) {
        res.winner = shooter; res.reason = 'eight-win'; res.scored = true;
        res.nextTurn = shooter;
      } else {
        res.winner = 1 - shooter;
        res.reason = t.scratch ? 'eight-scratch' : (foulReason ? 'eight-early-foul' : 'eight-early');
        res.foul = true;
        if (!res.foulReason) res.foulReason = 'early-eight';
        res.nextTurn = 1 - shooter;
        if (t.scratch) { var cue0 = this.ballById('cue'); if (cue0) this._respotCue(cue0); }
      }
      this.winner = res.winner; this.state = 'over'; this.turn = res.nextTurn;
      this.ballInHand = false;
      res.groupsAfter = this.groups.slice();
      res.scores = this.scores.slice();
      this.lastResult = res;
      this._emit({ type: 'result', result: res });
      this._emit({ type: 'point', practice: false });
      return;
    }

    // 그룹 배정: 브레이크가 아니고, 파울이 아니고, 오픈 테이블일 때 한 그룹만 포켓했으면 그 그룹으로 확정
    if (openBefore && !res.foul && !t.isBreak) {
      if (solids > 0 && stripes === 0) {
        this.groups[shooter] = 'solid'; this.groups[1 - shooter] = 'stripe'; this.isOpen = false;
        res.assigned = { player: shooter, group: 'solid' };
      } else if (stripes > 0 && solids === 0) {
        this.groups[shooter] = 'stripe'; this.groups[1 - shooter] = 'solid'; this.isOpen = false;
        res.assigned = { player: shooter, group: 'stripe' };
      }
      // 두 그룹을 한 샷에 같이 넣었으면 오픈 유지
    }

    var keep = false;
    if (res.foul) {
      res.nextTurn = 1 - shooter;
      this.ballInHand = true;
      res.ballInHand = true;
      if (t.scratch) { var cue1 = this.ballById('cue'); if (cue1) this._respotCue(cue1); }
    } else if (this.isOpen) {
      if (res.assigned) { keep = true; res.nextTurn = shooter; }
      else res.nextTurn = 1 - shooter;   // 브레이크 포켓·혼합 포켓·노포켓은 오픈 유지하고 턴 교대
      this.ballInHand = false;
    } else {
      var g = this.groups[shooter];
      var ownPots = g === 'solid' ? solids : stripes;
      keep = ownPots > 0;
      res.scored = keep;
      res.nextTurn = keep ? shooter : 1 - shooter;
      this.ballInHand = false;
    }
    res.keepTurn = keep;
    res.groupsAfter = this.groups.slice();
    res.openAfter = this.isOpen;
    res.reason = res.foul ? ('foul-' + res.foulReason) : (keep ? 'pot' : (nums.length ? 'pot-other' : 'no-pot'));
    this.turn = res.nextTurn;
    this.state = 'aim';
    res.scores = this.scores.slice();
    this.lastResult = res;
    this._emit({ type: 'result', result: res });
    if (res.foul) this._emit({ type: 'foul' });
    else if (keep) this._emit({ type: 'point', practice: false });
    else this._emit({ type: 'miss' });
  };

  /** 8볼: 수구를 헤드 자리(또는 가장 가까운 빈 자리)로 다시 올린다 */
  Sim.prototype._respotCue = function (cue) {
    if (!cue) return;
    cue.pocketed = false; cue.vx = 0; cue.vz = 0; cue.top = 0; cue.side = 0;
    var R = TABLE.R, lx = TABLE.halfX - R, lz = TABLE.halfZ - R, minD = 2 * R + 0.004;
    var tries = [[POOL.cueX, 0], [POOL.cueX, 0.24], [POOL.cueX, -0.24], [POOL.cueX, 0.44], [POOL.cueX, -0.44], [-0.9, 0], [-0.9, 0.3], [-0.9, -0.3], [POOL.headX, 0], [0, 0]];
    for (var t = 0; t < tries.length; t++) {
      var x = clamp(tries[t][0], -lx, lx), z = clamp(tries[t][1], -lz, lz), ok = true;
      for (var i = 0; i < this.balls.length; i++) {
        var b = this.balls[i];
        if (b === cue || b.pocketed) continue;
        if (hypot(b.x - x, b.z - z) < minD) { ok = false; break; }
      }
      if (ok) { cue.x = x; cue.z = z; return; }
    }
    cue.x = POOL.cueX; cue.z = 0;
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
      b.vx = 0; b.vz = 0; b.top = 0; b.side = 0; b.pocketed = false;
    }
    this.track = null; this.shotCue = null; this.events = [];
  };

  /** 연습 모드 되돌리기용 상태 저장/복원 (공 위치·점수·샷 수 + 8볼 포켓·그룹) */
  Sim.prototype.saveState = function () {
    return {
      balls: this.balls.map(function (b) { return { x: b.x, z: b.z, top: b.top, side: b.side, pocketed: !!b.pocketed }; }),
      turn: this.turn, scores: this.scores.slice(), winner: this.winner,
      groups: this.groups.slice(), isOpen: this.isOpen, ballInHand: this.ballInHand,
      lastResult: this.lastResult ? JSON.parse(JSON.stringify(this.lastResult)) : null,
      shotIndex: this.shotIndex, practiceHits: this.practiceHits, practiceShots: this.practiceShots
    };
  };

  Sim.prototype.restoreState = function (s) {
    if (!s) return false;
    for (var i = 0; i < this.balls.length && i < s.balls.length; i++) {
      var b = this.balls[i], c = s.balls[i];
      b.x = c.x; b.z = c.z; b.vx = 0; b.vz = 0; b.top = c.top || 0; b.side = c.side || 0;
      b.pocketed = !!c.pocketed;
    }
    this.state = 'aim';
    this.turn = s.turn;
    this.scores = s.scores.slice();
    this.winner = s.winner;
    if (s.groups) this.groups = s.groups.slice();
    if (s.isOpen != null) this.isOpen = s.isOpen;
    this.ballInHand = !!s.ballInHand;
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
  Sim.prototype.predict = function (angle, opts) {
    var R = TABLE.R;
    var cue = this.cueBall();
    var eight = this._isEight();
    var out = { segments: [], ghost: null, obj: null, cueAfter: null, end: null, pocket: null };
    if (!cue || this.state !== 'aim' || cue.pocketed) return out;
    // v1.4: opts.side/top 을 주면 가이드가 실제 물리와 같은 쿠션 반사각·충돌 후 수구 방향을 그린다.
    var sideSpin = (opts && opts.side) || 0;
    var topSpin = (opts && opts.top) || 0;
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
        if (b === cue || b.pocketed) continue;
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
        // 충돌 후 수구가 실제로 가는 방향: v_final = (5·v_after + 2·s)/7
        //   v_after = d − (1+e)/2·(d·n)·n,  s = d·(top 배율)  →  방향 ∝ (5+2·mul)·d − 5·(1+e)/2·(d·n)·n
        // (v1.3은 접선 방향만 그려서 자연 굴림·밀어치기·끌어치기와 어긋났다.)
        var dotn = d.x * nx + d.z * nz;
        var mul = topSpin >= 0 ? (1 + topSpin * SPIN_TOP_K) : (1 + topSpin * SPIN_DRAW_K);
        var kImp = 5 * (1 + BALL_REST) / 2;
        var cx = (5 + 2 * mul) * d.x - kImp * dotn * nx;
        var cz = (5 + 2 * mul) * d.z - kImp * dotn * nz;
        var cl = hypot(cx, cz);
        if (cl > 1e-6) {
          cx /= cl; cz /= cl;
          var cueLen = 0.42;
          out.cueAfter = { dir: { x: cx, z: cz }, x1: gx, z1: gz, x2: gx + cx * cueLen, z2: gz + cz * cueLen };
        }
        break;
      }

      // 공이 없으면 벽에 닿는다. 8볼은 개구부에 닿으면 포켓으로 빨려 들어가 궤적이 끝난다.
      var wx = p.x + d.x * tw, wz = p.z + d.z * tw;
      if (eight) {
        var inOpening = false;
        if (wallAxis === 'x') inOpening = Math.abs(wz) > TABLE.halfZ - POOL.cornerQ;
        else inOpening = Math.abs(wx) > TABLE.halfX - POOL.cornerQ || Math.abs(wx) < POOL.sideQ;
        if (inOpening) {
          var pidx = this._nearestPocket(wx, wz), pk = POCKETS[pidx];
          out.segments.push({ x1: p.x, z1: p.z, x2: pk.x, z2: pk.z, kind: bounce === 0 ? 'cue' : 'bounce' });
          out.end = { x: pk.x, z: pk.z };
          out.pocket = pidx;
          break;
        }
      }
      out.segments.push({ x1: p.x, z1: p.z, x2: wx, z2: wz, kind: bounce === 0 ? 'cue' : 'bounce' });
      totalLen += tw;
      out.end = { x: wx, z: wz };
      p.x = wx; p.z = wz;
      // v1.4: 실제 _bounce 와 같은 식(반발 0.86 거울 반사 + 사이드 회전 각도 회전)으로 반사 방향을 갱신
      var wnx = wallAxis === 'x' ? -wallSign : 0, wnz = wallAxis === 'z' ? -wallSign : 0;
      var wt = { x: -wnz, z: wnx };
      var nin = -(d.x * wnx + d.z * wnz), tin = d.x * wt.x + d.z * wt.z;
      var vnO = nin * CUSHION_REST, vtO = tin * CUSHION_TANGENT;
      if (sideSpin !== 0) {
        var bang = Math.atan2(vtO, vnO) + sideSpin * SIDE_CUSHION_K;
        if (bang > SIDE_CUSHION_MAX) bang = SIDE_CUSHION_MAX; else if (bang < -SIDE_CUSHION_MAX) bang = -SIDE_CUSHION_MAX;
        var bsp = hypot(vnO, vtO) * (1 - SIDE_CUSHION_LOSS * Math.abs(sideSpin));
        vnO = Math.cos(bang) * bsp; vtO = Math.sin(bang) * bsp;
        sideSpin *= SIDE_CUSHION_DECAY;
        if (Math.abs(sideSpin) < 0.01) sideSpin = 0;
      }
      var ox = wnx * vnO + wt.x * vtO, oz = wnz * vnO + wt.z * vtO;
      var ol = hypot(ox, oz) || 1;
      d.x = ox / ol; d.z = oz / ol;
      bounce++;
    }
    return out;
  };

  return {
    TABLE: TABLE,
    POOL: POOL,
    POCKETS: POCKETS,
    RACK_ROWS: RACK_ROWS,
    ballGroupOf: ballGroupOf,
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
    SIDE_CUSHION_LOSS: SIDE_CUSHION_LOSS,
    Sim: Sim
  };
});
