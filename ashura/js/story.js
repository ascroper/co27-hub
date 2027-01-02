/* 《아슈라》 — 다섯 대륙의 세계관, 열여덟 장의 이야기, 결말, 그리고 화산 전술 */
(function () {
  'use strict';

  var RES_LABEL = { troops: '병력', obsidian: '흑요석', loyalty: '민심', intel: '첩보' };
  var HOUSE_SHORT = { karvas: '카르바스', valdron: '발드론', seraphine: '세라핀 상단', oren: '오렌', halim: '할림의 후예' };

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function addRes(s, fx, key, delta) {
    delta = Math.round(delta);
    if (!delta) return;
    if (key === 'loyalty') s.res.loyalty = clamp(s.res.loyalty + delta, 0, 100);
    else s.res[key] = Math.max(0, Math.round(s.res[key] + delta));
    fx.push({ label: RES_LABEL[key], delta: delta });
  }
  function addStance(s, fx, house, delta) {
    delta = Math.round(delta);
    if (!delta) return;
    s.houses[house] = clamp((s.houses[house] || 0) + delta, -100, 100);
    fx.push({ label: HOUSE_SHORT[house], delta: delta, note: '태도' });
  }
  function note(fx, label, text) { fx.push({ label: label, note: text }); }
  function flag(s, name) { s.flags[name] = true; }
  function has(s, name) { return !!s.flags[name]; }
  function ashArmed(s) { return s.tac.ashTurn === s.turn; }

  /* ───────────────────────── 가문 ───────────────────────── */
  var HOUSES = {
    harzen: {
      id: 'harzen', name: '하르젠 가', ruler: '아렌 하르젠', title: '잿빛 해안의 당주',
      region: '동부 화산', color: '#b4bcc8', seat: 'ashenkeep',
      desc: '흑사항의 검은 절벽 위에 선 작은 해안 가문. 병력 팔백 남짓, 창고의 흑요석은 여섯 덩이. 이웃들은 하르젠을 해안의 개라고 불렀다.'
    },
    karvas: {
      id: 'karvas', name: '카르바스 가', ruler: '드라간 카르바스', title: '화산의 공작',
      region: '동부 화산', color: '#c4412b', seat: 'karvas',
      desc: '동부 화산의 패권자. 적관성의 왕좌에서 화산의 불과 속령들의 흑요석 광산을 쥐고 있다. 그늘 아래 모든 가문이 숨을 죽인다.'
    },
    valdron: {
      id: 'valdron', name: '발드론 가', ruler: '발드론 장군', title: '설원의 철벽 장군',
      region: '북부 설원', color: '#9fc0dc', seat: 'ironwall',
      desc: '북부 설원의 군사 가문. 하얀 철벽 아래에서 겨울 함대를 기르고, 강한 자와만 손을 잡는다.'
    },
    seraphine: {
      id: 'seraphine', name: '세라핀 상단', ruler: '세라핀', title: '초승달의 여선장',
      region: '남동 군도', color: '#7fd0bd', seat: 'isle-moon',
      desc: '남동 군도 초승달 다섯 섬의 자유항 연합. 밀무역과 용병, 그리고 바다의 소문을 다룬다.'
    },
    oren: {
      id: 'oren', name: '오렌 가', ruler: '오렌 대공', title: '황금 곡창의 대공',
      region: '서부 곡창', color: '#e2c273', seat: 'goldkeep',
      desc: '서부 곡창의 상업 가문. 곡물과 은화, 그리고 남의 빚까지 장부에 적어 두는 자들.'
    },
    halim: {
      id: 'halim', name: '할림의 후예', ruler: '사신 야신', title: '사막의 사신',
      region: '남부 사막', color: '#7fd6c8', seat: 'oasis',
      desc: '남부 사막 오아시스 유목 연합. 두 태양 아래에서 물과 호박석, 노래를 나누며 산다.'
    }
  };

  var ENVOY_LINES = {
    karvas: {
      hostile: '흑사항의 이름은 내 장부에서 아직 지워지지 않았다. 공물을 늦추는 해안의 개는 화산의 재로 목을 축이게 될 것이다.',
      neutral: '제법이군. 그러나 왕좌는 내려다보는 것이지, 오르는 것이 아니다.',
      warm: '살아남고 싶은가. 그렇다면 내 그림자 안에 서라. 화산의 불은 내가 끄고 켠다.'
    },
    valdron: {
      hostile: '설원의 창은 약한 자의 문을 두드린다. 네 성벽이 얼마나 버티는지 보고 싶군.',
      neutral: '강한 자와 손잡는 것은 자연의 법칙이다. 네가 무엇을 증명하면 내 태도도 바뀌지.',
      warm: '약속을 지키는 자는 설원의 벗이다. 북해는 네 배를 막지 않겠다.'
    },
    seraphine: {
      hostile: '해협을 막아? 장사꾼의 마음을 닫으면, 바다가 먼저 자넬 버릴걸.',
      neutral: '초승달은 재바람을 타지. 자네가 값을 낼 수 있으면 우리 배는 언제든 뜨거든.',
      warm: '초승달과 잿빛 파도가 한 장부에 올랐어. 내 배들은 자네 편을 들지.'
    },
    oren: {
      hostile: '장부는 태우는 것이 아니라 읽는 법이오. 빚은 흙에 묻혀도 이자와 함께 돌아오는 법.',
      neutral: '곡물은 전쟁을 먹이고, 전쟁은 곡물의 값을 올리지요. 좋은 거래였습니다.',
      warm: '대공께서 말씀하셨습니다. 좋은 거래처는 오래 두고 봐야 한다고요. 밀은 언제든 보내겠습니다.'
    },
    halim: {
      hostile: '사막은 오래 기억한다. 당신이 물병을 등진 날도 기억하겠지.',
      neutral: '두 태양 아래 우리는 물을 나누고 노래를 나눈다. 당신이 어떤 이름을 남길지 지켜보고 있다.',
      warm: '할림의 후예는 목마른 자의 이름을 기억한다. 사막의 길이 당신에게 열려 있다.'
    }
  };

  /* ───────────────────────── 지도 핀 ───────────────────────── */
  var PINS = [
    { id: 'ashenkeep', name: '잿빛 성채', region: '동부 화산', owner: 'harzen', type: 'capital', x: 962, y: 317,
      desc: '흑사항의 검은 절벽 위에 선 하르젠 가의 성채. 낡은 성벽과 작은 지열 대장간, 그리고 여섯 덩이의 흑요석이 남아 있었다.' },
    { id: 'gorge', name: '용암 협곡', region: '동부 화산', owner: null, type: 'landmark', x: 1008, y: 284,
      desc: '두 화산 사이를 가로지르는 검은 유리빛 협곡. 양쪽 벽이 좁아 대군이 들어서면 다시 걸어 나오기 어렵다.' },
    { id: 'forge', name: '지열 대장간', region: '동부 화산', owner: 'harzen', type: 'forge', x: 1038, y: 222,
      desc: '화산의 옆구리에서 뽑아 올린 지열로 흑요석을 벼리는 대장간. 불길이 높을수록 검은 더 날카로워진다.' },
    { id: 'northgate', name: '북관', region: '동부 화산', owner: 'karvas', type: 'fort', x: 967, y: 195,
      desc: '북해를 내려다보는 카르바스의 국경 성채. 설원의 함대가 오면 가장 먼저 불이 붙는 곳이다.' },
    { id: 'karvas', name: '적관성', region: '동부 화산', owner: 'karvas', type: 'capital', x: 1047, y: 317,
      desc: '화산의 심장에 박힌 카르바스 공작의 요새. 녹아 굳은 암석 성벽 위로 삼갈래 불꽃 깃발이 흔들린다.' },
    { id: 'volcano', name: '화산의 심장', region: '동부 화산', owner: null, type: 'landmark', x: 1160, y: 150,
      desc: '다섯 대륙의 재가 시작되는 쌍둥이 화산. 밤이면 붉은 눈을 뜨고, 재바람을 몰고 온다.' },

    { id: 'isle-moon', name: '은빛 만', region: '남동 군도', owner: 'seraphine', type: 'capital', x: 938, y: 550,
      desc: '초승달 다섯 섬의 중심 항구. 세라핀 상단의 배들이 밀과 소문과 용병을 싣고 드나든다.' },
    { id: 'isle-song', name: '노래의 초승달', region: '남동 군도', owner: 'seraphine', type: 'port', x: 805, y: 480,
      desc: '뱃사공들이 항해의 안녕을 비는 사당이 있는 섬. 밤마다 낮은 노랫소리가 물 위에 번진다.' },
    { id: 'isle-smuggle', name: '밀항의 초승달', region: '남동 군도', owner: 'seraphine', type: 'port', x: 965, y: 467,
      desc: '초승달 섬 중 가장 조용한 섬. 창고의 문이 모두 바다 쪽으로 나 있다.' },
    { id: 'isle-storm', name: '폭풍의 초승달', region: '남동 군도', owner: 'seraphine', type: 'port', x: 995, y: 600,
      desc: '초승달 배들이 피난하는 항구. 폭풍이 오면 이곳에 돛이 가득 찬다.' },

    { id: 'ironwall', name: '철벽성', region: '북부 설원', owner: 'valdron', type: 'capital', x: 530, y: 195,
      desc: '설원 한가운데 선 하얀 철벽. 발드론 가의 군단이 이곳에서 겨울을 보낸다.' },
    { id: 'frostport', name: '겨울 항구', region: '북부 설원', owner: 'valdron', type: 'port', x: 745, y: 280,
      desc: '겨울 함대가 얼음이 풀리기를 기다리는 항구. 하얀 돛이 닻을 내리고 있다.' },
    { id: 'snowpost', name: '설원 초소', region: '북부 설원', owner: 'valdron', type: 'fort', x: 705, y: 110,
      desc: '동쪽 설원 너머를 살피는 작은 초소. 봉화 한 줄이 북해까지 이어진다.' },

    { id: 'goldkeep', name: '황금 곡창성', region: '서부 곡창', owner: 'oren', type: 'capital', x: 370, y: 365,
      desc: '오렌 대공의 성. 금고의 장부와 곡물 창고가 같은 벽 안에 있다.' },
    { id: 'wheat', name: '밀바다 장원', region: '서부 곡창', owner: 'oren', type: 'town', x: 265, y: 325,
      desc: '눈부신 밀밭이 끝없이 이어지는 장원. 다섯 대륙의 식탁은 이곳에서 시작된다.' },

    { id: 'oasis', name: '청옥 우물', region: '남부 사막', owner: 'halim', type: 'capital', x: 588, y: 668,
      desc: '모래 한가운데 솟은 청록빛 우물. 할림의 후예들이 물과 노래를 나누는 자리다.' },
    { id: 'sandgate', name: '모래 관문', region: '남부 사막', owner: 'halim', type: 'fort', x: 600, y: 595,
      desc: '사막의 동쪽 어귀를 지키는 성채. 낙타 상단과 사신들이 이 문을 지난다.' }
  ];

  /* ───────────────────────── 길과 뱃길 ───────────────────────── */
  var ROUTES = [
    { id: 'r1', kind: 'sea', token: 'ship', d: 'M958 334 Q 928 430 934 540', speed: 46, start: 0.1, label: '흑사항과 초승달을 잇는 뱃길' },
    { id: 'r5', kind: 'sea', token: 'ship', d: 'M622 592 Q 700 600 770 582 Q 850 565 922 554', speed: 40, start: 0.55, label: '사막과 군도를 잇는 뱃길' },
    { id: 'r4', kind: 'sea', token: 'ship', d: 'M922 545 Q 840 430 720 396 Q 600 380 500 396 Q 440 400 412 384', speed: 42, start: 0.3, label: '군도와 서부 곡창을 잇는 뱃길' },
    { id: 'r2', kind: 'sea', token: 'fleet', d: 'M948 538 Q 900 430 806 356 Q 762 306 748 290', speed: 44, start: 0.2, label: '겨울 함대의 남하 항로' },
    { id: 'r3', kind: 'sea', token: 'ship', d: 'M952 304 Q 860 286 752 292', speed: 38, start: 0.7, label: '북해 어귀의 뱃길' },
    { id: 'r6', kind: 'sea', token: 'ship', d: 'M430 250 Q 470 210 520 200', speed: 30, start: 0.4, label: '서부와 설원 사이의 좁은 물길' },

    { id: 'l1', kind: 'land', token: 'banner', d: 'M962 317 Q 986 296 1008 284 Q 1028 292 1047 317', speed: 22, start: 0.1, label: '잿빛 성채에서 적관성으로 가는 군로' },
    { id: 'l2', kind: 'land', token: 'banner', d: 'M1047 317 Q 1012 252 967 195', speed: 20, start: 0.5, label: '적관성에서 북관으로 가는 군로' },
    { id: 'l3', kind: 'land', token: null, d: 'M1047 317 Q 1050 268 1038 222', speed: 0, start: 0, label: '적관성과 대장간 사이의 길' },
    { id: 'l4', kind: 'land', token: 'banner', d: 'M530 195 Q 648 232 745 280', speed: 20, start: 0.3, label: '철벽성에서 겨울 항구로 가는 길' },
    { id: 'l5', kind: 'land', token: null, d: 'M530 195 Q 620 160 705 110', speed: 0, start: 0, label: '설원의 봉화길' },
    { id: 'l6', kind: 'land', token: null, d: 'M370 365 Q 312 345 265 325', speed: 0, start: 0, label: '곡창의 수레길' },
    { id: 'l7', kind: 'land', token: 'banner', d: 'M588 668 Q 600 630 600 595', speed: 16, start: 0.2, label: '청옥 우물에서 모래 관문으로 가는 길' }
  ];

  /* ───────────────────────── 악장 (여덟 곡) ───────────────────────── */
  var TRACKS = [
    { id: 'chant-ash', file: 'assets/audio/bgm-chant-ash.mp3', title: '재의 성가', caption: '화산 심장에 울리는 말 없는 기도', group: 'chant', groupName: '의식' },
    { id: 'chant-strait', file: 'assets/audio/bgm-chant-strait.mp3', title: '해협의 예언', caption: '차가운 바다 위에 떠오르는 홀소리', group: 'chant', groupName: '의식' },
    { id: 'council-1', file: 'assets/audio/bgm-council-1.mp3', title: '전쟁 회의실', caption: '촛불 아래 팽팽히 조여 오는 현', group: 'council', groupName: '모략' },
    { id: 'council-2', file: 'assets/audio/bgm-council-2.mp3', title: '밀서와 장부', caption: '비단 장막 뒤에서 계산하는 가락', group: 'council', groupName: '모략' },
    { id: 'battle-1', file: 'assets/audio/bgm-battle-1.mp3', title: '용암의 북', caption: '검은 능선을 달리는 전투 북소리', group: 'battle', groupName: '전투' },
    { id: 'battle-2', file: 'assets/audio/bgm-battle-2.mp3', title: '공성의 뿔나팔', caption: '성이 무너지기 직전의 거대한 함성', group: 'battle', groupName: '전투' },
    { id: 'chronicle-1', file: 'assets/audio/bgm-chronicle-1.mp3', title: '아슈라', caption: '재 위에 다시 피어나는 현의 노래', group: 'chronicle', groupName: '연대기' },
    { id: 'desert-omen', file: 'assets/audio/bgm-desert-omen.mp3', title: '두 태양의 약속', caption: '사막의 바람과 오래된 피리', group: 'desert', groupName: '사막' }
  ];

  var TIPS = [
    '화산어로 아슈라란, 불이 지나간 자리를 뜻한다.',
    '흑요석 검은 카르바스의 강철을 두 동강 낸다. 값은 비싸지만 목숨보다는 싸다.',
    '재바람이 부는 밤, 바다의 눈은 먼다. 뱃사공들은 그 밤을 기다린다.',
    '용암 협곡은 좁다. 좁은 길은 대군을 삼킨다.',
    '둑은 한 번 무너지면 다시 쌓이지 않는다. 아래 마을도 돌아오지 않는다.',
    '초승달 다섯 섬은 해적이라 불리는 상인들의 나라다.',
    '설원의 장군은 약한 자를 돕지 않는다. 강한 자와만 손을 잡는다.',
    '두 태양 아래 사막의 노래는 물이 마르는 날에도 멈추지 않는다.'
  ];

  /* ───────────────────────── 프롤로그 ───────────────────────── */
  var PROLOGUE = [
    {
      title: '불이 지나간 자리', focus: 'all', mood: 'chronicle',
      paras: [
        '옛 화산어로 아슈라란, 불이 지나간 자리를 뜻한다. 다섯 대륙이 저마다의 깃발을 세우고 서로의 국경을 재던 시절, 대륙 사이에는 늘 재가 내렸다. 설원의 눈 위에도, 곡창의 밀밭 위에도, 사막의 모래 위에도.',
        '동부 화산은 그 재의 출발점이었다. 화산의 심장에서 불을 다루는 가문이 일어나고, 그 불 아래 작은 가문들은 숨을 죽여 살았다. 그중 하나가 해안의 하르젠이었다.'
      ]
    },
    {
      title: '작은 가문', focus: 'ashenkeep', mood: 'chronicle',
      paras: [
        '흑사항의 물빛은 검다. 화산재가 섞인 바다는 늘 검었고, 잿빛 성채의 돌벽도 재를 머금어 검었다. 하르젠 가는 그 검은 해안의 작은 가문이다. 병력은 팔백 남짓, 창고의 흑요석은 여섯 덩이. 이웃 가문들은 하르젠을 해안의 개라고 불렀다.',
        '두 해 전 아버지가 돌아가셨다. 열아홉에 당주가 된 아렌 하르젠은 책과 지도를 가까이 두고, 사람의 마음과 지형의 결을 읽는 법을 배웠다. 검을 다루는 법보다 먼저.'
      ]
    },
    {
      title: '공물의 해', focus: 'karvas', mood: 'chronicle',
      paras: [
        '동부 화산의 패권은 카르바스 공작의 손에 있었다. 적관성의 왕좌에 앉은 드라간 카르바스는 화산의 불을 자기 것으로 만들고, 속령들의 흑요석 광산을 손에 쥐었다. 하르젠에게는 해마다 흑요석 셋을 공물로 바치라고 명했다.',
        '그 해 봄, 징수관은 배를 타고 흑사항에 닿았다. 손에 든 장부에는 올해부터 공물이 두 배라는 글이 적혀 있었다.'
      ]
    },
    {
      title: '지도를 펴며', focus: 'all', mood: 'chrome', paras: [
        '지도 위에는 다섯 대륙이 있다. 눈 덮인 북부 설원의 철벽 가문, 초승달 다섯 섬의 자유항 연합, 누런 곡창의 상업 가문, 모래 사막의 유목 연합, 그리고 불타는 동부 화산.',
        '성채와 항구를 눌러 세력을 살피고, 장마다 어떤 선택을 내릴지 정한다. 장을 넘길 때마다 계절과 재바람이 바뀐다. 재바람이 부는 장에는 화산의 지형을 무기로 다루는 전술을 펼칠 수 있다.',
        '열여덟 장 끝에, 당신의 이름은 어느 결말에 적히게 될까.'
      ]
    }
  ];

  /* ───────────────────────── 열여덟 장 ───────────────────────── */
  var TURNS = [
    /* ══════════ 제1막 · 재의 해안 ══════════ */
    {
      act: 1, actName: '제1막 · 재의 해안', num: 1, chapter: '제1장', title: '공물의 배',
      pin: 'ashenkeep', weather: 'clear', mood: 'council', route: 'l1', portrait: null, speaker: null, sfx: 'seal',
      paras: [
        '흑사항의 물빛이 검었다. 화산재가 섞인 바다는 늘 그랬고, 오늘은 그 위에 적관성의 배가 한 척 떠 있었다. 카르바스의 징수관이 붉은 돛을 접고 부두에 내렸다. 손에는 공물 장부가 들려 있었다.',
        '아버지가 남긴 장부에는 해마다 같은 숫자가 적혀 있었다. 흑요석 셋. 그러나 올해 징수관이 내민 종이는 달랐다. 북부 설원과의 전운이 짙어졌다며 속령들의 공물을 두 배로 올린다는 공고였다. 흑요석 여섯. 성채의 창고에 남은 것은 고작 여섯 덩이였다.'
      ],
      choices: [
        {
          id: 't1a', label: '장부대로 여섯 덩이를 바친다', hint: '흑요석 −4 · 민심 −3 · 카르바스 +8', sfx: 'seal',
          act: function (s) {
            var fx = [];
            addRes(s, fx, 'obsidian', -4); addRes(s, fx, 'loyalty', -3); addStance(s, fx, 'karvas', 8);
            return {
              text: '징수관은 검은 돌을 배에 싣고 돌아갔다. 항구의 사람들은 잠자코 그 배를 지켜보았다. 오늘의 굴복이 오늘의 평화를 샀지만, 그 값이 내일 얼마가 될지는 아무도 몰랐다.',
              fx: fx, chron: '카르바스가 두 배로 올린 공물을 그대로 바쳤다.'
            };
          }
        },
        {
          id: 't1b', label: '징수관의 장부를 돈으로 산다', hint: '흑요석 −2 · 첩보 −1 · 민심 +4', sfx: 'page',
          req: function (s) {
            if (s.res.obsidian < 2) return { ok: false, why: '흑요석이 모자란다' };
            return s.res.intel >= 1 ? { ok: true } : { ok: false, why: '첩보가 모자란다' };
          },
          act: function (s) {
            var fx = [];
            addRes(s, fx, 'obsidian', -2); addRes(s, fx, 'intel', -1); addStance(s, fx, 'karvas', -6); addRes(s, fx, 'loyalty', 4);
            return {
              text: '흑요석 두 덩이와 은밀한 사정이 징수관의 입을 막았다. 그는 장부에 수납 완료라 적고 배를 돌렸다. 흑사항의 사람들은 반만 내고도 무사한 항구를 보며 처음으로 고개를 들었다.',
              fx: fx, chron: '징수관을 매수해 공물 장부를 반으로 줄였다.'
            };
          }
        },
        {
          id: 't1c', label: '성문을 걸어 잠그고 거절한다', hint: '카르바스 −15 · 민심 +8 · 병력 −50', sfx: 'clash',
          act: function (s) {
            var fx = [];
            flag(s, 'defiant'); addStance(s, fx, 'karvas', -15); addRes(s, fx, 'loyalty', 8); addRes(s, fx, 'troops', -50);
            return {
              text: '징수관의 호위대가 부두에서 소란을 피웠다가 쫓겨났다. 흑사항의 종이 밤새 울렸고, 젊은이들이 자원해 창을 잡았다. 카르바스의 응답은 반드시 올 것이다.',
              fx: fx, chron: '공물을 거절하고 흑사항의 문을 걸어 잠갔다.'
            };
          }
        }
      ]
    },
    {
      act: 1, actName: '제1막 · 재의 해안', num: 2, chapter: '제2장', title: '재바람이 부는 밤',
      pin: 'ashenkeep', weather: 'ashwind', mood: 'chant', route: 'r1', portrait: null, speaker: null, sfx: 'ember',
      paras: [
        '해 질 녘부터 화산의 숨결이 바뀌었다. 재를 머금은 바람이 북서쪽으로 불어닥쳐, 적관성의 봉화가 연기 속에 흐릿하게 번졌다. 바다에서는 돛도 제대로 보이지 않을 것이다.',
        '그런 밤, 초승달을 단 작은 밀선 한 척이 재 같은 안개를 뚫고 흑사항에 닿았다. 뱃사공은 아무 말 없이 물고기 장수로 변장한 전갈을 내밀었다. 「초승달은 재바람을 탄다. 오늘 밤이면 바다의 눈이 먼다.」'
      ],
      choices: [
        {
          id: 't2a', label: '밀선의 뱃사공과 접선한다', hint: function (s) { return '첩보 −1 · 세라핀 +' + (ashArmed(s) ? 17 : 12) + ' · 흑요석 +1'; },
          req: function (s) { return s.res.intel >= 1 ? { ok: true } : { ok: false, why: '첩보가 모자란다' }; },
          act: function (s) {
            var fx = []; var ash = ashArmed(s);
            addRes(s, fx, 'intel', -1); addStance(s, fx, 'seraphine', ash ? 17 : 12); addRes(s, fx, 'obsidian', 1);
            flag(s, 'smuggle');
            if (ash) { addRes(s, fx, 'intel', 1); note(fx, '재바람', '밀선이 흔적을 감췄다'); }
            return {
              text: '창고 뒤편에서 은밀한 거래가 오갔다. 세라핀의 사람들은 화산 광석과 서부의 곡식을 바꿔 싣는다.' + (ash ? ' 재바람을 탄 밀선은 봉화의 눈을 피해 흔적도 없이 빠져나갔다. 그들은 뱃길의 지도 한 귀퉁이를 우리에게 남기고 갔다.' : ' 그들은 재바람이 부는 밤마다 흑사항을 찾아올 것이다.'),
              fx: fx, chron: '재바람이 부는 밤, 세라핀 상단의 밀선과 접선했다.'
            };
          }
        },
        {
          id: 't2b', label: '봉화를 올려 해안 초소를 견제한다', hint: '병력 −50 · 카르바스 −5 · 민심 +3',
          act: function (s) {
            var fx = [];
            addRes(s, fx, 'troops', -50); addStance(s, fx, 'karvas', -5); addRes(s, fx, 'loyalty', 3); flag(s, 'beacon');
            return {
              text: '잿빛 성채의 봉화가 밤하늘에 붉게 번졌다. 카르바스의 해안 초소는 밤새 창을 들고 서 있었지만, 재 속에서 우리의 배가 움직이는 것까지는 보지 못했다.',
              fx: fx, chron: '봉화를 올려 카르바스의 해안 초소를 밤새 묶어 두었다.'
            };
          }
        },
        {
          id: 't2c', label: '성채를 닫고 때를 기다린다', hint: '민심 +2 · 첩보 +1',
          act: function (s) {
            var fx = [];
            addRes(s, fx, 'loyalty', 2); addRes(s, fx, 'intel', 1); flag(s, 'patient');
            return {
              text: '우리는 문을 걸고 종탑에 올라 바람이 지나가기를 기다렸다. 재는 밤새 흑사항의 지붕을 덮었다. 지붕 위에 쌓인 재의 두께를 보며, 나는 적의 봉화가 얼마나 오래 켜져 있었는지 헤아렸다.',
              fx: fx, chron: '재바람이 지나가는 밤을 조용히 기다리며 적의 봉화를 헤아렸다.'
            };
          }
        }
      ]
    },
    {
      act: 1, actName: '제1막 · 재의 해안', num: 3, chapter: '제3장', title: '잿빛 성채의 장부',
      pin: 'forge', weather: 'clear', mood: 'council', route: null, portrait: null, speaker: null, sfx: 'page',
      paras: [
        '아버지가 남긴 장부는 낡았지만 정확했다. 흑사항 아래 산맥에서 캐는 흑요석은 단단하고 날카로워, 검으로 벼리면 카르바스의 강철을 두 동강 낸다. 문제는 불이었다. 좋은 검을 벼리려면 지열을 다룰 대장간이 필요했다.',
        '성벽은 낡았고, 곡식 창고는 비어 가고 있었다. 흑요석은 고작 여섯 덩이. 무엇에 먼저 쓸 것인가.'
      ],
      choices: [
        {
          id: 't3a', label: '지열 대장간에 불을 붙인다', hint: '흑요석 −2 · 대장간 +1 · 민심 +2', sfx: 'clash',
          req: function (s) {
            if (s.tac.forge >= 2) return { ok: false, why: '대장간은 이미 최고로 달아오랐다' };
            return s.res.obsidian >= 2 ? { ok: true } : { ok: false, why: '흑요석이 모자란다' };
          },
          act: function (s) {
            var fx = [];
            addRes(s, fx, 'obsidian', -2); s.tac.forge += 1; note(fx, '대장간', '+' + s.tac.forge); addRes(s, fx, 'loyalty', 2); flag(s, 'forgeLit');
            return {
              text: '화산의 옆구리에서 뽑아 올린 지열이 붉은 숨을 내뱉었다. 첫 흑요석 검이 물을 만나자 푸른 연기가 피어올랐다. 대장장이들은 그 검을 잿빛 이빨이라 불렀다.',
              fx: fx, chron: '지열 대장간에 불을 붙여 흑요석 검을 벼리기 시작했다.'
            };
          }
        },
        {
          id: 't3b', label: '흑요석 성벽을 높인다', hint: '흑요석 −2 · 성벽 +1 · 민심 +3',
          req: function (s) {
            if (s.tac.wall >= 2) return { ok: false, why: '성벽은 이미 충분히 높다' };
            return s.res.obsidian >= 2 ? { ok: true } : { ok: false, why: '흑요석이 모자란다' };
          },
          act: function (s) {
            var fx = [];
            addRes(s, fx, 'obsidian', -2); s.tac.wall += 1; note(fx, '성벽', '+' + s.tac.wall); addRes(s, fx, 'loyalty', 3); flag(s, 'wallRaised');
            return {
              text: '흑요석을 깎아 성채의 모서리에 얹었다. 검은 유리벽은 횃불을 받아 푸르게 번쩍였다. 흑사항의 아이들이 성벽 아래에서 손을 흔들며 소리쳤다. 이 성은 쉽게 무너지지 않을 것이다.',
              fx: fx, chron: '흑요석을 깎아 잿빛 성채의 성벽을 높였다.'
            };
          }
        },
        {
          id: 't3c', label: '곡식 창고를 열어 백성을 먹인다', hint: '민심 +8 · 병력 +30',
          act: function (s) {
            var fx = [];
            addRes(s, fx, 'loyalty', 8); addRes(s, fx, 'troops', 30); flag(s, 'granary');
            return {
              text: '창고의 문이 열리고 묵은 곡식 냄새가 항구에 퍼졌다. 굶주린 집집마다 밥그릇이 채워졌고, 장정들은 스스로 창을 들고 성채 마당에 모여들었다. 백성은 배가 부른 당주를 잊지 않는다.',
              fx: fx, chron: '곡식 창고를 열어 백성을 먹이고 젊은이들을 모았다.'
            };
          }
        }
      ]
    },
    {
      act: 1, actName: '제1막 · 재의 해안', num: 4, chapter: '제4장', title: '협곡의 그림자',
      pin: 'gorge', weather: 'ashwind', mood: 'battle', route: 'l1', portrait: null, speaker: null, sfx: 'horn',
      paras: [
        '공물을 등진 소문은 적관성까지 닿았다. 열흘 뒤, 카르바스의 선봉대가 서쪽으로 진군했다. 기수는 이천. 우리의 병력은 그 절반에도 미치지 못했다.',
        '길은 하나뿐이다. 두 화산 사이를 가로지르는 검은 유리빛 협곡, 용암 협곡. 양쪽 벽은 사람 둘이 겨우 지나갈 만큼 좁고, 바닥에는 식어 굳은 검은 돌이 끝없이 깔려 있다. 재바람이 협곡을 덮고 있었다.'
      ],
      choices: [
        {
          id: 't4a', label: '협곡으로 유인해 매복한다', hint: function (s) { return s.tac.ambush ? '협곡의 복병이 기다린다' : '복병 없이 정면으로 부딪힌다'; }, sfx: 'clash',
          act: function (s) {
            var fx = []; var loss = 195; var notes = []; var hadAmbush = !!s.tac.ambush;
            if (hadAmbush) { s.tac.ambush = false; loss -= 150; notes.push('협곡의 복병'); }
            if (ashArmed(s)) { loss -= 40; notes.push('재바람'); }
            if (s.tac.wall >= 1) loss -= 20 * s.tac.wall;
            if (has(s, 'obsidianArms')) { loss -= 30; notes.push('흑요석 검'); }
            if (has(s, 'forgeLit')) loss -= 10;
            loss = Math.max(30, Math.round(loss));
            addRes(s, fx, 'troops', -loss); addStance(s, fx, 'karvas', -10); addRes(s, fx, 'intel', 1);
            var big = loss <= 120;
            addRes(s, fx, 'loyalty', big ? 12 : 4);
            if (loss <= 180) flag(s, 'gorgeWin');
            if (notes.length) note(fx, '활용', notes.join(' · '));
            var txt;
            if (hadAmbush && big) {
              txt = '적의 기병대가 협곡에 들어서는 순간 위쪽 흑요석 절벽에서 바위가 쏟아졌다. 기수 이천은 돌아올 수 없는 길을 걸었다. 재바람이 남은 연기를 삼켰고, 협곡의 바닥에는 카르바스의 깃발만 남았다. 우리는 이백도 되지 않는 피로 이천을 꺾었다.';
            } else if (big) {
              txt = '우리는 협곡의 좁은 목을 막아 섰다. 적의 기병은 활을 펼칠 틈도 없이 무너졌고, 화산의 재가 남은 병사들의 눈을 덮었다. 이천의 깃발이 협곡 바닥에 떨어졌다.';
            } else {
              txt = '매복이 없었다. 우리는 좁은 협곡 입구에서 정면으로 부딪혔고, 많은 병력이 검은 돌 위에서 잠들었다. 카르바스의 선봉대는 물러났지만, 이 승리는 뼈가 부러지는 소리를 냈다.';
            }
            return { text: txt, fx: fx, chron: big ? '용암 협곡에서 카르바스의 선봉대 이천을 무너뜨렸다.' : '협곡 입구에서 간신히 선봉대를 물리쳤다.' };
          }
        },
        {
          id: 't4b', label: '흑요석 성벽에 기대어 농성한다', hint: function (s) { return '성벽 ' + s.tac.wall + ' · 대장간 ' + s.tac.forge; }, sfx: 'clash',
          act: function (s) {
            var fx = []; var loss = 200 - 55 * s.tac.wall - (ashArmed(s) ? 20 : 0) - (has(s, 'obsidianArms') ? 20 : 0) - s.tac.forge * 12;
            loss = Math.max(40, Math.round(loss));
            addRes(s, fx, 'troops', -loss); addRes(s, fx, 'loyalty', s.tac.wall >= 1 ? 6 : 2); addStance(s, fx, 'karvas', -8);
            if (loss <= 140) flag(s, 'gorgeWin');
            note(fx, '성벽', s.tac.wall >= 1 ? '검은 유리벽이 버텼다' : '낡은 성벽이 흔들렸다');
            var txt = s.tac.wall >= 1
              ? '적의 사다리가 흑요석 벽에 닿는 순간 날이 부러졌다. 성벽 위의 창과 돌이 검은 유리벽을 등지고 쏟아졌다. 카르바스의 선봉대는 성문 앞에서 허리를 꺾고 물러갔다. 성채 안의 불빛은 꺼지지 않았다.'
              : '낡은 성벽의 흙벽이 몇 군데 무너졌다. 우리는 돌과 기름으로 간신히 성문을 지켰다. 적이 물러난 뒤 성벽 위에는 붉은 자국이 하루 종일 남아 있었다.';
            return { text: txt, fx: fx, chron: loss <= 140 ? '흑요석 성벽에 기대어 선봉대를 막아 냈다.' : '낡은 성벽에 기대어 피로 선봉대를 물렸다.' };
          }
        },
        {
          id: 't4c', label: '선봉장을 돈으로 매수한다', hint: '흑요석 −2 · 첩보 −1 · 병력 −20', sfx: 'page',
          req: function (s) {
            if (s.res.obsidian < 2) return { ok: false, why: '흑요석이 모자란다' };
            return s.res.intel >= 1 ? { ok: true } : { ok: false, why: '첩보가 모자란다' };
          },
          act: function (s) {
            var fx = [];
            addRes(s, fx, 'obsidian', -2); addRes(s, fx, 'intel', -1); addStance(s, fx, 'karvas', -5); addRes(s, fx, 'loyalty', -2); addRes(s, fx, 'troops', -20);
            flag(s, 'bribedCaptain');
            return {
              text: '흑요석 두 덩이와 밀서 한 장이 선봉장의 검을 칼집에 묶어 두었다. 그는 보급이 늦어졌다며 군을 돌렸다. 카르바스는 아직 그가 배신자라는 것을 모른다. 하지만 흑사항의 사람들은 수군이 수군을 팔았다는 소문에 고개를 돌렸다.',
              fx: fx, chron: '흑요석으로 카르바스의 선봉장을 매수해 군을 돌려세웠다.'
            };
          }
        }
      ]
    },
    {
      act: 1, actName: '제1막 · 재의 해안', num: 5, chapter: '제5장', title: '초승달의 값',
      pin: 'isle-moon', weather: 'clear', mood: 'council', route: 'r1', portrait: 'seraphine', speaker: { name: '세라핀', title: '세라핀 상단의 여선장' }, sfx: 'page',
      paras: [
        '며칠 뒤, 초승달 무늬의 대형 범선 한 척이 흑사항 앞바다에 닻을 내렸다. 내린 여자는 세라핀 상단의 두목, 여선장 세라핀. 갈색 삼각모에 초승달 브로치, 초록 리본으로 땋은 머리. 그녀는 경비병의 창을 손끝으로 밀어내며 말했다.',
        '「카르바스의 세금은 바다 냄새도 모른다더군. 우리 초승달 다섯 섬도 이제 그 늙은이의 공물 장부에 진저리가 났어. 하르젠의 젊은 당주, 자네가 무슨 값까지 낼 수 있는지 보고 싶어서 왔네.」'
      ],
      choices: [
        {
          id: 't5a', label: '용병 계약을 맺는다', hint: function (s) { return '흑요석 −2 · 세라핀 +' + (has(s, 'smuggle') ? 25 : 20); }, sfx: 'seal',
          req: function (s) { return s.res.obsidian >= 2 ? { ok: true } : { ok: false, why: '흑요석이 모자란다' }; },
          act: function (s) {
            var fx = [];
            addRes(s, fx, 'obsidian', -2); addStance(s, fx, 'seraphine', has(s, 'smuggle') ? 25 : 20); addRes(s, fx, 'loyalty', -1); flag(s, 'seraphineMerc');
            return {
              text: '흑요석 두 덩이와 밀무역 통로 하나. 세라핀은 계약서 대신 술잔을 부딪쳤다. 「재바람이 불면 우리 배들이 자네 해안을 지켜 주지.」 초승달 깃발이 붉은 해협에 뜰 것이다.' + (has(s, 'smuggle') ? ' 그녀는 지난 밤의 밀선 이야기를 꺼내며 웃었다. 이미 한 번 손을 맞춰 본 사이다.' : ''),
              fx: fx, chron: '세라핀 상단과 용병 계약을 맺어 초승달 배들을 얻었다.'
            };
          }
        },
        {
          id: 't5b', label: '초승달과 혼인 동맹을 맺는다', hint: function (s) { return '세라핀 +' + (has(s, 'smuggle') ? 22 : 16) + ' · 민심 +2'; }, sfx: 'seal',
          act: function (s) {
            var fx = [];
            addStance(s, fx, 'seraphine', has(s, 'smuggle') ? 22 : 16); addRes(s, fx, 'loyalty', 2); flag(s, 'seraphineBond');
            return {
              text: '세라핀은 잠깐 웃었다. 「혼인이라. 자네 집안이 아직도 그런 낭만을 남겨 뒀군.」 그러나 그녀는 거절하지 않았다. 초승달과 잿빛 파도가 한 장부에 이름을 올렸다. 흑사항의 혼례 종이 울리는 날, 적관성의 촛불이 흔들렸다.',
              fx: fx, chron: '세라핀과 혼인 동맹을 맺어 초승달과 잿빛 파도를 묶었다.'
            };
          }
        },
        {
          id: 't5c', label: '해협을 봉쇄해 밀무역을 끊는다', hint: '세라핀 −20 · 흑요석 +2 · 민심 +2', sfx: 'clash',
          act: function (s) {
            var fx = [];
            addStance(s, fx, 'seraphine', -20); addRes(s, fx, 'obsidian', 2); addRes(s, fx, 'loyalty', 2); flag(s, 'blockade');
            return {
              text: '흑사항의 작은 배들이 해협 어귀를 막아섰다. 밀선 몇 척이 짐을 버리고 도망쳤고, 건져 올린 흑요석은 창고에 쌓였다. 세라핀은 배 위에서 팔짱을 낀 채 흑사항을 오래 바라보다가 돛을 올렸다. 그녀의 웃음은 이미 적의 것이었다.',
              fx: fx, chron: '해협을 봉쇄해 밀무역을 끊고 세라핀을 적으로 돌렸다.'
            };
          }
        },
        {
          id: 't5d', label: '정중히 돌려보낸다', hint: '세라핀 −3 · 첩보 +1',
          act: function (s) {
            var fx = [];
            addStance(s, fx, 'seraphine', -3); addRes(s, fx, 'intel', 1);
            return {
              text: '우리는 정중하게 그녀를 돌려보냈다. 그녀의 배가 떠나는 것을 종탑에서 지켜보며, 나는 초승달 돛의 크기와 배의 수를 눈에 담았다. 바다는 아직 누구의 편도 아니었다.',
              fx: fx, chron: '세라핀을 정중히 돌려보내며 초승달 배들의 규모를 살폈다.'
            };
          }
        }
      ]
    },
    {
      act: 1, actName: '제1막 · 재의 해안', num: 6, chapter: '제6장', title: '적관성의 사자',
      pin: 'karvas', weather: 'clear', mood: 'council', route: 'l1', portrait: 'karvas', speaker: { name: '드라간 카르바스', title: '화산의 공작' }, sfx: 'seal',
      paras: [
        '적관성의 사자가 흑사항에 들어왔다. 검은 갑옷을 입은 세 명의 기사가 나팔도 불지 않고 성채 마당에 섰다. 사자가 펼친 두루마리에는 공작의 인장이 붉게 찍혀 있었다.',
        '「카르바스 공작 드라간의 이름으로 명한다. 하르젠의 당주는 흑요석 광산을 넘기고 스스로 사슬을 메라. 순종하면 해안의 작은 성채 하나는 그대로 두겠다. 거절하면 흑사항의 이름은 재와 함께 사라진다.」',
        '한편 같은 날 밤, 북쪽 설원에서 날아온 작은 새의 다리에 가느다란 밀서가 묶여 있었다. 발드론 장군의 이름이 적혀 있었다.'
      ],
      choices: [
        {
          id: 't6a', label: '사슬을 받아들인다', hint: '카르바스 +18 · 민심 −12', sfx: 'seal',
          act: function (s) {
            var fx = [];
            addStance(s, fx, 'karvas', 18); addRes(s, fx, 'loyalty', -12); flag(s, 'vassal');
            return {
              text: '사자는 만족스럽게 웃으며 성채를 떠났다. 우리는 사슬을 멌지만 목은 아직 붙어 있다. 흑사항의 사람들은 성문 앞에서 고개를 숙인 당주를 말없이 지켜보았다. 굴욕은 밤의 재처럼 서서히 쌓일 것이다.',
              fx: fx, chron: '카르바스의 사슬을 받아들여 당분간의 목숨을 샀다.'
            };
          }
        },
        {
          id: 't6b', label: '사자의 목을 베어 성문에 건다', hint: '카르바스 −25 · 민심 +10 · 병력 −40', sfx: 'clash',
          act: function (s) {
            var fx = [];
            addStance(s, fx, 'karvas', -25); addRes(s, fx, 'loyalty', 10); addRes(s, fx, 'troops', -40); flag(s, 'defiance');
            return {
              text: '검은 갑옷 세 벌이 마당에서 쓰러졌다. 사자의 목과 공작의 인장 두루마리가 성문 위에 걸렸다. 흑사항 사람들은 처음으로 숨을 크게 쉬었다. 적관성에서는 분노가 끓기 시작했다. 이제 돌아갈 길은 없다.',
              fx: fx, chron: '카르바스의 사자를 성문에 걸어 전면전을 선포했다.'
            };
          }
        },
        {
          id: 't6c', label: '사자를 돌려보내고 발드론의 밀서에 답한다', hint: '발드론 +15 · 카르바스 −8 · 첩보 +1', sfx: 'page',
          act: function (s) {
            var fx = [];
            addStance(s, fx, 'valdron', 15); addStance(s, fx, 'karvas', -8); addRes(s, fx, 'intel', 1); flag(s, 'valdronLetter');
            return {
              text: '우리는 사자의 검을 빼앗지도, 목을 베지도 않고 돌려보냈다. 그리고 그날 밤, 북녘의 밀서에 답을 썼다. 「설원의 함대가 북해를 지나면, 흑사항은 그 길을 막지 않겠다.」 작은 새가 눈을 맞으며 북으로 날아갔다.',
              fx: fx, chron: '적관성의 사자를 돌려보내고 발드론의 밀서에 답했다.'
            };
          }
        }
      ]
    },

    /* ══════════ 제2막 · 다섯 깃발 ══════════ */
    {
      act: 2, actName: '제2막 · 다섯 깃발', num: 7, chapter: '제7장', title: '두 계절 뒤 · 누런 배들',
      pin: 'goldkeep', weather: 'clear', mood: 'council', route: 'r4', portrait: 'oren', speaker: { name: '오렌 대공의 사절', title: '황금 곡창의 상단' }, sfx: 'page',
      paras: [
        '두 계절이 지났다. 흑사항의 불은 꺼지지 않았고, 카르바스의 군기는 그동안에도 조금씩 남쪽을 향해 조여 왔다. 그러던 봄, 서부 곡창의 누런 돛을 단 상단 배들이 해협을 건너왔다.',
        '오렌 대공의 사절은 황금빛 비단을 두르고 장부 한 권과 저울 한 자루를 들고 왔다. 「대공께서 말씀하셨습니다. 전쟁은 곡물을 먹고 자란다고. 화산의 젊은 당주께 좋은 밀을, 좋은 값에 드리겠습니다. 첩자도 한 줄로 묶어 팝니다.」'
      ],
      choices: [
        {
          id: 't7a', label: '곡물을 빚으로 들여온다', hint: '흑요석 −1 · 병력 +80 · 오렌 +15', sfx: 'page',
          req: function (s) { return s.res.obsidian >= 1 ? { ok: true } : { ok: false, why: '흑요석이 모자란다' }; },
          act: function (s) {
            var fx = [];
            addRes(s, fx, 'obsidian', -1); addRes(s, fx, 'troops', 80); addStance(s, fx, 'oren', 15); flag(s, 'orenDebt');
            return {
              text: '누런 배에서 쏟아진 밀가루 냄새에 항구가 들떴다. 굶주린 자들이 창을 들고 성채로 모여들었다. 대공의 장부에 우리 이름 옆으로 빚이 한 줄 더해졌다. 값은 나중에 치르기로 했다.',
              fx: fx, chron: '오렌 대공에게서 곡물을 빚으로 들여와 굶주린 자들을 모았다.'
            };
          }
        },
        {
          id: 't7b', label: '오렌의 첩자를 고용한다', hint: '흑요석 −1 · 첩보 +3 · 오렌 +8', sfx: 'page',
          req: function (s) { return s.res.obsidian >= 1 ? { ok: true } : { ok: false, why: '흑요석이 모자란다' }; },
          act: function (s) {
            var fx = [];
            addRes(s, fx, 'obsidian', -1); addRes(s, fx, 'intel', 3); addStance(s, fx, 'oren', 8); flag(s, 'orenSpies');
            return {
              text: '사절은 장부 뒤편에 이름 없는 자들의 명단을 붙여 놓았다. 곡창의 쥐들, 등대지기의 아들들, 적관성의 부엌에서 일하는 소녀들. 그들은 은화 세 닢에 소문을 팔고, 오렌 대공은 그 소문을 우리에게 넘겼다.',
              fx: fx, chron: '오렌 대공의 첩자 명단을 사들여 다섯 대륙의 소문을 손에 넣었다.'
            };
          }
        },
        {
          id: 't7c', label: '곡창의 밀밭에 불을 지르게 한다', hint: '첩보 −1 · 오렌 −25 · 카르바스 −15 · 민심 −4', sfx: 'ember',
          req: function (s) { return s.res.intel >= 1 ? { ok: true } : { ok: false, why: '첩보가 모자란다' }; },
          act: function (s) {
            var fx = [];
            addRes(s, fx, 'intel', -1); addStance(s, fx, 'oren', -25); addStance(s, fx, 'karvas', -15); addRes(s, fx, 'loyalty', -4); flag(s, 'grainFire');
            return {
              text: '서부 곡창의 국경 너머에서 불길이 하늘을 삼켰다. 카르바스의 군량선들이 타 들어갔다. 그러나 굶는 것은 병사만이 아니었다. 곡창의 농부들과 우리 항구의 뒷골목에서도 오렌의 이름을 저주하는 소리가 흘러나왔다.',
              fx: fx, chron: '오렌의 밀밭을 태워 카르바스의 군량을 끊었다.'
            };
          }
        },
        {
          id: 't7d', label: '결혼 동맹을 논하는 사절을 보낸다', hint: '오렌 +10 · 민심 +2', sfx: 'seal',
          act: function (s) {
            var fx = [];
            addStance(s, fx, 'oren', 10); addRes(s, fx, 'loyalty', 2); flag(s, 'orenMatch');
            return {
              text: '흑사항의 사절은 은그릇 한 벌과 하르젠의 가문 문장을 들고 서쪽으로 향했다. 오렌 대공은 혼담을 마다하지 않으며 웃었다. 곡물과 혼인. 장사꾼들의 머릿속에 우리 가문의 이름이 하나의 값으로 자리 잡았다.',
              fx: fx, chron: '오렌 대공에게 혼담을 띄워 서부와의 인연을 만들었다.'
            };
          }
        }
      ]
    },
    {
      act: 2, actName: '제2막 · 다섯 깃발', num: 8, chapter: '제8장', title: '겨울 함대',
      pin: 'frostport', weather: 'ashwind', mood: 'chant', route: 'r2', portrait: 'valdron', speaker: { name: '발드론 장군', title: '설원의 철벽 장군' }, sfx: 'horn',
      paras: [
        '북해의 얼음이 풀리자 발드론의 겨울 함대가 내려왔다. 하얀 돛에 서리 창 문장. 설원의 철벽 장군은 카르바스와 우리 중 누구를 칠지 아직 정하지 않은 듯, 함대를 북해 어귀에 멈춰 세우고 사자를 보내왔다.',
        '「설원의 장군 발드론은 강한 자와 손잡는다. 한 번의 조약으로 바다를 반씩 나누자. 다만 조약은 재바람이 부는 동안에만 유효하다.」 재바람이 다시 해협을 덮치고 있었다.'
      ],
      choices: [
        {
          id: 't8a', label: '발드론과 비밀 조약을 맺는다', hint: function (s) { return '발드론 +' + (has(s, 'valdronLetter') ? 23 : 18) + ' · 카르바스 −10'; }, sfx: 'seal',
          act: function (s) {
            var fx = []; var bonus = has(s, 'valdronLetter') ? 5 : 0;
            addStance(s, fx, 'valdron', 18 + bonus); addStance(s, fx, 'karvas', -10); addRes(s, fx, 'loyalty', -2); flag(s, 'valdronPact');
            return {
              text: '우리는 북해 어귀의 작은 섬에서 발드론의 사절과 검을 맞대고 맹세했다. 바다는 반으로 나뉘었다. 설원의 하얀 돛들이 적관성 쪽 항구로 방향을 틀었다.' + (bonus ? ' 지난번 밀서의 답장을 기억한 장군은 먼저 잔을 비웠다.' : '') + ' 흑사항의 사람들은 설원의 군단과 손잡았다는 소문에 수군거렸지만, 그날 밤 항구는 조용히 잠들었다.',
              fx: fx, chron: '발드론 장군과 북해를 반씩 나누는 비밀 조약을 맺었다.'
            };
          }
        },
        {
          id: 't8b', label: '재바람을 타 겨울 함대의 길을 잃게 한다', hint: function (s) { return ashArmed(s) ? '재바람이 분다 — 피해 적음' : '재바람을 타지 못했다 — 피해 큼'; }, sfx: 'ember',
          act: function (s) {
            var fx = []; var ash = ashArmed(s); var loss = ash ? 20 : 90;
            addStance(s, fx, 'valdron', ash ? -8 : -10); addRes(s, fx, 'troops', -loss); addRes(s, fx, 'loyalty', ash ? 6 : 4); flag(s, 'ashStrait');
            return {
              text: ash
                ? '흑사항의 뱃사공들이 재바람에 불을 피워 짙은 연기를 띄웠다. 하얀 돛들은 방향을 잃고 검은 물속으로 흩어졌다. 함대는 겨우 목숨만 붙여 북으로 물러났다. 발드론은 이 바다의 재가 누구의 편인지 알게 되었다.'
                : '우리는 재바람이 지나가기만 기다리다 함대의 포격을 맞았다. 방벽은 버텼지만 많은 배가 불탔다. 발드론은 북해 어귀에 닻을 내리고 다시 때를 기다리기 시작했다.',
              fx: fx, chron: ash ? '재바람을 타 겨울 함대를 흩어 놓았다.' : '재바람을 타지 못한 채 겨울 함대의 포격을 받아 냈다.'
            };
          }
        },
        {
          id: 't8c', label: '함대에 흑요석을 싣고 남쪽으로 돌린다', hint: '흑요석 −2 · 발드론 +5 · 카르바스 −8', sfx: 'page',
          req: function (s) { return s.res.obsidian >= 2 ? { ok: true } : { ok: false, why: '흑요석이 모자란다' }; },
          act: function (s) {
            var fx = [];
            addRes(s, fx, 'obsidian', -2); addStance(s, fx, 'valdron', 5); addStance(s, fx, 'karvas', -8); flag(s, 'valdronBribe');
            return {
              text: '작은 배가 밤바다를 건너 하얀 함대에 흑요석 상자를 전했다. 발드론의 함대는 남쪽이 아닌 적관성의 동쪽 해안으로 항로를 바꿨다. 카르바스는 자신의 바다에 설원의 돛이 나타난 것을 보고 처음으로 얼굴을 찌푸렸다.',
              fx: fx, chron: '흑요석으로 발드론의 함대를 적관성 쪽으로 돌렸다.'
            };
          }
        },
        {
          id: 't8d', label: '항구를 봉쇄하고 북녘 뱃길을 지킨다', hint: '병력 −60 · 발드론 −5 · 민심 +5', sfx: 'clash',
          act: function (s) {
            var fx = [];
            addRes(s, fx, 'troops', -60); addStance(s, fx, 'valdron', -5); addRes(s, fx, 'loyalty', 5); flag(s, 'portGuard');
            return {
              text: '흑사항의 방벽에 병사들이 올랐고 뱃길에는 쇠사슬이 이어졌다. 함대는 하루 종일 맴돌다 아무 소득 없이 물러갔다. 사람들은 방벽 위의 창을 보며 어깨를 펴었다.',
              fx: fx, chron: '항구를 봉쇄해 북녘 뱃길을 지켜 냈다.'
            };
          }
        }
      ]
    },
    {
      act: 2, actName: '제2막 · 다섯 깃발', num: 9, chapter: '제9장', title: '모래 아래의 편지',
      pin: 'oasis', weather: 'clear', mood: 'desert', route: 'r5', portrait: 'yasin', speaker: { name: '야신', title: '사막의 사신' }, sfx: 'page',
      paras: [
        '남녘 사막에서 낯선 말발굽 소리가 들려왔다. 이파리 하나 없는 모래벌판을 걸어온 자들은 머리에 인디고 천을 두르고 목에는 호박석을 걸고 있었다. 남부 사막의 오아시스 유목 연합, 할림의 후예들이 보낸 사신 야신이었다.',
        '「두 태양 아래 살아온 우리는 물이 마르면 노래를 멈추지 않는다. 카르바스의 대장간이 사막의 지맥을 태워 대고 있다. 당신의 화산이 우리의 물을 훔치고 있는 셈이오. 우리는 물을 나눌 자를 찾고 있소.」'
      ],
      choices: [
        {
          id: 't9a', label: '호박석을 거래하고 물의 맹약을 맺는다', hint: '흑요석 −2 · 할림 +20 · 첩보 +1', sfx: 'seal',
          req: function (s) { return s.res.obsidian >= 2 ? { ok: true } : { ok: false, why: '흑요석이 모자란다' }; },
          act: function (s) {
            var fx = [];
            addRes(s, fx, 'obsidian', -2); addStance(s, fx, 'halim', 20); addRes(s, fx, 'intel', 1); flag(s, 'halimWater');
            return {
              text: '붉은 호박석과 검은 흑요석이 모래 위에서 맞바뀌었다. 사신은 물병 하나를 우리에게 넘기며 말했다. 「할림의 후예는 목마른 자의 이름을 기억하오.」 먼 오아시스에서 낙타 종이 울렸다.',
              fx: fx, chron: '할림의 후예와 호박석을 거래하고 물의 맹약을 맺었다.'
            };
          }
        },
        {
          id: 't9b', label: '사막의 길잡이만 고용한다', hint: '흑요석 −1 · 첩보 +2 · 할림 +10', sfx: 'page',
          req: function (s) { return s.res.obsidian >= 1 ? { ok: true } : { ok: false, why: '흑요석이 모자란다' }; },
          act: function (s) {
            var fx = [];
            addRes(s, fx, 'obsidian', -1); addRes(s, fx, 'intel', 2); addStance(s, fx, 'halim', 10); flag(s, 'halimGuide');
            return {
              text: '우리는 호박석 대신 은화를 내밀고 사막의 길잡이 둘을 데려왔다. 그들은 별과 모래의 결을 읽는다. 남쪽에서 무슨 일이 벌어지는지, 그들의 혀끝에서 먼저 소문이 흘러나왔다.',
              fx: fx, chron: '사막의 길잡이를 고용해 별과 모래의 길을 익혔다.'
            };
          }
        },
        {
          id: 't9c', label: '사신을 돌려보내고 국경을 닫는다', hint: '할림 −15 · 민심 −2',
          act: function (s) {
            var fx = [];
            addStance(s, fx, 'halim', -15); addRes(s, fx, 'loyalty', -2);
            return {
              text: '우리는 사신의 물병을 받지 않고 북쪽 길을 가리켰다. 야신은 화를 내지 않았다. 그는 모래 위에 손가락으로 원 하나를 그리고 조용히 사막으로 돌아갔다. 사막은 오래 기억하는 땅이었다.',
              fx: fx, chron: '사막의 사신을 돌려보내고 남쪽 국경을 닫았다.'
            };
          }
        },
        {
          id: 't9d', label: '카르바스의 대장간 이야기를 흘린다', hint: '할림 +8 · 카르바스 −8',
          act: function (s) {
            var fx = [];
            addStance(s, fx, 'halim', 8); addStance(s, fx, 'karvas', -8); flag(s, 'halimRumor');
            return {
              text: '우리는 사신에게 카르바스의 대장간이 어디에 있고 몇 개의 불길이 타오르는지 적은 종이 한 장을 건넸다. 야신의 눈이 번뜩였다. 사막의 칼이 어디를 향할지, 이제 카르바스의 몫이었다.',
              fx: fx, chron: '사막의 사신에게 카르바스의 대장간을 일러 주었다.'
            };
          }
        }
      ]
    },
    {
      act: 2, actName: '제2막 · 다섯 깃발', num: 10, chapter: '제10장', title: '지열 대장간의 검',
      pin: 'forge', weather: 'clear', mood: 'council', route: 'l3', portrait: null, speaker: null, sfx: 'clash',
      paras: [
        '협곡 너머에서 카르바스의 정찰대가 오르내린다. 그들은 우리의 성벽을 세고, 대장간의 연기 높이를 잰다. 시간은 오래 남지 않았다.',
        '잿빛 성채의 지열 대장간에서는 밤낮으로 붉은 숨이 피어오른다. 흑요석을 벼리는 소리가 항구까지 울린다. 모든 것을 전장에 쏟아붓기 전에, 무엇을 남길 것인가.'
      ],
      choices: [
        {
          id: 't10a', label: '흑요석 검을 전군에 내린다', hint: function (s) { return '흑요석 −2 · 병력 +' + (s.tac.forge >= 1 ? 90 : 60); }, sfx: 'clash',
          req: function (s) { return s.res.obsidian >= 2 ? { ok: true } : { ok: false, why: '흑요석이 모자란다' }; },
          act: function (s) {
            var fx = []; var gain = s.tac.forge >= 1 ? 90 : 60;
            addRes(s, fx, 'obsidian', -2); addRes(s, fx, 'troops', gain); flag(s, 'obsidianArms');
            if (s.tac.forge >= 1) note(fx, '대장간', '불길이 높아 검이 더 날카롭다');
            return {
              text: '대장간의 문이 열리고 검은 이빨들이 줄지어 나왔다. 병사들의 창끝에 검은 유리가 번쩍였다. 시험대에서 모래와 재를 가르는 소리가 울렸다. 이제 우리의 칼은 카르바스의 강철을 부술 수 있었다.',
              fx: fx, chron: '지열 대장간에서 흑요석 검을 벼려 전군에 내렸다.'
            };
          }
        },
        {
          id: 't10b', label: '정찰대를 협곡 전역에 풀어 지형도를 새로 그린다', hint: '첩보 +2 · 협곡 지형 파악', sfx: 'page',
          req: function (s) { return s.res.intel >= 1 ? { ok: true } : { ok: false, why: '첩보가 모자란다' }; },
          act: function (s) {
            var fx = [];
            addRes(s, fx, 'intel', 2); flag(s, 'gorgeMap');
            return {
              text: '협곡의 모든 굽이와 바위 그늘을 종이에 옮겼다. 어디에 병사를 숨기고 어디에 돌을 쌓을지가 선명하게 드러났다. 지형은 가난한 자의 군대다.',
              fx: fx, chron: '용암 협곡 전역의 지형도를 새로 그렸다.'
            };
          }
        },
        {
          id: 't10c', label: '백성에게 성벽 보수를 명한다', hint: '흑요석 −1 · 성벽 +1 · 민심 −4', sfx: 'token',
          req: function (s) {
            if (s.tac.wall >= 2) return { ok: false, why: '성벽은 이미 충분히 높다' };
            return s.res.obsidian >= 1 ? { ok: true } : { ok: false, why: '흑요석이 모자란다' };
          },
          act: function (s) {
            var fx = [];
            addRes(s, fx, 'obsidian', -1); s.tac.wall += 1; note(fx, '성벽', '+' + s.tac.wall); addRes(s, fx, 'loyalty', -4);
            return {
              text: '흑사항의 장정들이 밤까지 성벽을 올렸다. 손바닥이 찢기고 원망이 흘렀지만, 성벽의 검은 돌은 한 단 높아졌다.',
              fx: fx, chron: '백성을 동원해 성벽을 한 단 높였다.'
            };
          }
        },
        {
          id: 't10d', label: '가만히 두고 적의 움직임을 엿본다', hint: '첩보 +2',
          act: function (s) {
            var fx = [];
            addRes(s, fx, 'intel', 2);
            return {
              text: '우리는 불을 줄이고 창문을 닫았다. 적의 정찰병들이 머뭇거리며 돌아가는 것을 어둠 속에서 지켜보며 하나씩 세어 두었다.',
              fx: fx, chron: '불을 줄이고 적 정찰대의 움직임을 세었다.'
            };
          }
        }
      ]
    },
    {
      act: 2, actName: '제2막 · 다섯 깃발', num: 11, chapter: '제11장', title: '오렌의 장부',
      pin: 'wheat', weather: 'clear', mood: 'council', route: 'r4', portrait: 'oren', speaker: { name: '오렌 대공의 사절', title: '황금 곡창의 상단' }, sfx: 'page',
      paras: [
        '서부에서 다시 누런 배가 왔다. 이번에는 사절의 손에 장부가 들려 있었다. 오렌 대공은 웃는 얼굴로 빚을 고지했다. 그러면서 슬쩍 덧붙였다. 「카르바스 공작께서도 우리 돈을 쓰시더군요. 장사꾼은 양쪽에 다 팔지요.」',
        '오렌의 장부는 곡식의 무게뿐 아니라 누가 누구에게 무엇을 빚졌는지까지 적고 있었다. 그 장부를 어떻게 쓸 것인가.'
      ],
      choices: [
        {
          id: 't11a', label: '빚을 갚고 곡물을 더 산다', hint: '흑요석 −3 · 오렌 +12 · 병력 +60 · 민심 +3', sfx: 'page',
          req: function (s) { return s.res.obsidian >= 3 ? { ok: true } : { ok: false, why: '흑요석이 모자란다' }; },
          act: function (s) {
            var fx = [];
            addRes(s, fx, 'obsidian', -3); addStance(s, fx, 'oren', 12); addRes(s, fx, 'troops', 60); addRes(s, fx, 'loyalty', 3);
            return {
              text: '흑요석 세 덩이로 장부의 한 줄이 지워졌다. 그 자리에 새 밀가루 자루들이 쌓였다. 대공의 웃음이 조금 더 깊어졌고, 흑사항의 아궁이는 그 겨울에 꺼지지 않았다.',
              fx: fx, chron: '오렌의 빚을 갚고 곡물을 더 사들였다.'
            };
          }
        },
        {
          id: 't11b', label: '카르바스의 밀서를 보여주며 이간한다', hint: '첩보 −1 · 오렌 +10 · 카르바스 −10', sfx: 'page',
          req: function (s) { return s.res.intel >= 1 ? { ok: true } : { ok: false, why: '첩보가 모자란다' }; },
          act: function (s) {
            var fx = [];
            addRes(s, fx, 'intel', -1); addStance(s, fx, 'oren', 10); addStance(s, fx, 'karvas', -10); flag(s, 'orenFold');
            return {
              text: '사절에게 카르바스가 몰래 다른 상단과 손잡은 장부 쪽을 펼쳐 보였다. 오렌의 사절 얼굴에서 웃음이 사라졌다. 대공은 자신의 돈을 빌려 간 자가 자신을 속였다는 것을 알게 되었다. 서부의 저울이 기울기 시작했다.',
              fx: fx, chron: '카르바스의 밀서를 오렌에게 보여 주어 두 가문을 갈랐다.'
            };
          }
        },
        {
          id: 't11c', label: '장부를 태워 버린다', hint: '오렌 −20 · 민심 +4 · 흑요석 +1', sfx: 'ember',
          act: function (s) {
            var fx = [];
            addStance(s, fx, 'oren', -20); addRes(s, fx, 'loyalty', 4); addRes(s, fx, 'obsidian', 1); flag(s, 'burnLedger');
            return {
              text: '사절의 장부를 화롯불에 던졌다. 붉은 종이재가 마당을 날았다. 굶주린 백성들의 빚이 한 줄기 연기로 사라졌다. 그러나 오렌 대공의 분노는 장부보다 오래 남을 것이다.',
              fx: fx, chron: '오렌의 장부를 태워 백성들의 빚을 지웠다.'
            };
          }
        },
        {
          id: 't11d', label: '결혼 동맹을 약속하고 지참금을 받는다', hint: function (s) { return has(s, 'orenMatch') ? '오렌 +15 · 흑요석 +2' : '오렌 +3 (혼담이 아직 없다)'; }, sfx: 'seal',
          act: function (s) {
            var fx = []; var wed = has(s, 'orenMatch');
            addStance(s, fx, 'oren', wed ? 15 : 3);
            if (wed) { addRes(s, fx, 'obsidian', 2); flag(s, 'orenWed'); }
            return {
              text: wed
                ? '혼례는 가을에 올리기로 하고, 오렌 대공은 지참금으로 흑요석 두 덩이와 곡식 배 세 척을 보내왔다. 서부의 장부에 하르젠은 이제 빚쟁이가 아니라 가족으로 적혔다.'
                : '우리는 뒤늦게 혼담을 꺼냈지만 사절은 어깨를 으쓱했다. 「대공께서는 이미 다른 곡창 가문과 이야기를 나누고 계십니다.」 약속은 아무것도 얻지 못한 채 흘러갔다.',
              fx: fx, chron: wed ? '오렌 대공과 혼인을 약속하고 지참금을 받았다.' : '뒤늦은 혼담은 오렌의 관심을 얻지 못했다.'
            };
          }
        }
      ]
    },
    {
      act: 2, actName: '제2막 · 다섯 깃발', num: 12, chapter: '제12장', title: '적관성의 대군',
      pin: 'gorge', weather: 'ashwind', mood: 'battle', route: 'l1', portrait: null, speaker: null, sfx: 'horn',
      paras: [
        '적관성의 성문이 활짝 열렸다. 카르바스 공작이 직접 대군을 이끌고 나왔다. 깃발은 하늘을 덮었고, 강철 발굽 소리가 땅을 울렸다. 기수는 오천을 넘었다. 사방의 협곡에서 재바람이 불어올랐다.',
        '늑대는 사냥감을 몰아붙이듯 천천히 움직인다. 해안의 상륙선도 오르내린다. 우리는 어디서 길을 막아야 하는가.'
      ],
      choices: [
        {
          id: 't12a', label: '협곡에서 결전을 치른다', hint: function (s) { return s.tac.ambush ? '협곡의 복병이 기다린다' : '병력과 지형으로 승부한다'; }, sfx: 'clash',
          act: function (s) {
            var fx = []; var notes = [];
            var power = s.tac.forge * 0.5 + s.tac.wall * 0.5;
            if (s.tac.ambush) { s.tac.ambush = false; power += 1.6; notes.push('협곡의 복병'); }
            if (has(s, 'obsidianArms')) { power += 1; notes.push('흑요석 검'); }
            if (has(s, 'gorgeWin')) { power += 0.8; notes.push('협곡의 기세'); }
            if (has(s, 'gorgeMap')) { power += 0.5; notes.push('새 지형도'); }
            if (ashArmed(s)) { power += 0.8; notes.push('재바람'); }
            if (has(s, 'seraphineMerc')) { power += 1; notes.push('초승달 용병선'); }
            if (has(s, 'halimWater')) { power += 0.6; notes.push('사막의 약'); }
            if (s.tac.dam) { power += 1; notes.push('끊긴 적의 뒷길'); }
            if (has(s, 'vassal')) { power -= 0.7; }
            var loss = Math.max(50, Math.round(375 - 52 * power));
            addRes(s, fx, 'troops', -loss); addStance(s, fx, 'karvas', -12); addRes(s, fx, 'intel', 1);
            addRes(s, fx, 'loyalty', loss <= 200 ? 10 : 2);
            if (loss <= 190) flag(s, 'greatVictory');
            if (notes.length) note(fx, '활용', notes.join(' · '));
            var txt = loss <= 190
              ? '오천의 대군이 협곡 안에서 길을 잃었다. 절벽 위에서 쏟아진 돌과 흑요석 창끝, 재바람에 눈이 먼 기병들이 서로를 베었다. 카르바스의 깃발이 검은 돌 위에 내려앉았다. 흑사항의 이름이 처음으로 화산 전체에 울렸다.'
              : (loss <= 280
                ? '우리는 협곡의 목을 지켜 냈지만 대가가 컸다. 적의 대군은 절반을 잃고 물러났고, 흑사항의 마당에는 돌아오지 못한 이들의 창이 쌓였다. 승리는 했으나 숨을 고를 겨를이 없었다.'
                : '오천의 대군 앞에 협곡은 너무 넓었다. 우리는 많은 이를 잃고 협곡 뒤편으로 밀려났다. 카르바스의 깃발이 협곡 어귀에 꽂혔다.');
            return { text: txt, fx: fx, chron: loss <= 190 ? '용암 협곡의 결전에서 오천의 대군을 무너뜨렸다.' : (loss <= 280 ? '협곡의 결전에서 큰 피해를 내고 대군을 물렸다.' : '협곡의 결전에서 대군에게 밀려 후퇴했다.') };
          }
        },
        {
          id: 't12b', label: '상륙한 적을 재바람으로 흩는다', hint: function (s) { return ashArmed(s) ? '재바람이 분다 — 피해 적음' : '재바람을 타지 못했다 — 피해 큼'; }, sfx: 'ember',
          act: function (s) {
            var fx = []; var ash = ashArmed(s); var loss = ash ? 50 : 160;
            if (has(s, 'seraphineMerc')) loss -= 20;
            loss = Math.max(20, loss);
            addRes(s, fx, 'troops', -loss); addRes(s, fx, 'loyalty', ash ? 8 : 3); addStance(s, fx, 'karvas', -8);
            if (ash) flag(s, 'greatVictory');
            return {
              text: ash
                ? '해안에 닿은 적의 상륙선들이 재바람에 휩싸였다. 키를 잃은 배들이 검은 암초에 부딪히고, 상륙한 병사들은 서로의 깃발도 분간하지 못했다. 흑사항의 창은 안개 속에서 조용히 내려꽂혔다.'
                : '상륙한 적과 해안에서 정면으로 부딪혔다. 재바람이 늦게 불어와 피할 틈이 없었다. 우리는 가까스로 상륙지를 지켰지만 해안의 모래는 하루 종일 붉었다.',
              fx: fx, chron: ash ? '재바람으로 적의 상륙선을 흩어 놓았다.' : '해안 상륙전에서 큰 피해를 내고 적을 밀어냈다.'
            };
          }
        },
        {
          id: 't12c', label: '적관성으로 역습을 감행한다', hint: '병력 500 이상 · 첩보 −2 · 대성공 아니면 참패', sfx: 'horn',
          req: function (s) {
            if (s.res.troops < 500) return { ok: false, why: '병력이 500은 되어야 한다' };
            return s.res.intel >= 2 ? { ok: true } : { ok: false, why: '첩보가 모자란다' };
          },
          act: function (s) {
            var fx = []; addRes(s, fx, 'intel', -2);
            var ok = has(s, 'gorgeWin') || has(s, 'gorgeMap') || has(s, 'seraphineMerc') || has(s, 'bribedCaptain');
            if (ok) {
              addRes(s, fx, 'troops', -120); addStance(s, fx, 'karvas', -25); addRes(s, fx, 'loyalty', 12); flag(s, 'karvasWounded'); flag(s, 'greatVictory');
              return {
                text: '카르바스의 대군이 협곡에 발이 묶인 사이, 우리의 기병대가 빈 길을 돌아 적관성 성문 앞까지 달렸다. 성문은 반쯤 열려 있었다. 공작은 어깨에 화상을 입고 왕좌 뒤로 물러났다. 적관성의 불꽃이 처음으로 꺼질 듯 흔들렸다.',
                fx: fx, chron: '빈 길을 돌아 적관성으로 역습을 감행해 공작에게 상처를 입혔다.'
              };
            }
            addRes(s, fx, 'troops', -300); addRes(s, fx, 'loyalty', -8);
            return {
              text: '역습대는 적관성 외곽에서 기다리고 있던 복병에 둘러싸였다. 돌아온 기수는 절반도 되지 않았다. 카르바스는 성문 위에서 우리 깃발을 보고 조용히 웃었다.',
              fx: fx, chron: '적관성 역습은 복병에 걸려 참패했다.'
            };
          }
        },
        {
          id: 't12d', label: '카르바스와 밀담을 열어 화해의 실마리를 잡는다', hint: '카르바스 +15 · 민심 −4', sfx: 'page',
          act: function (s) {
            var fx = [];
            addStance(s, fx, 'karvas', 15); addRes(s, fx, 'loyalty', -4); flag(s, 'secretTalk');
            return {
              text: '우리는 깃발을 거두고 사자를 보내 말을 걸었다. 카르바스 공작은 오랫동안 침묵하다가 답했다. 「전쟁은 장사와 다르지 않다. 값을 맞추지 못하면 칼을 뽑는 법.」 양쪽의 군대는 협곡 앞에서 멈춰 섰다. 흑사항의 사람들은 원수와 마주 앉은 당주를 보며 수군거렸다.',
              fx: fx, chron: '협곡 앞에서 카르바스와 밀담을 열어 화해의 실마리를 잡았다.'
            };
          }
        }
      ]
    },

    /* ══════════ 제3막 · 다섯 깃발의 겨울 ══════════ */
    {
      act: 3, actName: '제3막 · 다섯 깃발의 겨울', num: 13, chapter: '제13장', title: '불탄 들판',
      pin: 'ashenkeep', weather: 'clear', mood: 'council', route: null, portrait: null, speaker: null, sfx: 'page',
      paras: [
        '전쟁은 언제나 지나간 자리에서 진다. 협곡 아래 마을 세 곳이 불탔고, 흑사항의 항구에는 다친 사내들이 돌아와 누웠다. 성채의 창고는 비었고, 대장간의 불은 숨을 헐떡였다.',
        '누군가는 재 위에 다시 씨를 뿌려야 했다. 무엇을 먼저 챙길 것인가.'
      ],
      choices: [
        {
          id: 't13a', label: '성채를 열어 피난민을 받는다', hint: '흑요석 −1 · 민심 +10 · 병력 +50', sfx: 'seal',
          req: function (s) { return s.res.obsidian >= 1 ? { ok: true } : { ok: false, why: '흑요석이 모자란다' }; },
          act: function (s) {
            var fx = [];
            addRes(s, fx, 'obsidian', -1); addRes(s, fx, 'loyalty', 10); addRes(s, fx, 'troops', 50);
            return {
              text: '잿빛 성채의 문이 활짝 열렸다. 불탄 들판에서 몰려온 자들에게 밥과 지붕을 주었다. 그중 젊은이들이 창을 들고 대열에 섰다. 백성은 왕관이 아니라 밥그릇을 먼저 기억한다.',
              fx: fx, chron: '성채의 문을 열어 불탄 들판의 피난민을 받았다.'
            };
          }
        },
        {
          id: 't13b', label: '대장간을 밤낮으로 돌린다', hint: '흑요석 −1 · 대장간 +1 · 민심 −3', sfx: 'clash',
          req: function (s) {
            if (s.tac.forge >= 2) return { ok: false, why: '대장간은 이미 최고로 달아오랐다' };
            return s.res.obsidian >= 1 ? { ok: true } : { ok: false, why: '흑요석이 모자란다' };
          },
          act: function (s) {
            var fx = [];
            addRes(s, fx, 'obsidian', -1); s.tac.forge += 1; note(fx, '대장간', '+' + s.tac.forge); addRes(s, fx, 'loyalty', -3);
            return {
              text: '지열 대장간의 불이 밤새 꺼지지 않았다. 마을 사람들은 잠을 잃었지만, 대장간에서 흘러나온 검은 이빨은 전보다 날카로워졌다.',
              fx: fx, chron: '대장간을 밤낮으로 돌려 흑요석 검을 더 벼렸다.'
            };
          }
        },
        {
          id: 't13c', label: '항복한 카르바스 장수들을 회유한다', hint: '첩보 −1 · 병력 +80', sfx: 'page',
          req: function (s) { return s.res.intel >= 1 ? { ok: true } : { ok: false, why: '첩보가 모자란다' }; },
          act: function (s) {
            var fx = [];
            addRes(s, fx, 'intel', -1); addRes(s, fx, 'troops', 80); flag(s, 'karvasDefectors');
            return {
              text: '전장에서 목숨을 건진 카르바스의 장수들이 흑사항의 마당에 무릎을 꿇었다. 우리는 검을 돌려주고 자리를 주었다. 그들의 얼굴에는 이제 옛 주인에 대한 믿음이 남아 있지 않았다.',
              fx: fx, chron: '항복한 카르바스의 장수들을 받아들여 군에 넣었다.'
            };
          }
        },
        {
          id: 't13d', label: '빈 창고와 마을을 세어 장부에 적는다', hint: '첩보 +2 · 민심 +2',
          act: function (s) {
            var fx = [];
            addRes(s, fx, 'intel', 2); addRes(s, fx, 'loyalty', 2);
            return {
              text: '우리는 밤새 마을마다 다니며 잃은 것과 남은 것을 세었다. 숫자는 슬펐지만 정확했다. 전쟁은 감정이 아니라 숫자로 이어 가야 했다.',
              fx: fx, chron: '불탄 마을을 돌며 잃은 것과 남은 것을 장부에 적었다.'
            };
          }
        }
      ]
    },
    {
      act: 3, actName: '제3막 · 다섯 깃발의 겨울', num: 14, chapter: '제14장', title: '발드론의 조건',
      pin: 'northgate', weather: 'clear', mood: 'chant', route: 'r3', portrait: 'valdron', speaker: { name: '발드론 장군', title: '설원의 철벽 장군' }, sfx: 'horn',
      paras: [
        '북해의 하얀 돛이 다시 보였다. 이번에는 함대 전체가 아니라 기함 한 척. 발드론 장군이 직접 내렸다. 눈보라가 묻은 망토를 두르고, 철벽처럼 굳은 얼굴로 성채 마당에 섰다.',
        '「카르바스의 왕좌가 흔들린다. 설원은 빈 왕좌 위에 다른 깃발이 꽂히는 것을 보러 온 것이 아니다. 네가 무엇을 약속할 수 있는지 말하라. 화산의 젊은 당주여.」'
      ],
      choices: [
        {
          id: 't14a', label: '발드론과 화친하고 경계를 긋는다', hint: function (s) { return '발드론 +' + (has(s, 'valdronPact') || has(s, 'valdronLetter') ? 18 : 6); }, sfx: 'seal',
          act: function (s) {
            var fx = []; var warm = has(s, 'valdronPact') || has(s, 'valdronLetter');
            addStance(s, fx, 'valdron', warm ? 18 : 6); flag(s, 'northPeace');
            return {
              text: '긴 검을 사이에 두고 경계를 그었다. 발드론은 북해를, 우리는 남쪽 바다를 맡는다.' + (warm ? ' 장군은 지난 약속을 기억하고 있었다. 그는 처음으로 고개를 숙여 답례했다.' : ' 장군은 오랫동안 우리를 살피다가 마지못해 검을 거두었다.') + ' 떠나면서 그가 말했다. 「약속을 어기는 자는 설원보다 차갑게 묻히지.」',
              fx: fx, chron: '발드론 장군과 화친하고 북해의 경계를 그었다.'
            };
          }
        },
        {
          id: 't14b', label: '겨울 함대를 격파한다', hint: function (s) { return '성벽 ' + s.tac.wall + ' · 대장간 ' + s.tac.forge + ' · 피해는 전력에 따라'; }, sfx: 'clash',
          act: function (s) {
            var fx = []; var loss = 185 - 32 * (s.tac.wall + s.tac.forge) - (has(s, 'seraphineMerc') ? 40 : 0) - (has(s, 'obsidianArms') ? 30 : 0) - (ashArmed(s) ? 40 : 0) - (has(s, 'halimGuide') ? 15 : 0);
            loss = Math.max(30, Math.round(loss));
            addRes(s, fx, 'troops', -loss); addStance(s, fx, 'valdron', -25); addRes(s, fx, 'loyalty', 6); flag(s, 'northWin');
            return {
              text: loss <= 110
                ? '겨울 함대가 북관 아래에 닻을 내린 순간, 우리의 배들이 불을 지르고 달려들었다. 하얀 돛이 검은 연기로 변했다. 발드론의 기함은 돛대가 꺾인 채 북으로 끌려갔다. 설원의 장군은 이 바다를 다시는 가볍게 보지 않을 것이다.'
                : '우리는 간신히 겨울 함대를 바다로 밀어냈다. 하얀 돛은 물러났지만 우리의 배도 절반이 불탔다. 발드론은 북해 어귀에서 다시 때를 노릴 것이다.',
              fx: fx, chron: loss <= 110 ? '겨울 함대를 격파해 북해를 지켜 냈다.' : '큰 피해를 내고 겨울 함대를 바다로 밀어냈다.'
            };
          }
        },
        {
          id: 't14c', label: '카르바스의 땅 절반을 약속한다', hint: '발드론 +20 · 민심 −5', sfx: 'seal',
          act: function (s) {
            var fx = [];
            addStance(s, fx, 'valdron', 20); addRes(s, fx, 'loyalty', -5); flag(s, 'northDeal');
            return {
              text: '우리는 카르바스의 땅 절반에 설원의 깃발을 꽂게 하겠다고 약속했다. 발드론은 처음으로 희미하게 웃었다. 강한 동맹은 강한 대가를 요구한다는 것을 나는 알고 있었다.',
              fx: fx, chron: '카르바스의 땅 절반을 대가로 발드론의 동맹을 샀다.'
            };
          }
        },
        {
          id: 't14d', label: '아무것도 약속하지 않고 돌려보낸다', hint: '발드론 +2 · 첩보 +1',
          act: function (s) {
            var fx = [];
            addStance(s, fx, 'valdron', 2); addRes(s, fx, 'intel', 1);
            return {
              text: '우리는 빈손과 정중한 말로 장군을 돌려보냈다. 그는 화를 내지 않았다. 대신 성채의 성벽과 대장간을 오래 살피고 떠났다. 설원의 눈은 모든 것을 재는 법이다.',
              fx: fx, chron: '발드론에게 아무것도 약속하지 않고 돌려보냈다.'
            };
          }
        }
      ]
    },
    {
      act: 3, actName: '제3막 · 다섯 깃발의 겨울', num: 15, chapter: '제15장', title: '두 태양의 약속',
      pin: 'oasis', weather: 'clear', mood: 'desert', route: 'r5', portrait: 'yasin', speaker: { name: '야신', title: '사막의 사신' }, sfx: 'page',
      paras: [
        '남부 사막의 오아시스에서 낙타 종이 다시 울렸다. 야신이 사절이 아니라 온전한 사신의 차림으로 왔다. 그의 뒤에는 호박석을 두른 유목 기병들이 모래 언덕 위에 길게 늘어서 있었다.',
        '「두 태양 아래 우리는 물을 나누고 노래를 나누오. 카르바스의 불이 꺼지면 사막의 지맥도 다시 숨을 쉴 것이오. 할림의 후예는 당신이 어떤 이름을 남기려는지 알게 되었소.」'
      ],
      choices: [
        {
          id: 't15a', label: '할림의 후예를 연맹에 부른다', hint: function (s) { return s.houses.halim >= 25 ? '할림 +15 · 병력 +120 · 민심 +6' : '아직 신뢰가 부족하다 (할림 25 이상)'; }, sfx: 'seal',
          act: function (s) {
            var fx = []; var ok = s.houses.halim >= 25;
            if (ok) { addStance(s, fx, 'halim', 15); addRes(s, fx, 'loyalty', 6); addRes(s, fx, 'troops', 120); flag(s, 'halimJoined'); }
            else { addStance(s, fx, 'halim', 5); }
            return {
              text: ok
                ? '야신은 모래 위에 청록빛 물병을 내려놓고 오른손을 가슴에 얹었다. 「할림의 후예는 재 위에 씨를 뿌리는 자를 돕소.」 모래 언덕 위의 기병들이 일제히 창을 들었다. 사막의 말발굽이 화산으로 향했다.'
                : '야신은 오래 우리를 바라보다가 고개를 저었다. 「물은 목마른 자에게만 주지 않소. 사막은 아직 당신의 재를 믿지 않소.」 그는 은빛 모래 위에 손자국만 남기고 떠났다.',
              fx: fx, chron: ok ? '할림의 후예를 연맹에 불러 사막 기병을 얻었다.' : '할림의 후예는 아직 우리를 믿지 않아 돌아갔다.'
            };
          }
        },
        {
          id: 't15b', label: '오렌과 사막 사신을 한자리에 앉힌다', hint: '첩보 −1 · 두 가문이 가까우면 큰 성과', sfx: 'page',
          req: function (s) { return s.res.intel >= 1 ? { ok: true } : { ok: false, why: '첩보가 모자란다' }; },
          act: function (s) {
            var fx = []; addRes(s, fx, 'intel', -1);
            var ok = s.houses.oren >= 20 && s.houses.halim >= 15;
            if (ok) { addStance(s, fx, 'oren', 10); addStance(s, fx, 'halim', 10); flag(s, 'westSouthPact'); note(fx, '서부·사막', '한자리에 앉았다'); }
            else { addStance(s, fx, 'oren', 2); addStance(s, fx, 'halim', 2); }
            return {
              text: ok
                ? '서부의 누런 비단과 사막의 인디고 천이 같은 천막 아래에 앉았다. 오렌은 곡물을, 할림의 후예는 물과 호박석을 내어 서로의 약속을 적었다. 한 장부에 서로 다른 두 필체가 나란히 이름을 올렸다.'
                : '서부의 사절과 사막의 사신은 서로의 잔을 들지 않았다. 곡물과 물은 서로 다른 땅에서 나는 것이라며, 두 사람은 짧은 인사만 나누고 천막을 떠났다.',
              fx: fx, chron: ok ? '오렌과 할림의 후예를 한자리에 앉혀 서부와 사막을 묶었다.' : '오렌과 사막 사신의 만남은 서먹하게 끝났다.'
            };
          }
        },
        {
          id: 't15c', label: '사막의 호박석 광산을 선점한다', hint: '흑요석 +3 · 할림 −20 · 민심 −3', sfx: 'clash',
          act: function (s) {
            var fx = [];
            addRes(s, fx, 'obsidian', 3); addStance(s, fx, 'halim', -20); addRes(s, fx, 'loyalty', -3); flag(s, 'amberSeized');
            return {
              text: '우리 기병이 사막 동쪽의 호박석 광산을 먼저 차지했다. 붉은 돌 세 상자가 흑요석으로 바뀌어 돌아왔다. 야신은 아무 말 없이 사막으로 돌아갔고, 오아시스의 노랫소리가 그날 밤 멈추었다.',
              fx: fx, chron: '사막의 호박석 광산을 선점해 할림의 후예를 등지게 했다.'
            };
          }
        }
      ]
    },
    {
      act: 3, actName: '제3막 · 다섯 깃발의 겨울', num: 16, chapter: '제16장', title: '적관성의 마지막 밤',
      pin: 'karvas', weather: 'ashwind', mood: 'battle', route: 'l2', portrait: 'karvas', speaker: { name: '드라간 카르바스', title: '화산의 공작' }, sfx: 'horn',
      paras: [
        '적관성은 검은 화산의 심장에 박힌 성이다. 성벽은 녹아 굳은 암석으로 빚었고, 성문 위에는 카르바스의 삼갈래 불꽃 깃발이 흔들렸다. 밤하늘에 재바람이 불어와 불꽃이 타오를수록 성은 더 어둡게 보였다.',
        '성 안에서 공작의 목소리가 울렸다. 「가난한 해안의 개가 여기까지 왔는가. 오너라. 내 왕좌가 꺾이는 모습을 보고 싶다면.」'
      ],
      choices: [
        {
          id: 't16a', label: '정면으로 적관성을 공격한다', hint: function (s) { return '병력 ' + s.res.troops + ' · 전력과 지형에 따라 승패'; }, sfx: 'clash',
          act: function (s) {
            var fx = []; var notes = [];
            var score = s.res.troops / 110 + s.tac.wall * 0.6 + s.tac.forge * 0.6;
            if (has(s, 'gorgeWin')) { score += 0.6; notes.push('협곡의 기세'); }
            if (has(s, 'greatVictory')) { score += 0.6; notes.push('대승의 명성'); }
            if (has(s, 'obsidianArms')) { score += 0.7; notes.push('흑요석 검'); }
            if (has(s, 'karvasWounded')) { score += 1; notes.push('공작의 상처'); }
            if (has(s, 'karvasDefectors')) { score += 0.8; notes.push('카르바스 항복 장수'); }
            if (has(s, 'halimJoined')) { score += 1; notes.push('사막 기병'); }
            if (has(s, 'seraphineMerc')) { score += 0.8; notes.push('초승달 용병선'); }
            if (has(s, 'seraphineBond')) { score += 0.5; }
            if (has(s, 'northWin')) { score += 1.2; notes.push('설원 격파'); }
            if (has(s, 'northPeace')) { score += 0.5; notes.push('북녘 화친'); }
            if (ashArmed(s)) { score += 0.5; notes.push('재바람'); }
            if (s.tac.dam) { score += 0.6; notes.push('끊긴 적의 뒷길'); }
            if (has(s, 'vassal')) { score -= 0.8; }
            if (has(s, 'blockade')) { score -= 0.3; }
            var loss = Math.max(40, Math.min(380, Math.round(340 - score * 40)));
            var win = loss <= 260;
            addRes(s, fx, 'troops', -loss); addRes(s, fx, 'loyalty', loss <= 160 ? 10 : (win ? 5 : -4));
            addStance(s, fx, 'karvas', win ? -30 : -10);
            flag(s, 'assault'); if (win) flag(s, 'karvasFallen');
            if (notes.length) note(fx, '활용', notes.join(' · '));
            var txt = win
              ? (loss <= 160
                ? '전투는 해가 뜨기도 전에 끝났다. 흑요석 창끝이 성문의 쇠경첩을 부쉈고, 우리 병사들이 불꽃 깃발을 끌어내렸다. 공작은 왕좌 앞에서 무릎을 꿇었다. 오천의 대군을 이끌던 자의 어깨 위로 재가 내려앉았다.'
                : '성벽 아래에는 시신이 산처럼 쌓였다. 우리는 마지막 예비대까지 다 써서 성문을 열었다. 왕좌의 불꽃이 꺼지고, 카르바스의 깃발이 검은 재 위에 떨어졌다.')
              : '성문은 끝내 열리지 않았다. 우리는 많은 이를 잃고 성벽 아래에서 물러났다. 카르바스의 깃발은 여전히 불꽃을 내뿜으며 밤하늘을 물들였다.';
            return { text: txt, fx: fx, chron: win ? '적관성 정면 공격으로 카르바스의 성문을 열었다.' : '적관성 정면 공격은 성문을 열지 못했다.' };
          }
        },
        {
          id: 't16b', label: '성문을 안에서 열게 한다', hint: '첩보 −2 · 준비가 갖춰지면 대성공', sfx: 'page',
          req: function (s) { return s.res.intel >= 2 ? { ok: true } : { ok: false, why: '첩보가 2는 있어야 한다' }; },
          act: function (s) {
            var fx = []; addRes(s, fx, 'intel', -2);
            var ok = has(s, 'orenSpies') || has(s, 'karvasDefectors') || has(s, 'bribedCaptain') || has(s, 'karvasWounded');
            if (ok) {
              addRes(s, fx, 'troops', -60); addRes(s, fx, 'loyalty', 8); addStance(s, fx, 'karvas', -25); flag(s, 'insideJob'); flag(s, 'karvasFallen');
              return {
                text: '자정이 지나자 적관성의 서쪽 성문이 소리도 없이 열렸다. 성 안의 부엌 소녀와 성벽의 장수가 밤새 밀약을 지켰다. 우리 병사들은 불꽃 깃발 아래로 걸어 들어갔다. 공작은 잠옷 차림으로 왕좌 앞에 끌려나왔다.',
                fx: fx, chron: '안에서 성문을 열게 해 적관성을 무너뜨렸다.'
              };
            }
            addRes(s, fx, 'troops', -160); addRes(s, fx, 'loyalty', -3); flag(s, 'insideJob');
            return {
              text: '성문을 열기로 한 자는 약속을 지키지 않았다. 우리 병사들이 어둠 속에서 성벽 아래로 기어 올라갔을 때, 기다리고 있던 활시위가 빗발쳤다. 가까스로 후퇴했지만 성문은 여전히 닫혀 있었다.',
              fx: fx, chron: '성문을 열려 한 계획은 실패하고 많은 이를 잃었다.'
            };
          }
        },
        {
          id: 't16c', label: '포위하고 굶긴다', hint: '민심 −6 · 시간이 적을 무너뜨린다', sfx: 'token',
          act: function (s) {
            var fx = [];
            addRes(s, fx, 'loyalty', -6); addRes(s, fx, 'troops', -Math.max(20, 45 - s.tac.forge * 10)); addStance(s, fx, 'karvas', -20); flag(s, 'siege'); flag(s, 'karvasFallen');
            return {
              text: '우리는 성을 오르지 않았다. 대신 물길을 막고 사방의 길을 끊었다. 보름이 지나자 성벽 위의 창이 흔들리기 시작했고, 스무 날째 되던 아침 성문이 안에서 열렸다. 굶주린 병사들이 왕좌의 불꽃보다 밥그릇을 먼저 찾았다. 흑사항의 사람들도 그 보름을 굶었다.',
              fx: fx, chron: '적관성을 포위해 굶겨 성문을 열게 했다.'
            };
          }
        },
        {
          id: 't16d', label: '카르바스에게 화친의 손을 내민다', hint: '카르바스 +25 · 민심 −8', sfx: 'seal',
          act: function (s) {
            var fx = [];
            addStance(s, fx, 'karvas', 25); addRes(s, fx, 'loyalty', -8); flag(s, 'negotiated');
            return {
              text: '우리는 사자를 성문 앞에 보내 검을 내려놓고 말을 건넸다. 카르바스 공작은 오랫동안 웃다가 대답했다. 「살아서 왕좌를 지키고 싶다고. 좋다. 다만 조건은 내가 정한다.」 협상 탁자가 성문 앞에 놓였다. 흑사항의 사람들은 원수와 마주 앉은 당주를 보며 등을 돌렸다.',
              fx: fx, chron: '적관성 성문 앞에서 카르바스에게 화친의 손을 내밀었다.'
            };
          }
        }
      ]
    },
    {
      act: 3, actName: '제3막 · 다섯 깃발의 겨울', num: 17, chapter: '제17장', title: '다섯 갈래 재판',
      pin: 'karvas', weather: 'clear', mood: 'council', route: null, portrait: null, speaker: null, sfx: 'seal',
      paras: [
        '적관성의 연기가 걷히자 다섯 대륙의 눈이 한곳에 모였다. 설원의 장군, 초승달의 선장, 곡창의 대공, 사막의 사신. 그리고 흑사항의 작은 가문. 모두가 카르바스의 왕관을 어떻게 할지 우리의 입을 지켜보았다.',
        '남은 것은 왕좌 하나와, 그것을 어떻게 다룰지에 대한 선택뿐이었다.'
      ],
      choices: [
        {
          id: 't17a', label: '카르바스 공작을 처형하고 왕좌를 거둔다', hint: '카르바스 −30 · 민심 +5', sfx: 'clash',
          act: function (s) {
            var fx = [];
            addStance(s, fx, 'karvas', -30); addRes(s, fx, 'loyalty', 5); flag(s, 'karvasExecuted');
            return {
              text: '공작은 마지막까지 고개를 숙이지 않았다. 왕좌의 불꽃은 꺼졌고, 적관성의 성문 위에 하르젠의 파도 깃발이 걸렸다. 두려움은 빠르게 퍼지고, 오래 남는다.',
              fx: fx, chron: '카르바스 공작을 처형하고 적관성의 왕좌를 거두었다.'
            };
          }
        },
        {
          id: 't17b', label: '카르바스의 딸을 새 공작으로 세워 속국으로 둔다', hint: '카르바스 +10 · 민심 +2', sfx: 'seal',
          act: function (s) {
            var fx = [];
            addStance(s, fx, 'karvas', 10); addRes(s, fx, 'loyalty', 2); flag(s, 'karvasVassal');
            return {
              text: '공작의 딸은 떨리는 손으로 왕좌에 올랐다. 그녀의 왕관 위에는 하르젠의 손길이 닿아 있었다. 카르바스의 이름은 남았고, 그 이름은 이제 우리의 그늘 아래 숨을 쉰다.',
              fx: fx, chron: '카르바스의 딸을 새 공작으로 세워 속국으로 두었다.'
            };
          }
        },
        {
          id: 't17c', label: '카르바스의 검을 몰수하고 가문을 남긴다', hint: '카르바스 +5', sfx: 'page',
          act: function (s) {
            var fx = [];
            addStance(s, fx, 'karvas', 5); flag(s, 'karvasDisarmed');
            return {
              text: '공작의 검은 부러뜨려 대장간에 녹였다. 그러나 성과 이름은 남겨 두었다. 화산의 사람들은 카르바스의 이름이 완전히 사라지지 않은 것을 보며 안도했고, 우리는 그 안도가 얼마나 오래갈지 생각했다.',
              fx: fx, chron: '카르바스의 검만 몰수하고 가문의 이름은 남겼다.'
            };
          }
        },
        {
          id: 't17d', label: '왕관을 다섯 가문의 공동 성물로 봉한다', hint: '가문들의 태도가 오른다', sfx: 'seal',
          act: function (s) {
            var fx = []; flag(s, 'crownCommon');
            ['valdron', 'seraphine', 'oren', 'halim'].forEach(function (h) {
              addStance(s, fx, h, s.houses[h] >= 0 ? 6 : 2);
            });
            return {
              text: '우리는 왕좌 위의 불꽃 왕관을 내려 다섯 가문의 공동 성물로 봉했다. 성물은 다섯 대륙을 돌며 전시될 것이다. 왕관은 누구의 머리 위에도 없지만, 이제 누구의 탐도 욕심도 견제할 수 있게 되었다.',
              fx: fx, chron: '카르바스의 왕관을 다섯 가문의 공동 성물로 봉했다.'
            };
          }
        }
      ]
    },
    {
      act: 3, actName: '제3막 · 다섯 깃발의 겨울', num: 18, chapter: '제18장', title: '아슈라',
      pin: 'all', weather: 'clear', mood: 'chronicle', route: null, portrait: 'aren', speaker: { name: '아렌 하르젠', title: '잿빛 해안의 당주' }, sfx: 'seal',
      paras: [
        '재가 그친 아침, 흑사항의 바다는 처음으로 맑은 빛을 드러냈다. 화산어로 아슈라란 불이 지나간 자리를 뜻한다. 그러나 그 말에는 다른 뜻도 있다. 불이 지나간 뒤에도 남아 있는 것.',
        '다섯 대륙의 재가 한데 섞여 내리는 아침, 우리는 마지막 문장을 골라야 한다. 연대기의 첫머리에 무엇을 적을 것인가.'
      ],
      choices: [
        {
          id: 't18a', label: '왕관을 들어 올린다 — 재 위에 새 질서를 세운다', hint: '강한 질서의 길', sfx: 'seal',
          act: function (s) {
            s.intent = 'crown';
            return { text: '우리는 왕관을 들어 올렸다. 재 위에 세워진 질서는 검으로 지켜질 것이다. 다섯 대륙의 눈이 흑사항을 향했고, 바다는 그 이름 앞에서 고요해졌다.', fx: [], chron: '마지막 문장으로 왕관을 골랐다.' };
          }
        },
        {
          id: 't18b', label: '다섯 깃발을 한 밧줄로 묶는다 — 동맹의 자리를 연다', hint: '동맹이 넓어야 빛을 본다', sfx: 'seal',
          act: function (s) {
            s.intent = 'council';
            return { text: '우리는 다섯 깃발을 한 밧줄로 묶었다. 바람이 세게 불어도 밧줄은 풀리지 않았다. 재 위에 처음으로 왕관이 아닌 자리가 세워졌다.', fx: [], chron: '마지막 문장으로 다섯 깃발의 자리를 골랐다.' };
          }
        },
        {
          id: 't18c', label: '붉은 해협의 조약서에 인장을 찍는다 — 화친을 남긴다', hint: '두 가문 이상의 우호가 필요하다', sfx: 'seal',
          act: function (s) {
            s.intent = 'accord';
            return { text: '우리는 붉은 해협의 조약서에 인장을 찍었다. 서로의 배가 바다를 반씩 나누고, 서로의 불을 끄지 않기로 했다. 조약서의 잉크는 아직 마르지 않았다.', fx: [], chron: '마지막 문장으로 붉은 해협의 조약을 골랐다.' };
          }
        },
        {
          id: 't18d', label: '성채의 문을 열고 재를 거둔다 — 백성에게 돌아간다', hint: '이름은 남고 왕좌는 비운다', sfx: 'seal',
          act: function (s) {
            s.intent = 'ashes';
            return { text: '우리는 성채의 문을 열고 삽을 들었다. 재 아래 묻힌 씨앗을 찾아 다시 심는 일은 왕관을 쓰는 일보다 오래 걸릴 것이다. 하지만 흑사항의 아침은 그렇게 시작되었다.', fx: [], chron: '마지막 문장으로 재를 거두는 길을 골랐다.' };
          }
        }
      ]
    }
  ];

  /* ───────────────────────── 화산 전술 ───────────────────────── */
  var TACTICS = [
    {
      id: 'ash', name: '재바람 타기', icon: 'wind',
      desc: '재바람이 부는 장에만 쓸 수 있다. 적의 눈을 가려 이번 장의 전투와 해상 작전에서 피해를 줄인다.',
      cost: '첩보 1', sfx: 'ember',
      avail: function (s) {
        if (s.weather !== 'ashwind') return { ok: false, why: '재바람이 부는 장에만 쓸 수 있다' };
        if (s.tac.ashTurn === s.turn) return { ok: false, why: '이번 장에는 이미 재바람을 탔다' };
        if (s.res.intel < 1) return { ok: false, why: '첩보가 모자란다' };
        return { ok: true };
      },
      apply: function (s, fx) {
        addRes(s, fx, 'intel', -1); s.tac.ashTurn = s.turn; note(fx, '재바람', '적의 눈을 가린다');
        return { toast: '재바람을 탔다 — 적의 눈이 흐려진다', chron: '전술 — 재바람을 타 적의 눈을 가렸다.' };
      }
    },
    {
      id: 'ambush', name: '용암 협곡 매복', icon: 'ambush',
      desc: '협곡의 절벽 위에 복병을 숨겨 둔다. 다음 전투에서 적이 협곡으로 들어오면 대군을 무너뜨린다.',
      cost: '병력 60 · 첩보 1', sfx: 'token',
      avail: function (s) {
        if (s.tac.ambush) return { ok: false, why: '복병이 이미 협곡에서 기다리고 있다' };
        if (s.turn >= 17) return { ok: false, why: '이제 협곡에 숨을 자리가 없다' };
        if (s.res.troops < 60) return { ok: false, why: '병력이 모자란다' };
        if (s.res.intel < 1) return { ok: false, why: '첩보가 모자란다' };
        return { ok: true };
      },
      apply: function (s, fx) {
        addRes(s, fx, 'troops', -60); addRes(s, fx, 'intel', -1); s.tac.ambush = true; note(fx, '복병', '협곡에서 기다린다');
        return { toast: '협곡 절벽 위에 복병을 숨겼다', chron: '전술 — 용암 협곡에 복병을 숨겼다.' };
      }
    },
    {
      id: 'dam', name: '암석 둑 붕괴', icon: 'dam',
      desc: '화산 위의 오래된 암석 둑을 무너뜨려 적의 남쪽 진군로를 영구히 끊는다. 둑 아래 마을이 물에 잠기고, 한 번 무너지면 되돌릴 수 없다.',
      cost: '흑요석 2 · 민심 −18 (되돌릴 수 없음)', sfx: 'rumble',
      avail: function (s) {
        if (s.tac.dam) return { ok: false, why: '둑은 이미 무너졌다' };
        if (s.res.obsidian < 2) return { ok: false, why: '흑요석이 모자란다' };
        return { ok: true };
      },
      apply: function (s, fx) {
        addRes(s, fx, 'obsidian', -2); addRes(s, fx, 'loyalty', -18); s.tac.dam = true; note(fx, '되돌릴 수 없음', '남쪽 진군로가 끊긴다');
        return { toast: '둑이 무너졌다 — 계곡 아래 마을이 잠겼다', chron: '전술 — 암석 둑을 무너뜨려 적의 남쪽 길을 끊었다.' };
      }
    },
    {
      id: 'wall', name: '흑요석 성벽', icon: 'wall',
      desc: '흑요석을 깎아 성채의 성벽을 한 단 높인다. 농성과 결전에서 피해를 줄인다. (최대 2단)',
      cost: '흑요석 2', sfx: 'token',
      avail: function (s) {
        if (s.tac.wall >= 2) return { ok: false, why: '성벽은 이미 최고로 높다' };
        if (s.res.obsidian < 2) return { ok: false, why: '흑요석이 모자란다' };
        return { ok: true };
      },
      apply: function (s, fx) {
        addRes(s, fx, 'obsidian', -2); s.tac.wall += 1; note(fx, '성벽', '+' + s.tac.wall);
        return { toast: '흑요석 성벽을 한 단 높였다', chron: '전술 — 흑요석 성벽을 한 단 높였다.' };
      }
    },
    {
      id: 'forge', name: '지열 대장간', icon: 'forge',
      desc: '지열 대장간의 불길을 높여 흑요석 검을 더 날카롭게 벼린다. 결전과 병력 운용에 힘을 보탠다. (최대 2단)',
      cost: '흑요석 2', sfx: 'clash',
      avail: function (s) {
        if (s.tac.forge >= 2) return { ok: false, why: '대장간은 이미 최고로 달아오랐다' };
        if (s.res.obsidian < 2) return { ok: false, why: '흑요석이 모자란다' };
        return { ok: true };
      },
      apply: function (s, fx) {
        addRes(s, fx, 'obsidian', -2); s.tac.forge += 1; note(fx, '대장간', '+' + s.tac.forge);
        return { toast: '지열 대장간의 불길이 높아졌다', chron: '전술 — 지열 대장간의 불길을 높였다.' };
      }
    }
  ];

  /* ───────────────────────── 결말 ───────────────────────── */
  var ENDINGS = {
    overlord: {
      id: 'overlord', title: '화산의 패왕', subtitle: '재 위에 세운 검의 질서', tone: 'crimson', crest: 'karvas',
      paras: [
        '적관성의 왕좌에 앉은 것은 해안의 개가 아니라 화산의 주인이었다. 흑요석 왕관을 쓴 아렌 하르젠의 이름 앞에 다섯 대륙의 사절이 무릎을 꿇었다. 남부 사막의 기병도, 서부의 곡물선도, 북해의 하얀 돛도 이제는 흑사항의 깃발을 먼저 보았다.',
        '질서는 빠르게 왔고, 빠르게 온 질서는 두려움 위에 서 있었다. 밤마다 성벽 아래에서 누군가 몰래 촛불을 켰고, 아침이면 그 이름이 장부에서 지워졌다. 왕좌는 무엇보다도 외로웠다.'
      ],
      epitaph: '재는 누구의 것도 아니었다. 그러나 이제 재 위의 땅은 모두 그의 것이었다.',
      dynamic: function (s) {
        var lines = [];
        if (s.tac.dam) lines.push('무너진 둑 아래 잠긴 마을의 원망은 왕관이 바뀌어도 마르지 않았다.');
        if (s.flags.karvasExecuted) lines.push('꺼진 불꽃 왕좌 위에는 하르젠의 파도 깃발이 걸려 있었다.');
        if (s.flags.northDeal) lines.push('약속대로 카르바스의 땅 절반에는 설원의 하얀 깃발이 꽂혀 있었다.');
        if (s.flags.halimJoined) lines.push('사막의 기병들은 그를 재 위에 씨를 뿌리는 자라 불렀다.');
        return lines;
      }
    },
    accord: {
      id: 'accord', title: '붉은 해협의 화친', subtitle: '다섯 돛이 나눈 바다', tone: 'teal', crest: 'seraphine',
      paras: [
        '붉은 해협의 조약서에는 다섯 가문의 인장이 나란히 찍혔다. 카르바스의 삼갈래 불꽃, 발드론의 서리 창, 초승달, 황금 저울, 그리고 잿빛 파도. 바다는 반으로 나뉘었고, 어느 배도 상대의 돛을 태우지 않기로 했다.',
        '하르젠의 당주는 왕관을 쓰지 않았다. 대신 해협의 등대를 세우고, 매 봄마다 다섯 대륙의 사절이 모여 앉는 탁자를 마련했다. 전쟁은 사람을 잊게 만들지만, 조약은 사람이 다시 기억하게 만드는 일이었다.'
      ],
      epitaph: '붉은 해협에는 그날 이후로 피 대신 등불이 떠 있었다.',
      dynamic: function (s) {
        var lines = [];
        if (s.flags.seraphineBond || s.flags.seraphineMerc) lines.push('초승달 배들은 조약의 첫 돛이 되어 해협을 오갔다.');
        if (s.flags.northPeace) lines.push('설원의 장군은 해마다 겨울이 끝나면 작은 배 한 척에 눈을 실어 보냈다.');
        if (s.flags.orenFold || s.flags.westSouthPact) lines.push('황금 곡창의 장부에는 이제 다섯 대륙의 이름이 빚이 아닌 약속으로 적혔다.');
        if (s.flags.halimJoined || s.flags.halimWater) lines.push('사막의 물과 노래가 해협의 등대 아래에서 처음으로 한자리에 모였다.');
        return lines;
      }
    },
    pact: {
      id: 'pact', title: '다섯 깃발의 맹약', subtitle: '다섯 대륙이 처음으로 한자리에', tone: 'gold', crest: 'harzen',
      paras: [
        '다섯 깃발은 한 밧줄에 묶여 흑사항의 성채 위에 나란히 걸렸다. 설원의 하얀 창, 초승달의 푸른 돛, 곡창의 황금 이삭, 사막의 청옥 물방울, 그리고 검은 바다 위의 붉은 불씨. 어느 깃발도 다른 깃발 위에 서지 않았다.',
        '다섯 대륙의 재가 처음으로 한자리에 모여 봄의 씨앗이 되었다. 왕좌는 비워 두었고, 그 자리에는 다섯 사람이 앉을 수 있는 긴 탁자가 들어섰다. 아슈라는 이제 불이 지나간 자리가 아니라, 불이 지나간 뒤 함께 다시 시작하는 땅의 이름이 되었다.'
      ],
      epitaph: '다섯 깃발은 바람이 불 때마다 서로의 소리를 맞췄다.',
      dynamic: function (s) {
        var lines = [];
        if (s.flags.crownCommon) lines.push('꺼진 불꽃 왕관은 다섯 가문의 공동 성물이 되어 대륙을 돌았다.');
        if (s.flags.halimJoined) lines.push('사막의 사신 야신은 맹약의 첫 조항을 청록빛 물 한 그릇으로 적었다.');
        if (s.flags.karvasVassal) lines.push('카르바스의 딸은 새 공작으로서 맹약서 맨 끝에 이름을 올렸다.');
        if (s.flags.northWin) lines.push('설원은 창을 거두고도 맹약의 자리를 얻었다.');
        return lines;
      }
    },
    ashes: {
      id: 'ashes', title: '재 속에 남은 이름', subtitle: '이름은 남고 성채는 재가 되었다', tone: 'ash', crest: 'harzen',
      paras: [
        '하르젠의 이름은 연대기 한 줄로 남았다. 다섯 대륙이 서로의 왕관을 세우는 동안, 검은 해안의 작은 가문은 재 위에 문을 열고 사람들을 먹이고 씨를 뿌렸다. 어떤 날에는 그 이름이 왕좌보다 오래 남는 것처럼 보였다.',
        '성채의 검은 돌은 다시 쌓이지 않았고, 흑사항의 물빛도 여전히 검었다. 그러나 매년 봄, 불탄 들판에 푸른 싹이 올라오는 자리에는 작은 돌 하나가 놓였다. 그 위에는 아무 왕관도 새겨지지 않았다.'
      ],
      epitaph: '불이 지나간 자리에, 이름 하나만이 조용히 남았다.',
      dynamic: function (s) {
        var lines = [];
        if (s.tac.dam) lines.push('무너진 둑 아래 잠긴 마을들의 원망은 오래도록 재와 함께 흘렀다.');
        if (s.res.loyalty <= 15 || s.res.troops <= 120) lines.push('성채의 불은 꺼졌고, 돌아온 이들은 거의 없었다.');
        if (s.flags.karvasExecuted) lines.push('꺼진 불꽃 왕좌는 다른 이의 손에 들어갔고, 하르젠은 그 옆에 이름을 남기지 않았다.');
        if (s.flags.halimJoined) lines.push('사막의 기병들은 끝까지 재 위에 씨를 뿌리는 자를 기억했다.');
        return lines;
      }
    }
  };

  function determineEnding(s) {
    var allies = ['valdron', 'seraphine', 'oren', 'halim'].filter(function (h) { return s.houses[h] >= 30; }).length;
    if (s.res.loyalty <= 15 || s.res.troops <= 120) return 'ashes';
    var intent = s.intent || 'ashes';
    if (intent === 'ashes') return 'ashes';
    if (intent === 'crown') return 'overlord';
    if (intent === 'council') {
      if (allies >= 3 && s.res.loyalty >= 40) return 'pact';
      if (allies >= 2) return 'accord';
      return s.res.troops >= 300 ? 'overlord' : 'ashes';
    }
    if (intent === 'accord') {
      var deal = s.flags.negotiated || s.flags.secretTalk || s.flags.karvasVassal || s.flags.karvasDisarmed || s.flags.crownCommon;
      if (allies >= 2 && deal) return 'accord';
      return s.res.troops >= 300 ? 'overlord' : 'ashes';
    }
    return 'ashes';
  }

  function newState() {
    return {
      v: 1, turn: 0, phase: 'turn',
      res: { troops: 850, obsidian: 6, loyalty: 55, intel: 3 },
      houses: { karvas: -70, valdron: 0, seraphine: 10, oren: -5, halim: 5 },
      weather: 'clear',
      tac: { ambush: false, ashTurn: -1, dam: false, wall: 0, forge: 0 },
      flags: {}, intent: null,
      chronicle: [], history: [],
      pending: null, ending: null
    };
  }

  window.ASHURA_STORY = {
    HOUSES: HOUSES, ENVOY_LINES: ENVOY_LINES, PINS: PINS, ROUTES: ROUTES, TRACKS: TRACKS, TIPS: TIPS,
    PROLOGUE: PROLOGUE, TURNS: TURNS, TACTICS: TACTICS, ENDINGS: ENDINGS,
    RES_LABEL: RES_LABEL, HOUSE_SHORT: HOUSE_SHORT,
    newState: newState, determineEnding: determineEnding
  };
})();
