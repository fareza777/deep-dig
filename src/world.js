import * as THREE from 'three';

// World props: vibrant stylized sky, ground, grounded home warehouse with solid
// gables & skylights, anchored waving flag, stepped voxel mesas, and live hooks.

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
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  return tex;
}

function woodTexture() {
  const tex = canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#d79e5e';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) {
      ctx.fillStyle = y % 64 === 0 ? 'rgba(255,244,218,0.18)' : 'rgba(130,80,34,0.12)';
      ctx.fillRect(0, y, w, 30);
      ctx.fillStyle = 'rgba(255,245,220,0.14)';
      ctx.fillRect(0, y, w, 3);
      ctx.fillStyle = 'rgba(92,54,20,0.42)';
      ctx.fillRect(0, y + 30, w, 2);
      // Subtle iron nail dots at plank joints
      ctx.fillStyle = 'rgba(64,40,18,0.48)';
      const jx = ((y / 32) % 2) * 128 + 14;
      ctx.fillRect(jx, y + 10, 4, 4);
      ctx.fillRect(jx, y + 20, 4, 4);
    }
    ctx.strokeStyle = 'rgba(116,74,32,0.16)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 40; i++) {
      const y = (i * 6.4) % h;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(w * 0.3, y + 4, w * 0.65, y - 4, w, y + 1);
      ctx.stroke();
    }
  });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function floorTexture() {
  const tex = canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#c89458';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 64) {
      for (let x = 0; x < w; x += 128) {
        const ox = (x + ((y / 64) % 2) * 64) % w;
        ctx.fillStyle = (x / 128 + y / 64) % 2 === 0 ? 'rgba(255,235,196,0.16)' : 'rgba(96,56,20,0.12)';
        ctx.fillRect(ox, y, 124, 60);
        ctx.fillStyle = 'rgba(255,245,220,0.12)';
        ctx.fillRect(ox, y, 124, 4);
      }
    }
    ctx.strokeStyle = 'rgba(82,48,18,0.42)';
    ctx.lineWidth = 3;
    for (let y = 0; y <= h; y += 64) {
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
    ctx.fillStyle = '#c9493e';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#ffebb8';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.lineWidth = 3;
    ctx.strokeRect(22, 22, w - 44, h - 44);
    ctx.fillStyle = '#ffd15c';
    ctx.beginPath();
    ctx.moveTo(w / 2, 34);
    ctx.lineTo(w - 38, h / 2);
    ctx.lineTo(w / 2, h - 34);
    ctx.lineTo(38, h / 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#8b2f2a';
    ctx.beginPath();
    ctx.moveTo(w / 2, 54);
    ctx.lineTo(w - 60, h / 2);
    ctx.lineTo(w / 2, h - 54);
    ctx.lineTo(60, h / 2);
    ctx.closePath();
    ctx.fill();
  });
}

