import * as THREE from 'three';
import { BLOCKS, BLOCK, DEPTH, GX, GZ, ORE_SPAWNS } from './data.js';

const CHUNK = 4;
const CHUNKS_X = GX / CHUNK;
const CHUNKS_Z = GZ / CHUNK;

// One small texture atlas: 6 tiles of 96px. Each layer gets its own look so
// the wall changes as the miner goes deeper. Tile 5 is ore rock, tinted by
// the block colour in the vertex data.
const TILE = 96;
const ATLAS_COLS = 3;
const ATLAS_ROWS = 2;

// Face data: normal, 4 corners (CCW from outside), light shade.
const FACES = [
  { n: [1, 0, 0], v: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]], shade: 0.8 },
  { n: [-1, 0, 0], v: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]], shade: 0.62 },
  { n: [0, 1, 0], v: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]], shade: 1.0 },
  { n: [0, -1, 0], v: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], shade: 0.46 },
  { n: [0, 0, 1], v: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], shade: 0.88 },
  { n: [0, 0, -1], v: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], shade: 0.7 },
];
for (const face of FACES) {
  face.ax = [0, 1, 2].filter((a) => face.n[a] === 0);
}

const TILE_INDEX = { dirt: 0, clay: 1, limestone: 2, basalt: 3, thermal: 4 };
const tileOf = (def) => (TILE_INDEX[def.key] !== undefined ? TILE_INDEX[def.key] : 5);

function edge(ctx, s) {
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 5;
  ctx.strokeRect(0, 0, s, s);
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(0, 0, s, 3);
  ctx.fillRect(0, 0, 3, s);
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.fillRect(0, s - 3, s, 3);
  ctx.fillRect(s - 3, 0, 3, s);
}

function paintDirt(ctx, s) {
  ctx.fillStyle = '#d6d3ce';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 320; i++) {
    const r = Math.random();
    ctx.fillStyle = r > 0.6 ? 'rgba(168,162,152,0.55)' : r > 0.3 ? 'rgba(245,242,236,0.5)' : 'rgba(140,134,124,0.45)';
    ctx.fillRect(Math.random() * s, Math.random() * s, 2 + Math.random() * 4, 2 + Math.random() * 3);
  }
  for (let i = 0; i < 7; i++) {
    const x = 6 + Math.random() * (s - 16);
    const y = 6 + Math.random() * (s - 16);
    ctx.fillStyle = 'rgba(96,90,80,0.5)';
    ctx.beginPath();
    ctx.ellipse(x, y, 3.4, 2.6, Math.random(), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,252,244,0.35)';
    ctx.fillRect(x - 2, y - 2.4, 3, 1.4);
  }
  edge(ctx, s);
}

function paintClay(ctx, s) {
  ctx.fillStyle = '#dedbd6';
  ctx.fillRect(0, 0, s, s);
  for (let y = 0; y < s; y += 11) {
    ctx.fillStyle = y % 22 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(126,120,112,0.2)';
    ctx.fillRect(0, y, s, 6);
  }
  for (let i = 0; i < 130; i++) {
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(Math.random() * s, Math.random() * s, 1.6 + Math.random() * 2, 1.2);
  }
  edge(ctx, s);
}

function paintLimestone(ctx, s) {
  ctx.fillStyle = '#e8e6e1';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 5; i++) {
    ctx.strokeStyle = 'rgba(132,128,118,0.5)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    let x = Math.random() * s;
    let y = Math.random() * s;
    ctx.moveTo(x, y);
    for (let k = 0; k < 3; k++) {
      x += (Math.random() - 0.5) * 34;
      y += (Math.random() - 0.5) * 34;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  for (let i = 0; i < 170; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,252,0.6)' : 'rgba(166,162,150,0.42)';
    ctx.fillRect(Math.random() * s, Math.random() * s, 1.6 + Math.random() * 2.4, 1.6);
  }
  edge(ctx, s);
}

