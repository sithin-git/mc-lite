import test from "node:test";
import assert from "node:assert/strict";
import { BLOCK, ITEM } from "../src/constants.js";
import { getBlockDrops } from "../src/world/blocks.js";
import { World } from "../src/world/world.js";
import { InventoryManager } from "../src/player/inventory.js";
import { serializeGameState } from "../src/storage/persistence.js";

test("World block edits, chest creation, furnace creation, and serialization roundtrip", () => {
  const scene = { add() {}, remove() {} };
  const world = new World(scene, { seed: "roundtrip", worldType: "flat" });
  world.ensureChunk(0, 0);

  // Place Chest and Furnace
  world.setBlock(3, 36, 3, BLOCK.CHEST, 2);
  world.setBlock(4, 36, 3, BLOCK.FURNACE, 2);
  assert.ok(world.chests.has("3,36,3"));
  assert.ok(world.furnaces.has("4,36,3"));

  world.chests.get("3,36,3")[0] = { id: ITEM.DIAMOND, count: 5, damage: 0 };

  const inv = new InventoryManager();
  inv.initStarterItems("survival");
  inv.armor[0] = { id: ITEM.IRON_HELMET, count: 1, damage: 3 };
  const mockPlayer = {
    mode: "survival",
    pos: { x: 3.5, y: 36, z: 5.5 },
    yaw: 0.5,
    pitch: -0.1,
    health: 18,
    hunger: 16,
    saturation: 3,
    oxygen: 300,
    flying: false,
    xp: 4,
    xpLevel: 2,
    spawnPoint: { x: 10.5, y: 36.6, z: 10.5 },
  };
  const mockSky = { dayCount: 3, timeOfDay: 0.48, weather: "rain" };

  const saved = serializeGameState({ id: "w1", name: "Test" }, world, mockPlayer, inv, mockSky);
  assert.equal(saved.seed, world.seed);
  assert.equal(saved.dayCount, 3);
  assert.equal(saved.weather, "rain");
  assert.equal(saved.player.xpLevel, 2);
  assert.equal(saved.player.spawnPoint.x, 10.5);
  assert.equal(saved.inventory.armor[0].id, ITEM.IRON_HELMET);
  assert.equal(saved.chests.length, 1);
  assert.equal(saved.chests[0][1][0].id, ITEM.DIAMOND);
  assert.equal(saved.modifiedBlocks.length, 2);

  // Bed drops bed item cleanly
  assert.deepEqual(getBlockDrops(BLOCK.BED_FOOT, 0, 0), [{ id: ITEM.BED_ITEM, count: 1 }]);
  assert.deepEqual(getBlockDrops(BLOCK.BED_HEAD, 0, 0), [{ id: ITEM.BED_ITEM, count: 1 }]);

  // Restore into fresh world
  const world2 = new World(scene, { seed: saved.seed, worldType: saved.worldType });
  for (const [pk, id, m] of saved.modifiedBlocks) {
    world2.modifiedBlocks.set(pk, { id, meta: m });
  }
  world2.ensureChunk(0, 0);
  assert.equal(world2.getBlock(3, 36, 3), BLOCK.CHEST);
  assert.equal(world2.getBlock(4, 36, 3), BLOCK.FURNACE);
});
