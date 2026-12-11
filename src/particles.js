import * as THREE from 'three';

// Two pools of instanced cubes: matte debris/dust and additive sparks.
// Everything is pooled so digging never allocates during play.

const MAX_DEBRIS = 340;
const MAX_GLOW = 220;
const GRAVITY = -19;

class Pool {
  constructor(scene, geometry, material, max) {
    this.max = max;
    this.mesh = new THREE.InstancedMesh(geometry, material, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = max;
    scene.add(this.mesh);

    this.items = [];
    this.cursor = 0;
    this.dummy = new THREE.Object3D();
    this.color = new THREE.Color();
    for (let i = 0; i < max; i++) {
      this.items.push({
        alive: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        size: 1,
        spin: new THREE.Vector3(),
        rot: new THREE.Euler(),
        grav: GRAVITY,
        drag: 0,
        grow: 0,
      });
      this.mesh.setColorAt(i, this.color.setHex(0xffffff));
      this.mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0));
    }
    this.mesh.instanceColor.needsUpdate = true;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  emit(cfg) {
    const idx = this.cursor;
    this.cursor = (this.cursor + 1) % this.max;
    const item = this.items[idx];
    item.alive = true;
    item.pos.copy(cfg.pos);
    item.vel.copy(cfg.vel);
    item.life = cfg.life;
    item.maxLife = cfg.life;
    item.size = cfg.size;
    item.spin.copy(cfg.spin);
    item.rot.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    item.grav = cfg.grav;
    item.drag = cfg.drag || 0;
    item.grow = cfg.grow || 0;
    this.color.setHex(cfg.color);
    this.color.multiplyScalar(cfg.tint === undefined ? 0.85 + Math.random() * 0.3 : cfg.tint);
    this.mesh.setColorAt(idx, this.color);
    this.mesh.instanceColor.needsUpdate = true;
    return item;
  }

  update(dt) {
    let dirty = false;
    for (let i = 0; i < this.max; i++) {
      const item = this.items[i];
      if (!item.alive) continue;
      item.life -= dt;
      if (item.life <= 0) {
        item.alive = false;
        this.mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0));
        dirty = true;
        continue;
      }
      item.vel.y += item.grav * dt;
      if (item.drag) item.vel.multiplyScalar(Math.max(0, 1 - item.drag * dt));
      item.pos.addScaledVector(item.vel, dt);
      item.rot.x += item.spin.x * dt;
      item.rot.y += item.spin.y * dt;
      item.rot.z += item.spin.z * dt;

      const age = 1 - item.life / item.maxLife;
      let scale = item.size * (0.4 + Math.min(1, age * 8) * 0.6);
      if (item.grow) scale *= 1 + age * item.grow;
      scale *= Math.min(1, item.life / 0.28);

      this.dummy.position.copy(item.pos);
      this.dummy.rotation.copy(item.rot);
      this.dummy.scale.setScalar(scale);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      dirty = true;
    }
    if (dirty) this.mesh.instanceMatrix.needsUpdate = true;
  }
}

const glowFor = (color) => {
  const c = new THREE.Color(color);
  c.lerp(new THREE.Color(0xffffff), 0.25);
  return c.getHex();
};

