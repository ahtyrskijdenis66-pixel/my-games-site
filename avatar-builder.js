// ============================================================
// ARCADE HUB — REALISTIC 3D AVATAR & SKIN BUILDER (Three.js)
// Clean proportions, proper hairlines/hats, flush clothing, natural face
// ============================================================
(function () {
  const DEFAULT_AVATAR = {
    body: 'athletic',
    skin: '#dfa680',
    faceShape: 'oval',
    eyes: 'normal',
    eyeCol: '#2563eb',
    brows: 'normal',
    mouth: 'smirk',
    beard: 'none',
    mark: 'none',
    hair: 'undercut',
    hairCol: '#231a15',
    hat: 'none',
    eyewear: 'none',
    outfit: 'jacket',
    outfitCol: '#1e3a8a',
    accentCol: '#f59e0b',
    pantsStyle: 'cargo',
    pantsCol: '#1f2937',
    shoes: 'sneakers',
    shoesCol: '#dc2626',
    back: 'backpack'
  };

  function getSavedAvatar() {
    try {
      if (window.PortalCore && typeof PortalCore.load === 'function') {
        const p = PortalCore.load();
        if (p && p.avatar && typeof p.avatar === 'object') {
          return Object.assign({}, DEFAULT_AVATAR, p.avatar);
        }
      }
      const raw = localStorage.getItem('arcade_hub_avatar_v1');
      if (raw) return Object.assign({}, DEFAULT_AVATAR, JSON.parse(raw));
    } catch (e) {}
    return Object.assign({}, DEFAULT_AVATAR);
  }

  function saveAvatar(cfg) {
    const clean = Object.assign({}, DEFAULT_AVATAR, cfg || {});
    try { localStorage.setItem('arcade_hub_avatar_v1', JSON.stringify(clean)); } catch (e) {}
    try {
      if (window.PortalCore && typeof PortalCore.saveAvatar === 'function') {
        PortalCore.saveAvatar(clean);
      }
    } catch (e) {}
    return clean;
  }

  function shadeHex(hex, pct) {
    let c = String(hex || '#888888').replace('#', '');
    if (c.length === 3) c = c[0]+c[0]+c[1]+c[1]+c[2]+c[2];
    const num = parseInt(c, 16);
    if (isNaN(num)) return '#888888';
    const r = Math.max(0, Math.min(255, ((num >> 16) & 255) + pct));
    const g = Math.max(0, Math.min(255, ((num >> 8) & 255) + pct));
    const b = Math.max(0, Math.min(255, (num & 255) + pct));
    return `rgb(${r},${g},${b})`;
  }

  // Deterministic PRNG for organic stubble (no spiral artifacts!)
  function makeRng(seed) {
    let s = seed >>> 0;
    return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }

  // ============================================================
  // 512x512 CLEAN REALISTIC FACE TEXTURE
  // ============================================================
  function makeFaceTexture(THREE, cfg) {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    const g = cv.getContext('2d');

    g.fillStyle = cfg.skin;
    g.fillRect(0, 0, 512, 512);

    const cx = 256;
    const warm = g.createRadialGradient(cx, 255, 25, cx, 265, 175);
    warm.addColorStop(0, 'rgba(255,235,215,0.10)');
    warm.addColorStop(1, 'rgba(40,25,18,0.08)');
    g.fillStyle = warm; g.fillRect(0, 0, 512, 512);

    [-46, 46].forEach(ox => {
      const ch = g.createRadialGradient(cx + ox, 282, 4, cx + ox, 282, 24);
      ch.addColorStop(0, 'rgba(210,95,85,0.12)');
      ch.addColorStop(1, 'rgba(210,95,85,0)');
      g.fillStyle = ch; g.beginPath(); g.arc(cx + ox, 282, 24, 0, Math.PI * 2); g.fill();
    });

    // Organic random hair stippling (zero spiral rings!)
    function drawStubbleZone(x0, y0, rx, ry, count, alpha, col, seed) {
      const rnd = makeRng(seed);
      g.save();
      g.fillStyle = col;
      for (let i = 0; i < count; i++) {
        const a = rnd() * Math.PI * 2;
        const r = Math.sqrt(rnd());
        const px = x0 + Math.cos(a) * rx * r;
        const py = y0 + Math.sin(a) * ry * r;
        g.globalAlpha = alpha * (1 - r * 0.45);
        g.fillRect(px, py, 1.8, 2.6);
      }
      g.restore();
    }

    // 1. FACIAL HAIR
    if (cfg.beard === 'stubble') {
      drawStubbleZone(cx, 342, 62, 30, 520, 0.34, cfg.hairCol, 101);
      drawStubbleZone(cx - 52, 316, 18, 26, 140, 0.28, cfg.hairCol, 202);
      drawStubbleZone(cx + 52, 316, 18, 26, 140, 0.28, cfg.hairCol, 303);
      drawStubbleZone(cx, 302, 24, 5.5, 90, 0.30, cfg.hairCol, 404);
    } else if (cfg.beard === 'full') {
      g.save();
      g.fillStyle = cfg.hairCol;
      g.globalAlpha = 0.88;
      g.beginPath();
      g.moveTo(cx - 72, 280);
      g.quadraticCurveTo(cx - 64, 310, cx - 34, 308);
      g.lineTo(cx - 26, 300);
      g.quadraticCurveTo(cx, 296, cx + 26, 300);
      g.lineTo(cx + 34, 308);
      g.quadraticCurveTo(cx + 64, 310, cx + 72, 280);
      g.quadraticCurveTo(cx + 76, 344, cx + 44, 374);
      g.quadraticCurveTo(cx, 394, cx - 44, 374);
      g.quadraticCurveTo(cx - 76, 344, cx - 72, 280);
      g.closePath();
      g.fill();
      g.fillStyle = cfg.skin; g.globalAlpha = 1.0;
      g.beginPath(); g.ellipse(cx, 316, 24, 10.5, 0, 0, Math.PI * 2); g.fill();
      g.restore();
      drawStubbleZone(cx, 350, 56, 26, 260, 0.22, '#000000', 505);
    } else if (cfg.beard === 'goatee') {
      g.save();
      g.fillStyle = cfg.hairCol; g.globalAlpha = 0.9;
      g.beginPath();
      g.moveTo(cx - 25, 325);
      g.quadraticCurveTo(cx, 333, cx + 25, 325);
      g.quadraticCurveTo(cx + 21, 358, cx, 366);
      g.quadraticCurveTo(cx - 21, 358, cx - 25, 325);
      g.closePath(); g.fill();
      g.beginPath();
      g.moveTo(cx - 23, 304);
      g.quadraticCurveTo(cx, 296, cx + 23, 304);
      g.quadraticCurveTo(cx, 304, cx - 23, 304);
      g.fill();
      g.restore();
    } else if (cfg.beard === 'mustache') {
      g.save();
      g.fillStyle = cfg.hairCol; g.globalAlpha = 0.92;
      g.beginPath();
      g.moveTo(cx, 298);
      g.quadraticCurveTo(cx - 18, 294, cx - 33, 306);
      g.quadraticCurveTo(cx - 16, 304, cx, 303);
      g.quadraticCurveTo(cx + 16, 304, cx + 33, 306);
      g.quadraticCurveTo(cx + 18, 294, cx, 298);
      g.closePath(); g.fill();
      g.restore();
    }

    // 2. NATURAL EYES
    const eyeY = 248;
    const eyeH = cfg.eyes === 'sharp' ? 7.5 : (cfg.eyes === 'wide' ? 12.0 : 9.8);
    [-33, 33].forEach((ox, idx) => {
      const ex = cx + ox;
      g.save();
      g.beginPath(); g.ellipse(ex, eyeY, 15, eyeH, 0, 0, Math.PI * 2);
      g.fillStyle = cfg.eyes === 'cyber' ? '#090e1a' : '#f1f5f9'; g.fill();
      g.clip();
      const irisCol = (cfg.eyes === 'hetero' && idx === 1) ? '#f59e0b' : cfg.eyeCol;
      g.beginPath(); g.arc(ex, eyeY, 7.4, 0, Math.PI * 2); g.fillStyle = irisCol; g.fill();
      g.lineWidth = 1.6; g.strokeStyle = 'rgba(0,0,0,0.42)'; g.stroke();
      g.beginPath(); g.arc(ex, eyeY, cfg.eyes === 'cyber' ? 2.6 : 3.6, 0, Math.PI * 2);
      g.fillStyle = cfg.eyes === 'cyber' ? '#ffffff' : '#090a0d'; g.fill();
      g.beginPath(); g.arc(ex - 2.4, eyeY - 2.2, 1.8, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,0.9)'; g.fill();
      g.fillStyle = 'rgba(15,15,20,0.20)'; g.fillRect(ex - 18, eyeY - eyeH - 2, 36, eyeH * 0.42);
      g.restore();

      g.strokeStyle = '#1b1615'; g.lineWidth = 2.6;
      g.beginPath(); g.ellipse(ex, eyeY - 0.5, 15.5, eyeH, 0, Math.PI * 1.08, Math.PI * 1.92); g.stroke();
    });

    // 3. EYEBROWS
    g.strokeStyle = cfg.hairCol; g.lineCap = 'round';
    [-1, 1].forEach(side => {
      const bx1 = cx + side * 15, bx2 = cx + side * 50;
      let by1 = 228, by2 = 227;
      g.lineWidth = cfg.brows === 'thick' ? 6.8 : 4.4;
      if (cfg.brows === 'angry') { by1 = 233; by2 = 222; }
      else if (cfg.brows === 'arched') { by1 = 228; by2 = 230; }
      g.beginPath();
      g.moveTo(bx1, by1);
      g.quadraticCurveTo(cx + side * 33, cfg.brows === 'arched' ? 218 : 224, bx2, by2);
      g.stroke();
      if (cfg.brows === 'slit' && side === 1) {
        g.strokeStyle = cfg.skin; g.lineWidth = 4;
        g.beginPath(); g.moveTo(cx + 38, 218); g.lineTo(cx + 41, 236); g.stroke();
        g.strokeStyle = cfg.hairCol;
      }
    });

    // Subtle shaded nose bridge & nostrils (clean, natural, no clown ball!)
    g.fillStyle = 'rgba(40,22,14,0.14)';
    g.beginPath(); g.ellipse(cx, 272, 6, 14, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,240,225,0.16)';
    g.beginPath(); g.ellipse(cx - 1.5, 268, 2.5, 10, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(40,22,15,0.22)';
    g.beginPath(); g.ellipse(cx - 5.5, 285, 3.2, 1.8, 0.2, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(cx + 5.5, 285, 3.2, 1.8, -0.2, 0, Math.PI * 2); g.fill();

    // 4. MOUTH
    const my = 315;
    g.strokeStyle = shadeHex(cfg.skin, -52); g.lineCap = 'round';
    if (cfg.mouth === 'neutral') {
      g.lineWidth = 3.5; g.beginPath(); g.moveTo(cx - 18, my); g.quadraticCurveTo(cx, my + 2, cx + 18, my); g.stroke();
    } else if (cfg.mouth === 'smirk') {
      g.lineWidth = 3.5; g.beginPath(); g.moveTo(cx - 16, my + 2); g.quadraticCurveTo(cx + 4, my + 2, cx + 21, my - 6); g.stroke();
    } else if (cfg.mouth === 'smile') {
      g.beginPath(); g.moveTo(cx - 21, my - 1); g.quadraticCurveTo(cx, my + 13, cx + 21, my - 1);
      g.quadraticCurveTo(cx, my + 3, cx - 21, my - 1); g.fillStyle = '#f8fafc'; g.fill();
      g.lineWidth = 2.6; g.stroke();
    } else if (cfg.mouth === 'serious') {
      g.lineWidth = 3.6; g.beginPath(); g.moveTo(cx - 19, my + 2); g.quadraticCurveTo(cx, my - 2, cx + 19, my + 2); g.stroke();
    } else {
      g.lineWidth = 3.6; g.beginPath(); g.moveTo(cx - 18, my); g.quadraticCurveTo(cx, my + 6, cx + 20, my - 3); g.stroke();
    }

    // 5. FACIAL MARKS
    if (cfg.mark === 'eye_scar') {
      g.strokeStyle = '#991b1b'; g.lineWidth = 3.0;
      g.beginPath(); g.moveTo(cx + 27, 218); g.lineTo(cx + 36, 282); g.stroke();
    } else if (cfg.mark === 'cheek_scar') {
      g.strokeStyle = '#991b1b'; g.lineWidth = 3.0;
      g.beginPath(); g.moveTo(cx - 54, 272); g.lineTo(cx - 24, 290); g.stroke();
    } else if (cfg.mark === 'freckles') {
      g.fillStyle = 'rgba(110,60,35,0.42)';
      [[-42,274],[-32,278],[-50,280],[-26,272],[42,274],[32,278],[50,280],[26,272],[-8,274],[8,274]].forEach(([fx,fy]) => {
        g.beginPath(); g.arc(cx + fx, fy, 2.0, 0, Math.PI * 2); g.fill();
      });
    } else if (cfg.mark === 'bandage') {
      g.fillStyle = '#f1e4d1'; g.fillRect(cx - 22, 267, 44, 12);
      g.strokeStyle = '#c4a882'; g.lineWidth = 1.5; g.strokeRect(cx - 22, 267, 44, 12);
      g.fillStyle = '#e2d2ba'; g.fillRect(cx - 8, 268, 16, 10);
    } else if (cfg.mark === 'tattoo') {
      g.strokeStyle = '#111827'; g.lineWidth = 2.4;
      g.beginPath(); g.moveTo(cx - 48, 268); g.lineTo(cx - 32, 278); g.lineTo(cx - 44, 286); g.stroke();
    } else if (cfg.mark === 'warpaint') {
      g.fillStyle = cfg.accentCol;
      g.fillRect(cx - 56, 266, 34, 8); g.fillRect(cx + 22, 266, 34, 8);
    }

    const tex = new THREE.CanvasTexture(cv);
    if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  // ============================================================
  // 512x512 OUTFIT TORSO TEXTURE (clean shirt V-neck, lapels, zipper, tie — NEVER sticking out!)
  // ============================================================
  function makeTorsoTexture(THREE, cfg) {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    const g = cv.getContext('2d');
    g.fillStyle = cfg.outfitCol;
    g.fillRect(0, 0, 512, 512);

    // Subtle fabric weave or armor panels
    if (cfg.outfit === 'armor') {
      g.strokeStyle = 'rgba(0,0,0,0.32)'; g.lineWidth = 4;
      for (let y = 0; y < 512; y += 64) {
        for (let x = 0; x < 512; x += 64) {
          g.strokeRect(x + 3, y + 3, 58, 58);
          g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(x + 6, y + 6, 24, 24);
        }
      }
    } else {
      g.fillStyle = 'rgba(255,255,255,0.04)';
      for (let y = 0; y < 512; y += 6) g.fillRect(0, y, 512, 2);
      g.fillStyle = 'rgba(0,0,0,0.05)';
      for (let x = 0; x < 512; x += 6) g.fillRect(x, 0, 2, 512);
    }

    // LatheGeometry UV front (+Z) is centered around u=0.5 (x=256) when rotated -PI/2
    const cx = 256;
    if (cfg.outfit === 'jacket' || cfg.outfit === 'leather') {
      // Clean inner white tee + angled lapels + metallic zipper painted flush on chest
      g.fillStyle = '#f1f5f9';
      g.beginPath(); g.moveTo(cx - 42, 40); g.lineTo(cx + 42, 40); g.lineTo(cx + 26, 460); g.lineTo(cx - 26, 460); g.closePath(); g.fill();
      g.fillStyle = cfg.outfit === 'leather' ? '#11151d' : cfg.accentCol;
      g.beginPath(); g.moveTo(cx - 42, 40); g.lineTo(cx - 72, 130); g.lineTo(cx - 32, 240); g.lineTo(cx - 30, 40); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(cx + 42, 40); g.lineTo(cx + 72, 130); g.lineTo(cx + 32, 240); g.lineTo(cx + 30, 40); g.closePath(); g.fill();
      g.strokeStyle = '#94a3b8'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(cx - 32, 80); g.lineTo(cx - 24, 460); g.moveTo(cx + 32, 80); g.lineTo(cx + 24, 460); g.stroke();
    } else if (cfg.outfit === 'suit') {
      g.fillStyle = '#f8fafc';
      g.beginPath(); g.moveTo(cx - 46, 30); g.lineTo(cx + 46, 30); g.lineTo(cx, 250); g.closePath(); g.fill();
      g.fillStyle = cfg.accentCol;
      g.beginPath(); g.moveTo(cx - 12, 45); g.lineTo(cx + 12, 45); g.lineTo(cx + 16, 220); g.lineTo(cx, 255); g.lineTo(cx - 16, 220); g.closePath(); g.fill();
    } else if (cfg.outfit === 'hoodie') {
      // Front pocket + drawstrings
      g.fillStyle = cfg.accentCol;
      g.beginPath(); g.moveTo(cx - 64, 300); g.lineTo(cx + 64, 300); g.lineTo(cx + 80, 420); g.lineTo(cx - 80, 420); g.closePath(); g.fill();
      g.strokeStyle = '#f8fafc'; g.lineWidth = 6;
      g.beginPath(); g.moveTo(cx - 20, 60); g.lineTo(cx - 22, 195); g.moveTo(cx + 20, 60); g.lineTo(cx + 22, 195); g.stroke();
    } else if (cfg.outfit === 'jersey') {
      g.fillStyle = cfg.accentCol; g.fillRect(0, 180, 512, 56);
    }

    const t = new THREE.CanvasTexture(cv);
    if (THREE.sRGBEncoding) t.encoding = THREE.sRGBEncoding;
    return t;
  }

  function makePantsTex(THREE, baseHex) {
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128;
    const g = cv.getContext('2d');
    g.fillStyle = baseHex; g.fillRect(0, 0, 128, 128);
    g.fillStyle = 'rgba(255,255,255,0.04)';
    for (let y = 0; y < 128; y += 4) g.fillRect(0, y, 128, 1);
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2);
    return t;
  }

  // ============================================================
  // BUILD CLEAN, PROPORTIONAL 3D CHARACTER
  // ============================================================
  function buildCharacter(THREE, customCfg, opts) {
    const cfg = Object.assign({}, DEFAULT_AVATAR, customCfg || getSavedAvatar());
    const o = opts || {};
    const root = new THREE.Group();
    const charG = new THREE.Group();
    if (o.faceNegZ) charG.rotation.y = Math.PI;
    root.add(charG);

    const bodyMap = {
      standard: { w: 1.00, d: 1.00, arm: 1.00, leg: 1.00 },
      athletic: { w: 1.10, d: 1.04, arm: 1.06, leg: 1.03 },
      slim:     { w: 0.88, d: 0.88, arm: 0.88, leg: 0.90 },
      heavy:    { w: 1.22, d: 1.16, arm: 1.14, leg: 1.12 }
    };
    const bp = bodyMap[cfg.body] || bodyMap.standard;

    const isMetal = (cfg.skin === '#94a3b8' || cfg.skin === '#38bdf8');
    const skinMat   = new THREE.MeshStandardMaterial({ color: cfg.skin, roughness: isMetal ? 0.28 : 0.68, metalness: isMetal ? 0.72 : 0.04 });
    const faceMat   = new THREE.MeshStandardMaterial({ map: makeFaceTexture(THREE, cfg), roughness: isMetal ? 0.3 : 0.68, metalness: isMetal ? 0.65 : 0.04 });
    const hairMat   = new THREE.MeshStandardMaterial({ color: cfg.hairCol, roughness: 0.82 });
    const torsoMat  = new THREE.MeshStandardMaterial({ map: makeTorsoTexture(THREE, cfg), roughness: cfg.outfit === 'armor' ? 0.3 : (cfg.outfit === 'leather' ? 0.42 : 0.76), metalness: cfg.outfit === 'armor' ? 0.68 : (cfg.outfit === 'leather' ? 0.2 : 0.05) });
    const outfitMat = new THREE.MeshStandardMaterial({ color: cfg.outfitCol, roughness: cfg.outfit === 'armor' ? 0.3 : 0.76, metalness: cfg.outfit === 'armor' ? 0.68 : 0.05 });
    const accentMat = new THREE.MeshStandardMaterial({ color: cfg.accentCol, emissive: cfg.accentCol, emissiveIntensity: cfg.outfit === 'armor' ? 0.38 : 0.12, roughness: 0.38, metalness: 0.38 });
    const pantsMat  = new THREE.MeshStandardMaterial({ map: makePantsTex(THREE, cfg.pantsCol), roughness: 0.82 });
    const shoesMat  = new THREE.MeshStandardMaterial({ color: cfg.shoesCol, roughness: 0.48, metalness: cfg.shoes === 'cyber' ? 0.4 : 0.08 });
    const darkMat   = new THREE.MeshStandardMaterial({ color: 0x131720, roughness: 0.44, metalness: 0.4 });
    const whiteMat  = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.5 });
    const steelMat  = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.25, metalness: 0.85 });

    // ==================== 1. TORSO ====================
    const torsoG = new THREE.Group();
    torsoG.position.y = 0.86;
    charG.add(torsoG);

    const lathePts = [
      new THREE.Vector2(0.01, 0.00),
      new THREE.Vector2(0.155, 0.02),
      new THREE.Vector2(0.162, 0.10),
      new THREE.Vector2(0.142, 0.22),
      new THREE.Vector2(0.178, 0.40),
      new THREE.Vector2(0.188, 0.52),
      new THREE.Vector2(0.122, 0.58),
      new THREE.Vector2(0.066, 0.60)
    ];
    const torsoMesh = new THREE.Mesh(new THREE.LatheGeometry(lathePts, 24), torsoMat);
    torsoMesh.rotation.y = -Math.PI / 2; // align front texture (+Z)
    torsoMesh.scale.set(0.68 * bp.d, 1.0, 1.08 * bp.w); // swapped X/Z because rotated -PI/2
    torsoMesh.castShadow = true;
    torsoG.add(torsoMesh);

    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.162 * bp.w, 0.165 * bp.w, 0.052, 20), darkMat);
    belt.scale.set(1.04, 1, 0.72 * bp.d / bp.w); belt.position.y = 0.075; torsoG.add(belt);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.044, 0.022), steelMat);
    buckle.position.set(0, 0.075, 0.122 * bp.d); torsoG.add(buckle);

    const chestZ = 0.126 * bp.d;
    if (cfg.outfit === 'hoodie') {
      const hood = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.036, 10, 20), outfitMat);
      hood.rotation.x = Math.PI / 2.2; hood.position.set(0, 0.56, -0.04); torsoG.add(hood);
    } else if (cfg.outfit === 'armor') {
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.28 * bp.w, 0.22, 0.045), outfitMat);
      plate.position.set(0, 0.42, chestZ - 0.005); torsoG.add(plate);
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.02, 16).rotateX(Math.PI / 2), accentMat);
      core.position.set(0, 0.43, chestZ + 0.018); torsoG.add(core);
    } else if (cfg.outfit === 'tactical') {
      [-0.072, 0, 0.072].forEach(px => {
        const mag = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.10, 0.032), accentMat);
        mag.position.set(px, 0.25, chestZ + 0.012); torsoG.add(mag);
      });
    }

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.068, 0.12, 14), skinMat);
    neck.position.y = 1.48; charG.add(neck);

    // ==================== 2. HEAD, HAIR & HEADGEAR (PROPER HIGH HAIRLINES!) ====================
    const headG = new THREE.Group();
    headG.position.y = 1.63;
    charG.add(headG);

    const fScale = {
      oval:     [0.94, 1.07, 0.96],
      sculpted: [0.98, 1.08, 0.98],
      strong:   [1.04, 1.04, 0.98],
      narrow:   [0.86, 1.11, 0.94]
    }[cfg.faceShape] || [0.94, 1.07, 0.96];

    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.138, 28, 24), faceMat);
    headMesh.rotation.y = -Math.PI / 2;
    headMesh.scale.set(fScale[0], fScale[1], fScale[2]);
    headMesh.castShadow = true;
    headG.add(headMesh);

    // Subtle 3D ears
    [-1, 1].forEach(s => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.023, 10, 8), skinMat);
      ear.scale.set(0.4, 1.12, 0.75);
      ear.position.set(s * 0.132 * fScale[0], -0.005, 0.0);
      headG.add(ear);
    });

    // Helper: clean hair cap tilted backward so forehead & eyebrows are ALWAYS 100% visible!
    function addHairCap(r, thetaLen) {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14, 0, Math.PI * 2, 0, thetaLen), hairMat);
      cap.scale.set(fScale[0], 1.04, fScale[2]);
      cap.position.set(0, 0.024, -0.014);
      cap.rotation.x = -0.34; // tilted back off the forehead!
      headG.add(cap);
      return cap;
    }

    if (cfg.hair === 'short') {
      addHairCap(0.146, Math.PI * 0.48);
    } else if (cfg.hair === 'undercut') {
      addHairCap(0.144, Math.PI * 0.45);
      const wave = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 12), hairMat);
      wave.scale.set(0.92, 0.45, 1.35); wave.position.set(0.012, 0.145, 0.01); wave.rotation.x = -0.14;
      headG.add(wave);
    } else if (cfg.hair === 'spiky') {
      addHairCap(0.144, Math.PI * 0.46);
      for (let i = 0; i < 8; i++) {
        const sp = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.095, 7), hairMat);
        const a = (i / 8) * Math.PI * 2;
        sp.position.set(Math.cos(a) * 0.065, 0.16, Math.sin(a) * 0.065 - 0.015);
        sp.rotation.z = -Math.cos(a) * 0.35; sp.rotation.x = Math.sin(a) * 0.35;
        headG.add(sp);
      }
    } else if (cfg.hair === 'mohawk') {
      for (let i = -3; i <= 3; i++) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.095 - Math.abs(i) * 0.01, 0.044), hairMat);
        fin.position.set(0, 0.158 - Math.abs(i) * 0.012, i * 0.036 - 0.01);
        fin.rotation.x = i * 0.14; headG.add(fin);
      }
    } else if (cfg.hair === 'long') {
      addHairCap(0.148, Math.PI * 0.50);
      for (let i = -2; i <= 2; i++) {
        const lock = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.028, 0.30, 8), hairMat);
        lock.position.set(i * 0.052, -0.06, -0.105 + Math.abs(i) * 0.018); lock.rotation.x = 0.08;
        headG.add(lock);
      }
    } else if (cfg.hair === 'ponytail') {
      addHairCap(0.146, Math.PI * 0.49);
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.009, 6, 12), accentMat);
      band.position.set(0, 0.05, -0.14); headG.add(band);
      const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.014, 0.24, 10), hairMat);
      tail.position.set(0, -0.05, -0.165); tail.rotation.x = 0.28; headG.add(tail);
    } else if (cfg.hair === 'bob') {
      addHairCap(0.150, Math.PI * 0.52);
      [-1, 1].forEach(s => {
        const side = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 10), hairMat);
        side.scale.set(0.55, 1.55, 1.15); side.position.set(s * 0.125, -0.01, -0.025); headG.add(side);
      });
      const backB = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 12), hairMat);
      backB.scale.set(1.05, 1.05, 0.72); backB.position.set(0, 0.0, -0.065); headG.add(backB);
    } else if (cfg.hair === 'afro') {
      const af = new THREE.Mesh(new THREE.SphereGeometry(0.185, 20, 16), hairMat);
      af.position.set(0, 0.085, -0.048); headG.add(af); // shifted UP & BACK so face is 100% clear!
    }

    // 7 Eyewear & Masks
    if (cfg.eyewear === 'aviators') {
      [-0.043, 0.043].forEach(gx => {
        const lens = new THREE.Mesh(new THREE.SphereGeometry(0.034, 12, 10), darkMat);
        lens.scale.set(1.12, 0.88, 0.22); lens.position.set(gx, 0.014, 0.132); headG.add(lens);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.004, 6, 16), steelMat);
        rim.scale.set(1.12, 0.88, 1); rim.position.set(gx, 0.014, 0.135); headG.add(rim);
      });
      const br = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.006, 0.008), steelMat);
      br.position.set(0, 0.024, 0.136); headG.add(br);
    } else if (cfg.eyewear === 'visor') {
      const v = new THREE.Mesh(new THREE.CylinderGeometry(0.146, 0.146, 0.058, 20, 1, true, -Math.PI * 0.36, Math.PI * 0.72), accentMat);
      v.position.set(0, 0.018, 0.008); headG.add(v);
    } else if (cfg.eyewear === 'mask') {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.136, 0.124, 0.098, 16), darkMat);
      m.position.set(0, -0.056, 0.016); headG.add(m);
    } else if (cfg.eyewear === 'round') {
      [-0.043, 0.043].forEach(gx => {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.005, 8, 18), accentMat);
        rim.position.set(gx, 0.018, 0.136); headG.add(rim);
      });
      const br = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.006, 0.006), accentMat);
      br.position.set(0, 0.02, 0.136); headG.add(br);
    } else if (cfg.eyewear === 'respirator') {
      const cup = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), darkMat);
      cup.position.set(0, -0.058, 0.112); headG.add(cup);
      [-0.058, 0.058].forEach(fx => {
        const flt = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.027, 0.038, 10).rotateX(Math.PI / 2), accentMat);
        flt.position.set(fx, -0.064, 0.13); headG.add(flt);
      });
    } else if (cfg.eyewear === 'eyepatch') {
      const pt = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.026, 0.012, 12).rotateX(Math.PI / 2), darkMat);
      pt.position.set(0.043, 0.018, 0.134); headG.add(pt);
      const st = new THREE.Mesh(new THREE.TorusGeometry(0.141, 0.006, 6, 20), darkMat);
      st.rotation.x = Math.PI / 2; st.rotation.z = 0.22; st.position.y = 0.024; headG.add(st);
    }

    // 7 Headgear Models (ALL sitting cleanly ABOVE eyebrows!)
    if (cfg.hat === 'cap') {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.148, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.46), accentMat);
      dome.position.set(0, 0.042, -0.008); dome.rotation.x = -0.18; headG.add(dome);
      const brim = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.014, 0.14), darkMat);
      brim.position.set(0, 0.072, 0.135); brim.rotation.x = 0.12; headG.add(brim);
    } else if (cfg.hat === 'beanie') {
      const bn = new THREE.Mesh(new THREE.SphereGeometry(0.152, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.48), accentMat);
      bn.position.set(0, 0.046, -0.01); bn.rotation.x = -0.22; headG.add(bn);
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.142, 0.020, 8, 20).rotateX(Math.PI / 2), outfitMat);
      cuff.position.set(0, 0.068, -0.008); cuff.rotation.x = Math.PI / 2 - 0.22; headG.add(cuff);
    } else if (cfg.hat === 'helmet') {
      const hm = new THREE.Mesh(new THREE.SphereGeometry(0.158, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.48), darkMat);
      hm.position.set(0, 0.044, -0.008); hm.rotation.x = -0.18; headG.add(hm);
      [-0.036, 0.036].forEach(nx => {
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.075, 10).rotateX(Math.PI / 2), steelMat);
        tube.position.set(nx, 0.125, 0.135); headG.add(tube);
        const lens = new THREE.Mesh(new THREE.CircleGeometry(0.016, 10), accentMat);
        lens.position.set(nx, 0.125, 0.174); headG.add(lens);
      });
    } else if (cfg.hat === 'crown') {
      const gM = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xb45309, emissiveIntensity: 0.35, metalness: 0.88, roughness: 0.18 });
      const bC = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.112, 0.052, 16), gM); bC.position.y = 0.132; headG.add(bC);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const p = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.065, 4), gM);
        p.position.set(Math.cos(a) * 0.102, 0.182, Math.sin(a) * 0.102); headG.add(p);
      }
    } else if (cfg.hat === 'fedora') {
      const br = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.016, 20), darkMat); br.position.y = 0.095; headG.add(br);
      const cr = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.135, 0.105, 16), darkMat); cr.position.y = 0.148; headG.add(cr);
      const rb = new THREE.Mesh(new THREE.CylinderGeometry(0.137, 0.137, 0.022, 16), accentMat); rb.position.y = 0.11; headG.add(rb);
    } else if (cfg.hat === 'headphones') {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.156, 0.016, 8, 22, Math.PI), darkMat); band.position.y = 0.032; headG.add(band);
      [-0.152, 0.152].forEach(hx => {
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.038, 14).rotateZ(Math.PI / 2), accentMat);
        cup.position.set(hx, 0.008, 0); headG.add(cup);
      });
    }

    // ==================== 3. BACK ACCESSORIES ====================
    let capeMesh = null;
    const backZ = -0.135 * bp.d;
    if (cfg.back === 'backpack') {
      const bpG = new THREE.Group(); bpG.position.set(0, 0.34, backZ - 0.07);
      const pack = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.34, 12), darkMat);
      pack.scale.set(1.1, 1, 0.62); bpG.add(pack);
      const pock = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.13, 0.045), accentMat);
      pock.position.set(0, -0.05, -0.08); bpG.add(pock);
      torsoG.add(bpG);
    } else if (cfg.back === 'cape') {
      capeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.38 * bp.w, 0.80, 0.02), accentMat);
      capeMesh.position.set(0, 0.16, backZ - 0.035); capeMesh.rotation.x = 0.14; torsoG.add(capeMesh);
    } else if (cfg.back === 'jetpack') {
      const jp = new THREE.Group(); jp.position.set(0, 0.36, backZ - 0.075);
      [-0.08, 0.08].forEach(jx => {
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.06, 0.35, 14), steelMat); tank.position.x = jx; jp.add(tank);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 8), darkMat); cap.position.set(jx, 0.175, 0); jp.add(cap);
        const noz = new THREE.Mesh(new THREE.ConeGeometry(0.046, 0.095, 12), accentMat); noz.position.set(jx, -0.20, 0); jp.add(noz);
      });
      torsoG.add(jp);
    } else if (cfg.back === 'wings') {
      [-1, 1].forEach(s => {
        for (let f = 0; f < 3; f++) {
          const ft = new THREE.Mesh(new THREE.BoxGeometry(0.44 - f * 0.08, 0.07, 0.02), f === 0 ? accentMat : steelMat);
          ft.position.set(s * (0.25 - f * 0.02), 0.44 - f * 0.09, backZ - 0.045);
          ft.rotation.z = s * (0.35 - f * 0.18); ft.rotation.y = -s * 0.32; torsoG.add(ft);
        }
      });
    } else if (cfg.back === 'katana') {
      const sc = new THREE.Group(); sc.position.set(0, 0.34, backZ - 0.045); sc.rotation.z = -0.62;
      sc.add(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.016, 0.90, 10), darkMat));
      const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.21, 10), accentMat); hilt.position.y = 0.55; sc.add(hilt);
      const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.018, 12), steelMat); tsuba.position.y = 0.44; sc.add(tsuba);
      torsoG.add(sc);
    } else if (cfg.back === 'skateboard') {
      const sk = new THREE.Group(); sk.position.set(0, 0.34, backZ - 0.045); sk.rotation.z = 0.22;
      sk.add(new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.74, 0.024), accentMat));
      [-0.21, 0.21].forEach(wy => {
        [-0.075, 0.075].forEach(wx => {
          const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.028, 10).rotateZ(Math.PI / 2), whiteMat);
          wh.position.set(wx, wy, -0.032); sk.add(wh);
        });
      });
      torsoG.add(sk);
    }

    // ==================== 4. ARMS (TUCKED SHOULDERS, NO FLOATING BALLS!) ====================
    const shortSlv = (cfg.outfit === 'jersey');
    function makeArm(side) {
      const ag = new THREE.Group();
      ag.position.set(side * (0.192 * bp.w), 1.38, 0);
      const sh = new THREE.Mesh(new THREE.SphereGeometry(0.052 * bp.arm, 12, 10), outfitMat); ag.add(sh);
      const up = new THREE.Mesh(new THREE.CylinderGeometry(0.050 * bp.arm, 0.044 * bp.arm, 0.27, 12), outfitMat);
      up.position.y = -0.14; ag.add(up);
      const elb = new THREE.Mesh(new THREE.SphereGeometry(0.043 * bp.arm, 10, 8), shortSlv ? skinMat : outfitMat);
      elb.position.y = -0.275; ag.add(elb);
      const lo = new THREE.Mesh(new THREE.CylinderGeometry(0.042 * bp.arm, 0.034 * bp.arm, 0.25, 12), shortSlv ? skinMat : outfitMat);
      lo.position.y = -0.40; ag.add(lo);
      if (side === -1) {
        const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.037 * bp.arm, 0.037 * bp.arm, 0.03, 10), accentMat);
        cuff.position.y = -0.50; ag.add(cuff);
      }
      const hMat = (cfg.outfit === 'armor' || cfg.outfit === 'tactical') ? darkMat : skinMat;
      const palm = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), hMat);
      palm.scale.set(0.75, 1.12, 0.92); palm.position.y = -0.56; ag.add(palm);
      return ag;
    }
    const armL = makeArm(-1), armR = makeArm(1);
    charG.add(armL, armR);

    // ==================== 5. LEGS & CLEAN FITTED SHOES ====================
    function makeLeg(side) {
      const lg = new THREE.Group();
      lg.position.set(side * (0.10 * bp.w), 0.88, 0);
      const hip = new THREE.Mesh(new THREE.SphereGeometry(0.072 * bp.leg, 12, 10), pantsMat); lg.add(hip);
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.072 * bp.leg, 0.056 * bp.leg, 0.40, 14), pantsMat);
      thigh.position.y = -0.20; lg.add(thigh);
      if (cfg.pantsStyle === 'cargo') {
        const pk = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.11, 0.085), pantsMat);
        pk.position.set(side * 0.064 * bp.leg, -0.22, 0); lg.add(pk);
      } else if (cfg.pantsStyle === 'sport') {
        const st = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.72, 0.022), accentMat);
        st.position.set(side * 0.062 * bp.leg, -0.38, 0); lg.add(st);
      }
      const knee = new THREE.Mesh(new THREE.SphereGeometry(0.055 * bp.leg, 10, 8), cfg.pantsStyle === 'tactical' ? darkMat : pantsMat);
      knee.position.set(0, -0.41, cfg.pantsStyle === 'tactical' ? 0.01 : 0); lg.add(knee);
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.054 * bp.leg, 0.043 * bp.leg, 0.37, 14), cfg.shoes === 'boots' ? shoesMat : pantsMat);
      shin.position.y = -0.60; lg.add(shin);

      // Fitted, clean sneakers/boots (sole matches upper width — no white skis!)
      const shoeG = new THREE.Group(); shoeG.position.set(0, -0.82, 0.025);
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.048 * bp.leg, 0.052 * bp.leg, 0.13, 12).rotateX(Math.PI / 2), shoesMat);
      upper.position.set(0, 0.022, 0.01); shoeG.add(upper);
      const toe = new THREE.Mesh(new THREE.SphereGeometry(0.050 * bp.leg, 12, 10), shoesMat);
      toe.scale.set(1.0, 0.72, 1.15); toe.position.set(0, 0.014, 0.078); shoeG.add(toe);
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.098 * bp.leg, 0.024, 0.21), cfg.shoes === 'cyber' ? accentMat : whiteMat);
      sole.position.set(0, -0.020, 0.022); shoeG.add(sole);
      lg.add(shoeG);
      return lg;
    }
    const legL = makeLeg(-1), legR = makeLeg(1);
    charG.add(legL, legR);

    return { group: root, inner: charG, head: headG, torso: torsoG, armL, armR, legL, legR, cape: capeMesh, cfg };
  }

  function buildFirstPersonArms(THREE, customCfg) {
    const cfg = Object.assign({}, DEFAULT_AVATAR, customCfg || getSavedAvatar());
    const shortSlv = (cfg.outfit === 'jersey');
    const sleeveMat = new THREE.MeshStandardMaterial({ color: shortSlv ? cfg.skin : cfg.outfitCol, roughness: 0.72 });
    const bandMat   = new THREE.MeshStandardMaterial({ color: cfg.accentCol, emissive: cfg.accentCol, emissiveIntensity: 0.2, roughness: 0.4 });
    const handMat   = new THREE.MeshStandardMaterial({ color: (cfg.outfit === 'armor' || cfg.outfit === 'tactical') ? '#18181b' : cfg.skin, roughness: 0.62 });

    const group = new THREE.Group();
    function mk(side) {
      const g = new THREE.Group();
      const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.048, 0.34, 12).rotateX(Math.PI / 2), sleeveMat);
      fore.position.z = 0.08; g.add(fore);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.039, 0.039, 0.028, 12).rotateX(Math.PI / 2), bandMat);
      band.position.z = -0.055; g.add(band);
      const palm = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), handMat);
      palm.scale.set(0.92, 0.52, 1.15); palm.position.z = -0.115; g.add(palm);
      for (let f = 0; f < 4; f++) {
        const fg = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.009, 0.06, 6).rotateX(Math.PI / 2), handMat);
        fg.position.set((f - 1.5) * 0.018, -0.004, -0.165); g.add(fg);
      }
      const th = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.010, 0.052, 6).rotateX(Math.PI / 2), handMat);
      th.position.set(-side * 0.038, -0.004, -0.135); th.rotation.y = side * 0.42; g.add(th);
      g.position.set(side * 0.28, -0.34, -0.36);
      return g;
    }
    const armL = mk(-1), armR = mk(1);
    group.add(armL, armR);
    return { group, armL, armR };
  }

  function buildDriverBust(THREE, customCfg) {
    const av = buildCharacter(THREE, customCfg, { faceNegZ: true });
    av.legL.visible = false; av.legR.visible = false;
    av.armL.rotation.x = 1.05; av.armL.rotation.z = -0.18;
    av.armR.rotation.x = 1.05; av.armR.rotation.z = 0.18;
    av.group.scale.setScalar(0.62);
    return av;
  }

  
  function renderSkinPortrait(el, cfg, size) {
    if (!el) return;
    const px = size || 42;
    try {
      const snap = localStorage.getItem('arcade_hub_skin_photo_v1');
      if (snap && snap.startsWith('data:image/png')) {
        el.style.width = px + 'px';
        el.style.height = px + 'px';
        el.style.padding = '0';
        el.style.overflow = 'hidden';
        el.style.borderRadius = '10px';
        el.style.border = '2px solid var(--accent)';
        el.innerHTML = `<img src="${snap}" alt="Скин" style="width:100%;height:100%;object-fit:cover;display:block;">`;
        return;
      }
    } catch (e) {}
    const c = Object.assign({}, DEFAULT_AVATAR, cfg || {});
    const hatBadge = c.hat && c.hat !== 'none' ? '🎩' : (c.eyewear && c.eyewear !== 'none' ? '🕶️' : '');
    el.style.width = px + 'px';
    el.style.height = px + 'px';
    el.style.padding = '0';
    el.style.overflow = 'hidden';
    el.style.position = 'relative';
    el.style.borderRadius = '10px';
    el.style.background = `linear-gradient(155deg, ${c.outfitCol || '#1e3a8a'} 0%, #0f172a 75%)`;
    el.style.border = `2px solid ${c.accentCol || 'var(--accent)'}`;
    el.innerHTML = `
      <svg viewBox="0 0 64 64" width="${px}" height="${px}" style="display:block;">
        <path d="M10 62 C10 47, 20 41, 32 41 C44 41, 54 47, 54 62 Z" fill="${c.outfitCol || '#1e3a8a'}"/>
        <path d="M24 41 L32 52 L40 41 Z" fill="${c.accentCol || '#f59e0b'}"/>
        <rect x="27" y="34" width="10" height="9" rx="3" fill="${shadeHex(c.skin || '#dfa680', -16)}"/>
        <ellipse cx="32" cy="25" rx="13" ry="15" fill="${c.skin || '#dfa680'}"/>
        <circle cx="27" cy="24" r="2.2" fill="#0b0e14"/>
        <circle cx="37" cy="24" r="2.2" fill="#0b0e14"/>
        <circle cx="27.7" cy="23.3" r="0.8" fill="#ffffff"/>
        <circle cx="37.7" cy="23.3" r="0.8" fill="#ffffff"/>
        ${c.hat && c.hat !== 'none'
          ? `<path d="M16 20 C17 9, 47 9, 48 20 Z" fill="${c.accentCol || '#f59e0b'}"/><rect x="13" y="18" width="38" height="4" rx="2" fill="${c.outfitCol || '#1e3a8a'}"/>`
          : `<path d="M18 21 C18 10, 46 10, 46 21 C42 15, 22 15, 18 21 Z" fill="${c.hairCol || '#231a15'}"/>`
        }
        ${c.eyewear && c.eyewear !== 'none'
          ? `<rect x="21" y="21" width="9" height="6" rx="2" fill="rgba(15,23,42,0.75)" stroke="#38bdf8" stroke-width="1.4"/><rect x="34" y="21" width="9" height="6" rx="2" fill="rgba(15,23,42,0.75)" stroke="#38bdf8" stroke-width="1.4"/><line x1="30" y1="24" x2="34" y2="24" stroke="#38bdf8" stroke-width="1.4"/>`
          : ''
        }
        <path d="M27 32 Q32 35.5 37 32" stroke="#5c2d1e" stroke-width="1.8" fill="none" stroke-linecap="round"/>
      </svg>
      ${hatBadge ? `<span style="position:absolute;right:2px;bottom:1px;font-size:11px;line-height:1;filter:drop-shadow(0 1px 2px rgba(0,0,0,0.8));">${hatBadge}</span>` : ''}
    `;
  }

  window.AvatarBuilder = { DEFAULT_AVATAR, getSavedAvatar, saveAvatar, renderSkinPortrait, buildCharacter, buildFirstPersonArms, buildDriverBust };
})();
