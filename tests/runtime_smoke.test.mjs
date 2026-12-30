import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

function makeMockThree() {
  class Vector2 {
    constructor(x = 0, y = 0) { this.x = x; this.y = y; }
  }
  class Vector3 {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
    setScalar(s) { this.x = s; this.y = s; this.z = s; return this; }
    copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
    clone() { return new Vector3(this.x, this.y, this.z); }
    add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; }
    sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; }
    subVectors(a, b) { this.x = a.x - b.x; this.y = a.y - b.y; this.z = a.z - b.z; return this; }
    addScaledVector(v, s) { this.x += v.x * s; this.y += v.y * s; this.z += v.z * s; return this; }
    multiplyScalar(s) { this.x *= s; this.y *= s; this.z *= s; return this; }
    length() { return Math.hypot(this.x, this.y, this.z); }
    lengthSq() { return this.x * this.x + this.y * this.y + this.z * this.z; }
    normalize() { const l = this.length() || 1; return this.multiplyScalar(1 / l); }
    negate() { return this.multiplyScalar(-1); }
    distanceTo(v) { return Math.hypot(this.x - v.x, this.y - v.y, this.z - v.z); }
    lerp(v, t) { this.x += (v.x - this.x) * t; this.y += (v.y - this.y) * t; this.z += (v.z - this.z) * t; return this; }
    applyEuler() { return this; }
    setY(y) { this.y = y; return this; }
  }
  class Euler {
    constructor(x = 0, y = 0, z = 0, order = "XYZ") { this.x = x; this.y = y; this.z = z; this.order = order; }
    set(x, y, z, o) { this.x = x; this.y = y; this.z = z; if (o) this.order = o; return this; }
  }
  class Color {
    constructor(hex = 0xffffff) { this.r = 1; this.g = 1; this.b = 1; this.setHex(hex); }
    setHex(h) { this.r = ((h >> 16) & 255) / 255; this.g = ((h >> 8) & 255) / 255; this.b = (h & 255) / 255; return this; }
    setRGB(r, g, b) { this.r = r; this.g = g; this.b = b; return this; }
    copy(c) { this.r = c.r; this.g = c.g; this.b = c.b; return this; }
    clone() { const c = new Color(); return c.copy(this); }
    lerp(c, t) { this.r += (c.r - this.r) * t; this.g += (c.g - this.g) * t; this.b += (c.b - this.b) * t; return this; }
  }
  class Box3 {
    constructor(min, max) { this.min = min; this.max = max; }
  }
  class Ray {
    constructor(o, d) { this.origin = o; this.direction = d; }
    intersectBox() { return null; }
  }
  class BufferAttribute {
    constructor(arr, itemSize) { this.array = arr; this.itemSize = itemSize; this.needsUpdate = false; }
    getY(i) { return this.array[i * this.itemSize + 1]; }
    setY(i, v) { this.array[i * this.itemSize + 1] = v; }
  }
  class Float32BufferAttribute extends BufferAttribute { }
  class BufferGeometry {
    constructor() { this.attrs = {}; }
    setAttribute(k, v) { this.attrs[k] = v; }
    getAttribute(k) { return this.attrs[k]; }
    setIndex(idx) { this.index = idx; }
    computeBoundingSphere() { }
    dispose() { }
  }
  class BoxGeometry extends BufferGeometry { }
  class PlaneGeometry extends BufferGeometry { }
  class EdgesGeometry extends BufferGeometry { }
  class Object3D {
    constructor() {
      this.position = new Vector3();
      this.rotation = new Euler();
      this.scale = new Vector3(1, 1, 1);
      this.userData = {};
      this.children = [];
      this.visible = true;
      this.parent = null;
    }
    add(...items) { for (const x of items) { x.parent = this; this.children.push(x); } }
    remove(x) { const i = this.children.indexOf(x); if (i >= 0) { this.children.splice(i, 1); x.parent = null; } }
    lookAt() { }
  }
  class Group extends Object3D { }
  class Scene extends Object3D { constructor() { super(); this.background = null; } }
  class PerspectiveCamera extends Object3D {
    constructor(fov, aspect, near, far) { super(); this.fov = fov; this.aspect = aspect; this.near = near; this.far = far; }
    updateProjectionMatrix() { }
  }
  class Mesh extends Object3D { constructor(g, m) { super(); this.geometry = g; this.material = m; } }
  class LineSegments extends Object3D { }
  class Points extends Object3D { constructor(g, m) { super(); this.geometry = g; this.material = m; } }
  class CanvasTexture { constructor(c) { this.image = c; this.needsUpdate = false; } }
  class Material {
    constructor(o = {}) {
      Object.assign(this, o);
      this.color = o.color instanceof Color ? o.color : new Color(o.color ?? 0xffffff);
      this.emissive = new Color(0);
    }
  }
  class MeshBasicMaterial extends Material { }
  class MeshLambertMaterial extends Material { }
  class ShaderMaterial extends Material { }
  class LineBasicMaterial extends Material { }
  class PointsMaterial extends Material { }
  class HemisphereLight extends Object3D { constructor(a, b, i) { super(); this.intensity = i; } }
  class DirectionalLight extends Object3D { constructor(a, i) { super(); this.intensity = i; } }
  class WebGLRenderer {
    constructor() { this.domElement = makeMockEl("canvas"); }
    setPixelRatio() { }
    setSize() { }
    render() { }
  }

  return {
    Vector2, Vector3, Euler, Color, Box3, Ray,
    BufferAttribute, Float32BufferAttribute, BufferGeometry, BoxGeometry, PlaneGeometry, EdgesGeometry,
    Group, Scene, PerspectiveCamera, Mesh, LineSegments, Points, CanvasTexture,
    MeshBasicMaterial, MeshLambertMaterial, ShaderMaterial, LineBasicMaterial, PointsMaterial,
    HemisphereLight, DirectionalLight, WebGLRenderer,
    NearestFilter: 1, SRGBColorSpace: "srgb", DoubleSide: 2, FrontSide: 0,
    MathUtils: { clamp: (v, a, b) => Math.max(a, Math.min(b, v)), lerp: (a, b, t) => a + (b - a) * t },
  };
}

