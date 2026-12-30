import * as THREE from "three";
import { BLOCK, ITEM, WORLD_HEIGHT, GRAVITY } from "../constants.js";
import { getDef, isSolid, isLiquid } from "../world/blocks.js";

const boxGeo = new THREE.BoxGeometry(1, 1, 1);

let _shadowTex = null;
function getShadowTexture() {
  if (_shadowTex) return _shadowTex;
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext("2d");
  const img = ctx.createImageData(16, 16);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const dist = Math.hypot(x - 7.5, y - 7.5) / 7.5;
      const a = dist >= 1 ? 0 : Math.round(Math.pow(1 - dist, 1.6) * 145);
      const idx = (y * 16 + x) * 4;
      img.data[idx] = 0;
      img.data[idx + 1] = 0;
      img.data[idx + 2] = 0;
      img.data[idx + 3] = a;
    }
  }
  ctx.putImageData(img, 0, 0);
  _shadowTex = new THREE.CanvasTexture(c);
  _shadowTex.magFilter = THREE.NearestFilter;
  _shadowTex.minFilter = THREE.NearestFilter;
  return _shadowTex;
}

function makeShadowDisk(diameter = 0.85) {
  const mat = new THREE.MeshBasicMaterial({
    map: getShadowTexture(),
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(diameter, diameter), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.02;
  return m;
}

function makeBox(w, h, d, color, map = null) {
  const mat = new THREE.MeshLambertMaterial({ color: map ? 0xffffff : color, map: map || null });
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  return { mesh: m, mat, baseColor: new THREE.Color(color) };
}

function buildQuadruped(type, mobTextures = null) {
  const root = new THREE.Group();
  const mats = [];

  const colors = {
    pig: { body: 0xf29ca3, head: 0xf4a6ad, snout: 0xe67a84, leg: 0xe88b92, tex: mobTextures?.pig },
    cow: { body: 0x4a3525, patch: 0xdfd9cf, head: 0x523b2a, horn: 0xc8c0b4, leg: 0x453122, tex: mobTextures?.cow },
    sheep: { body: 0xf0f0f0, head: 0xe8c7b0, face: 0xf2d9c6, leg: 0xd9b89f, tex: mobTextures?.sheep },
  }[type];

  const bodyW = type === "cow" ? 0.72 : 0.62;
  const bodyH = type === "cow" ? 0.68 : 0.56;
  const bodyL = type === "cow" ? 1.15 : 0.96;
  const legH = type === "cow" ? 0.52 : 0.38;

  const body = makeBox(bodyW, bodyH, bodyL, type === "sheep" ? 0xe0c0a8 : colors.body, type === "sheep" ? null : colors.tex);
  body.mesh.position.set(0, legH + bodyH / 2, 0);
  root.add(body.mesh);
  mats.push(body);

  let fleece = null;
  if (type === "sheep") {
    fleece = makeBox(bodyW + 0.14, bodyH + 0.14, bodyL + 0.08, 0xf4f4f4, colors.tex);
    fleece.mesh.position.set(0, legH + bodyH / 2, 0);
    root.add(fleece.mesh);
    mats.push(fleece);
  }

  const headPivot = new THREE.Group();
  headPivot.position.set(0, legH + bodyH * 0.72, bodyL / 2 + 0.05);
  const head = makeBox(0.46, 0.44, 0.46, colors.head, type === "cow" || type === "pig" ? colors.tex : null);
  head.mesh.position.set(0, 0.05, 0.2);
  headPivot.add(head.mesh);
  mats.push(head);

  if (type === "pig") {
    const snout = makeBox(0.24, 0.16, 0.1, colors.snout);
    snout.mesh.position.set(0, -0.04, 0.45);
    headPivot.add(snout.mesh);
    mats.push(snout);
  } else if (type === "cow") {
    for (const sx of [-0.24, 0.24]) {
      const horn = makeBox(0.08, 0.16, 0.08, colors.horn);
      horn.mesh.position.set(sx, 0.24, 0.16);
      headPivot.add(horn.mesh);
      mats.push(horn);
    }
  } else if (type === "sheep") {
    const face = makeBox(0.36, 0.34, 0.12, colors.face);
    face.mesh.position.set(0, 0.03, 0.42);
    headPivot.add(face.mesh);
    mats.push(face);
  }

  for (const sx of [-0.14, 0.14]) {
    const eye = makeBox(0.08, 0.08, 0.04, 0x1a1a1a);
    eye.mesh.position.set(sx, 0.1, 0.43);
    headPivot.add(eye.mesh);
    mats.push(eye);
  }
  root.add(headPivot);

  const legs = [];
  const lx = bodyW * 0.32;
  const lz = bodyL * 0.34;
  for (const [x, z] of [[-lx, lz], [lx, lz], [-lx, -lz], [lx, -lz]]) {
    const pivot = new THREE.Group();
    pivot.position.set(x, legH, z);
    const leg = makeBox(0.2, legH, 0.2, colors.leg, type === "cow" || type === "pig" ? colors.tex : null);
    leg.mesh.position.set(0, -legH / 2, 0);
    pivot.add(leg.mesh);
    root.add(pivot);
    legs.push(pivot);
    mats.push(leg);
  }

  return { root, headPivot, legs, arms: [], mats, fleece, width: 0.85, height: legH + bodyH + 0.25 };
}

function buildBiped(type, mobTextures = null) {
  const root = new THREE.Group();
  const mats = [];

  const isZombie = type === "zombie";
  const isPigman = type === "pigman";
  const isSkel = type === "skeleton";
  const headTex = isZombie ? mobTextures?.zombieSkin : isPigman ? mobTextures?.pigmanSkin : mobTextures?.skeleton;
  const bodyTex = isZombie ? mobTextures?.zombieShirt : isPigman ? mobTextures?.pigmanSkin : mobTextures?.skeleton;
  const headCol = isZombie ? 0x5c8a47 : isPigman ? 0xe6989c : 0xdcdcdc;
  const bodyCol = isZombie ? 0x2c8c99 : isPigman ? 0x6a4830 : 0xc8c8c8;
  const legCol = isZombie ? 0x3a428a : isPigman ? 0x563822 : 0xb8b8b8;
  const armW = isSkel ? 0.12 : 0.22;
  const legW = isSkel ? 0.12 : 0.24;

  const legH = 0.72;
  const bodyH = 0.72;

  const body = makeBox(0.48, bodyH, 0.26, bodyCol, bodyTex);
  body.mesh.position.set(0, legH + bodyH / 2, 0);
  root.add(body.mesh);
  mats.push(body);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, legH + bodyH, 0);
  const head = makeBox(0.48, 0.48, 0.48, headCol, headTex);
  head.mesh.position.set(0, 0.24, 0);
  headPivot.add(head.mesh);
  mats.push(head);

  for (const sx of [-0.11, 0.11]) {
    const eye = makeBox(0.09, 0.06, 0.04, 0x161616);
    eye.mesh.position.set(sx, 0.25, 0.24);
    headPivot.add(eye.mesh);
    mats.push(eye);
  }
  root.add(headPivot);

  const legs = [];
  for (const sx of [-0.13, 0.13]) {
    const p = new THREE.Group();
    p.position.set(sx, legH, 0);
    const leg = makeBox(legW, legH, legW, legCol, isSkel ? mobTextures?.skeleton : null);
    leg.mesh.position.set(0, -legH / 2, 0);
    p.add(leg.mesh);
    root.add(p);
    legs.push(p);
    mats.push(leg);
  }

  const arms = [];
  for (const sx of [-0.36, 0.36]) {
    const p = new THREE.Group();
    p.position.set(sx, legH + bodyH - 0.1, 0);
    const arm = makeBox(armW, 0.68, armW, headCol, headTex);
    arm.mesh.position.set(0, -0.28, 0);
    p.add(arm.mesh);
    if (isZombie || isPigman) p.rotation.x = -Math.PI * 0.45;
    if (isSkel && sx > 0) {
      p.rotation.x = -Math.PI * 0.42;
      const bow = makeBox(0.06, 0.45, 0.14, 0x7c5024);
      bow.mesh.position.set(0, -0.58, 0.14);
      p.add(bow.mesh);
      mats.push(bow);
    }
    if (isPigman && sx > 0) {
      const sword = makeBox(0.06, 0.55, 0.12, 0xf5cb3e);
      sword.mesh.position.set(0, -0.58, 0.22);
      sword.mesh.rotation.x = Math.PI * 0.35;
      p.add(sword.mesh);
      mats.push(sword);
    }
    root.add(p);
    arms.push(p);
    mats.push(arm);
  }

  return { root, headPivot, legs, arms, mats, width: 0.62, height: 1.92 };
}

function buildCreeper(mobTextures = null) {
  const root = new THREE.Group();
  const mats = [];

  const body = makeBox(0.48, 0.78, 0.3, 0x43a837, mobTextures?.creeper);
  body.mesh.position.set(0, 0.38 + 0.39, 0);
  root.add(body.mesh);
  mats.push(body);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.16, 0);
  const head = makeBox(0.48, 0.48, 0.48, 0x4eb842, mobTextures?.creeper);
  head.mesh.position.set(0, 0.24, 0);
  headPivot.add(head.mesh);
  mats.push(head);

  for (const sx of [-0.11, 0.11]) {
    const eye = makeBox(0.1, 0.1, 0.04, 0x111111);
    eye.mesh.position.set(sx, 0.29, 0.24);
    headPivot.add(eye.mesh);
    mats.push(eye);
  }
  const mouthTop = makeBox(0.14, 0.12, 0.04, 0x111111);
  mouthTop.mesh.position.set(0, 0.16, 0.24);
  headPivot.add(mouthTop.mesh);
  const mouthBot = makeBox(0.24, 0.12, 0.04, 0x111111);
  mouthBot.mesh.position.set(0, 0.09, 0.24);
  headPivot.add(mouthBot.mesh);
  mats.push(mouthTop, mouthBot);
  root.add(headPivot);

  const legs = [];
  for (const [x, z] of [[-0.14, 0.18], [0.14, 0.18], [-0.14, -0.18], [0.14, -0.18]]) {
    const p = new THREE.Group();
    p.position.set(x, 0.38, z);
    const leg = makeBox(0.22, 0.38, 0.22, 0x3b9630, mobTextures?.creeper);
    leg.mesh.position.set(0, -0.19, 0);
    p.add(leg.mesh);
    root.add(p);
    legs.push(p);
    mats.push(leg);
  }

  return { root, headPivot, legs, arms: [], mats, width: 0.62, height: 1.65 };
}

