// Game content constants: block types, depth layers, ore spawns, upgrades, gadgets, sectors, achievements.

export const GX = 16;
export const GZ = 16;
export const DEPTH = 36;

export const BLOCK = {
  AIR: 0,
  DIRT: 1,
  CLAY: 2,
  LIMESTONE: 3,
  BASALT: 4,
  THERMAL: 5,
  FOSSIL: 6,
  COPPER: 7,
  IRON: 8,
  SILVER: 9,
  GOLD: 10,
  AMETHYST: 11,
  RUBY: 12,
  DIAMOND: 13,
  GEODE: 14,
  SULFUR: 15,
  CACHE: 16,
  GAS: 17,
  COOLANT: 18,
};

export const BLOCKS = {
  [BLOCK.DIRT]: { key: 'dirt', name: 'Topsoil', color: 0x9c673a, value: 1, hard: 1, glow: false, layer: 0, kind: 'soil' },
  [BLOCK.CLAY]: { key: 'clay', name: 'Clay', color: 0xc9764a, value: 3, hard: 1.4, glow: false, layer: 1, kind: 'soil' },
  [BLOCK.LIMESTONE]: { key: 'limestone', name: 'Limestone', color: 0xd6d1bc, value: 7, hard: 2.1, glow: false, layer: 2, kind: 'stone' },
  [BLOCK.BASALT]: { key: 'basalt', name: 'Basalt', color: 0x566073, value: 15, hard: 3.1, glow: false, layer: 3, kind: 'stone' },
  [BLOCK.THERMAL]: { key: 'thermal', name: 'Thermal Rock', color: 0x733b2b, value: 24, hard: 4.3, glow: false, layer: 4, kind: 'stone' },
  [BLOCK.FOSSIL]: { key: 'fossil', name: 'Fossil', color: 0xe6d4a3, value: 65, hard: 1.8, glow: true, layer: 1, kind: 'fossil' },
  [BLOCK.COPPER]: { key: 'copper', name: 'Copper Ore', color: 0xeb8d44, value: 18, hard: 1.7, glow: true, layer: 1, kind: 'metal' },
  [BLOCK.IRON]: { key: 'iron', name: 'Iron Ore', color: 0xc5cdd6, value: 36, hard: 2.3, glow: true, layer: 2, kind: 'metal' },
  [BLOCK.SILVER]: { key: 'silver', name: 'Silver Ore', color: 0xebf4fc, value: 78, hard: 2.7, glow: true, layer: 2, kind: 'metal' },
  [BLOCK.GOLD]: { key: 'gold', name: 'Gold Ore', color: 0xffd043, value: 165, hard: 3.3, glow: true, layer: 3, kind: 'metal' },
  [BLOCK.AMETHYST]: { key: 'amethyst', name: 'Amethyst', color: 0xb975ff, value: 98, hard: 2.9, glow: true, layer: 2, kind: 'gem' },
  [BLOCK.RUBY]: { key: 'ruby', name: 'Ruby', color: 0xff4c6b, value: 240, hard: 3.5, glow: true, layer: 3, kind: 'gem' },
  [BLOCK.DIAMOND]: { key: 'diamond', name: 'Diamond', color: 0x52f2f7, value: 480, hard: 4.6, glow: true, layer: 4, kind: 'gem' },
  [BLOCK.GEODE]: { key: 'geode', name: 'Geode Formation', color: 0x9bc4ec, value: 145, hard: 2.4, glow: true, layer: 2, kind: 'gem' },
  [BLOCK.SULFUR]: { key: 'sulfur', name: 'Sulfur Crystal', color: 0xf4e34c, value: 46, hard: 2.6, glow: true, layer: 4, kind: 'gem' },
  [BLOCK.CACHE]: { key: 'cache', name: 'Supply Cache', color: 0xf0b84c, value: 0, hard: 1.1, glow: true, layer: 0, cache: true, kind: 'cache' },
  [BLOCK.GAS]: { key: 'gas', name: 'Gas Pocket', color: 0x62e388, value: 0, hard: 1.0, glow: true, layer: 0, gas: true, kind: 'gas' },
  [BLOCK.COOLANT]: { key: 'coolant', name: 'Coolant Ice', color: 0x7ce8ff, value: 68, hard: 1.7, glow: true, layer: 3, coolant: true, kind: 'gem' },
};