function makeMockEl(tag = "div") {
  const ctx2d = {
    imageSmoothingEnabled: false,
    fillStyle: "#000",
    fillRect() { },
    drawImage() { },
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData() { },
    getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
  };
  const el = {
    tagName: tag.toUpperCase(),
    style: { setProperty() { } },
    className: "",
    classList: { add() { }, remove() { } },
    children: [],
    value: "",
    textContent: "",
    _innerHTML: "",
    get innerHTML() { return this._innerHTML; },
    set innerHTML(v) { this._innerHTML = v; },
    addEventListener() { },
    appendChild(c) { this.children.push(c); return c; },
    append(...c) { this.children.push(...c); },
    querySelector() { return makeMockEl("img"); },
    getContext: () => ctx2d,
    toDataURL: () => "data:image/png;base64,stub",
    setSelectionRange() { },
    focus() { },
  };
  return el;
}

test("All bundled modules execute cleanly in headless runtime without ReferenceErrors or TypeErrors", () => {
  const html = fs.readFileSync("mc lite.html", "utf8");
  const m = html.match(/<script type="module">([\s\S]*?)<\/script>/);
  assert.ok(m);

  // Replace ENTRY execution at the bottom so we can inspect __mods directly
  let code = m[1].replace(/^\s*import\s+\*\s+as\s+THREE\s+from\s+"three";\s*/m, "");
  code = code.replace(/\/\/ === src\/main\.js ===[\s\S]*$/, "return __mods;");

  const mockThree = makeMockThree();
  const idMap = new Map();
  const getById = (id) => {
    if (!idMap.has(id)) idMap.set(id, makeMockEl("div"));
    return idMap.get(id);
  };
  const mockDoc = {
    documentElement: makeMockEl("html"),
    body: makeMockEl("body"),
    createElement: (tag) => makeMockEl(tag),
    getElementById: getById,
    querySelector: () => makeMockEl("div"),
    addEventListener() { },
    pointerLockElement: null,
    exitPointerLock() { },
  };
  const mockWin = {
    innerWidth: 1280,
    innerHeight: 720,
    devicePixelRatio: 1,
    addEventListener() { },
    localStorage: { getItem: () => null, setItem() { } },
    document: mockDoc,
    performance: { now: () => 1000 },
    requestAnimationFrame: () => 1,
  };

  const factory = new Function(
    "THREE",
    "document",
    "window",
    "localStorage",
    "performance",
    "requestAnimationFrame",
    code
  );
  const mods = factory(
    mockThree,
    mockDoc,
    mockWin,
    mockWin.localStorage,
    mockWin.performance,
    mockWin.requestAnimationFrame
  );

  // 1. Build Texture Atlas, UI Textures & Mob/Skin Textures
  const atlas = mods["src/textures/atlas.js"].buildTextureAtlas();
  assert.ok(atlas.uiTextures.logoUrl.startsWith("data:"));
  assert.ok(atlas.uiTextures.dirtBgUrl.startsWith("data:"));
  assert.ok(atlas.uiTextures.btnNormalUrl.startsWith("data:"));
  assert.ok(atlas.uiTextures.worldIconUrl.startsWith("data:"));
  assert.ok(atlas.mobTextures.steveSkin, "Must generate Steve skin texture");
  assert.ok(atlas.mobTextures.pigmanSkin, "Must generate Zombie Pigman texture");
  assert.ok(atlas.mobTextures.sun, "Must generate Sun texture");
  assert.ok(atlas.mobTextures.moon, "Must generate Moon texture");

  // 2. Materials & World & Chunk Meshing (Overworld + Nether)
  const mats = mods["src/world/mesher.js"].createVoxelMaterials(atlas.texture);
  const scene = new mockThree.Scene();
  const camera = new mockThree.PerspectiveCamera(75, 16 / 9, 0.05, 300);
  const { World } = mods["src/world/world.js"];
  const { buildChunkMeshes } = mods["src/world/mesher.js"];
  const world = new World(scene, {
    seed: "smoke",
    worldType: "default",
    renderDistance: 2,
    meshBuilder: (w, c) => buildChunkMeshes(w, c, atlas, mats, true),
  });
  world.ensureChunk(0, 0);
  world.ensurePortalAt(8, 50, 8);
  world.updateChunks({ x: 8, y: 50, z: 8 }, true);
  const c0 = world.getChunk(0, 0);
  assert.ok(c0.meshes.opaque?.geometry.getAttribute("aFlag"), "Chunk mesh must attach aFlag attribute");
  assert.ok(c0.meshes.water?.geometry.getAttribute("aFlag"), "Portal/water mesh must attach aFlag attribute");

  const netherWorld = new World(scene, {
    seed: "smoke-nether",
    dimension: "nether",
    renderDistance: 1,
    meshBuilder: (w, c) => buildChunkMeshes(w, c, atlas, mats, true),
  });
  netherWorld.updateChunks({ x: 8, y: 54, z: 8 }, true);

  // 3. Sky, Sound, Player, Inventory
  const sky = new mods["src/sky/sky.js"].SkySystem(scene, atlas.mobTextures);
  const sound = new mods["src/audio/sound.js"].SoundEngine();
  const player = new mods["src/player/player.js"].Player(scene, camera, world, atlas, sound);
  const inv = new mods["src/player/inventory.js"].InventoryManager();
  inv.initStarterItems("survival");
  player.addMouseSway(0.05, -0.02);
  player.coyoteTimer = 0.08;
  player.update(0.016, { KeyW: true, Space: true }, { fov: 75, legacyShiftSprint: false, sensitivity: 1 });
  assert.ok(player.vel.y > 0, "Jump buffer + coyote time should trigger smooth jump");
  sky.update(0.016, player.pos, mats.uniforms, 4, false, 0, "overworld");
  assert.ok(mats.uniforms.uSunDir.value.length() > 0.9, "SkySystem must update normalized uSunDir");
  sky.update(0.016, player.pos, mats.uniforms, 4, false, 0, "nether");

  // 4. All 10 Mob types (including Pigman), Shearing, Breeding, XP orbs & Ender Pearls
  const entities = new mods["src/entities/mobs.js"].EntityManager(scene, world, atlas, sound);
  for (const mtype of ["pig", "cow", "sheep", "chicken", "zombie", "skeleton", "creeper", "spider", "enderman", "pigman"]) {
    entities.spawnMob(mtype, 8.5, 45, 8.5);
  }
  const { BLOCK, ITEM } = mods["src/constants.js"];
  const sheep1 = entities.spawnMob("sheep", 10, 45, 10);
  assert.ok(sheep1.shadow, "Spawned mob should carry ground contact shadow mesh");
  const sheep2 = entities.spawnMob("sheep", 11, 45, 10);
  assert.equal(entities.shearSheep(sheep1), true);
  assert.equal(sheep1.sheared, true);
  assert.equal(entities.tryFeedMob(sheep1, ITEM.WHEAT), true);
  assert.equal(entities.tryFeedMob(sheep2, ITEM.WHEAT), true);
  assert.ok(entities.mobs.some((m) => m.isBaby && m.type === "sheep"), "Breeding two fed sheep must spawn a baby sheep");
  void BLOCK;
  entities.spawnXpOrb(8.5, 45, 8.5, 5);
  entities.spawnEnderPearl(player.pos, new mockThree.Vector3(1, 0.2, 0));
  entities.update(0.016, player, sky, () => { }, () => true, () => { });

  // 5. UI Manager across all routes & containers
  const { UIManager } = mods["src/ui/ui.js"];
  const ui = new UIManager(makeMockEl("div"), atlas, {
    getSettings: () => ({ fov: 75, renderDistance: 5, sensitivity: 1, sfxVolume: 0.6, musicVolume: 0.2, smoothLighting: true, legacyShiftSprint: false }),
    getPlayer: () => player,
    onPlaySound() { },
    onStartNewWorld() { },
    onLoadWorld() { },
    onDeleteWorld() { },
    onExportWorld() { },
    onImportWorld() { },
    onResume() { },
    onSaveWorld() { },
    onToggleGamemode() { },
    onSettingsChanged() { },
    onRespawn() { },
    onQuitToTitle() { },
    onSubmitChat() { },
  });
  for (const route of ["title", "select", "create", "options", "controls"]) {
    ui.showTitle(true, route);
  }
  ui.showTitle(false);
  ui.minimapOpen = true;
  ui.unlockAdvancement("nether", "We Need to Go Deeper", BLOCK.OBSIDIAN);
  assert.ok(ui.unlockedAdv.has("nether"));
  ui.updateHUD(player, inv, world, sky, 60, null);
  for (const cType of ["inventory", "crafting", "chest", "furnace"]) {
    const key = "1,36,1";
    if (cType === "chest") world.chests.set(key, new Array(27).fill(null));
    if (cType === "furnace") world.furnaces.set(key, { input: null, fuel: null, output: null, burnTime: 0, burnMax: 0, cookTime: 0 });
    inv.activeContainer = { type: cType, key };
    ui.renderContainer(inv, world, player);
  }
  ui.openPauseMenu({ fov: 75, renderDistance: 5, sensitivity: 1, sfxVolume: 0.6, musicVolume: 0.2, smoothLighting: true, legacyShiftSprint: false }, player);
});

