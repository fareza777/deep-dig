import * as THREE from 'three';

// World props: sky, ground, home warehouse, signage and a few low-poly trees.
// All geometry is flat-shaded and blocky to match the mining plot.

const box = (w, h, d, color, opts = {}) => {
  const mat = new THREE.MeshLambertMaterial({ color, flatShading: true });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  if (opts.x !== undefined) mesh.position.set(opts.x, opts.y, opts.z);
  return mesh;
};

function makeSignTexture(text, bg = '#2a2318', fg = '#f6efdf', sub = '') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);
  ctx.fillStyle = fg;
  ctx.font = 'bold 62px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, sub ? 62 : 82);
  if (sub) {
    ctx.fillStyle = '#ffb703';
    ctx.font = 'bold 30px "Trebuchet MS", sans-serif';
    ctx.fillText(sub, canvas.width / 2, 112);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  return tex;
}

function signBoard(text, sub, width = 3.2, height = 1) {
  const tex = makeSignTexture(text, '#2a2318', '#f6efdf', sub);
  const mat = new THREE.MeshBasicMaterial({ map: tex });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
  mesh.userData.faceTex = tex;
  return mesh;
}

function groundTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#93c266';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 900; i++) {
    const r = Math.random();
    ctx.fillStyle =
      r > 0.72 ? 'rgba(126, 168, 84, 0.85)' : r > 0.4 ? 'rgba(158, 195, 106, 0.8)' : 'rgba(113, 154, 74, 0.75)';
    const s = 2 + Math.random() * 4;
    ctx.fillRect(Math.random() * 128, Math.random() * 128, s, s);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildWorld(scene) {
  const group = new THREE.Group();
  group.name = 'world';
  scene.add(group);

  const world = {
    group,
    clouds: [],
    zones: {
      storage: { pos: new THREE.Vector3(24.6, 0, 6.3), r: 2.3, label: 'DEPOSIT ALL', action: 'deposit' },
      trade: { pos: new THREE.Vector3(24.4, 0, 9.9), r: 2.2, label: 'TRADING COUNTER', action: 'trade' },
      bench: { pos: new THREE.Vector3(21.2, 0, 9.6), r: 2.1, label: 'UPGRADE BENCH', action: 'bench' },
    },
    padZones: [],
    // Simple wall colliders so the warehouse can be walked into but not through.
    colliders: [
      { minX: 26.62, maxX: 26.98, minZ: 4.82, maxZ: 11.58, minY: -0.2, maxY: 4.4 },
      { minX: 19.5, maxX: 26.98, minZ: 4.82, maxZ: 5.18, minY: -0.2, maxY: 4.4 },
      { minX: 19.5, maxX: 26.98, minZ: 11.22, maxZ: 11.58, minY: -0.2, maxY: 4.4 },
    ],
  };

  // Sky dome.
  const skyGeo = new THREE.SphereGeometry(220, 20, 14);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x3d9ce4) },
      midColor: { value: new THREE.Color(0xb3e2ff) },
      bottomColor: { value: new THREE.Color(0xfbf6d8) },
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
      varying vec3 vPos;
      void main() {
        float h = normalize(vPos).y;
        vec3 col = mix(bottomColor, midColor, smoothstep(-0.05, 0.28, h));
        col = mix(col, topColor, smoothstep(0.2, 0.85, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  sky.frustumCulled = false;
  scene.add(sky);

  scene.fog = new THREE.Fog(0xcfeaf6, 70, 190);

  // Lights: bright, even, Roblox-flat.
  const hemi = new THREE.HemisphereLight(0xffffff, 0x8c7a58, 1.35);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff3d6, 1.75);
  sun.position.set(26, 40, 18);
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xbcd9ff, 0.4);
  fill.position.set(-24, 18, -12);
  scene.add(fill);

  // Ground plane with a square cut-out for the dig plot (0..16 on X and Z).
  const grassTex = groundTexture();
  const groundMat = new THREE.MeshLambertMaterial({ map: grassTex });
  const rects = [
    { x: -28, z: -28, w: 28, d: 72 }, // west of plot
    { x: 16, z: -28, w: 44, d: 72 }, // east of plot
    { x: 0, z: -28, w: 16, d: 28 }, // south of plot
    { x: 0, z: 16, w: 16, d: 28 }, // north of plot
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
  path.position.set(18.8, 0.005, 8.2);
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
  const wood = 0xcf9a58;
  const woodDark = 0x9a6b3a;
  const steel = 0x55616e;
  const WH = { x: 23.2, z: 8.2, w: 7.2, d: 6.4, h: 4.3 };

  const floor = box(WH.w + 0.6, 0.2, WH.d + 0.6, 0x8f6a42, { y: 0.1 });
  floor.position.set(WH.x, 0.1, WH.z);
  group.add(floor);

  const backWall = box(0.32, WH.h, WH.d, wood, { x: WH.x + WH.w / 2, y: WH.h / 2, z: WH.z });
  const sideA = box(WH.w, WH.h, 0.32, wood, { x: WH.x, y: WH.h / 2, z: WH.z - WH.d / 2 });
  const sideB = box(WH.w, WH.h, 0.32, wood, { x: WH.x, y: WH.h / 2, z: WH.z + WH.d / 2 });
  group.add(backWall, sideA, sideB);

  // Corner trim.
  for (const [dx, dz] of [
    [1, 1],
    [1, -1],
    [-1, 1],
  ]) {
    const trim = box(0.42, WH.h + 0.1, 0.42, woodDark, {
      x: WH.x + (dx * WH.w) / 2,
      y: (WH.h + 0.1) / 2,
      z: WH.z + (dz * WH.d) / 2,
    });
    group.add(trim);
  }

  const roof = box(WH.w + 1.2, 0.4, WH.d + 1.2, 0x8d5b34, { x: WH.x, y: WH.h + 0.2, z: WH.z });
  group.add(roof);
  const roofRim = box(WH.w + 1.4, 0.18, WH.d + 1.4, 0x6f4525, { x: WH.x, y: WH.h + 0.4, z: WH.z });
  group.add(roofRim);

  // Front posts.
  for (const dz of [-1, 1]) {
    group.add(box(0.3, WH.h, 0.3, woodDark, { x: WH.x - WH.w / 2, y: WH.h / 2, z: WH.z + (dz * WH.d) / 2 }));
  }

  const whSign = signBoard('HOME WAREHOUSE', 'STORE · SELL · UPGRADE', 4.3, 1.35);
  whSign.position.set(WH.x - WH.w / 2 - 0.16, 3.92, WH.z);
  whSign.rotation.y = -Math.PI / 2;
  group.add(whSign);

  // Interior lights (fake glow bulbs + a warm point light).
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfff0b8 });
  for (const dz of [-1.6, 1.6]) {
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), bulbMat);
    bulb.position.set(WH.x - 0.6, WH.h - 0.45, WH.z + dz);
    group.add(bulb);
  }
  const whLight = new THREE.PointLight(0xffdca8, 12, 12, 2);
  whLight.position.set(WH.x - 0.6, WH.h - 0.7, WH.z);
  group.add(whLight);

  // Crates (deposit point).
  const crateMat = new THREE.MeshLambertMaterial({ color: 0xc58b4c, flatShading: true });
  const crateDark = new THREE.MeshLambertMaterial({ color: 0x8f5f2e, flatShading: true });
  const cratePos = [
    [24.7, 0.55, 6.2],
    [24.3, 0.55, 7.0],
    [25.3, 1.6, 6.5],
    [23.6, 0.5, 5.6],
  ];
  for (const [x, y, z] of cratePos) {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), Math.random() > 0.5 ? crateMat : crateDark);
    crate.position.set(x, y, z);
    crate.rotation.y = Math.random() * 0.4;
    group.add(crate);
  }
  const crateSign = signBoard('STORAGE', '', 1.9, 0.6);
  crateSign.position.set(25.25, 2.4, 6.4);
  crateSign.rotation.y = -Math.PI / 2 + 0.35;
  group.add(crateSign);

  const storeMark = new THREE.Mesh(
    new THREE.RingGeometry(1.0, 1.35, 24),
    new THREE.MeshBasicMaterial({ color: 0xffd35c, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
  );
  storeMark.rotation.x = -Math.PI / 2;
  storeMark.position.set(24.5, 0.22, 6.4);
  group.add(storeMark);
  world.storeMark = storeMark;

  // Trading counter.
  const counterTop = box(2.2, 0.16, 1.0, 0x3f5468, { x: 24.5, y: 1.12, z: 9.9 });
  const counterBase = box(2.0, 1.0, 0.8, woodDark, { x: 24.5, y: 0.6, z: 9.9 });
  group.add(counterTop, counterBase);
  const tradeSign = signBoard('TRADE', 'SELL ORE', 1.6, 0.5);
  tradeSign.position.set(24.5, 2.1, 9.9);
  tradeSign.rotation.y = -Math.PI / 2;
  group.add(tradeSign);

  // Upgrade bench with tool shapes.
  const benchTop = box(2.2, 0.16, 0.9, 0x7d8b99, { x: 21.2, y: 1.0, z: 9.6 });
  const benchLegA = box(0.16, 1.0, 0.7, steel, { x: 20.4, y: 0.5, z: 9.6 });
  const benchLegB = box(0.16, 1.0, 0.7, steel, { x: 22.0, y: 0.5, z: 9.6 });
  group.add(benchTop, benchLegA, benchLegB);
  const drillBody = box(0.5, 0.3, 0.28, 0xf2b019, { x: 21.4, y: 1.24, z: 9.6 });
  const drillTip = box(0.34, 0.12, 0.12, 0xd0d8e0, { x: 21.85, y: 1.24, z: 9.6 });
  group.add(drillBody, drillTip);
  const benchSign = signBoard('UPGRADES', '', 1.7, 0.55);
  benchSign.position.set(21.2, 2.25, 9.6);
  benchSign.rotation.y = -Math.PI / 2;
  group.add(benchSign);

  // Warehouse wall bays/stripes for the blocky look.
  for (let i = 0; i < 3; i++) {
    const stripe = box(0.12, 0.55, WH.d - 0.6, woodDark, {
      x: WH.x + WH.w / 2 + 0.18,
      y: 1.1 + i * 1.2,
      z: WH.z,
    });
    group.add(stripe);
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

  // Plot entrance sign.
  const plotSign = signBoard('DIG SITE', 'OPEN PLOT', 2.4, 0.85);
  plotSign.position.set(8, 2.2, 17.4);
  group.add(plotSign);
  for (const dx of [-1.15, 1.15]) {
    group.add(box(0.14, 2.2, 0.14, 0x6f4a2c, { x: 8 + dx, y: 1.1, z: 17.4 }));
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
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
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

  world.update = (dt, time) => {
    for (const cloud of world.clouds) {
      cloud.position.x += cloud.userData.speed * dt;
      if (cloud.position.x > 58) cloud.position.x = -46;
    }
    if (world.storeMark) {
      world.storeMark.material.opacity = 0.4 + Math.sin(time * 2.2) * 0.15;
      world.storeMark.rotation.z += dt * 0.4;
    }
  };

  return world;
}
