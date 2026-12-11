import * as THREE from 'three';
import { BLOCKS, BLOCK, DEPTH, GX, GZ, ORE_SPAWNS } from './data.js';

const CHUNK = 4;
const CHUNKS_X = GX / CHUNK;
const CHUNKS_Z = GZ / CHUNK;

// Face data: normal, 4 corners (CCW from outside), light shade.
const FACES = [
  { n: [1, 0, 0], v: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]], shade: 0.8 },
  { n: [-1, 0, 0], v: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]], shade: 0.62 },
  { n: [0, 1, 0], v: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]], shade: 1.0 },
  { n: [0, -1, 0], v: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], shade: 0.46 },
  { n: [0, 0, 1], v: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], shade: 0.88 },
  { n: [0, 0, -1], v: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], shade: 0.7 },
];

function blockTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 230; i++) {
    const v = 190 + Math.floor(Math.random() * 65);
    ctx.fillStyle = `rgba(${v},${v},${v},0.3)`;
    const s = 1 + Math.random() * 3;
    ctx.fillRect(Math.random() * 64, Math.random() * 64, s, s);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.13)';
  ctx.fillRect(0, 0, 64, 4);
  ctx.fillRect(0, 0, 4, 64);
  ctx.fillRect(0, 60, 64, 4);
  ctx.fillRect(60, 0, 4, 64);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(4, 4, 56, 3);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(x, z) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function smoothNoise(x, z) {
  const fx = x / 3.4;
  const fz = z / 3.4;
  const x0 = Math.floor(fx);
  const z0 = Math.floor(fz);
  const tx = fx - x0;
  const tz = fz - z0;
  const sx = tx * tx * (3 - 2 * tx);
  const sz = tz * tz * (3 - 2 * tz);
  const a = hash2(x0, z0);
  const b = hash2(x0 + 1, z0);
  const c = hash2(x0, z0 + 1);
  const d = hash2(x0 + 1, z0 + 1);
  return (a * (1 - sx) + b * sx) * (1 - sz) + (c * (1 - sx) + d * sx) * sz;
}

