/* 《태양 항해》 월드 — 절차적 텍스처 · 지형 · 하늘 · 기체 · 유적 · 오브젝트 빌더 (Three.js r128) */
(function (global) {
  'use strict';
  const T = global.THREE;

  /* ───────── 사구 높이 ───────── */
  const DUNE = {
    h(x, z) {
      return Math.sin(x * 0.024 + z * 0.015) * 3.0 + Math.sin(z * 0.036 - x * 0.018 + 1.7) * 2.35 +
        Math.sin(x * 0.07 + z * 0.05 + 0.4) * 0.95 + Math.sin(z * 0.0075) * 2.3;
    },
    slope(x, z) {
      const e = 2.0;
      return { dx: (DUNE.h(x + e, z) - DUNE.h(x - e, z)) / (2 * e), dz: (DUNE.h(x, z + e) - DUNE.h(x, z - e)) / (2 * e) };
    },
  };

  /* ───────── 절차적 캔버스 텍스처 ───────── */
  function cnv(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); draw(g, w, h);
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 4;
    return t;
  }
  function rng(seed) { let s = seed || 1; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

  function texSand(renderer) {
    const t = cnv(512, 512, (g, w, h) => {
      const r = rng(77);
      g.fillStyle = '#e6c88e'; g.fillRect(0, 0, w, h);
      // 큰 사구 물결(사인 곡선 능선) — 가로 방향으로 흐르는 바람결
      for (let y = -20; y < h + 20; y += 7) {
        const amp = 9 + Math.sin(y * 0.045) * 6;
        const ph = y * 0.11;
        g.beginPath();
        for (let x = -8; x <= w + 8; x += 8) {
          const yy = y + Math.sin(x * 0.026 + ph) * amp + Math.sin(x * 0.061 + ph * 1.7) * 2.4;
          if (x === -8) g.moveTo(x, yy); else g.lineTo(x, yy);
        }
        g.lineWidth = 8 + Math.sin(y * 0.3) * 2;
        g.strokeStyle = 'rgba(146,98,42,0.16)'; g.stroke();
        g.lineWidth = 2.4; g.strokeStyle = 'rgba(255,246,222,0.34)';
        g.beginPath();
        for (let x = -8; x <= w + 8; x += 8) {
          const yy = y - 3 + Math.sin(x * 0.026 + ph) * amp + Math.sin(x * 0.061 + ph * 1.7) * 2.4;
          if (x === -8) g.moveTo(x, yy); else g.lineTo(x, yy);
        }
        g.stroke();
      }
      // 모래 알갱이
      const img = g.getImageData(0, 0, w, h), d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        const n = (r() - 0.5) * 22;
        d[i] += n; d[i + 1] += n * 0.9; d[i + 2] += n * 0.7;
      }
      g.putImageData(img, 0, 0);
      // 성긴 자갈 점
      for (let i = 0; i < 260; i++) {
        const x = r() * w, y = r() * h, rr = 0.6 + r() * 1.4;
        g.fillStyle = r() > 0.5 ? 'rgba(110,74,30,0.22)' : 'rgba(255,248,226,0.3)';
        g.beginPath(); g.arc(x, y, rr, 0, 6.3); g.fill();
      }
    });
    return t;
  }

  function texStone(tint, seed, mortar) {
    return cnv(256, 256, (g, w, h) => {
      const r = rng(seed);
      g.fillStyle = tint; g.fillRect(0, 0, w, h);
      // 풍화 사암 층리
      for (let y = 0; y < h; y += 3) {
        const a = 0.05 + r() * 0.12;
        g.fillStyle = r() > 0.5 ? `rgba(70,42,18,${a})` : `rgba(255,236,196,${a})`;
        g.fillRect(0, y + r() * 2, w, 1 + r() * 2.2);
      }
      // 돌 블록 이음매
      if (mortar !== false) {
        const bh = 42;
        for (let by = 0, row = 0; by < h; by += bh, row++) {
          g.fillStyle = 'rgba(52,30,10,0.28)'; g.fillRect(0, by, w, 2);
          const off = (row % 2) * 34;
          for (let bx = off; bx < w + 60; bx += 68) { g.fillRect(bx + r() * 6, by, 2, bh); }
        }
      }
      // 균열과 패인 흠
      for (let i = 0; i < 9; i++) {
        let x = r() * w, y = r() * h;
        g.strokeStyle = 'rgba(44,24,8,0.3)'; g.lineWidth = 1 + r();
        g.beginPath(); g.moveTo(x, y);
        for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 26; y += (r() - 0.3) * 16; g.lineTo(x, y); }
        g.stroke();
      }
      const img = g.getImageData(0, 0, w, h), d = img.data;
      for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * 20; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
      g.putImageData(img, 0, 0);
    });
  }

  function texWood() {
    return cnv(256, 256, (g, w, h) => {
      const r = rng(31);
      g.fillStyle = '#bfa074'; g.fillRect(0, 0, w, h);
      // 세로 판자결
      for (let x = 0; x < w; x += 32) {
        g.fillStyle = 'rgba(50,26,6,0.34)'; g.fillRect(x, 0, 2, h);
        g.fillStyle = `rgba(255,238,205,${0.05 + r() * 0.1})`; g.fillRect(x + 2, 0, 30, h);
        for (let k = 0; k < 7; k++) {
          g.strokeStyle = `rgba(74,42,14,${0.1 + r() * 0.16})`; g.lineWidth = 0.7 + r() * 1.2;
          g.beginPath();
          const x0 = x + 4 + r() * 26;
          g.moveTo(x0, -4);
          for (let y = 0; y <= h + 8; y += 16) g.lineTo(x0 + Math.sin(y * 0.05 + k) * 2.2 + (r() - 0.5) * 1.4, y);
          g.stroke();
        }
      }
      // 나뭇결 옹이
      for (let i = 0; i < 5; i++) {
        g.strokeStyle = 'rgba(60,32,8,0.35)'; g.lineWidth = 1.2;
        g.beginPath(); g.ellipse(r() * w, r() * h, 5, 9, 0, 0, 6.3); g.stroke();
      }
    });
  }

  function texBrass() {
    return cnv(128, 128, (g, w, h) => {
      const r = rng(9);
      g.fillStyle = '#c79a4c'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 220; i++) {
        g.strokeStyle = r() > 0.5 ? 'rgba(255,246,214,0.22)' : 'rgba(84,52,14,0.16)';
        g.lineWidth = 0.6 + r();
        const y = r() * h;
        g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + (r() - 0.5) * 4); g.stroke();
      }
      for (let i = 0; i < 26; i++) {
        g.fillStyle = 'rgba(96,74,30,0.16)';
        g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 2.4, 0, 6.3); g.fill();
      }
    });
  }

  function texCloth() {
    return cnv(256, 256, (g, w, h) => {
      g.fillStyle = '#e2cfa4'; g.fillRect(0, 0, w, h);
      // 직조 격자
      for (let i = 0; i < w; i += 4) {
        g.fillStyle = 'rgba(120,86,38,0.10)'; g.fillRect(i, 0, 1.2, h);
        g.fillStyle = 'rgba(255,250,232,0.20)'; g.fillRect(0, i, w, 1.2);
      }
      // 누빈 이음선 3줄
      for (const x of [58, 128, 198]) { g.fillStyle = 'rgba(92,60,22,0.34)'; g.fillRect(x, 0, 2, h); g.fillStyle = 'rgba(255,248,226,0.3)'; g.fillRect(x + 2, 0, 1.5, h); }
      // 태양 문장
      g.save(); g.translate(128, 118);
      g.strokeStyle = 'rgba(140,84,20,0.72)'; g.lineWidth = 4;
      g.beginPath(); g.arc(0, 0, 34, 0, 6.3); g.stroke();
      g.fillStyle = 'rgba(176,104,24,0.72)';
      g.beginPath(); g.arc(0, 0, 20, 0, 6.3); g.fill();
      g.lineWidth = 3;
      for (let i = 0; i < 12; i++) {
        const a = i * Math.PI / 6;
        const r0 = 41, r1 = i % 2 ? 62 : 56;
        g.beginPath(); g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); g.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); g.stroke();
      }
      // 물결 능선
      g.lineWidth = 3.4; g.strokeStyle = 'rgba(140,84,20,0.6)';
      for (let k = 0; k < 2; k++) {
        g.beginPath();
        for (let x = -70; x <= 70; x += 5) { const y = 70 + k * 12 + Math.sin(x * 0.09 + k) * 5; if (x === -70) g.moveTo(x, y); else g.lineTo(x, y); }
        g.stroke();
      }
      g.restore();
      // 천 테두리 띠
      g.strokeStyle = 'rgba(150,92,24,0.65)'; g.lineWidth = 7; g.strokeRect(5, 5, w - 10, h - 10);
      g.strokeStyle = 'rgba(255,246,222,0.4)'; g.lineWidth = 2; g.strokeRect(12, 12, w - 24, h - 24);
    });
  }

  function texGlow() {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,240,200,0.72)');
    gr.addColorStop(0.55, 'rgba(255,200,110,0.24)'); gr.addColorStop(1, 'rgba(255,180,80,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const t = new T.CanvasTexture(c); return t;
  }
  function texDisc() {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return new T.CanvasTexture(c);
  }
  function texRippleRing() {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 7; g.beginPath(); g.arc(64, 64, 52, 0, 6.3); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.4)'; g.lineWidth = 12; g.beginPath(); g.arc(64, 64, 42, 0, 6.3); g.stroke();
    return new T.CanvasTexture(c);
  }
  function texGlyph() {
    return cnv(128, 128, (g, w, h) => {
      const r = rng(53);
      g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#ffd27a'; g.lineWidth = 3.4; g.lineCap = 'square';
      // 사막 유적 각인 문자(가상 상형)
      for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) {
        const x = 12 + col * 28, y = 12 + row * 28;
        g.save(); g.translate(x, y); g.beginPath();
        const k = Math.floor(r() * 4);
        if (k === 0) { g.moveTo(4, 4); g.lineTo(18, 4); g.lineTo(11, 16); g.lineTo(18, 16); }
        else if (k === 1) { g.arc(11, 10, 6, 0, 6.3); g.moveTo(11, 2); g.lineTo(11, 18); }
        else if (k === 2) { g.moveTo(3, 16); g.lineTo(11, 3); g.lineTo(19, 16); g.moveTo(7, 11); g.lineTo(15, 11); }
        else { g.moveTo(4, 3); g.lineTo(4, 17); g.lineTo(18, 17); g.moveTo(10, 3); g.lineTo(18, 10); }
        g.stroke(); g.restore();
      }
    });
  }

  /* ───────── 스킨 ───────── */
  const SKINS = {
    brass: { name: '황동 개척자', desc: '단단한 호두나무 선체와 광택 황동', hull: 0x7d4c22, deck: 0x93602c, trim: 0xcf9a42, sail: 0xf3e2be, glow: 0xffb347, fin: 0xd2b47c, glass: 0xbfe6ff, swatch: ['#8f5c30', '#cf9a42', '#f3e2be'], cost: 0 },
    obsidian: { name: '흑요석 사냥꾼', desc: '검은 흑요석과 잿빛 강철, 핏빛 돛', hull: 0x2b2429, deck: 0x3c323a, trim: 0x9c8668, sail: 0x6a2f35, glow: 0xff6a3d, fin: 0x4d4148, glass: 0xffb9a0, swatch: ['#2b2429', '#9c8668', '#8a3a3c'], cost: 420 },
    oasis: { name: '오아시스 청동', desc: '청록 녹청과 청동 장식, 물빛 돛', hull: 0x2c6a62, deck: 0x357c72, trim: 0xd2a75e, sail: 0xb9e3d2, glow: 0x4fe3c1, fin: 0x8fc2b6, glass: 0xc8fff2, swatch: ['#2c6a62', '#d2a75e', '#b9e3d2'], cost: 760 },
    silver: { name: '백은 태양왕', desc: '백은 선체에 태양 금 장식', hull: 0xd9d6cb, deck: 0xe9e4d6, trim: 0xe9b94c, sail: 0xfff4dc, glow: 0xffe27a, fin: 0xf2efe4, glass: 0xfff0c8, swatch: ['#d9d6cb', '#e9b94c', '#fff4dc'], cost: 1250 },
  };

  /* ───────── 월드 ───────── */
  class World {
    constructor(canvas, opts) {
      this.canvas = canvas;
      const renderer = new T.WebGLRenderer({ canvas, antialias: opts.antialias !== false, powerPreference: 'high-performance' });
      renderer.outputEncoding = T.sRGBEncoding;
      renderer.toneMapping = T.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.86;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = T.PCFSoftShadowMap;
      this.renderer = renderer;

      this.scene = new T.Scene();
      this.scene.fog = new T.Fog(0xefc284, 170, 520);
      this.camera = new T.PerspectiveCamera(64, 1, 0.3, 1600);

      this.clock = 0;
      this.quality = 'high';
      this.sunDir = new T.Vector3(-0.55, 0.4, -0.73).normalize();

      this._makeTextures();
      this._makeMaterials();
      this._makeSky();
      this._makeLights();
      this._makeTerrain();
      this._makeFX();
      this._makeEffects();

      this.palette = { top: new T.Color(0x0b49b8), horizon: new T.Color(0xffd18f), fog: new T.Color(0xefc284), sun: new T.Color(0xffe6ac), dir: new T.Color(0xffdc98), hemiS: new T.Color(0xffe6ba), hemiG: new T.Color(0xb06f2a) };
      this.palTarget = { top: new T.Color(0x0b49b8), horizon: new T.Color(0xffd18f), fog: new T.Color(0xefc284), sun: new T.Color(0xffe6ac), dir: new T.Color(0xffdc98), hemiS: new T.Color(0xffe6ba), hemiG: new T.Color(0xb06f2a) };

      this.skimmer = this._makeSkimmer();
      this.scene.add(this.skimmer.group);
      this.skimmer.setSkin('brass');

      this.boss = this._makeBoss();
      this.boss.group.visible = false;
      this.scene.add(this.boss.group);
    }

    /* 텍스처·재질 */
    _makeTextures() {
      this.tex = {
        sand: texSand(), stone: texStone('#d2a468', 11), stoneWarm: texStone('#c58f52', 23), stoneDeep: texStone('#9d7448', 37),
        wood: texWood(), brass: texBrass(), cloth: texCloth(), glow: texGlow(), disc: texDisc(), ring: texRippleRing(), glyph: texGlyph(),
      };
      this.tex.sand.repeat.set(30, 36);
      this.tex.glyph.repeat.set(1, 1);
    }
    _makeMaterials() {
      const tx = this.tex;
      const std = (o) => new T.MeshStandardMaterial(o);
      this.M = {
        sand: std({ map: tx.sand, vertexColors: true, roughness: 0.95, metalness: 0.0 }),
        stone: std({ map: tx.stone, color: 0xffe9c8, roughness: 0.92, metalness: 0.02 }),
        stoneWarm: std({ map: tx.stoneWarm, color: 0xffe2ba, roughness: 0.9, metalness: 0.02 }),
        stoneDeep: std({ map: tx.stoneDeep, color: 0xe6d0b0, roughness: 0.94, metalness: 0.02 }),
        brass: std({ map: tx.brass, color: 0xd8a24a, roughness: 0.3, metalness: 0.62 }),
        wood: std({ map: tx.wood, color: 0x9a6a3a, roughness: 0.62, metalness: 0.05 }),
        sail: std({ map: tx.cloth, color: 0xf3e2be, roughness: 0.88, metalness: 0.0, side: T.DoubleSide, emissive: 0x5a3c1a, emissiveIntensity: 0.16 }),
        glowAmber: std({ color: 0xffb347, emissive: 0xff8c1a, emissiveIntensity: 1.35, roughness: 0.25, metalness: 0.15, transparent: true, opacity: 0.96 }),
        glowTeal: std({ color: 0x3fd6c6, emissive: 0x1ab6a4, emissiveIntensity: 1.15, roughness: 0.3, metalness: 0.1 }),
        glowRed: std({ color: 0xff6a3d, emissive: 0xff3d12, emissiveIntensity: 1.5, roughness: 0.3, metalness: 0.1 }),
        glyph: new T.MeshBasicMaterial({ map: tx.glyph, color: 0xffcf78, transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0.95 }),
        water: std({ color: 0x2aa8a0, roughness: 0.08, metalness: 0.35, transparent: true, opacity: 0.86 }),
        dark: std({ color: 0x2a2622, roughness: 0.6, metalness: 0.55 }),
        palm: std({ color: 0x4f7a34, roughness: 0.8, metalness: 0, side: T.DoubleSide }),
        palmTrunk: std({ map: tx.wood, color: 0x8a6a44, roughness: 0.9, metalness: 0 }),
        glass: std({ color: 0xbfe6ff, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.42 }),
      };
      this.M.stone.map.repeat.set(1, 2); this.M.stoneWarm.map.repeat.set(1, 2);
    }

    /* 하늘 · 태양 */
    _makeSky() {
      const geo = new T.SphereGeometry(1100, 32, 20);
      const mat = new T.ShaderMaterial({
        side: T.BackSide, depthWrite: false, fog: false,
        uniforms: {
          uTop: { value: new T.Color(0x0b49b8) }, uHorizon: { value: new T.Color(0xffb862) },
          uSunCol: { value: new T.Color(0xffe9b8) }, uSunDir: { value: this.sunDir.clone() },
        },
        vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `
          uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uSunCol; uniform vec3 uSunDir; varying vec3 vDir;
          float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
          void main(){
            vec3 d = normalize(vDir);
            float h = clamp(d.y, -0.08, 1.0);
            vec3 mid = mix(uHorizon, uTop, 0.5) * vec3(0.92, 1.0, 1.06);
            vec3 col = mix(uHorizon, mid, smoothstep(0.0, 0.3, h));
            col = mix(col, uTop, smoothstep(0.16, 0.86, h));
            // 지평선 근처 열기 띠
            float band = exp(-abs(d.y) * 16.0);
            col = mix(col, uHorizon * 1.04, band * 0.34);
            // 태양 코로나 + 원반
            float sd = max(dot(d, normalize(uSunDir)), 0.0);
            float disc = smoothstep(0.99934, 0.99972, sd);
            float halo = pow(sd, 90.0) * 0.3;
            float haze = pow(sd, 9.0) * 0.065;
            col += uSunCol * (disc * 1.3 + halo + haze);
            // 열기 아지랑이 잔결
            float n = hash(floor(d.xz * 260.0));
            col += (n - 0.5) * 0.012;
            gl_FragColor = vec4(col, 1.0);
          }`,
      });
      this.sky = new T.Mesh(geo, mat);
      this.sky.frustumCulled = false;
      this.scene.add(this.sky);

      // 태양 광휘 스프라이트
      const sm = new T.SpriteMaterial({ map: this.tex.glow, color: 0xfff0c8, blending: T.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, opacity: 0.3, fog: false });
      this.sunSprite = new T.Sprite(sm);
      this.sunSprite.scale.set(190, 190, 1);
      this.sky.add(this.sunSprite);
      this.sunSprite.position.copy(this.sunDir).multiplyScalar(900);
      // 코로나 광선 링
      const ringTex = this.tex.ring.clone(); ringTex.needsUpdate = true;
      this.sunRing = new T.Sprite(new T.SpriteMaterial({ map: ringTex, color: 0xffe0a0, blending: T.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, opacity: 0.13, fog: false }));
      this.sunRing.scale.set(125, 125, 1); this.sunRing.position.copy(this.sunDir).multiplyScalar(890);
      this.sky.add(this.sunRing);
    }

    _makeLights() {
      this.hemi = new T.HemisphereLight(0xffe6ba, 0xb06f2a, 0.26);
      this.scene.add(this.hemi);
      this.amb = new T.AmbientLight(0xffd9a8, 0.025);
      this.scene.add(this.amb);
      const d = new T.DirectionalLight(0xffe0a0, 1.02);
      d.castShadow = true;
      d.shadow.mapSize.set(1536, 1536);
      d.shadow.camera.near = 10; d.shadow.camera.far = 320;
      d.shadow.camera.left = -70; d.shadow.camera.right = 70; d.shadow.camera.top = 70; d.shadow.camera.bottom = -70;
      d.shadow.bias = -0.0007; d.shadow.normalBias = 0.6;
      this.sun = d;
      this.scene.add(d); this.scene.add(d.target);
      // 모래 반사(아래에서 올라오는 따뜻한 빛)
      this.bounce = new T.DirectionalLight(0xff9c42, 0.1);
      this.bounce.position.set(0.4, -0.6, 0.5);
      this.scene.add(this.bounce);
    }

    _makeTerrain() {
      const W = 560, D = 680, SX = 76, SZ = 88;
      const geo = new T.PlaneGeometry(W, D, SX, SZ);
      geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position;
      const n = pos.count;
      this.terrain = { geo, pos, n, baseX: new Float32Array(n), baseZ: new Float32Array(n), mesh: null };
      const colors = new Float32Array(n * 3);
      geo.setAttribute('color', new T.BufferAttribute(colors, 3));
      for (let i = 0; i < n; i++) { this.terrain.baseX[i] = pos.getX(i); this.terrain.baseZ[i] = pos.getZ(i); }
      const mesh = new T.Mesh(geo, this.M.sand);
      mesh.receiveShadow = true; mesh.castShadow = true; mesh.frustumCulled = false;
      this.scene.add(mesh);
      this.terrain.mesh = mesh;
      this._terrainColorA = new T.Color(0x9c5f1e); this._terrainColorB = new T.Color(0xe2a548); this._tmpC = new T.Color();
      this.updateTerrain(0, 0);
    }

    updateTerrain(px, pz) {
      const tr = this.terrain;
      if (!tr) return;
      const W = 560, D = 680, SX = 76, SZ = 88;
      const stepX = W / SX, stepZ = D / SZ;
      const offZ = Math.round(pz / 4) * 4 - 70;
      tr.mesh.position.z = offZ;
      const pos = tr.pos, col = tr.geo.attributes.color, nor = tr.geo.attributes.normal;
      const A = this._terrainColorA, B = this._terrainColorB, tc = this._tmpC;
      const h = DUNE.h;
      for (let iz = 0; iz <= SZ; iz++) {
        const lz = -D / 2 + iz * stepZ, wz = lz + offZ;
        for (let ix = 0; ix <= SX; ix++) {
          const i = iz * (SX + 1) + ix;
          const lx = -W / 2 + ix * stepX;
          const y = h(lx, wz);
          pos.setY(i, y);
          // 색: 능선은 밝게, 골짜기는 붉게
          let t = (y + 6.4) / 14.5; t = t < 0 ? 0 : t > 1 ? 1 : t;
          tc.copy(A).lerp(B, t * t * (3 - 2 * t));
          col.setXYZ(i, tc.r, tc.g, tc.b);
          // 해석적 법선
          const dx = (h(lx + stepX, wz) - h(lx - stepX, wz)) / (2 * stepX);
          const dz = (h(lx, wz + stepZ) - h(lx, wz - stepZ)) / (2 * stepZ);
          const inv = 1 / Math.sqrt(dx * dx + 1 + dz * dz);
          nor.setXYZ(i, -dx * inv, inv, -dz * inv);
        }
      }
      pos.needsUpdate = true; col.needsUpdate = true; nor.needsUpdate = true;
    }

    /* 파티클 시스템 */
    _makeFX() {
      const make = (max, additive) => {
        const geo = new T.BufferGeometry();
        const p = new Float32Array(max * 3), c = new Float32Array(max * 3), s = new Float32Array(max), a = new Float32Array(max);
        geo.setAttribute('position', new T.BufferAttribute(p, 3));
        geo.setAttribute('aColor', new T.BufferAttribute(c, 3));
        geo.setAttribute('aSize', new T.BufferAttribute(s, 1));
        geo.setAttribute('aAlpha', new T.BufferAttribute(a, 1));
        const mat = new T.ShaderMaterial({
          transparent: true, depthWrite: false, blending: additive ? T.AdditiveBlending : T.NormalBlending,
          uniforms: { uTex: { value: this.tex.disc }, uScale: { value: 900 } },
          vertexShader: `attribute vec3 aColor; attribute float aSize; attribute float aAlpha; varying vec3 vC; varying float vA; uniform float uScale;
            void main(){ vC = aColor; vA = aAlpha; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = aSize * uScale / max(1.0, -mv.z); gl_Position = projectionMatrix * mv; }`,
          fragmentShader: `uniform sampler2D uTex; varying vec3 vC; varying float vA; void main(){ vec4 t = texture2D(uTex, gl_PointCoord); gl_FragColor = vec4(vC * t.rgb, t.a * vA); }`,
        });
        const pts = new T.Points(geo, mat); pts.frustumCulled = false; this.scene.add(pts);
        return { max, geo, p, c, s, a, pos: geo.attributes.position, col: geo.attributes.aColor, siz: geo.attributes.aSize, alp: geo.attributes.aAlpha, parts: new Array(max).fill(null).map(() => ({ life: 0, max: 1, vx: 0, vy: 0, vz: 0, g: 0, drag: 0.5, size: 1, r: 1, gr: 1, b: 1, fade: 1 })), cursor: 0, mat };
      };
      this.fxSand = make(900, false);
      this.fxGlow = make(700, true);
      this.fxSand.mat.uniforms.uScale.value = 760;
      this.fxGlow.mat.uniforms.uScale.value = 560;
    }
    emit(fx, x, y, z, vx, vy, vz, color, size, life, opt) {
      const i = fx.cursor; fx.cursor = (fx.cursor + 1) % fx.max;
      const pt = fx.parts[i];
      pt.life = life; pt.max = life; pt.vx = vx; pt.vy = vy; pt.vz = vz;
      pt.g = opt && opt.g !== undefined ? opt.g : 9; pt.drag = opt && opt.drag !== undefined ? opt.drag : 0.6;
      pt.size = size; pt.s0 = size;
      pt.r = color.r; pt.gr = color.g; pt.b = color.b;
      pt.fade = opt && opt.fade !== undefined ? opt.fade : 1;
      pt.grow = opt && opt.grow ? opt.grow : 0;
      fx.p[i * 3] = x; fx.p[i * 3 + 1] = y; fx.p[i * 3 + 2] = z;
      fx.c[i * 3] = color.r; fx.c[i * 3 + 1] = color.g; fx.c[i * 3 + 2] = color.b;
      fx.s[i] = size; fx.a[i] = 1;
    }
    updateFX(dt) {
      for (const fx of [this.fxSand, this.fxGlow]) {
        let any = false;
        for (let i = 0; i < fx.max; i++) {
          const pt = fx.parts[i];
          if (pt.life <= 0) { if (fx.a[i] !== 0) { fx.a[i] = 0; any = true; } continue; }
          any = true;
          pt.life -= dt;
          const k = Math.exp(-pt.drag * dt);
          pt.vx *= k; pt.vz *= k; pt.vy = pt.vy * k - pt.g * dt;
          fx.p[i * 3] += pt.vx * dt; fx.p[i * 3 + 1] += pt.vy * dt; fx.p[i * 3 + 2] += pt.vz * dt;
          const t = Math.max(0, pt.life / pt.max);
          fx.a[i] = Math.pow(t, pt.fade);
          fx.s[i] = pt.s0 * (1 + pt.grow * (1 - t));
        }
        if (any) { fx.pos.needsUpdate = true; fx.siz.needsUpdate = true; fx.alp.needsUpdate = true; fx.col.needsUpdate = true; }
      }
    }

    /* 폭발 고리 · 광선 · 예광탄 (풀) */
    _makeEffects() {
      this.rings = [];
      const rgeo = new T.RingGeometry(0.86, 1.0, 56);
      for (let i = 0; i < 12; i++) {
        const m = new T.Mesh(rgeo, new T.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
        m.rotation.x = -Math.PI / 2; m.visible = false; this.scene.add(m);
        this.rings.push({ m, t: 0, dur: 0.5, r0: 1, r1: 10, active: false });
      }
      this.beams = [];
      const bgeo = new T.CylinderGeometry(0.3, 0.85, 1, 12, 1, true); bgeo.translate(0, 0.5, 0); bgeo.rotateX(Math.PI / 2);
      for (let i = 0; i < 6; i++) {
        const m = new T.Mesh(bgeo, new T.MeshBasicMaterial({ color: 0xfff0b8, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
        m.visible = false; this.scene.add(m);
        this.beams.push({ m, t: 0, dur: 0.26, active: false });
      }
      this.spritePool = [];
      for (let i = 0; i < 16; i++) {
        const s = new T.Sprite(new T.SpriteMaterial({ map: this.tex.glow, color: 0xffd27a, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false }));
        s.visible = false; this.scene.add(s);
        this.spritePool.push({ s, t: 0, dur: 0.4, active: false, s0: 1, s1: 8 });
      }
    }
    spawnRing(x, y, z, r0, r1, dur, color, opacity) {
      const r = this.rings.find((q) => !q.active) || this.rings[0];
      r.active = true; r.t = 0; r.dur = dur; r.r0 = r0; r.r1 = r1;
      r.m.visible = true; r.m.position.set(x, y, z); r.m.rotation.set(-Math.PI / 2, 0, 0);
      r.m.scale.setScalar(r0); r.m.material.color.setHex(color); r.m.material.opacity = opacity || 0.9;
    }
    spawnBeam(from, to, thickness, color) {
      const b = this.beams.find((q) => !q.active) || this.beams[0];
      b.active = true; b.t = 0; b.m.visible = true;
      b.m.position.copy(from);
      b.m.lookAt(to);
      const len = from.distanceTo(to);
      b.thick = thickness || 1;
      b.m.scale.set(b.thick, b.thick, len);
      b.m.material.color.setHex(color || 0xfff0b8); b.m.material.opacity = 0.55;
    }
    spawnFlash(x, y, z, s0, s1, dur, color) {
      const f = this.spritePool.find((q) => !q.active) || this.spritePool[0];
      f.active = true; f.t = 0; f.dur = dur; f.s0 = s0; f.s1 = s1;
      f.s.visible = true; f.s.position.set(x, y, z); f.s.scale.set(s0, s0, 1);
      f.s.material.color.setHex(color || 0xffd27a); f.s.material.opacity = 1;
    }
    updateEffects(dt) {
      for (const r of this.rings) {
        if (!r.active) continue;
        r.t += dt; const k = r.t / r.dur;
        if (k >= 1) { r.active = false; r.m.visible = false; continue; }
        const e = 1 - Math.pow(1 - k, 2.4);
        r.m.scale.setScalar(r.r0 + (r.r1 - r.r0) * e);
        r.m.material.opacity = (1 - k) * 0.9;
      }
      for (const b of this.beams) {
        if (!b.active) continue;
        b.t += dt; const k = b.t / b.dur;
        if (k >= 1) { b.active = false; b.m.visible = false; continue; }
        b.m.material.opacity = (1 - k) * 0.58;
        const th = b.thick * (1 - k * 0.8);
        b.m.scale.x = th; b.m.scale.y = th;
      }
      for (const f of this.spritePool) {
        if (!f.active) continue;
        f.t += dt; const k = f.t / f.dur;
        if (k >= 1) { f.active = false; f.s.visible = false; continue; }
        const e = 1 - Math.pow(1 - k, 3);
        f.s.scale.setScalar(f.s0 + (f.s1 - f.s0) * e);
        f.s.material.opacity = 1 - k;
      }
    }

    /* ── 플레이어 기체 ── */
    _makeSkimmer() {
      const g = new T.Group();
      const M = this.M;
      const mats = {
        hull: M.wood.clone(), deck: M.wood.clone(), trim: M.brass.clone(), sail: M.sail.clone(),
        fin: M.brass.clone(), glass: M.glass.clone(), glow: M.glowAmber.clone(), rope: M.dark.clone(), skin: new T.MeshStandardMaterial({ color: 0x9a6a48, roughness: .7 }),
        leather: new T.MeshStandardMaterial({ color: 0x4a2e18, roughness: .8 }), scarf: M.sail.clone(),
      };
      mats.fin.metalness = 0.35; mats.fin.roughness = 0.5; mats.fin.map = this.tex.wood;
      const add = (mesh, x, y, z, cast) => { mesh.position.set(x, y, z); mesh.castShadow = cast !== false; mesh.receiveShadow = false; g.add(mesh); return mesh; };
      const baseH = M.brass.clone();

      // 유선형 선체 (앞이 -Z)
      const hullGeo = new T.SphereGeometry(1, 26, 16);
      const hull = new T.Mesh(hullGeo, mats.hull); hull.scale.set(1.02, 0.56, 2.55); add(hull, 0, 0.02, 0.05);
      // 뱃머리 뿔
      const nose = new T.Mesh(new T.ConeGeometry(0.56, 1.9, 16), mats.hull); nose.rotation.x = -Math.PI / 2; nose.scale.set(1, 1, 0.72); add(nose, 0, 0.04, -2.85);
      const noseBrass = new T.Mesh(new T.ConeGeometry(0.3, 1.25, 12), mats.trim); noseBrass.rotation.x = -Math.PI / 2; add(noseBrass, 0, 0.06, -3.72);
      // 뱃머리 태양 수정
      const prowGem = new T.Mesh(new T.OctahedronGeometry(0.24, 0), mats.glow); prowGem.scale.set(0.75, 0.75, 1.7); add(prowGem, 0, 0.08, -4.32, false);
      const prowRing = new T.Mesh(new T.TorusGeometry(0.42, 0.06, 8, 20), mats.trim); prowRing.rotation.x = Math.PI / 2; prowRing.scale.set(1, 1.15, 1); add(prowRing, 0, 0.06, -3.42);
      // 갑판
      const deck = new T.Mesh(new T.BoxGeometry(1.14, 0.16, 3.5), mats.deck); add(deck, 0, 0.36, 0.05);
      // 현송(난간) 황동 레일
      for (const sx of [-1, 1]) {
        const rail = new T.Mesh(new T.CylinderGeometry(0.055, 0.055, 3.6, 8), mats.trim); rail.rotation.x = Math.PI / 2; add(rail, sx * 0.57, 0.52, 0.05);
        const rib1 = new T.Mesh(new T.TorusGeometry(0.1, 0.04, 6, 12), mats.trim);
        for (const rz of [-1.5, -0.5, 0.5, 1.5]) add(new T.Mesh(new T.CylinderGeometry(0.045, 0.045, 0.22, 6), mats.trim), sx * 0.57, 0.42, rz);
        // 선체 띠 장식
        const band = new T.Mesh(new T.TorusGeometry(1.02, 0.055, 8, 30), mats.trim); band.rotation.y = Math.PI / 2; band.scale.set(1, 0.57, 1); add(band, sx * 0.1, 0.02, 0.05, false);
      }
      // 용골
      const keel = new T.Mesh(new T.BoxGeometry(0.13, 0.2, 4.4), mats.trim); add(keel, 0, -0.5, 0.2);

      // 좌우 부유 날개(아웃트리거) + 부유 핀
      const floats = [];
      for (const sx of [-1, 1]) {
        const fg = new T.Group();
        const float = new T.Mesh(new T.SphereGeometry(1, 18, 12), mats.hull); float.scale.set(0.36, 0.22, 1.75); float.castShadow = true; fg.add(float);
        const cap = new T.Mesh(new T.ConeGeometry(0.2, 0.9, 10), mats.trim); cap.rotation.x = -Math.PI / 2; cap.position.set(0, 0.02, -2.05); cap.castShadow = true; fg.add(cap);
        const tail = new T.Mesh(new T.TorusGeometry(0.26, 0.05, 6, 14, Math.PI), mats.trim); tail.rotation.x = Math.PI / 2; tail.position.set(0, 0.12, 1.55); fg.add(tail);
        fg.position.set(sx * 1.9, -0.02, 0.25);
        g.add(fg); floats.push(fg);
        // 연결 버팀목 (전·후 2개 + 사선 1개)
        const strut = (x0, y0, z0, x1, y1, z1) => {
          const a = new T.Vector3(x0, y0, z0), b = new T.Vector3(x1, y1, z1);
          const len = a.distanceTo(b);
          const m = new T.Mesh(new T.CylinderGeometry(0.07, 0.07, len, 8), mats.trim);
          m.position.copy(a).lerp(b, 0.5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize()); m.castShadow = true; g.add(m);
        };
        strut(sx * 0.72, 0.12, -0.75, sx * 1.68, 0.02, -0.75);
        strut(sx * 0.72, 0.12, 1.05, sx * 1.68, 0.02, 1.05);
        strut(sx * 0.62, 0.42, 0.15, sx * 1.7, 0.22, 0.15);
        // 하늘로 치켜든 부유 핀 (날카로운 곡선)
        const sh = new T.Shape(); sh.moveTo(0, 0); sh.lineTo(1.35, 0.28); sh.quadraticCurveTo(2.35, 0.75, 2.7, 1.45); sh.quadraticCurveTo(1.7, 0.92, 0.7, 0.64); sh.lineTo(0, 0.42); sh.lineTo(0, 0);
        const finGeo = new T.ExtrudeGeometry(sh, { depth: 0.09, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 });
        const fin = new T.Mesh(finGeo, mats.fin); fin.castShadow = true;
        fin.rotation.set(0, sx > 0 ? -0.12 : Math.PI + 0.12, sx > 0 ? 0 : 0);
        if (sx < 0) fin.scale.x = 1;
        fin.position.set(sx * 2.02, 0.12, 1.15);
        g.add(fin);
        const brace = new T.Mesh(new T.BoxGeometry(0.08, 0.08, 1.6), mats.trim); add(brace, sx * 2.25, 0.2, 0.35, false);
      }

      // 조종석 캐노피 + 조종사
      const pit = new T.Mesh(new T.CylinderGeometry(0.5, 0.56, 0.34, 14), mats.leather); pit.scale.set(1, 1, 1.5); add(pit, 0, 0.5, -0.55);
      const canopy = new T.Mesh(new T.SphereGeometry(0.5, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), mats.glass); canopy.scale.set(1, 0.95, 1.75); add(canopy, 0, 0.54, -0.5, false);
      const canopyFrame = new T.Mesh(new T.TorusGeometry(0.5, 0.035, 6, 22), mats.trim); canopyFrame.rotation.x = Math.PI / 2; canopyFrame.scale.set(1, 1.75, 1); add(canopyFrame, 0, 0.54, -0.5, false);
      const pilot = new T.Group();
      const torso = new T.Mesh(new T.CylinderGeometry(0.16, 0.2, 0.42, 8), mats.leather); torso.position.y = 0.2; pilot.add(torso);
      const head = new T.Mesh(new T.SphereGeometry(0.16, 12, 10), mats.skin); head.position.y = 0.52; pilot.add(head);
      const goggle = new T.Mesh(new T.TorusGeometry(0.155, 0.03, 6, 16), mats.trim); goggle.rotation.x = Math.PI / 2; goggle.position.y = 0.56; pilot.add(goggle);
      const cap = new T.Mesh(new T.SphereGeometry(0.165, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mats.leather); cap.position.y = 0.55; pilot.add(cap);
      const scarf = new T.Mesh(new T.PlaneGeometry(0.16, 0.9, 1, 6), mats.scarf); scarf.position.set(0.05, 0.36, 0.5); scarf.rotation.x = -0.35; pilot.add(scarf);
      pilot.position.set(0, 0.46, -0.75); g.add(pilot);

      // 돛대와 큰 돛
      const mast = new T.Mesh(new T.CylinderGeometry(0.07, 0.1, 5.6, 10), mats.trim); add(mast, 0, 3.15, -0.15);
      const yard = new T.Mesh(new T.CylinderGeometry(0.055, 0.055, 5.15, 8), mats.trim); yard.rotation.z = Math.PI / 2; add(yard, 0, 5.66, -0.15);
      for (const yy of [5.66, 2.68]) { const cap = new T.Mesh(new T.SphereGeometry(0.09, 8, 6), mats.trim); add(cap, 2.6, yy, -0.15, false); }
      const sailGeo = new T.PlaneGeometry(4.7, 2.95, 18, 12);
      const sail = new T.Mesh(sailGeo, mats.sail); sail.castShadow = true; sail.position.set(0, 4.16, -0.12); g.add(sail);
      // 작은 앞돛(지브)
      const jibGeo = new T.PlaneGeometry(1.45, 1.6, 8, 8);
      const jib = new T.Mesh(jibGeo, mats.sail); jib.castShadow = true; jib.position.set(0, 2.9, -1.55); jib.rotation.set(0.25, 0, 0); g.add(jib);
      // 활대(붐)
      const boom = new T.Mesh(new T.CylinderGeometry(0.045, 0.045, 2.9, 8), mats.trim); boom.rotation.set(0, 0, Math.PI / 2); boom.position.set(0, 0.95, 0.5); g.add(boom);
      // 밧줄
      const rope = (x0, y0, z0, x1, y1, z1) => {
        const a = new T.Vector3(x0, y0, z0), b = new T.Vector3(x1, y1, z1);
        const m = new T.Mesh(new T.CylinderGeometry(0.018, 0.018, a.distanceTo(b), 5), mats.rope);
        m.position.copy(a).lerp(b, 0.5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize()); g.add(m);
      };
      rope(0, 5.6, -0.15, 0, 0.55, -3.1); rope(0, 5.6, -0.15, 1.9, 0.15, 0.4); rope(0, 5.6, -0.15, -1.9, 0.15, 0.4);
      rope(0, 4.2, -0.15, 0, 0.55, 2.6);

      // 꼬리 돛대 + 회전 풍력 터빈 2기
      const turbs = [];
      const makeTurbine = (radius, blades, z, y) => {
        const tg = new T.Group();
        const hub = new T.Mesh(new T.CylinderGeometry(0.16, 0.2, 0.5, 10), mats.trim); hub.rotation.x = Math.PI / 2; tg.add(hub);
        const spinner = new T.Mesh(new T.ConeGeometry(0.14, 0.36, 10), mats.trim); spinner.rotation.x = -Math.PI / 2; spinner.position.z = -0.4; tg.add(spinner);
        const bsh = new T.Shape(); bsh.moveTo(0, -0.09); bsh.lineTo(radius * 0.7, -0.2); bsh.lineTo(radius, -0.03); bsh.lineTo(radius * 0.72, 0.14); bsh.lineTo(0, 0.1); bsh.lineTo(0, -0.09);
        const bg = new T.ExtrudeGeometry(bsh, { depth: 0.035, bevelEnabled: false });
        for (let i = 0; i < blades; i++) {
          const bm = new T.Mesh(bg, mats.fin); bm.rotation.z = (i / blades) * Math.PI * 2; bm.castShadow = true; bm.rotation.x = 0.22; tg.add(bm);
        }
        tg.position.set(0, y, z); g.add(tg); turbs.push(tg);
        return tg;
      };
      // 후방 터빈 마스트
      const tpost = new T.Mesh(new T.CylinderGeometry(0.05, 0.08, 2.2, 8), mats.trim); add(tpost, 0, 1.22, 1.95);
      makeTurbine(1.05, 5, 2.1, 2.3);
      makeTurbine(0.62, 4, -0.3, 6.0); // 돛대 꼭대기 소형 터빈 -> 마스트 위로
      // 후방 안정 날개(수직 꼬리)
      const tailSh = new T.Shape(); tailSh.moveTo(0, 0); tailSh.lineTo(0.9, 0.72); tailSh.lineTo(1.06, 0.18); tailSh.lineTo(0.42, 0); tailSh.lineTo(0, 0);
      const tailFin = new T.Mesh(new T.ExtrudeGeometry(tailSh, { depth: 0.07, bevelEnabled: false }), mats.fin);
      tailFin.rotation.y = -Math.PI / 2; tailFin.position.set(0.035, 0.5, 2.3); tailFin.castShadow = true; g.add(tailFin);

      // 태양열 코어 엔진 (뒤)
      const nozzle = new T.Mesh(new T.CylinderGeometry(0.36, 0.5, 0.7, 14, 1, true), mats.trim); nozzle.rotation.x = Math.PI / 2; add(nozzle, 0, 0.12, 2.72);
      const nozzleIn = new T.Mesh(new T.CircleGeometry(0.42, 16), new T.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.85 })); nozzleIn.position.set(0, 0.12, 2.95); nozzleIn.rotation.y = Math.PI; g.add(nozzleIn);
      const core = new T.Mesh(new T.SphereGeometry(0.27, 16, 12), mats.glow); add(core, 0, 0.12, 2.55, false);
      const coreHalo = new T.Sprite(new T.SpriteMaterial({ map: this.tex.glow, color: 0xffb347, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.5 }));
      coreHalo.scale.set(1.6, 1.6, 1); coreHalo.position.set(0, 0.12, 2.8); g.add(coreHalo);
      const coreLight = new T.PointLight(0xffb347, 1.2, 22, 2); coreLight.position.set(0, 0.4, 2.4); g.add(coreLight);
      // 양옆 태양열 집열판(황동 격자)
      for (const sx of [-1, 1]) {
        const panel = new T.Mesh(new T.BoxGeometry(0.78, 0.06, 1.25), mats.trim); panel.rotation.z = sx * -0.42; panel.position.set(sx * 1.02, 0.52, 1.3); panel.castShadow = true; g.add(panel);
        const glassP = new T.Mesh(new T.BoxGeometry(0.66, 0.03, 1.1), new T.MeshStandardMaterial({ color: 0x2b68c9, roughness: 0.15, metalness: 0.55, emissive: 0x1b3d7a, emissiveIntensity: 0.5 })); glassP.rotation.z = sx * -0.42; glassP.position.set(sx * 1.04, 0.57, 1.3); g.add(glassP);
      }

      // 돛·깃발 버텍스 기준값
      const sailBase = sailGeo.attributes.position.array.slice();
      const jibBase = jibGeo.attributes.position.array.slice();
      const scarfBase = scarf.geometry.attributes.position.array.slice();

      const api = {
        group: g, mats, coreHalo, coreLight, turbs, prowGem, sail, jib, scarf,
        sailBase, jibBase, scarfBase,
        setSkin(key) {
          const s = SKINS[key] || SKINS.brass;
          mats.hull.color.setHex(s.hull);
          mats.deck.color.setHex(s.deck);
          mats.trim.color.setHex(s.trim);
          mats.sail.color.setHex(s.sail); mats.scarf.color.setHex(s.sail); mats.scarf.emissive.setHex(s.glow);
          mats.fin.color.setHex(s.fin);
          mats.glass.color.setHex(s.glass);
          mats.glow.color.setHex(s.glow); mats.glow.emissive.setHex(s.glow);
          prowGem.material = mats.glow;
          coreHalo.material.color.setHex(s.glow); coreLight.color.setHex(s.glow); nozzleIn.material.color.setHex(s.glow);
        },
        animate(dt, t, speedNorm, steer, boost, dmgFlash) {
          const billow = 0.55 + speedNorm * 0.75 + (boost ? 0.25 : 0);
          const pa = sailGeo.attributes.position, sp = sailBase;
          for (let i = 0; i < pa.count; i++) {
            const x = sp[i * 3], y = sp[i * 3 + 1];
            const u = (x / 4.7) + 0.5, v = (y / 2.95) + 0.5;
            const belly = Math.sin(u * Math.PI) * Math.sin(Math.min(1, v * 1.15) * Math.PI) * 0.62;
            const wave = Math.sin(x * 1.35 - t * (4.2 + speedNorm * 4) + y * 0.85) * 0.26 * billow + Math.sin(x * 2.7 + y * 1.4 - t * 7.3) * 0.09 * billow;
            const flutter = Math.sin(y * 3.1 - t * 9.0 + x * 1.2) * 0.06 * v * billow;
            pa.setZ(i, (belly + wave + flutter - steer * 0.35 * (0.4 + u * 0.6)) * 1.15);
          }
          pa.needsUpdate = true; sailGeo.computeVertexNormals();
          const ja = jibGeo.attributes.position, jb = jibBase;
          for (let i = 0; i < ja.count; i++) {
            const x = jb[i * 3], y = jb[i * 3 + 1];
            ja.setZ(i, Math.sin(x * 2.4 - t * 6 + y * 1.6) * 0.16 * billow + Math.sin(y * 1.2) * 0.1);
          }
          ja.needsUpdate = true;
          const ca = scarf.geometry.attributes.position;
          for (let i = 0; i < ca.count; i++) {
            const y = scarfBase[i * 3 + 1]; // 0.45..-0.45
            const k = (0.45 - y) / 0.9;
            ca.setX(i, scarfBase[i * 3] + Math.sin(t * 12 + k * 6) * 0.12 * k);
            ca.setZ(i, k * 0.5 * (0.6 + speedNorm * 0.5));
          }
          ca.needsUpdate = true;
          // 터빈 회전
          const spin = (6 + speedNorm * 22 + (boost ? 16 : 0)) * dt;
          turbs[0].rotation.z += spin; turbs[1].rotation.z -= spin * 1.6;
          // 코어 맥동
          const pulse = 0.8 + 0.25 * Math.sin(t * 6) + (boost ? 0.5 : 0);
          coreHalo.material.opacity = Math.min(0.8, 0.3 + 0.22 * pulse);
          const hs = 1.35 + pulse * 0.45 + (boost ? 0.8 : 0);
          coreHalo.scale.set(hs, hs, 1);
          coreLight.intensity = 0.8 + pulse * 0.7;
          prowGem.rotation.y += dt * 2.2;
        },
      };
      return api;
    }

    /* ── 오브젝트 빌더 (지면 원점 = 그룹 로컬 y0) ── */
    _mesh(geo, mat, cast) { const m = new T.Mesh(geo, mat); m.castShadow = cast !== false; m.receiveShadow = true; return m; }
    _place(g, m, x, y, z) { m.position.set(x, y, z); g.add(m); return m; }

    buildGate() {
      const g = new T.Group();
      const mGold = new T.MeshStandardMaterial({ map: this.tex.brass, color: 0xe8a52e, emissive: 0x8a4b00, emissiveIntensity: 0.5, roughness: 0.28, metalness: 0.62 });
      const ring = this._mesh(new T.TorusGeometry(5.3, 0.34, 12, 44), mGold); g.add(ring);
      const inner = this._mesh(new T.TorusGeometry(4.78, 0.07, 8, 40), mGold); g.add(inner);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const stud = this._mesh(new T.OctahedronGeometry(0.46, 0), mGold);
        stud.position.set(Math.cos(a) * 5.3, Math.sin(a) * 5.3, 0); stud.scale.set(0.8, 0.8, 1.4); stud.rotation.z = a; g.add(stud);
      }
      // 안쪽 발광 베일
      const veil = new T.Mesh(new T.RingGeometry(0.15, 4.72, 40), new T.MeshBasicMaterial({ color: 0xffc060, transparent: true, opacity: 0.1, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
      g.add(veil);
      const halo = new T.Sprite(new T.SpriteMaterial({ map: this.tex.glow, color: 0xffb64a, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.22 }));
      halo.scale.set(7, 7, 1); g.add(halo);
      return { group: g, ring, inner, veil, halo };
    }

    buildCrystal(seed) {
      const g = new T.Group();
      const r = rng(seed || 7);
      const mat = new T.MeshStandardMaterial({ map: this.tex.brass, color: 0xff8f24, emissive: 0xc24700, emissiveIntensity: 0.55, roughness: 0.16, metalness: 0.3, flatShading: true });
      const matCore = new T.MeshStandardMaterial({ color: 0xffb84e, emissive: 0xe06a00, emissiveIntensity: 0.75, roughness: 0.1, metalness: 0.15, flatShading: true });
      const base = this._mesh(new T.DodecahedronGeometry(1.5, 0), this.M.stoneDeep); base.scale.set(1.5, 0.42, 1.3); base.position.y = 0.22; g.add(base);
      const cs = [];
      const n = 7;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + r() * 0.4;
        const rad = i === 0 ? 0 : 0.55 + r() * 0.85;
        const h = i === 0 ? 3.7 : 1.5 + r() * 1.7;
        const w = i === 0 ? 0.62 : 0.3 + r() * 0.26;
        const geo = new T.ConeGeometry(w, h, 5, 1); geo.translate(0, h / 2, 0);
        const c = this._mesh(geo, i === 0 ? matCore : mat);
        c.position.set(Math.cos(a) * rad, 0.25, Math.sin(a) * rad);
        c.rotation.set((r() - 0.5) * 0.5, r() * 3, (r() - 0.5) * 0.5);
        c.scale.set(1, 1, 0.62);
        g.add(c); cs.push(c);
      }
      return { group: g, crystals: cs };
    }

    buildTurret() {
      const g = new T.Group();
      const base = this._mesh(new T.CylinderGeometry(1.35, 1.7, 0.9, 8), this.M.stoneWarm); base.position.y = 0.45; g.add(base);
      const body = this._mesh(new T.CylinderGeometry(0.72, 1.05, 2.1, 8), this.M.stone); body.position.y = 1.9; g.add(body);
      const collar = this._mesh(new T.TorusGeometry(0.78, 0.13, 8, 20), this.M.brass); collar.rotation.x = Math.PI / 2; collar.position.y = 3.0; g.add(collar);
      const head = new T.Group();
      const skull = this._mesh(new T.IcosahedronGeometry(0.78, 0), this.M.brass); skull.scale.set(1, 0.85, 1.1); head.add(skull);
      const jaw = this._mesh(new T.CylinderGeometry(0.42, 0.55, 0.5, 8), this.M.dark); jaw.rotation.x = Math.PI / 2; jaw.position.set(0, -0.18, 0.62); head.add(jaw);
      const eyeRim = this._mesh(new T.TorusGeometry(0.3, 0.08, 8, 18), this.M.dark); eyeRim.position.set(0, 0.05, 0.78); head.add(eyeRim);
      const eye = new T.Mesh(new T.SphereGeometry(0.23, 14, 12), this.M.glowRed); eye.position.set(0, 0.05, 0.74); head.add(eye);
      const eyeHalo = new T.Sprite(new T.SpriteMaterial({ map: this.tex.glow, color: 0xff6a3d, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8 }));
      eyeHalo.scale.set(2.4, 2.4, 1); eyeHalo.position.set(0, 0.05, 0.9); head.add(eyeHalo);
      for (const sx of [-1, 1]) {
        const horn = this._mesh(new T.ConeGeometry(0.14, 1.0, 6), this.M.brass); horn.position.set(sx * 0.62, 0.5, 0); horn.rotation.z = sx * -0.55; head.add(horn);
        const plate = this._mesh(new T.BoxGeometry(0.12, 0.9, 0.9), this.M.brass); plate.position.set(sx * 0.82, -0.05, 0); plate.rotation.z = sx * 0.15; head.add(plate);
      }
      head.position.y = 3.75; g.add(head);
      return { group: g, head, eye, eyeHalo, muzzles: [new T.Vector3(0, 3.55, 1.1)] };
    }

    buildPillar() {
      const g = new T.Group();
      const plinth = this._mesh(new T.BoxGeometry(2.6, 0.7, 2.6), this.M.stoneDeep); plinth.position.y = 0.35; g.add(plinth);
      const plinth2 = this._mesh(new T.BoxGeometry(2.0, 0.5, 2.0), this.M.stoneWarm); plinth2.position.y = 0.95; g.add(plinth2);
      const shaft = this._mesh(new T.CylinderGeometry(0.62, 0.92, 5.4, 4), this.M.stoneWarm); shaft.rotation.y = Math.PI / 4; shaft.position.y = 3.9; g.add(shaft);
      const cap = this._mesh(new T.ConeGeometry(0.5, 1.1, 4), this.M.brass); cap.rotation.y = Math.PI / 4; cap.position.y = 7.15; g.add(cap);
      // 봉인 띠
      for (const y of [2.3, 4.9]) {
        const band = this._mesh(new T.TorusGeometry(0.88, 0.09, 6, 4), this.M.brass, false); band.rotation.set(Math.PI / 2, 0, Math.PI / 4); band.position.y = y; g.add(band);
      }
      const glyphA = new T.Mesh(new T.PlaneGeometry(1.0, 1.9), this.M.glyph.clone()); glyphA.position.set(0, 3.6, 0.705); g.add(glyphA);
      const runeRing = this._mesh(new T.TorusGeometry(1.35, 0.06, 6, 24), this.M.brass, false); runeRing.rotation.x = Math.PI / 2; runeRing.position.y = 5.9; g.add(runeRing);
      return { group: g, runeRing, glyphA };
    }

    buildDrone() {
      const g = new T.Group();
      const core = this._mesh(new T.IcosahedronGeometry(0.68, 1), this.M.dark); core.scale.set(1.1, 0.82, 1.1); g.add(core);
      const plate = this._mesh(new T.CylinderGeometry(0.82, 0.82, 0.16, 16), this.M.brass); plate.rotation.x = Math.PI / 2; g.add(plate);
      const ringA = this._mesh(new T.TorusGeometry(1.08, 0.07, 8, 30), this.M.brass, false); g.add(ringA);
      const ringB = this._mesh(new T.TorusGeometry(1.32, 0.05, 8, 32), this.M.brass, false); ringB.rotation.x = Math.PI / 2.4; g.add(ringB);
      const eye = new T.Mesh(new T.SphereGeometry(0.22, 14, 12), this.M.glowRed); eye.position.set(0, 0.02, -0.7); g.add(eye);
      const eyeHalo = new T.Sprite(new T.SpriteMaterial({ map: this.tex.glow, color: 0xff6a3d, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.85 }));
      eyeHalo.scale.set(2.2, 2.2, 1); eyeHalo.position.set(0, 0.02, -0.85); g.add(eyeHalo);
      const keel = this._mesh(new T.ConeGeometry(0.22, 0.9, 6), this.M.brass); keel.position.y = -0.85; g.add(keel);
      return { group: g, ringA, ringB, eye, eyeHalo };
    }

    buildMine() {
      const g = new T.Group();
      const disc = this._mesh(new T.CylinderGeometry(1.3, 1.55, 0.55, 12), this.M.dark); disc.position.y = 0.28; g.add(disc);
      const ring = this._mesh(new T.TorusGeometry(1.32, 0.09, 6, 22), this.M.brass, false); ring.rotation.x = Math.PI / 2; ring.position.y = 0.55; g.add(ring);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const spike = this._mesh(new T.ConeGeometry(0.19, 0.95, 6), this.M.brass);
        spike.position.set(Math.cos(a) * 1.05, 0.82, Math.sin(a) * 1.05);
        spike.rotation.set(Math.cos(a) * -0.55, 0, Math.sin(a) * 0.55); g.add(spike);
      }
      const core = new T.Mesh(new T.SphereGeometry(0.3, 12, 10), this.M.glowRed); core.position.y = 0.82; g.add(core);
      const halo = new T.Sprite(new T.SpriteMaterial({ map: this.tex.glow, color: 0xff5a2a, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.85 }));
      halo.scale.set(2.4, 2.4, 1); halo.position.y = 0.95; g.add(halo);
      return { group: g, core, halo };
    }

    buildVortex() {
      const g = new T.Group();
      const N = 420;
      const geo = new T.BufferGeometry();
      const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), seed = new Float32Array(N);
      const r = rng(91);
      const cA = new T.Color(0xc98c3e), cB = new T.Color(0x7c4a18);
      for (let i = 0; i < N; i++) {
        const h = r();                       // 0 바닥 ~ 1 꼭대기
        seed[i] = r();
        const rad = (0.35 + h * h * 4.6) * (0.72 + r() * 0.36);
        const a = r() * Math.PI * 2;
        pos[i * 3] = Math.cos(a) * rad; pos[i * 3 + 1] = h * 13.5; pos[i * 3 + 2] = Math.sin(a) * rad;
        const c = cA.clone().lerp(cB, r() * 0.7);
        col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      }
      geo.setAttribute('position', new T.BufferAttribute(pos, 3));
      geo.setAttribute('color', new T.BufferAttribute(col, 3));
      const mat = new T.PointsMaterial({ size: 1.15, map: this.tex.disc, vertexColors: true, transparent: true, opacity: 0.88, depthWrite: false, sizeAttenuation: true });
      const pts = new T.Points(geo, mat); pts.frustumCulled = false; g.add(pts);
      const cone = new T.Mesh(new T.ConeGeometry(4.9, 13.5, 22, 6, true), new T.MeshBasicMaterial({ color: 0xa8743a, transparent: true, opacity: 0.24, side: T.DoubleSide, depthWrite: false }));
      cone.position.y = 6.75; g.add(cone);
      const baseRing = new T.Mesh(new T.RingGeometry(1.2, 5.2, 28), new T.MeshBasicMaterial({ color: 0xf0d090, transparent: true, opacity: 0.2, side: T.DoubleSide, depthWrite: false }));
      baseRing.rotation.x = -Math.PI / 2; baseRing.position.y = 0.25; g.add(baseRing);
      return { group: g, pts, cone, baseRing, mat };
    }

    buildPickup() {
      const m = new T.Mesh(new T.OctahedronGeometry(0.34, 0), new T.MeshStandardMaterial({ map: this.tex.brass, color: 0xffb347, emissive: 0xff8c1a, emissiveIntensity: 1.3, roughness: 0.2, metalness: 0.3, flatShading: true }));
      m.scale.set(0.72, 1.05, 0.72); m.castShadow = false;
      const halo = new T.Sprite(new T.SpriteMaterial({ map: this.tex.glow, color: 0xffc46a, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 }));
      halo.scale.set(1.7, 1.7, 1); m.add(halo);
      return m;
    }

    buildBolt() {
      const g = new T.Group();
      const c = new T.Mesh(new T.SphereGeometry(0.42, 12, 10), new T.MeshBasicMaterial({ color: 0xffb066, fog: false })); g.add(c);
      const halo = new T.Sprite(new T.SpriteMaterial({ map: this.tex.glow, color: 0xff7834, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.95 }));
      halo.scale.set(2.6, 2.6, 1); g.add(halo);
      return g;
    }

    /* ── 유적 랜드마크 (로컬 원점 = 지면, 지면 밀착 배치용) ── */
    buildArch() {
      const g = new T.Group();
      for (const sx of [-1, 1]) {
        this._place(g, this._mesh(new T.BoxGeometry(3.4, 1.3, 3.4), this.M.stoneDeep), sx * 5.6, 0.55, 0);
        this._place(g, this._mesh(new T.BoxGeometry(2.8, 0.6, 2.8), this.M.stoneWarm), sx * 5.6, 1.5, 0);
        const shaft = this._mesh(new T.CylinderGeometry(1.02, 1.24, 7.2, 10), this.M.stone); this._place(g, shaft, sx * 5.6, 5.3, 0);
        this._place(g, this._mesh(new T.BoxGeometry(2.7, 0.85, 2.7), this.M.stoneWarm), sx * 5.6, 9.2, 0);
        for (const yy of [3.1, 7.6]) {
          const band = this._mesh(new T.TorusGeometry(1.16 - (yy > 5 ? 0.06 : 0), 0.11, 6, 14), this.M.brass, false); band.rotation.x = Math.PI / 2; this._place(g, band, sx * 5.6, yy, 0);
        }
        // 세로 홈(벽면 부조)
        for (const k of [-0.5, 0, 0.5]) {
          const groove = this._mesh(new T.BoxGeometry(0.16, 6.0, 0.12), this.M.stoneDeep, false); this._place(g, groove, sx * 5.6 + k * Math.SQRT1_2 * 2, 5.2, 0.95);
        }
      }
      // 반원 아치 이맛돌
      const R = 4.55;
      for (let i = 0; i < 9; i++) {
        const a = (i / 8) * Math.PI;
        const w = this._mesh(new T.BoxGeometry(1.42, 1.05, 2.3), i % 2 ? this.M.stone : this.M.stoneWarm);
        w.position.set(Math.cos(a) * R, 9.6 + Math.sin(a) * R, 0); w.rotation.z = a - Math.PI / 2; g.add(w);
      }
      // 꼭대기 태양 문장
      const med = this._mesh(new T.TorusGeometry(1.5, 0.24, 8, 26), this.M.brass, false); med.position.set(0, 14.6, 0); g.add(med);
      const disc = new T.Mesh(new T.CircleGeometry(1.3, 24), new T.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.9, side: T.DoubleSide, fog: false })); disc.position.set(0, 14.6, 0.05); g.add(disc);
      const discB = disc.clone(); discB.position.z = -0.05; discB.rotation.y = Math.PI; g.add(discB);
      // 무너진 이맛돌 하나
      const loose = this._mesh(new T.BoxGeometry(1.4, 0.9, 2.1), this.M.stone); loose.position.set(-1.6, 0.45, 2.9); loose.rotation.set(0.1, 0.5, 0.3); g.add(loose);
      return { group: g, med, disc: [disc, discB] };
    }

    buildObelisk(seed) {
      const g = new T.Group();
      const basis = [[3.6, 0.5], [2.8, 0.5], [2.1, 0.5]];
      let yy = 0;
      for (const [w, h] of basis) { this._place(g, this._mesh(new T.BoxGeometry(w, h, w), yy === 0 ? this.M.stoneDeep : this.M.stoneWarm), 0, yy + h / 2, 0); yy += h; }
      const shaft = this._mesh(new T.CylinderGeometry(0.5, 0.95, 10.5, 4), this.M.stoneWarm); shaft.rotation.y = Math.PI / 4; this._place(g, shaft, 0, yy + 5.25, 0);
      const cap = this._mesh(new T.ConeGeometry(0.46, 1.5, 4), this.M.brass); cap.rotation.y = Math.PI / 4; this._place(g, cap, 0, yy + 11.25, 0);
      for (const h of [2.6, 6.2, 9.4]) {
        const band = this._mesh(new T.TorusGeometry(0.98 - (h - 2) * 0.035, 0.07, 6, 4), this.M.brass, false); band.rotation.set(Math.PI / 2, 0, Math.PI / 4); this._place(g, band, 0, yy + h, 0);
      }
      const glyph = new T.Mesh(new T.PlaneGeometry(1.1, 2.4), this.M.glyph.clone()); glyph.position.set(0, yy + 5.5, 0.72); glyph.rotation.x = -0.055; g.add(glyph);
      // 기울어 넘어진 짝 오벨리스크
      const br = this._mesh(new T.CylinderGeometry(0.42, 0.82, 6.5, 4), this.M.stone); br.rotation.set(0.5, 0.8, 1.15); br.position.set(5.4, 1.2, 1.2); g.add(br);
      const brCap = this._mesh(new T.ConeGeometry(0.4, 1.0, 4), this.M.brass); brCap.rotation.set(0.5, 0.8, 1.15); brCap.position.set(8.1, 2.75, 2.9); g.add(brCap);
      return { group: g, glyph };
    }

    buildAqueduct() {
      const g = new T.Group();
      const L = 46, span = 11.5;
      const piers = 5;
      for (let i = 0; i < piers; i++) {
        const z = -L / 2 + i * span;
        const h = i === piers - 1 ? 5.2 : 9.2;
        this._place(g, this._mesh(new T.BoxGeometry(2.0, h, 2.0), i % 2 ? this.M.stone : this.M.stoneWarm), 0, h / 2, z);
        this._place(g, this._mesh(new T.BoxGeometry(2.7, 0.7, 2.7), this.M.stoneWarm), 0, h - 0.35, z);
        if (i === piers - 1) break;
        const arch = this._mesh(new T.TorusGeometry(span / 2, 0.62, 8, 16, Math.PI), i % 2 ? this.M.stoneWarm : this.M.stone);
        arch.rotation.y = Math.PI / 2; this._place(g, arch, 0, 7.3, z + span / 2);
      }
      // 수로 상단 채널 (중간에 부러진 틈)
      const c1 = this._mesh(new T.BoxGeometry(2.3, 1.0, 30), this.M.stone); this._place(g, c1, 0, 13.5, -8);
      const c2 = this._mesh(new T.BoxGeometry(2.3, 1.0, 12), this.M.stoneWarm); c2.position.set(0.4, 13.1, 17); c2.rotation.set(0.12, 0, 0.05); g.add(c2);
      const lip1 = this._mesh(new T.BoxGeometry(0.45, 0.55, 30), this.M.stoneDeep); this._place(g, lip1, -1.05, 14.25, -8);
      const lip2 = this._mesh(new T.BoxGeometry(0.45, 0.55, 30), this.M.stoneDeep); this._place(g, lip2, 1.05, 14.25, -8);
      // 무너져 내린 돌무더기
      for (let i = 0; i < 5; i++) {
        const r = this._mesh(new T.DodecahedronGeometry(0.9 + (i % 3) * 0.32, 0), this.M.stoneWarm); r.position.set(-2.4 - (i % 2) * 1.4, 0.55, 9 + i * 1.25); r.rotation.set(i, i * 1.7, i * 0.6); g.add(r);
      }
      return { group: g };
    }

    buildWindTower() {
      const g = new T.Group();
      this._place(g, this._mesh(new T.CylinderGeometry(2.6, 3.0, 1.1, 14), this.M.stoneDeep), 0, 0.5, 0);
      const tower = this._mesh(new T.CylinderGeometry(1.35, 2.05, 9.2, 14), this.M.stone); this._place(g, tower, 0, 5.5, 0);
      this._place(g, this._mesh(new T.TorusGeometry(1.55, 0.2, 8, 20), this.M.brass, false), 0, 10.1, 0);
      // 사방 바람받이 판 (풍탑의 깔때기)
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + 0.35;
        const panel = this._mesh(new T.BoxGeometry(2.5, 2.9, 0.16), i % 2 ? this.M.stoneWarm : this.M.stone);
        panel.position.set(Math.cos(a) * 1.85, 11.4, Math.sin(a) * 1.85); panel.rotation.y = -a + Math.PI / 2; panel.rotation.x = 0.18; g.add(panel);
      }
      const roof = this._mesh(new T.ConeGeometry(1.7, 1.5, 14), this.M.brass); this._place(g, roof, 0, 13.35, 0);
      // 벽면 창 구멍 표현
      for (let i = 0; i < 5; i++) {
        const t = i / 4, y = 2.0 + t * 6.8, r = 2.0 - t * 0.66;
        const slot = new T.Mesh(new T.BoxGeometry(0.5, 0.9, 0.2), new T.MeshBasicMaterial({ color: 0x3a2410, fog: false }));
        slot.position.set(Math.sin(0.4) * r, y, Math.cos(0.4) * r); slot.rotation.y = 0.4; g.add(slot);
      }
      // 꼭대기 회전 풍향 바람개비
      const rotor = new T.Group();
      const rHub = this._mesh(new T.CylinderGeometry(0.14, 0.16, 0.5, 8), this.M.brass); rHub.rotation.x = Math.PI / 2; rotor.add(rHub);
      const bsh = new T.Shape(); bsh.moveTo(0, -0.08); bsh.lineTo(1.5, -0.24); bsh.lineTo(1.9, 0); bsh.lineTo(1.5, 0.24); bsh.lineTo(0, 0.1); bsh.lineTo(0, -0.08);
      const bg = new T.ExtrudeGeometry(bsh, { depth: 0.04, bevelEnabled: false });
      for (let i = 0; i < 4; i++) { const b = this._mesh(bg, this.M.brass); b.rotation.z = i * Math.PI / 2; b.rotation.x = 0.18; rotor.add(b); }
      rotor.position.set(0, 14.3, 0.0); g.add(rotor);
      const pole = this._mesh(new T.CylinderGeometry(0.07, 0.09, 1.4, 8), this.M.brass); this._place(g, pole, 0, 13.9, -0.5); rotor.position.set(0, 14.3, -1.2);
      return { group: g, rotor };
    }

    buildStatueHead() {
      const g = new T.Group();
      // 모래에 반쯤 묻힌 거대 석상 머리
      const mound = this._mesh(new T.SphereGeometry(4.6, 18, 12), this.M.stoneWarm); mound.scale.set(1.15, 0.42, 1.1); mound.position.y = -0.3; g.add(mound);
      const head = new T.Group();
      const skull = this._mesh(new T.SphereGeometry(2.25, 22, 16), this.M.stone); skull.scale.set(1.0, 1.14, 1.04); head.add(skull);
      // 네메스 관 (양옆으로 펄럭이는 머리쓰개)
      for (const sx of [-1, 1]) {
        const wing = this._mesh(new T.BoxGeometry(1.15, 3.6, 1.7), this.M.stoneWarm); wing.position.set(sx * 2.35, 0.15, 0.15); wing.rotation.z = sx * 0.2; wing.rotation.x = -0.1; head.add(wing);
        for (let k = 0; k < 4; k++) {
          const strip = this._mesh(new T.BoxGeometry(1.2, 0.34, 0.2), this.M.brass, false); strip.position.set(sx * (2.35 + k * 0.035), 1.5 - k * 0.85, 1.02); strip.rotation.z = sx * 0.2; head.add(strip);
        }
        const ear = this._mesh(new T.BoxGeometry(0.5, 0.7, 0.5), this.M.stoneWarm); ear.position.set(sx * 1.85, 0.4, -0.2); head.add(ear);
      }
      const backDress = this._mesh(new T.BoxGeometry(3.4, 3.2, 1.2), this.M.stoneWarm); backDress.position.set(0, -0.2, -1.7); backDress.rotation.x = 0.15; head.add(backDress);
      // 얼굴: 콧날·눈썹·입술·턱
      const nose = this._mesh(new T.BoxGeometry(0.52, 1.15, 0.62), this.M.stoneWarm); nose.position.set(0, 0.25, 2.05); nose.rotation.x = 0.25; head.add(nose);
      const brow = this._mesh(new T.BoxGeometry(2.25, 0.36, 0.5), this.M.stoneWarm); brow.position.set(0, 0.88, 1.92); head.add(brow);
      const lips = this._mesh(new T.BoxGeometry(1.1, 0.3, 0.42), this.M.stoneWarm); lips.position.set(0, -0.65, 2.04); head.add(lips);
      const chin = this._mesh(new T.BoxGeometry(0.95, 0.6, 0.6), this.M.stoneWarm); chin.position.set(0, -1.22, 1.86); head.add(chin);
      // 눈: 한쪽은 무너지고 다른 쪽에 물빛 보석
      const eyeL = this._mesh(new T.BoxGeometry(0.72, 0.24, 0.2), this.M.stoneDeep, false); eyeL.position.set(-0.78, 0.52, 1.96); eyeL.rotation.z = -0.12; head.add(eyeL);
      const eyeR = this._mesh(new T.BoxGeometry(0.72, 0.24, 0.2), this.M.stoneDeep, false); eyeR.position.set(0.78, 0.52, 1.96); eyeR.rotation.z = 0.12; head.add(eyeR);
      const gem = new T.Mesh(new T.OctahedronGeometry(0.19, 0), this.M.glowTeal); gem.position.set(-0.78, 0.52, 2.08); head.add(gem);
      head.position.set(0, 2.1, 0); head.rotation.set(0.24, 0.32, -0.14); g.add(head);
      return { group: g, head, gem };
    }

    buildOasis(seed) {
      const g = new T.Group();
      const r = rng(seed || 5);
      const pond = new T.Mesh(new T.CircleGeometry(5.0, 30), this.M.water); pond.rotation.x = -Math.PI / 2; pond.position.y = 0.16; g.add(pond);
      const rim = this._mesh(new T.TorusGeometry(5.25, 0.42, 8, 28), this.M.stoneWarm); rim.rotation.x = Math.PI / 2; rim.scale.z = 0.42; rim.position.y = 0.14; g.add(rim);
      // 잔잔한 물결 고리
      for (let i = 0; i < 2; i++) { const wr = new T.Mesh(new T.RingGeometry(1.3 + i * 1.5, 1.42 + i * 1.5, 26), new T.MeshBasicMaterial({ color: 0xc8fff4, transparent: true, opacity: 0.3, side: T.DoubleSide, depthWrite: false })); wr.rotation.x = -Math.PI / 2; wr.position.y = 0.18; g.add(wr); }
      const fronds = [];
      const palmCount = 5;
      for (let p = 0; p < palmCount; p++) {
        const a = (p / palmCount) * Math.PI * 2 + 0.5 + r() * 0.3;
        const rad = 6.9 + r() * 1.6;
        const px = Math.cos(a) * rad, pz = Math.sin(a) * rad;
        const palm = new T.Group();
        const lean = 0.1 + r() * 0.22, leanDir = r() * Math.PI * 2;
        let y = 0; let ox = 0, oz = 0;
        const segH = 1.15;
        for (let s = 0; s < 6; s++) {
          const r0 = 0.34 - s * 0.038, r1 = 0.34 - (s + 1) * 0.038;
          const seg = this._mesh(new T.CylinderGeometry(r1, r0, segH * 1.06, 8), this.M.palmTrunk);
          ox += Math.cos(leanDir) * lean * s * 0.14; oz += Math.sin(leanDir) * lean * s * 0.14;
          seg.position.set(ox, y + segH / 2, oz); seg.rotation.z = -Math.cos(leanDir) * lean * 0.5; seg.rotation.x = Math.sin(leanDir) * lean * 0.5; palm.add(seg);
          if (s % 2 === 0) { const ring = this._mesh(new T.TorusGeometry(r0 + 0.012, 0.028, 5, 12), this.M.palmTrunk, false); ring.rotation.x = Math.PI / 2; ring.position.set(ox, y + 0.1, oz); palm.add(ring); }
          y += segH;
        }
        const crown = new T.Group(); crown.position.set(ox, y, oz);
        const fsh = new T.Shape(); fsh.moveTo(0, 0); fsh.quadraticCurveTo(1.2, 0.55, 3.4, 0.05); fsh.quadraticCurveTo(1.6, -0.12, 0.25, -0.22); fsh.lineTo(0, 0);
        const fgeo = new T.ExtrudeGeometry(fsh, { depth: 0.045, bevelEnabled: false });
        const nf = 7;
        for (let i = 0; i < nf; i++) {
          const fa = (i / nf) * Math.PI * 2 + r() * 0.3;
          const f = this._mesh(fgeo, this.M.palm);
          f.rotation.y = fa; f.rotation.z = 0.32 + r() * 0.4; f.scale.setScalar(0.9 + r() * 0.35);
          f.position.y = 0.05; crown.add(f); fronds.push({ m: f, base: f.rotation.z, ph: r() * 6.3 });
        }
        const nuts = this._mesh(new T.SphereGeometry(0.22, 8, 6), this.M.palmTrunk); nuts.position.y = -0.15; crown.add(nuts);
        palm.add(crown); palm.position.set(px, -0.12, pz); g.add(palm);
      }
      // 갈대와 풀
      for (let i = 0; i < 7; i++) {
        const a = r() * Math.PI * 2, rad = 5.2 + r() * 2.4;
        const reed = this._mesh(new T.ConeGeometry(0.16, 1.1 + r() * 0.9, 5), this.M.palm); reed.position.set(Math.cos(a) * rad, 0.55, Math.sin(a) * rad); reed.rotation.z = (r() - 0.5) * 0.4; g.add(reed);
      }
      // 물가 바위
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.8; const rad = 5.6 + r() * 0.8;
        const rk = this._mesh(new T.DodecahedronGeometry(0.55 + r() * 0.5, 0), this.M.stoneDeep); rk.position.set(Math.cos(a) * rad, 0.25, Math.sin(a) * rad); rk.rotation.set(r() * 3, r() * 3, 0); g.add(rk);
      }
      return { group: g, fronds, pond };
    }

    buildRocks(seed) {
      const g = new T.Group();
      const r = rng(seed || 3);
      const n = 4 + Math.floor(r() * 3);
      for (let i = 0; i < n; i++) {
        const a = r() * Math.PI * 2, rad = i === 0 ? 0 : 1.6 + r() * 3.6;
        const s = i === 0 ? 2.2 + r() * 1.3 : 0.8 + r() * 1.5;
        const rk = this._mesh(new T.DodecahedronGeometry(1, 0), i % 2 ? this.M.stoneDeep : this.M.stoneWarm);
        rk.scale.set(s * (0.85 + r() * 0.4), s * (0.55 + r() * 0.45), s * (0.8 + r() * 0.4));
        rk.position.set(Math.cos(a) * rad, s * 0.24, Math.sin(a) * rad);
        rk.rotation.set(r() * 3, r() * 3, r() * 2); g.add(rk);
      }
      return { group: g };
    }

    buildLandmark(kind, seed) {
      switch (kind) {
        case 'arch': return this.buildArch();
        case 'obelisk': return this.buildObelisk(seed);
        case 'aqueduct': return this.buildAqueduct();
        case 'tower': return this.buildWindTower();
        case 'statue': return this.buildStatueHead();
        case 'oasis': return this.buildOasis(seed);
        default: return this.buildRocks(seed);
      }
    }

    /* ── 모래 거신 ── */
    _makeBoss() {
      const g = new T.Group();
      const segs = [], cores = [];
      const mBone = this.M.stone.clone(); mBone.color.setHex(0xffdcae);
      const mSand = new T.MeshStandardMaterial({ map: this.tex.stoneWarm, color: 0xd9a55e, roughness: 0.95, metalness: 0.02 });
      const mPlate = this.M.brass.clone(); mPlate.color.setHex(0xe0ac52);
      const mDark = this.M.dark.clone();
      const mCore = new T.MeshStandardMaterial({ color: 0xffd27a, emissive: 0xff8a1a, emissiveIntensity: 1.8, roughness: 0.2, metalness: 0.2 });
      const N = 9;
      for (let i = 0; i < N; i++) {
        const sg = new T.Group();
        const k = i / (N - 1);
        const rad = 3.95 - k * 2.1; // 머리 쪽이 큼
        const body = this._mesh(new T.IcosahedronGeometry(rad, 1), i % 2 ? mSand : mBone); body.scale.set(1.12, 0.92, 1.0); sg.add(body);
        // 등 위 황동 갑판 마디
        const plate = this._mesh(new T.CylinderGeometry(rad * 0.82, rad * 0.92, rad * 0.42, 8), mPlate); plate.rotation.x = Math.PI / 2; plate.position.z = -rad * 0.12; sg.add(plate);
        // 옆 갈비뼈 돌기
        for (const sx of [-1, 1]) {
          const spike = this._mesh(new T.ConeGeometry(rad * 0.2, rad * 1.0, 6), mPlate);
          spike.position.set(sx * rad * 0.95, rad * 0.35, 0); spike.rotation.z = sx * -1.05; sg.add(spike);
        }
        // 발광 균열 띠
        const crack = new T.Mesh(new T.TorusGeometry(rad * 0.99, 0.1, 6, 22), new T.MeshBasicMaterial({ color: 0xffb347, fog: false })); crack.rotation.y = Math.PI / 2; sg.add(crack);
        g.add(sg); segs.push({ g: sg, rad, body });
        if (i === 1 || i === 4 || i === 7) {
          const cg = new T.Group();
          const core = new T.Mesh(new T.SphereGeometry(rad * 0.44, 16, 12), mCore); cg.add(core);
          const rim = new T.Mesh(new T.TorusGeometry(rad * 0.58, rad * 0.11, 8, 22), mPlate); rim.rotation.x = Math.PI / 2; cg.add(rim);
          const halo = new T.Sprite(new T.SpriteMaterial({ map: this.tex.glow, color: 0xffb347, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.9 }));
          halo.scale.set(rad * 4, rad * 4, 1); cg.add(halo);
          cg.position.set(0, rad * 0.15, rad * 0.9); sg.add(cg); cores.push({ g: cg, core, halo, seg: i, rad });
        }
      }
      // 머리
      const head = new T.Group(); head.scale.setScalar(1.22);
      const skull = this._mesh(new T.IcosahedronGeometry(3.5, 1), mBone); skull.scale.set(1.08, 0.9, 1.18); head.add(skull);
      const jaw = this._mesh(new T.BoxGeometry(4.0, 1.0, 2.8), mSand); jaw.position.set(0, -2.1, 0.9); jaw.rotation.x = 0.16; head.add(jaw);
      for (const sx of [-1, 1]) {
        const tusk = this._mesh(new T.ConeGeometry(0.5, 3.4, 7), mPlate); tusk.position.set(sx * 1.7, -2.0, 2.2); tusk.rotation.set(1.25, 0, sx * -0.22); head.add(tusk);
        const eyeRim = this._mesh(new T.TorusGeometry(0.62, 0.18, 8, 20), mPlate); eyeRim.position.set(sx * 1.45, 0.7, 2.85); head.add(eyeRim);
        const eye = new T.Mesh(new T.SphereGeometry(0.46, 14, 12), new T.MeshBasicMaterial({ color: 0xffd27a, fog: false })); eye.position.set(sx * 1.45, 0.7, 2.85); head.add(eye);
      }
      // 왕관 뿔 5개
      for (let i = 0; i < 5; i++) {
        const a = (i - 2) * 0.42;
        const horn = this._mesh(new T.ConeGeometry(0.52, i === 2 ? 4.4 : 3.2, 6), mPlate);
        horn.position.set(Math.sin(a) * 2.5, 2.9 + (i === 2 ? 0.5 : 0), 0.2 - Math.abs(i - 2) * 0.3); horn.rotation.z = -a * 0.8; head.add(horn);
      }
      const brow = this._mesh(new T.TorusGeometry(1.9, 0.26, 8, 22), mPlate); brow.position.set(0, 2.0, 2.0); brow.rotation.x = 1.2; head.add(brow);
      g.add(head); segs.unshift({ g: head, rad: 3.7, body: skull, isHead: true });
      return { group: g, segs, cores, head, mCore, mPlate };
    }

    poseBoss(opts) {
      // opts: t, emerge(0..1), sway, lunge(0..1), burrow(0..1), vuln, hurt, side(+1/-1)
      const b = this.boss, t = opts.t || 0, em = Math.max(0, Math.min(1, opts.emerge === undefined ? 1 : opts.emerge));
      const S = b.group.scale.x || 1, inv = 1 / S;
      const bury = (1 - em) * (30 * inv) + (opts.burrow || 0) * (26 * inv);
      const baseY = -3.5 * inv - bury;
      const lunge = opts.lunge || 0, swayAmt = opts.sway === undefined ? 1 : opts.sway;
      const side = opts.side || 1;
      const N = b.segs.length;
      const H = 30 * inv, B = 30 * inv, L = 37 * inv;
      const spine = (k) => ({
        x: Math.sin(k * Math.PI * 0.8) * B * side + Math.sin(t * 0.95 - k * 2.8) * 3.0 * inv * k * swayAmt,
        y: Math.pow(Math.max(0, 1 - k), 1.45) * H + Math.sin(t * 1.25 - k * 3.1) * 1.1 * inv * swayAmt * (1 - k * 0.5) + lunge * 2.2 * inv * (1 - k),
        z: 23 * inv - k * L + lunge * 8 * inv * (1 - k),
      });
      const _dir = new T.Vector3(), _p = new T.Vector3(), _pn = new T.Vector3(), _fwd = new T.Vector3(0, 0, 1);
      for (let i = 0; i < N; i++) {
        const s = b.segs[i];
        const k = i / (N - 1);
        const p = spine(k);
        s.g.position.set(p.x, baseY + p.y, p.z);
        const pn = spine(Math.max(0, k - 0.06));
        const pp = spine(Math.min(1, k + 0.06));
        // 머리 쪽을 향하는 접선 (꼬리→머리)
        _dir.set(pn.x - pp.x, pn.y - pp.y, pn.z - pp.z);
        if (s.isHead) {
          // 머리는 플레이어 쪽(+Z)을 바라보며 살짝 위를 본다
          _dir.set(pn.x - p.x - 0.4 * side, pn.y - p.y + lunge * 1.2, 0.85);
        }
        _dir.normalize();
        s.g.quaternion.setFromUnitVectors(_fwd, _dir);
        if (s.isHead) {
          // 부드러운 좌우 흔들림
          s.g.rotateZ(Math.sin(t * 1.7) * 0.06);
        }
        if (opts.hurt) {
          s.g.position.x += Math.sin(t * 60 + i) * 0.22 * inv;
          s.g.position.y += Math.cos(t * 52 + i * 1.3) * 0.18 * inv;
        }
      }
      // 코어 발광 (약점 노출 시 밝게)
      const glow = opts.vuln ? 1 : 0.35;
      for (const c of b.cores) {
        c.halo.material.opacity = (0.4 + 0.55 * glow) * (0.8 + 0.2 * Math.sin(t * 5 + c.seg));
        const hs = c.rad * (2.6 + glow * 2.4 + Math.sin(t * 6 + c.seg) * 0.3) * (0.8 + 0.2 * S / 1.5);
        c.halo.scale.set(hs / S * 1.3, hs / S * 1.3, 1);
      }
      b.mCore.emissiveIntensity = 1.0 + glow * 1.1;
    }

    setZone(zone, instant) {
      const P = {
        1: { top: 0x0b49b8, horizon: 0xffb862, fog: 0xefc284, sun: 0xffe6ac, dir: 0xffdc98, hemiS: 0xffe4b6, hemiG: 0xb06f2a, exp: 0.88, fogN: 170, fogF: 520 },
        2: { top: 0x184294, horizon: 0xffa955, fog: 0xe7b070, sun: 0xffd28e, dir: 0xffd190, hemiS: 0xf2d9b6, hemiG: 0xa3652c, exp: 0.85, fogN: 135, fogF: 400 },
        3: { top: 0x0c2f78, horizon: 0xff903f, fog: 0xe49c56, sun: 0xffc070, dir: 0xffbb70, hemiS: 0xe8cbb0, hemiG: 0xa65b25, exp: 0.88, fogN: 118, fogF: 370 },
      }[zone] || null;
      if (!P) return;
      this.palTarget.top.setHex(P.top); this.palTarget.horizon.setHex(P.horizon); this.palTarget.fog.setHex(P.fog);
      this.palTarget.sun.setHex(P.sun); this.palTarget.dir.setHex(P.dir); this.palTarget.hemiS.setHex(P.hemiS); this.palTarget.hemiG.setHex(P.hemiG);
      this.targetExp = P.exp; this.targetFogN = P.fogN; this.targetFogF = P.fogF;
      if (instant) {
        for (const k of Object.keys(this.palette)) this.palette[k].copy(this.palTarget[k]);
        this.renderer.toneMappingExposure = P.exp;
        this.scene.fog.near = P.fogN; this.scene.fog.far = P.fogF;
        this._applyPalette();
      }
    }
    _applyPalette() {
      const p = this.palette;
      this.sky.material.uniforms.uTop.value.copy(p.top);
      this.sky.material.uniforms.uHorizon.value.copy(p.horizon);
      this.sky.material.uniforms.uSunCol.value.copy(p.sun);
      this.scene.fog.color.copy(p.fog);
      this.sun.color.copy(p.dir); this.hemi.color.copy(p.hemiS); this.hemi.groundColor.copy(p.hemiG);
    }
    updatePalette(dt) {
      const k = Math.min(1, dt * 1.4);
      for (const key of Object.keys(this.palette)) this.palette[key].lerp(this.palTarget[key], k);
      this.renderer.toneMappingExposure += ((this.targetExp || 1.03) - this.renderer.toneMappingExposure) * k;
      this.scene.fog.near += ((this.targetFogN || 95) - this.scene.fog.near) * k;
      this.scene.fog.far += ((this.targetFogF || 345) - this.scene.fog.far) * k;
      this._applyPalette();
    }

    setQuality(q) {
      this.quality = q;
      const R = this.renderer;
      const dpr = global.devicePixelRatio || 1;
      if (q === 'high') { R.setPixelRatio(Math.min(dpr, 2)); R.shadowMap.enabled = true; this.sun.shadow.mapSize.set(2048, 2048); this.skimmer.coreLight.visible = true; }
      else if (q === 'medium') { R.setPixelRatio(Math.min(dpr, 1.5)); R.shadowMap.enabled = true; this.sun.shadow.mapSize.set(1024, 1024); this.skimmer.coreLight.visible = true; }
      else { R.setPixelRatio(1); R.shadowMap.enabled = false; this.skimmer.coreLight.visible = false; }
      if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
      this.sun.castShadow = q !== 'low';
      R.shadowMap.needsUpdate = true;
    }

    resize(w, h) {
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      // 세로 화면에서는 시야각을 넓혀 좌우를 더 담는다
      this.camera.fov = w / h < 1 ? 74 : (w / h < 1.4 ? 68 : 62);
      this.camera.updateProjectionMatrix();
    }

    followSun(px, py, pz) {
      this.sun.position.set(px + this.sunDir.x * 130, py + this.sunDir.y * 130, pz + this.sunDir.z * 130);
      this.sun.target.position.set(px, py - 4, pz - 18);
      this.sky.position.set(px, 0, pz);
    }

    render() { this.renderer.render(this.scene, this.camera); }
  }

  World.SKINS = SKINS;
  World.DUNE = DUNE;
  global.SKINS = SKINS;
  global.DUNE = DUNE;
  global.DesertWorld = World;
})(window);