export const LAYERS = [
  { name: 'TOPSOIL', from: 1, to: 4, reqPower: 1, tint: '#d49a6a' },
  { name: 'CLAY', from: 5, to: 9, reqPower: 1, tint: '#e89566' },
  { name: 'LIMESTONE', from: 10, to: 16, reqPower: 2, tint: '#e4dec7' },
  { name: 'DEEP BASALT', from: 17, to: 25, reqPower: 3, tint: '#9cb0d4' },
  { name: 'THERMAL', from: 26, to: 68, reqPower: 4, tint: '#ff825c' },
];

export const SECTORS = [
  {
    id: 0,
    key: 'valley',
    name: 'Sunlit Valley',
    depth: 36,
    valueMul: 1.0,
    oreMul: 1.0,
    unlockDepth: 0,
    cost: 0,
    grass: 0x86cc52,
    hill: 0x66ad46,
    skyTop: 0x1b8cff,
    skyMid: 0x99dcff,
    skyBottom: 0xfff5d6,
    desc: 'Lush valley claim · 36m deep · Standard mineral payout.',
  },
  {
    id: 1,
    key: 'canyon',
    name: 'Amber Canyon',
    depth: 50,
    valueMul: 1.45,
    oreMul: 1.25,
    unlockDepth: 28,
    cost: 4500,
    grass: 0xd9a157,
    hill: 0xbd7d3e,
    skyTop: 0x1e86f0,
    skyMid: 0xaad9ff,
    skyBottom: 0xffe6b8,
    desc: 'Deep sandstone quarry · 50m deep · +45% ore value & richer veins.',
  },
  {
    id: 2,
    key: 'caldera',
    name: 'Obsidian Caldera',
    depth: 68,
    valueMul: 2.1,
    oreMul: 1.5,
    unlockDepth: 44,
    cost: 16000,
    grass: 0x6c8c64,
    hill: 0x526458,
    skyTop: 0x2674d9,
    skyMid: 0x8ec8f5,
    skyBottom: 0xffd7b0,
    desc: 'High-yield deep crust · 68m deep · +110% ore value & massive diamond beds.',
  },
];

export function sectorById(id) {
  return SECTORS[Math.max(0, Math.min(SECTORS.length - 1, Math.floor(id) || 0))];
}

export function layerIndexAtDepth(depth) {
  for (let i = LAYERS.length - 1; i >= 0; i--) {
    if (depth >= LAYERS[i].from) return i;
  }
  return 0;
}

// chance is per-cell probability inside the depth band.
export const ORE_SPAWNS = [
  { type: BLOCK.COPPER, min: 3, max: 16, chance: 0.011 },
  { type: BLOCK.FOSSIL, min: 4, max: 20, chance: 0.005 },
  { type: BLOCK.IRON, min: 7, max: 26, chance: 0.01, cluster: 1 },
  { type: BLOCK.AMETHYST, min: 10, max: 32, chance: 0.0055, cluster: 1 },
  { type: BLOCK.SILVER, min: 14, max: 40, chance: 0.006, cluster: 1 },
  { type: BLOCK.GEODE, min: 16, max: 46, chance: 0.0045, cluster: 1 },
  { type: BLOCK.GOLD, min: 19, max: 68, chance: 0.006, cluster: 1 },
  { type: BLOCK.RUBY, min: 23, max: 68, chance: 0.0045, cluster: 1 },
  { type: BLOCK.SULFUR, min: 25, max: 68, chance: 0.011 },
  { type: BLOCK.DIAMOND, min: 29, max: 68, chance: 0.004, cluster: 1 },
  { type: BLOCK.COOLANT, min: 18, max: 68, chance: 0.0055 },
];

export const UPGRADES = [
  { id: 'power', name: 'Pick Power', desc: 'Unlocks harder layers & boosts dig force.', base: 160, growth: 2.6, max: 6, icon: '⛏' },
  { id: 'bag', name: 'Backpack Size', desc: '+10 material slots & larger pack rig.', base: 120, growth: 2.55, max: 6, icon: '🎒' },
  { id: 'oxygen', name: 'Oxygen Tank', desc: '+25 max oxygen per level.', base: 140, growth: 2.55, max: 6, icon: '◍' },
  { id: 'heat', name: 'Heat Shield', desc: 'Pushes the heat zone deeper & vents heat faster.', base: 180, growth: 2.6, max: 6, icon: '✷' },
  { id: 'boost', name: 'Jetpack Rig', desc: 'Longer lift & faster rope climb.', base: 160, growth: 2.55, max: 6, icon: '↑' },
  { id: 'storage', name: 'Warehouse Storage', desc: '+150 bin capacity & extra yard crates.', base: 110, growth: 2.5, max: 6, icon: '▦' },
  { id: 'scanner', name: 'Pulse Scanner', desc: '+3m sonar range & faster recharge (press Q).', base: 200, growth: 2.45, max: 5, icon: '◎' },
];

