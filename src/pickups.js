// Floating "you got this" icons. Each pickup is a DOM chip that pops at the
// block position and floats up, so the player always sees what they collected.
import * as THREE from 'three';
import { itemIcon } from './icons.js';

const MAX = 14;
const _v = new THREE.Vector3();

export class Pickups {
  constructor(layer) {
    this.layer = layer || document.getElementById('pickups');
    this.count = 0;
  }

  // world: THREE.Vector3 block centre, def: BLOCKS entry, count: amount.
  spawn(worldPos, def, count, camera, value = 0) {
    if (!this.layer || !def) return;
    camera.updateMatrixWorld();
    _v.copy(worldPos);
    _v.y += 0.55;
    _v.project(camera);
    if (_v.z > 1) return; // behind the camera

    const w = window.innerWidth;
    const h = window.innerHeight;
    const x = (_v.x * 0.5 + 0.5) * w;
    const y = (-_v.y * 0.5 + 0.5) * h;
    if (x < -80 || x > w + 80 || y < -60 || y > h + 60) return;

    const el = document.createElement('div');
    el.className = 'pickup' + (def.glow ? ' rare' : '') + (count > 1 ? ' multi' : '');
    el.style.left = Math.round(x) + 'px';
    el.style.top = Math.round(y) + 'px';
    el.style.setProperty('--drift', (Math.random() * 56 - 28).toFixed(1) + 'px');
    el.style.setProperty('--delay', (Math.random() * 0.045).toFixed(3) + 's');
    const price = value > 0 ? `<i>$${Math.round(value).toLocaleString('en-US')}</i>` : '';
    el.innerHTML = `<span class="pkRing"></span>
      <span class="pkIcon">${itemIcon(def.key)}</span>
      <span class="pkLine"><b>+${count} ${def.name}</b>${price}</span>`;

    this.layer.appendChild(el);
    this.count++;
    while (this.layer.children.length > MAX) {
      const first = this.layer.firstElementChild;
      if (!first || first === el) break;
      first.remove();
    }
    el.addEventListener('animationend', (e) => {
      if (e.animationName !== 'pkFloat') return;
      el.remove();
      this.count = Math.max(0, this.count - 1);
    });
  }

  clear() {
    if (this.layer) this.layer.textContent = '';
    this.count = 0;
  }
}
