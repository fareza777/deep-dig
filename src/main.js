import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  BLOCKS,
  DEMAND_POOL,
  LAYERS,
  TOOLS,
  UPGRADES,
  blockByKey,
  layerIndexAtDepth,
  toolById,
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
import { Pickups } from './pickups.js';
import { RopeSystem } from './rope.js';
import { itemChip } from './icons.js';
import { clamp, damp } from './util.js';

// ---------- renderer / scene ----------
const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setClearColor(0x9fd8ff);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.08, 420);

const ui = new UI();
const world = buildWorld(scene);
const terrain = new Terrain();
scene.add(terrain.group);
const particles = new Particles(scene);
const audio = new AudioEngine();
const cg = new CrazyGames();
const player = new Player(scene, terrain);
player.colliders = world.colliders;
const pickups = new Pickups(document.getElementById('pickups'));
const ropes = new RopeSystem(scene, terrain);

// Soft bloom for ore, lanterns and the sun. Desktop only, with a plain fallback.
let composer = null;
let bloom = null;
const params = new URLSearchParams(window.location.search);
if (!ui.isTouch && !params.has('nofx')) {
  try {
    composer = new EffectComposer(renderer);
    composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    composer.setSize(window.innerWidth, window.innerHeight);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.14, 0.5, 0.95);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  } catch (err) {
    console.warn('[fx] bloom disabled', err);
    composer = null;
  }
}

// ---------- state ----------
const BASE_UPGRADES = { power: 1, bag: 1, oxygen: 1, heat: 1, boost: 1, storage: 1 };
const BASE_TOOLS = { owned: ['shovel'], equipped: 'shovel' };
const currentTool = () => toolById(state.tools.equipped) || TOOLS[0];

const state = {
  started: false,
  paused: false,
  cash: 0,
  inv: {},
  storage: {},
  upgrades: { ...BASE_UPGRADES },
  tools: { ...BASE_TOOLS, owned: [...BASE_TOOLS.owned] },
  bestDepth: 0,
  o2: 100,
  heat: 0,
  demand: null,
  demandUntil: 0,
  contract: null,
  tradeBonus: false,
  lastDeniedAt: 0,
  lastFullAt: 0,
  suppressAdUntil: 0,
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

const cam = { yaw: -2.2, pitch: 0.44, dist: 27, targetDist: 27, house: 0 };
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
let cashShown = 0;
let lastLayerIdx = -1;
let ropeFxTimer = 0;
let stepFlip = 0;
let digCharge = 0;
let gasFlash = 0;
let motesTimer = 0;
let lastRopeHint = 0;
let wasJet = false;
let lastJetHint = 0;
let ropeHintShown = false;

// Per-run stats for the summary card.
const run = { startCash: 0, best: 0, dug: 0, counts: {} };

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
  const owned = Array.isArray(data.tools) ? data.tools.filter((id) => toolById(id)) : [];
  state.tools = { ...BASE_TOOLS, owned: Array.from(new Set(['shovel', ...owned])) };
  const eq = typeof data.tool === 'string' && toolById(data.tool) ? data.tool : 'shovel';
  if (state.tools.owned.includes(eq)) state.tools.equipped = eq;
  state.bestDepth = Math.max(0, Number(data.bestDepth) || 0);
  state.o2 = stats.maxO2();
  fuel.value = stats.maxFuel();
  cashShown = state.cash;
  if (Array.isArray(data.removed) && data.removed.length) terrain.applyRemoved(data.removed);
  syncWorld();
  syncTool();
  ui.setBag(invCount(), stats.capacity());
}

function syncTool() {
  const tool = currentTool();
  state.tools.equipped = tool.id;
  player.setToolTier(tool.tier);
  ui.setTool(tool.name);
}

