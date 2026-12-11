import * as THREE from 'three';
import { BLOCKS, BLOCK, GX, GZ, ORE_SPAWNS, sectorById } from './data.js';

const CHUNK = 4;
const CHUNKS_X = GX / CHUNK;
const CHUNKS_Z = GZ / CHUNK;

// 4x3 high-detail 128px procedural texture atlas (12 stylized Roblox-inspired tiles).
// Plus permanent engineered shaft retaining walls & bedrock floor so digging at plot
// boundaries NEVER exposes the sky void!
const TILE = 128;
const ATLAS_COLS = 4;
const ATLAS_ROWS = 3;

const FACES = [
  { n: [1, 0, 0], v: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]], shade: 0.85 },
  { n: [-1, 0, 0], v: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]], shade: 0.68 },
  { n: [0, 1, 0], v: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]], shade: 1.0 },
  { n: [0, -1, 0], v: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], shade: 0.52 },
  { n: [0, 0, 1], v: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], shade: 0.91 },
  { n: [0, 0, -1], v: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], shade: 0.74 },
];
for (const face of FACES) {
  face.ax = [0, 1, 2].filter((a) => face.n[a] === 0);
}

function tileOf(def) {
  switch (def.key) {
    case 'dirt': return 0;
    case 'clay': return 1;
    case 'limestone': return 2;
    case 'basalt': return 3;
    case 'thermal': return 4;
    case 'copper':
    case 'iron':
    case 'silver':
    case 'gold': return 5;
    case 'amethyst':
    case 'ruby':
    case 'diamond':
    case 'geode':
    case 'sulfur': return 6;
    case 'fossil': return 7;
    case 'cache': return 8;
    case 'gas': return 9;
    case 'coolant': return 10;
    default: return 5;
  }
}

function tileRnd(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function bevel(ctx, s, lightAlpha = 0.14, darkAlpha = 0.14) {
  ctx.fillStyle = `rgba(255,255,255,${lightAlpha})`;
  ctx.fillRect(0, 0, s, 4);
  ctx.fillRect(0, 0, 4, s);
  ctx.fillStyle = `rgba(0,0,0,${darkAlpha})`;
  ctx.fillRect(0, s - 4, s, 4);
  ctx.fillRect(s - 4, 0, 4, s);
}

function paintDirt(ctx, s) {
  const rnd = tileRnd(101);
  ctx.fillStyle = '#e5ded4';
  ctx.fillRect(0, 0, s, s);
  // Soft organic soil strata patches
  for (let i = 0; i < 34; i++) {
    const x = rnd() * s;
    const y = rnd() * s;
    const w = 14 + rnd() * 24;
    const h = 8 + rnd() * 14;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,250,242,0.22)' : 'rgba(155,142,126,0.22)';
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h / 2, w, h, 4);
    ctx.fill();
  }
  // Fine soil grains
  for (let i = 0; i < 280; i++) {
    const r = rnd();
    ctx.fillStyle = r > 0.65 ? 'rgba(130,118,104,0.34)' : r > 0.3 ? 'rgba(255,252,246,0.36)' : 'rgba(165,152,138,0.28)';
    ctx.fillRect(rnd() * s, rnd() * s, 2 + rnd() * 3, 2 + rnd() * 2.5);
  }
  // Stylized pebbles with top highlight & soft drop shadow
  for (let i = 0; i < 9; i++) {
    const x = 14 + rnd() * (s - 28);
    const y = 14 + rnd() * (s - 28);
    const rx = 4 + rnd() * 4.5;
    const ry = 2.8 + rnd() * 3.2;
    ctx.fillStyle = 'rgba(72,62,52,0.34)';
    ctx.beginPath();
    ctx.ellipse(x + 1, y + 2, rx, ry, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(136,126,114,0.65)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,252,246,0.45)';
    ctx.beginPath();
    ctx.ellipse(x - rx * 0.25, y - ry * 0.3, rx * 0.45, ry * 0.35, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  bevel(ctx, s, 0.1, 0.1);
}

function paintClay(ctx, s) {
  const rnd = tileRnd(202);
  ctx.fillStyle = '#ebe4dc';
  ctx.fillRect(0, 0, s, s);
  // Smooth wavy terracotta strata bands
  for (let y = 0; y < s; y += 16) {
    ctx.fillStyle = y % 32 === 0 ? 'rgba(255,250,242,0.26)' : 'rgba(146,128,116,0.22)';
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(s * 0.33, y + 5, s * 0.66, y - 5, s, y);
    ctx.lineTo(s, y + 9);
    ctx.bezierCurveTo(s * 0.66, y + 4, s * 0.33, y + 14, 0, y + 9);
    ctx.closePath();
    ctx.fill();
  }
  for (let i = 0; i < 140; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(138,122,110,0.2)';
    ctx.fillRect(rnd() * s, rnd() * s, 3, 2);
  }
  bevel(ctx, s, 0.11, 0.11);
}

function paintLimestone(ctx, s) {
  const rnd = tileRnd(303);
  ctx.fillStyle = '#efede7';
  ctx.fillRect(0, 0, s, s);
  // Stylized layered chiseled stone courses
  for (const y of [32, 64, 96]) {
    ctx.fillStyle = 'rgba(138,132,120,0.34)';
    ctx.fillRect(0, y, s, 3);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(0, y + 3, s, 2);
  }
  for (const [x, y0, y1] of [[44, 0, 32], [88, 32, 64], [36, 64, 96], [80, 96, 128]]) {
    ctx.fillStyle = 'rgba(138,132,120,0.28)';
    ctx.fillRect(x, y0, 3, y1 - y0);
  }
  for (let i = 0; i < 200; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,250,0.45)' : 'rgba(164,158,146,0.32)';
    ctx.fillRect(rnd() * s, rnd() * s, 2.5, 2);
  }
  bevel(ctx, s, 0.13, 0.12);
}