export class Terrain {
  constructor(seed = 1337) {
    this.types = new Uint8Array(GX * DEPTH * GZ);
    this.removed = new Set();
    this.seed = seed;
    this.group = new THREE.Group();
    this.group.name = 'terrain';
    this.chunks = new Map();
    const tex = blockTexture();
    this.solidMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, map: tex });
    this.glowMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, map: tex });

    this.generate();
    this.buildAll();
  }

  idx(x, y, z) {
    const layer = -y - 1;
    return (layer * GZ + z) * GX + x;
  }

  inside(x, y, z) {
    return x >= 0 && x < GX && z >= 0 && z < GZ && y <= -1 && y >= -DEPTH;
  }

  get(x, y, z) {
    if (!this.inside(x, y, z)) return BLOCK.AIR;
    return this.types[this.idx(x, y, z)];
  }

  // Solid test in world block space. Outside the plot the ground continues
  // down to the same surface height.
  isSolid(x, y, z) {
    if (x < 0 || x >= GX || z < 0 || z >= GZ) return y < 0;
    if (y >= 0) return false;
    if (y < -DEPTH) return true;
    return this.types[this.idx(x, y, z)] !== BLOCK.AIR;
  }

  generate() {
    const rng = mulberry32(this.seed);
    const baseFor = (depth) => {
      if (depth <= 4) return BLOCK.DIRT;
      if (depth <= 9) return BLOCK.CLAY;
      if (depth <= 16) return BLOCK.LIMESTONE;
      if (depth <= 25) return BLOCK.BASALT;
      return BLOCK.THERMAL;
    };

    for (let x = 0; x < GX; x++) {
      for (let z = 0; z < GZ; z++) {
        const wobble = Math.round((smoothNoise(x, z) - 0.5) * 3);
        for (let depth = 1; depth <= DEPTH; depth++) {
          const type = baseFor(depth + wobble);
          this.types[this.idx(x, -depth, z)] = type;
        }
      }
    }

    // Ore veins with a few small clusters.
    for (const spawn of ORE_SPAWNS) {
      const band = spawn.max - spawn.min + 1;
      const attempts = Math.round(GX * GZ * band * spawn.chance);
      for (let i = 0; i < attempts; i++) {
        const x = Math.floor(rng() * GX);
        const z = Math.floor(rng() * GZ);
        const depth = spawn.min + Math.floor(rng() * band);
        this.placeOre(x, -depth, z, spawn.type, spawn.cluster || 0, rng);
      }
    }

    // A few guaranteed shallow starter ores so the first run pays out.
    const starters = [
      [3, 3, 4, BLOCK.COPPER],
      [12, 2, 11, BLOCK.COPPER],
      [7, 6, 9, BLOCK.COPPER],
      [10, 8, 5, BLOCK.FOSSIL],
      [4, 11, 12, BLOCK.IRON],
    ];
    for (const [x, d, z, type] of starters) this.placeOre(x, -d, z, type, 0, rng);
  }

  placeOre(x, y, z, type, cluster, rng) {
    if (!this.inside(x, y, z)) return;
    const i = this.idx(x, y, z);
    if (this.types[i] === BLOCK.AIR) return;
    this.types[i] = type;
    if (!cluster) return;
    for (let ox = -cluster; ox <= cluster; ox++) {
      for (let oz = -cluster; oz <= cluster; oz++) {
        for (let oy = -1; oy <= 1; oy++) {
          if (ox === 0 && oz === 0 && oy === 0) continue;
          if (rng() > 0.45) continue;
          const nx = x + ox;
          const ny = y + oy;
          const nz = z + oz;
          if (this.inside(nx, ny, nz)) {
            const ni = this.idx(nx, ny, nz);
            if (this.types[ni] !== BLOCK.AIR) this.types[ni] = type;
          }
        }
      }
    }
  }

  buildAll() {
    for (let cx = 0; cx < CHUNKS_X; cx++) {
      for (let cz = 0; cz < CHUNKS_Z; cz++) this.buildChunk(cx, cz);
    }
  }

  buildChunk(cx, cz) {
    const key = cx + ':' + cz;
    const old = this.chunks.get(key);
    if (old) {
      this.group.remove(old.solid, old.glow);
      old.solid.geometry.dispose();
      old.glow.geometry.dispose();
    }

    const pos = [];
    const nor = [];
    const col = [];
    const gpos = [];
    const gnor = [];
    const gcol = [];
    const uv = [];
    const guv = [];
    const color = new THREE.Color();

    for (let x = cx * CHUNK; x < cx * CHUNK + CHUNK; x++) {
      for (let z = cz * CHUNK; z < cz * CHUNK + CHUNK; z++) {
        for (let depth = 1; depth <= DEPTH; depth++) {
          const y = -depth;
          const type = this.types[this.idx(x, y, z)];
          if (type === BLOCK.AIR) continue;
          const def = BLOCKS[type];
          const glow = def.glow;
          const jitter = 0.93 + hash2(x * 3.1 + y * 7.3, z * 5.7) * 0.14;
          const depthShade = Math.max(0.55, 0.92 - depth * 0.012);

          for (let f = 0; f < FACES.length; f++) {
            const face = FACES[f];
            if (this.isSolid(x + face.n[0], y + face.n[1], z + face.n[2])) continue;

            let shade = face.shade * jitter * depthShade;
            if (glow) shade = 0.95 + face.shade * 0.16;
            color.setHex(def.color).multiplyScalar(shade);
            const P = glow ? gpos : pos;
            const N = glow ? gnor : nor;
            const C = glow ? gcol : col;
            const U = glow ? guv : uv;
            const v = face.v;
            const order = [0, 1, 2, 0, 2, 3];
            const cornerUv = [[0, 1], [1, 1], [1, 0], [0, 0]];
            for (let t = 0; t < order.length; t++) {
              const o = order[t];
              const c = v[o];
              P.push(x + c[0], y + c[1], z + c[2]);
              N.push(face.n[0], face.n[1], face.n[2]);
              C.push(color.r, color.g, color.b);
              U.push(cornerUv[o][0], cornerUv[o][1]);
            }
          }
        }
      }
    }

    const makeGeo = (p, n, c, u) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
      geo.computeBoundingSphere();
      return geo;
    };

    const solidGeo = makeGeo(pos, nor, col, uv);
    const glowGeo = makeGeo(gpos, gnor, gcol, guv);
    const solid = new THREE.Mesh(solidGeo, this.solidMaterial);
    const glow = new THREE.Mesh(glowGeo, this.glowMaterial);
    solid.frustumCulled = true;
    glow.frustumCulled = true;
    solid.matrixAutoUpdate = false;
    glow.matrixAutoUpdate = false;
    solid.updateMatrix();
    glow.updateMatrix();
    solid.name = 'terrain-solid-' + key;
    glow.name = 'terrain-glow-' + key;
    this.group.add(solid, glow);
    this.chunks.set(key, { solid, glow });
  }

  rebuildAround(x, z) {
    const seen = new Set();
    const points = [
      [x, z],
      [x + 1, z],
      [x - 1, z],
      [x, z + 1],
      [x, z - 1],
    ];
    for (const [px, pz] of points) {
      if (px < 0 || px >= GX || pz < 0 || pz >= GZ) continue;
      const cx = Math.floor(px / CHUNK);
      const cz = Math.floor(pz / CHUNK);
      const key = cx + ':' + cz;
      if (seen.has(key)) continue;
      seen.add(key);
      this.buildChunk(cx, cz);
    }
  }

  dig(x, y, z) {
    if (!this.inside(x, y, z)) return 0;
    const i = this.idx(x, y, z);
    const type = this.types[i];
    if (!type) return 0;
    this.types[i] = BLOCK.AIR;
    this.removed.add(i);
    this.rebuildAround(x, z);
    return type;
  }

  serializeRemoved() {
    return Array.from(this.removed);
  }

  applyRemoved(list) {
    if (!Array.isArray(list)) return;
    const max = GX * DEPTH * GZ;
    for (const v of list) {
      if (!Number.isInteger(v) || v < 0 || v >= max) continue;
      this.types[v] = BLOCK.AIR;
      this.removed.add(v);
    }
    this.buildAll();
  }

  dispose() {
    for (const chunk of this.chunks.values()) {
      chunk.solid.geometry.dispose();
      chunk.glow.geometry.dispose();
    }
    this.chunks.clear();
    this.solidMaterial.dispose();
    this.glowMaterial.dispose();
  }
}
