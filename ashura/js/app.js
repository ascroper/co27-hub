/* 《아슈라》 — 연대기의 흐름, 기록, 악장·외교·전술·연대기·설정 낱장, 결말 */
(function () {
  'use strict';

  var STORY = window.ASHURA_STORY, IC = window.ASHURA_ICONS, AU = window.AshuraAudio, MP = window.AshuraMap;
  var ui = IC.ui, crest = IC.crest;
  var SAVE_KEY = 'ashura.save.v1';
  var TURNS = STORY.TURNS, PINS = STORY.PINS, TACTICS = STORY.TACTICS, TRACKS = STORY.TRACKS, HOUSES = STORY.HOUSES, ENDINGS = STORY.ENDINGS;
  var PIN_BY_ID = {}; PINS.forEach(function (p) { PIN_BY_ID[p.id] = p; });

  var A = {
    S: null, mode: 'loading', prologue: 0, modal: null, lastFocus: null,
    booted: false, prevRes: null, tipTimer: null, savedTimer: null, toastTimer: null,
    titleInTimer: null, musicRefresh: false
  };

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* ───────── 상태 저장 ───────── */
  function readSave() {
    try {
      var raw = localStorage.getItem(SAVE_KEY); if (!raw) return null;
      var o = JSON.parse(raw); if (!o || !o.state || typeof o.state.turn !== 'number') return null;
      if (o.state.turn < 0 || o.state.turn >= TURNS.length) return null;
      return o;
    } catch (e) { return null; }
  }
  function writeSave() {
    if (!A.S) return;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 1, state: A.S, updatedAt: Date.now() })); } catch (e) { /* ignore */ }
  }
  function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ } }
  function autosave(stamp) {
    writeSave();
    if (stamp !== false) flashSaved();
  }
  function flashSaved() {
    var el = $('tbSaved'); if (!el) return;
    el.classList.add('show');
    clearTimeout(A.savedTimer);
    A.savedTimer = setTimeout(function () { el.classList.remove('show'); }, 1500);
  }

  /* ───────── 모드 ───────── */
  function setMode(mode) {
    A.mode = mode;
    var keep = A.reduced ? ' reduced-motion' : '';
    document.body.className = 'mode-' + mode + keep;
    if (mode !== 'title') document.body.classList.remove('title-in');
  }

  /* ───────── 아이콘 주입 ───────── */
  function injectIcons() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-ic]'), function (el) {
      el.innerHTML = ui(el.getAttribute('data-ic'));
    });
    $('titleCrest').innerHTML = crest('harzen');
    $('ldCrest').innerHTML = crest('harzen');
    $('tbCrest').innerHTML = crest('harzen');
    $('btnTitleSound').innerHTML = ui('sound');
  }

  /* ───────── 로딩 ───────── */
  function startLoading() {
    setMode('loading');
    var tipEl = $('ldTip'), bar = $('ldBar'), i = Math.floor(Math.random() * STORY.TIPS.length), p = 0;
    var showTip = function () { tipEl.textContent = STORY.TIPS[i % STORY.TIPS.length]; i++; };
    showTip();
    clearInterval(A.tipTimer);
    A.tipTimer = setInterval(showTip, 2100);
    var prog = setInterval(function () { p = Math.min(96, p + 8 + Math.random() * 10); bar.style.width = p + '%'; }, 120);
    var t0 = Date.now();
    function ready() {
      var img = $('mapImg');
      var imgOk = function () {
        var wait = Math.max(0, 1100 - (Date.now() - t0));
        setTimeout(function () {
          clearInterval(prog); bar.style.width = '100%';
          setTimeout(function () {
            clearInterval(A.tipTimer);
            A.booted = true; window.__ready = true;
            enterTitle();
          }, 260);
        }, wait);
      };
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { }).catch(function () { });
      if (img.complete && img.naturalWidth) imgOk(); else { img.addEventListener('load', imgOk); img.addEventListener('error', imgOk); }
    }
    ready();
  }

  /* ───────── 표제 화면 ───────── */
  function enterTitle() {
    MP.setCinematic(true);
    MP.setWeather(false);
    MP.setBattlePin(null);
    MP.setHotRoute(null);
    setMode('title');
    var es = $('endingScreen'); es.classList.add('hidden'); es.innerHTML = '';
    closeModal(true);
    document.body.classList.remove('title-in');
    void document.body.offsetWidth;
    setTimeout(function () { if (A.mode === 'title') document.body.classList.add('title-in'); }, 30);
    updateTitleMenu();
    updateSoundButton();
    var desired = 'chronicle';
    if (AU.state().curId) AU.setMood(desired); else A.pendingMood = desired;
  }

  function updateTitleMenu() {
    var save = readSave();
    var c = $('menuContinue'), r = $('menuRecord');
    if (save) {
      c.classList.remove('hidden');
      r.classList.remove('hidden');
      var sub = save.state.ending ? '완결된 연대기' : (TURNS[save.state.turn].actName.split(' · ')[0] + ' · ' + TURNS[save.state.turn].chapter + ' ' + TURNS[save.state.turn].title);
      $('menuContinueSub').textContent = sub;
    } else {
      c.classList.add('hidden');
      r.classList.add('hidden');
    }
  }

  function setIcon(el, name) {
    if (!el) return;
    if (el.getAttribute('data-cur-ic') === name) return;
    el.setAttribute('data-cur-ic', name);
    el.innerHTML = ui(name);
  }
  function updateSoundButton() {
    var on = AU.state().settings.bgmOn;
    var b = $('btnTitleSound');
    if (b) { setIcon(b, on ? 'sound' : 'mute'); b.setAttribute('aria-label', on ? '소리 끄기' : '소리 켜기'); }
  }

  /* ───────── 프롤로그 ───────── */
  function startPrologue(replay) {
    MP.setCinematic(false);
    if (!A.S || !replay) { /* keep */ }
    A.prologue = 0;
    setMode('prologue');
    renderPrologue();
    if (AU.state().curId) AU.setMood('chronicle'); else A.pendingMood = 'chronicle';
  }
  function renderPrologue() {
    var card = STORY.PROLOGUE[A.prologue];
    MP.setWeather(false); MP.setBattlePin(null); MP.setHotRoute(null);
    MP.focusPin(card.focus || 'all');
    var last = A.prologue === STORY.PROLOGUE.length - 1;
    var inner = $('narrInner');
    inner.innerHTML = '<div class="narr-body">' +
      '<div class="narr-head"><div class="narr-act">프롤로그 — ' + (A.prologue + 1) + ' / ' + STORY.PROLOGUE.length + '</div>' +
      '<h2 class="narr-title">' + esc(card.title) + '</h2></div>' +
      '<div class="prose">' + card.paras.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') + '</div>' +
      '<div class="narr-foot"><button type="button" class="link-btn" id="btnSkipPrologue">건너뛰고 첫 장으로</button>' +
      '<button type="button" class="stamp-btn" id="btnPrologueNext">' + (last ? '제1막을 연다' : '다음 쪽') + ui('seal') + '</button></div>' +
      '</div>';
    $('narrInner').scrollTop = 0;
    $('btnSkipPrologue').addEventListener('click', function () { AU.sfx('page'); finishPrologue(); });
    $('btnPrologueNext').addEventListener('click', function () {
      AU.sfx(A.prologue === STORY.PROLOGUE.length - 1 ? 'seal' : 'page');
      if (last) finishPrologue(); else { A.prologue++; renderPrologue(); }
    });
  }
  function finishPrologue() {
    if (!A.S) { A.S = STORY.newState(); }
    enterTurn(A.S.turn || 0);
  }

  /* ───────── 장 ───────── */
  function enterTurn(i) {
    var T = TURNS[i];
    A.S.turn = i; A.S.phase = 'turn'; A.S.weather = T.weather; A.S.pending = null;
    setMode('game');
    syncWorld();
    renderTurn();
    autosave();
  }

  function syncWorld() {
    var T = TURNS[A.S.turn];
    MP.setCinematic(false);
    MP.focusPin(T.pin);
    MP.setHotRoute(T.route || null);
    MP.setWeather(T.weather === 'ashwind');
    MP.setBattlePin(T.mood === 'battle' ? T.pin : null);
    updateHud();
    if (AU.state().curId || A.firstGesture) AU.setMood(T.mood);
    A.pendingMood = T.mood;
  }

  function choiceState(c) {
    if (!c.req) return { ok: true };
    try { return c.req(A.S) || { ok: true }; } catch (e) { return { ok: true }; }
  }
  function resolveHint(c) {
    if (typeof c.hint === 'function') { try { return c.hint(A.S); } catch (e) { return ''; } }
    return c.hint || '';
  }

  var ROMAN = ['I', 'II', 'III', 'IV', 'V'];

  function renderTurn() {
    var T = TURNS[A.S.turn];
    var pin = T.pin === 'all' ? null : PIN_BY_ID[T.pin];
    var wTxt = T.weather === 'ashwind' ? '재바람이 부는 밤' : '맑은 하늘';
    var html = '<div class="narr-body">';
    html += '<div class="narr-head"><div class="narr-act">' + esc(T.actName) + ' — ' + esc(T.chapter) + '</div>' +
      '<h2 class="narr-title">' + esc(T.title) + '</h2>' +
      '<div class="narr-meta"><span>' + esc(pin ? pin.name : '다섯 대륙') + '</span><span class="dot"></span>' +
      '<span class="' + (T.weather === 'ashwind' ? 'w-ash' : '') + '">' + wTxt + '</span></div></div>';
    if (T.portrait) {
      var sp = T.speaker || { name: HOUSES.harzen.ruler, title: HOUSES.harzen.title };
      var p = T.portrait;
      html += '<div class="speaker"><img src="assets/art/' + p + '.webp" alt="' + esc(sp.name) + '" draggable="false">' +
        '<div><div class="speaker-name">' + esc(sp.name) + '</div><div class="speaker-title">' + esc(sp.title) + '</div></div></div>';
    }
    html += '<div class="prose">' + T.paras.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') + '</div>';
    html += '<div class="choices-title">어떻게 할 것인가</div><div class="choices" role="group" aria-label="선택지">';
    T.choices.forEach(function (c, idx) {
      var st = choiceState(c);
      html += '<button type="button" class="choice' + (st.ok ? '' : ' is-locked') + '" data-choice="' + idx + '" data-choice-id="' + c.id + '">' +
        '<span class="choice-mark" aria-hidden="true">' + ROMAN[idx] + '</span>' +
        '<span class="choice-txt"><span class="choice-label">' + esc(c.label) + '</span>' +
        '<span class="choice-hint">' + esc(st.ok ? resolveHint(c) : (st.why || '지금은 고를 수 없다')) + '</span></span></button>';
    });
    html += '</div></div>';
    var inner = $('narrInner');
    inner.innerHTML = html;
    inner.scrollTop = 0;
    Array.prototype.forEach.call(inner.querySelectorAll('.choice'), function (btn) {
      btn.addEventListener('click', function () { onChoice(parseInt(btn.getAttribute('data-choice'), 10)); });
    });
  }

  function onChoice(idx) {
    if (A.modal) return;
    var T = TURNS[A.S.turn];
    var c = T.choices[idx]; if (!c) return;
    var st = choiceState(c);
    if (!st.ok) { showToast(st.why || '지금은 고를 수 없다'); AU.sfx('tap'); return; }
    var fx = [];
    var res;
    var prevRes = JSON.parse(JSON.stringify(A.S.res));
    try { res = c.act(A.S, fx); } catch (e) { console.error(e); showToast('선택을 처리하지 못했다'); return; }
    if (!res.fx) res.fx = fx;
    A.S.history.push({ turn: A.S.turn + 1, choiceId: c.id });
    A.S.chronicle.push({ turn: T.num, act: T.actName, chapter: T.chapter, title: T.title, choice: c.label, text: res.chron || '', fx: res.fx });
    A.S.pending = { choiceId: c.id, label: c.label, text: res.text, fx: res.fx, chron: res.chron, ending: null };
    A.S.phase = 'result';
    if (A.S.turn === TURNS.length - 1) {
      A.S.ending = STORY.determineEnding(A.S);
      A.S.pending.ending = A.S.ending;
    }
    AU.sfx(c.sfx || 'seal');
    renderResult();
    updateHud(prevRes);
    A.prevRes = JSON.parse(JSON.stringify(A.S.res));
    autosave();
  }

  function fxChips(fx) {
    if (!fx || !fx.length) return '';
    return fx.map(function (f) {
      if (f.note && f.note !== '태도') {
        return '<span class="fx note">' + esc(f.label) + (f.note ? ' · ' + esc(f.note) : '') + '</span>';
      }
      if (typeof f.delta === 'number') {
        var sign = f.delta > 0 ? '+' : '−';
        var cls = f.delta > 0 ? 'pos' : 'neg';
        return '<span class="fx ' + cls + '">' + esc(f.label) + (f.note === '태도' ? ' 태도 ' : ' ') + sign + Math.abs(f.delta) + '</span>';
      }
      return '<span class="fx note">' + esc(f.label) + '</span>';
    }).join('');
  }

  function renderResult() {
    var T = TURNS[A.S.turn], P = A.S.pending;
    if (!P) { renderTurn(); return; }
    var html = '<div class="narr-body">';
    html += '<div class="narr-head"><div class="narr-act">' + esc(T.actName) + ' — ' + esc(T.chapter) + '</div>' +
      '<h2 class="narr-title">' + esc(T.title) + '</h2></div>';
    html += '<div class="result-kicker">선택의 결과</div>';
    html += '<p class="result-prose">' + esc(P.text) + '</p>';
    var chips = fxChips(P.fx);
    if (chips) html += '<div class="fx-row">' + chips + '</div>';
    if (P.chron) html += '<div class="chron-line">' + esc(P.chron) + '</div>';
    html += '<div class="narr-foot"><button type="button" class="link-btn" id="btnResultMap">지도 펼쳐 보기</button>' +
      '<button type="button" class="stamp-btn" id="btnNext">' + (P.ending ? '연대기를 펼친다' : '다음 장으로') + ui('seal') + '</button></div>';
    html += '</div>';
    var inner = $('narrInner'); inner.innerHTML = html; inner.scrollTop = 0;
    $('btnNext').addEventListener('click', function () {
      AU.sfx(P.ending ? 'seal' : 'page');
      if (P.ending) showEnding(); else advanceTurn();
    });
    $('btnResultMap').addEventListener('click', function () {
      var pin = T.pin === 'all' ? null : PIN_BY_ID[T.pin];
      if (pin) openRegion(pin.id);
    });
  }

  function advanceTurn() {
    if (!A.S) return;
    var next = A.S.turn + 1;
    if (next >= TURNS.length) { showEnding(); return; }
    if (A.S.tac.dam) { A.S.res.loyalty = clamp(A.S.res.loyalty - 1, 0, 100); }
    if (A.S.res.loyalty <= 0 || A.S.res.troops <= 0) {
      A.S.intent = 'ashes'; A.S.ending = 'ashes';
      A.S.chronicle.push({ turn: next, act: TURNS[next].actName, chapter: TURNS[next].chapter, title: TURNS[next].title, choice: '성채의 불이 꺼졌다', text: '버틸 힘이 남아 있지 않았다. 하르젠의 이름은 재 속에만 남았다.', fx: [] });
      writeSave();
      showEnding();
      return;
    }
    enterTurn(next);
  }

  /* ───────── HUD ───────── */
  function hudResHtml() {
    var defs = [['troops', 'swordCross', '병력'], ['obsidian', 'obsidian', '흑요석'], ['loyalty', 'loyalty', '민심'], ['intel', 'intel', '첩보']];
    return defs.map(function (d) {
      return '<span class="res" data-res="' + d[0] + '"><span class="res-ic">' + ui(d[1]) + '</span>' +
        '<span class="res-lab">' + d[2] + '</span><b class="res-val" id="res-' + d[0] + '">0</b></span>';
    }).join('');
  }
  function updateHud(prev) {
    if (!A.S) return;
    var T = TURNS[A.S.turn];
    $('tbChapter').textContent = T.actName.split(' · ')[0] + ' · ' + T.chapter;
    var res = $('tbRes'); if (!res.children.length) res.innerHTML = hudResHtml();
    ['troops', 'obsidian', 'loyalty', 'intel'].forEach(function (k) {
      var el = $('res-' + k); if (!el) return;
      var v = A.S.res[k];
      if (el.textContent !== String(v)) {
        if (prev && prev[k] !== v) {
          el.classList.remove('flash-up', 'flash-down'); void el.offsetWidth;
          el.classList.add(v > prev[k] ? 'flash-up' : 'flash-down');
        }
        el.textContent = v;
      }
    });
    var w = $('tbWeather');
    if (T.weather === 'ashwind') { w.className = 'tb-weather is-ash'; w.innerHTML = ui('wind') + '<span>재바람</span>'; }
    else { w.className = 'tb-weather'; w.innerHTML = ui('sun') + '<span>맑은 하늘</span>'; }
  }
  function flashChangedValues() { updateHud(A.prevRes || null); }
  function capturePrev() { if (A.S) A.prevRes = JSON.parse(JSON.stringify(A.S.res)); }

  /* ───────── 토스트 ───────── */
  function showToast(text, ms) {
    var el = $('toast'); if (!el) return;
    el.textContent = text; el.classList.add('show');
    clearTimeout(A.toastTimer);
    A.toastTimer = setTimeout(function () { el.classList.remove('show'); }, ms || 2300);
  }

  /* ───────── 모달 공통 ───────── */
  function openModal(opts) {
    A.lastFocus = document.activeElement;
    var root = $('modalRoot');
    $('modalTitle').textContent = opts.title || '';
    $('modalBody').innerHTML = opts.body || '';
    root.classList.remove('hidden');
    A.modal = opts.name || 'modal';
    $('modalBody').scrollTop = 0;
    try { $('modalClose').focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    if (opts.onOpen) opts.onOpen($('modalBody'));
  }
  function closeModal(silent) {
    var root = $('modalRoot');
    if (!root || root.classList.contains('hidden')) { A.modal = null; return; }
    root.classList.add('hidden');
    $('modalBody').innerHTML = '';
    A.modal = null;
    if (!silent && A.lastFocus && A.lastFocus.focus) { try { A.lastFocus.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
  }

  /* ───────── 지역 낱장 ───────── */
  function stanceInfo(houseId) {
    var v = A.S ? A.S.houses[houseId] : 0;
    var label = v >= 60 ? '동맹' : v >= 30 ? '우호' : v > -25 ? '중립' : v > -60 ? '경계' : '적대';
    return { v: v, label: label };
  }
  function stanceBar(v) {
    var w = Math.abs(v) / 2;
    var left = v >= 0 ? 50 : 50 - w;
    return '<div class="st-bar"><i class="st-fill' + (v >= 0 ? ' pos' : '') + '" style="left:' + left.toFixed(1) + '%;width:' + w.toFixed(1) + '%"></i></div>';
  }
  function openRegion(pinId) {
    var p = PIN_BY_ID[pinId]; if (!p) return;
    var owner = p.owner ? HOUSES[p.owner] : null;
    var html = '<div class="pin-sheet"><span class="ps-crest">' + crest(p.owner || 'landmark') + '</span><div>' +
      '<div class="ps-name">' + esc(p.name) + '</div>' +
      '<div class="ps-meta">' + esc(p.region) + ' · ' + esc(owner ? owner.name : '어느 가문의 땅도 아님') + '</div>' +
      '<p class="ps-desc">' + esc(p.desc) + '</p>';
    if (owner && p.owner !== 'harzen' && A.S) {
      var st = stanceInfo(p.owner);
      html += '<div class="stance">' + stanceBar(st.v) + '<span class="st-label">' + st.label + '</span><span class="st-num">' + st.v + '</span></div>';
      html += '<div class="ps-foot" style="margin-top:6px">' + esc(owner.ruler) + ' · ' + esc(owner.title) + '</div>';
    }
    if (A.S && pinId === 'ashenkeep') html += '<div class="ps-foot" style="margin-top:6px">흑요석 성벽 ' + A.S.tac.wall + '단 · 지열 대장간 ' + A.S.tac.forge + '단</div>';
    if (A.S && pinId === 'forge') html += '<div class="ps-foot" style="margin-top:6px">대장간 불길 ' + A.S.tac.forge + '단 (최대 2단)</div>';
    if (A.S && pinId === 'gorge') html += '<div class="ps-foot" style="margin-top:6px">' + (A.S.tac.ambush ? '절벽 위에 복병이 숨을 죽이고 있다.' : '아직 복병을 숨기지 않았다.') + (A.S.tac.dam ? ' 둑이 무너져 적의 뒷길은 끊겼다.' : '') + '</div>';
    html += '</div></div><div class="m-actions"><button type="button" class="link-btn" id="btnRegionFocus">이곳으로 시선을 옮긴다</button></div>';
    openModal({ name: 'region', title: p.name, body: html, onOpen: function () {
      var b = $('btnRegionFocus'); if (b) b.addEventListener('click', function () { MP.focusPin(pinId); closeModal(); });
    } });
  }

  /* ───────── 외교 · 사절 ───────── */
  function openDiplomacy() {
    if (!A.S) return;
    var ids = ['karvas', 'valdron', 'seraphine', 'oren', 'halim'];
    var html = '<p class="m-note">다섯 대륙의 가문이 흑사항을 어떻게 보고 있는지 적어 두었다. 가문의 이름을 누르면 사절의 말을 들을 수 있다.</p>';
    ids.forEach(function (id) {
      var h = HOUSES[id], st = stanceInfo(id);
      html += '<div class="h-row"><span class="h-crest">' + crest(id) + '</span>' +
        '<div class="h-info"><div class="h-name">' + esc(h.name) + '<small>' + esc(h.ruler) + ' · ' + esc(h.title) + '</small></div>' +
        '<div class="h-desc">' + esc(h.desc) + '</div>' +
        '<div class="stance">' + stanceBar(st.v) + '<span class="st-label">' + st.label + '</span><span class="st-num">' + st.v + '</span>' +
        '<button type="button" class="link-btn" data-envoy="' + id + '" style="margin-left:auto">사절의 말</button></div></div></div>';
    });
    openModal({ name: 'diplomacy', title: '외교 — 다섯 대륙의 눈', body: html, onOpen: function (body) {
      Array.prototype.forEach.call(body.querySelectorAll('[data-envoy]'), function (b) {
        b.addEventListener('click', function () { AU.sfx('page'); openEnvoy(b.getAttribute('data-envoy')); });
      });
    } });
  }
  function envoyTier(houseId, v) {
    if (houseId === 'karvas') return v <= -40 ? 'hostile' : (v < 15 ? 'neutral' : 'warm');
    return v < -15 ? 'hostile' : (v >= 25 ? 'warm' : 'neutral');
  }
  var ENVOY_ART = { karvas: 'karvas', valdron: 'valdron', seraphine: 'seraphine', oren: 'oren', halim: 'yasin' };
  function openEnvoy(houseId) {
    if (!A.S) return;
    var h = HOUSES[houseId], st = stanceInfo(houseId);
    var line = STORY.ENVOY_LINES[houseId][envoyTier(houseId, st.v)];
    var html = '<div class="envoy"><div class="envoy-art"><img src="assets/art/' + (ENVOY_ART[houseId] || houseId) + '.webp" alt="' + esc(h.ruler) + '" draggable="false"></div>' +
      '<div class="envoy-txt"><div class="envoy-name">' + esc(h.ruler) + '</div><div class="envoy-title">' + esc(h.name) + ' · ' + esc(h.title) + '</div>' +
      '<p class="envoy-quote">' + esc(line) + '</p>' +
      '<div class="stance">' + stanceBar(st.v) + '<span class="st-label">' + st.label + '</span><span class="st-num">' + st.v + '</span></div>' +
      '<div class="envoy-meta" style="margin-top:8px">' + esc(h.desc) + '</div>' +
      '<div class="m-actions"><button type="button" class="link-btn" id="btnEnvoyBack">외교 낱장으로 돌아가기</button></div></div></div>';
    openModal({ name: 'envoy', title: '사절의 말', body: html, onOpen: function () {
      $('btnEnvoyBack').addEventListener('click', function () { AU.sfx('page'); openDiplomacy(); });
    } });
  }

  /* ───────── 전술 ───────── */
  function openTactics() {
    if (!A.S) return;
    var tac = A.S.tac;
    var summary = '<div class="tac-summary">' +
      '<span class="tac-pill">성벽 ' + tac.wall + '단</span>' +
      '<span class="tac-pill">대장간 ' + tac.forge + '단</span>' +
      '<span class="tac-pill">' + (tac.ambush ? '협곡 복병 대기 중' : '협곡 복병 없음') + '</span>' +
      '<span class="tac-pill">' + (tac.ashTurn === A.S.turn ? '이번 장 재바람 탐' : (A.S.weather === 'ashwind' ? '재바람이 분다' : '재바람 없음')) + '</span>' +
      '<span class="tac-pill">' + (tac.dam ? '둑이 무너졌다' : '둑은 무너지지 않았다') + '</span></div>';
    var html = '<p class="m-note">동부 화산의 지형을 무기로 바꾼다. 전술은 장을 넘겨도 그 효과가 남지만, 값은 치러야 한다.</p>' + summary;
    TACTICS.forEach(function (t) {
      var st = t.avail(A.S);
      html += '<div class="tac-card" data-tactic="' + t.id + '"><span class="tac-ic">' + ui(t.icon) + '</span>' +
        '<div class="tac-main"><div class="tac-name">' + esc(t.name) + '</div>' +
        '<div class="tac-desc">' + esc(t.desc) + '</div><div class="tac-cost">값 — ' + esc(t.cost) + '</div></div>' +
        '<div class="tac-side">' + (st.ok
          ? '<button type="button" class="stamp-btn tac-use" data-use="' + t.id + '">' + ui('seal') + '펼친다</button>'
          : '<span class="tac-state no">' + esc(st.why) + '</span>') + '</div></div>';
    });
    openModal({ name: 'tactics', title: '화산 전술', body: html, onOpen: function (body) {
      Array.prototype.forEach.call(body.querySelectorAll('[data-use]'), function (b) {
        b.addEventListener('click', function () { useTactic(b.getAttribute('data-use')); });
      });
    } });
  }
  function useTactic(id) {
    if (!A.S) return;
    var t = TACTICS.filter(function (x) { return x.id === id; })[0]; if (!t) return;
    var st = t.avail(A.S);
    if (!st.ok) { showToast(st.why || '지금은 펼칠 수 없다'); AU.sfx('tap'); return; }
    var prevRes = JSON.parse(JSON.stringify(A.S.res));
    var fx = [];
    var r = t.apply(A.S, fx);
    var T = TURNS[A.S.turn];
    A.S.chronicle.push({ turn: T.num, act: T.actName, chapter: T.chapter, title: T.title, choice: '전술 — ' + t.name, text: r.chron || '', fx: fx });
    AU.sfx(t.sfx || 'seal');
    showToast(r.toast || t.name);
    updateHud(prevRes);
    A.prevRes = JSON.parse(JSON.stringify(A.S.res));
    if (id === 'ambush' || id === 'dam') MP.pulsePin('gorge');
    if (id === 'wall' || id === 'forge') MP.pulsePin(id === 'wall' ? 'ashenkeep' : 'forge');
    if (id === 'dam') setTimeout(function () { MP.pulsePin('gorge'); }, 650);
    autosave();
    if (A.S.phase === 'turn') renderTurn();
    openTactics();
  }

  /* ───────── 연대기 ───────── */
  function openChronicle(stateObj) {
    var st = stateObj || A.S;
    if (!st) return;
    var list = st.chronicle || [];
    var html = '';
    if (!list.length) html = '<div class="chron-empty">아직 연대기에 적힌 것이 없다. 첫 선택을 내리면 이곳에 기록된다.</div>';
    else {
      html = list.slice().reverse().map(function (c) {
        var chips = fxChips(c.fx);
        return '<div class="chron-item"><div class="chron-head">' + esc(c.act) + ' · ' + esc(c.chapter) + ' — ' + esc(c.title) + '</div>' +
          '<div class="chron-text">' + esc(c.choice) + (c.text ? ' — ' + esc(c.text) : '') + '</div>' +
          (chips ? '<div class="fx-row" style="margin-bottom:0">' + chips + '</div>' : '') + '</div>';
      }).join('');
    }
    var foot = '<div class="m-actions">' +
      (list.length ? '<button type="button" class="stamp-btn stamp-btn--brass" id="btnExportChron">' + ui('export') + '연대기 내려받기</button>' : '') +
      '<button type="button" class="link-btn" id="btnChronClose">닫기</button></div>';
    openModal({ name: 'chronicle', title: '연대기 — 지나온 선택', body: html + foot, onOpen: function () {
      var ex = $('btnExportChron'); if (ex) ex.addEventListener('click', function () { exportChronicle(st); });
      var cl = $('btnChronClose'); if (cl) cl.addEventListener('click', function () { closeModal(); });
    } });
  }
  function exportChronicle(st) {
    try {
      var data = {
        title: '아슈라 연대기', exportedAt: new Date().toISOString(),
        ending: st.ending ? (ENDINGS[st.ending] ? ENDINGS[st.ending].title : st.ending) : null,
        resources: st.res, houses: st.houses, tactics: st.tac, flags: st.flags,
        chronicle: st.chronicle
      };
      var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a'); a.href = url; a.download = 'ashura-chronicle.json';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
      showToast('연대기를 내려받았다');
      AU.sfx('page');
    } catch (e) { showToast('연대기를 내려받지 못했다'); }
  }

  /* ───────── 악장 ───────── */
  function fmtTime(sec) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    var m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return m + ':' + (s < 10 ? '0' : '') + s;
  }
  function openMusic() {
    var st = AU.state();
    if (!st.curId && st.settings.bgmOn) { ensureMusic(true); st = AU.state(); }
    var tr = st.curId ? AU.trackById(st.curId) : AU.trackById(TRACKS[0].id);
    var curId = st.curId || '';
    var html = '<div class="ost-now">' +
      '<div class="ost-group" id="ostGroup">' + esc(tr.groupName) + ' 악장</div>' +
      '<div class="ost-title" id="ostTitle">' + esc(tr.title) + '</div>' +
      '<div class="ost-cap" id="ostCap">' + esc(tr.caption) + '</div>' +
      '<div class="ost-bar" id="ostBar" role="slider" aria-label="재생 위치"><i id="ostFill"></i></div>' +
      '<div class="ost-time"><span id="ostCur">0:00</span><span id="ostDur">0:00</span></div>' +
      '<div class="ost-ctl">' +
      '<button type="button" class="ost-cbtn" id="ostPrev" aria-label="이전 곡">' + ui('prev') + '</button>' +
      '<button type="button" class="ost-cbtn ost-cbtn--main" id="ostPlay" aria-label="재생 또는 멈춤">' + ui(st.playing ? 'pause' : 'play') + '</button>' +
      '<button type="button" class="ost-cbtn" id="ostNext" aria-label="다음 곡">' + ui('next') + '</button>' +
      '<button type="button" class="ost-cbtn' + (st.settings.shuffle ? ' on' : '') + '" id="ostShuffle" aria-label="무작위 재생" aria-pressed="' + st.settings.shuffle + '">' + ui('shuffle') + '</button>' +
      '<button type="button" class="ost-cbtn' + (st.settings.loop ? ' on' : '') + '" id="ostLoop" aria-label="반복 재생" aria-pressed="' + st.settings.loop + '">' + ui('loop') + '</button>' +
      '</div>' +
      '<div class="ost-toggles">' +
      '<button type="button" class="ost-tog' + (st.settings.followMood ? ' on' : '') + '" id="ostFollow" aria-pressed="' + st.settings.followMood + '">' + ui('compass') + '장면의 분위기를 따라간다</button>' +
      '<button type="button" class="ost-tog' + (st.settings.bgmOn ? ' on' : '') + '" id="ostBgmOn" aria-pressed="' + st.settings.bgmOn + '">' + ui('sound') + '소리 켬</button>' +
      '</div></div>';
    html += '<div class="ost-list-head">여덟 곡 — 직접 고를 수 있다</div><div class="ost-list">';
    var lastGroup = '';
    TRACKS.forEach(function (t, i) {
      if (t.group !== lastGroup) {
        html += '<div class="ost-list-head" style="margin:8px 0 0">' + esc(t.groupName) + '</div>';
        lastGroup = t.group;
      }
      html += '<button type="button" class="ost-item' + (t.id === curId ? ' is-cur' : '') + '" data-track="' + t.id + '">' +
        '<span class="ost-num">' + (i + 1) + '</span>' +
        '<span class="ost-info"><span class="ost-ititle">' + esc(t.title) + '</span><span class="ost-icap" style="display:block">' + esc(t.caption) + '</span></span>' +
        '<span class="ost-eq" aria-hidden="true"' + (t.id === curId && st.playing ? '' : ' style="visibility:hidden"') + '><i></i><i></i><i></i></span>' +
        '</button>';
    });
    html += '</div>';
    openModal({ name: 'music', title: '악장 — 여덟 곡의 소리', body: html, onOpen: function (body) {
      $('ostPlay').addEventListener('click', function () { AU.togglePlay(); });
      $('ostPrev').addEventListener('click', function () { AU.prev(); });
      $('ostNext').addEventListener('click', function () { AU.next(); });
      $('ostShuffle').addEventListener('click', function () { AU.setShuffle(!AU.state().settings.shuffle); });
      $('ostLoop').addEventListener('click', function () { AU.setLoop(!AU.state().settings.loop); });
      $('ostFollow').addEventListener('click', function () { AU.setFollowMood(!AU.state().settings.followMood); });
      $('ostBgmOn').addEventListener('click', function () { AU.setBgmOn(!AU.state().settings.bgmOn); updateSoundButton(); });
      $('ostBar').addEventListener('click', function (ev) {
        var st2 = AU.state(); if (!st2.duration) return;
        var r = ev.currentTarget.getBoundingClientRect();
        var ratio = clamp((ev.clientX - r.left) / r.width, 0, 1);
        var aud = AU._debug.active; if (aud) { try { aud.currentTime = ratio * st2.duration; } catch (e) { /* ignore */ } }
      });
      Array.prototype.forEach.call(body.querySelectorAll('[data-track]'), function (b) {
        b.addEventListener('click', function () { AU.unlock(); AU.pick(b.getAttribute('data-track')); });
      });
      refreshMusicModal();
    } });
  }
  function refreshMusicModal() {
    if (A.modal !== 'music') return;
    var s = AU.state();
    var tr = s.curId ? AU.trackById(s.curId) : null;
    if (tr) {
      var g = $('ostGroup'), t = $('ostTitle'), c = $('ostCap');
      if (g) g.textContent = tr.groupName + ' 악장';
      if (t) t.textContent = tr.title;
      if (c) c.textContent = tr.caption;
    }
    var fill = $('ostFill'), cur = $('ostCur'), dur = $('ostDur');
    if (fill) fill.style.width = (s.duration ? (s.time / s.duration * 100) : 0).toFixed(1) + '%';
    if (cur) cur.textContent = fmtTime(s.time);
    if (dur) dur.textContent = fmtTime(s.duration);
    var pb = $('ostPlay'); if (pb) setIcon(pb, s.playing ? 'pause' : 'play');
    var sh = $('ostShuffle'); if (sh) { sh.classList.toggle('on', s.settings.shuffle); sh.setAttribute('aria-pressed', s.settings.shuffle); }
    var lp = $('ostLoop'); if (lp) { lp.classList.toggle('on', s.settings.loop); lp.setAttribute('aria-pressed', s.settings.loop); }
    var fl = $('ostFollow'); if (fl) { fl.classList.toggle('on', s.settings.followMood); fl.setAttribute('aria-pressed', s.settings.followMood); }
    var bo = $('ostBgmOn'); if (bo) { bo.classList.toggle('on', s.settings.bgmOn); bo.setAttribute('aria-pressed', s.settings.bgmOn); }
    Array.prototype.forEach.call(document.querySelectorAll('.ost-item'), function (el) {
      var isCur = el.getAttribute('data-track') === s.curId;
      el.classList.toggle('is-cur', isCur);
      var eq = el.querySelector('.ost-eq'); if (eq) eq.style.visibility = (isCur && s.playing) ? 'visible' : 'hidden';
    });
  }

  /* ───────── 설정 ───────── */
  function openSettings() {
    var s = AU.state().settings;
    var html = '';
    html += '<div class="set-sec"><div class="set-head">소리</div>' +
      '<div class="set-row"><div class="set-lab">배경 음악<small>여덟 곡의 악장이 장면에 맞춰 흐른다</small></div><button type="button" class="tgl' + (s.bgmOn ? ' on' : '') + '" id="setBgmOn" role="switch" aria-checked="' + s.bgmOn + '" aria-label="배경 음악"><i></i></button></div>' +
      '<div class="set-row"><div class="set-lab">음악 볼륨</div><div style="display:flex;align-items:center;gap:8px"><input type="range" id="setBgmVol" min="0" max="100" value="' + Math.round(s.bgmVol * 100) + '" aria-label="음악 볼륨"><span class="set-val" id="setBgmVolVal">' + Math.round(s.bgmVol * 100) + '</span></div></div>' +
      '<div class="set-row"><div class="set-lab">효과음<small>인장, 종이, 칼, 뿔나팔, 불티</small></div><button type="button" class="tgl' + (s.sfxOn ? ' on' : '') + '" id="setSfxOn" role="switch" aria-checked="' + s.sfxOn + '" aria-label="효과음"><i></i></button></div>' +
      '<div class="set-row"><div class="set-lab">효과음 볼륨</div><div style="display:flex;align-items:center;gap:8px"><input type="range" id="setSfxVol" min="0" max="100" value="' + Math.round(s.sfxVol * 100) + '" aria-label="효과음 볼륨"><span class="set-val" id="setSfxVolVal">' + Math.round(s.sfxVol * 100) + '</span></div></div>' +
      '</div>';
    html += '<div class="set-sec"><div class="set-head">악장 · 화면</div>' +
      '<div class="set-row"><div class="set-lab">악장 방 열기<small>여덟 곡을 직접 고르고 들을 수 있다</small></div><button type="button" class="link-btn" id="setOpenMusic">악장 열기</button></div>' +
      '<div class="set-row"><div class="set-lab">모션 줄이기<small>불티와 구름, 지도의 흔들림을 멈춘다</small></div><button type="button" class="tgl' + (A.reduced ? ' on' : '') + '" id="setReduced" role="switch" aria-checked="' + !!A.reduced + '" aria-label="모션 줄이기"><i></i></button></div>' +
      '</div>';
    html += '<div class="set-sec"><div class="set-head">기록</div>' +
      '<div class="set-row"><div class="set-lab">프롤로그 다시 보기<small>불이 지나간 자리부터 다시 걷는다</small></div><button type="button" class="link-btn" id="setReplayPrologue">다시 보기</button></div>' +
      '<div class="set-row"><div class="set-lab">연대기 내려받기<small>지금까지의 선택을 문서로 적어 둔다</small></div><button type="button" class="link-btn" id="setExport">내보내기</button></div>' +
      '<div class="set-row"><div class="set-lab">기록 지우기<small>세이브와 연대기를 모두 지운다</small></div><button type="button" class="link-btn" id="setReset" style="color:#8e2a1e">기록 지우기</button></div>' +
      '</div>';
    openModal({ name: 'settings', title: '설정', body: html, onOpen: function (body) {
      $('setBgmOn').addEventListener('click', function () { AU.setBgmOn(!AU.state().settings.bgmOn); openSettings(); updateSoundButton(); });
      $('setSfxOn').addEventListener('click', function () { AU.setSfxOn(!AU.state().settings.sfxOn); openSettings(); });
      $('setBgmVol').addEventListener('input', function (ev) { AU.setBgmVol(ev.target.value / 100); $('setBgmVolVal').textContent = ev.target.value; });
      $('setSfxVol').addEventListener('input', function (ev) { AU.setSfxVol(ev.target.value / 100); $('setSfxVolVal').textContent = ev.target.value; });
      $('setBgmVol').addEventListener('change', function () { AU.sfx('tap'); });
      $('setReduced').addEventListener('click', function () { setReduced(!A.reduced); openSettings(); });
      $('setOpenMusic').addEventListener('click', function () { AU.sfx('page'); openMusic(); });
      $('setReplayPrologue').addEventListener('click', function () {
        AU.sfx('page'); closeModal(true);
        startPrologue(true);
      });
      $('setExport').addEventListener('click', function () { var st = A.S || (readSave() && readSave().state); if (st && st.chronicle.length) exportChronicle(st); else showToast('아직 적어 둔 연대기가 없다'); });
      $('setReset').addEventListener('click', function () { openConfirmReset(); });
    } });
  }
  function setReduced(v) {
    A.reduced = !!v;
    document.body.classList.toggle('reduced-motion', A.reduced);
    MP.setReduced(A.reduced);
    try { localStorage.setItem('ashura.reduced.v1', A.reduced ? '1' : '0'); } catch (e) { /* ignore */ }
  }
  function openConfirmReset() {
    var html = '<p class="confirm-text">지금까지의 선택과 연대기가 모두 사라진다. 되돌릴 수 없다.</p>' +
      '<div class="m-actions"><button type="button" class="link-btn" id="btnCancelReset">지우지 않는다</button>' +
      '<button type="button" class="stamp-btn" id="btnOkReset">' + ui('seal') + '지운다</button></div>';
    openModal({ name: 'confirm', title: '기록을 지울 것인가', body: html, onOpen: function () {
      $('btnCancelReset').addEventListener('click', function () { closeModal(); });
      $('btnOkReset').addEventListener('click', function () {
        clearSave(); A.S = null; A.prevRes = null; AU.sfx('seal');
        closeModal(true); showToast('기록을 지웠다');
        if (A.mode === 'game' || A.mode === 'prologue' || A.mode === 'ending') enterTitle(); else updateTitleMenu();
      });
    } });
  }
  function openConfirmNew() {
    var html = '<p class="confirm-text">지금까지의 선택과 연대기가 모두 사라지고, 불이 지나간 자리에서 다시 시작한다. 되돌릴 수 없다.</p>' +
      '<div class="m-actions"><button type="button" class="link-btn" id="btnCancelNew">그만두지 않는다</button>' +
      '<button type="button" class="stamp-btn" id="btnOkNew">' + ui('seal') + '새로 시작한다</button></div>';
    openModal({ name: 'confirm', title: '새 연대기를 시작할 것인가', body: html, onOpen: function () {
      $('btnCancelNew').addEventListener('click', function () { closeModal(); });
      $('btnOkNew').addEventListener('click', function () {
        clearSave(); A.S = null; A.prevRes = null; AU.sfx('seal'); closeModal(true); startPrologue();
      });
    } });
  }

  /* ───────── 결말 ───────── */
  function showEnding() {
    if (!A.S) return;
    var id = A.S.ending || STORY.determineEnding(A.S);
    A.S.ending = id;
    var en = ENDINGS[id];
    setMode('ending');
    MP.setCinematic(false);
    MP.setWeather(false);
    MP.setBattlePin(null);
    MP.setHotRoute(null);
    MP.focusPin('all');
    writeSave();
    var dyn = [];
    try { dyn = en.dynamic ? en.dynamic(A.S) : []; } catch (e) { dyn = []; }
    var chron = A.S.chronicle.slice(-5);
    var html = '<div class="ending-card sheet"><div class="sheet-in"><div class="ending-body">' +
      '<span class="en-crest">' + crest(en.crest) + '</span>' +
      '<div class="en-kicker">연대기의 마지막 장</div>' +
      '<h1 class="en-title">' + esc(en.title) + '</h1>' +
      '<p class="en-sub">' + esc(en.subtitle) + '</p>' +
      '<div class="en-rule"></div>' +
      '<div class="en-prose">' + en.paras.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') + '</div>' +
      '<div class="en-epitaph">' + esc(en.epitaph) + '</div>' +
      (dyn.length ? '<ul class="en-lines">' + dyn.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ul>' : '') +
      '<div class="en-stats">' +
      '<span class="en-stat">병력 <b>' + A.S.res.troops + '</b></span>' +
      '<span class="en-stat">흑요석 <b>' + A.S.res.obsidian + '</b></span>' +
      '<span class="en-stat">민심 <b>' + A.S.res.loyalty + '</b></span>' +
      '<span class="en-stat">첩보 <b>' + A.S.res.intel + '</b></span>' +
      '<span class="en-stat">남긴 선택 <b>' + A.S.chronicle.length + '</b></span></div>' +
      (chron.length ? '<div class="en-chron"><h3>연대기 발췌</h3><ol>' + chron.map(function (c) { return '<li>' + esc(c.act.split(' · ')[0]) + ' ' + esc(c.chapter) + ' — ' + esc(c.choice) + '</li>'; }).join('') + '</ol></div>' : '') +
      '<div class="en-actions"><button type="button" class="stamp-btn" id="enNew">' + ui('seal') + '새 연대기 시작</button>' +
      '<button type="button" class="stamp-btn stamp-btn--brass" id="enExport">' + ui('export') + '연대기 내보내기</button>' +
      '<button type="button" class="link-btn" id="enTitle">표제로 돌아간다</button></div>' +
      '</div></div></div>';
    var es = $('endingScreen');
    es.setAttribute('data-tone', en.tone || 'ash');
    es.innerHTML = html;
    es.classList.remove('hidden');
    $('enNew').addEventListener('click', function () { AU.sfx('seal'); clearSave(); A.S = null; A.prevRes = null; es.classList.add('hidden'); startPrologue(); });
    $('enExport').addEventListener('click', function () { exportChronicle(A.S); });
    $('enTitle').addEventListener('click', function () { AU.sfx('page'); enterTitle(); });
    if (AU.state().curId || A.firstGesture) AU.setMood('chronicle');
    else A.pendingMood = 'chronicle';
  }

  /* ───────── 음악 시작 ───────── */
  function desiredMood() {
    if (A.mode === 'game' && A.S) return TURNS[A.S.turn].mood;
    if (A.mode === 'prologue') return 'chronicle';
    if (A.mode === 'ending') return 'chronicle';
    return 'chronicle';
  }
  function ensureMusic(force) {
    var st = AU.state();
    if (!st.settings.bgmOn) return;
    if (force || !st.curId || !st.playing) { AU.setMood(A.pendingMood || desiredMood()); }
  }
  function firstGesture() {
    if (A.firstGesture) return;
    A.firstGesture = true;
    AU.unlock();
    ensureMusic(false);
  }

  /* ───────── 이벤트 연결 ───────── */
  function bind() {
    document.addEventListener('pointerdown', firstGesture, { capture: true, passive: true });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && A.modal) { closeModal(); }
    });
    document.addEventListener('contextmenu', function (ev) {
      if (ev.target.closest && ev.target.closest('#app')) ev.preventDefault();
    });
    // 상단 바
    $('btnMusic').addEventListener('click', function () { AU.sfx('tap'); openMusic(); });
    $('btnChronicle').addEventListener('click', function () { AU.sfx('page'); openChronicle(); });
    $('btnDiplomacy').addEventListener('click', function () { AU.sfx('page'); openDiplomacy(); });
    $('btnTactics').addEventListener('click', function () { AU.sfx('page'); openTactics(); });
    $('btnSettings').addEventListener('click', function () { AU.sfx('tap'); openSettings(); });
    // 지도 조작
    $('btnZoomIn').addEventListener('click', function () { MP.zoomAround(1.22); AU.sfx('tap'); });
    $('btnZoomOut').addEventListener('click', function () { MP.zoomAround(1 / 1.22); AU.sfx('tap'); });
    $('btnMapFit').addEventListener('click', function () { MP.resetView(); AU.sfx('tap'); });
    // 모달 닫기
    $('modalClose').addEventListener('click', function () { closeModal(); });
    $('modalVeil').addEventListener('click', function () { closeModal(); });
    // 표제 메뉴
    $('menuContinue').addEventListener('click', onContinue);
    $('menuNew').addEventListener('click', function () {
      AU.sfx('seal');
      if (readSave()) openConfirmNew(); else { A.S = null; startPrologue(); }
    });
    $('menuMusic').addEventListener('click', function () { AU.sfx('page'); openMusic(); });
    $('menuRecord').addEventListener('click', function () {
      var save = readSave(); if (!save) return; AU.sfx('page'); openChronicle(save.state);
    });
    $('menuSettings').addEventListener('click', function () { AU.sfx('tap'); openSettings(); });
    $('btnTitleSound').addEventListener('click', function () {
      AU.unlock();
      var on = !AU.state().settings.bgmOn;
      AU.setBgmOn(on);
      if (on) { if (!AU.state().curId) ensureMusic(true); }
      updateSoundButton();
    });
    // 표제 메뉴 위에 마우스를 올리면 표시가 미끄러진다
    Array.prototype.forEach.call(document.querySelectorAll('.title-item'), function (it) {
      it.addEventListener('pointerenter', function () {
        Array.prototype.forEach.call(document.querySelectorAll('.title-item'), function (o) { o.classList.remove('is-active'); });
        it.classList.add('is-active');
      });
      it.addEventListener('pointerleave', function () { it.classList.remove('is-active'); });
    });
    AU.onChange(function () {
      updateSoundButton();
      if (A.modal === 'music' && !A._musicScheduled) {
        A._musicScheduled = true;
        requestAnimationFrame(function () { A._musicScheduled = false; refreshMusicModal(); });
      }
    });
    var rd = null; try { rd = localStorage.getItem('ashura.reduced.v1'); } catch (e) { /* ignore */ }
    if (rd === '1') setReduced(true);
  }

  function onContinue() {
    var save = readSave(); if (!save) return;
    AU.sfx('seal');
    A.S = save.state;
    if (A.S.ending) { showEnding(); return; }
    setMode('game');
    if (A.S.phase === 'result' && A.S.pending) {
      syncWorld();
      renderResult();
    } else {
      syncWorld();
      renderTurn();
    }
    capturePrev();
  }

  /* ───────── 시작 ───────── */
  function boot() {
    injectIcons();
    MP.init({
      viewport: 'mapViewport', tilt: 'mapTilt', world: 'mapWorld', img: 'mapImg',
      canvas: 'fxCanvas', svg: 'routeSvg', pinLayer: 'pinLayer',
      onPin: function (id) { if (A.mode === 'game' || A.mode === 'prologue') { AU.sfx('tap'); openRegion(id); } },
      getCenter: function () {
        var vp = $('mapViewport'), vw = vp.clientWidth, vh = vp.clientHeight;
        var n = $('narrative'), cs = getComputedStyle(n);
        if (cs.display === 'none') return { cx: vw / 2, cy: vh / 2 };
        var r = n.getBoundingClientRect();
        if (r.left > vw * 0.35 && r.height > vh * 0.65) return { cx: Math.max(110, r.left / 2), cy: (vh + parseFloat(getComputedStyle(document.querySelector('.topbar')).height || 40)) / 2 };
        if (r.top > vh * 0.3 && r.width > vw * 0.8) return { cx: vw / 2, cy: Math.max(80, r.top / 2) };
        return { cx: vw / 2, cy: vh / 2 };
      }
    });
    bind();
    startLoading();
  }

  /* ───────── 검사용 손잡이 ───────── */
  window.__ashura = {
    snapshot: function () {
      var st = A.S;
      return {
        ready: A.booted, mode: A.mode, modal: A.modal, prologue: A.prologue,
        turn: st ? st.turn : null, phase: st ? st.phase : null,
        res: st ? JSON.parse(JSON.stringify(st.res)) : null,
        houses: st ? JSON.parse(JSON.stringify(st.houses)) : null,
        tac: st ? JSON.parse(JSON.stringify(st.tac)) : null,
        flags: st ? Object.keys(st.flags) : [], weather: st ? st.weather : null,
        intent: st ? st.intent : null, ending: st ? st.ending : null,
        chronicle: st ? st.chronicle.length : 0, pendingEnding: !!(st && st.pending && st.pending.ending),
        audio: AU.state(), map: MP.snapshot()
      };
    },
    state: function () { return A.S; },
    hasSave: function () { return !!readSave(); },
    saveRaw: function () { return readSave(); }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
