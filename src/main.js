import * as THREE from 'three';
import {
  BLOCKS,
  DEMAND_POOL,
  LAYERS,
  UPGRADES,
  blockByKey,
  layerIndexAtDepth,
  upgradeCost,
  upgradeById,
} from './data.js';
import { Terrain } from './terrain.js';
import { Player } from './player.js';
import { buildWorld } from './world.js';
import { Particles } from './particles.js';
import { AudioEngine } from './audio.js';
import { UI, fmt } from './ui.js';
import { CrazyGames } from './crazygames.js';
import { SAVE_KEY, clearLocal, loadLocal, saveLocal } from './save.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- renderer / scene ----------
const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setClearColor(0x9fd8ff);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.08, 420);

const world = buildWorld(scene);
const terrain = new Terrain();
scene.add(terrain.group);
const particles = new Particles(scene);
const audio = new AudioEngine();
const ui = new UI();
const cg = new CrazyGames();
const player = new Player(scene, terrain);
player.colliders = world.colliders;

// ---------- state ----------
const BASE_UPGRADES = { power: 1, bag: 1, oxygen: 1, heat: 1, boost: 1, storage: 1 };

const state = {
  started: false,
  paused: false,
  cash: 0,
  inv: {},
  storage: {},
  upgrades: { ...BASE_UPGRADES },
  bestDepth: 0,
  o2: 100,
  heat: 0,
  demand: null,
  demandUntil: 0,
  tradeBonus: false,
  lastDeniedAt: 0,
  lastFullAt: 0,
};

const fuel = { value: 4.8 };
const stats = {
  capacity: () => 20 + 10 * (state.upgrades.bag - 1),
  maxO2: () => 100 + 25 * (state.upgrades.oxygen - 1),
  maxFuel: () => 4.8 + 0.9 * (state.upgrades.boost - 1),
  storageCap: () => 300 + 150 * (state.upgrades.storage - 1),
  digMul: () => 1 + 0.45 * (state.upgrades.power - 1),
};

const invCount = () => Object.values(state.inv).reduce((a, b) => a + b, 0);
const storedCount = () => Object.values(state.storage).reduce((a, b) => a + b, 0);

const cam = { yaw: -2.2, pitch: 0.44, dist: 27, targetDist: 27 };
const focus = new THREE.Vector3(12, 0.7, 9);
const viewDir = new THREE.Vector3();
let shake = 0;
let elapsed = 0;
let digProgress = 0;
let digKey = '';
let digSfxTimer = 0;
let stepTimer = 0;
let lastDepth = 0;
let lastMidgame = 0;
let saveTimer = 0;
let userMuted = false;
let cloudReady = false;

const localSave = loadLocal();

// ---------- save ----------
function sanitizeBag(obj) {
  const out = {};
  if (!obj || typeof obj !== 'object') return out;
  for (const key in obj) {
    if (!blockByKey(key)) continue;
    const n = Math.floor(Number(obj[key]));
    if (Number.isFinite(n) && n > 0) out[key] = Math.min(9999, n);
  }
  return out;
}

function applySave(data) {
  if (!data || typeof data !== 'object') return;
  state.cash = Math.max(0, Math.floor(Number(data.cash) || 0));
  state.inv = sanitizeBag(data.inv);
  state.storage = sanitizeBag(data.storage);
  state.upgrades = { ...BASE_UPGRADES };
  const src = data.upgrades || {};
  for (const key in BASE_UPGRADES) {
    const v = Math.floor(Number(src[key]));
    state.upgrades[key] = Number.isFinite(v) ? clamp(v, 1, 6) : 1;
  }
  state.bestDepth = Math.max(0, Number(data.bestDepth) || 0);
  state.o2 = stats.maxO2();
  fuel.value = stats.maxFuel();
  if (Array.isArray(data.removed) && data.removed.length) terrain.applyRemoved(data.removed);
}

function serialize() {
  return {
    v: 1,
    cash: state.cash,
    inv: state.inv,
    storage: state.storage,
    upgrades: state.upgrades,
    bestDepth: state.bestDepth,
    removed: terrain.serializeRemoved(),
    savedAt: Date.now(),
  };
}

function scheduleSave(delay = 1.2) {
  saveTimer = saveTimer > 0 ? Math.min(saveTimer, delay) : delay;
}

