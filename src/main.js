import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  ACHIEVEMENTS,
  BLOCKS,
  CANISTER_COST,
  CANISTER_MAX,
  CHARGE_COST,
  CHARGE_MAX,
  CONTRACT_CHAIN,
  DEMAND_POOL,
  FLARE_COST,
  FLARE_MAX,
  LAYERS,
  MILESTONES,
  SECTORS,
  TOOLS,
  UPGRADES,
  WINCH_COST,
  blockByKey,
  layerIndexAtDepth,
  sectorById,
  toolById,
  upgradeById,
  upgradeCost,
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
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.setClearColor(0x6ecbff);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.08, 450);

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

// Soft bloom with hardware 4x MSAA render target so 3D edges stay razor-smooth!
let composer = null;
let bloom = null;
const params = new URLSearchParams(window.location.search);
if (!ui.isTouch && !params.has('nofx')) {
  try {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rt = new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight, {
      type: THREE.HalfFloatType,
      samples: 4,
    });
    composer = new EffectComposer(renderer, rt);
    composer.setPixelRatio(dpr);
    composer.setSize(window.innerWidth, window.innerHeight);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.1, 0.35, 1.12);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  } catch (err) {
    console.warn('[fx] bloom disabled', err);
    composer = null;
  }
}

// Crisp daylight shadows on desktop.
if (!ui.isTouch && !params.has('nofx')) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const sun = world.lights.sun;
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -36;
  sun.shadow.camera.right = 36;
  sun.shadow.camera.top = 36;
  sun.shadow.camera.bottom = -36;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 130;
  sun.shadow.bias = -0.0012;
  sun.shadow.normalBias = 0.03;
  world.group.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = !(o.material && o.material.transparent);
    o.receiveShadow = true;
  });
  terrain.group.traverse((o) => {
    if (o.isMesh) o.receiveShadow = true;
  });
}

// ---------- state ----------
const BASE_UPGRADES = { power: 1, bag: 1, oxygen: 1, heat: 1, boost: 1, storage: 1, scanner: 1 };
const BASE_TOOLS = { owned: ['shovel'], equipped: 'shovel' };
const currentTool = () => toolById(state.tools.equipped) || TOOLS[0];
const currentSector = () => sectorById(state.sector);

const state = {
  started: false,
  paused: false,
  cash: 0,
  inv: {},
  storage: {},
  upgrades: { ...BASE_UPGRADES },
  tools: { ...BASE_TOOLS, owned: [...BASE_TOOLS.owned] },
  sector: 0,
  unlockedSectors: [0],
  bestDepth: 0,
  totalDug: 0,
  contractsDone: 0,
  achievements: [],
  milestones: [],
  canisters: 0,
  flares: 2,
  charges: 1,
  hasWinch: false,
  caves: [],
  chainIdx: 0,
  o2: 100,
  heat: 0,
  demand: null,
  demandUntil: 0,
  contract: null,
  tradeBonus: false,
  overdriveUntil: 0,
  onboardDone: false,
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
  digMul: () => 1 + 0.4 * (state.upgrades.power - 1),
  scanRange: () => 8.5 + 3.0 * (state.upgrades.scanner - 1),
  scanCooldown: () => Math.max(6, 15 - 2.0 * (state.upgrades.scanner - 1)),
};

const invCount = () => Object.values(state.inv).reduce((a, b) => a + b, 0);
const storedCount = () => Object.values(state.storage).reduce((a, b) => a + b, 0);
const sectorValueMul = () => currentSector().valueMul || 1;
const isOverdrive = () => state.overdriveUntil > elapsed;

const cam = { yaw: -2.2, pitch: 0.42, dist: 27, targetDist: 27, smoothDist: 27, house: 0 };
const focus = new THREE.Vector3(12, 0.7, 9);
const viewDir = new THREE.Vector3();
let shake = 0;
let elapsed = 0;
let digProgress = 0;
let digKey = '';
let crackStage = -1;
let digSfxTimer = 0;
let stepTimer = 0;
let lastDepth = 0;
let lastMidgame = 0;
let saveTimer = 0;
let userMuted = false;
let cashShown = 0;
let lastLayerIdx = -1;
let ropeFxTimer = 0;
let stepFlip = 0;
let digCharge = 0;
let gasFlash = 0;
let motesTimer = 0;
let dripTimer = 4;
let gasWarnTimer = 0;
let autoDepositTimer = 0;
let depositStreak = 0;
let depositBatchTotal = 0;
let lastRopeHint = 0;
let wasJet = false;
let lastJetHint = 0;
let ropeHintShown = false;
let dragCamMode = false;
let activeModalTab = 'trade';
let rescuePending = null;

// Vein chain combo state
let veinChain = 0;
let veinTimer = 0;

// Pulse scanner state
let scanCd = 0;
let scanWaveT = 0;
let scanWaveMaxR = 10;
const scanMarkers = [];

// Active blast charges & winch animation
const activeCharges = [];
let winchAnim = null;

// Per-run stats for summary card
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
    const up = upgradeById(key);
    const maxLv = up ? up.max : 6;
    const v = Math.floor(Number(src[key]));
    state.upgrades[key] = Number.isFinite(v) ? clamp(v, 1, maxLv) : 1;
  }
  const owned = Array.isArray(data.tools) ? data.tools.filter((id) => toolById(id)) : [];
  state.tools = { ...BASE_TOOLS, owned: Array.from(new Set(['shovel', ...owned])) };
  const eq = typeof data.tool === 'string' && toolById(data.tool) ? data.tool : 'shovel';
  if (state.tools.owned.includes(eq)) state.tools.equipped = eq;

  const secId = clamp(Math.floor(Number(data.sector) || 0), 0, SECTORS.length - 1);
  state.sector = secId;
  const unl = Array.isArray(data.unlockedSectors) ? data.unlockedSectors.map(Number).filter((i) => i >= 0 && i < SECTORS.length) : [0];
  state.unlockedSectors = Array.from(new Set([0, secId, ...unl]));
  if (terrain.sector.id !== secId) {
    terrain.resetForSector(secId);
  }
  world.setSectorTheme(currentSector());

  state.bestDepth = Math.max(0, Number(data.bestDepth) || 0);
  state.totalDug = Math.max(0, Math.floor(Number(data.totalDug) || 0));
  state.contractsDone = Math.max(0, Math.floor(Number(data.contractsDone) || 0));
  state.achievements = Array.isArray(data.achievements) ? data.achievements.filter((a) => typeof a === 'string') : [];
  const marks = Array.isArray(data.milestones) ? data.milestones.filter((d) => Number.isFinite(Number(d))) : [];
  state.milestones = marks.map((d) => Number(d));
  state.canisters = clamp(Math.floor(Number(data.canisters) || 0), 0, CANISTER_MAX);
  state.flares = data.flares !== undefined ? clamp(Math.floor(Number(data.flares) || 0), 0, FLARE_MAX) : 2;
  state.charges = data.charges !== undefined ? clamp(Math.floor(Number(data.charges) || 0), 0, CHARGE_MAX) : 1;
  state.hasWinch = Boolean(data.hasWinch);
  state.onboardDone = Boolean(data.onboardDone) || state.upgrades.power > 1 || state.upgrades.bag > 1;
  state.caves = Array.isArray(data.caves) ? data.caves.filter((i) => Number.isFinite(Number(i))).map(Number) : [];
  state.chainIdx = Math.max(0, Math.floor(Number(data.chainIdx) || 0));
  state.o2 = stats.maxO2();
  fuel.value = stats.maxFuel();
  cashShown = state.cash;

  if (Array.isArray(data.removed) && data.removed.length) terrain.applyRemoved(data.removed);
  syncWorld();
  syncTool();
  ui.setBag(invCount(), stats.capacity());
  ui.setSector(currentSector().name.split(' ')[1] || currentSector().name);
}

function syncTool() {
  const tool = currentTool();
  state.tools.equipped = tool.id;
  player.setToolTier(tool.tier);
  player.speedMul = tool.walk || 1;
  player.climbBonus = (state.upgrades.boost - 1) * 0.45;
  player.setRigUpgrades(state.upgrades);
  ui.setTool(tool.name);
}