function paintBasalt(ctx, s) {
  const rnd = tileRnd(404);
  ctx.fillStyle = '#d8dce4';
  ctx.fillRect(0, 0, s, s);
  // Faceted volcanic plates with sharp highlights
  for (let i = 0; i < 26; i++) {
    const x = rnd() * (s - 18);
    const y = rnd() * (s - 18);
    const w = 16 + rnd() * 24;
    const h = 14 + rnd() * 22;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(120,128,144,0.48)' : 'rgba(250,252,255,0.36)';
    ctx.beginPath();
    ctx.moveTo(x + 3, y);
    ctx.lineTo(x + w, y + 2);
    ctx.lineTo(x + w - 4, y + h);
    ctx.lineTo(x, y + h - 3);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(84,90,104,0.32)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  bevel(ctx, s, 0.14, 0.15);
}

function paintThermal(ctx, s) {
  const rnd = tileRnd(505);
  ctx.fillStyle = '#cfc5bf';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 22; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(105,92,86,0.5)' : 'rgba(246,238,232,0.32)';
    ctx.fillRect(rnd() * (s - 16), rnd() * (s - 16), 14 + rnd() * 22, 12 + rnd() * 18);
  }
  // Controlled glowing ember cracks
  ctx.strokeStyle = 'rgba(255,214,158,0.88)';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  for (const pts of [
    [[14, 22], [54, 48], [112, 32]],
    [[20, 102], [68, 76], [114, 104]],
    [[54, 48], [68, 76], [60, 118]],
  ]) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    ctx.lineTo(pts[1][0], pts[1][1]);
    ctx.lineTo(pts[2][0], pts[2][1]);
    ctx.stroke();
  }
  bevel(ctx, s, 0.12, 0.16);
}

