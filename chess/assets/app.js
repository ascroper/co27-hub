/*
 * 한판 체스 — 화면 컨트롤러 (app.js)
 * 의존: engine.js · ai.js · pieces.js · themes.js · audio.js · cutscene.js
 */
(function () {
  'use strict';
  var E = window.ChessEngine, AI = window.ChessAI, Pcs = window.ChessPieces, TH = window.ChessThemes, Aud = window.HanpanAudio, CS = window.ChessCutscene;
  function $(id) { return document.getElementById(id); }

  var SET_KEY = 'hanpan-chess-settings-v1';
  var REC_KEY = 'hanpan-chess-record-v1';
  var ROOM_KEY = 'hanpan-chess-rooms-v1';
  var DEFAULTS = { theme: 'crimson', autoTheme: true, killMotion: true, speed: 'normal', killStyle: 'default', mateScene: 'random', sfx: true, bgm: false, bgmVol: 0.6, rotate: true, aiLevel: 'medium' };
  var POINTS = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  var PIECE_KO = { p: '폰', n: '나이트', b: '비숍', r: '룩', q: '퀸', k: '킹' };
  var LEVEL_KO = { easy: '초급', medium: '중급', hard: '고급' };
  var REASON_KO = { checkmate: '체크메이트', stalemate: '스테일메이트', fifty: '50수 규칙', repetition: '3회 동형 반복', insufficient: '기물 부족' };

  function load(key, def) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return JSON.parse(JSON.stringify(def));
      var o = JSON.parse(raw);
      var out = JSON.parse(JSON.stringify(def));
      for (var k in o) if (k in out) out[k] = o[k];
      return out;
    } catch (e) { return JSON.parse(JSON.stringify(def)); }
  }
  function save(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {} }

  var settings = load(SET_KEY, DEFAULTS);
  var record = load(REC_KEY, { p1: 0, p2: 0, draws: 0 });
  var rooms = load(ROOM_KEY, {});
  var bg = null;
  var screen = 'title';
  var game = null;
  var sheetKind = null;
  var boardDirty = true;
  var toastTimer = 0;
  var roomState = { code: null };
  var boardWrap, boardCv;

  /* ───────────── 게임 상태 ───────────── */

  function createGame(opts) {
    var g = {
      mode: opts.mode || '2p',
      aiLevel: opts.aiLevel || settings.aiLevel,
      roomCode: opts.roomCode || null,
      states: [opts.fen ? E.fromFEN(opts.fen) : E.newGame()],
      logs: [],
      selected: null,
      legal: [],
      status: null,
      orientation: 'w',
      thinking: false,
      result: null,
      pendingPromo: null,
      anim: null,
      busy: false,
      epoch: 0,
      lastAutoPly: -99,
      boardSize: 320
    };
    return g;
  }
  function cur() { return game.states[game.states.length - 1]; }
  function refreshLegal() {
    game.legal = E.legalMoves(cur());
    game.status = E.gameStatus(cur(), game.legal);
    if (game.status.over) game.result = game.status;
  }

  function sideName(side) {
    if (side === 'w') return '플레이어 1';
    if (game && game.mode === 'ai') return 'AI · ' + LEVEL_KO[game.aiLevel];
    return '플레이어 2';
  }
  function evalPawns(state) {
    var e = AI.evaluate(state) / 100;
    return Math.max(-20, Math.min(20, e));
  }

  /* ───────────── 테마 ───────────── */

  function applyTheme(id) {
    var th = TH.applyCss(id);
    if (bg) bg.setTheme(id);
    var bar = $('evalBar'), fill = $('evalFill');
    if (bar) { bar.style.background = th.evalBlack; fill.style.background = th.evalWhite; }
    boardDirty = true;
  }

  /* ───────────── 사운드 설정 반영 ───────────── */

  function syncAudioSettings() {
    Aud.setSfx(settings.sfx);
    Aud.setVolume(settings.bgmVol);
    var qs = $('quickSfx'), qb = $('quickBgm');
    if (qs) { qs.setAttribute('aria-pressed', settings.sfx ? 'true' : 'false'); qs.textContent = settings.sfx ? '효과음 켜짐' : '효과음 꺼짐'; }
    if (qb) { qb.setAttribute('aria-pressed', settings.bgm ? 'true' : 'false'); qb.textContent = settings.bgm ? '배경음 켜짐' : '배경음 꺼짐'; }
  }

  function setSetting(k, v) {
    settings[k] = v; save(SET_KEY, settings);
    if (k === 'theme') applyTheme(v);
    if (k === 'sfx' || k === 'bgm') syncAudioSettings();
    if (k === 'bgmVol') Aud.setVolume(v);
    if (k === 'bgm') { if (v) { Aud.unlock(); Aud.setVolume(settings.bgmVol); Aud.setBgm(true); } else Aud.setBgm(false); }
    boardDirty = true;
  }

  /* ───────────── 화면 전환 ───────────── */

  function showScreen(name) {
    screen = name;
    $('app').setAttribute('data-screen', name);
    $('titleScreen').hidden = name !== 'title';
    $('gameScreen').hidden = name !== 'game';
    if (name === 'game') {
      requestAnimationFrame(function () { layout(); });
    } else {
      renderRecord();
    }
  }

  function layout() {
    if (!game || screen !== 'game') return;
    var area = $('boardArea');
    var availW = area.clientWidth, availH = area.clientHeight;
    if (availW < 10 || availH < 10) return;
    var foeH = $('foeStrip').offsetHeight, youH = $('youStrip').offsetHeight;
    var stripsH = foeH + youH + 12;
    var size = Math.floor(Math.min(availW, availH - stripsH));
    if (size < 120) size = Math.max(100, Math.min(availW, Math.floor(availH - stripsH)));
    game.boardSize = size;
    boardWrap.style.width = size + 'px';
    boardWrap.style.height = size + 'px';
    $('evalWrap').style.paddingTop = (foeH + 6) + 'px';
    var numH = $('evalNum').offsetHeight + 4;
    $('evalBar').style.height = Math.max(60, size - numH) + 'px';
    boardDirty = true;
  }

  /* ───────────── 게임 시작 ───────────── */

  function startGame(opts) {
    opts = opts || {};
    game = createGame(opts);
    if (game.mode === 'ai') { settings.aiLevel = game.aiLevel; save(SET_KEY, settings); }
    refreshLegal();
    closeSheet();
    showScreen('game');
    syncUI();
    requestAnimationFrame(function () { layout(); });
    Aud.unlock();
    Aud.sfx('start');
  }

  /* ───────────── 수 두기 ───────────── */

  function doMove(move) {
    if (!move) return;
    var s = cur();
    var mover = s.turn;
    var san = E.toSAN(s, move);
    var capType = move.captured || null;
    var prevEval = evalPawns(s);
    var ns = E.makeMove(s, move);
    var legal = E.legalMoves(ns);
    var status = E.gameStatus(ns, legal);
    game.states.push(ns);
    game.logs.push({ san: san, move: move, color: mover, captured: capType });
    game.selected = null;
    game.legal = legal;
    game.status = status;
    game.anim = { move: move, start: performance.now(), dur: 150 };
    if ((game.mode === '2p' || game.mode === 'room') && settings.rotate) game.orientation = ns.turn;
    boardDirty = true;

    maybeAutoTheme(ns, status, prevEval, game.logs.length);
    syncUI();
    afterMoveFlow(move, capType, status, mover);
  }

  function afterMoveFlow(move, capType, status, mover) {
    var isMate = status.over && status.reason === 'checkmate';
    var isDraw = status.over && status.reason !== 'checkmate';
    var styleIdx = capType ? pickKillStyle(capType) : 0;
    var themeId = settings.theme;

    function afterKill() {
      if (isMate) {
        if (settings.mateScene === 'off') { Aud.sfx('mate'); finishGame(status); return; }
        game.busy = true;
        Aud.duck(true);
        var chimed = false;
        CS.play({ kind: 'mate', scene: pickMateScene(), winnerColor: status.winner },
          { duration: settings.speed === 'fast' ? 3200 : 5200, theme: TH.get(themeId),
            onPhase: function (p) { if (p === 'finale') { chimed = true; Aud.sfx('mate'); } else Aud.sfx(p === 'impact' ? 'boom' : p); } },
          function () { if (!chimed) Aud.sfx('mate'); Aud.duck(false); game.busy = false; finishGame(status); });
      } else if (isDraw) {
        finishGame(status);
      } else {
        if (capType && status.check) Aud.sfx('check');
        scheduleAiIfNeeded();
      }
    }

    if (capType && settings.killMotion) {
      game.busy = true;
      boardWrap.classList.add('tilt');
      var dur = settings.speed === 'fast' ? 1500 : 2600;
      Aud.duck(true);
      CS.play({ kind: 'kill', style: CS.KILL_STYLES[styleIdx].id, victim: (mover === 'w' ? 'b' : 'w') + capType, attacker: mover + move.piece[1], points: POINTS[capType] || 0 },
        { duration: dur, theme: TH.get(themeId),
          onPhase: function (p) { if (p === 'impact') { Aud.sfx('boom'); Aud.sfx('capture', styleIdx); try { navigator.vibrate(40); } catch (e) {} } else Aud.sfx(p); } },
        function () {
          boardWrap.classList.remove('tilt');
          Aud.duck(false);
          game.busy = false;
          afterKill();
        });
    } else {
      if (capType) Aud.sfx('capture', styleIdx);
      else if (move.castle) Aud.sfx('castle');
      else if (move.promo) Aud.sfx('promo');
      else Aud.sfx('move');
      if (status.check && !isMate && !capType) Aud.sfx('check');
      afterKill();
    }
  }

  function pickKillStyle(capType) {
    var ids = CS.KILL_STYLES.map(function (s) { return s.id; });
    var st = settings.killStyle;
    if (st === 'random') return Math.floor(Math.random() * ids.length);
    if (st !== 'default') { var i = ids.indexOf(st); if (i >= 0) return i; }
    return Math.max(0, ids.indexOf(CS.DEFAULT_BY_PIECE[capType] || 'slash'));
  }
  function pickMateScene() {
    var ids = CS.MATE_SCENES.map(function (s) { return s.id; });
    if (settings.mateScene === 'random') return ids[Math.floor(Math.random() * ids.length)];
    return ids.indexOf(settings.mateScene) >= 0 ? settings.mateScene : 'crown';
  }

  function maybeAutoTheme(ns, status, prevEval, ply) {
    if (!settings.autoTheme || status.over) return;
    var last = game.lastAutoPly;
    var reason = null;
    if (status.check && ply - last >= 2) reason = 'check';
    else if (ply - last >= 4) {
      var ne = evalPawns(ns);
      if (prevEval * ne < 0 && Math.abs(ne - prevEval) >= 1.0) reason = 'flow';
    }
    if (!reason) return;
    var nt = TH.next(settings.theme);
    settings.theme = nt; save(SET_KEY, settings);
    applyTheme(nt);
    game.lastAutoPly = ply;
    var thName = TH.get(nt).name;
    toast(reason === 'check' ? '체크! 흐름이 바뀌어 테마가 「' + thName + '」로 바뀌었어요' : '흐름이 뒤집혀 테마가 「' + thName + '」로 바뀌었어요');
  }

  function scheduleAiIfNeeded() {
    if (!game || game.mode !== 'ai' || game.result) return;
    if (cur().turn !== 'b') return;
    game.thinking = true;
    var epoch = game.epoch;
    syncUI();
    requestAnimationFrame(function () {
      setTimeout(function () {
        if (!game || game.epoch !== epoch || !game.thinking || cur().turn !== 'b' || game.result) return;
        var s = cur();
        var mv = null;
        try { mv = AI.chooseMove(s, game.aiLevel); } catch (e) { mv = game.legal[0]; }
        if (!game || game.epoch !== epoch) return;
        game.thinking = false;
        if (!mv) { syncUI(); return; }
        doMove(mv);
      }, 240);
    });
  }

  function finishGame(status) {
    game.result = status;
    game.thinking = false;
    if (game.mode === '2p' || game.mode === 'room') {
      if (status.result === '1-0') record.p1++;
      else if (status.result === '0-1') record.p2++;
      else record.draws++;
      save(REC_KEY, record);
    }
    syncUI();
    openSheet('result');
  }

  /* ───────────── 입력 ───────────── */

  function boardIndexFromEvent(e) {
    var rect = boardCv.getBoundingClientRect();
    var x = (e.clientX - rect.left) / rect.width, y = (e.clientY - rect.top) / rect.height;
    if (x < 0 || x >= 1 || y < 0 || y >= 1) return -1;
    var vc = Math.floor(x * 8), vr = Math.floor(y * 8);
    var flip = game.orientation !== 'w';
    return flip ? (7 - vr) * 8 + (7 - vc) : vr * 8 + vc;
  }

  function handleSquare(sq) {
    if (sq < 0 || !game || game.busy || game.result || game.thinking || game.pendingPromo) return;
    var s = cur();
    if (game.mode === 'ai' && s.turn === 'b') return;
    var p = s.board[sq];
    if (game.selected != null) {
      var cands = game.legal.filter(function (m) { return m.from === game.selected && m.to === sq; });
      if (cands.length) {
        if (cands.length > 1 || cands[0].promo) {
          game.pendingPromo = { from: game.selected, to: sq, cands: cands };
          openSheet('promo');
          return;
        }
        doMove(cands[0]);
        return;
      }
      if (p && p[0] === s.turn) { game.selected = sq; Aud.sfx('ui'); boardDirty = true; syncUI(); return; }
      game.selected = null; boardDirty = true; syncUI();
      return;
    }
    if (p && p[0] === s.turn) { game.selected = sq; Aud.sfx('ui'); boardDirty = true; syncUI(); }
  }

  function undo() {
    if (!game || game.busy || game.thinking) return;
    if (game.states.length <= 1) { toast('무를 수가 없어요'); return; }
    game.epoch++;
    if (game.result) { closeSheet(); game.result = null; }
    game.states.pop(); game.logs.pop();
    if (game.mode === 'ai') {
      while (game.states.length > 1 && cur().turn !== 'w') { game.states.pop(); game.logs.pop(); }
    }
    game.selected = null; game.pendingPromo = null; game.anim = null; game.thinking = false;
    refreshLegal();
    game.result = null;
    if ((game.mode === '2p' || game.mode === 'room') && settings.rotate) game.orientation = cur().turn;
    boardDirty = true;
    Aud.sfx('ui');
    syncUI();
    if (game.status.check) Aud.sfx('check');
    scheduleAiIfNeededSafe();
  }
  function scheduleAiIfNeededSafe() {
    // 무르기 후 AI 차례로 남는 경우는 없지만(흰 차례까지 되돌림) 안전장치
    if (game && game.mode === 'ai' && !game.result && cur().turn === 'b') scheduleAiIfNeeded();
  }

  /* ───────────── 렌더: 체스판 ───────────── */

  function boardToView(idx) {
    var r = idx >> 3, c = idx & 7;
    return game.orientation === 'w' ? [r, c] : [7 - r, 7 - c];
  }
  function viewToBoard(vr, vc) {
    return game.orientation === 'w' ? vr * 8 + vc : (7 - vr) * 8 + (7 - vc);
  }

  function drawBoard(now) {
    var size = game.boardSize;
    var dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    var px = Math.round(size * dpr);
    if (boardCv.width !== px || boardCv.height !== px) { boardCv.width = px; boardCv.height = px; }
    var ctx = boardCv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    var th = TH.get(settings.theme);
    var cell = size / 8;
    var s = cur();
    var vr, vc, idx, light;
    // 칸
    for (vr = 0; vr < 8; vr++) {
      for (vc = 0; vc < 8; vc++) {
        light = ((vr + vc) & 1) === 0;
        ctx.fillStyle = light ? th.sqLight : th.sqDark;
        ctx.fillRect(vc * cell, vr * cell, cell + 0.5, cell + 0.5);
      }
    }
    // 살짝 광택 (왼쪽 위 → 오른쪽 아래 그라데이션)
    var g = ctx.createLinearGradient(0, 0, size, size);
    g.addColorStop(0, 'rgba(255,255,255,0.10)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,0.16)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);

    // 직전 수 표시
    var last = game.logs[game.logs.length - 1];
    if (last) {
      [last.move.from, last.move.to].forEach(function (sq) {
        var v = boardToView(sq);
        ctx.fillStyle = th.lastTint;
        ctx.fillRect(v[1] * cell, v[0] * cell, cell + 0.5, cell + 0.5);
      });
    }
    // 선택 칸
    if (game.selected != null) {
      var sv = boardToView(game.selected);
      ctx.fillStyle = th.selTint;
      ctx.fillRect(sv[1] * cell, sv[0] * cell, cell + 0.5, cell + 0.5);
      ctx.strokeStyle = th.accent2; ctx.lineWidth = Math.max(2, cell * 0.045);
      ctx.strokeRect(sv[1] * cell + 1, sv[0] * cell + 1, cell - 2, cell - 2);
    }
    // 합법 수 표시
    if (game.selected != null) {
      var seen = {};
      game.legal.forEach(function (m) {
        if (m.from !== game.selected || seen[m.to]) return;
        seen[m.to] = 1;
        var v = boardToView(m.to);
        var cx = (v[1] + 0.5) * cell, cy = (v[0] + 0.5) * cell;
        var isCap = !!s.board[m.to] || m.ep;
        if (isCap) {
          ctx.save();
          ctx.strokeStyle = th.capRing; ctx.lineWidth = Math.max(3, cell * 0.085);
          ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 4;
          ctx.beginPath(); ctx.arc(cx, cy, cell * 0.43, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        } else {
          ctx.save();
          ctx.fillStyle = th.dot;
          ctx.strokeStyle = th.dotEdge; ctx.lineWidth = Math.max(1, cell * 0.02);
          ctx.beginPath(); ctx.arc(cx, cy, cell * 0.155, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.restore();
        }
      });
    }
    // 좌표
    ctx.font = '700 ' + Math.max(9, Math.round(cell * 0.155)) + 'px -apple-system, "Pretendard Variable", Pretendard, "Noto Sans KR", sans-serif';
    ctx.textBaseline = 'alphabetic';
    for (vc = 0; vc < 8; vc++) {
      idx = viewToBoard(7, vc); light = ((7 + vc) & 1) === 0;
      ctx.fillStyle = light ? th.coordLight : th.coordDark;
      ctx.textAlign = 'right';
      ctx.fillText(E.FILES[idx & 7], (vc + 0.92) * cell, (7 + 0.9) * cell);
    }
    for (vr = 0; vr < 8; vr++) {
      idx = viewToBoard(vr, 0); light = ((vr + 0) & 1) === 0;
      ctx.fillStyle = light ? th.coordLight : th.coordDark;
      ctx.textAlign = 'left';
      ctx.fillText(String(8 - (idx >> 3)), 0.08 * cell, (vr + 0.22) * cell);
    }
    // 기물
    var anim = game.anim;
    var animP = -1;
    if (anim) {
      animP = (now - anim.start) / anim.dur;
      if (animP > 1) { game.anim = null; anim = null; animP = -1; }
    }
    var ps = cell * 0.9;
    for (idx = 0; idx < 64; idx++) {
      var p = s.board[idx];
      if (!p) continue;
      if (anim && idx === anim.move.from) continue;
      var vv = boardToView(idx);
      Pcs.draw(ctx, p, (vv[1] + 0.5) * cell, (vv[0] + 0.5) * cell, ps, p[0] === 'w' ? th.pLight : th.pDark, {});
    }
    if (anim) {
      var ep = animP < 0 ? 1 : (1 - Math.pow(1 - animP, 3));
      var va = boardToView(anim.move.from), vb = boardToView(anim.move.to);
      var ax = (va[1] + 0.5) * cell, ay = (va[0] + 0.5) * cell;
      var bx = (vb[1] + 0.5) * cell, by = (vb[0] + 0.5) * cell;
      var mp = s.board[anim.move.to] || anim.move.piece;
      var px2 = ax + (bx - ax) * ep, py2 = ay + (by - ay) * ep;
      Pcs.draw(ctx, mp, px2, py2, ps * (1 + 0.08 * Math.sin(ep * Math.PI)), mp[0] === 'w' ? th.pLight : th.pDark, {});
    }
    // 체크 표시 (킹 붉은 링)
    if (game.status && game.status.check && !game.result) {
      var ksq = E.findKing(s.board, s.turn);
      if (ksq >= 0) {
        var kv = boardToView(ksq);
        var kx = (kv[1] + 0.5) * cell, ky = (kv[0] + 0.5) * cell;
        var pulse = 0.5 + 0.14 * Math.sin(now / 140);
        ctx.save();
        ctx.strokeStyle = th.ring; ctx.lineWidth = Math.max(3, cell * 0.075);
        ctx.shadowColor = th.ring; ctx.shadowBlur = 16;
        ctx.beginPath(); ctx.arc(kx, ky, cell * (0.42 + 0.04 * pulse), 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 0.25;
        var rg = ctx.createRadialGradient(kx, ky, 0, kx, ky, cell * 0.6);
        rg.addColorStop(0, th.ring); rg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = rg; ctx.fillRect(kx - cell * 0.6, ky - cell * 0.6, cell * 1.2, cell * 1.2);
        ctx.restore();
      }
    }
    boardDirty = false;
  }

  function boardLoop(now) {
    requestAnimationFrame(boardLoop);
    if (screen !== 'game' || !game) return;
    var animating = game.anim && (now - game.anim.start) <= game.anim.dur + 20;
    var pulsing = game.status && game.status.check && !game.result;
    if (game.anim && (now - game.anim.start) > game.anim.dur + 20) { game.anim = null; }
    if (!boardDirty && !animating && !pulsing) return;
    drawBoard(now);
  }

  /* ───────────── 렌더: 정보 패널 ───────────── */

  function renderRecord() {
    var line = '연전 전적 · 플레이어 1 ' + record.p1 + '승 : ' + record.p2 + '승 플레이어 2' + (record.draws ? ' · 무승부 ' + record.draws : '');
    var el = $('recordLine');
    if (el) el.textContent = line;
  }

  var stripSig = { foe: '', you: '' };
  function renderStrip(which, side, capTypes, advPts) {
    var th = TH.get(settings.theme);
    var nameEl = $(which === 'foe' ? 'foeName' : 'youName');
    var capEl = $(which === 'foe' ? 'foeCaps' : 'youCaps');
    var advEl = $(which === 'foe' ? 'foeAdv' : 'youAdv');
    var stripEl = $(which === 'foe' ? 'foeStrip' : 'youStrip');
    nameEl.textContent = sideName(side);
    var sig = side + '|' + th.id + '|' + capTypes.join('');
    if (stripSig[which] !== sig) {
      stripSig[which] = sig;
      capEl.innerHTML = '';
      var defColor = side === 'w' ? 'b' : 'w';
      var pal = defColor === 'w' ? th.pLight : th.pDark;
      capTypes.forEach(function (t) {
        var c = document.createElement('canvas');
        var sz = 22, d = 2;
        c.width = sz * d; c.height = sz * d;
        c.style.width = sz + 'px'; c.style.height = sz + 'px';
        var cx = c.getContext('2d');
        cx.setTransform(d, 0, 0, d, 0, 0);
        Pcs.draw(cx, defColor + t, sz / 2, sz / 2 - 1, sz * 1.05, pal, { shadow: false });
        capEl.appendChild(c);
      });
    }
    if (advPts > 0) {
      advEl.hidden = false;
      advEl.textContent = '+' + advPts;
      stripEl.classList.add('lead');
    } else {
      advEl.hidden = true;
      advEl.textContent = '';
      stripEl.classList.remove('lead');
    }
  }

  function capturedLists(state) {
    var init = { q: 1, r: 2, b: 2, n: 2, p: 8 };
    var w = E.pieceCounts(state.board, 'w'), b = E.pieceCounts(state.board, 'b');
    var capByWhite = [], capByBlack = [];
    ['q', 'r', 'b', 'n', 'p'].forEach(function (t) {
      var i;
      for (i = 0; i < Math.max(0, init[t] - b[t]); i++) capByWhite.push(t);
      for (i = 0; i < Math.max(0, init[t] - w[t]); i++) capByBlack.push(t);
    });
    return { w: capByWhite, b: capByBlack };
  }

  function badgeText() {
    if (!game) return '';
    if (game.result) return game.result.reason === 'checkmate' ? '체크메이트' : '무승부';
    if (game.thinking) return 'AI 생각 중…';
    if (game.status.check) return '체크! ' + sideName(cur().turn) + ' 차례';
    return sideName(cur().turn) + ' 차례';
  }

  function statusText() {
    if (!game) return '';
    var s = cur();
    if (game.result) {
      if (game.result.reason === 'checkmate') return '체크메이트 · ' + sideName(game.result.winner) + ' 승리';
      return '무승부 · ' + REASON_KO[game.result.reason];
    }
    if (game.thinking) return 'AI 생각 중…';
    if (game.status.check) return '체크! ' + sideName(s.turn) + ' 차례';
    return sideName(s.turn) + ' 차례';
  }

  function renderMoveList(paper) {
    var logs = game.logs;
    var rows = [];
    for (var i = 0; i < logs.length; i += 2) {
      rows.push({ no: i / 2 + 1, w: logs[i] ? logs[i].san : '', b: logs[i + 1] ? logs[i + 1].san : '', onlyW: !logs[i + 1] });
    }
    if (!rows.length) return '';
    var last = rows.length - 1;
    return rows.map(function (r, i) {
      var cls = i === last ? 'last' + (r.onlyW ? ' only-w' : '') : '';
      return '<li' + (cls ? ' class="' + cls + '"' : '') + '><span class="mv-no">' + r.no + '.</span><span class="mv-w">' + r.w + '</span><span class="mv-b">' + r.b + '</span></li>';
    }).join('');
  }

  function syncUI() {
    if (!game) return;
    var s = cur();
    var th = TH.get(settings.theme);
    // 턴 배지
    var badge = $('turnBadge'), ttext = $('turnText');
    badge.classList.toggle('check', !!(game.status && game.status.check && !game.result));
    badge.classList.toggle('over', !!game.result);
    badge.setAttribute('data-side', s.turn);
    ttext.textContent = badgeText();
    // 사이드 패널
    var modeTxt = game.mode === 'ai' ? 'AI 대전 · ' + LEVEL_KO[game.aiLevel] : (game.mode === 'room' ? '방 ' + game.roomCode + ' · 2인용' : '한 폰 2인용');
    $('sideMode').textContent = modeTxt;
    $('sideStatus').textContent = statusText();
    $('sideStatus').classList.toggle('check', !!(game.status && game.status.check && !game.result));
    var ev = game.result && game.result.reason === 'checkmate' ? (game.result.winner === 'w' ? 20 : -20) : evalPawns(s);
    var who = game.mode === 'ai' ? ['내 쪽', 'AI'] : ['백', '흑'];
    var evTxt = Math.abs(ev) < 0.3 ? '우세: 팽팽해요' : (ev > 0 ? '우세: ' + who[0] + ' +' + ev.toFixed(1) : '우세: ' + who[1] + ' +' + (-ev).toFixed(1));
    $('sideEval').textContent = evTxt;
    // 평가 바 (흰색 비율이 아래에서부터)
    var share = 1 / (1 + Math.exp(-ev * 0.55));
    if (game.result && game.result.reason === 'checkmate') share = game.result.winner === 'w' ? 1 : 0;
    $('evalFill').style.height = (share * 100).toFixed(1) + '%';
    if (game.result && game.result.reason === 'checkmate') $('evalNum').textContent = game.result.winner === 'w' ? '1-0' : '0-1';
    else $('evalNum').textContent = (ev > 0 ? '+' : '') + ev.toFixed(1);
    // 잡은 기물 · 점수차
    var cap = capturedLists(s);
    var diff = 0;
    cap.w.forEach(function (t) { diff += POINTS[t]; });
    cap.b.forEach(function (t) { diff -= POINTS[t]; });
    var bottomSide = game.orientation === 'w' ? 'w' : 'b';
    var topSide = bottomSide === 'w' ? 'b' : 'w';
    renderStrip('you', bottomSide, cap[bottomSide], bottomSide === 'w' ? Math.max(0, diff) : Math.max(0, -diff));
    renderStrip('foe', topSide, cap[topSide], topSide === 'w' ? Math.max(0, diff) : Math.max(0, -diff));
    // 기보
    var ml = $('sideMoveList');
    var html = renderMoveList();
    if (!html) ml.innerHTML = '<li class="mv-empty">아직 둔 수가 없어요</li>';
    else { ml.innerHTML = html; ml.scrollTop = ml.scrollHeight; }
    // 무르기 버튼
    var canUndo = game.states.length > 1 && !game.busy;
    Array.prototype.forEach.call(document.querySelectorAll('[data-act="undo"]'), function (b) { b.disabled = !canUndo; });
    // 생각 중 표시
    var msg = $('boardMsg');
    if (game.thinking) {
      if (!msg) {
        msg = document.createElement('div');
        msg.id = 'boardMsg'; msg.className = 'board-msg';
        msg.innerHTML = '<span class="spinner" aria-hidden="true"></span><span>AI 생각 중…</span>';
        boardWrap.appendChild(msg);
      }
    } else if (msg) { msg.remove(); }
    // 열려 있는 시트가 상태 의존 시트면 갱신하지 않음(입력 중 방해 방지)
    boardDirty = true;
  }

  /* ───────────── 토스트 ───────────── */

  function toast(msg, ms) {
    var t = $('toast');
    t.textContent = msg;
    t.classList.toggle('over-sheet', !!sheetKind);
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, ms || 2400);
  }

  /* ───────────── 종이쪽지 시트 ───────────── */

  function openSheet(kind) {
    sheetKind = kind;
    renderSheet();
    $('sheetLayer').hidden = false;
    Aud.sfx('ui');
  }
  function closeSheet() {
    if (!sheetKind) return;
    if (sheetKind === 'promo' && game) { game.pendingPromo = null; game.selected = null; boardDirty = true; }
    sheetKind = null;
    $('sheetLayer').hidden = true;
  }
  function $_(sel) { return document.querySelector(sel); }
  function rerenderSheet(keepScroll) {
    var body = $('sheetBody');
    var st = body.scrollTop;
    renderSheet();
    if (keepScroll) body.scrollTop = st;
  }

  function chip(act, value, label, pressed, extra) {
    return '<button type="button" class="p-chip" data-act="' + act + '" data-value="' + value + '" aria-pressed="' + (pressed ? 'true' : 'false') + '"' + (extra || '') + '>' + label + '</button>';
  }
  function sw(act, checked, label) {
    return '<button type="button" class="p-switch" role="switch" data-act="' + act + '" aria-checked="' + (checked ? 'true' : 'false') + '" aria-label="' + label + '"></button>';
  }

  function buildMenu() {
    var th = TH.get(settings.theme);
    var s = '';
    s += '<div class="p-sec"><span class="p-label">모드</span><div class="chips">';
    s += chip('set-mode', '2p', '한 폰 2인용', game && game.mode !== 'ai');
    s += chip('set-mode', 'ai:easy', 'AI 초급', game && game.mode === 'ai' && game.aiLevel === 'easy');
    s += chip('set-mode', 'ai:medium', 'AI 중급', game && game.mode === 'ai' && game.aiLevel === 'medium');
    s += chip('set-mode', 'ai:hard', 'AI 고급', game && game.mode === 'ai' && game.aiLevel === 'hard');
    s += '</div><p class="p-note">모드를 바꾸면 새 대국을 시작해요.</p></div>';

    s += '<div class="p-sec"><span class="p-label">보드 테마</span><div class="chips">';
    TH.order.forEach(function (id) {
      var t = TH.list[id];
      s += '<button type="button" class="p-chip" data-act="set-theme" data-value="' + id + '" aria-pressed="' + (settings.theme === id ? 'true' : 'false') + '"><span class="sw" style="background:linear-gradient(135deg,' + t.sqLight + ' 50%,' + t.sqDark + ' 50%)"></span>' + t.name + '</button>';
    });
    s += '</div><div class="p-toggle-row"><span class="p-toggle-text"><span class="p-name">테마 자동 전환</span><span class="p-desc">흐름이 뒤집히거나 체크가 나오면 다음 테마로 바뀌어요</span></span>' + sw('set-auto', settings.autoTheme, '테마 자동 전환') + '</div></div>';

    s += '<div class="p-sec"><span class="p-label">킬모션</span>';
    s += '<div class="p-toggle-row"><span class="p-toggle-text"><span class="p-name">킬모션 컷신</span><span class="p-desc">기물을 잡을 때 클로즈업 컷신과 +점수 팝업</span></span>' + sw('set-kill', settings.killMotion, '킬모션 컷신') + '</div>';
    s += '<span class="p-label" style="margin-top:8px">속도</span><div class="chips">' + chip('set-speed', 'normal', '보통', settings.speed === 'normal') + chip('set-speed', 'fast', '빠르게', settings.speed === 'fast') + '</div>';
    s += '<span class="p-label" style="margin-top:10px">연출</span><div class="chips">';
    s += chip('set-killstyle', 'default', '기물별 기본', settings.killStyle === 'default');
    s += chip('set-killstyle', 'random', '랜덤', settings.killStyle === 'random');
    CS.KILL_STYLES.forEach(function (k) { s += chip('set-killstyle', k.id, k.name, settings.killStyle === k.id); });
    s += '</div></div>';

    s += '<div class="p-sec"><span class="p-label">체크메이트 컷신</span><div class="chips">';
    s += chip('set-matescene', 'random', '랜덤', settings.mateScene === 'random');
    s += chip('set-matescene', 'off', '끄기', settings.mateScene === 'off');
    CS.MATE_SCENES.forEach(function (m) { s += chip('set-matescene', m.id, m.name, settings.mateScene === m.id); });
    s += '</div></div>';

    s += '<div class="p-sec"><span class="p-label">소리</span>';
    s += '<div class="p-toggle-row"><span class="p-toggle-text"><span class="p-name">효과음</span><span class="p-desc">착지 탁, 잡기 타격, 체크 경고, 체크메이트 차임</span></span>' + sw('set-sfx', settings.sfx, '효과음') + '</div>';
    s += '<div class="p-toggle-row"><span class="p-toggle-text"><span class="p-name">배경음</span><span class="p-desc">오리지널 5곡을 섞어서 이어 틀어요</span></span>' + sw('set-bgm', settings.bgm, '배경음') + '</div>';
    s += '<label class="p-name" style="display:flex;gap:12px;align-items:center;min-height:44px">볼륨<input type="range" data-vol min="0" max="100" value="' + Math.round(settings.bgmVol * 100) + '" style="flex:1;accent-color:#8A1C2B"></label></div>';

    s += '<div class="p-sec"><span class="p-label">2인용 보드</span><div class="p-toggle-row"><span class="p-toggle-text"><span class="p-name">턴마다 자동 회전</span><span class="p-desc">둘 차례인 쪽이 아래에 오도록 보드가 180° 돌아가요</span></span>' + sw('set-rotate', settings.rotate, '보드 자동 회전') + '</div></div>';

    s += '<div class="p-sec"><span class="p-label">연전 전적</span><p class="p-note" style="margin-top:0;color:#2B2118;font-weight:800;font-size:14px">플레이어 1 ' + record.p1 + '승 : ' + record.p2 + '승 플레이어 2' + (record.draws ? ' · 무승부 ' + record.draws : '') + '</p><div class="p-actions"><button type="button" class="p-btn ghost" data-act="reset-record">전적 초기화</button></div></div>';
    return s;
  }

  function buildThemes() {
    var s = '<div class="p-sec"><span class="p-label">보드 · 배경 테마</span><div class="chips">';
    TH.order.forEach(function (id) {
      var t = TH.list[id];
      s += '<button type="button" class="p-chip" data-act="set-theme" data-value="' + id + '" aria-pressed="' + (settings.theme === id ? 'true' : 'false') + '"><span class="sw" style="background:linear-gradient(135deg,' + t.sqLight + ' 50%,' + t.sqDark + ' 50%)"></span>' + t.name + '</button>';
    });
    s += '</div><p class="p-note">' + TH.get(settings.theme).desc + '</p>';
    s += '<div class="p-toggle-row" style="margin-top:6px"><span class="p-toggle-text"><span class="p-name">테마 자동 전환</span><span class="p-desc">흐름이 뒤집히거나 체크가 나오면 다음 테마로 바뀌어요</span></span>' + sw('set-auto', settings.autoTheme, '테마 자동 전환') + '</div></div>';
    s += '<div class="p-actions"><button type="button" class="p-btn" data-act="close-sheet">이 테마로 둘게요</button></div>';
    return s;
  }

  function buildMoves() {
    var html = renderMoveList();
    var s = '';
    if (!html) s += '<p class="p-empty">아직 둔 수가 없어요.</p>';
    else s += '<ol class="movelist-paper">' + html + '</ol>';
    s += '<p class="p-note">' + statusText() + '</p>';
    s += '<div class="p-actions"><button type="button" class="p-btn ghost" data-act="close-sheet">닫기</button></div>';
    return s;
  }

  function buildPromo() {
    var s = '<div class="p-sec"><p class="p-note" style="margin-top:0;color:#2B2118;font-weight:800;font-size:15px">어떤 기물로 승진할까요?</p><div class="promo-grid" style="margin-top:10px">';
    ['q', 'r', 'b', 'n'].forEach(function (t) {
      s += '<button type="button" class="promo-btn" data-act="promo-pick" data-value="' + t + '"><canvas data-promo="' + t + '" width="108" height="108"></canvas><span>' + PIECE_KO[t] + '</span></button>';
    });
    s += '</div></div>';
    return s;
  }

  function buildRoom() {
    var s = '';
    s += '<div class="p-sec"><span class="p-label">방 코드</span>';
    if (roomState.code) {
      s += '<div class="room-code" id="roomCodeText">' + roomState.code.split('').map(function (c) { return '<span>' + c + '</span>'; }).join('') + '</div>';
      s += '<div class="p-actions"><button type="button" class="p-btn ghost" data-act="room-copy">코드 복사</button><button type="button" class="p-btn" data-act="room-start">이 코드로 2인용 시작</button></div>';
    } else {
      s += '<div class="p-actions" style="margin-top:0"><button type="button" class="p-btn" data-act="room-create">4자리 방 코드 만들기</button></div>';
    }
    s += '</div>';
    s += '<div class="p-sec"><span class="p-label">친구 코드로 입장</span>';
    s += '<input class="p-input" id="roomInput" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" placeholder="4자리 코드" aria-label="4자리 방 코드">';
    s += '<div class="p-actions"><button type="button" class="p-btn" data-act="room-join">입장</button></div></div>';
    s += '<p class="p-note">지금은 정적 호스팅이라 같은 기기에서만 확인되는 <b>로컬 4자리 코드</b>예요. 다른 폰끼리 실시간으로 붙는 온라인 대전은 다음 업데이트에서 열어요.</p>';
    return s;
  }

  function buildResult() {
    var r = game.result || { reason: 'draw', winner: null, result: '1/2-1/2' };
    var isMate = r.reason === 'checkmate';
    var kicker, title, sub;
    if (isMate) {
      kicker = '체크메이트';
      title = sideName(r.winner) + ' 승리';
      sub = '외통수예요. 킹을 지킬 수가 없어요.';
    } else {
      kicker = '무승부';
      title = REASON_KO[r.reason] || '무승부';
      sub = r.reason === 'stalemate' ? '둘 수가 없는데 체크는 아니에요.' : (r.reason === 'fifty' ? '50수 동안 잡기와 폰 이동이 없었어요.' : (r.reason === 'repetition' ? '같은 자리가 세 번 나왔어요.' : '서로 이길 수 있는 기물이 없어요.'));
    }
    var plies = game.logs.length;
    var moves = Math.ceil(plies / 2);
    var s = '';
    s += '<div class="p-sec"><p class="result-kicker">' + kicker + '</p><h3 class="result-title">' + title + '</h3><p class="result-sub">' + sub + '</p><p class="result-meta">' + moves + '수 만에 끝났어요 · ' + (game.mode === 'ai' ? 'AI ' + LEVEL_KO[game.aiLevel] : '한 폰 2인용') + '</p></div>';
    s += '<div class="p-actions"><button type="button" class="p-btn" data-act="again">다시 한 판</button><button type="button" class="p-btn ghost" data-act="open-moves">기보 보기</button><a class="p-btn ghost" href="../games/" style="display:flex;align-items:center;justify-content:center;text-decoration:none">한판으로</a></div>';
    return s;
  }

  function renderSheet() {
    var titleEl = $('sheetTitle'), body = $('sheetBody');
    var html = '', title = '설정';
    if (sheetKind === 'menu') { title = '메뉴 · 설정'; html = buildMenu(); }
    else if (sheetKind === 'themes') { title = '테마'; html = buildThemes(); }
    else if (sheetKind === 'moves') { title = '기보'; html = buildMoves(); }
    else if (sheetKind === 'promo') { title = '승진'; html = buildPromo(); }
    else if (sheetKind === 'room') { title = '방 만들기'; html = buildRoom(); }
    else if (sheetKind === 'result') { title = '대국 결과'; html = buildResult(); }
    titleEl.textContent = title;
    body.innerHTML = html;
    body.scrollTop = 0;
    // 승진 아이콘 그리기
    if (sheetKind === 'promo' && game) {
      var th = TH.get(settings.theme);
      Array.prototype.forEach.call(body.querySelectorAll('canvas[data-promo]'), function (c) {
        var cx = c.getContext('2d');
        var col = cur().turn === 'w' ? th.pLight : th.pDark;
        Pcs.draw(cx, cur().turn + c.getAttribute('data-promo'), 54, 56, 92, col, { shadow: false });
      });
    }
  }

  /* ───────────── 이벤트 (위임) ───────────── */

  function onClick(e) {
    var el = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!el) return;
    var act = el.getAttribute('data-act');
    var val = el.getAttribute('data-value');
    Aud.unlock();
    switch (act) {
      case 'start':
        startGame({ mode: el.getAttribute('data-mode'), aiLevel: el.getAttribute('data-level') || settings.aiLevel });
        break;
      case 'open-room': roomState.code = (game && game.roomCode) || null; openSheet('room'); break;
      case 'close-sheet': closeSheet(); break;
      case 'open-menu': openSheet('menu'); break;
      case 'open-moves': openSheet('moves'); break;
      case 'open-themes': openSheet('themes'); break;
      case 'undo': undo(); if (sheetKind === 'result') closeSheet(); break;
      case 'new-game':
        startGame({ mode: game.mode, aiLevel: game.aiLevel, roomCode: game.roomCode });
        toast('새 대국을 시작해요');
        break;
      case 'again':
        startGame({ mode: game.mode, aiLevel: game.aiLevel, roomCode: game.roomCode });
        break;
      case 'reset-record':
        record = { p1: 0, p2: 0, draws: 0 }; save(REC_KEY, record); renderRecord();
        if (sheetKind === 'menu') rerenderSheet(true);
        toast('연전 전적을 초기화했어요');
        break;
      case 'toggle-sfx': setSetting('sfx', !settings.sfx); if (sheetKind === 'menu') rerenderSheet(true); break;
      case 'toggle-bgm': setSetting('bgm', !settings.bgm); if (sheetKind === 'menu') rerenderSheet(true); break;
      case 'set-mode':
        if (val === '2p') startGame({ mode: '2p' });
        else { var p = val.split(':'); startGame({ mode: 'ai', aiLevel: p[1] }); }
        break;
      case 'set-theme': setSetting('theme', val); if (sheetKind) rerenderSheet(true); break;
      case 'set-auto': setSetting('autoTheme', !settings.autoTheme); if (sheetKind) rerenderSheet(true); break;
      case 'set-kill': setSetting('killMotion', !settings.killMotion); if (sheetKind) rerenderSheet(true); break;
      case 'set-speed': setSetting('speed', val); if (sheetKind) rerenderSheet(true); break;
      case 'set-killstyle': setSetting('killStyle', val); if (sheetKind) rerenderSheet(true); break;
      case 'set-matescene': setSetting('mateScene', val); if (sheetKind) rerenderSheet(true); break;
      case 'set-sfx': setSetting('sfx', !settings.sfx); if (sheetKind) rerenderSheet(true); break;
      case 'set-bgm': setSetting('bgm', !settings.bgm); if (sheetKind) rerenderSheet(true); break;
      case 'set-rotate': setSetting('rotate', !settings.rotate); if (sheetKind) rerenderSheet(true); break;
      case 'promo-pick': {
        var pp = game && game.pendingPromo;
        if (!pp) break;
        var mv = E.findMove(game.legal, pp.from, pp.to, val);
        game.pendingPromo = null;
        sheetKind = null; $('sheetLayer').hidden = true;
        if (mv) doMove(mv);
        break;
      }
      case 'room-create': {
        var code = String(Math.floor(1000 + Math.random() * 9000));
        roomState.code = code;
        rooms[code] = { at: Date.now() }; save(ROOM_KEY, rooms);
        if (sheetKind === 'room') rerenderSheet(true);
        toast('방 코드 ' + code + '를 만들었어요');
        break;
      }
      case 'room-copy':
        if (roomState.code) {
          try {
            if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(roomState.code).then(function () { toast('코드 ' + roomState.code + '를 복사했어요'); }, function () { toast('코드: ' + roomState.code); });
            else toast('코드: ' + roomState.code);
          } catch (err) { toast('코드: ' + roomState.code); }
        }
        break;
      case 'room-start':
        if (roomState.code) startGame({ mode: 'room', roomCode: roomState.code });
        break;
      case 'room-join': {
        var inp = $('roomInput');
        var v = (inp && inp.value || '').replace(/\D/g, '');
        if (v.length !== 4) { toast('4자리 숫자 코드를 넣어 주세요'); break; }
        if (rooms[v]) { startGame({ mode: 'room', roomCode: v }); toast('방 ' + v + '에 들어왔어요'); }
        else toast('그 코드로 만든 방이 이 기기에 없어요. 온라인 대전은 다음 업데이트에서 열어요.', 3200);
        break;
      }
      default: break;
    }
  }

  function onKey(e) {
    if (e.key === 'Escape') {
      if (CS.isActive()) CS.skip();
      else if (sheetKind) closeSheet();
    }
  }

  /* ───────────── 부팅 ───────────── */

  function boot() {
    boardWrap = $('boardWrap');
    boardCv = $('board');
    // 배경
    bg = TH.makeBg($('bg'));
    bg.resize();
    bg.start();
    applyTheme(settings.theme);
    syncAudioSettings();
    renderRecord();
    renderSheetBootCleared();

    CS.init($('cutscene'));
    document.addEventListener('input', function (e) {
      if (e.target && e.target.hasAttribute && e.target.hasAttribute('data-vol')) setSetting('bgmVol', e.target.value / 100);
    });
    // 첫 터치에서 오디오 잠금 해제 + 저장된 배경음이 켜져 있으면 시작
    var gestureDone = false;
    document.addEventListener('pointerdown', function () {
      Aud.unlock();
      if (!gestureDone) {
        gestureDone = true;
        if (settings.bgm && !Aud.state().bgm) { Aud.setVolume(settings.bgmVol); Aud.setBgm(true); }
      }
    }, true);

    document.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
    boardCv.addEventListener('pointerdown', function (e) { e.preventDefault(); handleSquare(boardIndexFromEvent(e)); });
    window.addEventListener('resize', function () { if (bg) bg.resize(); layout(); });
    if (window.ResizeObserver) {
      try { new ResizeObserver(function () { layout(); }).observe($('boardArea')); } catch (err) {}
    }

    // 서비스 워커(PWA)
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function () {
        try { navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(function () {}); } catch (err) {}
      });
    }
    showScreen('title');
    requestAnimationFrame(boardLoop);
  }
  function renderSheetBootCleared() { $('sheetLayer').hidden = true; }

  /* ───────────── 디버그 · QA 훅 ───────────── */

  window.__CHESS_DEBUG__ = {
    snapshot: function () {
      var s = game ? cur() : null;
      var r = boardCv ? boardCv.getBoundingClientRect() : null;
      return {
        screen: screen, sheet: sheetKind, theme: settings.theme, settings: JSON.parse(JSON.stringify(settings)),
        mode: game ? game.mode : null, aiLevel: game ? game.aiLevel : null,
        turn: s ? s.turn : null, fen: s ? E.toFEN(s) : null,
        over: !!(game && game.status && game.status.over), result: game && game.result ? game.result.result : null,
        reason: game && game.result ? game.result.reason : (game && game.status ? game.status.reason : null),
        winner: game && game.result ? game.result.winner : null,
        check: !!(game && game.status && game.status.check),
        selected: game ? game.selected : null, legalCount: game ? game.legal.length : 0,
        thinking: game ? game.thinking : false, busy: game ? game.busy : false,
        cutscene: CS.isActive(), orientation: game ? game.orientation : null,
        moveLog: game ? game.logs.map(function (l) { return l.san; }) : [],
        boardRect: r ? { x: r.left, y: r.top, w: r.width, h: r.height } : null,
        boardCssSize: game ? game.boardSize : 0,
        record: JSON.parse(JSON.stringify(record)),
        audio: Aud.state(), roomCode: game ? game.roomCode : null,
        pendingPromo: !!(game && game.pendingPromo)
      };
    },
    start: function (opts) { startGame(opts || { mode: '2p' }); },
    loadFEN: function (fen, opts) {
      opts = opts || {};
      game = createGame({ mode: opts.mode || '2p' });
      game.states = [E.fromFEN(fen)];
      refreshLegal();
      closeSheet();
      showScreen('game');
      syncUI();
      layout();
    },
    playUci: function (uci) {
      if (!game) return false;
      var from = E.parseSquare(uci.slice(0, 2)), to = E.parseSquare(uci.slice(2, 4)), promo = uci.length > 4 ? uci[4] : null;
      var mv = E.findMove(game.legal, from, to, promo);
      if (!mv) return false;
      doMove(mv); return true;
    },
    setSetting: function (k, v) { setSetting(k, v); if (sheetKind) rerenderSheet(true); },
    skipCutscene: function () { CS.skip(); },
    squarePoint: function (name) {
      var idx = E.parseSquare(name);
      var v = boardToView(idx);
      var rect = boardCv.getBoundingClientRect();
      var cell = rect.width / 8;
      return { x: rect.left + (v[1] + 0.5) * cell, y: rect.top + (v[0] + 0.5) * cell };
    },
    holdCutscene: function (spec, tNorm) {
      CS._hold(spec, { theme: TH.get(settings.theme) }, tNorm);
    },
    resumeCutscene: function () { CS.skip(); },
    openSheet: openSheet, closeSheet: closeSheet, undo: undo
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