function saveNow() {
  if (!state.started) return;
  const data = serialize();
  saveLocal(data);
  cg.setItem(SAVE_KEY, JSON.stringify(data));
  saveTimer = 10;
}

// ---------- input ----------
const keys = Object.create(null);
const input = { moveX: 0, moveY: 0, jump: false, digging: false, boosting: false };
let mouseDig = false;
let lookId = null;
let lookLast = { x: 0, y: 0 };

document.addEventListener('keydown', (e) => {
  if (e.code === 'Space') e.preventDefault();
  keys[e.code] = true;
  if (e.code === 'KeyM') toggleMute();
  if (e.code === 'KeyE') interact();
  if (e.code === 'Escape' && ui.panelOpen) closePanel();
});
document.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

function lockPointer() {
  if (ui.isTouch) return;
  try {
    const p = canvas.requestPointerLock();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch (err) {
    /* pointer lock is optional */
  }
}

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener('pointerdown', (e) => {
  if (!state.started || ui.panelOpen) return;
  if (e.pointerType === 'touch') {
    if (lookId === null) {
      lookId = e.pointerId;
      lookLast = { x: e.clientX, y: e.clientY };
    }
    return;
  }
  if (document.pointerLockElement !== canvas) {
    lockPointer();
    return;
  }
  if (e.button === 0) mouseDig = true;
});

window.addEventListener('pointerup', (e) => {
  if (e.button === 0) mouseDig = false;
  if (e.pointerId === lookId) lookId = null;
});
window.addEventListener('pointercancel', (e) => {
  if (e.pointerId === lookId) lookId = null;
});

window.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch' && e.pointerId === lookId && document.pointerLockElement !== canvas) {
    const dx = e.clientX - lookLast.x;
    const dy = e.clientY - lookLast.y;
    lookLast = { x: e.clientX, y: e.clientY };
    cam.yaw -= dx * 0.006;
    cam.pitch = clamp(cam.pitch + dy * 0.0045, 0.05, 1.18);
  }
});

document.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement === canvas) {
    cam.yaw -= e.movementX * 0.0024;
    cam.pitch = clamp(cam.pitch + e.movementY * 0.0022, 0.05, 1.18);
  }
});

document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === canvas;
  mouseDig = false;
  ui.setResumeHint(!locked && state.started && !ui.panelOpen);
});

window.addEventListener(
  'wheel',
  (e) => {
    if (!state.started) return;
    cam.targetDist = clamp(cam.targetDist + Math.sign(e.deltaY) * 0.8, 3.2, 11);
  },
  { passive: true }
);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------- interaction ----------
function nearestZone() {
  let best = null;
  for (const key in world.zones) {
    const zone = world.zones[key];
    const d = Math.hypot(zone.pos.x - player.pos.x, zone.pos.z - player.pos.z);
    if (d < zone.r + 0.4 && player.pos.y > -1.4) {
      if (!best || d < best.d) best = { zone, d };
    }
  }
  return best ? best.zone : null;
}

function interact() {
  if (!state.started || state.paused) return;
  const zone = nearestZone();
  if (!zone) return;
  if (zone.action === 'deposit') depositAll();
  else if (zone.action === 'trade') openTrade();
  else if (zone.action === 'bench') openUpgrades();
}

function depositAll() {
  const room = stats.storageCap() - storedCount();
  if (room <= 0) {
    audio.denied();
    ui.toast('STORAGE FULL — UPGRADE THE WAREHOUSE', 'bad');
    return;
  }
  let moved = 0;
  for (const key in state.inv) {
    if (moved >= room) break;
    const take = Math.min(state.inv[key], room - moved);
    if (take <= 0) continue;
    state.storage[key] = (state.storage[key] || 0) + take;
    state.inv[key] -= take;
    moved += take;
    if (state.inv[key] <= 0) delete state.inv[key];
  }
  if (moved > 0) {
    audio.thud();
    ui.toast('STORED ' + moved + ' MATERIALS', 'good');
    scheduleSave(0.4);
  } else {
    ui.toast('BACKPACK IS EMPTY', '', 1600);
  }
}

