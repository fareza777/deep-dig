import * as THREE from 'three';
import { clamp } from './util.js';

// Blocky Roblox-style miner with full mining helmet and glossy dark visor (strictly no face details).
// Features coyote-time + jump-buffering, momentum banking, jump stretch/landing squash,
// aim-tracking dig stances per tool tier, idle helmet sway, and dual flickering jetpack flames.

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
    this.coyoteTimer = 0;
    this.jumpBuffer = 0;
    this.prevJumpInput = false;
    this.facing = Math.PI;
    this.phase = 0;
    this.animSpeed = 0;
    this.digSwing = 0;
    this.breath = 0;
    this.climb = 0;
    this.squash = 0;
    this.stretch = 0;
    this.bank = 0;
    this.twist = 0;
    this.rope = null;
    this.jetActive = false;
    this.colliders = [];
    this.onLand = null;
    this.onJet = null;
    this.packPulse = 0;
    this.packBaseScale = new THREE.Vector3(1, 1, 1);

    this.group = new THREE.Group();
    this.group.name = 'miner';
    scene.add(this.group);
    this.buildModel();
    this.sync();
  }

  buildModel() {
    const skin = 0xe8b080;
    const shirt = 0xf06529;
    const sleeve = 0xd2521e;
    const pants = 0x354864;
    const glove = 0x3a2c22;
    const boot = 0x2b2018;
    const helmet = 0xffbe1a;
    const helmetDark = 0xd4950a;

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
    const chestLamp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.06), new THREE.MeshBasicMaterial({ color: 0xfff3ba }));
    chestLamp.position.set(0.18, 1.18, 0.215);
    body.add(chestLamp);

    // Visual Upgrade: Heat Shield shoulder pads (Heat Lv 2+).
    const shieldGroup = new THREE.Group();
    const shieldMat = new THREE.MeshStandardMaterial({ color: 0xd0dae4, roughness: 0.32, metalness: 0.6 });
    for (const sx of [-0.52, 0.52]) {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.38), shieldMat);
      pad.position.set(sx, 1.4, 0);
      shieldGroup.add(pad);
    }
    shieldGroup.visible = false;
    body.add(shieldGroup);
    this.rigShield = shieldGroup;

    // Backpack (scales & pulses on item collect/deposit).
    const packGroup = new THREE.Group();
    packGroup.position.set(0, 1.06, -0.3);
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.5, 0.24), flat(0x825e32));
    const packStrap = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.52, 0.04), flat(0xffbe1a));
    packStrap.position.set(0, 0, -0.13);
    const packTopRoll = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.14, 0.2), flat(0x5b4426));
    packTopRoll.position.set(0, 0.31, 0);
    packTopRoll.visible = false;
    packGroup.add(pack, packStrap, packTopRoll);
    body.add(packGroup);
    this.rigPack = packGroup;
    this.rigPackRoll = packTopRoll;

    // Twin O2 Cylinders (Oxygen Lv 2+).
    const o2Group = new THREE.Group();
    const tankMat = new THREE.MeshStandardMaterial({ color: 0x4cc7f0, roughness: 0.28, metalness: 0.5 });
    const tankCapMat = new THREE.MeshStandardMaterial({ color: 0xe6edf5, roughness: 0.25, metalness: 0.7 });
    for (const tx of [-0.34, 0.34]) {
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.44, 8), tankMat);
      cyl.position.set(tx, 1.06, -0.32);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.085, 0.08, 8), tankCapMat);
      cap.position.set(tx, 1.32, -0.32);
      o2Group.add(cyl, cap);
    }
    o2Group.visible = false;
    body.add(o2Group);
    this.rigO2 = o2Group;

    // Dual Jetpack Thrusters (Boost Lv 2+) + Physical Animated Exhaust Flame Cones.
    const jetGroup = new THREE.Group();
    const nozzleMat = new THREE.MeshStandardMaterial({ color: 0x4d5966, roughness: 0.35, metalness: 0.65 });
    const glowRingMat = new THREE.MeshBasicMaterial({ color: 0xffb24a });
    for (const jx of [-0.17, 0.17]) {
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.1, 0.22, 8), nozzleMat);
      nozzle.position.set(jx, 0.74, -0.34);
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 8), glowRingMat);
      ring.position.set(jx, 0.62, -0.34);
      jetGroup.add(nozzle, ring);
    }
    jetGroup.visible = false;
    body.add(jetGroup);
    this.rigJet = jetGroup;

    // Thruster flames (always active during jet lift, tucked under backpack nozzles).
    const flameGroup = new THREE.Group();
    const flameOuterMat = new THREE.MeshBasicMaterial({ color: 0xff9436, transparent: true, opacity: 0.88 });
    const flameInnerMat = new THREE.MeshBasicMaterial({ color: 0xfff2a8 });
    const makeFlame = (jx) => {
      const g = new THREE.Group();
      g.position.set(jx, 0.6, -0.34);
      const outer = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.56, 6), flameOuterMat);
      outer.rotation.x = Math.PI;
      outer.position.y = -0.28;
      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.34, 6), flameInnerMat);
      inner.rotation.x = Math.PI;
      inner.position.y = -0.17;
      g.add(outer, inner);
      flameGroup.add(g);
      return g;
    };
    this.jetFlameL = makeFlame(-0.17);
    this.jetFlameR = makeFlame(0.17);
    flameGroup.visible = false;
    body.add(flameGroup);
    this.jetFlames = flameGroup;

    // Arms (pivot at shoulder).
    const makeArm = (x) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, 1.34, 0);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.66, 0.3), flat(sleeve));
      arm.position.y = -0.32;
      const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.11, 0.32), flat(0xffbe1a));
      cuff.position.y = -0.62;
      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 0.3), flat(glove));
      hand.position.y = -0.7;
      pivot.add(arm, cuff, hand);
      body.add(pivot);
      return pivot;
    };
    this.armL = makeArm(-0.53);
    this.armR = makeArm(0.53);

    // Head Group pivoted at neck so helmet can subtly glance around when idle & look at blocks when digging!
    // Strictly full mining helmet + sleek glossy dark visor, NO eyes/nose/mouth.
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.38, 0);
    body.add(headGroup);
    this.headGroup = headGroup;

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.52, 0.5), flat(skin));
    head.position.y = 0.25;
    headGroup.add(head);
    const helmetCap = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.3, 0.6), flat(helmet));
    helmetCap.position.y = 0.46;
    headGroup.add(helmetCap);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.09, 0.66), flat(helmetDark));
    brim.position.set(0, 0.34, 0.02);
    headGroup.add(brim);
    const visorMat = new THREE.MeshStandardMaterial({ color: 0x142030, roughness: 0.14, metalness: 0.72 });
    const visorMesh = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.24, 0.07), visorMat);
    visorMesh.position.set(0, 0.22, 0.26);
    headGroup.add(visorMesh);
    this.visorMat = visorMat;

    const lampBezel = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.08), flat(0x3a4654));
    lampBezel.position.set(0, 0.48, 0.3);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.09), new THREE.MeshBasicMaterial({ color: 0xfff6cf }));
    lamp.position.set(0, 0.48, 0.32);
    headGroup.add(lampBezel, lamp);

    // Gentle underground headlamp lights (ramped smoothly only below depth 2.2m).
    this.lamp = new THREE.PointLight(0xffe7b8, 0, 14, 1.8);
    this.lamp.position.set(0, 1.9, 0.45);
    this.group.add(this.lamp);

    this.lampForward = new THREE.PointLight(0xfff0cc, 0, 11, 1.8);
    this.lampForward.position.set(0, 1.6, 1.5);
    body.add(this.lampForward);

    // Tool head changes with equipped tool tier.
    const tool = new THREE.Group();
    tool.position.set(0, -0.66, 0.09);
    tool.rotation.x = -0.16;
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.78, 0.07), flat(0x9a6b3a));
    handle.position.y = -0.14;
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.18), flat(0x2b3a4d));
    grip.position.y = 0.22;
    tool.add(handle, grip);

    const shovel = new THREE.Group();
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.09), flat(0xcbd4de));
    blade.position.set(0, -0.62, 0.02);
    const bladeTip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.09), flat(0x9aa3ad));
    bladeTip.position.set(0, -0.82, 0.02);
    shovel.add(blade, bladeTip);

    const pick = new THREE.Group();
    const pickHead = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.1), flat(0xc8d2dc));
    pickHead.position.set(0, -0.72, 0.02);
    const pickSpikeA = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.09), flat(0x9aa3ad));
    pickSpikeA.position.set(-0.28, -0.76, 0.02);
    pickSpikeA.rotation.z = 0.42;
    const pickSpikeB = pickSpikeA.clone();
    pickSpikeB.position.x = 0.28;
    pickSpikeB.rotation.z = -0.42;
    pick.add(pickHead, pickSpikeA, pickSpikeB);

    const drill = new THREE.Group();
    const drillCollar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.22), flat(0x52606e));
    drillCollar.position.set(0, -0.66, 0.02);
    const bitGroup = new THREE.Group();
    bitGroup.position.set(0, -0.78, 0.02);
    const bit = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.54, 6), flat(0xdbe4ed));
    bit.position.y = -0.24;
    bit.rotation.x = Math.PI;
    const flute = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.028, 4, 8), new THREE.MeshBasicMaterial({ color: 0x52f2f7 }));
    flute.rotation.x = Math.PI / 2;
    flute.position.y = 0.02;
    bitGroup.add(bit, flute);
    drill.add(drillCollar, bitGroup);

    const jack = new THREE.Group();
    const jackBody = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.34, 0.26), flat(0x754ec4));
    jackBody.position.set(0, -0.6, 0.02);
    const jackCap = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.3), flat(0x412c73));
    jackCap.position.set(0, -0.42, 0.02);
    const jackGrip = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.09, 0.12), flat(0xffbe1a));
    jackGrip.position.set(0, -0.36, 0.04);
    const chisel = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.62, 4), flat(0xebf2fa));
    chisel.position.set(0, -1.06, 0.02);
    chisel.rotation.x = Math.PI;
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.032, 4, 8), new THREE.MeshBasicMaterial({ color: 0xff9342 }));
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
    this.speedMul = 1;
    this.drillSpin = 0;

    // Bright swipe flash at the impact point of each swing.
    const swipe = new THREE.Mesh(
      new THREE.PlaneGeometry(1.45, 1.45),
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
    this.swingPeriod = 0.5;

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

  setRigUpgrades(upgrades) {
    if (!upgrades) return;
    const bagLv = upgrades.bag || 1;
    const scale = 1 + Math.min(4, bagLv - 1) * 0.08;
    this.packBaseScale.set(scale, scale, 1 + Math.min(4, bagLv - 1) * 0.12);
    this.rigPack.scale.copy(this.packBaseScale);
    this.rigPackRoll.visible = bagLv >= 3;
    this.rigO2.visible = (upgrades.oxygen || 1) >= 2;
    this.rigJet.visible = (upgrades.boost || 1) >= 2;
    this.rigShield.visible = (upgrades.heat || 1) >= 2;
    this.visorMat.color.setHex((upgrades.heat || 1) >= 3 ? 0x262218 : 0x142030);
  }

  pulsePack(amount = 0.28) {
    this.packPulse = clamp(amount, -0.35, 0.45);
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
    this.swingPeriod = [0.48, 0.42, 0.32, 0.26][t - 1];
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
    this.coyoteTimer = 0.13;
    this.rope = null;
    this.sync();
  }

  currentDepth() {
    return Math.max(0, -this.pos.y);
  }

  update(dt, input, camYaw, maxFuel, fuelRef) {
    const onRope = Boolean(this.rope);
    const speed = onRope ? 3.6 : 5.45 * (this.speedMul || 1);
    const forward = new THREE.Vector3(-Math.sin(camYaw), 0, -Math.cos(camYaw));
    const right = new THREE.Vector3(Math.cos(camYaw), 0, -Math.sin(camYaw));
    const wish = new THREE.Vector3().addScaledVector(forward, input.moveY).addScaledVector(right, input.moveX);
    if (wish.lengthSq() > 1) wish.normalize();

    const accel = onRope ? 12 : this.grounded ? 20 : 10.5;
    this.vel.x += (wish.x * speed - this.vel.x) * Math.min(1, accel * dt);
    this.vel.z += (wish.z * speed - this.vel.z) * Math.min(1, accel * dt);

    const wasGrounded = this.grounded;
    const fallSpeed = this.vel.y;
    this.grounded = this.collides(this.pos.x, this.pos.y - 0.07, this.pos.z);

    // Coyote time & jump buffer make jumping out of 1-block shafts snappy and effortless!
    if (this.grounded) this.coyoteTimer = 0.13;
    else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);

    const jumpPressed = Boolean(input.jump) && !this.prevJumpInput;
    this.prevJumpInput = Boolean(input.jump);
    if (jumpPressed) this.jumpBuffer = 0.13;
    else this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);

    this.jetActive = false;
    this.struck = false;

    if (onRope) {
      const climbing = Boolean(input.jump);
      const sliding = Boolean(input.ropeDown);
      const climbSpd = 4.0 + (this.climbBonus || 0);
      const targetVy = climbing ? climbSpd : sliding ? -6.0 : this.grounded ? 0 : -1.3;
      const rate = climbing || sliding ? 8 : this.grounded ? 15 : 4.5;
      this.vel.y += (targetVy - this.vel.y) * Math.min(1, rate * dt);
      this.vel.y = clamp(this.vel.y, -6.2, climbSpd + 0.4);
    } else {
      if ((this.jumpBuffer > 0 || (input.jump && this.grounded)) && this.coyoteTimer > 0) {
        this.vel.y = 7.85;
        this.grounded = false;
        this.coyoteTimer = 0;
        this.jumpBuffer = 0;
        this.stretch = 0.24;
        input.jumped = true;
      } else if (input.jump && !this.grounded && this.vel.y < 8.8 && fuelRef.value > 0) {
        this.vel.y = Math.min(this.vel.y + 54 * dt, 9.0);
        fuelRef.value = Math.max(0, fuelRef.value - dt);
        input.boosting = true;
        this.jetActive = true;
      }
      this.vel.y -= 23.5 * dt;
      if (this.vel.y < -20) this.vel.y = -20;
    }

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

    this.pos.x = Math.max(-24, Math.min(38, this.pos.x));
    this.pos.z = Math.max(-24, Math.min(36, this.pos.z));
    if (this.pos.y < -(this.terrain.depth + 4)) this.teleport(8, 0, 13.5);

    if (!wasGrounded && this.grounded && fallSpeed < -5.2) {
      this.squash = clamp(-fallSpeed / 15, 0.22, 1);
      if (this.onLand) this.onLand(this.squash, this.pos);
    }

    if (this.grounded && !input.jump) {
      fuelRef.value = Math.min(maxFuel, fuelRef.value + 2.7 * dt);
    }

    if (this.jetActive && this.onJet) this.onJet(this.pos);

    // Smooth facing: faces dug target block when actively digging, otherwise faces velocity with subtle turn bank!
    const planar = Math.hypot(this.vel.x, this.vel.z);
    let desiredFacing = this.facing;
    let aimPitch = 0;
    if (input.digging && input.aimPos) {
      const dx = input.aimPos.x - this.pos.x;
      const dz = input.aimPos.z - this.pos.z;
      const dy = input.aimPos.y - (this.pos.y + 1.15);
      const hd = Math.hypot(dx, dz);
      if (hd > 0.15) desiredFacing = Math.atan2(dx, dz);
      aimPitch = clamp(-Math.atan2(dy, Math.max(0.4, hd)), -0.45, 0.65);
    } else if (planar > 0.35) {
      desiredFacing = Math.atan2(this.vel.x, this.vel.z);
    }

    let diff = desiredFacing - this.facing;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const turnSpeed = input.digging ? 16 : 13;
    this.facing += diff * Math.min(1, turnSpeed * dt);

    // Subtle momentum banking on turns while running
    const targetBank = !input.digging && planar > 1.2 ? clamp(-diff * 0.24, -0.16, 0.16) : 0;
    this.bank += (targetBank - this.bank) * Math.min(1, 10 * dt);

    this.animSpeed += (planar - this.animSpeed) * Math.min(1, 11 * dt);
    this.phase += dt * (3.2 + this.animSpeed * 1.85);
    this.breath += dt * 2.2;
    this.squash = Math.max(0, this.squash - dt * 5.0);
    this.stretch = Math.max(0, this.stretch - dt * 4.5);

    if (Math.abs(this.packPulse) > 0.003) {
      this.packPulse *= Math.pow(0.0008, dt);
      const s = 1 + this.packPulse;
      this.rigPack.scale.set(
        this.packBaseScale.x * s,
        this.packBaseScale.y * (1 - this.packPulse * 0.4),
        this.packBaseScale.z * s
      );
    } else if (this.packPulse !== 0) {
      this.packPulse = 0;
      this.rigPack.scale.copy(this.packBaseScale);
    }

    // Crisp walk & airborne poses
    const walkAmp = Math.min(1, this.animSpeed / 4.2) * 0.78;
    const swing = Math.sin(this.phase) * walkAmp;
    this.legL.rotation.x = this.grounded ? swing : 0.35;
    this.legR.rotation.x = this.grounded ? -swing : -0.22;
    this.armL.rotation.x = this.grounded ? -swing * 0.85 : -0.35;
    this.armR.rotation.x = this.grounded ? swing * 0.85 : -0.25;
    this.armL.rotation.z = 0.04;
    this.armR.rotation.z = -0.04;

    const idle = this.animSpeed < 0.45 ? Math.sin(this.breath) * 0.025 : 0;
    const runBounce = this.grounded ? Math.abs(Math.sin(this.phase)) * 0.048 * Math.min(1, this.animSpeed / 4) : 0;
    this.body.position.y = runBounce + idle - this.squash * 0.07;
    this.body.position.z = 0;
    this.body.rotation.x = -Math.min(0.16, this.animSpeed * 0.028);
    this.body.rotation.z = this.bank;

    // Combined elastic stretch on jump + squash on land!
    const sx = 1 + this.squash * 0.16 - this.stretch * 0.36;
    const sy = 1 - this.squash * 0.22 + this.stretch * 0.85;
    this.body.scale.set(sx, sy, sx);

    // Head subtle idle glance & aim pitch
    const headTargetYaw = !input.digging && this.animSpeed < 0.4 ? Math.sin(this.breath * 0.55) * 0.14 : clamp(diff * 0.35, -0.35, 0.35);
    const headTargetPitch = input.digging ? aimPitch * 0.65 : !this.grounded ? clamp(-this.vel.y * 0.025, -0.2, 0.22) : 0;
    this.headGroup.rotation.y += (headTargetYaw - this.headGroup.rotation.y) * Math.min(1, 9 * dt);
    this.headGroup.rotation.x += (headTargetPitch - this.headGroup.rotation.x) * Math.min(1, 9 * dt);

    let swingTwist = 0;

    // Thruster flame cone flicker
    this.jetFlames.visible = this.jetActive;
    if (this.jetActive) {
      const fScale = 0.82 + Math.sin(this.breath * 28) * 0.24 + Math.random() * 0.16;
      this.jetFlameL.scale.set(1, fScale, 1);
      this.jetFlameR.scale.set(1, fScale * (0.9 + Math.random() * 0.2), 1);
    }

    if (onRope) {
      this.climb += dt * (input.jump || input.ropeDown ? 9.0 : 1.8);
      const c = Math.sin(this.climb);
      this.armL.rotation.x = -2.5 + c * 0.44;
      this.armR.rotation.x = -2.5 - c * 0.44;
      this.armL.rotation.z = 0.14;
      this.armR.rotation.z = -0.14;
      this.legL.rotation.x = 0.45 + c * 0.34;
      this.legR.rotation.x = 0.45 - c * 0.34;
      this.body.rotation.x = 0.08;
      this.body.position.y = c * 0.02;
    } else if (this.jetActive) {
      const hover = Math.sin(this.breath * 7) * 0.06;
      this.legL.rotation.x = 0.48 + hover;
      this.legR.rotation.x = 0.28 - hover;
      this.armL.rotation.x = 0.65;
      this.armR.rotation.x = 0.65;
      this.armL.rotation.z = 0.26;
      this.armR.rotation.z = -0.26;
      this.body.rotation.x = -0.14 - Math.min(0.12, this.animSpeed * 0.02);
    } else if (input.digging) {
      const prev = this.digSwing;
      this.digSwing += dt / this.swingPeriod;
      if (this.digSwing >= 1) this.digSwing -= 1;
      const p = this.digSwing;
      const ease = (v) => 1 - Math.pow(1 - clamp(v, 0, 1), 3);

      if (this.toolTier >= 3) {
        // Power Drill / Thermal Jack: braced industrial forward-thrust stance with rapid vibration!
        const thrust = Math.sin(p * Math.PI * 2);
        const vibe = Math.sin(p * Math.PI * 16) * (this.toolTier === 4 ? 0.065 : 0.032);
        this.armR.rotation.x = -1.12 + aimPitch * 0.5 + thrust * 0.16 + vibe;
        this.armL.rotation.x = -0.96 + aimPitch * 0.45 + thrust * 0.12;
        this.armR.rotation.z = 0.14;
        this.armL.rotation.z = -0.18;
        this.body.rotation.x = -0.12 - thrust * 0.07;
        this.body.position.z = 0.12 + thrust * 0.06;
        swingTwist = 0.08 + thrust * 0.05;
        if (prev < 0.25 && p >= 0.25) this.struck = true;
      } else {
        // Shovel (scoop) & Pickaxe (heroic overhead snap swing)!
        const startA = this.toolTier === 1 ? -0.78 : -1.02;
        const topA = this.toolTier === 1 ? -1.48 : -2.18;
        const hitA = (this.toolTier === 1 ? -0.28 : -0.46) + aimPitch * 0.35;
        let arm;
        let lean;
        if (p < 0.34) {
          const k = ease(p / 0.34);
          arm = startA + (topA - startA) * k;
          lean = -0.05 + 0.12 * k;
          swingTwist = -0.22 * k;
        } else if (p < 0.48) {
          const k = ease((p - 0.34) / 0.14);
          arm = topA + (hitA - topA) * k;
          lean = 0.07 - 0.32 * k;
          swingTwist = -0.22 + 0.42 * k;
        } else {
          const k = ease((p - 0.48) / 0.52);
          arm = hitA + (startA - hitA) * k;
          lean = -0.25 + 0.2 * k;
          swingTwist = 0.2 - 0.2 * k;
        }
        if (prev < 0.38 && p >= 0.38) this.struck = true;
        this.armR.rotation.x = arm;
        this.armL.rotation.x = -0.58 + Math.sin(p * Math.PI) * 0.36;
        this.armR.rotation.z = 0.1 + Math.sin(p * Math.PI) * 0.08;
        this.body.rotation.x = lean;
        this.body.position.z = Math.max(0, -lean) * 0.24;
        const knee = Math.max(0, -lean) * 1.5;
        this.legL.rotation.x = 0.2 + knee * 0.32;
        this.legR.rotation.x = -0.15 - knee * 0.24;
      }
      if (this.struck) {
        this.swipeFade = 1;
        this.strikeCount += 1;
      }
    } else {
      this.digSwing = this.digSwing > 0.01 && this.digSwing < 0.99 ? this.digSwing * 0.8 : 0;
    }

    this.swipeFade = Math.max(0, this.swipeFade - dt * 5.8);
    this.swipe.visible = this.swipeFade > 0.02;
    if (this.swipe.visible) {
      this.swipe.material.opacity = this.swipeFade * 0.78;
      const s = 0.62 + (1 - this.swipeFade) * 0.68;
      this.swipe.scale.set(s, s, s);
      this.swipe.rotation.z = (1 - this.swipeFade) * 0.9 - 0.45;
    }

    this.twist = swingTwist;

    this.drillSpin = input.digging ? Math.min(1, this.drillSpin + dt * 6) : Math.max(0, this.drillSpin - dt * 3);
    if (this.drillSpin > 0) {
      if (this.toolTier === 3) this.drillBit.rotation.y += dt * 30 * this.drillSpin;
      if (this.toolTier === 4) this.tool.rotation.x = -0.16 + Math.sin(this.digSwing * 64) * 0.06;
      else this.tool.rotation.x = -0.16;
    }

    this.sync();
  }

  sync() {
    this.group.position.copy(this.pos);
    this.body.rotation.y = this.facing + (this.twist || 0);
    this.shadow.position.y = 0.02 - (this.pos.y - Math.floor(this.pos.y));
    this.shadow.visible = this.pos.y >= -0.4;
  }
}

function swipeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 8, 32, 32, 31);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.6, 'rgba(255,255,255,0.08)');
  g.addColorStop(0.82, 'rgba(255,248,214,0.75)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