function serialize() {
  return {
    v: 1,
    cash: state.cash,
    inv: state.inv,
    storage: state.storage,
    upgrades: state.upgrades,
    tools: state.tools.owned,
    tool: state.tools.equipped,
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

// ---------- world sync ----------
function syncWorld() {
  world.setStorage(state.storage, stats.storageCap());
  ropes.limit = 3;
  const def = state.demand && blockByKey(state.demand.key);
  world.setDemand(def ? def.name.toUpperCase() : '—', state.demand ? state.demand.mult : 0);
}

// ---------- input ----------
const keys = Object.create(null);
const input = { moveX: 0, moveY: 0, jump: false, digging: false, boosting: false, ropeDown: false };
let mouseDig = false;
let lookId = null;
let lookLast = { x: 0, y: 0 };

document.addEventListener('keydown', (e) => {
  if (e.code === 'Space') e.preventDefault();
  keys[e.code] = true;
  if (e.repeat) return;
  if (e.code === 'KeyM') toggleMute();
  if (e.code === 'KeyE') interact();
  if (e.code === 'KeyI' || e.code === 'KeyB') {
    if (ui.panelOpen) closePanel();
    else openBag();
  }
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
  if (composer) {
    composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    composer.setSize(window.innerWidth, window.innerHeight);
  }
  if (bloom) bloom.resolution.set(window.innerWidth, window.innerHeight);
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
    audio.coinTick();
    const p = world.zones.storage.pos;
    particles.dust(p.x - 0.6, 0.4, p.z, 0xcbb894, 10, 1.1, 1.2);
    particles.sparks(p.x - 0.6, 0.9, p.z, 0xffc94a, 8, 0.8);
    ui.toast('STORED ' + moved + ' MATERIALS', 'good');
    ui.setBag(invCount(), stats.capacity());
    syncWorld();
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
      const total = Math.round(unit * count * (state.tradeBonus ? 1.5 : 1));
      return `<div class="tradeRow${isDemand ? ' demand' : ''}">
        <span class="nm">${itemChip(key, 'sm')}${def.name}${
        isDemand ? ` <em class="demandTag">DEMAND ×${demand.mult.toFixed(1)}</em>` : ''
      }</span>
        <span class="qty">×${count}</span>
        <span class="val">$${fmt(total)}</span>
        <button class="rowSell" data-sell="${key}">SELL</button>
      </div>`;
    })
    .join('');

  const demandName = demand && blockByKey(demand.key) ? blockByKey(demand.key).name : '—';
  return `
    <p class="panelNote">Storage ${storedCount()} / ${stats.storageCap()} · Demand rotates. Today's spike: <b>${demandName}${
    demand ? ' ×' + demand.mult.toFixed(1) : ''
  }</b>.</p>
    ${contractHtml()}
    ${rows.length ? `<div class="tradeRows">${rowsHtml}</div>` : '<div class="emptyNote">Storage is empty. Put ore in the bins first.</div>'}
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
  const p = world.zones.trade.pos;
  particles.sparks(p.x, 1.4, p.z - 0.4, 0xffd35c, 22, 1.1);
  particles.sparks(p.x, 1.2, p.z - 0.4, 0x7ee0c9, 10, 0.7);
  ui.toast('SOLD FOR $' + fmt(total), 'good');
  cg.happytime();
  syncWorld();
  scheduleSave(0.2);
  ui.updateModal(tradeHtml());
}

function sellRow(key) {
  const count = state.storage[key] || 0;
  const def = blockByKey(key);
  if (!count || !def) return;
  const unit = Math.round(def.value * (state.demand && state.demand.key === key ? state.demand.mult : 1));
  const total = Math.round(unit * count * (state.tradeBonus ? 1.5 : 1));
  state.cash += total;
  delete state.storage[key];
  audio.coin();
  const p = world.zones.trade.pos;
  particles.sparks(p.x, 1.3, p.z - 0.4, 0xffd35c, 14, 1);
  ui.toast('SOLD ' + count + ' ' + def.name.toUpperCase() + ' — $' + fmt(total), 'good');
  cg.happytime();
  syncWorld();
  scheduleSave(0.2);
  ui.updateModal(tradeHtml());
}

function contractHtml() {
  const c = state.contract;
  if (!c) {
    return `<div class="contract"><div class="cHead"><span>CONTRACT</span><span>NONE</span></div>
      <div class="cBody">A new contract appears with the next demand spike.</div></div>`;
  }
  const def = blockByKey(c.key);
  const have = state.storage[c.key] || 0;
  const pct = Math.min(100, (have / c.need) * 100);
  const left = Math.max(0, Math.ceil(c.until - elapsed));
  const time = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
  const expired = left <= 0;
  const ready = have >= c.need;
  return `<div class="contract${expired ? ' expired' : ''}">
    <div class="cHead"><span>CONTRACT</span><span>${
      c.accepted ? (expired ? 'EXPIRED' : 'ACTIVE · ' + time) : 'OFFER'
    }</span></div>
    <div class="cBody">${itemChip(c.key, 'sm')}<span class="cText">DELIVER ${c.need} ${
    def ? def.name.toUpperCase() : c.key
  }</span><em>+$${fmt(c.reward)}</em></div>
    <div class="cBar"><i style="width:${pct}%"></i></div>
    <div class="cBtns">${
      c.accepted
        ? `<button id="fulfillContract" ${ready && !expired ? '' : 'disabled'}>${ready ? 'FULFILL' : 'NEED MORE'}</button>`
        : `<button id="acceptContract" ${expired ? 'disabled' : ''}>ACCEPT</button>`
    }<span class="cNote">${have} / ${c.need} in storage</span></div>
  </div>`;
}

function rollContract() {
  const key =
    state.demand && blockByKey(state.demand.key)
      ? state.demand.key
      : DEMAND_POOL[Math.floor(Math.random() * DEMAND_POOL.length)];
  const def = blockByKey(key);
  if (!def) return;
  const need = 12 + Math.floor(Math.random() * 22);
  const reward = Math.round(def.value * need * 1.75);
  state.contract = { key, need, reward, accepted: false, until: elapsed + 240, readyToasted: false };
}

function acceptContract() {
  const c = state.contract;
  if (!c || c.accepted) return;
  c.accepted = true;
  c.until = elapsed + 180;
  audio.ui();
  const def = blockByKey(c.key);
  ui.toast('CONTRACT ACCEPTED — ' + c.need + ' ' + (def ? def.name.toUpperCase() : c.key) + ' IN 3:00', 'good', 3200);
  ui.updateModal(tradeHtml());
}

function fulfillContract() {
  const c = state.contract;
  if (!c || !c.accepted) return;
  if ((state.storage[c.key] || 0) < c.need) {
    audio.denied();
    return;
  }
  state.storage[c.key] -= c.need;
  if (state.storage[c.key] <= 0) delete state.storage[c.key];
  state.cash += c.reward;
  audio.coin();
  audio.upgrade();
  const p = world.zones.trade.pos;
  particles.sparks(p.x, 1.4, p.z - 0.4, 0xffd35c, 24, 1.2);
  ui.toast('CONTRACT PAID +$' + fmt(c.reward), 'good', 3200);
  state.contract = null;
  rollContract();
  syncWorld();
  scheduleSave(0.3);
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

function toolsHtml() {
  const rows = TOOLS.map((tool) => {
    const owned = state.tools.owned.includes(tool.id);
    const equipped = state.tools.equipped === tool.id;
    const afford = state.cash >= tool.cost;
    const label = equipped ? 'EQUIPPED' : owned ? 'EQUIP' : '$' + fmt(tool.cost);
    const attr = owned ? 'data-equip' : 'data-buytool';
    return `<div class="toolRow${equipped ? ' on' : ''}${owned ? ' owned' : ''}">
      <div class="upIcon">${tool.icon}</div>
      <div class="upInfo"><b>${tool.name}</b><span>${tool.desc}</span></div>
      <button class="buy${equipped ? ' maxed' : ''}" ${attr}="${tool.id}" ${
      equipped || (!owned && !afford) ? 'disabled' : ''
    }>${label}</button>
    </div>`;
  }).join('');
  return `<div class="secTitle">TOOLS — SWAP AT THE BENCH</div>${rows}`;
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
      <button class="buy${maxed ? ' maxed' : ''}" data-buy="${up.id}" ${maxed || !afford ? 'disabled' : ''}>${
      maxed ? 'MAX' : '$' + fmt(cost)
    }</button>
    </div>`;
  }).join('');
  return `
    <div class="cashline">CASH <b>$${fmt(state.cash)}</b> · BACKPACK ${invCount()}/${stats.capacity()} · STORAGE ${storedCount()}/${stats.storageCap()}</div>
    ${toolsHtml()}
    <div class="secTitle">RIG UPGRADES</div>
    ${rows}
    <p class="panelNote">Two jobs, two tools. The <b>jet</b> only lifts you up and burns fuel; land to refill. The <b>rope</b> is the way down and up a shaft — it is free, with 3 anchors at a time. Power unlocks layers (Limestone Lv2, Basalt Lv3, Thermal Lv4). The equipped tool sets dig speed and blast size.</p>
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
  syncWorld();
  scheduleSave(0.2);
  ui.updateModal(upgradesHtml());
}

function buyTool(id) {
  const tool = toolById(id);
  if (!tool || state.tools.owned.includes(id)) return;
  if (tool.cost > state.cash) {
    audio.denied();
    ui.toast('NOT ENOUGH CASH', 'bad');
    return;
  }
  state.cash -= tool.cost;
  state.tools.owned.push(id);
  state.tools.equipped = id;
  syncTool();
  audio.upgrade();
  audio.tool();
  ui.toast('BOUGHT ' + tool.name.toUpperCase() + ' — EQUIPPED', 'good');
  scheduleSave(0.2);
  ui.updateModal(upgradesHtml());
}

function equipTool(id) {
  if (!state.tools.owned.includes(id) || state.tools.equipped === id) return;
  state.tools.equipped = id;
  syncTool();
  audio.tool();
  ui.toast('EQUIPPED ' + currentTool().name.toUpperCase(), 'good');
  scheduleSave(0.2);
  ui.updateModal(upgradesHtml());
}

function backpackHtml() {
  const cap = stats.capacity();
  const count = invCount();
  const keys = Object.keys(state.inv)
    .filter((key) => state.inv[key] > 0 && blockByKey(key))
    .sort((a, b) => (blockByKey(b).value || 0) - (blockByKey(a).value || 0));
  let value = 0;
  for (const key of keys) {
    const def = blockByKey(key);
    const mul = state.demand && state.demand.key === key ? state.demand.mult : 1;
    value += def.value * state.inv[key] * mul;
  }
  const cells = keys
    .map((key) => {
      const def = blockByKey(key);
      return `<div class="bagCell">${itemChip(key)}<b>${def.name}</b><em>×${state.inv[key]}</em></div>`;
    })
    .join('');
  const empties = Math.min(12, Math.max(0, cap - count));
  return `
    <div class="cashline">BACKPACK ${count} / ${cap} · EST. VALUE $${fmt(value)}</div>
    ${
      keys.length
        ? `<div class="bagGrid">${cells}${'<div class="bagEmpty"></div>'.repeat(empties)}</div>`
        : '<div class="emptyNote">Backpack is empty. Dig some blocks.</div>'
    }
    <p class="panelNote">Drop the load at the warehouse bins. Rare ore pays more and has a demand bonus at the counter. Rope: hold SHIFT to slide down, SPACE to climb back up.</p>
  `;
}

function pauseForPanel() {
  state.paused = true;
  cg.gameplayStop();
  if (document.pointerLockElement) document.exitPointerLock();
  mouseDig = false;
}

function openTrade() {
  pauseForPanel();
  audio.ui();
  ui.openModal('TRADING COUNTER', tradeHtml());
}

function openUpgrades() {
  pauseForPanel();
  audio.ui();
  ui.openModal('UPGRADE BENCH', upgradesHtml());
}

function openBag() {
  if (!state.started || state.paused) return;
  pauseForPanel();
  audio.ui();
  ui.openModal('BACKPACK', backpackHtml());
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
  player.rope = null;
  ropes.current = null;
  player.teleport(8.5, 0, 13.5);
  player.facing = Math.PI;
  cam.yaw = 0.55;
  cam.pitch = 0.32;
  state.o2 = stats.maxO2();
  state.heat = 0;
  fuel.value = stats.maxFuel();
  digProgress = 0;
  particles.dust(8.5, 0.1, 13.5, 0xc2b090, 14, 1.3, 1.3);
  audio.hiss();
  audio.danger();
  ui.flash('danger');
  setTimeout(() => ui.flash(''), 1200);
  ui.toast(
    (reason || 'RESCUED') + ' — returned to surface.' + (lost > 0 ? ' Lost ' + lost + ' materials.' : ''),
    'bad',
    4200
  );
  ui.setBag(invCount(), stats.capacity());
  lastLayerIdx = -1;
  showRunSummary();
  resetRun();
  saveNow();
}

function rollDemand(announce = true) {
  const key = DEMAND_POOL[Math.floor(Math.random() * DEMAND_POOL.length)];
  const mult = 1.4 + Math.random() * 0.9;
  state.demand = { key, mult };
  state.demandUntil = elapsed + 150;
  const def = blockByKey(key);
  syncWorld();
  if (announce) {
    ui.toast('DEMAND: ' + (def ? def.name.toUpperCase() : key) + ' ×' + mult.toFixed(1), 'rare', 3200);
  }
  // Keep a running contract; only offer a new one when none is active.
  if (!state.contract || !state.contract.accepted) rollContract();
}

function resetRun() {
  run.startCash = state.cash;
  run.best = 0;
  run.dug = 0;
  run.counts = {};
}

function showRunSummary() {
  if (run.dug < 6) return;
  let topName = '—';
  let topCount = 0;
  let bestVal = -1;
  for (const key in run.counts) {
    const def = blockByKey(key);
    if (!def) continue;
    if (def.value > bestVal) {
      bestVal = def.value;
      topName = def.name;
      topCount = run.counts[key];
    }
  }
  ui.showRun({
    depth: Math.floor(run.best),
    topName,
    topCount,
    cash: Math.max(0, state.cash - run.startCash),
    dug: run.dug,
  });
}

function checkLayer(depth) {
  const idx = depth < 0.8 ? -1 : layerIndexAtDepth(depth);
  if (idx === lastLayerIdx) return;
  lastLayerIdx = idx;
  if (!state.started || idx < 0) return;
  const layer = LAYERS[Math.min(LAYERS.length - 1, idx)];
  const sub = layer.reqPower > 1 ? 'NEEDS POWER LV ' + layer.reqPower : 'SOFT GROUND — DIG AWAY';
  ui.layerBanner(layer.name, sub);
  audio.layer();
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

  checkLayer(depth);

  // Heat embers drifting up from the deep rock.
  if (depth > heatStart + 2 && Math.random() < dt * 9) {
    particles.ember(
      player.pos.x + (Math.random() - 0.5) * 3,
      player.pos.y + Math.random() * 1.6,
      player.pos.z + (Math.random() - 0.5) * 3,
      state.heat > 70 ? 0xff9a3c : 0xff6a2a
    );
  }

  if (state.o2 <= 0) forceReturn('OXYGEN EMPTY');
  else if (state.heat >= 100) forceReturn('HEAT OVERLOAD');

  if (lastDepth > 4 && depth < 0.6) maybeMidgame();
  lastDepth = depth;
}

async function maybeMidgame() {
  if (!cg.active || cg.adBusy) return;
  if (Date.now() < state.suppressAdUntil) return;
  if (Date.now() - lastMidgame < 240000) return;
  lastMidgame = Date.now();
  showRunSummary();
  resetRun();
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

function openCache(cx, cy, cz) {
  const reward = 140 + Math.round(run.best * 12);
  state.cash += reward;
  particles.sparks(cx, cy, cz, 0xffd35c, 26, 1.3);
  particles.dust(cx, cy - 0.2, cz, 0xb98b4a, 12, 1.1, 1.2);
  audio.coin();
  audio.upgrade();
  shake = Math.max(shake, 0.12);
  pickups.spawn(
    new THREE.Vector3(cx, cy, cz),
    { key: 'cache', name: 'Supply Cache', glow: true },
    1,
    camera,
    reward
  );
  ui.toast('SUPPLY CACHE +$' + fmt(reward), 'rare', 3200);
  scheduleSave(1);
}

function releaseGas(cx, cy, cz, target) {
  const damage = 12 + Math.round(-target.y * 0.3);
  state.o2 = Math.max(0, state.o2 - damage);
  gasFlash = 0.85;
  audio.hiss();
  audio.denied();
  particles.dust(cx, cy, cz, 0x6fd08a, 18, 1.4, 1.3);
  particles.sparks(cx, cy, cz, 0x9fe8b4, 10, 1);
  shake = Math.max(shake, 0.24);
  ui.toast('GAS POCKET — OXYGEN -' + damage, 'bad', 3000);
  if (invCount() < stats.capacity()) {
    state.inv.sulfur = (state.inv.sulfur || 0) + 1;
    ui.setBag(invCount(), stats.capacity());
  }
  scheduleSave(1);
}

// A charged swing breaks up to four neighbours around the target block.
function blastAround(t) {
  const dirs = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 0, 1],
    [0, 0, -1],
    [0, 1, 0],
    [0, -1, 0],
  ];
  const maxBlast = currentTool().blast;
  if (maxBlast <= 0) return;
  let broken = 0;
  for (const [dx, dy, dz] of dirs) {
    if (broken >= maxBlast || invCount() >= stats.capacity()) break;
    const x = t.x + dx;
    const y = t.y + dy;
    const z = t.z + dz;
    if (!terrain.inside(x, y, z) || !terrain.isSolid(x, y, z)) continue;
    const type = terrain.get(x, y, z);
    const def = BLOCKS[type];
    if (!def || def.cache || def.gas) continue;
    const layer = LAYERS[clamp(def.layer, 0, LAYERS.length - 1)];
    if (state.upgrades.power < layer.reqPower) continue;
    breakBlock({ x, y, z, type }, true);
    broken++;
  }
  if (broken > 0) {
    run.blasts = (run.blasts || 0) + 1;
    audio.crack();
    shake = Math.max(shake, 0.1 + broken * 0.02);
  }
}

function breakBlock(target, bonus = false) {
  const type = terrain.dig(target.x, target.y, target.z);
  if (!type) return;
  const def = BLOCKS[type];
  const cx = target.x + 0.5;
  const cy = target.y + 0.5;
  const cz = target.z + 0.5;

  if (def.cache) {
    openCache(cx, cy, cz);
    return;
  }
  if (def.gas) {
    releaseGas(cx, cy, cz, target);
    return;
  }

  state.inv[def.key] = (state.inv[def.key] || 0) + 1;
  const depth = -target.y;
  state.bestDepth = Math.max(state.bestDepth, depth);
  run.dug += 1;
  run.best = Math.max(run.best, depth);
  run.counts[def.key] = (run.counts[def.key] || 0) + 1;

  particles.burst(cx, cy, cz, def.color, bonus ? 7 : def.glow ? 16 : 12, 1);
  if (!bonus && Math.random() < 0.4) world.addPebbles(cx, target.y + 0.02, cz);
  if (def.glow && !bonus) {
    particles.sparks(cx, cy, cz, def.color, 18, 1);
    audio.rare();
    shake = Math.max(shake, 0.14);
    ui.toast('RARE FIND: ' + def.name.toUpperCase(), 'rare');
    cg.happytime();
  } else if (!bonus) {
    particles.dust(cx, cy - 0.3, cz, def.color, 4, 0.7, 0.8);
    shake = Math.min(0.2, 0.05 + def.hard * 0.015);
  }
  if (!bonus) {
    audio.dig(def);
    audio.pickup(def);
  }

  // Floating pickup chip anchored to the block position.
  pickups.spawn(new THREE.Vector3(cx, cy, cz), def, 1, camera, bonus ? 0 : def.value);

  const px = Math.floor(player.pos.x);
  const pz = Math.floor(player.pos.z);
  const inColumn = target.x === px && target.z === pz;

  // First block of a shaft gets the surface rope straight away.
  if (!bonus && inColumn && target.y === -1) ropes.spawn(px, pz);

  // Timber supports every five blocks down the shaft the miner is in.
  if (!bonus && inColumn && target.y <= -4 && target.y % 5 === 0) {
    const sx = terrain.isSolid(target.x - 1, target.y, target.z);
    const ez = terrain.isSolid(target.x, target.y, target.z - 1);
    const wx = terrain.isSolid(target.x + 1, target.y, target.z);
    const nz = terrain.isSolid(target.x, target.y, target.z + 1);
    const walls = [sx, wx, ez, nz].filter(Boolean).length;
    if (walls >= 3) world.addFrame(target.x, target.y, target.z, sx || wx ? 'x' : 'z');
  }

  ui.setBag(invCount(), stats.capacity());
  if (!bonus) {
    digProgress = 0;
    digKey = '';
  }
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
    digCharge = 0;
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
    digCharge = 0;
    return;
  }

  if (state.upgrades.power < req) {
    ui.showDig(false);
    digProgress = 0;
    digCharge = 0;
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
    digCharge = 0;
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

  const tool = currentTool();
  const digTime = Math.max(0.12, (def.hard * 0.5) / (stats.digMul() * tool.speed));
  digProgress += dt / digTime;
  digCharge = Math.min(1.4, digCharge + dt);
  const charged = digCharge > 0.85 && tool.blast > 0;
  ui.showDig(true);
  ui.setDig(digProgress * 100, charged);

  // One debris burst plus a swipe flash at every strike frame.
  if (player.struck) {
    const hx = target.x + 0.5;
    const hy = target.y + 0.5;
    const hz = target.z + 0.5;
    particles.burst(hx, hy + 0.1, hz, def.color, def.glow ? 7 : 5, 0.75);
    if (def.glow) particles.sparks(hx, hy, hz, def.color, 5, 0.7);
    audio.strike(def);
    shake = Math.max(shake, 0.028);
    ui.digHit();
  }

  digSfxTimer -= dt;
  if (digSfxTimer <= 0) {
    digSfxTimer = 0.3;
    audio.dig(def);
    const sx = target.x + 0.5;
    const sy = target.y + 1.0;
    const sz = target.z + 0.5;
    particles.dust(sx, sy, sz, def.color, 2, 0.45, 0.6);
  }

  if (digProgress >= 1) {
    breakBlock(target);
    if (charged) {
      blastAround(target);
      digCharge = 0;
    }
  }
}

// ---------- camera ----------
function updateCamera(dt) {
  const inHouse =
    player.pos.x > world.interior.minX &&
    player.pos.x < world.interior.maxX &&
    player.pos.z > world.interior.minZ &&
    player.pos.z < world.interior.maxZ;
  cam.house = damp(cam.house, inHouse ? 1 : 0, 3.2, dt);
  world.setCutaway(cam.house > 0.35);

  const desired = state.started
    ? new THREE.Vector3(player.pos.x, player.pos.y + 1.3 + cam.house * 0.9, player.pos.z)
    : new THREE.Vector3(12, 0.7, 9);
  focus.lerp(desired, Math.min(1, dt * 4));

  cam.targetDist = state.started ? cam.targetDist : 27;
  const wantDist = cam.targetDist + cam.house * 3.4;
  cam.dist += (wantDist - cam.dist) * Math.min(1, dt * 3);

  if (!state.started) {
    cam.yaw += dt * 0.055;
    cam.pitch += (0.44 - cam.pitch) * Math.min(1, dt * 2);
  }

  const pitch = clamp(cam.pitch + cam.house * 0.1, 0.05, 1.24);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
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
  world.setMood(depthNow);
  const lampTarget = state.started && depthNow > 0.4 ? 1.15 : 0;
  player.lamp.intensity += (lampTarget - player.lamp.intensity) * Math.min(1, dt * 4);

  const wantFov = 62 + (player.jetActive ? 6 : 0);
  if (Math.abs(camera.fov - wantFov) > 0.02) {
    camera.fov = damp(camera.fov, wantFov, 5, dt);
    camera.updateProjectionMatrix();
  }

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
function updateHdr(dt) {
  const depth = player.currentDepth();
  const idx = depth < 0.8 ? -1 : layerIndexAtDepth(depth);
  const layer = idx < 0 ? { name: 'SURFACE', tint: '#d7f0d9' } : LAYERS[Math.min(LAYERS.length - 1, idx)];
  cashShown = Math.abs(state.cash - cashShown) < 1 ? state.cash : damp(cashShown, state.cash, 7, dt);
  ui.setHud({
    cash: Math.round(cashShown),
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
  ui.setBag(invCount(), stats.capacity());

  const heat = state.heat;
  ui.setGrade(depth > 0.9 ? (heat > 55 ? 'hot' : 'cave') : heat > 55 ? 'hot' : '');
  if (bloom) bloom.strength = damp(bloom.strength, depth > 0.8 ? 0.58 : 0.12, 3, dt);

  if (gasFlash > 0) {
    gasFlash -= dt;
    ui.flash('gas');
  } else if (state.o2 / stats.maxO2() <= 0.22) ui.flash('danger');
  else if (state.heat >= 88) ui.flash('heat');
  else ui.flash('');
}

function updatePrompt() {
  if (!state.started || state.paused) {
    ui.setPrompt(null);
    return;
  }
  ui.setRope(Boolean(ropes.current));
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

// ---------- rope effects ----------
function updateRopeFx(dt) {
  const onRope = Boolean(ropes.current);
  ui.setRope(onRope);
  if (onRope && !ropeHintShown) {
    ropeHintShown = true;
    ui.toast('ON THE ROPE — SHIFT DOWN · SPACE UP · NO FUEL NEEDED', 'good', 3600);
  }
  if (!onRope) {
    ropeFxTimer = 0;
    return;
  }
  const moving = input.ropeDown || input.jump;
  if (!moving) return;
  ropeFxTimer -= dt;
  if (ropeFxTimer <= 0) {
    ropeFxTimer = input.ropeDown ? 0.22 : 0.3;
    if (input.ropeDown) {
      audio.ropeSlide();
      particles.dust(player.pos.x, player.pos.y + 0.1, player.pos.z, 0x9a8a70, 2, 0.5, 0.7);
    } else {
      audio.climb();
      particles.dust(player.pos.x, player.pos.y + 0.1, player.pos.z, 0x9a8a70, 1, 0.4, 0.6);
    }
  }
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
  syncWorld();
  syncTool();
  resetRun();
  audio.upgrade();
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
  onBag: openBag,
  onSellRow: sellRow,
  onAcceptContract: acceptContract,
  onFulfillContract: fulfillContract,
  onBuyTool: buyTool,
  onEquipTool: equipTool,
  onBench: () => {
    if (state.started && !state.paused) openUpgrades();
  },
});

// ---------- actor hooks ----------
player.onLand = (strength, pos) => {
  audio.land(strength);
  particles.dust(pos.x, pos.y + 0.05, pos.z, 0xc3b393, 8 + Math.round(strength * 6), 1.1, 1.1);
  shake = Math.max(shake, strength * 0.14);
};
player.onJet = (pos) => {
  particles.jet(pos.x, pos.y, pos.z);
};

// ---------- boot ----------
applySave(localSave);
ui.setMuteLabel(false);
ui.setHudHidden(true);
world.setStorage(state.storage, stats.storageCap());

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
    ? clamp((keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + ui.moveX, -1, 1)
    : 0;
  input.moveY = active
    ? clamp((keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) + ui.moveY, -1, 1)
    : 0;
  input.jump = active && (Boolean(keys.Space) || ui.jumpHold);
  input.digging = active && (mouseDig || ui.digHold);
  input.boosting = false;
  input.ropeDown = active && (Boolean(keys.ShiftLeft) || Boolean(keys.ShiftRight) || ui.ropeHold);

  if (!state.paused) {
    if (state.started) ropes.update(dt, player);
    player.rope = ropes.current;
    player.update(dt, input, cam.yaw, stats.maxFuel(), fuel);

    if (wasJet && !player.jetActive && !player.grounded && fuel.value <= 0.06) {
      if (performance.now() - lastJetHint > 9000) {
        lastJetHint = performance.now();
        ui.toast('JET EMPTY — LAND TO REFILL · THE ROPE IS FREE', 'bad', 3000);
      }
    }
    wasJet = player.jetActive;

    if (state.started) {
      updateSurvival(dt);
      updateRopeFx(dt);
      if (ropes.limitHit && performance.now() - lastRopeHint > 5000) {
        lastRopeHint = performance.now();
        ui.toast('ANCHOR LIMIT 3 — DIG DEEPER IN A SHAFT YOU ALREADY HAVE', 'bad', 2800);
      }

      const planar = Math.hypot(player.vel.x, player.vel.z);
      stepTimer -= dt;
      if (player.grounded && planar > 1.4 && stepTimer <= 0) {
        audio.footstep();
        stepTimer = 0.34;
        stepFlip = (stepFlip + 1) % 2;
        if (stepFlip === 0) particles.dust(player.pos.x, player.pos.y + 0.03, player.pos.z, 0xb9a98e, 2, 0.5, 0.7);
      }
    }
  }
  fuel.value = clamp(fuel.value, 0, stats.maxFuel());

  updateDigging(dt);
  updateCamera(dt);
  world.update(dt, elapsed);
  particles.update(dt);

  if (state.started) updateHdr(dt);
  updatePrompt();

  if (state.started) {
    const c = state.contract;
    if (c && c.accepted) {
      if (elapsed > c.until) {
        state.contract = null;
        rollContract();
        ui.toast('CONTRACT EXPIRED — NEW OFFER AT THE COUNTER', 'bad', 3000);
      } else if (!c.readyToasted && (state.storage[c.key] || 0) >= c.need) {
        c.readyToasted = true;
        ui.toast('CONTRACT READY — FULFILL AT THE COUNTER', 'rare', 3200);
        audio.rare();
      }
    }

    // Slow dust motes drift through the tunnels.
    const depthNow = player.currentDepth();
    if (!state.paused && depthNow > 1.5) {
      motesTimer -= dt;
      if (motesTimer <= 0) {
        motesTimer = 0.45;
        particles.dust(
          player.pos.x + (Math.random() - 0.5) * 5,
          player.pos.y + 0.4 + Math.random() * 2.2,
          player.pos.z + (Math.random() - 0.5) * 5,
          depthNow > 25 ? 0xff8a4a : 0x8a7a62,
          1,
          0.5,
          0.8
        );
      }
    }
  }

  if (state.demand && elapsed > state.demandUntil) rollDemand(true);

  if (state.started) {
    saveTimer -= dt;
    if (saveTimer <= 0) saveNow();
  }

  if (composer) composer.render();
  else renderer.render(scene, camera);
  void cloudReady;
}

window.addEventListener('error', (e) => {
  console.error('[game] error', e.message);
});

if (import.meta.env.DEV) {
  window.__dd = {
    state,
    player,
    terrain,
    cam,
    input,
    fuel,
    ui,
    stats,
    world,
    ropes,
    pickups,
    camera,
    scene,
    renderer,
    particles,
    audio,
    particles,
    audio,
    fx: { composer, bloom },
    saveNow,
    applySave,
    breakBlock,
    blastAround,
    run,
    get digCharge() {
      return digCharge;
    },
    get digProgress() {
      return digProgress;
    },
    releaseGas,
    openCache,
    rollContract,
    tools: state.tools,
    currentTool,
    buyTool,
    equipTool,
  };
}

requestAnimationFrame(frame);
