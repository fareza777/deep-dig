import * as THREE from 'three';

// World props: sky, ground, home warehouse, signage and low-poly scenery.
// The warehouse is a wide open-fronted workshop with a glass skylight roof,
// so the bins, counter and bench stay visible from the plot.

const box = (w, h, d, color, opts = {}) => {
  const mat = new THREE.MeshLambertMaterial({ color, flatShading: true });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  if (opts.x !== undefined) mesh.position.set(opts.x, opts.y, opts.z);
  return mesh;
};

function canvasTexture(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function woodTexture() {
  const tex = canvasTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#c99356';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) {
      ctx.fillStyle = y % 32 === 0 ? 'rgba(255,235,200,0.16)' : 'rgba(120,78,36,0.12)';
      ctx.fillRect(0, y, w, 15);
      ctx.fillStyle = 'rgba(96,60,26,0.45)';
      ctx.fillRect(0, y + 15, w, 2);
    }
    ctx.strokeStyle = 'rgba(110,70,30,0.18)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 26; i++) {
      const y = Math.random() * h;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(w * 0.3, y + 4, w * 0.6, y - 4, w, y + 1);
      ctx.stroke();
    }
  });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function floorTexture() {
  const tex = canvasTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#b1814b';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) {
      for (let x = 0; x < w; x += 64) {
        ctx.fillStyle = (x / 64 + y / 32) % 2 === 0 ? 'rgba(255,225,180,0.12)' : 'rgba(90,55,22,0.13)';
        ctx.fillRect(x + ((y / 32) % 2) * 32, y, 62, 30);
      }
    }
    ctx.strokeStyle = 'rgba(74,44,18,0.45)';
    ctx.lineWidth = 2;
    for (let y = 0; y <= h; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function rugTexture() {
  return canvasTexture(160, 120, (ctx, w, h) => {
    ctx.fillStyle = '#b8443a';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#f0d9a8';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.lineWidth = 3;
    ctx.strokeRect(22, 22, w - 44, h - 44);
    ctx.fillStyle = '#e8bf6a';
    ctx.beginPath();
    ctx.moveTo(w / 2, 38);
    ctx.lineTo(w - 40, h / 2);
    ctx.lineTo(w / 2, h - 38);
    ctx.lineTo(40, h / 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#7d2a26';
    ctx.beginPath();
    ctx.moveTo(w / 2, 58);
    ctx.lineTo(w - 64, h / 2);
    ctx.lineTo(w / 2, h - 58);
    ctx.lineTo(64, h / 2);
    ctx.closePath();
    ctx.fill();
  });
}

function makeSignTexture(text, sub = '', bg = '#2a2318', fg = '#f6efdf', subColor = '#ffb703') {
  return canvasTexture(512, 160, (ctx, w, h) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.fillStyle = fg;
    ctx.font = 'bold 62px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, sub ? 60 : 82);
    if (sub) {
      ctx.fillStyle = subColor;
      ctx.font = 'bold 28px "Trebuchet MS", sans-serif';
      ctx.fillText(sub, w / 2, 114);
    }
  });
}

function signBoard(text, sub, width = 3.2, height = 1, bg, fg) {
  const tex = makeSignTexture(text, sub, bg, fg);
  const mat = new THREE.MeshBasicMaterial({ map: tex });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
  mesh.userData.faceTex = tex;
  return mesh;
}

function labelSign(text, color = '#f6efdf', w = 1.4, h = 0.42) {
  const tex = canvasTexture(256, 80, (ctx, cw, ch) => {
    ctx.fillStyle = '#2a2318';
    ctx.fillRect(0, 0, cw, ch);
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, cw - 8, ch - 8);
    ctx.fillStyle = color;
    ctx.font = 'bold 40px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, cw / 2, ch / 2 + 2);
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
}

function groundTexture() {
  const tex = canvasTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#93c266';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      const r = Math.random();
      ctx.fillStyle = r > 0.72 ? 'rgba(126,168,84,0.85)' : r > 0.4 ? 'rgba(158,195,106,0.8)' : 'rgba(113,154,74,0.75)';
      const s = 2 + Math.random() * 4;
      ctx.fillRect(Math.random() * w, Math.random() * h, s, s);
    }
  });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const BIN_CATS = [
  { key: 'soil', label: 'SOIL', items: ['dirt', 'clay'], color: 0x9a6136, z: 4.85 },
  { key: 'stone', label: 'STONE', items: ['limestone', 'basalt', 'thermal'], color: 0x8d8878, z: 6.5 },
  { key: 'metal', label: 'METAL', items: ['copper', 'iron', 'silver'], color: 0xc0a184, z: 8.15 },
  { key: 'gem', label: 'GEMS', items: ['gold', 'amethyst', 'ruby', 'diamond'], color: 0xe0b84e, z: 9.8 },
  { key: 'rare', label: 'RARE', items: ['geode', 'fossil', 'sulfur'], color: 0x9fb6c5, z: 11.45 },
];

const BLOCK_COLORS = {
  dirt: 0x86562f,
  clay: 0xb06a44,
  limestone: 0xc7c2ad,
  basalt: 0x4d5361,
  thermal: 0x5b3328,
  fossil: 0xd6c495,
  copper: 0xd98243,
  iron: 0xb7bcc4,
  silver: 0xdfe7ee,
  gold: 0xf4c542,
  amethyst: 0xa966ff,
  ruby: 0xf04b66,
  diamond: 0x53e6ea,
  geode: 0x8fb2d6,
  sulfur: 0xe3d24a,
};

