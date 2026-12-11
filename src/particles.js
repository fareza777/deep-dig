import * as THREE from 'three';

// Small pooled instanced cubes for tactile dig particles.

const MAX = 260;

export class Particles {
  constructor(scene) {
    const geo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
    const mat = new THREE.MeshLambertMaterial({ vertexColors: false, flatShading: true });
    this.mesh = new THREE.InstancedMesh(geo, mat, MAX);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = MAX;
    scene.add(this.mesh);

    this.items = [];
    for (let i = 0; i < MAX; i++) {
      this.items.push({
        alive: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        size: 1,
        spin: new THREE.Vector3(),
        rot: new THREE.Euler(),
      });
      this.mesh.setColorAt(i, new THREE.Color(0xffffff));
      this.mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0));
    }
    this.mesh.instanceColor.needsUpdate = true;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.cursor = 0;
    this.dummy = new THREE.Object3D();
    this.color = new THREE.Color();
  }

  burst(x, y, z, color, count = 12, force = 1) {
    for (let i = 0; i < count; i++) {
      const idx = this.cursor;
      this.cursor = (this.cursor + 1) % MAX;
      const item = this.items[idx];
      item.alive = true;
      item.pos.set(x + (Math.random() - 0.5) * 0.8, y + (Math.random() - 0.5) * 0.7, z + (Math.random() - 0.5) * 0.8);
      item.vel.set(
        (Math.random() - 0.5) * 5 * force,
        (1.6 + Math.random() * 3.2) * force,
        (Math.random() - 0.5) * 5 * force
      );
      item.life = 0.5 + Math.random() * 0.5;
      item.maxLife = item.life;
      item.size = 0.7 + Math.random() * 0.9;
      item.spin.set(Math.random() * 8, Math.random() * 8, Math.random() * 8);
      item.rot.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      this.color.setHex(color);
      this.color.multiplyScalar(0.85 + Math.random() * 0.3);
      this.mesh.setColorAt(idx, this.color);
    }
    this.mesh.instanceColor.needsUpdate = true;
  }

  update(dt) {
    let dirty = false;
    for (let i = 0; i < MAX; i++) {
      const item = this.items[i];
      if (!item.alive) {
        if (item.life !== -1) {
          this.mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0));
          item.life = -1;
          dirty = true;
        }
        continue;
      }
      item.life -= dt;
      if (item.life <= 0) {
        item.alive = false;
        item.life = -1;
        this.mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0));
        dirty = true;
        continue;
      }
      item.vel.y -= 19 * dt;
      item.pos.addScaledVector(item.vel, dt);
      item.rot.x += item.spin.x * dt;
      item.rot.y += item.spin.y * dt;
      item.rot.z += item.spin.z * dt;
      const shrink = Math.min(1, item.life / item.maxLife);
      this.dummy.position.copy(item.pos);
      this.dummy.rotation.copy(item.rot);
      this.dummy.scale.setScalar(item.size * (0.5 + shrink * 0.7));
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      dirty = true;
    }
    if (dirty) this.mesh.instanceMatrix.needsUpdate = true;
  }
}