function paintBasalt(ctx, s) {
  ctx.fillStyle = '#cdd0d6';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 26; i++) {
    const x = Math.random() * s;
    const y = Math.random() * s;
    const w = 10 + Math.random() * 20;
    const h = 8 + Math.random() * 16;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(138,142,152,0.6)' : 'rgba(248,250,255,0.4)';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y + (Math.random() - 0.5) * 6);
    ctx.lineTo(x + w - 3, y + h);
    ctx.lineTo(x - 3, y + h - 2);
    ctx.closePath();
    ctx.fill();
  }
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(Math.random() * s, Math.random() * s, 1.4, 1.4);
  }
  edge(ctx, s);
}

function paintThermal(ctx, s) {
  ctx.fillStyle = '#cbc4c0';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 22; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(128,116,110,0.55)' : 'rgba(246,240,236,0.45)';
    const x = Math.random() * s;
    const y = Math.random() * s;
    ctx.fillRect(x, y, 8 + Math.random() * 16, 6 + Math.random() * 12);
  }
  for (let i = 0; i < 4; i++) {
    ctx.strokeStyle = 'rgba(255,226,190,0.95)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(Math.random() * s, Math.random() * s);
    ctx.lineTo(Math.random() * s, Math.random() * s);
    ctx.stroke();
  }
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = 'rgba(255,240,220,0.55)';
    ctx.fillRect(Math.random() * s, Math.random() * s, 2, 2);
  }
  edge(ctx, s);
}

function paintOre(ctx, s) {
  ctx.fillStyle = '#b9bec6';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 200; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(118,124,134,0.5)' : 'rgba(238,240,244,0.45)';
    ctx.fillRect(Math.random() * s, Math.random() * s, 2 + Math.random() * 4, 2 + Math.random() * 4);
  }
  for (let i = 0; i < 9; i++) {
    const x = 6 + Math.random() * (s - 20);
    const y = 6 + Math.random() * (s - 20);
    const r = 3 + Math.random() * 4;
    ctx.fillStyle = 'rgba(255,255,255,0.86)';
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.lineTo(x + r, y);
    ctx.lineTo(x, y + r);
    ctx.lineTo(x - r, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(x - r * 0.4, y - r * 0.4, r, r);
  }
  edge(ctx, s);
}

function blockAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = TILE * ATLAS_COLS;
  canvas.height = TILE * ATLAS_ROWS;
  const ctx = canvas.getContext('2d');
  const painters = [paintDirt, paintClay, paintLimestone, paintBasalt, paintThermal, paintOre];
  painters.forEach((paint, i) => {
    const ox = (i % ATLAS_COLS) * TILE;
    const oy = Math.floor(i / ATLAS_COLS) * TILE;
    ctx.save();
    ctx.translate(ox, oy);
    ctx.beginPath();
    ctx.rect(0, 0, TILE, TILE);
    ctx.clip();
    paint(ctx, TILE);
    ctx.restore();
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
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
    const tex = blockAtlas();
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

  solidAt(x, y, z) {
    if (x < 0 || x >= GX || z < 0 || z >= GZ) return y < 0;
    if (y >= 0) return false;
    if (y < -DEPTH) return true;
    return this.types[this.idx(x, y, z)] !== BLOCK.AIR;
  }

  // Solid test in world block space. Outside the plot the ground continues
  // down to the same surface height.
  isSolid(x, y, z) {
    return this.solidAt(x, y, z);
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

    // Cave pockets: sideways pulls that reward exploring off the main shaft.
    for (let i = 0; i < 16; i++) {
      const cx = 2 + rng() * (GX - 4);
      const cz = 2 + rng() * (GZ - 4);
      const cd = 8 + rng() * 24;
      const cr = 1.1 + rng() * 1.3;
      for (let x = Math.floor(cx - cr - 1); x <= Math.ceil(cx + cr + 1); x++) {
        for (let z = Math.floor(cz - cr - 1); z <= Math.ceil(cz + cr + 1); z++) {
          for (let y = Math.floor(-cd - cr); y <= Math.ceil(-cd + cr); y++) {
            if (!this.inside(x, y, z)) continue;
            const dx = x + 0.5 - cx;
            const dy = (y + 0.5 + cd) * 1.35;
            const dz = z + 0.5 - cz;
            if (dx * dx + dy * dy + dz * dz < cr * cr) this.types[this.idx(x, y, z)] = BLOCK.AIR;
          }
        }
      }
    }

    const placeSpecial = (type, count, minD, maxD) => {
      for (let i = 0; i < count; i++) {
        const x = Math.floor(rng() * GX);
        const z = Math.floor(rng() * GZ);
        const depth = minD + Math.floor(rng() * (maxD - minD + 1));
        const y = -depth;
        if (!this.inside(x, y, z)) continue;
        const i2 = this.idx(x, y, z);
        const cur = this.types[i2];
        if (cur === BLOCK.AIR) continue;
        const curDef = BLOCKS[cur];
        if (curDef && curDef.glow) continue;
        this.types[i2] = type;
      }
    };
    placeSpecial(BLOCK.CACHE, 9, 4, DEPTH - 2);
    placeSpecial(BLOCK.GAS, 20, 4, DEPTH - 3);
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
    const cornerUv = [[0, 1], [1, 1], [1, 0], [0, 0]];
    const order = [0, 1, 2, 0, 2, 3];
    const uPad = 0.8 / (TILE * ATLAS_COLS);
    const vPad = 0.8 / (TILE * ATLAS_ROWS);
    const uSpan = 1 / ATLAS_COLS - 2 * uPad;
    const vSpan = 1 / ATLAS_ROWS - 2 * vPad;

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
          const tile = tileOf(def);
          const uBase = (tile % ATLAS_COLS) / ATLAS_COLS;
          const vBase = Math.floor(tile / ATLAS_COLS) === 0 ? 0.5 : 0;

          for (let f = 0; f < FACES.length; f++) {
            const face = FACES[f];
            const nx = face.n[0];
            const ny = face.n[1];
            const nz = face.n[2];
            if (this.solidAt(x + nx, y + ny, z + nz)) continue;

            const baseShade = glow ? 0.95 + face.shade * 0.16 : face.shade * jitter * depthShade;
            const P = glow ? gpos : pos;
            const N = glow ? gnor : nor;
            const C = glow ? gcol : col;
            const U = glow ? guv : uv;
            const v = face.v;
            const ax1 = face.ax[0];
            const ax2 = face.ax[1];

            for (let t = 0; t < order.length; t++) {
              const o = order[t];
              const c = v[o];
              let ao = 1;
              if (!glow) {
                const s1 = c[ax1] ? 1 : -1;
                const s2 = c[ax2] ? 1 : -1;
                const bx = x + nx;
                const by = y + ny;
                const bz = z + nz;
                const o1x = bx + (ax1 === 0 ? s1 : 0);
                const o1y = by + (ax1 === 1 ? s1 : 0);
                const o1z = bz + (ax1 === 2 ? s1 : 0);
                const o2x = bx + (ax2 === 0 ? s2 : 0);
                const o2y = by + (ax2 === 1 ? s2 : 0);
                const o2z = bz + (ax2 === 2 ? s2 : 0);
                const b1 = this.solidAt(o1x, o1y, o1z) ? 1 : 0;
                const b2 = this.solidAt(o2x, o2y, o2z) ? 1 : 0;
                const b3 = this.solidAt(
                  o1x + (ax2 === 0 ? s2 : 0),
                  o1y + (ax2 === 1 ? s2 : 0),
                  o1z + (ax2 === 2 ? s2 : 0)
                )
                  ? 1
                  : 0;
                const occ = b1 && b2 ? 3 : b1 + b2 + b3;
                ao = 1 - occ * 0.115;
              }

              color.setHex(def.color).multiplyScalar(baseShade * ao);
              P.push(x + c[0], y + c[1], z + c[2]);
              N.push(nx, ny, nz);
              C.push(color.r, color.g, color.b);
              U.push(uBase + uPad + cornerUv[o][0] * uSpan, vBase + vPad + cornerUv[o][1] * vSpan);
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
    this.solidMaterial.map?.dispose();
    this.solidMaterial.dispose();
    this.glowMaterial.dispose();
  }
}
