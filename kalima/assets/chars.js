/* 《칼리마》 — 4인의 순례자 리그 · 유적 파수꾼 모델 · 절차적 애니메이션 (Three.js r128) */
(function (global) {
  'use strict';
  const T = global.THREE;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => t * t * (3 - 2 * t);

  const HEROES = {
    karin: {
      key: 'karin', name: '카린', title: '모래칼날 유목민', en: 'KARIN', style: 'saber',
      weapon: '곡도 「사르」', skill: '바람 베기', skillKey: 'wind',
      trait: '회피에 드는 기력이 적어요', traitShort: '민첩한 회피',
      intro: '사구의 길을 발끝으로 외운 젊은 길잡이예요. 가벼운 곡도로 세 번을 잇달아 베고, 바람을 등에 업어 순식간에 빠져나가지요.',
      hp: 100, atk: 15, speed: 6.7, energyRegen: 8.5, dodgeCost: 14, range: 2.75, arc: 1.9, combo: [1.0, 1.0, 1.55], crit: 0.08, dmgTake: 1.0,
      cloak: 0x823e1d, cloth: 0x96592f, trim: 0x20635f, metal: 0xa47e41, skin: 0x98694a, eye: 0xffcf7a, sash: 0x20635f, hood: 0x823e1d,
      statBars: [3, 3, 5, 4], // 체력·공격·속도·기력
    },
    tarek: {
      key: 'tarek', name: '타렉', title: '붉은창 순찰자', en: 'TAREK', style: 'spear',
      weapon: '긴 사막 창 「하람」', skill: '관통 찌르기', skillKey: 'pierce',
      trait: '공격 사거리가 길고, 치명타가 잘 터져요', traitShort: '긴 사거리·치명타',
      intro: '국경 순찰대에서 홀로 살아남은 창병이에요. 닿지 못할 적은 없다는 말처럼, 붉은 창 한 자루로 길고 곧게 꿰뚫지요.',
      hp: 108, atk: 18, speed: 6.1, energyRegen: 7.5, dodgeCost: 20, range: 3.5, arc: 1.05, combo: [1.0, 1.15, 1.7], crit: 0.24, dmgTake: 1.0,
      cloak: 0x5c1613, cloth: 0x4c3322, trim: 0x9a7438, metal: 0x8a8e94, skin: 0x976848, eye: 0xffd27a, sash: 0x7e2f1f, hood: 0x5c1613,
      statBars: [3, 5, 3, 4],
    },
    sera: {
      key: 'sera', name: '세라', title: '태양석 기술사', en: 'SERA', style: 'dual',
      weapon: '쌍단검 「이자」', skill: '솔라 볼트', skillKey: 'bolt',
      trait: '솔라라이트를 모으는 기력 회복이 빨라요', traitShort: '빠른 기력 회복',
      intro: '버려진 유적에서 태양석의 울림을 읽는 기술사예요. 두 자루 단검과 등 뒤의 태양석 고리로 빛의 화살을 쏘아 보내지요.',
      hp: 88, atk: 13, speed: 6.5, energyRegen: 14, dodgeCost: 17, range: 2.3, arc: 1.95, combo: [1.0, 0.9, 1.45], crit: 0.12, dmgTake: 1.0,
      cloak: 0xbab3a5, cloth: 0x19464f, trim: 0x227e78, metal: 0xacb1b6, skin: 0xaa8363, eye: 0x9ff5ec, sash: 0x227e78, hood: 0xbab3a5,
      statBars: [2, 3, 5, 5],
    },
    doran: {
      key: 'doran', name: '도란', title: '침묵의 파수꾼', en: 'DORAN', style: 'great',
      weapon: '톱날 대검 「묵언」', skill: '회전 베기', skillKey: 'spin',
      trait: '체력이 높고, 받는 피해가 적어요', traitShort: '높은 체력·피해 감소',
      intro: '한때 유적을 지키던 문지기의 후예예요. 말을 잃은 대신 어깨에 얹은 톱날 대검으로, 다가오는 모든 것을 밀어내지요.',
      hp: 142, atk: 19, speed: 5.6, energyRegen: 7.5, dodgeCost: 24, range: 3.0, arc: 2.35, combo: [1.1, 1.1, 1.85], crit: 0.1, dmgTake: 0.8,
      cloak: 0x24211e, cloth: 0x2f2c29, trim: 0xaa833b, metal: 0x5b5348, skin: 0x7e5a3e, eye: 0xffc45a, sash: 0xaa833b, hood: 0x24211e,
      statBars: [5, 5, 2, 3],
    },
  };
  const ORDER = ['karin', 'tarek', 'sera', 'doran'];

  function mat(opt) { return new T.MeshToonMaterial(Object.assign({ color: 0xffffff, gradientMap: global.KW.tex.gradient }, opt)); }
  function mk(geo, m, x, y, z) { const o = new T.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0); return o; }
  function sharp(root) { root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } }); }

  /* ───────── 무기 형상 ───────── */
  function scimitarBlade(len, width, thick, mBlade, mBrass, mLeather) {
    const g = new T.Group();
    // 자루
    g.add(mk(new T.CylinderGeometry(0.022, 0.026, 0.24, 7), mLeather, 0, 0.02, 0));
    g.add(mk(new T.SphereGeometry(0.036, 7, 5), mBrass, 0, 0.15, 0));
    // 코등이
    const guard = mk(new T.BoxGeometry(0.2, 0.045, 0.07), mBrass, 0.01, -0.105, 0); g.add(guard);
    // 곡도 날: 위에서 아래로 휘어 내려오는 초승달
    const s = new T.Shape();
    s.moveTo(0.055, -0.12);
    s.quadraticCurveTo(0.055 + width * 1.5, -0.12 - len * 0.36, 0.045 + width * 0.9, -0.12 - len * 0.8);
    s.quadraticCurveTo(0.02 + width * 0.45, -0.12 - len * 0.96, -0.03, -0.12 - len);
    s.quadraticCurveTo(0.012, -0.12 - len * 0.72, -0.035, -0.12 - len * 0.34);
    s.quadraticCurveTo(-0.055, -0.12 - len * 0.14, -0.05, -0.12);
    s.lineTo(0.055, -0.12);
    const geo = new T.ExtrudeGeometry(s, { depth: thick, bevelEnabled: true, bevelThickness: thick * 0.3, bevelSize: thick * 0.3, bevelSegments: 1, steps: 1, curveSegments: 10 });
    geo.translate(0, 0, -thick / 2);
    const b = new T.Mesh(geo, mBlade); g.add(b);
    // 홈 장식
    g.add(mk(new T.BoxGeometry(0.03, len * 0.5, thick + 0.022), mBrass, 0.01, -0.12 - len * 0.42, 0));
    return g;
  }

  function spear(mBlade, mBrass, mLeather, mTassel) {
    const g = new T.Group();
    g.add(mk(new T.CylinderGeometry(0.026, 0.03, 2.45, 7), mLeather, 0, -0.5, 0));
    g.add(mk(new T.CylinderGeometry(0.04, 0.04, 0.16, 8), mBrass, 0, 0.66, 0));
    g.add(mk(new T.CylinderGeometry(0.045, 0.045, 0.08, 8), mBrass, 0, -1.52, 0));
    // 잎 형태 창날
    const s = new T.Shape();
    s.moveTo(0, 0); s.quadraticCurveTo(0.13, -0.2, 0.075, -0.46); s.lineTo(0, -0.72); s.lineTo(-0.075, -0.46); s.quadraticCurveTo(-0.13, -0.2, 0, 0);
    const geo = new T.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1, steps: 1, curveSegments: 8 });
    geo.translate(0, 0, -0.015);
    const b = new T.Mesh(geo, mBlade); b.position.y = -1.62; g.add(b);
    g.add(mk(new T.BoxGeometry(0.03, 0.72, 0.05), mBrass, 0, -1.98, 0));
    // 붉은 술
    const ts = mk(new T.SphereGeometry(0.1, 8, 6), mTassel, 0, -1.56, 0); ts.scale.set(1, 0.7, 1); g.add(ts);
    const tail = mk(new T.PlaneGeometry(0.16, 0.34, 2, 3), mTassel, 0.07, -1.42, 0.02); tail.material.side = T.DoubleSide; tail.rotation.z = 0.35; g.add(tail);
    return g;
  }

  function sawGreatsword(mBlade, mBrass, mLeather, mDark) {
    const g = new T.Group();
    g.add(mk(new T.CylinderGeometry(0.036, 0.042, 0.52, 8), mLeather, 0, 0.1, 0));
    g.add(mk(new T.SphereGeometry(0.06, 8, 6), mBrass, 0, 0.38, 0));
    g.add(mk(new T.BoxGeometry(0.5, 0.075, 0.12), mBrass, 0, -0.18, 0));
    const ring = mk(new T.TorusGeometry(0.16, 0.04, 6, 14), mBrass, 0, -0.32, 0); ring.rotation.x = Math.PI / 2; g.add(ring);
    // 넓은 검신 (두께 있는 쐐기)
    const blade = mk(new T.BoxGeometry(0.3, 1.12, 0.07), mBlade, 0, -0.92, 0); g.add(blade);
    const spine = mk(new T.BoxGeometry(0.08, 1.18, 0.1), mDark, -0.115, -0.95, 0); g.add(spine);
    // 톱니 (양쪽 가장자리)
    for (let i = 0; i < 7; i++) {
      const y = -0.5 - i * 0.145;
      const tl = mk(new T.ConeGeometry(0.07, 0.15, 4), mBrass, 0.175, y, 0); tl.rotation.z = -Math.PI / 2; g.add(tl);
      const tr = mk(new T.ConeGeometry(0.07, 0.15, 4), mBrass, -0.175, y, 0); tr.rotation.z = Math.PI / 2; g.add(tr);
    }
    const tip = mk(new T.ConeGeometry(0.16, 0.3, 4), mBlade, 0, -1.6, 0); tip.rotation.y = Math.PI / 4; tip.rotation.x = Math.PI; g.add(tip);
    // 검신의 룬 홈
    g.add(mk(new T.BoxGeometry(0.085, 0.72, 0.085), mBrass, 0.015, -0.92, 0));
    return g;
  }

  /* ───────── 주인공 리그 — 7등신 · 4인 4색 실루엣 ───────── */
  // 기준 골격(카린=1.00): 키 약 1.80m, 머리 약 0.25m → 7.2등신
  const PROP = {
    karin: { H: 1.00, shoulderW: 0.172, chestR: 0.148, waistR: 0.098, hipR: 0.122, hipX: 0.072, thighR: 0.070, shinR: 0.052, upperR: 0.048, foreR: 0.040, headR: 0.104 },
    tarek: { H: 1.12, shoulderW: 0.200, chestR: 0.170, waistR: 0.112, hipR: 0.130, hipX: 0.080, thighR: 0.078, shinR: 0.058, upperR: 0.054, foreR: 0.045, headR: 0.106 },
    sera:  { H: 0.97, shoulderW: 0.152, chestR: 0.132, waistR: 0.088, hipR: 0.114, hipX: 0.066, thighR: 0.064, shinR: 0.048, upperR: 0.042, foreR: 0.036, headR: 0.100 },
    doran: { H: 1.08, shoulderW: 0.262, chestR: 0.214, waistR: 0.158, hipR: 0.164, hipX: 0.098, thighR: 0.096, shinR: 0.076, upperR: 0.072, foreR: 0.062, headR: 0.108 },
  };

  function buildHero(kind) {
    const def = HEROES[kind] || HEROES.karin;
    const tex = global.KW.tex;
    const g = new T.Group();
    const P = PROP[kind] || PROP.karin;
    const isK = kind === 'karin', isT = kind === 'tarek', isS = kind === 'sera', isD = kind === 'doran';

    const mats = {
      cloth: mat({ map: tex.cloth, color: def.cloth }),
      cloak: mat({ map: tex.cloth, color: def.cloak, side: T.DoubleSide }),
      trim: mat({ map: tex.cloth, color: def.trim, side: T.DoubleSide }),
      sash: mat({ map: tex.cloth, color: def.sash, side: T.DoubleSide }),
      metal: mat({ map: (isS || isD) ? tex.steel : tex.brass, color: def.metal }),
      steel: mat({ map: tex.steel, color: isD ? 0x7d7970 : 0xb8bcc2 }),
      brass: mat({ map: tex.brass, color: 0xd6a652 }),
      leather: mat({ map: tex.wood, color: 0x5f4228 }),
      dark: mat({ color: 0x231810 }),
      skin: mat({ color: def.skin }),
      eye: new T.MeshBasicMaterial({ color: def.eye }),
      blade: new T.MeshToonMaterial({ color: 0x9fb0c0, emissive: 0x000000, gradientMap: global.KW.tex.gradient }),
      glow: new T.MeshBasicMaterial({ color: 0x7ff0e2 }),
      goldGlow: new T.MeshBasicMaterial({ color: 0xffd478 }),
    };

    /* ── 골반 ── */
    const hips = new T.Group(); hips.position.set(0, 0.98, 0); g.add(hips);
    const pelvis = mk(new T.CylinderGeometry(P.hipR * 0.96, P.hipR * 1.02, 0.17, 12), mats.cloth, 0, -0.01, 0); pelvis.scale.z = 0.74; hips.add(pelvis);
    // 허리띠
    const belt = mk(new T.TorusGeometry(P.waistR + 0.008, 0.022, 5, 16), mats.leather, 0, 0.085, 0); belt.rotation.x = Math.PI / 2; belt.scale.y = 0.8; hips.add(belt);
    hips.add(mk(new T.BoxGeometry(0.075, 0.062, 0.035), mats.brass, 0, 0.085, P.waistR * 0.82));

    /* ── 다리 (허벅지 0.43 + 정강이 0.42 + 발목 0.11) ── */
    function leg(side) {
      const lg = new T.Group(); lg.position.set(side * P.hipX, -0.02, 0); hips.add(lg);
      lg.add(mk(new T.SphereGeometry(P.thighR * 1.02, 8, 6), mats.cloth, 0, 0, 0));
      lg.add(mk(new T.CylinderGeometry(P.thighR, P.thighR * 0.78, 0.43, 10), mats.cloth, 0, -0.215, 0));
      const kn = new T.Group(); kn.position.set(0, -0.43, 0); lg.add(kn);
      const kr = P.shinR * 1.12;
      kn.add(mk(new T.SphereGeometry(kr, 8, 6), isD || isT ? mats.metal : mats.leather, 0, 0.005, 0.012));
      kn.add(mk(new T.CylinderGeometry(kr * 0.94, P.shinR, 0.42, 10), mats.cloth, 0, -0.21, 0));
      if (isD) kn.add(mk(new T.BoxGeometry(P.shinR * 1.5, 0.32, 0.05), mats.steel, 0, -0.2, P.shinR * 0.86));
      else if (isT) kn.add(mk(new T.BoxGeometry(P.shinR * 1.5, 0.3, 0.04), mats.leather, 0, -0.2, P.shinR * 0.9));
      else kn.add(mk(new T.BoxGeometry(P.shinR * 0.9, 0.26, 0.03), mats.leather, 0, -0.21, P.shinR * 0.92));
      const ft = new T.Group(); ft.position.set(0, -0.42, 0); kn.add(ft);
      // 발목 부츠 + 발
      ft.add(mk(new T.CylinderGeometry(P.shinR * 0.86, P.shinR * 1.0, 0.15, 9), mats.leather, 0, -0.01, 0));
      const cuff = mk(new T.TorusGeometry(P.shinR * 0.92, 0.016, 5, 10), mats.brass, 0, 0.055, 0); cuff.rotation.x = Math.PI / 2; ft.add(cuff);
      const foot = mk(new T.BoxGeometry(P.shinR * 1.45, 0.075, 0.235), mats.leather, 0, -0.072, 0.055); ft.add(foot);
      const toe = mk(new T.SphereGeometry(P.shinR * 0.78, 8, 6), mats.brass, 0, -0.07, 0.158); toe.scale.set(1.0, 0.62, 0.82); ft.add(toe);
      return { lg, kn, ft };
    }
    const L = leg(-1), Rr = leg(1);

    /* ── 몸통 (허리 → 가슴 역삼각형) ── */
    const torso = new T.Group(); torso.position.set(0, 0.10, 0); hips.add(torso);
    const waistMesh = mk(new T.CylinderGeometry(P.waistR * 1.03, P.hipR * 0.94, 0.15, 12), mats.cloth, 0, 0.035, 0); waistMesh.scale.z = 0.72; torso.add(waistMesh);
    const chest = new T.Group(); chest.position.set(0, 0.13, 0); torso.add(chest);
    const chestMesh = mk(new T.CylinderGeometry(P.chestR, P.waistR * 1.06, 0.30, 12), (isS || isK) ? mats.cloth : mats.metal, 0, 0.15, 0); chestMesh.scale.z = 0.74; chest.add(chestMesh);
    // 가슴 장식/흉갑
    if (isK) {
      chest.add(mk(new T.BoxGeometry(P.chestR * 0.9, 0.15, 0.03), mats.leather, 0, 0.16, P.chestR * 0.68));
      const knot = mk(new T.OctahedronGeometry(0.048, 0), mats.brass, 0, 0.16, P.chestR * 0.76); knot.scale.z = 0.6; chest.add(knot);
    } else if (isT) {
      chest.add(mk(new T.BoxGeometry(P.chestR * 1.05, 0.2, 0.045), mats.brass, 0, 0.19, P.chestR * 0.7));
      const crest = mk(new T.CylinderGeometry(0.05, 0.05, 0.03, 8), mats.brass, 0, 0.19, P.chestR * 0.78); crest.rotation.x = Math.PI / 2; chest.add(crest);
    } else if (isS) {
      // 가슴 십자 끈 + 태양석
      chest.add(mk(new T.PlaneGeometry(0.055, 0.36, 1, 2), mats.trim, 0, 0.15, P.chestR * 0.76));
      chest.add(mk(new T.PlaneGeometry(0.24, 0.04), mats.trim, 0, 0.2, P.chestR * 0.765));
      const gem = mk(new T.OctahedronGeometry(0.05, 0), mats.glow, 0, 0.2, P.chestR * 0.82); gem.scale.z = 0.55; chest.add(gem);
    } else {
      // 도란: 두꺼운 가슴갑주 2겹 + 황동 문장
      const plate = mk(new T.BoxGeometry(P.chestR * 1.2, 0.24, 0.09), mats.steel, 0, 0.19, P.chestR * 0.62); chest.add(plate);
      chest.add(mk(new T.BoxGeometry(P.chestR * 0.5, 0.12, 0.035), mats.brass, 0, 0.2, P.chestR * 0.62 + 0.062));
      const gorget = mk(new T.CylinderGeometry(P.chestR * 0.66, P.chestR * 0.9, 0.11, 10, 1, true), mats.steel, 0, 0.31, 0); gorget.material.side = T.DoubleSide; chest.add(gorget);
    }
    // 목 (길게 — 7등신의 핵심)
    chest.add(mk(new T.CylinderGeometry(0.047, 0.058, 0.135, 10), mats.skin, 0, 0.355, 0));
    if (isK || isS) { const collar = mk(new T.TorusGeometry(0.062, 0.026, 6, 12), mats.sash, 0, 0.305, 0); collar.rotation.x = Math.PI / 2; chest.add(collar); }

    /* ── 어깨 견갑 ── */
    for (const sd of [-1, 1]) {
      const sx = sd * P.shoulderW;
      if (isD) {
        const p1 = mk(new T.SphereGeometry(0.135, 10, 8), mats.steel, sd * (P.shoulderW + 0.012), 0.262, 0); p1.scale.set(1.25, 0.72, 1.2); chest.add(p1);
        const p2 = mk(new T.SphereGeometry(0.115, 8, 6), mats.metal, sd * (P.shoulderW + 0.045), 0.2, 0); p2.scale.set(1.05, 0.62, 1.1); chest.add(p2);
        const rim = mk(new T.TorusGeometry(0.135, 0.022, 5, 12), mats.brass, sd * (P.shoulderW + 0.012), 0.225, 0); rim.rotation.x = Math.PI / 2 + 0.3 * sd; rim.scale.y = 1.1; chest.add(rim);
        // 철제 뿔 (어깨 위로 솟은 곡선)
        const horn = mk(new T.ConeGeometry(0.04, 0.3, 6), mats.metal, sd * (P.shoulderW + 0.09), 0.375, -0.02); horn.rotation.z = -sd * 0.55; horn.rotation.x = -0.35; chest.add(horn);
      } else if (isT) {
        const p = mk(new T.SphereGeometry(0.1, 10, 8), mats.metal, sx, 0.262, 0); p.scale.set(1.2, 0.72, 1.15); chest.add(p);
        const rim = mk(new T.TorusGeometry(0.098, 0.018, 5, 12), mats.brass, sx, 0.232, 0); rim.rotation.x = Math.PI / 2 + 0.28 * sd; chest.add(rim);
      } else if (isK) {
        const p = mk(new T.SphereGeometry(0.072, 8, 6), mats.leather, sx + sd * 0.006, 0.258, 0); p.scale.set(1.15, 0.7, 1.1); chest.add(p);
        const rim = mk(new T.TorusGeometry(0.07, 0.013, 5, 10), mats.brass, sx + sd * 0.006, 0.243, 0); rim.rotation.x = Math.PI / 2 + 0.3 * sd; chest.add(rim);
      } else {
        // 세라: 천을 감은 어깨 매듭
        const p = mk(new T.SphereGeometry(0.06, 8, 6), mats.trim, sx + sd * 0.004, 0.252, 0); p.scale.set(1.2, 0.72, 1.1); chest.add(p);
      }
    }

    /* ── 팔 (위팔 0.28 + 팔꿈치 0.26 + 손) ── */
    function arm(side) {
      const sh = new T.Group(); sh.position.set(side * (P.shoulderW + 0.01), 0.235, 0); chest.add(sh);
      sh.add(mk(new T.SphereGeometry(P.upperR * 1.06, 8, 6), mats.cloth, 0, 0, 0));
      sh.add(mk(new T.CylinderGeometry(P.upperR, P.upperR * 0.84, 0.27, 9), mats.cloth, 0, -0.135, 0));
      if (isK || isT) { const band = mk(new T.TorusGeometry(P.upperR * 0.95, 0.013, 5, 10), mats.trim, 0, -0.15, 0); band.rotation.x = Math.PI / 2; sh.add(band); }
      const el = new T.Group(); el.position.set(0, -0.28, 0); sh.add(el);
      el.add(mk(new T.SphereGeometry(P.foreR * 1.18, 8, 6), isD || isT ? mats.metal : mats.leather, 0, 0, 0));
      el.add(mk(new T.CylinderGeometry(P.foreR * 1.02, P.foreR * 0.8, 0.25, 9), isD ? mats.steel : mats.leather, 0, -0.125, 0));
      // 팔목 토시
      el.add(mk(new T.CylinderGeometry(P.foreR * 0.94, P.foreR * 0.86, 0.11, 9), mats.metal, 0, -0.2, 0));
      const hand = new T.Group(); hand.position.set(0, -0.262, 0); el.add(hand);
      hand.add(mk(new T.SphereGeometry(0.04, 8, 6), mats.skin, 0, -0.01, 0));
      hand.add(mk(new T.BoxGeometry(0.062, 0.07, 0.062), mats.leather, 0, -0.012, 0.008));
      return { sh, el, hand };
    }
    const AL = arm(-1), AR = arm(1);

    /* ── 머리 (얼굴 가림 + 4인 4색 투구/두건) ── */
    const head = new T.Group(); head.position.set(0, 0.415, 0.008); chest.add(head);
    const hr = P.headR;
    const skull = mk(new T.SphereGeometry(hr, 14, 12), isD ? mats.steel : mats.dark, 0, 0.03, 0.004); skull.scale.set(0.92, 1.06, 0.96); head.add(skull);
    // 턱·목덜미 가리개
    const neckWrap = mk(new T.CylinderGeometry(hr * 0.8, hr * 0.92, 0.1, 12, 1, true), mats.sash, 0, -0.055, 0); neckWrap.material.side = T.DoubleSide; head.add(neckWrap);

    if (isK) {
      // 카린: 뾰족한 유목민 두건 + 얼굴 천 + 가는 호박빛 눈매
      const hood = mk(new T.SphereGeometry(hr * 1.14, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), mats.cloak, 0, 0.032, -0.016); head.add(hood);
      const peak = mk(new T.ConeGeometry(hr * 0.7, 0.22, 9), mats.cloak, 0, 0.145, -0.115); peak.rotation.x = -1.18; peak.scale.z = 1.25; head.add(peak);
      const hoodBack = mk(new T.SphereGeometry(hr * 1.2, 12, 8, 0, Math.PI * 2, Math.PI * 0.34, Math.PI * 0.34), mats.cloak, 0, 0.02, -0.035); hoodBack.scale.z = 1.1; head.add(hoodBack);
      const brim = mk(new T.TorusGeometry(hr * 1.02, 0.018, 6, 16), mats.trim, 0, 0.058, 0.002); brim.rotation.x = Math.PI / 2 - 0.22; head.add(brim);
      // 얼굴 아래 천 마스크
      const mask = mk(new T.SphereGeometry(hr * 0.93, 12, 8, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.36), mats.sash, 0, 0.028, 0.006); mask.scale.set(0.92, 1.05, 0.98); head.add(mask);
      // 눈매: 가늘게 그은 두 줄기
      for (const sd of [-1, 1]) {
        const eye = mk(new T.BoxGeometry(0.042, 0.011, 0.012), mats.eye, sd * 0.04, 0.052, hr * 0.9); eye.rotation.z = -sd * 0.22; eye.rotation.y = sd * 0.25; head.add(eye);
      }
    } else if (isT) {
      // 타렉: 넓은 챙 사막 삿갓 + 감은 터번 + 높은 깃장식
      const turban = mk(new T.SphereGeometry(hr * 1.12, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), mats.cloak, 0, 0.045, -0.01); head.add(turban);
      const wrap = mk(new T.TorusGeometry(hr * 1.04, 0.03, 6, 16), mats.metal, 0, 0.068, 0); wrap.rotation.x = Math.PI / 2 - 0.08; head.add(wrap);
      const brimHat = mk(new T.ConeGeometry(hr * 2.35, 0.09, 20, 1, true), mats.cloth, 0, 0.105, 0); brimHat.material.side = T.DoubleSide; head.add(brimHat);
      const brimRim = mk(new T.TorusGeometry(hr * 2.33, 0.012, 5, 24), mats.brass, 0, 0.058, 0); brimRim.rotation.x = Math.PI / 2; head.add(brimRim);
      const crown = mk(new T.ConeGeometry(hr * 0.72, 0.2, 10), mats.cloak, 0, 0.21, 0); head.add(crown);
      // 높은 붉은 깃
      const plume = mk(new T.ConeGeometry(0.032, 0.34, 6), mats.trim, 0, 0.36, -0.05); plume.rotation.x = -0.42; head.add(plume);
      const plume2 = mk(new T.PlaneGeometry(0.06, 0.3, 1, 3), mats.trim, 0, 0.3, -0.14); plume2.rotation.x = -0.9; plume2.material.side = T.DoubleSide; head.add(plume2);
      // 얼굴 천 + 눈매
      const veil = mk(new T.SphereGeometry(hr * 0.9, 12, 8, 0, Math.PI * 2, Math.PI * 0.46, Math.PI * 0.42), mats.sash, 0, 0.028, 0.006); veil.scale.set(0.9, 1.04, 0.96); head.add(veil);
      for (const sd of [-1, 1]) {
        const eye = mk(new T.BoxGeometry(0.04, 0.011, 0.012), mats.eye, sd * 0.04, 0.046, hr * 0.87); eye.rotation.z = -sd * 0.2; head.add(eye);
      }
      // 목덜미 수건
      const scarf = mk(new T.ConeGeometry(hr * 1.25, 0.2, 12, 1, true), mats.cloak, 0, -0.12, -0.02); scarf.rotation.x = Math.PI; scarf.material.side = T.DoubleSide; head.add(scarf);
    } else if (isS) {
      // 세라: 길게 뾰족한 신관 베일 + 이마 황금 고리 + 반투명 얼굴 베일
      const veilTop = mk(new T.ConeGeometry(hr * 1.12, 0.26, 14), mats.cloak, 0, 0.132, -0.05); veilTop.rotation.x = -0.46; head.add(veilTop);
      const veilCap = mk(new T.SphereGeometry(hr * 1.08, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), mats.cloak, 0, 0.03, -0.01); head.add(veilCap);
      const circlet = mk(new T.TorusGeometry(hr * 0.94, 0.02, 6, 18), mats.brass, 0, 0.07, 0.006); circlet.rotation.x = Math.PI / 2 - 0.12; head.add(circlet);
      const gem = mk(new T.OctahedronGeometry(0.028, 0), mats.glow, 0, 0.092, hr * 0.9); head.add(gem);
      const faceVeil = mk(new T.SphereGeometry(hr * 0.9, 12, 8, -0.9, 1.8, Math.PI * 0.42, Math.PI * 0.5), mats.trim, 0, 0.026, 0.008); faceVeil.material = mat({ map: tex.cloth, color: 0x9fe6de, side: T.DoubleSide, transparent: true, opacity: 0.42 }); head.add(faceVeil);
      for (const sd of [-1, 1]) {
        const eye = mk(new T.BoxGeometry(0.036, 0.011, 0.012), mats.eye, sd * 0.038, 0.048, hr * 0.86); eye.rotation.z = -sd * 0.28; head.add(eye);
      }
    } else {
      // 도란: 좁은 가로 슬릿 중갑 투구 + 황동 관 + 등 뒤 뿔
      const helmDome = mk(new T.SphereGeometry(hr * 1.16, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), mats.steel, 0, 0.034, 0); helmDome.scale.set(0.9, 1.08, 1.02); head.add(helmDome);
      const cheek = mk(new T.BoxGeometry(hr * 1.62, 0.135, hr * 1.5), mats.steel, 0, -0.018, 0.006); head.add(cheek);
      const brow = mk(new T.BoxGeometry(hr * 1.9, 0.045, hr * 1.2), mats.metal, 0, 0.07, 0.03); head.add(brow);
      const slit = mk(new T.BoxGeometry(hr * 1.26, 0.022, 0.02), mats.eye, 0, 0.038, hr * 0.82); head.add(slit);
      const ridge = mk(new T.BoxGeometry(0.03, 0.06, hr * 2.1), mats.brass, 0, 0.128, -0.01); head.add(ridge);
      for (const sd of [-1, 1]) { const h = mk(new T.ConeGeometry(0.032, 0.2, 6), mats.brass, sd * hr * 0.96, 0.1, -0.01); h.rotation.z = -sd * 1.15; head.add(h); }
    }

    /* ── 등·허리 장식(4인 4색) ── */
    const extras = {};
    if (isK) {
      // 비대칭 사선 스카프 (오른쪽 어깨 → 왼쪽 허리) + 오른쪽으로 길게 흩날리는 자락
      const band = mk(new T.BoxGeometry(P.chestR * 1.72, 0.075, 0.028), mats.sash, 0, 0.13, P.chestR * 0.72); band.rotation.z = 0.62; band.rotation.x = -0.05; chest.add(band);
      const knot = mk(new T.SphereGeometry(0.05, 8, 6), mats.sash, -P.chestR * 0.78, 0.005, P.chestR * 0.6); chest.add(knot);
      const tail = new T.Mesh(new T.PlaneGeometry(0.16, 0.82, 3, 8), mats.sash); tail.material.side = T.DoubleSide;
      tail.geometry.translate(0, -0.41, 0);
      tail.position.set(P.chestR * 0.86, 0.2, -0.05); tail.rotation.z = -0.16; tail.rotation.x = 0.25; chest.add(tail);
      extras.scarf = tail; extras.scarfBase = tail.geometry.attributes.position.array.slice();
      // 허리 주름 치마포 (비대칭)
      const wrapF = mk(new T.PlaneGeometry(0.2, 0.36, 2, 4), mats.cloth, 0.035, -0.14, P.hipR * 0.8); wrapF.rotation.x = 0.05; hips.add(wrapF);
      const wrapL = mk(new T.PlaneGeometry(0.24, 0.5, 3, 5), mats.trim, -P.hipR * 0.82, -0.2, 0.02); wrapL.rotation.y = Math.PI / 2; wrapL.rotation.z = 0.06; hips.add(wrapL);
      const wrapB = mk(new T.PlaneGeometry(0.3, 0.46, 3, 5), mats.cloth, -0.02, -0.17, -P.hipR * 0.8); wrapB.rotation.x = -0.1; hips.add(wrapB);
      extras.skirt = [wrapL, wrapB, wrapF];
      // 가느다란 숄더 스트랩
      const strap = mk(new T.BoxGeometry(0.03, 0.3, 0.02), mats.leather, P.chestR * 0.5, 0.16, -P.chestR * 0.68); chest.add(strap);
    } else if (isT) {
      // 무릎 아래까지 갈라진 붉은 코트 자락 4갈래
      const tails = [];
      const mkTail = (x, z, ry, w, len, rx) => { const t = new T.Mesh(new T.PlaneGeometry(w, len, 3, 7), mats.cloak); t.geometry.translate(0, -len / 2, 0); t.material.side = T.DoubleSide; t.position.set(x, -0.02, z); t.rotation.y = ry; t.rotation.x = rx; hips.add(t); tails.push(t); return t; };
      mkTail(-0.085, -P.hipR * 0.88, Math.PI, 0.19, 0.66, -0.1); mkTail(0.085, -P.hipR * 0.88, Math.PI, 0.19, 0.62, -0.12);
      mkTail(-0.085, P.hipR * 0.82, 0, 0.16, 0.6, 0.04); mkTail(0.085, P.hipR * 0.82, 0, 0.16, 0.55, 0.06);
      mkTail(-P.hipR * 0.9, 0, -Math.PI / 2, 0.2, 0.58, 0.02); mkTail(P.hipR * 0.9, 0, Math.PI / 2, 0.2, 0.58, 0.02);
      extras.coat = tails;
      const belt2 = mk(new T.BoxGeometry(0.1, 0.16, 0.035), mats.brass, 0.02, -0.03, P.hipR * 0.85); hips.add(belt2);
    } else if (isS) {
      // 등 뒤에서 천천히 회전하는 황금 태양석 고리 + 반투명 청록 숄
      const ring = new T.Group(); ring.position.set(0, 0.2, -0.27); chest.add(ring);
      const r1 = mk(new T.TorusGeometry(0.3, 0.02, 6, 26), mats.brass, 0, 0, 0); ring.add(r1);
      const r2 = mk(new T.TorusGeometry(0.22, 0.013, 5, 22), mats.brass, 0, 0, 0); ring.add(r2);
      for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; const sp = mk(new T.BoxGeometry(0.085, 0.014, 0.012), mats.brass, Math.cos(a) * 0.26, Math.sin(a) * 0.26, 0); ring.add(sp); }
      const sun = mk(new T.OctahedronGeometry(0.095, 0), mats.goldGlow, 0, 0, 0); ring.add(sun);
      const halo = new T.Sprite(new T.SpriteMaterial({ map: tex.glow, color: 0xffd884, transparent: true, opacity: 0.72, blending: T.AdditiveBlending, depthWrite: false })); halo.scale.set(1.1, 1.1, 1); ring.add(halo);
      extras.sunRing = ring; extras.sunHalo = halo;
      // 반투명 청록 숄 (어깨를 덮고 등으로 흐름)
      const shawlMat = mat({ map: tex.cloth, color: 0x2a9a92, side: T.DoubleSide, transparent: true, opacity: 0.5 });
      const sh1 = new T.Mesh(new T.PlaneGeometry(0.46, 0.72, 6, 8), shawlMat); sh1.geometry.translate(0, -0.36, 0);
      { const p = sh1.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const bx = p.getX(i), by = p.getY(i), t = -by / 0.72; p.setX(i, bx * (0.72 + 0.5 * t)); p.setZ(i, -t * 0.1 - Math.pow(Math.abs(bx) / 0.23, 2) * 0.09); } p.needsUpdate = true; sh1.geometry.computeVertexNormals(); }
      sh1.position.set(0, 0.29, -0.1); sh1.rotation.x = 0.24; chest.add(sh1);
      extras.shawl = sh1; extras.shawlBase = sh1.geometry.attributes.position.array.slice();
      // 한 손에 떠 있는 발광 태양석 구체
      const orb = new T.Group(); orb.position.set(0, -0.075, 0.03); AL.hand.add(orb);
      const orbCore = mk(new T.OctahedronGeometry(0.05, 0), mats.glow, 0, 0, 0); orb.add(orbCore);
      const orbHalo = new T.Sprite(new T.SpriteMaterial({ map: tex.glow, color: 0x7ff0e2, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false })); orbHalo.scale.set(0.62, 0.62, 1); orb.add(orbHalo);
      extras.orb = orb; extras.orbCore = orbCore; extras.orbHalo = orbHalo;
      // 허리 쌍단검 칼집 (교차)
      const sc1 = mk(new T.BoxGeometry(0.035, 0.3, 0.022), mats.leather, -P.hipR * 0.82, 0.0, -0.02); sc1.rotation.z = 0.5; hips.add(sc1);
      const sc2 = mk(new T.BoxGeometry(0.035, 0.3, 0.022), mats.leather, P.hipR * 0.82, 0.0, -0.02); sc2.rotation.z = -0.5; hips.add(sc2);
      // 허리 나뉜 치맛자락
      const skB = mk(new T.PlaneGeometry(0.28, 0.5, 3, 5), mats.cloth, 0, -0.19, -P.hipR * 0.82); skB.rotation.x = -0.08; hips.add(skB);
      const skL = mk(new T.PlaneGeometry(0.2, 0.44, 2, 4), mats.cloak, -P.hipR * 0.84, -0.16, 0); skL.rotation.y = Math.PI / 2; hips.add(skL);
      const skR = mk(new T.PlaneGeometry(0.2, 0.44, 2, 4), mats.cloak, P.hipR * 0.84, -0.16, 0); skR.rotation.y = -Math.PI / 2; hips.add(skR);
      extras.skirt = [skB, skL, skR];
    } else {
      // 도란: 묵직한 철제 뿔 망토 · 사슬 · 허리 갑주판
      const cape = new T.Mesh(new T.PlaneGeometry(0.62, 0.78, 8, 9), mats.cloak);
      cape.geometry.translate(0, -0.39, 0);
      { const p = cape.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const bx = p.getX(i), by = p.getY(i), t = -by / 0.78; p.setX(i, bx * (0.86 + 0.34 * t)); p.setZ(i, -Math.pow(Math.abs(bx) / 0.31, 2) * 0.12 - t * 0.05); } p.needsUpdate = true; cape.geometry.computeVertexNormals(); }
      cape.material.side = T.DoubleSide;
      const capeG = new T.Group(); capeG.position.set(0, 0.28, -P.chestR * 0.72); chest.add(capeG); capeG.add(cape);
      extras.cape = cape; extras.capeG = capeG; extras.capeBase = cape.geometry.attributes.position.array.slice();
      // 사슬 2줄 (가슴 대각선 + 허리)
      for (const s of [[0.5, 0.12, P.chestR * 0.76, 0.05], [-0.45, 0.16, P.chestR * 0.78, -0.04]]) {
        for (let i = 0; i < 7; i++) { const a = i / 7 * 3.14 + 0.2; const link = mk(new T.TorusGeometry(0.024, 0.008, 5, 8), mats.steel, -0.14 + i * 0.045, s[1] + Math.sin(a) * 0.02, P.chestR * 0.74); link.rotation.y = Math.PI / 2; link.rotation.x = i % 2 ? 0.8 : 0; chest.add(link); }
      }
      // 허리 갑주판 (tassets)
      for (const sd of [-1, 0, 1]) {
        const tl = mk(new T.BoxGeometry(sd === 0 ? 0.16 : 0.13, 0.3, 0.035), mats.steel, sd * P.hipR * 0.72, -0.15, sd === 0 ? P.hipR * 0.86 : sd * 0.03);
        if (sd !== 0) tl.rotation.y = sd * 0.7; else tl.rotation.x = 0.08; hips.add(tl);
      }
      const beltD = mk(new T.BoxGeometry(0.16, 0.1, 0.05), mats.brass, 0, 0.07, P.hipR * 0.82); hips.add(beltD);
    }

    /* ── 무기 ── */
    let weaponR = null, weaponL = null;
    const W = { x: 0, y: 0, z: 0 };
    if (def.style === 'saber') {
      weaponR = scimitarBlade(0.94, 0.19, 0.028, mats.blade, mats.brass, mats.leather);
      AR.hand.add(weaponR); W.x = -0.5; W.y = 0; W.z = -0.3;
    } else if (def.style === 'spear') {
      weaponR = spear(mats.blade, mats.brass, mats.leather, mats.trim);
      weaponR.scale.setScalar(0.66);
      AR.hand.add(weaponR);
      weaponR.position.y = -0.48;
      weaponR.rotation.x = Math.PI;
      W.x = Math.PI; W.y = 0; W.z = 0;
    } else if (def.style === 'dual') {
      weaponR = scimitarBlade(0.42, 0.105, 0.022, mats.blade, mats.brass, mats.leather);
      AR.hand.add(weaponR); weaponR.rotation.x = -0.5; weaponR.rotation.z = -0.25;
      weaponL = scimitarBlade(0.42, 0.105, 0.022, mats.blade, mats.brass, mats.leather);
      AL.hand.add(weaponL); weaponL.rotation.x = -0.45; weaponL.rotation.z = 0.25; weaponL.scale.x = -1;
    } else if (def.style === 'great') {
      weaponR = sawGreatsword(mats.blade, mats.brass, mats.leather, mats.dark);
      AR.hand.add(weaponR);
      weaponR.scale.setScalar(1.0);
      W.x = 0.05; W.y = 0; W.z = 0;
    }

    // 발밑 그림자
    const blob = mk(new T.CircleGeometry(isD ? 0.62 : 0.52, 16), new T.MeshBasicMaterial({ color: 0x1a0e05, transparent: true, opacity: 0.34, depthWrite: false }), 0, 0.03, 0);
    blob.rotation.x = -Math.PI / 2; blob.castShadow = false; g.add(blob);

    // 전체 키 배율
    g.scale.setScalar(P.H);
    sharp(g); blob.castShadow = false;
    if (extras.sunHalo) extras.sunHalo.castShadow = false;
    if (extras.orbHalo) extras.orbHalo.castShadow = false;
    if (global.KW.inkify) global.KW.inkify(g, { fixed: true, scale: 1.05, minR: 0.085 });

    const rig = { hips, torso, chest, head, legL: L.lg, kneeL: L.kn, footL: L.ft, legR: Rr.lg, kneeR: Rr.kn, footR: Rr.ft, armL: AL.sh, elbowL: AL.el, handL: AL.hand, armR: AR.sh, elbowR: AR.el, handR: AR.hand, weaponR, weaponL, extras, blob };
    const base = { hipsY: 0.98 };

    function setCloakColor(hex) { mats.cloak.color.setHex(hex); }
    function setBladeColor(hex, emissive) { mats.blade.color.setHex(hex); mats.blade.emissive.setHex(emissive || 0x000000); }

    // ── 4인 4색 대기 자세 ──
    const IDLE = isK ? {
      armRx: -0.22, armRz: 0.34, elR: -0.62, armLx: 0.18, armLz: -0.42, elL: -0.72,
      torsoY: -0.16, torsoZ: 0.035, torsoX: 0.03, headY: 0.18,
      legLx: -0.14, legLz: -0.05, legRx: 0.12, legRz: 0.1, kneeL: 0.22, kneeR: 0.06, hy: 0.962, hz: -0.015,
      wX: -0.5, wZ: -0.34, wY: 0.1,
    } : isT ? {
      armRx: 0.06, armRz: 0.16, elR: -0.2, armLx: 0.1, armLz: -0.14, elL: -0.3,
      torsoY: 0.08, torsoZ: 0, torsoX: 0.02, headY: -0.08,
      legLx: -0.06, legLz: -0.07, legRx: 0.07, legRz: 0.07, kneeL: 0.02, kneeR: 0.05, hy: 0.985, hz: 0,
      wX: Math.PI, wZ: 0, wY: 0,
    } : isS ? {
      armRx: -0.3, armRz: 0.42, elR: -0.85, armLx: -0.55, armLz: -0.26, elL: -1.25,
      torsoY: 0.1, torsoZ: -0.03, torsoX: 0.02, headY: -0.1,
      legLx: -0.08, legLz: -0.05, legRx: 0.09, legRz: 0.1, kneeL: 0.16, kneeR: 0.03, hy: 0.97, hz: 0,
      wX: -0.45, wZ: -0.22, wY: 0,
    } : {
      armRx: -0.5, armRz: 0.3, elR: -0.55, armLx: -0.3, armLz: -0.24, elL: -0.62,
      torsoY: 0.04, torsoZ: 0, torsoX: 0.05, headY: -0.04,
      legLx: -0.06, legLz: -0.11, legRx: 0.06, legRz: 0.11, kneeL: 0.06, kneeR: 0.06, hy: 0.985, hz: 0,
      wX: 0.34, wZ: 0.06, wY: 0,
    };

    /* st: { move(0..1), phase, attack:{k,combo}|null, skill:{k,type}|null, dodge(k|null), hurt(0..1), dead(bool) } */
    function animate(dt, t, st) {
      st = st || {};
      const k = st;
      const br = Math.sin(t * 1.9);
      const move = clamp(k.move || 0, 0, 1), ph = k.phase || 0;

      // ── 기저: 대기 자세 + 호흡 ──
      let hy = IDLE.hy + br * 0.004 - (isD ? 0 : 0.006);
      let hz = IDLE.hz;
      let torsoX = IDLE.torsoX, torsoY = IDLE.torsoY + Math.sin(t * 0.6 + 1) * 0.02, torsoZ = IDLE.torsoZ;
      let headX = 0.03 * Math.sin(t * 0.9), headY = IDLE.headY + Math.sin(t * 0.55) * 0.05;
      let armLx = IDLE.armLx, armRx = IDLE.armRx, armLz = IDLE.armLz, armRz = IDLE.armRz;
      let elL = IDLE.elL, elR = IDLE.elR;
      let legLx = IDLE.legLx, legRx = IDLE.legRx, legLz = IDLE.legLz, legRz = IDLE.legRz;
      let kneeL = IDLE.kneeL, kneeR = IDLE.kneeR;
      let wX = IDLE.wX, wZ = IDLE.wZ;

      // ── 걷기: 대기 자세에서 중립 보행 자세로 블렌드 ──
      if (move > 0.001) {
        const sw = Math.sin(ph);
        torsoX = lerp(torsoX, 0.08, move); torsoY = lerp(torsoY, -sw * 0.14, move); torsoZ = lerp(torsoZ, 0, move);
        armLx = lerp(armLx, -sw * 0.55, move); armRx = lerp(armRx, sw * 0.45, move);
        armLz = lerp(armLz, isD ? -0.22 : -0.1, move); armRz = lerp(armRz, isD ? 0.22 : 0.1, move);
        elL = lerp(elL, -0.3 - Math.max(0, -sw) * 0.2, move); elR = lerp(elR, -0.35, move);
        legLx = lerp(legLx, sw * 0.62, move); legRx = lerp(legRx, -sw * 0.62, move);
        legLz = lerp(legLz, -0.03, move); legRz = lerp(legRz, 0.03, move);
        kneeL = lerp(kneeL, Math.max(0, -Math.cos(ph)) * 0.95, move); kneeR = lerp(kneeR, Math.max(0, Math.cos(ph)) * 0.95, move);
        hy = lerp(hy, base.hipsY + Math.abs(Math.sin(ph)) * 0.035 * move - 0.02 * move + 0.005, move);
        hz = lerp(hz, 0, move);
        wX = lerp(wX, isT ? Math.PI * 0.88 : (isD ? 0.18 : (isS ? -0.35 : -0.42)), move);
        wZ = lerp(wZ, 0, move);
      }
      let cloakLift = 0.16 + 0.4 * move;
      let coatSway = 0.12 + 0.3 * move;
      // ── 공중 · 달리기 · 착지 ──
      const airK = clamp(k.air || 0, 0, 1), sprK = clamp(k.sprint || 0, 0, 1), landK = clamp(k.landing || 0, 0, 1);
      if (airK > 0.01) {
        legLx = lerp(legLx, -0.55, airK); legRx = lerp(legRx, 0.42, airK);
        kneeL = lerp(kneeL, 1.05, airK); kneeR = lerp(kneeR, 0.55, airK);
        armLz -= 0.24 * airK; armRz += 0.24 * airK; torsoX += 0.12 * airK;
        cloakLift += 0.28 * airK; coatSway += 0.3 * airK;
      }
      if (sprK > 0.01) { torsoX += 0.1 * sprK; armLx *= 1 + 0.14 * sprK; armRx *= 1 + 0.14 * sprK; cloakLift += 0.18 * sprK; coatSway += 0.2 * sprK; }
      if (landK > 0.01) { hy -= 0.09 * landK; torsoX += 0.16 * landK; kneeL += 0.42 * landK; kneeR += 0.42 * landK; }

      // ── 피격 경직 ──
      if (k.hurt > 0) { torsoX -= 0.3 * k.hurt; headX -= 0.18 * k.hurt; armLz -= 0.35 * k.hurt; armRz += 0.35 * k.hurt; }

      // ── 회피 대시 ──
      if (k.dodge != null && k.dodge >= 0) {
        const d = Math.sin(clamp(k.dodge, 0, 1) * Math.PI);
        torsoX += 0.6 * d; hy -= 0.11 * d; headX += 0.22 * d;
        armLx += 0.9 * d; armRx += 0.9 * d; armLz -= 0.3 * d; armRz += 0.3 * d;
        legLx = lerp(legLx, -0.9 * d, 1); legRx = lerp(legRx, 0.75 * d, 1);
        kneeL += 0.85 * d; kneeR += 0.45 * d; cloakLift += 0.5 * d; coatSway += 0.5 * d;
      }

      // ── 공격 (무기별 3연격) ──
      if (k.attack) {
        const kk = clamp(k.attack.k, 0, 1), cb = k.attack.combo % 3;
        const wind = 0.3, strike = 0.56;
        const up = ease(clamp(kk / wind, 0, 1)), down = ease(clamp((kk - wind) / (strike - wind), 0, 1)), rec = ease(clamp((kk - strike) / (1 - strike), 0, 1));
        const blendIn = up * (1 - rec), blendOut = down * (1 - rec);
        if (def.style === 'saber') {
          if (cb === 0) {
            torsoY += 0.66 * blendIn - 0.86 * blendOut;
            armRx += -2.45 * blendIn - 0.95 * blendOut; armRz += 0.4 * blendIn - 1.55 * blendOut; elR += -0.4 * blendIn - 0.05 * blendOut;
            armLz += -0.3 * blendOut; armLx += -0.28 * blendOut;
            wX = lerp(wX, wX + 0.15 - 0.8 * blendOut, Math.max(blendIn, blendOut)); wZ = lerp(wZ, -0.1, Math.max(blendIn, blendOut));
          } else if (cb === 1) {
            torsoY += -0.72 * blendIn + 0.86 * blendOut;
            armRx += -2.15 * blendIn - 0.95 * blendOut; armRz += -0.7 * blendIn + 0.8 * blendOut; elR += -0.55 * blendIn;
            armLz += 0.28 * blendIn - 0.2 * blendOut;
            wX = lerp(wX, wX + 0.2 - 0.9 * blendOut, Math.max(blendIn, blendOut)); wZ = lerp(wZ, 0.1, Math.max(blendIn, blendOut));
          } else {
            torsoX += -0.28 * blendIn + 0.44 * blendOut;
            armRx += -2.95 * blendIn - 0.4 * blendOut; armRz += 0.25 * blendIn - 0.15 * blendOut; elR += -0.28 * blendIn + 0.22 * blendOut;
            armLx += -2.55 * blendIn - 0.4 * blendOut; armLz += 0.45 * blendIn; elL += -0.55 * blendIn;
            wX = lerp(wX, wX + 0.6 - 0.65 * blendOut, Math.max(blendIn, blendOut)); wZ = lerp(wZ, 0, Math.max(blendIn, blendOut));
          }
          hy -= 0.05 * blendOut;
        } else if (def.style === 'spear') {
          // 수직으로 선 창을 앞으로 찌르는 모션
          if (cb === 2) {
            torsoX += -0.24 * blendIn + 0.36 * blendOut; torsoY += 0.55 * blendIn - 0.5 * blendOut;
            armRx += -0.7 * blendIn - 1.2 * blendOut; elR += -0.55 * blendIn + 0.55 * blendOut;
            armLx += -1.0 * blendIn - 1.3 * blendOut; armLz += 0.45 * blendIn; elL += -0.6;
            wX = lerp(wX, Math.PI * 1.5 - 0.05, Math.max(blendIn, blendOut));
            hy -= 0.05 * blendOut;
          } else {
            torsoX += -0.2 * blendIn + 0.32 * blendOut; torsoY += (cb === 0 ? 1 : -1) * 0.42 * blendIn + (cb === 0 ? -0.5 : 0.5) * blendOut;
            armRx += -0.45 * blendIn - 1.3 * blendOut; elR += -0.7 * blendIn + 0.66 * blendOut; armRz += 0.1 * blendOut;
            armLx += -0.9 * blendIn - 1.25 * blendOut; armLz += 0.42 * blendIn; elL += -0.55;
            wX = lerp(wX, Math.PI * 1.5 - 0.06, Math.max(blendIn, blendOut));
            hy -= 0.06 * blendOut;
          }
        } else if (def.style === 'dual') {
          if (cb === 0) {
            torsoY += 0.5 * blendIn - 0.64 * blendOut;
            armRx += -2.2 * blendIn - 0.85 * blendOut; armRz += 0.4 * blendIn - 1.3 * blendOut; elR += -0.45 * blendIn;
            armLx += 0.4 * blendIn - 0.35 * blendOut;
          } else if (cb === 1) {
            torsoY += -0.5 * blendIn + 0.64 * blendOut;
            armLx += -2.2 * blendIn - 0.85 * blendOut; armLz += -0.4 * blendIn + 1.3 * blendOut; elL += -0.45 * blendIn;
            armRx += 0.4 * blendIn - 0.35 * blendOut;
          } else {
            torsoX += -0.2 * blendIn + 0.36 * blendOut; torsoY += 0.2 * blendIn - 0.26 * blendOut;
            armRx += -2.7 * blendIn - 0.4 * blendOut; armLx += -2.7 * blendIn - 0.4 * blendOut; armRz += 0.35 * blendIn; armLz += -0.35 * blendIn; elR += -0.35 * blendIn; elL += -0.35 * blendIn;
            hy -= 0.07 * blendOut;
          }
        } else { // great
          if (cb === 2) {
            torsoX += -0.32 * blendIn + 0.5 * blendOut; torsoY += 0.25 * blendIn - 0.3 * blendOut;
            armRx += -2.85 * blendIn - 0.45 * blendOut; armLx += -2.6 * blendIn - 0.5 * blendOut; armRz += 0.26 * blendIn; armLz += -0.26 * blendIn; elR += -0.25 * blendIn + 0.2 * blendOut; elL += -0.35 * blendIn;
            wX = lerp(wX, wX + 0.55 - 0.55 * blendOut, Math.max(blendIn, blendOut));
          } else {
            const dirS = cb === 0 ? 1 : -1;
            torsoY += dirS * 0.76 * blendIn - dirS * 0.9 * blendOut;
            armRx += -1.85 * blendIn - 1.0 * blendOut; armRz += dirS * 0.2 * blendIn - dirS * 0.5 * blendOut; elR += -0.32 * blendIn + 0.2 * blendOut;
            armLx += -1.25 * blendIn - 0.9 * blendOut; armLz += 0.38 * blendIn;
            wX = lerp(wX, wX - 0.45, Math.max(blendIn, blendOut)); wZ = lerp(wZ, dirS * 0.18 * blendIn, Math.max(blendIn, blendOut));
          }
          hy -= 0.055 * blendOut;
        }
      }

      // ── 기술 ──
      if (k.skill && k.skill.k >= 0) {
        const kk = clamp(k.skill.k, 0, 1), type = k.skill.type;
        const up = ease(clamp(kk / 0.32, 0, 1)), dn = ease(clamp((kk - 0.32) / 0.3, 0, 1)), rc = ease(clamp((kk - 0.62) / 0.38, 0, 1));
        const bi = up * (1 - rc), bo = dn * (1 - rc);
        if (type === 'wind') {
          torsoY += 0.85 * bi - 1.05 * bo; armRx += -2.45 * bi - 0.85 * bo; armRz += 0.5 * bi - 1.65 * bo; elR += -0.3 * bi;
          armLx += -0.6 * bo; armLz += -0.45 * bo; hy -= 0.06 * bo; headY += 0.3 * bi - 0.45 * bo;
          wX = lerp(wX, wX + 0.15 - 0.85 * bo, Math.max(bi, bo));
        } else if (type === 'pierce') {
          torsoX += -0.26 * bi + 0.42 * bo; armRx += -0.6 * bi - 1.35 * bo; elR += -0.75 * bi + 0.7 * bo; armLx += -1.0 * bi - 1.3 * bo; elL += -0.55;
          wX = lerp(wX, Math.PI * 1.5 - 0.02, Math.max(bi, bo)); hz = 0.22 * bo;
        } else if (type === 'bolt') {
          torsoY += -0.35 * bi + 0.4 * bo; armLx += -1.35 * bi - 1.4 * bo; elL += -0.2 * bo; armLz += 0.3 * bi;
          armRx += 0.45 * bi - 0.3 * bo; headX += -0.1 * bi;
        } else { // spin
          const spin = ease(clamp((kk - 0.18) / 0.55, 0, 1));
          torsoY += -Math.PI * 2 * spin;
          armRx += -1.5 * (bi + bo); armLx += -1.25 * (bi + bo); armRz += -0.32 * (bi + bo); armLz += 0.28 * (bi + bo);
          wX = lerp(wX, wX - 0.4, Math.max(bi, bo)); hy -= 0.08 * (bi + bo);
        }
        cloakLift += 0.4 * bo; coatSway += 0.5 * bo;
      }

      if (k.dead) { torsoX = 0.9; hy -= 0.3; }

      // ── 적용 ──
      hips.position.y = hy; hips.position.z = hz;
      torso.rotation.set(torsoX, torsoY, torsoZ);
      chest.position.y = 0.13 + br * 0.005;
      chest.scale.y = 1 + br * 0.01;
      head.rotation.set(headX, headY, 0);
      rig.legL.rotation.set(legLx, 0, legLz); rig.legR.rotation.set(legRx, 0, legRz);
      rig.kneeL.rotation.x = kneeL; rig.kneeR.rotation.x = kneeR;
      rig.footL.rotation.x = -kneeL * 0.45 - legLx * 0.25; rig.footR.rotation.x = -kneeR * 0.45 - legRx * 0.25;
      rig.armL.rotation.set(armLx, 0, armLz); rig.armR.rotation.set(armRx, 0, armRz);
      rig.elbowL.rotation.x = elL; rig.elbowR.rotation.x = elR;
      if (weaponR) { weaponR.rotation.x = wX; weaponR.rotation.z = wZ; }
      if (weaponL) { weaponL.rotation.x = wX * 0.8 - 0.1; }

      // ── 4인 4색 장식 애니메이션 ──
      if (extras.scarf) {
        const sp = extras.scarf.geometry.attributes.position, sb = extras.scarfBase;
        const wind = 0.5 + 0.55 * move + (k.dodge != null && k.dodge >= 0 ? 0.8 * Math.sin(clamp(k.dodge, 0, 1) * Math.PI) : 0);
        for (let i = 0; i < sp.count; i++) {
          const bx = sb[i * 3], by = sb[i * 3 + 1], kk = -by / 0.82;
          sp.setZ(i, -kk * 0.42 * wind + Math.sin(t * 3.4 + kk * 5.2 + bx * 4) * 0.07 * kk);
          sp.setX(i, bx + Math.sin(t * 2.3 + kk * 3 + by * 2) * 0.045 * kk + kk * 0.1 * wind);
        }
        sp.needsUpdate = true;
      }
      if (extras.coat) {
        for (let i = 0; i < extras.coat.length; i++) {
          const c = extras.coat[i];
          c.rotation.x += (Math.sin(t * 2.6 + i * 1.3) * 0.06 * coatSway - c.rotation.x) * 0.3;
        }
      }
      if (extras.sunRing) {
        extras.sunRing.rotation.z = t * 0.55;
        extras.sunRing.position.y = 0.2 + Math.sin(t * 1.8) * 0.022;
        if (extras.sunHalo) extras.sunHalo.material.opacity = 0.55 + Math.sin(t * 3.1) * 0.16;
      }
      if (extras.shawl) {
        const pp = extras.shawl.geometry.attributes.position, pb = extras.shawlBase;
        const wind = 0.45 + 0.5 * move;
        for (let i = 0; i < pp.count; i++) {
          const bx = pb[i * 3], by = pb[i * 3 + 1], kk = -by / 0.72;
          pp.setZ(i, pb[i * 3 + 2] - kk * kk * 0.22 * wind + Math.sin(t * 2.8 + kk * 4.5 + bx * 3.6) * 0.035 * kk);
        }
        pp.needsUpdate = true;
      }
      if (extras.orb) {
        extras.orb.position.y = -0.075 + Math.sin(t * 2.2) * 0.022;
        extras.orbCore.rotation.y = t * 1.2;
        if (extras.orbHalo) { extras.orbHalo.material.opacity = 0.7 + Math.sin(t * 3.4) * 0.18; extras.orbHalo.scale.setScalar(0.58 + Math.sin(t * 2.6) * 0.05); }
      }
      if (extras.cape) {
        extras.capeG.rotation.x = cloakLift * 0.6;
        const cp = extras.cape.geometry.attributes.position, cb = extras.capeBase;
        const wind = 0.5 + 0.5 * move + (k.dodge != null && k.dodge >= 0 ? 0.8 * Math.sin(clamp(k.dodge, 0, 1) * Math.PI) : 0);
        for (let i = 0; i < cp.count; i++) {
          const bx = cb[i * 3], by = cb[i * 3 + 1], kk = -by / 0.78;
          cp.setZ(i, cb[i * 3 + 2] - kk * kk * 0.18 * (0.5 + 0.6 * wind) + (Math.sin(t * 3.0 + kk * 4.4 + bx * 4) * 0.045 + Math.sin(t * 1.7 + bx * 3) * 0.03) * kk * (0.6 + wind * 0.6));
        }
        cp.needsUpdate = true;
      }

      // 피격 섬광
      const fl = clamp(k.hurt || 0, 0, 1);
      mats.cloth.emissive.setRGB(0.55 * fl, 0.12 * fl, 0.02 * fl);
      mats.metal.emissive.setRGB(0.55 * fl, 0.12 * fl, 0.02 * fl);
      mats.steel.emissive.setRGB(0.55 * fl, 0.12 * fl, 0.02 * fl);
      mats.skin.emissive.setRGB(0.5 * fl, 0.1 * fl, 0.02 * fl);
      mats.cloak.emissive.setRGB(0.5 * fl, 0.1 * fl, 0.02 * fl);
    }
    animate(0, 0, { move: 0, phase: 0 });
    return { kind, def, g, rig, mats, animate, setCloakColor, setBladeColor, height: 1.8 * P.H };
  }

  /* ───────── 유적 파수꾼: 파수꾼 드론 ───────── */
  function buildDrone() {
    const tex = global.KW.tex;
    const g = new T.Group();
    const mBrass = mat({ map: tex.brass, color: 0xc5964a }), mDark = mat({ map: tex.obsidian, color: 0x4c4238 }), mStone = mat({ map: tex.stoneDark, color: 0xa8906c });
    const coreMat = new T.MeshBasicMaterial({ color: 0xff8a3a });
    const body = new T.Group(); g.add(body);
    const core = mk(new T.OctahedronGeometry(0.36, 0), coreMat, 0, 0, 0); body.add(core);
    // 장갑 껍질 4판
    for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283 + 0.6; const pl = mk(new T.SphereGeometry(0.42, 8, 6, a, 1.05, 0.5, 1.35), mBrass, 0, 0, 0); body.add(pl); }
    const ring1 = mk(new T.TorusGeometry(0.62, 0.05, 6, 22), mBrass, 0, 0, 0); body.add(ring1);
    const ring2 = mk(new T.TorusGeometry(0.48, 0.036, 6, 18), mDark, 0, 0, 0); ring2.rotation.x = Math.PI / 2; body.add(ring2);
    // 날개 판 3장
    for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283; const wing = mk(new T.BoxGeometry(0.1, 0.5, 0.34), mStone, Math.cos(a) * 0.56, 0.3, Math.sin(a) * 0.56); wing.rotation.z = -0.4 * Math.cos(a); wing.rotation.x = 0.4 * Math.sin(a); body.add(wing); }
    // 붉은 눈
    const eyeMat = new T.MeshBasicMaterial({ color: 0xffd08a });
    const eye = mk(new T.SphereGeometry(0.11, 8, 6), eyeMat, 0, 0.02, 0.36); eye.scale.set(1.3, 0.5, 0.6); body.add(eye);
    const halo = new T.Sprite(new T.SpriteMaterial({ map: tex.glow, color: 0xff7a2a, transparent: true, opacity: 0.6, blending: T.AdditiveBlending, depthWrite: false })); halo.scale.set(2.6, 2.6, 1); body.add(halo);
    const blob = mk(new T.CircleGeometry(0.6, 12), new T.MeshBasicMaterial({ color: 0x1a0e05, transparent: true, opacity: 0.3, depthWrite: false }), 0, 0.03, 0); blob.rotation.x = -Math.PI / 2; g.add(blob);
    sharp(g); blob.castShadow = false; halo.castShadow = false;
    if (global.KW.inkify) global.KW.inkify(g, { fixed: true, scale: 1.05, minR: 0.16 });
    function animate(dt, t, st) {
      st = st || {};
      const hover = st.hover == null ? 1.5 : st.hover;
      body.position.y = hover + Math.sin(t * 2.1) * 0.14;
      body.rotation.y += dt * (0.6 + (st.wind || 0) * 3.2);
      ring1.rotation.x = Math.sin(t * 1.7) * 0.5; ring1.rotation.y = t * 0.8;
      ring2.rotation.z = t * 1.4;
      const wind = st.wind || 0, flash = st.flash || 0;
      coreMat.color.setHSL(0.06 + wind * 0.02, 1, 0.5 + wind * 0.16 + flash * 0.4);
      // 피격 순간 장갑이 하얗게 번쩍인다
      mBrass.emissive.setRGB(0.95 * flash, 0.92 * flash, 0.82 * flash);
      mDark.emissive.setRGB(0.8 * flash, 0.78 * flash, 0.7 * flash);
      mStone.emissive.setRGB(0.9 * flash, 0.86 * flash, 0.76 * flash);
      halo.material.opacity = 0.45 + wind * 0.4 + Math.sin(t * 4) * 0.08;
      halo.scale.setScalar(2.4 + wind * 1.4 + flash * 1.5);
      blob.position.y = 0.03; blob.scale.setScalar(1 / Math.max(0.5, g.scale.x));
    }
    return { kind: 'drone', g, body, animate, height: 2.0, hitY: 1.5 };
  }

  /* ───────── 유적 파수꾼: 사막 병사 ───────── */
  function buildSoldier() {
    const tex = global.KW.tex;
    const g = new T.Group();
    const mStone = mat({ map: tex.stone, color: 0xb89a70 }), mDark = mat({ map: tex.stoneDark, color: 0x7c6a54 }), mBronze = mat({ map: tex.brass, color: 0x9a7440 });
    const mGlow = new T.MeshBasicMaterial({ color: 0xff9a3a });
    const hips = new T.Group(); hips.position.y = 1.05; g.add(hips);
    hips.add(mk(new T.CylinderGeometry(0.24, 0.2, 0.26, 10), mDark, 0, 0.02, 0));
    const torso = new T.Group(); torso.position.y = 0.12; hips.add(torso);
    torso.add(mk(new T.CylinderGeometry(0.34, 0.24, 0.58, 10), mStone, 0, 0.28, 0));
    torso.add(mk(new T.BoxGeometry(0.42, 0.32, 0.1), mBronze, 0, 0.34, 0.27));
    const head = new T.Group(); head.position.y = 0.66; torso.add(head);
    head.add(mk(new T.CylinderGeometry(0.15, 0.19, 0.28, 8), mStone, 0, 0.08, 0));
    const helm = mk(new T.ConeGeometry(0.2, 0.26, 8), mBronze, 0, 0.3, 0); head.add(helm);
    head.add(mk(new T.BoxGeometry(0.22, 0.045, 0.06), mGlow, 0, 0.08, 0.15));
    function leg(side) {
      const lg = new T.Group(); lg.position.set(side * 0.15, -0.02, 0); hips.add(lg);
      lg.add(mk(new T.CylinderGeometry(0.13, 0.105, 0.52, 8), mDark, 0, -0.26, 0));
      const kn = new T.Group(); kn.position.y = -0.52; lg.add(kn);
      kn.add(mk(new T.CylinderGeometry(0.105, 0.09, 0.46, 8), mStone, 0, -0.23, 0));
      kn.add(mk(new T.BoxGeometry(0.2, 0.13, 0.38), mBronze, 0, -0.48, 0.06));
      return { lg, kn };
    }
    const LL = leg(-1), LR = leg(1);
    // 왼팔 + 큰 방패
    const armL = new T.Group(); armL.position.set(-0.42, 0.5, 0); torso.add(armL);
    armL.add(mk(new T.SphereGeometry(0.16, 8, 6), mBronze, 0, 0, 0));
    armL.add(mk(new T.CylinderGeometry(0.11, 0.095, 0.52, 8), mDark, 0, -0.28, 0.02));
    const shield = new T.Group(); shield.position.set(-0.08, -0.42, 0.16); armL.add(shield);
    const shPlate = mk(new T.BoxGeometry(0.72, 1.2, 0.1), mStone, 0, 0, 0); shield.add(shPlate);
    shield.add(mk(new T.BoxGeometry(0.82, 0.12, 0.13), mBronze, 0, 0.58, 0)); shield.add(mk(new T.BoxGeometry(0.82, 0.12, 0.13), mBronze, 0, -0.58, 0));
    const boss = mk(new T.SphereGeometry(0.16, 8, 6), mBronze, 0, 0.05, 0.08); boss.scale.z = 0.6; shield.add(boss);
    const shRune = mk(new T.TorusGeometry(0.26, 0.035, 5, 14), mGlow, 0, 0.05, 0.07); shRune.rotation.x = 0; shield.add(shRune);
    armL.rotation.x = -0.35;
    // 오른팔 + 갈고리 도끼
    const armR = new T.Group(); armR.position.set(0.42, 0.5, 0); torso.add(armR);
    armR.add(mk(new T.SphereGeometry(0.17, 8, 6), mBronze, 0, 0, 0));
    armR.add(mk(new T.CylinderGeometry(0.12, 0.1, 0.54, 8), mDark, 0, -0.28, 0));
    armR.add(mk(new T.SphereGeometry(0.13, 8, 6), mBronze, 0, -0.58, 0));
    const wp = new T.Group(); wp.position.set(0, -0.6, 0.02); armR.add(wp);
    wp.add(mk(new T.CylinderGeometry(0.045, 0.05, 1.5, 6), mDark, 0, -0.35, 0));
    const axe = new T.Shape(); axe.moveTo(0, 0); axe.lineTo(0.42, -0.1); axe.quadraticCurveTo(0.55, -0.3, 0.36, -0.5); axe.lineTo(0, -0.42); axe.lineTo(0, 0);
    const axeG = new T.ExtrudeGeometry(axe, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1, steps: 1, curveSegments: 6 }); axeG.translate(0, 0, -0.03);
    const blade = new T.Mesh(axeG, mBronze); blade.position.y = -0.95; wp.add(blade);
    // 어깨 견갑
    for (const sd of [-1, 1]) { const p = mk(new T.SphereGeometry(0.22, 8, 6), mStone, sd * 0.42, 0.55, 0); p.scale.set(1.1, 0.75, 1.1); torso.add(p); }
    const eyeLight = new T.Sprite(new T.SpriteMaterial({ map: tex.glow, color: 0xff8a3a, transparent: true, opacity: 0.6, blending: T.AdditiveBlending, depthWrite: false })); eyeLight.position.set(0, 0.5, 0.1); torso.add(eyeLight); eyeLight.scale.set(1.5, 1.5, 1);
    const blob = mk(new T.CircleGeometry(0.7, 14), new T.MeshBasicMaterial({ color: 0x1a0e05, transparent: true, opacity: 0.32, depthWrite: false }), 0, 0.03, 0); blob.rotation.x = -Math.PI / 2; g.add(blob);
    sharp(g); blob.castShadow = false; eyeLight.castShadow = false;
    if (global.KW.inkify) global.KW.inkify(g, { fixed: true, scale: 1.045, minR: 0.09 });

    function animate(dt, t, st) {
      st = st || {};
      const move = st.move || 0, ph = st.phase || 0, wind = st.wind || 0, flash = st.flash || 0;
      const sw = Math.sin(ph);
      hips.position.y = 1.05 + Math.abs(Math.cos(ph)) * 0.04 * move + Math.sin(t * 1.3) * 0.012;
      torso.rotation.x = 0.1 * move + Math.sin(t * 1.3) * 0.02 - wind * 0.25;
      torso.rotation.y = -sw * 0.14 * move + wind * 0.5;
      LL.lg.rotation.x = sw * 0.55 * move; LR.lg.rotation.x = -sw * 0.55 * move;
      LL.kn.rotation.x = Math.max(0, -Math.cos(ph)) * 0.7 * move; LR.kn.rotation.x = Math.max(0, Math.cos(ph)) * 0.7 * move;
      armL.rotation.x = -0.35 + sw * 0.12 * move - wind * 0.5; armL.rotation.z = 0.12;
      armR.rotation.x = -sw * 0.4 * move - 0.2 - wind * 1.9; armR.rotation.z = -0.15 + wind * 0.2;
      wp.rotation.x = wind * -0.6;
      mGlow.color.setHSL(0.07, 1, 0.5 + wind * 0.18 + flash * 0.4);
      eyeLight.material.opacity = 0.45 + wind * 0.45 + Math.sin(t * 5) * 0.08;
      eyeLight.scale.setScalar(1.3 + wind * 1.3 + flash * 1.6);
      // 피격 순간 흰색 플래시
      mStone.emissive.setRGB(0.95 * flash, 0.92 * flash, 0.82 * flash);
      mDark.emissive.setRGB(0.8 * flash, 0.78 * flash, 0.7 * flash);
      mBronze.emissive.setRGB(0.9 * flash, 0.85 * flash, 0.72 * flash);
    }
    animate(0, 0, {});
    return { kind: 'soldier', g, hips, torso, head, armR, armL, animate, height: 2.0, hitY: 1.2 };
  }

  /* ───────── 정예 보스: 유적의 거병 — 일반 병사의 2.1배, 붉은 발광 코어, 대형 할버드 ───────── */
  function buildElite() {
    const tex = global.KW.tex;
    const base = buildSoldier();
    const g = base.g;
    g.scale.setScalar(2.1);
    const mCrimson = new T.MeshBasicMaterial({ color: 0xff5a30 });
    const mGlow = new T.MeshBasicMaterial({ color: 0xff7a3c });
    const mBrass = mat({ map: tex.brass, color: 0xd0983e });
    const mIron = mat({ map: tex.steel, color: 0x6f5f52 });
    const mDark = mat({ map: tex.obsidian, color: 0x3a2a22 });
    // 일반 병사와 차별화되는 어두운 흑철 + 핏빛 황동 팔레트
    g.traverse((o) => {
      if (!o.isMesh || !o.material || !o.material.color) return;
      const hx = o.material.color.getHex();
      if (hx === 0xb89a70) o.material.color.setHex(0x6d6055);
      else if (hx === 0x7c6a54) o.material.color.setHex(0x3c2c26);
      else if (hx === 0x9a7440) o.material.color.setHex(0xa8572a);
    });
    // 붉은 발광 코어 (가슴 중앙) + 후광
    const coreG = new T.Group(); coreG.position.set(0, 0.34, 0.3); base.torso.add(coreG);
    const core = mk(new T.OctahedronGeometry(0.15, 0), mCrimson, 0, 0, 0); coreG.add(core);
    const coreRing = mk(new T.TorusGeometry(0.24, 0.03, 6, 18), mBrass, 0, 0, -0.02); coreG.add(coreRing);
    const coreHalo = new T.Sprite(new T.SpriteMaterial({ map: tex.glow, color: 0xff6a3a, transparent: true, opacity: 0.75, blending: T.AdditiveBlending, depthWrite: false })); coreHalo.scale.set(2.2, 2.2, 1); coreG.add(coreHalo);
    // 뿔 달린 왕관 투구
    const crown = mk(new T.TorusGeometry(0.21, 0.035, 6, 12), mBrass, 0, 0.2, 0); crown.rotation.x = Math.PI / 2; base.head.add(crown);
    for (const sd of [-1, 1]) {
      const horn = mk(new T.ConeGeometry(0.06, 0.46, 7), mBrass, sd * 0.23, 0.42, 0); horn.rotation.z = -sd * 0.72; horn.rotation.x = -0.25; base.head.add(horn);
      const horn2 = mk(new T.ConeGeometry(0.035, 0.24, 6), mBrass, sd * 0.15, 0.5, -0.02); horn2.rotation.z = -sd * 0.4; base.head.add(horn2);
    }
    // 어깨 가시 견갑
    for (const sd of [-1, 1]) {
      const pauld = mk(new T.SphereGeometry(0.3, 10, 8), mIron, sd * 0.46, 0.58, 0); pauld.scale.set(1.15, 0.8, 1.15); base.torso.add(pauld);
      for (let i = 0; i < 3; i++) { const sp = mk(new T.ConeGeometry(0.05, 0.2 + i * 0.04, 6), mBrass, sd * (0.44 + i * 0.08), 0.76 - i * 0.02, -0.06 + i * 0.07); sp.rotation.z = -sd * 0.35; base.torso.add(sp); }
    }
    // 대형 할버드 (갈고리 도끼 + 긴 창날) — 오른팔 무기 자리에 덧붙임
    const hg = new T.Group(); hg.position.set(0, -0.62, 0.04); base.armR.add(hg);
    hg.add(mk(new T.CylinderGeometry(0.04, 0.048, 2.7, 7), mDark, 0, -0.35, 0));
    hg.add(mk(new T.CylinderGeometry(0.055, 0.055, 0.16, 8), mBrass, 0, 0.96, 0));
    const bladeS = new T.Shape(); bladeS.moveTo(0, 0); bladeS.quadraticCurveTo(0.46, -0.16, 0.62, -0.5); bladeS.lineTo(0.28, -0.72); bladeS.lineTo(0, -0.46); bladeS.lineTo(0, 0);
    const bladeG = new T.ExtrudeGeometry(bladeS, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.018, bevelSegments: 1, steps: 1, curveSegments: 8 }); bladeG.translate(0, 0, -0.035);
    const bigBlade = new T.Mesh(bladeG, mIron); bigBlade.position.set(0.04, 0.5, 0); hg.add(bigBlade);
    const backSpike = mk(new T.ConeGeometry(0.09, 0.42, 6), mBrass, -0.16, 0.42, 0); backSpike.rotation.z = Math.PI / 2; hg.add(backSpike);
    const tip = mk(new T.ConeGeometry(0.07, 0.52, 6), mIron, 0, 1.38, 0); hg.add(tip);
    const rune = mk(new T.BoxGeometry(0.05, 0.5, 0.085), mGlow, 0.2, 0.02, 0); hg.add(rune);
    // 등 뒤 붉은 망토
    const cape = mk(new T.PlaneGeometry(0.72, 1.05, 4, 4), mat({ map: tex.cloth, color: 0x6e1f1a, side: T.DoubleSide }), 0, 0.2, -0.32); cape.rotation.x = -0.18; base.torso.add(cape);
    if (global.KW.inkify) global.KW.inkify(g, { fixed: true, scale: 1.035, minR: 0.09 });

    function animate(dt, t, st) {
      base.animate(dt, t, st);
      coreG.rotation.y = t * 1.3; coreG.position.y = 0.34 + Math.sin(t * 2.6) * 0.02;
      coreRing.rotation.z = t * 0.9;
      coreHalo.material.opacity = 0.6 + Math.sin(t * 4.2) * 0.18;
      const w = (st && st.wind) || 0, f = (st && st.flash) || 0;
      mCrimson.color.setHSL(0.045, 1, 0.52 + w * 0.16 + f * 0.35);
      coreHalo.scale.setScalar(2.1 + w * 0.9 + f * 1.0);
    }
    animate(0, 0, {});
    return { kind: 'elite', g, animate, height: 4.3, hitY: 2.5 };
  }

  /* ───────── 전초기지 퀘스트 NPC 3인 — 멀티 파츠 모델 ───────── */
  function npcBase(tex) {
    return {
      skin: mat({ color: 0xb9815a }), dark: mat({ color: 0x241810 }),
      brass: mat({ map: tex.brass, color: 0xd2a24e }), wood: mat({ map: tex.wood, color: 0x9a7448 }),
      steel: mat({ map: tex.steel, color: 0x8f939a }), leather: mat({ map: tex.wood, color: 0x5c3c22 }),
    };
  }
  function npcFinish(g, H) {
    const blob = mk(new T.CircleGeometry(0.55, 16), new T.MeshBasicMaterial({ color: 0x1a0e05, transparent: true, opacity: 0.32, depthWrite: false }), 0, 0.03, 0);
    blob.rotation.x = -Math.PI / 2; g.add(blob);
    sharp(g); blob.castShadow = false;
    if (global.KW.inkify) global.KW.inkify(g, { fixed: true, scale: 1.05, minR: 0.055 });
    g.scale.setScalar(H / 1.72);
    return blob;
  }
  function npcLegs(g, m, x, z, bootM) {
    for (const s of [-1, 1]) {
      g.add(mk(new T.CylinderGeometry(0.075, 0.06, 0.72, 8), m, s * x, 0.42, z));
      const bt = mk(new T.BoxGeometry(0.15, 0.1, 0.28), bootM || m, s * x, 0.07, z + 0.05); g.add(bt);
    }
  }

  function buildNpc(kind) {
    const tex = global.KW.tex;
    const M = npcBase(tex);
    if (kind === 'muna') {
      /* ── 대장장이 무나: 가죽 앞치마 · 맨팔 · 이마의 황동 고글 · 손망치 ── */
      const g = new T.Group(), G0 = new T.Group(); g.add(G0);
      const skinM = mat({ color: 0x9a6844 }), apron = mat({ map: tex.cloth, color: 0x5a3a24 }), tunic = mat({ map: tex.cloth, color: 0xa9642a }), pants = mat({ map: tex.cloth, color: 0x3a3028 });
      npcLegs(g, pants, 0.11, 0, M.leather);
      const torso = new T.Group(); torso.position.y = 0.98; G0.add(torso);
      torso.add(mk(new T.CylinderGeometry(0.24, 0.2, 0.62, 10), tunic, 0, 0.3, 0));
      torso.add(mk(new T.BoxGeometry(0.36, 0.66, 0.05), apron, 0, 0.12, 0.2));
      torso.add(mk(new T.BoxGeometry(0.3, 0.14, 0.06), M.leather, 0, 0.5, 0.19));
      torso.add(mk(new T.TorusGeometry(0.215, 0.03, 5, 14), M.leather, 0, 0.2, 0));
      // 팔: 소매 걷은 민소매 + 가죽 장갑
      const armR = new T.Group(); armR.position.set(0.28, 0.52, 0); torso.add(armR);
      armR.add(mk(new T.SphereGeometry(0.12, 8, 6), skinM, 0, 0, 0));
      armR.add(mk(new T.CylinderGeometry(0.085, 0.075, 0.32, 8), skinM, 0, -0.18, 0.02));
      const foreR = new T.Group(); foreR.position.y = -0.34; armR.add(foreR);
      foreR.add(mk(new T.CylinderGeometry(0.075, 0.065, 0.3, 8), skinM, 0, -0.14, 0));
      foreR.add(mk(new T.CylinderGeometry(0.08, 0.075, 0.16, 8), M.leather, 0, -0.28, 0));
      foreR.add(mk(new T.SphereGeometry(0.07, 8, 6), M.leather, 0, -0.4, 0));
      // 손망치
      const ham = new T.Group(); ham.position.set(0, -0.42, 0); foreR.add(ham);
      ham.add(mk(new T.CylinderGeometry(0.022, 0.025, 0.42, 7), M.wood, 0, -0.2, 0));
      ham.add(mk(new T.BoxGeometry(0.13, 0.11, 0.24), M.steel, 0, -0.42, 0));
      armR.rotation.x = 0.15; armR.rotation.z = 0.2; foreR.rotation.x = -0.5;
      const armL = new T.Group(); armL.position.set(-0.28, 0.52, 0); torso.add(armL);
      armL.add(mk(new T.SphereGeometry(0.12, 8, 6), skinM, 0, 0, 0));
      armL.add(mk(new T.CylinderGeometry(0.085, 0.075, 0.32, 8), skinM, 0, -0.18, 0.02));
      const foreL = new T.Group(); foreL.position.y = -0.34; armL.add(foreL);
      foreL.add(mk(new T.CylinderGeometry(0.075, 0.065, 0.3, 8), skinM, 0, -0.14, 0));
      foreL.add(mk(new T.CylinderGeometry(0.08, 0.075, 0.16, 8), M.leather, 0, -0.28, 0));
      armL.rotation.x = -0.5; armL.rotation.z = -0.16; foreL.rotation.x = -0.9;
      // 머리: 짧은 검은 머리 · 두꺼운 눈썹 · 이마에 걸친 황동 고글
      const head = new T.Group(); head.position.y = 0.7; torso.add(head);
      head.add(mk(new T.CylinderGeometry(0.1, 0.12, 0.14, 8), skinM, 0, -0.06, 0));
      head.add(mk(new T.SphereGeometry(0.155, 12, 10), M.skin, 0, 0.06, 0));
      const hair = mk(new T.SphereGeometry(0.162, 10, 8, 0, 6.283, 0, 1.45), mat({ color: 0x1f1712 }), 0, 0.09, -0.01); head.add(hair);
      for (const s of [-1, 1]) {
        head.add(mk(new T.SphereGeometry(0.018, 6, 5), M.dark, s * 0.055, 0.07, 0.142));
        const lens = mk(new T.TorusGeometry(0.045, 0.013, 5, 12), M.brass, s * 0.055, 0.185, 0.115); lens.rotation.x = 0.5; head.add(lens);
      }
      head.add(mk(new T.BoxGeometry(0.2, 0.022, 0.03), M.leather, 0, 0.19, 0.02));
      head.add(mk(new T.BoxGeometry(0.07, 0.028, 0.03), mat({ color: 0x2a1c12 }), 0, 0.135, 0.14));
      // 왼 어깨에 두른 작업 수건
      const rag = mk(new T.PlaneGeometry(0.26, 0.5, 2, 3), mat({ map: tex.cloth, color: 0xc8b48c, side: T.DoubleSide }), -0.2, 0.36, 0.16); rag.rotation.z = 0.2; rag.rotation.x = -0.2; torso.add(rag);
      const blob = npcFinish(g, 1.76);
      function animate(dt, t, st) {
        const tap = Math.pow(Math.max(0, Math.sin(t * 1.4)), 8);
        G0.position.y = Math.sin(t * 1.5) * 0.008;
        torso.rotation.y = Math.sin(t * 0.5) * 0.06;
        head.rotation.y = Math.sin(t * 0.45 + 0.6) * 0.2; head.rotation.x = 0.05 + Math.sin(t * 0.8) * 0.03;
        armR.rotation.x = 0.15 - tap * 0.55; foreR.rotation.x = -0.5 - tap * 0.45;
        armL.rotation.x = -0.5 + Math.sin(t * 1.1) * 0.04;
      }
      animate(0, 0, {});
      return { kind: 'npc', id: 'muna', g, npcParts: { head, torso, armR, armL }, animate, height: 1.76, hitY: 1.15, markY: 2.32 };
    }
    if (kind === 'yasin') {
      /* ── 기록관 야신: 남색 도포 · 원형 안경 · 두루마리 · 등에 멘 서책 가방 ── */
      const g = new T.Group(), G0 = new T.Group(); g.add(G0);
      const robe = mat({ map: tex.cloth, color: 0x33507a }), robeD = mat({ map: tex.cloth, color: 0x243a5c }), trim = mat({ map: tex.cloth, color: 0x3aa39c }), cream = mat({ map: tex.cloth, color: 0xe4d6b6 });
      G0.add(mk(new T.CylinderGeometry(0.22, 0.42, 1.36, 12), robe, 0, 0.72, 0));
      G0.add(mk(new T.CylinderGeometry(0.36, 0.43, 0.16, 12), trim, 0, 0.14, 0));
      const belt = mk(new T.TorusGeometry(0.235, 0.03, 5, 16), cream, 0, 1.06, 0); belt.rotation.x = Math.PI / 2; G0.add(belt);
      const sash = mk(new T.PlaneGeometry(0.16, 0.72, 2, 4), trim, 0.09, 0.68, 0.31); sash.rotation.x = -0.08; G0.add(sash);
      const torso = new T.Group(); torso.position.y = 1.08; G0.add(torso);
      torso.add(mk(new T.CylinderGeometry(0.19, 0.22, 0.46, 10), robeD, 0, 0.14, 0));
      const collar = mk(new T.TorusGeometry(0.14, 0.035, 6, 14), cream, 0, 0.34, 0.02); collar.rotation.x = Math.PI / 2 - 0.2; torso.add(collar);
      // 등에 멘 서책 가방 + 꽂힌 두루마리 3개
      torso.add(mk(new T.BoxGeometry(0.34, 0.42, 0.16), M.leather, 0, 0.12, -0.26));
      for (let i = 0; i < 3; i++) { const sc = mk(new T.CylinderGeometry(0.035, 0.035, 0.42, 7), i % 2 ? cream : mat({ map: tex.cloth, color: 0xc8a86a }), -0.1 + i * 0.1, 0.42, -0.28 + (i % 2) * 0.04); sc.rotation.z = (i - 1) * 0.22; torso.add(sc); }
      // 왼팔: 두루마리를 펼쳐 든 자세
      const armL = new T.Group(); armL.position.set(-0.22, 0.38, 0); torso.add(armL);
      armL.add(mk(new T.CylinderGeometry(0.075, 0.09, 0.4, 8), robeD, 0, -0.18, 0.03));
      armL.rotation.x = -1.05; armL.rotation.z = -0.25;
      const scroll = new T.Group(); scroll.position.set(0, 0, 0.42); armL.add(scroll);
      scroll.add(mk(new T.CylinderGeometry(0.03, 0.03, 0.3, 7), M.brass, -0.17, 0, 0)); scroll.add(mk(new T.CylinderGeometry(0.03, 0.03, 0.3, 7), M.brass, 0.17, 0, 0));
      const paper = mk(new T.PlaneGeometry(0.34, 0.24, 4, 2), mat({ map: tex.cloth, color: 0xf0e2c2, side: T.DoubleSide }), 0, 0, 0); scroll.add(paper);
      // 오른팔: 깃펜을 쥔 채 옆에 내린 자세
      const armR = new T.Group(); armR.position.set(0.22, 0.38, 0); torso.add(armR);
      armR.add(mk(new T.CylinderGeometry(0.075, 0.09, 0.4, 8), robeD, 0, -0.18, 0.03));
      armR.add(mk(new T.SphereGeometry(0.055, 8, 6), M.skin, 0, -0.4, 0.05));
      const quill = mk(new T.ConeGeometry(0.03, 0.34, 5), mat({ color: 0xf0ead8 }), 0, -0.52, 0.12); quill.rotation.x = 2.6; armR.add(quill);
      armR.rotation.x = -0.25; armR.rotation.z = 0.14;
      // 머리: 남색 터번 + 크림 띠 + 원형 안경 + 짧은 수염
      const head = new T.Group(); head.position.y = 0.4; torso.add(head);
      head.add(mk(new T.SphereGeometry(0.148, 12, 10), M.skin, 0, 0.03, 0));
      const turban = mk(new T.SphereGeometry(0.175, 10, 8, 0, 6.283, 0, 1.5), robe, 0, 0.075, -0.01); turban.scale.y = 1.12; head.add(turban);
      const band = mk(new T.TorusGeometry(0.165, 0.032, 6, 16), cream, 0, 0.075, 0); band.rotation.x = Math.PI / 2; head.add(band);
      head.add(mk(new T.SphereGeometry(0.055, 8, 6), trim, 0.02, 0.24, 0));
      for (const s of [-1, 1]) { const lens = mk(new T.TorusGeometry(0.042, 0.008, 5, 12), M.brass, s * 0.056, 0.03, 0.145); head.add(lens); head.add(mk(new T.SphereGeometry(0.014, 6, 5), M.dark, s * 0.056, 0.03, 0.142)); }
      head.add(mk(new T.BoxGeometry(0.05, 0.01, 0.012), M.brass, 0, 0.035, 0.152));
      const beard = mk(new T.ConeGeometry(0.075, 0.2, 8), mat({ color: 0x3a2e26 }), 0, -0.14, 0.07); beard.rotation.x = Math.PI; head.add(beard);
      const blob = npcFinish(g, 1.72);
      function animate(dt, t, st) {
        G0.position.y = Math.sin(t * 1.35) * 0.006;
        torso.rotation.x = 0.06 + Math.sin(t * 0.9) * 0.02;
        head.rotation.x = 0.2 + Math.sin(t * 0.7) * 0.04; head.rotation.y = Math.sin(t * 0.4) * 0.12;
        scroll.rotation.z = Math.sin(t * 1.2) * 0.05; scroll.position.y = 0.02 + Math.sin(t * 1.25) * 0.012;
        armR.rotation.x = -0.25 + Math.sin(t * 2.1) * 0.07;
      }
      animate(0, 0, {});
      return { kind: 'npc', id: 'yasin', g, npcParts: { head, torso, armL, armR, scroll }, animate, height: 1.72, hitY: 1.2, markY: 2.3 };
    }
    /* ── 장로 할림: 크림 도포 · 진홍 숄 · 긴 흰 수염 · 황동 고리 지팡이 ── */
    const g = new T.Group(), G0 = new T.Group(); g.add(G0);
    const robe = mat({ map: tex.cloth, color: 0xe2d2ae }), shawl = mat({ map: tex.cloth, color: 0x9a3522, side: T.DoubleSide }), trim = mat({ map: tex.cloth, color: 0x2f7d78 });
    G0.add(mk(new T.CylinderGeometry(0.2, 0.4, 1.34, 12), robe, 0, 0.71, 0));
    G0.add(mk(new T.CylinderGeometry(0.34, 0.41, 0.14, 12), trim, 0, 0.13, 0));
    const shawlMesh = mk(new T.ConeGeometry(0.42, 0.6, 12, 1, true), shawl, 0, 1.24, 0); G0.add(shawlMesh);
    const belt = mk(new T.TorusGeometry(0.22, 0.028, 5, 16), M.leather, 0, 1.0, 0); belt.rotation.x = Math.PI / 2; G0.add(belt);
    const torso = new T.Group(); torso.position.y = 1.06; G0.add(torso);
    torso.add(mk(new T.CylinderGeometry(0.18, 0.21, 0.44, 10), robe, 0, 0.12, 0));
    // 지팡이 든 오른팔
    const armR = new T.Group(); armR.position.set(0.22, 0.36, 0); torso.add(armR);
    armR.add(mk(new T.CylinderGeometry(0.07, 0.085, 0.38, 8), robe, 0, -0.17, 0.04));
    armR.add(mk(new T.SphereGeometry(0.055, 8, 6), M.skin, 0, -0.38, 0.08));
    armR.rotation.x = -0.72; armR.rotation.z = 0.1;
    const staff = new T.Group(); staff.position.set(0, -0.38, 0.09); armR.add(staff);
    staff.add(mk(new T.CylinderGeometry(0.024, 0.03, 1.95, 7), M.wood, 0, -0.62, 0));
    const ring = mk(new T.TorusGeometry(0.085, 0.02, 6, 14), M.brass, 0, 0.38, 0); staff.add(ring);
    staff.add(mk(new T.OctahedronGeometry(0.05, 0), new T.MeshBasicMaterial({ color: 0xffd68a }), 0, 0.38, 0));
    const sl = new T.Sprite(new T.SpriteMaterial({ map: tex.glow, color: 0xffc46a, transparent: true, opacity: 0.5, blending: T.AdditiveBlending, depthWrite: false })); sl.position.set(0, 0.38, 0); sl.scale.set(0.7, 0.7, 1); staff.add(sl); sl.castShadow = false;
    // 왼팔: 허리 뒤로 단정히 모은 자세
    const armL = new T.Group(); armL.position.set(-0.22, 0.36, 0); torso.add(armL);
    armL.add(mk(new T.CylinderGeometry(0.07, 0.085, 0.38, 8), robe, 0, -0.17, 0.04));
    armL.rotation.x = -0.3; armL.rotation.z = -0.24;
    // 머리: 크림 두건 + 황동 띠 + 눈썹 + 긴 흰 수염
    const head = new T.Group(); head.position.y = 0.38; torso.add(head);
    head.add(mk(new T.SphereGeometry(0.148, 12, 10), M.skin, 0, 0.03, 0));
    const wrap = mk(new T.SphereGeometry(0.172, 10, 8, 0, 6.283, 0, 1.55), creamM(tex), 0, 0.07, -0.01); wrap.scale.y = 1.1; head.add(wrap);
    const wband = mk(new T.TorusGeometry(0.162, 0.022, 5, 16), M.brass, 0, 0.075, 0); wband.rotation.x = Math.PI / 2; head.add(wband);
    head.add(mk(new T.SphereGeometry(0.05, 8, 6), creamM(tex), 0, 0.245, 0));
    for (const s of [-1, 1]) {
      head.add(mk(new T.BoxGeometry(0.07, 0.02, 0.02), mat({ color: 0xece6da }), s * 0.06, 0.085, 0.142));
      head.add(mk(new T.SphereGeometry(0.016, 6, 5), M.dark, s * 0.058, 0.045, 0.145));
    }
    const beard = mk(new T.ConeGeometry(0.115, 0.46, 9), mat({ color: 0xeae4d8 }), 0, -0.25, 0.1); beard.rotation.x = Math.PI - 0.12; head.add(beard);
    const stache = mk(new T.CylinderGeometry(0.05, 0.085, 0.11, 8), mat({ color: 0xeae4d8 }), 0, -0.07, 0.13); stache.rotation.x = 0.2; head.add(stache);
    const blob = npcFinish(g, 1.7);
    function animate(dt, t, st) {
      G0.position.y = Math.sin(t * 1.25) * 0.006;
      torso.rotation.x = 0.1 + Math.sin(t * 0.9) * 0.02;
      head.rotation.y = Math.sin(t * 0.42) * 0.22; head.rotation.x = 0.03 + Math.sin(t * 0.75) * 0.03;
      shawlMesh.rotation.y = Math.sin(t * 0.8) * 0.05;
      staff.rotation.z = Math.sin(t * 0.9) * 0.015;
      sl.material.opacity = 0.4 + Math.sin(t * 2.4) * 0.14;
    }
    animate(0, 0, {});
    return { kind: 'npc', id: 'elder', g, npcParts: { head, torso, armR, armL }, animate, height: 1.7, hitY: 1.25, markY: 2.34 };
  }
  function creamM(tex) { return mat({ map: tex.cloth, color: 0xe8dcc0 }); }

  global.KC = { HEROES, ORDER, buildHero, buildDrone, buildSoldier, buildElite, buildNpc };
})(window);