function serialize() {
  return {
    v: 3,
    cash: state.cash,
    inv: state.inv,
    storage: state.storage,
    upgrades: state.upgrades,
    tools: state.tools.owned,
    tool: state.tools.equipped,
    sector: state.sector,
    unlockedSectors: state.unlockedSectors,
    bestDepth: state.bestDepth,
    totalDug: state.totalDug,
    contractsDone: state.contractsDone,
    achievements: state.achievements,
    milestones: state.milestones,
    canisters: state.canisters,
    flares: state.flares,
    charges: state.charges,
    hasWinch: state.hasWinch,
    onboardDone: state.onboardDone,
    caves: state.caves,
    chainIdx: state.chainIdx,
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
  world.setStorageLevel(state.upgrades.storage);
  player.setRigUpgrades(state.upgrades);
  ropes.limit = 3 + Math.floor((state.upgrades.boost - 1) / 2);
  const def = state.demand && blockByKey(state.demand.key);
  world.setDemand(def ? def.name.toUpperCase() : '—', state.demand ? state.demand.mult : 0);
  const c = state.contract;
  const cReady = Boolean(c && c.accepted && (state.storage[c.key] || 0) >= c.need);
  world.setContractReady(cReady);
  syncContractHud();
}

function syncContractHud() {
  const c = state.contract;
  if (!state.started || !c) {
    ui.setContractTracker(null);
    return;
  }
  const def = blockByKey(c.key);
  const have = (state.storage[c.key] || 0) + (state.inv[c.key] || 0);
  const inBins = state.storage[c.key] || 0;
  const ready = c.accepted && inBins >= c.need;
  ui.setContractTracker({
    label: (ready ? 'CLAIM: ' : '') + (def ? def.name.toUpperCase() : c.key) + ' (+$' + fmt(c.reward) + ')',
    prog: Math.min(c.need, have) + '/' + c.need,
    ready,
  });
}

// ---------- achievements ----------
function unlockAchievement(id) {
  if (state.achievements.includes(id)) return;
  const ach = ACHIEVEMENTS.find((a) => a.id === id);
  if (!ach) return;
  state.achievements.push(id);
  state.cash += ach.reward;
  audio.upgrade();
  audio.coin();
  cg.happytime();
  ui.toast('ACHIEVEMENT: ' + ach.name.toUpperCase() + ' +$' + fmt(ach.reward), 'rare', 3800);
  scheduleSave(0.5);
}

function checkAchievements() {
  if (state.bestDepth >= 10) unlockAchievement('depth_10');
  if (state.bestDepth >= 25) unlockAchievement('depth_25');
  if (state.bestDepth >= 36) unlockAchievement('depth_36');
  if (state.totalDug >= 200) unlockAchievement('dug_200');
  if (state.totalDug >= 800) unlockAchievement('dug_800');
  if (state.caves.length >= 3) unlockAchievement('cave_3');
  if (state.contractsDone >= 3) unlockAchievement('contracts_3');
  if (state.unlockedSectors.includes(1)) unlockAchievement('sector_1');
}

// ---------- input ----------
const keys = Object.create(null);
const input = { moveX: 0, moveY: 0, jump: false, digging: false, boosting: false, ropeDown: false, aimPos: null };
let mouseDig = false;
let rightDrag = false;
let dragLast = { x: 0, y: 0 };
let lookId = null;
let lookLast = { x: 0, y: 0 };

document.addEventListener('keydown', (e) => {
  if (e.code === 'Space') e.preventDefault();
  keys[e.code] = true;
  if (e.repeat) return;
  if (e.code === 'KeyM') toggleMute();
  if (e.code === 'KeyE') interact();
  if (e.code === 'KeyQ') triggerScanner();
  if (e.code === 'KeyG') placeFlare();
  if (e.code === 'KeyX') placeBlastCharge();
  if (e.code === 'KeyR') triggerWinch();
  if (e.code === 'KeyI' || e.code === 'KeyB') {
    if (ui.panelOpen && !rescuePending) closePanel();
    else openBag();
  }
  if (e.code === 'Escape' && ui.panelOpen && !rescuePending) closePanel();
});
document.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

function lockPointer() {
  if (ui.isTouch || dragCamMode) return;
  try {
    const p = canvas.requestPointerLock();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch (err) {
    /* optional */
  }
}

function toggleCamMode() {
  dragCamMode = !dragCamMode;
  ui.setCamMode(dragCamMode);
  if (dragCamMode && document.pointerLockElement) document.exitPointerLock();
  ui.setResumeHint(false);
  ui.toast(dragCamMode ? 'CAMERA: RIGHT-CLICK DRAG TO LOOK' : 'CAMERA: POINTER LOCK', 'good', 2200);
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
  // Right-click drag always rotates camera seamlessly even when pointer isn't locked!
  if (e.button === 2) {
    rightDrag = true;
    dragLast = { x: e.clientX, y: e.clientY };
    return;
  }
  if (e.button === 0) {
    mouseDig = true;
    if (!dragCamMode && document.pointerLockElement !== canvas) {
      lockPointer();
    }
  }
});

window.addEventListener('pointerup', (e) => {
  if (e.button === 0) mouseDig = false;
  if (e.button === 2) rightDrag = false;
  if (e.pointerId === lookId) lookId = null;
});
window.addEventListener('pointercancel', (e) => {
  rightDrag = false;
  if (e.pointerId === lookId) lookId = null;
});

window.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch' && e.pointerId === lookId && document.pointerLockElement !== canvas) {
    const dx = e.clientX - lookLast.x;
    const dy = e.clientY - lookLast.y;
    lookLast = { x: e.clientX, y: e.clientY };
    cam.yaw -= dx * 0.006;
    cam.pitch = clamp(cam.pitch + dy * 0.0045, 0.05, 1.18);
  } else if (rightDrag && document.pointerLockElement !== canvas) {
    const dx = e.clientX - dragLast.x;
    const dy = e.clientY - dragLast.y;
    dragLast = { x: e.clientX, y: e.clientY };
    cam.yaw -= dx * 0.0042;
    cam.pitch = clamp(cam.pitch + dy * 0.0036, 0.05, 1.18);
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
  if (!locked) mouseDig = false;
  ui.setResumeHint(!locked && !dragCamMode && state.started && !ui.panelOpen);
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
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(dpr);
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (composer) {
    composer.setPixelRatio(dpr);
    composer.setSize(window.innerWidth, window.innerHeight);
  }
  if (bloom) bloom.resolution.set(window.innerWidth, window.innerHeight);
});