export class Particles {
  constructor(scene) {
    this.debris = new Pool(
      scene,
      new THREE.BoxGeometry(0.16, 0.16, 0.16),
      new THREE.MeshLambertMaterial({ flatShading: true }),
      MAX_DEBRIS
    );
    this.glow = new Pool(
      scene,
      new THREE.BoxGeometry(0.11, 0.11, 0.11),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }),
      MAX_GLOW
    );
    this.tmp = new THREE.Vector3();
  }

  // Hard chunks flying off a broken block.
  burst(x, y, z, color, count = 12, force = 1) {
    for (let i = 0; i < count; i++) {
      this.debris.emit({
        pos: this.tmp.set(x + (Math.random() - 0.5) * 0.8, y + (Math.random() - 0.5) * 0.7, z + (Math.random() - 0.5) * 0.8).clone(),
        vel: new THREE.Vector3((Math.random() - 0.5) * 5 * force, (1.8 + Math.random() * 3.4) * force, (Math.random() - 0.5) * 5 * force),
        life: 0.45 + Math.random() * 0.5,
        size: 0.7 + Math.random() * 0.9,
        spin: new THREE.Vector3(Math.random() * 8, Math.random() * 8, Math.random() * 8),
        grav: GRAVITY,
        color,
      });
    }
  }

  // Soft dust puff: landing, footsteps, rope slides.
  dust(x, y, z, color = 0xb9a98e, count = 8, force = 1, size = 1.1) {
    const tint = new THREE.Color(color).lerp(new THREE.Color(0xd9cdb6), 0.55).getHex();
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = (0.4 + Math.random() * 1.3) * force;
      this.debris.emit({
        pos: this.tmp.set(x + Math.cos(a) * 0.28, y + Math.random() * 0.12, z + Math.sin(a) * 0.28).clone(),
        vel: new THREE.Vector3(Math.cos(a) * s, 0.5 + Math.random() * 1.1, Math.sin(a) * s),
        life: 0.4 + Math.random() * 0.45,
        size: (0.5 + Math.random() * 0.5) * size,
        spin: new THREE.Vector3(Math.random() * 2, Math.random() * 2, Math.random() * 2),
        grav: -2.2,
        drag: 2.4,
        grow: 1.5,
        tint: 1,
        color: tint,
      });
    }
  }

  // Bright additive sparks for ore and gems.
  sparks(x, y, z, color, count = 14, force = 1) {
    const hot = glowFor(color);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = (1.4 + Math.random() * 4.2) * force;
      this.glow.emit({
        pos: this.tmp.set(x + (Math.random() - 0.5) * 0.6, y + (Math.random() - 0.5) * 0.5, z + (Math.random() - 0.5) * 0.6).clone(),
        vel: new THREE.Vector3(Math.cos(a) * s, 1.4 + Math.random() * 4.2 * force, Math.sin(a) * s),
        life: 0.32 + Math.random() * 0.5,
        size: 0.7 + Math.random() * 1.1,
        spin: new THREE.Vector3(Math.random() * 10, Math.random() * 10, Math.random() * 10),
        grav: -8,
        tint: 1,
        color: hot,
      });
    }
  }

  // Jet exhaust while boosting: hot puffs under the miner.
  jet(x, y, z, hot = 0xffb24a) {
    const a = Math.random() * Math.PI * 2;
    const s = 0.7 + Math.random() * 1.4;
    this.glow.emit({
      pos: this.tmp.set(x + Math.cos(a) * 0.18, y + 0.16, z + Math.sin(a) * 0.18).clone(),
      vel: new THREE.Vector3(Math.cos(a) * s * 0.4, -3.4 - Math.random() * 2.2, Math.sin(a) * s * 0.4),
      life: 0.2 + Math.random() * 0.22,
      size: 0.9 + Math.random() * 0.8,
      spin: new THREE.Vector3(2, 2, 2),
      grav: 4,
      tint: 1,
      color: hot,
    });
  }

  // Slow heat embers rising in the deepest layer.
  ember(x, y, z, color = 0xff7a2a) {
    this.glow.emit({
      pos: this.tmp.set(x + Math.random() * 0.8, y, z + Math.random() * 0.8).clone(),
      vel: new THREE.Vector3((Math.random() - 0.5) * 0.5, 0.6 + Math.random() * 1.2, (Math.random() - 0.5) * 0.5),
      life: 0.9 + Math.random() * 0.8,
      size: 0.5 + Math.random() * 0.6,
      spin: new THREE.Vector3(1, 1, 1),
      grav: 0.6,
      drag: 0.4,
      tint: 1,
      color: glowFor(color),
    });
  }

  update(dt) {
    this.debris.update(dt);
    this.glow.update(dt);
  }
}