function buildSpider(mobTextures = null) {
  const root = new THREE.Group();
  const mats = [];

  const body = makeBox(0.55, 0.35, 0.65, 0x262228, mobTextures?.spider);
  body.mesh.position.set(0, 0.36, -0.25);
  root.add(body.mesh);
  const thorax = makeBox(0.38, 0.28, 0.38, 0x2c272e, mobTextures?.spider);
  thorax.mesh.position.set(0, 0.34, 0.18);
  root.add(thorax.mesh);
  mats.push(body, thorax);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.35, 0.36);
  const head = makeBox(0.42, 0.32, 0.34, 0x2a252c, mobTextures?.spider);
  head.mesh.position.set(0, 0, 0.14);
  headPivot.add(head.mesh);
  mats.push(head);

  for (const sx of [-0.11, 0.11]) {
    const eye = makeBox(0.08, 0.06, 0.04, 0xcc1818);
    eye.mesh.position.set(sx, 0.04, 0.31);
    headPivot.add(eye.mesh);
    mats.push(eye);
  }
  root.add(headPivot);

  const legs = [];
  for (let i = 0; i < 4; i++) {
    for (const side of [-1, 1]) {
      const p = new THREE.Group();
      p.position.set(side * 0.2, 0.32, 0.15 - i * 0.14);
      const leg = makeBox(0.65, 0.09, 0.09, 0x1d1a1f, mobTextures?.spider);
      leg.mesh.position.set(side * 0.32, -0.1, 0);
      leg.mesh.rotation.z = side * -0.4;
      p.add(leg.mesh);
      root.add(p);
      legs.push(p);
      mats.push(leg);
    }
  }

  return { root, headPivot, legs, arms: [], mats, width: 1.1, height: 0.7 };
}

function buildChicken(mobTextures = null) {
  const root = new THREE.Group();
  const mats = [];

  const body = makeBox(0.36, 0.34, 0.48, 0xf6f6f6, mobTextures?.chicken);
  body.mesh.position.set(0, 0.42, 0);
  root.add(body.mesh);
  mats.push(body);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.62, 0.22);
  const head = makeBox(0.24, 0.28, 0.24, 0xffffff, mobTextures?.chicken);
  head.mesh.position.set(0, 0.08, 0.04);
  const beak = makeBox(0.18, 0.09, 0.14, 0xf2b830);
  beak.mesh.position.set(0, 0.06, 0.2);
  const wattle = makeBox(0.1, 0.1, 0.08, 0xd82a2a);
  wattle.mesh.position.set(0, -0.02, 0.16);
  headPivot.add(head.mesh, beak.mesh, wattle.mesh);
  mats.push(head, beak, wattle);

  for (const sx of [-0.08, 0.08]) {
    const eye = makeBox(0.05, 0.05, 0.03, 0x151515);
    eye.mesh.position.set(sx, 0.12, 0.16);
    headPivot.add(eye.mesh);
    mats.push(eye);
  }
  root.add(headPivot);

  const legs = [];
  for (const sx of [-0.1, 0.1]) {
    const p = new THREE.Group();
    p.position.set(sx, 0.25, 0);
    const leg = makeBox(0.07, 0.25, 0.07, 0xe8a828);
    leg.mesh.position.set(0, -0.125, 0);
    p.add(leg.mesh);
    root.add(p);
    legs.push(p);
    mats.push(leg);
  }
  return { root, headPivot, legs, arms: [], mats, width: 0.48, height: 0.78 };
}