function tradeTotal(applyBonus = true) {
  let total = 0;
  for (const key in state.storage) {
    const def = blockByKey(key);
    if (!def) continue;
    const unit = Math.round(def.value * (state.demand && state.demand.key === key ? state.demand.mult : 1));
    total += unit * state.storage[key];
  }
  return applyBonus && state.tradeBonus ? Math.round(total * 1.5) : total;
}

function tradeHtml() {
  const rows = Object.entries(state.storage)
    .filter(([key]) => blockByKey(key))
    .sort((a, b) => (blockByKey(b[0]).value || 0) - (blockByKey(a[0]).value || 0));
  const total = tradeTotal();
  const demand = state.demand;
  const rowsHtml = rows
    .map(([key, count]) => {
      const def = blockByKey(key);
      const isDemand = demand && demand.key === key;
      const unit = Math.round(def.value * (isDemand ? demand.mult : 1));
      const hex = def.color.toString(16).padStart(6, '0');
      return `<div class="tradeRow${isDemand ? ' demand' : ''}">
        <span class="nm"><i class="dot" style="background:#${hex}"></i>${def.name}${
        isDemand ? ` <em class="demandTag">DEMAND ×${demand.mult.toFixed(1)}</em>` : ''
      }</span>
        <span class="qty">×${count}</span>
        <span class="val">$${fmt(unit * count)}</span>
      </div>`;
    })
    .join('');

  const demandName = demand && blockByKey(demand.key) ? blockByKey(demand.key).name : '—';
  return `
    <p class="panelNote">Storage ${storedCount()} / ${stats.storageCap()} · Demand rotates. Today's spike: <b>${demandName}${
    demand ? ' ×' + demand.mult.toFixed(1) : ''
  }</b>.</p>
    ${rows.length ? `<div class="tradeRows">${rowsHtml}</div>` : '<div class="emptyNote">Storage is empty. Put ore in the crates first.</div>'}
    <div class="summary"><span>PAYOUT${state.tradeBonus ? ' · AD BONUS ×1.5' : ''}</span><b>$${fmt(total)}</b></div>
    <button class="bigbtn" id="sellAll" ${rows.length ? '' : 'disabled'}>SELL ALL</button>
    <button class="bigbtn alt" id="bonusAd" ${state.tradeBonus || !rows.length ? 'disabled' : ''}>${
    state.tradeBonus ? 'SALE BONUS ACTIVE' : 'WATCH AD — +50% ON THIS SALE'
  }</button>
  `;
}

function sellAll() {
  const total = tradeTotal();
  if (total <= 0) {
    audio.denied();
    return;
  }
  state.cash += total;
  state.storage = {};
  state.tradeBonus = false;
  audio.coin();
  ui.toast('SOLD FOR $' + fmt(total), 'good');
  cg.happytime();
  scheduleSave(0.2);
  ui.updateModal(tradeHtml());
}

async function watchBonusAd() {
  if (state.tradeBonus) return;
  const wasMuted = userMuted;
  audio.setMuted(true);
  const ok = await cg.requestAd('rewarded');
  audio.setMuted(wasMuted);
  if (ok) {
    state.tradeBonus = true;
    audio.upgrade();
    ui.toast('SALE BONUS ACTIVE — +50%', 'good');
  } else {
    ui.toast('AD UNAVAILABLE — TRY AGAIN LATER', 'bad');
  }
  if (ui.panelOpen) ui.updateModal(tradeHtml());
}