export function buildWorld(scene) {
  const group = new THREE.Group();
  group.name = 'world';
  scene.add(group);

  const woodTex = woodTexture();
  const woodMat = new THREE.MeshLambertMaterial({ map: woodTex });
  const wallMat = woodMat.clone();
  wallMat.transparent = true;
  wallMat.opacity = 1;

  const world = {
    group,
    clouds: [],
    bins: [],
    zones: {
      storage: { pos: new THREE.Vector3(26.9, 0, 8.15), r: 2.0, label: 'DEPOSIT ALL', action: 'deposit' },
      trade: { pos: new THREE.Vector3(23.9, 0, 11.2), r: 1.8, label: 'TRADING COUNTER', action: 'trade' },
      bench: { pos: new THREE.Vector3(23.9, 0, 6.2), r: 1.7, label: 'UPGRADE BENCH', action: 'bench' },
    },
    interior: { minX: 19.6, maxX: 30.2, minZ: 3.8, maxZ: 13.4 },
    cutaway: false,
    colliders: [
      // Back wall and side walls.
      { minX: 29.76, maxX: 30.16, minZ: 3.8, maxZ: 13.4, minY: -0.2, maxY: 5.6 },
      { minX: 19.6, maxX: 30.16, minZ: 3.82, maxZ: 4.2, minY: -0.2, maxY: 5.6 },
      { minX: 19.6, maxX: 30.16, minZ: 13.0, maxZ: 13.4, minY: -0.2, maxY: 5.6 },
      // Front posts.
      { minX: 19.75, maxX: 20.15, minZ: 4.1, maxZ: 4.5, minY: -0.2, maxY: 5.2 },
      { minX: 19.75, maxX: 20.15, minZ: 12.7, maxZ: 13.1, minY: -0.2, maxY: 5.2 },
      // Counter, bench and bins.
      { minX: 22.4, maxX: 25.7, minZ: 11.35, maxZ: 12.55, minY: 0, maxY: 1.18 },
      { minX: 22.4, maxX: 25.7, minZ: 4.75, maxZ: 6.0, minY: 0, maxY: 1.06 },
      { minX: 28.0, maxX: 29.8, minZ: 4.0, maxZ: 12.3, minY: 0, maxY: 1.2 },
    ],
    padZones: [],
  };

  // Sky dome.
  const skyGeo = new THREE.SphereGeometry(220, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x2f8fe0) },
      midColor: { value: new THREE.Color(0xbfe6ff) },
      bottomColor: { value: new THREE.Color(0xfdf3d2) },
      sunDir: { value: new THREE.Vector3(0.52, 0.55, 0.35).normalize() },
    },
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 bottomColor;
      uniform vec3 sunDir;
      varying vec3 vPos;
      void main() {
        vec3 d = normalize(vPos);
        float h = d.y;
        vec3 col = mix(bottomColor, midColor, smoothstep(-0.08, 0.3, h));
        col = mix(col, topColor, smoothstep(0.18, 0.9, h));
        float sun = pow(max(dot(d, sunDir), 0.0), 220.0);
        float glow = pow(max(dot(d, sunDir), 0.0), 8.0) * 0.16;
        col += vec3(1.0, 0.94, 0.78) * (sun * 0.85 + glow);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  sky.frustumCulled = false;
  scene.add(sky);

  scene.fog = new THREE.Fog(0xd3ebf7, 80, 210);

  // Lights: bright, even, Roblox-flat.
  const hemi = new THREE.HemisphereLight(0xffffff, 0x8c7a58, 1.35);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff3d6, 1.8);
  sun.position.set(26, 40, 18);
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xbcd9ff, 0.42);
  fill.position.set(-24, 18, -12);
  scene.add(fill);
  world.lights = { hemi, sun, fill };

  // Ground plane with a square cut-out for the dig plot (0..16 on X and Z).
  const grassTex = groundTexture();
  const groundMat = new THREE.MeshLambertMaterial({ map: grassTex });
  const rects = [
    { x: -28, z: -28, w: 28, d: 72 },
    { x: 16, z: -28, w: 44, d: 72 },
    { x: 0, z: -28, w: 16, d: 28 },
    { x: 0, z: 16, w: 16, d: 28 },
  ];
  for (const r of rects) {
    const geo = new THREE.PlaneGeometry(r.w, r.d);
    const mat = groundMat.clone();
    mat.map = grassTex.clone();
    mat.map.repeat.set(r.w / 6, r.d / 6);
    mat.map.needsUpdate = true;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(r.x + r.w / 2, -0.015, r.z + r.d / 2);
    group.add(mesh);
  }

  // Dirt path from the plot edge to the warehouse door.
  const pathMat = new THREE.MeshLambertMaterial({ color: 0xb99463 });
  const path = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 5.4), pathMat);
  path.rotation.x = -Math.PI / 2;
  path.position.set(18.6, 0.005, 8.2);
  group.add(path);

  // Plot edge kerb blocks.
  const kerbMat = new THREE.MeshLambertMaterial({ color: 0x6f4a2c, flatShading: true });
  for (let i = 0; i < 16; i += 2) {
    for (const [cx, cz] of [
      [i, -0.3],
      [i, 16.3],
      [-0.3, i],
      [16.3, i],
    ]) {
      const kerb = new THREE.Mesh(new THREE.BoxGeometry(2, 0.28, 0.5), kerbMat);
      kerb.position.set(cx + 1, 0.12, cz + 0.1);
      if (cz !== -0.3 && cz !== 16.3) kerb.rotation.y = Math.PI / 2;
      group.add(kerb);
    }
  }

  // ---------------- Home warehouse ----------------
  const WH = { x: 24.9, z: 8.6, w: 10.2, d: 9.2, h: 5.2 };
  const woodDark = 0x8a5b32;
  const steel = 0x55616e;

  // Floor.
  const floorMat = new THREE.MeshLambertMaterial({ map: floorTexture() });
  const floor = new THREE.Mesh(new THREE.BoxGeometry(WH.w + 0.8, 0.24, WH.d + 0.8), floorMat);
  floor.position.set(WH.x, 0.12, WH.z);
  group.add(floor);
  // Front step.
  const step = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.16, 5.6), floorMat);
  step.position.set(WH.x - WH.w / 2 - 0.7, 0.06, WH.z);
  group.add(step);

  // Walls: back + two sides, front open.
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(0.34, WH.h, WH.d + 0.5), wallMat);
  backWall.position.set(WH.x + WH.w / 2, WH.h / 2, WH.z);
  const sideA = new THREE.Mesh(new THREE.BoxGeometry(WH.w + 0.2, WH.h, 0.34), wallMat);
  sideA.position.set(WH.x, WH.h / 2, WH.z - WH.d / 2);
  const sideB = sideA.clone();
  sideB.position.z = WH.z + WH.d / 2;
  group.add(backWall, sideA, sideB);

  // Baseboards.
  for (const [w, d, x, z] of [
    [0.1, WH.d, WH.x + WH.w / 2 - 0.2, WH.z],
    [WH.w, 0.1, WH.x, WH.z - WH.d / 2 + 0.2],
    [WH.w, 0.1, WH.x, WH.z + WH.d / 2 - 0.2],
  ]) {
    group.add(box(w, 0.5, d, woodDark, { x, y: 0.25, z }));
  }

  // Front posts + header.
  for (const z of [WH.z - WH.d / 2 + 0.3, WH.z + WH.d / 2 - 0.3]) {
    group.add(box(0.4, WH.h, 0.4, woodDark, { x: WH.x - WH.w / 2, y: WH.h / 2, z }));
    group.add(box(0.56, 0.22, 0.56, 0x6f4525, { x: WH.x - WH.w / 2, y: 0.11, z }));
  }
  group.add(box(0.36, 0.5, WH.d + 0.5, woodDark, { x: WH.x - WH.w / 2, y: WH.h - 0.25, z: WH.z }));

  // Trusses and a glass skylight roof (keeps the interior readable).
  for (let i = 0; i < 5; i++) {
    const z = WH.z - WH.d / 2 + 0.8 + i * ((WH.d - 1.6) / 4);
    group.add(box(WH.w + 1.0, 0.16, 0.22, woodDark, { x: WH.x + 0.2, y: WH.h - 0.12, z }));
  }
  group.add(box(0.24, 0.28, WH.d + 0.9, woodDark, { x: WH.x, y: WH.h + 0.04, z: WH.z }));
  const glassMat = new THREE.MeshBasicMaterial({
    color: 0xcfeaff,
    transparent: true,
    opacity: 0.08,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(WH.w + 0.4, WH.d + 0.3), glassMat);
  glass.rotation.x = -Math.PI / 2;
  glass.position.set(WH.x, WH.h + 0.1, WH.z);
  group.add(glass);

  const whSign = signBoard('HOME WAREHOUSE', 'STORE · SELL · UPGRADE', 5.0, 1.16);
  whSign.position.set(WH.x - WH.w / 2 - 0.06, WH.h - 0.02, WH.z);
  whSign.rotation.y = -Math.PI / 2;
  group.add(whSign);

  // Hanging lanterns with flickering warm light.
  const lanterns = [];
  const lanternMat = new THREE.MeshBasicMaterial({ color: 0xfff0b8 });
  for (const [lx, lz] of [
    [WH.x - 2.2, WH.z - 2.2],
    [WH.x - 2.2, WH.z + 2.2],
  ]) {
    const chain = box(0.04, 1.3, 0.04, 0x3a444e, { x: lx, y: WH.h - 0.9, z: lz });
    const cage = box(0.36, 0.44, 0.36, 0x4a5560, { x: lx, y: WH.h - 1.7, z: lz });
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.32, 0.26), lanternMat);
    bulb.position.set(lx, WH.h - 1.7, lz);
    group.add(chain, cage, bulb);
    const light = new THREE.PointLight(0xffd9a0, 11, 13, 2);
    light.position.set(lx, WH.h - 1.8, lz);
    group.add(light);
    lanterns.push({ light, bulb, seed: Math.random() * 9 });
  }
  const binLight = new THREE.PointLight(0xffe2b4, 7, 9, 2);
  binLight.position.set(WH.x + 2.8, 3.2, WH.z);
  group.add(binLight);

  // Rug.
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 3.6), new THREE.MeshLambertMaterial({ map: rugTexture() }));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(WH.x - 0.8, 0.26, WH.z);
  group.add(rug);

  // ---------------- Storage bins (visible stock) ----------------
  const binWood = new THREE.MeshLambertMaterial({ color: 0xb5803f, flatShading: true });
  for (const cat of BIN_CATS) {
    const bx = WH.x + 3.1;
    const bin = new THREE.Group();
    bin.position.set(bx, 0, cat.z);

    const base = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.95, 1.5), binWood);
    base.position.y = 0.48;
    bin.add(base);
    for (const [dx, dz] of [
      [-0.8, 0],
      [0.8, 0],
      [0, -0.75],
      [0, 0.75],
    ]) {
      bin.add(box(dx === 0 ? 1.66 : 0.1, 0.24, dz === 0 ? 1.56 : 0.1, 0x7d5227, { x: dx, y: 1.02, z: dz }));
    }
    const pileMat = new THREE.MeshLambertMaterial({ color: cat.color, flatShading: true });
    const pile = new THREE.Mesh(new THREE.BoxGeometry(1.28, 1, 1.22), pileMat);
    pile.position.y = 1.0;
    bin.add(pile);
    const pileTop = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.1, 1.26), new THREE.MeshLambertMaterial({ color: 0xffffff }));
    bin.add(pileTop);

    const tag = labelSign(cat.label);
    tag.position.set(-0.86, 1.55, 0);
    tag.rotation.y = -Math.PI / 2;
    bin.add(tag);

    group.add(bin);
    world.bins.push({
      cat,
      pile,
      pileTop,
      fill: 0.04,
      target: 0.04,
      color: new THREE.Color(cat.color),
      targetColor: new THREE.Color(cat.color),
      bump: 0,
    });
  }

  // Storage board with live numbers, mounted on the back wall above the bins.
  const boardCanvas = document.createElement('canvas');
  boardCanvas.width = 512;
  boardCanvas.height = 256;
  const boardTex = new THREE.CanvasTexture(boardCanvas);
  boardTex.colorSpace = THREE.SRGBColorSpace;
  const boardMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(4.6, 2.3),
    new THREE.MeshBasicMaterial({ map: boardTex })
  );
  boardMesh.position.set(WH.x + WH.w / 2 - 0.24, 3.55, WH.z);
  boardMesh.rotation.y = -Math.PI / 2;
  group.add(boardMesh);
  const boardCtx = boardCanvas.getContext('2d');
  let boardText = '';

  function drawBoard(total, cap) {
    const text = total + '/' + cap;
    if (text === boardText) return;
    boardText = text;
    const ctx = boardCtx;
    const w = 512;
    const h = 256;
    ctx.fillStyle = '#20272f';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = '#ffb703';
    ctx.font = 'bold 34px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WAREHOUSE STOCK', w / 2, 56);
    ctx.fillStyle = '#f6efdf';
    ctx.font = 'bold 76px "Trebuchet MS", sans-serif';
    ctx.fillText(text, w / 2, 146);
    const pct = Math.max(0, Math.min(1, cap > 0 ? total / cap : 0));
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(58, 176, w - 116, 26);
    ctx.fillStyle = pct > 0.92 ? '#ef476f' : '#2ec6b3';
    ctx.fillRect(58, 176, (w - 116) * pct, 26);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(58, 176, w - 116, 26);
    ctx.fillStyle = '#9fb3c8';
    ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
    ctx.fillText('CRATES · BINS · SORTING', w / 2, 232);
    boardTex.needsUpdate = true;
  }
  drawBoard(0, 300);

  // Deposit ring on the floor.
  const storeMark = new THREE.Mesh(
    new THREE.RingGeometry(1.15, 1.5, 28),
    new THREE.MeshBasicMaterial({ color: 0xffd35c, transparent: true, opacity: 0.5, side: THREE.DoubleSide })
  );
  storeMark.rotation.x = -Math.PI / 2;
  storeMark.position.set(26.6, 0.27, WH.z);
  group.add(storeMark);
  world.storeMark = storeMark;

  // ---------------- Trading counter (north side) ----------------
  const counterX = 24.0;
  const counterZ = 11.95;
  const counterTop = box(3.1, 0.16, 1.15, 0x3f5468, { x: counterX, y: 1.12, z: counterZ });
  const counterBase = box(2.9, 1.0, 0.95, woodDark, { x: counterX, y: 0.58, z: counterZ });
  group.add(counterTop, counterBase);
  for (let i = 0; i < 6; i++) {
    group.add(box(0.07, 0.8, 0.07, 0x6f4525, { x: counterX - 1.25 + i * 0.5, y: 0.6, z: counterZ - 0.48 }));
  }
  group.add(box(0.52, 0.34, 0.44, 0x2b3a4d, { x: counterX - 1.0, y: 1.37, z: counterZ }));
  group.add(box(0.38, 0.24, 0.06, 0x8fe3d2, { x: counterX - 1.0, y: 1.41, z: counterZ - 0.25 }));
  const caseGlass = new THREE.Mesh(
    new THREE.BoxGeometry(1.0, 0.62, 0.72),
    new THREE.MeshBasicMaterial({ color: 0xcfeaff, transparent: true, opacity: 0.22 })
  );
  caseGlass.position.set(counterX + 0.85, 1.5, counterZ);
  group.add(caseGlass);
  const gemMats = [0xa966ff, 0xf04b66, 0x53e6ea];
  for (let i = 0; i < 3; i++) {
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), new THREE.MeshBasicMaterial({ color: gemMats[i] }));
    gem.position.set(counterX + 0.58 + i * 0.28, 1.36, counterZ);
    gem.rotation.y = i;
    group.add(gem);
    world['gem' + i] = gem;
  }
  const tradeSign = signBoard('TRADE', 'SELL ORE', 2.2, 0.78);
  tradeSign.position.set(counterX, 2.6, counterZ + 0.62);
  tradeSign.rotation.y = Math.PI;
  group.add(tradeSign);

  // Chalkboard with today's demand, above the counter.
  const chalkCanvas = document.createElement('canvas');
  chalkCanvas.width = 384;
  chalkCanvas.height = 224;
  const chalkTex = new THREE.CanvasTexture(chalkCanvas);
  chalkTex.colorSpace = THREE.SRGBColorSpace;
  const chalk = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.55), new THREE.MeshBasicMaterial({ map: chalkTex }));
  chalk.position.set(counterX + 1.75, 2.65, WH.z + WH.d / 2 - 0.22);
  chalk.rotation.y = Math.PI;
  group.add(chalk);
  const chalkCtx = chalkCanvas.getContext('2d');
  let chalkKey = '';

  function drawChalk(name, mult) {
    const key = name + mult;
    if (key === chalkKey) return;
    chalkKey = key;
    const ctx = chalkCtx;
    const w = 384;
    const h = 224;
    ctx.fillStyle = '#243b32';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(230,240,230,0.35)';
    ctx.lineWidth = 5;
    ctx.strokeRect(9, 9, w - 18, h - 18);
    ctx.fillStyle = '#e8f0e4';
    ctx.font = 'bold 26px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText("TODAY'S DEMAND", w / 2, 52);
    ctx.fillStyle = '#ffd35c';
    ctx.font = 'bold 44px "Trebuchet MS", sans-serif';
    ctx.fillText(name || '—', w / 2, 116);
    ctx.fillStyle = '#9fe6d2';
    ctx.font = 'bold 32px "Trebuchet MS", sans-serif';
    ctx.fillText(mult ? '×' + Number(mult).toFixed(1) + ' PER UNIT' : 'CHECK THE COUNTER', w / 2, 172);
    chalkTex.needsUpdate = true;
  }
  drawChalk('—', 0);

  // ---------------- Upgrade bench (south side) ----------------
  const benchX = 24.0;
  const benchZ = 5.35;
  const benchTop = box(3.1, 0.16, 1.05, 0x7d8b99, { x: benchX, y: 1.0, z: benchZ });
  const benchLegA = box(0.18, 1.0, 0.85, steel, { x: benchX - 1.3, y: 0.5, z: benchZ });
  const benchLegB = box(0.18, 1.0, 0.85, steel, { x: benchX + 1.3, y: 0.5, z: benchZ });
  group.add(benchTop, benchLegA, benchLegB);
  // Pegboard with tools on the south wall.
  group.add(box(3.0, 1.3, 0.08, 0x7c5a34, { x: benchX, y: 2.0, z: WH.z - WH.d / 2 + 0.22 }));
  const toolMats = [0xc4cbd2, 0xf2b019, 0x55616e];
  for (let i = 0; i < 5; i++) {
    const t = box(0.1, 0.66, 0.06, toolMats[i % 3], { x: benchX - 1.15 + i * 0.57, y: 2.05, z: WH.z - WH.d / 2 + 0.3 });
    t.rotation.z = (i % 2 ? 1 : -1) * 0.14;
    group.add(t);
  }
  group.add(box(0.6, 0.32, 0.3, 0xf2b019, { x: benchX - 0.8, y: 1.24, z: benchZ }));
  group.add(box(0.4, 0.12, 0.12, 0xd0d8e0, { x: benchX - 0.28, y: 1.24, z: benchZ }));
  const benchSign = signBoard('UPGRADES', '', 2.2, 0.7);
  benchSign.position.set(benchX, 2.95, benchZ - 0.62);
  benchSign.rotation.y = Math.PI;
  group.add(benchSign);

  // Shop dressing outside the front: crate stack, barrels, plant.
  const crateMat = new THREE.MeshLambertMaterial({ color: 0xc58b4c, flatShading: true });
  const crateDark = new THREE.MeshLambertMaterial({ color: 0x8f5f2e, flatShading: true });
  for (const [x, y, z, r] of [
    [19.25, 0.45, 12.55, 0.2],
    [19.25, 1.35, 12.55, -0.1],
    [19.35, 0.45, 4.55, 0.35],
  ]) {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.88, 0.88), Math.random() > 0.5 ? crateMat : crateDark);
    crate.position.set(x, y, z);
    crate.rotation.y = r;
    group.add(crate);
  }

  const barrelMat = new THREE.MeshLambertMaterial({ color: 0x8f5f2e, flatShading: true });
  const hoopMat = new THREE.MeshLambertMaterial({ color: 0x66727d, flatShading: true });
  for (const [x, z] of [
    [29.1, 12.75],
    [20.5, 12.6],
    [20.3, 4.35],
  ]) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.72, 8), barrelMat);
    barrel.position.set(x, 0.36, z);
    group.add(barrel);
    const hoop = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.1, 8), hoopMat);
    hoop.position.set(x, 0.53, z);
    group.add(hoop);
  }
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.2, 0.38, 7), barrelMat);
  pot.position.set(19.1, 0.19, 12.0);
  group.add(pot);
  const plant = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.12, 0.52), new THREE.MeshLambertMaterial({ color: 0x4f9b3f, flatShading: true }));
  plant.position.set(19.1, 0.48, 12.0);
  plant.rotation.y = 0.5;
  group.add(plant);

  // Hanging sign arm at the plot path.
  const plotSign = signBoard('DIG SITE', 'OPEN PLOT', 2.4, 0.85);
  plotSign.position.set(8, 2.2, 17.4);
  group.add(plotSign);
  for (const dx of [-1.15, 1.15]) {
    group.add(box(0.14, 2.2, 0.14, 0x6f4a2c, { x: 8 + dx, y: 1.1, z: 17.4 }));
  }

  // ---------------- Scenery ----------------
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x7a5230, flatShading: true });
  const leafMats = [
    new THREE.MeshLambertMaterial({ color: 0x4f9b3f, flatShading: true }),
    new THREE.MeshLambertMaterial({ color: 0x63b04c, flatShading: true }),
  ];
  const treeSpots = [
    [-9, 6],
    [-13, 18],
    [31, 19],
    [33, -4],
    [6, 30],
    [-6, 28],
  ];
  for (const [x, z] of treeSpots) {
    const th = 2.4 + Math.random() * 1.4;
    const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.45, th, 0.45), trunkMat);
    trunk.position.set(x, th / 2, z);
    group.add(trunk);
    for (let i = 0; i < 3; i++) {
      const size = 2.4 - i * 0.5;
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(size, 0.85, size), leafMats[i % 2]);
      leaf.position.set(x, th + 0.35 + i * 0.62, z);
      leaf.rotation.y = Math.random() * 0.6;
      group.add(leaf);
    }
  }

  const rockMat = new THREE.MeshLambertMaterial({ color: 0x8e939a, flatShading: true });
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const dist = 26 + Math.random() * 8;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.7 + Math.random() * 0.9, 0), rockMat);
    rock.position.set(8 + Math.cos(angle) * dist, 0.3, 8 + Math.sin(angle) * dist);
    rock.rotation.set(Math.random(), Math.random(), Math.random());
    group.add(rock);
  }

  // Lamp posts near the plot.
  for (const [x, z] of [
    [1.2, 17.2],
    [15.8, 17.2],
    [17.6, 1.2],
  ]) {
    const pole = box(0.16, 3.4, 0.16, 0x45505b, { x, y: 1.7, z });
    const head = box(0.44, 0.34, 0.44, 0xfff3c4, { x, y: 3.5, z });
    const cap = box(0.56, 0.14, 0.56, 0x3a444e, { x, y: 3.72, z });
    group.add(pole, head, cap);
  }

  // Fence posts around the outer field.
  for (let i = 0; i < 14; i++) {
    const angle = (i / 14) * Math.PI * 2;
    const post = box(0.2, 1.2, 0.2, 0x8a6a45, {
      x: 8 + Math.cos(angle) * 34,
      y: 0.6,
      z: 8 + Math.sin(angle) * 34,
    });
    group.add(post);
  }

  // Clouds.
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 });
  for (let i = 0; i < 7; i++) {
    const cloud = new THREE.Group();
    const parts = 3 + Math.floor(Math.random() * 3);
    for (let p = 0; p < parts; p++) {
      const w = 3 + Math.random() * 4;
      const piece = new THREE.Mesh(new THREE.BoxGeometry(w, 1.1, 2.2 + Math.random()), cloudMat);
      piece.position.set(p * 2.4 - parts, Math.random() * 0.5, Math.random() * 1.8);
      cloud.add(piece);
    }
    cloud.position.set(-35 + Math.random() * 90, 24 + Math.random() * 12, -35 + Math.random() * 80);
    cloud.userData.speed = 0.5 + Math.random() * 0.7;
    group.add(cloud);
    world.clouds.push(cloud);
  }

  // Dust motes inside the warehouse: cheap ambience.
  const moteCount = 70;
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = WH.x - 4.2 + Math.random() * 8.4;
    motePos[i * 3 + 1] = 0.4 + Math.random() * 4.4;
    motePos[i * 3 + 2] = WH.z - 4.0 + Math.random() * 8.0;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const motes = new THREE.Points(
    moteGeo,
    new THREE.PointsMaterial({ color: 0xffe6b8, size: 0.07, transparent: true, opacity: 0.55, depthWrite: false })
  );
  group.add(motes);
  world.motes = motes;

  // ---------------- Mine props ----------------
  // Timber supports are placed while a shaft is mined, so tunnels read as
  // built passages instead of bare holes.
  const timberMat = new THREE.MeshLambertMaterial({ color: 0x9a6b3a, flatShading: true });
  const timberDark = new THREE.MeshLambertMaterial({ color: 0x6a4620, flatShading: true });
  const postGeo = new THREE.BoxGeometry(0.11, 1.0, 0.11);
  const beamGeo = new THREE.BoxGeometry(1.0, 0.14, 0.14);
  const frameGroup = new THREE.Group();
  frameGroup.name = 'timber';
  group.add(frameGroup);
  world.frames = [];
  world.addFrame = (x, y, z, axis = 'x') => {
    const g = new THREE.Group();
    g.position.set(x + 0.5, y + 0.5, z + 0.5);
    g.rotation.y = axis === 'x' ? 0 : Math.PI / 2;
    for (const dx of [-0.42, 0.42]) {
      const post = new THREE.Mesh(postGeo, timberMat);
      post.position.set(dx, 0, 0);
      post.rotation.z = (Math.random() - 0.5) * 0.05;
      g.add(post);
    }
    const beam = new THREE.Mesh(beamGeo, timberMat);
    beam.position.set(0, 0.46, 0);
    g.add(beam);
    const beamLow = new THREE.Mesh(beamGeo, timberDark);
    beamLow.position.set(0, -0.42, 0);
    beamLow.scale.y = 0.7;
    g.add(beamLow);
    // Small warm lamp on every frame so tunnels read as built passages.
    const frameLamp = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.16, 0.14),
      new THREE.MeshBasicMaterial({ color: 0xffd79a })
    );
    frameLamp.position.set(0, 0.3, 0);
    g.add(frameLamp);
    frameGroup.add(g);
    world.frames.push(g);
    if (world.frames.length > 26) frameGroup.remove(world.frames.shift());
  };

  // Rails and a loaded mine cart at the plot edge.
  const railMat = new THREE.MeshLambertMaterial({ color: 0x7a848f, flatShading: true });
  const cartZ = 17.6;
  for (const dz of [-0.32, 0.32]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.08, 0.1), railMat);
    rail.position.set(9.6, 0.07, cartZ + dz);
    group.add(rail);
  }
  for (let i = 0; i < 9; i++) {
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.07, 0.94), timberDark);
    tie.position.set(6.6 + i * 0.8, 0.04, cartZ);
    group.add(tie);
  }
  const cart = new THREE.Group();
  cart.position.set(13.4, 0, cartZ);
  const cartMetal = new THREE.MeshLambertMaterial({ color: 0x6f7a86, flatShading: true });
  const cartBody = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.6, 0.9), cartMetal);
  cartBody.position.y = 0.62;
  cart.add(cartBody);
  const cartLoad = new THREE.Mesh(
    new THREE.BoxGeometry(0.94, 0.22, 0.74),
    new THREE.MeshLambertMaterial({ color: 0x86562f, flatShading: true })
  );
  cartLoad.position.y = 0.98;
  cart.add(cartLoad);
  for (const dx of [-0.38, 0.38]) {
    for (const dz of [-0.46, 0.46]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.09, 8), timberDark);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(dx, 0.24, dz);
      cart.add(wheel);
    }
  }
  group.add(cart);
  world.cart = cart;

  // Spoil piles at the shaft mouth.
  const spoilMat = new THREE.MeshLambertMaterial({ color: 0x7a5230, flatShading: true });
  for (const [px, pz, pr] of [
    [4.2, 17.3, 0.7],
    [10.6, 17.9, 0.55],
  ]) {
    const pile = new THREE.Mesh(new THREE.ConeGeometry(pr, 0.7, 6), spoilMat);
    pile.position.set(px, 0.35, pz);
    pile.rotation.y = Math.random();
    group.add(pile);
  }

  // ---------------- Extra set dressing ----------------
  // Hills far behind the plot give the horizon some depth.
  const hillMat = new THREE.MeshLambertMaterial({ color: 0x6f9a58, flatShading: true });
  for (const [hx, hz, hr, hh] of [
    [-62, -34, 30, 6.5],
    [-8, -72, 34, 7.5],
    [58, -48, 28, 6],
    [48, 66, 32, 7],
    [-58, 48, 29, 6],
  ]) {
    const hill = new THREE.Mesh(new THREE.ConeGeometry(hr, hh, 8), hillMat);
    hill.position.set(hx, hh / 2 - 1.4, hz);
    hill.rotation.y = Math.random() * 3;
    group.add(hill);
  }

  // Grass tufts and flowers, instanced so 180 props cost 2 draw calls.
  const tuftGeo = new THREE.BoxGeometry(0.16, 0.34, 0.16);
  const tufts = new THREE.InstancedMesh(tuftGeo, new THREE.MeshLambertMaterial({ color: 0x5fa646, flatShading: true }), 130);
  const flowers = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.13, 0.2, 0.13),
    new THREE.MeshLambertMaterial({ color: 0xffd35c, flatShading: true }),
    44
  );
  const scatter = new THREE.Object3D();
  const inPlot = (x, z) => x > -1.6 && x < 17.6 && z > -1.6 && z < 17.6;
  const inHouse = (x, z) => x > 17.4 && x < 31.6 && z > 2.4 && z < 14.6;
  let placedTufts = 0;
  let scatterTries = 0;
  while (placedTufts < 130 && scatterTries < 900) {
    scatterTries++;
    const x = -32 + Math.random() * 72;
    const z = -28 + Math.random() * 66;
    if (inPlot(x, z) || inHouse(x, z)) continue;
    scatter.position.set(x, 0.16, z);
    scatter.rotation.set(0, Math.random() * 3, 0);
    scatter.scale.setScalar(0.65 + Math.random() * 0.9);
    scatter.updateMatrix();
    tufts.setMatrixAt(placedTufts++, scatter.matrix);
  }
  tufts.count = placedTufts;
  group.add(tufts);
  let placedFlowers = 0;
  scatterTries = 0;
  while (placedFlowers < 44 && scatterTries < 500) {
    scatterTries++;
    const x = -30 + Math.random() * 68;
    const z = -26 + Math.random() * 62;
    if (inPlot(x, z) || inHouse(x, z)) continue;
    scatter.position.set(x, 0.13, z);
    scatter.rotation.set(0, Math.random() * 3, 0);
    scatter.scale.setScalar(0.8 + Math.random() * 0.7);
    scatter.updateMatrix();
    flowers.setMatrixAt(placedFlowers++, scatter.matrix);
  }
  flowers.count = placedFlowers;
  group.add(flowers);

  // Bushes and fence rails.
  const bushMat = new THREE.MeshLambertMaterial({ color: 0x4f8f3c, flatShading: true });
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2 + 0.3;
    const dist = 20 + Math.random() * 12;
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.6 + Math.random() * 0.5, 0), bushMat);
    bush.position.set(8 + Math.cos(angle) * dist, 0.45, 8 + Math.sin(angle) * dist);
    bush.rotation.set(Math.random(), Math.random(), Math.random());
    bush.scale.y = 0.75;
    group.add(bush);
  }
  const railWood = new THREE.MeshLambertMaterial({ color: 0x9a7648, flatShading: true });
  for (let i = 0; i < 20; i++) {
    const a0 = (i / 20) * Math.PI * 2;
    const a1 = ((i + 1) / 20) * Math.PI * 2;
    const x0 = 8 + Math.cos(a0) * 34;
    const z0 = 8 + Math.sin(a0) * 34;
    const x1 = 8 + Math.cos(a1) * 34;
    const z1 = 8 + Math.sin(a1) * 34;
    for (const ry of [0.42, 0.84]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(x1 - x0, z1 - z0), 0.09, 0.07), railWood);
      rail.position.set((x0 + x1) / 2, ry, (z0 + z1) / 2);
      rail.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
      group.add(rail);
    }
  }
  // Extra posts so the rails read as one fence line.
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.0, 0.16), railWood);
    post.position.set(8 + Math.cos(a) * 34, 0.5, 8 + Math.sin(a) * 34);
    group.add(post);
  }

  // Windmill with turning sails, far behind the plot.
  const windmill = new THREE.Group();
  windmill.position.set(-2.5, 0, -12);
  const tower = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 1.85, 7.6, 6),
    new THREE.MeshLambertMaterial({ color: 0xdcc9a6, flatShading: true })
  );
  tower.position.y = 3.8;
  const windRoof = new THREE.Mesh(
    new THREE.ConeGeometry(1.7, 1.7, 6),
    new THREE.MeshLambertMaterial({ color: 0x8a5b32, flatShading: true })
  );
  windRoof.position.y = 8.3;
  const windDoor = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.5, 0.2), woodDark ? new THREE.MeshLambertMaterial({ color: 0x6f4525 }) : railWood);
  windDoor.position.set(0, 0.78, 1.45);
  windmill.add(tower, windRoof, windDoor);
  const sails = new THREE.Group();
  sails.position.set(0, 7.5, 1.6);
  const sailMat = new THREE.MeshLambertMaterial({ color: 0xf6efdf, flatShading: true });
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i / 4) * Math.PI * 2;
    const spar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.7, 0.1), railWood);
    spar.position.y = 1.35;
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.9, 0.06), sailMat);
    cloth.position.set(0.34, 1.55, 0.04);
    arm.add(spar, cloth);
    sails.add(arm);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.3, 8), railWood);
  hub.rotation.x = Math.PI / 2;
  sails.add(hub);
  windmill.add(sails);
  group.add(windmill);
  world.windmill = sails;

  // Water tower on the far side.
  const waterTower = new THREE.Group();
  waterTower.position.set(26, 0, -12);
  for (const [lx, lz] of [
    [-1.0, -1.0],
    [1.0, -1.0],
    [-1.0, 1.0],
    [1.0, 1.0],
  ]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 5.4, 0.2), steel);
    leg.position.set(lx, 2.7, lz);
    waterTower.add(leg);
  }
  for (const y of [1.4, 3.2]) {
    const brace = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 0.08), steel);
    brace.position.set(0, y, -1.0);
    waterTower.add(brace);
    const brace2 = brace.clone();
    brace2.position.z = 1.0;
    waterTower.add(brace2);
  }
  const tank = new THREE.Mesh(
    new THREE.CylinderGeometry(1.5, 1.5, 2.0, 10),
    new THREE.MeshLambertMaterial({ color: 0xb6c2cd, flatShading: true })
  );
  tank.position.y = 6.4;
  const tankTop = new THREE.Mesh(
    new THREE.ConeGeometry(1.65, 0.8, 10),
    new THREE.MeshLambertMaterial({ color: 0x8a5b32, flatShading: true })
  );
  tankTop.position.y = 7.8;
  const spout = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.1, 0.16), steel);
  spout.position.set(1.2, 5.2, 0);
  waterTower.add(tank, tankTop, spout);
  group.add(waterTower);

  // Headframe, pulley and bucket at the end of the rails.
  const headframe = new THREE.Group();
  headframe.position.set(5.8, 0, 17.6);
  for (const [bx, bz] of [
    [-0.6, -0.5],
    [0.6, -0.5],
    [-0.6, 0.5],
    [0.6, 0.5],
  ]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.0, 0.14), railWood);
    post.position.set(bx, 1.5, bz);
    post.rotation.z = bx * 0.06;
    headframe.add(post);
  }
  const headBeam = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.16, 0.16), railWood);
  headBeam.position.y = 3.0;
  headframe.add(headBeam);
  for (const [rz, ry] of [
    [0.55, 3.25],
    [-0.55, 3.25],
  ]) {
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.1, 1.15), timberDark);
    roof.position.set(0, ry, rz > 0 ? 0.4 : -0.4);
    roof.rotation.x = rz > 0 ? -0.5 : 0.5;
    headframe.add(roof);
  }
  for (const dz of [-0.5, 0.5]) {
    const brace = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.09, 0.09), timberDark);
    brace.position.set(0, 1.5, dz);
    brace.rotation.z = dz > 0 ? 0.5 : -0.5;
    headframe.add(brace);
  }
  const pulley = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.07, 5, 12), steel);
  pulley.position.set(0, 2.86, 0);
  headframe.add(pulley);
  const cable = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.5, 0.05), steel);
  cable.position.set(0, 2.1, 0);
  headframe.add(cable);
  const bucket = new THREE.Group();
  bucket.position.set(0, 1.28, 0);
  const bucketBody = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.42, 0.44), steel);
  const bucketLoad = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.12, 0.36),
    new THREE.MeshLambertMaterial({ color: 0x86562f, flatShading: true })
  );
  bucketLoad.position.y = 0.24;
  bucket.add(bucketBody, bucketLoad);
  headframe.add(bucket);
  group.add(headframe);
  world.pulley = pulley;
  world.bucket = bucket;

  // Conveyor belt with moving ore lumps.
  const belt = new THREE.Group();
  belt.position.set(1.6, 0, 19.6);
  const beltFrame = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.16, 0.9), steel);
  beltFrame.position.y = 0.72;
  const beltSurface = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 0.06, 0.72),
    new THREE.MeshLambertMaterial({ color: 0x2f3a45, flatShading: true })
  );
  beltSurface.position.y = 0.82;
  belt.add(beltFrame, beltSurface);
  for (const [lx, lz] of [
    [-1.6, -0.36],
    [1.6, -0.36],
    [-1.6, 0.36],
    [1.6, 0.36],
  ]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.72, 0.12), railWood);
    leg.position.set(lx, 0.36, lz);
    belt.add(leg);
  }
  const lumps = [];
  const lumpMat = new THREE.MeshLambertMaterial({ color: 0x6b7683, flatShading: true });
  for (let i = 0; i < 5; i++) {
    const lump = new THREE.Mesh(new THREE.DodecahedronGeometry(0.17, 0), lumpMat);
    lump.position.set(-1.4 + i * 0.7, 0.94, (Math.random() - 0.5) * 0.3);
    belt.add(lump);
    lumps.push(lump);
  }
  group.add(belt);
  world.belt = { group: belt, lumps, speed: 0.55 };

  // Waving company flag plus a mining warning sign.
  const flagPole = new THREE.Group();
  flagPole.position.set(0.9, 0, 19.4);
  const poleMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 4.6, 6), steel);
  poleMesh.position.y = 2.3;
  const poleBall = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshLambertMaterial({ color: 0xffd35c, flatShading: true }));
  poleBall.position.y = 4.62;
  const flagCloth = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 0.85, 6, 3),
    new THREE.MeshLambertMaterial({ color: 0xf2a900, side: THREE.DoubleSide, flatShading: true })
  );
  flagCloth.position.set(0.72, 3.9, 0);
  flagCloth.rotation.y = 0.24;
  flagPole.add(poleMesh, poleBall, flagCloth);
  group.add(flagPole);
  world.flag = { mesh: flagCloth, base: flagCloth.geometry.attributes.position.array.slice() };

  const shaftSign = signBoard('DEEP SHAFT', 'KEEP BACK', 2.1, 0.72, '#2a2318', '#f6efdf', '#ff8a3c');
  shaftSign.position.set(16.3, 1.5, 17.2);
  shaftSign.rotation.y = -0.32;
  group.add(shaftSign);
  for (const dx of [-0.8, 0.8]) {
    const signPost = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.9, 0.12), railWood);
    signPost.position.set(16.3 + dx * Math.cos(0.32), 0.95, 17.2 + dx * Math.sin(0.32));
    group.add(signPost);
  }

  // Cable spool and spare pipe stack.
  const spool = new THREE.Group();
  spool.position.set(17.3, 0, 12.4);
  const spoolCore = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.9, 10), timberDark);
  spoolCore.rotation.z = Math.PI / 2;
  spool.add(spoolCore);
  for (const dx of [-0.5, 0.5]) {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.1, 10), railWood);
    disc.rotation.z = Math.PI / 2;
    disc.position.x = dx;
    spool.add(disc);
  }
  group.add(spool);
  for (let i = 0; i < 3; i++) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.2, 8), steel);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(17.9, 0.16 + i * 0.26, 9.9);
    group.add(pipe);
  }

  // Chimney with smoke puffs on the warehouse roof.
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.9, 0.5), new THREE.MeshLambertMaterial({ color: 0x7d5b46, flatShading: true }));
  chimney.position.set(29.2, 6.0, 4.9);
  group.add(chimney);
  const puffs = [];
  const puffMat = new THREE.MeshBasicMaterial({ color: 0xdfe6ea, transparent: true, opacity: 0.55, depthWrite: false });
  for (let i = 0; i < 6; i++) {
    const puff = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, 0.6), puffMat);
    puff.position.set(29.2, 7.0 + i * 0.5, 4.9);
    puff.scale.setScalar(0.4 + i * 0.16);
    group.add(puff);
    puffs.push({ mesh: puff, t: i / 6 });
  }
  world.puffs = puffs;

  // Birds circling over the site.
  const birds = [];
  const birdMat = new THREE.MeshLambertMaterial({ color: 0x59646f, flatShading: true });
  for (let i = 0; i < 4; i++) {
    const bird = new THREE.Group();
    const bodyBird = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.42), birdMat);
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.18), birdMat);
    wingL.position.x = -0.32;
    const wingR = wingL.clone();
    wingR.position.x = 0.32;
    bird.add(bodyBird, wingL, wingR);
    bird.scale.setScalar(0.72);
    bird.userData = { wingL, wingR, r: 20 + i * 3.8, h: 21 + i * 2.1, phase: Math.random() * 6.28, seed: Math.random() * 6.28 };
    group.add(bird);
    birds.push(bird);
  }
  world.birds = birds;

  // Wall clock and ore samples inside the warehouse (south wall).
  const clock = new THREE.Group();
  clock.position.set(25.4, 4.1, 12.98);
  clock.rotation.y = Math.PI;
  const clockFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 20),
    new THREE.MeshBasicMaterial({ color: 0xf6efdf })
  );
  const clockRim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.04, 5, 20), new THREE.MeshLambertMaterial({ color: 0x2a2318 }));
  const hourPivot = new THREE.Group();
  hourPivot.position.set(0, 0, 0.02);
  const hourHand = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.02), new THREE.MeshBasicMaterial({ color: 0x2a2318 }));
  hourHand.position.y = 0.1;
  hourPivot.add(hourHand);
  const minPivot = new THREE.Group();
  minPivot.position.set(0, 0, 0.04);
  const minHand = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.3, 0.02), new THREE.MeshBasicMaterial({ color: 0x8a5b32 }));
  minHand.position.y = 0.15;
  minPivot.add(minHand);
  clock.add(clockFace, clockRim, hourPivot, minPivot);
  group.add(clock);
  world.clockHands = [hourPivot, minPivot];

  for (let i = 0; i < 3; i++) {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.3), railWood);
    shelf.position.set(27.6, 2.4, 12.86);
    group.add(shelf);
    const sample = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.14, 0),
      new THREE.MeshLambertMaterial({ color: [0xa966ff, 0xf04b66, 0x53e6ea][i], flatShading: true })
    );
    sample.position.set(27.5 + i * 0.16, 2.56, 12.86);
    sample.rotation.y = i;
    group.add(sample);
  }

  // Pebble scatter left behind by digging.
  const pebbleGroup = new THREE.Group();
  pebbleGroup.name = 'pebbles';
  group.add(pebbleGroup);
  const pebbleGeo = new THREE.DodecahedronGeometry(0.13, 0);
  const pebbleMat = new THREE.MeshLambertMaterial({ color: 0x6b5a48, flatShading: true });
  const pebbles = [];
  world.addPebbles = (x, y, z) => {
    for (let i = 0; i < 3; i++) {
      const p = new THREE.Mesh(pebbleGeo, pebbleMat);
      p.position.set(x + (Math.random() - 0.5) * 0.9, y + 0.08, z + (Math.random() - 0.5) * 0.9);
      p.scale.setScalar(0.45 + Math.random() * 0.85);
      p.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      pebbleGroup.add(p);
      pebbles.push(p);
    }
    while (pebbles.length > 48) pebbleGroup.remove(pebbles.shift());
  };

  // ---------------- Depth mood: fog + lights ----------------
  const FOG_STOPS = [
    { d: 0, color: 0xd3ebf7, near: 70, far: 200 },
    { d: 2, color: 0x9c8a6a, near: 18, far: 52 },
    { d: 8, color: 0x5c5142, near: 13, far: 38 },
    { d: 16, color: 0x343a44, near: 10, far: 30 },
    { d: 24, color: 0x241a18, near: 8.5, far: 26 },
    { d: 34, color: 0x3d1509, near: 7.5, far: 23 },
  ];
  for (const stop of FOG_STOPS) stop.c = new THREE.Color(stop.color);
  const fogTarget = new THREE.Color(0xd3ebf7);
  let fogNearTarget = 70;
  let fogFarTarget = 200;
  let moodDepth = 0;
  let hemiTarget = 1.35;
  let sunTarget = 1.8;
  let fillTarget = 0.42;

  world.setMood = (depth) => {
    moodDepth = Math.max(0, depth);
    let a = FOG_STOPS[0];
    let b = FOG_STOPS[FOG_STOPS.length - 1];
    for (let i = 0; i < FOG_STOPS.length - 1; i++) {
      if (moodDepth >= FOG_STOPS[i].d && moodDepth <= FOG_STOPS[i + 1].d) {
        a = FOG_STOPS[i];
        b = FOG_STOPS[i + 1];
        break;
      }
    }
    const t = b.d === a.d ? 0 : Math.min(1, Math.max(0, (moodDepth - a.d) / (b.d - a.d)));
    fogTarget.copy(a.c).lerp(b.c, t);
    fogNearTarget = a.near + (b.near - a.near) * t;
    fogFarTarget = a.far + (b.far - a.far) * t;
    const k = Math.min(1, moodDepth / 3);
    const j = Math.min(1, Math.max(0, (moodDepth - 3) / 15));
    hemiTarget = 1.35 + (0.9 - 1.35) * k - 0.45 * j;
    sunTarget = 1.8 + (0.15 - 1.8) * k;
    fillTarget = 0.42 + (0.24 - 0.42) * k;
  };

  const updateMood = (dt) => {
    const k = Math.min(1, dt * 3);
    scene.fog.color.lerp(fogTarget, k);
    scene.fog.near += (fogNearTarget - scene.fog.near) * k;
    scene.fog.far += (fogFarTarget - scene.fog.far) * k;
    hemi.intensity += (hemiTarget - hemi.intensity) * k;
    sun.intensity += (sunTarget - sun.intensity) * k;
    fill.intensity += (fillTarget - fill.intensity) * k;
  };

  // ---------------- Live data hooks ----------------
  const binColor = new THREE.Color();
  world.setStorage = (storage, cap) => {
    let total = 0;
    for (const key in storage) total += storage[key];
    drawBoard(total, cap);
    for (const bin of world.bins) {
      let count = 0;
      let dominant = 0;
      binColor.setHex(bin.cat.color);
      for (const key of bin.cat.items) {
        const n = storage[key] || 0;
        count += n;
        if (n > dominant) {
          dominant = n;
          binColor.setHex(BLOCK_COLORS[key] || bin.cat.color);
        }
      }
      bin.target = count > 0 ? Math.min(1, 0.16 + Math.sqrt(count / 60) * 0.84) : 0.05;
      bin.targetColor.copy(binColor);
      bin.bump = 1;
    }
  };

  world.setDemand = (name, mult) => drawChalk(name, mult);

  // Walls turn see-through while the miner is inside so the camera can look in.
  world.setCutaway = (on) => {
    world.cutaway = Boolean(on);
  };

  world.update = (dt, time) => {
    updateMood(dt);
    const wallTarget = world.cutaway ? 0.22 : 1;
    wallMat.opacity += (wallTarget - wallMat.opacity) * Math.min(1, dt * 5);
    wallMat.depthWrite = wallMat.opacity > 0.95;

    for (const cloud of world.clouds) {
      cloud.position.x += cloud.userData.speed * dt;
      if (cloud.position.x > 58) cloud.position.x = -46;
    }
    if (world.storeMark) {
      world.storeMark.material.opacity = 0.42 + Math.sin(time * 2.2) * 0.16;
      world.storeMark.rotation.z += dt * 0.4;
    }

    for (const l of lanterns) {
      const flick = 0.82 + Math.sin(time * 7.3 + l.seed) * 0.06 + Math.sin(time * 13.1 + l.seed * 2) * 0.05;
      l.light.intensity = 11 * flick;
      l.bulb.scale.setScalar(0.94 + flick * 0.06);
    }
    binLight.intensity = 6.4 + Math.sin(time * 3.1) * 0.5;

    for (const bin of world.bins) {
      bin.fill += (bin.target - bin.fill) * Math.min(1, dt * 5.5);
      bin.bump = Math.max(0, bin.bump - dt * 2.2);
      const h = 0.12 + bin.fill * (0.95 + Math.sin(bin.bump * Math.PI) * 0.08);
      bin.pile.scale.y = h;
      bin.pile.position.y = 1.02 + h / 2;
      bin.pileTop.position.y = 1.02 + h + 0.02;
      bin.pile.material.color.lerp(bin.targetColor, Math.min(1, dt * 4));
      bin.pileTop.material.color.copy(bin.pile.material.color).offsetHSL(0, 0, 0.16);
    }

    if (world.motes) {
      const pos = world.motes.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let y = pos.getY(i) + dt * (0.12 + (i % 5) * 0.02);
        if (y > 4.9) y = 0.35;
        pos.setY(i, y);
      }
      pos.needsUpdate = true;
      world.motes.position.x = Math.sin(time * 0.24) * 0.25;
    }

    for (let i = 0; i < 3; i++) {
      const gem = world['gem' + i];
      if (gem) {
        gem.rotation.y += dt * 0.9;
        gem.position.y = 1.36 + Math.sin(time * 1.8 + i) * 0.03;
      }
    }

    // Windmill sails, birds, conveyor, flag, bucket and chimney smoke.
    if (world.windmill) world.windmill.rotation.z += dt * 0.85;
    if (world.pulley) world.pulley.rotation.z += dt * 0.9;
    if (world.bucket) world.bucket.position.y = 1.28 + Math.sin(time * 1.25) * 0.15;
    if (world.belt) {
      for (const lump of world.belt.lumps) {
        lump.position.x += world.belt.speed * dt;
        if (lump.position.x > 1.7) lump.position.x = -1.7;
        lump.rotation.y += dt * 1.7;
      }
    }
    for (const bird of world.birds) {
      const u = bird.userData;
      const a = time * 0.22 + u.seed;
      bird.position.set(12 + Math.cos(a) * u.r, u.h + Math.sin(time * 0.7 + u.seed) * 0.9, 8 + Math.sin(a) * u.r);
      bird.rotation.y = -a;
      const flap = Math.sin(time * 9 + u.phase) * 0.75;
      u.wingL.rotation.z = flap;
      u.wingR.rotation.z = -flap;
    }
    if (world.flag) {
      const pos = world.flag.mesh.geometry.attributes.position;
      const base = world.flag.base;
      for (let i = 0; i < pos.count; i++) {
        const bx = base[i * 3];
        pos.setZ(i, Math.sin(time * 3.4 + bx * 3.2) * 0.11 * (bx + 0.75));
      }
      pos.needsUpdate = true;
    }
    for (const puff of world.puffs) {
      puff.t = (puff.t + dt * 0.2) % 1;
      puff.mesh.position.set(29.2 + puff.t * 0.9, 6.9 + puff.t * 3.6, 4.9 + Math.sin(puff.t * 6.2) * 0.3);
      puff.mesh.scale.setScalar(0.32 + puff.t * 1.15);
      puff.mesh.rotation.y += dt * 0.6;
    }
    if (world.clockHands) {
      world.clockHands[0].rotation.z = -time * 0.02;
      world.clockHands[1].rotation.z = -time * 0.24;
    }
  };

  return world;
}
