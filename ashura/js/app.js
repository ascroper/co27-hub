/* 《아슈라》 v2.0 — 껍데기: 로딩, 표제 화면, 악장 여덟 곡, 설정, 연대기, 결말, 모달 */
(function () {
  'use strict';

  var STORY = window.ASHURA_STORY, IC = window.ASHURA_ICONS, AU = window.AshuraAudio, MP = window.AshuraMap;
  var ui = IC.ui, crest = IC.crest;
  var SAVE_V1 = 'ashura.save.v1', SAVE_V2 = 'ashura.save.v2';
  var TRACKS = STORY.TRACKS, ENDINGS = STORY.ENDINGS;

  var A = {
    mode: 'loading', modal: null, modalLock: false, lastFocus: null,
    booted: false, reduced: false, firstGesture: false, pendingMood: null,
    tipTimer: null, savedTimer: null, toastTimer: null, musicScheduled: false,
    endingState: null
  };

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* ───────── 세이브 읽기 ───────── */
  function readSaveV2() {
    try {
      var raw = localStorage.getItem(SAVE_V2); if (!raw) return null;
      var o = JSON.parse(raw);
      if (!o || !o.state || o.state.v !== 2 || !o.state.provinces || typeof o.state.turn !== 'number') return null;
      return o;
    } catch (e) { return null; }
  }
  function readSaveV1() {
    try {
      var raw = localStorage.getItem(SAVE_V1); if (!raw) return null;
      var o = JSON.parse(raw);
      if (!o || !o.state || typeof o.state.turn !== 'number' || !Array.isArray(o.state.chronicle)) return null;
      return o;
    } catch (e) { return null; }
  }
  function clearSaveV2() { try { localStorage.removeItem(SAVE_V2); } catch (e) { /* ignore */ } }

  function flashSaved() {
    var el = $('tbSaved'); if (!el) return;
    el.classList.add('show');
    clearTimeout(A.savedTimer);
    A.savedTimer = setTimeout(function () { el.classList.remove('show'); }, 1500);
  }

  /* ───────── 모드 ───────── */
  function setMode(mode) {
    A.mode = mode;
    document.body.className = 'mode-' + mode + (A.reduced ? ' reduced-motion' : '');
    if (mode !== 'title') document.body.classList.remove('title-in');
  }
  function getMode() { return A.mode; }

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
        var wait = Math.max(0, 1000 - (Date.now() - t0));
        setTimeout(function () {
          clearInterval(prog); bar.style.width = '100%';
          setTimeout(function () {
            clearInterval(A.tipTimer);
            A.booted = true; window.__ready = true;
            enterTitle();
          }, 240);
        }, wait);
      };
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { }).catch(function () { });
      if (img.complete && img.naturalWidth) imgOk(); else { img.addEventListener('load', imgOk); img.addEventListener('error', imgOk); }
    }
    ready();
  }

  /* ───────── 표제 화면 ───────── */
  function enterTitle() {
    setMode('title');
    MP.setCinematic(true);
    MP.setWeather(false);
    MP.setBattlePin(null);
    MP.setHotRoute(null);
    MP.setPinsLocked(false);
    var es = $('endingScreen'); es.classList.add('hidden'); es.innerHTML = '';
    closeModal(true);
    document.body.classList.remove('title-in');
    void document.body.offsetWidth;
    setTimeout(function () { if (A.mode === 'title') document.body.classList.add('title-in'); }, 30);
    updateTitleMenu();
    updateSoundButton();
    if (AU.state().curId) AU.setMood('chronicle'); else A.pendingMood = 'chronicle';
  }

  function updateTitleMenu() {
    var save = readSaveV2();
    var legacy = readSaveV1();
    var c = $('menuContinue'), r = $('menuRecord');
    if (save) {
      c.classList.remove('hidden'); r.classList.remove('hidden');
      c.classList.add('is-continue');
      var st = save.state;
      var mine = 0; for (var k in st.provinces) if (st.provinces[k] && st.provinces[k].owner === 'harzen') mine++;
      $('menuContinueSub').textContent = st.ending ? '완결된 연대기' : ('턴 ' + st.turn + ' · 영토 ' + mine);
    } else {
      c.classList.add('hidden');
      if (legacy) { r.classList.remove('hidden'); } else { r.classList.add('hidden'); }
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
    A.modalLock = !!opts.lock;
    var root = $('modalRoot');
    $('modalTitle').textContent = opts.title || '';
    $('modalBody').innerHTML = opts.body || '';
    $('modalBody').className = 'modal-body' + (opts.name ? ' modal-body--' + opts.name : '');
    root.classList.remove('hidden');
    A.modal = opts.name || 'modal';
    $('modalBody').scrollTop = 0;
    $('modalClose').classList.toggle('hidden', !!opts.lock);
    try { $('modalClose').focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    if (opts.onOpen) opts.onOpen($('modalBody'));
  }
  function closeModal(silent) {
    var root = $('modalRoot');
    if (!root || root.classList.contains('hidden')) { A.modal = null; A.modalLock = false; return; }
    if (A.modalLock && !silent) return;
    root.classList.add('hidden');
    $('modalBody').innerHTML = '';
    A.modal = null; A.modalLock = false;
    if (!silent && A.lastFocus && A.lastFocus.focus) { try { A.lastFocus.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
    if (window.AshuraStrategy && window.AshuraStrategy.onModalClosed) { try { window.AshuraStrategy.onModalClosed(); } catch (e) { /* ignore */ } }
  }
  function isModalOpen() { return !!A.modal; }
  function setModalLock(v) { A.modalLock = !!v; }

  function openConfirm(opts) {
    var html = '<p class="confirm-text">' + esc(opts.text) + '</p>' +
      '<div class="m-actions"><button type="button" class="link-btn" id="cfCancel">' + esc(opts.cancelLabel || '그만둔다') + '</button>' +
      '<button type="button" class="stamp-btn" id="cfOk">' + ui('seal') + esc(opts.okLabel || '진행한다') + '</button></div>';
    openModal({
      name: 'confirm', title: opts.title || '확인', body: html, onOpen: function () {
        $('cfCancel').addEventListener('click', function () { closeModal(); });
        $('cfOk').addEventListener('click', function () { closeModal(true); if (opts.onOk) opts.onOk(); });
      }
    });
  }

  /* ───────── 연대기 (1.0 옛 기록) ───────── */
  function openLegacyChronicle(stateObj) {
    var list = stateObj.chronicle || [];
    var html = '<p class="m-note">1.0 이야기 연대기의 옛 기록이다. 영토와 자원은 2.0 대전략에 이어진다.</p>';
    if (!list.length) html += '<div class="chron-empty">남은 기록이 없다.</div>';
    else html = html + list.slice().reverse().map(function (c) {
      return '<div class="chron-item"><div class="chron-head">' + esc(c.act || '') + ' · ' + esc(c.chapter || '') + ' — ' + esc(c.title || '') + '</div>' +
        '<div class="chron-text">' + esc(c.choice || '') + (c.text ? ' — ' + esc(c.text) : '') + '</div></div>';
    }).join('');
    html += '<div class="m-actions"><button type="button" class="link-btn" id="btnLegacyClose">닫기</button></div>';
    openModal({ name: 'chronicle', title: '연대기 — 옛 기록', body: html, onOpen: function () {
      $('btnLegacyClose').addEventListener('click', function () { closeModal(); });
    } });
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
      '<div class="set-row"><div class="set-lab">효과음<small>인장, 종이, 칼, 뿔나팔, 낙석, 재바람</small></div><button type="button" class="tgl' + (s.sfxOn ? ' on' : '') + '" id="setSfxOn" role="switch" aria-checked="' + s.sfxOn + '" aria-label="효과음"><i></i></button></div>' +
      '<div class="set-row"><div class="set-lab">효과음 볼륨</div><div style="display:flex;align-items:center;gap:8px"><input type="range" id="setSfxVol" min="0" max="100" value="' + Math.round(s.sfxVol * 100) + '" aria-label="효과음 볼륨"><span class="set-val" id="setSfxVolVal">' + Math.round(s.sfxVol * 100) + '</span></div></div>' +
      '</div>';
    html += '<div class="set-sec"><div class="set-head">악장 · 화면</div>' +
      '<div class="set-row"><div class="set-lab">악장 방 열기<small>여덟 곡을 직접 고르고 들을 수 있다</small></div><button type="button" class="link-btn" id="setOpenMusic">악장 열기</button></div>' +
      '<div class="set-row"><div class="set-lab">모션 줄이기<small>지도의 흔들림과 불티를 줄인다</small></div><button type="button" class="tgl' + (A.reduced ? ' on' : '') + '" id="setReduced" role="switch" aria-checked="' + !!A.reduced + '" aria-label="모션 줄이기"><i></i></button></div>' +
      '</div>';
    html += '<div class="set-sec"><div class="set-head">기록</div>' +
      '<div class="set-row"><div class="set-lab">연대기 내려받기<small>지금까지의 명령을 문서로 적어 둔다</small></div><button type="button" class="link-btn" id="setExport">내보내기</button></div>' +
      '<div class="set-row"><div class="set-lab">기록 지우기<small>2.0 대전략 세이브와 연대기를 지운다</small></div><button type="button" class="link-btn" id="setReset" style="color:#8e2a1e">기록 지우기</button></div>' +
      '</div>';
    openModal({ name: 'settings', title: '설정', body: html, onOpen: function () {
      $('setBgmOn').addEventListener('click', function () { AU.setBgmOn(!AU.state().settings.bgmOn); openSettings(); updateSoundButton(); });
      $('setSfxOn').addEventListener('click', function () { AU.setSfxOn(!AU.state().settings.sfxOn); openSettings(); });
      $('setBgmVol').addEventListener('input', function (ev) { AU.setBgmVol(ev.target.value / 100); $('setBgmVolVal').textContent = ev.target.value; });
      $('setSfxVol').addEventListener('input', function (ev) { AU.setSfxVol(ev.target.value / 100); $('setSfxVolVal').textContent = ev.target.value; });
      $('setReduced').addEventListener('click', function () { setReduced(!A.reduced); openSettings(); });
      $('setOpenMusic').addEventListener('click', function () { AU.sfx('page'); openMusic(); });
      $('setExport').addEventListener('click', function () {
        var st = (A.mode === 'game' && window.AshuraStrategy && window.AshuraStrategy.state()) || (readSaveV2() || {}).state;
        if (st && st.chronicle && st.chronicle.length) window.AshuraStrategy.exportChronicle(st); else showToast('아직 적어 둔 연대기가 없다');
      });
      $('setReset').addEventListener('click', function () {
        openConfirm({
          title: '기록을 지울 것인가', text: '2.0 대전략의 세이브와 연대기가 모두 사라진다. 되돌릴 수 없다.', okLabel: '지운다', cancelLabel: '지우지 않는다', onOk: function () {
            clearSaveV2();
            if (window.AshuraStrategy) window.AshuraStrategy.stop();
            showToast('기록을 지웠다');
            if (A.mode === 'game' || A.mode === 'ending') enterTitle(); else updateTitleMenu();
          }
        });
      });
    } });
  }
  function setReduced(v) {
    A.reduced = !!v;
    document.body.classList.toggle('reduced-motion', A.reduced);
    MP.setReduced(A.reduced);
    try { localStorage.setItem('ashura.reduced.v1', A.reduced ? '1' : '0'); } catch (e) { /* ignore */ }
  }

  /* ───────── 결말 화면 ───────── */
  function showEnding(id, en, adapterState, stats, chronLines, rawState) {
    A.endingState = rawState || null;
    setMode('ending');
    MP.setCinematic(false);
    MP.setWeather(false);
    MP.setBattlePin(null);
    MP.setHotRoute(null);
    MP.setPinsLocked(true);
    MP.focusPin('all');
    var dyn = [];
    try { dyn = en.dynamic ? en.dynamic(adapterState || { flags: {}, tac: {}, res: { loyalty: 50, troops: 0 }, houses: {} }) : []; } catch (e) { dyn = []; }
    var statHtml = (stats || []).map(function (s) { return '<span class="en-stat">' + esc(s[0]) + ' <b>' + esc(s[1]) + '</b></span>'; }).join('');
    var chronHtml = (chronLines && chronLines.length) ? '<div class="en-chron"><h3>연대기 발췌</h3><ol>' + chronLines.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ol></div>' : '';
    var html = '<div class="ending-card sheet"><div class="sheet-in"><div class="ending-body">' +
      '<span class="en-crest">' + crest(en.crest) + '</span>' +
      '<div class="en-kicker">' + (id === 'ashes' ? '연대기의 마지막 장 — 재 속으로' : '연대기의 마지막 장') + '</div>' +
      '<h1 class="en-title">' + esc(en.title) + '</h1>' +
      '<p class="en-sub">' + esc(en.subtitle) + '</p>' +
      '<div class="en-rule"></div>' +
      '<div class="en-prose">' + en.paras.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') + '</div>' +
      '<div class="en-epitaph">' + esc(en.epitaph) + '</div>' +
      (dyn.length ? '<ul class="en-lines">' + dyn.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ul>' : '') +
      '<div class="en-stats">' + statHtml + '</div>' +
      chronHtml +
      '<div class="en-actions"><button type="button" class="stamp-btn" id="enNew">' + ui('seal') + '새 연대기 시작</button>' +
      '<button type="button" class="stamp-btn stamp-btn--brass" id="enExport">' + ui('export') + '연대기 내보내기</button>' +
      '<button type="button" class="link-btn" id="enTitle">표제로 돌아간다</button></div>' +
      '</div></div></div>';
    var es = $('endingScreen');
    es.setAttribute('data-tone', en.tone || 'ash');
    es.innerHTML = html;
    es.classList.remove('hidden');
    $('enNew').addEventListener('click', function () {
      AU.sfx('seal'); clearSaveV2(); closeModal(true);
      es.classList.add('hidden'); es.innerHTML = '';
      if (window.AshuraStrategy) window.AshuraStrategy.newGame();
    });
    $('enExport').addEventListener('click', function () { if (A.endingState) window.AshuraStrategy.exportChronicle(A.endingState); });
    $('enTitle').addEventListener('click', function () { AU.sfx('page'); enterTitle(); });
    if (AU.state().curId || A.firstGesture) AU.setMood('chronicle'); else A.pendingMood = 'chronicle';
  }

  /* ───────── 음악 시작 ───────── */
  function ensureMusic(force) {
    var st = AU.state();
    if (!st.settings.bgmOn) return;
    if (force || !st.curId || !st.playing) {
      var mood = A.mode === 'game' ? 'council' : 'chronicle';
      AU.setMood(A.pendingMood || mood);
    }
  }
  function firstGesture() {
    if (A.firstGesture) return;
    A.firstGesture = true;
    AU.unlock();
    ensureMusic(false);
  }

  /* ───────── 표제 행동 ───────── */
  function continueGame() {
    var save = readSaveV2(); if (!save) return;
    AU.sfx('seal');
    window.AshuraStrategy.loadState(save.state);
    updateTitleMenu();
  }
  function requestNewGame() {
    var save = readSaveV2();
    if (save) {
      openConfirm({
        title: '새 연대기를 시작할 것인가', text: '지금까지의 영토와 연대기가 모두 사라지고, 재의 해안에서 다시 시작한다. 되돌릴 수 없다.',
        okLabel: '새로 시작한다', cancelLabel: '그만둔다', onOk: function () { clearSaveV2(); window.AshuraStrategy.newGame(); }
      });
    } else {
      window.AshuraStrategy.newGame();
    }
  }

  /* ───────── 이벤트 연결 ───────── */
  function bind() {
    document.addEventListener('pointerdown', firstGesture, { capture: true, passive: true });
    document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && A.modal) closeModal(); });
    document.addEventListener('contextmenu', function (ev) {
      if (ev.target.closest && ev.target.closest('#app')) ev.preventDefault();
    });
    // 상단 바
    $('btnMusic').addEventListener('click', function () { AU.sfx('tap'); openMusic(); });
    $('btnChronicle').addEventListener('click', function () {
      AU.sfx('page');
      if (A.mode === 'game' && window.AshuraStrategy && window.AshuraStrategy.active() && window.AshuraStrategy.state()) window.AshuraStrategy.openChronicle();
      else { var sv = readSaveV2(); if (sv) window.AshuraStrategy.openChronicle(sv.state); }
    });
    $('btnDiplomacy').addEventListener('click', function () { AU.sfx('page'); window.AshuraStrategy.openDiplomacy(); });
    $('btnTactics').addEventListener('click', function () { AU.sfx('page'); window.AshuraStrategy.openTactics(); });
    $('btnSettings').addEventListener('click', function () { AU.sfx('tap'); openSettings(); });
    // 지도 조작
    $('btnZoomIn').addEventListener('click', function () { MP.zoomAround(1.22); AU.sfx('tap'); });
    $('btnZoomOut').addEventListener('click', function () { MP.zoomAround(1 / 1.22); AU.sfx('tap'); });
    $('btnMapFit').addEventListener('click', function () { MP.resetGameView(); AU.sfx('tap'); });
    // 모달 닫기
    $('modalClose').addEventListener('click', function () { closeModal(); });
    $('modalVeil').addEventListener('click', function () { closeModal(); });
    // 표제 메뉴
    $('menuContinue').addEventListener('click', continueGame);
    $('menuNew').addEventListener('click', function () { AU.sfx('seal'); requestNewGame(); });
    $('menuMusic').addEventListener('click', function () { AU.sfx('page'); openMusic(); });
    $('menuRecord').addEventListener('click', function () {
      var save = readSaveV2();
      if (save) { AU.sfx('page'); window.AshuraStrategy.openChronicle(save.state); return; }
      var legacy = readSaveV1();
      if (legacy) { AU.sfx('page'); openLegacyChronicle(legacy.state); }
    });
    $('menuSettings').addEventListener('click', function () { AU.sfx('tap'); openSettings(); });
    $('btnTitleSound').addEventListener('click', function () {
      AU.unlock();
      var on = !AU.state().settings.bgmOn;
      AU.setBgmOn(on);
      if (on) { if (!AU.state().curId) ensureMusic(true); }
      updateSoundButton();
    });
    Array.prototype.forEach.call(document.querySelectorAll('.title-item'), function (it) {
      it.addEventListener('pointerenter', function () {
        Array.prototype.forEach.call(document.querySelectorAll('.title-item'), function (o) { o.classList.remove('is-active'); });
        it.classList.add('is-active');
      });
      it.addEventListener('pointerleave', function () { it.classList.remove('is-active'); });
    });
    AU.onChange(function () {
      updateSoundButton();
      if (A.modal === 'music' && !A.musicScheduled) {
        A.musicScheduled = true;
        requestAnimationFrame(function () { A.musicScheduled = false; refreshMusicModal(); });
      }
    });
    var rd = null; try { rd = localStorage.getItem('ashura.reduced.v1'); } catch (e) { /* ignore */ }
    if (rd === '1') setReduced(true);
  }

  function getCenter() {
    var vp = $('mapViewport'), vw = vp.clientWidth, vh = vp.clientHeight;
    var top = $('topbar'); var th = (top && getComputedStyle(top).display !== 'none') ? top.offsetHeight : 0;
    var dr = $('provDrawer');
    var freeL = 0;
    if (dr && !dr.classList.contains('hidden') && vw > vh) {
      var r = dr.getBoundingClientRect();
      freeL = Math.min(vw * 0.5, r.right);
    }
    return { cx: freeL + (vw - freeL) / 2, cy: th + (vh - th) / 2 };
  }

  function resetMapView() { MP.setPinsLocked(false); MP.resetGameView(); }

  function requestMood(mood) {
    if (AU.state().curId || A.firstGesture) AU.setMood(mood); else A.pendingMood = mood;
  }

  /* ───────── 시작 ───────── */
  function boot() {
    injectIcons();
    MP.init({
      viewport: 'mapViewport', tilt: 'mapTilt', world: 'mapWorld', img: 'mapImg',
      canvas: 'fxCanvas', svg: 'routeSvg', pinLayer: 'pinLayer',
      onPin: function (id) {
        if (A.mode === 'game' && window.AshuraStrategy && window.AshuraStrategy.active()) window.AshuraStrategy.onPin(id);
      },
      getCenter: getCenter
    });
    if (window.AshuraStrategy) window.AshuraStrategy.init(window.AshuraApp);
    bind();
    startLoading();
  }

  var AshuraApp = {
    setMode: setMode, getMode: getMode, openModal: openModal, closeModal: closeModal, isModalOpen: isModalOpen,
    setModalLock: setModalLock, showToast: showToast, flashSaved: flashSaved, openConfirm: openConfirm,
    openMusic: openMusic, openSettings: openSettings, showEnding: showEnding, enterTitle: enterTitle,
    resetMapView: resetMapView, readSaveV2: readSaveV2, readSaveV1: readSaveV1, requestMood: requestMood
  };
  window.AshuraApp = AshuraApp;

  /* ───────── 검사용 손잡이 ───────── */
  window.__ashura = {
    snapshot: function () {
      var st = window.AshuraStrategy ? window.AshuraStrategy.snapshot() : {};
      var out = {
        ready: A.booted, mode: A.mode, modal: A.modal, audio: AU.state(), map: MP.snapshot(),
        turn: null, phase: null, res: null, gold: null, obsidian: null, intel: null, troops: null,
        weather: null, ending: null, dam: false, owners: {}, mine: [], houses: null, diplo: null, flags: [],
        chronicle: 0, stats: null, evq: 0, busy: false, selected: null, battle: null, provinces: null
      };
      for (var k in st) out[k] = st[k];
      return out;
    },
    state: function () { return window.AshuraStrategy ? window.AshuraStrategy.state() : null; },
    hasSave: function () { return !!readSaveV2(); },
    saveRaw: function () { return readSaveV2(); },
    legacyRaw: function () { return readSaveV1(); }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
