/*
 * 한판 — 게임 레지스트리 (확장 지점)
 * 새 게임을 올릴 때는 아래 GAMES 배열에 한 줄만 추가하면 카드가 자동으로 그려진다.
 *   { id, name, desc, tags, path, status }
 *   status: 'live'(라이브) | 'new'(신규) | 'soon'(준비 중)
 *   path: null 이면 '준비 중' 카드로 그려지고, 누르면 "곧 열려요!" 안내를 띄운다.
 */
(function (root) {
  'use strict';

  var GAMES = [
    {
      id: 'billiards',
      name: '당구',
      desc: '4구·3구 캐롬과 8볼 포켓볼. 진짜 물리, 당점, 쓰리쿠션, AI 대전까지.',
      tags: ['3D', '4구·3구', '8볼', 'AI 대전'],
      path: '../billiards-3d/',
      status: 'live'
    },
    {
      id: 'chess',
      name: '체스',
      desc: '잡는 순간 터지는 킬모션 컷신. 테마 4종, 체크메이트 컷신, AI 대전.',
      tags: ['킬모션', '테마 4종', 'AI 대전', '한 폰 2인용'],
      path: '../chess/',
      status: 'new'
    },
    {
      id: 'omok',
      name: '오목',
      desc: '한 줄의 긴장감. 친구와 가볍게 한 판 둘 수 있게 준비하고 있어요.',
      tags: ['2D', '한 폰 2인용'],
      path: null,
      status: 'soon'
    }
  ];

  var STATUS_LABEL = { live: '라이브', new: '신규', soon: '준비 중' };

  // 카드 아트 (오리지널 SVG 일러스트) — 새 게임 id 가 없으면 첫 글자 모노그램 타일로 대체
  var ART = {
    billiards:
      '<svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<defs>' +
      '<radialGradient id="hb-felt" cx="50%" cy="42%" r="75%"><stop offset="0" stop-color="#1B5A45"/><stop offset="1" stop-color="#0A2A21"/></radialGradient>' +
      '<radialGradient id="hb-ball-r" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#FF8A73"/><stop offset="1" stop-color="#B3221C"/></radialGradient>' +
      '<radialGradient id="hb-ball-y" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#FFE79A"/><stop offset="1" stop-color="#D99A1F"/></radialGradient>' +
      '<radialGradient id="hb-ball-w" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#C9CFD6"/></radialGradient>' +
      '</defs>' +
      '<rect width="320" height="180" fill="url(#hb-felt)"/>' +
      '<rect x="14" y="14" width="292" height="152" rx="8" fill="none" stroke="#C9A45C" stroke-opacity=".35" stroke-width="3"/>' +
      '<line x1="248" y1="24" x2="120" y2="164" stroke="#D9B77A" stroke-width="5" stroke-linecap="round" opacity=".9"/>' +
      '<line x1="248" y1="24" x2="120" y2="164" stroke="#6B4A22" stroke-width="2" stroke-linecap="round" opacity=".5"/>' +
      '<ellipse cx="118" cy="150" rx="26" ry="7" fill="#000" opacity=".28"/>' +
      '<ellipse cx="176" cy="128" rx="20" ry="5" fill="#000" opacity=".26"/>' +
      '<ellipse cx="82" cy="104" rx="18" ry="5" fill="#000" opacity=".24"/>' +
      '<circle cx="118" cy="126" r="24" fill="url(#hb-ball-w)"/>' +
      '<circle cx="176" cy="110" r="17" fill="url(#hb-ball-y)"/>' +
      '<circle cx="82" cy="88" r="15" fill="url(#hb-ball-r)"/>' +
      '</svg>',
    chess:
      '<svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<defs>' +
      '<linearGradient id="hc-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3A0E17"/><stop offset="1" stop-color="#10050A"/></linearGradient>' +
      '<radialGradient id="hc-glow" cx="50%" cy="46%" r="55%"><stop offset="0" stop-color="#FF7A5E" stop-opacity=".55"/><stop offset="1" stop-color="#FF7A5E" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="hc-ivory" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF6E8"/><stop offset="1" stop-color="#E8CFAE"/></linearGradient>' +
      '</defs>' +
      '<rect width="320" height="180" fill="url(#hc-bg)"/>' +
      '<rect width="320" height="180" fill="url(#hc-glow)"/>' +
      '<circle cx="252" cy="34" r="20" fill="#0A0305" stroke="#FF9A6E" stroke-width="3"/>' +
      '<circle cx="252" cy="34" r="27" fill="none" stroke="#FF7A5E" stroke-opacity=".35" stroke-width="5"/>' +
      // 체커 칸 리본
      '<g opacity=".5">' +
      '<rect x="18" y="120" width="18" height="18" fill="#EBC9B6"/><rect x="54" y="120" width="18" height="18" fill="#EBC9B6"/><rect x="36" y="138" width="18" height="18" fill="#5E1B24"/><rect x="72" y="138" width="18" height="18" fill="#5E1B24"/><rect x="90" y="120" width="18" height="18" fill="#EBC9B6"/>' +
      '</g>' +
      // 킹 실루엣
      '<g transform="translate(116 22) scale(1.32)" fill="url(#hc-ivory)" stroke="#2A0A0C" stroke-width="3.2" stroke-linejoin="round">' +
      '<rect x="46.2" y="8" width="7.6" height="23" rx="1.6"/><rect x="41.2" y="12.6" width="17.6" height="6.8" rx="1.6"/>' +
      '<path d="M33 50 L29 33 L39 41 L50 31 L61 41 L71 33 L67 50 Z"/>' +
      '<rect x="40" y="49" width="20" height="7" rx="1.5"/>' +
      '<path d="M38 82 L45 56 L55 56 L62 82 Z"/>' +
      '<rect x="31" y="76" width="38" height="8" rx="2.5"/><rect x="24" y="82" width="52" height="11" rx="4.5"/>' +
      '</g>' +
      '<g transform="translate(206 100) rotate(-6)"><rect x="0" y="0" width="62" height="34" rx="9" fill="#FFCE7A"/><text x="31" y="24" text-anchor="middle" font-family="Pretendard, Noto Sans KR, sans-serif" font-weight="900" font-size="19" fill="#20090A">+9</text></g>' +
      '</svg>',
    omok:
      '<svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<defs><linearGradient id="ho-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#26303F"/><stop offset="1" stop-color="#10141C"/></linearGradient>' +
      '<radialGradient id="ho-w" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#C7CDD6"/></radialGradient>' +
      '<radialGradient id="ho-b" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#5C6472"/><stop offset="1" stop-color="#101318"/></radialGradient></defs>' +
      '<rect width="320" height="180" fill="url(#ho-bg)"/>' +
      '<g stroke="#F2C063" stroke-opacity=".22" stroke-width="1.5">' +
      '<line x1="30" y1="30" x2="290" y2="30"/><line x1="30" y1="60" x2="290" y2="60"/><line x1="30" y1="90" x2="290" y2="90"/><line x1="30" y1="120" x2="290" y2="120"/><line x1="30" y1="150" x2="290" y2="150"/>' +
      '<line x1="60" y1="20" x2="60" y2="160"/><line x1="110" y1="20" x2="110" y2="160"/><line x1="160" y1="20" x2="160" y2="160"/><line x1="210" y1="20" x2="210" y2="160"/><line x1="260" y1="20" x2="260" y2="160"/>' +
      '</g>' +
      '<circle cx="110" cy="90" r="13" fill="url(#ho-b)"/><circle cx="160" cy="90" r="13" fill="url(#ho-w)"/><circle cx="210" cy="90" r="13" fill="url(#ho-b)"/><circle cx="160" cy="60" r="13" fill="url(#ho-w)"/><circle cx="210" cy="60" r="13" fill="url(#ho-b)"/>' +
      '</svg>'
  };

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; });
  }

  function cardHtml(g) {
    var soon = g.status === 'soon' || !g.path;
    var badge = '<span class="badge badge-' + esc(g.status) + '">' + (STATUS_LABEL[g.status] || g.status) + '</span>';
    var art = ART[g.id] || ('<div class="art-fallback"><span>' + esc(g.name.slice(0, 1)) + '</span></div>');
    var tags = (g.tags || []).map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join('');
    var inner =
      '<div class="card-art" data-art="' + esc(g.id) + '">' + art + badge + '</div>' +
      '<div class="card-body">' +
        '<div class="card-head"><h2 class="card-name">' + esc(g.name) + '</h2>' +
        (soon ? '<span class="card-cta soon">준비 중</span>' : '<span class="card-cta">한 판 두기 <span aria-hidden="true">→</span></span>') + '</div>' +
        '<p class="card-desc">' + esc(g.desc) + '</p>' +
        '<div class="card-tags">' + tags + '</div>' +
      '</div>';
    if (soon) {
      return '<button type="button" class="game-card is-soon" data-soon="' + esc(g.name) + '" data-id="' + esc(g.id) + '" aria-label="' + esc(g.name) + ' — 곧 열려요">' + inner + '</button>';
    }
    return '<a class="game-card" href="' + esc(g.path) + '" data-id="' + esc(g.id) + '" aria-label="' + esc(g.name) + ' 한 판 두기">' + inner + '</a>';
  }

  function mount(rootEl, onClickSoon) {
    if (!rootEl) return;
    rootEl.innerHTML = GAMES.map(cardHtml).join('');
    rootEl.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('[data-soon]') : null;
      if (btn && typeof onClickSoon === 'function') onClickSoon(btn.getAttribute('data-soon'));
    });
  }

  root.HANPAN_GAMES = GAMES;
  root.HanpanHub = { GAMES: GAMES, STATUS_LABEL: STATUS_LABEL, ART: ART, cardHtml: cardHtml, mount: mount };
})(typeof self !== 'undefined' ? self : this);
