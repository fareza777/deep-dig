// Flat blocky item icons drawn as inline SVG. No image files, no font glyphs.
import { blockByKey } from './data.js';

const hex = (n) => '#' + (n >>> 0).toString(16).padStart(6, '0');

function mix(n, target, t) {
  const r = Math.round(((n >> 16) & 255) * (1 - t) + target * t);
  const g = Math.round(((n >> 8) & 255) * (1 - t) + target * t);
  const b = Math.round((n & 255) * (1 - t) + target * t);
  return (r << 16) | (g << 8) | b;
}

const light = (n, t = 0.38) => mix(n, 255, t);
const dark = (n, t = 0.42) => mix(n, 0, t);
const mid = (n, t = 0.2) => mix(n, 255, t);

const ROCK = 'M5.5 21.5 7 12.8 13.6 6.6 22.8 7.4 28 15.2 24.6 25.4 12.2 26.8Z';
const ROCK_TOP = 'M7 12.8 13.6 6.6 22.8 7.4 19.6 13.2 12.6 14.6Z';
const ROCK_SIDE = 'M12.6 14.6 19.6 13.2 24.6 25.4 12.2 26.8Z';

function rockArt(base, grit = true) {
  const b = hex(base);
  const l = hex(light(base));
  const d = hex(dark(base));
  const s = hex(dark(base, 0.62));
  const bits = grit
    ? `<path d="M9.4 17.4 11.2 17.1 11.9 20 10 20.4Z" fill="${s}" opacity=".55"/>
       <path d="M15.8 18.6 18.4 18.2 18.9 21.4 16.1 21.8Z" fill="${s}" opacity=".42"/>
       <path d="M20.6 16.2 22.6 16.4 22.9 18.6 20.9 18.4Z" fill="${s}" opacity=".36"/>
       <path d="M13.4 9.2 15.4 8.8 15.9 10.8 13.8 11.2Z" fill="#fff" opacity=".3"/>`
    : '';
  return `<path d="${ROCK}" fill="${b}" stroke="${s}" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="${ROCK_TOP}" fill="${l}"/>
    <path d="${ROCK_SIDE}" fill="${d}" opacity=".42"/>
    ${bits}`;
}

function gemArt(base) {
  const b = hex(base);
  const l = hex(light(base, 0.45));
  const m = hex(mid(base));
  const d = hex(dark(base));
  const s = hex(dark(base, 0.65));
  return `<path d="M10 8 22 8 27 14.5 16 27 5 14.5Z" fill="${b}" stroke="${s}" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M10 8 16 8 14 14.5 5 14.5Z" fill="${l}"/>
    <path d="M16 8 22 8 27 14.5 18.5 14.5Z" fill="${m}"/>
    <path d="M14 14.5 18.5 14.5 16 27Z" fill="${d}" opacity=".38"/>
    <path d="M9.4 9.8 12.6 9.8 11.6 12.2 8.8 12.2Z" fill="#fff" opacity=".6"/>`;
}

function oreArt(base) {
  const ore = hex(base);
  const oreL = hex(light(base, 0.5));
  const oreD = hex(dark(base, 0.3));
  return `${rockArt(0x6d7683, false)}
    <path d="M9.5 12.2 14 9.3 19.8 10.8 23.5 15.4 21.2 21.8 14.8 23.4 10.1 19.8Z" fill="${oreD}"/>
    <path d="M9.5 12.2 14 9.3 19.8 10.8 17.2 15.4 12.4 16.3Z" fill="${oreL}"/>
    <path d="M12.4 16.3 17.2 15.4 21.2 21.8 14.8 23.4Z" fill="${ore}"/>
    <path d="M11.3 12.5 13.6 11.1 14.7 12.8 12.3 14.4Z" fill="#fff" opacity=".62"/>
    <path d="M18.4 17.6 20.2 17.2 20.9 19.4 19 20Z" fill="#fff" opacity=".3"/>`;
}

