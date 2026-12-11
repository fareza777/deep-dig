// Game content constants: block types, depth layers, ore spawns, upgrades.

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
};

export const BLOCKS = {
  [BLOCK.DIRT]: { key: 'dirt', name: 'Topsoil', color: 0x86562f, value: 2, hard: 1, glow: false, layer: 0 },
  [BLOCK.CLAY]: { key: 'clay', name: 'Clay', color: 0xb06a44, value: 5, hard: 1.3, glow: false, layer: 1 },
  [BLOCK.LIMESTONE]: { key: 'limestone', name: 'Limestone', color: 0xc7c2ad, value: 12, hard: 2, glow: false, layer: 2 },
  [BLOCK.BASALT]: { key: 'basalt', name: 'Basalt', color: 0x4d5361, value: 24, hard: 3, glow: false, layer: 3 },
  [BLOCK.THERMAL]: { key: 'thermal', name: 'Thermal Rock', color: 0x5b3328, value: 34, hard: 4.2, glow: false, layer: 4 },
  [BLOCK.FOSSIL]: { key: 'fossil', name: 'Fossil', color: 0xd6c495, value: 140, hard: 1.6, glow: true, layer: 1 },
  [BLOCK.COPPER]: { key: 'copper', name: 'Copper Ore', color: 0xd98243, value: 45, hard: 1.6, glow: true, layer: 1 },
  [BLOCK.IRON]: { key: 'iron', name: 'Iron Ore', color: 0xb7bcc4, value: 70, hard: 2.2, glow: true, layer: 2 },
  [BLOCK.SILVER]: { key: 'silver', name: 'Silver Ore', color: 0xdfe7ee, value: 150, hard: 2.6, glow: true, layer: 2 },
  [BLOCK.GOLD]: { key: 'gold', name: 'Gold Ore', color: 0xf4c542, value: 280, hard: 3.2, glow: true, layer: 3 },
  [BLOCK.AMETHYST]: { key: 'amethyst', name: 'Amethyst', color: 0xa966ff, value: 190, hard: 2.8, glow: true, layer: 2 },
  [BLOCK.RUBY]: { key: 'ruby', name: 'Ruby', color: 0xf04b66, value: 420, hard: 3.4, glow: true, layer: 3 },
  [BLOCK.DIAMOND]: { key: 'diamond', name: 'Diamond', color: 0x53e6ea, value: 850, hard: 4.4, glow: true, layer: 4 },
  [BLOCK.GEODE]: { key: 'geode', name: 'Geode Formation', color: 0x8fb2d6, value: 300, hard: 2.2, glow: true, layer: 2 },
  [BLOCK.SULFUR]: { key: 'sulfur', name: 'Sulfur Crystal', color: 0xe3d24a, value: 90, hard: 2.6, glow: true, layer: 4 },
  [BLOCK.CACHE]: { key: 'cache', name: 'Supply Cache', color: 0xd9a54a, value: 0, hard: 0.9, glow: true, layer: 0, cache: true },
  [BLOCK.GAS]: { key: 'gas', name: 'Gas Pocket', color: 0x6fd08a, value: 0, hard: 0.9, glow: true, layer: 0, gas: true },
};

export const LAYERS = [
  { name: 'TOPSOIL', from: 1, to: 4, reqPower: 1, tint: '#86562f' },
  { name: 'CLAY', from: 5, to: 9, reqPower: 1, tint: '#b06a44' },
  { name: 'LIMESTONE', from: 10, to: 16, reqPower: 2, tint: '#c7c2ad' },
  { name: 'DEEP BASALT', from: 17, to: 25, reqPower: 3, tint: '#4d5361' },
  { name: 'THERMAL', from: 26, to: 36, reqPower: 4, tint: '#8c3a2a' },
];

export function layerIndexAtDepth(depth) {
  for (let i = LAYERS.length - 1; i >= 0; i--) {
    if (depth >= LAYERS[i].from) return i;
  }
  return 0;
}

// chance is per-cell probability inside the depth band.
export const ORE_SPAWNS = [
  { type: BLOCK.COPPER, min: 2, max: 16, chance: 0.014 },
  { type: BLOCK.FOSSIL, min: 3, max: 20, chance: 0.007 },
  { type: BLOCK.IRON, min: 6, max: 24, chance: 0.012 },
  { type: BLOCK.AMETHYST, min: 8, max: 26, chance: 0.006 },
  { type: BLOCK.SILVER, min: 14, max: 30, chance: 0.007 },
  { type: BLOCK.GEODE, min: 15, max: 34, chance: 0.005, cluster: 2 },
  { type: BLOCK.GOLD, min: 19, max: 36, chance: 0.006 },
  { type: BLOCK.RUBY, min: 22, max: 36, chance: 0.004, cluster: 2 },
  { type: BLOCK.SULFUR, min: 24, max: 36, chance: 0.014 },
  { type: BLOCK.DIAMOND, min: 28, max: 36, chance: 0.003 },
];

export const UPGRADES = [
  { id: 'power', name: 'Pick Power', desc: 'Unlocks harder layers. Tool speed comes from the tool.', base: 150, growth: 2.55, max: 6, icon: '⛏' },
  { id: 'bag', name: 'Backpack Size', desc: '+10 material slots per level.', base: 120, growth: 2.5, max: 6, icon: '🎒' },
  { id: 'oxygen', name: 'Oxygen Tank', desc: '+25 max oxygen per level.', base: 140, growth: 2.55, max: 6, icon: '◍' },
  { id: 'heat', name: 'Heat Protection', desc: 'Pushes the heat zone deeper.', base: 180, growth: 2.6, max: 6, icon: '✷' },
  { id: 'boost', name: 'Jetpack Fuel', desc: 'Longer lift and a faster rope climb. Jet goes up, rope goes down.', base: 160, growth: 2.55, max: 6, icon: '↑' },
  { id: 'storage', name: 'Warehouse Storage', desc: '+150 storage per level.', base: 100, growth: 2.5, max: 6, icon: '▦' },
];

// Tools are bought and swapped at the bench. speed = dig rate multiplier,
// blast = extra blocks a charged swing breaks. Power still gates the layers.
export const TOOLS = [
  {
    id: 'shovel',
    name: 'Steel Shovel',
    tier: 1,
    cost: 0,
    speed: 1,
    blast: 0,
    icon: '◣',
    desc: 'Fast on soil. No blast — good for a straight shaft.',
  },
  {
    id: 'pick',
    name: 'Iron Pickaxe',
    tier: 2,
    cost: 650,
    speed: 1.4,
    blast: 1,
    icon: '⛏',
    desc: '+40% dig speed. Charged hit breaks 1 extra block.',
  },
  {
    id: 'drill',
    name: 'Power Drill',
    tier: 3,
    cost: 3200,
    speed: 1.9,
    blast: 3,
    icon: '◉',
    desc: '+90% dig speed. Charged hit breaks 3 extra blocks.',
  },
  {
    id: 'jack',
    name: 'Thermal Jack',
    tier: 4,
    cost: 11000,
    speed: 2.6,
    blast: 4,
    icon: '⚡',
    desc: '+160% dig speed. Charged hit clears a 4-block pocket.',
  },
];

export function toolById(id) {
  return TOOLS.find((t) => t.id === id) || null;
}

export const DEMAND_POOL = ['silver', 'gold', 'amethyst', 'ruby', 'diamond', 'geode', 'fossil'];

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
