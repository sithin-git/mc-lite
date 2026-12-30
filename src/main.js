import * as THREE from "three";
import {
  BLOCK,
  ITEM,
  REACH_DISTANCE,
  MAX_HEALTH,
  MAX_HUNGER,
  WORLD_HEIGHT,
  TOOL_TYPE,
  BIOME,
} from "./constants.js";
import { buildTextureAtlas } from "./textures/atlas.js";
import {
  getDef,
  isSolid,
  isLiquid,
  isReplaceable,
  getMiningSeconds,
  getBlockDrops,
  getBlockXpDrop,
  findItemByName,
} from "./world/blocks.js";
import { createVoxelMaterials, buildChunkMeshes } from "./world/mesher.js";
import { World } from "./world/world.js";
import { SkySystem } from "./sky/sky.js";
import { Player } from "./player/player.js";
import { EntityManager } from "./entities/mobs.js";
import { InventoryManager, tickFurnaceState } from "./player/inventory.js";
import { SoundEngine } from "./audio/sound.js";
import {
  loadSettings,
  saveSettings,
  listWorlds,
  saveWorldData,
  loadWorldData,
  deleteWorldData,
  serializeGameState,
} from "./storage/persistence.js";
import { UIManager } from "./ui/ui.js";

// --- Renderer & Core Three.js Setup ---
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
if (THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
if (THREE.NoToneMapping !== undefined) renderer.toneMapping = THREE.NoToneMapping;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.05, 320);
camera.rotation.order = "YXZ";
scene.add(camera);

const atlas = buildTextureAtlas();
const materials = createVoxelMaterials(atlas.texture);
const sound = new SoundEngine();
let settings = loadSettings();

let worldMeta = null;
let world = null;
let panoramaWorld = null;
let panoramaCenter = new THREE.Vector3(8, 56, 8);
let sky = new SkySystem(scene, atlas.mobTextures);
let player = null;
let entities = null;
let inventory = new InventoryManager();

let keys = {};
let mouseDown = [false, false, false];
let miningSoundTimer = 0;
let autosaveTimer = 0;
let advTimer = 0;
let portalCooldown = 0;
let fpsFrames = 0;
let fpsTimer = 0;
let currentFps = 60;
let sleepingLock = false;
let dimStores = {
  overworld: { modifiedBlocks: [], chests: [], furnaces: [] },
  nether: { modifiedBlocks: [], chests: [], furnaces: [] },
};

function buildPanorama() {
  disposePanorama();
  panoramaWorld = new World(scene, {
    seed: "panorama-404",
    worldType: "default",
    renderDistance: 2,
    smoothLighting: true,
    meshBuilder: (w, c) => buildChunkMeshes(w, c, atlas, materials, true),
  });
  const sp = panoramaWorld.getSpawnPoint();
  panoramaCenter.set(sp.x, Math.max(52, sp.y + 12), sp.z);
  panoramaWorld.updateChunks(panoramaCenter, true);
  sky.timeOfDay = 0.36;
  sky.setWeather("clear");
}

function disposePanorama() {
  if (!panoramaWorld) return;
  for (const chunk of panoramaWorld.chunks.values()) {
    for (const m of Object.values(chunk.meshes)) {
      if (m) {
        scene.remove(m);
        m.geometry.dispose();
      }
    }
  }
  panoramaWorld = null;
}

