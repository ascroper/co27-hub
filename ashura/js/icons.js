/* 《아슈라》 — 손으로 그린 얇은 선 아이콘과 가문 문장 (이모지 없음) */
(function () {
  'use strict';

  var UI = {
    music: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
    chronicle: '<path d="M7 4h11a2 2 0 0 1 2 2v14H8a2 2 0 0 0-2 2V6a2 2 0 0 1 2-2Z"/><path d="M8 20a2 2 0 0 1-2-2"/><path d="M10 9h6M10 12.5h6M10 16h4"/>',
    diplomacy: '<path d="M6 21V4"/><path d="M6 5h12l-2.6 3.6L18 12H6"/><path d="M3.5 21h5"/>',
    tactics: '<path d="M3 19l6.5-11 3.2 5.2L15 9l6 10"/><path d="M12.5 13.5l-1.6 3 1.4 1.3 1.7-2.6 1.5 2.4 1.8 1.4H8.2l1.6-2.4z" fill="currentColor" stroke="none"/><path d="M10 8.5l1.4-3 1.2 2.2"/>',
    settings: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1"/>',
    close: '<path d="M5.5 5.5l13 13M18.5 5.5l-13 13"/>',
    sound: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.6 7.6 0 0 1 0 11"/>',
    mute: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
    play: '<path d="M7.5 5.2l11 6.8-11 6.8z" fill="currentColor" stroke="none"/>',
    pause: '<path d="M8 5v14M16 5v14" stroke-width="2.4"/>',
    next: '<path d="M6 5.5l9 6.5-9 6.5z" fill="currentColor" stroke="none"/><path d="M18 5.5v13"/>',
    prev: '<path d="M18 5.5l-9 6.5 9 6.5z" fill="currentColor" stroke="none"/><path d="M6 5.5v13"/>',
    shuffle: '<path d="M3.5 7.5h3.2c2 0 3 1 4.1 2.7l2.4 3.6c1.1 1.7 2.1 2.7 4.1 2.7h3.2"/><path d="M3.5 16.5h3.2c1.3 0 2.2-.4 3-1.2M13.7 8.7c.8-.8 1.7-1.2 3-1.2h3.1"/><path d="M18 5l2.8 2.5L18 10M18 14l2.8 2.5L18 19"/>',
    loop: '<path d="M4.5 12a5 5 0 0 1 5-5h9"/><path d="M16 4l3 3-3 3"/><path d="M19.5 12a5 5 0 0 1-5 5h-9"/><path d="M8 20l-3-3 3-3"/>',
    export: '<path d="M12 4v11"/><path d="M8 11l4 4 4-4"/><path d="M5 19h14"/>',
    home: '<path d="M4 11l8-6.5 8 6.5"/><path d="M6.5 9.5V19h11V9.5"/><path d="M10.5 19v-5h3v5"/>',
    compass: '<circle cx="12" cy="12" r="8.6"/><path d="M15.5 8.5l-2.1 4.9-4.9 2.1 2.1-4.9z"/>',
    zoomIn: '<path d="M12 6v12M6 12h12"/>',
    zoomOut: '<path d="M6 12h12"/>',
    fit: '<path d="M4.5 9V4.5H9M15 4.5h4.5V9M19.5 15v4.5H15M9 19.5H4.5V15"/>',
    sword: '<path d="M5 19l2.2-2.2M4.5 19.5l1.8-1.8M18.5 4.5l-9.6 9.6-2.4.6.6-2.4L16.7 2.7l2.6-.8z"/><path d="M14 8l2.2 2.2"/>',
    swordCross: '<path d="M4.5 5l14.5 14.5M19.5 5L5 19.5"/><path d="M15.5 19.5h4v-4M8.5 19.5h-4v-4M15.5 4.5h4v4M8.5 4.5h-4v4"/>',
    obsidian: '<path d="M12 2.8l6 4.2 2.2 7.2-5 6.6h-6.4l-5-6.6L6 7z"/><path d="M6 7l6 3.2L18 7M12 10.2v10.6M12 10.2L9.2 20.8M12 10.2l2.8 10.6"/>',
    loyalty: '<path d="M4.5 11.5L12 5l7.5 6.5"/><path d="M6.8 10v9h10.4v-9"/><path d="M12 17.2c-1.9-1.3-2.9-2.4-2.9-3.6a1.5 1.5 0 0 1 2.9-.6 1.5 1.5 0 0 1 2.9.6c0 1.2-1 2.3-2.9 3.6z" fill="currentColor" stroke="none"/>',
    intel: '<path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
    wind: '<path d="M3.5 9h9.2a2.4 2.4 0 1 0-2.3-3.1"/><path d="M3.5 12.5h14a2.6 2.6 0 1 1-2.5 3.4"/><path d="M5.5 16h5.5"/><circle cx="18.8" cy="6.4" r=".7" fill="currentColor" stroke="none"/><circle cx="20.4" cy="9.2" r=".55" fill="currentColor" stroke="none"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6"/>',
    seal: '<circle cx="12" cy="10" r="6.4"/><circle cx="12" cy="10" r="3.4"/><path d="M8.5 15.5l-1 5.2 4.5-2.2 4.5 2.2-1-5.2"/>',
    lock: '<rect x="5.5" y="10.5" width="13" height="9" rx="1.2"/><path d="M8.5 10.5V7.8a3.5 3.5 0 0 1 7 0v2.7"/>',
    check: '<path d="M4.5 12.5l4.8 4.8L19.5 7"/>',
    ambush: '<path d="M3 20l5-9 3.6 4.4L15 6l6 14z"/><path d="M9 13.5l2.5 2.2M13.5 16l1.8 1.6" stroke-width="1.4"/><path d="M4.5 4.5l3 3M19.5 4.5l-3 3M12 3v4"/>',
    dam: '<path d="M3 8h18v8H3z"/><path d="M6 8v8M10 8v8M14 8v8M18 8v8"/><path d="M3 19c2-1.4 4-1.4 6 0s4 1.4 6 0 4-1.4 6 0"/>',
    wall: '<path d="M4 20V9h3V6h3v3h4V6h3v3h3v11z"/><path d="M4 14h16M9.5 20v-3h5v3"/>',
    forge: '<path d="M4 20h16"/><path d="M6 20l2-7h8l2 7"/><path d="M12 13V9"/><path d="M12 3c1.6 1.8 2.6 3 2.6 4.2a2.6 2.6 0 0 1-5.2 0C9.4 6 10.4 4.8 12 3z"/><path d="M9 20l1-3M15 20l-1-3"/>',
    flame: '<path d="M12 3c2.6 3.6 5.4 6.2 5.4 10a5.4 5.4 0 0 1-10.8 0c0-2 1-3.4 2-4.6.4 1.2 1 1.9 1.8 2.4C10.6 8.6 11 5.6 12 3z"/>',
    shield: '<path d="M12 3l7 2.6v6c0 4.4-3 7.6-7 9.4-4-1.8-7-5-7-9.4v-6z"/>',
    scroll: '<path d="M6 4h11a2 2 0 0 1 2 2v1H7.5A2.5 2.5 0 0 0 5 9.5v9"/><path d="M5 18.5A2.5 2.5 0 0 0 7.5 21H19v-3H7.5A2.5 2.5 0 0 1 5 15.5z"/>',
    banner: '<path d="M7 21V4"/><path d="M7 5h11l-3 4 3 4H7"/><path d="M4.5 21h5"/>',
    eye: '<path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
    quill: '<path d="M20 4c-6 1-10.5 5-12.5 11L6 19l1.5-1.5C9 18.5 10 19 12 19c4.5 0 7-5 8-15z"/><path d="M4 20l3-3"/>',
    /* ── v2.0 대전략 · 전투 아이콘 ── */
    coin: '<circle cx="12" cy="12" r="8.4"/><path d="M12 7.2l3.8 4.8L12 16.8 8.2 12z"/><path d="M12 9.6v4.8"/>',
    spear: '<path d="M4.5 19.5L16.4 7.6"/><path d="M14.6 3.8l5.6 5.6-5.4-1.4-1.9-1.9z" fill="currentColor" stroke="none"/><path d="M4.5 19.5l3.2-.7"/><path d="M8.6 12.4l3 3"/>',
    bow: '<path d="M6 4.2c5.4 2.2 8.4 6.6 9 15.6"/><path d="M6 4.2l9 15.6"/><path d="M3.8 20.2L16.4 7.6"/><path d="M14.6 3.8l5.6 5.6-5.4-1.4-1.9-1.9z" fill="currentColor" stroke="none"/>',
    armor: '<path d="M7 5.4l5-2.2 5 2.2 1.6 4.2-2.1 1.6V19H7.5v-7.8L5.4 9.6z"/><path d="M12 5.2v6.4M8.4 15.4h7.2"/><path d="M4 20.4h16"/>',
    ship: '<path d="M3.4 15.6h17.2l-2.7 4.6H6.1z"/><path d="M12 3.4v12.2"/><path d="M12 5c3.4.9 5.6 2.7 6.8 5.6H12z"/><path d="M12 7.6c-2.3.7-3.7 1.8-4.6 3H12z"/>',
    hourglass: '<path d="M6 3.8h12M6 20.2h12"/><path d="M7.6 3.8c0 4 4.4 5.6 4.4 8.2s-4.4 4.2-4.4 8.2"/><path d="M16.4 3.8c0 4-4.4 5.6-4.4 8.2s4.4 4.2 4.4 8.2"/><path d="M10.4 8.6h3.2"/>',
    fast: '<path d="M4.6 6.2L10.6 12l-6 5.8"/><path d="M13 6.2l6 5.8-6 5.8"/>',
    retreat: '<path d="M19.5 12H5"/><path d="M10.8 6.2L5 12l5.8 5.8"/>',
    meteor: '<circle cx="15.2" cy="14.8" r="4.8"/><path d="M8.4 8.4L3.2 3.2M11.2 5.4L8.4 2.6M4.8 10.8L2 8"/><path d="M13.4 14.8c.8-1.4 2.4-1.4 3.2 0"/>',
    volley: '<path d="M5 3.6v9.2M5 14l-2.2-2.8M5 14l2.2-2.8"/><path d="M12 2.6v11.2M12 15l-2.2-2.8M12 15l2.2-2.8"/><path d="M19 3.8v8.4M19 13.4l-2.2-2.8M19 13.4l2.2-2.8"/><path d="M4 19.6h16"/>',
    crown: '<path d="M3.8 18L3 7.6l5 4L12 5l4 6.6 5-4-.8 10.4z"/><path d="M4.6 20.6h14.8"/>',
    alliance: '<circle cx="9" cy="12" r="5.2"/><circle cx="15" cy="12" r="5.2"/>',
    tower: '<path d="M9 20.6V9.4h6v11.2"/><path d="M7.4 9.4L12 4l4.6 5.4"/><path d="M10.4 12.8h3.2M10.4 16.2h3.2"/><path d="M6.4 20.6h11.2"/>',
    target: '<circle cx="12" cy="12" r="7.4"/><circle cx="12" cy="12" r="2.4"/><path d="M12 2.4v3M12 18.6v3M2.4 12h3M18.6 12h3"/>',
    tent: '<path d="M3 20L12 5l9 15z"/><path d="M12 5v15M9.2 20l2.8-5 2.8 5"/><path d="M12 2.2v2.8"/>',
    /* v2.1 */
    plus: '<path d="M12 5.5v13M5.5 12h13"/>'
  };

  function ui(name, cls) {
    var d = UI[name] || '';
    return '<svg class="ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + d + '</svg>';
  }

  var SHIELD = 'M5 5H39V28C39 39.5 30.5 44.6 22 47.5C13.5 44.6 5 39.5 5 28Z';

  var CRESTS = {
    harzen:
      '<path d="' + SHIELD + '" fill="#191b22" stroke="#b4bcc8" stroke-width="2"/>' +
      '<path d="M22 11.5C25.2 16 27.2 18.6 27.2 21.2C27.2 24.3 24.9 26.6 22 26.6C19.1 26.6 16.8 24.3 16.8 21.2C16.8 18.6 18.8 16 22 11.5Z" fill="#c4412b"/>' +
      '<path d="M22 17.2C23.4 19.2 24 20.4 24 21.7C24 23 23.1 23.9 22 23.9C20.9 23.9 20 23 20 21.7C20 20.4 20.6 19.2 22 17.2Z" fill="#f0b45c"/>' +
      '<path d="M9 33C13 30 17 36 22 33C27 30 31 36 35 33" fill="none" stroke="#b4bcc8" stroke-width="2" stroke-linecap="round"/>' +
      '<path d="M10 38.5C14 36 18 41 22 38.5C26 36 30 41 34 38.5" fill="none" stroke="#b4bcc8" stroke-width="1.5" stroke-linecap="round" opacity=".78"/>',

    karvas:
      '<path d="' + SHIELD + '" fill="#260d0b" stroke="#9a3324" stroke-width="2"/>' +
      '<path d="M10.5 27L12.5 15.5L17.2 21.6L22 9.5L26.8 21.6L31.5 15.5L33.5 27Z" fill="#d9a441" stroke="#7d281c" stroke-width="1"/>' +
      '<rect x="10.5" y="27" width="23" height="4.2" fill="#c4412b"/>' +
      '<path d="M17 38.5C18.6 36.4 21 35.6 22 35.6C23 35.6 25.4 36.4 27 38.5" fill="none" stroke="#d9a441" stroke-width="1.8" stroke-linecap="round"/>' +
      '<circle cx="22" cy="33.6" r="1.4" fill="#d9a441"/>',

    valdron:
      '<path d="' + SHIELD + '" fill="#22303f" stroke="#c3d2de" stroke-width="2"/>' +
      '<path d="M12 22V15.5H15.2V18.5H18.4V15.5H21.6V18.5H24.8V15.5H28V18.5H32V22" fill="none" stroke="#c3d2de" stroke-width="1.8" stroke-linejoin="miter"/>' +
      '<rect x="12" y="22" width="20" height="10" fill="#8ea5b8" opacity=".85"/>' +
      '<path d="M16.5 22v10M27.5 22v10" stroke="#22303f" stroke-width="1.5"/>' +
      '<path d="M22 9.5L24.2 12.8L22 16.1L19.8 12.8Z" fill="#e8f1f8"/>' +
      '<path d="M22 16.1V36" stroke="#e8f1f8" stroke-width="1.4"/>',

    seraphine:
      '<path d="' + SHIELD + '" fill="#0f3a36" stroke="#86dcc8" stroke-width="2"/>' +
      '<path d="M28.5 11.5A10.2 10.2 0 1 0 28.5 33.5A8 8 0 1 1 28.5 11.5Z" fill="#86dcc8"/>' +
      '<circle cx="30.8" cy="17" r="1.3" fill="#f3e7c4"/>' +
      '<path d="M10.5 39C14 36.6 18 41 22 39C25 37.2 28 39.4 31 39" fill="none" stroke="#86dcc8" stroke-width="1.7" stroke-linecap="round"/>',

    oren:
      '<path d="' + SHIELD + '" fill="#4d3a12" stroke="#e6c878" stroke-width="2"/>' +
      '<path d="M22 10.5V39" stroke="#e6c878" stroke-width="1.7"/>' +
      '<path d="M22 14C19.4 15.4 18.2 17.6 18.2 19.6C20.4 19.6 22 18 22 15.8M22 14C24.6 15.4 25.8 17.6 25.8 19.6C23.6 19.6 22 18 22 15.8" fill="#e6c878"/>' +
      '<path d="M22 21.5C19.2 22.9 18 25.3 18 27.3C20.4 27.3 22 25.6 22 23.3M22 21.5C24.8 22.9 26 25.3 26 27.3C23.6 27.3 22 25.6 22 23.3" fill="#e6c878"/>' +
      '<path d="M22 29C19.6 30.2 18.4 32.2 18.4 34C20.6 34 22 32.6 22 30.6M22 29C24.4 30.2 25.6 32.2 25.6 34C23.4 34 22 32.6 22 30.6" fill="#e6c878"/>' +
      '<path d="M13 39.5C16 37.2 19 39.2 22 38.6C25 39.2 28 37.2 31 39.5" fill="none" stroke="#e6c878" stroke-width="1.5" stroke-linecap="round"/>',

    halim:
      '<path d="' + SHIELD + '" fill="#54401d" stroke="#7fd6c8" stroke-width="2"/>' +
      '<circle cx="22" cy="16.5" r="4.2" fill="#e0a84a"/>' +
      '<path d="M22 21.5C26.6 27.4 28.8 30.4 28.8 33.6C28.8 37.2 25.8 40 22 40C18.2 40 15.2 37.2 15.2 33.6C15.2 30.4 17.4 27.4 22 21.5Z" fill="#59c7bd"/>' +
      '<path d="M19.4 34.2C20.6 32.4 21.4 31.4 22 30.4C22.6 31.4 23.4 32.4 24.6 34.2C23.8 35.4 22.9 36 22 36C21.1 36 20.2 35.4 19.4 34.2Z" fill="#f3e7c4"/>',

    landmark:
      '<path d="' + SHIELD + '" fill="#2b2622" stroke="#c9b489" stroke-width="2"/>' +
      '<path d="M22 13L26.2 21.5L22 30L17.8 21.5Z" fill="none" stroke="#c9b489" stroke-width="1.8"/>' +
      '<circle cx="22" cy="21.5" r="2.2" fill="#c9b489"/>' +
      '<path d="M22 33.5V38.5" stroke="#c9b489" stroke-width="1.6"/>'
  };

  function crest(house, cls) {
    var c = CRESTS[house] || CRESTS.landmark;
    return '<svg class="crest' + (cls ? ' ' + cls : '') + '" viewBox="0 0 44 52" aria-hidden="true" focusable="false">' + c + '</svg>';
  }

  window.ASHURA_ICONS = { ui: ui, crest: crest, UI: UI, CRESTS: CRESTS };
})();
