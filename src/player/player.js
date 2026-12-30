import * as THREE from "three";
import {
  BLOCK,
  GRAVITY,
  TERMINAL_VELOCITY,
  JUMP_VELOCITY,
  WALK_SPEED,
  SPRINT_SPEED,
  SNEAK_SPEED,
  FLY_SPEED,
  FLY_SPRINT_SPEED,
  SWIM_SPEED,
  PLAYER_HEIGHT,
  PLAYER_SNEAK_HEIGHT,
  PLAYER_RADIUS,
  EYE_HEIGHT,
  SNEAK_EYE_HEIGHT,
  MAX_HEALTH,
  MAX_HUNGER,
  MAX_OXYGEN,
} from "../constants.js";
import { getDef, isSolid, isLiquid } from "../world/blocks.js";

function buildSteveModel(mobTextures = null) {
  const root = new THREE.Group();
  const box = (w, h, d, color, map = null) =>
    new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshLambertMaterial({ color: map ? 0xffffff : color, map: map || null })
    );

  const legL = new THREE.Group();
  legL.position.set(-0.12, 0.72, 0);
  const legLM = box(0.22, 0.72, 0.22, 0x2c3c8c, mobTextures?.stevePants);
  legLM.position.set(0, -0.36, 0);
  legL.add(legLM);

  const legR = new THREE.Group();
  legR.position.set(0.12, 0.72, 0);
  const legRM = box(0.22, 0.72, 0.22, 0x2c3c8c, mobTextures?.stevePants);
  legRM.position.set(0, -0.36, 0);
  legR.add(legRM);

  const torso = box(0.48, 0.72, 0.24, 0x169e9e, mobTextures?.steveShirt);
  torso.position.set(0, 1.08, 0);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.44, 0);
  const head = box(0.44, 0.44, 0.44, 0xd8a882, mobTextures?.steveSkin);
  head.position.set(0, 0.22, 0);
  const hair = box(0.46, 0.14, 0.46, 0x3b2618);
  hair.position.set(0, 0.39, 0);
  const eyeL = box(0.08, 0.06, 0.04, 0x26386e);
  eyeL.position.set(-0.1, 0.22, -0.22);
  const eyeR = box(0.08, 0.06, 0.04, 0x26386e);
  eyeR.position.set(0.1, 0.22, -0.22);
  headPivot.add(head, hair, eyeL, eyeR);

  const armL = new THREE.Group();
  armL.position.set(-0.35, 1.38, 0);
  const armLM = box(0.2, 0.68, 0.2, 0xd8a882, mobTextures?.steveSkin);
  armLM.position.set(0, -0.28, 0);
  const sleeveL = box(0.21, 0.22, 0.21, 0x169e9e, mobTextures?.steveShirt);
  sleeveL.position.set(0, -0.05, 0);
  armL.add(armLM, sleeveL);

  const armR = new THREE.Group();
  armR.position.set(0.35, 1.38, 0);
  const armRM = box(0.2, 0.68, 0.2, 0xd8a882, mobTextures?.steveSkin);
  armRM.position.set(0, -0.28, 0);
  const sleeveR = box(0.21, 0.22, 0.21, 0x169e9e, mobTextures?.steveShirt);
  sleeveR.position.set(0, -0.05, 0);
  armR.add(armRM, sleeveR);

  // 3D Armor overlays (hidden by default)
  const armorMat = (col) => new THREE.MeshLambertMaterial({ color: col });
  const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.49, 0.49), armorMat(0xffffff));
  helmet.position.set(0, 0.24, 0);
  helmet.visible = false;
  headPivot.add(helmet);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.74, 0.28), armorMat(0xffffff));
  chest.position.set(0, 1.08, 0);
  chest.visible = false;

  const legArmorL = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.45, 0.25), armorMat(0xffffff));
  legArmorL.position.set(0, -0.22, 0);
  legArmorL.visible = false;
  legL.add(legArmorL);

  const legArmorR = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.45, 0.25), armorMat(0xffffff));
  legArmorR.position.set(0, -0.22, 0);
  legArmorR.visible = false;
  legR.add(legArmorR);

  const bootL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.26), armorMat(0xffffff));
  bootL.position.set(0, -0.59, 0);
  bootL.visible = false;
  legL.add(bootL);

  const bootR = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.26), armorMat(0xffffff));
  bootR.position.set(0, -0.59, 0);
  bootR.visible = false;
  legR.add(bootR);

  root.add(legL, legR, torso, headPivot, armL, armR, chest);
  return { root, headPivot, legL, legR, armL, armR, armorMeshes: { helmet, chest, legArmorL, legArmorR, bootL, bootR } };
}