// --- UI Manager & Callbacks ---
const ui = new UIManager(document.getElementById("app"), atlas, {
  getSettings: () => settings,
  getPlayer: () => player,
  onStartNewWorld: async ({ name, seed, mode, worldType }) => {
    sound.unlock();
    sound.play("click");
    const id = `w_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    await startWorld({ id, name, seed, mode, worldType }, null);
  },
  onLoadWorld: async (id) => {
    sound.unlock();
    sound.play("click");
    const data = await loadWorldData(id);
    if (!data) {
      ui.showToast("Failed to load world");
      return;
    }
    await startWorld(
      { id: data.id, name: data.name, seed: data.seed, mode: data.mode, worldType: data.worldType },
      data
    );
  },
  onDeleteWorld: async (id) => {
    await deleteWorldData(id);
    ui.refreshSavedWorlds(await listWorlds());
  },
  onExportWorld: async (id) => {
    const data = await loadWorldData(id);
    if (!data) return;
    const blob = new Blob([JSON.stringify(data)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${(data.name || "world").replace(/[^a-z0-9_-]+/gi, "_")}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  },
  onImportWorld: async (data) => {
    if (!data || !data.seed) {
      ui.showToast("Invalid save file");
      return;
    }
    data.id = `w_${Date.now()}`;
    await saveWorldData(data);
    ui.refreshSavedWorlds(await listWorlds());
    ui.showToast(`Imported "${data.name || "World"}"`);
  },
  onResume: () => {
    sound.play("click");
    ui.closePauseMenu();
    requestLock();
  },
  onSaveWorld: async (toast = false) => {
    await persistCurrentWorld();
    if (toast) ui.showToast("World Saved!");
  },
  onToggleGamemode: () => {
    if (!player) return;
    player.mode = player.mode === "survival" ? "creative" : "survival";
    if (player.mode === "survival") player.flying = false;
    else {
      player.health = MAX_HEALTH;
      player.hunger = MAX_HUNGER;
    }
    ui.pushChat(`Game mode set to ${player.mode}`, "#9ae678");
  },
  onSettingsChanged: (rebuildChunks = false) => {
    saveSettings(settings);
    applySettings(rebuildChunks);
  },
  onRespawn: () => {
    if (!player) return;
    player.respawn();
    ui.hideDeathScreen();
    requestLock();
  },
  onQuitToTitle: async () => {
    await persistCurrentWorld();
    teardownWorld();
    buildPanorama();
    ui.showTitle(true, "title");
    ui.refreshSavedWorlds(await listWorlds());
  },
  onPlaySound: (name) => sound.play(name),
  onSubmitChat: (text) => handleChatOrCommand(text),
});

function applySettings(rebuildChunks = false) {
  sound.sfxVolume = settings.sfxVolume;
  sound.musicVolume = settings.musicVolume;
  materials.uniforms.uSmoothLighting.value = settings.smoothLighting ? 1.0 : 0.0;
  if (world) {
    world.renderDistance = settings.renderDistance;
    world.smoothLighting = settings.smoothLighting;
    if (rebuildChunks) {
      for (const c of world.chunks.values()) c.dirty = true;
    }
  }
}

function clearWorldChunkMeshes(w) {
  if (!w) return;
  for (const chunk of w.chunks.values()) {
    for (const m of Object.values(chunk.meshes)) {
      if (m) {
        scene.remove(m);
        m.geometry.dispose();
      }
    }
  }
}

function loadDimStoreIntoWorld(w, store) {
  if (!store) return;
  for (const [pk, id, m] of store.modifiedBlocks || []) {
    w.modifiedBlocks.set(pk, { id, meta: m || 0 });
  }
  for (const [pk, slots] of store.chests || []) {
    w.chests.set(pk, slots);
  }
  for (const [pk, st] of store.furnaces || []) {
    w.furnaces.set(pk, st);
  }
}

function snapshotActiveDimToStore() {
  if (!world) return;
  const dim = world.dimension === "nether" ? "nether" : "overworld";
  dimStores[dim] = {
    modifiedBlocks: Array.from(world.modifiedBlocks.entries()).map(([pk, v]) => [pk, v.id, v.meta || 0]),
    chests: Array.from(world.chests.entries()),
    furnaces: Array.from(world.furnaces.entries()),
  };
}

function teardownWorld() {
  if (document.pointerLockElement) document.exitPointerLock();
  clearWorldChunkMeshes(world);
  if (entities) entities.clearAll();
  if (player) {
    scene.remove(player.steve.root);
    scene.remove(player.outline);
    scene.remove(player.crackMesh);
    camera.remove(player.handGroup);
  }
  world = null;
  player = null;
  entities = null;
  worldMeta = null;
  portalCooldown = 0;
  keys = {};
  mouseDown = [false, false, false];
  dimStores = {
    overworld: { modifiedBlocks: [], chests: [], furnaces: [] },
    nether: { modifiedBlocks: [], chests: [], furnaces: [] },
  };
}

async function startWorld(meta, savedData) {
  disposePanorama();
  teardownWorld();
  worldMeta = meta;
  applySettings(false);

  const activeDim = savedData?.dimension === "nether" ? "nether" : "overworld";
  ui.unlockedAdv = new Set(savedData?.advancements || []);
  dimStores = {
    overworld: {
      modifiedBlocks: savedData?.modifiedBlocks || [],
      chests: savedData?.chests || [],
      furnaces: savedData?.furnaces || [],
    },
    nether: {
      modifiedBlocks: savedData?.nether?.modifiedBlocks || [],
      chests: savedData?.nether?.chests || [],
      furnaces: savedData?.nether?.furnaces || [],
    },
  };

  world = new World(scene, {
    seed: meta.seed,
    worldType: meta.worldType || "default",
    dimension: activeDim,
    renderDistance: settings.renderDistance,
    smoothLighting: settings.smoothLighting,
    meshBuilder: (w, c) => buildChunkMeshes(w, c, atlas, materials, w.smoothLighting),
  });

  if (savedData) {
    loadDimStoreIntoWorld(world, dimStores[activeDim]);
    sky.dayCount = savedData.dayCount || 1;
    sky.timeOfDay = savedData.timeOfDay ?? 0.34;
    sky.setWeather(savedData.weather || "clear");
  } else {
    sky.dayCount = 1;
    sky.timeOfDay = 0.34;
    sky.setWeather("clear");
  }

  player = new Player(scene, camera, world, atlas, sound);
  player.mode = meta.mode || "survival";
  entities = new EntityManager(scene, world, atlas, sound);
  inventory = new InventoryManager();

  if (savedData && savedData.player) {
    const p = savedData.player;
    player.pos.set(p.x, p.y, p.z);
    player.yaw = p.yaw || 0;
    player.pitch = p.pitch || 0;
    player.health = p.health ?? MAX_HEALTH;
    player.hunger = p.hunger ?? MAX_HUNGER;
    player.saturation = p.saturation ?? 5;
    player.oxygen = p.oxygen ?? 300;
    player.flying = !!p.flying;
    player.xp = p.xp || 0;
    player.xpLevel = p.xpLevel || 0;
    player.spawnPoint = p.spawnPoint || null;
    if (savedData.inventory?.slots) {
      inventory.slots = savedData.inventory.slots;
      inventory.selectedSlot = savedData.inventory.selectedSlot || 0;
    }
    if (savedData.inventory?.armor) {
      inventory.armor = savedData.inventory.armor;
      player.updateArmorVisuals(inventory.armor);
    }
  } else {
    const sp = world.getSpawnPoint();
    player.pos.set(sp.x, sp.y, sp.z);
    player.fallPeakY = sp.y;
    inventory.initStarterItems(player.mode);
  }

  world.updateChunks(player.pos, true);
  updateHeldSelection();

  ui.showTitle(false);
  ui.pushChat(`Loaded "${meta.name}" (Seed: ${meta.seed})`, "#9ae678");
  ui.pushChat(`Press E for Inventory · T for Chat · M for Map · P/Esc for Menu`, "#d8e4ff");
  await persistCurrentWorld();
  requestLock();
}

function switchDimension(targetDim) {
  if (!world || !player || !worldMeta || world.dimension === targetDim) return;
  snapshotActiveDimToStore();

  const scale = targetDim === "nether" ? 1 / 8 : 8;
  const destX = Math.floor(player.pos.x * scale);
  const destZ = Math.floor(player.pos.z * scale);

  clearWorldChunkMeshes(world);
  if (entities) entities.clearAll();

  world = new World(scene, {
    seed: worldMeta.seed,
    worldType: worldMeta.worldType || "default",
    dimension: targetDim,
    renderDistance: settings.renderDistance,
    smoothLighting: settings.smoothLighting,
    meshBuilder: (w, c) => buildChunkMeshes(w, c, atlas, materials, w.smoothLighting),
  });
  loadDimStoreIntoWorld(world, dimStores[targetDim]);

  player.world = world;
  if (entities) entities.world = world;

  world.ensureChunk(Math.floor(destX / 16), Math.floor(destZ / 16));
  let destY = 54;
  if (targetDim === "overworld") {
    destY = 66;
    for (let y = WORLD_HEIGHT - 6; y >= 36; y--) {
      if (isSolid(world.getBlock(destX, y, destZ))) {
        destY = y + 1;
        break;
      }
    }
  }

  const spawnPos = world.ensurePortalAt(destX, destY, destZ);
  player.pos.set(spawnPos.x, spawnPos.y, spawnPos.z);
  player.vel.set(0, 0, 0);
  player.fallPeakY = spawnPos.y;
  player.portalTimer = 0;
  player.inPortal = false;
  portalCooldown = 3.0;

  world.updateChunks(player.pos, true);
  sound.play("teleport");
  ui.pushChat(
    targetDim === "nether" ? "Entered The Nether!" : "Returned to the Overworld!",
    targetDim === "nether" ? "#ff7b7b" : "#9ae678"
  );
  if (targetDim === "nether") {
    ui.unlockAdvancement("nether", "We Need to Go Deeper", BLOCK.OBSIDIAN);
  }
  persistCurrentWorld();
}

async function persistCurrentWorld() {
  if (!worldMeta || !world || !player) return;
  const data = serializeGameState(worldMeta, world, player, inventory, sky, {
    dimStores,
    advancements: Array.from(ui.unlockedAdv || []),
  });
  await saveWorldData(data);
}

function requestLock() {
  if (!ui.inTitle && !ui.pauseOpen && !ui.chatOpen && !inventory.activeContainer && !player?.dead) {
    renderer.domElement.requestPointerLock?.();
  }
}

function updateHeldSelection() {
  if (!player) return;
  const item = inventory.getSelectedItem();
  player.updateHeldMesh(item?.id || 0);
  ui.showItemLabel(item ? getDef(item.id).name : "");
}

function getEyeOriginAndDir() {
  const origin = new THREE.Vector3(
    player.pos.x,
    player.pos.y + (player.sneaking ? 1.32 : 1.62),
    player.pos.z
  );
  const dir = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(player.pitch, player.yaw, 0, "YXZ"));
  return { origin, dir };
}

function openContainer(type, key = null) {
  if (document.pointerLockElement) document.exitPointerLock();
  inventory.craftSize = type === "crafting" ? 3 : 2;
  inventory.activeContainer = { type, key };
  ui.renderContainer(inventory, world, player);
}

function closeContainer() {
  if (!inventory.activeContainer) return;
  inventory.returnCraftGridToInventory((id, count) => {
    const { origin, dir } = getEyeOriginAndDir();
    entities.spawnDrop(id, count, origin.x + dir.x, origin.y, origin.z);
  });
  inventory.activeContainer = null;
  ui.renderContainer(inventory, world, player);
  updateHeldSelection();
  requestLock();
}

function breakBlockAt(bx, by, bz) {
  const id = world.getBlock(bx, by, bz);
  if (id === BLOCK.AIR || id === BLOCK.BEDROCK) return;
  const meta = world.getMeta(bx, by, bz);
  const def = getDef(id);

  if (player.mode === "survival") {
    const held = inventory.getSelectedItem();
    const drops = getBlockDrops(id, meta, held?.id || 0);
    for (const d of drops) {
      entities.spawnDrop(d.id, d.count, bx + 0.5, by + 0.5, bz + 0.5);
    }
    const xpDrop = getBlockXpDrop(id);
    if (xpDrop > 0) entities.spawnXpOrb(bx + 0.5, by + 0.5, bz + 0.5, xpDrop);

    if (id === BLOCK.CHEST) {
      const cSlots = world.chests.get(`${bx},${by},${bz}`);
      if (cSlots) {
        for (const s of cSlots) {
          if (s) entities.spawnDrop(s.id, s.count, bx + 0.5, by + 0.5, bz + 0.5);
        }
      }
    }
    if (held && getDef(held.id).tool) {
      if (inventory.damageSelectedTool(1)) sound.play("toolBreak");
      updateHeldSelection();
    }
    player.addExhaustion(0.025);
  }

  sound.playBlock("break", def.soundGroup);
  entities.spawnBurst(bx + 0.5, by + 0.5, bz + 0.5, def.color || 0x888888, 12, 3.2);
  world.setBlock(bx, by, bz, BLOCK.AIR);
  if (id === BLOCK.OAK_LOG || id === BLOCK.BIRCH_LOG) {
    ui.unlockAdvancement("wood", "Getting Wood", BLOCK.OAK_LOG);
  }

  // Paired Door & Paired Bed cleanup
  if (id === BLOCK.DOOR_BOTTOM && world.getBlock(bx, by + 1, bz) === BLOCK.DOOR_TOP) {
    world.setBlock(bx, by + 1, bz, BLOCK.AIR);
  } else if (id === BLOCK.DOOR_TOP && world.getBlock(bx, by - 1, bz) === BLOCK.DOOR_BOTTOM) {
    world.setBlock(bx, by - 1, bz, BLOCK.AIR);
  } else if (id === BLOCK.BED_FOOT || id === BLOCK.BED_HEAD) {
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nid = world.getBlock(bx + dx, by, bz + dz);
      if (nid === BLOCK.BED_HEAD || nid === BLOCK.BED_FOOT) {
        world.setBlock(bx + dx, by, bz + dz, BLOCK.AIR);
      }
    }
  }

  // Cascade unsupported blocks above
  let upY = by + 1;
  while (upY < WORLD_HEIGHT) {
    const aboveId = world.getBlock(bx, upY, bz);
    if (
      aboveId === BLOCK.TORCH ||
      aboveId === BLOCK.TALL_GRASS ||
      aboveId === BLOCK.POPPY ||
      aboveId === BLOCK.DANDELION ||
      aboveId === BLOCK.OAK_SAPLING ||
      aboveId === BLOCK.WHEAT_CROP ||
      aboveId === BLOCK.DEAD_BUSH ||
      aboveId === BLOCK.SUGAR_CANE ||
      aboveId === BLOCK.CACTUS
    ) {
      const ameta = world.getMeta(bx, upY, bz);
      if (player.mode === "survival") {
        for (const d of getBlockDrops(aboveId, ameta, 0)) {
          entities.spawnDrop(d.id, d.count, bx + 0.5, upY + 0.5, bz + 0.5);
        }
      }
      world.setBlock(bx, upY, bz, BLOCK.AIR);
      upY++;
    } else {
      break;
    }
  }
}

function getPlayerFacingDir() {
  const deg = (((-player.yaw * 180) / Math.PI) % 360 + 360) % 360;
  if (deg >= 315 || deg < 45) return 0; // South(+Z)
  if (deg >= 45 && deg < 135) return 1; // West(-X)
  if (deg >= 135 && deg < 225) return 2; // North(-Z)
  return 3; // East(+X)
}

function getPlayerForwardXZ() {
  const deg = (((-player.yaw * 180) / Math.PI) % 360 + 360) % 360;
  if (deg >= 315 || deg < 45) return [0, -1]; // looking North
  if (deg >= 45 && deg < 135) return [1, 0]; // looking East
  if (deg >= 135 && deg < 225) return [0, 1]; // looking South
  return [-1, 0]; // looking West
}

function handlePrimaryClick() {
  if (!player || player.dead || sleepingLock) return;
  player.swing = 1;
  const { origin, dir } = getEyeOriginAndDir();

  const mobHit = entities.raycastMobs(origin, dir, 4.2);
  const blkHit = world.raycast(origin, dir, REACH_DISTANCE);

  if (mobHit && (!blkHit || mobHit.distance <= blkHit.distance)) {
    const held = inventory.getSelectedItem();
    const heldDef = held ? getDef(held.id) : null;
    const baseDmg = heldDef?.tool?.damage || 1.5;
    const isCrit = !player.onGround && player.vel.y < -1.0;
    const finalDmg = isCrit ? Math.round(baseDmg * 1.5) : baseDmg;
    const knock = dir.clone().setY(0).normalize();
    if (entities.damageMob(mobHit.mob, finalDmg, knock, isCrit)) {
      if (held && heldDef?.tool && player.mode === "survival") {
        if (inventory.damageSelectedTool(1)) sound.play("toolBreak");
        updateHeldSelection();
      }
      player.addExhaustion(0.1);
      if (mobHit.mob.dead && (mobHit.mob.isHostile || mobHit.mob.type === "pigman")) {
        ui.unlockAdvancement("hunter", "Monster Hunter", ITEM.IRON_SWORD);
      }
    }
    return;
  }

  if (blkHit) {
    if (player.mode === "creative" || getMiningSeconds(blkHit.blockId, inventory.getSelectedItem()?.id) === 0) {
      breakBlockAt(blkHit.x, blkHit.y, blkHit.z);
    } else {
      player.miningTarget = { x: blkHit.x, y: blkHit.y, z: blkHit.z, id: blkHit.blockId };
      player.miningProgress = 0;
    }
  }
}

function handleSecondaryClick() {
  if (!player || player.dead || sleepingLock) return;
  player.swing = 1;
  const { origin, dir } = getEyeOriginAndDir();
  const hit = world.raycast(origin, dir, REACH_DISTANCE);
  const held = inventory.getSelectedItem();
  const heldDef = held ? getDef(held.id) : null;

  // 0. Mob interactions: Shearing & Breeding
  const mobHit = entities.raycastMobs(origin, dir, 4.0);
  if (mobHit && (!hit || mobHit.distance <= hit.distance) && held) {
    if (held.id === ITEM.SHEARS && entities.shearSheep(mobHit.mob)) {
      ui.unlockAdvancement("shear", "Have a Shearful Day", ITEM.SHEARS);
      if (player.mode === "survival") {
        if (inventory.damageSelectedTool(1)) sound.play("toolBreak");
        updateHeldSelection();
      }
      return;
    }
    if (entities.tryFeedMob(mobHit.mob, held.id)) {
      sound.play("eat");
      if (player.mode === "survival") {
        inventory.consumeSelected(1);
        updateHeldSelection();
      }
      return;
    }
  }

  // 1. Block interactions
  if (hit && !player.sneaking) {
    if (hit.blockId === BLOCK.CRAFTING_TABLE) {
      sound.play("click");
      openContainer("crafting");
      return;
    }
    if (hit.blockId === BLOCK.CHEST) {
      sound.play("click");
      const k = `${hit.x},${hit.y},${hit.z}`;
      if (!world.chests.has(k)) world.chests.set(k, new Array(27).fill(null));
      openContainer("chest", k);
      return;
    }
    if (hit.blockId === BLOCK.FURNACE || hit.blockId === BLOCK.LIT_FURNACE) {
      sound.play("click");
      const k = `${hit.x},${hit.y},${hit.z}`;
      if (!world.furnaces.has(k)) {
        world.furnaces.set(k, { input: null, fuel: null, output: null, burnTime: 0, burnMax: 0, cookTime: 0 });
      }
      openContainer("furnace", k);
      return;
    }
    if (hit.blockId === BLOCK.BED_FOOT || hit.blockId === BLOCK.BED_HEAD) {
      player.spawnPoint = { x: hit.x + 0.5, y: hit.y + 0.65, z: hit.z + 0.5 };
      ui.showToast("Respawn point set");
      if (sky.isNight() || sky.timeOfDay > 0.72 || sky.timeOfDay < 0.22) {
        sleepingLock = true;
        ui.flashSleepOverlay(true);
        setTimeout(() => {
          sky.dayCount++;
          sky.setNamedTime("day");
          sky.setWeather("clear");
          ui.flashSleepOverlay(false);
          sleepingLock = false;
        }, 1200);
      } else {
        ui.showToast("Respawn point set (You can only sleep at night)");
      }
      return;
    }
    if (hit.blockId === BLOCK.DOOR_BOTTOM || hit.blockId === BLOCK.DOOR_TOP) {
      const m = hit.meta ^ 4;
      world.setBlock(hit.x, hit.y, hit.z, hit.blockId, m);
      if (hit.blockId === BLOCK.DOOR_BOTTOM && world.getBlock(hit.x, hit.y + 1, hit.z) === BLOCK.DOOR_TOP) {
        world.setBlock(hit.x, hit.y + 1, hit.z, BLOCK.DOOR_TOP, m);
      } else if (hit.blockId === BLOCK.DOOR_TOP && world.getBlock(hit.x, hit.y - 1, hit.z) === BLOCK.DOOR_BOTTOM) {
        world.setBlock(hit.x, hit.y - 1, hit.z, BLOCK.DOOR_BOTTOM, m);
      }
      sound.playBlock("place", "wood");
      return;
    }
    if (hit.blockId === BLOCK.TNT) {
      world.setBlock(hit.x, hit.y, hit.z, BLOCK.AIR);
      entities.spawnPrimedTNT(hit.x, hit.y, hit.z);
      return;
    }
  }

  if (!held) return;

  // 2. Equip armor with right-click
  if (heldDef.armor) {
    const slot = heldDef.armor.slot;
    const prev = inventory.armor[slot];
    inventory.armor[slot] = held;
    inventory.slots[inventory.selectedSlot] = prev;
    player.updateArmorVisuals(inventory.armor);
    sound.play("click");
    updateHeldSelection();
    return;
  }

  // 3. Throw Ender Pearl
  if (held.id === ITEM.ENDER_PEARL) {
    entities.spawnEnderPearl(origin.clone().addScaledVector(dir, 0.5), dir);
    sound.play("bow");
    if (player.mode === "survival") {
      inventory.consumeSelected(1);
      updateHeldSelection();
    }
    return;
  }

  // 4. Bone Meal fertilization
  if (hit && held.id === ITEM.BONEMEAL) {
    let used = false;
    if (hit.blockId === BLOCK.WHEAT_CROP && hit.meta < 7) {
      world.setBlock(hit.x, hit.y, hit.z, BLOCK.WHEAT_CROP, Math.min(7, hit.meta + 3));
      used = true;
    } else if (hit.blockId === BLOCK.OAK_SAPLING) {
      world.growSapling(hit.x, hit.y, hit.z);
      used = true;
    } else if (hit.blockId === BLOCK.GRASS) {
      for (let dx = -2; dx <= 2; dx++) {
        for (let dz = -2; dz <= 2; dz++) {
          const gx = hit.x + dx, gz = hit.z + dz;
          if (world.getBlock(gx, hit.y, gz) === BLOCK.GRASS && world.getBlock(gx, hit.y + 1, gz) === BLOCK.AIR && Math.random() < 0.45) {
            const fl = Math.random() < 0.7 ? BLOCK.TALL_GRASS : Math.random() < 0.5 ? BLOCK.POPPY : BLOCK.DANDELION;
            world.setBlock(gx, hit.y + 1, gz, fl);
          }
        }
      }
      used = true;
    }
    if (used) {
      entities.spawnBurst(hit.x + 0.5, hit.y + 1.0, hit.z + 0.5, 0x6ef048, 12, 2.5);
      if (player.mode === "survival") {
        inventory.consumeSelected(1);
        updateHeldSelection();
      }
      return;
    }
  }

  // 5. Bucket scoop
  if (held.id === ITEM.BUCKET) {
    for (let d = 0.4; d <= REACH_DISTANCE; d += 0.25) {
      const p = origin.clone().addScaledVector(dir, d);
      const bx = Math.floor(p.x), by = Math.floor(p.y), bz = Math.floor(p.z);
      const b = world.getBlock(bx, by, bz);
      if (b === BLOCK.WATER || b === BLOCK.LAVA) {
        if (world.getMeta(bx, by, bz) === 0) {
          world.setBlock(bx, by, bz, BLOCK.AIR);
          const filledId = b === BLOCK.WATER ? ITEM.WATER_BUCKET : ITEM.LAVA_BUCKET;
          if (player.mode === "survival") {
            inventory.consumeSelected(1);
            inventory.addItem(filledId, 1);
            updateHeldSelection();
          }
          sound.play("splash");
          return;
        }
      }
      if (isSolid(b)) break;
    }
  }

  // 6. Water / Lava Bucket placement
  if (hit && (held.id === ITEM.WATER_BUCKET || held.id === ITEM.LAVA_BUCKET)) {
    const px = hit.x + hit.nx, py = hit.y + hit.ny, pz = hit.z + hit.nz;
    if (!isSolid(world.getBlock(px, py, pz))) {
      world.setBlock(px, py, pz, held.id === ITEM.WATER_BUCKET ? BLOCK.WATER : BLOCK.LAVA, 0);
      if (player.mode === "survival") {
        inventory.slots[inventory.selectedSlot] = { id: ITEM.BUCKET, count: 1, damage: 0 };
        updateHeldSelection();
      }
      sound.play("splash");
      return;
    }
  }

  // 7. Bow shooting
  if (held.id === ITEM.BOW) {
    if (player.mode === "creative" || inventory.consumeItem(ITEM.ARROW, 1)) {
      entities.spawnArrow(origin.clone().addScaledVector(dir, 0.5), dir, true, 7);
      sound.play("bow");
      if (player.mode === "survival") {
        if (inventory.damageSelectedTool(1)) sound.play("toolBreak");
        updateHeldSelection();
      }
    } else {
      ui.showToast("Out of Arrows!");
    }
    return;
  }

  // 8. Flint and Steel on TNT or Obsidian Nether Portal frame
  if (hit && held.id === ITEM.FLINT_AND_STEEL && hit.blockId === BLOCK.TNT) {
    world.setBlock(hit.x, hit.y, hit.z, BLOCK.AIR);
    entities.spawnPrimedTNT(hit.x, hit.y, hit.z);
    if (player.mode === "survival") {
      if (inventory.damageSelectedTool(1)) sound.play("toolBreak");
      updateHeldSelection();
    }
    return;
  }
  if (hit && held.id === ITEM.FLINT_AND_STEEL && hit.blockId === BLOCK.OBSIDIAN) {
    const px = hit.x + hit.nx, py = hit.y + hit.ny, pz = hit.z + hit.nz;
    if (world.tryLightPortal(px, py, pz)) {
      sound.play("fuse");
      ui.pushChat("Nether Portal ignited!", "#d88aff");
      if (player.mode === "survival") {
        if (inventory.damageSelectedTool(1)) sound.play("toolBreak");
        updateHeldSelection();
      }
      return;
    }
  }

  // 9. Hoe tilling dirt/grass into farmland
  if (hit && heldDef.tool?.type === TOOL_TYPE.HOE) {
    if ((hit.blockId === BLOCK.GRASS || hit.blockId === BLOCK.DIRT) && world.getBlock(hit.x, hit.y + 1, hit.z) === BLOCK.AIR) {
      world.setBlock(hit.x, hit.y, hit.z, BLOCK.FARMLAND, 1);
      sound.playBlock("place", "grass");
      if (player.mode === "survival") {
        if (inventory.damageSelectedTool(1)) sound.play("toolBreak");
        updateHeldSelection();
      }
      return;
    }
  }

  // 10. Food eating
  if (heldDef.food && player.mode === "survival" && player.hunger < MAX_HUNGER) {
    player.eatTimer = 0.01;
    return;
  }

  // 11. Place Block / Seeds / Door / Bed / Stairs
  if (hit && heldDef.placeBlock) {
    const targetReplace = isReplaceable(hit.blockId) && !isLiquid(hit.blockId);
    const px = targetReplace ? hit.x : hit.x + hit.nx;
    const py = targetReplace ? hit.y : hit.y + hit.ny;
    const pz = targetReplace ? hit.z : hit.z + hit.nz;
    if (py < 1 || py >= WORLD_HEIGHT - 1) return;

    const existing = world.getBlock(px, py, pz);
    if (existing !== BLOCK.AIR && !isReplaceable(existing)) return;

    const placeId = heldDef.placeBlock;
    if (held.id === ITEM.WHEAT_SEEDS && world.getBlock(px, py - 1, pz) !== BLOCK.FARMLAND) {
      return;
    }

    if (held.id === ITEM.OAK_DOOR_ITEM) {
      if (world.getBlock(px, py + 1, pz) !== BLOCK.AIR) return;
      const facing = getPlayerFacingDir();
      world.setBlock(px, py, pz, BLOCK.DOOR_BOTTOM, facing);
      world.setBlock(px, py + 1, pz, BLOCK.DOOR_TOP, facing);
      if (player.mode === "survival") {
        inventory.consumeSelected(1);
        updateHeldSelection();
      }
      sound.playBlock("place", "wood");
      return;
    }

    if (held.id === ITEM.BED_ITEM) {
      const [fx, fz] = getPlayerForwardXZ();
      const hx = px + fx, hz = pz + fz;
      if (!isReplaceable(world.getBlock(hx, py, hz)) && world.getBlock(hx, py, hz) !== BLOCK.AIR) return;
      const facing = getPlayerFacingDir();
      world.setBlock(px, py, pz, BLOCK.BED_FOOT, facing);
      world.setBlock(hx, py, hz, BLOCK.BED_HEAD, facing);
      if (player.mode === "survival") {
        inventory.consumeSelected(1);
        updateHeldSelection();
      }
      sound.playBlock("place", "wood");
      return;
    }

    let meta = 0;
    if (placeId === BLOCK.LADDER) {
      if (hit.nz === 1) meta = 0;
      else if (hit.nx === -1) meta = 1;
      else if (hit.nz === -1) meta = 2;
      else if (hit.nx === 1) meta = 3;
    } else if (
      placeId === BLOCK.FURNACE ||
      placeId === BLOCK.CHEST ||
      placeId === BLOCK.PUMPKIN ||
      placeId === BLOCK.JACK_O_LANTERN ||
      placeId === BLOCK.OAK_STAIRS ||
      placeId === BLOCK.COBBLE_STAIRS
    ) {
      meta = getPlayerFacingDir();
    }

    const oldId = world.getBlock(px, py, pz);
    const oldMeta = world.getMeta(px, py, pz);
    world.setBlock(px, py, pz, placeId, meta);
    const pH = player.sneaking ? 1.5 : 1.8;
    if (isSolid(placeId) && player.collides(player.pos, pH)) {
      world.setBlock(px, py, pz, oldId, oldMeta);
      return;
    }

    sound.playBlock("place", getDef(placeId).soundGroup);
    if (player.mode === "survival") {
      inventory.consumeSelected(1);
      updateHeldSelection();
    }
  }
}

function handleChatOrCommand(text) {
  if (!text.startsWith("/")) {
    ui.pushChat(`<Steve> ${text}`, "#ffffff");
    return;
  }
  const parts = text.slice(1).trim().split(/\s+/);
  const cmd = parts[0].toLowerCase();

  switch (cmd) {
    case "help":
      ui.pushChat("Commands: /gamemode <s|c>, /time set <day|noon|sunset|night>, /weather <clear|rain>, /tp <x> <y> <z>, /give <item> [count], /spawn <mob>, /nether, /xp <amt>, /heal, /clear, /seed", "#ffe875");
      break;
    case "gamemode":
    case "gm": {
      const arg = (parts[1] || "").toLowerCase();
      if (arg === "c" || arg === "creative" || arg === "1") player.mode = "creative";
      else if (arg === "s" || arg === "survival" || arg === "0") {
        player.mode = "survival";
        player.flying = false;
      } else {
        player.mode = player.mode === "survival" ? "creative" : "survival";
      }
      if (player.mode === "creative") {
        player.health = MAX_HEALTH;
        player.hunger = MAX_HUNGER;
      }
      ui.pushChat(`Game mode set to ${player.mode}`, "#9ae678");
      break;
    }
    case "time":
      if (parts[1] === "set" && parts[2]) {
        sky.setNamedTime(parts[2].toLowerCase());
        ui.pushChat(`Time set to ${parts[2]}`, "#9ae678");
      }
      break;
    case "weather":
      if (parts[1] === "rain" || parts[1] === "clear") {
        sky.setWeather(parts[1]);
        ui.pushChat(`Weather set to ${parts[1]}`, "#9ae678");
      }
      break;
    case "xp": {
      const amt = Number(parts[1]);
      if (Number.isFinite(amt) && amt > 0) {
        player.addXp(amt);
        sound.play("xp");
        ui.pushChat(`Added ${amt} XP`, "#9ae678");
      }
      break;
    }
    case "tp": {
      const x = Number(parts[1]), y = Number(parts[2]), z = Number(parts[3]);
      if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
        player.pos.set(x, y, z);
        player.vel.set(0, 0, 0);
        player.fallPeakY = y;
        ui.pushChat(`Teleported to ${x}, ${y}, ${z}`, "#9ae678");
      } else {
        ui.pushChat("Usage: /tp <x> <y> <z>", "#ff7b7b");
      }
      break;
    }
    case "give": {
      const q = parts[1];
      const count = Math.max(1, Math.min(64, Number(parts[2]) || 1));
      if (!q) {
        ui.pushChat("Usage: /give <item_name> [count]", "#ff7b7b");
        break;
      }
      const def = findItemByName(q);
      if (!def) {
        ui.pushChat(`Unknown item: ${q}`, "#ff7b7b");
      } else {
        inventory.addItem(def.id, count);
        updateHeldSelection();
        ui.pushChat(`Gave ${count} × ${def.name}`, "#9ae678");
      }
      break;
    }
    case "spawn": {
      const m = (parts[1] || "pig").toLowerCase();
      const valid = ["pig", "cow", "sheep", "chicken", "zombie", "skeleton", "creeper", "spider", "enderman", "pigman"];
      if (!valid.includes(m)) {
        ui.pushChat(`Valid mobs: ${valid.join(", ")}`, "#ff7b7b");
        break;
      }
      const { origin, dir } = getEyeOriginAndDir();
      const sp = origin.addScaledVector(dir, 4);
      entities.spawnMob(m, sp.x, Math.max(player.pos.y, sp.y), sp.z);
      ui.pushChat(`Spawned ${m}`, "#9ae678");
      break;
    }
    case "nether":
      switchDimension(world.dimension === "nether" ? "overworld" : "nether");
      break;
    case "heal":
      player.health = MAX_HEALTH;
      player.hunger = MAX_HUNGER;
      player.saturation = 10;
      player.onFireTimer = 0;
      ui.pushChat("Health & Hunger restored!", "#9ae678");
      break;
    case "clear":
      inventory.slots.fill(null);
      inventory.armor.fill(null);
      player.updateArmorVisuals(inventory.armor);
      updateHeldSelection();
      ui.pushChat("Inventory cleared.", "#9ae678");
      break;
    case "seed":
      ui.pushChat(`World Seed: ${world.seed}`, "#ffe875");
      break;
    default:
      ui.pushChat(`Unknown command: /${cmd}. Type /help`, "#ff7b7b");
  }
}

// --- Input Listeners ---
window.addEventListener("keydown", (e) => {
  if (ui.inTitle) return;
  sound.unlock();

  if (ui.chatOpen) return;

  if (e.code === "KeyE") {
    e.preventDefault();
    if (inventory.activeContainer) closeContainer();
    else if (!ui.pauseOpen && !player?.dead) openContainer("inventory");
    return;
  }

  if (e.code === "Escape") {
    if (inventory.activeContainer) {
      closeContainer();
      return;
    }
    if (ui.pauseOpen) {
      ui.closePauseMenu();
      requestLock();
      return;
    }
  }

  if (e.code === "KeyP") {
    e.preventDefault();
    if (inventory.activeContainer) closeContainer();
    else if (ui.pauseOpen) {
      ui.closePauseMenu();
      requestLock();
    } else if (!player?.dead) {
      if (document.pointerLockElement) document.exitPointerLock();
      ui.openPauseMenu(settings, player);
    }
    return;
  }

  if (inventory.activeContainer || ui.pauseOpen || player?.dead) return;

  if (e.code === "KeyT") {
    e.preventDefault();
    if (document.pointerLockElement) document.exitPointerLock();
    ui.openChat("");
    return;
  }
  if (e.key === "/") {
    e.preventDefault();
    if (document.pointerLockElement) document.exitPointerLock();
    ui.openChat("/");
    return;
  }

  if (e.code === "F3") {
    e.preventDefault();
    ui.debugOpen = !ui.debugOpen;
    return;
  }

  if (e.code === "F5") {
    e.preventDefault();
    if (player) player.cameraMode = (player.cameraMode + 1) % 3;
    return;
  }

  if (e.code === "KeyM") {
    e.preventDefault();
    ui.minimapOpen = !ui.minimapOpen;
    return;
  }

  const digitMatch = /^Digit([1-9])$/.exec(e.code);
  if (digitMatch) {
    inventory.selectHotbar(Number(digitMatch[1]) - 1);
    updateHeldSelection();
  }

  if (e.code === "KeyQ" && player) {
    const sel = inventory.getSelectedItem();
    if (sel) {
      const dropCount = e.ctrlKey ? sel.count : 1;
      const { origin, dir } = getEyeOriginAndDir();
      entities.spawnDrop(sel.id, dropCount, origin.x + dir.x * 0.8, origin.y - 0.1, origin.z + dir.z * 0.8, false);
      inventory.consumeSelected(dropCount);
      updateHeldSelection();
    }
  }

  if (e.code === "Space" && !e.repeat && player) {
    e.preventDefault();
    const now = performance.now();
    if (player.mode === "creative" && now - player.lastSpaceTap < 280) {
      player.flying = !player.flying;
      player.vel.y = 0;
    }
    player.lastSpaceTap = now;
  }
  if (e.code === "KeyW" && !e.repeat && player) {
    const now = performance.now();
    if (now - player.lastWTap < 280) player.doubleTapSprint = true;
    player.lastWTap = now;
  }

  keys[e.code] = true;
});

window.addEventListener("keyup", (e) => {
  keys[e.code] = false;
});

window.addEventListener("mousemove", (e) => {
  if (!player || document.pointerLockElement !== renderer.domElement) return;
  const sens = 0.0022 * settings.sensitivity;
  const dx = e.movementX * sens;
  const dy = e.movementY * sens;
  player.yaw -= dx;
  player.pitch = Math.max(-1.55, Math.min(1.55, player.pitch - dy));
  player.addMouseSway(dx, dy);
});

window.addEventListener("wheel", (e) => {
  if (!player || ui.inTitle || inventory.activeContainer || ui.pauseOpen) return;
  const dir = e.deltaY > 0 ? 1 : -1;
  inventory.selectHotbar(inventory.selectedSlot + dir);
  updateHeldSelection();
});

renderer.domElement.addEventListener("mousedown", (e) => {
  if (ui.inTitle || inventory.activeContainer || ui.pauseOpen || ui.chatOpen || player?.dead) return;
  sound.unlock();
  if (document.pointerLockElement !== renderer.domElement) {
    requestLock();
    return;
  }
  mouseDown[e.button] = true;
  if (e.button === 0) handlePrimaryClick();
  else if (e.button === 2) handleSecondaryClick();
  else if (e.button === 1) {
    e.preventDefault();
    const { origin, dir } = getEyeOriginAndDir();
    const hit = world.raycast(origin, dir, REACH_DISTANCE);
    if (hit) {
      const pickId =
        hit.blockId === BLOCK.DOOR_BOTTOM || hit.blockId === BLOCK.DOOR_TOP
          ? ITEM.OAK_DOOR_ITEM
          : hit.blockId === BLOCK.BED_FOOT || hit.blockId === BLOCK.BED_HEAD
            ? ITEM.BED_ITEM
            : hit.blockId;
      if (player.mode === "creative") {
        inventory.slots[inventory.selectedSlot] = { id: pickId, count: 64, damage: 0 };
        updateHeldSelection();
      } else {
        const idx = inventory.slots.findIndex((s) => s && s.id === pickId);
        if (idx >= 0 && idx < 9) {
          inventory.selectHotbar(idx);
          updateHeldSelection();
        } else if (idx >= 9) {
          const tmp = inventory.slots[inventory.selectedSlot];
          inventory.slots[inventory.selectedSlot] = inventory.slots[idx];
          inventory.slots[idx] = tmp;
          updateHeldSelection();
        }
      }
    }
  }
});

window.addEventListener("mouseup", (e) => {
  mouseDown[e.button] = false;
  if (e.button === 0 && player) {
    player.miningTarget = null;
    player.miningProgress = 0;
    player.crackMesh.visible = false;
  }
  if (e.button === 2 && player) {
    player.eatTimer = 0;
  }
});

renderer.domElement.addEventListener("contextmenu", (e) => e.preventDefault());

document.addEventListener("pointerlockchange", () => {
  const locked = document.pointerLockElement === renderer.domElement;
  if (!locked) {
    keys = {};
    mouseDown = [false, false, false];
    if (player) {
      player.miningTarget = null;
      player.miningProgress = 0;
      player.crackMesh.visible = false;
      player.eatTimer = 0;
    }
    if (!ui.inTitle && !inventory.activeContainer && !ui.chatOpen && !player?.dead && !ui.pauseOpen) {
      ui.openPauseMenu(settings, player);
    }
  }
});

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function checkAdvancements() {
  if (!inventory || !ui) return;
  const has = (id) => inventory.slots.some((s) => s && s.id === id);
  if (has(BLOCK.OAK_LOG) || has(BLOCK.BIRCH_LOG) || has(BLOCK.OAK_PLANKS)) {
    ui.unlockAdvancement("wood", "Getting Wood", BLOCK.OAK_LOG);
  }
  if (has(BLOCK.CRAFTING_TABLE)) {
    ui.unlockAdvancement("bench", "Benchmarking", BLOCK.CRAFTING_TABLE);
  }
  if (
    has(ITEM.WOOD_PICKAXE) ||
    has(ITEM.STONE_PICKAXE) ||
    has(ITEM.IRON_PICKAXE) ||
    has(ITEM.DIAMOND_PICKAXE)
  ) {
    ui.unlockAdvancement("pickaxe", "Time to Mine!", ITEM.WOOD_PICKAXE);
  }
  if (has(BLOCK.FURNACE)) {
    ui.unlockAdvancement("furnace", "Hot Topic", BLOCK.FURNACE);
  }
  if (has(ITEM.IRON_INGOT)) {
    ui.unlockAdvancement("iron", "Acquire Hardware", ITEM.IRON_INGOT);
  }
  if (has(ITEM.DIAMOND)) {
    ui.unlockAdvancement("diamonds", "DIAMONDS!", ITEM.DIAMOND);
  }
}

// --- Main Game Loop ---
let lastTime = performance.now();

function animate() {
  requestAnimationFrame(animate);
  const now = performance.now();
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  fpsFrames++;
  fpsTimer += dt;
  if (fpsTimer >= 0.5) {
    currentFps = Math.round(fpsFrames / fpsTimer);
    fpsFrames = 0;
    fpsTimer = 0;
  }

  materials.uniforms.uTime.value = now * 0.001;
  materials.uniforms.uCameraPos.value.copy(camera.position);

  // Live 3D Rotating Title Screen Panorama
  if (!world || !player) {
    const panAngle = now * 0.00012;
    camera.position.copy(panoramaCenter);
    camera.rotation.set(-0.18 + Math.sin(panAngle * 2) * 0.05, panAngle, 0, "YXZ");
    materials.uniforms.uCameraPos.value.copy(camera.position);
    materials.uniforms.uHandLight.value = 0;
    sky.update(0, panoramaCenter, materials.uniforms, 3, false, BIOME.PLAINS, "overworld");
    renderer.render(scene, camera);
    return;
  }

  const paused = ui.pauseOpen || player.dead;
  let targetHit = null;

  if (!paused) {
    const activeInput = !inventory.activeContainer && !ui.chatOpen && !sleepingLock;
    player.update(dt, activeInput ? keys : {}, settings);

    if (portalCooldown > 0) portalCooldown = Math.max(0, portalCooldown - dt);
    if (player.inPortal && portalCooldown <= 0) {
      player.portalTimer += dt;
      if (player.portalTimer >= 2.2) {
        switchDimension(world.dimension === "nether" ? "overworld" : "nether");
      }
    } else {
      player.portalTimer = Math.max(0, player.portalTimer - dt * 2.5);
    }

    world.updateChunks(player.pos, false);
    world.tickWorld(dt, (key, state, fdt) => tickFurnaceState(world, key, state, fdt));

    // Dynamic Hand Torch Glow
    const heldId = inventory.getSelectedItem()?.id || 0;
    const isLightItem =
      heldId === BLOCK.TORCH ||
      heldId === BLOCK.GLOWSTONE ||
      heldId === BLOCK.JACK_O_LANTERN ||
      heldId === ITEM.LAVA_BUCKET;
    materials.uniforms.uPlayerPos.value.set(player.pos.x, player.pos.y + 1.4, player.pos.z);
    materials.uniforms.uHandLight.value = isLightItem ? 0.92 : 0.0;

    entities.update(
      dt,
      player,
      sky,
      (dmg, knockDir, bypassArmor = false) => {
        const def = inventory.getArmorDefense();
        if (player.hurt(dmg, knockDir, def, bypassArmor) && !bypassArmor && def > 0) {
          inventory.damageArmor(1);
          player.updateArmorVisuals(inventory.armor);
        }
      },
      (id, count) => {
        if (player.mode === "creative" && inventory.countItem(id) > 0) return true;
        return inventory.addItem(id, count) > 0;
      },
      (xpAmt) => {
        player.addXp(xpAmt);
      }
    );

    if (player.dead) {
      if (document.pointerLockElement) document.exitPointerLock();
      for (let i = 0; i < 36; i++) {
        const s = inventory.slots[i];
        if (s) {
          entities.spawnDrop(s.id, s.count, player.pos.x, player.pos.y + 0.8, player.pos.z);
          inventory.slots[i] = null;
        }
      }
      for (let i = 0; i < 4; i++) {
        const a = inventory.armor[i];
        if (a) {
          entities.spawnDrop(a.id, 1, player.pos.x, player.pos.y + 0.8, player.pos.z);
          inventory.armor[i] = null;
        }
      }
      player.updateArmorVisuals(inventory.armor);
      ui.showDeathScreen(player.xpLevel);
    }

    const { origin, dir } = getEyeOriginAndDir();
    targetHit = world.raycast(origin, dir, REACH_DISTANCE);
    if (targetHit && activeInput) {
      player.outline.visible = true;
      player.outline.position.set(targetHit.x + 0.5, targetHit.y + 0.5, targetHit.z + 0.5);
    } else {
      player.outline.visible = false;
    }

    if (activeInput && mouseDown[0] && targetHit && player.mode === "survival") {
      if (
        !player.miningTarget ||
        player.miningTarget.x !== targetHit.x ||
        player.miningTarget.y !== targetHit.y ||
        player.miningTarget.z !== targetHit.z
      ) {
        player.miningTarget = { x: targetHit.x, y: targetHit.y, z: targetHit.z, id: targetHit.blockId };
        player.miningProgress = 0;
      }
      const held = inventory.getSelectedItem();
      const dur = getMiningSeconds(targetHit.blockId, held?.id || 0, player.inWater, player.onGround);
      if (Number.isFinite(dur)) {
        player.miningProgress += dt / Math.max(0.05, dur);
        player.swing = Math.max(player.swing, 0.45);
        miningSoundTimer += dt;
        if (miningSoundTimer >= 0.24) {
          miningSoundTimer = 0;
          const def = getDef(targetHit.blockId);
          sound.playBlock("hit", def.soundGroup);
          entities.spawnBurst(targetHit.x + 0.5, targetHit.y + 0.5, targetHit.z + 0.5, def.color || 0x888888, 3, 2.0);
        }

        const stage = Math.min(9, Math.floor(player.miningProgress * 10));
        player.crackMat.map = atlas.crackTextures[stage];
        player.crackMat.needsUpdate = true;
        player.crackMesh.position.set(targetHit.x + 0.5, targetHit.y + 0.5, targetHit.z + 0.5);
        player.crackMesh.visible = true;

        if (player.miningProgress >= 1.0) {
          breakBlockAt(targetHit.x, targetHit.y, targetHit.z);
          player.miningTarget = null;
          player.miningProgress = 0;
          player.crackMesh.visible = false;
        }
      }
    } else {
      player.miningTarget = null;
      player.miningProgress = 0;
      player.crackMesh.visible = false;
    }

    if (activeInput && mouseDown[2] && player.eatTimer > 0) {
      const held = inventory.getSelectedItem();
      const heldDef = held ? getDef(held.id) : null;
      if (heldDef?.food && player.hunger < MAX_HUNGER) {
        player.eatTimer += dt;
        if (Math.floor(player.eatTimer * 5) !== Math.floor((player.eatTimer - dt) * 5)) {
          sound.play("eat");
        }
        if (player.eatTimer >= player.eatMax) {
          player.eatFood(heldDef.food);
          inventory.consumeSelected(1);
          updateHeldSelection();
          player.eatTimer = 0;
        }
      } else {
        player.eatTimer = 0;
      }
    }

    const curBiome = world.getBiomeAt(player.pos.x, player.pos.z);
    sky.update(dt, player.pos, materials.uniforms, world.renderDistance, player.headUnderwater, curBiome, world.dimension);
    sound.updateMusic(dt);

    advTimer += dt;
    if (advTimer >= 0.4) {
      advTimer = 0;
      checkAdvancements();
    }

    autosaveTimer += dt;
    if (autosaveTimer >= 25) {
      autosaveTimer = 0;
      persistCurrentWorld();
    }
  }

  materials.uniforms.uCameraPos.value.copy(camera.position);
  ui.updateHUD(player, inventory, world, sky, currentFps, targetHit);
  renderer.render(scene, camera);
}

(async function init() {
  ui.showTitle(true, "title");
  buildPanorama();
  animate();
  ui.refreshSavedWorlds(await listWorlds());
})();
