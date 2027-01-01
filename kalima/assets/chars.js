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
      trait: '회피에 드는 기력이 적다', traitShort: '민첩한 회피',
      intro: '사구의 길을 몸으로 외운 젊은 길잡이. 가벼운 곡도로 세 번을 잇달아 베고, 바람을 등에 업어 순식간에 빠져나간다.',
      hp: 100, atk: 15, speed: 6.7, energyRegen: 8.5, dodgeCost: 14, range: 2.75, arc: 1.9, combo: [1.0, 1.0, 1.55], crit: 0.08, dmgTake: 1.0,
      cloak: 0xa9552a, cloth: 0xc9965c, trim: 0x2c8380, metal: 0xc89a50, skin: 0xb98058, eye: 0x2a1a10, sash: 0x2c8380, hood: 0xa9552a,
      statBars: [3, 3, 5, 4], // 체력·공격·속도·기력
    },
    tarek: {
      key: 'tarek', name: '타렉', title: '붉은창 순찰자', en: 'TAREK', style: 'spear',
      weapon: '긴 사막 창 「하람」', skill: '관통 찌르기', skillKey: 'pierce',
      trait: '공격 사거리와 치명타가 길다', traitShort: '긴 사거리·치명타',
      intro: '국경 순찰대에서 홀로 살아남은 창병. 닿지 않을 적은 없다는 말처럼, 한 자루 붉은 창으로 길고 곧게 꿰뚫는다.',
      hp: 108, atk: 18, speed: 6.1, energyRegen: 7.5, dodgeCost: 20, range: 3.5, arc: 1.05, combo: [1.0, 1.15, 1.7], crit: 0.24, dmgTake: 1.0,
      cloak: 0x8e2b25, cloth: 0x6b4a34, trim: 0xc99a4c, metal: 0xa9adb4, skin: 0xb87f58, eye: 0x2a1410, sash: 0x9a3a26, hood: 0x8e2b25,
      statBars: [3, 5, 3, 4],
    },
    sera: {
      key: 'sera', name: '세라', title: '태양석 기술사', en: 'SERA', style: 'dual',
      weapon: '쌍단검 「이자」', skill: '솔라 볼트', skillKey: 'bolt',
      trait: '솔라라이트를 모으는 기력이 빠르다', traitShort: '빠른 기력 회복',
      intro: '버려진 유적에서 태양석의 울림을 읽는 기술사. 두 자루 단검과 등 뒤의 태양석 코어로 빛의 화살을 쏜다.',
      hp: 88, atk: 13, speed: 6.5, energyRegen: 14, dodgeCost: 17, range: 2.3, arc: 1.95, combo: [1.0, 0.9, 1.45], crit: 0.12, dmgTake: 1.0,
      cloak: 0xe4dccb, cloth: 0x1f5560, trim: 0x2a9a92, metal: 0xd2d8de, skin: 0xd0a07a, eye: 0x1f6f7a, sash: 0x2a9a92, hood: 0xe4dccb,
      statBars: [2, 3, 5, 5],
    },
    doran: {
      key: 'doran', name: '도란', title: '침묵의 파수꾼', en: 'DORAN', style: 'great',
      weapon: '톱날 대검 「묵언」', skill: '회전 베기', skillKey: 'spin',
      trait: '체력이 높고 받는 피해가 적다', traitShort: '높은 체력·피해 감소',
      intro: '한때 유적을 지키던 문지기의 후예. 말을 잃은 대신 어깨에 얹은 톱날 대검으로, 다가오는 모든 것을 밀어낸다.',
      hp: 142, atk: 19, speed: 5.6, energyRegen: 7.5, dodgeCost: 24, range: 3.0, arc: 2.35, combo: [1.1, 1.1, 1.85], crit: 0.1, dmgTake: 0.8,
      cloak: 0x2c2824, cloth: 0x3a3632, trim: 0xd0a048, metal: 0x6f6658, skin: 0x9a6e4c, eye: 0xd0a048, sash: 0xd0a048, hood: 0x2c2824,
      statBars: [5, 5, 2, 3],
    },
  };
  const ORDER = ['karin', 'tarek', 'sera', 'doran'];

  function mat(opt) { return new T.MeshLambertMaterial(Object.assign({ color: 0xffffff }, opt)); }
  function mk(geo, m, x, y, z) { const o = new T.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0); return o; }
  function sharp(root) { root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } }); }
  function soft(root) { root.traverse((o) => { if (o.isMesh) o.castShadow = false; }); }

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

  /* ───────── 주인공 리그 ───────── */
  function buildHero(kind) {
    const def = HEROES[kind] || HEROES.karin, tex = global.KW.tex;
    const g = new T.Group();
    const mats = {
      cloth: mat({ map: tex.cloth, color: def.cloth }),
      cloak: mat({ map: tex.cloth, color: def.cloak, side: T.DoubleSide }),
      trim: mat({ map: tex.cloth, color: def.trim, side: T.DoubleSide }),
      sash: mat({ map: tex.cloth, color: def.sash }),
      metal: mat({ map: (kind === 'sera' || kind === 'doran') ? tex.steel : tex.brass, color: def.metal }),
      brass: mat({ map: tex.brass, color: 0xd6a652 }),
      leather: mat({ map: tex.wood, color: 0x5f4228 }),
      dark: mat({ color: 0x231810 }),
      skin: mat({ color: def.skin }),
      eye: new T.MeshBasicMaterial({ color: def.eye }),
      blade: new T.MeshPhongMaterial({ color: 0x9fb0c0, specular: 0x7f8f9f, shininess: 46 }),
      glow: new T.MeshBasicMaterial({ color: 0x7ff0e2 }),
    };
    const isHeavy = kind === 'doran', isLancer = kind === 'tarek', isSera = kind === 'sera';
    const bulk = isHeavy ? 1.16 : (isLancer ? 1.06 : (isSera ? 0.94 : 1.0));

    // ── 골반 ──
    const hips = new T.Group(); hips.position.set(0, 0.92, 0); g.add(hips);
    hips.add(mk(new T.CylinderGeometry(0.175 * bulk, 0.165 * bulk, 0.22, 12), mats.cloth, 0, 0.03, 0));
    // 허리띠 + 버클 + 주머니
    const belt = mk(new T.TorusGeometry(0.182 * bulk, 0.036, 6, 16), mats.leather, 0, 0.12, 0); belt.rotation.x = Math.PI / 2; belt.scale.y = 1.0; hips.add(belt);
    hips.add(mk(new T.BoxGeometry(0.1, 0.09, 0.05), mats.brass, 0, 0.12, 0.185 * bulk));
    const pouch = mk(new T.BoxGeometry(0.11, 0.13, 0.08), mats.leather, -0.2 * bulk, 0.03, 0.05); pouch.rotation.z = 0.1; hips.add(pouch);
    const pouch2 = mk(new T.BoxGeometry(0.09, 0.11, 0.07), mats.leather, 0.19 * bulk, 0.02, -0.06); hips.add(pouch2);
    // 앞/옆 천 자락 (허리띠 아래로 늘어진 튜닉)
    const skirtF = mk(new T.PlaneGeometry(0.26, 0.46, 3, 4), mats.trim, 0.02, -0.13, 0.17 * bulk); skirtF.rotation.x = 0.06; hips.add(skirtF);
    const skirtB = mk(new T.PlaneGeometry(0.3, 0.5, 3, 4), mats.cloth, 0, -0.15, -0.17 * bulk); skirtB.rotation.x = -0.08; hips.add(skirtB);
    const skirtL = mk(new T.PlaneGeometry(0.2, 0.42, 2, 3), mats.cloth, -0.19 * bulk, -0.1, 0); skirtL.rotation.y = Math.PI / 2; skirtL.rotation.z = -0.12; hips.add(skirtL);
    const skirtR = mk(new T.PlaneGeometry(0.2, 0.42, 2, 3), mats.cloth, 0.19 * bulk, -0.1, 0); skirtR.rotation.y = -Math.PI / 2; skirtR.rotation.z = 0.12; hips.add(skirtR);
    // 허리 사시(띠) 끝자락
    const sashTail = mk(new T.PlaneGeometry(0.1, 0.5, 2, 4), mats.sash, 0.205 * bulk, -0.18, 0.12); sashTail.rotation.z = -0.1; hips.add(sashTail);

    // ── 다리 ──
    function leg(side) {
      const lg = new T.Group(); lg.position.set(side * 0.105 * bulk, -0.02, 0); hips.add(lg);
      lg.add(mk(new T.CylinderGeometry(0.098 * bulk, 0.08 * bulk, 0.46, 10), mats.cloth, 0, -0.22, 0));
      // 허벅지 가죽 끈
      const strap = mk(new T.TorusGeometry(0.093 * bulk, 0.018, 5, 10), mats.leather, 0, -0.3, 0); strap.rotation.x = Math.PI / 2; lg.add(strap);
      const kn = new T.Group(); kn.position.set(0, -0.44, 0); lg.add(kn);
      // 무릎 가리개
      kn.add(mk(new T.SphereGeometry(0.072 * bulk, 8, 6), mats.metal, 0, 0.0, 0.05));
      kn.add(mk(new T.CylinderGeometry(0.074 * bulk, 0.06 * bulk, 0.4, 10), mats.cloth, 0, -0.2, 0));
      // 정강이 버팀대
      kn.add(mk(new T.BoxGeometry(0.085 * bulk, 0.3, 0.045), mats.leather, 0, -0.2, 0.066));
      const ft = new T.Group(); ft.position.set(0, -0.4, 0); kn.add(ft);
      // 부츠 (발목 + 발)
      ft.add(mk(new T.CylinderGeometry(0.08 * bulk, 0.086 * bulk, 0.17, 10), mats.leather, 0, 0.0, 0));
      const cuff = mk(new T.TorusGeometry(0.082 * bulk, 0.022, 5, 10), mats.brass, 0, 0.075, 0); cuff.rotation.x = Math.PI / 2; ft.add(cuff);
      const toe = mk(new T.BoxGeometry(0.135 * bulk, 0.1, 0.3), mats.leather, 0, -0.085, 0.058); ft.add(toe);
      const toeCap = mk(new T.SphereGeometry(0.07, 8, 6), mats.brass, 0, -0.085, 0.18); toeCap.scale.set(1.0, 0.72, 0.9); ft.add(toeCap);
      return { lg, kn, ft };
    }
    const L = leg(-1), Rr = leg(1);

    // ── 몸통 ──
    const torso = new T.Group(); torso.position.set(0, 0.1, 0); hips.add(torso);
    torso.add(mk(new T.CylinderGeometry(0.205 * bulk, 0.175 * bulk, 0.34, 12), mats.cloth, 0, 0.12, 0));
    // 가슴 흉갑/조끼
    const chest = new T.Group(); chest.position.set(0, 0.2, 0); torso.add(chest);
    chest.add(mk(new T.CylinderGeometry(0.235 * bulk, 0.19 * bulk, 0.34, 12), isSera ? mats.cloth : mats.metal, 0, 0.15, 0));
    if (!isSera) {
      chest.add(mk(new T.BoxGeometry(0.2 * bulk, 0.22, 0.05), mats.brass, 0, 0.17, 0.2 * bulk));
      chest.add(mk(new T.TorusGeometry(0.2 * bulk, 0.022, 5, 14), mats.brass, 0, 0.045, 0.0).rotateX ? chest.children[chest.children.length - 1] : new T.Group());
    } else {
      // 세라: 가슴 십자 끈 + 태양석 장식
      const s1 = mk(new T.PlaneGeometry(0.07, 0.42, 1, 2), mats.trim, 0, 0.14, 0.225 * bulk); chest.add(s1);
      const s2 = mk(new T.PlaneGeometry(0.3, 0.06), mats.trim, 0, 0.2, 0.228 * bulk); chest.add(s2);
      const gem = mk(new T.OctahedronGeometry(0.06, 0), mats.glow, 0, 0.2, 0.245 * bulk); chest.add(gem);
    }
    // 어깨 망토 걸이 (쇄골 장식)
    chest.add(mk(new T.TorusGeometry(0.16 * bulk, 0.035, 6, 14), mats.trim, 0, 0.33, 0.02).rotateX ? chest.children[chest.children.length - 1] : new T.Group());
    // 목
    chest.add(mk(new T.CylinderGeometry(0.068 * bulk, 0.078 * bulk, 0.12, 10), mats.skin, 0, 0.38, 0));

    // ── 어깨 견갑 ──
    const padSize = isHeavy ? 1.35 : (isLancer ? 1.2 : (isSera ? 0.8 : 0.95));
    for (const sd of [-1, 1]) {
      const pad = mk(new T.SphereGeometry(0.13 * bulk * padSize, 10, 8), isHeavy || isLancer ? mats.metal : mats.leather, sd * 0.275 * bulk, 0.3, 0);
      pad.scale.set(1.15, 0.72, 1.15); chest.add(pad);
      const rim = mk(new T.TorusGeometry(0.132 * bulk * padSize, 0.026, 5, 12), mats.brass, sd * 0.275 * bulk, 0.255, 0); rim.rotation.x = Math.PI / 2 + 0.25 * sd; chest.add(rim);
    }
    if (isHeavy) { // 도란: 이중 견판 + 목덜미
      for (const sd of [-1, 1]) { const p2 = mk(new T.SphereGeometry(0.11, 8, 6), mats.brass, sd * 0.3, 0.2, 0); p2.scale.set(1.0, 0.6, 1.1); chest.add(p2); }
      const collar = mk(new T.CylinderGeometry(0.2, 0.25, 0.2, 12, 1, true), mats.metal, 0, 0.38, -0.02); collar.material.side = T.DoubleSide; chest.add(collar);
    }

    // ── 팔 ──
    function arm(side) {
      const sh = new T.Group(); sh.position.set(side * 0.275 * bulk, 0.285, 0); chest.add(sh);
      sh.add(mk(new T.SphereGeometry(0.078 * bulk, 8, 6), mats.cloth, 0, 0, 0));
      sh.add(mk(new T.CylinderGeometry(0.068 * bulk, 0.06 * bulk, 0.3, 10), mats.cloth, 0, -0.15, 0));
      // 위팔 감개
      const band = mk(new T.TorusGeometry(0.066 * bulk, 0.02, 5, 10), mats.trim, 0, -0.1, 0); band.rotation.x = Math.PI / 2; sh.add(band);
      const el = new T.Group(); el.position.set(0, -0.3, 0); sh.add(el);
      el.add(mk(new T.SphereGeometry(0.062 * bulk, 8, 6), mats.leather, 0, 0, 0));
      el.add(mk(new T.CylinderGeometry(0.06 * bulk, 0.05 * bulk, 0.27, 10), mats.leather, 0, -0.135, 0));
      // 팔목 토시 (금속 + 황동)
      el.add(mk(new T.CylinderGeometry(0.064 * bulk, 0.058 * bulk, 0.13, 10), mats.metal, 0, -0.225, 0));
      const cuff = mk(new T.TorusGeometry(0.062 * bulk, 0.02, 5, 10), mats.brass, 0, -0.17, 0); cuff.rotation.x = Math.PI / 2; el.add(cuff);
      const hand = new T.Group(); hand.position.set(0, -0.285, 0); el.add(hand);
      hand.add(mk(new T.SphereGeometry(0.062 * bulk, 8, 6), mats.skin, 0, -0.01, 0));
      hand.add(mk(new T.BoxGeometry(0.085, 0.09, 0.09), mats.leather, 0, -0.015, 0.01));
      return { sh, el, hand };
    }
    const AL = arm(-1), AR = arm(1);
    AL.sh.rotation.z = -0.1; AR.sh.rotation.z = 0.1;

    // ── 머리 ──
    const head = new T.Group(); head.position.set(0, 0.46, 0); chest.add(head);
    const hd = mk(new T.SphereGeometry(0.155, 14, 12), mats.skin, 0, 0.02, 0.008); hd.scale.set(0.95, 1.06, 0.98); head.add(hd);
    //下颌/턱 가림 스카프
    const scarf = mk(new T.CylinderGeometry(0.152, 0.17, 0.125, 14, 1, true), mats.trim, 0, -0.055, 0.006); scarf.material.side = T.DoubleSide; head.add(scarf);
    const scarfKnot = mk(new T.SphereGeometry(0.06, 8, 6), mats.trim, -0.1, -0.09, -0.1); head.add(scarfKnot);
    // 두건 (머리 윗부분 + 뒤로 흐르는 자락)
    const hood = mk(new T.SphereGeometry(0.168, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), mats.cloak, 0, 0.025, -0.014); head.add(hood);
    const hoodBack = mk(new T.SphereGeometry(0.176, 12, 10, 0, Math.PI * 2, Math.PI * 0.3, Math.PI * 0.36), mats.cloak, 0, 0.02, -0.03); head.add(hoodBack);
    const hoodBrim = mk(new T.TorusGeometry(0.154, 0.024, 6, 16), mats.trim, 0, 0.066, 0.004); hoodBrim.rotation.x = Math.PI / 2 - 0.24; head.add(hoodBrim);
    if (isLancer) { // 타렉: 투구 볏
      const crest = mk(new T.BoxGeometry(0.035, 0.2, 0.3), mats.brass, 0, 0.2, -0.03); head.add(crest);
      const crest2 = mk(new T.ConeGeometry(0.06, 0.24, 4), mats.trim, 0, 0.2, -0.2); crest2.rotation.x = -1.2; head.add(crest2);
    }
    if (isSera) { // 세라: 이마 머리띠 + 태양석
      const band = mk(new T.TorusGeometry(0.16, 0.026, 5, 16), mats.trim, 0, 0.085, 0); band.rotation.x = Math.PI / 2 - 0.1; head.add(band);
      head.add(mk(new T.OctahedronGeometry(0.045, 0), mats.glow, 0, 0.115, 0.155));
    }
    if (isHeavy) { // 도란: 투구 면갑
      const mask = mk(new T.BoxGeometry(0.22, 0.15, 0.1), mats.metal, 0, 0.03, 0.105); head.add(mask);
      const slit = mk(new T.BoxGeometry(0.17, 0.026, 0.02), mats.eye, 0, 0.045, 0.16); head.add(slit);
    }
    // 눈 (얼굴이 보이는 캐릭터)
    if (!isHeavy) {
      for (const sd of [-1, 1]) {
        const eye = mk(new T.SphereGeometry(0.021, 6, 5), mats.eye, sd * 0.052, 0.032, 0.143); eye.scale.set(1.25, 0.8, 0.5); head.add(eye);
        const brow = mk(new T.BoxGeometry(0.06, 0.014, 0.02), mats.dark, sd * 0.052, 0.067, 0.142); brow.rotation.z = -sd * 0.16; head.add(brow);
      }
    }
    // 스카프 자락 (바람에 날림)
    const scarfTail = new T.Mesh(new T.PlaneGeometry(0.14, 0.55, 3, 6), mats.trim); scarfTail.material.side = T.DoubleSide;
    const scarfBase = scarfTail.geometry.attributes.position.array.slice();
    scarfTail.position.set(-0.1, -0.07, -0.14); head.add(scarfTail);

    // ── 망토 ──
    const cloakG = new T.Group(); cloakG.position.set(0, 0.285, -0.165); chest.add(cloakG);
    // 어깨를 덮는 짧은 망토깃
    const mantle = mk(new T.CylinderGeometry(0.135 * bulk, 0.33 * bulk, 0.16, 12, 1, true), mats.cloak, 0, 0.3, -0.035); mantle.scale.z = 0.82; chest.add(mantle);
    const mantleTrim = mk(new T.TorusGeometry(0.325 * bulk, 0.02, 5, 16), mats.trim, 0, 0.222, -0.035); mantleTrim.rotation.x = Math.PI / 2; mantleTrim.scale.y = 0.82; chest.add(mantleTrim);
    const cloakGeo = new T.PlaneGeometry(0.66, 0.95, 10, 12); cloakGeo.translate(0, -0.475, 0);
    { const cp = cloakGeo.attributes.position; for (let i = 0; i < cp.count; i++) { const bx = cp.getX(i), by = cp.getY(i), t = -by / 0.95; cp.setX(i, bx * (0.72 + 0.52 * t)); cp.setZ(i, -Math.pow(Math.abs(bx) / 0.33, 2) * 0.17); } cloakGeo.computeVertexNormals(); }
    const cloakMesh = new T.Mesh(cloakGeo, mats.cloak); cloakG.add(cloakMesh);
    const cloakBase = cloakGeo.attributes.position.array.slice();
    // 망토 여밈 고리 (양어깨)
    for (const sd of [-1, 1]) { const cl = mk(new T.TorusGeometry(0.05, 0.018, 5, 10), mats.brass, sd * 0.2 * bulk, 0.31, 0.15); cl.rotation.y = sd * 0.7; chest.add(cl); }
    const capeTrim = mk(new T.BoxGeometry(0.66, 0.05, 0.02), mats.trim, 0, 0.31, -0.19); chest.add(capeTrim);

    // ── 무기 ──
    let weaponR = null, weaponL = null, core = null, coreHalo = null, coreRing = null;
    if (def.style === 'saber') { weaponR = scimitarBlade(0.98, 0.2, 0.03, mats.blade, mats.brass, mats.leather); AR.hand.add(weaponR); weaponR.rotation.x = -0.25; }
    else if (def.style === 'spear') { weaponR = spear(mats.blade, mats.brass, mats.leather, mats.trim); AR.hand.add(weaponR); weaponR.rotation.x = -0.2; weaponR.position.y = -0.32; }
    else if (def.style === 'dual') {
      weaponR = scimitarBlade(0.56, 0.14, 0.026, mats.blade, mats.brass, mats.leather); AR.hand.add(weaponR); weaponR.rotation.x = -0.25;
      weaponL = scimitarBlade(0.56, 0.14, 0.026, mats.blade, mats.brass, mats.leather); AL.hand.add(weaponL); weaponL.rotation.x = -0.25; weaponL.scale.x = -1;
      // 등 뒤 태양석 코어
      core = new T.Group(); core.position.set(0, 0.24, -0.26); chest.add(core);
      core.add(mk(new T.OctahedronGeometry(0.15, 0), mats.glow, 0, 0, 0));
      coreRing = mk(new T.TorusGeometry(0.24, 0.022, 5, 16), mats.brass, 0, 0, 0); core.add(coreRing);
      const r2 = mk(new T.TorusGeometry(0.2, 0.016, 5, 16), mats.brass, 0, 0, 0); r2.rotation.x = Math.PI / 2; core.add(r2);
      coreHalo = new T.Sprite(new T.SpriteMaterial({ map: tex.glow, color: 0x6fe8dc, transparent: true, opacity: 0.75, blending: T.AdditiveBlending, depthWrite: false }));
      coreHalo.scale.set(1.4, 1.4, 1); core.add(coreHalo);
    }
    else if (def.style === 'great') { weaponR = sawGreatsword(mats.blade, mats.brass, mats.leather, mats.dark); AR.hand.add(weaponR); weaponR.rotation.x = -1.0; weaponR.position.y = -0.12; weaponR.scale.set(0.98, 0.98, 0.98); }

    // 발밑 그림자 (그래픽 품질 낮음에서도 접지감)
    const blob = mk(new T.CircleGeometry(0.62, 16), new T.MeshBasicMaterial({ color: 0x1a0e05, transparent: true, opacity: 0.34, depthWrite: false }), 0, 0.03, 0);
    blob.rotation.x = -Math.PI / 2; blob.castShadow = false; g.add(blob);
    sharp(g); blob.castShadow = false; if (coreHalo) coreHalo.castShadow = false;

    const rig = { hips, torso, chest, head, legL: L.lg, kneeL: L.kn, footL: L.ft, legR: Rr.lg, kneeR: Rr.kn, footR: Rr.ft, armL: AL.sh, elbowL: AL.el, handL: AL.hand, armR: AR.sh, elbowR: AR.el, handR: AR.hand, cloakG, cloakMesh, cloakGeo, cloakBase, scarfTail, scarfBase, weaponR, weaponL, core, coreRing, coreHalo, blob, skirtF, skirtB, sashTail };
    // 기준 자세 저장
    const base = { armLz: -0.1, armRz: 0.1, cloakRot: 0, hipsY: 0.92 };

    function setCloakColor(hex) { mats.cloak.color.setHex(hex); mats.trim.color.setHex(hex); }

    /* st: { move(0..1), phase, attack:{k,combo,style}|null, skill:{k,type}|null, dodge(k|null), hurt(0..1), cast(0..1), dead(bool), air(0) } */
    function animate(dt, t, st) {
      st = st || {};
      const k = st;
      const br = Math.sin(t * 1.9);
      const move = clamp(k.move || 0, 0, 1), ph = k.phase || 0;
      // ── 기저(호흡·이동) ──
      let hx = 0, hz = 0, hy = base.hipsY + Math.abs(Math.sin(ph)) * 0.045 * move - 0.035 * move + br * 0.004;
      let torsoX = 0.06 * move, torsoY = -Math.sin(ph) * 0.16 * move, torsoZ = 0;
      let armLx = -Math.sin(ph) * 0.6 * move + 0.02, armRx = Math.sin(ph) * 0.5 * move + 0.02;
      let armLz = base.armLz - 0.08 * move, armRz = base.armRz + 0.08 * move;
      let elL = -0.18 - 0.35 * move - Math.max(0, -Math.sin(ph)) * 0.2 * move, elR = -0.2 - 0.3 * move;
      let armLx2 = 0, armRx2 = 0, armLz2 = 0, armRz2 = 0;
      let legLx = Math.sin(ph) * 0.74 * move, legRx = -Math.sin(ph) * 0.74 * move;
      let kneeL = Math.max(0, -Math.cos(ph)) * 1.05 * move, kneeR = Math.max(0, Math.cos(ph)) * 1.05 * move;
      let headX = 0.03 * Math.sin(t * 0.9), headY = -torsoY * 0.6;
      let cloakLift = 0.14 + 0.34 * move;
      const w0 = def.style === 'spear' ? -1.35 : (def.style === 'great' ? -1.0 : (def.style === 'dual' ? -0.35 : -0.66));
      let weaponRotX = w0;
      let weaponRotZ = 0;
      const idLean = def.style === 'spear' ? -0.1 : 0;

      // ── 피격 경직 ──
      if (k.hurt > 0) { torsoX -= 0.28 * k.hurt; headX -= 0.2 * k.hurt; armLz -= 0.5 * k.hurt; armRz += 0.5 * k.hurt; }

      // ── 회피 대시 ──
      if (k.dodge != null && k.dodge >= 0) {
        const d = Math.sin(Math.min(1, k.dodge) * Math.PI);
        torsoX += 0.62 * d; hz = 0; hy -= 0.12 * d; headX += 0.25 * d;
        armLx += 1.0 * d; armRx += 1.0 * d; armLz -= 0.35 * d; armRz += 0.35 * d;
        legLx = -0.85 * d + legLx * (1 - d); legRx = 0.7 * d + legRx * (1 - d); kneeL += 0.9 * d; kneeR += 0.5 * d;
        cloakLift += 0.55 * d;
      }

      // ── 공격 (무기별 3연격) ──
      if (k.attack) {
        const kk = clamp(k.attack.k, 0, 1), cb = k.attack.combo % 3;
        const wind = 0.3, strike = 0.56;
        // 0..wind: 준비, wind..strike: 베기, strike..1: 되돌아옴
        const up = ease(clamp(kk / wind, 0, 1)), down = ease(clamp((kk - wind) / (strike - wind), 0, 1)), rec = ease(clamp((kk - strike) / (1 - strike), 0, 1));
        const blendIn = up * (1 - rec), blendOut = down * (1 - rec);
        if (def.style === 'saber') {
          if (cb === 0) { // 우→좌 가로 베기
            torsoY += 0.62 * blendIn - 0.78 * blendOut;
            armRx += -2.35 * blendIn - 0.85 * blendOut; armRz += 0.45 * blendIn - 1.5 * blendOut; elR += -0.45 * blendIn - 0.1 * blendOut;
            armLz += -0.35 * blendOut; armLx += -0.3 * blendOut;
            weaponRotX = lerp(weaponRotX, w0 + 0.15 - 0.8 * blendOut, Math.max(blendIn, blendOut));
          } else if (cb === 1) { // 좌→우 역베기
            torsoY += -0.7 * blendIn + 0.82 * blendOut;
            armRx += -2.1 * blendIn - 0.9 * blendOut; armRz += -0.75 * blendIn + 0.75 * blendOut; elR += -0.6 * blendIn - 0.05 * blendOut;
            armLz += 0.3 * blendIn; armLz += -0.2 * blendOut;
            weaponRotX = lerp(weaponRotX, w0 + 0.2 - 0.9 * blendOut, Math.max(blendIn, blendOut));
          } else { // 내려찍기
            torsoX += -0.26 * blendIn + 0.42 * blendOut;
            armRx += -2.9 * blendIn - 0.35 * blendOut; armRz += 0.3 * blendIn - 0.15 * blendOut; elR += -0.3 * blendIn + 0.25 * blendOut;
            armLx += -2.6 * blendIn - 0.4 * blendOut; armLz += 0.5 * blendIn; elL += -0.6 * blendIn;
            weaponRotX = lerp(weaponRotX, w0 + 0.55 - 0.6 * blendOut, Math.max(blendIn, blendOut));
          }
          hy -= 0.05 * blendOut;
        } else if (def.style === 'spear') {
          if (cb === 2) { // 강한 올려찌르기
            torsoX += -0.24 * blendIn + 0.34 * blendOut; torsoY += 0.5 * blendIn - 0.46 * blendOut;
            armRx += -1.15 * blendIn - 1.3 * blendOut; armRz += 0.25 * blendOut; elR += -0.75 * blendIn + 0.7 * blendOut;
            armLx += -1.5 * blendIn - 1.35 * blendOut; armLz += 0.55 * blendIn; elL += -0.7;
            weaponRotX = lerp(w0, -1.62, Math.max(blendIn, blendOut));
          } else { // 찌르기
            torsoX += -0.2 * blendIn + 0.3 * blendOut; torsoY += (cb === 0 ? 1 : -1) * 0.42 * blendIn + (cb === 0 ? -0.5 : 0.5) * blendOut;
            armRx += -0.62 * blendIn - 1.42 * blendOut; elR += -0.95 * blendIn + 0.86 * blendOut; armRz += 0.15 * blendOut;
            armLx += -1.35 * blendIn - 1.3 * blendOut; armLz += 0.5 * blendIn; elL += -0.6;
            weaponRotX = lerp(w0, -1.68, Math.max(blendIn, blendOut));
            hy -= 0.07 * blendOut;
          }
        } else if (def.style === 'dual') {
          if (cb === 0) {
            torsoY += 0.5 * blendIn - 0.62 * blendOut;
            armRx += -2.2 * blendIn - 0.85 * blendOut; armRz += 0.4 * blendIn - 1.3 * blendOut; elR += -0.5 * blendIn;
            armLx += 0.45 * blendIn - 0.35 * blendOut;
          } else if (cb === 1) {
            torsoY += -0.5 * blendIn + 0.62 * blendOut;
            armLx += -2.2 * blendIn - 0.85 * blendOut; armLz += -0.4 * blendIn + 1.3 * blendOut; elL += -0.5 * blendIn;
            armRx += 0.45 * blendIn - 0.35 * blendOut;
          } else {
            torsoX += -0.2 * blendIn + 0.34 * blendOut; torsoY += 0.2 * blendIn - 0.25 * blendOut;
            armRx += -2.7 * blendIn - 0.4 * blendOut; armLx += -2.7 * blendIn - 0.4 * blendOut; armRz += 0.35 * blendIn - 0.5 * blendIn * blendOut; armLz += -0.35 * blendIn + 0.5 * blendIn * blendOut; elR += -0.4 * blendIn; elL += -0.4 * blendIn;
            hy -= 0.08 * blendOut;
          }
        } else { // great
          if (cb === 2) { // 위에서 내려 베기
            torsoX += -0.32 * blendIn + 0.5 * blendOut; torsoY += 0.25 * blendIn - 0.3 * blendOut;
            armRx += -2.85 * blendIn - 0.45 * blendOut; armLx += -2.6 * blendIn - 0.5 * blendOut; armRz += 0.28 * blendIn; armLz += -0.28 * blendIn; elR += -0.3 * blendIn + 0.2 * blendOut; elL += -0.4 * blendIn;
            weaponRotX = lerp(w0, w0 + 0.5 - 0.55 * blendOut, Math.max(blendIn, blendOut));
          } else { // 묵직한 가로 쓸기
            const dirS = cb === 0 ? 1 : -1;
            torsoY += dirS * 0.78 * blendIn - dirS * 0.92 * blendOut;
            armRx += -1.85 * blendIn - 1.0 * blendOut; armRz += dirS * 0.2 * blendIn - dirS * 0.55 * blendOut; elR += -0.35 * blendIn + 0.2 * blendOut;
            armLx += -1.25 * blendIn - 0.9 * blendOut; armLz += 0.4 * blendIn;
            weaponRotX = lerp(w0 - 0.4, w0 - 0.52, Math.max(blendIn, blendOut));
            weaponRotZ = dirS * 0.2 * blendIn;
          }
          hy -= 0.06 * blendOut;
        }
      }

      // ── 스킬 ──
      if (k.skill && k.skill.k >= 0) {
        const kk = clamp(k.skill.k, 0, 1), type = k.skill.type;
        const up = ease(clamp(kk / 0.32, 0, 1)), dn = ease(clamp((kk - 0.32) / 0.3, 0, 1)), rc = ease(clamp((kk - 0.62) / 0.38, 0, 1));
        const bi = up * (1 - rc), bo = dn * (1 - rc);
        if (type === 'wind') {
          torsoY += 0.85 * bi - 1.05 * bo; armRx += -2.45 * bi - 0.85 * bo; armRz += 0.5 * bi - 1.65 * bo; elR += -0.3 * bi;
          armLx += -0.6 * bo; armLz += -0.5 * bo; hy -= 0.06 * bo; headY += 0.3 * bi - 0.45 * bo;
          weaponRotX = lerp(w0, w0 + 0.15 - 0.85 * bo, Math.max(bi, bo));
        } else if (type === 'pierce') {
          torsoX += -0.26 * bi + 0.42 * bo; armRx += -0.7 * bi - 1.45 * bo; elR += -1.0 * bi + 0.95 * bo; armLx += -1.5 * bi - 1.35 * bo; elL += -0.6;
          weaponRotX = lerp(w0, -1.68, Math.max(bi, bo)); hz = 0.25 * bo;
        } else if (type === 'bolt') {
          torsoY += -0.35 * bi + 0.4 * bo; armLx += -1.45 * bi - 1.5 * bo; elL += -0.25 * bo; armLz += 0.35 * bi;
          armRx += 0.5 * bi - 0.3 * bo; headX += -0.1 * bi;
        } else { // spin
          const spin = ease(clamp((kk - 0.18) / 0.55, 0, 1));
          torsoY += -Math.PI * 2 * spin * 1.0;
          armRx += -1.5 * (bi + bo); armLx += -1.25 * (bi + bo); armRz += -0.35 * (bi + bo); armLz += 0.3 * (bi + bo); elR += -0.06; elL += -0.08;
          weaponRotX = lerp(w0, w0 - 0.45, Math.max(bi, bo)); hy -= 0.09 * (bi + bo);
        }
        cloakLift += 0.4 * bo;
      }

      // ── 쓰러짐 ──
      if (k.dead) { torsoX = 0.9; }

      // ── 적용 ──
      hips.position.y = hy; hips.position.z = hz;
      torso.rotation.set(torsoX, torsoY, torsoZ);
      chest.position.y = 0.2 + br * 0.006; chest.scale.y = 1 + br * 0.012;
      head.rotation.set(headX + Math.sin(t * 1.3) * 0.02, headY, 0);
      rig.legL.rotation.x = legLx; rig.legR.rotation.x = legRx; rig.kneeL.rotation.x = kneeL; rig.kneeR.rotation.x = kneeR; rig.footL.rotation.x = -kneeL * 0.4 - legLx * 0.25; rig.footR.rotation.x = -kneeR * 0.4 - legRx * 0.25;
      rig.armL.rotation.set(armLx + armLx2, 0, armLz + armLz2); rig.armR.rotation.set(armRx + armRx2, 0, armRz + armRz2);
      rig.elbowL.rotation.x = elL; rig.elbowR.rotation.x = elR;
      if (weaponR) { weaponR.rotation.x = weaponRotX; weaponR.rotation.z = weaponRotZ; }
      if (weaponL) { weaponL.rotation.x = weaponRotX; }
      if (core) { core.rotation.y = t * 1.4; core.position.y = 0.24 + Math.sin(t * 2.2) * 0.03; if (coreRing) coreRing.rotation.z = t * 1.1; if (coreHalo) coreHalo.material.opacity = 0.55 + Math.sin(t * 3.2) * 0.18; }

      // 망토 물결 (정점 셰이더 대신 CPU)
      cloakG.rotation.x = cloakLift;
      const cp = cloakGeo.attributes.position, cb = rig.cloakBase;
      const wind = 0.55 + 0.5 * move + (k.dodge != null && k.dodge >= 0 ? 0.9 * Math.sin(Math.min(1, k.dodge) * Math.PI) : 0);
      for (let i = 0; i < cp.count; i++) {
        const bx = cb[i * 3], by = cb[i * 3 + 1], bz = cb[i * 3 + 2], kk = -by / 0.95;
        const w1 = Math.sin(t * 3.1 + kk * 4.6 + bx * 4.2 + ph * 0.5), w2 = Math.sin(t * 1.6 + bx * 3.0 + 0.8);
        cp.setX(i, bx * (1 + kk * kk * 0.16));
        cp.setZ(i, bz - 0.03 - kk * kk * 0.3 * (0.5 + 0.6 * wind) + (w1 * 0.06 + w2 * 0.04) * kk * (0.6 + wind * 0.7));
      }
      cp.needsUpdate = true;
      // 스카프 자락
      const sp = scarfTail.geometry.attributes.position, sb = rig.scarfBase;
      for (let i = 0; i < sp.count; i++) {
        const bx = sb[i * 3], by = sb[i * 3 + 1], kk = (0.275 - by) / 0.55;
        sp.setZ(i, -kk * 0.3 * (0.5 + 0.5 * wind) + Math.sin(t * 4.2 + kk * 5 + bx * 3) * 0.06 * kk);
        sp.setX(i, bx + Math.sin(t * 2.6 + kk * 3) * 0.03 * kk);
      }
      sp.needsUpdate = true;
      // 피격 섬광
      const fl = clamp(k.hurt || 0, 0, 1);
      mats.cloth.emissive.setRGB(0.55 * fl, 0.12 * fl, 0.02 * fl);
      mats.metal.emissive.setRGB(0.55 * fl, 0.12 * fl, 0.02 * fl);
      mats.skin.emissive.setRGB(0.5 * fl, 0.1 * fl, 0.02 * fl);
      mats.cloak.emissive.setRGB(0.5 * fl, 0.1 * fl, 0.02 * fl);
    }
    animate(0, 0, { move: 0, phase: 0 });
    return { kind, def, g, rig, mats, animate, setCloakColor, height: 1.86 };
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
    function animate(dt, t, st) {
      st = st || {};
      const hover = st.hover == null ? 1.5 : st.hover;
      body.position.y = hover + Math.sin(t * 2.1) * 0.14;
      body.rotation.y += dt * (0.6 + (st.wind || 0) * 3.2);
      ring1.rotation.x = Math.sin(t * 1.7) * 0.5; ring1.rotation.y = t * 0.8;
      ring2.rotation.z = t * 1.4;
      const wind = st.wind || 0, flash = st.flash || 0;
      coreMat.color.setHSL(0.06 + wind * 0.02, 1, 0.5 + wind * 0.16 + flash * 0.4);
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
      mStone.emissive.setRGB(0.5 * flash, 0.12 * flash, 0.02 * flash);
      mDark.emissive.setRGB(0.5 * flash, 0.12 * flash, 0.02 * flash);
      mBronze.emissive.setRGB(0.4 * flash, 0.1 * flash, 0.02 * flash);
    }
    animate(0, 0, {});
    return { kind: 'soldier', g, hips, torso, head, armR, armL, animate, height: 2.0, hitY: 1.2 };
  }

  global.KC = { HEROES, ORDER, buildHero, buildDrone, buildSoldier };
})(window);