function buildEnderman(mobTextures = null) {
  const root = new THREE.Group();
  const mats = [];

  const legH = 1.45;
  const bodyH = 0.72;
  const body = makeBox(0.42, bodyH, 0.24, 0x141418, mobTextures?.enderman);
  body.mesh.position.set(0, legH + bodyH / 2, 0);
  root.add(body.mesh);
  mats.push(body);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, legH + bodyH, 0);
  const head = makeBox(0.44, 0.44, 0.44, 0x16161c, mobTextures?.enderman);
  head.mesh.position.set(0, 0.22, 0);
  headPivot.add(head.mesh);
  mats.push(head);

  for (const sx of [-0.12, 0.12]) {
    const eye = makeBox(0.11, 0.05, 0.04, 0xd855ff);
    eye.mesh.position.set(sx, 0.22, 0.22);
    headPivot.add(eye.mesh);
    mats.push(eye);
  }
  root.add(headPivot);

  const legs = [];
  for (const sx of [-0.11, 0.11]) {
    const p = new THREE.Group();
    p.position.set(sx, legH, 0);
    const leg = makeBox(0.11, legH, 0.11, 0x141418, mobTextures?.enderman);
    leg.mesh.position.set(0, -legH / 2, 0);
    p.add(leg.mesh);
    root.add(p);
    legs.push(p);
    mats.push(leg);
  }

  const arms = [];
  for (const sx of [-0.3, 0.3]) {
    const p = new THREE.Group();
    p.position.set(sx, legH + bodyH - 0.08, 0);
    const arm = makeBox(0.11, 1.35, 0.11, 0x141418, mobTextures?.enderman);
    arm.mesh.position.set(0, -0.62, 0);
    p.add(arm.mesh);
    root.add(p);
    arms.push(p);
    mats.push(arm);
  }

  return { root, headPivot, legs, arms, mats, width: 0.56, height: 2.8 };
}

export class Mob {
  constructor(type, x, y, z, mobTextures = null, isBaby = false) {
    this.type = type;
    this.pos = new THREE.Vector3(x, y, z);
    this.vel = new THREE.Vector3();
    this.yaw = Math.random() * Math.PI * 2;
    this.targetYaw = this.yaw;
    this.onGround = false;
    this.walkPhase = Math.random() * 6;
    this.hurtTimer = 0;
    this.attackCooldown = 0;
    this.aiTimer = 0;
    this.moveDir = new THREE.Vector3();
    this.fleeTimer = 0;
    this.fuseTimer = 0;
    this.dead = false;
    this.aggro = false;
    this.isBaby = isBaby;
    this.ageTimer = 0;
    this.loveTimer = 0;
    this.breedCooldown = 0;
    this.sheared = false;
    this.regrowTimer = 0;

    this.isHostile = ["zombie", "skeleton", "creeper", "spider", "enderman", "pigman"].includes(type);
    this.maxHealth =
      type === "enderman"
        ? 40
        : type === "creeper" || type === "zombie" || type === "skeleton" || type === "pigman"
          ? 20
          : type === "spider"
            ? 16
            : type === "chicken"
              ? 4
              : 10;
    this.health = this.maxHealth;
    this.speed =
      type === "enderman"
        ? 5.2
        : type === "spider"
          ? 4.4
          : type === "zombie" || type === "pigman"
            ? 2.5
            : type === "creeper"
              ? 2.6
              : type === "skeleton"
                ? 2.4
                : 1.7;

    this.model =
      type === "zombie" || type === "skeleton" || type === "pigman"
        ? buildBiped(type, mobTextures)
        : type === "creeper"
          ? buildCreeper(mobTextures)
          : type === "spider"
            ? buildSpider(mobTextures)
            : type === "chicken"
              ? buildChicken(mobTextures)
              : type === "enderman"
                ? buildEnderman(mobTextures)
                : buildQuadruped(type, mobTextures);

    if (isBaby) this.model.root.scale.setScalar(0.56);
    this.shadow = makeShadowDisk(Math.max(0.55, this.model.width * 1.05));
    this.model.root.add(this.shadow);
    this.model.root.position.copy(this.pos);
    this.model.root.rotation.y = this.yaw;
  }

  getDrops() {
    if (this.isBaby) return [];
    switch (this.type) {
      case "pig":
        return [{ id: ITEM.RAW_PORKCHOP, count: 1 + Math.floor(Math.random() * 2) }];
      case "cow":
        return [
          { id: ITEM.RAW_BEEF, count: 1 + Math.floor(Math.random() * 2) },
          { id: ITEM.LEATHER, count: Math.floor(Math.random() * 2) },
        ];
      case "sheep":
        return [
          ...(this.sheared ? [] : [{ id: BLOCK.WOOL_WHITE, count: 1 }]),
          { id: ITEM.RAW_PORKCHOP, count: 1 },
        ];
      case "chicken":
        return [
          { id: ITEM.RAW_CHICKEN, count: 1 },
          { id: ITEM.FEATHER, count: 1 + Math.floor(Math.random() * 2) },
        ];
      case "zombie":
        return [{ id: ITEM.ROTTEN_FLESH, count: 1 + Math.floor(Math.random() * 2) }];
      case "pigman":
        return [
          { id: ITEM.ROTTEN_FLESH, count: 1 },
          { id: ITEM.GOLD_INGOT, count: Math.random() < 0.45 ? 1 : 0 },
        ];
      case "skeleton":
        return [
          { id: ITEM.BONE, count: 1 + Math.floor(Math.random() * 2) },
          { id: ITEM.ARROW, count: 1 + Math.floor(Math.random() * 3) },
        ];
      case "creeper":
        return [{ id: ITEM.GUNPOWDER, count: 1 + Math.floor(Math.random() * 2) }];
      case "spider":
        return [{ id: ITEM.STRING, count: 1 + Math.floor(Math.random() * 2) }];
      case "enderman":
        return Math.random() < 0.75 ? [{ id: ITEM.ENDER_PEARL, count: 1 }] : [];
      default:
        return [];
    }
  }
}

export class EntityManager {
  constructor(scene, world, atlas, sound) {
    this.scene = scene;
    this.world = world;
    this.atlas = atlas;
    this.sound = sound;

    this.mobs = [];
    this.items = [];
    this.arrows = [];
    this.pearls = [];
    this.xpOrbs = [];
    this.tnts = [];
    this.particles = [];
    this.spawnTimer = 0;

    this.partGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
    this.xpGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    this._burstMats = new Map();
  }