function paintMetalOre(ctx, s) {
  const rnd = tileRnd(606);
  // Crisp stone host matrix
  ctx.fillStyle = '#8b929e';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(66,72,82,0.44)' : 'rgba(176,184,196,0.3)';
    ctx.fillRect(rnd() * s, rnd() * s, 3.5, 3);
  }
  // Chunky 3D-shaded metallic nuggets (dark socket + main facet + bright glint)
  const nuggets = [
    [30, 32, 20, 15],
    [86, 30, 22, 16],
    [62, 68, 26, 18],
    [32, 98, 18, 14],
    [96, 94, 20, 15],
  ];
  for (const [cx, cy, rw, rh] of nuggets) {
    // Dark rock socket shadow
    ctx.fillStyle = 'rgba(42,46,54,0.68)';
    ctx.beginPath();
    ctx.ellipse(cx + 2, cy + 3, rw * 0.72, rh * 0.72, 0.18, 0, Math.PI * 2);
    ctx.fill();
    // Main metallic nugget body
    ctx.fillStyle = 'rgba(248,248,252,0.95)';
    ctx.beginPath();
    ctx.moveTo(cx - rw * 0.62, cy + 1);
    ctx.lineTo(cx - rw * 0.22, cy - rh * 0.72);
    ctx.lineTo(cx + rw * 0.62, cy - rh * 0.34);
    ctx.lineTo(cx + rw * 0.54, cy + rh * 0.62);
    ctx.lineTo(cx - rw * 0.42, cy + rh * 0.58);
    ctx.closePath();
    ctx.fill();
    // Lower shaded bevel
    ctx.fillStyle = 'rgba(175,180,190,0.42)';
    ctx.beginPath();
    ctx.moveTo(cx - rw * 0.42, cy + rh * 0.58);
    ctx.lineTo(cx + rw * 0.54, cy + rh * 0.62);
    ctx.lineTo(cx + rw * 0.62, cy - rh * 0.34);
    ctx.lineTo(cx, cy + rh * 0.12);
    ctx.closePath();
    ctx.fill();
    // Bright top specular highlight
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - rw * 0.3, cy - rh * 0.42, rw * 0.42, rh * 0.26);
  }
  bevel(ctx, s, 0.12, 0.14);
}

function paintGemOre(ctx, s) {
  const rnd = tileRnd(707);
  ctx.fillStyle = '#757d8c';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 140; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(54,60,72,0.52)' : 'rgba(160,168,184,0.28)';
    ctx.fillRect(rnd() * s, rnd() * s, 3.5, 3.5);
  }
  const gems = [
    [32, 34, 15],
    [90, 36, 17],
    [62, 72, 20],
    [30, 96, 14],
    [96, 94, 15],
  ];
  for (const [x, y, r] of gems) {
    // Dark socket outline
    ctx.fillStyle = 'rgba(32,36,46,0.72)';
    ctx.beginPath();
    ctx.moveTo(x + 2, y - r - 1);
    ctx.lineTo(x + r + 1, y + 1);
    ctx.lineTo(x + 2, y + r + 3);
    ctx.lineTo(x - r + 1, y + 1);
    ctx.closePath();
    ctx.fill();
    // Bright gem polygon
    ctx.fillStyle = 'rgba(250,252,255,0.96)';
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.lineTo(x + r * 0.86, y - r * 0.08);
    ctx.lineTo(x, y + r);
    ctx.lineTo(x - r * 0.86, y - r * 0.08);
    ctx.closePath();
    ctx.fill();
    // Right facet shade
    ctx.fillStyle = 'rgba(175,190,210,0.4)';
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.lineTo(x + r * 0.86, y - r * 0.08);
    ctx.lineTo(x, y + r);
    ctx.closePath();
    ctx.fill();
    // Crisp specular shine
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(x - r * 0.12, y - r * 0.65);
    ctx.lineTo(x + r * 0.2, y - r * 0.15);
    ctx.lineTo(x - r * 0.45, y - r * 0.15);
    ctx.closePath();
    ctx.fill();
  }
  bevel(ctx, s, 0.12, 0.14);
}