function upgradesHtml() {
  const rows = UPGRADES.map((up) => {
    const lvl = state.upgrades[up.id];
    const maxed = lvl >= up.max;
    const cost = upgradeCost(up, lvl);
    const afford = state.cash >= cost;
    const pips = Array.from({ length: up.max }, (_, i) => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('');
    return `<div class="upRow">
      <div class="upIcon">${up.icon}</div>
      <div class="upInfo"><b>${up.name}</b><span>${maxed ? 'Maxed out' : up.desc}</span><div class="pips">${pips}</div></div>
      <button class="buy${maxed ? ' maxed' : ''}" data-buy="${up.id}" ${
      maxed || !afford ? 'disabled' : ''
    }>${maxed ? 'MAX' : '$' + fmt(cost)}</button>
    </div>`;
  }).join('');
  return `
    <div class="cashline">CASH <b>$${fmt(state.cash)}</b> · BACKPACK ${invCount()}/${stats.capacity()} · STORAGE ${storedCount()}/${stats.storageCap()}</div>
    ${rows}
    <p class="panelNote">Power unlocks layers: Limestone needs Lv2, Deep Basalt Lv3, Thermal Lv4. Heat protection pushes the hot zone deeper.</p>
  `;
}

function buyUpgrade(id) {
  const up = upgradeById(id);
  if (!up) return;
  const lvl = state.upgrades[id];
  if (lvl >= up.max) return;
  const cost = upgradeCost(up, lvl);
  if (state.cash < cost) {
    audio.denied();
    ui.toast('NOT ENOUGH CASH', 'bad');
    return;
  }
  state.cash -= cost;
  state.upgrades[id] = lvl + 1;
  if (id === 'oxygen') state.o2 = stats.maxO2();
  if (id === 'boost') fuel.value = stats.maxFuel();
  audio.upgrade();
  ui.toast(up.name.toUpperCase() + ' → LV ' + state.upgrades[id], 'good');
  scheduleSave(0.2);
  ui.updateModal(upgradesHtml());
}

function pauseForPanel() {
  state.paused = true;
  cg.gameplayStop();
  if (document.pointerLockElement) document.exitPointerLock();
  mouseDig = false;
}

function openTrade() {
  pauseForPanel();
  ui.openModal('TRADING COUNTER', tradeHtml());
}

function openUpgrades() {
  pauseForPanel();
  ui.openModal('UPGRADE BENCH', upgradesHtml());
}

function closePanel() {
  ui.closeModal();
  state.paused = false;
  if (state.started) {
    cg.gameplayStart();
    ui.setResumeHint(true);
  }
}

// ---------- survival ----------
function removeRandomItems(count) {
  let lost = 0;
  const keysArr = Object.keys(state.inv);
  while (lost < count && keysArr.length) {
    const i = Math.floor(Math.random() * keysArr.length);
    const key = keysArr[i];
    state.inv[key] -= 1;
    lost++;
    if (state.inv[key] <= 0) {
      delete state.inv[key];
      keysArr.splice(i, 1);
    }
  }
  return lost;
}

function forceReturn(reason) {
  state.suppressAdUntil = Date.now() + 20000;
  const total = invCount();
  const lost = total > 0 ? removeRandomItems(Math.ceil(total * 0.25)) : 0;
  player.teleport(8.5, 0, 13.5);
  player.facing = Math.PI;
  cam.yaw = 0.55;
  cam.pitch = 0.32;
  state.o2 = stats.maxO2();
  state.heat = 0;
  fuel.value = stats.maxFuel();
  digProgress = 0;
  audio.hiss();
  ui.flash('danger');
  setTimeout(() => ui.flash(''), 1200);
  ui.toast(
    (reason || 'RESCUED') + ' — returned to surface.' + (lost > 0 ? ' Lost ' + lost + ' materials.' : ''),
    'bad',
    4200
  );
  saveNow();
}

function rollDemand(announce = true) {
  const key = DEMAND_POOL[Math.floor(Math.random() * DEMAND_POOL.length)];
  const mult = 1.4 + Math.random() * 0.9;
  state.demand = { key, mult };
  state.demandUntil = elapsed + 150;
  if (announce) {
    const def = blockByKey(key);
    ui.toast('DEMAND: ' + (def ? def.name.toUpperCase() : key) + ' ×' + mult.toFixed(1), 'rare', 3200);
  }
}

function updateSurvival(dt) {
  const depth = player.currentDepth();

  if (depth > 0.6) {
    state.o2 -= (0.32 + depth * 0.062) * dt;
  } else {
    state.o2 = Math.min(stats.maxO2(), state.o2 + 26 * dt);
  }

  const heatStart = 6 + 4 * (state.upgrades.heat - 1);
  const heatTarget = clamp((depth - heatStart) * 3.4, 0, 100);
  if (depth > 0.6) {
    state.heat += clamp(heatTarget - state.heat, -3 * dt, 8 * dt);
  } else {
    state.heat = Math.max(0, state.heat - 20 * dt);
  }

  state.o2 = clamp(state.o2, 0, stats.maxO2());
  state.heat = clamp(state.heat, 0, 100);
  state.bestDepth = Math.max(state.bestDepth, Math.floor(depth));
  audio.setHeat(state.heat);

  if (state.o2 <= 0) forceReturn('OXYGEN EMPTY');
  else if (state.heat >= 100) forceReturn('HEAT OVERLOAD');

  if (lastDepth > 4 && depth < 0.6) maybeMidgame();
  lastDepth = depth;
}

async function maybeMidgame() {
  if (!cg.active || cg.adBusy) return;
  if (Date.now() < (state.suppressAdUntil || 0)) return;
  if (Date.now() - lastMidgame < 240000) return;
  lastMidgame = Date.now();
  const wasMuted = userMuted;
  state.paused = true;
  cg.gameplayStop();
  audio.setMuted(true);
  await cg.requestAd('midgame');
  audio.setMuted(wasMuted);
  state.paused = false;
  cg.gameplayStart();
}

// ---------- digging ----------
const highlight = new THREE.LineSegments(
  new THREE.EdgesGeometry(new THREE.BoxGeometry(1.006, 1.006, 1.006)),
  new THREE.LineBasicMaterial({ color: 0xffd35c, transparent: true, opacity: 0.95 })
);
highlight.visible = false;
scene.add(highlight);

function blockBelowFeet() {
  const bx = Math.floor(player.pos.x);
  const bz = Math.floor(player.pos.z);
  const by = Math.floor(player.pos.y - 0.09);
  if (terrain.inside(bx, by, bz) && terrain.isSolid(bx, by, bz)) {
    return { x: bx, y: by, z: bz, type: terrain.get(bx, by, bz) };
  }
  return null;
}

function findDigTarget() {
  if (cam.pitch > 0.92) {
    const below = blockBelowFeet();
    if (below) return below;
  }
  const origin = player.pos.clone();
  origin.y += 1.12;
  const cp = Math.cos(cam.pitch);
  viewDir.set(-Math.sin(cam.yaw) * cp, -Math.sin(cam.pitch), -Math.cos(cam.yaw) * cp);
  for (let d = 0.35; d < 3.3; d += 0.09) {
    const px = origin.x + viewDir.x * d;
    const py = origin.y + viewDir.y * d;
    const pz = origin.z + viewDir.z * d;
    const bx = Math.floor(px);
    const by = Math.floor(py);
    const bz = Math.floor(pz);
    if (by >= 0) continue;
    if (terrain.inside(bx, by, bz) && terrain.isSolid(bx, by, bz)) {
      return { x: bx, y: by, z: bz, type: terrain.get(bx, by, bz) };
    }
  }
  return blockBelowFeet();
}

function breakBlock(target) {
  const type = terrain.dig(target.x, target.y, target.z);
  if (!type) return;
  const def = BLOCKS[type];
  state.inv[def.key] = (state.inv[def.key] || 0) + 1;
  const depth = -target.y;
  state.bestDepth = Math.max(state.bestDepth, depth);

  particles.burst(target.x + 0.5, target.y + 0.5, target.z + 0.5, def.color, def.glow ? 16 : 12, 1);
  audio.dig(def);
  shake = Math.min(0.2, 0.05 + def.hard * 0.015);

  if (def.glow) {
    audio.rare();
    ui.toast('RARE FIND: ' + def.name.toUpperCase(), 'rare');
    cg.happytime();
  }
  digProgress = 0;
  digKey = '';
  scheduleSave(2);
}

function updateDigging(dt) {
  if (!state.started || state.paused) {
    highlight.visible = false;
    ui.showDig(false);
    return;
  }

  const target = findDigTarget();
  if (!target) {
    highlight.visible = false;
    ui.showDig(false);
    digProgress = 0;
    return;
  }

  const def = BLOCKS[target.type];
  const layer = LAYERS[clamp(def.layer, 0, LAYERS.length - 1)];
  const req = layer.reqPower;

  highlight.visible = true;
  highlight.position.set(target.x + 0.5, target.y + 0.5, target.z + 0.5);

  if (!input.digging) {
    ui.showDig(false);
    digProgress = 0;
    return;
  }

  if (state.upgrades.power < req) {
    ui.showDig(false);
    digProgress = 0;
    if (performance.now() - state.lastDeniedAt > 2500) {
      state.lastDeniedAt = performance.now();
      ui.toast(layer.name + ' NEEDS POWER LV ' + req, 'bad');
      audio.denied();
    }
    return;
  }

  if (invCount() >= stats.capacity()) {
    ui.showDig(false);
    digProgress = 0;
    if (performance.now() - state.lastFullAt > 3000) {
      state.lastFullAt = performance.now();
      ui.toast('BACKPACK FULL — GO TO THE WAREHOUSE', 'bad');
    }
    return;
  }

  const key = target.x + ',' + target.y + ',' + target.z;
  if (key !== digKey) {
    digKey = key;
    digProgress = 0;
  }

  const digTime = Math.max(0.16, (def.hard * 0.5) / stats.digMul());
  digProgress += dt / digTime;
  ui.showDig(true);
  ui.setDig(digProgress * 100);

  digSfxTimer -= dt;
  if (digSfxTimer <= 0) {
    digSfxTimer = 0.3;
    audio.dig(def);
  }

  if (digProgress >= 1) breakBlock(target);
}

// ---------- camera ----------
function updateCamera(dt) {
  const desired = state.started
    ? new THREE.Vector3(player.pos.x, player.pos.y + 1.3, player.pos.z)
    : new THREE.Vector3(12, 0.7, 9);
  focus.lerp(desired, Math.min(1, dt * 4));

  cam.targetDist = state.started ? cam.targetDist : 27;
  cam.dist += (cam.targetDist - cam.dist) * Math.min(1, dt * 3);

  if (!state.started) {
    cam.yaw += dt * 0.055;
    cam.pitch += (0.44 - cam.pitch) * Math.min(1, dt * 2);
  }

  const cp = Math.cos(cam.pitch);
  const sp = Math.sin(cam.pitch);
  const dir = new THREE.Vector3(Math.sin(cam.yaw) * cp, sp, Math.cos(cam.yaw) * cp);
  let dist = cam.dist;
  if (state.started) {
    for (let d = 0.3; d < dist; d += 0.16) {
      const px = focus.x + dir.x * d;
      const py = focus.y + dir.y * d;
      const pz = focus.z + dir.z * d;
      if (terrain.isSolid(Math.floor(px), Math.floor(py), Math.floor(pz))) {
        dist = Math.max(0.26, d - 0.3);
        break;
      }
    }
  }

  camera.position.set(focus.x + dir.x * dist, focus.y + dir.y * dist, focus.z + dir.z * dist);
  const depthNow = player.currentDepth();
  const lampTarget = state.started && depthNow > 0.4 ? 1.15 : 0;
  player.lamp.intensity += (lampTarget - player.lamp.intensity) * Math.min(1, dt * 4);
  if (shake > 0.001) {
    camera.position.x += (Math.random() - 0.5) * shake;
    camera.position.y += (Math.random() - 0.5) * shake;
    camera.position.z += (Math.random() - 0.5) * shake;
    shake *= Math.pow(0.002, dt);
  }
  camera.position.y = Math.max(camera.position.y, -34);
  camera.lookAt(focus);
  player.body.visible = !(state.started && dist < 1.55);
}

// ---------- HUD ----------
function updateHdr() {
  const depth = player.currentDepth();
  const idx = depth < 0.8 ? -1 : layerIndexAtDepth(depth);
  const layer = idx < 0 ? { name: 'SURFACE', tint: '#d7f0d9' } : LAYERS[Math.min(LAYERS.length - 1, idx)];
  ui.setHud({
    cash: state.cash,
    depth,
    best: state.bestDepth,
    o2Pct: (state.o2 / stats.maxO2()) * 100,
    heatPct: state.heat,
    bagPct: (invCount() / stats.capacity()) * 100,
    boostPct: (fuel.value / stats.maxFuel()) * 100,
    bagText: invCount() + ' / ' + stats.capacity(),
    layerName: layer.name,
    layerTint: layer.tint,
  });

  if (state.o2 / stats.maxO2() <= 0.22) ui.flash('danger');
  else if (state.heat >= 88) ui.flash('heat');
  else ui.flash('');
}

function updatePrompt() {
  if (!state.started || state.paused) {
    ui.setPrompt(null);
    return;
  }
  const zone = nearestZone();
  if (!zone) {
    ui.setPrompt(null);
    return;
  }
  let label = zone.label;
  if (zone.action === 'deposit') label = 'DEPOSIT ALL (' + invCount() + ')';
  const html = ui.isTouch ? 'TAP USE — ' + label : '<b>E</b> ' + label;
  ui.setPrompt(html, true);
}

// ---------- flow ----------
function startGame() {
  if (state.started) return;
  state.started = true;
  audio.init();
  audio.setHeat(state.heat);
  audio.setMuted(userMuted);
  if (cg.muteAudio) {
    userMuted = true;
    audio.setMuted(true);
    ui.setMuteLabel(true);
  } else {
    ui.setMuteLabel(userMuted);
  }
  state.o2 = Math.min(state.o2 || stats.maxO2(), stats.maxO2());
  fuel.value = Math.max(fuel.value, stats.maxFuel() * 0.5);
  cam.pitch = 0.3;
  cam.targetDist = ui.isTouch ? 8.4 : 6.9;
  if (ui.isTouch) cam.pitch = 0.42;
  ui.hideStart();
  cg.gameplayStart();
  lockPointer();
  if (!state.demand) rollDemand(true);
  scheduleSave(3);
}

function toggleMute() {
  audio.init();
  userMuted = audio.toggleMute();
  ui.setMuteLabel(userMuted);
}

function resetProgress() {
  if (!window.confirm('Reset all progress? Cash, upgrades and the dug plot will be erased.')) return;
  clearLocal();
  cg.removeItem(SAVE_KEY);
  window.location.reload();
}

ui.bind({
  onPlay: startGame,
  onReset: resetProgress,
  onMute: toggleMute,
  onClosePanel: closePanel,
  onInteract: interact,
  onSellAll: sellAll,
  onBonusAd: watchBonusAd,
  onBuy: buyUpgrade,
});

// ---------- boot ----------
applySave(localSave);
ui.setMuteLabel(false);
ui.setHudHidden(true);

(async () => {
  const ok = await cg.init();
  cloudReady = ok;
  if (!ok) return;
  if (cg.muteAudio) {
    userMuted = true;
    audio.setMuted(true);
    ui.setMuteLabel(true);
  }
  const raw = cg.getItem(SAVE_KEY);
  if (!raw) return;
  try {
    const cloud = JSON.parse(raw);
    const localAt = (localSave && Number(localSave.savedAt)) || 0;
    if (cloud && Number(cloud.savedAt) > localAt) {
      applySave(cloud);
      ui.toast('CLOUD SAVE LOADED', 'good');
    }
  } catch (err) {
    /* ignore corrupt cloud save */
  }
})();

document.addEventListener('visibilitychange', () => {
  if (document.hidden) saveNow();
});
window.addEventListener('beforeunload', saveNow);

let lastFrame = performance.now();

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0.0005, (now - lastFrame) / 1000));
  lastFrame = now;
  elapsed += dt;

  const active = state.started && !state.paused;

  input.moveX = active
    ? clamp(((keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + ui.moveX), -1, 1)
    : 0;
  input.moveY = active
    ? clamp(((keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) + ui.moveY), -1, 1)
    : 0;
  input.jump = active && (Boolean(keys.Space) || ui.jumpHold);
  input.digging = active && (mouseDig || ui.digHold);
  input.boosting = false;

  if (!state.paused) {
    player.update(dt, input, cam.yaw, stats.maxFuel(), fuel);
    if (state.started) updateSurvival(dt);

    if (state.started) {
      const planar = Math.hypot(player.vel.x, player.vel.z);
      stepTimer -= dt;
      if (player.grounded && planar > 1.6 && stepTimer <= 0) {
        audio.footstep();
        stepTimer = 0.34;
      }
    }
  }
  fuel.value = clamp(fuel.value, 0, stats.maxFuel());

  updateDigging(dt);
  updateCamera(dt);
  world.update(dt, elapsed);
  particles.update(dt);

  if (state.started) updateHdr();
  updatePrompt();

  if (state.demand && elapsed > state.demandUntil) rollDemand(true);

  if (state.started) {
    saveTimer -= dt;
    if (saveTimer <= 0) saveNow();
  }

  renderer.render(scene, camera);
  void cloudReady;
}

window.addEventListener('error', (e) => {
  console.error('[game] error', e.message);
});

if (import.meta.env.DEV) {
  window.__dd = { state, player, terrain, cam, input, fuel, ui, stats, world, saveNow, applySave };
}

requestAnimationFrame(frame);