function crystalArt(base) {
  const b = hex(base);
  const l = hex(light(base, 0.5));
  const d = hex(dark(base));
  const s = hex(dark(base, 0.66));
  return `<path d="M9.6 26 10.8 11.4 14 5.4 16.6 11.6 15.8 26Z" fill="${d}" stroke="${s}" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M10.8 11.4 14 5.4 14.6 12.2 12.2 14.6Z" fill="${l}"/>
    <path d="M16 26 17.6 12.6 21.4 8.2 24 14.4 22.4 26Z" fill="${b}" stroke="${s}" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M17.6 12.6 21.4 8.2 21.8 14.2 19.2 16Z" fill="${l}"/>
    <path d="M6.6 26 8.4 17.4 11 14.4 12 20 11.4 26Z" fill="${b}" opacity=".85" stroke="${s}" stroke-width="1.2"/>`;
}

function geodeArt(base) {
  const b = hex(base);
  const l = hex(light(base, 0.5));
  const d = hex(dark(base));
  const s = hex(dark(base, 0.55));
  return `<circle cx="16" cy="17" r="11" fill="${d}" stroke="${s}" stroke-width="1.5"/>
    <circle cx="16" cy="17" r="8.2" fill="${b}"/>
    <path d="M16 8.8 18 14.6 16 25 14 14.6Z" fill="${l}" opacity=".85"/>
    <path d="M13.2 10.2 14.2 15.6 12.4 15.6Z" fill="#fff" opacity=".5"/>
    <circle cx="20.8" cy="12.4" r="1.5" fill="#fff" opacity=".55"/>
    <circle cx="11.6" cy="21" r="1.2" fill="#fff" opacity=".4"/>`;
}

function fossilArt() {
  return `<circle cx="16" cy="16" r="11" fill="#e4d5ae" stroke="#9c8657" stroke-width="1.5"/>
    <path d="M16 7.4a8.6 8.6 0 1 0 8.6 8.6" fill="none" stroke="#a8915f" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M16 11.2a4.8 4.8 0 1 0 4.8 4.8" fill="none" stroke="#8d7647" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M10.4 9.4 12.4 8 13.4 10.4 11.2 11.6Z" fill="#fff" opacity=".55"/>`;
}

function cacheArt() {
  return `<rect x="5" y="9" width="22" height="17" rx="2" fill="#b9812f" stroke="#5d3d12" stroke-width="1.6"/>
    <rect x="5" y="9" width="22" height="5" fill="#d9a54a"/>
    <path d="M5 18h22" stroke="#7d5227" stroke-width="2"/>
    <path d="M12 9v17M22 9v17" stroke="#7d5227" stroke-width="2" opacity=".7"/>
    <rect x="13" y="15.5" width="6" height="5" rx="1" fill="#ffd35c" stroke="#5d3d12" stroke-width="1.2"/>
    <path d="M8.4 10.6 11 10.6 11 12.4 8.4 12.4Z" fill="#fff" opacity=".4"/>`;
}

function gasArt(base) {
  return `${rockArt(base)}
    <circle cx="15" cy="14" r="4.4" fill="none" stroke="#c8ffd8" stroke-width="1.4" opacity=".65"/>
    <circle cx="22.5" cy="19" r="2.6" fill="none" stroke="#c8ffd8" stroke-width="1.2" opacity=".6"/>
    <circle cx="11.5" cy="22" r="1.7" fill="none" stroke="#e6ffee" stroke-width="1.1" opacity=".55"/>
    <circle cx="15" cy="13.4" r="1.5" fill="#e6ffee" opacity=".5"/>`;
}

function artFor(key, base) {
  switch (key) {
    case 'cache':
      return cacheArt();
    case 'gas':
      return gasArt(base);
    case 'copper':
    case 'iron':
    case 'silver':
    case 'gold':
      return oreArt(base);
    case 'amethyst':
    case 'ruby':
    case 'diamond':
      return gemArt(base);
    case 'coolant':
      return crystalArt(base);
    case 'sulfur':
      return crystalArt(base);
    case 'geode':
      return geodeArt(base);
    case 'fossil':
      return fossilArt();
    default:
      return rockArt(base);
  }
}

export function itemIcon(key, cls = '') {
  const def = blockByKey(key);
  if (!def) return '';
  return `<svg class="ic ${cls}" viewBox="0 0 32 32" aria-hidden="true" focusable="false">${artFor(
    key,
    def.color
  )}</svg>`;
}

// Polaroid-style chip used in lists and tooltips.
export function itemChip(key, cls = '') {
  return `<span class="itemChip ${cls}">${itemIcon(key)}</span>`;
}

export const DEMAND_KEYS = ['silver', 'gold', 'amethyst', 'ruby', 'diamond', 'geode', 'fossil'];