function paintFossil(ctx, s) {
  const rnd = tileRnd(808);
  ctx.fillStyle = '#cbc4b2';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 120; i++) {
    ctx.fillStyle = 'rgba(142,134,116,0.34)';
    ctx.fillRect(rnd() * s, rnd() * s, 3, 2.5);
  }
  // Carved shadow + crisp ivory ammonite spiral
  ctx.lineCap = 'round';
  for (const [ox, oy, col, lw] of [
    [2, 3, 'rgba(92,82,66,0.55)', 8],
    [0, 0, 'rgba(255,252,242,0.95)', 6.5],
  ]) {
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.beginPath();
    for (let a = 0; a < Math.PI * 3.9; a += 0.18) {
      const r = 5 + a * 3.1;
      const x = s * 0.5 + ox + Math.cos(a) * r;
      const y = s * 0.5 + oy + Math.sin(a) * r;
      if (a === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  bevel(ctx, s, 0.13, 0.13);
}

function paintCache(ctx, s) {
  ctx.fillStyle = '#d8ae6c';
  ctx.fillRect(0, 0, s, s);
  // Wood plank seams
  for (let y = 16; y < s; y += 24) {
    ctx.fillStyle = 'rgba(122,78,28,0.28)';
    ctx.fillRect(0, y, s, 3);
  }
  // Heavy outer timber frame
  ctx.fillStyle = 'rgba(120,74,26,0.52)';
  ctx.fillRect(0, 0, s, 16);
  ctx.fillRect(0, s - 16, s, 16);
  ctx.fillRect(0, 0, 16, s);
  ctx.fillRect(s - 16, 0, 16, s);
  // Cross braces
  ctx.strokeStyle = 'rgba(116,70,22,0.58)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(16, 16);
  ctx.lineTo(s - 16, s - 16);
  ctx.moveTo(s - 16, 16);
  ctx.lineTo(16, s - 16);
  ctx.stroke();
  // Center brass clasp emblem
  ctx.fillStyle = '#4a3518';
  ctx.fillRect(s * 0.34, s * 0.34, s * 0.32, s * 0.32);
  ctx.fillStyle = '#fff0b2';
  ctx.fillRect(s * 0.39, s * 0.39, s * 0.22, s * 0.22);
  bevel(ctx, s, 0.15, 0.16);
}

function paintGas(ctx, s) {
  ctx.fillStyle = '#75917e';
  ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = 'rgba(225,255,232,0.9)';
  ctx.lineWidth = 3.5;
  for (const [cx, cy, r] of [
    [36, 44, 16],
    [88, 38, 12],
    [72, 86, 18],
    [32, 94, 9],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(210,255,222,0.42)';
    ctx.beginPath();
    ctx.arc(cx - r * 0.25, cy - r * 0.25, r * 0.36, 0, Math.PI * 2);
    ctx.fill();
  }
  bevel(ctx, s, 0.12, 0.14);
}

function paintCoolant(ctx, s) {
  ctx.fillStyle = '#9fd4e8';
  ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  const cx = s / 2;
  const cy = s / 2;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * 42, cy + Math.sin(a) * 42);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.78)';
  ctx.beginPath();
  ctx.arc(cx, cy, 12, 0, Math.PI * 2);
  ctx.fill();
  bevel(ctx, s, 0.16, 0.1);
}

function blockAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = TILE * ATLAS_COLS;
  canvas.height = TILE * ATLAS_ROWS;
  const ctx = canvas.getContext('2d');
  const painters = [
    paintDirt,
    paintClay,
    paintLimestone,
    paintBasalt,
    paintThermal,
    paintMetalOre,
    paintGemOre,
    paintFossil,
    paintCache,
    paintGas,
    paintCoolant,
    paintBasalt,
  ];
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
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  return tex;
}

