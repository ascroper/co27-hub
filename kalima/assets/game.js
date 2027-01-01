/* 《칼리마》 — 두 태양 아래의 순례 · 게임 본체 (상태 · 입력 · 전투 · AI · 퀘스트 · 상점 · 세이브 · UI) */
(function () {
  'use strict';
  const T = window.THREE, KW = window.KW, KC = window.KC, KA = window.KA;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.prototype.slice.call(document.querySelectorAll(s));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const angDiff = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
  const ICON = (id, cls) => '<svg class="ic ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true"><use href="#' + id + '"/></svg>';

  const SAVE_KEY = 'kalima.save.v2', SAVE_KEY_V1 = 'kalima.save.v1';
  const DYES = [
    { id: 'default', name: '본래 빛', price: 0, hex: null, art: '#c98a48', art2: '#8a5628', desc: '순례자의 원래 망토' },
    { id: 'teal', name: '단청', price: 80, hex: 0x2e8f8a, art: '#3aa39c', art2: '#1c6b68', desc: '오아시스 물빛 단청' },
    { id: 'crimson', name: '홍토', price: 80, hex: 0xb23a2a, art: '#c24532', art2: '#84261b', desc: '붉은 흙의 홍토' },
    { id: 'gold', name: '황금', price: 90, hex: 0xd9a441, art: '#e3b24e', art2: '#a67827', desc: '두 태양의 황금' },
    { id: 'obsidian', name: '흑요석', price: 90, hex: 0x2a2420, art: '#3b3430', art2: '#1c1816', desc: '유적의 흑요석' },
  ];
  const SHOP_UPGRADE_BASE = 100, SHOP_UPGRADE_STEP = 60, SHOP_POTION = 60, POTION_MAX = 5, SHARD_PRICE = 70, UPGRADE_MAX = 5;
  const TIME_NAMES = { day: '뜨거운 낮', dusk: '황혼', night: '별밤' };
  const TIME_ICON = { day: 'i-sun', dusk: 'i-dusk', night: 'i-moon' };

  /* ───────── v2.0 · 재료 · 장비 · 스킬 · 퀘스트 · 도감 · 판화 이야기 ───────── */
  const MATS = {
    shard: { id: 'shard', name: '태양 파편', icon: 'i-mat-shard', desc: '광맥과 드론에게서 나와요' },
    core: { id: 'core', name: '청동 핵', icon: 'i-mat-core', desc: '파수꾼에게서 꺼낸 작은 핵' },
    tablet: { id: 'tablet', name: '유적 석판', icon: 'i-mat-tablet', desc: '봉인·비석에 새겨진 문장 조각' },
  };
  const MAT_ORDER = ['shard', 'core', 'tablet'];
  const WEAPONS = {
    base: { id: 'base', name: '본래의 무기', icon: 'i-sword', atk: 0, crit: 0, def: 0, range: 0, blade: 0x9fb0c0, glow: 0x000000, desc: '오랫동안 손에 익은 본래의 무기', craft: null },
    dawn: { id: 'dawn', name: '여명의 곡도', icon: 'i-itm-dawn', atk: 8, crit: 0.05, def: 0, range: 0, blade: 0xffcf7a, glow: 0x3a2208, desc: '해가 뜰 때 벼려 낸 곡도 · 공격력 +8 · 치명타 +5%', craft: { sol: 180, shard: 2, core: 1 } },
    ember: { id: 'ember', name: '홍염의 창', icon: 'i-itm-ember', atk: 11, crit: 0, def: 0, range: 0.3, blade: 0xff8452, glow: 0x40140a, desc: '붉은 불씨를 머금은 창 · 공격력 +11 · 사거리 +0.3', craft: { sol: 200, shard: 2, core: 2 } },
    blackiron: { id: 'blackiron', name: '흑철의 대검', icon: 'i-itm-blackiron', atk: 14, crit: 0, def: 0.06, range: 0, blade: 0x55505c, glow: 0x0c0a12, desc: '유적의 흑철로 벼린 대검 · 공격력 +14 · 받는 피해 -6%', craft: { sol: 240, shard: 3, core: 2 } },
  };
  const WEAPON_ORDER = ['base', 'dawn', 'ember', 'blackiron'];
  const AMULETS = {
    sunward: { id: 'sunward', name: '태양의 수호 부적', icon: 'i-itm-sunward', desc: '받는 피해 -10%', def: 0.10 },
    windfeather: { id: 'windfeather', name: '바람의 깃', icon: 'i-itm-windfeather', desc: '이동 속도 +8% · 스태미나 회복 +25%', speed: 0.08, stRegen: 0.25, craft: { sol: 140, shard: 2 } },
    emberamber: { id: 'emberamber', name: '불씨의 호박', icon: 'i-itm-emberamber', desc: '공격력 +6 · 기력 회복 +2/초', atk: 6, enRegen: 2, craft: { sol: 160, shard: 1, core: 1 } },
    ancientshield: { id: 'ancientshield', name: '고대의 방패', icon: 'i-itm-ancientshield', desc: '최대 체력 +30 · 받는 피해 -8%', hp: 30, def: 0.08, craft: { sol: 180, core: 2, tablet: 1 } },
    yasincompass: { id: 'yasincompass', name: '야신의 나침반', icon: 'i-itm-compass', desc: '최대 기력 +20 · 솔라라이트 획득 +20%', en: 20, solBoost: 0.2 },
  };
  const AMULET_ORDER = ['sunward', 'windfeather', 'emberamber', 'ancientshield', 'yasincompass'];
  const RELICS = {
    twosun: { id: 'twosun', name: '두 태양의 인장', icon: 'i-itm-sealrelic', desc: '공격력 +6 · 체력 +20 · 기력 회복 +2 · 받는 피해 -5%', atk: 6, hp: 20, enRegen: 2, def: 0.05 },
  };
  const RELIC_ORDER = ['twosun'];
  const SKILLS = [
    { id: 'blade', name: '칼날', en: 'BLADE', tag: '공격 · 치명타', nodes: [
      { name: '갈린 검끝', icon: 'i-sword', desc: '공격력 +3' },
      { name: '급소 꿰뚫기', icon: 'i-flare', desc: '치명타 +5%' },
      { name: '연격의 가속', icon: 'i-bolt', desc: '3연격 마무리 위력 +20%' },
    ] },
    { id: 'wind', name: '바람', en: 'WIND', tag: '이동 · 스태미나 · 회피', nodes: [
      { name: '가벼운 발놀림', icon: 'i-boot', desc: '이동 속도 +6%' },
      { name: '긴 숨결', icon: 'i-feather', desc: '스태미나 +25 · 달리기 소모 -25%' },
      { name: '바람의 궤적', icon: 'i-jump', desc: '회피 기력 -5 · 무적 시간 +0.12초' },
    ] },
    { id: 'guard', name: '결계', en: 'GUARD', tag: '체력 · 방어 · 회복약', nodes: [
      { name: '단단한 피부', icon: 'i-heart', desc: '최대 체력 +25' },
      { name: '굳은 의지', icon: 'i-shield', desc: '받는 피해 -8%' },
      { name: '태양의 가호', icon: 'i-sun', desc: '회복약 효능 +50% · 기력 회복 +2/초' },
    ] },
  ];
  const QUESTS = {
    m1: { id: 'm1', cat: 'main', title: '꺼져 가는 세 불씨', giver: 'elder',
      desc: '사구 세 곳에 잠든 봉인을 찾아 조사해 주세요. 장로 할림은 아직 꺼지지 않은 불씨가 세 곳 모두에 남아 있다고 했어요.',
      rewardText: '솔라라이트 120 · 유적 석판 1 · 경험치 80',
      rewards: [{ k: 'sol', n: 120 }, { k: 'mat', id: 'tablet', n: 1 }, { k: 'xp', n: 80 }],
      obj(s) { const c = s.seals.filter(Boolean).length; return { cur: c, max: 3, done: c >= 3, text: '봉인 3곳 조사', sub: '서쪽 · 북동 · 남쪽 유적의 봉인 비석' }; } },
    m2: { id: 'm2', cat: 'main', title: '거병의 그림자', giver: 'elder',
      desc: '남쪽 유적 제단을 지키는 정예 파수꾼, 유적의 거병을 쓰러뜨려 주세요. 봉인이 깨어나자 그 그림자도 함께 깨어났어요.',
      rewardText: '솔라라이트 220 · 청동 핵 2 · 태양의 수호 부적 · 경험치 160',
      rewards: [{ k: 'sol', n: 220 }, { k: 'mat', id: 'core', n: 2 }, { k: 'amulet', id: 'sunward' }, { k: 'xp', n: 160 }],
      obj(s) { const c = Math.min(1, s.eliteKills || 0); return { cur: c, max: 1, done: c >= 1, text: '유적의 거병 토벌', sub: '남쪽 유적 제단 · 쓰러뜨리면 잠시 뒤 다시 일어나요' }; } },
    m3: { id: 'm3', cat: 'main', title: '마지막 태양의 약속', giver: 'elder',
      desc: '세 봉인이 다시 타오르고 거병의 그림자도 걷혔어요. 모닥불 곁의 장로 할림에게 이 소식을 전해 주세요.',
      rewardText: '성물 두 태양의 인장 · 경험치 200',
      rewards: [{ k: 'relic', id: 'twosun' }, { k: 'xp', n: 200 }],
      obj(s) { const d = s.quests.m2 === 'done'; return { cur: d ? 1 : 0, max: 1, done: d, text: '장로 할림에게 보고', sub: '모닥불 곁 · 챕터 1의 마지막 장면이 기다려요' }; } },
    s1: { id: 's1', cat: 'sub', title: '모래철을 찾아서', giver: 'muna',
      desc: '대장장이 무나가 태양 결정 광맥의 모래철이 필요하다고 해요. 광맥을 두 번 캐거나, 태양 파편을 세 개 모아 가져가면 돼요.',
      rewardText: '대장간 제련·제작 20% 할인 · 청동 핵 1',
      rewards: [{ k: 'discount' }, { k: 'mat', id: 'core', n: 1 }],
      obj(s) { const m = Math.min(2, s.s1Mines || 0), sh = Math.min(3, s.inv.shard); return { cur: Math.max(m, sh), max: 3, done: (m >= 2 || sh >= 3), text: '광맥 ' + m + ' / 2회  또는  태양 파편 ' + sh + ' / 3개', sub: '황금 사구 곳곳의 태양 결정 광맥' }; } },
    s2: { id: 's2', cat: 'sub', title: '사라진 바다의 비문', giver: 'yasin',
      desc: '기록관 야신은 오래전 바다가 남긴 세 기의 고대 비석을 해독해 달라고 부탁해요. 비석마다 사구의 시작과 끝이 한 조각씩 새겨져 있어요.',
      rewardText: '야신의 나침반(부적) · 도감 세계관 전체 해금',
      rewards: [{ k: 'amulet', id: 'yasincompass' }, { k: 'codexLore' }],
      obj(s) { const c = s.steles.filter(Boolean).length; return { cur: c, max: 3, done: c >= 3, text: '고대 비석 3기 해독', sub: '오아시스 물가 · 서쪽 길목 · 북동 사구' }; } },
  };
  const QUEST_ORDER = ['m1', 'm2', 'm3', 's1', 's2'];
  const NPCS = {
    elder: { id: 'elder', name: '장로 할림', title: '사구의 옛 이야기를 지키는 노인', ava: 'i-person', portrait: 'assets/npc-halim.webp', quests: ['m1', 'm2', 'm3'],
      greet: '모닥불 곁에 앉아 있으면 잊고 있던 것들이 하나씩 돌아온단다. 사구에는 아직 꺼지지 않은 불씨가 세 곳이나 남아 있어.',
      greetDone: '네 덕분에 세 봉인이 다시 타오르고 있어. 이제 사구를 걷는 발길마다 길이 생길 거야.' },
    muna: { id: 'muna', name: '대장장이 무나', title: '화덕과 모루를 지키는 장인', ava: 'i-hammer', portrait: 'assets/npc-muna.webp', quests: ['s1'],
      greet: '화덕 불이 꺼지면 쇠가 두려워하는 법이야. 태양 결정에서 캐낸 모래철이 있으면 한 자루 더 좋은 걸 벼려 줄게.',
      greetDone: '네가 가져온 모래철 덕분에 불이 더 밝아졌어. 대장간 문은 언제든 열려 있다.' },
    yasin: { id: 'yasin', name: '기록관 야신', title: '사라진 바다를 적어 내려가는 학자', ava: 'i-book', portrait: 'assets/npc-yasin.webp', quests: ['s2'],
      greet: '물가에 앉아 옛 글을 읽다 보면 파도 소리가 아직 들리는 것 같아요. 사구 어딘가에 세 기의 비석이 남아 있다고 해요.',
      greetDone: '비석 세 기의 문장이 모두 이어졌어요. 이제 도감에 이 땅의 이야기가 온전히 남았습니다.' },
    merchant: { id: 'merchant', name: '행상인', title: '사구의 좌판을 펴는 떠돌이 상인', ava: 'i-bag', portrait: 'assets/npc-merchant.webp', quests: [],
      greet: '어서 오시게. 회복약도 있고, 망토 염색도 있고, 광맥에서 캔 태양 파편도 조금 있지.',
      greetDone: '오늘도 단단히 챙겨 가시게. 사구에서는 작은 준비 하나가 목숨을 지켜 주니까.' },
  };
  const CODEX_LORE = [
    { id: 'sea', title: '오래전 푸르던 바다', icon: 'i-wind', text: '두 태양이 나란히 있던 시절, 칼리마에는 파도 소리가 끊이지 않는 바다가 있었어요. 항구의 돛배들은 해 질 녘이면 성벽 아래로 조용히 돌아왔지요.' },
    { id: 'drought', title: '말라 버린 바다', icon: 'i-dusk', text: '두 번째 태양이 기울자 바다는 천천히 말라 갔어요. 갈라진 바닥에 낡은 배 한 척이 남고, 지평선은 모래바람이 삼켰습니다.' },
    { id: 'seal', title: '세 봉인과 파수꾼', icon: 'i-seal', text: '사구의 균형을 붙들던 세 봉인이 꺼져 갈 때 봉인을 지키던 왕국은 무너졌어요. 남은 파수꾼들은 아직 유적에서 끝나지 않은 명령을 기다려요.' },
    { id: 'ember', title: '작은 불씨', icon: 'i-flame', text: '큰 재앙 앞에서도 유목민들은 천막을 치고 모닥불을 피웠어요. 서로 물을 나누던 첫 약속처럼, 그 불씨는 오늘까지 꺼지지 않았지요.' },
    { id: 'pilgrim', title: '순례자의 길', icon: 'i-compass', text: '물 한 통과 망토 한 벌이면 사구를 건널 수 있어요. 두 태양이 함께 질 때, 진짜 순례가 시작된답니다.' },
    { id: 'twin', title: '두 태양의 약속', icon: 'i-sun', text: '세 봉인이 다시 타오르면 금빛 바람이 사구 끝까지 번져요. 순례자는 그 바람을 따라 각자의 길을 계속 걸어요.' },
  ];
  const CODEX_RELICS = [
    { id: 'sunward', kind: 'amulet', name: AMULETS.sunward.name, icon: AMULETS.sunward.icon, text: '태양의 봉인을 본떠 만든 부적이에요. ' + AMULETS.sunward.desc },
    { id: 'windfeather', kind: 'amulet', name: AMULETS.windfeather.name, icon: AMULETS.windfeather.icon, text: '바람의 흔적을 머금은 가벼운 깃이에요. ' + AMULETS.windfeather.desc },
    { id: 'emberamber', kind: 'amulet', name: AMULETS.emberamber.name, icon: AMULETS.emberamber.icon, text: '꺼지지 않는 불씨를 갈무리한 호박이에요. ' + AMULETS.emberamber.desc },
    { id: 'ancientshield', kind: 'amulet', name: AMULETS.ancientshield.name, icon: AMULETS.ancientshield.icon, text: '고대 수호자의 방패를 줄인 부적이에요. ' + AMULETS.ancientshield.desc },
    { id: 'yasincompass', kind: 'amulet', name: AMULETS.yasincompass.name, icon: AMULETS.yasincompass.icon, text: '기록관 야신이 건넨 낡은 나침반이에요. ' + AMULETS.yasincompass.desc },
    { id: 'twosun', kind: 'relic', name: RELICS.twosun.name, icon: RELICS.twosun.icon, text: '세 봉인이 다시 타오른 증표이자 성물이에요. ' + RELICS.twosun.desc },
    { id: 'dawn', kind: 'weapon', name: WEAPONS.dawn.name, icon: WEAPONS.dawn.icon, text: '대장장이 무나가 해가 뜰 때 벼려 낸 곡도예요. ' + WEAPONS.dawn.desc },
    { id: 'ember', kind: 'weapon', name: WEAPONS.ember.name, icon: WEAPONS.ember.icon, text: '화덕의 불씨를 그대로 담아낸 창이에요. ' + WEAPONS.ember.desc },
    { id: 'blackiron', kind: 'weapon', name: WEAPONS.blackiron.name, icon: WEAPONS.blackiron.icon, text: '유적의 흑철로 벼려 낸 무거운 대검이에요. ' + WEAPONS.blackiron.desc },
  ];
  const CODEX_MONSTERS = [
    { id: 'drone', name: '파수꾼 드론', icon: 'i-mon-drone', text: '유적 상공을 떠도는 파수꾼이에요. 멀리서 에너지탄을 쏘아대니 먼저 거리를 좁히는 편이 좋아요.' },
    { id: 'soldier', name: '사막 병사', icon: 'i-mon-soldier', text: '왕국이 남긴 석조 병정이에요. 방패로 막고 도끼를 내려치니, 뒤로 돌아 피하며 치면 쉬워요.' },
    { id: 'elite', name: '유적의 거병', icon: 'i-mon-elite', text: '남쪽 제단을 지키는 정예 파수꾼이에요. 넓은 범위를 내려베니 회피의 무적 시간을 노려 보세요.' },
  ];
  const STORY_PROLOGUE = [
    { img: 'assets/story-01.webp', kicker: '첫 번째 장 · 오래전, 푸르던 바다', title: '오래전, 푸르던 바다', fx: 'sand', lines: [
      '오래전 칼리마에는 바다가 있었어요. 파도가 성벽 아래까지 차오르던 날, 하늘에는 태양이 둘이었지요.',
      '항구의 돛배들은 두 태양의 빛을 따라 먼 바다로 나갔다가, 해 질 녘이면 조용히 돌아왔어요.' ] },
    { img: 'assets/story-02.webp', kicker: '두 번째 장 · 말라 버린 바다', title: '말라 버린 바다', fx: 'sand', lines: [
      '두 번째 태양이 기울자, 바다는 천천히 말라 갔어요.',
      '남은 것은 갈라진 바닥에 기대 선 낡은 배 한 척. 그리고 지평선을 통째로 삼키는 모래바람이었지요.' ] },
    { img: 'assets/story-03.webp', kicker: '세 번째 장 · 꺼져 가는 세 봉인', title: '꺼져 가는 세 봉인', fx: 'ember', lines: [
      '사구를 붙들고 있던 세 봉인이 하나둘 꺼져 갔어요.',
      '두 곳은 이미 차가워졌고, 마지막 한 줄기 빛마저 바람에 흔들리고 있었지요.' ] },
    { img: 'assets/story-04.webp', kicker: '네 번째 장 · 무너진 왕국', title: '무너진 왕국, 남은 파수꾼', fx: 'sand', lines: [
      '봉인을 지키던 왕국은 무너지고, 기둥만 쓸쓸히 남았어요.',
      '그래도 파수꾼들은 아직 그 자리를 지켜요. 끝나지 않은 명령을 조용히 기다리면서요.' ] },
    { img: 'assets/story-05.webp', kicker: '다섯 번째 장 · 작은 모닥불', title: '작은 모닥불', fx: 'ember', lines: [
      '그래도 사람들은 모래 위에 천막을 치고 불을 피웠어요.',
      '큰 재앙 앞에서도 작은 불씨 하나는 끝내 꺼지지 않았지요. 오늘 우리가 여기까지 온 것도 그 불 덕분이에요.' ] },
    { img: 'assets/story-06.webp', kicker: '여섯 번째 장 · 순례자의 첫발', title: '순례자의 첫발', fx: 'sand', lines: [
      '해가 저무는 사구 능선에 한 사람이 올라섰어요. 곡도를 맨 채로요.',
      '세 봉인을 다시 깨울 순례자가, 그렇게 첫발을 내디뎠습니다.' ] },
  ];
  const STORY_ENDING = [
    { img: 'assets/story-ending.webp', kicker: '챕터 1 · 마지막 태양의 약속', title: '다시 타오르는 세 봉인', fx: 'gold', lines: [
      '세 봉인이 다시 타올랐어요. 붉은 하늘 위로 금빛 바람이 번지고, 메마른 사구 끝에 다시 길이 열렸지요.',
      '순례는 여기서 끝이 아니라 시작이에요. 이 땅을 걷는 한, 불씨는 꺼지지 않습니다.' ] },
  ];
  function freshSave() {
    return {
      v: 2, started: false, char: 'karin', lv: 1, xp: 0, solarite: 30, hp: null, potions: 0, upgrade: 0, dye: 'default', dyes: ['default'],
      seals: [false, false, false], kills: 0, questDone: false, steles: [false, false, false], time: 'day', pos: null,
      prologueDone: false, chapter1: false, sp: 0,
      inv: { shard: 0, core: 0, tablet: 0 },
      equip: { weapon: 'base', amulet: null, relic: null },
      owned: { weapons: ['base'], amulets: [], relics: [], cloaks: ['default'] },
      skills: { blade: [0, 0, 0], wind: [0, 0, 0], guard: [0, 0, 0] },
      quests: { m1: 'available', m2: 'locked', m3: 'locked', s1: 'available', s2: 'available' },
      tracked: 'm1', eliteKills: 0, s1Mines: 0, smithDiscount: false,
      codex: { lore: [], relics: [], monsters: [] },
      settings: { ostOn: true, ostVol: 0.75, sfxOn: true, sfxVol: 0.8, sens: 1, shake: true, quality: 'mid' },
      playTime: 0,
    };
  }
  function normalizeSave(o) {
    if (!o || (o.v !== 1 && o.v !== 2)) return null;
    const fresh = freshSave(), m = fresh;
    ['started', 'char', 'lv', 'xp', 'solarite', 'potions', 'upgrade', 'dye', 'kills', 'time', 'pos', 'playTime', 'prologueDone', 'chapter1', 'sp', 'eliteKills', 's1Mines', 'smithDiscount', 'tracked'].forEach((k) => { if (o[k] !== undefined) m[k] = o[k]; });
    if (o.hp != null) m.hp = o.hp;
    if (Array.isArray(o.seals) && o.seals.length === 3) m.seals = o.seals.map(Boolean);
    if (Array.isArray(o.steles) && o.steles.length === 3) m.steles = o.steles.map(Boolean);
    if (Array.isArray(o.dyes) && o.dyes.length) m.dyes = o.dyes.slice(); if (o.dye && m.dyes.indexOf(o.dye) < 0) m.dyes.push(o.dye);
    if (o.settings) m.settings = Object.assign(m.settings, o.settings);
    if (o.inv) m.inv = Object.assign(m.inv, o.inv);
    if (o.equip) m.equip = Object.assign(m.equip, o.equip);
    if (o.owned) m.owned = Object.assign(m.owned, o.owned);
    if (o.skills) for (const b of ['blade', 'wind', 'guard']) { if (Array.isArray(o.skills[b])) { const a = [0, 0, 0]; for (let i = 0; i < 3; i++) a[i] = o.skills[b][i] ? 1 : 0; m.skills[b] = a; } }
    if (o.quests) m.quests = Object.assign(m.quests, o.quests);
    if (o.codex) { m.codex = { lore: Array.isArray(o.codex.lore) ? o.codex.lore.slice() : [], relics: Array.isArray(o.codex.relics) ? o.codex.relics.slice() : [], monsters: Array.isArray(o.codex.monsters) ? o.codex.monsters.slice() : [] }; }
    if (!Array.isArray(m.owned.weapons) || m.owned.weapons.indexOf('base') < 0) (m.owned.weapons = Array.isArray(m.owned.weapons) ? m.owned.weapons : []).unshift('base');
    if (!Array.isArray(m.owned.amulets)) m.owned.amulets = [];
    if (!Array.isArray(m.owned.relics)) m.owned.relics = [];
    if (!Array.isArray(m.dyes) || m.dyes.indexOf('default') < 0) (m.dyes = Array.isArray(m.dyes) ? m.dyes : []).unshift('default');
    if (!WEAPONS[m.equip.weapon] || m.owned.weapons.indexOf(m.equip.weapon) < 0) m.equip.weapon = 'base';
    if (m.equip.amulet && (!AMULETS[m.equip.amulet] || m.owned.amulets.indexOf(m.equip.amulet) < 0)) m.equip.amulet = null;
    if (m.equip.relic && (!RELICS[m.equip.relic] || m.owned.relics.indexOf(m.equip.relic) < 0)) m.equip.relic = null;
    if (m.dyes.indexOf(m.dye) < 0) m.dye = 'default';
    if (!QUESTS[m.tracked]) m.tracked = 'm1';
    const qd = freshSave().quests; for (const id of QUEST_ORDER) { if (['locked', 'available', 'active', 'ready', 'done'].indexOf(m.quests[id]) < 0) m.quests[id] = qd[id]; }
    if (o.v === 1) { m.v = 2; if (o.started) m.prologueDone = true; if (o.questDone) { m.quests.m1 = 'done'; m.quests.m2 = 'available'; m.tracked = 'm2'; } }
    m.lv = Math.max(1, Math.floor(Number(m.lv) || 1)); m.xp = Math.max(0, Math.floor(Number(m.xp) || 0)); m.solarite = Math.max(0, Math.floor(Number(m.solarite) || 0));
    for (const k of MAT_ORDER) m.inv[k] = Math.max(0, Math.floor(Number(m.inv[k]) || 0));
    for (const k in m.codex) m.codex[k] = m.codex[k].filter((id) => typeof id === 'string');
    return m;
  }
  let sv = freshSave();
  function loadSave() {
    try { const raw = localStorage.getItem(SAVE_KEY) || localStorage.getItem(SAVE_KEY_V1); if (!raw) return null; const o = JSON.parse(raw); return normalizeSave(o); } catch (e) { return null; }
  }

  const ZONES = [
    { id: 'camp', r: 34, x: 0, z: 0, kicker: '구역', title: '유목민 전초기지', sub: '오아시스 캠프 · 모닥불과 행상인' },
    { id: 'ruinA', r: 26, x: -54, z: -44, kicker: '유적', title: '고대 유적', sub: '서쪽 봉인 · 잠든 아치' },
    { id: 'ruinB', r: 26, x: 60, z: -32, kicker: '유적', title: '고대 유적', sub: '북동 봉인 · 부서진 신전' },
    { id: 'ruinC', r: 26, x: 14, z: 72, kicker: '유적', title: '고대 유적', sub: '남쪽 봉인 · 침묵의 제단' },
    { id: 'dunes', r: 999, x: 0, z: 0, kicker: '구역', title: '황금 사구', sub: '두 태양의 평원' },
  ];
  function zoneAt(x, z) { for (const zn of ZONES) { if (Math.hypot(x - zn.x, z - zn.z) < zn.r) return zn; } return ZONES[ZONES.length - 1]; }
  function showRegion(zn) { noticeEnqueue({ kind: 'region', zn }); }
  function showRegionNow(zn) {
    const el = $('#region'); if (!el) return;
    el.querySelector('.rg-kicker').textContent = zn.kicker; $('#region-title').textContent = zn.title; $('#region-sub').textContent = zn.sub;
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  }
  // 선택 화면 무대: 캠프에서 멀리 떨어진 트인 사구 (-30, 30) — 천막·기둥이 시야에 절대 들어오지 않는다
  const SELECT_STAGE = { x: -30, z: 30, ry: 0.4, camX: 2.15, camZ: 3.62, camH: 1.52, lookY: 1.02, fov: 46, heroFrac: 0.66 };
  function selectStageY() { return KW.DUNE.h(SELECT_STAGE.x, SELECT_STAGE.z); }
  const ENEMY_DEFS = [
    { kind: 'drone', x: -44, z: -34, home: 'ruinA' }, { kind: 'drone', x: -60, z: -50, home: 'ruinA' }, { kind: 'soldier', x: -50, z: -54, home: 'ruinA' }, { kind: 'soldier', x: -62, z: -38, home: 'ruinA' },
    { kind: 'drone', x: 50, z: -22, home: 'ruinB' }, { kind: 'soldier', x: 67, z: -38, home: 'ruinB' }, { kind: 'drone', x: 64, z: -25, home: 'ruinB' },
    { kind: 'soldier', x: 8, z: 64, home: 'ruinC' }, { kind: 'drone', x: 21, z: 80, home: 'ruinC' }, { kind: 'soldier', x: 22, z: 66, home: 'ruinC' },
    { kind: 'drone', x: -30, z: 22, home: 'field' }, { kind: 'soldier', x: 33, z: 10, home: 'field' },
    { kind: 'elite', x: 14, z: 65.6, home: 'ruinC' },
  ];

  let saveT = 0, savedT = 0, lastSavedAt = 0;
  function showSaved() {
    const el = $('#saved'); if (!el) return;
    const now = performance.now(); if (now - lastSavedAt < 600) return; lastSavedAt = now;
    el.classList.add('on'); clearTimeout(savedT); savedT = setTimeout(() => el.classList.remove('on'), 1300);
  }
  function saveNow() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(sv)); } catch (e) {} if (G.ready) showSaved(); }
  function saveSoon() { if (saveT) return; saveT = setTimeout(() => { saveT = 0; saveNow(); }, 150); }

  /* ───────── 전역 상태 ───────── */
  const G = {
    screen: 'title', modal: null, ready: false, quality: 'mid',
    hero: null, heroKey: 'karin', atk: 0, maxHp: 100, maxSt: 100, maxEn: 100, hp: 100, st: 100, en: 100, lv: 1, xp: 0,
    pos: new T.Vector3(1.5, 0, 6.5), yaw: Math.PI, vel: new T.Vector3(), phase: 0, moveAmt: 0,
    camYaw: Math.PI, camPitch: 0.44, camDist: 6.6, camShift: 0, camBoom: 6.6, eliteGhost: 1,
    atkSt: null, skSt: null, dodgeSt: null, comboTimer: 0, comboIdx: 0, hurtT: 0, iframeT: 0, deadT: 0,
    hitstop: 0, shake: 0, camPunch: 0, combatT: 0, time: 'day', t: 0, playTime: 0, lastCamInput: -10,
    enemies: [], projs: [], slashes: [], dmgPool: [], enemiesBuilt: false,
    curInteract: null, interactHold: 0, stepT: 0, windT: 0, ambT: 0, saveTick: 0, toastT: 0, fade: 0,
    keys: {}, joy: { active: false, id: null, ox: 0, oy: 0, dx: 0, dy: 0 }, camDrag: { active: false, id: null, x: 0, y: 0, moved: 0, t: 0, button: 0, downX: 0, downY: 0 },
    orbitA: 0.35, selA: 0, firstPlayHint: false,
    airY: 0, vy: 0, onGround: true, sprint: false, sprintKey: false, joyLen: 0, skDash: null, pointerLocked: false, shiftDownAt: 0, landT: 0, fov: 54,
  };

  let renderer, scene, camera, world, canvas;
  let VW = 1, VH = 1;

  /* ───────── 방위 나침반 ───────── */
  let cpItems = [];
  function initCompass() {
    const box = $('#cp-items'); if (!box) return;
    cpItems = [];
    const add = (cls, html, bearing, ref) => { const el = document.createElement('span'); el.className = 'cp-i ' + cls; el.innerHTML = html || ''; box.appendChild(el); cpItems.push({ el, bearing: bearing || 0, ref: ref || null, kind: cls }); };
    for (const [b, t] of [[0, '북'], [Math.PI / 2, '동'], [Math.PI, '남'], [-Math.PI / 2, '서']]) add('card', t, b);
    for (const [b, t] of [[Math.PI / 4, '북동'], [-Math.PI / 4, '북서'], [Math.PI * 0.75, '남동'], [-Math.PI * 0.75, '남서']]) add('card minor', t, b);
    for (let deg = 15; deg < 360; deg += 15) { if (deg % 45 === 0) continue; add('tick', '', deg * Math.PI / 180); }
    add('mk camp', '', 0, { x: 0, z: 3.2 });
    for (let i = 0; i < 3; i++) add('mk seal', '', 0, { seal: i });
    for (let i = 0; i < 3; i++) add('mk stele', '', 0, { stele: i });
    add('mk track', '', 0, { track: true });
  }
  function trackingTarget() {
    const id = sv.tracked; if (!id) return null;
    const q = QUESTS[id], qs = qState(id);
    if (!q || qs === 'done' || qs === 'locked') return null;
    const npc = world.npcs && world.npcs[q.giver];
    if (qs === 'available' || qs === 'ready') return npc ? { x: npc.x, z: npc.z } : null;
    if (id === 'm1') { let best = null, bd = 1e9; for (let i = 0; i < 3; i++) { if (sv.seals[i]) continue; const s = world.seals[i]; const d = Math.hypot(s.worldX - G.pos.x, s.worldZ - G.pos.z); if (d < bd) { bd = d; best = s; } } return best ? { x: best.worldX, z: best.worldZ } : (npc ? { x: npc.x, z: npc.z } : null); }
    if (id === 'm2') { const el = G.enemies && G.enemies.find((e) => e.kind === 'elite' && !e.dead); if (el) return { x: el.x, z: el.z }; return { x: 14, z: 65.6 }; }
    if (id === 'm3') return npc ? { x: npc.x, z: npc.z } : null;
    if (id === 's1') { if (sv.inv.shard >= 3) return npc ? { x: npc.x, z: npc.z } : null; let best = null, bd = 1e9; for (const c of world.crystals) { if (c.respawn > 0) continue; const d = Math.hypot(c.x - G.pos.x, c.z - G.pos.z); if (d < bd) { bd = d; best = c; } } return best ? { x: best.x, z: best.z } : (npc ? { x: npc.x, z: npc.z } : null); }
    if (id === 's2') { if (sv.steles.every(Boolean)) return npc ? { x: npc.x, z: npc.z } : null; let best = null, bd = 1e9; for (let i = 0; i < 3; i++) { if (sv.steles[i]) continue; const s = world.steles[i]; const d = Math.hypot(s.x - G.pos.x, s.z - G.pos.z); if (d < bd) { bd = d; best = s; } } return best ? { x: best.x, z: best.z } : null; }
    return null;
  }
  function updateCompass() {
    if (!cpItems.length || G.screen !== 'play') return;
    const fwdX = -Math.sin(G.camYaw), fwdZ = -Math.cos(G.camYaw);
    const viewB = Math.atan2(fwdX, -fwdZ); // 북 = -Z, 동 = +X
    const HALF = 1.08;
    for (let i = 0; i < cpItems.length; i++) {
      const it = cpItems[i]; let bearing = it.bearing, op = 1;
      if (it.ref) {
        let wx, wz, vis = true;
        if (it.ref.track) { const tg = trackingTarget(); if (!tg) { it.el.style.opacity = '0'; continue; } wx = tg.x; wz = tg.z; }
        else if (it.ref.seal != null) { const sl = world.seals[it.ref.seal]; if (sl.active) vis = false; wx = sl.worldX; wz = sl.worldZ; it.el.classList.toggle('done', !!sv.seals[it.ref.seal]); }
        else if (it.ref.stele != null) { const stl = world.steles[it.ref.stele]; wx = stl.x; wz = stl.z; }
        else { wx = it.ref.x; wz = it.ref.z; }
        if (!vis) { it.el.style.opacity = '0'; continue; }
        const dx = wx - G.pos.x, dz = wz - G.pos.z, dist = Math.hypot(dx, dz);
        if (dist < 3.2) { it.el.style.opacity = '0'; continue; }
        bearing = Math.atan2(dx, -dz); op = clamp(1.15 - dist / 150, 0.4, 1);
      }
      const rel = angDiff(bearing, viewB);
      if (Math.abs(rel) > HALF) { it.el.style.opacity = '0'; continue; }
      it.el.style.left = (50 + (rel / HALF) * 50).toFixed(2) + '%';
      it.el.style.opacity = String((op * (1 - Math.pow(Math.abs(rel) / HALF, 4))).toFixed(2));
    }
  }

  /* ───────── NPC 머리 위 SVG 퀘스트 표식 (v2.0) ───────── */
  let npcMarks = [];
  function initNpcMarks() {
    const box = $('#npc-marks'); if (!box) return; npcMarks = [];
    ['elder', 'muna', 'yasin'].forEach((id) => {
      const el = document.createElement('div'); el.className = 'nmark'; el.dataset.npc = id;
      el.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-mark-bang"/></svg>';
      box.appendChild(el); npcMarks.push({ el, id, use: el.firstElementChild.firstElementChild, mark: '' });
    });
  }
  function npcMarkState(id) {
    const qs = (NPCS[id].quests || []).map((q) => qState(q));
    if (qs.indexOf('ready') >= 0) return 'ready';
    if (qs.indexOf('available') >= 0) return 'avail';
    if (qs.indexOf('active') >= 0) return 'active';
    return '';
  }
  function updateNpcMarks() {
    if (!npcMarks.length || !world.npcs) return;
    const show = G.screen === 'play' && !cutState && !G.modal;
    for (const m of npcMarks) {
      const n = world.npcs[m.id]; if (!n) { m.el.classList.remove('on'); continue; }
      const mk = show ? npcMarkState(m.id) : '';
      const d = Math.hypot(n.x - G.pos.x, n.z - G.pos.z);
      if (!mk || d > 34) { if (m.mark) { m.el.classList.remove('on'); m.mark = ''; } continue; }
      _v.set(n.x, n.y + n.markY + 0.25, n.z).project(camera);
      if (_v.z > 1 || _v.z < -1) { m.el.classList.remove('on'); continue; }
      const sx = (_v.x * 0.5 + 0.5) * VW, sy = (-_v.y * 0.5 + 0.5) * VH;
      if (sx < -30 || sx > VW + 30 || sy < -30 || sy > VH + 30) { m.el.classList.remove('on'); continue; }
      if (m.mark !== mk) { m.mark = mk; m.use.setAttribute('href', mk === 'ready' ? '#i-mark-ask' : (mk === 'avail' ? '#i-mark-bang' : '#i-mark-dot')); m.el.classList.toggle('ready', mk === 'ready'); }
      m.el.style.transform = 'translate(' + Math.round(sx) + 'px,' + Math.round(sy) + 'px)';
      m.el.classList.add('on');
      m.el.style.opacity = String(clamp(1.25 - d / 40, 0.4, 1).toFixed(2));
    }
  }

  /* ───────── 초기화 ───────── */
  const LORE = [
    '태양이 둘이었던 시절, 사구는 강을 품었다.',
    '모래는 모든 발자국을 지우고, 바람은 모든 이름을 부른다.',
    '오아시스의 불은 꺼지지 않는다 — 돌아오는 자가 있는 한.',
    '유적은 잊혀진 것이 아니라, 아직 명령을 기다리는 것이다.',
    '물 한 통과 망토 한 벌이면 사구를 건널 수 있다.',
    '두 태양이 함께 질 때, 진짜 순례가 시작된다.',
  ];
  const IS_TOUCH = (('ontouchstart' in window) || (navigator.maxTouchPoints || 0) > 0);
  function initCore() {
    canvas = $('#gl');
    renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false });
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.74;
    renderer.setClearColor(0x2c6ba6, 1);
    scene = new T.Scene();
    camera = new T.PerspectiveCamera(54, 1, 0.1, 950);
    world = KW.buildWorld(scene);
    sv = loadSave() || freshSave();
    G.time = sv.time || 'day';
    applySettingsToAudio();
    bindUI();
    initCompass();
    initNpcMarks();
    initEnemyBars();
    if (!IS_TOUCH) { const pr = $('#prompt'); if (pr) pr.classList.add('show-key'); }
    resize();
    window.addEventListener('resize', resize);
    if (!canvas.__ctxH) {
      canvas.__ctxH = true;
      canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); window.__ctxLost = (window.__ctxLost || 0) + 1; (window.__ctxLog = window.__ctxLog || []).push('lost@' + Math.round(performance.now())); try { if (G.screen === 'play') { sv.pos = { x: G.pos.x, z: G.pos.z, yaw: G.yaw }; sv.hp = Math.max(1, Math.round(G.hp)); sv.time = G.time; localStorage.setItem(SAVE_KEY, JSON.stringify(sv)); sessionStorage.setItem('kalima.resume', '1'); } } catch (err) {} });
      const recover = () => {
        (window.__ctxLog = window.__ctxLog || []).push('restored@' + Math.round(performance.now())); window.__ctxRestored = (window.__ctxRestored || 0) + 1;
        try {
          // r128은 컨텍스트 복구 뒤 텍스처·지오메트리 버퍼를 자동 재업로드하지 않아 검게 남는다 — 전부 다시 올린다
          for (const k in world.tex) { const t = world.tex[k]; if (t && t.isTexture) t.needsUpdate = true; }
          scene.traverse((o) => {
            if (o.isMesh || o.isSprite || o.isPoints) {
              if (o.geometry && o.geometry.dispose) o.geometry.dispose();
              const ms = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
              ms.forEach((m) => { m.needsUpdate = true; if (m.map && m.map.isTexture) m.map.needsUpdate = true; });
            }
          });
          renderer.shadowMap.needsUpdate = true;
          applyQuality(sv.settings.quality || 'mid');
          if (G.screen === 'play') ribbon('화면을 다시 그렸어요', '사구가 잠시 숨을 고른 뒤 돌아왔어요', 'i-eye');
        } catch (err) { window.__ctxErr = String(err && err.stack || err); }
        setTimeout(() => { try { for (const k in world.tex) { const t = world.tex[k]; if (t && t.isTexture) t.needsUpdate = true; } applyQuality(sv.settings.quality || 'mid'); } catch (err) { window.__ctxErr = String(err && err.stack || err); } }, 400);
        // r128은 복구 후 일부 재질이 검게 남는다 — 상태를 저장해 두고 깨끗하게 다시 시작한다
        try { if (sessionStorage.getItem('kalima.resume')) { setTimeout(() => location.reload(), 80); return; } } catch (err) {}
      };
      canvas.addEventListener('webglcontextrestored', recover);
    }
    setHero(sv.char || 'karin');
    setScreen('title', true);
    applyQuality(sv.settings.quality || 'mid');
    refreshTitle();
    requestAnimationFrame(frame);
  }
  /* ───────── 로딩 화면 팁 · 세계관 · 잡담 자동 회전 ───────── */
  const LOAD_TIPS = [
    { k: '팁', t: '공격을 세 번 이어 누르면 캐릭터마다 다른 마무리 일격이 나가요.' },
    { k: '팁', t: '모닥불에서 쉬면 체력이 채워지고 현재 진행이 자동으로 저장돼요.' },
    { k: '팁', t: '우측 화면을 끌면 시점이 돌아가고, PC에선 화면을 클릭하면 마우스로 둘러볼 수 있어요.' },
    { k: '팁', t: '기력이 25 이상 모이면 캐릭터 고유 기술을 쓸 수 있어요.' },
    { k: '팁', t: '하늘로 솟은 빛기둥을 따라가면 아직 깨우지 않은 봉인을 찾을 수 있어요.' },
    { k: '팁', t: '스태미나가 남아 있을 때 Shift를 누르고 있거나 조이스틱을 끝까지 밀면 더 빠르게 달려요.' },
    { k: '팁', t: '회피는 잠깐 무적이에요. 큰 공격이 날아오면 타이밍을 맞춰 흘려 보내세요.' },
    { k: '팁', t: '남쪽 유적의 정예 파수꾼은 아주 강해요. 준비가 됐을 때 도전해요.' },
    { k: '세계관', t: '두 태양 중 하나가 저물어도, 모래 밑의 열기는 밤새 식지 않습니다.' },
    { k: '세계관', t: '행상인은 세상의 끝이 아니라, 봉인이 꺼져 가는 길목마다 좌판을 폅니다.' },
    { k: '세계관', t: '고대 비석 세 기에는 사구의 시작과 끝이 조각되어 있습니다.' },
    { k: '세계관', t: '봉인이 잠들면 유적의 파수꾼도 함께 잠듭니다. 지금은 그들이 깨어 있는 중이지요.' },
    { k: '잡담', t: '사막에 오래 서 있으면 신발에 모래가 들어올 것 같죠. 걱정 마세요, 이건 게임이니까요.' },
    { k: '잡담', t: '파수꾼은 친절하지 않습니다. 대화 대신 태양탄으로 인사하는 편이에요.' },
    { k: '잡담', t: '행상인의 주전자는 늘 비어 있습니다. 물은 사구에서 제일 비싼 물건이니까요.' },
    { k: '잡담', t: '모닥불 옆에 앉아 있으면 가끔, 정말로 쉬고 싶어집니다.' },
  ];
  let tipTimer = 0, tipIdx = -1;
  function showLoadTip(i) {
    const kEl = $('#ld-tip-k'), tEl = $('#ld-tip-t'); if (!kEl || !tEl) return;
    tipIdx = ((i % LOAD_TIPS.length) + LOAD_TIPS.length) % LOAD_TIPS.length;
    const tip = LOAD_TIPS[tipIdx];
    tEl.classList.remove('on');
    setTimeout(() => { const k2 = $('#ld-tip-k'), t2 = $('#ld-tip-t'); if (!k2 || !t2 || !tipTimer) return; k2.textContent = tip.k; t2.textContent = tip.t; t2.classList.add('on'); }, 110);
  }
  function advanceLoadTip() { if (!tipTimer) return; if (KA.sfx) KA.sfx('ui', { p: 0.5 }); showLoadTip(tipIdx + 1); if (tipTimer) { clearInterval(tipTimer); tipTimer = setInterval(() => { showLoadTip(tipIdx + 1); }, 2200); } }
  function startLoadingTips() {
    if (tipTimer) return;
    tipTimer = setInterval(() => { showLoadTip(tipIdx + 1); }, 2200);
    showLoadTip(0);
  }
  function stopLoadingTips() { if (tipTimer) { clearInterval(tipTimer); tipTimer = 0; } }
  async function boot() {
    const fill = $('#ld-fill'), pct = $('#ld-pct'), step = $('#ld-step'), el = $('#loading');
    if (el) el.addEventListener('pointerdown', () => { if (tipTimer) advanceLoadTip(); });
    startLoadingTips();
    G.loading = { p: 4, t: '사구의 지도를 펼치는 중' };
    const setLoad = (p, t) => { G.loading = { p, t: t || (G.loading && G.loading.t) }; if (fill) fill.style.width = p + '%'; if (pct) pct.textContent = Math.round(p) + '%'; if (t && step) step.textContent = t; };
    const nf = (ms) => new Promise((r) => requestAnimationFrame(() => setTimeout(r, ms == null ? 0 : ms)));
    setLoad(8, '사구의 지도를 펼치는 중'); await nf(40); await nf(30);
    setLoad(20, '서체를 불러오는 중');
    try { await Promise.race([Promise.all([document.fonts.load('700 32px "Gowun Batang"'), document.fonts.load('400 15px "IBM Plex Sans KR"'), document.fonts.load('700 20px "Barlow Condensed"')]), new Promise((r) => setTimeout(r, 1100))]); } catch (e) {}
    setLoad(36, '모래와 바람을 빚는 중'); await nf(30);
    initCore();
    setLoad(68, '모닥불을 피우는 중'); await nf(30);
    try { renderer.render(scene, camera); } catch (e) {}
    setLoad(84, '악기를 조율하는 중');
    await Promise.race([new Promise((res) => { const t0 = performance.now(); const chk = () => { let n = 0; try { const rs = KA.state().readyStates; n = Object.values(rs).filter((v) => v >= 2).length; } catch (e) {} if (n >= 4 || performance.now() - t0 > 1500) res(); else setTimeout(chk, 80); }; chk(); }), new Promise((r) => setTimeout(r, 1700))]);
    setLoad(100, '준비 완료'); await nf(60); await new Promise((r) => setTimeout(r, 280));
    stopLoadingTips();
    if (el) { el.classList.add('done'); setTimeout(() => { el.style.display = 'none'; }, 760); }
    G.ready = true; window.__ready = true;
    try { if (sessionStorage.getItem('kalima.resume')) { sessionStorage.removeItem('kalima.resume'); const s2 = loadSave(); if (s2 && s2.started) { setTimeout(() => { try { continueFlow(); } catch (err) {} }, 200); } } } catch (err) {}
  }
  function resize() {
    VW = window.innerWidth; VH = window.innerHeight;
    renderer.setSize(VW, VH, false);
    camera.aspect = VW / VH; camera.updateProjectionMatrix();
    document.body.classList.toggle('portrait', VH > VW);
  }

  function applySettingsToAudio() {
    const s = sv.settings;
    KA.setSettings({ ostOn: s.ostOn, ostVol: s.ostVol, sfxOn: s.sfxOn, sfxVol: s.sfxVol });
  }
  function applyQuality(q) {
    // 레티나·모바일 고해상도: 보통/높음은 픽셀 비율 2까지 실제 해상도로 그린다 (낮음만 1.0)
    const Q = { low: { pr: 1.0, shadow: false, size: 256 }, mid: { pr: 2, shadow: true, size: 1024 }, high: { pr: 2, shadow: true, size: 2048 } }[q] || { pr: 2, shadow: true, size: 1024 };
    G.quality = q; sv.settings.quality = q;
    const pr = Math.min(window.devicePixelRatio || 1, Q.pr);
    renderer.setPixelRatio(pr);
    renderer.shadowMap.enabled = !!Q.shadow;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    world.lights.sun.castShadow = !!Q.shadow;
    const smap = world.lights.sun.shadow;
    if (smap.mapSize.x !== Q.size) { smap.mapSize.set(Q.size, Q.size); if (smap.map) { smap.map.dispose(); smap.map = null; } }
    scene.traverse((o) => { if (o.isMesh && o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach((m) => { m.needsUpdate = true; }); } });
    resize();
  }

  /* ───────── 주인공 ───────── */
  function disposeObj(root) {
    if (!root) return;
    root.traverse((o) => {
      if (o.geometry && o.geometry.dispose) o.geometry.dispose();
      const ms = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
      ms.forEach((m) => { if (m && m.dispose && !(m.userData && m.userData.shared)) m.dispose(); }); // 공유 텍스처(world.tex)·공유 잉크 재질은 건드리지 않는다
    });
  }
  function setHero(kind) {
    if (G.hero) { scene.remove(G.hero.g); disposeObj(G.hero.g); G.hero = null; }
    G.heroKey = kind; G.hero = KC.buildHero(kind);
    G.hero.g.visible = true;
    scene.add(G.hero.g);
    // 화면별 무대 위치 (선택 화면에서 캐릭터를 바꿔도 같은 사구 위에 서도록)
    if (G.screen === 'select') { G.hero.g.position.set(SELECT_STAGE.x, selectStageY(), SELECT_STAGE.z); G.hero.g.rotation.y = SELECT_STAGE.ry; }
    else if (G.screen === 'title') { G.hero.g.position.set(3.7, KW.DUNE.h(3.7, 5.5), 5.5); G.hero.g.rotation.y = -2.2; }
    else if (G.screen === 'play') { G.hero.g.position.copy(G.pos); G.hero.g.rotation.y = G.yaw; }
    applyDye();
    refreshHeroDerived();
  }
  function applyDye() {
    const d = DYES.find((x) => x.id === sv.dye) || DYES[0];
    const base = G.hero.def.cloak;
    G.hero.setCloakColor(d.hex == null ? base : d.hex);
  }
  function applyWeaponSkin() {
    if (!G.hero || !G.hero.setBladeColor) return;
    const w = WEAPONS[sv.equip.weapon] || WEAPONS.base;
    G.hero.setBladeColor(w.blade, w.glow);
  }
  function computeStats(def, s) {
    const w = WEAPONS[s.equip.weapon] || WEAPONS.base;
    const am = AMULETS[s.equip.amulet] || {};
    const rl = RELICS[s.equip.relic] || {};
    const sk = s.skills;
    const hp = Math.round(def.hp + (s.lv - 1) * 10 + sk.guard[0] * 25 + (am.hp || 0) + (rl.hp || 0));
    const atk = def.atk + (s.lv - 1) * 1.5 + s.upgrade * 3 + (w.atk || 0) + (am.atk || 0) + (rl.atk || 0) + sk.blade[0] * 3;
    const crit = Math.min(0.75, def.crit + sk.blade[1] * 0.05 + (w.crit || 0));
    const dmgTake = Math.max(0.35, def.dmgTake * (1 - Math.min(0.6, sk.guard[1] * 0.08 + (w.def || 0) + (am.def || 0) + (rl.def || 0))));
    const speedMul = 1 + sk.wind[0] * 0.06 + (am.speed || 0);
    const maxSt = 100 + sk.wind[1] * 25;
    const sprintCost = 15 * (1 - sk.wind[1] * 0.25);
    const stRegen = def.speed * 2.6 * (1 + (am.stRegen || 0));
    const dodgeCost = Math.max(6, def.dodgeCost - sk.wind[2] * 5);
    const dodgeIframe = 0.4 + sk.wind[2] * 0.12;
    const enRegen = def.energyRegen + sk.guard[2] * 2 + (am.enRegen || 0) + (rl.enRegen || 0);
    const maxEn = 100 + (am.en || 0);
    const potionHeal = Math.round(45 * (1 + sk.guard[2] * 0.5));
    const comboFin = 1 + sk.blade[2] * 0.2;
    const rangeAdd = (w.range || 0);
    const solBoost = (am.solBoost || 0);
    return { hp, atk, crit, dmgTake, speedMul, maxSt, sprintCost, stRegen, dodgeCost, dodgeIframe, enRegen, maxEn, potionHeal, comboFin, rangeAdd, solBoost, w, am, rl, sk };
  }
  function refreshHeroDerived() {
    const def = G.hero.def; G.lv = sv.lv;
    const st = computeStats(def, sv); G.stats = st;
    G.maxHp = st.hp; G.atk = st.atk; G.crit = st.crit; G.dmgTake = st.dmgTake; G.speedMul = st.speedMul; G.maxSt = st.maxSt; G.maxEn = st.maxEn;
    G.enRegen = st.enRegen; G.dodgeCost = st.dodgeCost; G.dodgeIframe = st.dodgeIframe; G.potionHeal = st.potionHeal; G.comboFin = st.comboFin; G.rangeAdd = st.rangeAdd; G.solBoost = st.solBoost;
    G.sprintCost = st.sprintCost; G.stRegen = st.stRegen;
    if (G.screen !== 'play') { G.hp = G.maxHp; G.st = G.maxSt; G.en = G.maxEn; }
    else { G.hp = Math.min(G.hp, G.maxHp); G.st = Math.min(G.st, G.maxSt); G.en = Math.min(G.en, G.maxEn); }
    applyWeaponSkin();
  }
  function xpNeed(lv) { return 70 + (lv - 1) * 55; }
  function gainSol(n) { const v = Math.max(0, Math.round(n * (1 + (G.solBoost || 0)))); sv.solarite += v; return v; }

  /* ───────── 화면 전환 ───────── */
  function setScreen(name, instant) {
    if (name !== 'play' && document.pointerLockElement) { try { document.exitPointerLock(); } catch (err) {} }
    G.screen = name;
    document.body.dataset.screen = name;
    G.atkSt = null; G.skSt = null; G.dodgeSt = null; G.hurtT = 0;
    hideAllModals();
    if (name === 'title') {
      world.setTime('day', true);
      G.hero.g.position.set(3.7, KW.DUNE.h(3.7, 5.5), 5.5); G.hero.g.rotation.y = -2.2;
      G.orbitA = 4.36;
      KA.setPool('dunes');
      clearEnemies();
    } else if (name === 'select') {
      world.setTime('day', true);
      G.hero.g.position.set(SELECT_STAGE.x, selectStageY(), SELECT_STAGE.z); G.hero.g.rotation.y = SELECT_STAGE.ry;
      G.selA = 0.4;
      KA.setPool('ruins');
      clearEnemies();
      refreshSelect();
    } else if (name === 'play') {
      world.setTime(G.time, true);
      applyWorldState();
      buildEnemies();
      const sp = sv.pos && isFinite(sv.pos.x) ? sv.pos : { x: 1.0, z: 11.6 };
      G.pos.set(sp.x, KW.DUNE.h(sp.x, sp.z), sp.z); G.yaw = sv.pos && isFinite(sv.pos.yaw) ? sv.pos.yaw : Math.atan2(0.5 - 1.0, 3.2 - 11.6);
      G.hp = clamp(sv.hp == null ? G.maxHp : sv.hp, 1, G.maxHp); G.st = G.maxSt; G.en = G.maxEn;
      G.camYaw = G.yaw + Math.PI; G.camPitch = 0.42; G.camDist = 6.6; G.camBoom = 6.6;
      G.deadT = 0; G.deadShown = false; G.combatT = 0; G.hitstop = 0; G.camPunch = 0; G.iframeT = 1.2; G.vel.set(0, 0, 0);
      G.airY = 0; G.vy = 0; G.onGround = true; G.sprint = false; G.skDash = null; G.landT = 0; G.fov = 54;
      $('#death').classList.remove('on');
      G.zone = zoneAt(G.pos.x, G.pos.z); G.zoneT = 1.9; G.zoneShownAt = -99;
      KA.setPool('dunes');
      updateHud();
    }
  }
  function applyWorldState() {
    for (let i = 0; i < 3; i++) { const s = world.seals[i]; s.active = !!sv.seals[i]; }
    world.setTime(G.time, true);
  }

  /* ───────── 적 ───────── */
  const HOME_R = 13;
  function clearEnemies() {
    G.enemies.forEach((e) => { scene.remove(e.obj.g); disposeObj(e.obj.g); });
    G.enemies = [];
    G.projs.forEach((p) => scene.remove(p.sp)); G.projs = [];
    G.slashes.forEach((s) => scene.remove(s.mesh)); G.slashes = [];
  }
  function buildEnemies() {
    clearEnemies();
    const defs = ENEMY_DEFS;
    for (let i = 0; i < defs.length; i++) {
      const d = defs[i];
      const obj = d.kind === 'drone' ? KC.buildDrone() : (d.kind === 'elite' ? KC.buildElite() : KC.buildSoldier());
      const y = KW.DUNE.h(d.x, d.z);
      obj.g.position.set(d.x, y, d.z);
      scene.add(obj.g);
      const maxHp = d.kind === 'drone' ? 52 : (d.kind === 'elite' ? 640 : 86);
      const radius = d.kind === 'elite' ? 1.65 : 0.85;
      const e = { id: i, kind: d.kind, x: d.x, z: d.z, y, hx: d.x, hz: d.z, yaw: d.kind === 'elite' ? Math.PI : Math.random() * 6.28, hp: maxHp, maxHp, ghost: maxHp, radius,
        state: 'idle', t: 0, cool: Math.random() * 1.5, dead: false, respawn: 0, obj, phase: Math.random() * 6, move: 0, flash: 0, kb: new T.Vector3(), wind: 0, hitT: 0,
        barH: (obj.height || 2) + 0.4, baseScale: d.kind === 'elite' ? 2.1 : 1 };
      G.enemies.push(e);
    }
    G.enemiesBuilt = true;
  }
  function enemyShowBar(e) { return e.hp < e.maxHp && !e.dead; }

  function updateEnemies(dt) {
    const p = G.pos;
    for (let i = 0; i < G.enemies.length; i++) {
      const e = G.enemies[i], o = e.obj;
      // 부활
      if (e.dead) {
        e.respawn -= dt;
        if (e.respawn <= 0) { e.dead = false; e.hp = e.maxHp; e.ghost = e.maxHp; e.x = e.hx; e.z = e.hz; e.state = 'idle'; e.cool = 1.5; o.g.visible = true; o.g.scale.setScalar(e.baseScale || 1); o.g.rotation.set(0, 0, 0); e.obj.g.position.set(e.x, KW.DUNE.h(e.x, e.z), e.z); if (e.kind === 'elite') G.eliteGhost = 1; }
        continue;
      }
      const dx = p.x - e.x, dz = p.z - e.z, dist = Math.hypot(dx, dz);
      const tx = dx / (dist || 1), tz = dz / (dist || 1);
      let wantMove = 0, dirx = 0, dirz = 0;
      const aggroR = e.home === 'field' ? 12 : (e.kind === 'elite' ? 18 : 15);
      if (G.screen === 'play' && G.deadT <= 0 && dist < aggroR) { if (e.state === 'idle') e.state = 'chase'; if (e.home !== 'field') G.combatT = Math.max(G.combatT, 1.2); }
      if (e.state !== 'idle' && dist > 30) { e.state = 'return'; }
      if (e.state === 'chase' || e.state === 'return' || e.state === 'wind') {
        // 이동
        if (e.state === 'return') {
          const hx = e.hx - e.x, hz = e.hz - e.z, hd = Math.hypot(hx, hz);
          if (hd < 1.2) { e.state = 'idle'; e.hp = e.maxHp; } else { dirx = hx / hd; dirz = hz / hd; wantMove = 1; }
        } else if (e.kind === 'drone') {
          // 드론은 6~9 거리 유지
          if (dist > 8.5) { dirx = tx; dirz = tz; wantMove = 1; }
          else if (dist < 4.2) { dirx = -tx; dirz = -tz; wantMove = 0.8; }
          if (e.state === 'chase' && e.cool <= 0 && dist < 14) { e.state = 'wind'; e.t = 0; }
        } else if (e.kind === 'elite') {
          if (dist > 4.1) { dirx = tx; dirz = tz; wantMove = 1; }
          if (e.state === 'chase' && e.cool <= 0 && dist < 6.3) { e.state = 'wind'; e.t = 0; }
        } else {
          if (dist > 2.25) { dirx = tx; dirz = tz; wantMove = 1; }
          if (e.state === 'chase' && e.cool <= 0 && dist < 3.3) { e.state = 'wind'; e.t = 0; }
        }
      }
      if (e.state === 'wind') {
        const windDur = e.kind === 'drone' ? 0.72 : (e.kind === 'elite' ? 0.9 : 0.55);
        e.t += dt; e.wind = clamp(e.t / windDur, 0, 1);
        e.yaw += angDiff(Math.atan2(tx, tz), e.yaw) * Math.min(1, dt * 6);
        if (e.t >= windDur) { enemyStrike(e, dist, tx, tz); e.state = 'chase'; e.cool = e.kind === 'drone' ? 2.3 : (e.kind === 'elite' ? 2.4 : 1.5); e.wind = 0; }
      } else {
        e.wind = Math.max(0, e.wind - dt * 4);
        e.cool -= dt;
        if (wantMove > 0) {
          const sp = e.kind === 'drone' ? 3.1 : (e.kind === 'elite' ? 2.7 : 3.5);
          e.x += dirx * sp * wantMove * dt; e.z += dirz * sp * wantMove * dt;
          e.yaw += angDiff(Math.atan2(dirx, dirz), e.yaw) * Math.min(1, dt * 5);
          e.move = lerp(e.move, wantMove, Math.min(1, dt * 8));
        } else e.move = lerp(e.move, 0, Math.min(1, dt * 8));
        if (e.state === 'chase' && dist > 26) e.state = 'return';
        if (e.state === 'idle' && dist < 12) { e.yaw += angDiff(Math.atan2(tx, tz), e.yaw) * Math.min(1, dt * 2.5); }
      }
      // 넉백 감쇠
      if (e.kb.lengthSq() > 0.001) { e.x += e.kb.x * dt; e.z += e.kb.z * dt; e.kb.multiplyScalar(Math.max(0, 1 - dt * 7)); }
      // 충돌(플레이어·적)로 밀려나지 않게 최소 거리
      const minD = e.kind === 'elite' ? 2.5 : 1.3;
      if (dist < minD && !e.dead && G.deadT <= 0) { e.x -= tx * (minD - dist) * 0.5; e.z -= tz * (minD - dist) * 0.5; }
      if (e.ghost < e.hp) e.ghost = e.hp; else if (e.ghost > e.hp) e.ghost = Math.max(e.hp, e.ghost - e.maxHp * 0.28 * dt);
      // 월드 경계
      const rr = Math.hypot(e.x, e.z); if (rr > KW.WORLD_R - 4) { e.x *= (KW.WORLD_R - 4) / rr; e.z *= (KW.WORLD_R - 4) / rr; }
      // 지형 밀착
      const gy = KW.DUNE.h(e.x, e.z);
      e.y = gy; o.g.position.set(e.x, gy, e.z); o.g.rotation.y = e.yaw;
      o.g.visible = G.screen === 'play' && dist < 95 && !e.dead;
      e.flash = Math.max(0, e.flash - dt * 4);
      e.hitT = Math.max(0, e.hitT - dt);
      e.phase = (e.phase || 0) + dt * (2.2 + e.move * 4.2) * (e.move > 0.05 ? 1 : 0.0);
      o.animate(dt, G.t + e.id * 1.3, { move: e.move, phase: e.phase, wind: e.wind, flash: e.flash });
    }
  }
  function enemyStrike(e, dist, tx, tz) {
    if (e.kind === 'drone') {
      // 에너지탄 발사
      spawnProjectile({ x: e.x + tx * 0.6, y: KW.DUNE.h(e.x, e.z) + 1.5, z: e.z + tz * 0.6, vx: tx * 10.5, vy: 0, vz: tz * 10.5, life: 2.2, dmg: 10, from: 'enemy', color: 0xff8a3a, size: 1.0 });
      KA.sfx('enemyShoot', { p: 0.8 });
    } else if (e.kind === 'elite') {
      // 정예의 큰 내려베기 (사거리 6.4, 넓은 부채꼴)
      if (dist < 6.5) {
        KA.sfx('heavySwing', { p: 0.95 }); KA.sfx('heavy', { p: 0.7 });
        const ey = KW.DUNE.h(e.x, e.z);
        addSlash(e.x, ey + 0.2, e.z, e.yaw, 2.3, 5.8, 0xff6a3a, 0.34, 2.3);
        if (G.deadT <= 0 && G.iframeT <= 0 && Math.abs(angDiff(Math.atan2(tx, tz), e.yaw + Math.PI)) < 1.45) damagePlayer(25, e.x, e.z);
        G.shake = Math.max(G.shake, 0.5);
      } else { KA.sfx('heavySwing', { p: 0.5 }); }
      e.x += tx * 1.1; e.z += tz * 1.1;
    } else {
      // 근접 일격 (사거리 3.2, 부채꼴)
      if (dist < 3.3) {
        KA.sfx('heavySwing', { p: 0.7 });
        addSlash(e.x, KW.DUNE.h(e.x, e.z), e.z, e.yaw, 1.6, 2.9, 0xff7a3a, 0.26);
        if (G.deadT <= 0 && G.iframeT <= 0 && Math.abs(angDiff(Math.atan2(tx, tz), e.yaw + Math.PI)) < 1.2) {
          damagePlayer(16, e.x, e.z);
        }
      } else { KA.sfx('heavySwing', { p: 0.45 }); }
      // 전방 돌진
      e.x += tx * 0.6; e.z += tz * 0.6;
    }
  }

  /* ───────── 데미지 · 피해 ───────── */
  function damagePlayer(dmg, fx, fz) {
    if (G.deadT > 0 || G.iframeT > 0 || G.screen !== 'play') return;
    const real = Math.max(1, Math.round(dmg * (G.dmgTake != null ? G.dmgTake : G.hero.def.dmgTake)));
    G.hp -= real; G.iframeT = 0.7; G.hurtT = 0.35; G.shake = Math.max(G.shake, 0.5);
    KA.sfx('hurt', { p: 0.8 });
    const px = G.pos.x, pz = G.pos.z; const dx = px - fx, dz = pz - fz, d = Math.hypot(dx, dz) || 1;
    G.vel.x += (dx / d) * 5.5; G.vel.z += (dz / d) * 5.5;
    addDmgNum(px, KW.DUNE.h(px, pz) + 1.9, pz, '-' + real, 'hurt');
    updateHud();
    if (G.hp <= 0) { G.hp = 0; playerDown(); }
  }
  function playerDown() {
    G.deadT = 999; G.deadShown = false; G.atkSt = null; G.skSt = null; G.dodgeSt = null; G.vel.set(0, 0, 0);
    KA.sfx('seal', { p: 0.55 });
    setTimeout(() => { if (G.deadT > 0 && G.screen === 'play') { const d = $('#death'); if (d) d.classList.add('on'); G.deadShown = true; } }, 480);
  }
  function reviveAtCamp() {
    if (G.deadT <= 0 || G.screen !== 'play') return;
    // 잃는 것은 일부뿐 — 솔라라이트 15%, 현재 경험치 15% (레벨은 그대로)
    const lostSol = Math.floor(sv.solarite * 0.15), lostXp = Math.floor(sv.xp * 0.15);
    sv.solarite -= lostSol; sv.xp -= lostXp;
    G.pos.set(1.0, KW.DUNE.h(1.0, 5.6), 5.6); G.yaw = Math.atan2(0.5 - 1.0, 3.2 - 5.6); G.camYaw = G.yaw + Math.PI; G.camPitch = 0.42;
    G.hp = G.maxHp; G.st = G.maxSt; G.en = G.maxEn; G.iframeT = 2.2; G.deadT = 0; G.deadShown = false; G.combatT = 0; G.airY = 0; G.vy = 0; G.onGround = true; G.skDash = null;
    G.enemies.forEach((e) => { if (!e.dead) { e.x = e.hx; e.z = e.hz; e.state = 'idle'; e.hp = e.maxHp; e.kb.set(0, 0, 0); } });
    $('#death').classList.remove('on');
    sv.pos = { x: G.pos.x, z: G.pos.z, yaw: G.yaw }; sv.hp = G.hp; saveNow(); updateHud();
    ribbon('모닥불에서 깨어났어요', (lostSol || lostXp) ? ('솔라라이트 -' + lostSol + ' · 경험치 -' + lostXp) : '여정은 이어져요', 'i-flame');
    KA.sfx('quest', { p: 0.6 });
  }
  function quickTravelCamp() {
    G.pos.set(1.0, KW.DUNE.h(1.0, 5.6), 5.6); G.yaw = Math.atan2(0.5 - 1.0, 3.2 - 5.6); G.camYaw = G.yaw + Math.PI; G.camPitch = 0.42; G.vel.set(0, 0, 0);
    G.enemies.forEach((e) => { if (!e.dead && e.home !== 'field') { e.x = e.hx; e.z = e.hz; e.state = 'idle'; } });
    G.combatT = 0; G.iframeT = 1.5; G.airY = 0; G.vy = 0; G.onGround = true; G.skDash = null;
    sv.pos = { x: G.pos.x, z: G.pos.z, yaw: G.yaw }; saveNow(); updateHud();
    ribbon('모닥불로 귀환', '오아시스 전초기지 · 불이 너를 반겨요', 'i-flame');
  }
  function hurtEnemy(e, dmg, dirx, dirz, kb, big) {
    if (e.dead) return;
    e.hp -= dmg; e.flash = 1; e.hitT = 0.3;
    e.kb.x += dirx * kb; e.kb.z += dirz * kb;
    if (e.state === 'idle') e.state = 'chase';
    if (e.home !== 'field') G.combatT = Math.max(G.combatT, 2.2);
    const y = e.y + (e.obj.hitY || (e.kind === 'drone' ? 1.5 : 1.4));
    addDmgNum(e.x, y, e.z, String(Math.round(dmg)), big ? 'crit' : 'hit');
    for (let i = 0; i < 8; i++) { const a = Math.random() * 6.28, sp = 2 + Math.random() * 4; world.fx.emit({ x: e.x, y, z: e.z, vx: Math.cos(a) * sp, vy: 1 + Math.random() * 3, vz: Math.sin(a) * sp, life: 0.4 + Math.random() * 0.3, size: 0.28, size1: 0.05, color: 0xffc060, op: 0.9, grav: 9 }); }
    if (e.hp <= 0) killEnemy(e);
  }
  function killEnemy(e) {
    e.dead = true; e.state = 'dead'; e.respawn = e.kind === 'elite' ? 150 : 42 + Math.random() * 10; e.hp = 0;
    e.obj.g.visible = false;
    const y = e.y + (e.obj.hitY || (e.kind === 'drone' ? 1.5 : 1.2));
    for (let i = 0; i < 22; i++) { const a = Math.random() * 6.28, sp = 3 + Math.random() * 7; world.fx.emit({ x: e.x, y, z: e.z, vx: Math.cos(a) * sp, vy: 2 + Math.random() * 5, vz: Math.sin(a) * sp, life: 0.6 + Math.random() * 0.5, size: 0.5, size1: 0.08, color: i % 3 ? 0xff9a3a : 0xffe0a0, op: 1, grav: 10 }); }
    world.fx.emit({ x: e.x, y, z: e.z, life: 0.35, size: 4.5, size1: 1.0, color: 0xffb050, op: 0.9 });
    KA.sfx('enemyDie', { p: 0.85 }); G.shake = Math.max(G.shake, 0.55);
    const gain = e.kind === 'drone' ? 26 : (e.kind === 'elite' ? 200 : 40), solBase = e.kind === 'drone' ? 3 + Math.floor(Math.random() * 3) : (e.kind === 'elite' ? 45 : 5 + Math.floor(Math.random() * 3));
    addXp(gain);
    const sol = gainSol(solBase); KA.sfx('coin', { p: 0.7 });
    if (e.kind === 'elite') { sv.eliteKills = (sv.eliteKills || 0) + 1; banner('유적의 거병을 쓰러뜨렸어요', '남쪽 봉인을 지키던 정예 파수꾼 · +' + sol + ' 솔라라이트'); toast('+' + sol + ' 솔라라이트 · 경험치 +' + gain); }
    else toast('+' + sol + ' 솔라라이트 · 경험치 +' + gain);
    sv.kills = Math.min(999, (sv.kills || 0) + 1);
    discoverMonster(e.kind);
    if (e.kind === 'drone' && Math.random() < 0.42) addMat('shard', 1);
    else if (e.kind === 'soldier' && Math.random() < 0.4) addMat('core', 1);
    else if (e.kind === 'elite') { addMat('core', 2); addMat('shard', 2); }
    refreshQuests();
    saveSoon(); updateHud();
  }
  function addXp(n) {
    sv.xp += n;
    while (sv.xp >= xpNeed(sv.lv)) { sv.xp -= xpNeed(sv.lv); sv.lv++; sv.sp = (sv.sp || 0) + 1; refreshHeroDerived(); G.hp = G.maxHp; G.en = G.maxEn; G.st = G.maxSt; banner('LV ' + sv.lv, '순례자의 힘이 한층 깊어졌어요 — 최대 체력과 공격력이 오르고, 수련점을 1 받았어요'); ribbon('레벨 ' + sv.lv, '최대 체력 · 공격력 상승 · 수련점 +1 (지금 ' + sv.sp + '점)', 'i-flare'); KA.sfx('levelup', { p: 0.85 }); for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28; world.fx.emit({ x: G.pos.x, y: G.pos.y + 0.2, z: G.pos.z, vx: Math.cos(a) * 2.5, vy: 2 + Math.random() * 4, vz: Math.sin(a) * 2.5, life: 1.0 + Math.random() * 0.5, size: 0.5, size1: 0.05, color: 0xffe08a, op: 0.95, grav: -1.5 }); } }
    updateHud();
  }

  /* ───────── 퀘스트 진행 · 재료 · 도감 (v2.0) ───────── */
  function addMat(id, n) {
    if (!MATS[id] || !n) return;
    sv.inv[id] = (sv.inv[id] || 0) + n;
    const m = MATS[id];
    ribbon(m.name + ' × ' + n, m.desc + ' · 지닌 수 ' + sv.inv[id], m.icon);
    KA.sfx('coin', { p: 0.55 });
    refreshQuests(); updateHud(); saveSoon();
  }
  function discoverMonster(kind) { if (sv.codex.monsters.indexOf(kind) < 0) sv.codex.monsters.push(kind); }
  function discoverLore(id) { if (sv.codex.lore.indexOf(id) < 0) sv.codex.lore.push(id); }
  function discoverRelic(id) { if (sv.codex.relics.indexOf(id) < 0) { sv.codex.relics.push(id); KA.sfx('quest', { p: 0.5 }); } }
  function qState(id) { return sv.quests[id] || 'locked'; }
  function refreshQuests() {
    for (const id of QUEST_ORDER) {
      if (sv.quests[id] === 'active') { const o = QUESTS[id].obj(sv); if (o.done) { sv.quests[id] = 'ready'; ribbon(QUESTS[id].title + ' — 완료할 수 있어요', QUESTS[id].giver === 'elder' ? '장로 할림에게 보고하기' : (QUESTS[id].giver === 'muna' ? '대장장이 무나에게 가져가기' : '기록관 야신에게 보여 주기'), 'i-scroll'); KA.sfx('quest', { p: 0.6 }); } }
    }
    if (sv.quests.m1 === 'done' && sv.quests.m2 === 'locked') sv.quests.m2 = 'available';
    if (sv.quests.m2 === 'done' && sv.quests.m3 === 'locked') sv.quests.m3 = 'available';
    if (!sv.tracked || qState(sv.tracked) === 'done' || qState(sv.tracked) === 'locked') {
      const next = QUEST_ORDER.find((id) => qState(id) === 'ready') || QUEST_ORDER.find((id) => qState(id) === 'active') || QUEST_ORDER.find((id) => qState(id) === 'available' && QUESTS[id].cat === 'main') || QUEST_ORDER.find((id) => qState(id) === 'available');
      if (next) sv.tracked = next;
    }
  }
  function acceptQuest(id) {
    const q = QUESTS[id]; if (!q || qState(id) !== 'available') return;
    sv.quests[id] = 'active';
    if (id === 'm2') sv.eliteKills = 0;
    if (id === 's1') sv.s1Mines = 0;
    sv.tracked = id; refreshQuests(); saveNow(); updateHud(); KA.sfx('quest', { p: 0.7 });
    ribbon('의뢰 수락 — ' + q.title, q.rewardText, 'i-scroll');
  }
  function grantReward(r) {
    if (r.k === 'sol') { const v = Math.round(r.n * (1 + (G.solBoost || 0))); sv.solarite += v; return '솔라라이트 +' + v; }
    if (r.k === 'mat') { sv.inv[r.id] = (sv.inv[r.id] || 0) + r.n; return MATS[r.id].name + ' × ' + r.n; }
    if (r.k === 'xp') { addXp(r.n); return '경험치 +' + r.n; }
    if (r.k === 'amulet') { if (sv.owned.amulets.indexOf(r.id) < 0) sv.owned.amulets.push(r.id); discoverRelic(r.id); return AMULETS[r.id].name; }
    if (r.k === 'relic') { if (sv.owned.relics.indexOf(r.id) < 0) sv.owned.relics.push(r.id); discoverRelic(r.id); return RELICS[r.id].name; }
    if (r.k === 'discount') { sv.smithDiscount = true; return '대장간 20% 할인'; }
    if (r.k === 'codexLore') { CODEX_LORE.forEach((l) => discoverLore(l.id)); return '도감 세계관 해금'; }
    return '';
  }
  function completeQuestById(id) {
    const q = QUESTS[id]; if (!q || qState(id) !== 'ready') return false;
    sv.quests[id] = 'done';
    const parts = q.rewards.map(grantReward).filter(Boolean);
    if (id === 'm1') { sv.questDone = true; discoverLore('ember'); discoverLore('drought'); }
    if (id === 'm3') { sv.chapter1 = true; discoverLore('twin'); }
    refreshHeroDerived(); refreshQuests(); saveNow(); updateHud();
    banner(q.title + ' — 완수', parts.join(' · ')); KA.sfx('quest', { p: 0.95 });
    return true;
  }

  /* ───────── 투사체 · 참격 이펙트 ───────── */
  function spawnProjectile(o) {
    const mat = new T.SpriteMaterial({ map: KW.tex.glow, color: o.color || 0xffd27a, transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false });
    const sp = new T.Sprite(mat); sp.position.set(o.x, o.y, o.z); sp.scale.set(o.size || 1, o.size || 1, 1); scene.add(sp);
    G.projs.push({ x: o.x, y: o.y, z: o.z, vx: o.vx, vy: o.vy || 0, vz: o.vz, life: o.life || 2, max: o.life || 2, dmg: o.dmg, from: o.from, radius: o.radius || 0.7, pierce: !!o.pierce, hitSet: {}, color: o.color || 0xffd27a, sp, size: o.size || 1, arc: o.arc || 0, homing: !!o.homing });
  }
  function addSlash(x, y, z, yaw, inner, outer, color, dur, arc, ink) {
    arc = arc || 1.9;
    const geo = new T.RingGeometry(inner, outer, 18, 1, 0, arc);
    const mat = new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.6, side: T.DoubleSide, blending: T.NormalBlending, depthWrite: false });
    const mesh = new T.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2; mesh.rotation.z = -yaw - arc / 2;
    mesh.position.set(x, y, z);
    scene.add(mesh);
    G.slashes.push({ mesh, t: 0, dur: dur || 0.22, outer, op0: 0.6 });
    // v2.5 · 얇은 먹선/황금 참격 잔상 — 참격 바깥 테두리를 따라 한 박자 늦게 사라지는 펜 획
    const tk = Math.min(0.075, Math.max(0.03, (outer - inner) * 0.22));
    const tgeo = new T.RingGeometry(Math.max(inner + 0.02, outer - tk), outer + tk * 0.35, 18, 1, 0, arc);
    const tcol = ink === 'gold' || dur >= 0.4 ? 0xffd88a : 0x2b1e16;
    const tmat = new T.MeshBasicMaterial({ color: tcol, transparent: true, opacity: 0.82, side: T.DoubleSide, blending: T.NormalBlending, depthWrite: false });
    const tmesh = new T.Mesh(tgeo, tmat);
    tmesh.rotation.x = -Math.PI / 2; tmesh.rotation.z = -yaw - arc / 2;
    tmesh.position.set(x, y - 0.01, z);
    scene.add(tmesh);
    G.slashes.push({ mesh: tmesh, t: 0, dur: (dur || 0.22) * 1.55, outer, op0: 0.82, trail: true });
  }
  function updateProjectiles(dt) {
    for (let i = G.projs.length - 1; i >= 0; i--) {
      const p = G.projs[i]; p.life -= dt;
      if (p.from === 'player' && p.homing) {
        let best = null, bd = 1e9;
        for (const e of G.enemies) { if (e.dead) continue; const d = Math.hypot(e.x - p.x, e.z - p.z); if (d < bd && d < 22) { bd = d; best = e; } }
        if (best) {
          const ty = best.y + (best.obj.hitY || 1.2), tx = best.x - p.x, tz2 = best.z - p.z, ty2 = ty - p.y;
          const spd0 = Math.hypot(p.vx, p.vy, p.vz) || 1; const cur = Math.atan2(p.vx, p.vz), want = Math.atan2(tx, tz2);
          let da = want - cur; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
          const na = cur + clamp(da, -5.4 * dt, 5.4 * dt);
          const spd1 = Math.min(19, spd0 + 26 * dt);
          p.vx = Math.sin(na) * spd1; p.vz = Math.cos(na) * spd1; p.vy += clamp(ty2, -3, 3) * dt * 2.4;
        } else p.vy += (1.6 - p.y) * dt * 0.8;
        if (Math.random() < dt * 40) world.fx.emit({ x: p.x, y: p.y, z: p.z, vx: (Math.random() - 0.5) * 0.8, vy: 0.2, vz: (Math.random() - 0.5) * 0.8, life: 0.32, size: 0.55, size1: 0.05, color: 0xffd884, op: 0.85 });
      }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const k = clamp(p.life / p.max, 0, 1);
      p.sp.position.set(p.x, p.y, p.z);
      p.sp.material.opacity = Math.min(1, k * 2.2);
      if (p.life <= 0) { scene.remove(p.sp); p.sp.material.dispose(); G.projs.splice(i, 1); continue; }
      if (p.from === 'player') {
        for (const e of G.enemies) {
          if (e.dead) continue; if (p.hitSet[e.id]) continue;
          const dy = (e.y + (e.obj.hitY || (e.kind === 'drone' ? 1.5 : 1.2))) - p.y;
          if (Math.hypot(e.x - p.x, e.z - p.z) < p.radius + e.radius && Math.abs(dy) < 2.6) {
            p.hitSet[e.id] = true;
            const d = Math.hypot(p.vx, p.vz) || 1;
            hurtEnemy(e, p.dmg * (0.85 + Math.random() * 0.3), p.vx / d, p.vz / d, 1.4, Math.random() < 0.25);
            G.shake = Math.max(G.shake, 0.22);
            if (!p.pierce) { scene.remove(p.sp); p.sp.material.dispose(); G.projs.splice(i, 1); break; }
          }
        }
      } else {
        if (G.deadT <= 0 && Math.hypot(G.pos.x - p.x, G.pos.z - p.z) < 0.95 && Math.abs((G.pos.y + 1.0) - p.y) < 1.6) {
          damagePlayer(p.dmg, p.x, p.z);
          scene.remove(p.sp); p.sp.material.dispose(); G.projs.splice(i, 1); continue;
        }
      }
    }
    for (let i = G.slashes.length - 1; i >= 0; i--) {
      const s = G.slashes[i]; s.t += dt; const k = s.t / s.dur;
      s.mesh.material.opacity = Math.max(0, (s.op0 == null ? 0.9 : s.op0) * (1 - k * k)); s.mesh.scale.setScalar(1 + k * (s.trail ? 0.12 : 0.25));
      if (k >= 1) { scene.remove(s.mesh); s.mesh.geometry.dispose(); s.mesh.material.dispose(); G.slashes.splice(i, 1); }
    }
  }

  /* ───────── 플레이어 행동 ───────── */
  function canAct() { return G.screen === 'play' && !G.modal && !cutState && G.deadT <= 0; }
  function startAttack(combo) {
    const def = G.hero.def;
    const dur = def.style === 'great' ? 0.56 : (def.style === 'spear' ? 0.46 : (def.style === 'dual' ? 0.34 : 0.42));
    G.atkSt = { t: 0, dur, combo: combo % 3, hit: false, queue: false, sfxDone: false };
    G.comboIdx = combo % 3; G.comboTimer = 0.95;
  }
  function pressAttack() {
    if (!canAct()) return;
    if (G.skSt || G.dodgeSt) return;
    if (G.atkSt) { if (G.atkSt.t / G.atkSt.dur > 0.32) G.atkSt.queue = true; return; }
    startAttack(G.comboTimer > 0 ? G.comboIdx : 0);
  }
  function doAttackHit(combo) {
    const def = G.hero.def, style = def.style;
    const range = def.range + (G.rangeAdd || 0), arc = def.arc;
    const fx = Math.sin(G.yaw), fz = Math.cos(G.yaw);
    const mult = def.combo[combo] * (combo === 2 ? (G.comboFin || 1) : 1);
    const critChance = G.crit != null ? G.crit : def.crit;
    let hitAny = false;
    const dmgBase = G.atk * mult;
    for (const e of G.enemies) {
      if (e.dead) continue;
      const dx = e.x - G.pos.x, dz = e.z - G.pos.z, d = Math.hypot(dx, dz);
      const useRange = range + e.radius;
      if (d > useRange) continue;
      const dot = (dx * fx + dz * fz) / (d || 1);
      const ang = Math.acos(clamp(dot, -1, 1));
      if (ang > arc / 2 && d > 1.2) continue;
      const crit = Math.random() < critChance;
      const dmg = dmgBase * (0.92 + Math.random() * 0.16) * (crit ? 1.65 : 1) * (combo === 2 ? 1.0 : 1.0);
      hurtEnemy(e, dmg, dx / (d || 1), dz / (d || 1), style === 'great' ? 2.6 : (style === 'spear' ? 2.2 : 1.5), crit || combo === 2);
      hitAny = true;
      if (e.kind === 'elite') { G.hitstop = Math.max(G.hitstop, 0.05); G.camPunch = Math.max(G.camPunch || 0, 0.6); }
      const hy = KW.DUNE.h(e.x, e.z) + (e.obj.hitY || (e.kind === 'drone' ? 1.5 : 1.3));
      for (let i = 0; i < 6; i++) { const a = Math.random() * 6.28, sp = 1.5 + Math.random() * 3.5; world.fx.emit({ x: e.x, y: hy, z: e.z, vx: Math.cos(a) * sp, vy: 1 + Math.random() * 2, vz: Math.sin(a) * sp, life: 0.35, size: 0.4, size1: 0.04, color: 0xfff0c8, op: 0.95, grav: 5 }); }
    }
    // 참격 아크 + 소리
    const col = G.heroKey === 'karin' ? 0xd8f0ff : G.heroKey === 'tarek' ? 0xffb07a : G.heroKey === 'sera' ? 0x9ff2ea : 0xffe0a0;
    const y0 = KW.DUNE.h(G.pos.x, G.pos.z) + 1.12;
    if (style === 'spear') {
      for (let i = 0; i < 5; i++) world.fx.emit({ x: G.pos.x + fx * (0.9 + i * 0.55), y: y0, z: G.pos.z + fz * (0.9 + i * 0.55), vx: fx * 2, vy: 0, vz: fz * 2, life: 0.24, size: 0.55, size1: 0.1, color: col, op: 0.9 });
    } else if (style === 'great' && combo === 2) {
      addSlash(G.pos.x + fx * 0.6, y0 - 0.1, G.pos.z + fz * 0.6, G.yaw, 0.9, range + 0.3, col, 0.28, 1.5, 'gold');
    } else {
      addSlash(G.pos.x + fx * 0.35, y0, G.pos.z + fz * 0.35, G.yaw + (combo === 1 ? 0.15 : 0) * (style === 'dual' ? 1 : 0), range * 0.25, range + 0.25, col, style === 'great' ? 0.3 : 0.22, Math.min(2.7, arc * 0.95), combo === 2 ? 'gold' : 'ink');
    }
    KA.sfx(style === 'great' ? 'heavySwing' : 'slash', { p: 0.85 });
    if (hitAny) {
      const fin = combo === 2 || style === 'great';
      G.hitstop = Math.max(G.hitstop, fin ? 0.055 : 0.036); G.shake = Math.max(G.shake, fin ? 0.55 : 0.35); G.camPunch = Math.max(G.camPunch || 0, fin ? 0.62 : 0.34);
      KA.sfx(style === 'great' || combo === 2 ? 'heavy' : 'hit', { p: 0.9 });
    } else {
      const px = G.pos.x + fx * 1.6, pz = G.pos.z + fz * 1.6;
      for (let i = 0; i < 4; i++) world.fx.emit({ x: px + (Math.random() - 0.5) * 0.6, y: KW.DUNE.h(px, pz) + 0.1, z: pz + (Math.random() - 0.5) * 0.6, vx: (Math.random() - 0.5) * 2, vy: 0.5 + Math.random(), vz: (Math.random() - 0.5) * 2, life: 0.4, size: 0.45, size1: 0.9, color: 0xe8c890, op: 0.4, add: false, map: KW.tex.soft, grav: 2 });
    }
  }
  function pressSkill() {
    if (!canAct()) return;
    if (G.atkSt || G.skSt || G.dodgeSt) return;
    if (G.en < 25) { toast('기력이 모자라요'); KA.sfx('ui', { p: 0.5 }); return; }
    G.en -= 25;
    const type = G.hero.def.skillKey;
    G.skSt = { t: 0, dur: type === 'spin' ? 0.92 : (type === 'pierce' ? 0.72 : 0.74), type, fired: false };
    if (type === 'bolt') { G.vy = Math.max(G.vy, 5.6); G.onGround = false; G.airY = Math.max(G.airY, 0.001); }      // 세라: 공중으로 떠오르며
    if (type === 'spin') { G.vy = 8.8; G.onGround = false; G.airY = Math.max(G.airY, 0.001); }                     // 도란: 높이 뛰었다가 내려찍기
    G.shake = Math.max(G.shake, 0.3);
    KA.sfx(type === 'bolt' ? 'enemyShoot' : (type === 'wind' ? 'slash' : 'heavySwing'), { p: 0.8 });
    updateHud();
  }
  function addTunnelRing(x, y, z, yaw, radius, color, dur) {
    const geo = new T.RingGeometry(radius * 0.56, radius, 14, 1);
    const mat = new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.72, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false });
    const mesh = new T.Mesh(geo, mat); mesh.rotation.y = yaw; mesh.position.set(x, y, z); scene.add(mesh);
    G.slashes.push({ mesh, t: 0, dur: dur || 0.4, outer: radius });
    return mesh;
  }
  function fireSkill(type) {
    const fx = Math.sin(G.yaw), fz = Math.cos(G.yaw), def = G.hero.def;
    const y0 = G.pos.y + 1.0;
    if (type === 'wind') {
      // 카린: 앞으로 쏜살같이 파고들며 청록 바람칼날 3겹 돌진
      G.skDash = { t: 0, dur: 0.27, dx: fx, dz: fz, dist: 5.4 };
      for (let l = 0; l < 3; l++) {
        const off = (l - 1) * 0.22;
        const a = G.yaw + off, sx = Math.sin(a), sz = Math.cos(a);
        spawnProjectile({ x: G.pos.x + sx * 1.1, y: y0 + 0.15 + l * 0.12, z: G.pos.z + sz * 1.1, vx: sx * 21, vy: 0, vz: sz * 21, life: 0.5, dmg: G.atk * 1.5, from: 'player', radius: 1.55, pierce: true, color: l === 1 ? 0x2fd8ff : 0x1fb8c8, size: 1.5 });
        addSlash(G.pos.x + sx * (0.5 + l * 0.25), y0 + 0.1 + l * 0.42, G.pos.z + sz * (0.5 + l * 0.25), a, 0.75, 3.3, l === 1 ? 0x35e0ff : 0x1fc8d0, 0.46, 1.95);
      }
      KA.sfx('slash', { p: 1 }); KA.sfx('heavySwing', { p: 0.55 }); KA.sfx('dodge', { p: 0.7 });
    } else if (type === 'pierce') {
      // 타렉: 9m 일직선 관통 찌르기 + 붉은 충격파 터널
      let hits = 0;
      for (const e of G.enemies) {
        if (e.dead) continue;
        const dx = e.x - G.pos.x, dz = e.z - G.pos.z, along = dx * fx + dz * fz, perp = Math.abs(dx * fz - dz * fx);
        if (along > -0.5 && along < 9.5 && perp < 1.6 + e.radius * 0.4) { hurtEnemy(e, G.atk * 2.35, fx, fz, 3.2, true); hits++; }
      }
      for (let i = 0; i < 12; i++) { const d = 0.9 + i * 0.74; addTunnelRing(G.pos.x + fx * d, y0, G.pos.z + fz * d, G.yaw, 0.3 + i * 0.05, i % 2 ? 0xff4a22 : 0xff9a3a, 0.62 + i * 0.015); }
      for (let i = 0; i < 14; i++) world.fx.emit({ x: G.pos.x + fx * (1 + i * 0.68), y: y0 + (Math.random() - 0.5) * 0.3, z: G.pos.z + fz * (1 + i * 0.68), vx: fx * 9, vy: 0.2, vz: fz * 9, life: 0.32, size: 1.3, size1: 0.2, color: 0xff8a5a, op: 0.9 });
      G.shake = Math.max(G.shake, 0.7); KA.sfx('heavy', { p: 1 });
      if (hits) { G.hitstop = Math.max(G.hitstop, 0.052); G.camPunch = Math.max(G.camPunch || 0, 0.6); }
    } else if (type === 'bolt') {
      // 세라: 떠오르며 부유 태양석 구체 5발이 적을 쫓아간다
      for (let i = 0; i < 5; i++) {
        const a = G.yaw + (i - 2) * 0.5, sx = Math.sin(a), sz = Math.cos(a);
        spawnProjectile({ x: G.pos.x + sx * 1.0, y: G.pos.y + 1.5, z: G.pos.z + sz * 1.0, vx: sx * 7, vy: 1.5, vz: sz * 7, life: 1.8, dmg: G.atk * 1.05, from: 'player', radius: 0.95, pierce: false, color: 0xffd884, size: 1.35, homing: true });
      }
      for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28; world.fx.emit({ x: G.pos.x + Math.cos(a) * 0.8, y: G.pos.y + 0.5, z: G.pos.z + Math.sin(a) * 0.8, vx: Math.cos(a) * 1.2, vy: 2.2, vz: Math.sin(a) * 1.2, life: 0.7, size: 0.4, size1: 0.05, color: 0xffe2a0, op: 0.9, grav: -1.5 }); }
      KA.sfx('mine', { p: 0.85 }); KA.sfx('enemyShoot', { p: 0.7 });
    } else if (type === 'spin') {
      // 도란: 공중에서 내려찍어 거대한 충격파 균열 링 + 광역 넉백
      G.airY = 0; G.vy = 0; G.onGround = true;
      const cx = G.pos.x, cz = G.pos.z, cy = KW.DUNE.h(cx, cz);
      let hits = 0;
      for (const e of G.enemies) {
        if (e.dead) continue;
        const dx = e.x - cx, dz = e.z - cz, d = Math.hypot(dx, dz);
        if (d < 6.6 + e.radius) { hurtEnemy(e, G.atk * 2.2, dx / (d || 1), dz / (d || 1), 5.2, true); hits++; }
      }
      addSlash(cx, cy + 0.2, cz, 0, 0.8, 4.2, 0xffd68a, 0.46, Math.PI * 2 - 0.02, 'gold');
      addSlash(cx, cy + 0.26, cz, 1.2, 1.5, 6.6, 0xffb25a, 0.56, Math.PI * 2 - 0.02, 'gold');
      addSlash(cx, cy + 0.3, cz, 2.6, 2.4, 6.9, 0xfff0c0, 0.4, Math.PI * 2 - 0.02, 'gold');
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * 6.28 + 0.2;
        for (let s2 = 0; s2 < 5; s2++) { const d = 0.8 + s2 * 1.15; world.fx.emit({ x: cx + Math.cos(a) * d, y: cy + 0.1, z: cz + Math.sin(a) * d, vx: Math.cos(a) * 2.5, vy: 1.4 + s2 * 0.35, vz: Math.sin(a) * 2.5, life: 0.6 + s2 * 0.06, size: 0.55, size1: 0.08, color: s2 % 2 ? 0xffc46a : 0xff8a4a, op: 0.98, grav: 5 }); }
      }
      for (let i = 0; i < 24; i++) { const a = i / 24 * 6.28; world.fx.emit({ x: cx + Math.cos(a) * 1.0, y: cy + 0.15, z: cz + Math.sin(a) * 1.0, vx: Math.cos(a) * 9, vy: 1.2, vz: Math.sin(a) * 9, life: 0.5, size: 0.85, size1: 0.1, color: 0xffe0a0, op: 0.95, grav: 2 }); }
      G.shake = Math.max(G.shake, 1.05); KA.sfx('heavy', { p: 1 }); KA.sfx('seal', { p: 0.5 }); KA.sfx('slash', { p: 0.8 });
      if (hits) { G.hitstop = Math.max(G.hitstop, 0.055); G.camPunch = Math.max(G.camPunch || 0, 0.75); }
    }
  }
  function pressDodge() {
    if (!canAct()) return;
    if (G.dodgeSt || G.deadT > 0) return;
    const def = G.hero.def, cost = G.dodgeCost != null ? G.dodgeCost : def.dodgeCost;
    if (G.st < cost) { toast('기력이 모자라요'); return; }
    G.st -= cost;
    let dx = 0, dz = 0;
    const mv = moveInput();
    if (mv.len > 0.15) { dx = mv.x; dz = mv.z; G.yaw = Math.atan2(dx, dz); }
    else { dx = Math.sin(G.yaw); dz = Math.cos(G.yaw); }
    G.dodgeSt = { t: 0, dur: 0.24, dx, dz, dist: 4.6 };
    G.iframeT = Math.max(G.iframeT, G.dodgeIframe || 0.4);
    G.atkSt = null; G.skSt = null;
    KA.sfx('dodge', { p: 0.85 });
    for (let i = 0; i < 7; i++) world.fx.emit({ x: G.pos.x + (Math.random() - 0.5) * 0.5, y: KW.DUNE.h(G.pos.x, G.pos.z) + 0.12, z: G.pos.z + (Math.random() - 0.5) * 0.5, vx: -dx * 3 + (Math.random() - 0.5) * 2, vy: 0.6 + Math.random(), vz: -dz * 3 + (Math.random() - 0.5) * 2, life: 0.45, size: 0.5, size1: 1.0, color: 0xe8d0a4, op: 0.5, add: false, map: KW.tex.soft, grav: 1 });
    updateHud();
  }
  function pressJump() {
    if (!canAct() || G.deadT > 0) return;
    if (!G.onGround) return;
    G.vy = 6.6; G.onGround = false; G.airY = Math.max(G.airY, 0.001);
    KA.sfx('dodge', { p: 0.55 });
    for (let i = 0; i < 7; i++) world.fx.emit({ x: G.pos.x + (Math.random() - 0.5) * 0.45, y: G.pos.y + 0.06, z: G.pos.z + (Math.random() - 0.5) * 0.45, vx: (Math.random() - 0.5) * 1.8, vy: 0.5 + Math.random() * 0.9, vz: (Math.random() - 0.5) * 1.8, life: 0.42, size: 0.35, size1: 0.95, color: 0xe8d0a4, op: 0.45, add: false, map: KW.tex.soft, grav: 1.5 });
  }
  function usePotion() {
    if (G.screen !== 'play' || G.deadT > 0) return;
    if (sv.potions <= 0) { toast('회복약이 없어요 — 행상인에게서 살 수 있어요'); KA.sfx('ui', { p: 0.5 }); return; }
    if (G.hp >= G.maxHp) { toast('체력이 이미 가득해요'); return; }
    sv.potions--; const heal = G.potionHeal || 45; G.hp = Math.min(G.maxHp, G.hp + heal); KA.sfx('buy', { p: 0.8 });
    const y = KW.DUNE.h(G.pos.x, G.pos.z) + 1.2;
    for (let i = 0; i < 10; i++) { const a = Math.random() * 6.28; world.fx.emit({ x: G.pos.x, y, z: G.pos.z, vx: Math.cos(a) * 1.3, vy: 1 + Math.random() * 2, vz: Math.sin(a) * 1.3, life: 0.7, size: 0.4, size1: 0.06, color: 0x7ff2c8, op: 0.9, grav: -2 }); }
    ribbon('회복약', '체력을 ' + heal + '만큼 채웠어요 · 남은 회복약 ' + sv.potions + '개', 'i-flask'); saveSoon(); updateHud();
  }

  /* ───────── 입력 ───────── */
  function moveInput() {
    let ix = 0, iz = 0;
    const K = G.keys;
    if (K.KeyW || K.ArrowUp) iz += 1; if (K.KeyS || K.ArrowDown) iz -= 1;
    if (K.KeyD || K.ArrowRight) ix += 1; if (K.KeyA || K.ArrowLeft) ix -= 1;
    if (G.joy.active) { ix += G.joy.dx; iz += -G.joy.dy; }
    let len = Math.hypot(ix, iz); if (len > 1) { ix /= len; iz /= len; len = 1; }
    if (len < 0.12) return { x: 0, z: 0, len: 0 };
    const fx = -Math.sin(G.camYaw), fz = -Math.cos(G.camYaw), rx = Math.cos(G.camYaw), rz = -Math.sin(G.camYaw);
    let wx = rx * ix + fx * iz, wz = rz * ix + fz * iz;
    const wl = Math.hypot(wx, wz) || 1;
    return { x: wx / wl, z: wz / wl, len: Math.min(1, len) };
  }

  function bindUI() {
    // 타이틀
    $('#btn-new').addEventListener('click', () => { KA.unlock(); KA.sfx('ui'); startNewFlow(); });
    $('#btn-continue').addEventListener('click', () => { KA.unlock(); KA.sfx('ui'); continueFlow(); });
    $('#btn-settings-title').addEventListener('click', () => { KA.unlock(); KA.sfx('open'); openModal('settings'); });
    $('#btn-guide-title').addEventListener('click', () => { KA.unlock(); KA.sfx('open'); openModal('guide'); });
    $('#btn-prologue-title').addEventListener('click', () => { KA.unlock(); KA.sfx('open'); startStory('prologue', () => { setScreen('title'); refreshTitle(); }); });
    // 선택
    $$('#char-list .cl-item').forEach((b) => b.addEventListener('click', () => {
      if (b.dataset.char === G.heroKey) return;
      KA.unlock(); KA.sfx('ui'); setHero(b.dataset.char); refreshSelect();
    }));
    $('#btn-back-title').addEventListener('click', () => { KA.sfx('ui'); if (G.reselect) { G.reselect = false; setScreen('play'); } else { setScreen('title'); refreshTitle(); } });
    $('#btn-choose').addEventListener('click', () => { KA.unlock(); KA.sfx('open'); chooseHero(); });
    // HUD
    $('#btn-pause').addEventListener('click', () => { KA.sfx('open'); openModal('pause'); });
    $('#btn-potion').addEventListener('click', () => { usePotion(); });
    $('#btn-bag').addEventListener('click', () => { KA.sfx('open'); openModal('inventory'); });
    $('#btn-equip').addEventListener('click', () => { KA.sfx('open'); openModal('equipment'); });
    $('#btn-skills').addEventListener('click', () => { KA.sfx('open'); openModal('skills'); });
    $('#btn-journal').addEventListener('click', () => { KA.sfx('open'); openModal('journal'); });
    // 액션 버튼
    bindPress($('#btn-attack'), pressAttack);
    bindPress($('#btn-dodge'), pressDodge);
    bindPress($('#btn-skill'), pressSkill);
    bindPress($('#btn-jump'), pressJump);
    bindPress($('#btn-interact'), () => { if (G.curInteract) doInteract(G.curInteract); });
    // 모달 닫기/동적 버튼
    $('#modal').addEventListener('click', onModalClick);
    // 판화 컷신: 화면 탭 → 다음 컷, 이전/다음/건너뛰기 버튼
    $('#cs-stage').addEventListener('click', () => { if (cutState) cutState.next(); });
    $('#cs-prev').addEventListener('click', (e) => { e.stopPropagation(); if (cutState) cutState.prev(); });
    $('#cs-next').addEventListener('click', (e) => { e.stopPropagation(); if (cutState) cutState.next(); });
    $('#cs-skip').addEventListener('click', (e) => { e.stopPropagation(); if (cutState) cutState.finish(true); });
    const sf = $('#save-file'); if (sf) sf.addEventListener('change', (e) => { const f = e.target.files && e.target.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => { importSaveText(String(rd.result || '')); sf.value = ''; }; rd.readAsText(f); });
    // 회전 안내
    $('#btn-rotate-continue').addEventListener('click', () => { document.body.dataset.rotated = '1'; KA.unlock(); KA.sfx('ui'); });
    // 사망 → 모닥불에서 깨어나기
    $('#btn-revive').addEventListener('click', () => { KA.sfx('open'); reviveAtCamp(); });
    // 키보드
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', () => { G.keys = {}; G.joy.active = false; G.camDrag.active = false; G.sprintKey = false; });
    // 브라우저 메뉴(저장 등) · 길게 누르기 메뉴를 앱 전체에서 막는다
    ['contextmenu', 'selectstart', 'dragstart'].forEach((ev) => {
      document.addEventListener(ev, (e) => {
        if (ev === 'dragstart' && e.target && e.target.closest && e.target.closest('#modal')) return;
        e.preventDefault();
      }, { capture: true, passive: false });
    });
    const appEl = $('#app');
    if (appEl) appEl.addEventListener('contextmenu', (e) => e.preventDefault());
    // 캔버스 + 오른쪽 시점 영역: 드래그 시점 회전 / 클릭 공격 / PC 포인터 락
    canvas.addEventListener('pointerdown', onCanvasDown);
    const cz = $('#cam-zone');
    if (cz) cz.addEventListener('pointerdown', onCanvasDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp); window.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('wheel', (e) => { if (G.screen === 'play') { e.preventDefault(); G.camDist = clamp(G.camDist + Math.sign(e.deltaY) * 0.5, 4.6, 9.0); } }, { passive: false });
    // PC 포인터 락(마우스 이동만으로 시점 회전) — ESC · 모달 · 화면 전환 시 자동 해제
    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === canvas;
      const was = G.pointerLocked; G.pointerLocked = locked;
      if (locked) G.lockStarted = true;
      else if (was && G.screen === 'play' && !G.modal && G.deadT <= 0) openModal('pause');
    });
    document.addEventListener('pointerlockerror', () => { G.pointerLocked = false; });
    document.addEventListener('mousemove', (e) => {
      if (!G.pointerLocked || G.screen !== 'play' || G.modal) return;
      const sp = sv.settings.sens || 1;
      const mx = e.movementX || 0, my = e.movementY || 0;
      if (!mx && !my) return;
      G.camYaw -= mx * 0.0026 * sp; G.camPitch = clamp(G.camPitch + my * 0.0022 * sp, 0.08, 1.06); G.lastCamInput = G.t;
    });
    document.addEventListener('mousedown', (e) => {
      if (!G.pointerLocked || G.screen !== 'play' || G.modal) return;
      if (e.button === 0) pressAttack(); else if (e.button === 2) pressDodge();
    });
    // 조이스틱
    const jz = $('#joy-zone'), jb = $('#joy-base');
    jz.addEventListener('pointerdown', (e) => {
      if (G.screen !== 'play' || G.modal) return;
      e.preventDefault(); KA.unlock();
      const r = jz.getBoundingClientRect();
      G.joy.active = true; G.joy.id = e.pointerId; G.joy.ox = e.clientX; G.joy.oy = e.clientY; G.joy.dx = 0; G.joy.dy = 0;
      jb.style.left = (G.joy.ox - r.left) + 'px'; jb.style.top = (G.joy.oy - r.top) + 'px'; jb.classList.add('on'); $('#joy-knob').style.transform = 'translate(-50%,-50%)';
      try { jz.setPointerCapture(e.pointerId); } catch (err) {}
    });
    // 첫 상호작용에서 오디오 잠금 해제
    window.addEventListener('pointerdown', () => { KA.unlock(); }, { once: true });
    // 안내/상태 등 정적 버튼 위임
    document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-act]'); if (b) onAction(b, e); });
  }
  function bindPress(el, fn) {
    if (!el) return;
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); KA.unlock(); el.classList.add('down'); fn(); });
    el.addEventListener('pointerup', () => el.classList.remove('down'));
    el.addEventListener('pointerleave', () => el.classList.remove('down'));
    el.addEventListener('pointercancel', () => el.classList.remove('down'));
  }
  function requestPointerLock() {
    if (IS_TOUCH || G.pointerLocked || G.modal || G.screen !== 'play') return;
    try { const p = canvas.requestPointerLock && canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) {}
  }
  function onKeyDown(e) {
    const K = G.keys;
    if (cutState) { if (e.code === 'ArrowRight' || e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); cutState.next(); } else if (e.code === 'ArrowLeft') { e.preventDefault(); cutState.prev(); } else if (e.code === 'Escape') { e.preventDefault(); cutState.finish(true); } return; }
    if (G.screen === 'play' && G.deadT > 0 && !G.deadShown) return;
    if (G.screen === 'play' && G.deadT > 0 && G.deadShown && (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyE')) { e.preventDefault(); reviveAtCamp(); return; }
    if (e.code === 'Escape') { e.preventDefault(); if (G.screen === 'play') { if (G.modal) closeModal(); else openModal('pause'); } else if (G.modal) closeModal(); return; }
    if (G.screen !== 'play') return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'AltLeft', 'AltRight'].indexOf(e.code) >= 0) e.preventDefault();
    if (e.repeat) { K[e.code] = true; return; }
    K[e.code] = true;
    if (G.modal) return;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { G.shiftDownAt = performance.now(); G.sprintKey = true; }
    else if (e.code === 'Space') { e.preventDefault(); pressJump(); }
    else if (e.code === 'KeyC' || e.code === 'AltLeft' || e.code === 'AltRight') { pressDodge(); }
    else if (e.code === 'KeyQ' || e.code === 'KeyF') { pressSkill(); }
    else if (e.code === 'KeyE') { if (G.curInteract) doInteract(G.curInteract); }
    else if (e.code === 'KeyR') { usePotion(); }
    else if (e.code === 'KeyJ') { pressAttack(); }
  }
  function onKeyUp(e) {
    G.keys[e.code] = false;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      const held = performance.now() - (G.shiftDownAt || 0);
      G.sprintKey = false; G.shiftDownAt = 0;
      if (held < 220 && G.screen === 'play' && !G.modal) pressDodge(); // Shift 짧게 탭 = 회피, 길게 누르면 달리기
    }
  }
  function onCanvasDown(e) {
    if (G.screen !== 'play' || G.modal) return;
    const mouse = e.pointerType === 'mouse';
    if (mouse && e.button === 0) requestPointerLock();
    const c = G.camDrag;
    c.active = true; c.id = e.pointerId; c.x = e.clientX; c.y = e.clientY; c.downX = e.clientX; c.downY = e.clientY; c.moved = 0; c.t = performance.now(); c.button = e.button; c.mouse = mouse; c.locked = G.pointerLocked; c.target = e.currentTarget;
    try { (e.currentTarget || canvas).setPointerCapture(e.pointerId); } catch (err) {}
    if (e.button === 2 || e.pointerType === 'touch') e.preventDefault();
  }
  function onPointerMove(e) {
    const j = G.joy;
    if (j.active && e.pointerId === j.id) {
      const dx = e.clientX - j.ox, dy = e.clientY - j.oy, len = Math.hypot(dx, dy), R = 58;
      const k = len > R ? R / len : 1; const kx = dx * k, ky = dy * k;
      j.dx = kx / R; j.dy = ky / R;
      G.joyLen = Math.min(1, len / R);
      $('#joy-knob').style.transform = 'translate(-50%,-50%) translate(' + kx + 'px,' + ky + 'px)';
      return;
    }
    const c = G.camDrag;
    if (c.active && e.pointerId === c.id && !G.pointerLocked) {
      const dx = e.clientX - c.x, dy = e.clientY - c.y; c.x = e.clientX; c.y = e.clientY;
      c.moved += Math.abs(dx) + Math.abs(dy);
      if (G.screen === 'play' && !G.modal) {
        const s = sv.settings.sens || 1;
        G.camYaw -= dx * 0.0058 * s; G.camPitch = clamp(G.camPitch + dy * 0.0040 * s, 0.08, 1.06); G.lastCamInput = G.t;
      }
    }
  }
  function onPointerUp(e) {
    const j = G.joy;
    if (j.active && e.pointerId === j.id) { j.active = false; j.id = null; j.dx = 0; j.dy = 0; G.joyLen = 0; $('#joy-base').classList.remove('on'); $('#joy-knob').style.transform = 'translate(-50%,-50%)'; }
    const c = G.camDrag;
    if (c.active && e.pointerId === c.id) {
      const dt = performance.now() - c.t;
      const wasClick = c.moved < 8 && dt < 420 && c.button === 0;
      const wasRightTap = c.moved < 8 && dt < 320 && c.button === 2;
      c.active = false; c.id = null;
      if (G.screen === 'play' && !G.modal) {
        if (wasClick) pressAttack();
        else if (wasRightTap) pressDodge(); // 우클릭 짧은 탭 = 회피 (우클릭 드래그는 시점 회전)
      }
    }
  }

  /* ───────── 상호작용 ───────── */
  function findInteract() {
    let best = null, bd = 1e9;
    for (const it of world.interact) {
      if (it.kind === 'crystal') { if (it.data.respawn > 0) continue; }
      const d = Math.hypot(it.x - G.pos.x, it.z - G.pos.z);
      if (d < it.r && d < bd) { bd = d; best = it; }
    }
    return best;
  }
  function doInteract(it) {
    if (!it || G.deadT > 0) return;
    KA.unlock();
    if (it.kind === 'fire') { KA.sfx('bell', { p: 0.7 }); openModal('rest'); }
    else if (it.kind === 'shop') { KA.sfx('bell', { p: 0.9 }); openModal('shop'); }
    else if (it.kind === 'npc') { KA.sfx('open', { p: 0.8 }); openModal('dialogue', it.npc); }
    else if (it.kind === 'stele') {
      const i = it.data.idx, first = !sv.steles[i];
      sv.steles[i] = true;
      if (first) { discoverLore(['sea', 'seal', 'pilgrim'][i]); addMat('tablet', 1); }
      refreshQuests(); saveSoon(); KA.sfx('stele', { p: 0.9 }); openModal('stele', it.data);
    }
    else if (it.kind === 'seal') {
      const s = it.data, idx = s.def.site.id ? world.seals.indexOf(s) : 0;
      if (!s.active) {
        s.active = true; sv.seals[idx] = true;
        KA.sfx('seal', { p: 1 }); G.shake = Math.max(G.shake, 0.6);
        const px = s.worldX, pz = s.worldZ, py = KW.DUNE.h(px, pz) + 1.0;
        for (let i = 0; i < 30; i++) { const a = Math.random() * 6.28, r = 0.6 + Math.random() * 1.5; world.fx.emit({ x: px + Math.cos(a) * r, y: py + Math.random() * 2.6, z: pz + Math.sin(a) * r, vx: Math.cos(a) * 1.5, vy: 1.5 + Math.random() * 3, vz: Math.sin(a) * 1.5, life: 0.9 + Math.random() * 0.6, size: 0.55, size1: 0.06, color: 0x7ff0e0, op: 0.95, grav: -1.2 }); }
        banner(s.def.name + ' 조사 완료', '봉인이 잠에서 깨어났어요 (' + sv.seals.filter(Boolean).length + ' / 3)');
        ribbon('봉인 조사 — ' + s.def.name, sv.seals.filter(Boolean).length + ' / 3 · 유적의 봉인', 'i-seal');
        addMat('tablet', 1); if (idx === 0) discoverLore('drought'); refreshQuests();
        saveNow(); updateHud();
      } else { toast('이미 조사한 봉인이에요'); }
    } else if (it.kind === 'crystal') {
      const c = it.data; c.respawn = 48; sv.s1Mines = (sv.s1Mines || 0) + 1;
      const gain = gainSol(4 + Math.floor(Math.random() * 4));
      sv.solarite += gain; KA.sfx('mine', { p: 0.9 }); KA.sfx('coin', { p: 0.6 });
      for (let i = 0; i < 16; i++) { const a = Math.random() * 6.28; world.fx.emit({ x: c.x, y: c.y + 1.0, z: c.z, vx: Math.cos(a) * 2.5, vy: 1 + Math.random() * 3, vz: Math.sin(a) * 2.5, life: 0.7 + Math.random() * 0.4, size: 0.4, size1: 0.04, color: i % 2 ? 0x8ff2e6 : 0xffd888, op: 0.95, grav: 6 }); }
      ribbon('태양 결정', '+' + gain + ' 솔라라이트 · 지닌 빛 ' + sv.solarite, 'i-crystal');
      addMat('shard', 1 + (Math.random() < 0.35 ? 1 : 0)); refreshQuests();
      saveSoon(); updateHud();
    }
  }

  /* ───────── 흐름: 새로 시작 · 이어하기 · 캐릭터 선택 ───────── */
  function refreshTitle() {
    const has = !!loadSave(), s = has ? loadSave() : null;
    const btnC = $('#btn-continue'), info = $('#title-save');
    if (has && s.started) { btnC.disabled = false; btnC.classList.remove('is-off'); info.innerHTML = '이어하기 — <b>' + KC.HEROES[s.char].name + '</b> · LV ' + s.lv + ' · 봉인 ' + (s.seals.filter(Boolean).length) + '/3 · ' + s.solarite + ' 솔라라이트'; }
    else { btnC.disabled = true; btnC.classList.add('is-off'); info.textContent = '아직 기록이 없어요. 첫 순례를 시작해 볼까요?'; }
  }
  function startNewFlow() {
    // 새로 시작: 기존 기록이 있으면 덮어쓰기 경고 대신 선택 화면으로, 확정은 캐릭터 선택 시
    setScreen('select');
  }
  function continueFlow() {
    const s = loadSave(); if (!s || !s.started) return;
    sv = s; G.time = sv.time || 'day';
    if (sv.char !== G.heroKey) setHero(sv.char);
    applySettingsToAudio(); applyQuality(sv.settings.quality || 'mid');
    fadeTo(() => setScreen('play'));
  }
  /* ───────── 판화 컷신 (Ken Burns + 모래·불씨 파티클 + 첼로 OST) ───────── */
  let cutState = null, cutFx = null;
  function startStory(kind, done) {
    const el = $('#prologue'); if (!el) { if (done) done(); return; }
    if (cutState) cutState.finish(true);
    const cuts = kind === 'ending' ? STORY_ENDING : STORY_PROLOGUE;
    const img = $('#cs-img'), frame = $('#cs-frame'), titleEl = $('#cs-title'), textEl = $('#cs-text'), dotsEl = $('#cs-dots'), countEl = $('#cs-count'), kickerEl = $('#cs-kicker'), capKicker = $('#cs-cap-kicker'), nextLabel = $('#cs-next-label'), nextBtn = $('#cs-next'), prevBtn = $('#cs-prev'), skipBtn = $('#cs-skip');
    dotsEl.innerHTML = cuts.map(() => '<i></i>').join('');
    const dots = dotsEl.children;
    hideAllModals();
    const st = { kind, i: -1, n: cuts.length, done, startedAt: performance.now() };
    cutState = st;
    el.classList.add('on'); el.setAttribute('aria-hidden', 'false');
    kickerEl.textContent = kind === 'ending' ? '챕터 1 · 엔딩' : '프롤로그 · 판화 이야기';
    prevBtn.style.display = cuts.length > 1 ? '' : 'none';
    skipBtn.style.display = '';
    startCutFx(cuts[0].fx);
    const show = (i) => {
      st.i = i; const c = cuts[i];
      frame.className = 'cs-frame'; void frame.offsetWidth;
      img.src = c.img;
      frame.className = 'cs-frame kb' + ((i + (kind === 'ending' ? 5 : 0)) % 7);
      capKicker.textContent = c.kicker;
      titleEl.textContent = c.title;
      textEl.innerHTML = c.lines.map((l) => '<span>' + l + '</span>').join('');
      for (let k = 0; k < dots.length; k++) dots[k].classList.toggle('on', k <= i);
      countEl.textContent = (i + 1) + ' / ' + st.n;
      prevBtn.disabled = i <= 0;
      nextLabel.textContent = i >= st.n - 1 ? (kind === 'ending' ? '여정으로 돌아가기' : '모험 시작') : '다음 장';
      setCutFx(c.fx);
    };
    const finish = (skipped) => {
      if (cutState !== st) return;
      cutState = null; stopCutFx();
      el.classList.remove('on'); el.setAttribute('aria-hidden', 'true');
      KA.playStory(false, kind === 'ending' || G.screen === 'play' ? 'dunes' : 'ruins');
      if (st.done) st.done(skipped);
    };
    st.show = show;
    st.next = () => { if (cutState !== st) return; if (st.i >= st.n - 1) { KA.sfx('ui', { p: 0.6 }); finish(false); } else { KA.sfx('ui', { p: 0.55 }); show(st.i + 1); } };
    st.prev = () => { if (cutState !== st) return; if (st.i > 0) { KA.sfx('ui', { p: 0.5 }); show(st.i - 1); } };
    st.finish = (skipped) => { KA.sfx('ui', { p: 0.5 }); finish(skipped !== false); };
    KA.playStory(true);
    show(0);
  }
  function resizeCutFx() { const cv = $('#cs-fx'); if (!cv || !cutFx) return; cutFx.w = cv.width = Math.max(2, Math.round(window.innerWidth)); cutFx.h = cv.height = Math.max(2, Math.round(window.innerHeight)); }
  function setCutFx(mode) {
    if (!cutFx) return; const F = cutFx; F.mode = mode || 'sand';
    const rnd = (a, b) => a + Math.random() * (b - a);
    F.parts = [];
    const N = F.mode === 'night' ? 30 : 48;
    for (let i = 0; i < N; i++) {
      if (F.mode === 'ember' || F.mode === 'gold') {
        F.parts.push({ x: Math.random() * F.w, y: Math.random() * F.h, vx: rnd(8, 30), vy: rnd(-46, -14), s: rnd(1.1, 2.8), a: rnd(0.35, 0.9), c: Math.random() < 0.5 ? '#ffb24a' : (F.mode === 'gold' ? '#ffd88a' : '#ff7a2a'), ph: Math.random() * 6.28, wob: rnd(0.6, 1.8), tw: rnd(1.8, 4), box: false, rot: 0 });
      } else if (Math.random() < 0.6) {
        F.parts.push({ x: Math.random() * F.w, y: Math.random() * F.h, vx: rnd(22, 80), vy: rnd(-6, 8), s: rnd(1.2, 3.4), a: rnd(0.16, 0.5), c: Math.random() < 0.5 ? '#f3ead8' : '#e8c890', ph: Math.random() * 6.28, wob: rnd(0.5, 1.4), tw: rnd(0.8, 2), box: Math.random() < 0.45, rot: Math.random() * 3.14 });
      } else {
        F.parts.push({ x: Math.random() * F.w, y: Math.random() * F.h, vx: rnd(10, 34), vy: rnd(-30, -8), s: rnd(0.9, 2.2), a: rnd(0.3, 0.75), c: Math.random() < 0.5 ? '#ffb24a' : '#ff8a3a', ph: Math.random() * 6.28, wob: rnd(0.8, 2), tw: rnd(1.6, 3.6), box: false, rot: 0 });
      }
    }
  }
  function startCutFx(mode) {
    stopCutFx();
    const cv = $('#cs-fx'); if (!cv) return;
    const bx = cv.getContext('2d'); if (!bx) return;
    cutFx = { mode: 'sand', parts: [], w: 0, h: 0, raf: 0, last: 0 };
    resizeCutFx(); window.addEventListener('resize', resizeCutFx);
    setCutFx(mode);
    const step = (now) => {
      if (!cutFx) return;
      cutFx.raf = requestAnimationFrame(step);
      const dt = Math.min(0.05, (now - (cutFx.last || now)) / 1000 || 0.016); cutFx.last = now;
      bx.clearRect(0, 0, cutFx.w, cutFx.h);
      const F = cutFx;
      for (let i = 0; i < F.parts.length; i++) {
        const p = F.parts[i];
        p.x += p.vx * dt; p.y += p.vy * dt + Math.sin(now * 0.001 * p.wob + p.ph) * 8 * dt;
        if (p.x > F.w + 24) { p.x = -24; p.y = Math.random() * F.h; }
        if (p.y > F.h + 24) { p.y = -24; p.x = Math.random() * F.w; }
        if (p.y < -24) { p.y = F.h + 20; p.x = Math.random() * F.w; }
        const tw = 0.55 + Math.sin(now * 0.004 * p.tw + p.ph) * 0.45;
        bx.globalAlpha = Math.max(0, p.a * tw);
        bx.fillStyle = p.c;
        if (p.box) { bx.save(); bx.translate(p.x, p.y); bx.rotate(p.rot + now * 0.0004 * p.wob); bx.fillRect(-p.s * 1.6, -p.s * 0.45, p.s * 3.2, p.s * 0.9); bx.restore(); }
        else { bx.beginPath(); bx.arc(p.x, p.y, p.s, 0, 6.283); bx.fill(); }
      }
      bx.globalAlpha = 1;
    };
    cutFx.raf = requestAnimationFrame(step);
  }
  function stopCutFx() { if (cutFx) { cancelAnimationFrame(cutFx.raf); cutFx = null; window.removeEventListener('resize', resizeCutFx); } const cv = $('#cs-fx'); if (cv) { const bx = cv.getContext('2d'); if (bx) bx.clearRect(0, 0, cv.width, cv.height); } }
  function chooseHero() {
    if (G.reselect) {
      G.reselect = false;
      sv.char = G.heroKey; refreshHeroDerived(); G.hp = Math.max(1, Math.min(G.maxHp, G.hp)); G.st = G.maxSt; G.en = G.maxEn;
      applySettingsToAudio(); saveNow();
      fadeTo(() => setScreen('play'));
      setTimeout(() => ribbon(KC.HEROES[G.heroKey].name + ' — ' + KC.HEROES[G.heroKey].title, KC.HEROES[G.heroKey].skill + ' · ' + KC.HEROES[G.heroKey].trait, 'i-person'), 700);
      return;
    }
    sv = freshSave(); sv.char = G.heroKey; sv.started = true;
    if (G.pendingSettings) sv.settings = G.pendingSettings;
    sv.hp = null; sv.pos = null; G.time = sv.time || 'day';
    refreshHeroDerived(); G.hp = G.maxHp;
    applySettingsToAudio();
    const enter = () => {
      saveNow();
      fadeTo(() => setScreen('play'));
      setTimeout(() => { if (!G.firstPlayHint) { G.firstPlayHint = true; banner('칼리마 — 두 태양 아래의 순례', '사구의 전초기지에서 여정이 시작돼요'); } }, 500);
    };
    if (!sv.prologueDone) startStory('prologue', () => { sv.prologueDone = true; saveNow(); enter(); });
    else enter();
  }
  function fadeTo(fn) {
    const f = $('#fade'); f.classList.add('on');
    setTimeout(() => { fn(); setTimeout(() => f.classList.remove('on'), 60); }, 330);
  }
  function roParticle(name) { const c = name.charCodeAt(name.length - 1); return ((c - 0xac00) % 28) !== 0 ? '으로' : '로'; }
  function refreshSelect() {
    const def = G.hero.def;
    $$('#char-list .cl-item').forEach((b) => b.classList.toggle('sel', b.dataset.char === G.heroKey));
    $('#char-en').textContent = def.en;
    $('#char-name').textContent = def.name;
    $('#char-title').textContent = def.title;
    $('#char-intro').textContent = def.intro;
    $('#char-weapon').innerHTML = ICON('i-wpn-' + def.style, 'wpn-ic') + '<span>' + def.weapon + '</span>';
    $('#char-skill').textContent = def.skill;
    $('#char-trait').textContent = def.trait;
    const labels = ['체력', '공격', '속도', '기력'];
    $('#char-stats').innerHTML = def.statBars.map((v, i) => '<div class="cs-row"><span class="cs-l">' + labels[i] + '</span><span class="cs-bar">' + [1, 2, 3, 4, 5].map((n) => '<i class="' + (n <= v ? 'on' : '') + '"></i>').join('') + '</span></div>').join('');
    $('#btn-choose').innerHTML = ICON('i-wpn-' + def.style) + '<span>' + def.name + roParticle(def.name) + (G.reselect ? ' 바꾸기' : ' 시작') + '</span>';
    const bk = $('#btn-back-title'); if (bk) bk.querySelector('span').textContent = G.reselect ? '돌아가기' : '뒤로';
  }

  /* ───────── 모달 (헤더 고정 · 본문 스크롤 · 하단 버튼 고정) ───────── */
  function hideAllModals() { $('#modal').classList.remove('open'); G.modal = null; document.body.classList.remove('modal-open'); }
  function closeModal() { KA.sfx('ui', { p: 0.6 }); hideAllModals(); }
  function openModal(kind, data) {
    G.modal = kind; G.modalData = data || null;
    if (document.pointerLockElement) { try { document.exitPointerLock(); } catch (err) {} }
    const m = $('#modal');
    m.dataset.kind = kind;
    const r = renderModal(kind, data);
    $('#modal-head').innerHTML = (r.portrait ? '<div class="m-portrait"><img src="' + r.portrait + '" alt="' + (r.portraitAlt || '판화 초상화') + '" draggable="false"></div>' : '') + '<div class="m-head-tx"><div class="m-kicker">' + r.kicker + '</div><h2 class="m-title">' + r.title + '</h2>' + (r.sub ? '<p class="m-sub">' + r.sub + '</p>' : '') + '</div>';
    $('#modal-body').innerHTML = r.body || '';
    $('#modal-foot').innerHTML = r.foot || '';
    $('#modal-body').scrollTop = 0;
    m.classList.add('open'); document.body.classList.add('modal-open'); G.modalOpenedAt = performance.now();
    if (kind === 'settings') syncSettingsUI();
    updateHud();
  }
  function renderModal(kind, data) {
    const def = G.hero.def;
    const ART = (id, cls, vb, style) => '<svg class="' + cls + '" viewBox="' + (vb || '0 0 32 32') + '" aria-hidden="true"' + (style ? ' style="' + style + '"' : '') + '><use href="#' + id + '"/></svg>';
    if (kind === 'pause') {
      return { kicker: '일시정지', title: '숨을 고르는 시간', sub: '',
        body: '<div class="m-list">' +
          '<button class="m-row primary" data-act="close">' + ICON('i-play') + '<span>계속하기</span><small>Esc</small></button>' +
          '<button class="m-row" data-act="to-camp">' + ICON('i-flame') + '<span>모닥불로 귀환</span><small>오아시스 전초기지로 바로 돌아가요</small></button>' +
          '<button class="m-row" data-act="to-select">' + ICON('i-person') + '<span>캐릭터 선택</span><small>기록은 그대로, 순례자만 바꿔요</small></button>' +
          '<button class="m-row" data-act="open-settings">' + ICON('i-gear') + '<span>설정</span><small>소리와 화면을 바꿔요</small></button>' +
          '</div>' +
          '<div class="m-mini">' +
          '<button class="m-btn sm" data-act="open-status">' + ICON('i-person') + '<span>상태창</span></button>' +
          '<button class="m-btn sm" data-act="open-equipment">' + ICON('i-armor') + '<span>장비</span></button>' +
          '<button class="m-btn sm" data-act="open-codex">' + ICON('i-book') + '<span>도감</span></button>' +
          '<button class="m-btn sm" data-act="open-guide">' + ICON('i-compass') + '<span>조작 방법</span></button>' +
          '<button class="m-btn sm danger" data-act="to-title">' + ICON('i-back') + '<span>타이틀로</span></button>' +
          '</div>', foot: '' };
    }
    if (kind === 'status') {
      const bars = (lbl, val, max) => '<div class="m-stat"><span>' + lbl + '</span><b>' + Math.round(val) + (max ? ' / ' + Math.round(max) : '') + '</b></div>';
      const dy = DYES.find((d) => d.id === sv.dye) || DYES[0];
      const st = G.stats || computeStats(def, sv);
      const w = st.w, am = st.am, rl = st.rl;
      return { kicker: '순례자', title: def.name + ' <em>LV ' + sv.lv + ' · 수련점 ' + (sv.sp || 0) + '</em>', sub: def.title + ' · ' + def.weapon,
        body: '<div class="m-cols">' +
          '<section><h3>능력치</h3>' + bars('체력', G.maxHp) + bars('공격력', Math.round(G.atk * 10) / 10) + bars('이동 속도', (def.speed * st.speedMul).toFixed(1)) + bars('기력 회복', st.enRegen.toFixed(1) + ' / 초') + bars('치명타', Math.round(st.crit * 100) + '%') + bars('받는 피해', Math.round(st.dmgTake * 100) + '%') +
          '<div class="m-xp"><span>경험치</span><div class="xp-bar"><i style="width:' + Math.round(sv.xp / xpNeed(sv.lv) * 100) + '%"></i></div><b>' + sv.xp + ' / ' + xpNeed(sv.lv) + '</b></div></section>' +
          '<section><h3>장비</h3>' +
          '<div class="m-item">' + ICON('i-wpn-' + def.style, 'wpn-ic') + '<div><b>' + (w.id === 'base' ? def.weapon : w.name) + '</b><small>강화 +' + sv.upgrade + ' · 공격력 +' + (sv.upgrade * 3 + (w.atk || 0)) + '</small></div></div>' +
          '<div class="m-item">' + ART('i-cloak-dye', 'dye-ic', '0 0 36 36', '--dye:' + dy.art + ';--dye-2:' + dy.art2) + '<div><b>망토 — ' + dy.name + '</b><small>' + dy.desc + '</small></div></div>' +
          '<div class="m-item">' + ICON('i-amulet') + '<div><b>부적 — ' + (sv.equip.amulet ? am.name : '비어 있음') + '</b><small>' + (sv.equip.amulet ? am.desc : '부적을 장착하면 능력이 올라요') + '</small></div></div>' +
          '<div class="m-item">' + ICON('i-relic') + '<div><b>성물 — ' + (sv.equip.relic ? rl.name : '비어 있음') + '</b><small>' + (sv.equip.relic ? rl.desc : '챕터를 마치면 성물을 얻어요') + '</small></div></div>' +
          '<div class="m-item">' + ART('i-potion-art', 'shop-ic') + '<div><b>회복약 × ' + sv.potions + '</b><small>마시면 체력이 ' + (G.potionHeal || 45) + '만큼 회복돼요</small></div><button class="m-btn sm" data-act="use-potion"' + (sv.potions <= 0 || G.hp >= G.maxHp ? ' disabled' : '') + '>사용</button></div>' +
          '</section></div>',
        foot: '<button class="m-link" data-act="close">닫기</button>' };
    }
    if (kind === 'journal' || kind === 'quest') {
      const tab = (data && data.tab) || 'main';
      const rows = QUEST_ORDER.filter((id) => QUESTS[id].cat === tab).map((id) => {
        const q = QUESTS[id], qs = qState(id), o = q.obj(sv);
        if (qs === 'locked') return '<div class="qj locked"><div class="qj-main"><div class="qj-title">' + q.title + '<em>잠김</em></div><div class="qj-desc">앞선 의뢰를 마치면 드러나요.</div></div></div>';
        const em = qs === 'available' ? '수락 가능' : qs === 'active' ? '진행 중' : qs === 'ready' ? '완료 가능' : '완수';
        const tracking = sv.tracked === id && qs !== 'done';
        const btn = qs === 'done' ? '<em class="sh-tag" style="color:#0f7a72;padding:0 6px">완료</em>' : '<button class="m-btn sm' + (tracking ? ' tracking' : '') + '" data-act="q-track" data-q="' + id + '">' + (tracking ? '추적 중' : '추적') + '</button>';
        return '<div class="qj ' + qs + '"><div class="qj-main"><div class="qj-title">' + q.title + '<em>' + em + '</em></div>' +
          '<div class="qj-desc">' + q.desc + '</div>' +
          '<div class="qj-obj' + (o.done ? ' done' : '') + '"><i></i><span>' + o.text + ' (' + o.cur + ' / ' + o.max + ')</span></div>' +
          '<div class="qj-rew">보상 · <b>' + q.rewardText + '</b></div></div>' + btn + '</div>';
      }).join('');
      return { kicker: '퀘스트 일지', title: tab === 'main' ? '메인 의뢰' : '서브 의뢰', sub: '추적할 의뢰를 고르면 상단 나침반 표식이 목표를 가리켜요.',
        body: '<div class="qtabs"><button class="' + (tab === 'main' ? 'on' : '') + '" data-act="q-tab" data-tab="main">메인 의뢰</button><button class="' + (tab === 'sub' ? 'on' : '') + '" data-act="q-tab" data-tab="sub">서브 의뢰</button></div>' + rows,
        foot: '<button class="m-link" data-act="close">닫기</button>' };
    }
    if (kind === 'settings') {
      const s = sv.settings;
      return { kicker: '설정', title: '소리와 화면', sub: '배경음악과 효과음, 화면 설정을 바꿀 수 있어요.',
        body: '<div class="set-grid">' +
          '<div class="set-sec"><h3>소리</h3>' +
          '<div class="set-row"><span>' + ICON('i-music') + ' 배경음악</span><button class="sw' + (s.ostOn ? ' on' : '') + '" role="switch" aria-checked="' + s.ostOn + '" data-act="toggle" data-k="ostOn" aria-label="배경음악"><i></i></button></div>' +
          '<div class="set-row"><span>배경음악 볼륨</span><input type="range" min="0" max="100" step="5" value="' + Math.round(s.ostVol * 100) + '" data-rng="ostVol" aria-label="배경음악 볼륨"><b id="val-ostVol">' + Math.round(s.ostVol * 100) + '</b></div>' +
          '<div class="set-row"><span>' + ICON('i-sound') + ' 효과음</span><button class="sw' + (s.sfxOn ? ' on' : '') + '" role="switch" aria-checked="' + s.sfxOn + '" data-act="toggle" data-k="sfxOn" aria-label="효과음"><i></i></button></div>' +
          '<div class="set-row"><span>효과음 볼륨</span><input type="range" min="0" max="100" step="5" value="' + Math.round(s.sfxVol * 100) + '" data-rng="sfxVol" aria-label="효과음 볼륨"><b id="val-sfxVol">' + Math.round(s.sfxVol * 100) + '</b></div>' +
          '</div>' +
          '<div class="set-sec"><h3>조작 · 화면</h3>' +
          '<div class="set-row"><span>' + ICON('i-eye') + ' 시점 감도</span><input type="range" min="50" max="200" step="10" value="' + Math.round(s.sens * 100) + '" data-rng="sens" aria-label="시점 감도"><b id="val-sens">' + s.sens.toFixed(1) + '×</b></div>' +
          '<div class="set-row"><span>' + ICON('i-shake') + ' 화면 흔들림</span><button class="sw' + (s.shake ? ' on' : '') + '" role="switch" aria-checked="' + s.shake + '" data-act="toggle" data-k="shake" aria-label="화면 흔들림"><i></i></button></div>' +
          '<div class="set-row"><span>' + ICON('i-gem') + ' 그래픽 품질</span><div class="seg">' + [['low', '낮음'], ['mid', '보통'], ['high', '높음']].map((q) => '<button class="' + (s.quality === q[0] ? 'on' : '') + '" data-act="quality" data-q="' + q[0] + '">' + q[1] + '</button>').join('') + '</div></div>' +
          '<div class="set-reset"><button class="m-btn danger" data-act="reset1">' + ICON('i-trash') + '<span id="reset-label">기록 초기화</span></button><small>모든 진행 기록이 삭제돼요.</small></div>' +
          '<div class="save-tools"><button class="m-btn sm" data-act="export-save">' + ICON('i-export') + '<span>세이브 내보내기</span></button><button class="m-btn sm" data-act="import-save">' + ICON('i-import') + '<span>세이브 불러오기</span></button><small>JSON 파일로 장기 기록을 지켜요.</small></div>' +
          '</div></div>',
        foot: '<button class="m-link" data-act="close">닫기</button>' };
    }
    if (kind === 'shop') {
      const itemRow = (iconHtml, name, desc, price, act, disabled, tag, extra) => '<div class="shop-row' + (disabled ? ' off' : '') + '">' + iconHtml + '<div class="sh-info"><b>' + name + '</b><small>' + desc + '</small></div>' + (tag ? '<em class="sh-tag">' + tag + '</em>' : '') + '<button class="m-btn sm" data-act="' + act + '"' + (disabled ? ' disabled' : '') + '>' + (extra || (price + ' <i class="sh-sun"></i>')) + '</button></div>';
      const dyeRow = DYES.map((d) => {
        const owned = sv.dyes.indexOf(d.id) >= 0, cur = sv.dye === d.id;
        return '<div class="shop-row dye' + (!owned && sv.solarite < d.price ? ' off' : '') + '">' + ART('i-cloak-dye', 'shop-ic dye-ic', '0 0 36 36', '--dye:' + d.art + ';--dye-2:' + d.art2) + '<div class="sh-info"><b>망토 염색 — ' + d.name + '</b><small>' + d.desc + '</small></div>' + (cur ? '<em class="sh-tag">착용 중</em>' : owned ? '<button class="m-btn sm" data-act="dye" data-d="' + d.id + '">적용</button>' : '<button class="m-btn sm" data-act="dye" data-d="' + d.id + '"' + (sv.solarite < d.price ? ' disabled' : '') + '>' + d.price + ' <i class="sh-sun"></i></button>') + '</div>';
      }).join('');
      return { kicker: '행상인 · 오아시스 좌판', title: '사구의 물건들', portrait: 'assets/npc-merchant.webp', portraitAlt: '행상인의 판화 초상화', sub: '“오늘도 단단히 챙겨 가시게. 작은 준비 하나가 목숨을 지켜 주지.”',
        body: '<div class="shop-wallet"><span>지닌 솔라라이트</span><b>' + ICON('i-star') + sv.solarite + '</b></div><div class="shop-list">' +
          itemRow(ART('i-potion-art', 'shop-ic'), '회복약', '마시면 체력이 ' + (G.potionHeal || 45) + '만큼 회복돼요 · 최대 ' + POTION_MAX + '개', SHOP_POTION, 'buy-potion', sv.potions >= POTION_MAX || sv.solarite < SHOP_POTION, sv.potions + ' / ' + POTION_MAX) +
          itemRow(ART('i-mat-shard', 'shop-ic'), '태양 파편', '대장간 제작과 강화에 쓰여요 · 광맥에서 직접 캘 수도 있어요', SHARD_PRICE, 'buy-shard', sv.solarite < SHARD_PRICE, '지닌 수 ' + sv.inv.shard) +
          dyeRow +
          '</div>',
        foot: '<button class="m-link" data-act="close">좌판을 떠나기</button>' };
    }
    if (kind === 'rest') {
      return { kicker: '모닥불 · 오아시스 전초기지', title: '불 곁의 휴식', sub: '모닥불 곁에서 쉬면 체력과 기력이 가득 차고, 여정이 기록돼요.',
        body: '<div class="m-list">' +
          '<button class="m-row primary" data-act="rest-heal">' + ICON('i-flame') + '<span>휴식하기</span><small>체력과 기력을 가득 채워요</small></button>' +
          '<div class="rest-time"><span>시간대</span><div class="seg">' + ['day', 'dusk', 'night'].map((tn) => '<button class="' + (G.time === tn ? 'on' : '') + '" data-act="time" data-t="' + tn + '">' + ICON(TIME_ICON[tn]) + TIME_NAMES[tn] + '</button>').join('') + '</div></div>' +
          '<button class="m-row" data-act="save">' + ICON('i-save') + '<span>기록 저장</span><small>지금 상태를 저장해요</small></button>' +
          '<button class="m-row" data-act="close">' + ICON('i-back') + '<span>떠나기</span><small>모닥불 곁을 떠나요</small></button>' +
          '</div>', foot: '' };
    }
    if (kind === 'stele' && data) {
      const lines = data.text.split('\n').map((l) => '<p>' + l + '</p>').join('');
      return { kicker: '고대 비석', title: data.title, sub: '', body: '<div class="stele-text">' + lines + '</div>', foot: '<button class="m-link" data-act="close">비석 곁을 떠나기</button>' };
    }
    if (kind === 'guide') {
      return { kicker: '도움말', title: '조작 방법', sub: '',
        body: '<div class="m-cols"><section><h3>모바일 (가로 권장)</h3>' +
          '<div class="g-row">' + ICON('i-joy') + '<span>왼쪽 끌기 — 이동 · 끝까지 밀면 달리기</span></div>' +
          '<div class="g-row">' + ICON('i-eye') + '<span>오른쪽 빈 화면 끌기 — 시점 회전</span></div>' +
          '<div class="g-row">' + ICON('i-wpn-saber') + '<span><b>공격</b> — 연달아 누르면 3연격</span></div>' +
          '<div class="g-row">' + ICON('i-jump') + '<span><b>점프</b> — 공중에서도 공격 · 회피</span></div>' +
          '<div class="g-row">' + ICON('i-wind') + '<span><b>회피</b> — 잠깐 무적 (스태미나 소모)</span></div>' +
          '<div class="g-row">' + ICON('i-flare') + '<span><b>기술</b> — 기력 25, 캐릭터마다 다름</span></div>' +
          '<div class="g-row">' + ICON('i-hand') + '<span><b>상호작용</b> — 가까이 가면 자동 표시</span></div>' +
          '<div class="g-row">' + ICON('i-bag') + '<span><b>빠른 버튼</b> — 가방 · 장비 · 수련 · 퀘스트 일지</span></div></section>' +
          '<section><h3>PC</h3><div class="g-keys">' +
          '<kbd>W A S D</kbd><span>이동</span>' +
          '<kbd>Shift 홀드</kbd><span>달리기 (스태미나 소모)</span>' +
          '<kbd>Space</kbd><span>점프 — 공중에서도 공격 · 회피</span>' +
          '<kbd>마우스 · 우클릭 드래그</kbd><span>시점 회전 (화면 클릭으로 고정)</span>' +
          '<kbd>좌클릭</kbd><span>공격 · 3연격</span>' +
          '<kbd>Shift 탭 · C · Alt</kbd><span>회피 (우클릭 짧게도 회피)</span>' +
          '<kbd>Q · F</kbd><span>기술 (기력 25)</span>' +
          '<kbd>E</kbd><span>상호작용</span>' +
          '<kbd>R · Esc</kbd><span>회복약 · 일시정지</span>' +
          '</div></section></div>',
        foot: '<button class="m-link" data-act="close">알겠어요</button>' };
    }
    /* ══════════ v2.0 새 시트 ══════════ */
    const ART40 = (id) => '<svg class="itm-art" viewBox="0 0 40 40" aria-hidden="true"><use href="#' + id + '"/></svg>';
    const LINE40 = (id) => '<span class="itm-art" style="display:grid;place-items:center">' + ICON(id) + '</span>';
    const discMul = sv.smithDiscount ? 0.8 : 1;
    const smCost = (c) => ({ sol: Math.round((c.sol || 0) * discMul), shard: c.shard || 0, core: c.core || 0, tablet: c.tablet || 0 });
    const canPay = (c) => sv.solarite >= c.sol && sv.inv.shard >= c.shard && sv.inv.core >= c.core && sv.inv.tablet >= c.tablet;
    const costHtml = (c) => {
      const p = [];
      if (c.sol) p.push('<span class="' + (sv.solarite >= c.sol ? 'ok' : 'no') + '">' + c.sol + ' 솔라라이트</span>');
      if (c.shard) p.push('<span class="' + (sv.inv.shard >= c.shard ? 'ok' : 'no') + '">태양 파편 ' + c.shard + '</span>');
      if (c.core) p.push('<span class="' + (sv.inv.core >= c.core ? 'ok' : 'no') + '">청동 핵 ' + c.core + '</span>');
      if (c.tablet) p.push('<span class="' + (sv.inv.tablet >= c.tablet ? 'ok' : 'no') + '">유적 석판 ' + c.tablet + '</span>');
      return p.join('<br>');
    };
    if (kind === 'smith') {
      const lv = sv.upgrade, maxed = lv >= UPGRADE_MAX;
      const upC = smCost({ sol: 110 + lv * 60, shard: 1 + (lv >= 2 ? 1 : 0), core: lv >= 3 ? 1 : 0 });
      const upRow = maxed
        ? '<div class="sm-row off">' + LINE40('i-hammer') + '<div class="sm-info"><b>현재 무기 강화 +' + lv + '</b><small>더 이상 벼릴 수 없어요 · 최고 등급이에요</small></div><em class="sh-tag">최고</em></div>'
        : '<div class="sm-row' + (canPay(upC) ? '' : ' off') + '">' + LINE40('i-hammer') + '<div class="sm-info"><b>현재 무기 강화 +' + lv + ' → +' + (lv + 1) + '</b><small>공격력 +3 · ' + (WEAPONS[sv.equip.weapon].id === 'base' ? def.weapon : WEAPONS[sv.equip.weapon].name) + '</small></div><div class="sm-cost">' + costHtml(upC) + '</div><button class="m-btn sm" data-act="smith-upgrade"' + (canPay(upC) ? '' : ' disabled') + '>벼리기</button></div>';
      const wRows = ['dawn', 'ember', 'blackiron'].map((id) => {
        const w = WEAPONS[id], owned = sv.owned.weapons.indexOf(id) >= 0, c = smCost(w.craft);
        const right = owned ? (sv.equip.weapon === id ? '<em class="sh-tag">착용 중</em>' : '<button class="m-btn sm" data-act="equip-w" data-id="' + id + '">장착</button>') : '<div class="sm-cost">' + costHtml(c) + '</div><button class="m-btn sm" data-act="craft-weapon" data-id="' + id + '"' + (canPay(c) ? '' : ' disabled') + '>제작</button>';
        return '<div class="sm-row' + (!owned && !canPay(c) ? ' off' : '') + '">' + ART40(w.icon) + '<div class="sm-info"><b>' + w.name + '</b><small>' + w.desc + '</small></div>' + right + '</div>';
      }).join('');
      const aRows = ['windfeather', 'emberamber', 'ancientshield'].map((id) => {
        const a = AMULETS[id], owned = sv.owned.amulets.indexOf(id) >= 0, c = smCost(a.craft);
        const right = owned ? (sv.equip.amulet === id ? '<em class="sh-tag">착용 중</em>' : '<button class="m-btn sm" data-act="equip-a" data-id="' + id + '">장착</button>') : '<div class="sm-cost">' + costHtml(c) + '</div><button class="m-btn sm" data-act="craft-amulet" data-id="' + id + '"' + (canPay(c) ? '' : ' disabled') + '>제작</button>';
        return '<div class="sm-row' + (!owned && !canPay(c) ? ' off' : '') + '">' + ART40(a.icon) + '<div class="sm-info"><b>' + a.name + '</b><small>' + a.desc + '</small></div>' + right + '</div>';
      }).join('');
      return { kicker: '대장장이 무나 · 화덕과 모루', title: '무기 강화 · 장비 제작', portrait: 'assets/npc-muna.webp', portraitAlt: '대장장이 무나의 판화 초상화',
        sub: '“불은 네가 가져온 모래철 냄새를 좋아하네.” 무엇을 벼릴지 골라 봐요.',
        body: '<div class="sm-wallet"><span>' + ICON('i-star') + '<b>' + sv.solarite + '</b></span><span>' + ICON('i-mat-shard') + '<b>' + sv.inv.shard + '</b></span><span>' + ICON('i-mat-core') + '<b>' + sv.inv.core + '</b></span><span>' + ICON('i-mat-tablet') + '<b>' + sv.inv.tablet + '</b></span>' + (sv.smithDiscount ? '<em>모래철의 은혜 · 20% 할인 중</em>' : '') + '</div>' +
          '<div class="m-sec-h">무기 강화 <small>현재 +' + lv + ' / ' + UPGRADE_MAX + '</small></div>' + upRow +
          '<div class="m-sec-h">무기 제작 <small>한 자루만 장착할 수 있어요</small></div>' + wRows +
          '<div class="m-sec-h">부적 제작 <small>능력치가 바로 바뀌어요</small></div>' + aRows,
        foot: '<button class="m-link" data-act="close">대장간을 나서기</button>' };
    }
    if (kind === 'inventory') {
      const mats = MAT_ORDER.map((id) => { const m = MATS[id]; return '<div class="inv-card">' + ART40(m.icon) + '<div><b>' + m.name + '</b><small>' + m.desc + '</small></div><em>' + sv.inv[id] + '</em></div>'; }).join('');
      const wRow = (id) => { const w = WEAPONS[id], on = sv.equip.weapon === id; return '<div class="sm-row' + (on ? '' : '') + '">' + ART40(w.icon) + '<div class="sm-info"><b>' + w.name + (on ? ' · 착용 중' : '') + '</b><small>' + w.desc + '</small></div>' + (on ? '<em class="sh-tag">착용 중</em>' : '<button class="m-btn sm" data-act="equip-w" data-id="' + id + '">장착</button>') + '</div>'; };
      const aRow = (id) => { const a = AMULETS[id], on = sv.equip.amulet === id; return '<div class="sm-row">' + ART40(a.icon) + '<div class="sm-info"><b>' + a.name + '</b><small>' + a.desc + '</small></div>' + (on ? '<button class="m-btn sm" data-act="unequip-a">해제</button>' : '<button class="m-btn sm" data-act="equip-a" data-id="' + id + '">장착</button>') + '</div>'; };
      const rRow = (id) => { const r = RELICS[id], on = sv.equip.relic === id; return '<div class="sm-row">' + ART40(r.icon) + '<div class="sm-info"><b>' + r.name + '</b><small>' + r.desc + '</small></div>' + (on ? '<button class="m-btn sm" data-act="unequip-r">해제</button>' : '<button class="m-btn sm" data-act="equip-r" data-id="' + id + '">장착</button>') + '</div>'; };
      const cRows = DYES.map((d) => { const owned = sv.dyes.indexOf(d.id) >= 0, cur = sv.dye === d.id; return '<div class="sm-row' + (owned ? '' : ' off') + '"><svg class="itm-art" viewBox="0 0 36 36" aria-hidden="true" style="--dye:' + d.art + ';--dye-2:' + d.art2 + '"><use href="#i-cloak-dye"/></svg><div class="sm-info"><b>망토 — ' + d.name + '</b><small>' + d.desc + '</small></div>' + (cur ? '<em class="sh-tag">착용 중</em>' : owned ? '<button class="m-btn sm" data-act="equip-cloak" data-d="' + d.id + '">착용</button>' : '<em class="sh-tag">행상인 좌판</em>') + '</div>'; }).join('');
      const ownedAm = sv.owned.amulets.length ? sv.owned.amulets.map(aRow).join('') : '<p class="m-note">' + ICON('i-amulet') + ' 아직 가진 부적이 없어요 — 대장간에서 만들거나 의뢰로 받아요.</p>';
      const ownedRe = sv.owned.relics.length ? sv.owned.relics.map(rRow).join('') : '<p class="m-note">' + ICON('i-relic') + ' 아직 가진 성물이 없어요 — 챕터 1을 마치면 얻어요.</p>';
      return { kicker: '가방', title: '지닌 것들', sub: '지닌 솔라라이트 <b style="font-family:var(--f-n);font-size:1.25em;color:#2c190a">' + sv.solarite + '</b> · 수련점 <b style="font-family:var(--f-n);font-size:1.25em;color:#2c190a">' + (sv.sp || 0) + '</b>',
        body: '<div class="m-sec-h">재료</div><div class="inv-grid">' + mats + '</div>' +
          '<div class="m-sec-h">무기</div>' + sv.owned.weapons.map(wRow).join('') +
          '<div class="m-sec-h">부적</div>' + ownedAm +
          '<div class="m-sec-h">성물</div>' + ownedRe +
          '<div class="m-sec-h">망토</div>' + cRows,
        foot: '<button class="m-link" data-act="close">가방 닫기</button>' };
    }
    if (kind === 'equipment') {
      const st = G.stats || computeStats(def, sv);
      const w = st.w, am = st.am, rl = st.rl, dy = DYES.find((d) => d.id === sv.dye) || DYES[0];
      const slot = (label, iconHtml, name, desc, empty, btn) => '<div class="eq-slot' + (empty ? ' empty' : '') + '"><span class="eq-l">' + label + '</span>' + iconHtml + '<b>' + name + '</b><small>' + desc + '</small>' + (btn || '') + '</div>';
      const wIcon = w.id === 'base' ? LINE40('i-wpn-' + def.style) : ART40(w.icon);
      const aIcon = sv.equip.amulet ? ART40(am.icon) : LINE40('i-amulet');
      const rIcon = sv.equip.relic ? ART40(rl.icon) : LINE40('i-relic');
      const cIcon = '<svg class="itm-art" viewBox="0 0 36 36" aria-hidden="true" style="--dye:' + dy.art + ';--dye-2:' + dy.art2 + '"><use href="#i-cloak-dye"/></svg>';
      const stat = (l, v) => '<div class="m-stat"><span>' + l + '</span><b>' + v + '</b></div>';
      return { kicker: '장비', title: def.name + '의 장비 <em>4슬롯</em>', sub: '장착을 바꾸면 능력치와 3D 망토·무기 빛이 바로 바뀌어요.',
        body: '<div class="eq-grid">' +
          slot('무기', wIcon, w.id === 'base' ? def.weapon : w.name, '강화 +' + sv.upgrade + ' · ' + w.desc, false, '<button class="m-btn sm" data-act="open-inventory">바꾸기</button>') +
          slot('망토', cIcon, dy.name, dy.desc, false, '<button class="m-btn sm" data-act="open-inventory">바꾸기</button>') +
          slot('부적', aIcon, sv.equip.amulet ? am.name : '비어 있음', sv.equip.amulet ? am.desc : '부적을 장착해 보세요', !sv.equip.amulet, sv.equip.amulet ? '<button class="m-btn sm" data-act="unequip-a">해제</button>' : '<button class="m-btn sm" data-act="open-inventory">고르기</button>') +
          slot('성물', rIcon, sv.equip.relic ? rl.name : '비어 있음', sv.equip.relic ? rl.desc : '챕터를 마치면 얻어요', !sv.equip.relic, sv.equip.relic ? '<button class="m-btn sm" data-act="unequip-r">해제</button>' : '') +
          '</div>' +
          '<div class="eq-stats">' + stat('공격력', Math.round(st.atk * 10) / 10) + stat('최대 체력', st.hp) + stat('치명타', Math.round(st.crit * 100) + '%') + stat('받는 피해', Math.round(st.dmgTake * 100) + '%') + stat('이동 속도', (def.speed * st.speedMul).toFixed(1)) + stat('기력 회복', st.enRegen.toFixed(1) + ' / 초') + stat('최대 기력', st.maxEn) + stat('회복약 효능', '+' + st.potionHeal) + stat('회피 기력', st.dodgeCost) + stat('최대 스태미나', st.maxSt) + '</div>',
        foot: '<button class="m-link" data-act="close">닫기</button>' };
    }
    if (kind === 'skills') {
      const cols = SKILLS.map((b) => {
        const lv = sv.skills[b.id];
        const nodes = b.nodes.map((n, i) => {
          const on = lv[i] === 1, prevOk = i === 0 || lv[i - 1] === 1;
          const locked = !on && !prevOk;
          const right = on ? '<span class="sk-own">해금됨</span>' : (locked ? ICON('i-lock') : '<button class="m-btn sm" data-act="skill-unlock" data-b="' + b.id + '" data-i="' + i + '"' + ((sv.sp || 0) > 0 ? '' : ' disabled') + '>해금</button>');
          return '<div class="sk-node' + (on ? ' on' : '') + (locked ? ' locked' : '') + '">' + ICON(n.icon, 'sk-ic') + '<div class="sk-tx"><b>' + (i + 1) + '단계 · ' + n.name + '</b><small>' + n.desc + '</small></div>' + right + '</div>';
        }).join('');
        return '<section class="sk-branch"><h3>' + b.name + '<small>' + b.tag + '</small></h3>' + nodes + '</section>';
      }).join('');
      return { kicker: '수련 · 스킬 트리', title: '세 갈래의 수련 <em>9노드</em>',
        sub: '레벨이 오를 때마다 수련점을 1점씩 받아요. 한 갈래는 위에서부터 차례로 열려요.',
        body: '<div class="sk-head"><span class="sk-sp">' + ICON('i-spark') + '수련점 ' + (sv.sp || 0) + '</span><small>해금한 수련은 즉시 능력치와 전투에 반영돼요</small></div><div class="sk-grid">' + cols + '</div>',
        foot: '<button class="m-link" data-act="close">닫기</button>' };
    }
    if (kind === 'codex') {
      const tab = (data && data.tab) || 'lore';
      const cnt = { lore: sv.codex.lore.length, relics: sv.codex.relics.length, monsters: sv.codex.monsters.length };
      let list = '';
      if (tab === 'lore') list = CODEX_LORE.map((e) => { const on = sv.codex.lore.indexOf(e.id) >= 0; return '<div class="cx-card' + (on ? '' : ' locked') + '">' + ICON(on ? e.icon : 'i-lock') + '<div><b>' + (on ? e.title : '아직 모르는 이야기') + '</b>' + (on ? '<p>' + e.text + '</p>' : '<p>비석을 읽고 봉인을 조사하면 이 땅의 이야기가 채워져요.</p>') + '</div></div>'; }).join('');
      else if (tab === 'relics') list = CODEX_RELICS.map((e) => { const on = sv.codex.relics.indexOf(e.id) >= 0; return '<div class="cx-card' + (on ? '' : ' locked') + '">' + (on ? ART40(e.icon) : ICON('i-lock')) + '<div><b>' + (on ? e.name : '아직 모르는 유물') + '</b>' + (on ? '<p>' + e.text + '</p>' : '<p>대장간에서 제작하거나 의뢰 보상으로 받을 수 있어요.</p>') + '</div></div>'; }).join('');
      else list = CODEX_MONSTERS.map((e) => { const on = sv.codex.monsters.indexOf(e.id) >= 0; return '<div class="cx-card' + (on ? '' : ' locked') + '">' + (on ? ART40(e.icon) : ICON('i-lock')) + '<div><b>' + (on ? e.name : '아직 모르는 파수꾼') + '</b>' + (on ? '<p>' + e.text + '</p>' : '<p>유적에서 마주치고 쓰러뜨리면 기록돼요.</p>') + '</div></div>'; }).join('');
      const tabBtn = (id, label) => '<button class="' + (tab === id ? 'on' : '') + '" data-act="cx-tab" data-tab="' + id + '">' + label + ' ' + cnt[id] + '/' + { lore: CODEX_LORE.length, relics: CODEX_RELICS.length, monsters: CODEX_MONSTERS.length }[id] + '</button>';
      return { kicker: '도감', title: '칼리마의 기록', sub: '읽은 비석, 만든 유물, 마주친 파수꾼이 여기 한 권에 쌓여요.',
        body: '<div class="qtabs">' + tabBtn('lore', '세계관') + tabBtn('relics', '유물') + tabBtn('monsters', '몬스터') + '</div><div class="cx-grid">' + list + '</div>',
        foot: '<button class="m-link" data-act="close">도감 닫기</button>' };
    }
    if (kind === 'dialogue' && data) {
      const npc = NPCS[data] || NPCS.elder;
      const qlist = npc.quests || [];
      const anyDone = qlist.length > 0 && qlist.every((id) => qState(id) === 'done');
      const lines = [anyDone ? npc.greetDone : npc.greet];
      if (data === 'elder' && qState('m1') === 'active') lines.push('봉인은 아직 너를 기다리고 있단다. 하늘로 솟은 빛기둥을 따라가 보게.');
      if (data === 'elder' && qState('m2') === 'active') lines.push('남쪽 제단의 거병은 느리지만 한 번 내려치면 넓게 베어. 회피의 틈을 노려야 한단다.');
      if (data === 'muna') lines.push('제련도 제작도 내가 벼려 주지. 재료만 넉넉하다면 말야.');
      if (data === 'yasin') lines.push('도감에 적은 이야기는 언제든 꺼내 볼 수 있답니다.');
      const blocks = qlist.map((id) => {
        const q = QUESTS[id], qs = qState(id);
        if (qs === 'locked') return '';
        if (qs === 'done') return '<div class="dlg-quest"><div class="dq-head"><b>' + q.title + '</b><em class="done">완수</em></div></div>';
        const o = q.obj(sv);
        const em = qs === 'available' ? '수락 가능' : qs === 'active' ? '진행 중' : '완료 가능';
        const btn = qs === 'available' ? '<button class="m-btn sm primary" data-act="q-accept" data-q="' + id + '">의뢰 수락</button>' : qs === 'ready' ? '<button class="m-btn sm primary" data-act="q-complete" data-q="' + id + '">의뢰 완료</button>' : '';
        return '<div class="dlg-quest"><div class="dq-head"><b>' + q.title + '</b><em class="' + (qs === 'ready' ? 'ready' : '') + '">' + em + '</em>' + btn + '</div>' +
          '<div class="dq-desc">' + q.desc + '</div>' +
          '<div class="dq-obj' + (o.done ? ' done' : '') + '"><i></i><span>' + o.text + ' (' + o.cur + ' / ' + o.max + ')</span></div>' +
          '<div class="dq-rew">보상 · <b>' + q.rewardText + '</b></div></div>';
      }).join('');
      const extra = data === 'muna' ? '<button class="m-link" data-act="open-smith">' + ICON('i-anvil') + '<span>대장간 열기</span>' + ICON('i-chevron') + '</button>' : '<button class="m-link" data-act="open-journal">' + ICON('i-scroll') + '<span>퀘스트 일지</span>' + ICON('i-chevron') + '</button>';
      const body = '<div class="dlg"><div class="dlg-ava"><img class="dlg-portrait" src="' + npc.portrait + '" alt="' + npc.name + '의 판화 초상화" draggable="false"></div><div class="dlg-body">' + lines.map((l) => '<p class="dlg-line">' + l + '</p>').join('') + '<div class="dlg-acts">' + extra + '</div>' + blocks + '</div></div>';
      return { kicker: npc.title, title: npc.name, sub: '', body, foot: '<button class="m-link" data-act="close">닫기</button>' };
    }
    return { kicker: '', title: '', sub: '', body: '<p>준비 중</p>', foot: '' };
  }
  function syncSettingsUI() {
    const s = sv.settings;
    $$('#modal [data-rng]').forEach((el) => {
      const k = el.dataset.rng;
      const v = k === 'sens' ? s.sens * 100 : s[k] * 100;
      el.value = v;
      const out = $('#val-' + k); if (out) out.textContent = k === 'sens' ? s.sens.toFixed(1) + '×' : Math.round(v);
    });
    $$('#modal .sw').forEach((b) => { const on = !!s[b.dataset.k]; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
    $$('#modal [data-act="quality"]').forEach((b) => b.classList.toggle('on', b.dataset.q === s.quality));
    $$('#modal [data-act="reset1"]').forEach((b) => { b.classList.remove('armed'); b.innerHTML = ICON('i-trash') + '<span>기록 초기화</span>'; });
  }
  function onModalClick(e) {
    const sw = e.target.closest && e.target.closest('.sw');
    if (sw) { const k = sw.dataset.k; sv.settings[k] = !sv.settings[k]; applySettingsToAudio(); saveSoon(); syncSettingsUI(); KA.sfx('ui'); return; }
    if (e.target === $('#modal')) { if (performance.now() - (G.modalOpenedAt || 0) < 400) return; if (['stele', 'status', 'quest', 'journal', 'equipment', 'inventory', 'skills', 'codex', 'guide', 'shop', 'rest', 'smith', 'dialogue'].indexOf(G.modal) >= 0) closeModal(); return; }
  }
  document.addEventListener('input', (e) => {
    const el = e.target; if (!el || !el.dataset || !el.dataset.rng) return;
    const k = el.dataset.rng, v = Number(el.value);
    if (k === 'sens') sv.settings.sens = clamp(v / 100, 0.5, 2); else sv.settings[k] = clamp(v / 100, 0, 1);
    const out = $('#val-' + k); if (out) out.textContent = k === 'sens' ? sv.settings.sens.toFixed(1) + '×' : Math.round(v);
    applySettingsToAudio(); saveSoon();
  });
  function onAction(b) {
    if (G.modal && performance.now() - (G.modalOpenedAt || 0) < 320 && b.closest('#modal-body')) return; // 모달이 열린 직후 같은 손가락의 클릭이 새 버튼에 닿는 것을 막는다
    const act = b.dataset.act;
    if (act === 'close') { closeModal(); return; }
    if (act === 'open-status') { openModal('status'); KA.sfx('open'); return; }
    if (act === 'open-quest' || act === 'open-journal') { openModal('journal'); KA.sfx('open'); return; }
    if (act === 'open-equipment') { openModal('equipment'); KA.sfx('open'); return; }
    if (act === 'open-inventory') { openModal('inventory'); KA.sfx('open'); return; }
    if (act === 'open-skills') { openModal('skills'); KA.sfx('open'); return; }
    if (act === 'open-codex') { openModal('codex'); KA.sfx('open'); return; }
    if (act === 'open-smith') { openModal('smith'); KA.sfx('open'); return; }
    if (act === 'open-settings') { openModal('settings'); KA.sfx('open'); return; }
    if (act === 'open-guide') { openModal('guide'); KA.sfx('open'); return; }
    if (act === 'to-title') { saveNow(); hideAllModals(); G.reselect = false; fadeTo(() => { setScreen('title'); refreshTitle(); }); return; }
    if (act === 'to-camp') { hideAllModals(); fadeTo(() => { quickTravelCamp(); }); return; }
    if (act === 'to-select') {
      hideAllModals(); sv.pos = { x: G.pos.x, z: G.pos.z, yaw: G.yaw }; sv.hp = G.hp; saveNow();
      G.reselect = true; fadeTo(() => setScreen('select'));
      return;
    }
    if (act === 'use-potion') { usePotion(); if (G.modal === 'status') openModal('status'); return; }
    if (act === 'quality') { sv.settings.quality = b.dataset.q; applyQuality(b.dataset.q); saveSoon(); syncSettingsUI(); KA.sfx('ui'); return; }
    if (act === 'reset1') {
      if (!b.classList.contains('armed')) { b.classList.add('armed'); b.innerHTML = ICON('i-trash') + '<span>한 번 더 누르면 모두 지워져요</span>'; KA.sfx('ui'); }
      else { try { localStorage.removeItem(SAVE_KEY); localStorage.removeItem(SAVE_KEY_V1); } catch (err) {} sv = freshSave(); G.pendingSettings = null; location.reload(); }
      return;
    }
    if (act === 'buy-potion') {
      if (sv.potions >= POTION_MAX || sv.solarite < SHOP_POTION) return;
      sv.solarite -= SHOP_POTION; sv.potions++; KA.sfx('buy'); ribbon('회복약 × 1', '체력을 ' + (G.potionHeal || 45) + '만큼 채웠어요 · 남은 회복약 ' + sv.potions + '개', 'i-flask'); saveNow(); openModal('shop'); return;
    }
    if (act === 'buy-shard') {
      if (sv.solarite < SHARD_PRICE) return;
      sv.solarite -= SHARD_PRICE; sv.inv.shard++; KA.sfx('buy'); ribbon('태양 파편 × 1', '지닌 수 ' + sv.inv.shard + ' · 대장간 제작과 강화에 쓰여요', 'i-mat-shard'); refreshQuests(); saveNow(); updateHud(); openModal('shop'); return;
    }
    if (act === 'dye') {
      const d = DYES.find((x) => x.id === b.dataset.d); if (!d) return;
      const owned = sv.dyes.indexOf(d.id) >= 0;
      if (!owned) { if (sv.solarite < d.price) return; sv.solarite -= d.price; sv.dyes.push(d.id); KA.sfx('buy'); ribbon('망토 염색 — ' + d.name, d.desc, 'i-cloak'); } else { KA.sfx('ui'); }
      sv.dye = d.id; applyDye(); saveNow(); updateHud(); openModal('shop'); return;
    }
    if (act === 'rest-heal') {
      G.hp = G.maxHp; G.st = G.maxSt; G.en = G.maxEn; sv.hp = G.hp; saveNow(); KA.sfx('quest', { p: 0.7 }); closeModal(); banner('휴식', '체력과 기력이 가득 찼어요 — 여정도 기록했어요'); updateHud(); return;
    }
    if (act === 'save') { sv.pos = { x: G.pos.x, z: G.pos.z, yaw: G.yaw }; sv.hp = G.hp; sv.time = G.time; saveNow(); KA.sfx('ui'); toast('기록했어요'); return; }
    if (act === 'time') {
      const tn = b.dataset.t; G.time = tn; sv.time = tn; world.setTime(tn, false); saveNow(); KA.sfx('bell', { p: 0.5 }); openModal('rest'); toast('시간대를 ' + TIME_NAMES[tn] + '으로 바꿨어요'); return;
    }
    /* ── v2.0 동작 ── */
    if (act === 'q-tab') { openModal('journal', { tab: b.dataset.tab }); KA.sfx('ui'); return; }
    if (act === 'q-track') { const id = b.dataset.q; if (!QUESTS[id] || qState(id) === 'done') return; sv.tracked = id; saveSoon(); updateHud(); KA.sfx('ui'); ribbon('추적 중 — ' + QUESTS[id].title, '상단 나침반 표식이 목표를 가리켜요', 'i-target'); openModal('journal', { tab: QUESTS[id].cat }); return; }
    if (act === 'q-accept') { const id = b.dataset.q; acceptQuest(id); openModal('dialogue', QUESTS[id].giver); return; }
    if (act === 'q-complete') { completeQuestByClick(b.dataset.q); return; }
    if (act === 'cx-tab') { openModal('codex', { tab: b.dataset.tab }); KA.sfx('ui'); return; }
    if (act === 'smith-upgrade') { smithUpgrade(); return; }
    if (act === 'craft-weapon') { craftItem('w', b.dataset.id); return; }
    if (act === 'craft-amulet') { craftItem('a', b.dataset.id); return; }
    if (act === 'equip-w') { equipWeapon(b.dataset.id); return; }
    if (act === 'equip-a') { equipAmulet(b.dataset.id); return; }
    if (act === 'equip-r') { equipRelic(b.dataset.id); return; }
    if (act === 'unequip-a') { sv.equip.amulet = null; refreshHeroDerived(); saveNow(); updateHud(); KA.sfx('ui'); reopenGear(); return; }
    if (act === 'unequip-r') { sv.equip.relic = null; refreshHeroDerived(); saveNow(); updateHud(); KA.sfx('ui'); reopenGear(); return; }
    if (act === 'equip-cloak') { const d = b.dataset.d; if (sv.dyes.indexOf(d) < 0) return; sv.dye = d; applyDye(); saveNow(); updateHud(); KA.sfx('ui'); reopenGear(); return; }
    if (act === 'skill-unlock') { skillUnlock(b.dataset.b, Number(b.dataset.i)); return; }
    if (act === 'export-save') { exportSave(); return; }
    if (act === 'import-save') { const sf = $('#save-file'); if (sf) sf.click(); return; }
  }
  function reopenGear() { if (G.modal === 'equipment') openModal('equipment'); else if (G.modal === 'inventory') openModal('inventory'); else if (G.modal === 'smith') openModal('smith'); }
  function equipWeapon(id) { if (!WEAPONS[id] || sv.owned.weapons.indexOf(id) < 0) return; sv.equip.weapon = id; refreshHeroDerived(); saveNow(); updateHud(); KA.sfx('buy'); ribbon('무기 교체 — ' + WEAPONS[id].name, WEAPONS[id].desc, 'i-sword'); reopenGear(); }
  function equipAmulet(id) { if (!AMULETS[id] || sv.owned.amulets.indexOf(id) < 0) return; sv.equip.amulet = id; refreshHeroDerived(); saveNow(); updateHud(); KA.sfx('buy'); ribbon('부적 장착 — ' + AMULETS[id].name, AMULETS[id].desc, 'i-amulet'); reopenGear(); }
  function equipRelic(id) { if (!RELICS[id] || sv.owned.relics.indexOf(id) < 0) return; sv.equip.relic = id; refreshHeroDerived(); saveNow(); updateHud(); KA.sfx('buy'); ribbon('성물 장착 — ' + RELICS[id].name, RELICS[id].desc, 'i-relic'); reopenGear(); }
  function skillUnlock(branch, i) {
    const b = SKILLS.find((x) => x.id === branch); if (!b) return;
    const lv = sv.skills[branch]; if (lv[i] === 1 || (i > 0 && lv[i - 1] !== 1) || (sv.sp || 0) <= 0) return;
    lv[i] = 1; sv.sp--; refreshHeroDerived(); saveNow(); updateHud(); KA.sfx('levelup', { p: 0.55 });
    ribbon('수련 해금 — ' + b.nodes[i].name, b.nodes[i].desc, 'i-spark'); openModal('skills');
  }
  function smithCost(c) { const m = sv.smithDiscount ? 0.8 : 1; return { sol: Math.round((c.sol || 0) * m), shard: c.shard || 0, core: c.core || 0, tablet: c.tablet || 0 }; }
  function payCost(c) { if (sv.solarite < c.sol || sv.inv.shard < c.shard || sv.inv.core < c.core || sv.inv.tablet < c.tablet) return false; sv.solarite -= c.sol; sv.inv.shard -= c.shard; sv.inv.core -= c.core; sv.inv.tablet -= c.tablet; return true; }
  function smithUpgrade() {
    if (sv.upgrade >= UPGRADE_MAX) return;
    const c = smithCost({ sol: 110 + sv.upgrade * 60, shard: 1 + (sv.upgrade >= 2 ? 1 : 0), core: sv.upgrade >= 3 ? 1 : 0 });
    if (!payCost(c)) { toast('재료나 솔라라이트가 모자라요'); return; }
    sv.upgrade++; refreshHeroDerived(); saveNow(); updateHud(); KA.sfx('buy'); KA.sfx('heavy', { p: 0.5 });
    ribbon('무기 강화 +' + sv.upgrade, '공격력이 3만큼 올랐어요 · 지금 공격력 ' + (Math.round(G.atk * 10) / 10), 'i-anvil'); openModal('smith');
  }
  function craftItem(kind, id) {
    const tbl = kind === 'w' ? WEAPONS : AMULETS, ownKey = kind === 'w' ? 'weapons' : 'amulets';
    const it = tbl[id]; if (!it || !it.craft) return;
    if (sv.owned[ownKey].indexOf(id) >= 0) return;
    const c = smithCost(it.craft); if (!payCost(c)) { toast('재료나 솔라라이트가 모자라요'); return; }
    sv.owned[ownKey].push(id);
    if (kind === 'w') sv.equip.weapon = id; else sv.equip.amulet = id;
    discoverRelic(id); refreshHeroDerived(); saveNow(); updateHud(); KA.sfx('buy'); KA.sfx('heavy', { p: 0.6 });
    ribbon('제작 완료 — ' + it.name, it.desc + ' · 바로 장착했어요', it.icon); openModal('smith');
  }
  function completeQuestByClick(id) {
    const q = QUESTS[id]; if (!q || qState(id) !== 'ready') return;
    completeQuestById(id);
    if (id === 'm3') {
      hideAllModals(); saveNow();
      startStory('ending', () => { ribbon('두 태양의 인장', '챕터 1 완료 — 이제 사구를 자유롭게 걸어요', 'i-relic'); saveNow(); updateHud(); });
    } else openModal('dialogue', q.giver);
  }
  function exportSave() {
    if (G.screen === 'play') { sv.pos = { x: G.pos.x, z: G.pos.z, yaw: G.yaw }; sv.hp = G.hp; }
    const json = JSON.stringify(sv, null, 2);
    window.__kalimaExport = json;
    try {
      const blob = new Blob([json], { type: 'application/json' }); const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); const d = new Date();
      const stamp = d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '-' + String(d.getHours()).padStart(2, '0') + String(d.getMinutes()).padStart(2, '0');
      a.href = url; a.download = 'kalima-save-' + stamp + '.json'; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => { try { URL.revokeObjectURL(url); } catch (e) {} }, 2000);
    } catch (e) {}
    KA.sfx('ui'); toast('세이브 파일을 내보냈어요 · ' + KC.HEROES[sv.char].name + ' LV ' + sv.lv);
  }
  function applyLoadedSave(next) {
    sv = next;
    if (!G.hero || G.heroKey !== sv.char) setHero(sv.char);
    G.time = sv.time || 'day';
    applySettingsToAudio(); applyQuality(sv.settings.quality || 'mid');
    applyDye(); refreshHeroDerived(); applyWorldState();
    if (G.screen === 'play') {
      const sp = sv.pos && isFinite(sv.pos.x) ? sv.pos : { x: 1.0, z: 11.6 };
      G.pos.set(sp.x, KW.DUNE.h(sp.x, sp.z), sp.z); G.yaw = sp.yaw || 0;
      G.camYaw = G.yaw + Math.PI; G.hp = clamp(sv.hp == null ? G.maxHp : sv.hp, 1, G.maxHp); G.st = G.maxSt; G.en = G.maxEn;
      buildEnemies(); updateHud();
    }
    refreshQuests(); saveNow(); refreshTitle();
  }
  function importSaveText(text) {
    try {
      const next = normalizeSave(JSON.parse(text));
      if (!next) { toast('칼리마 세이브 파일이 아니에요'); KA.sfx('ui', { p: 0.4 }); return false; }
      next.started = true; next.prologueDone = true;
      applyLoadedSave(next);
      ribbon('세이브 불러오기 완료', KC.HEROES[next.char].name + ' · LV ' + next.lv + ' · 솔라라이트 ' + next.solarite, 'i-import');
      if (G.modal) openModal('settings');
      return true;
    } catch (e) { toast('세이브 파일을 읽지 못했어요'); return false; }
  }

  /* ───────── HUD · 토스트 · 배너 · 데미지 숫자 ───────── */
  function updateHud() {
    if (!G.hero) return;
    const def = G.hero.def;
    $('#hud-name').textContent = def.name;
    $('#hud-title').textContent = def.title;
    $('#hud-lv').textContent = 'LV ' + sv.lv;
    const hpP = clamp(G.hp / G.maxHp, 0, 1) * 100, stP = clamp(G.st / G.maxSt, 0, 1) * 100, enP = clamp(G.en / G.maxEn, 0, 1) * 100;
    $('#hp-fill').style.width = hpP + '%'; $('#hp-num').textContent = Math.max(0, Math.round(G.hp)) + ' / ' + G.maxHp;
    $('#st-fill').style.width = stP + '%'; $('#en-fill').style.width = enP + '%';
    $('#hp-bar').classList.toggle('low', hpP < 30);
    $('#en-num').textContent = Math.round(G.en);
    $('#hud-solarite-num').textContent = sv.solarite;
    $('#pot-count').textContent = sv.potions;
    $('#btn-potion').classList.toggle('empty', sv.potions <= 0);
    $('#skill-cd').style.height = (G.skSt ? 100 : 0) + '%';
    $('#btn-skill').classList.toggle('ready', G.en >= 25);
    $('#btn-interact').classList.toggle('on', !!G.curInteract);
    $('#interact-label').textContent = G.curInteract ? G.curInteract.label : '상호작용';
    $('#prompt').classList.toggle('on', !!G.curInteract);
    // 퀘스트 트래커 (추적 중인 의뢰)
    const tid = sv.tracked, tq = QUESTS[tid];
    if (tq && qState(tid) !== 'done') {
      const to = tq.obj(sv), ts = qState(tid);
      $('#quest-cat').textContent = tq.cat === 'main' ? '메인 의뢰' : '서브 의뢰';
      $('#quest-state').textContent = ts === 'ready' ? '보고하기' : (ts === 'available' ? '수락 대기' : '진행 중');
      $('#quest-title').textContent = tq.title;
      $('#quest-obj').innerHTML = '<div class="qo' + (to.done ? ' done' : '') + '"><i></i><span>' + to.text + ' (' + to.cur + ' / ' + to.max + ')</span></div>';
    } else {
      $('#quest-cat').textContent = '여정'; $('#quest-state').textContent = '자유 탐험';
      $('#quest-title').textContent = '사구의 끝까지';
      $('#quest-obj').innerHTML = '<div class="qo"><i></i><span>퀘스트 일지에서 새 의뢰를 골라요</span></div>';
    }
    document.body.classList.toggle('in-combat', G.combatT > 0);
    document.body.dataset.time = G.time;
  }
  /* 중앙 안내(배너 · 지역 · 황동 띠 · 토스트)를 한 줄로 세워 어느 프레임에도 겹치지 않는다 */
  const NOTICE = { q: [], until: 0, timer: 0, dur: { banner: 2600, region: 3600, ribbon: 2300, toast: 2500 } };
  let ribbonTimer = null, bannerTimer = null;
  function noticeEnqueue(item) {
    if (item.kind === 'region') { for (let i = 0; i < NOTICE.q.length; i++) if (NOTICE.q[i].kind === 'region') { NOTICE.q[i] = item; noticePump(); return; } }
    NOTICE.q.push(item);
    if (NOTICE.q.length > 8) NOTICE.q.splice(0, NOTICE.q.length - 8);
    noticePump();
  }
  function noticePump() {
    if (NOTICE.timer) { clearTimeout(NOTICE.timer); NOTICE.timer = 0; }
    const now = performance.now();
    if (now < NOTICE.until) { NOTICE.timer = setTimeout(() => { NOTICE.timer = 0; noticePump(); }, Math.ceil(NOTICE.until - now) + 40); return; }
    if (!NOTICE.q.length) return;
    const item = NOTICE.q.shift();
    NOTICE.until = now + (NOTICE.dur[item.kind] || 2000);
    if (item.kind === 'banner') showBannerNow(item.title, item.sub);
    else if (item.kind === 'region') showRegionNow(item.zn);
    else if (item.kind === 'ribbon') showRibbonNow(item.title, item.sub, item.icon);
    else if (item.kind === 'toast') showToastNow(item.msg);
    NOTICE.timer = setTimeout(() => { NOTICE.timer = 0; noticePump(); }, Math.ceil(NOTICE.until - now) + 40);
  }
  function toast(msg) { noticeEnqueue({ kind: 'toast', msg }); }
  function ribbon(title, sub, icon) { noticeEnqueue({ kind: 'ribbon', title, sub, icon }); }
  function banner(title, sub) { noticeEnqueue({ kind: 'banner', title, sub }); }
  function showToastNow(msg) {
    const box = $('#toasts'); if (!box) return;
    const el = document.createElement('div'); el.className = 'toast'; el.textContent = msg; box.appendChild(el);
    setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 2400);
  }
  function showRibbonNow(title, sub, icon) {
    const el = $('#ribbon'); if (!el) return;
    $('#ribbon-title').textContent = title; $('#ribbon-sub').textContent = sub || '';
    const ic = $('#ribbon-ic'); if (ic && ic.firstElementChild) ic.firstElementChild.setAttribute('href', '#' + (icon || 'i-star'));
    el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
    clearTimeout(ribbonTimer); ribbonTimer = setTimeout(() => el.classList.remove('on'), 2300);
  }
  function showBannerNow(title, sub) {
    const b = $('#banner'); if (!b) return;
    $('#banner-title').textContent = title; $('#banner-sub').textContent = sub || '';
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
    clearTimeout(bannerTimer); bannerTimer = setTimeout(() => b.classList.remove('show'), 2600);
  }
  /* 몬스터 머리 위 체력바 + 정예 보스 바 */
  const EBAR_POOL = [];
  function initEnemyBars() {
    const box = $('#enemy-bars'); if (!box) return;
    for (let i = 0; i < 18; i++) { const el = document.createElement('div'); el.className = 'ebar'; el.innerHTML = '<i class="ebar-ghost"></i><i class="ebar-fill"></i>'; box.appendChild(el); EBAR_POOL.push({ el, f: el.children[1], g: el.children[0] }); }
  }
  function updateEnemyBars(dt) {
    let n = 0;
    if (G.screen === 'play') {
      const list = [];
      for (const e of G.enemies) {
        if (e.dead || e.kind === 'elite') continue;
        const d = Math.hypot(e.x - G.pos.x, e.z - G.pos.z);
        if (d > 30) continue;
        if (!(e.hp < e.maxHp) && d > 13) continue;
        list.push([d, e]);
      }
      list.sort((a, b) => a[0] - b[0]);
      for (let i = 0; i < list.length && n < EBAR_POOL.length; i++) {
        const d = list[i][0], e = list[i][1], b = EBAR_POOL[n];
        _v.set(e.x, e.y + e.barH, e.z).project(camera);
        if (_v.z > 1 || _v.z < -1) continue;
        const sx = (_v.x * 0.5 + 0.5) * VW, sy = (-_v.y * 0.5 + 0.5) * VH;
        if (sx < -40 || sx > VW + 40 || sy < -20 || sy > VH + 20) continue;
        const w = Math.round(clamp(96 - d * 1.7, 42, 84));
        const hpP = clamp(e.hp / e.maxHp, 0, 1) * 100, ghP = clamp((e.ghost == null ? e.hp : e.ghost) / e.maxHp, 0, 1) * 100;
        const op = e.hp < e.maxHp ? 1 : clamp(1.22 - d / 12, 0, 0.82);
        b.el.style.left = Math.round(sx) + 'px'; b.el.style.top = Math.round(sy) + 'px';
        b.el.style.width = w + 'px'; b.el.style.opacity = op.toFixed(2);
        b.f.style.width = hpP + '%'; b.g.style.width = ghP + '%';
        n++;
      }
    }
    for (let i = n; i < EBAR_POOL.length; i++) EBAR_POOL[i].el.style.opacity = '0';
    const bb = $('#bossbar');
    if (bb) {
      let show = false;
      const elite = G.enemies.find((e) => e.kind === 'elite');
      if (elite && G.screen === 'play') {
        const d = Math.hypot(elite.x - G.pos.x, elite.z - G.pos.z);
        show = !elite.dead && d < 34 && G.deadT <= 0 && !G.modal;
        if (show) {
          const hpP = clamp(elite.hp / elite.maxHp, 0, 1);
          if (G.eliteGhost < hpP) G.eliteGhost = hpP; else G.eliteGhost = Math.max(hpP, G.eliteGhost - 0.22 * dt);
          $('#bb-fill').style.width = (hpP * 100).toFixed(1) + '%';
          $('#bb-ghost').style.width = (G.eliteGhost * 100).toFixed(1) + '%';
        }
      }
      bb.classList.toggle('on', show);
      document.body.classList.toggle('boss-on', show);
    }
  }
  function addDmgNum(x, y, z, text, cls) {
    let el = G.dmgPool.find((d) => !d.busy);
    if (!el) { const div = document.createElement('div'); div.className = 'dmgnum'; $('#dmg-layer').appendChild(div); el = { el: div, busy: false, t: 0, x: 0, y: 0, z: 0, life: 0.8 }; G.dmgPool.push(el); }
    el.busy = true; el.t = 0; el.life = 0.85; el.x = x + (Math.random() - 0.5) * 0.5; el.y = y; el.z = z; el.step = 0;
    el.el.textContent = text; el.el.className = 'dmgnum ' + (cls || 'hit');
  }
  const _v = new T.Vector3();
  function updateDmgNums(dt) {
    for (const d of G.dmgPool) {
      if (!d.busy) continue;
      d.t += dt; const k = d.t / d.life;
      if (k >= 1) { d.busy = false; d.el.style.opacity = '0'; continue; }
      _v.set(d.x, d.y + k * 1.1, d.z).project(camera);
      if (_v.z > 1) { d.el.style.opacity = '0'; continue; }
      const sx = (_v.x * 0.5 + 0.5) * VW, sy = (-_v.y * 0.5 + 0.5) * VH;
      d.el.style.transform = 'translate(' + Math.round(sx) + 'px,' + Math.round(sy) + 'px) translate(-50%,-50%) scale(' + (0.7 + Math.min(1, k * 6) * 0.4) + ')';
      d.el.style.opacity = String(k < 0.7 ? 1 : (1 - k) / 0.3);
    }
  }

  /* ───────── 플레이 업데이트 ───────── */
  function updatePlay(dt) {
    const def = G.hero.def;
    const playing = G.screen === 'play' && !G.modal && G.deadT <= 0;
    G.playTime += dt; sv.playTime = (sv.playTime || 0) + dt;
    // 타이머
    if (G.comboTimer > 0) { G.comboTimer -= dt; if (G.comboTimer <= 0 && !G.atkSt) G.comboIdx = 0; }
    if (G.iframeT > 0) G.iframeT -= dt;
    if (G.hurtT > 0) G.hurtT -= dt;
    if (G.combatT > 0) G.combatT -= dt;
    // 이동 입력 · 달리기 판정 (PC Shift 홀드 / 모바일 조이스틱 끝까지 밀기)
    const mv = playing ? moveInput() : { x: 0, z: 0, len: 0 };
    const joyFull = G.joy.active && (G.joyLen || 0) > 0.93;
    const keySprint = !!(G.keys.ShiftLeft || G.keys.ShiftRight) && (performance.now() - (G.shiftDownAt || 0) > 160);
    G.sprint = !!(playing && G.onGround && !G.atkSt && !G.skSt && !G.dodgeSt && mv.len > 0.25 && (keySprint || joyFull) && G.st > 1.5);
    // 기력·스태미나 (달리면 스태미나 소모)
    if (G.sprint) G.st = Math.max(0, G.st - dt * (G.sprintCost || 15));
    else G.st = Math.min(G.maxSt, G.st + dt * (G.stRegen || def.speed * 2.6));
    if (!G.skSt) G.en = Math.min(G.maxEn, G.en + dt * (G.enRegen || def.energyRegen));
    G.moveAmt = lerp(G.moveAmt, (mv.len > 0 && !G.atkSt && !G.skSt ? 1 : 0) * (mv.len || 0), Math.min(1, dt * 10));
    let spd = 0;
    if (playing && G.dodgeSt) {
      const d = G.dodgeSt; d.t += dt; const k = d.t / d.dur;
      const v = d.dist / d.dur * (1 - k * 0.55);
      G.pos.x += d.dx * v * dt; G.pos.z += d.dz * v * dt; G.yaw = Math.atan2(d.dx, d.dz);
      if (d.t >= 1) G.dodgeSt = null;
      spd = 6;
    } else if (playing && mv.len > 0) {
      const slow = G.atkSt ? 0.28 : (G.skSt ? 0.35 : (G.onGround ? 1 : 0.82));
      spd = def.speed * (G.speedMul || 1) * slow * (mv.len > 0.95 ? 1 : mv.len + 0.15) * (G.sprint ? 1.45 : 1);
      G.pos.x += mv.x * spd * dt; G.pos.z += mv.z * spd * dt;
      const ty = Math.atan2(mv.x, mv.z);
      G.yaw += angDiff(ty, G.yaw) * Math.min(1, dt * (G.sprint ? 16 : 13));
    }
    // 카린 — 바람칼날 돌진
    if (playing && G.skDash) {
      const d = G.skDash; d.t += dt; const k = d.t / d.dur;
      if (k >= 1) G.skDash = null;
      else { const v = d.dist / d.dur * (1 - k * 0.35); G.pos.x += d.dx * v * dt; G.pos.z += d.dz * v * dt; spd = Math.max(spd, 6.5); }
    }
    // 넉백 속도
    if (G.vel.lengthSq() > 0.001) { G.pos.x += G.vel.x * dt; G.pos.z += G.vel.z * dt; G.vel.multiplyScalar(Math.max(0, 1 - dt * 8)); }
    // 충돌체 해소
    for (const c of world.colliders) {
      const dx = G.pos.x - c.x, dz = G.pos.z - c.z, d = Math.hypot(dx, dz), rr = c.r + 0.42;
      if (d < rr && d > 0.0001) { const push = (rr - d) * (c.soft ? 0.6 : 1); G.pos.x += dx / d * push; G.pos.z += dz / d * push; }
    }
    // 월드 경계 (모래폭풍)
    const rr = Math.hypot(G.pos.x, G.pos.z);
    if (rr > KW.WORLD_R - 1.5) { const k = (KW.WORLD_R - 1.5) / rr; G.pos.x *= k; G.pos.z *= k; if (!G._stormWarn || G.t - G._stormWarn > 6) { G._stormWarn = G.t; toast('모래폭풍이 길을 막고 있어요 — 사구 안쪽으로 돌아가요'); KA.sfx('dodge', { p: 0.4 }); } }
    // 중력 · 점프 체공 · 착지
    const groundY = KW.DUNE.h(G.pos.x, G.pos.z);
    if (!G.onGround) {
      G.vy -= 19 * dt; G.airY += G.vy * dt;
      if (G.airY <= 0) {
        G.airY = 0; G.vy = 0; G.onGround = true; G.landT = 0.2;
        KA.sfx('step', { p: 0.32 });
        for (let i = 0; i < 8; i++) { const a = Math.random() * 6.28; world.fx.emit({ x: G.pos.x + Math.cos(a) * 0.35, y: groundY + 0.08, z: G.pos.z + Math.sin(a) * 0.35, vx: Math.cos(a) * 2.2, vy: 0.5 + Math.random() * 0.8, vz: Math.sin(a) * 2.2, life: 0.45, size: 0.4, size1: 1.1, color: 0xe8d0a4, op: 0.42, add: false, map: KW.tex.soft, grav: 1.6 }); }
      }
    }
    if (G.landT > 0) G.landT = Math.max(0, G.landT - dt);
    G.pos.y = groundY + G.airY;
    // 걷기 위상
    if (spd > 0.1 && G.onGround) G.phase += dt * spd * 1.55;
    // 공격 진행
    if (G.atkSt) {
      const a = G.atkSt; a.t += dt; const k = a.t / a.dur;
      if (!a.hit && k >= 0.4) { a.hit = true; doAttackHit(a.combo); }
      if (k >= 1) { const q = a.queue, c = a.combo; G.atkSt = null; if (q) startAttack((c + 1) % 3); }
    }
    // 기술 진행
    if (G.skSt) {
      const s = G.skSt; s.t += dt; const k = s.t / s.dur;
      const fireAt = s.type === 'spin' ? 0.5 : (s.type === 'wind' ? 0.28 : 0.34);
      if (!s.fired && k >= fireAt) { s.fired = true; fireSkill(s.type); }
      if (k >= 1) G.skSt = null;
    }
    // 구역 판정 · 지역 배너
    const zn = zoneAt(G.pos.x, G.pos.z);
    if (!G.zone || zn.id !== G.zone.id) { G.zone = zn; G.zoneT = 0.5; }
    if (G.zoneT > 0 && G.deadT <= 0) { G.zoneT -= dt; if (G.zoneT <= 0 && (G.t - (G.zoneShownAt == null ? -99 : G.zoneShownAt)) > 5) { G.zoneShownAt = G.t; showRegion(G.zone); } }
    // 상호작용 대상
    G.curInteract = playing ? findInteract() : null;
    if (G.curInteract) {
      const it = G.curInteract, k = it.kind;
      const hy = KW.DUNE.h(it.x, it.z) + (k === 'fire' ? 2.6 : k === 'seal' ? 5.9 : k === 'stele' ? 3.6 : k === 'crystal' ? 3.0 : 3.4);
      _v.set(it.x, hy, it.z).project(camera);
      if (_v.z < 1) {
        const sx = clamp((_v.x * 0.5 + 0.5) * VW, 104, VW - 104), sy = clamp((-_v.y * 0.5 + 0.5) * VH, 168, VH - 110);
        const pr = $('#prompt'); pr.style.left = Math.round(sx) + 'px'; pr.style.top = Math.round(sy) + 'px';
      }
    }
    // 발자국 · 모래 먼지
    if (spd > 1 && playing && G.onGround) {
      G.stepT -= dt;
      if (G.stepT <= 0) {
        G.stepT = (def.style === 'great' ? 0.4 : 0.31) * (G.sprint ? 0.72 : 1); KA.sfx('step', { p: G.sprint ? 0.68 : 0.5 });
        world.fx.emit({ x: G.pos.x + (Math.random() - 0.5) * 0.3, y: G.pos.y + 0.08, z: G.pos.z + (Math.random() - 0.5) * 0.3, vx: (Math.random() - 0.5) * 1.2, vy: 0.5 + Math.random() * 0.6, vz: (Math.random() - 0.5) * 1.2, life: 0.5, size: 0.3, size1: G.sprint ? 1.15 : 0.75, color: 0xe8cf9e, op: G.sprint ? 0.6 : 0.42, add: false, map: KW.tex.soft, grav: 1.4 });
        if (G.sprint) for (let k = 0; k < 3; k++) world.fx.emit({ x: G.pos.x - Math.sin(G.yaw) * 0.3 + (Math.random() - 0.5) * 0.5, y: G.pos.y + 0.1 + Math.random() * 0.3, z: G.pos.z - Math.cos(G.yaw) * 0.3 + (Math.random() - 0.5) * 0.5, vx: -Math.sin(G.yaw) * 1.6 + (Math.random() - 0.5), vy: 0.6 + Math.random() * 0.7, vz: -Math.cos(G.yaw) * 1.6 + (Math.random() - 0.5), life: 0.55, size: 0.5, size1: 1.35, color: 0xecd6a8, op: 0.5, add: false, map: KW.tex.soft, grav: 1.1 });
      }
    }
    // 바람에 날리는 모래
    G.windT -= dt;
    if (G.windT <= 0) {
      G.windT = 0.11;
      const a = Math.random() * 6.28, r = 3 + Math.random() * 12;
      const x = G.pos.x + Math.cos(a) * r, z = G.pos.z + Math.sin(a) * r;
      world.fx.emit({ x, y: KW.DUNE.h(x, z) + 0.3 + Math.random() * 2.2, z, vx: 2.4 + Math.random() * 1.4, vy: 0.08, vz: 1.1 + Math.random() * 0.8, life: 1.5, size: 0.8, size1: 1.6, color: G.time === 'night' ? 0x9fb0d8 : 0xffe8bc, op: G.time === 'night' ? 0.16 : 0.26, add: false, map: KW.tex.soft });
    }
    // 모닥불 불똥
    const fdist = Math.hypot(G.pos.x - 0.5, G.pos.z - 3.2);
    if (fdist < 26 && Math.random() < dt * 22) {
      const fy = KW.DUNE.h(0.5, 3.2) + 0.7;
      world.fx.emit({ x: 0.5 + (Math.random() - 0.5) * 0.5, y: fy, z: 3.2 + (Math.random() - 0.5) * 0.5, vx: (Math.random() - 0.5) * 0.7 + 0.3, vy: 1.5 + Math.random() * 1.6, vz: (Math.random() - 0.5) * 0.7 + 0.2, life: 1.1 + Math.random() * 0.8, size: 0.2, size1: 0.0, color: Math.random() > 0.4 ? 0xffb24a : 0xff7a2a, op: 0.95, grav: -0.6 });
    }
    // 결정 반짝임
    for (const c of world.crystals) {
      const d = Math.hypot(c.x - G.pos.x, c.z - G.pos.z);
      if (d < 24 && c.respawn <= 0 && Math.random() < dt * 5) world.fx.emit({ x: c.x + (Math.random() - 0.5) * 1.2, y: c.y + 0.5 + Math.random() * 1.8, z: c.z + (Math.random() - 0.5) * 1.2, vx: 0, vy: 0.5, vz: 0, life: 0.9, size: 0.26, size1: 0.0, color: Math.random() > 0.5 ? 0x8ff2e6 : 0xffd888, op: 0.9 });
      if (c.respawn > 0) c.respawn -= dt;
    }
    // 적·투사체
    updateEnemies(dt); updateProjectiles(dt);
    // 주인공 애니메이션
    G.hero.g.position.set(G.pos.x, G.pos.y, G.pos.z);
    G.hero.g.rotation.y = G.yaw;
    const st = { move: G.moveAmt, phase: G.phase, attack: G.atkSt ? { k: G.atkSt.t / G.atkSt.dur, combo: G.atkSt.combo } : null, skill: G.skSt ? { k: G.skSt.t / G.skSt.dur, type: G.skSt.type } : null, dodge: G.dodgeSt ? G.dodgeSt.t / G.dodgeSt.dur : null, hurt: clamp(G.hurtT / 0.35, 0, 1), dead: G.deadT > 0, air: G.onGround ? 0 : clamp(G.airY / 1.05, 0.15, 1), sprint: G.sprint ? 1 : 0, landing: clamp(G.landT / 0.2, 0, 1) };
    G.hero.animate(dt, G.t, st);
    // 자동 저장
    G.saveTick += dt;
    if (G.saveTick > 4) { G.saveTick = 0; sv.pos = { x: G.pos.x, z: G.pos.z, yaw: G.yaw }; sv.hp = G.hp; sv.time = G.time; saveSoon(); }
  }

  /* ───────── 카메라 ───────── */
  function camRight(out) { out.set(Math.cos(G.camYaw), 0, -Math.sin(G.camYaw)); return out; }
  const _t1 = new T.Vector3(), _t2 = new T.Vector3(), _t3 = new T.Vector3();
  const CAM = { radius: 0.36, minBoom: 0.5, skin: 0.09, groundClear: 1.1, pivotY: 1.15, lookY: 1.42, terrainStep: 18 };
  /* 시점(플레이어)에서 목표 카메라까지: 유적 기둥·봉인 비석·아치·천막 등 3D 장애물 원통과 지형(+1.1m)을 훑어 허용 거리를 구한다 */
  function solveCameraBoom(px, py, pz, dx, dy, dz, maxDist) {
    let allowed = maxDist;
    const blockers = world.camBlockers || [];
    const a = dx * dx + dz * dz;
    if (a > 1e-6) {
      for (let i = 0; i < blockers.length; i++) {
        const b = blockers[i];
        const ox = px - b.x, oz = pz - b.z;
        const half = b.r + CAM.radius;
        const cq = ox * ox + oz * oz - half * half;
        const bq = 2 * (ox * dx + oz * dz);
        const disc = bq * bq - 4 * a * cq;
        if (disc <= 0) continue;
        const sq = Math.sqrt(disc);
        let tA = (-bq - sq) / (2 * a), tB = (-bq + sq) / (2 * a);
        if (cq <= 0) tA = 0;         // 시점이 이미 원통 안(플레이어가 구조물에 바짝 붙음)이면 지금부터 막힌 것으로 본다
        if (tA < 0) tA = 0;
        if (tB < 0 || tA > allowed) continue;
        if (tB > allowed) tB = allowed;
        const yA = py + dy * tA, yB = py + dy * tB;
        const ymin = b.y0 - CAM.radius, ymax = b.y1 + CAM.radius;
        if (Math.max(yA, yB) < ymin || Math.min(yA, yB) > ymax) continue;
        let tHit = tA;
        if (Math.abs(dy) > 1e-5) { const tY = dy > 0 ? (ymin - py) / dy : (ymax - py) / dy; if (tY > tA) tHit = Math.min(tB, tY); }
        if (tHit < allowed) allowed = Math.max(0, tHit - CAM.skin);
      }
    }
    const steps = CAM.terrainStep;
    for (let i = 1; i <= steps; i++) {
      const t = allowed * i / steps;
      const x = px + dx * t, y = py + dy * t, z = pz + dz * t;
      if (y < KW.DUNE.h(x, z) + CAM.groundClear) { allowed = Math.max(0, allowed * (i - 1) / steps); break; }
    }
    return Math.max(0, allowed);
  }
  function updateCamera(dt) {
    if (G.screen === 'title') {
      G.orbitA += dt * 0.04;
      const a = G.orbitA, cy = world.campY;
      const cx = Math.sin(a) * 31, cz = Math.cos(a) * 31, ch = 6.4 + Math.sin(a * 0.7) * 1.2;
      camera.position.set(cx, KW.DUNE.h(cx, cz) + ch, cz);
      camera.lookAt(0, cy + 4.6, 0);
      camera.fov = 54; camera.updateProjectionMatrix();
      return;
    }
    if (G.screen === 'select') {
      const hp = G.hero.g.position;
      G.hero.g.rotation.y += dt * 0.5;
      // 캠프에서 멀리 떨어진 트인 사구 무대. 지형 높이를 고정하고 시선은 고대 유적 원경으로 향한다
      const cx = hp.x + SELECT_STAGE.camX, cz = hp.z + SELECT_STAGE.camZ;
      let cy = hp.y + SELECT_STAGE.camH;
      const floor = KW.DUNE.h(cx, cz) + CAM.groundClear;
      if (cy < floor) cy = floor;
      camera.position.set(cx, cy, cz);
      _t1.set(hp.x, hp.y + SELECT_STAGE.lookY, hp.z);
      camera.lookAt(_t1); camera.updateMatrixWorld();
      const aspect = VW / VH;
      if (aspect > 1.2) {
        // 화면 폭과 무관하게 영웅을 오른쪽 66% 자리에 세운다 (좌측 패널 공간 확보)
        const halfTan = Math.tan((SELECT_STAGE.fov * Math.PI / 180) / 2) * aspect;
        const dist = camera.position.distanceTo(_t1);
        const shift = dist * (2 * SELECT_STAGE.heroFrac - 1) * halfTan;
        const fwd = _t2.copy(_t1).sub(camera.position).normalize();
        const right = _t3.crossVectors(fwd, camera.up).normalize();
        _t1.addScaledVector(right, -shift);
        camera.lookAt(_t1);
      }
      camera.fov = SELECT_STAGE.fov; camera.updateProjectionMatrix();
      return;
    }
    // play
    if (G.t - G.lastCamInput > 1.4 && (G.moveAmt > 0.3 || (G.combatT > 0 && G.enemies.some((e) => !e.dead && Math.hypot(e.x - G.pos.x, e.z - G.pos.z) < 9)))) {
      const want = G.yaw + Math.PI; // 카메라가 플레이어 뒤에 오도록
      G.camYaw += angDiff(want, G.camYaw) * Math.min(1, dt * 1.5);
    }
    const cp = Math.cos(G.camPitch), sp = Math.sin(G.camPitch);
    const maxBoom = G.camDist;
    const dirX = Math.sin(G.camYaw) * cp, dirY = sp, dirZ = Math.cos(G.camYaw) * cp;
    const px = G.pos.x, py = G.pos.y + CAM.pivotY, pz = G.pos.z;
    const allowed = solveCameraBoom(px, py, pz, dirX, dirY, dirZ, maxBoom);
    // 장애물 앞으로는 즉시 당기고, 막힘이 풀리면 부드럽게 되돌아온다
    if (allowed < G.camBoom) G.camBoom = allowed;
    else G.camBoom += (allowed - G.camBoom) * (1 - Math.exp(-5.5 * dt));
    G.camBoom = clamp(G.camBoom, Math.min(CAM.minBoom, maxBoom), maxBoom);
    let sx = 0, sy = 0;
    if (G.shake > 0.001) { const k = G.shake * (sv.settings.shake ? 1 : 0); sx = (Math.random() - 0.5) * k * 0.5; sy = (Math.random() - 0.5) * k * 0.5; G.shake *= Math.pow(0.001, dt); if (G.shake < 0.01) G.shake = 0; }
    // v2.5 · 히트스톱과 함께 짧게 파고드는 약한 카메라 펀치
    if (G.camPunch > 0) G.camPunch = Math.max(0, G.camPunch - dt * 3.6);
    const punch = (G.camPunch || 0) * (sv.settings.shake ? 1 : 0.4);
    const boom = Math.max(1.2, G.camBoom - punch * 0.42);
    camera.position.set(px + dirX * boom + sx, py + dirY * boom + sy, pz + dirZ * boom);
    const minY = KW.DUNE.h(camera.position.x, camera.position.z) + CAM.groundClear;
    if (camera.position.y < minY) camera.position.y = minY;
    camera.lookAt(G.pos.x + sx * 0.3, G.pos.y + CAM.lookY + sy * 0.3, G.pos.z);
    if (G.hero) G.hero.g.visible = boom > 0.82;
    const targetFov = 54 + (G.sprint ? 5 : 0) + (G.skSt && G.skSt.type === 'wind' ? 3 : 0) - punch * 2.4;
    G.fov += (targetFov - G.fov) * Math.min(1, dt * 6);
    camera.fov = G.fov; camera.updateProjectionMatrix();
  }

  function updateAudio(dt) {
    G.ambT -= dt;
    if (G.ambT > 0) return;
    G.ambT = 0.35;
    if (G.screen !== 'play') { KA.setAmbience({ wind: 0.35, cold: G.screen === 'select' ? 0.15 : 0, fire: 0.2 }); return; }
    const night = G.time === 'night';
    const fdist = Math.hypot(G.pos.x - 0.5, G.pos.z - 3.2);
    const nearCamp = Math.hypot(G.pos.x, G.pos.z) < 27;
    const nearRuin = world.seals.some((s) => Math.hypot(s.worldX - G.pos.x, s.worldZ - G.pos.z) < 20) || world.steles.some((s) => Math.hypot(s.x - G.pos.x, s.z - G.pos.z) < 12);
    const rr = Math.hypot(G.pos.x, G.pos.z);
    KA.setAmbience({ wind: 0.3 + G.moveAmt * 0.25, cold: night ? 0.5 : (nearRuin ? 0.25 : 0), fire: clamp(1 - fdist / 18, 0, 1) * 0.9, storm: clamp((rr - 95) / 20, 0, 1) });
    if (G.combatT > 0) KA.setPool('combat');
    else if (nearCamp || night || nearRuin) KA.setPool('ruins');
    else KA.setPool('dunes');
  }

  /* ───────── 메인 루프 ───────── */
  let lastT = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const real = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000)); lastT = now;
    G.t += real;
    let dt = real;
    if (G.hitstop > 0) { G.hitstop -= real; dt = 0.0001; }
    if (G.screen === 'play') {
      if (G.modal || cutState) { G.moveAmt = lerp(G.moveAmt, 0, Math.min(1, dt * 10)); }
      if (!cutState) updatePlay(dt);
    } else {
      // 타이틀/선택: 주인공 호흡·망토
      if (G.hero) { G.hero.animate(dt, G.t, { move: 0.0, phase: 0, attack: null, skill: null, dodge: null, hurt: 0, dead: false }); }
      world.fx.update(dt);
    }
    world.update(dt, G.t, G.screen === 'play' ? G.pos : null);
    updateCamera(real);
    updateCompass();
    updateDmgNums(real);
    updateEnemyBars(real);
    updateNpcMarks();
    updateAudio(dt);
    updateHud();
    renderer.render(scene, camera);
  }

  /* ───────── QA · 디버그 훅 ───────── */
  window.__kalima = {
    G, get world() { return world; }, sv: () => sv, get camera() { return camera; }, get scene() { return scene; }, get renderer() { return renderer; },
    state() {
      return {
        screen: G.screen, modal: G.modal, char: G.heroKey, lv: sv.lv, xp: sv.xp, solarite: sv.solarite, potions: sv.potions, upgrade: sv.upgrade, dye: sv.dye, seals: sv.seals.slice(), kills: sv.kills, questDone: sv.questDone,
        hp: Math.round(G.hp), maxHp: G.maxHp, atk: Math.round(G.atk * 10) / 10, st: Math.round(G.st), en: Math.round(G.en), time: G.time,
        pos: { x: Math.round(G.pos.x * 100) / 100, y: Math.round(G.pos.y * 100) / 100, z: Math.round(G.pos.z * 100) / 100 }, yaw: Math.round(G.yaw * 100) / 100,
        enemiesAlive: G.enemies.filter((e) => !e.dead).length, enemiesNear: G.enemies.filter((e) => !e.dead && Math.hypot(e.x - G.pos.x, e.z - G.pos.z) < 12).map((e) => ({ id: e.id, kind: e.kind, hp: e.hp, d: Math.round(Math.hypot(e.x - G.pos.x, e.z - G.pos.z)) })),
        interact: G.curInteract ? G.curInteract.kind + ':' + G.curInteract.id : null, projs: G.projs.length, quality: G.quality, settings: Object.assign({}, sv.settings), dmgPool: G.dmgPool.length,
        camYaw: Math.round(G.camYaw * 1000) / 1000, zone: G.zone ? G.zone.id : null, deadShown: !!G.deadShown, deadT: G.deadT, reselect: !!G.reselect, combatT: Math.round((G.combatT || 0) * 10) / 10,
        camPitch: Math.round(G.camPitch * 1000) / 1000, airY: +(G.airY || 0).toFixed(2), onGround: G.onGround !== false, sprint: !!G.sprint, locked: !!G.pointerLocked, fov: Math.round(G.fov || 54),
        crit: Math.round((G.crit != null ? G.crit : 0) * 1000) / 1000, dmgTake: Math.round((G.dmgTake || 1) * 1000) / 1000, speedMul: Math.round((G.speedMul || 1) * 1000) / 1000,
        enRegen: G.enRegen, dodgeCost: G.dodgeCost, potionHeal: G.potionHeal, rangeAdd: G.rangeAdd, comboFin: G.comboFin, maxEn: G.maxEn, maxSt: G.maxSt, disc: !!sv.smithDiscount,
        sp: sv.sp || 0, inv: Object.assign({}, sv.inv), equip: Object.assign({}, sv.equip), owned: JSON.parse(JSON.stringify(sv.owned)), skills: JSON.parse(JSON.stringify(sv.skills)),
        steles: sv.steles.slice(), quests: Object.assign({}, sv.quests), tracked: sv.tracked, codex: JSON.parse(JSON.stringify(sv.codex)), chapter1: !!sv.chapter1, prologueDone: !!sv.prologueDone,
        cut: cutState ? { kind: cutState.kind, i: cutState.i, n: cutState.n } : null, npcMarks: npcMarks.filter((m) => m.el.classList.contains('on')).map((m) => m.id + ':' + m.mark),
        trackTarget: trackingTarget(),
      };
    },
    tp(x, z) { G.pos.set(x, KW.DUNE.h(x, z), z); G.airY = 0; G.vy = 0; G.onGround = true; G.skDash = null; if (G.screen === 'play') { sv.pos = { x, z, yaw: G.yaw }; } },
    face(yaw) { G.yaw = yaw; G.camYaw = yaw + Math.PI; },
    setScreen, openModal, closeModal, pressAttack, pressSkill, pressDodge, pressJump, doInteract, usePotion,
    setSprint(on) { G.sprintKey = !!on; if (on) { G.keys.ShiftLeft = true; G.shiftDownAt = performance.now() - 999; } else { G.keys.ShiftLeft = false; G.shiftDownAt = 0; } },
    lockRequest() { requestPointerLock(); },
    setTime(t) { G.time = t; sv.time = t; world.setTime(t, false); },
    unlock() { KA.unlock(); },
    giveSol(n) { sv.solarite += n; updateHud(); },
    hurt(n) { G.iframeT = 0; G.deadT = 0; damagePlayer(n, G.pos.x + 1.2, G.pos.z); },
    revive() { reviveAtCamp(); },
    loading() { return G.loading || null; },
    enemies() { return G.enemies.map((e) => ({ id: e.id, kind: e.kind, x: e.x, z: e.z, hp: e.hp, state: e.state, dead: e.dead })); },
    audio: () => KA.state(),
    fonts() { try { return Array.from(document.fonts).filter((f) => f.status === 'loaded').map((f) => f.family + ' ' + f.weight); } catch (e) { return []; } },
    debugKill(n) { let c = 0; for (const e of G.enemies) { if (!e.dead && c < (n || 1)) { hurtEnemy(e, 9999, 0, 1, 0, true); c++; } } },
    killElite() { const e = G.enemies.find((x) => x.kind === 'elite' && !x.dead); if (!e) return false; hurtEnemy(e, 99999, 0, 1, 0, true); return true; },
    enemyPos(kind) { const e = G.enemies.find((x) => x.kind === kind && !x.dead); return e ? { x: e.x, z: e.z, hp: e.hp } : null; },
    prologue() { return cutState ? { i: cutState.i, n: cutState.n, kind: cutState.kind, active: true } : null; },
    skipPrologue() { if (cutState) cutState.finish(true); },
    cut() { return cutState ? { i: cutState.i, n: cutState.n, kind: cutState.kind, active: true } : { active: false }; },
    cutNext() { if (cutState) cutState.next(); },
    cutPrev() { if (cutState) cutState.prev(); },
    cutSkip() { if (cutState) cutState.finish(true); },
    openCut(kind, done) { startStory(kind || 'prologue', done || null); },
    giveXp(n) { addXp(n); },
    giveMat(id, n) { addMat(id, n || 1); },
    giveSolRaw(n) { sv.solarite += n; updateHud(); },
    acceptQuest(id) { acceptQuest(id); },
    completeQuest(id) { completeQuestById(id); },
    near(kindOrId, dist) {
      const it = world.interact.find((x) => x.id === kindOrId || x.kind === kindOrId); if (!it) return null;
      const d = dist || Math.min(Math.max(1.5, it.r - 0.6), 2.4);
      let dx = -it.x, dz = -it.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      let px = it.x + dx * d, pz = it.z + dz * d; const y = KW.DUNE.h(px, pz);
      G.pos.set(px, y, pz); G.airY = 0; G.vy = 0; G.onGround = true; G.vel.set(0, 0, 0);
      const yaw = Math.atan2(it.x - px, it.z - pz); G.yaw = yaw; G.camYaw = yaw + Math.PI; G.camPitch = 0.42;
      sv.pos = { x: px, z: pz, yaw };
      return { id: it.id, kind: it.kind, label: it.label, px, pz };
    },
    npcPos(id) { const n = world.npcs && world.npcs[id]; return n ? { x: n.x, y: n.y, z: n.z } : null; },
    exportSave, importSaveText,
    refresh() { refreshHeroDerived(); refreshQuests(); updateHud(); },
    notice() { return { q: NOTICE.q.length, busy: performance.now() < NOTICE.until }; },
    boom() { return G.camBoom; },
    ebarCount() { return EBAR_POOL.filter((b) => parseFloat(b.el.style.opacity || '0') > 0.05).length; },
    setQuality(q) { applyQuality(q); },
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