test("Full src/main.js startup and first animation frame execute cleanly without errors", async () => {
  const html = fs.readFileSync("mc lite.html", "utf8");
  const m = html.match(/<script type="module">([\s\S]*?)<\/script>/);
  assert.ok(m);

  const code = m[1].replace(/^\s*import\s+\*\s+as\s+THREE\s+from\s+"three";\s*/m, "");
  const mockThree = makeMockThree();
  const idMap = new Map();
  const getById = (id) => {
    if (!idMap.has(id)) idMap.set(id, makeMockEl("div"));
    return idMap.get(id);
  };
  const mockDoc = {
    documentElement: makeMockEl("html"),
    body: makeMockEl("body"),
    createElement: (tag) => makeMockEl(tag),
    getElementById: getById,
    querySelector: () => makeMockEl("div"),
    addEventListener() { },
    pointerLockElement: null,
    exitPointerLock() { },
  };
  let rafCallback = null;
  const mockWin = {
    innerWidth: 1280,
    innerHeight: 720,
    devicePixelRatio: 1,
    addEventListener() { },
    localStorage: { getItem: () => null, setItem() { } },
    document: mockDoc,
    performance: { now: () => 1000 },
    requestAnimationFrame: (fn) => {
      if (!rafCallback) rafCallback = fn;
      return 1;
    },
  };

  const entryFn = new Function(
    "THREE",
    "document",
    "window",
    "localStorage",
    "performance",
    "requestAnimationFrame",
    code
  );
  entryFn(
    mockThree,
    mockDoc,
    mockWin,
    mockWin.localStorage,
    mockWin.performance,
    mockWin.requestAnimationFrame
  );

  // Let async init() microtasks settle
  await new Promise((r) => setTimeout(r, 20));
  assert.ok(getById("app").innerHTML.includes("menu-screen"), "App DOM must render menu screen");
  assert.ok(getById("menu-screen").innerHTML.includes("Singleplayer"), "Title screen must render Singleplayer button");
  assert.ok(typeof rafCallback === "function", "animate() must schedule requestAnimationFrame");
  assert.doesNotThrow(() => rafCallback(), "First panorama animation frame must render without throwing");
});
