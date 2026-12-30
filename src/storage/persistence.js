const DB_NAME = "mc_lite_worlds_v1";
const STORE_NAME = "worlds";
const SETTINGS_KEY = "mc_lite_settings_v1";
const LS_FALLBACK_KEY = "mc_lite_worlds_fallback_v1";

export const DEFAULT_SETTINGS = {
  fov: 75,
  renderDistance: 5,
  sensitivity: 1.0,
  sfxVolume: 0.65,
  musicVolume: 0.25,
  smoothLighting: true,
  legacyShiftSprint: false,
};

export function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

function openDB() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function listWorlds() {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const list = (req.result || []).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
        resolve(list);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      const raw = localStorage.getItem(LS_FALLBACK_KEY);
      const map = raw ? JSON.parse(raw) : {};
      return Object.values(map).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    } catch {
      return [];
    }
  }
}

export async function saveWorldData(worldSave) {
  const payload = { ...worldSave, updatedAt: Date.now() };
  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(payload);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return true;
  } catch {
    try {
      const raw = localStorage.getItem(LS_FALLBACK_KEY);
      const map = raw ? JSON.parse(raw) : {};
      map[payload.id] = payload;
      localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(map));
      return true;
    } catch {
      return false;
    }
  }
}

export async function loadWorldData(id) {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      const raw = localStorage.getItem(LS_FALLBACK_KEY);
      const map = raw ? JSON.parse(raw) : {};
      return map[id] || null;
    } catch {
      return null;
    }
  }
}

export async function deleteWorldData(id) {
  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    try {
      const raw = localStorage.getItem(LS_FALLBACK_KEY);
      const map = raw ? JSON.parse(raw) : {};
      delete map[id];
      localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(map));
    } catch {
      // Ignore
    }
  }
}

export function serializeGameState(worldMeta, world, player, inventory, sky, extraState = null) {
  const serializeDim = (w) => ({
    modifiedBlocks: Array.from(w.modifiedBlocks.entries()).map(([pk, v]) => [pk, v.id, v.meta || 0]),
    chests: Array.from(w.chests.entries()),
    furnaces: Array.from(w.furnaces.entries()),
  });
  const activeData = serializeDim(world);
  const overworldData =
    world.dimension === "overworld"
      ? activeData
      : extraState?.dimStores?.overworld || { modifiedBlocks: [], chests: [], furnaces: [] };
  const netherData =
    world.dimension === "nether"
      ? activeData
      : extraState?.dimStores?.nether || { modifiedBlocks: [], chests: [], furnaces: [] };

  return {
    id: worldMeta.id,
    name: worldMeta.name,
    seed: world.seed,
    worldType: world.worldType,
    dimension: world.dimension || "overworld",
    mode: player.mode,
    dayCount: sky.dayCount,
    timeOfDay: sky.timeOfDay,
    weather: sky.weather || "clear",
    player: {
      x: player.pos.x,
      y: player.pos.y,
      z: player.pos.z,
      yaw: player.yaw,
      pitch: player.pitch,
      health: player.health,
      hunger: player.hunger,
      saturation: player.saturation,
      oxygen: player.oxygen,
      flying: player.flying,
      xp: player.xp || 0,
      xpLevel: player.xpLevel || 0,
      spawnPoint: player.spawnPoint || null,
    },
    inventory: {
      slots: inventory.slots,
      armor: inventory.armor,
      selectedSlot: inventory.selectedSlot,
    },
    modifiedBlocks: overworldData.modifiedBlocks,
    chests: overworldData.chests,
    furnaces: overworldData.furnaces,
    nether: netherData,
    advancements: extraState?.advancements || [],
    updatedAt: Date.now(),
  };
}