  clearAll() {
    for (const m of this.mobs) this.scene.remove(m.model.root);
    for (const it of this.items) this.scene.remove(it.mesh);
    for (const a of this.arrows) this.scene.remove(a.mesh);
    for (const p of this.pearls) this.scene.remove(p.mesh);
    for (const x of this.xpOrbs) this.scene.remove(x.mesh);
    for (const t of this.tnts) this.scene.remove(t.mesh);
    for (const p of this.particles) this.scene.remove(p.mesh);
    this.mobs = [];
    this.items = [];
    this.arrows = [];
    this.pearls = [];
    this.xpOrbs = [];
    this.tnts = [];
    this.particles = [];
  }

  spawnXpOrb(x, y, z, amount = 1) {
    if (amount <= 0) return;
    const mat = new THREE.MeshBasicMaterial({ color: 0x98ff42 });
    const mesh = new THREE.Mesh(this.xpGeo, mat);
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    this.xpOrbs.push({
      mesh,
      pos: mesh.position,
      vel: new THREE.Vector3((Math.random() - 0.5) * 3, 2.8 + Math.random() * 1.5, (Math.random() - 0.5) * 3),
      amount,
      age: 0,
    });
  }

  spawnEnderPearl(origin, dir) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.22, 0.22),
      new THREE.MeshLambertMaterial({ color: 0x22bfa6, emissive: 0x105548 })
    );
    mesh.position.copy(origin);
    this.scene.add(mesh);
    this.pearls.push({
      mesh,
      pos: mesh.position,
      vel: dir.clone().normalize().multiplyScalar(22),
      life: 6,
    });
  }

  spawnMob(type, x, y, z, isBaby = false) {
    const mob = new Mob(type, x, y, z, this.atlas.mobTextures, isBaby);
    this.scene.add(mob.model.root);
    this.mobs.push(mob);
    return mob;
  }

  shearSheep(mob) {
    if (mob.type !== "sheep" || mob.sheared || mob.isBaby) return false;
    mob.sheared = true;
    mob.regrowTimer = 25;
    if (mob.model.fleece) mob.model.fleece.mesh.visible = false;
    const count = 1 + Math.floor(Math.random() * 3);
    this.spawnDrop(BLOCK.WOOL_WHITE, count, mob.pos.x, mob.pos.y + 0.7, mob.pos.z);
    this.sound?.play("click");
    return true;
  }

  tryFeedMob(mob, itemId) {
    if (mob.isBaby || mob.breedCooldown > 0 || mob.loveTimer > 0) return false;
    const likes =
      ((mob.type === "cow" || mob.type === "sheep" || mob.type === "pig") && itemId === ITEM.WHEAT) ||
      (mob.type === "chicken" && itemId === ITEM.WHEAT_SEEDS);
    if (!likes) return false;
    mob.loveTimer = 8.0;
    this.spawnBurst(mob.pos.x, mob.pos.y + mob.model.height + 0.2, mob.pos.z, 0xff5577, 8, 2.0);
    // Find nearby willing partner of same species
    for (const other of this.mobs) {
      if (other !== mob && other.type === mob.type && !other.isBaby && other.loveTimer > 0 && other.pos.distanceTo(mob.pos) < 5.5) {
        mob.loveTimer = 0;
        other.loveTimer = 0;
        mob.breedCooldown = 30;
        other.breedCooldown = 30;
        const bx = (mob.pos.x + other.pos.x) * 0.5;
        const bz = (mob.pos.z + other.pos.z) * 0.5;
        this.spawnMob(mob.type, bx, mob.pos.y, bz, true);
        this.spawnXpOrb(bx, mob.pos.y + 0.5, bz, 3);
        this.spawnBurst(bx, mob.pos.y + 0.8, bz, 0xff7799, 12, 2.8);
        break;
      }
    }
    return true;
  }

  spawnDrop(itemId, count, x, y, z, scatter = true) {
    if (!itemId || count <= 0) return;
    const def = getDef(itemId);
    let mesh;
    if (def.isBlock) {
      const texName = def.textures?.front || def.textures?.side || def.textures?.all || "stone";
      const tile = this.atlas.tiles?.[texName];
      const mat = tile
        ? (() => {
            const t = new THREE.CanvasTexture(tile);
            t.magFilter = THREE.NearestFilter;
            t.minFilter = THREE.NearestFilter;
            t.colorSpace = THREE.SRGBColorSpace;
            return new THREE.MeshLambertMaterial({ map: t });
          })()
        : new THREE.MeshLambertMaterial({ color: def.color || 0xffffff });
      mesh = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.28), mat);
    } else {
      const sprite = this.atlas.icons?._spriteCanvases?.[def.sprite];
      const mat = sprite
        ? (() => {
            const t = new THREE.CanvasTexture(sprite);
            t.magFilter = THREE.NearestFilter;
            t.minFilter = THREE.NearestFilter;
            t.colorSpace = THREE.SRGBColorSpace;
            return new THREE.MeshLambertMaterial({ map: t, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide });
          })()
        : new THREE.MeshLambertMaterial({ color: def.color || 0xffffff });
      mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), mat);
    }
    mesh.position.set(x, y, z);
    this.scene.add(mesh);

    const vx = scatter ? (Math.random() - 0.5) * 3.0 : 0;
    const vy = scatter ? 3.2 + Math.random() * 1.4 : 2.0;
    const vz = scatter ? (Math.random() - 0.5) * 3.0 : 0;
    this.items.push({
      id: itemId,
      count,
      mesh,
      pos: new THREE.Vector3(x, y, z),
      vel: new THREE.Vector3(vx, vy, vz),
      age: 0,
      pickupDelay: 0.45,
    });
  }

  spawnArrow(origin, dir, isPlayer = true, damage = 5) {
    const group = new THREE.Group();
    const shaft = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.06, 0.62),
      new THREE.MeshLambertMaterial({ color: 0x8c6334 })
    );
    const tip = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.09, 0.14),
      new THREE.MeshLambertMaterial({ color: 0xaaaaaa })
    );
    tip.position.z = 0.34;
    group.add(shaft, tip);
    group.position.copy(origin);
    group.lookAt(origin.clone().add(dir));
    this.scene.add(group);

    this.arrows.push({
      mesh: group,
      pos: group.position,
      vel: dir.clone().normalize().multiplyScalar(isPlayer ? 28 : 19),
      isPlayer,
      damage,
      life: 6.0,
      stuck: false,
    });
  }

  spawnPrimedTNT(x, y, z, fuse = 3.2) {
    const mat = new THREE.MeshLambertMaterial({ color: 0xdb4437 });
    const mesh = new THREE.Mesh(boxGeo, mat);
    mesh.position.set(x + 0.5, y + 0.5, z + 0.5);
    this.scene.add(mesh);
    this.sound?.play("fuse");
    this.tnts.push({
      mesh,
      mat,
      pos: mesh.position,
      vel: new THREE.Vector3((Math.random() - 0.5) * 1.5, 4.2, (Math.random() - 0.5) * 1.5),
      fuse,
    });
  }

  spawnBurst(x, y, z, color, count = 12, speed = 3.2) {
    let mat = this._burstMats.get(color);
    if (!mat) {
      mat = new THREE.MeshLambertMaterial({ color });
      this._burstMats.set(color, mat);
    }
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.partGeo, mat);
      m.position.set(
        x + (Math.random() - 0.5) * 0.65,
        y + (Math.random() - 0.5) * 0.65,
        z + (Math.random() - 0.5) * 0.65
      );
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * speed,
          Math.random() * speed + 1.0,
          (Math.random() - 0.5) * speed
        ),
        life: 0.45 + Math.random() * 0.45,
        gravity: 18,
      });
    }
  }

  raycastMobs(origin, dir, maxDist = 4.5) {
    let best = null;
    let bestDist = maxDist;
    for (const mob of this.mobs) {
      if (mob.dead) continue;
      const hw = mob.model.width * 0.6;
      const min = new THREE.Vector3(mob.pos.x - hw, mob.pos.y, mob.pos.z - hw);
      const max = new THREE.Vector3(mob.pos.x + hw, mob.pos.y + mob.model.height, mob.pos.z + hw);
      const box = new THREE.Box3(min, max);
      const ray = new THREE.Ray(origin, dir);
      const hitPt = new THREE.Vector3();
      if (ray.intersectBox(box, hitPt)) {
        const d = origin.distanceTo(hitPt);
        if (d < bestDist) {
          bestDist = d;
          best = { mob, distance: d, point: hitPt };
        }
      }
    }
    return best;
  }

  damageMob(mob, dmg, knockDir, isCrit = false) {
    if (mob.dead || mob.hurtTimer > 0.18) return false;
    mob.health -= dmg;
    mob.hurtTimer = 0.38;
    mob.fleeTimer = mob.isHostile ? 0 : 4.0;
    mob.vel.x += knockDir.x * 6.5;
    mob.vel.z += knockDir.z * 6.5;
    mob.vel.y = Math.max(mob.vel.y, 4.2);

    this.sound?.play("hit");
    this.spawnBurst(mob.pos.x, mob.pos.y + mob.model.height * 0.6, mob.pos.z, isCrit ? 0xffdd44 : 0xcc2222, isCrit ? 14 : 7, 3.5);

    if (mob.type === "enderman" || mob.type === "pigman") {
      mob.aggro = true;
      if (mob.type === "enderman" && mob.health > 0 && Math.random() < 0.65) {
        this.teleportMobRandomly(mob);
      }
    }

    if (mob.health <= 0) {
      mob.dead = true;
      this.spawnBurst(mob.pos.x, mob.pos.y + 0.6, mob.pos.z, 0xdddddd, 12, 2.5);
      for (const drop of mob.getDrops()) {
        if (drop.count > 0) this.spawnDrop(drop.id, drop.count, mob.pos.x, mob.pos.y + 0.5, mob.pos.z);
      }
      this.spawnXpOrb(mob.pos.x, mob.pos.y + 0.5, mob.pos.z, mob.isHostile ? 5 : 2);
      this.scene.remove(mob.model.root);
    }
    return true;
  }

  teleportMobRandomly(mob) {
    for (let t = 0; t < 8; t++) {
      const tx = Math.floor(mob.pos.x + (Math.random() - 0.5) * 14);
      const tz = Math.floor(mob.pos.z + (Math.random() - 0.5) * 14);
      const ty = Math.floor(mob.pos.y + 3);
      for (let y = ty; y >= Math.max(2, ty - 8); y--) {
        if (isSolid(this.world.getBlock(tx, y, tz)) && !isSolid(this.world.getBlock(tx, y + 1, tz)) && !isSolid(this.world.getBlock(tx, y + 2, tz))) {
          this.spawnBurst(mob.pos.x, mob.pos.y + 1.2, mob.pos.z, 0xd855ff, 12, 3);
          mob.pos.set(tx + 0.5, y + 1, tz + 0.5);
          this.sound?.play("teleport");
          return;
        }
      }
    }
  }

  mobCollides(pos, hw, h) {
    const minX = Math.floor(pos.x - hw);
    const maxX = Math.floor(pos.x + hw);
    const minY = Math.floor(pos.y + 0.02);
    const maxY = Math.floor(pos.y + h - 0.02);
    const minZ = Math.floor(pos.z - hw);
    const maxZ = Math.floor(pos.z + hw);
    for (let x = minX; x <= maxX; x++) {
      for (let y = minY; y <= maxY; y++) {
        for (let z = minZ; z <= maxZ; z++) {
          if (isSolid(this.world.getBlock(x, y, z))) return true;
        }
      }
    }
    return false;
  }

  update(dt, player, sky, onPlayerHurt, onPickupItem, onPickupXp = null) {
    this.tryNaturalSpawning(dt, player.pos, sky);
    const heldId = player.heldItemId || 0;

    // 1. Update Mobs
    for (let i = this.mobs.length - 1; i >= 0; i--) {
      const m = this.mobs[i];
      if (m.dead) {
        this.mobs.splice(i, 1);
        continue;
      }

      const distToPlayer = m.pos.distanceTo(player.pos);
      if (distToPlayer > 78) {
        this.scene.remove(m.model.root);
        this.mobs.splice(i, 1);
        continue;
      }

      if (m.hurtTimer > 0) {
        m.hurtTimer -= dt;
        for (const item of m.model.mats) {
          item.mat.emissive.setHex(m.hurtTimer > 0.12 ? 0xaa1111 : 0x000000);
        }
      }
      if (m.attackCooldown > 0) m.attackCooldown -= dt;
      if (m.loveTimer > 0) m.loveTimer -= dt;
      if (m.breedCooldown > 0) m.breedCooldown -= dt;
      if (m.isBaby) {
        m.ageTimer += dt;
        if (m.ageTimer >= 60) {
          m.isBaby = false;
          m.model.root.scale.setScalar(1);
        }
      }
      if (m.sheared) {
        m.regrowTimer -= dt;
        if (m.regrowTimer <= 0) {
          m.sheared = false;
          if (m.model.fleece) m.model.fleece.mesh.visible = true;
        }
      }

      // Sunlight burn for undead
      if ((m.type === "zombie" || m.type === "skeleton") && !sky.isNight()) {
        const skyL = this.world.getSkyLight(m.pos.x, m.pos.y + 1, m.pos.z);
        const inWater = this.world.getBlock(m.pos.x, m.pos.y + 0.5, m.pos.z) === BLOCK.WATER;
        if (skyL >= 14 && !inWater && Math.random() < dt * 1.8) {
          this.damageMob(m, 2, new THREE.Vector3(0, 0, 0), false);
          if (m.dead) continue;
        }
      }

      // AI Decision
      let targetSpeed = 0;
      const toPlayer = new THREE.Vector3().subVectors(player.pos, m.pos);
      toPlayer.y = 0;
      const horizDist = toPlayer.length();

      const neutralMob = m.type === "enderman" || m.type === "pigman";
      if (m.isHostile && (!neutralMob || m.aggro || (m.type === "enderman" && horizDist < 4.5)) && player.mode === "survival" && horizDist < 22) {
        toPlayer.normalize();
        m.targetYaw = Math.atan2(toPlayer.x, toPlayer.z);

        if (m.type === "creeper") {
          if (horizDist < 2.8) {
            if (m.fuseTimer === 0) this.sound?.play("creeper");
            m.fuseTimer += dt;
            const pulse = 1 + Math.sin(m.fuseTimer * 22) * 0.12 + m.fuseTimer * 0.18;
            m.model.root.scale.set(pulse, 1 + m.fuseTimer * 0.12, pulse);
            for (const item of m.model.mats) {
              item.mat.emissive.setHex(Math.floor(m.fuseTimer * 10) % 2 === 0 ? 0xffffff : 0x000000);
            }
            if (m.fuseTimer >= 1.45) {
              this.triggerExplosion(m.pos.x, m.pos.y + 0.6, m.pos.z, 3.0, player, onPlayerHurt);
              m.dead = true;
              this.scene.remove(m.model.root);
              this.mobs.splice(i, 1);
              continue;
            }
          } else {
            m.fuseTimer = Math.max(0, m.fuseTimer - dt * 1.5);
            m.model.root.scale.set(1, 1, 1);
            m.moveDir.copy(toPlayer);
            targetSpeed = m.speed;
          }
        } else if (m.type === "skeleton") {
          if (horizDist > 10) {
            m.moveDir.copy(toPlayer);
            targetSpeed = m.speed;
          } else if (horizDist < 5) {
            m.moveDir.copy(toPlayer).negate();
            targetSpeed = m.speed * 0.7;
          }
          if (m.attackCooldown <= 0 && horizDist < 18) {
            m.attackCooldown = 2.3;
            const aim = new THREE.Vector3(
              player.pos.x - m.pos.x,
              player.pos.y + 1.2 - (m.pos.y + 1.45) + horizDist * 0.04,
              player.pos.z - m.pos.z
            );
            this.spawnArrow(new THREE.Vector3(m.pos.x, m.pos.y + 1.45, m.pos.z), aim, false, 3);
            this.sound?.play("bow");
          }
        } else {
          // Zombie / Spider / Enderman melee
          m.moveDir.copy(toPlayer);
          targetSpeed = m.speed;
          if (horizDist < 1.65 && Math.abs(player.pos.y - m.pos.y) < 2.1 && m.attackCooldown <= 0) {
            m.attackCooldown = 1.15;
            onPlayerHurt(m.type === "enderman" ? 5 : m.type === "zombie" ? 3 : 2, toPlayer);
          }
        }
      } else {
        // Food Luring for passive animals
        const lured =
          ((m.type === "cow" || m.type === "sheep") && heldId === ITEM.WHEAT) ||
          (m.type === "chicken" && heldId === ITEM.WHEAT_SEEDS);
        if (lured && horizDist < 10 && horizDist > 2.2) {
          toPlayer.normalize();
          m.targetYaw = Math.atan2(toPlayer.x, toPlayer.z);
          m.moveDir.copy(toPlayer);
          targetSpeed = m.speed * 1.15;
        } else {
          // Passive wandering or fleeing
          m.aiTimer -= dt;
          if (m.fleeTimer > 0) {
            m.fleeTimer -= dt;
            targetSpeed = m.speed * 1.9;
          }
          if (m.aiTimer <= 0) {
            m.aiTimer = 1.5 + Math.random() * 3.5;
            if (Math.random() < 0.65 || m.fleeTimer > 0) {
              const ang = Math.random() * Math.PI * 2;
              m.moveDir.set(Math.sin(ang), 0, Math.cos(ang));
              m.targetYaw = ang;
              targetSpeed = m.fleeTimer > 0 ? m.speed * 1.9 : m.speed;
            } else {
              m.moveDir.set(0, 0, 0);
              targetSpeed = 0;
            }
          } else if (m.moveDir.lengthSq() > 0.01) {
            targetSpeed = m.fleeTimer > 0 ? m.speed * 1.9 : m.speed;
          }
        }

        // Occasional animal sounds
        if (Math.random() < dt * 0.06 && distToPlayer < 16) {
          if (m.type === "pig") this.sound?.play("oink");
          else if (m.type === "cow") this.sound?.play("moo");
          else if (m.type === "chicken") this.sound?.play("cluck");
        }
      }

      // Smooth Yaw Turning
      const TAU = Math.PI * 2;
      const dyaw = (((m.targetYaw - m.yaw + Math.PI) % TAU + TAU) % TAU) - Math.PI;
      m.yaw += dyaw * (1 - Math.exp(-8.5 * dt));

      // Physics step for mob (with 0.56 step-up before jump)
      const hw = m.model.width * 0.42;
      const inWater = this.world.getBlock(m.pos.x, m.pos.y + 0.4, m.pos.z) === BLOCK.WATER;
      const velRate = 1 - Math.exp(-9.5 * dt);
      m.vel.x = THREE.MathUtils.lerp(m.vel.x, m.moveDir.x * targetSpeed, velRate);
      m.vel.z = THREE.MathUtils.lerp(m.vel.z, m.moveDir.z * targetSpeed, velRate);

      const stepAxis = (axis, delta) => {
        const prev = m.pos[axis];
        m.pos[axis] += delta;
        if (this.mobCollides(m.pos, hw, m.model.height)) {
          const savedY = m.pos.y;
          m.pos.y += 0.56;
          if (!m.onGround || this.mobCollides(m.pos, hw, m.model.height)) {
            m.pos.y = savedY;
            m.pos[axis] = prev;
            if (m.onGround) m.vel.y = 7.3;
          }
        }
      };

      stepAxis("x", m.vel.x * dt);
      stepAxis("z", m.vel.z * dt);

      if (inWater && targetSpeed > 0) {
        m.vel.y = Math.max(m.vel.y, 2.2);
      } else {
        m.vel.y = Math.max(m.vel.y - GRAVITY * dt, -30);
      }

      m.pos.y += m.vel.y * dt;
      m.onGround = false;
      if (this.mobCollides(m.pos, hw, m.model.height)) {
        if (m.vel.y < 0) {
          m.onGround = true;
          m.pos.y = Math.floor(m.pos.y) + 1.0;
          if (this.mobCollides(m.pos, hw, m.model.height)) {
            m.pos.y -= m.vel.y * dt;
          }
        } else {
          m.pos.y -= m.vel.y * dt;
        }
        m.vel.y = 0;
      }

      if (m.pos.y < -10) {
        this.scene.remove(m.model.root);
        this.mobs.splice(i, 1);
        continue;
      }

      // Animate limbs
      const horizSpeed = Math.hypot(m.vel.x, m.vel.z);
      if (horizSpeed > 0.2) m.walkPhase += dt * horizSpeed * 3.8;
      const swing = Math.sin(m.walkPhase) * Math.min(0.7, horizSpeed * 0.3);
      for (let l = 0; l < m.model.legs.length; l++) {
        m.model.legs[l].rotation.x = (l % 2 === 0 ? 1 : -1) * swing;
      }
      if (m.type !== "zombie" && m.model.arms.length === 2) {
        m.model.arms[0].rotation.x = -swing * 0.8;
        if (m.type !== "skeleton") m.model.arms[1].rotation.x = swing * 0.8;
      }

      m.model.root.position.copy(m.pos);
      m.model.root.rotation.y = m.yaw;

      // Ground Contact Shadow projection (cached per block cell + short refresh timer)
      if (m.shadow) {
        const bx = Math.floor(m.pos.x), by = Math.floor(m.pos.y), bz = Math.floor(m.pos.z);
        m._shadowPoll = (m._shadowPoll || 0) - dt;
        if (m._sbx !== bx || m._sby !== by || m._sbz !== bz || m._shadowPoll <= 0) {
          m._sbx = bx; m._sby = by; m._sbz = bz;
          m._shadowPoll = 0.15;
          let groundY = by;
          let found = false;
          for (let sy = by; sy >= by - 5; sy--) {
            if (isSolid(this.world.getBlock(m.pos.x, sy, m.pos.z))) {
              groundY = sy + 1;
              found = true;
              break;
            }
          }
          m._sFound = found;
          m._sGroundY = groundY;
        }
        m.shadow.visible = !!m._sFound;
        if (m._sFound) {
          const drop = Math.max(0, m.pos.y - m._sGroundY);
          const scaleInv = m.isBaby ? 1 / 0.56 : 1;
          m.shadow.position.y = (m._sGroundY - m.pos.y + 0.025) * scaleInv;
          m.shadow.scale.setScalar(Math.max(0.35, 1 - drop * 0.14));
          m.shadow.material.opacity = Math.max(0.12, 0.72 - drop * 0.12);
        }
      }
    }

    // 2. Update Dropped Items
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.age += dt;
      if (it.pickupDelay > 0) it.pickupDelay -= dt;
      if (it.age > 180) {
        this.scene.remove(it.mesh);
        this.items.splice(i, 1);
        continue;
      }

      const target = new THREE.Vector3(player.pos.x, player.pos.y + 0.8, player.pos.z);
      const dist = it.pos.distanceTo(target);
      if (it.pickupDelay <= 0 && dist < 2.3) {
        if (dist < 0.85) {
          const accepted = onPickupItem(it.id, it.count);
          if (accepted) {
            this.sound?.play("pickup");
            this.scene.remove(it.mesh);
            this.items.splice(i, 1);
            continue;
          }
        } else {
          const pull = target.sub(it.pos).normalize().multiplyScalar(8.5);
          it.vel.lerp(pull, 1 - Math.exp(-10 * dt));
        }
      } else {
        it.vel.y = Math.max(it.vel.y - 22 * dt, -20);
        it.vel.x *= Math.exp(-3.0 * dt);
        it.vel.z *= Math.exp(-3.0 * dt);
      }

      it.pos.x += it.vel.x * dt;
      if (isSolid(this.world.getBlock(it.pos.x, it.pos.y, it.pos.z))) it.pos.x -= it.vel.x * dt;
      it.pos.z += it.vel.z * dt;
      if (isSolid(this.world.getBlock(it.pos.x, it.pos.y, it.pos.z))) it.pos.z -= it.vel.z * dt;
      it.pos.y += it.vel.y * dt;
      if (isSolid(this.world.getBlock(it.pos.x, it.pos.y - 0.16, it.pos.z))) {
        it.pos.y = Math.floor(it.pos.y - 0.16) + 1.18;
        it.vel.y = 0;
      }
      it.mesh.rotation.y += dt * 2.2;
      it.mesh.position.set(it.pos.x, it.pos.y + Math.sin(it.age * 3.4) * 0.06, it.pos.z);
    }

    // 3. Update Arrows
    for (let i = this.arrows.length - 1; i >= 0; i--) {
      const a = this.arrows[i];
      a.life -= dt;
      if (a.life <= 0) {
        this.scene.remove(a.mesh);
        this.arrows.splice(i, 1);
        continue;
      }
      if (a.stuck) continue;

      a.vel.y -= 18 * dt;
      const next = a.pos.clone().addScaledVector(a.vel, dt);
      if (isSolid(this.world.getBlock(next.x, next.y, next.z))) {
        a.stuck = true;
        a.life = Math.min(a.life, 4.0);
        this.sound?.play("arrowHit");
        continue;
      }

      a.pos.copy(next);
      a.mesh.lookAt(a.pos.clone().add(a.vel));

      if (a.isPlayer) {
        for (const m of this.mobs) {
          if (m.dead) continue;
          const dx = Math.abs(a.pos.x - m.pos.x);
          const dz = Math.abs(a.pos.z - m.pos.z);
          if (dx < m.model.width * 0.65 && dz < m.model.width * 0.65 && a.pos.y >= m.pos.y && a.pos.y <= m.pos.y + m.model.height) {
            this.damageMob(m, a.damage, a.vel.clone().setY(0).normalize(), false);
            this.scene.remove(a.mesh);
            this.arrows.splice(i, 1);
            break;
          }
        }
      } else if (player.mode === "survival") {
        const dx = Math.abs(a.pos.x - player.pos.x);
        const dz = Math.abs(a.pos.z - player.pos.z);
        if (dx < 0.45 && dz < 0.45 && a.pos.y >= player.pos.y && a.pos.y <= player.pos.y + 1.8) {
          onPlayerHurt(a.damage, a.vel.clone().setY(0).normalize());
          this.scene.remove(a.mesh);
          this.arrows.splice(i, 1);
        }
      }
    }

    // 4. Update Primed TNT
    for (let i = this.tnts.length - 1; i >= 0; i--) {
      const t = this.tnts[i];
      t.fuse -= dt;
      t.vel.y -= 24 * dt;
      t.pos.addScaledVector(t.vel, dt);
      if (isSolid(this.world.getBlock(t.pos.x, t.pos.y - 0.5, t.pos.z))) {
        t.pos.y = Math.floor(t.pos.y - 0.5) + 1.5;
        t.vel.y = 0;
        t.vel.x *= 0.7;
        t.vel.z *= 0.7;
      }
      t.mat.emissive.setHex(Math.floor(t.fuse * 10) % 2 === 0 ? 0xffffff : 0x000000);
      if (t.fuse <= 0) {
        this.triggerExplosion(t.pos.x, t.pos.y, t.pos.z, 3.8, player, onPlayerHurt);
        this.scene.remove(t.mesh);
        this.tnts.splice(i, 1);
      }
    }

    // 5. Update XP Orbs
    for (let i = this.xpOrbs.length - 1; i >= 0; i--) {
      const orb = this.xpOrbs[i];
      orb.age += dt;
      if (orb.age > 90) {
        this.scene.remove(orb.mesh);
        this.xpOrbs.splice(i, 1);
        continue;
      }
      const target = new THREE.Vector3(player.pos.x, player.pos.y + 0.9, player.pos.z);
      const dist = orb.pos.distanceTo(target);
      if (dist < 4.5) {
        if (dist < 0.85) {
          this.sound?.play("xp");
          if (onPickupXp) onPickupXp(orb.amount);
          this.scene.remove(orb.mesh);
          this.xpOrbs.splice(i, 1);
          continue;
        } else {
          const pull = target.sub(orb.pos).normalize().multiplyScalar(11);
          orb.vel.lerp(pull, Math.min(1, dt * 12));
        }
      } else {
        orb.vel.y = Math.max(orb.vel.y - 20 * dt, -18);
      }
      orb.pos.addScaledVector(orb.vel, dt);
      if (isSolid(this.world.getBlock(orb.pos.x, orb.pos.y - 0.12, orb.pos.z))) {
        orb.pos.y = Math.floor(orb.pos.y - 0.12) + 1.12;
        orb.vel.y = 0;
        orb.vel.x *= 0.8;
        orb.vel.z *= 0.8;
      }
      orb.mesh.rotation.y += dt * 4;
    }

    // 6. Update Thrown Ender Pearls
    for (let i = this.pearls.length - 1; i >= 0; i--) {
      const pr = this.pearls[i];
      pr.life -= dt;
      pr.vel.y -= 18 * dt;
      const next = pr.pos.clone().addScaledVector(pr.vel, dt);
      if (pr.life <= 0 || isSolid(this.world.getBlock(next.x, next.y, next.z))) {
        if (isSolid(this.world.getBlock(next.x, next.y, next.z))) {
          const tpY = Math.floor(next.y) + 1.1;
          player.pos.set(pr.pos.x, tpY, pr.pos.z);
          player.vel.set(0, 0, 0);
          player.fallPeakY = tpY;
          this.sound?.play("teleport");
          this.spawnBurst(player.pos.x, player.pos.y + 1, player.pos.z, 0xd855ff, 18, 4.5);
          if (player.mode === "survival") onPlayerHurt(3, null);
        }
        this.scene.remove(pr.mesh);
        this.pearls.splice(i, 1);
        continue;
      }
      pr.pos.copy(next);
      pr.mesh.rotation.x += dt * 8;
      pr.mesh.rotation.y += dt * 8;
    }

    // 7. Update Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.scale.setScalar(Math.max(0.2, p.life * 1.4));
    }

    // Subtle nearby torch ember sparks
    if (Math.random() < dt * 8) {
      const tx = Math.floor(player.pos.x + (Math.random() - 0.5) * 18);
      const ty = Math.floor(player.pos.y + (Math.random() - 0.5) * 10);
      const tz = Math.floor(player.pos.z + (Math.random() - 0.5) * 18);
      if (this.world.getBlock(tx, ty, tz) === BLOCK.TORCH) {
        this.spawnBurst(tx + 0.5, ty + 0.72, tz + 0.5, 0xffaa33, 1, 0.4);
      }
    }
  }

  triggerExplosion(cx, cy, cz, radius, player, onPlayerHurt) {
    this.sound?.play("explode");
    const destroyed = this.world.explode(cx, cy, cz, radius);
    this.spawnBurst(cx, cy, cz, 0xffaa44, 28, 8);
    this.spawnBurst(cx, cy, cz, 0x555555, 22, 6);
    for (const blk of destroyed) {
      if (Math.random() < 0.28) {
        this.spawnDrop(blk.id, 1, blk.x + 0.5, blk.y + 0.5, blk.z + 0.5);
      }
    }

    // Blast damage to mobs & player
    const center = new THREE.Vector3(cx, cy, cz);
    for (const m of this.mobs) {
      const d = m.pos.distanceTo(center);
      if (d < radius * 2.1) {
        const dmg = Math.max(2, Math.round((1 - d / (radius * 2.2)) * 18));
        const push = m.pos.clone().sub(center).setY(0).normalize();
        this.damageMob(m, dmg, push, false);
      }
    }
    const pd = player.pos.distanceTo(center);
    if (pd < radius * 2.1 && player.mode === "survival") {
      const dmg = Math.max(1, Math.round((1 - pd / (radius * 2.2)) * 14));
      const push = player.pos.clone().sub(center).setY(0).normalize();
      onPlayerHurt(dmg, push);
    }
  }

  tryNaturalSpawning(dt, playerPos, sky) {
    this.spawnTimer += dt;
    if (this.spawnTimer < 2.2) return;
    this.spawnTimer = 0;
    if (this.mobs.length >= 16) return;

    const ang = Math.random() * Math.PI * 2;
    const dist = 16 + Math.random() * 24;
    const wx = Math.floor(playerPos.x + Math.cos(ang) * dist);
    const wz = Math.floor(playerPos.z + Math.sin(ang) * dist);
    if (!this.world.hasChunkAtWorld(wx, wz)) return;

    // Find valid standing block near player Y or surface
    let spawnY = -1;
    for (let y = Math.min(WORLD_HEIGHT - 3, Math.floor(playerPos.y) + 18); y >= 4; y--) {
      const b = this.world.getBlock(wx, y, wz);
      const a1 = this.world.getBlock(wx, y + 1, wz);
      const a2 = this.world.getBlock(wx, y + 2, wz);
      if (isSolid(b) && a1 === BLOCK.AIR && a2 === BLOCK.AIR && !isLiquid(b)) {
        spawnY = y + 1;
        break;
      }
    }
    if (spawnY < 0) return;

    const skyL = this.world.getSkyLight(wx, spawnY, wz) * sky.getSunFactor();
    const blkL = this.world.getBlockLight(wx, spawnY, wz);
    const light = Math.max(skyL, blkL);
    const surface = this.world.getBlock(wx, spawnY - 1, wz);

    if (this.world.dimension === "nether") {
      if (spawnY < 32 || spawnY > 105) return;
      this.spawnMob(Math.random() < 0.78 ? "pigman" : "skeleton", wx + 0.5, spawnY, wz + 0.5);
      return;
    }

    if (light <= 6.5) {
      const hostiles = ["zombie", "skeleton", "creeper", "spider", "zombie", "enderman"];
      this.spawnMob(hostiles[Math.floor(Math.random() * hostiles.length)], wx + 0.5, spawnY, wz + 0.5);
    } else if (surface === BLOCK.GRASS && Math.random() < 0.55) {
      const passives = ["pig", "cow", "sheep", "chicken"];
      this.spawnMob(passives[Math.floor(Math.random() * passives.length)], wx + 0.5, spawnY, wz + 0.5);
    }
  }
}