// Engineered shaft retaining wall texture (timber cribbing near rim + stratified quarry rock below)
// Completely seals the 4 perimeter walls of the 16x16 plot so no white sky void EVER appears!
function shaftWallTexture(depth) {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const pxPerM = h / depth;

  // Geological strata backdrop matching each depth band
  const bands = [
    { from: 0, to: 4, col: '#694323' },
    { from: 4, to: 9, col: '#844c2e' },
    { from: 9, to: 16, col: '#8e8a7a' },
    { from: 16, to: 25, col: '#3a4252' },
    { from: 25, to: depth, col: '#4a251c' },
  ];
  for (const b of bands) {
    const y0 = Math.floor(b.from * pxPerM);
    const y1 = Math.ceil(Math.min(depth, b.to) * pxPerM);
    ctx.fillStyle = b.col;
    ctx.fillRect(0, y0, w, y1 - y0);
  }

  // Timber retaining crib beams lining the top 2.5m rim
  const timberH = Math.min(h, Math.ceil(2.5 * pxPerM));
  ctx.fillStyle = '#754b27';
  ctx.fillRect(0, 0, w, timberH);
  const plankRows = 5;
  const ph = timberH / plankRows;
  for (let i = 0; i < plankRows; i++) {
    const py = i * ph;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,220,170,0.14)' : 'rgba(40,22,8,0.16)';
    ctx.fillRect(0, py, w, ph - 2);
    ctx.fillStyle = 'rgba(35,20,8,0.55)';
    ctx.fillRect(0, py + ph - 2, w, 2);
  }
  // Vertical iron/wood support posts every 2m along the retaining wall
  for (let x = 0; x < w; x += 64) {
    ctx.fillStyle = 'rgba(48,32,18,0.55)';
    ctx.fillRect(x, 0, 10, h);
    ctx.fillStyle = 'rgba(255,225,180,0.12)';
    ctx.fillRect(x + 2, 0, 3, h);
  }
  // Horizontal reinforcement ribs every 4m down the shaft
  for (let d = 4; d < depth; d += 4) {
    const ry = Math.round(d * pxPerM);
    ctx.fillStyle = 'rgba(30,36,44,0.62)';
    ctx.fillRect(0, ry - 3, w, 6);
    ctx.fillStyle = 'rgba(220,230,240,0.14)';
    ctx.fillRect(0, ry - 3, w, 2);
  }
  // Subtle quarry stone grain
  const rnd = tileRnd(909);
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.14)' : 'rgba(255,255,255,0.08)';
    ctx.fillRect(rnd() * w, timberH + rnd() * (h - timberH), 3 + rnd() * 6, 2 + rnd() * 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(4, 1);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 8;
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
  constructor(seed = 1337, sectorId = 0) {
    this.sector = sectorById(sectorId);
    this.depth = this.sector.depth;
    this.types = new Uint8Array(GX * this.depth * GZ);
    this.removed = new Set();
    this.caves = [];
    this.seed = seed;
    this.group = new THREE.Group();
    this.group.name = 'terrain';
    this.chunks = new Map();
    this.shaftShell = null;

    const tex = blockAtlas();
    this.solidMaterial = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: tex,
      roughness: 0.86,
      metalness: 0.04,
    });
    this.glowMaterial = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: tex,
      roughness: 0.36,
      metalness: 0.28,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.16,
    });
    this.glowMaterial.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        #ifdef USE_COLOR
          totalEmissiveRadiance *= vColor.rgb;
        #endif`
      );
    };

    this.generate();
    this.buildShaftShell();
    this.buildAll();
  }

  // Permanent inner-facing retaining walls + bedrock floor so edge blocks NEVER reveal white sky void!
  buildShaftShell() {
    if (this.shaftShell) {
      this.group.remove(this.shaftShell);
      this.shaftShell.traverse((o) => {
        if (o.isMesh) {
          o.geometry.dispose();
          if (o.material.map) o.material.map.dispose();
          o.material.dispose();
        }
      });
    }
    const shell = new THREE.Group();
    shell.name = 'shaft-retaining-walls';
    const wallTex = shaftWallTexture(this.depth);
    const wallMat = new THREE.MeshStandardMaterial({
      map: wallTex,
      roughness: 0.9,
      metalness: 0.05,
    });
    const d = this.depth;
    const wallConfigs = [
      // North wall (z = 0, facing +Z inward)
      { w: GX, h: d, pos: [GX / 2, -d / 2, 0.002], rotY: 0 },
      // South wall (z = GZ, facing -Z inward)
      { w: GX, h: d, pos: [GX / 2, -d / 2, GZ - 0.002], rotY: Math.PI },
      // West wall (x = 0, facing +X inward)
      { w: GZ, h: d, pos: [0.002, -d / 2, GZ / 2], rotY: Math.PI / 2 },
      // East wall (x = GX, facing -X inward)
      { w: GZ, h: d, pos: [GX - 0.002, -d / 2, GZ / 2], rotY: -Math.PI / 2 },
    ];
    for (const cfg of wallConfigs) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(cfg.w, cfg.h), wallMat);
      m.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
      m.rotation.y = cfg.rotY;
      m.receiveShadow = true;
      shell.add(m);
    }
    // Solid dark bedrock floor sealing the bottom of the shaft at y = -depth
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x261d1c, roughness: 0.95, metalness: 0.08 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(GX, GZ), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(GX / 2, -d + 0.002, GZ / 2);
    floor.receiveShadow = true;
    shell.add(floor);

    this.group.add(shell);
    this.shaftShell = shell;
  }

  resetForSector(sectorId, seed) {
    this.sector = sectorById(sectorId);
    this.depth = this.sector.depth;
    this.seed = seed || (1337 + this.sector.id * 4099);
    this.types = new Uint8Array(GX * this.depth * GZ);
    this.removed.clear();
    this.caves = [];
    this.generate();
    this.buildShaftShell();
    this.buildAll();
  }

  idx(x, y, z) {
    const layer = -y - 1;
    return (layer * GZ + z) * GX + x;
  }

  inside(x, y, z) {
    return x >= 0 && x < GX && z >= 0 && z < GZ && y <= -1 && y >= -this.depth;
  }

  get(x, y, z) {
    if (!this.inside(x, y, z)) return BLOCK.AIR;
    return this.types[this.idx(x, y, z)];
  }

  solidAt(x, y, z) {
    if (x < 0 || x >= GX || z < 0 || z >= GZ) return y < 0;
    if (y >= 0) return false;
    if (y < -this.depth) return true;
    return this.types[this.idx(x, y, z)] !== BLOCK.AIR;
  }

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
        const wobble = Math.round((smoothNoise(x + this.sector.id * 11, z + this.sector.id * 7) - 0.5) * 3);
        for (let depth = 1; depth <= this.depth; depth++) {
          const type = baseFor(depth + wobble);
          this.types[this.idx(x, -depth, z)] = type;
        }
      }
    }

    const oreMul = this.sector.oreMul || 1;
    for (const spawn of ORE_SPAWNS) {
      const maxD = Math.min(spawn.max, this.depth);
      if (maxD < spawn.min) continue;
      const band = maxD - spawn.min + 1;
      const attempts = Math.round(GX * GZ * band * spawn.chance * oreMul);
      for (let i = 0; i < attempts; i++) {
        const x = Math.floor(rng() * GX);
        const z = Math.floor(rng() * GZ);
        const depth = spawn.min + Math.floor(rng() * band);
        this.placeOre(x, -depth, z, spawn.type, spawn.cluster || 0, rng);
      }
    }

    const starters = [
      [8, 3, 11, BLOCK.COPPER],
      [6, 5, 8, BLOCK.COPPER],
      [11, 5, 9, BLOCK.FOSSIL],
      [9, 8, 7, BLOCK.IRON],
      [4, 11, 12, BLOCK.IRON],
    ];
    for (const [x, d, z, type] of starters) this.placeOre(x, -d, z, type, 0, rng);

    const caveCount = Math.round(16 * (this.depth / 36));
    for (let i = 0; i < caveCount; i++) {
      const cx = 2 + rng() * (GX - 4);
      const cz = 2 + rng() * (GZ - 4);
      const cd = 7 + rng() * (this.depth - 11);
      const cr = 1.15 + rng() * 1.35;
      if (cx > 1.5 && cx < GX - 1.5 && cz > 1.5 && cz < GZ - 1.5) {
        this.caves.push({ x: Math.floor(cx), y: -Math.floor(cd), z: Math.floor(cz), r: cr });
      }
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
      const hi = Math.min(maxD, this.depth - 2);
      if (hi < minD) return;
      for (let i = 0; i < count; i++) {
        const x = Math.floor(rng() * GX);
        const z = Math.floor(rng() * GZ);
        const depth = minD + Math.floor(rng() * (hi - minD + 1));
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
    const scale = this.depth / 36;
    placeSpecial(BLOCK.CACHE, Math.round(7 * scale), 7, this.depth - 2);
    placeSpecial(BLOCK.GAS, Math.round(18 * scale), 5, this.depth - 3);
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
          if (rng() > 0.42) continue;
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

  exposedGlow() {
    const out = [];
    for (let x = 0; x < GX; x++) {
      for (let z = 0; z < GZ; z++) {
        for (let d = 1; d <= this.depth; d++) {
          const y = -d;
          const def = BLOCKS[this.get(x, y, z)];
          if (!def || !def.glow || def.gas || def.cache) continue;
          if (
            !this.isSolid(x, y + 1, z) ||
            !this.isSolid(x + 1, y, z) ||
            !this.isSolid(x - 1, y, z) ||
            !this.isSolid(x, y, z + 1) ||
            !this.isSolid(x, y, z - 1)
          ) {
            out.push({ x, y, z, type: this.get(x, y, z) });
          }
        }
      }
    }
    return out;
  }

  findInterestingBlocks(cx, cy, cz, radius = 9, maxResults = 24) {
    const found = [];
    const r2 = radius * radius;
    const x0 = Math.max(0, Math.floor(cx - radius));
    const x1 = Math.min(GX - 1, Math.ceil(cx + radius));
    const z0 = Math.max(0, Math.floor(cz - radius));
    const z1 = Math.min(GZ - 1, Math.ceil(cz + radius));
    const y0 = Math.max(-this.depth, Math.floor(cy - radius));
    const y1 = Math.min(-1, Math.ceil(cy + radius));
    for (let x = x0; x <= x1; x++) {
      for (let z = z0; z <= z1; z++) {
        for (let y = y0; y <= y1; y++) {
          const type = this.get(x, y, z);
          if (!type) continue;
          const def = BLOCKS[type];
          if (!def || !def.glow || def.gas) continue;
          const dx = x + 0.5 - cx;
          const dy = y + 0.5 - cy;
          const dz = z + 0.5 - cz;
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 > r2) continue;
          found.push({ x, y, z, type, def, d2, priority: def.cache ? 999 : def.value });
        }
      }
    }
    found.sort((a, b) => b.priority - a.priority || a.d2 - b.d2);
    return found.slice(0, maxResults);
  }

  nearbyGas(cx, cy, cz, radius = 3.2) {
    const out = [];
    const r2 = radius * radius;
    const x0 = Math.max(0, Math.floor(cx - radius));
    const x1 = Math.min(GX - 1, Math.ceil(cx + radius));
    const z0 = Math.max(0, Math.floor(cz - radius));
    const z1 = Math.min(GZ - 1, Math.ceil(cz + radius));
    const y0 = Math.max(-this.depth, Math.floor(cy - radius));
    const y1 = Math.min(-1, Math.ceil(cy + radius));
    for (let x = x0; x <= x1; x++) {
      for (let z = z0; z <= z1; z++) {
        for (let y = y0; y <= y1; y++) {
          if (this.get(x, y, z) !== BLOCK.GAS) continue;
          const dx = x + 0.5 - cx;
          const dy = y + 0.5 - cy;
          const dz = z + 0.5 - cz;
          if (dx * dx + dy * dy + dz * dz <= r2) out.push({ x, y, z });
        }
      }
    }
    return out;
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
    const uPad = 3.2 / (TILE * ATLAS_COLS);
    const vPad = 3.2 / (TILE * ATLAS_ROWS);
    const uSpan = 1 / ATLAS_COLS - 2 * uPad;
    const vSpan = 1 / ATLAS_ROWS - 2 * vPad;

    for (let x = cx * CHUNK; x < cx * CHUNK + CHUNK; x++) {
      for (let z = cz * CHUNK; z < cz * CHUNK + CHUNK; z++) {
        for (let depth = 1; depth <= this.depth; depth++) {
          const y = -depth;
          const type = this.types[this.idx(x, y, z)];
          if (type === BLOCK.AIR) continue;
          const def = BLOCKS[type];
          const glow = def.glow;
          const jitter = 0.92 + hash2(x * 3.1 + y * 7.3, z * 5.7) * 0.16;
          const depthShade = Math.max(0.62, 0.96 - depth * 0.008);
          const tile = tileOf(def);
          const colIdx = tile % ATLAS_COLS;
          const rowIdx = Math.floor(tile / ATLAS_COLS);
          const uBase = colIdx / ATLAS_COLS;
          const vBase = (ATLAS_ROWS - 1 - rowIdx) / ATLAS_ROWS;

          for (let f = 0; f < FACES.length; f++) {
            const face = FACES[f];
            const nx = face.n[0];
            const ny = face.n[1];
            const nz = face.n[2];
            if (this.solidAt(x + nx, y + ny, z + nz)) continue;

            const baseShade = glow ? 0.8 + face.shade * 0.16 : face.shade * jitter * depthShade;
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
                ao = 1 - occ * 0.105;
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
    const max = GX * this.depth * GZ;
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
