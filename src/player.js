import * as THREE from 'three';

// Blocky miner with a full helmet and dark visor. No face details.

function flat(color) {
  return new THREE.MeshLambertMaterial({ color, flatShading: true });
}

export class Player {
  constructor(scene, terrain) {
    this.terrain = terrain;
    this.pos = new THREE.Vector3(8, 0, 13.5);
    this.vel = new THREE.Vector3();
    this.radius = 0.29;
    this.height = 1.82;
    this.grounded = true;
    this.facing = Math.PI;
    this.phase = 0;
    this.animSpeed = 0;
    this.digSwing = 0;
    this.colliders = [];

    this.group = new THREE.Group();
    this.group.name = 'miner';
    scene.add(this.group);
    this.buildModel();
    this.sync();
  }

  buildModel() {
    const skin = 0xe0a878;
    const shirt = 0xe2622a;
    const sleeve = 0xc44f1f;
    const pants = 0x35455c;
    const glove = 0x3a2c22;
    const boot = 0x2b2018;
    const helmet = 0xf2b019;
    const helmetDark = 0xc98f0d;
    const visor = 0x17202b;

    const body = new THREE.Group();
    this.group.add(body);
    this.body = body;

    // Legs (pivot at hip).
    const makeLeg = (x) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, 0.66, 0);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.58, 0.32), flat(pants));
      leg.position.y = -0.29;
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.14, 0.4), flat(boot));
      shoe.position.set(0, -0.55, 0.03);
      pivot.add(leg, shoe);
      body.add(pivot);
      return pivot;
    };
    this.legL = makeLeg(-0.185);
    this.legR = makeLeg(0.185);

    // Torso.
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.68, 0.42), flat(shirt));
    torso.position.y = 1.03;
    body.add(torso);
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.79, 0.12, 0.45), flat(0x2b3a4d));
    belt.position.y = 0.71;
    body.add(belt);
    // Chest light.
    const chestLamp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.06), new THREE.MeshBasicMaterial({ color: 0xfff0b8 }));
    chestLamp.position.set(0.18, 1.18, 0.215);
    body.add(chestLamp);

    // Arms (pivot at shoulder).
    const makeArm = (x) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, 1.34, 0);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.66, 0.3), flat(sleeve));
      arm.position.y = -0.32;
      const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.32), flat(0xf2b019));
      cuff.position.y = -0.62;
      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 0.3), flat(glove));
      hand.position.y = -0.7;
      pivot.add(arm, cuff, hand);
      body.add(pivot);
      return pivot;
    };
    this.armL = makeArm(-0.53);
    this.armR = makeArm(0.53);

    // Head with helmet + visor. No eyes, no mouth.
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.52, 0.5), flat(skin));
    head.position.y = 1.63;
    body.add(head);
    const helmetCap = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.3, 0.6), flat(helmet));
    helmetCap.position.y = 1.84;
    body.add(helmetCap);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.09, 0.66), flat(helmetDark));
    brim.position.set(0, 1.72, 0.02);
    body.add(brim);
    const visorMesh = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.2, 0.06), flat(visor));
    visorMesh.position.set(0, 1.61, 0.26);
    body.add(visorMesh);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.08), new THREE.MeshBasicMaterial({ color: 0xfff3c4 }));
    lamp.position.set(0, 1.85, 0.31);
    body.add(lamp);

    // Helmet lamp: lights the tunnel when underground.
    this.lamp = new THREE.PointLight(0xffe0a8, 0, 9, 2);
    this.lamp.position.set(0, 1.9, 0.35);
    this.group.add(this.lamp);

    // Shovel held in the right hand, blade near the ground.
    const tool = new THREE.Group();
    tool.position.set(0, -0.66, 0.09);
    tool.rotation.x = -0.16;
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.78, 0.07), flat(0x9a6b3a));
    handle.position.y = -0.14;
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.18), flat(0x2b3a4d));
    grip.position.y = 0.22;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.09), flat(0xc4cbd2));
    blade.position.set(0, -0.62, 0.02);
    const bladeTip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.09), flat(0x9aa3ad));
    bladeTip.position.set(0, -0.82, 0.02);
    tool.add(handle, grip, blade, bladeTip);
    this.armR.add(tool);
    this.tool = tool;

    // Soft fake shadow.
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.46, 20),
      new THREE.MeshBasicMaterial({ color: 0x1a1206, transparent: true, opacity: 0.28, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    this.group.add(shadow);
    this.shadow = shadow;
  }

  collides(x, y, z) {
    const t = this.terrain;
    const r = this.radius;
    const h = this.height;
    const x0 = Math.floor(x - r);
    const x1 = Math.floor(x + r);
    const z0 = Math.floor(z - r);
    const z1 = Math.floor(z + r);
    const y0 = Math.floor(y + 0.08);
    const y1 = Math.floor(y + h);
    for (let bx = x0; bx <= x1; bx++) {
      for (let bz = z0; bz <= z1; bz++) {
        for (let by = y0; by <= y1; by++) {
          if (t.isSolid(bx, by, bz)) return true;
        }
      }
    }
    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      if (x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ && y + h > c.minY && y < c.maxY) {
        return true;
      }
    }
    return false;
  }

  teleport(x, y, z) {
    this.pos.set(x, y, z);
    this.vel.set(0, 0, 0);
    this.sync();
  }

  currentDepth() {
    return Math.max(0, -this.pos.y);
  }

  update(dt, input, camYaw, maxFuel, fuelRef) {
    const speed = 5.1;
    const forward = new THREE.Vector3(-Math.sin(camYaw), 0, -Math.cos(camYaw));
    const right = new THREE.Vector3(Math.cos(camYaw), 0, -Math.sin(camYaw));
    const wish = new THREE.Vector3()
      .addScaledVector(forward, input.moveY)
      .addScaledVector(right, input.moveX);
    if (wish.lengthSq() > 1) wish.normalize();

    const accel = this.grounded ? 18 : 9;
    this.vel.x += (wish.x * speed - this.vel.x) * Math.min(1, accel * dt);
    this.vel.z += (wish.z * speed - this.vel.z) * Math.min(1, accel * dt);

    const wasGrounded = this.grounded;
    this.grounded = this.collides(this.pos.x, this.pos.y - 0.07, this.pos.z);

    // Jump / jet boost.
    if (input.jump) {
      if (this.grounded) {
        this.vel.y = 7.4;
        this.grounded = false;
        input.jumped = true;
      } else if (fuelRef.value > 0) {
        this.vel.y = Math.min(this.vel.y + 52 * dt, 8.6);
        fuelRef.value = Math.max(0, fuelRef.value - dt);
        input.boosting = true;
      }
    }

    this.vel.y -= 23 * dt;
    if (this.vel.y < -20) this.vel.y = -20;

    // Axis-separated collision.
    const nx = this.pos.x + this.vel.x * dt;
    if (!this.collides(nx, this.pos.y, this.pos.z)) this.pos.x = nx;
    else this.vel.x = 0;

    const nz = this.pos.z + this.vel.z * dt;
    if (!this.collides(this.pos.x, this.pos.y, nz)) this.pos.z = nz;
    else this.vel.z = 0;

    const ny = this.pos.y + this.vel.y * dt;
    if (!this.collides(this.pos.x, ny, this.pos.z)) {
      this.pos.y = ny;
    } else {
      if (this.vel.y < 0) this.grounded = true;
      this.vel.y = 0;
    }

    // Safety: keep the miner inside the world.
    this.pos.x = Math.max(-24, Math.min(38, this.pos.x));
    this.pos.z = Math.max(-24, Math.min(36, this.pos.z));
    if (this.pos.y < -40) this.teleport(8, 0, 13.5);

    // Recharge fuel on the ground.
    if (this.grounded && !input.jump) {
      fuelRef.value = Math.min(maxFuel, fuelRef.value + 2.4 * dt);
    }
    void wasGrounded;

    // Facing + animation.
    const planar = Math.hypot(this.vel.x, this.vel.z);
    if (planar > 0.4) {
      const target = Math.atan2(this.vel.x, this.vel.z);
      let diff = target - this.facing;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.facing += diff * Math.min(1, 12 * dt);
    }
    this.animSpeed += (planar - this.animSpeed) * Math.min(1, 10 * dt);
    this.phase += dt * (3 + this.animSpeed * 1.6);
    const swing = Math.sin(this.phase) * Math.min(1, this.animSpeed / 4) * 0.7;
    this.legL.rotation.x = swing;
    this.legR.rotation.x = -swing;
    this.armL.rotation.x = -swing * 0.8;
    this.armR.rotation.x = swing * 0.8;

    if (input.digging) {
      this.digSwing += dt * 14;
      this.armR.rotation.x = -1.5 + Math.sin(this.digSwing) * 0.85;
      this.armL.rotation.x = -0.5 + Math.sin(this.digSwing + 0.6) * 0.3;
    } else {
      this.digSwing = 0;
    }

    if (input.boosting) {
      this.legL.rotation.x = -0.35;
      this.legR.rotation.x = 0.2;
    }

    this.sync();
  }

  sync() {
    this.group.position.copy(this.pos);
    this.body.rotation.y = this.facing;
    this.shadow.position.y = 0.02 - (this.pos.y - Math.floor(this.pos.y));
    if (this.pos.y < -0.4) this.shadow.visible = false;
    else this.shadow.visible = true;
  }
}
