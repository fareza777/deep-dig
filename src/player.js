import * as THREE from 'three';
import { clamp } from './util.js';

// Blocky miner with a full helmet and dark visor. No face details.
// Movement supports walking, jet boost and rope rappel/climb.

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
    this.breath = 0;
    this.climb = 0;
    this.squash = 0;
    this.twist = 0;
    this.rope = null;
    this.jetActive = false;
    this.colliders = [];
    this.onLand = null;
    this.onJet = null;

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
    this.torso = torso;
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.79, 0.12, 0.45), flat(0x2b3a4d));
    belt.position.y = 0.71;
    body.add(belt);
    // Chest light.
    const chestLamp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.06), new THREE.MeshBasicMaterial({ color: 0xfff0b8 }));
    chestLamp.position.set(0.18, 1.18, 0.215);
    body.add(chestLamp);

    // Backpack on the back.
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.5, 0.22), flat(0x7a5b32));
    pack.position.set(0, 1.06, -0.3);
    body.add(pack);
    const packStrap = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 0.03), flat(0x4c3a20));
    packStrap.position.set(0, 1.06, -0.42);
    body.add(packStrap);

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

    // Tool head changes with the drill power upgrade: shovel, pickaxe, drill.
    const tool = new THREE.Group();
    tool.position.set(0, -0.66, 0.09);
    tool.rotation.x = -0.16;
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.78, 0.07), flat(0x9a6b3a));
    handle.position.y = -0.14;
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.18), flat(0x2b3a4d));
    grip.position.y = 0.22;
    tool.add(handle, grip);

    const shovel = new THREE.Group();
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.09), flat(0xc4cbd2));
    blade.position.set(0, -0.62, 0.02);
    const bladeTip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.09), flat(0x9aa3ad));
    bladeTip.position.set(0, -0.82, 0.02);
    shovel.add(blade, bladeTip);

    const pick = new THREE.Group();
    const pickHead = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.1), flat(0xb9c2cc));
    pickHead.position.set(0, -0.72, 0.02);
    const pickSpikeA = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.09), flat(0x9aa3ad));
    pickSpikeA.position.set(-0.28, -0.76, 0.02);
    pickSpikeA.rotation.z = 0.42;
    const pickSpikeB = pickSpikeA.clone();
    pickSpikeB.position.x = 0.28;
    pickSpikeB.rotation.z = -0.42;
    pick.add(pickHead, pickSpikeA, pickSpikeB);

    const drill = new THREE.Group();
    const drillCollar = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.2), flat(0x5c6873));
    drillCollar.position.set(0, -0.66, 0.02);
    const bitGroup = new THREE.Group();
    bitGroup.position.set(0, -0.78, 0.02);
    const bit = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.52, 6), flat(0xd0d8e0));
    bit.position.y = -0.24;
    bit.rotation.x = Math.PI;
    const flute = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.026, 4, 8), flat(0xf2b019));
    flute.rotation.x = Math.PI / 2;
    flute.position.y = 0.02;
    bitGroup.add(bit, flute);
    drill.add(drillCollar, bitGroup);

    // Tier 4: heavy thermal jack. Chunky body, chisel and two grips.
    const jack = new THREE.Group();
    const jackBody = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.34, 0.26), flat(0x6d4ab5));
    jackBody.position.set(0, -0.6, 0.02);
    const jackCap = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.3), flat(0x3d2a6b));
    jackCap.position.set(0, -0.42, 0.02);
    const jackGrip = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.09, 0.12), flat(0xf2b019));
    jackGrip.position.set(0, -0.36, 0.04);
    const chisel = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.62, 4), flat(0xe4ecf4));
    chisel.position.set(0, -1.06, 0.02);
    chisel.rotation.x = Math.PI;
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.03, 4, 8), flat(0xff8a3c));
    coil.rotation.x = Math.PI / 2;
    coil.position.set(0, -0.84, 0.02);
    jack.add(jackBody, jackCap, jackGrip, chisel, coil);

    tool.add(shovel, pick, drill, jack);
    pick.visible = false;
    drill.visible = false;
    jack.visible = false;
    this.armR.add(tool);
    this.tool = tool;
    this.toolHeads = { shovel, pick, drill, jack };
    this.drillBit = bitGroup;
    this.toolTier = 1;
    this.drillSpin = 0;

    // Bright swipe flash at the impact point of each swing.
    const swipe = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 1.5),
      new THREE.MeshBasicMaterial({
        map: swipeTexture(),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    swipe.position.set(0, 0.86, 0.66);
    swipe.rotation.x = -0.45;
    swipe.visible = false;
    body.add(swipe);
    this.swipe = swipe;
    this.swipeFade = 0;
    this.struck = false;
    this.strikeCount = 0;
    this.swingPeriod = 0.52;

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

  setToolTier(tier) {
    const t = Math.max(1, Math.min(4, Math.floor(tier) || 1));
    this.swingPeriod = [0.52, 0.44, 0.36, 0.29][t - 1];
    if (t === this.toolTier) return;
    this.toolTier = t;
    this.toolHeads.shovel.visible = t === 1;
    this.toolHeads.pick.visible = t === 2;
    this.toolHeads.drill.visible = t === 3;
    this.toolHeads.jack.visible = t === 4;
  }

  teleport(x, y, z) {
    this.pos.set(x, y, z);
    this.vel.set(0, 0, 0);
    this.grounded = true;
    this.rope = null;
    this.sync();
  }

  currentDepth() {
    return Math.max(0, -this.pos.y);
  }

  update(dt, input, camYaw, maxFuel, fuelRef) {
    const onRope = Boolean(this.rope);
    const speed = onRope ? 3.3 : 5.1;
    const forward = new THREE.Vector3(-Math.sin(camYaw), 0, -Math.cos(camYaw));
    const right = new THREE.Vector3(Math.cos(camYaw), 0, -Math.sin(camYaw));
    const wish = new THREE.Vector3().addScaledVector(forward, input.moveY).addScaledVector(right, input.moveX);
    if (wish.lengthSq() > 1) wish.normalize();

    const accel = onRope ? 11 : this.grounded ? 18 : 9;
    this.vel.x += (wish.x * speed - this.vel.x) * Math.min(1, accel * dt);
    this.vel.z += (wish.z * speed - this.vel.z) * Math.min(1, accel * dt);

    const wasGrounded = this.grounded;
    const fallSpeed = this.vel.y;
    this.grounded = this.collides(this.pos.x, this.pos.y - 0.07, this.pos.z);

    this.jetActive = false;
    this.struck = false;

    if (onRope) {
      // Rope physics: slow rappel by default, SHIFT slides, SPACE climbs.
      const climbing = Boolean(input.jump);
      const sliding = Boolean(input.ropeDown);
      const targetVy = climbing ? 3.6 : sliding ? -5.4 : this.grounded ? 0 : -1.35;
      const rate = climbing || sliding ? 7 : this.grounded ? 14 : 4;
      this.vel.y += (targetVy - this.vel.y) * Math.min(1, rate * dt);
      this.vel.y = clamp(this.vel.y, -5.6, 3.8);
    } else {
      if (input.jump) {
        if (this.grounded) {
          this.vel.y = 7.4;
          this.grounded = false;
          input.jumped = true;
        } else if (fuelRef.value > 0) {
          this.vel.y = Math.min(this.vel.y + 52 * dt, 8.6);
          fuelRef.value = Math.max(0, fuelRef.value - dt);
          input.boosting = true;
          this.jetActive = true;
        }
      }
      this.vel.y -= 23 * dt;
      if (this.vel.y < -20) this.vel.y = -20;
    }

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

    // Landing punch + dust hook.
    if (!wasGrounded && this.grounded && fallSpeed < -5.5) {
      this.squash = clamp(-fallSpeed / 16, 0.2, 1);
      if (this.onLand) this.onLand(this.squash, this.pos);
    }

    // Recharge fuel on the ground.
    if (this.grounded && !input.jump) {
      fuelRef.value = Math.min(maxFuel, fuelRef.value + 2.4 * dt);
    }

    if (this.jetActive && this.onJet) this.onJet(this.pos);

    // Facing.
    const planar = Math.hypot(this.vel.x, this.vel.z);
    if (planar > 0.4) {
      const target = Math.atan2(this.vel.x, this.vel.z);
      let diff = target - this.facing;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.facing += diff * Math.min(1, 12 * dt);
    }

    this.animSpeed += (planar - this.animSpeed) * Math.min(1, 10 * dt);
    this.phase += dt * (3 + this.animSpeed * 1.7);
    this.breath += dt * 2.1;
    this.squash = Math.max(0, this.squash - dt * 4.6);

    const walkAmp = Math.min(1, this.animSpeed / 4) * 0.72;
    const swing = Math.sin(this.phase) * walkAmp;
    this.legL.rotation.x = swing;
    this.legR.rotation.x = -swing;
    this.armL.rotation.x = -swing * 0.8;
    this.armR.rotation.x = swing * 0.8;
    this.armL.rotation.z = 0;
    this.armR.rotation.z = 0;

    const idle = this.animSpeed < 0.45 ? Math.sin(this.breath) * 0.022 : 0;
    this.body.position.y = Math.abs(Math.sin(this.phase)) * 0.035 * Math.min(1, this.animSpeed / 4) + idle - this.squash * 0.06;
    this.body.position.z = 0;
    this.body.rotation.x = -Math.min(0.15, this.animSpeed * 0.026);
    this.body.scale.set(1 + this.squash * 0.13, 1 - this.squash * 0.2, 1 + this.squash * 0.13);

    let swingTwist = 0;

    if (onRope) {
      this.climb += dt * (input.jump || input.ropeDown ? 8.5 : 1.8);
      const c = Math.sin(this.climb);
      this.armL.rotation.x = -2.5 + c * 0.42;
      this.armR.rotation.x = -2.5 - c * 0.42;
      this.armL.rotation.z = 0.14;
      this.armR.rotation.z = -0.14;
      this.legL.rotation.x = 0.45 + c * 0.32;
      this.legR.rotation.x = 0.45 - c * 0.32;
      this.body.rotation.x = 0.06;
      this.body.position.y = c * 0.015;
    } else if (this.jetActive) {
      this.legL.rotation.x = 0.55;
      this.legR.rotation.x = 0.32;
      this.armL.rotation.x = 0.85;
      this.armR.rotation.x = 0.85;
      this.armL.rotation.z = 0.22;
      this.armR.rotation.z = -0.22;
    } else if (input.digging) {
      // Three-beat swing: raise, strike, recover. The strike frame fires one
      // debris burst and a swipe flash at the block.
      const prev = this.digSwing;
      this.digSwing += dt / this.swingPeriod;
      if (this.digSwing >= 1) this.digSwing -= 1;
      const p = this.digSwing;
      const ease = (v) => 1 - Math.pow(1 - clamp(v, 0, 1), 3);
      // Hand tools swing overhead; the drill and jack jab forward so the bit
      // never points up over the helmet.
      const startA = this.toolTier >= 3 ? -1.18 : -0.95;
      const topA = this.toolTier >= 3 ? -1.5 : -1.95;
      const hitA = this.toolTier >= 3 ? -0.38 : -0.55;
      let arm;
      let lean;
      if (p < 0.32) {
        arm = startA + (topA - startA) * ease(p / 0.32);
        lean = -0.06 + 0.09 * ease(p / 0.32);
        swingTwist = -0.15 * ease(p / 0.32);
      } else if (p < 0.46) {
        const k = ease((p - 0.32) / 0.14);
        arm = topA + (hitA - topA) * k;
        lean = 0.03 - 0.26 * k;
        swingTwist = -0.15 + 0.28 * k;
      } else {
        const k = ease((p - 0.46) / 0.54);
        arm = hitA + (startA - hitA) * k;
        lean = -0.23 + 0.17 * k;
        swingTwist = 0.13 - 0.28 * k;
      }
      // Crossing test that also holds at low frame rates, where one frame
      // can jump past the whole wind-up.
      if (prev < 0.32 && p >= 0.32) this.struck = true;
      this.armR.rotation.x = arm;
      this.armL.rotation.x = -0.52 + Math.sin(p * Math.PI) * 0.3;
      this.armR.rotation.z = 0.08 + Math.sin(p * Math.PI) * 0.06;
      this.body.rotation.x = lean;
      this.body.position.z = Math.max(0, -lean) * 0.22;
      const knee = Math.max(0, -lean) * 1.6;
      this.legL.rotation.x = 0.18 + knee * 0.35;
      this.legR.rotation.x = -0.14 - knee * 0.22;
      if (this.struck) {
        this.swipeFade = 1;
        this.strikeCount += 1;
      }
    } else {
      this.digSwing = this.digSwing > 0.01 && this.digSwing < 0.99 ? this.digSwing * 0.8 : 0;
    }

    // Swipe flash decays fast, then hides.
    this.swipeFade = Math.max(0, this.swipeFade - dt * 5.6);
    this.swipe.visible = this.swipeFade > 0.02;
    if (this.swipe.visible) {
      this.swipe.material.opacity = this.swipeFade * 0.8;
      const s = 0.65 + (1 - this.swipeFade) * 0.7;
      this.swipe.scale.set(s, s, s);
      this.swipe.rotation.z = (1 - this.swipeFade) * 0.9 - 0.45;
    }

    // Body twist: stored so sync() can add it to the facing angle.
    this.twist = swingTwist;

    // Drill bit spins while the tier 3 tool works. The jack pulses.
    this.drillSpin = input.digging ? Math.min(1, this.drillSpin + dt * 6) : Math.max(0, this.drillSpin - dt * 3);
    if (this.drillSpin > 0) {
      if (this.toolTier === 3) this.drillBit.rotation.y += dt * 26 * this.drillSpin;
      if (this.toolTier === 4) this.tool.rotation.x = -0.16 + Math.sin(this.digSwing * 60) * 0.05;
      else this.tool.rotation.x = -0.16;
    }

    this.sync();
  }

  sync() {
    this.group.position.copy(this.pos);
    this.body.rotation.y = this.facing + (this.twist || 0);
    this.shadow.position.y = 0.02 - (this.pos.y - Math.floor(this.pos.y));
    if (this.pos.y < -0.4) this.shadow.visible = false;
    else this.shadow.visible = true;
  }
}

// Ring-gradient texture for the swing flash.
function swipeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 8, 32, 32, 31);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.6, 'rgba(255,255,255,0.06)');
  g.addColorStop(0.82, 'rgba(255,246,214,0.75)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