function buildExtrudedSpriteGroup(spriteCanvas) {
  const ctx = spriteCanvas.getContext("2d");
  const data = ctx.getImageData(0, 0, 16, 16).data;
  const group = new THREE.Group();
  const pxSize = 0.028;
  const geo = new THREE.BoxGeometry(pxSize, pxSize, pxSize * 1.4);

  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const idx = (y * 16 + x) * 4;
      const a = data[idx + 3];
      if (a < 100) continue;
      const col = (data[idx] << 16) | (data[idx + 1] << 8) | data[idx + 2];
      const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: col }));
      m.position.set((x - 7.5) * pxSize, (7.5 - y) * pxSize, 0);
      group.add(m);
    }
  }
  return group;
}

export class Player {
  constructor(scene, camera, world, atlas, sound) {
    this.scene = scene;
    this.camera = camera;
    this.world = world;
    this.atlas = atlas;
    this.sound = sound;

    this.pos = new THREE.Vector3(0.5, 45, 0.5);
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = 0;
    this.onGround = false;
    this.inWater = false;
    this.headUnderwater = false;
    this.inLava = false;
    this.onLadder = false;
    this.sneaking = false;
    this.sprinting = false;
    this.flying = false;

    this.mode = "survival"; // "survival" | "creative"
    this.health = MAX_HEALTH;
    this.hunger = MAX_HUNGER;
    this.saturation = 5.0;
    this.oxygen = MAX_OXYGEN;
    this.xp = 0;
    this.xpLevel = 0;
    this.onFireTimer = 0;
    this.portalTimer = 0;
    this.inPortal = false;
    this.spawnPoint = null;
    this.dead = false;

    this.cameraMode = 0; // 0 = 1st person, 1 = 3rd back, 2 = 3rd front
    this.fallPeakY = 0;
    this.bobPhase = 0;
    this.bobBlend = 0;
    this.visualEyeH = EYE_HEIGHT;
    this.stepSmoothY = 0;
    this.landDip = 0;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.prevSpaceDown = false;
    this.swayX = 0;
    this.swayY = 0;
    this.camDistSmooth = 3.8;
    this.stepAccum = 1.2;
    this.hurtTimer = 0;
    this.regenTimer = 0;
    this.starveTimer = 0;
    this.lavaTimer = 0;
    this.drownTimer = 0;
    this.swing = 0;
    this.lastSpaceTap = 0;
    this.lastWTap = 0;
    this.doubleTapSprint = false;

    // Eating & mining progress
    this.eatTimer = 0;
    this.eatMax = 1.1;
    this.miningTarget = null;
    this.miningProgress = 0;

    // Third-person Steve model
    this.steve = buildSteveModel(atlas.mobTextures);
    this.steve.root.visible = false;
    scene.add(this.steve.root);

    // First-person hand + held item group attached to camera
    this.handGroup = new THREE.Group();
    this.handGroup.position.set(0.46, -0.4, -0.68);
    camera.add(this.handGroup);
    this.heldMesh = null;
    this.heldItemId = -1;

    // Block highlight outline + crack overlay
    this.outline = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1.003, 1.003, 1.003)),
      new THREE.LineBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.55 })
    );
    this.outline.visible = false;
    scene.add(this.outline);

    this.crackMat = new THREE.MeshBasicMaterial({
      map: atlas.crackTextures[0],
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    this.crackMesh = new THREE.Mesh(new THREE.BoxGeometry(1.006, 1.006, 1.006), this.crackMat);
    this.crackMesh.visible = false;
    scene.add(this.crackMesh);

    this.updateHeldMesh(0);
  }

  respawn() {
    const sp = this.spawnPoint || this.world.getSpawnPoint();
    this.pos.set(sp.x, sp.y, sp.z);
    this.vel.set(0, 0, 0);
    this.health = MAX_HEALTH;
    this.hunger = MAX_HUNGER;
    this.saturation = 5.0;
    this.oxygen = MAX_OXYGEN;
    this.onFireTimer = 0;
    this.dead = false;
    this.fallPeakY = sp.y;
    this.hurtTimer = 0;
  }

  getXpNeeded() {
    const lvl = this.xpLevel;
    if (lvl >= 30) return 112 + (lvl - 30) * 9;
    if (lvl >= 15) return 37 + (lvl - 15) * 5;
    return 7 + lvl * 2;
  }

  getXpProgress() {
    return Math.min(1, this.xp / Math.max(1, this.getXpNeeded()));
  }

  addXp(amount) {
    this.xp += amount;
    while (this.xp >= this.getXpNeeded()) {
      this.xp -= this.getXpNeeded();
      this.xpLevel++;
    }
  }

  updateArmorVisuals(armorSlots) {
    const am = this.steve.armorMeshes;
    const setMesh = (mesh, item) => {
      if (!item) {
        mesh.visible = false;
      } else {
        mesh.visible = true;
        mesh.material.color.setHex(getDef(item.id).armor?.color || 0xffffff);
      }
    };
    setMesh(am.helmet, armorSlots[0]);
    setMesh(am.chest, armorSlots[1]);
    setMesh(am.legArmorL, armorSlots[2]);
    setMesh(am.legArmorR, armorSlots[2]);
    setMesh(am.bootL, armorSlots[3]);
    setMesh(am.bootR, armorSlots[3]);
  }

  updateHeldMesh(itemId) {
    if (itemId === this.heldItemId && this.heldMesh) return;
    this.heldItemId = itemId;
    if (this.heldMesh) {
      this.handGroup.remove(this.heldMesh);
      this.heldMesh = null;
    }

    if (!itemId) {
      const arm = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.18, 0.55),
        new THREE.MeshLambertMaterial({
          color: this.atlas.mobTextures?.steveSkin ? 0xffffff : 0xd8a882,
          map: this.atlas.mobTextures?.steveSkin || null,
        })
      );
      arm.position.set(0.06, -0.05, 0.05);
      arm.rotation.set(0.35, -0.35, 0);
      this.heldMesh = arm;
      this.handGroup.add(arm);
      return;
    }

    const def = getDef(itemId);
    if (def.isBlock) {
      const mkFaceMat = (tileName) => {
        const tile = this.atlas.tiles[tileName] || this.atlas.tiles.stone;
        const t = new THREE.CanvasTexture(tile);
        t.magFilter = THREE.NearestFilter;
        t.minFilter = THREE.NearestFilter;
        t.colorSpace = THREE.SRGBColorSpace;
        return new THREE.MeshLambertMaterial({
          map: t,
          transparent: !!def.transparent,
          alphaTest: def.transparent ? 0.45 : 0,
        });
      };
      const tex = def.textures || {};
      const sideM = mkFaceMat(tex.side || tex.all || "stone");
      const frontM = tex.front ? mkFaceMat(tex.front) : sideM;
      const topM = tex.top ? mkFaceMat(tex.top) : sideM;
      const botM = tex.bottom ? mkFaceMat(tex.bottom) : topM;
      // BoxGeometry material order: +X, -X, +Y, -Y, +Z, -Z
      const mats = [sideM, sideM, topM, botM, frontM, sideM];
      const cube = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.34), mats);
      cube.rotation.set(0.15, 0.65, 0);
      this.heldMesh = cube;
      this.handGroup.add(cube);
    } else {
      const sprite = this.atlas.icons._spriteCanvases?.[def.sprite];
      if (sprite) {
        const model = buildExtrudedSpriteGroup(sprite);
        model.rotation.set(-0.15, -0.95, 0.25);
        this.heldMesh = model;
        this.handGroup.add(model);
      }
    }
  }

  addMouseSway(dx, dy) {
    this.swayX = THREE.MathUtils.clamp(this.swayX + dx * 0.45, -0.09, 0.09);
    this.swayY = THREE.MathUtils.clamp(this.swayY + dy * 0.45, -0.09, 0.09);
  }

  collides(pos, height = PLAYER_HEIGHT) {
    const e = 0.001;
    const px0 = pos.x - PLAYER_RADIUS + e;
    const px1 = pos.x + PLAYER_RADIUS - e;
    const py0 = pos.y + e;
    const py1 = pos.y + height - e;
    const pz0 = pos.z - PLAYER_RADIUS + e;
    const pz1 = pos.z + PLAYER_RADIUS - e;
    const minX = Math.floor(px0);
    const maxX = Math.floor(px1);
    const minY = Math.floor(py0);
    const maxY = Math.floor(py1);
    const minZ = Math.floor(pz0);
    const maxZ = Math.floor(pz1);

    for (let x = minX; x <= maxX; x++) {
      for (let y = minY; y <= maxY; y++) {
        for (let z = minZ; z <= maxZ; z++) {
          const id = this.world.getBlock(x, y, z);
          if (id === BLOCK.DOOR_BOTTOM || id === BLOCK.DOOR_TOP) {
            if ((this.world.getMeta(x, y, z) & 4) !== 0) continue; // open door passable
          }
          if (id === BLOCK.OAK_SLAB || id === BLOCK.COBBLE_SLAB || id === BLOCK.BED_FOOT || id === BLOCK.BED_HEAD) {
            if (py0 >= y + 0.56) continue;
          }
          if (id === BLOCK.OAK_STAIRS || id === BLOCK.COBBLE_STAIRS) {
            if (py0 >= y + 0.52) {
              const dir = this.world.getMeta(x, y, z) & 3;
              let sx0 = 0, sx1 = 1, sz0 = 0, sz1 = 1;
              if (dir === 0) sz1 = 0.5;
              else if (dir === 1) sx0 = 0.5;
              else if (dir === 2) sz0 = 0.5;
              else sx1 = 0.5;
              const overlap = px1 > x + sx0 && px0 < x + sx1 && pz1 > z + sz0 && pz0 < z + sz1;
              if (!overlap) continue;
            }
          }
          if (isSolid(id)) return true;
        }
      }
    }
    // Fence 1.5-height barrier
    const footY = Math.floor(pos.y - 0.1);
    for (let x = minX; x <= maxX; x++) {
      for (let z = minZ; z <= maxZ; z++) {
        if (this.world.getBlock(x, footY, z) === BLOCK.OAK_FENCE && pos.y < footY + 1.48) {
          return true;
        }
      }
    }
    return false;
  }

  hasGroundSupport(pos) {
    const e = 0.001;
    const minX = Math.floor(pos.x - PLAYER_RADIUS + e);
    const maxX = Math.floor(pos.x + PLAYER_RADIUS - e);
    const y = Math.floor(pos.y - 0.12);
    const minZ = Math.floor(pos.z - PLAYER_RADIUS + e);
    const maxZ = Math.floor(pos.z + PLAYER_RADIUS - e);
    for (let x = minX; x <= maxX; x++) {
      for (let z = minZ; z <= maxZ; z++) {
        if (isSolid(this.world.getBlock(x, y, z))) return true;
      }
    }
    return false;
  }

  hurt(amount, knockDir = null, armorDefense = 0, bypassArmor = false) {
    if (this.mode === "creative" || this.dead || this.hurtTimer > 0) return false;
    const reduction = bypassArmor ? 0 : Math.min(20, armorDefense) / 25;
    const finalDmg = Math.max(1, Math.round(amount * (1 - reduction)));
    this.health = Math.max(0, this.health - finalDmg);
    this.hurtTimer = 0.45;
    if (knockDir) {
      this.vel.x += knockDir.x * 5.5;
      this.vel.z += knockDir.z * 5.5;
      this.vel.y = Math.max(this.vel.y, 4.0);
    }
    this.sound?.play("hurt");
    if (this.health <= 0) {
      this.dead = true;
    }
    return true;
  }

  addExhaustion(amount) {
    if (this.mode === "creative") return;
    if (this.saturation > 0) {
      this.saturation = Math.max(0, this.saturation - amount);
    } else {
      this.hunger = Math.max(0, this.hunger - amount);
    }
  }

  eatFood(foodDef) {
    this.hunger = Math.min(MAX_HUNGER, this.hunger + foodDef.hunger);
    this.saturation = Math.min(this.hunger, this.saturation + foodDef.saturation);
    this.sound?.play("eat");
  }

  update(dt, keys, settings) {
    if (this.dead) return;

    if (this.hurtTimer > 0) this.hurtTimer = Math.max(0, this.hurtTimer - dt);

    const legacySprint = !!settings.legacyShiftSprint;
    const sneakPressed = legacySprint ? !!keys.KeyC || !!keys.ControlLeft : !!keys.ShiftLeft || !!keys.ShiftRight;
    const fwd = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0);
    const strafe = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
    const sprintKey = legacySprint ? !!keys.ShiftLeft : !!keys.ControlLeft || !!keys.ControlRight;

    if (fwd <= 0) this.doubleTapSprint = false;
    this.sprinting = (sprintKey || this.doubleTapSprint) && fwd > 0 && !sneakPressed && (this.mode === "creative" || this.hunger > 6);
    this.sneaking = sneakPressed && !this.flying;

    const pH = this.sneaking ? PLAYER_SNEAK_HEIGHT : PLAYER_HEIGHT;
    const eyeH = this.sneaking ? SNEAK_EYE_HEIGHT : EYE_HEIGHT;

    // Check fluids & ladders
    const feetBlock = this.world.getBlock(this.pos.x, this.pos.y + 0.1, this.pos.z);
    const bodyBlock = this.world.getBlock(this.pos.x, this.pos.y + 0.9, this.pos.z);
    const eyeBlock = this.world.getBlock(this.pos.x, this.pos.y + eyeH, this.pos.z);

    this.inWater = feetBlock === BLOCK.WATER || bodyBlock === BLOCK.WATER;
    this.headUnderwater = eyeBlock === BLOCK.WATER;
    this.inLava = feetBlock === BLOCK.LAVA || bodyBlock === BLOCK.LAVA;
    this.onLadder = feetBlock === BLOCK.LADDER || bodyBlock === BLOCK.LADDER;
    this.inPortal = feetBlock === BLOCK.NETHER_PORTAL || bodyBlock === BLOCK.NETHER_PORTAL;

    // Oxygen / Drowning / Lava / Fire / Cactus
    if (this.headUnderwater && this.mode === "survival") {
      this.oxygen = Math.max(0, this.oxygen - dt * 20);
      if (this.oxygen <= 0) {
        this.drownTimer += dt;
        if (this.drownTimer >= 1.0) {
          this.drownTimer = 0;
          this.hurt(2, null, 0, true);
        }
      }
    } else {
      this.oxygen = Math.min(MAX_OXYGEN, this.oxygen + dt * 80);
      this.drownTimer = 0;
    }

    if (this.inWater) {
      this.onFireTimer = 0;
    } else if (this.inLava && this.mode === "survival") {
      this.onFireTimer = 4.5;
      this.lavaTimer += dt;
      if (this.lavaTimer >= 0.45) {
        this.lavaTimer = 0;
        this.hurt(4, null, 0, false);
      }
    } else if (this.onFireTimer > 0 && this.mode === "survival") {
      this.onFireTimer -= dt;
      this.lavaTimer += dt;
      if (this.lavaTimer >= 0.95) {
        this.lavaTimer = 0;
        this.hurt(1, null, 0, false);
      }
    }

    // Cactus contact damage
    if (this.mode === "survival") {
      const nearCactus =
        this.world.getBlock(this.pos.x + 0.35, this.pos.y + 0.5, this.pos.z) === BLOCK.CACTUS ||
        this.world.getBlock(this.pos.x - 0.35, this.pos.y + 0.5, this.pos.z) === BLOCK.CACTUS ||
        this.world.getBlock(this.pos.x, this.pos.y + 0.5, this.pos.z + 0.35) === BLOCK.CACTUS ||
        this.world.getBlock(this.pos.x, this.pos.y + 0.5, this.pos.z - 0.35) === BLOCK.CACTUS;
      if (nearCactus) this.hurt(1);
    }

    // Horizontal Movement (responsive ground accel/decel + smooth step-up)
    const iceBelow = this.world.getBlock(this.pos.x, this.pos.y - 0.2, this.pos.z) === BLOCK.ICE;
    let moveSpeed = WALK_SPEED;
    if (this.flying) moveSpeed = this.sprinting ? FLY_SPRINT_SPEED : FLY_SPEED;
    else if (this.inWater) moveSpeed = SWIM_SPEED;
    else if (this.sneaking) moveSpeed = SNEAK_SPEED;
    else if (this.sprinting) moveSpeed = SPRINT_SPEED;

    let mx = -Math.sin(this.yaw) * fwd + Math.cos(this.yaw) * strafe;
    let mz = -Math.cos(this.yaw) * fwd - Math.sin(this.yaw) * strafe;
    const mag = Math.hypot(mx, mz);
    if (mag > 0) {
      mx = (mx / mag) * moveSpeed;
      mz = (mz / mag) * moveSpeed;
    }

    const rate =
      mag > 0
        ? this.flying ? 14 : iceBelow ? 3.2 : this.onGround ? 20 : 7.5
        : this.flying ? 10 : iceBelow ? 1.8 : this.onGround ? 26 : 3.5;
    const blend = 1 - Math.exp(-rate * dt);
    this.vel.x = THREE.MathUtils.lerp(this.vel.x, mx, blend);
    this.vel.z = THREE.MathUtils.lerp(this.vel.z, mz, blend);
    if (mag === 0 && Math.hypot(this.vel.x, this.vel.z) < 0.02) {
      this.vel.x = 0;
      this.vel.z = 0;
    }

    const tryStep = (oldVal, axis) => {
      if ((this.onGround || this.coyoteTimer > 0) && !this.sneaking) {
        const savedY = this.pos.y;
        this.pos.y += 0.57;
        if (!this.collides(this.pos, pH)) {
          const snapDown = this.pos.y;
          this.pos.y = savedY + 0.52;
          if (this.collides(this.pos, pH)) this.pos.y = snapDown;
          this.stepSmoothY -= this.pos.y - savedY;
          return true;
        }
        this.pos.y = savedY;
      }
      this.pos[axis] = oldVal;
      this.vel[axis] = 0;
      return false;
    };

    const moveAxis = (axis, delta) => {
      const steps = Math.max(1, Math.ceil(Math.abs(delta) / 0.14));
      const inc = delta / steps;
      for (let s = 0; s < steps; s++) {
        const prev = this.pos[axis];
        this.pos[axis] += inc;
        if (this.collides(this.pos, pH)) {
          if (!tryStep(prev, axis)) break;
        } else if (this.sneaking && this.onGround && !this.hasGroundSupport(this.pos)) {
          this.pos[axis] = prev;
          this.vel[axis] = 0;
          break;
        }
      }
    };

    const startX = this.pos.x;
    const startZ = this.pos.z;
    moveAxis("x", this.vel.x * dt);
    moveAxis("z", this.vel.z * dt);

    // Coyote & Jump Input Buffer
    const spaceDown = !!keys.Space;
    if (spaceDown && !this.prevSpaceDown) {
      this.jumpBufferTimer = 0.12;
    } else if (spaceDown && this.onGround) {
      this.jumpBufferTimer = Math.max(this.jumpBufferTimer, 0.06);
    }
    this.prevSpaceDown = spaceDown;
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    if (this.onGround) this.coyoteTimer = 0.09;
    else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);

    // Vertical Movement
    if (this.flying) {
      const up = (spaceDown ? 1 : 0) - (sneakPressed ? 1 : 0);
      this.vel.y = THREE.MathUtils.lerp(this.vel.y, up * FLY_SPEED * 0.8, 1 - Math.exp(-12 * dt));
    } else if (this.onLadder) {
      if (spaceDown || fwd > 0) this.vel.y = 4.0;
      else if (sneakPressed) this.vel.y = 0;
      else this.vel.y = -2.2;
      this.fallPeakY = this.pos.y;
    } else if (this.inWater) {
      if (spaceDown) this.vel.y = Math.min(4.4, this.vel.y + 18 * dt);
      else this.vel.y = Math.max(-2.8, this.vel.y - 8 * dt);
      this.fallPeakY = this.pos.y;
    } else {
      this.vel.y = Math.max(TERMINAL_VELOCITY, this.vel.y - GRAVITY * dt);
      if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
        this.vel.y = JUMP_VELOCITY;
        this.onGround = false;
        this.jumpBufferTimer = 0;
        this.coyoteTimer = 0;
        this.addExhaustion(this.sprinting ? 0.18 : 0.05);
      }
    }

    const oldY = this.pos.y;
    this.pos.y += this.vel.y * dt;
    if (this.vel.y > 0) this.fallPeakY = Math.max(this.fallPeakY, this.pos.y);

    this.onGround = false;
    if (this.collides(this.pos, pH)) {
      if (this.vel.y < 0) {
        if (this.vel.y < -4.2 && !this.inWater) {
          this.landDip = Math.min(0.14, Math.abs(this.vel.y) * 0.011);
        }
        this.onGround = true;
        const baseCell = Math.floor(this.pos.y);
        const footBlk = this.world.getBlock(this.pos.x, baseCell, this.pos.z);
        const isHalf =
          footBlk === BLOCK.OAK_SLAB ||
          footBlk === BLOCK.COBBLE_SLAB ||
          footBlk === BLOCK.OAK_STAIRS ||
          footBlk === BLOCK.COBBLE_STAIRS ||
          footBlk === BLOCK.BED_FOOT ||
          footBlk === BLOCK.BED_HEAD;
        const candidateY = baseCell + (isHalf ? 0.56 : 1.0);
        this.pos.y = candidateY;
        if (this.collides(this.pos, pH)) {
          this.pos.y = baseCell + 1.0;
          if (this.collides(this.pos, pH)) this.pos.y = oldY;
        }
        if (this.flying && this.mode === "creative") this.flying = false;

        // Fall damage
        const fallDist = this.fallPeakY - this.pos.y;
        if (!this.inWater && !this.flying && fallDist > 3.4 && this.mode === "survival") {
          this.hurt(Math.floor(fallDist - 3), null, 0, true);
        }
        this.fallPeakY = this.pos.y;
      } else {
        this.pos.y = oldY;
      }
      this.vel.y = 0;
    } else if (this.onGround || this.vel.y >= 0) {
      this.fallPeakY = Math.max(this.fallPeakY, this.pos.y);
    }

    // Void check
    if (this.pos.y < -24) {
      if (this.mode === "survival") this.hurt(20, null, 0, true);
      else this.respawn();
    }

    // Exhaustion & Natural Regen / Starvation
    const horizDist = Math.hypot(this.pos.x - startX, this.pos.z - startZ);
    if (this.mode === "survival" && horizDist > 0) {
      this.addExhaustion(horizDist * (this.sprinting ? 0.08 : 0.01));
    }
    if (this.mode === "survival") {
      if (this.hunger >= 18 && this.health < MAX_HEALTH) {
        this.regenTimer += dt;
        if (this.regenTimer >= 3.2) {
          this.regenTimer = 0;
          this.health = Math.min(MAX_HEALTH, this.health + 1);
          this.addExhaustion(0.8);
        }
      } else {
        this.regenTimer = 0;
      }
      if (this.hunger <= 0) {
        this.starveTimer += dt;
        if (this.starveTimer >= 4.0 && this.health > 1) {
          this.starveTimer = 0;
          this.hurt(1);
        }
      }
    }

    // Footstep Audio & Smooth Damped View Bobbing
    const speed = Math.hypot(this.vel.x, this.vel.z);
    const movingOnGround = (fwd !== 0 || strafe !== 0) && speed > 0.35 && (this.onGround || this.inWater);
    this.bobBlend += ((movingOnGround ? 1 : 0) - this.bobBlend) * (1 - Math.exp(-12 * dt));
    if (movingOnGround) {
      this.bobPhase += dt * (this.sprinting ? 12.6 : 9.4) * Math.min(1.25, speed / WALK_SPEED);
      this.stepAccum += speed * dt;
      if (this.stepAccum >= 1.75) {
        this.stepAccum = 0;
        const under = this.world.getBlock(this.pos.x, this.pos.y - 0.3, this.pos.z);
        const sg = this.inWater ? "water" : getDef(under).soundGroup || "stone";
        this.sound?.playStep(sg);
      }
    } else if (this.bobBlend < 0.05) {
      this.stepAccum = 1.2;
    }

    // Smooth Eye Height, Step Glide, Landing Dip & Hand Inertia
    this.visualEyeH += (eyeH - this.visualEyeH) * (1 - Math.exp(-16 * dt));
    this.stepSmoothY *= Math.exp(-18 * dt);
    if (Math.abs(this.stepSmoothY) < 0.002) this.stepSmoothY = 0;
    this.landDip *= Math.exp(-16 * dt);
    this.swayX *= Math.exp(-14 * dt);
    this.swayY *= Math.exp(-14 * dt);

    // Camera FOV sprint kick & Camera Positioning (1st vs 3rd Person)
    const baseFov = settings.fov || 75;
    const fovDelta = this.sprinting ? (this.flying ? 12 : 8.5) : this.headUnderwater ? -5 : 0;
    const targetFov = baseFov + fovDelta;
    if (Math.abs(this.camera.fov - targetFov) > 0.08) {
      this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-11 * dt));
      this.camera.updateProjectionMatrix();
    }

    const hurtTilt = this.hurtTimer > 0 ? Math.sin(this.hurtTimer * 20) * 0.08 : 0;
    const bobV = Math.sin(this.bobPhase * 2) * 0.036 * this.bobBlend;
    const bobH = Math.cos(this.bobPhase) * 0.022 * this.bobBlend;
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);
    const eyePos = new THREE.Vector3(
      this.pos.x + (this.cameraMode === 0 ? rightX * bobH : 0),
      this.pos.y + this.visualEyeH + this.stepSmoothY - this.landDip + (this.cameraMode === 0 ? bobV : 0),
      this.pos.z + (this.cameraMode === 0 ? rightZ * bobH : 0)
    );

    if (this.cameraMode === 0) {
      this.steve.root.visible = false;
      this.handGroup.visible = true;
      this.camera.position.copy(eyePos);
      this.camera.rotation.set(this.pitch, this.yaw, hurtTilt, "YXZ");
    } else {
      this.steve.root.visible = true;
      this.handGroup.visible = false;
      const dirMult = this.cameraMode === 1 ? 1 : -1;
      const forward = new THREE.Vector3(
        -Math.sin(this.yaw) * Math.cos(this.pitch),
        Math.sin(this.pitch),
        -Math.cos(this.yaw) * Math.cos(this.pitch)
      );
      let targetDist = 3.8;
      // Pull camera in smoothly if obstructed by blocks
      const hit = this.world.raycast(eyePos, forward.clone().multiplyScalar(-dirMult), targetDist);
      if (hit) targetDist = Math.max(0.65, hit.distance - 0.3);
      this.camDistSmooth += (targetDist - this.camDistSmooth) * (1 - Math.exp(-18 * dt));

      this.camera.position.copy(eyePos).addScaledVector(forward, -dirMult * this.camDistSmooth);
      if (this.cameraMode === 1) {
        this.camera.rotation.set(this.pitch, this.yaw, hurtTilt, "YXZ");
      } else {
        this.camera.lookAt(eyePos);
      }
    }

    // Animate Steve 3rd person model
    this.steve.root.position.set(this.pos.x, this.pos.y + this.stepSmoothY * 0.5, this.pos.z);
    this.steve.root.rotation.y = this.yaw;
    this.steve.headPivot.rotation.x = this.pitch;
    const limbSwing = Math.sin(this.bobPhase) * Math.min(0.68, speed * 0.14) * Math.max(0.25, this.bobBlend);
    const swingArc = Math.sin(this.swing * Math.PI);
    this.steve.legL.rotation.x = limbSwing;
    this.steve.legR.rotation.x = -limbSwing;
    this.steve.armL.rotation.x = -limbSwing;
    this.steve.armR.rotation.x = limbSwing - swingArc * 1.45;

    // Animate First-Person Hand with Swing Arc & Mouse Sway
    this.swing = Math.max(0, this.swing - dt * 4.4);
    const eatDrop = this.eatTimer > 0 ? Math.sin(this.eatTimer * 28) * 0.04 - 0.08 : 0;
    const handBobX = Math.cos(this.bobPhase) * 0.022 * this.bobBlend;
    const handBobY = Math.abs(Math.sin(this.bobPhase)) * 0.024 * this.bobBlend;
    this.handGroup.position.set(
      0.46 + handBobX - this.swayX - swingArc * 0.14,
      -0.4 + handBobY - this.swayY - this.landDip * 0.35 - swingArc * 0.12 + eatDrop,
      -0.68 - swingArc * 0.18
    );
    this.handGroup.rotation.set(0.1 - swingArc * 0.9 - this.swayY * 0.6, -this.swayX * 0.8, swingArc * 0.25);
  }
}