// ---------- interaction & auto-deposit ----------
function nearestZone() {
  let best = null;
  for (const key in world.zones) {
    const zone = world.zones[key];
    const d = Math.hypot(zone.pos.x - player.pos.x, zone.pos.z - player.pos.z);
    if (d < zone.r + 0.45 && player.pos.y > -1.4) {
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
  else if (zone.action === 'trade') openWarehouseTab('trade');
  else if (zone.action === 'bench') openWarehouseTab('upgrades');
}

function depositSingleStream() {
  const room = stats.storageCap() - storedCount();
  if (room <= 0) {
    if (depositBatchTotal > 0) {
      ui.toast('STORAGE FULL — UPGRADE WAREHOUSE', 'bad');
      depositBatchTotal = 0;
    }
    return false;
  }
  const keysArr = Object.keys(state.inv);
  if (!keysArr.length) return false;
  const key = keysArr[0];
  const take = Math.min(state.inv[key], Math.min(2, room));
  if (take <= 0) return false;
  state.storage[key] = (state.storage[key] || 0) + take;
  state.inv[key] -= take;
  if (state.inv[key] <= 0) delete state.inv[key];

  depositStreak += 1;
  depositBatchTotal += take;
  const streakIdx = depositStreak;
  const def = blockByKey(key);
  const start = player.pos.clone().add(new THREE.Vector3(0, 1.25, 0));
  const isGem = Boolean(def && (def.kind === 'gem' || def.kind === 'metal'));
  player.pulsePack(-0.22);

  world.spawnDepositArc(start, key, def ? def.color : 0xffd043, isGem, (binPos) => {
    audio.depositTick(streakIdx);
    if (binPos) {
      particles.sparks(binPos.x, binPos.y + 0.25, binPos.z, def ? def.color : 0xffd043, isGem ? 8 : 4, 0.8);
      particles.dust(binPos.x, binPos.y + 0.15, binPos.z, def ? def.color : 0xcbb894, 3, 0.6, 0.7);
    }
  });

  ui.setBag(invCount(), stats.capacity());
  syncWorld();
  scheduleSave(0.8);

  if (invCount() === 0 && depositBatchTotal > 0) {
    const totalMoved = depositBatchTotal;
    depositBatchTotal = 0;
    depositStreak = 0;
    ui.toast('STORED +' + totalMoved + ' ITEMS IN WAREHOUSE', 'good', 2200);
  }
  return true;
}

function depositAll() {
  const room = stats.storageCap() - storedCount();
  if (room <= 0) {
    audio.denied();
    ui.toast('STORAGE FULL — UPGRADE WAREHOUSE', 'bad');
    return;
  }
  let moved = 0;
  let burstIdx = 0;
  const start = player.pos.clone().add(new THREE.Vector3(0, 1.25, 0));
  for (const key in state.inv) {
    if (moved >= room) break;
    const take = Math.min(state.inv[key], room - moved);
    if (take <= 0) continue;
    state.storage[key] = (state.storage[key] || 0) + take;
    state.inv[key] -= take;
    moved += take;
    const def = blockByKey(key);
    const isGem = Boolean(def && (def.kind === 'gem' || def.kind === 'metal'));
    const countVis = Math.min(4, take);
    for (let k = 0; k < countVis; k++) {
      const idx = ++burstIdx;
      setTimeout(() => {
        world.spawnDepositArc(start, key, def ? def.color : 0xffd043, isGem, (binPos) => {
          audio.depositTick(idx);
          if (binPos) particles.sparks(binPos.x, binPos.y + 0.25, binPos.z, def ? def.color : 0xffd043, 6, 0.8);
        });
      }, idx * 45);
    }
    if (state.inv[key] <= 0) delete state.inv[key];
  }
  if (moved > 0) {
    player.pulsePack(-0.3);
    audio.thud();
    ui.toast('STORED +' + moved + ' MATERIALS', 'good');
    ui.setBag(invCount(), stats.capacity());
    syncWorld();
    scheduleSave(0.4);
  } else {
    ui.toast('BACKPACK IS EMPTY', '', 1500);
  }
}

// ---------- unified warehouse modal tabs ----------
function warehouseTabs() {
  const c = state.contract;
  const cReady = Boolean(c && c.accepted && (state.storage[c.key] || 0) >= c.need);
  return [
    { id: 'trade', label: 'TRADE', badge: cReady ? '!' : '' },
    { id: 'upgrades', label: 'UPGRADES' },
    { id: 'sectors', label: 'SECTORS' },
    { id: 'achievements', label: 'GOALS', badge: `${state.achievements.length}/${ACHIEVEMENTS.length}` },
  ];
}

function unitSellPrice(key) {
  const def = blockByKey(key);
  if (!def) return 0;
  const dMul = state.demand && state.demand.key === key ? state.demand.mult : 1;
  return Math.round(def.value * sectorValueMul() * dMul);
}

function tradeTotal(applyBonus = true) {
  let total = 0;
  for (const key in state.storage) {
    const unit = unitSellPrice(key);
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
      const unit = unitSellPrice(key);
      const rowTotal = Math.round(unit * count * (state.tradeBonus ? 1.5 : 1));
      return `<div class="tradeRow${isDemand ? ' demand' : ''}">
        <span class="nm">${itemChip(key, 'sm')}${def.name}${
        isDemand ? ` <em class="demandTag">DEMAND ×${demand.mult.toFixed(1)}</em>` : ''
      }</span>
        <span class="qty">×${count}</span>
        <span class="val">$${fmt(rowTotal)}</span>
        <button class="rowSell" data-sell="${key}">SELL</button>
      </div>`;
    })
    .join('');

  const demandName = demand && blockByKey(demand.key) ? blockByKey(demand.key).name : '—';
  return `
    <p class="panelNote">Storage ${storedCount()} / ${stats.storageCap()} · Sector payout <b>×${sectorValueMul().toFixed(2)}</b> · Today's demand: <b>${demandName}${
    demand ? ' ×' + demand.mult.toFixed(1) : ''
  }</b>.</p>
    ${contractHtml()}
    ${rows.length ? `<div class="tradeRows">${rowsHtml}</div>` : '<div class="emptyNote">Storage is empty. Walk into the warehouse with ore to auto-store.</div>'}
    <div class="summary"><span>PAYOUT${state.tradeBonus ? ' · AD BONUS ×1.5' : ''}</span><b>$${fmt(total)}</b></div>
    <button class="bigbtn" id="sellAll" ${rows.length ? '' : 'disabled'}>SELL ALL</button>
    <button class="bigbtn alt" id="bonusAd" ${state.tradeBonus || !rows.length ? 'disabled' : ''}>${
    state.tradeBonus ? 'SALE BONUS ACTIVE (+50%)' : 'WATCH AD — +50% ON THIS SALE'
  }</button>
  `;
}

function contractHtml() {
  const c = state.contract;
  if (!c) {
    return `<div class="contract"><div class="cHead"><span>CONTRACT</span><span>NONE</span></div>
      <div class="cBody">A new contract appears shortly.</div></div>`;
  }
  const def = blockByKey(c.key);
  const have = state.storage[c.key] || 0;
  const pct = Math.min(100, (have / c.need) * 100);
  const left = Math.max(0, Math.ceil(c.until - elapsed));
  const time = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
  const expired = left <= 0;
  const ready = have >= c.need;
  const step = (state.chainIdx % CONTRACT_CHAIN.length) + 1;
  return `<div class="contract${expired ? ' expired' : ''}">
    <div class="cHead"><span>CONTRACT ${step}/${CONTRACT_CHAIN.length}</span><span>${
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

function gadgetsHtml() {
  const items = [
    {
      id: 'canister',
      icon: '◍',
      name: 'Emergency Oxygen',
      desc: `Auto-triggers below 6% O2. Carrying ${state.canisters}/${CANISTER_MAX}.`,
      cost: CANISTER_COST,
      maxed: state.canisters >= CANISTER_MAX,
      label: state.canisters >= CANISTER_MAX ? 'FULL' : '$' + fmt(CANISTER_COST),
    },
    {
      id: 'flare',
      icon: '☀',
      name: 'Mining Flare (Key G)',
      desc: `Place bright permanent lights in tunnels. Carrying ${state.flares}/${FLARE_MAX}.`,
      cost: FLARE_COST,
      maxed: state.flares >= FLARE_MAX,
      label: state.flares >= FLARE_MAX ? 'FULL' : '$' + fmt(FLARE_COST),
    },
    {
      id: 'charge',
      icon: '✦',
      name: 'Blast Charge (Key X)',
      desc: `Industrial 3×3×3 rock charge with 1.2s fuse. Carrying ${state.charges}/${CHARGE_MAX}.`,
      cost: CHARGE_COST,
      maxed: state.charges >= CHARGE_MAX,
      label: state.charges >= CHARGE_MAX ? 'FULL' : '$' + fmt(CHARGE_COST),
    },
    {
      id: 'winch',
      icon: '▲',
      name: 'Fast Surface Winch (Key R)',
      desc: 'One-time rig install: winches you straight back to the surface from any depth.',
      cost: WINCH_COST,
      maxed: state.hasWinch,
      label: state.hasWinch ? 'INSTALLED' : '$' + fmt(WINCH_COST),
    },
  ];
  const rows = items
    .map(
      (g) => `<div class="toolRow${g.maxed ? ' on' : ''}">
      <div class="upIcon">${g.icon}</div>
      <div class="upInfo"><b>${g.name}</b><span>${g.desc}</span></div>
      <button class="buy${g.maxed ? ' maxed' : ''}" data-gadget="${g.id}" ${g.maxed || state.cash < g.cost ? 'disabled' : ''}>${g.label}</button>
    </div>`
    )
    .join('');
  return `<div class="secTitle">MINING GADGETS &amp; SAFETY GEAR</div>${rows}`;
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
  return `<div class="secTitle">TOOLS</div>${rows}`;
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
  const odActive = isOverdrive();
  return `
    <div class="cashline">CASH <b>$${fmt(state.cash)}</b> · BACKPACK ${invCount()}/${stats.capacity()} · STORAGE ${storedCount()}/${stats.storageCap()}</div>
    <button class="bigbtn alt" id="overdriveAd" ${odActive ? 'disabled' : ''}>${
    odActive ? '⚡ OVERDRIVE ACTIVE (+35% DIG · ZERO TOOL HEAT)' : '⚡ WATCH AD — 2:00 OVERDRIVE (+35% DIG · ZERO TOOL HEAT)'
  }</button>
    <div class="secTitle">RIG UPGRADES</div>
    ${rows}
    ${toolsHtml()}
    ${gadgetsHtml()}
  `;
}

function sectorsHtml() {
  const cards = SECTORS.map((s) => {
    const owned = state.unlockedSectors.includes(s.id);
    const active = state.sector === s.id;
    const depthOk = state.bestDepth >= s.unlockDepth;
    const afford = state.cash >= s.cost;
    const canBuy = !owned && depthOk && afford;
    const btnLbl = active ? 'ACTIVE' : owned ? 'TRAVEL' : !depthOk ? `REACH ${s.unlockDepth}m` : '$' + fmt(s.cost);
    return `<div class="sectorCard${active ? ' active' : ''}">
      <div>
        <b>SECTOR ${s.id + 1}: ${s.name.toUpperCase()}</b>
        <span>${s.desc}</span>
        <small>Depth: ${s.depth}m · Value Multiplier: ×${s.valueMul.toFixed(2)}</small>
      </div>
      <button class="buy${active ? ' maxed' : ''}" data-sector="${s.id}" ${active || (!owned && !canBuy) ? 'disabled' : ''}>${btnLbl}</button>
    </div>`;
  }).join('');
  return `<div class="cashline">CASH <b>$${fmt(state.cash)}</b> · BEST DEPTH <b>${state.bestDepth}m</b></div>
    <p class="panelNote">Claim deeper sectors for higher ore payouts and fresh 16×16 terrain. Your cash, upgrades, tools, gadgets, and warehouse stock come with you!</p>
    ${cards}`;
}

function achievementsHtml() {
  const rows = ACHIEVEMENTS.map((a) => {
    const done = state.achievements.includes(a.id);
    return `<div class="achRow${done ? ' done' : ''}">
      <div><b>${a.name}</b><span>${a.desc}</span></div>
      <span class="achBadge">${done ? 'CLAIMED' : '+$' + fmt(a.reward)}</span>
    </div>`;
  }).join('');
  return `<div class="cashline">COMPLETED <b>${state.achievements.length} / ${ACHIEVEMENTS.length}</b> · BLOCKS DUG <b>${fmt(state.totalDug)}</b></div>${rows}`;
}

function renderActiveTab() {
  const tabs = warehouseTabs();
  if (activeModalTab === 'trade') {
    ui.openModal('WAREHOUSE HUB', tradeHtml(), { tabs, activeTab: 'trade' });
  } else if (activeModalTab === 'upgrades') {
    ui.openModal('WAREHOUSE HUB', upgradesHtml(), { tabs, activeTab: 'upgrades' });
  } else if (activeModalTab === 'sectors') {
    ui.openModal('WAREHOUSE HUB', sectorsHtml(), { tabs, activeTab: 'sectors' });
  } else {
    ui.openModal('WAREHOUSE HUB', achievementsHtml(), { tabs, activeTab: 'achievements' });
  }
}

function openWarehouseTab(tab) {
  if (!state.started || rescuePending) return;
  if (!ui.panelOpen) {
    pauseForPanel();
    audio.ui();
  } else {
    audio.click();
  }
  activeModalTab = tab;
  renderActiveTab();
}

function refreshModalIfOpen() {
  if (!ui.panelOpen || rescuePending) return;
  renderActiveTab();
}

// ---------- warehouse actions ----------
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
  refreshModalIfOpen();
}

function sellRow(key) {
  const count = state.storage[key] || 0;
  const def = blockByKey(key);
  if (!count || !def) return;
  const unit = unitSellPrice(key);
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
  refreshModalIfOpen();
}

function rollContract() {
  const step = CONTRACT_CHAIN[state.chainIdx % CONTRACT_CHAIN.length];
  const key = step.key;
  const def = blockByKey(key);
  if (!def) return;
  const need = step.need;
  const reward = Math.round(def.value * sectorValueMul() * need * 1.55);
  state.contract = { key, need, reward, accepted: false, until: elapsed + 320, readyToasted: false };
  syncContractHud();
}

function acceptContract() {
  const c = state.contract;
  if (!c || c.accepted) return;
  c.accepted = true;
  c.until = elapsed + 210;
  audio.ui();
  const def = blockByKey(c.key);
  ui.toast('CONTRACT ACCEPTED — ' + c.need + ' ' + (def ? def.name.toUpperCase() : c.key), 'good', 3000);
  syncWorld();
  refreshModalIfOpen();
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
  state.contractsDone += 1;
  audio.coin();
  audio.upgrade();
  const p = world.zones.trade.pos;
  particles.sparks(p.x, 1.4, p.z - 0.4, 0xffd35c, 26, 1.2);
  ui.toast('CONTRACT PAID +$' + fmt(c.reward), 'good', 3200);
  state.contract = null;
  state.chainIdx += 1;
  if (state.chainIdx % CONTRACT_CHAIN.length === 0) {
    state.cash += 1500;
    ui.toast('CONTRACT LINE COMPLETE — BONUS +$1,500', 'rare', 3800);
  }
  checkAchievements();
  rollContract();
  syncWorld();
  scheduleSave(0.3);
  refreshModalIfOpen();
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
  refreshModalIfOpen();
}

async function watchOverdriveAd() {
  if (isOverdrive()) return;
  const wasMuted = userMuted;
  audio.setMuted(true);
  const ok = await cg.requestAd('rewarded');
  audio.setMuted(wasMuted);
  if (ok) {
    state.overdriveUntil = elapsed + 120;
    audio.upgrade();
    ui.toast('⚡ OVERDRIVE ACTIVE FOR 2:00!', 'rare', 3200);
  } else {
    ui.toast('AD UNAVAILABLE — TRY AGAIN LATER', 'bad');
  }
  refreshModalIfOpen();
}

function buyGadget(id) {
  if (id === 'canister') {
    if (state.canisters >= CANISTER_MAX || state.cash < CANISTER_COST) { audio.denied(); return; }
    state.cash -= CANISTER_COST;
    state.canisters += 1;
    audio.upgrade();
    ui.toast('EMERGENCY O2 ' + state.canisters + '/' + CANISTER_MAX, 'good');
  } else if (id === 'flare') {
    if (state.flares >= FLARE_MAX || state.cash < FLARE_COST) { audio.denied(); return; }
    state.cash -= FLARE_COST;
    state.flares += 1;
    audio.upgrade();
    ui.toast('MINING FLARE ' + state.flares + '/' + FLARE_MAX, 'good');
  } else if (id === 'charge') {
    if (state.charges >= CHARGE_MAX || state.cash < CHARGE_COST) { audio.denied(); return; }
    state.cash -= CHARGE_COST;
    state.charges += 1;
    audio.upgrade();
    ui.toast('BLAST CHARGE ' + state.charges + '/' + CHARGE_MAX, 'good');
  } else if (id === 'winch') {
    if (state.hasWinch || state.cash < WINCH_COST) { audio.denied(); return; }
    state.cash -= WINCH_COST;
    state.hasWinch = true;
    audio.upgrade();
    ui.toast('FAST WINCH INSTALLED — PRESS R TO RETURN!', 'rare', 3200);
  }
  scheduleSave(0.2);
  refreshModalIfOpen();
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
  state.onboardDone = true;
  if (id === 'oxygen') state.o2 = stats.maxO2();
  if (id === 'boost') fuel.value = stats.maxFuel();
  audio.upgrade();
  ui.toast(up.name.toUpperCase() + ' → LV ' + state.upgrades[id], 'good');
  syncWorld();
  syncTool();
  scheduleSave(0.2);
  refreshModalIfOpen();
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
  state.onboardDone = true;
  syncTool();
  audio.upgrade();
  audio.tool();
  ui.toast('BOUGHT ' + tool.name.toUpperCase() + ' — EQUIPPED', 'good');
  scheduleSave(0.2);
  refreshModalIfOpen();
}

function equipTool(id) {
  if (!state.tools.owned.includes(id) || state.tools.equipped === id) return;
  state.tools.equipped = id;
  syncTool();
  audio.tool();
  ui.toast('EQUIPPED ' + currentTool().name.toUpperCase(), 'good');
  scheduleSave(0.2);
  refreshModalIfOpen();
}

function selectSector(secId) {
  const target = sectorById(secId);
  if (!target || state.sector === target.id) return;
  const owned = state.unlockedSectors.includes(target.id);
  if (!owned) {
    if (state.bestDepth < target.unlockDepth) {
      audio.denied();
      ui.toast('REACH ' + target.unlockDepth + 'm DEPTH FIRST', 'bad');
      return;
    }
    if (state.cash < target.cost) {
      audio.denied();
      ui.toast('NOT ENOUGH CASH', 'bad');
      return;
    }
    state.cash -= target.cost;
    state.unlockedSectors.push(target.id);
  }
  state.sector = target.id;
  state.caves = [];
  ropes.clearAll();
  world.clearUndergroundProps();
  terrain.resetForSector(target.id);
  world.setSectorTheme(target);
  seedGlints();
  player.teleport(8.5, 0, 13.5);
  state.o2 = stats.maxO2();
  state.heat = 0;
  fuel.value = stats.maxFuel();
  lastLayerIdx = -1;
  ui.setSector(target.name.split(' ')[1] || target.name);
  audio.upgrade();
  cg.happytime();
  checkAchievements();
  rollContract();
  syncWorld();
  closePanel();
  ui.layerBanner('SECTOR ' + (target.id + 1), target.name.toUpperCase() + ' · ×' + target.valueMul.toFixed(2) + ' VALUE');
  scheduleSave(0.2);
}

function backpackHtml() {
  const cap = stats.capacity();
  const count = invCount();
  const keysArr = Object.keys(state.inv)
    .filter((key) => state.inv[key] > 0 && blockByKey(key))
    .sort((a, b) => (blockByKey(b).value || 0) - (blockByKey(a).value || 0));
  let value = 0;
  for (const key of keysArr) value += unitSellPrice(key) * state.inv[key];
  const cells = keysArr
    .map((key) => {
      const def = blockByKey(key);
      return `<div class="bagCell">${itemChip(key)}<b>${def.name}</b><em>×${state.inv[key]}</em></div>`;
    })
    .join('');
  const empties = Math.min(12, Math.max(0, cap - count));
  return `
    <div class="cashline">BACKPACK ${count} / ${cap} · EST. VALUE $${fmt(value)}</div>
    ${
      keysArr.length
        ? `<div class="bagGrid">${cells}${'<div class="bagEmpty"></div>'.repeat(empties)}</div>`
        : '<div class="emptyNote">Backpack is empty. Dig down and collect ore!</div>'
    }
    <p class="panelNote">Walk inside the Home Warehouse to auto-deposit ore into your bins. Press <b>Q</b> to scan for nearby rare veins.</p>
  `;
}

function pauseForPanel() {
  state.paused = true;
  cg.gameplayStop();
  if (document.pointerLockElement) document.exitPointerLock();
  mouseDig = false;
  rightDrag = false;
}

function openBag() {
  if (!state.started || state.paused) return;
  pauseForPanel();
  audio.ui();
  ui.openModal('BACKPACK', backpackHtml());
}

function openResetConfirm() {
  pauseForPanel();
  audio.ui();
  ui.openModal(
    'RESET PROGRESS?',
    `<div class="rescueBox">
      <p>All cash, tools, upgrades, sectors, and dug tunnels will be permanently erased.</p>
      <button class="bigbtn" id="confirmResetYes">YES — RESET EVERYTHING</button>
      <button class="bigbtn alt" id="confirmResetNo">CANCEL</button>
    </div>`
  );
}

function confirmResetNow() {
  clearLocal();
  cg.removeItem(SAVE_KEY);
  window.location.reload();
}

function closePanel() {
  if (rescuePending) return;
  ui.closeModal();
  state.paused = false;
  if (state.started) {
    cg.gameplayStart();
    ui.setResumeHint(!dragCamMode && !ui.isTouch);
  }
}

// ---------- gadgets: Pulse Scanner, Mining Flare, Blast Charge, Fast Winch ----------
const scanSphere = new THREE.Mesh(
  new THREE.SphereGeometry(1, 20, 14),
  new THREE.MeshBasicMaterial({ color: 0x52f2f7, wireframe: true, transparent: true, opacity: 0, depthWrite: false })
);
scanSphere.visible = false;
scene.add(scanSphere);

const scanMarkerGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.04, 1.04, 1.04));

function clearScanMarkers() {
  while (scanMarkers.length) {
    const m = scanMarkers.pop();
    scene.remove(m.mesh);
    m.mesh.material.dispose();
  }
}

function triggerScanner() {
  if (!state.started || state.paused) return;
  if (scanCd > 0) {
    audio.denied();
    ui.toast('SCANNER RECHARGING (' + Math.ceil(scanCd) + 's)', '', 1400);
    return;
  }
  scanCd = stats.scanCooldown();
  scanWaveMaxR = stats.scanRange();
  scanWaveT = 0.001;
  scanSphere.position.set(player.pos.x, player.pos.y + 1.0, player.pos.z);
  scanSphere.visible = true;
  audio.sonar();

  clearScanMarkers();
  const hits = terrain.findInterestingBlocks(player.pos.x, player.pos.y + 0.5, player.pos.z, scanWaveMaxR, 22);
  for (const h of hits) {
    const mat = new THREE.LineBasicMaterial({
      color: h.def.color,
      transparent: true,
      opacity: 0.95,
      depthTest: false,
    });
    const line = new THREE.LineSegments(scanMarkerGeo, mat);
    line.position.set(h.x + 0.5, h.y + 0.5, h.z + 0.5);
    line.renderOrder = 999;
    scene.add(line);
    scanMarkers.push({ mesh: line, life: 3.4, maxLife: 3.4 });
  }
  ui.toast(
    hits.length > 0 ? `SONAR: ${hits.length} RARE SIGNALS DETECTED` : 'SONAR: NO RARE ORE IN RANGE',
    hits.length > 0 ? 'rare' : '',
    2200
  );
}

function placeFlare() {
  if (!state.started || state.paused) return;
  if (state.flares <= 0) {
    audio.denied();
    ui.toast('NO FLARES — BUY AT UPGRADE BENCH', 'bad', 1800);
    return;
  }
  state.flares -= 1;
  world.addFlare(player.pos.x, player.pos.y, player.pos.z);
  audio.flare();
  particles.sparks(player.pos.x, player.pos.y + 0.35, player.pos.z, 0xffe48a, 10, 0.7);
  ui.toast('FLARE PLACED (' + state.flares + ' LEFT)', 'good', 1600);
  scheduleSave(1);
}

const chargeGeo = new THREE.BoxGeometry(0.38, 0.38, 0.38);
function placeBlastCharge() {
  if (!state.started || state.paused) return;
  if (player.currentDepth() < 0.8) {
    audio.denied();
    ui.toast('DIG UNDERGROUND TO PLACE BLAST CHARGE', 'bad', 1800);
    return;
  }
  if (state.charges <= 0) {
    audio.denied();
    ui.toast('NO BLAST CHARGES — BUY AT BENCH', 'bad', 1800);
    return;
  }
  state.charges -= 1;
  const mat = new THREE.MeshBasicMaterial({ color: 0xff5a2a });
  const mesh = new THREE.Mesh(chargeGeo, mat);
  const bx = Math.floor(player.pos.x);
  const by = Math.floor(player.pos.y + 0.3);
  const bz = Math.floor(player.pos.z);
  mesh.position.set(bx + 0.5, by + 0.35, bz + 0.5);
  scene.add(mesh);
  activeCharges.push({ mesh, mat, bx, by, bz, fuse: 1.25 });
  audio.fuse();
  ui.toast('BLAST CHARGE ARMED — STAND BACK!', 'rare', 1500);
  scheduleSave(1);
}

function detonateCharge(ch) {
  scene.remove(ch.mesh);
  ch.mat.dispose();
  audio.boom();
  shake = Math.max(shake, 0.38);
  const cx = ch.bx + 0.5;
  const cy = ch.by + 0.5;
  const cz = ch.bz + 0.5;
  particles.sparks(cx, cy, cz, 0xffb24a, 34, 1.8);
  particles.burst(cx, cy, cz, 0x9c673a, 24, 1.5);
  for (let ox = -1; ox <= 1; ox++) {
    for (let oy = -1; oy <= 1; oy++) {
      for (let oz = -1; oz <= 1; oz++) {
        const x = ch.bx + ox;
        const y = ch.by + oy;
        const z = ch.bz + oz;
        if (!terrain.inside(x, y, z) || !terrain.isSolid(x, y, z)) continue;
        const type = terrain.get(x, y, z);
        const def = BLOCKS[type];
        if (!def) continue;
        const layer = LAYERS[clamp(def.layer, 0, LAYERS.length - 1)];
        if (state.upgrades.power < layer.reqPower) continue;
        breakBlock({ x, y, z, type }, true);
      }
    }
  }
}

function triggerWinch() {
  if (!state.started || state.paused || winchAnim) return;
  if (!state.hasWinch) {
    audio.denied();
    ui.toast('UNLOCK FAST WINCH AT UPGRADE BENCH', 'bad', 2000);
    return;
  }
  if (player.currentDepth() < 1.2) {
    ui.toast('ALREADY AT THE SURFACE', '', 1500);
    return;
  }
  audio.winch();
  player.rope = null;
  ropes.current = null;
  winchAnim = {
    from: player.pos.clone(),
    to: new THREE.Vector3(8.5, 0.05, 13.5),
    t: 0,
    dur: 1.05,
  };
  ui.toast('FAST WINCH ENGAGED!', 'good', 1600);
}

// ---------- survival & emergency rescue ----------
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

function triggerEmergencyPrompt(reason) {
  if (rescuePending) return;
  const total = invCount();
  if (total === 0) {
    completeSurfaceReturn(reason, false);
    return;
  }
  rescuePending = { reason };
  pauseForPanel();
  audio.danger();
  const lossCount = Math.ceil(total * 0.25);
  ui.openModal(
    reason,
    `<div class="rescueBox">
      <p>Your rig hit critical limits underground! Choose an emergency airlift to save all <b>${total}</b> items in your backpack, or do a standard rescue (loses <b>${lossCount}</b> items).</p>
      <button class="bigbtn" id="rescueAdBtn">WATCH AD — AIRLIFT &amp; KEEP 100% ORE</button>
      <button class="bigbtn alt" id="rescueNormalBtn">STANDARD RETURN (LOSE ${lossCount} ITEMS)</button>
    </div>`,
    { locked: true }
  );
}

async function handleRescueAd() {
  if (!rescuePending) return;
  const reason = rescuePending.reason;
  const wasMuted = userMuted;
  audio.setMuted(true);
  const ok = await cg.requestAd('rewarded');
  audio.setMuted(wasMuted);
  rescuePending = null;
  ui.closeModal();
  state.paused = false;
  cg.gameplayStart();
  if (ok) {
    completeSurfaceReturn(reason, true);
  } else {
    ui.toast('AD UNAVAILABLE — STANDARD RESCUE', 'bad');
    completeSurfaceReturn(reason, false);
  }
}

function handleRescueNormal() {
  if (!rescuePending) return;
  const reason = rescuePending.reason;
  rescuePending = null;
  ui.closeModal();
  state.paused = false;
  cg.gameplayStart();
  completeSurfaceReturn(reason, false);
}

function completeSurfaceReturn(reason, keepAll) {
  state.suppressAdUntil = Date.now() + 20000;
  const total = invCount();
  const lost = !keepAll && total > 0 ? removeRandomItems(Math.ceil(total * 0.25)) : 0;
  player.rope = null;
  ropes.current = null;
  winchAnim = null;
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
  if (keepAll) {
    audio.upgrade();
    ui.toast('EMERGENCY AIRLIFT — KEPT 100% OF YOUR ORE!', 'rare', 3800);
  } else {
    ui.flash('danger');
    setTimeout(() => ui.flash(''), 1000);
    ui.toast(
      (reason || 'RESCUED') + ' — returned to surface.' + (lost > 0 ? ' Lost ' + lost + ' materials.' : ''),
      'bad',
      3800
    );
  }
  ui.setBag(invCount(), stats.capacity());
  lastLayerIdx = -1;
  showRunSummary();
  resetRun();
  saveNow();
}

function rollDemand(announce = true) {
  const key = DEMAND_POOL[Math.floor(Math.random() * DEMAND_POOL.length)];
  const mult = 1.25 + Math.random() * 0.45;
  state.demand = { key, mult };
  state.demandUntil = elapsed + 160;
  const def = blockByKey(key);
  syncWorld();
  if (announce) {
    ui.toast('DEMAND SPIKE: ' + (def ? def.name.toUpperCase() : key) + ' ×' + mult.toFixed(1), 'rare', 3000);
  }
  if (!state.contract || !state.contract.accepted) rollContract();
}

function resetRun() {
  run.startCash = state.cash;
  run.best = 0;
  run.dug = 0;
  run.counts = {};
}

function showRunSummary() {
  if (run.dug < 8) return;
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
  const sub = layer.reqPower > 1 ? 'NEEDS PICK POWER LV ' + layer.reqPower : 'SOFT GROUND — DIG AWAY';
  ui.layerBanner(layer.name, sub);
  audio.layer();
}

function checkMilestones() {
  for (const m of MILESTONES) {
    if (state.bestDepth < m.depth || state.milestones.includes(m.depth)) continue;
    state.milestones.push(m.depth);
    state.cash += m.reward;
    audio.upgrade();
    cg.happytime();
    ui.layerBanner(m.name, 'DEPTH ' + m.depth + ' M · +$' + fmt(m.reward));
    ui.toast('NEW RECORD ' + m.depth + 'M — ' + m.name + ' +$' + fmt(m.reward), 'rare', 3800);
    scheduleSave(0.5);
  }
}

function useCanister() {
  state.canisters -= 1;
  state.o2 = Math.min(stats.maxO2(), state.o2 + stats.maxO2() * 0.55);
  audio.hiss();
  audio.upgrade();
  ui.toast('EMERGENCY O2 USED — ' + state.canisters + ' LEFT', 'good', 3000);
  scheduleSave(0.6);
}

function checkCaveAir(depth) {
  if (depth < 1) return;
  for (let i = 0; i < terrain.caves.length; i++) {
    if (state.caves.includes(i)) continue;
    const c = terrain.caves[i];
    const dx = player.pos.x - (c.x + 0.5);
    const dy = player.pos.y - (c.y + 0.5);
    const dz = player.pos.z - (c.z + 0.5);
    if (dx * dx + dz * dz > 5.5 || Math.abs(dy) > 2.4) continue;
    state.caves.push(i);
    state.o2 = Math.min(stats.maxO2(), state.o2 + stats.maxO2() * 0.42);
    if (invCount() < stats.capacity()) {
      const pool = ['silver', 'amethyst', 'geode', 'fossil'];
      const key = pool[Math.floor(Math.random() * pool.length)];
      state.inv[key] = (state.inv[key] || 0) + 1;
      ui.setBag(invCount(), stats.capacity());
    }
    audio.rare();
    ui.toast('AIR POCKET — OXYGEN REFILLED · RARE SAMPLE FOUND', 'rare', 3200);
    checkAchievements();
    scheduleSave(1);
  }
}

let caveCheckTimer = 0;

function updateSurvival(dt) {
  const depth = player.currentDepth();
  audio.setDepth(depth);

  if (depth > 0.6) {
    state.o2 -= (0.3 + depth * 0.056) * dt;
  } else {
    state.o2 = Math.min(stats.maxO2(), state.o2 + 28 * dt);
  }

  const heatStart = 7 + 4.2 * (state.upgrades.heat - 1);
  const heatTarget = clamp((depth - heatStart) * 3.1, 0, 100);
  if (depth > 0.6) {
    const coolRate = 3.2 + (state.upgrades.heat - 1) * 0.6;
    state.heat += clamp(heatTarget - state.heat, -coolRate * dt, 7.2 * dt);
  } else {
    state.heat = Math.max(0, state.heat - 24 * dt);
  }

  if (depth > 0.6 && input.digging && !isOverdrive()) {
    state.heat += currentTool().heat * dt * 1.05;
  }

  state.o2 = clamp(state.o2, 0, stats.maxO2());
  state.heat = clamp(state.heat, 0, 100);
  state.bestDepth = Math.max(state.bestDepth, Math.floor(depth));
  audio.setHeat(state.heat);

  checkLayer(depth);
  checkMilestones();
  checkAchievements();

  caveCheckTimer -= dt;
  if (caveCheckTimer <= 0) {
    caveCheckTimer = 0.5;
    checkCaveAir(depth);
  }

  // Gas Pocket telegraph wisps & subtle hiss before you dig into one!
  if (depth > 2) {
    gasWarnTimer -= dt;
    if (gasWarnTimer <= 0) {
      gasWarnTimer = 0.65;
      const nearby = terrain.nearbyGas(player.pos.x, player.pos.y + 0.7, player.pos.z, 3.2);
      if (nearby.length) {
        for (const g of nearby) {
          particles.dust(g.x + 0.5, g.y + 0.6, g.z + 0.5, 0x62e388, 2, 0.55, 0.85);
        }
        if (Math.random() < 0.45) audio.gasWarning();
      }
    }
    // Natural cave water drips underground (non-musical ambient texture)
    dripTimer -= dt;
    if (dripTimer <= 0) {
      dripTimer = 4.5 + Math.random() * 6.5;
      if (depth > 5 && state.heat < 40) audio.drip();
    }
  }

  if (state.o2 <= 6 && state.canisters > 0 && depth > 0.6) useCanister();

  if (depth > heatStart + 2 && Math.random() < dt * 9) {
    particles.ember(
      player.pos.x + (Math.random() - 0.5) * 3,
      player.pos.y + Math.random() * 1.6,
      player.pos.z + (Math.random() - 0.5) * 3,
      state.heat > 70 ? 0xff9a3c : 0xff6a2a
    );
  }

  if (state.o2 <= 0) triggerEmergencyPrompt('OXYGEN EMPTY');
  else if (state.heat >= 100) triggerEmergencyPrompt('HEAT OVERLOAD');

  if (lastDepth > 5 && depth < 0.6) maybeMidgame();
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

// ---------- digging, blast preview & ore magnet ----------
const highlightMat = new THREE.LineBasicMaterial({ color: 0xffd35c, transparent: true, opacity: 0.96 });
const highlight = new THREE.LineSegments(
  new THREE.EdgesGeometry(new THREE.BoxGeometry(1.01, 1.01, 1.01)),
  highlightMat
);
highlight.visible = false;
scene.add(highlight);

// Ghost cyan wireframes showing extra blocks that will shatter on charged blast!
const blastGhosts = [];
const ghostGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.008, 1.008, 1.008));
const ghostMat = new THREE.LineBasicMaterial({ color: 0x52f2f7, transparent: true, opacity: 0.85 });
for (let i = 0; i < 4; i++) {
  const m = new THREE.LineSegments(ghostGeo, ghostMat);
  m.visible = false;
  scene.add(m);
  blastGhosts.push(m);
}

function hideBlastGhosts() {
  for (const g of blastGhosts) g.visible = false;
}

function crackTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 288;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  const rnd = (() => {
    let s = 9871;
    return () => {
      s = (s * 1664525 + 1013904223) % 4294967296;
      return s / 4294967296;
    };
  })();
  for (let stage = 0; stage < 3; stage++) {
    const ox = stage * 96;
    const cracks = 2 + stage * 3;
    ctx.save();
    ctx.translate(ox, 0);
    ctx.beginPath();
    ctx.rect(0, 0, 96, 96);
    ctx.clip();
    for (let i = 0; i < cracks; i++) {
      let x = 20 + rnd() * 56;
      let y = 20 + rnd() * 56;
      ctx.strokeStyle = 'rgba(12,10,8,' + (0.55 + stage * 0.12).toFixed(2) + ')';
      ctx.lineWidth = 1.6 + stage * 0.8;
      ctx.beginPath();
      ctx.moveTo(x, y);
      const steps = 2 + stage;
      for (let k = 0; k < steps; k++) {
        x += (rnd() - 0.5) * 46;
        y += (rnd() - 0.5) * 46;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    if (stage > 0) {
      for (let i = 0; i < 2 + stage * 3; i++) {
        ctx.fillStyle = 'rgba(20,16,12,0.5)';
        ctx.fillRect(18 + rnd() * 58, 18 + rnd() * 58, 2 + stage * 2, 2 + stage * 2);
      }
    }
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 8;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(1 / 3, 1);
  return tex;
}
const crackMesh = new THREE.Mesh(
  new THREE.BoxGeometry(1.015, 1.015, 1.015),
  new THREE.MeshBasicMaterial({
    map: crackTexture(),
    transparent: true,
    opacity: 0,
    depthWrite: false,
  })
);
crackMesh.visible = false;
scene.add(crackMesh);

// Brief crisp white hit-flash on the struck block at every swing impact!
const hitFlashMat = new THREE.MeshBasicMaterial({
  color: 0xffffff,
  transparent: true,
  opacity: 0,
  depthWrite: false,
});
const hitFlashMesh = new THREE.Mesh(new THREE.BoxGeometry(1.022, 1.022, 1.022), hitFlashMat);
hitFlashMesh.visible = false;
scene.add(hitFlashMesh);
let hitFlashLife = 0;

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
  let direct = null;
  for (let d = 0.35; d < 3.4; d += 0.09) {
    const px = origin.x + viewDir.x * d;
    const py = origin.y + viewDir.y * d;
    const pz = origin.z + viewDir.z * d;
    const bx = Math.floor(px);
    const by = Math.floor(py);
    const bz = Math.floor(pz);
    if (by >= 0) continue;
    if (terrain.inside(bx, by, bz) && terrain.isSolid(bx, by, bz)) {
      direct = { x: bx, y: by, z: bz, type: terrain.get(bx, by, bz) };
      break;
    }
  }
  // Mobile touch aim-assist: gently prefer an adjacent glowing ore if direct target is plain rock.
  if (ui.isTouch && direct && !BLOCKS[direct.type]?.glow) {
    for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0]]) {
      const nx = direct.x + dx;
      const ny = direct.y + dy;
      const nz = direct.z + dz;
      if (!terrain.inside(nx, ny, nz) || !terrain.isSolid(nx, ny, nz)) continue;
      const t = terrain.get(nx, ny, nz);
      const def = BLOCKS[t];
      if (def && def.glow && !def.gas) {
        const dist = Math.hypot(nx + 0.5 - player.pos.x, ny + 0.5 - (player.pos.y + 0.9), nz + 0.5 - player.pos.z);
        if (dist < 3.1) return { x: nx, y: ny, z: nz, type: t };
      }
    }
  }
  return direct || blockBelowFeet();
}

function getBlastCandidates(t) {
  const tool = currentTool();
  const maxBlast = tool.blast;
  if (maxBlast <= 0) return [];
  const vx = t.x + 0.5 - player.pos.x;
  const vy = t.y + 0.5 - (player.pos.y + 1.0);
  const vz = t.z + 0.5 - player.pos.z;
  const ax = Math.abs(vx);
  const ay = Math.abs(vy);
  const az = Math.abs(vz);
  let dir;
  if (ax >= ay && ax >= az) dir = [Math.sign(vx) || -1, 0, 0];
  else if (az >= ay) dir = [0, 0, Math.sign(vz) || -1];
  else dir = [0, Math.sign(vy) || -1, 0];
  const side =
    dir[0] !== 0
      ? [[0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]
      : dir[1] !== 0
      ? [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]
      : [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]];
  const dirs = [
    [dir[0], dir[1], dir[2]],
    [dir[0] * 2, dir[1] * 2, dir[2] * 2],
    ...side,
    ...side.map((s) => [s[0] + dir[0], s[1] + dir[1], s[2] + dir[2]]),
  ];
  const list = [];
  for (const [dx, dy, dz] of dirs) {
    if (list.length >= maxBlast) break;
    const x = t.x + dx;
    const y = t.y + dy;
    const z = t.z + dz;
    if (!terrain.inside(x, y, z) || !terrain.isSolid(x, y, z)) continue;
    const type = terrain.get(x, y, z);
    const def = BLOCKS[type];
    if (!def || def.cache || def.gas) continue;
    const layer = LAYERS[clamp(def.layer, 0, LAYERS.length - 1)];
    if (state.upgrades.power < layer.reqPower) continue;
    list.push({ x, y, z, type });
  }
  return list;
}

function openCache(cx, cy, cz) {
  const depth = Math.max(1, Math.round(-cy));
  const reward = Math.round((45 + depth * 6) * sectorValueMul());
  state.cash += reward;
  particles.sparks(cx, cy, cz, 0xffd35c, 28, 1.35);
  particles.dust(cx, cy - 0.2, cz, 0xb98b4a, 12, 1.1, 1.2);
  audio.coin();
  audio.upgrade();
  shake = Math.max(shake, 0.14);
  pickups.spawn(new THREE.Vector3(cx, cy, cz), { key: 'cache', name: 'Supply Cache', glow: true }, 1, camera, reward);
  ui.toast('SUPPLY CACHE +$' + fmt(reward), 'rare', 3200);
  scheduleSave(1);
}

function releaseGas(cx, cy, cz, target) {
  const damage = 12 + Math.round(-target.y * 0.28);
  state.o2 = Math.max(0, state.o2 - damage);
  gasFlash = 0.85;
  audio.hiss();
  audio.denied();
  particles.dust(cx, cy, cz, 0x62e388, 18, 1.4, 1.3);
  particles.sparks(cx, cy, cz, 0x9fe8b4, 10, 1);
  shake = Math.max(shake, 0.22);
  ui.toast('GAS POCKET — OXYGEN -' + damage, 'bad', 2800);
  if (invCount() < stats.capacity()) {
    state.inv.sulfur = (state.inv.sulfur || 0) + 1;
    ui.setBag(invCount(), stats.capacity());
  }
  scheduleSave(1);
}

function blastAround(t) {
  const list = getBlastCandidates(t);
  let broken = 0;
  for (const item of list) {
    if (invCount() >= stats.capacity()) break;
    breakBlock(item, true);
    broken++;
  }
  if (broken > 0) {
    run.blasts = (run.blasts || 0) + 1;
    audio.crack();
    shake = Math.max(shake, 0.1 + broken * 0.022);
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

  // Coolant Ice pocket actively cools down rig Heat!
  if (def.coolant) {
    state.heat = Math.max(0, state.heat - 38);
    audio.coolant();
    particles.sparks(cx, cy, cz, 0x7ce8ff, 22, 1.1);
    ui.toast('COOLANT POCKET — RIG COOLED -38% HEAT!', 'good', 2600);
  }

  if (invCount() < stats.capacity()) {
    state.inv[def.key] = (state.inv[def.key] || 0) + 1;
  }
  const depth = -target.y;
  state.bestDepth = Math.max(state.bestDepth, depth);
  state.totalDug += 1;
  run.dug += 1;
  run.best = Math.max(run.best, depth);
  run.counts[def.key] = (run.counts[def.key] || 0) + 1;

  // Juicy 3-stage 3D loot drop: pop out -> hover glint -> magnetic swoop into backpack!
  const bagTarget = () => new THREE.Vector3(player.pos.x, player.pos.y + 1.08, player.pos.z);
  const isGem = def.kind === 'gem' || def.kind === 'metal';
  world.spawnLootDrop(new THREE.Vector3(cx, cy, cz), bagTarget, def.color, isGem, () => {
    player.pulsePack(def.glow ? 0.36 : 0.22);
    audio.pickup(def);
  });

  // Vein Chain Combo on rare ores/gems!
  if (def.glow) {
    unlockAchievement('first_ore');
    veinChain += 1;
    veinTimer = 4.6;
    ui.setCombo(veinChain);
    if (veinChain >= 4) unlockAchievement('chain_4');
  }

  const around = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 0, 1],
    [0, 0, -1],
    [0, 1, 0],
    [0, -1, 0],
  ];
  for (const [dx, dy, dz] of around) {
    const nx = target.x + dx;
    const ny = target.y + dy;
    const nz = target.z + dz;
    if (!terrain.inside(nx, ny, nz) || !terrain.isSolid(nx, ny, nz)) continue;
    const ndef = BLOCKS[terrain.get(nx, ny, nz)];
    if (!ndef) continue;
    if (ndef.glow && !ndef.gas && !ndef.cache) world.addGlint(nx, ny, nz, -dx, -dy, -dz, ndef.color);
    if (ndef.hard > 1.2 && Math.random() < 0.32) {
      const veinColor =
        ndef.layer <= 1 ? 0xa8e0cf : ndef.layer === 2 ? 0xe4dcc0 : ndef.layer === 3 ? 0x9cb6e8 : 0xff9a52;
      world.addVein(nx, ny, nz, -dx, -dy, -dz, veinColor);
    }
  }

  particles.burst(cx, cy, cz, def.color, bonus ? 7 : def.glow ? 16 : 12, 1);
  if (!bonus && Math.random() < 0.35) world.addPebbles(cx, target.y + 0.02, cz, def.color);
  if (def.glow && !bonus) {
    particles.sparks(cx, cy, cz, def.color, 18, 1.05);
    audio.rare();
    shake = Math.max(shake, 0.14);
    ui.toast('RARE FIND: ' + def.name.toUpperCase(), 'rare', 2100);
    cg.happytime();
  } else if (!bonus) {
    particles.dust(cx, cy - 0.3, cz, def.color, 4, 0.7, 0.8);
    shake = Math.min(0.2, 0.05 + def.hard * 0.015);
  }
  if (!bonus) {
    audio.dig(def);
  }

  pickups.spawn(new THREE.Vector3(cx, cy, cz), def, 1, camera, bonus ? 0 : unitSellPrice(def.key));

  const px = Math.floor(player.pos.x);
  const pz = Math.floor(player.pos.z);
  const inColumn = target.x === px && target.z === pz;

  if (!bonus && inColumn && target.y === -1) ropes.spawn(px, pz);

  if (!bonus && inColumn && target.y <= -4 && target.y % 5 === 0) {
    const sx = terrain.isSolid(target.x - 1, target.y, target.z);
    const ez = terrain.isSolid(target.x, target.y, target.z - 1);
    const wx = terrain.isSolid(target.x + 1, target.y, target.z);
    const nz = terrain.isSolid(target.x, target.y, target.z + 1);
    const walls = [sx, wx, ez, nz].filter(Boolean).length;
    if (walls >= 3) world.addFrame(target.x, target.y, target.z, sx || wx ? 'x' : 'z');
  }

  ui.setBag(invCount(), stats.capacity());
  syncContractHud();
  checkAchievements();
  if (!bonus) {
    digProgress = 0;
    digKey = '';
    crackStage = -1;
  }
  scheduleSave(2);
}

function updateDigging(dt) {
  if (!state.started || state.paused || winchAnim) {
    highlight.visible = false;
    crackMesh.visible = false;
    hitFlashMesh.visible = false;
    input.aimPos = null;
    hideBlastGhosts();
    ui.showDig(false);
    ui.setLockBadge(0);
    return;
  }

  if (hitFlashLife > 0) {
    hitFlashLife = Math.max(0, hitFlashLife - dt * 7.5);
    hitFlashMat.opacity = hitFlashLife * 0.34;
    hitFlashMesh.visible = hitFlashLife > 0.02;
  }

  const target = findDigTarget();
  if (!target) {
    highlight.visible = false;
    crackMesh.visible = false;
    input.aimPos = null;
    hideBlastGhosts();
    ui.showDig(false);
    ui.setLockBadge(0);
    digProgress = 0;
    digCharge = 0;
    return;
  }
  input.aimPos = { x: target.x + 0.5, y: target.y + 0.5, z: target.z + 0.5 };

  const def = BLOCKS[target.type];
  const layer = LAYERS[clamp(def.layer, 0, LAYERS.length - 1)];
  const req = layer.reqPower;
  const locked = state.upgrades.power < req;

  highlight.visible = true;
  highlight.position.set(target.x + 0.5, target.y + 0.5, target.z + 0.5);
  highlightMat.color.setHex(locked ? 0xff4c6b : 0xffd35c);
  ui.setLockBadge(locked ? req : 0);

  if (!input.digging) {
    ui.showDig(false);
    crackMesh.visible = false;
    hideBlastGhosts();
    digProgress = 0;
    digCharge = 0;
    return;
  }

  if (locked) {
    ui.showDig(false);
    crackMesh.visible = false;
    hideBlastGhosts();
    digProgress = 0;
    digCharge = 0;
    if (performance.now() - state.lastDeniedAt > 2500) {
      state.lastDeniedAt = performance.now();
      ui.toast(layer.name + ' NEEDS PICK POWER LV ' + req, 'bad');
      audio.denied();
    }
    return;
  }

  if (invCount() >= stats.capacity()) {
    ui.showDig(false);
    crackMesh.visible = false;
    hideBlastGhosts();
    digProgress = 0;
    digCharge = 0;
    if (performance.now() - state.lastFullAt > 3000) {
      state.lastFullAt = performance.now();
      ui.toast('BACKPACK FULL — WALK INTO WAREHOUSE', 'bad');
    }
    return;
  }

  const key = target.x + ',' + target.y + ',' + target.z;
  if (key !== digKey) {
    digKey = key;
    digProgress = 0;
    crackStage = -1;
  }

  const tool = currentTool();
  const soft = def.layer <= 1 ? tool.soft || 1 : 1;
  const opening = run.dug < 3 ? 0.82 : 1;
  const comboBoost = veinChain >= 2 ? 1 + Math.min(0.3, (veinChain - 1) * 0.07) : 1;
  const odBoost = isOverdrive() ? 1.35 : 1;
  const digTime = Math.max(0.11, ((def.hard * 0.62) / (stats.digMul() * tool.speed * soft * comboBoost * odBoost)) * opening);

  digProgress += dt / digTime;
  digCharge = Math.min(1.4, digCharge + dt);
  const charged = digCharge > 0.8 && tool.blast > 0;
  ui.showDig(true, def.name);
  ui.setDig(digProgress * 100, charged);

  // Preview cyan ghost outlines for charged blast blocks!
  if (charged) {
    const cands = getBlastCandidates(target);
    for (let i = 0; i < blastGhosts.length; i++) {
      if (i < cands.length) {
        blastGhosts[i].visible = true;
        blastGhosts[i].position.set(cands[i].x + 0.5, cands[i].y + 0.5, cands[i].z + 0.5);
      } else {
        blastGhosts[i].visible = false;
      }
    }
  } else {
    hideBlastGhosts();
  }

  const stage = digProgress > 0.66 ? 2 : digProgress > 0.33 ? 1 : 0;
  crackMesh.material.map.offset.x = stage / 3;
  crackMesh.material.opacity = 0.24 + clamp(digProgress, 0, 1) * 0.62;
  crackMesh.visible = true;
  crackMesh.position.set(target.x + 0.5, target.y + 0.5, target.z + 0.5);
  if (stage !== crackStage) {
    if (stage > 0) {
      particles.burst(target.x + 0.5, target.y + 0.6, target.z + 0.5, def.color, 5, 0.6);
      audio.crack();
    }
    crackStage = stage;
  }

  if (player.struck) {
    const hx = target.x + 0.5;
    const hy = target.y + 0.5;
    const hz = target.z + 0.5;
    hitFlashMesh.position.set(hx, hy, hz);
    hitFlashMesh.visible = true;
    hitFlashLife = 1;
    hitFlashMat.opacity = 0.34;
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
    particles.dust(target.x + 0.5, target.y + 1.0, target.z + 0.5, def.color, 2, 0.45, 0.6);
  }

  if (digProgress >= 1) {
    breakBlock(target);
    hideBlastGhosts();
    if (charged) {
      blastAround(target);
      digCharge = 0;
    }
  }
}

// ---------- camera & onboarding guide ----------
function updateCamera(dt) {
  const inHouse =
    player.pos.x > world.interior.minX &&
    player.pos.x < world.interior.maxX &&
    player.pos.z > world.interior.minZ &&
    player.pos.z < world.interior.maxZ;
  cam.house = damp(cam.house, inHouse ? 1 : 0, 3.2, dt);
  world.setCutaway(cam.house > 0.35);

  // Auto-deposit ore smoothly as soon as the miner walks inside the Home Warehouse!
  if (state.started && !state.paused && inHouse && invCount() > 0 && player.pos.y > -0.6) {
    autoDepositTimer -= dt;
    if (autoDepositTimer <= 0) {
      // Accelerating stream cadence: starts deliberate so you feel each chunk, then pours rapidly!
      autoDepositTimer = Math.max(0.055, 0.115 - depositStreak * 0.008);
      depositSingleStream();
    }
  } else {
    autoDepositTimer = 0;
    depositStreak = 0;
    depositBatchTotal = 0;
  }

  // First-minute guided 3D arrow (auto-disables after first upgrade)
  if (state.started && !state.onboardDone) {
    if (state.totalDug < 3) {
      world.setGuide(true, 8.0, 0.1, 11.2);
    } else if (invCount() > 0) {
      world.setGuide(true, 20.6, 0.35, 8.6);
    } else if (storedCount() > 0) {
      world.setGuide(true, 24.0, 0.35, 11.2);
    } else {
      world.setGuide(true, 24.0, 0.35, 6.2);
    }
  } else {
    world.setGuide(false);
  }

  const desired = state.started
    ? new THREE.Vector3(player.pos.x, player.pos.y + 1.3 + cam.house * 0.9, player.pos.z)
    : new THREE.Vector3(12, 1.0, 9);
  focus.lerp(desired, Math.min(1, dt * 4));

  cam.targetDist = state.started ? cam.targetDist : 27;
  const wantDist = cam.targetDist + cam.house * 3.4;
  cam.dist += (wantDist - cam.dist) * Math.min(1, dt * 3);

  if (!state.started) {
    cam.yaw += dt * 0.055;
    cam.pitch += (0.42 - cam.pitch) * Math.min(1, dt * 2);
  }

  const pitch = clamp(cam.pitch + cam.house * 0.1, 0.05, 1.24);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const dir = new THREE.Vector3(Math.sin(cam.yaw) * cp, sp, Math.cos(cam.yaw) * cp);
  let dist = cam.dist;
  if (state.started) {
    for (let d = 0.3; d < dist; d += 0.14) {
      const px = focus.x + dir.x * d;
      const py = focus.y + dir.y * d;
      const pz = focus.z + dir.z * d;
      if (terrain.isSolid(Math.floor(px), Math.floor(py), Math.floor(pz))) {
        dist = Math.max(0.28, d - 0.3);
        break;
      }
    }
    // Pull in instantaneously on occlusion, glide back out smoothly when leaving tight shafts!
    if (dist < cam.smoothDist) cam.smoothDist = dist;
    else cam.smoothDist = damp(cam.smoothDist, dist, 6.5, dt);
    dist = cam.smoothDist;
  } else {
    cam.smoothDist = dist;
  }

  camera.position.set(focus.x + dir.x * dist, focus.y + dir.y * dist, focus.z + dir.z * dist);
  const depthNow = player.currentDepth();
  world.setMood(depthNow);

  // Gentle headlamp ramp ONLY once actually underground (depth > 2.2m), preventing shallow daylight glare!
  const lampFactor = state.started ? clamp((depthNow - 2.2) / 7.5, 0, 1) : 0;
  const fwdFactor = state.started ? clamp((depthNow - 3.5) / 8.5, 0, 1) : 0;
  player.lamp.intensity += (lampFactor * 3.1 - player.lamp.intensity) * Math.min(1, dt * 4);
  player.lampForward.intensity += (fwdFactor * 1.75 - player.lampForward.intensity) * Math.min(1, dt * 4);

  const wantFov = 62 + (player.jetActive ? 6 : 0) + (winchAnim ? 8 : 0);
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
  if (state.started && player.grounded) {
    camera.position.y += Math.sin(player.phase * 2) * 0.02 * Math.min(1, player.animSpeed / 3);
  }
  camera.position.y = Math.max(camera.position.y, -(terrain.depth + 2));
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
    boostPct: (fuel.value / stats.maxFuel()) * 100,
    jetActive: player.jetActive,
    bagFull: invCount() >= stats.capacity(),
    layerName: layer.name,
    layerTint: layer.tint,
  });
  ui.setBag(invCount(), stats.capacity());
  ui.setOverdrive(Math.max(0, state.overdriveUntil - elapsed));
  ui.setHotbar({
    scanCd,
    flares: state.flares,
    charges: state.charges,
    hasWinch: state.hasWinch,
    depth,
  });

  const heat = state.heat;
  ui.setGrade(depth > 2.2 ? (heat > 55 ? 'hot' : 'cave') : heat > 55 ? 'hot' : '');
  ui.setVignette(0.18 + Math.min(0.42, Math.max(0, depth - 1.5) * 0.011));
  if (bloom) {
    const bloomTarget = 0.09 + clamp((depth - 5) / 14, 0, 1) * 0.13;
    bloom.strength = damp(bloom.strength, bloomTarget, 3, dt);
  }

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
  if (zone.action === 'deposit') {
    if (invCount() <= 0) {
      ui.setPrompt(null);
      return;
    }
    label = 'DEPOSIT ALL (' + invCount() + ')';
  }
  const html = ui.isTouch ? 'TAP USE — ' + label : '<b>E</b> ' + label;
  ui.setPrompt(html, true);
}

// ---------- rope effects ----------
function updateRopeFx(dt) {
  const onRope = Boolean(ropes.current);
  ui.setRope(onRope);
  if (onRope && !ropeHintShown) {
    ropeHintShown = true;
    audio.ropeCreak();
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
  cam.pitch = 0.32;
  cam.targetDist = ui.isTouch ? 8.4 : 6.9;
  if (ui.isTouch) cam.pitch = 0.42;
  ui.hideStart();
  cg.gameplayStart();
  lockPointer();
  if (!state.demand) rollDemand(false);
  syncWorld();
  syncTool();
  resetRun();
  audio.upgrade();
  ui.toast('FOLLOW THE GOLDEN ARROW — HOLD CLICK TO DIG!', 'good', 3400);
  scheduleSave(3);
}

function toggleMute() {
  audio.init();
  userMuted = audio.toggleMute();
  ui.setMuteLabel(userMuted);
}

function copyInviteLink() {
  const link = cg.inviteLink();
  if (!link) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(link).then(() => ui.toast('INVITE LINK COPIED!', 'good', 2400)).catch(() => {});
  }
}

ui.bind({
  onPlay: startGame,
  onReset: openResetConfirm,
  onConfirmReset: confirmResetNow,
  onInvite: copyInviteLink,
  onMute: toggleMute,
  onCamMode: toggleCamMode,
  onClosePanel: closePanel,
  onInteract: interact,
  onTab: openWarehouseTab,
  onSellAll: sellAll,
  onBonusAd: watchBonusAd,
  onOverdriveAd: watchOverdriveAd,
  onBuy: buyUpgrade,
  onBag: openBag,
  onSellRow: sellRow,
  onAcceptContract: acceptContract,
  onFulfillContract: fulfillContract,
  onBuyTool: buyTool,
  onEquipTool: equipTool,
  onBuyGadget: buyGadget,
  onSelectSector: selectSector,
  onScan: triggerScanner,
  onFlare: placeFlare,
  onCharge: placeBlastCharge,
  onWinch: triggerWinch,
  onRescueAd: handleRescueAd,
  onRescueNormal: handleRescueNormal,
  onBench: () => {
    if (state.started && !state.paused) openWarehouseTab('upgrades');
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
function seedGlints() {
  const dirs = [
    [0, 1, 0],
    [1, 0, 0],
    [-1, 0, 0],
    [0, 0, 1],
    [0, 0, -1],
  ];
  let n = 0;
  for (const b of terrain.exposedGlow()) {
    if (n >= 64) break;
    if (!terrain.isSolid(b.x, b.y, b.z)) continue;
    const d = dirs.find(([dx, dy, dz]) => !terrain.isSolid(b.x + dx, b.y + dy, b.z + dz));
    if (!d) continue;
    const def = BLOCKS[b.type];
    if (!def) continue;
    world.addGlint(b.x, b.y, b.z, d[0], d[1], d[2], def.color);
    n++;
  }
}

applySave(localSave);
ui.setMuteLabel(false);
ui.setCamMode(dragCamMode);
ui.setHudHidden(true);
world.setStorage(state.storage, stats.storageCap());
seedGlints();

// Wire live CrazyGames mute listener (CrazyGames QA requirement!)
cg.onMuteChange = (muted) => {
  userMuted = Boolean(muted);
  audio.setMuted(userMuted);
  ui.setMuteLabel(userMuted);
};

(async () => {
  const ok = await cg.init();
  if (!ok) return;
  cg.loadingStart();
  if (cg.muteAudio) {
    userMuted = true;
    audio.setMuted(true);
    ui.setMuteLabel(true);
  }
  ui.setInviteVisible(Boolean(cg.inviteLink()));
  const raw = cg.getItem(SAVE_KEY);
  if (raw) {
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
  }
  cg.loadingStop();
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

  const active = state.started && !state.paused && !winchAnim;

  input.moveX = active
    ? clamp((keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + ui.moveX, -1, 1)
    : 0;
  input.moveY = active
    ? clamp((keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) + ui.moveY, -1, 1)
    : 0;
  input.jump = active && (Boolean(keys.Space) || ui.jumpHold);
  input.digging = active && (mouseDig || ui.digHold || (ui.isTouch && ui.autoDig));
  input.boosting = false;
  input.ropeDown = active && (Boolean(keys.ShiftLeft) || Boolean(keys.ShiftRight) || ui.ropeHold);

  // Cooldowns & timers
  if (scanCd > 0) scanCd = Math.max(0, scanCd - dt);
  if (veinTimer > 0) {
    veinTimer -= dt;
    if (veinTimer <= 0) {
      veinChain = 0;
      ui.setCombo(0);
    }
  }

  // Pulse scanner expanding wave & glowing wireframe markers
  if (scanWaveT > 0) {
    scanWaveT += dt * 1.45;
    if (scanWaveT >= 1) {
      scanWaveT = 0;
      scanSphere.visible = false;
    } else {
      const r = 0.5 + scanWaveT * scanWaveMaxR;
      scanSphere.scale.setScalar(r);
      scanSphere.material.opacity = (1 - scanWaveT) * 0.45;
    }
  }
  for (let i = scanMarkers.length - 1; i >= 0; i--) {
    const m = scanMarkers[i];
    m.life -= dt;
    if (m.life <= 0) {
      scene.remove(m.mesh);
      m.mesh.material.dispose();
      scanMarkers.splice(i, 1);
    } else {
      m.mesh.material.opacity = Math.min(1, m.life / 0.8) * (0.7 + Math.sin(elapsed * 9) * 0.25);
    }
  }

  // Active blast charges countdown
  for (let i = activeCharges.length - 1; i >= 0; i--) {
    const ch = activeCharges[i];
    ch.fuse -= dt;
    const pulse = 1 + Math.sin(elapsed * 26) * 0.14;
    ch.mesh.scale.setScalar(pulse);
    ch.mat.color.setHex(Math.floor(elapsed * 16) % 2 === 0 ? 0xff4c29 : 0xffe47a);
    if (ch.fuse <= 0) {
      activeCharges.splice(i, 1);
      detonateCharge(ch);
    }
  }

  if (!state.paused) {
    if (winchAnim) {
      winchAnim.t += dt / winchAnim.dur;
      const u = Math.min(1, winchAnim.t);
      const ease = u * u * (3 - 2 * u);
      player.pos.lerpVectors(winchAnim.from, winchAnim.to, ease);
      player.pos.y += Math.sin(u * Math.PI) * 1.2;
      player.sync();
      particles.sparks(player.pos.x, player.pos.y + 0.6, player.pos.z, 0x52f2f7, 2, 0.5);
      if (winchAnim.t >= 1) {
        winchAnim = null;
        player.teleport(8.5, 0, 13.5);
        audio.land(0.6);
        particles.dust(8.5, 0.1, 13.5, 0xc3b393, 10, 1.0, 1.0);
      }
    } else {
      if (state.started) ropes.update(dt, player);
      player.rope = ropes.current;
      player.update(dt, input, cam.yaw, stats.maxFuel(), fuel);

      if (wasJet && !player.jetActive && !player.grounded && fuel.value <= 0.06) {
        if (performance.now() - lastJetHint > 9000) {
          lastJetHint = performance.now();
          ui.toast('JET EMPTY — LAND TO REFILL · ROPE IS FREE', 'bad', 2800);
        }
      }
      wasJet = player.jetActive;

      if (state.started) {
        updateSurvival(dt);
        updateRopeFx(dt);
        if (ropes.limitHit && performance.now() - lastRopeHint > 5000) {
          lastRopeHint = performance.now();
          ui.toast('ANCHOR LIMIT ' + ropes.limit + ' — DIG DEEPER IN AN EXISTING SHAFT', 'bad', 2800);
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
        ui.toast('CONTRACT EXPIRED — NEW OFFER READY', 'bad', 2800);
      } else if (!c.readyToasted && (state.storage[c.key] || 0) >= c.need) {
        c.readyToasted = true;
        ui.toast('CONTRACT READY — CLAIM AT WAREHOUSE!', 'rare', 3200);
        audio.rare();
        syncWorld();
      }
    }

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
    fx: { composer, bloom, crackMesh },
    saveNow,
    applySave,
    breakBlock,
    blastAround,
    triggerScanner,
    placeFlare,
    placeBlastCharge,
    triggerWinch,
    selectSector,
    openWarehouseTab,
  };
}

requestAnimationFrame(frame);