export const TOOLS = [
  {
    id: 'shovel',
    name: 'Steel Shovel',
    tier: 1,
    cost: 0,
    speed: 1.05,
    blast: 0,
    walk: 1.03,
    heat: 0,
    soft: 1.4,
    icon: '◣',
    desc: 'Light and fast on soil. No blast, keeps shafts tidy.',
  },
  {
    id: 'pick',
    name: 'Iron Pickaxe',
    tier: 2,
    cost: 600,
    speed: 1.45,
    blast: 1,
    walk: 0.99,
    heat: 0.14,
    soft: 1.05,
    icon: '⛏',
    desc: '+45% dig speed, 1 extra block on charged strike. Balanced.',
  },
  {
    id: 'drill',
    name: 'Power Drill',
    tier: 3,
    cost: 3000,
    speed: 1.95,
    blast: 3,
    walk: 0.94,
    heat: 0.72,
    soft: 0.95,
    icon: '◉',
    desc: '+95% dig speed, 3 extra blocks on charge. Runs warm.',
  },
  {
    id: 'jack',
    name: 'Thermal Jack',
    tier: 4,
    cost: 10500,
    speed: 2.7,
    blast: 4,
    walk: 0.88,
    heat: 1.5,
    soft: 0.92,
    icon: '⚡',
    desc: '+170% dig speed, 4-block blast pocket. Heavy industrial rig.',
  },
];

export const MILESTONES = [
  { depth: 5, name: 'PROSPECTOR LICENCE', reward: 85 },
  { depth: 10, name: 'DRILLER LICENCE', reward: 240 },
  { depth: 17, name: 'SHAFT LICENCE', reward: 600 },
  { depth: 26, name: 'DEEP LICENCE', reward: 1400 },
  { depth: 34, name: 'THERMAL LICENCE', reward: 2800 },
  { depth: 48, name: 'CANYON LICENCE', reward: 5500 },
  { depth: 64, name: 'CORE LICENCE', reward: 11000 },
];

export const CONTRACT_CHAIN = [
  { key: 'copper', need: 12 },
  { key: 'iron', need: 12 },
  { key: 'fossil', need: 5 },
  { key: 'silver', need: 10 },
  { key: 'amethyst', need: 8 },
  { key: 'gold', need: 8 },
  { key: 'ruby', need: 5 },
  { key: 'diamond', need: 4 },
];

export const ACHIEVEMENTS = [
  { id: 'first_ore', name: 'First Glitter', desc: 'Mine your first rare ore or gem.', reward: 45 },
  { id: 'depth_10', name: 'Shaft Driller', desc: 'Reach 10m depth underground.', reward: 120 },
  { id: 'depth_25', name: 'Deep Explorer', desc: 'Reach 25m depth underground.', reward: 380 },
  { id: 'depth_36', name: 'Bottom Out', desc: 'Reach 36m depth.', reward: 900 },
  { id: 'dug_200', name: 'Hard Worker', desc: 'Dig 200 blocks in total.', reward: 180 },
  { id: 'dug_800', name: 'Quarry Boss', desc: 'Dig 800 blocks in total.', reward: 750 },
  { id: 'chain_4', name: 'Vein Hunter', desc: 'Reach a ×4 ore vein combo.', reward: 220 },
  { id: 'cave_3', name: 'Spelunker', desc: 'Discover 3 underground air pockets.', reward: 300 },
  { id: 'contracts_3', name: 'Trusted Trader', desc: 'Fulfill 3 trading contracts.', reward: 480 },
  { id: 'sector_1', name: 'New Frontier', desc: 'Claim Sector 2 (Amber Canyon).', reward: 1200 },
];

export const CANISTER_COST = 300;
export const CANISTER_MAX = 3;
export const FLARE_COST = 60;
export const FLARE_MAX = 12;
export const CHARGE_COST = 240;
export const CHARGE_MAX = 5;
export const WINCH_COST = 950;

export function toolById(id) {
  return TOOLS.find((t) => t.id === id) || null;
}

export const DEMAND_POOL = ['silver', 'gold', 'amethyst', 'ruby', 'diamond', 'geode', 'fossil', 'coolant'];

export function upgradeCost(upgrade, level) {
  const raw = upgrade.base * Math.pow(upgrade.growth, Math.max(0, level - 1));
  return Math.round(raw / 10) * 10;
}

export function upgradeById(id) {
  return UPGRADES.find((u) => u.id === id);
}

export function blockByKey(key) {
  for (const id in BLOCKS) {
    if (BLOCKS[id].key === key) return BLOCKS[id];
  }
  return null;
}