function flagTexture() {
  return canvasTexture(256, 160, (ctx, w, h) => {
    ctx.fillStyle = '#ffb703';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#e08e00';
    ctx.fillRect(0, 0, 26, h);
    ctx.fillRect(0, 0, w, 14);
    ctx.fillRect(0, h - 14, w, 14);
    // Bold stylized diamond & pickaxe emblem (no faces, crisp industrial look)
    ctx.fillStyle = '#1b2636';
    ctx.beginPath();
    ctx.moveTo(w * 0.56, 26);
    ctx.lineTo(w * 0.8, h * 0.5);
    ctx.lineTo(w * 0.56, h - 26);
    ctx.lineTo(w * 0.32, h * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#52f2f7';
    ctx.beginPath();
    ctx.moveTo(w * 0.56, 44);
    ctx.lineTo(w * 0.71, h * 0.5);
    ctx.lineTo(w * 0.56, h - 44);
    ctx.lineTo(w * 0.41, h * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.moveTo(w * 0.56, 48);
    ctx.lineTo(w * 0.63, h * 0.5);
    ctx.lineTo(w * 0.56, h * 0.52);
    ctx.lineTo(w * 0.49, h * 0.5);
    ctx.closePath();
    ctx.fill();
  });
}

function makeSignTexture(text, sub = '', width = 3.2, height = 1, bg = '#1e2836', fg = '#fff9ec', subColor = '#ffc83d') {
  const cw = 1024;
  const ch = Math.max(180, Math.round(cw * (height / width)));
  return canvasTexture(cw, ch, (ctx, w, h) => {
    // Rich beveled slate background with subtle vertical sheen
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, bg);
    grad.addColorStop(1, '#121923');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle top highlight strip
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(0, 0, w, h * 0.42);

    // Outer dark bevel + inner golden frame
    const pad = Math.round(Math.min(w, h) * 0.07);
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = Math.max(6, Math.round(h * 0.04));
    ctx.strokeRect(pad * 0.5, pad * 0.5, w - pad, h - pad);

    ctx.strokeStyle = 'rgba(255,204,72,0.72)';
    ctx.lineWidth = Math.max(4, Math.round(h * 0.024));
    ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);

    // 4 golden brass corner rivets
    const r = Math.max(6, Math.round(Math.min(w, h) * 0.036));
    const inset = pad + r * 1.9;
    for (const [rx, ry] of [
      [inset, inset],
      [w - inset, inset],
      [inset, h - inset],
      [w - inset, h - inset],
    ]) {
      ctx.fillStyle = '#8a5d10';
      ctx.beginPath();
      ctx.arc(rx + 1, ry + 2, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffcf4d';
      ctx.beginPath();
      ctx.arc(rx, ry, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff5cc';
      ctx.beginPath();
      ctx.arc(rx - r * 0.28, ry - r * 0.28, r * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }

    // Auto-fit main title with generous side margins so letters NEVER touch/clip the frame
    const maxTitleW = w - inset * 2.6;
    let titleSize = Math.round(h * (sub ? 0.4 : 0.48));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    while (titleSize > 24) {
      ctx.font = `900 ${titleSize}px "Trebuchet MS", "Segoe UI", sans-serif`;
      if (ctx.measureText(text).width <= maxTitleW) break;
      titleSize -= 2;
    }
    const titleY = sub ? h * 0.39 : h * 0.52;
    ctx.fillStyle = 'rgba(0,0,0,0.62)';
    ctx.fillText(text, w / 2 + 3, titleY + 4);
    ctx.fillStyle = fg;
    ctx.fillText(text, w / 2, titleY);

    if (sub) {
      // Crisp golden divider line + tiny center diamond between title & subtitle
      const divY = h * 0.62;
      const divW = Math.min(w * 0.58, maxTitleW * 0.78);
      ctx.fillStyle = 'rgba(255,204,72,0.45)';
      ctx.fillRect(w / 2 - divW / 2, divY - 1.5, divW, 3);
      ctx.fillStyle = '#ffc83d';
      const dr = Math.max(4, Math.round(h * 0.026));
      ctx.beginPath();
      ctx.moveTo(w / 2, divY - dr);
      ctx.lineTo(w / 2 + dr, divY);
      ctx.lineTo(w / 2, divY + dr);
      ctx.lineTo(w / 2 - dr, divY);
      ctx.closePath();
      ctx.fill();

      // Auto-fit subtitle cleanly below divider
      let subSize = Math.round(h * 0.19);
      while (subSize > 16) {
        ctx.font = `800 ${subSize}px "Trebuchet MS", "Segoe UI", sans-serif`;
        if (ctx.measureText(sub).width <= maxTitleW) break;
        subSize -= 2;
      }
      const subY = h * 0.79;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillText(sub, w / 2 + 2, subY + 2);
      ctx.fillStyle = subColor;
      ctx.fillText(sub, w / 2, subY);
    }
  });
}

function signBoard(text, sub, width = 3.2, height = 1, bg, fg, subColor) {
  const tex = makeSignTexture(text, sub, width, height, bg, fg, subColor);
  const mat = new THREE.MeshBasicMaterial({ map: tex });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
  mesh.userData.faceTex = tex;
  return mesh;
}

function labelSign(text, color = '#fff8e8', w = 1.4, h = 0.42) {
  const tex = canvasTexture(256, 80, (ctx, cw, ch) => {
    ctx.fillStyle = '#222b38';
    ctx.fillRect(0, 0, cw, ch);
    ctx.strokeStyle = 'rgba(255,255,255,0.24)';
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
  // 256px crisp stylized Roblox-style meadow grass (neutral tintable base for sector themes).
  const tex = canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#e8f0e4';
    ctx.fillRect(0, 0, w, h);
    // Soft organic meadow patches
    for (let i = 0; i < 42; i++) {
      const px = ((i * 73) % w);
      const py = ((i * 109) % h);
      const r = 18 + (i % 4) * 10;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,248,0.14)' : 'rgba(176,196,170,0.16)';
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Crisp stylized diagonal grass blades
    ctx.lineCap = 'round';
    for (let i = 0; i < 320; i++) {
      const px = (i * 47) % w;
      const py = (i * 83) % h;
      const len = 6 + (i % 5) * 1.6;
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(154,178,148,0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + ((i % 2) ? 2.5 : -2.5), py - len);
      ctx.stroke();
    }
  });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const BIN_CATS = [
  { key: 'soil', label: 'SOIL', items: ['dirt', 'clay'], color: 0x9c673a, z: 4.85 },
  { key: 'stone', label: 'STONE', items: ['limestone', 'basalt', 'thermal'], color: 0x8f8a7a, z: 6.5 },
  { key: 'metal', label: 'METAL', items: ['copper', 'iron', 'silver'], color: 0xd0a884, z: 8.15 },
  { key: 'gem', label: 'GEMS', items: ['gold', 'amethyst', 'ruby', 'diamond'], color: 0xffc83d, z: 9.8 },
  { key: 'rare', label: 'RARE', items: ['geode', 'fossil', 'sulfur', 'coolant'], color: 0x86d9eb, z: 11.45 },
];

const BLOCK_COLORS = {
  dirt: 0x9c673a,
  clay: 0xc9764a,
  limestone: 0xd6d1bc,
  basalt: 0x566073,
  thermal: 0x733b2b,
  fossil: 0xe6d4a3,
  copper: 0xeb8d44,
  iron: 0xc5cdd6,
  silver: 0xebf4fc,
  gold: 0xffd043,
  amethyst: 0xb975ff,
  ruby: 0xff4c6b,
  diamond: 0x52f2f7,
  geode: 0x9bc4ec,
  sulfur: 0xf4e34c,
  coolant: 0x7ce8ff,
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
      storage: { pos: new THREE.Vector3(26.9, 0, 8.15), r: 2.1, label: 'DEPOSIT ALL', action: 'deposit' },
      trade: { pos: new THREE.Vector3(23.9, 0, 11.2), r: 1.9, label: 'TRADING COUNTER', action: 'trade' },
      bench: { pos: new THREE.Vector3(23.9, 0, 6.2), r: 1.8, label: 'UPGRADE BENCH', action: 'bench' },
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

  // ---------------- Vibrant Sky Dome ----------------
  const skyGeo = new THREE.SphereGeometry(240, 28, 18);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x1b8cff) },
      midColor: { value: new THREE.Color(0x99dcff) },
      bottomColor: { value: new THREE.Color(0xfff5d6) },
      sunDir: { value: new THREE.Vector3(0.48, 0.58, 0.36).normalize() },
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
        vec3 col = mix(bottomColor, midColor, smoothstep(-0.06, 0.24, h));
        col = mix(col, topColor, smoothstep(0.16, 0.85, h));
        float sun = pow(max(dot(d, sunDir), 0.0), 260.0);
        float glow = pow(max(dot(d, sunDir), 0.0), 9.0) * 0.22;
        col += vec3(1.0, 0.96, 0.82) * (sun * 1.1 + glow);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  sky.frustumCulled = false;
  scene.add(sky);
  world.skyMat = skyMat;

  scene.fog = new THREE.Fog(0xc4ebff, 90, 240);

  // Bright stylized daylight lights (Roblox-style crisp saturation).
  const hemi = new THREE.HemisphereLight(0xe4f5ff, 0x8f7a56, 1.45);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff7e2, 2.05);
  sun.position.set(28, 44, 20);
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xb2dcff, 0.55);
  fill.position.set(-24, 20, -14);
  scene.add(fill);
  world.lights = { hemi, sun, fill };

  // ---------------- Ground Plane ----------------
  const grassTex = groundTexture();
  const groundMats = [];
  const rects = [
    { x: -48, z: -48, w: 48, d: 112 },
    { x: 16, z: -48, w: 64, d: 112 },
    { x: 0, z: -48, w: 16, d: 48 },
    { x: 0, z: 16, w: 16, d: 48 },
  ];
  for (const r of rects) {
    const geo = new THREE.PlaneGeometry(r.w, r.d);
    const map = grassTex.clone();
    map.repeat.set(r.w / 6, r.d / 6);
    map.needsUpdate = true;
    const mat = new THREE.MeshLambertMaterial({ map, color: 0x86cc52 });
    groundMats.push(mat);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(r.x + r.w / 2, -0.015, r.z + r.d / 2);
    group.add(mesh);
  }

  // Warm compacted dirt path from the plot edge to the warehouse steps.
  const pathMat = new THREE.MeshLambertMaterial({ color: 0xc9a36f });
  const path = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 5.6), pathMat);
  path.rotation.x = -Math.PI / 2;
  path.position.set(18.6, 0.006, 8.5);
  group.add(path);

  // Plot edge timber kerb blocks (seated cleanly on y = 0).
  const kerbMat = new THREE.MeshLambertMaterial({ color: 0x7c502d, flatShading: true });
  const kerbCapMat = new THREE.MeshLambertMaterial({ color: 0x99663c, flatShading: true });
  for (let i = 0; i < 16; i += 2) {
    for (const [cx, cz, rot] of [
      [i + 1, -0.25, 0],
      [i + 1, 16.25, 0],
      [-0.25, i + 1, Math.PI / 2],
      [16.25, i + 1, Math.PI / 2],
    ]) {
      const kerb = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.28, 0.5), kerbMat);
      kerb.position.set(cx, 0.14, cz);
      kerb.rotation.y = rot;
      group.add(kerb);
    }
  }
  // Corner bollard caps so plot corners finish cleanly.
  for (const [kx, kz] of [
    [-0.25, -0.25],
    [16.25, -0.25],
    [-0.25, 16.25],
    [16.25, 16.25],
  ]) {
    const corner = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.36, 0.58), kerbCapMat);
    corner.position.set(kx, 0.18, kz);
    group.add(corner);
  }

  // ---------------- Home Warehouse (Properly Grounded Roof, Gables & Skylights) ----------------
  const WH = { x: 24.9, z: 8.6, w: 10.2, d: 9.2, h: 5.2 };
  const woodDark = 0x87562c;
  const steel = 0x52606e;

  // Stone foundation plinth + wood plank floor.
  const plinth = box(WH.w + 1.1, 0.22, WH.d + 1.1, 0x7a8088, { x: WH.x, y: 0.11, z: WH.z });
  group.add(plinth);
  const floorMat = new THREE.MeshLambertMaterial({ map: floorTexture() });
  const floor = new THREE.Mesh(new THREE.BoxGeometry(WH.w + 0.6, 0.16, WH.d + 0.6), floorMat);
  floor.position.set(WH.x, 0.26, WH.z);
  group.add(floor);
  // Front entry step seated cleanly on ground.
  const step = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.2, 5.8), floorMat);
  step.position.set(WH.x - WH.w / 2 - 0.65, 0.1, WH.z);
  group.add(step);

  // Walls: back + two sides, front open.
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(0.36, WH.h, WH.d + 0.36), wallMat);
  backWall.position.set(WH.x + WH.w / 2, WH.h / 2, WH.z);
  const sideA = new THREE.Mesh(new THREE.BoxGeometry(WH.w + 0.2, WH.h, 0.36), wallMat);
  sideA.position.set(WH.x, WH.h / 2, WH.z - WH.d / 2);
  const sideB = sideA.clone();
  sideB.position.z = WH.z + WH.d / 2;
  group.add(backWall, sideA, sideB);

  // Baseboards.
  for (const [w, d, x, z] of [
    [0.12, WH.d, WH.x + WH.w / 2 - 0.22, WH.z],
    [WH.w, 0.12, WH.x, WH.z - WH.d / 2 + 0.22],
    [WH.w, 0.12, WH.x, WH.z + WH.d / 2 - 0.22],
  ]) {
    group.add(box(w, 0.45, d, woodDark, { x, y: 0.45, z }));
  }

  // Front posts + header beam.
  for (const z of [WH.z - WH.d / 2 + 0.28, WH.z + WH.d / 2 - 0.28]) {
    group.add(box(0.42, WH.h, 0.42, woodDark, { x: WH.x - WH.w / 2, y: WH.h / 2, z }));
    group.add(box(0.58, 0.28, 0.58, 0x6b4121, { x: WH.x - WH.w / 2, y: 0.28, z }));
  }
  group.add(box(0.4, 0.5, WH.d + 0.4, woodDark, { x: WH.x - WH.w / 2, y: WH.h - 0.25, z: WH.z }));

  // Interior ceiling trusses resting squarely on side walls.
  for (let i = 0; i < 4; i++) {
    const z = WH.z - WH.d / 2 + 1.1 + i * ((WH.d - 2.2) / 3);
    group.add(box(WH.w + 0.1, 0.2, 0.22, woodDark, { x: WH.x, y: WH.h - 0.1, z }));
  }

  // Gable roof geometry — mathematically anchored directly onto top of walls (y = WH.h)!
  const roofRise = 1.45;
  const wallHalfW = WH.w / 2; // 5.1
  const overhang = 0.65;
  const roofAngle = Math.atan2(roofRise, wallHalfW);
  const cosA = Math.cos(roofAngle);
  const sinA = Math.sin(roofAngle);
  const slopeRun = wallHalfW + overhang;
  const slopeLen = slopeRun / cosA;
  const roofDepth = WH.d + 1.15;

  // Solid triangular gable infill walls on both N & S ends (completely eliminates floating-roof gap!).
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-wallHalfW - 0.08, 0);
  gableShape.lineTo(wallHalfW + 0.08, 0);
  gableShape.lineTo(0, roofRise + 0.06);
  gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.34, bevelEnabled: false });
  const gableMat = new THREE.MeshLambertMaterial({ color: 0xc2884b, flatShading: true });
  for (const zPos of [WH.z - WH.d / 2 - 0.17, WH.z + WH.d / 2 - 0.17]) {
    const gable = new THREE.Mesh(gableGeo, gableMat);
    gable.position.set(WH.x, WH.h - 0.04, zPos);
    group.add(gable);
  }

  // Two roof slopes resting directly on the gable peaks and wall top-plates.
  const roofMat = new THREE.MeshLambertMaterial({ color: 0xb05f2c, flatShading: true });
  const shingleMat = new THREE.MeshLambertMaterial({ color: 0x8c471f, flatShading: true });
  const roofThickness = 0.2;

  for (const side of [-1, 1]) {
    // Pivot right at the ridge peak (WH.x, WH.h + roofRise, WH.z) so the roof plane
    // touches the wall top exactly at x = side * wallHalfW, y = WH.h!
    const slopePivot = new THREE.Group();
    slopePivot.position.set(WH.x, WH.h + roofRise, WH.z);
    slopePivot.rotation.z = -side * roofAngle;

    const panel = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, roofThickness, roofDepth), roofMat);
    panel.position.set(side * (slopeLen / 2), roofThickness / 2, 0);
    slopePivot.add(panel);

    // Shingle rib courses sitting flush on top of the roof panel along the slope.
    for (let i = 1; i <= 4; i++) {
      const distFromRidge = (i / 5) * slopeLen;
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, roofDepth - 0.08), shingleMat);
      rib.position.set(side * distFromRidge, roofThickness + 0.025, 0);
      slopePivot.add(rib);
    }

    // Properly angled skylight frame & glass pane flush on each roof slope (no floating glass!).
    const skyW = 1.9;
    const skyD = WH.d * 0.46;
    const skyX = side * (slopeLen * 0.46);
    const frameRim = new THREE.Mesh(new THREE.BoxGeometry(skyW + 0.24, 0.1, skyD + 0.24), new THREE.MeshLambertMaterial({ color: 0x455360, flatShading: true }));
    frameRim.position.set(skyX, roofThickness + 0.04, 0);
    slopePivot.add(frameRim);

    const glassPane = new THREE.Mesh(
      new THREE.BoxGeometry(skyW, 0.12, skyD),
      new THREE.MeshBasicMaterial({ color: 0xb8ecff, transparent: true, opacity: 0.52 })
    );
    glassPane.position.set(skyX, roofThickness + 0.045, 0);
    slopePivot.add(glassPane);

    // Gable verge trim boards seated squarely under the roof overhang.
    for (const zEnd of [-roofDepth / 2 + 0.08, roofDepth / 2 - 0.08]) {
      const barge = new THREE.Mesh(new THREE.BoxGeometry(slopeLen + 0.08, 0.26, 0.14), new THREE.MeshLambertMaterial({ color: woodDark, flatShading: true }));
      barge.position.set(side * (slopeLen / 2), -0.02, zEnd);
      slopePivot.add(barge);
    }

    group.add(slopePivot);
  }

  // Heavy ridge cap sealing the apex of the two slopes.
  group.add(box(0.44, 0.28, roofDepth + 0.18, 0x6b3b1b, { x: WH.x, y: WH.h + roofRise + 0.18, z: WH.z }));

  // Contract-ready golden roof beacon seated flush on top of the solid ridge cap (x = WH.x).
  const ridgeTopY = WH.h + roofRise + 0.32;
  const beaconBase = box(0.56, 0.18, 0.56, steel, { x: WH.x, y: ridgeTopY + 0.06, z: WH.z });
  const beaconGlobeMat = new THREE.MeshBasicMaterial({ color: 0x4b5868 });
  const beaconGlobe = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.38, 8), beaconGlobeMat);
  beaconGlobe.position.set(WH.x, ridgeTopY + 0.34, WH.z);
  const beaconCap = box(0.46, 0.08, 0.46, steel, { x: WH.x, y: ridgeTopY + 0.56, z: WH.z });
  const beaconLight = new THREE.PointLight(0xffcb3d, 0, 12, 2);
  beaconLight.position.set(WH.x, ridgeTopY + 0.65, WH.z);
  group.add(beaconBase, beaconGlobe, beaconCap, beaconLight);
  world.beacon = { mat: beaconGlobeMat, light: beaconLight, active: false };

  // Warehouse front fascia sign (mounted cleanly below front roof overhang, zero clipping).
  const signY = WH.h - 0.76;
  const whSignBack = box(0.14, 1.08, 5.18, 0x5c371b, { x: WH.x - WH.w / 2 - 0.14, y: signY, z: WH.z });
  group.add(whSignBack);
  const whSign = signBoard('HOME WAREHOUSE', 'AUTO-STORE · SELL · UPGRADE', 5.04, 0.98);
  whSign.position.set(WH.x - WH.w / 2 - 0.22, signY, WH.z);
  whSign.rotation.y = -Math.PI / 2;
  group.add(whSign);

  // Hanging lanterns firmly chained to the ceiling trusses.
  const lanterns = [];
  const lanternMat = new THREE.MeshBasicMaterial({ color: 0xfff2ba });
  for (const [lx, lz] of [
    [WH.x - 2.2, WH.z - 2.2],
    [WH.x - 2.2, WH.z + 2.2],
  ]) {
    const chain = box(0.05, 1.35, 0.05, 0x3a444e, { x: lx, y: WH.h - 0.78, z: lz });
    const cage = box(0.38, 0.44, 0.38, 0x45505c, { x: lx, y: WH.h - 1.62, z: lz });
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.28), lanternMat);
    bulb.position.set(lx, WH.h - 1.62, lz);
    group.add(chain, cage, bulb);
    const light = new THREE.PointLight(0xffdfa6, 12, 14, 2);
    light.position.set(lx, WH.h - 1.72, lz);
    group.add(light);
    lanterns.push({ light, bulb, seed: Math.random() * 9 });
  }
  const binLight = new THREE.PointLight(0xffe6b8, 8, 10, 2);
  binLight.position.set(WH.x + 2.8, 3.3, WH.z);
  group.add(binLight);

  // Rug sitting right on top of the floor planks.
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 3.6), new THREE.MeshLambertMaterial({ map: rugTexture() }));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(WH.x - 0.8, 0.35, WH.z);
  group.add(rug);

  // ---------------- Storage Bins (Visible Stock) ----------------
  const binWood = new THREE.MeshLambertMaterial({ color: 0xbc8540, flatShading: true });
  for (const cat of BIN_CATS) {
    const bx = WH.x + 3.1;
    const bin = new THREE.Group();
    bin.position.set(bx, 0.34, cat.z);

    const base = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 1.5), binWood);
    base.position.y = 0.45;
    bin.add(base);
    for (const [dx, dz] of [
      [-0.8, 0],
      [0.8, 0],
      [0, -0.75],
      [0, 0.75],
    ]) {
      bin.add(box(dx === 0 ? 1.66 : 0.1, 0.24, dz === 0 ? 1.56 : 0.1, 0x7d5227, { x: dx, y: 0.96, z: dz }));
    }
    const pileMat = new THREE.MeshLambertMaterial({ color: cat.color, flatShading: true });
    const pile = new THREE.Mesh(new THREE.BoxGeometry(1.28, 1, 1.22), pileMat);
    pile.position.y = 0.96;
    bin.add(pile);
    const pileTop = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.1, 1.26), new THREE.MeshLambertMaterial({ color: 0xffffff }));
    bin.add(pileTop);

    const tag = labelSign(cat.label);
    tag.position.set(-0.86, 1.5, 0);
    tag.rotation.y = -Math.PI / 2;
    bin.add(tag);

    group.add(bin);
    world.bins.push({
      cat,
      group: bin,
      pos: new THREE.Vector3(bx, 1.35, cat.z),
      pile,
      pileTop,
      fill: 0.05,
      target: 0.05,
      color: new THREE.Color(cat.color),
      targetColor: new THREE.Color(cat.color),
      bump: 0,
      impact: 0,
    });
  }

  // Storage stock board mounted flush on the back wall.
  const boardCanvas = document.createElement('canvas');
  boardCanvas.width = 512;
  boardCanvas.height = 256;
  const boardTex = new THREE.CanvasTexture(boardCanvas);
  boardTex.colorSpace = THREE.SRGBColorSpace;
  const boardMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(4.6, 2.3),
    new THREE.MeshBasicMaterial({ map: boardTex })
  );
  boardMesh.position.set(WH.x + WH.w / 2 - 0.22, 3.55, WH.z);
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
    ctx.fillStyle = '#1b2430';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(255,212,92,0.35)';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = '#ffc83d';
    ctx.font = 'bold 34px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WAREHOUSE STOCK', w / 2, 56);
    ctx.fillStyle = '#fff8e8';
    ctx.font = 'bold 76px "Trebuchet MS", sans-serif';
    ctx.fillText(text, w / 2, 146);
    const pct = Math.max(0, Math.min(1, cap > 0 ? total / cap : 0));
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(58, 176, w - 116, 26);
    ctx.fillStyle = pct > 0.92 ? '#ff4c6b' : '#2ee0c4';
    ctx.fillRect(58, 176, (w - 116) * pct, 26);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(58, 176, w - 116, 26);
    ctx.fillStyle = '#a9c0d6';
    ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
    ctx.fillText('WALK IN TO AUTO-DEPOSIT', w / 2, 232);
    boardTex.needsUpdate = true;
  }
  drawBoard(0, 300);

  // Deposit ring on the floor.
  const storeMark = new THREE.Mesh(
    new THREE.RingGeometry(1.15, 1.5, 28),
    new THREE.MeshBasicMaterial({ color: 0xffd35c, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
  );
  storeMark.rotation.x = -Math.PI / 2;
  storeMark.position.set(26.6, 0.36, WH.z);
  group.add(storeMark);
  world.storeMark = storeMark;

  // ---------------- Trading Counter (North Side) ----------------
  const counterX = 24.0;
  const counterZ = 11.95;
  const counterTop = box(3.1, 0.16, 1.15, 0x3f5468, { x: counterX, y: 1.24, z: counterZ });
  const counterBase = box(2.9, 0.9, 0.95, woodDark, { x: counterX, y: 0.78, z: counterZ });
  group.add(counterTop, counterBase);
  for (let i = 0; i < 6; i++) {
    group.add(box(0.07, 0.8, 0.07, 0x6f4525, { x: counterX - 1.25 + i * 0.5, y: 0.78, z: counterZ - 0.48 }));
  }
  group.add(box(0.52, 0.34, 0.44, 0x2b3a4d, { x: counterX - 1.0, y: 1.49, z: counterZ }));
  group.add(box(0.38, 0.24, 0.06, 0x8fe3d2, { x: counterX - 1.0, y: 1.53, z: counterZ - 0.25 }));
  const caseGlass = new THREE.Mesh(
    new THREE.BoxGeometry(1.0, 0.62, 0.72),
    new THREE.MeshBasicMaterial({ color: 0xcfeaff, transparent: true, opacity: 0.26 })
  );
  caseGlass.position.set(counterX + 0.85, 1.62, counterZ);
  group.add(caseGlass);
  const gemMats = [0xb975ff, 0xff4c6b, 0x52f2f7];
  for (let i = 0; i < 3; i++) {
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), new THREE.MeshBasicMaterial({ color: gemMats[i] }));
    gem.position.set(counterX + 0.58 + i * 0.28, 1.48, counterZ);
    gem.rotation.y = i;
    group.add(gem);
    world['gem' + i] = gem;
  }
  const tradeSign = signBoard('TRADE', 'SELL ORE', 2.2, 0.78);
  tradeSign.position.set(counterX, 2.7, WH.z + WH.d / 2 - 0.21);
  tradeSign.rotation.y = Math.PI;
  group.add(tradeSign);

  // Chalkboard with today's demand, mounted flush on the north wall.
  const chalkCanvas = document.createElement('canvas');
  chalkCanvas.width = 384;
  chalkCanvas.height = 224;
  const chalkTex = new THREE.CanvasTexture(chalkCanvas);
  chalkTex.colorSpace = THREE.SRGBColorSpace;
  const chalk = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.55), new THREE.MeshBasicMaterial({ map: chalkTex }));
  chalk.position.set(counterX + 2.55, 2.75, WH.z + WH.d / 2 - 0.21);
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
    ctx.fillStyle = '#203830';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(235,245,235,0.38)';
    ctx.lineWidth = 5;
    ctx.strokeRect(9, 9, w - 18, h - 18);
    ctx.fillStyle = '#e8f4e6';
    ctx.font = 'bold 26px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText("TODAY'S DEMAND", w / 2, 52);
    ctx.fillStyle = '#ffd35c';
    ctx.font = 'bold 42px "Trebuchet MS", sans-serif';
    ctx.fillText(name || '—', w / 2, 116);
    ctx.fillStyle = '#8ef5db';
    ctx.font = 'bold 30px "Trebuchet MS", sans-serif';
    ctx.fillText(mult ? '×' + Number(mult).toFixed(1) + ' PER UNIT' : 'CHECK THE COUNTER', w / 2, 172);
    chalkTex.needsUpdate = true;
  }
  drawChalk('—', 0);

  // ---------------- Upgrade Bench (South Side) ----------------
  const benchX = 24.0;
  const benchZ = 5.35;
  const benchTop = box(3.1, 0.16, 1.05, 0x7d8b99, { x: benchX, y: 1.12, z: benchZ });
  const benchLegA = box(0.18, 0.8, 0.85, steel, { x: benchX - 1.3, y: 0.72, z: benchZ });
  const benchLegB = box(0.18, 0.8, 0.85, steel, { x: benchX + 1.3, y: 0.72, z: benchZ });
  group.add(benchTop, benchLegA, benchLegB);
  // Pegboard mounted flush on the south wall.
  group.add(box(3.0, 1.3, 0.08, 0x7c5a34, { x: benchX, y: 2.08, z: WH.z - WH.d / 2 + 0.22 }));
  const toolMats = [0xc4cbd2, 0xffb703, 0x55616e];
  for (let i = 0; i < 5; i++) {
    const t = box(0.1, 0.66, 0.06, toolMats[i % 3], { x: benchX - 1.15 + i * 0.57, y: 2.12, z: WH.z - WH.d / 2 + 0.29 });
    t.rotation.z = (i % 2 ? 1 : -1) * 0.14;
    group.add(t);
  }
  group.add(box(0.6, 0.32, 0.3, 0xffb703, { x: benchX - 0.8, y: 1.36, z: benchZ }));
  group.add(box(0.4, 0.12, 0.12, 0xd8e2ec, { x: benchX - 0.28, y: 1.36, z: benchZ }));
  const benchSign = signBoard('UPGRADES', 'TOOLS & RIG', 2.2, 0.74);
  benchSign.position.set(benchX, 3.15, WH.z - WH.d / 2 + 0.21);
  group.add(benchSign);

  // ---------------- Warehouse Yard Crates & Barrels (Grounded + Upgrade Scaling) ----------------
  const crateMat = new THREE.MeshLambertMaterial({ color: 0xcf9350, flatShading: true });
  const crateDark = new THREE.MeshLambertMaterial({ color: 0x996430, flatShading: true });
  const baseCrates = [
    [19.05, 0.44, 12.6, 0.18],
    [19.05, 1.32, 12.6, -0.08],
    [19.15, 0.44, 4.55, 0.32],
  ];
  for (const [x, y, z, r] of baseCrates) {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.88, 0.88), y > 1 ? crateDark : crateMat);
    crate.position.set(x, y, z);
    crate.rotation.y = r;
    group.add(crate);
  }
  // Extra crates that unlock visually as Warehouse Storage level increases (Lv 2..6).
  const upgradeCrates = [];
  const extraSpecs = [
    { lv: 2, x: 18.2, y: 0.44, z: 13.3, r: 0.12 },
    { lv: 3, x: 19.2, y: 0.44, z: 3.6, r: -0.22 },
    { lv: 4, x: 19.2, y: 1.32, z: 4.55, r: 0.14 },
    { lv: 5, x: 20.6, y: 0.44, z: 14.1, r: 0.08 },
    { lv: 6, x: 20.6, y: 1.32, z: 14.1, r: -0.18 },
  ];
  for (const sp of extraSpecs) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.86, 0.86), sp.lv % 2 === 0 ? crateMat : crateDark);
    c.position.set(sp.x, sp.y, sp.z);
    c.rotation.y = sp.r;
    c.visible = false;
    group.add(c);
    upgradeCrates.push({ mesh: c, lv: sp.lv });
  }
  world.setStorageLevel = (lvl) => {
    for (const u of upgradeCrates) u.mesh.visible = lvl >= u.lv;
  };

  const barrelMat = new THREE.MeshLambertMaterial({ color: 0x8f5f2e, flatShading: true });
  const hoopMat = new THREE.MeshLambertMaterial({ color: 0x66727d, flatShading: true });
  for (const [x, z] of [
    [29.1, 12.75],
    [20.5, 12.6],
    [20.3, 4.35],
  ]) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.72, 8), barrelMat);
    barrel.position.set(x, 0.7, z);
    group.add(barrel);
    const hoop = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.1, 8), hoopMat);
    hoop.position.set(x, 0.88, z);
    group.add(hoop);
  }
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.2, 0.38, 7), barrelMat);
  pot.position.set(18.9, 0.19, 11.75);
  group.add(pot);
  const plant = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.24, 0.52), new THREE.MeshLambertMaterial({ color: 0x4db33b, flatShading: true }));
  plant.position.set(18.9, 0.48, 11.75);
  plant.rotation.y = 0.5;
  group.add(plant);

  // Dig site sign firmly mounted on two posts.
  const plotSignBack = box(2.5, 0.92, 0.12, 0x6f4a2c, { x: 8, y: 2.15, z: 17.4 });
  const plotSign = signBoard('DIG SITE', 'OPEN CLAIM', 2.4, 0.84);
  plotSign.position.set(8, 2.15, 17.47);
  const plotSignBackFace = signBoard('DIG SITE', 'OPEN CLAIM', 2.4, 0.84);
  plotSignBackFace.position.set(8, 2.15, 17.33);
  plotSignBackFace.rotation.y = Math.PI;
  group.add(plotSignBack, plotSign, plotSignBackFace);
  for (const dx of [-1.1, 1.1]) {
    group.add(box(0.16, 2.55, 0.16, 0x6f4a2c, { x: 8 + dx, y: 1.275, z: 17.4 }));
  }

  // ---------------- Stylized Horizon & Scenery (Stepped Voxel Mesas, Trees, Crane) ----------------
  const hillTopMat = new THREE.MeshLambertMaterial({ color: 0x66ad46, flatShading: true });
  const hillCliffMat = new THREE.MeshLambertMaterial({ color: 0x7d8a7a, flatShading: true });
  const hillMeshes = [];
  // Stepped Roblox-style blocky mesas around the outer horizon instead of blobby spheres!
  const mesaSpecs = [
    [-58, -32, 26, 22, 6.5, 0.22],
    [-12, -68, 34, 24, 8.2, -0.15],
    [54, -46, 28, 24, 7.0, 0.3],
    [58, 52, 30, 26, 7.6, -0.25],
    [-54, 46, 28, 24, 6.8, 0.18],
    [14, 68, 32, 22, 6.2, 0.06],
  ];
  for (const [mx, mz, mw, md, mh, mrot] of mesaSpecs) {
    const mesa = new THREE.Group();
    mesa.position.set(mx, 0, mz);
    mesa.rotation.y = mrot;
    // Lower rock tier
    const baseCliff = new THREE.Mesh(new THREE.BoxGeometry(mw, mh * 0.55, md), hillCliffMat);
    baseCliff.position.y = mh * 0.275 - 0.05;
    const baseCap = new THREE.Mesh(new THREE.BoxGeometry(mw + 0.4, 0.55, md + 0.4), hillTopMat);
    baseCap.position.y = mh * 0.55;
    // Upper stepped terrace
    const topCliff = new THREE.Mesh(new THREE.BoxGeometry(mw * 0.62, mh * 0.45, md * 0.62), hillCliffMat);
    topCliff.position.set(mw * 0.08, mh * 0.55 + mh * 0.225, -md * 0.06);
    const topCap = new THREE.Mesh(new THREE.BoxGeometry(mw * 0.62 + 0.4, 0.55, md * 0.62 + 0.4), hillTopMat);
    topCap.position.set(mw * 0.08, mh + 0.18, -md * 0.06);
    mesa.add(baseCliff, baseCap, topCliff, topCap);
    group.add(mesa);
    hillMeshes.push(mesa);
  }

  // Stylized blocky trees (clusters with varied sizes & vivid foliage).
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x7a4e2a, flatShading: true });
  const leafMats = [
    new THREE.MeshLambertMaterial({ color: 0x45a83c, flatShading: true }),
    new THREE.MeshLambertMaterial({ color: 0x5cc449, flatShading: true }),
    new THREE.MeshLambertMaterial({ color: 0x398c34, flatShading: true }),
  ];
  const treeSpots = [
    [-9, 6],
    [-12, 11],
    [-14, 19],
    [32, 19],
    [36, 15],
    [33, -4],
    [37, 1],
    [6, 30],
    [-6, 28],
    [-11, -10],
    [16, -15],
    [-20, 2],
  ];
  const treeCrowns = [];
  treeSpots.forEach(([x, z], idx) => {
    const th = 2.4 + ((idx * 37) % 14) * 0.12;
    const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.48, th, 0.48), trunkMat);
    trunk.position.set(x, th / 2, z);
    group.add(trunk);
    const crown = new THREE.Group();
    crown.position.set(x, th, z);
    for (let i = 0; i < 3; i++) {
      const size = 2.5 - i * 0.54;
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(size, 0.92, size), leafMats[(idx + i) % 3]);
      leaf.position.set(0, 0.38 + i * 0.68, 0);
      leaf.rotation.y = (idx * 0.4 + i * 0.35) % 1.2;
      crown.add(leaf);
    }
    crown.userData.seed = idx * 1.37;
    group.add(crown);
    treeCrowns.push(crown);
  });
  world.treeCrowns = treeCrowns;

  // Distant industrial mining derrick / crane silhouette for strong world storytelling.
  const crane = new THREE.Group();
  crane.position.set(-16, 0, -18);
  const craneMat = new THREE.MeshLambertMaterial({ color: 0xf2a900, flatShading: true });
  const craneBase = box(3.2, 0.6, 3.2, 0x6f7a85, { x: 0, y: 0.3, z: 0 });
  crane.add(craneBase);
  for (const [cx, cz] of [
    [-1.1, -1.1],
    [1.1, -1.1],
    [-1.1, 1.1],
    [1.1, 1.1],
  ]) {
    crane.add(box(0.28, 12.0, 0.28, 0xf2a900, { x: cx, y: 6.3, z: cz }));
  }
  for (let y = 2.6; y <= 11.4; y += 2.8) {
    crane.add(box(2.4, 0.2, 2.4, 0xd48d00, { x: 0, y, z: 0 }));
  }
  const craneArm = new THREE.Group();
  craneArm.position.set(0, 12.2, 0);
  craneArm.add(new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.65, 0.85), craneMat));
  const counterW = box(1.8, 1.1, 1.2, 0x52606e, { x: -4.8, y: 0.1, z: 0 });
  const hookCable = box(0.08, 4.2, 0.08, 0x3b444f, { x: 4.6, y: -2.1, z: 0 });
  const hookBlock = box(0.6, 0.5, 0.6, 0x3b444f, { x: 4.6, y: -4.3, z: 0 });
  craneArm.add(counterW, hookCable, hookBlock);
  crane.add(craneArm);
  group.add(crane);
  world.craneArm = craneArm;

  // Scattered boulders seated on y = 0.
  const rockMat = new THREE.MeshLambertMaterial({ color: 0x8d959e, flatShading: true });
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 + 0.18;
    const dist = 25 + (i % 3) * 3.5;
    const r = 0.72 + (i % 4) * 0.22;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), rockMat);
    rock.position.set(8 + Math.cos(angle) * dist, r * 0.45, 8 + Math.sin(angle) * dist);
    rock.rotation.set(i * 0.7, i * 1.1, i * 0.4);
    group.add(rock);
  }

  // Lamp posts with concrete pedestals near the plot.
  for (const [x, z] of [
    [1.2, 17.2],
    [15.8, 17.2],
    [17.6, 1.2],
  ]) {
    const base = box(0.46, 0.24, 0.46, 0x6f7a85, { x, y: 0.12, z });
    const pole = box(0.16, 3.4, 0.16, 0x45505b, { x, y: 1.82, z });
    const head = box(0.46, 0.34, 0.46, 0xfff5c8, { x, y: 3.62, z });
    const cap = box(0.6, 0.14, 0.6, 0x3a444e, { x, y: 3.84, z });
    group.add(base, pole, head, cap);
  }

  // Perimeter wooden fence (continuous rails + grounded posts).
  const railWood = new THREE.MeshLambertMaterial({ color: 0xa67c4b, flatShading: true });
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
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.08, 0.18), railWood);
    post.position.set(8 + Math.cos(a) * 34, 0.54, 8 + Math.sin(a) * 34);
    group.add(post);
  }

  // Bright fluffy blocky clouds.
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.94 });
  for (let i = 0; i < 9; i++) {
    const cloud = new THREE.Group();
    const parts = 3 + (i % 3);
    for (let p = 0; p < parts; p++) {
      const w = 3.4 + ((i + p) % 3) * 1.4;
      const piece = new THREE.Mesh(new THREE.BoxGeometry(w, 1.25, 2.4 + (p % 2)), cloudMat);
      piece.position.set(p * 2.5 - parts, (p % 2) * 0.45, (p % 3) * 0.8);
      cloud.add(piece);
    }
    cloud.position.set(-45 + i * 13, 25 + (i % 4) * 3.2, -36 + ((i * 23) % 76));
    cloud.userData.speed = 0.48 + (i % 3) * 0.25;
    group.add(cloud);
    world.clouds.push(cloud);
  }

  // Dust motes inside the warehouse.
  const moteCount = 64;
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = WH.x - 4.2 + Math.random() * 8.4;
    motePos[i * 3 + 1] = 0.5 + Math.random() * 4.2;
    motePos[i * 3 + 2] = WH.z - 4.0 + Math.random() * 8.0;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const motes = new THREE.Points(
    moteGeo,
    new THREE.PointsMaterial({ color: 0xffe8ba, size: 0.075, transparent: true, opacity: 0.55, depthWrite: false })
  );
  group.add(motes);
  world.motes = motes;

  // ---------------- Mine Timber Supports ----------------
  const timberMat = new THREE.MeshLambertMaterial({ color: 0xa4713c, flatShading: true });
  const timberDark = new THREE.MeshLambertMaterial({ color: 0x6f4820, flatShading: true });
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
      g.add(post);
    }
    const beam = new THREE.Mesh(beamGeo, timberMat);
    beam.position.set(0, 0.44, 0);
    g.add(beam);
    const beamLow = new THREE.Mesh(beamGeo, timberDark);
    beamLow.position.set(0, -0.43, 0);
    beamLow.scale.y = 0.7;
    g.add(beamLow);
    const frameLamp = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.16, 0.16),
      new THREE.MeshBasicMaterial({ color: 0xffe2a6 })
    );
    frameLamp.position.set(0, 0.3, 0);
    g.add(frameLamp);
    frameGroup.add(g);
    world.frames.push(g);
    if (world.frames.length > 26) frameGroup.remove(world.frames.shift());
  };

  // ---------------- Mine Cart & Rails ----------------
  const railMat = new THREE.MeshLambertMaterial({ color: 0x7e8a96, flatShading: true });
  const cartZ = 17.6;
  for (const dz of [-0.32, 0.32]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.08, 0.1), railMat);
    rail.position.set(9.6, 0.09, cartZ + dz);
    group.add(rail);
  }
  for (let i = 0; i < 9; i++) {
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.94), timberDark);
    tie.position.set(6.6 + i * 0.8, 0.03, cartZ);
    group.add(tie);
  }
  const cart = new THREE.Group();
  cart.position.set(13.4, 0, cartZ);
  const cartMetal = new THREE.MeshLambertMaterial({ color: 0x6f7c8a, flatShading: true });
  const cartBody = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.58, 0.9), cartMetal);
  cartBody.position.y = 0.56;
  cart.add(cartBody);
  const cartLoad = new THREE.Mesh(
    new THREE.BoxGeometry(0.94, 0.22, 0.74),
    new THREE.MeshLambertMaterial({ color: 0x9c673a, flatShading: true })
  );
  cartLoad.position.y = 0.92;
  cart.add(cartLoad);
  // Gleaming ore chunks perched inside the minecart
  for (const [ox, oz, oc] of [
    [-0.22, 0.12, 0xffd043],
    [0.2, -0.1, 0x52f2f7],
    [0.02, 0.18, 0xff4c6b],
  ]) {
    const nugget = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), new THREE.MeshBasicMaterial({ color: oc }));
    nugget.position.set(ox, 1.08, oz);
    cart.add(nugget);
  }
  for (const dx of [-0.38, 0.38]) {
    for (const dz of [-0.46, 0.46]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.09, 8), timberDark);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(dx, 0.22, dz);
      cart.add(wheel);
    }
  }
  group.add(cart);
  world.cart = cart;

  // Spoil piles grounded at y = 0.
  const spoilMat = new THREE.MeshLambertMaterial({ color: 0x875a34, flatShading: true });
  for (const [px, pz, pr] of [
    [4.2, 17.3, 0.72],
    [10.6, 17.9, 0.56],
  ]) {
    const pile = new THREE.Mesh(new THREE.ConeGeometry(pr, 0.68, 6), spoilMat);
    pile.position.set(px, 0.32, pz);
    pile.rotation.y = px;
    group.add(pile);
  }

  // Grass tufts & colorful wildflowers (instanced).
  const tuftGeo = new THREE.BoxGeometry(0.16, 0.34, 0.16);
  const tuftsMat = new THREE.MeshLambertMaterial({ color: 0x5ab844, flatShading: true });
  const tufts = new THREE.InstancedMesh(tuftGeo, tuftsMat, 140);
  const flowers = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.15, 0.22, 0.15),
    new THREE.MeshLambertMaterial({ color: 0xffd35c, flatShading: true }),
    48
  );
  const scatter = new THREE.Object3D();
  const inPlot = (x, z) => x > -1.8 && x < 17.8 && z > -1.8 && z < 18.4;
  const inHouse = (x, z) => x > 17.2 && x < 31.8 && z > 2.2 && z < 14.8;
  let placedTufts = 0;
  let scatterTries = 0;
  while (placedTufts < 140 && scatterTries < 900) {
    scatterTries++;
    const x = -32 + Math.random() * 72;
    const z = -28 + Math.random() * 66;
    if (inPlot(x, z) || inHouse(x, z)) continue;
    scatter.position.set(x, 0.15, z);
    scatter.rotation.set(0, Math.random() * 3, 0);
    scatter.scale.setScalar(0.65 + Math.random() * 0.85);
    scatter.updateMatrix();
    tufts.setMatrixAt(placedTufts++, scatter.matrix);
  }
  tufts.count = placedTufts;
  group.add(tufts);

  let placedFlowers = 0;
  scatterTries = 0;
  while (placedFlowers < 48 && scatterTries < 500) {
    scatterTries++;
    const x = -30 + Math.random() * 68;
    const z = -26 + Math.random() * 62;
    if (inPlot(x, z) || inHouse(x, z)) continue;
    scatter.position.set(x, 0.11, z);
    scatter.rotation.set(0, Math.random() * 3, 0);
    scatter.scale.setScalar(0.8 + Math.random() * 0.65);
    scatter.updateMatrix();
    flowers.setMatrixAt(placedFlowers++, scatter.matrix);
  }
  flowers.count = placedFlowers;
  group.add(flowers);

  // Bushes grounded around the yard.
  const bushMat = new THREE.MeshLambertMaterial({ color: 0x4ca63c, flatShading: true });
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2 + 0.3;
    const dist = 21 + (i % 3) * 4;
    const r = 0.65 + (i % 3) * 0.18;
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), bushMat);
    bush.position.set(8 + Math.cos(angle) * dist, r * 0.55, 8 + Math.sin(angle) * dist);
    bush.rotation.set(i, i * 0.5, i * 0.3);
    bush.scale.y = 0.78;
    group.add(bush);
  }

  // Windmill with turning sails (seated cleanly on stone plinth).
  const windmill = new THREE.Group();
  windmill.position.set(-2.5, 0, -12);
  windmill.add(new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.2, 0.5, 6), new THREE.MeshLambertMaterial({ color: 0x7d858e, flatShading: true })));
  windmill.children[0].position.y = 0.25;
  const tower = new THREE.Mesh(
    new THREE.CylinderGeometry(1.18, 1.88, 7.4, 6),
    new THREE.MeshLambertMaterial({ color: 0xead8b5, flatShading: true })
  );
  tower.position.y = 4.15;
  const windRoof = new THREE.Mesh(
    new THREE.ConeGeometry(1.75, 1.75, 6),
    new THREE.MeshLambertMaterial({ color: 0xb05f2c, flatShading: true })
  );
  windRoof.position.y = 8.65;
  const windDoor = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.5, 0.25), new THREE.MeshLambertMaterial({ color: 0x6f4525 }));
  windDoor.position.set(0, 1.15, 1.58);
  windmill.add(tower, windRoof, windDoor);
  const sails = new THREE.Group();
  sails.position.set(0, 7.6, 1.48);
  const sailMat = new THREE.MeshLambertMaterial({ color: 0xfff8e8, flatShading: true });
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i / 4) * Math.PI * 2;
    const spar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.75, 0.11), railWood);
    spar.position.y = 1.38;
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.92, 0.06), sailMat);
    cloth.position.set(0.36, 1.56, 0.04);
    arm.add(spar, cloth);
    sails.add(arm);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.42, 8), railWood);
  hub.rotation.x = Math.PI / 2;
  sails.add(hub);
  windmill.add(sails);
  group.add(windmill);
  world.windmill = sails;

  // Water tower grounded with foot pads.
  const waterTower = new THREE.Group();
  waterTower.position.set(26, 0, -12);
  for (const [lx, lz] of [
    [-1.0, -1.0],
    [1.0, -1.0],
    [-1.0, 1.0],
    [1.0, 1.0],
  ]) {
    waterTower.add(box(0.45, 0.2, 0.45, 0x6f7a85, { x: lx, y: 0.1, z: lz }));
    waterTower.add(box(0.22, 5.4, 0.22, steel, { x: lx, y: 2.8, z: lz }));
  }
  for (const y of [1.6, 3.4]) {
    const brace = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.1, 0.1), new THREE.MeshLambertMaterial({ color: steel }));
    brace.position.set(0, y, -1.0);
    waterTower.add(brace);
    const brace2 = brace.clone();
    brace2.position.z = 1.0;
    waterTower.add(brace2);
  }
  const tankDeck = box(2.8, 0.2, 2.8, woodDark, { x: 0, y: 5.5, z: 0 });
  const tank = new THREE.Mesh(
    new THREE.CylinderGeometry(1.5, 1.5, 2.1, 10),
    new THREE.MeshLambertMaterial({ color: 0xc2d0dc, flatShading: true })
  );
  tank.position.y = 6.6;
  const tankTop = new THREE.Mesh(
    new THREE.ConeGeometry(1.7, 0.85, 10),
    new THREE.MeshLambertMaterial({ color: 0xb05f2c, flatShading: true })
  );
  tankTop.position.y = 8.05;
  const spout = box(0.18, 1.15, 0.18, steel, { x: 1.25, y: 5.15, z: 0 });
  waterTower.add(tankDeck, tank, tankTop, spout);
  group.add(waterTower);

  // Headframe, pulley and bucket (solidly connected, zero floating roof!).
  const headframe = new THREE.Group();
  headframe.position.set(5.8, 0, 17.6);
  for (const bz of [-0.5, 0.5]) {
    const sill = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.16, 0.2), timberDark);
    sill.position.set(0, 0.08, bz);
    headframe.add(sill);
  }
  for (const [bx, bz] of [
    [-0.62, -0.5],
    [0.62, -0.5],
    [-0.62, 0.5],
    [0.62, 0.5],
  ]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.15, 3.05, 0.15), railWood);
    post.position.set(bx, 1.56, bz);
    headframe.add(post);
  }
  for (const by of [1.1, 2.2, 3.0]) {
    for (const bz of [-0.5, 0.5]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.12, 0.12), timberDark);
      beam.position.set(0, by, bz);
      headframe.add(beam);
    }
    for (const bx of [-0.62, 0.62]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 1.12), timberDark);
      beam.position.set(bx, by, 0);
      headframe.add(beam);
    }
  }
  for (const bz of [-0.5, 0.5]) {
    const brace = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.09, 0.09), timberDark);
    brace.position.set(0, 1.65, bz);
    brace.rotation.z = bz > 0 ? 0.44 : -0.44;
    headframe.add(brace);
  }
  const headBeam = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.18, 0.18), railWood);
  headBeam.position.y = 3.05;
  headframe.add(headBeam);
  // Solid roof cap resting directly on top beams at y = 3.05.
  const hfCapBase = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.14, 1.32), timberDark);
  hfCapBase.position.y = 3.16;
  const hfCapTop = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.16, 0.86), new THREE.MeshLambertMaterial({ color: 0xb05f2c, flatShading: true }));
  hfCapTop.position.y = 3.31;
  const hfRidge = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.12, 0.34), railWood);
  hfRidge.position.y = 3.44;
  headframe.add(hfCapBase, hfCapTop, hfRidge);

  const pulley = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.07, 5, 12), new THREE.MeshLambertMaterial({ color: steel, flatShading: true }));
  pulley.position.set(0, 2.78, 0);
  headframe.add(pulley);
  const cable = box(0.05, 1.52, 0.05, steel, { x: 0, y: 2.02, z: 0 });
  headframe.add(cable);
  const bucket = new THREE.Group();
  bucket.position.set(0, 1.24, 0);
  bucket.add(box(0.46, 0.44, 0.46, steel, { x: 0, y: 0, z: 0 }));
  bucket.add(box(0.36, 0.14, 0.36, 0x9c673a, { x: 0, y: 0.24, z: 0 }));
  headframe.add(bucket);
  group.add(headframe);
  world.pulley = pulley;
  world.bucket = bucket;

  // Sloped conveyor belt with colorful ore lumps.
  const belt = new THREE.Group();
  belt.position.set(1.6, 0, 19.6);
  const beltTilt = 0.14;
  const deck = new THREE.Group();
  deck.position.y = 0.95;
  deck.rotation.z = beltTilt;
  deck.add(box(3.6, 0.16, 0.9, steel, { x: 0, y: 0, z: 0 }));
  deck.add(box(3.4, 0.07, 0.72, 0x2f3a45, { x: 0, y: 0.1, z: 0 }));
  deck.add(box(3.4, 0.16, 0.06, 0x6f4820, { x: 0, y: 0.16, z: 0.38 }));
  deck.add(box(3.4, 0.16, 0.06, 0x6f4820, { x: 0, y: 0.16, z: -0.38 }));
  belt.add(deck);
  for (const [lx, lz] of [
    [-1.55, -0.36],
    [1.55, -0.36],
    [-1.55, 0.36],
    [1.55, 0.36],
    [0, -0.36],
    [0, 0.36],
  ]) {
    const legH = 0.95 + lx * Math.tan(beltTilt) - 0.06;
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, legH, 0.12), railWood);
    leg.position.set(lx, legH / 2, lz);
    belt.add(leg);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.34), timberDark);
    foot.position.set(lx, 0.04, lz);
    belt.add(foot);
  }
  const hopper = box(0.95, 0.72, 0.95, steel, { x: -1.85, y: 0.36, z: 0 });
  belt.add(hopper);
  const chutePost = box(0.16, 1.28, 0.16, steel, { x: 1.95, y: 0.64, z: 0 });
  const chute = box(0.55, 0.16, 0.55, 0x6f4820, { x: 1.95, y: 1.24, z: 0 });
  belt.add(chutePost, chute);

  const lumps = [];
  const lumpColors = [0xeb8d44, 0xffd043, 0xb975ff, 0x52f2f7, 0xff4c6b];
  for (let i = 0; i < 5; i++) {
    const lump = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.17, 0),
      new THREE.MeshLambertMaterial({ color: lumpColors[i], flatShading: true })
    );
    lump.position.set(-1.4 + i * 0.7, 0.24, ((i % 3) - 1) * 0.13);
    deck.add(lump);
    lumps.push(lump);
  }
  group.add(belt);
  world.belt = { group: belt, lumps, speed: 0.6 };

  // ---------------- Properly Anchored Company Flagpole (ZERO floating!) ----------------
  const flagPole = new THREE.Group();
  flagPole.position.set(0.9, 0, 19.4);
  // Concrete plinth seated on y = 0.
  flagPole.add(box(0.68, 0.24, 0.68, 0x76828e, { x: 0, y: 0.12, z: 0 }));
  const poleMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 4.6, 8), new THREE.MeshLambertMaterial({ color: 0x6a7886, flatShading: true }));
  poleMesh.position.y = 2.42;
  const poleBall = new THREE.Mesh(
    new THREE.SphereGeometry(0.17, 10, 8),
    new THREE.MeshLambertMaterial({ color: 0xffc83d, flatShading: true })
  );
  poleBall.position.y = 4.78;
  // Two iron attachment grommet rings connecting the cloth hoist to the mast.
  for (const ry of [3.55, 4.32]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.028, 6, 12), new THREE.MeshLambertMaterial({ color: 0x3b444f, flatShading: true }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = ry;
    flagPole.add(ring);
  }
  // Translate geometry so left hoist edge sits at local x = 0 (attached straight to mast!).
  const flagGeo = new THREE.PlaneGeometry(1.55, 0.9, 8, 3);
  flagGeo.translate(0.775, 0, 0);
  const flagCloth = new THREE.Mesh(
    flagGeo,
    new THREE.MeshLambertMaterial({ map: flagTexture(), side: THREE.DoubleSide })
  );
  flagCloth.position.set(0.09, 3.94, 0);
  flagCloth.rotation.y = 0.22;
  flagPole.add(poleMesh, poleBall, flagCloth);
  group.add(flagPole);
  world.flag = { mesh: flagCloth, base: flagGeo.attributes.position.array.slice() };

  // Warning sign seated solidly on posts.
  const shaftSignGroup = new THREE.Group();
  shaftSignGroup.position.set(16.4, 0, 17.3);
  shaftSignGroup.rotation.y = -0.32;
  shaftSignGroup.add(box(2.2, 0.78, 0.1, 0x6f4a2c, { x: 0, y: 1.55, z: 0 }));
  const shaftSign = signBoard('DEEP SHAFT', 'KEEP BACK', 2.1, 0.72, '#222b38', '#fff8e8', '#ff8a3c');
  shaftSign.position.set(0, 1.55, 0.06);
  shaftSignGroup.add(shaftSign);
  for (const dx of [-0.82, 0.82]) {
    shaftSignGroup.add(box(0.13, 1.92, 0.13, 0xa67c4b, { x: dx, y: 0.96, z: 0 }));
  }
  group.add(shaftSignGroup);

  // Cable spool properly seated on ground with chock blocks (no longer half-buried!).
  const spool = new THREE.Group();
  spool.position.set(17.3, 0.72, 12.6);
  const spoolCore = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.88, 10), timberDark);
  spoolCore.rotation.z = Math.PI / 2;
  spool.add(spoolCore);
  for (const dx of [-0.48, 0.48]) {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.1, 10), railWood);
    disc.rotation.z = Math.PI / 2;
    disc.position.x = dx;
    spool.add(disc);
  }
  // Wooden wheel chocks resting on y = 0.
  for (const dz of [-0.52, 0.52]) {
    spool.add(box(0.9, 0.16, 0.18, 0x5c3a1a, { x: 0, y: -0.64, z: dz }));
  }
  group.add(spool);

  // Spare pipes neatly stacked in a rack on ground.
  for (let i = 0; i < 3; i++) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.2, 8), new THREE.MeshLambertMaterial({ color: steel, flatShading: true }));
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(17.9, 0.14 + (i === 2 ? 0.24 : 0), 9.75 + (i === 2 ? 0.15 : i * 0.3));
    group.add(pipe);
  }

  // Chimney seated squarely into the back roof slope with flashing collar!
  const chimneyX = WH.x + 3.6;
  const chimneyZ = WH.z - 3.3;
  const chimneyBaseY = WH.h + roofRise - (3.6 / wallHalfW) * roofRise;
  const chimney = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 2.2, 0.58),
    new THREE.MeshLambertMaterial({ color: 0x8d5b44, flatShading: true })
  );
  chimney.position.set(chimneyX, chimneyBaseY + 0.85, chimneyZ);
  const chimneyCollar = box(0.78, 0.32, 0.78, 0x45505c, { x: chimneyX, y: chimneyBaseY + 0.05, z: chimneyZ });
  const chimneyCap = box(0.72, 0.14, 0.72, 0x5b3c2c, { x: chimneyX, y: chimneyBaseY + 2.0, z: chimneyZ });
  group.add(chimney, chimneyCollar, chimneyCap);

  const puffs = [];
  const puffMat = new THREE.MeshBasicMaterial({ color: 0xf0f5f8, transparent: true, opacity: 0.52, depthWrite: false });
  for (let i = 0; i < 6; i++) {
    const puff = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.48, 0.56), puffMat);
    puff.position.set(chimneyX, chimneyBaseY + 2.2 + i * 0.5, chimneyZ);
    puff.scale.setScalar(0.38 + i * 0.15);
    group.add(puff);
    puffs.push({ mesh: puff, t: i / 6, x: chimneyX, y: chimneyBaseY + 2.15, z: chimneyZ });
  }
  world.puffs = puffs;

  // Wall clock & ore samples inside the warehouse (flush on north interior wall).
  const clock = new THREE.Group();
  clock.position.set(25.4, 4.1, WH.z + WH.d / 2 - 0.21);
  clock.rotation.y = Math.PI;
  const clockFace = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), new THREE.MeshBasicMaterial({ color: 0xfff8e8 }));
  const clockRim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.045, 5, 20), new THREE.MeshLambertMaterial({ color: 0x222b38 }));
  const hourPivot = new THREE.Group();
  hourPivot.position.set(0, 0, 0.02);
  const hourHand = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.02), new THREE.MeshBasicMaterial({ color: 0x222b38 }));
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
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.3), railWood);
    shelf.position.set(27.6, 2.4 - i * 0.62, WH.z + WH.d / 2 - 0.32);
    group.add(shelf);
    const sample = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.15, 0),
      new THREE.MeshBasicMaterial({ color: [0xb975ff, 0xff4c6b, 0x52f2f7][i] })
    );
    sample.position.set(27.5 + i * 0.16, 2.58 - i * 0.62, WH.z + WH.d / 2 - 0.32);
    sample.rotation.y = i;
    group.add(sample);
  }

  // ---------------- 3D Onboarding Guide Arrow ----------------
  const guideGroup = new THREE.Group();
  const guideMat = new THREE.MeshBasicMaterial({ color: 0xffd043 });
  const guideCone = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.82, 4), guideMat);
  guideCone.rotation.x = Math.PI;
  guideCone.position.y = 0.45;
  const guideShaft = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.72, 0.26), guideMat);
  guideShaft.position.y = 1.15;
  const guideRing = new THREE.Mesh(
    new THREE.RingGeometry(0.58, 0.85, 24),
    new THREE.MeshBasicMaterial({ color: 0xffd043, transparent: true, opacity: 0.75, side: THREE.DoubleSide })
  );
  guideRing.rotation.x = -Math.PI / 2;
  guideRing.position.y = 0.05;
  guideGroup.add(guideCone, guideShaft, guideRing);
  guideGroup.visible = false;
  group.add(guideGroup);
  world.guide = {
    group: guideGroup,
    cone: guideCone,
    shaft: guideShaft,
    ring: guideRing,
    target: new THREE.Vector3(8, 0, 8),
    active: false,
  };
  world.setGuide = (active, x = 8, y = 0, z = 8) => {
    world.guide.active = Boolean(active);
    world.guide.target.set(x, y, z);
    guideGroup.visible = Boolean(active);
  };

  // ---------------- Juicy 3D Loot Drop & Warehouse Deposit Arc Tweens ----------------
  const flyGroup = new THREE.Group();
  group.add(flyGroup);
  const flyBoxGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
  const flyGemGeo = new THREE.OctahedronGeometry(0.19, 0);
  const flyers = [];

  const easeOutBack = (x) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  };

  // Stage 1: pop upward & outward with elastic scale -> Stage 2: hover glint -> Stage 3: curved magnetic swoop into backpack!
  world.spawnLootDrop = (fromPos, toTargetFn, colorHex, isGem = false, onArrive = null) => {
    if (flyers.length > 44) {
      const old = flyers.shift();
      flyGroup.remove(old.mesh);
      old.mesh.material.dispose();
    }
    const mat = new THREE.MeshLambertMaterial({ color: colorHex, flatShading: true });
    const mesh = new THREE.Mesh(isGem ? flyGemGeo : flyBoxGeo, mat);
    mesh.position.copy(fromPos);
    mesh.scale.setScalar(0.15);
    flyGroup.add(mesh);

    const ang = Math.random() * Math.PI * 2;
    const spread = 0.28 + Math.random() * 0.26;
    const apex = fromPos.clone().add(new THREE.Vector3(Math.cos(ang) * spread, 0.68 + Math.random() * 0.25, Math.sin(ang) * spread));
    flyers.push({
      mode: 'loot',
      mesh,
      from: fromPos.clone(),
      apex,
      to: toTargetFn,
      t: 0,
      dur: 0.78,
      spinX: (Math.random() > 0.5 ? 1 : -1) * (5 + Math.random() * 4),
      spinY: (Math.random() > 0.5 ? 1 : -1) * (6 + Math.random() * 5),
      onArrive,
    });
  };

  // High parabolic Bezier fountain arc from backpack into the exact sorted warehouse bin, with lateral swirl & bin squash impact!
  world.spawnDepositArc = (fromPos, itemKey, colorHex, isGem = false, onArrive = null) => {
    if (flyers.length > 48) {
      const old = flyers.shift();
      flyGroup.remove(old.mesh);
      old.mesh.material.dispose();
    }
    const bin = world.binObjForKey(itemKey);
    const dst = bin.pos.clone();
    const mat = new THREE.MeshLambertMaterial({ color: colorHex, flatShading: true });
    const mesh = new THREE.Mesh(isGem ? flyGemGeo : flyBoxGeo, mat);
    mesh.position.copy(fromPos);
    mesh.scale.setScalar(0.35);
    flyGroup.add(mesh);

    // Quadratic Bezier control point: high graceful arc + slight sideways spiral
    const mid = fromPos.clone().lerp(dst, 0.48);
    mid.y = Math.max(fromPos.y, dst.y) + 1.65 + Math.random() * 0.7;
    mid.z += (Math.random() - 0.5) * 1.15;
    flyers.push({
      mode: 'deposit',
      mesh,
      from: fromPos.clone(),
      ctrl: mid,
      dst,
      bin,
      t: 0,
      dur: 0.46 + Math.random() * 0.1,
      spinX: 9 + Math.random() * 5,
      spinY: 11 + Math.random() * 6,
      onArrive,
    });
  };

  // ---------------- Mining Flares & Blast Charges ----------------
  const flareGroup = new THREE.Group();
  group.add(flareGroup);
  const flares = [];
  world.addFlare = (x, y, z) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const body = box(0.14, 0.34, 0.14, 0x3b4652, { x: 0, y: 0.17, z: 0 });
    const glow = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), new THREE.MeshBasicMaterial({ color: 0xffe48a }));
    glow.position.y = 0.38;
    const light = new THREE.PointLight(0xffcf6e, 9, 11, 2);
    light.position.y = 0.45;
    g.add(body, glow, light);
    flareGroup.add(g);
    flares.push({ g, glow, light, seed: Math.random() * 6 });
    if (flares.length > 18) {
      const old = flares.shift();
      flareGroup.remove(old.g);
    }
  };
  world.clearUndergroundProps = () => {
    while (world.frames.length) frameGroup.remove(world.frames.shift());
    while (flares.length) flareGroup.remove(flares.shift().g);
    while (pebbles.length) pebbleGroup.remove(pebbles.shift());
    while (glints.length) glintGroup.remove(glints.shift());
    while (veins.length) veinGroup.remove(veins.shift());
  };

  // Colored rubble pebbles matching the mined block color (compact & clean, never messy grey piles!).
  const pebbleGroup = new THREE.Group();
  pebbleGroup.name = 'pebbles';
  group.add(pebbleGroup);
  const pebbleGeo = new THREE.DodecahedronGeometry(0.095, 0);
  const pebbles = [];
  world.addPebbles = (x, y, z, colorHex = 0x8a5d36) => {
    const c = new THREE.Color(colorHex).multiplyScalar(0.82);
    const mat = new THREE.MeshLambertMaterial({ color: c, flatShading: true });
    for (let i = 0; i < 2; i++) {
      const p = new THREE.Mesh(pebbleGeo, mat);
      p.position.set(x + (Math.random() - 0.5) * 0.72, y + 0.04, z + (Math.random() - 0.5) * 0.72);
      p.scale.set(0.75 + Math.random() * 0.55, 0.5 + Math.random() * 0.35, 0.75 + Math.random() * 0.55);
      p.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      pebbleGroup.add(p);
      pebbles.push(p);
    }
    while (pebbles.length > 26) {
      const old = pebbles.shift();
      pebbleGroup.remove(old);
      old.material.dispose();
    }
  };

  const glintGeo = new THREE.OctahedronGeometry(0.11, 0);
  const glintGroup = new THREE.Group();
  glintGroup.name = 'glints';
  group.add(glintGroup);
  const glints = [];
  const MAX_GLINT = 76;
  world.addGlint = (bx, by, bz, dx, dy, dz, color) => {
    const mesh = new THREE.Mesh(glintGeo, new THREE.MeshBasicMaterial({ color }));
    mesh.position.set(bx + 0.5 + dx * 0.46, by + 0.5 + dy * 0.46, bz + 0.5 + dz * 0.46);
    mesh.scale.setScalar(0.75 + Math.random() * 0.5);
    mesh.userData = { phase: Math.random() * 6.28, base: mesh.scale.x };
    glintGroup.add(mesh);
    glints.push(mesh);
    if (glints.length > MAX_GLINT) glintGroup.remove(glints.shift());
  };

  const veinGroup = new THREE.Group();
  veinGroup.name = 'veins';
  group.add(veinGroup);
  const veins = [];
  const MAX_VEIN = 54;
  const veinGeo = new THREE.BoxGeometry(0.1, 0.09, 0.1);
  world.addVein = (bx, by, bz, dx, dy, dz, color) => {
    const mat = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < 3; i++) {
      const shard = new THREE.Mesh(veinGeo, mat);
      shard.position.set(
        bx + 0.5 + dx * 0.52 + (dy === 0 ? 0 : (Math.random() - 0.5) * 0.5),
        by + 0.5 + dy * 0.52 + (dx === 0 ? 0 : (Math.random() - 0.5) * 0.5),
        bz + 0.5 + dz * 0.52 + (dx === 0 && dy === 0 ? 0 : (Math.random() - 0.5) * 0.5)
      );
      shard.scale.set(0.7 + Math.random() * 0.8, 0.7 + Math.random() * 0.8, 0.6 + Math.random() * 0.6);
      shard.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      veinGroup.add(shard);
      veins.push(shard);
      while (veins.length > MAX_VEIN) veinGroup.remove(veins.shift());
    }
  };

  // ---------------- Sector Theme Switching ----------------
  let surfaceFogColor = new THREE.Color(0xc4ebff);
  world.setSectorTheme = (sector) => {
    if (!sector) return;
    for (const m of groundMats) m.color.setHex(sector.grass);
    hillTopMat.color.setHex(sector.hill);
    tuftsMat.color.setHex(sector.grass).offsetHSL(0, 0.05, -0.08);
    skyMat.uniforms.topColor.value.setHex(sector.skyTop);
    skyMat.uniforms.midColor.value.setHex(sector.skyMid);
    skyMat.uniforms.bottomColor.value.setHex(sector.skyBottom);
    surfaceFogColor.setHex(sector.skyMid);
    FOG_STOPS[0].c.copy(surfaceFogColor);
  };

  // ---------------- Depth Mood: Fog + Lights ----------------
  const FOG_STOPS = [
    { d: 0, color: 0xc4ebff, near: 90, far: 240 },
    { d: 2.5, color: 0x9e8462, near: 20, far: 58 },
    { d: 9, color: 0x5c4f42, near: 15, far: 44 },
    { d: 17, color: 0x2c3648, near: 12, far: 36 },
    { d: 26, color: 0x2a1a16, near: 10, far: 32 },
    { d: 42, color: 0x45170b, near: 9, far: 28 },
  ];
  for (const stop of FOG_STOPS) stop.c = new THREE.Color(stop.color);
  const fogTarget = new THREE.Color(0xc4ebff);
  let fogNearTarget = 90;
  let fogFarTarget = 240;
  let moodDepth = 0;
  let hemiTarget = 1.45;
  let sunTarget = 2.05;
  let fillTarget = 0.55;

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
    const k = Math.min(1, moodDepth / 3.5);
    const j = Math.min(1, Math.max(0, (moodDepth - 4) / 22));
    hemiTarget = 1.45 + (0.95 - 1.45) * k - 0.35 * j;
    sunTarget = 2.05 + (0.28 - 2.05) * k;
    fillTarget = 0.55 + (0.28 - 0.55) * k;
  };

  const updateMood = (dt) => {
    const k = Math.min(1, dt * 3.2);
    scene.fog.color.lerp(fogTarget, k);
    scene.fog.near += (fogNearTarget - scene.fog.near) * k;
    scene.fog.far += (fogFarTarget - scene.fog.far) * k;
    hemi.intensity += (hemiTarget - hemi.intensity) * k;
    sun.intensity += (sunTarget - sun.intensity) * k;
    fill.intensity += (fillTarget - fill.intensity) * k;
  };

  // ---------------- Live Data Hooks ----------------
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

  world.binObjForKey = (key) => {
    for (const b of world.bins) {
      if (b.cat.items.includes(key)) return b;
    }
    return world.bins[0];
  };

  world.binPosForKey = (key) => world.binObjForKey(key).pos;

  world.setDemand = (name, mult) => drawChalk(name, mult);
  world.setContractReady = (ready) => {
    world.beacon.active = Boolean(ready);
  };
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
      if (cloud.position.x > 64) cloud.position.x = -52;
    }
    if (world.storeMark) {
      world.storeMark.material.opacity = 0.45 + Math.sin(time * 2.4) * 0.18;
      world.storeMark.rotation.z += dt * 0.45;
    }

    // Contract roof beacon glow
    if (world.beacon.active) {
      const pulse = 0.55 + Math.sin(time * 6.5) * 0.45;
      world.beacon.mat.color.setHex(0xffd35c);
      world.beacon.light.intensity = 5 + pulse * 10;
    } else {
      world.beacon.mat.color.setHex(0x4b5868);
      world.beacon.light.intensity = 0;
    }

    for (const l of lanterns) {
      const flick = 0.86 + Math.sin(time * 7.3 + l.seed) * 0.05 + Math.sin(time * 13.1 + l.seed * 2) * 0.04;
      l.light.intensity = 12 * flick;
      l.bulb.scale.setScalar(0.95 + flick * 0.05);
    }
    binLight.intensity = 7.4 + Math.sin(time * 3.1) * 0.5;

    for (const f of flares) {
      const flick = 0.88 + Math.sin(time * 11 + f.seed) * 0.1;
      f.light.intensity = 9 * flick;
      f.glow.scale.setScalar(0.92 + flick * 0.1);
    }

    for (const bin of world.bins) {
      bin.fill += (bin.target - bin.fill) * Math.min(1, dt * 5.5);
      bin.bump = Math.max(0, bin.bump - dt * 2.2);
      bin.impact = Math.max(0, bin.impact - dt * 3.8);
      const h = 0.12 + bin.fill * (0.95 + Math.sin(bin.bump * Math.PI) * 0.08);
      bin.pile.scale.y = h;
      bin.pile.position.y = 0.96 + h / 2;
      bin.pileTop.position.y = 0.96 + h + 0.02;
      bin.pile.material.color.lerp(bin.targetColor, Math.min(1, dt * 4));
      bin.pileTop.material.color.copy(bin.pile.material.color).offsetHSL(0, 0, 0.16);
      // Juicy elastic squash-and-stretch spring bounce on the whole bin when an item drops in!
      if (bin.group) {
        if (bin.impact > 0.005) {
          const p = 1 - bin.impact;
          const osc = Math.sin(p * Math.PI * 2.5) * Math.exp(-p * 3.8) * 0.16;
          bin.group.scale.set(1 + osc, Math.max(0.78, 1 - osc * 1.15), 1 + osc);
        } else {
          bin.group.scale.set(1, 1, 1);
        }
      }
    }

    if (world.motes) {
      const pos = world.motes.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let y = pos.getY(i) + dt * (0.12 + (i % 5) * 0.02);
        if (y > 4.8) y = 0.45;
        pos.setY(i, y);
      }
      pos.needsUpdate = true;
      world.motes.position.x = Math.sin(time * 0.24) * 0.25;
    }

    for (let i = 0; i < 3; i++) {
      const gem = world['gem' + i];
      if (gem) {
        gem.rotation.y += dt * 1.1;
        gem.position.y = 1.48 + Math.sin(time * 2.0 + i) * 0.035;
      }
    }

    if (world.windmill) world.windmill.rotation.z += dt * (0.85 / (1 + moodDepth * 0.05));
    if (world.treeCrowns) {
      for (const c of world.treeCrowns) {
        const s = c.userData.seed;
        c.rotation.z = Math.sin(time * 1.45 + s) * 0.032;
        c.rotation.x = Math.cos(time * 1.15 + s * 1.3) * 0.022;
      }
    }
    if (world.craneArm) world.craneArm.rotation.y = Math.sin(time * 0.18) * 0.42;
    if (world.pulley) world.pulley.rotation.z += dt * 0.9;
    if (world.bucket) world.bucket.position.y = 1.24 + Math.sin(time * 1.25) * 0.15;
    if (world.belt) {
      for (const lump of world.belt.lumps) {
        lump.position.x += world.belt.speed * dt;
        if (lump.position.x > 1.7) lump.position.x = -1.7;
        lump.rotation.y += dt * 1.7;
      }
    }
    for (const glint of glints) {
      const u = glint.userData;
      const pulse = 0.72 + Math.sin(time * 2.6 + u.phase) * 0.32;
      glint.scale.setScalar(u.base * pulse);
      glint.rotation.y += dt * 1.6;
    }
    // Anchored flag cloth wave: strictly 0 displacement at bx = 0 (attached to pole!).
    if (world.flag) {
      const pos = world.flag.mesh.geometry.attributes.position;
      const base = world.flag.base;
      for (let i = 0; i < pos.count; i++) {
        const bx = base[i * 3];
        const factor = Math.max(0, bx / 1.55);
        pos.setZ(i, Math.sin(time * 4.0 - bx * 3.4) * 0.16 * factor * factor);
      }
      pos.needsUpdate = true;
    }
    for (const puff of world.puffs) {
      puff.t = (puff.t + dt * 0.2) % 1;
      puff.mesh.position.set(puff.x + puff.t * 0.9, puff.y + puff.t * 3.4, puff.z + Math.sin(puff.t * 6.2) * 0.28);
      puff.mesh.scale.setScalar(0.32 + puff.t * 1.15);
      puff.mesh.rotation.y += dt * 0.6;
    }
    if (world.clockHands) {
      world.clockHands[0].rotation.z = -time * 0.02;
      world.clockHands[1].rotation.z = -time * 0.24;
    }

    // 3D onboarding guide arrow animation
    if (world.guide.active) {
      const g = world.guide;
      g.group.position.copy(g.target);
      const bob = Math.sin(time * 4.4) * 0.28;
      g.cone.position.y = 1.05 + bob;
      g.shaft.position.y = 1.75 + bob;
      g.cone.rotation.y = time * 1.8;
      g.shaft.rotation.y = time * 1.8;
      const s = 0.9 + Math.sin(time * 3.6) * 0.14;
      g.ring.scale.setScalar(s);
    }

    // 3D Loot Pop->Hover->Magnet & Bezier Warehouse Deposit Fountain Tweens
    for (let i = flyers.length - 1; i >= 0; i--) {
      const f = flyers[i];
      f.t += dt / f.dur;
      if (f.t >= 1) {
        if (f.mode === 'deposit' && f.bin) {
          f.bin.impact = 1.0;
          f.bin.bump = 1.0;
        }
        if (f.onArrive) f.onArrive(f.dst || null);
        flyGroup.remove(f.mesh);
        f.mesh.material.dispose();
        flyers.splice(i, 1);
        continue;
      }
      if (f.mode === 'loot') {
        if (f.t < 0.42) {
          // Stage 1: elastic pop upward & outward out of broken rock
          const p = f.t / 0.42;
          const e = 1 - Math.pow(1 - p, 3);
          f.mesh.position.lerpVectors(f.from, f.apex, e);
          f.mesh.position.y += Math.sin(p * Math.PI) * 0.24;
          f.mesh.scale.setScalar(Math.max(0.15, easeOutBack(p) * 1.08));
        } else if (f.t < 0.6) {
          // Stage 2: crisp hover bob so player reads the loot clearly
          const p = (f.t - 0.42) / 0.18;
          f.mesh.position.copy(f.apex);
          f.mesh.position.y += Math.sin(p * Math.PI) * 0.1;
          f.mesh.scale.setScalar(1.08 + Math.sin(p * Math.PI) * 0.12);
        } else {
          // Stage 3: magnetic acceleration swoop straight into miner's backpack
          const p = (f.t - 0.6) / 0.4;
          const e = p * p * p;
          const dst = typeof f.to === 'function' ? f.to() : f.to;
          f.mesh.position.lerpVectors(f.apex, dst, e);
          f.mesh.position.y += Math.sin(p * Math.PI) * 0.28;
          f.mesh.scale.setScalar(1.08 - e * 0.78);
        }
        f.mesh.rotation.x += dt * f.spinX;
        f.mesh.rotation.y += dt * f.spinY;
      } else {
        // Quadratic Bezier curve: B(u) = (1-u)^2 * P0 + 2(1-u)u * P1 + u^2 * P2
        const u = f.t < 0.5 ? 2 * f.t * f.t : 1 - Math.pow(-2 * f.t + 2, 2) / 2;
        const inv = 1 - u;
        f.mesh.position.set(
          inv * inv * f.from.x + 2 * inv * u * f.ctrl.x + u * u * f.dst.x,
          inv * inv * f.from.y + 2 * inv * u * f.ctrl.y + u * u * f.dst.y,
          inv * inv * f.from.z + 2 * inv * u * f.ctrl.z + u * u * f.dst.z
        );
        const popScale = f.t < 0.22 ? 0.35 + easeOutBack(f.t / 0.22) * 0.85 : 1.2 - (f.t - 0.22) * 0.55;
        f.mesh.scale.setScalar(Math.max(0.45, popScale));
        f.mesh.rotation.x += dt * f.spinX;
        f.mesh.rotation.y += dt * f.spinY;
      }
    }
  };

  return world;
}
