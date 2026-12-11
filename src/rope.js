// Rappel ropes. When the miner drops into a vertical shaft, a rope is anchored
// at the surface opening. Holding still gives a slow, controlled descent,
// SHIFT slides down faster and SPACE climbs back up.
import * as THREE from 'three';
import { DEPTH } from './data.js';

function ropeCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#c49a5d';
  ctx.fillRect(0, 0, 16, 32);
  ctx.strokeStyle = 'rgba(122, 82, 38, 0.62)';
  ctx.lineWidth = 3;
  for (let i = -32; i < 40; i += 9) {
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(16, i + 9);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255, 235, 190, 0.35)';
  ctx.lineWidth = 1;
  for (let i = -32; i < 40; i += 9) {
    ctx.beginPath();
    ctx.moveTo(0, i + 3);
    ctx.lineTo(16, i + 12);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const wood = new THREE.MeshLambertMaterial({ color: 0x9a6b3a, flatShading: true });
const iron = new THREE.MeshLambertMaterial({ color: 0x98a2ad, flatShading: true });

export class RopeSystem {
  constructor(scene, terrain) {
    this.terrain = terrain;
    this.group = new THREE.Group();
    this.group.name = 'ropes';
    scene.add(this.group);
    this.ropes = [];
    this.byColumn = new Map();
    this.current = null;
    this.limit = 2;
    this.limitHit = false;
    this.time = 0;
    this._tex = ropeCanvas();
    this._geo = new THREE.CylinderGeometry(0.043, 0.043, 1, 6, 1, true);
    this._knotGeo = new THREE.BoxGeometry(0.1, 0.13, 0.1);
    this._ringGeo = new THREE.TorusGeometry(0.1, 0.024, 5, 12);
  }

  columnOpen(x, z, bottomY) {
    const last = Math.floor(bottomY);
    for (let y = -1; y >= last; y--) {
      if (this.terrain.isSolid(x, y, z)) return false;
    }
    return true;
  }

  spawn(x, z) {
    const key = x + ':' + z;
    const found = this.byColumn.get(key);
    if (found) return found;

    if (this.ropes.length >= this.limit) {
      this.limitHit = true;
      return null;
    }

    const g = new THREE.Group();
    g.name = 'rope-' + key;
    g.position.set(x + 0.5, 0, z + 0.5);

    // Wooden A-frame at the shaft mouth.
    for (const dx of [-0.62, 0.62]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.0, 0.12), wood);
      post.position.set(dx, 0.5, 0);
      g.add(post);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.13, 0.15), wood);
    bar.position.set(0, 1.0, 0);
    g.add(bar);
    // Rope hangs near the shaft wall so it stays visible beside the miner.
    const ring = new THREE.Mesh(this._ringGeo, iron);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0.34, 0.9, 0);
    g.add(ring);

    const swing = new THREE.Group();
    swing.position.set(0.34, 0.9, 0);
    g.add(swing);

    const tex = this._tex.clone();
    tex.needsUpdate = true;
    tex.repeat.set(1, 3);
    const mat = new THREE.MeshLambertMaterial({ map: tex });
    const mesh = new THREE.Mesh(this._geo, mat);
    mesh.position.set(0, -0.4, 0);
    mesh.scale.y = 0.8;
    swing.add(mesh);

    const knot = new THREE.Mesh(this._knotGeo, wood);
    knot.position.set(0, -0.8, 0);
    swing.add(knot);

    this.group.add(g);

    const rope = {
      x,
      z,
      key,
      top: 0.9,
      bottom: -0.6,
      group: g,
      swing,
      mesh,
      knot,
      tex,
      mat,
      seed: Math.random() * 6.28,
    };
    this.ropes.push(rope);
    this.byColumn.set(key, rope);
    this.resize(rope);
    return rope;
  }

  remove(rope) {
    if (!rope) return;
    const i = this.ropes.indexOf(rope);
    if (i >= 0) this.ropes.splice(i, 1);
    this.byColumn.delete(rope.key);
    this.group.remove(rope.group);
    rope.tex.dispose();
    rope.mat.dispose();
    if (this.current === rope) this.current = null;
  }

  resize(rope) {
    const len = Math.max(0.5, rope.top - rope.bottom);
    rope.mesh.scale.y = len;
    rope.mesh.position.y = -len / 2;
    rope.knot.position.y = -len + 0.05;
    rope.tex.repeat.set(1, Math.max(1, len * 2.6));
  }

  clearAll() {
    while (this.ropes.length) this.remove(this.ropes[0]);
  }

  update(dt, player) {
    this.time += dt;
    this.limitHit = false;
    const px = Math.floor(player.pos.x);
    const pz = Math.floor(player.pos.z);
    const deep = player.pos.y < -0.55;
    const maxDepth = this.terrain.depth || DEPTH;

    // A shaft the player is standing in gets a rope the first time.
    if (deep && player.pos.y > -maxDepth && this.columnOpen(px, pz, player.pos.y)) {
      this.spawn(px, pz);
    }

    // Attach to the closest anchored rope, not only the current column.
    let best = null;
    if (deep) {
      let bestD = 0.95;
      for (const rope of this.ropes) {
        const dx = player.pos.x - (rope.x + 0.5);
        const dz = player.pos.z - (rope.z + 0.5);
        const d = Math.hypot(dx, dz);
        if (d > bestD) continue;
        if (player.pos.y > rope.top + 0.4) continue;
        if (player.pos.y < rope.bottom - 0.8) continue;
        bestD = d;
        best = rope;
      }
    }
    this.current = best;

    if (best) {
      const need = player.pos.y + 0.4;
      if (need < best.bottom) {
        best.bottom = Math.max(-maxDepth + 0.5, need);
        this.resize(best);
      }
    }

    for (const rope of this.ropes) {
      rope.swing.rotation.z = Math.sin(this.time * 1.15 + rope.seed) * 0.022;
      rope.swing.rotation.x = Math.cos(this.time * 0.9 + rope.seed) * 0.018;
    }
  }
}
