import test from "node:test";
import assert from "node:assert/strict";
import { BLOCK, CHUNK_SIZE, WORLD_HEIGHT, SEA_LEVEL } from "../src/constants.js";
import { NoiseGenerator, hashSeed } from "../src/math/noise.js";
import { Chunk } from "../src/world/chunk.js";
import { WorldGenerator } from "../src/world/generator.js";
import { World } from "../src/world/world.js";
import { serializeGameState } from "../src/storage/persistence.js";

function makeHeadlessScene() {
  return {
    add() {},
    remove() {},
  };
}

test("NoiseGenerator is deterministic per seed and varies across seeds", () => {
  const n1 = new NoiseGenerator(hashSeed("seed-alpha"));
  const n2 = new NoiseGenerator(hashSeed("seed-alpha"));
  const n3 = new NoiseGenerator(hashSeed("seed-beta"));

  assert.equal(n1.fbm2D(12.4, -7.8, 4), n2.fbm2D(12.4, -7.8, 4));
  assert.notEqual(n1.fbm2D(12.4, -7.8, 4), n3.fbm2D(12.4, -7.8, 4));
});

test("Chunk stores blocks, metadata, and sky/block light nibbles cleanly", () => {
  const c = new Chunk(2, -3);
  c.setBlock(5, 42, 9, BLOCK.TORCH, 3);
  c.setSkyLight(5, 42, 9, 12);
  c.setBlockLight(5, 42, 9, 14);

  assert.equal(c.getBlock(5, 42, 9), BLOCK.TORCH);
  assert.equal(c.getMeta(5, 42, 9), 3);
  assert.equal(c.getSkyLight(5, 42, 9), 12);
  assert.equal(c.getBlockLight(5, 42, 9), 14);
  assert.equal(c.getBlock(-1, 10, 0), BLOCK.AIR);
  assert.equal(c.getSkyLight(0, WORLD_HEIGHT, 0), 15);
});

test("WorldGenerator generates bedrock, terrain, water, and ores", () => {
  const gen = new WorldGenerator("test-world-123", "default");
  const chunk = new Chunk(0, 0);
  gen.generateChunk(chunk);

  let solidCount = 0;
  let bedrockCount = 0;
  for (let x = 0; x < CHUNK_SIZE; x++) {
    for (let z = 0; z < CHUNK_SIZE; z++) {
      assert.equal(chunk.getBlock(x, 0, z), BLOCK.BEDROCK);
      bedrockCount++;
      for (let y = 1; y < WORLD_HEIGHT; y++) {
        if (chunk.getBlock(x, y, z) !== BLOCK.AIR) solidCount++;
      }
    }
  }
  assert.equal(bedrockCount, CHUNK_SIZE * CHUNK_SIZE);
  assert.ok(solidCount > 2000, "Generated chunk should contain terrain volume");
});

test("Flat world generator places grass at y=35 and bedrock at y=0", () => {
  const world = new World(makeHeadlessScene(), {
    seed: "flat",
    worldType: "flat",
  });
  world.ensureChunk(0, 0);
  assert.equal(world.getBlock(4, 0, 4), BLOCK.BEDROCK);
  assert.equal(world.getBlock(4, 34, 4), BLOCK.DIRT);
  assert.equal(world.getBlock(4, 35, 4), BLOCK.GRASS);
  assert.equal(world.getBlock(4, 36, 4), BLOCK.AIR);
  assert.equal(world.getSkyLight(4, 36, 4), 15);
  assert.equal(world.getSkyLight(4, 34, 4), 0);
});

test("Lighting BFS propagates and removes torch blocklight cleanly", () => {
  const world = new World(makeHeadlessScene(), {
    seed: "light-test",
    worldType: "flat",
  });
  world.ensureChunk(0, 0);

  world.setBlock(8, 36, 8, BLOCK.TORCH);
  assert.equal(world.getBlockLight(8, 36, 8), 14);
  assert.equal(world.getBlockLight(9, 36, 8), 13);
  assert.equal(world.getBlockLight(10, 36, 8), 12);

  // Removing torch clears blocklight
  world.setBlock(8, 36, 8, BLOCK.AIR);
  assert.equal(world.getBlockLight(8, 36, 8), 0);
  assert.equal(world.getBlockLight(9, 36, 8), 0);
});

test("3D DDA Voxel Raycast hits solid block and returns exact face normal", () => {
  const world = new World(makeHeadlessScene(), {
    seed: "ray-test",
    worldType: "flat",
  });
  world.ensureChunk(0, 0);
  world.setBlock(5, 37, 5, BLOCK.STONE);

  // Ray from x=2.5 pointing +X toward block (5,37,5)
  const hit = world.raycast({ x: 2.5, y: 37.5, z: 5.5 }, { x: 1, y: 0, z: 0 }, 5.0);
  assert.ok(hit);
  assert.equal(hit.x, 5);
  assert.equal(hit.y, 37);
  assert.equal(hit.z, 5);
  assert.equal(hit.nx, -1);
  assert.equal(hit.ny, 0);
  assert.equal(hit.nz, 0);
  assert.equal(hit.blockId, BLOCK.STONE);

  // Ray should pass right through water without blocking
  world.setBlock(3, 37, 5, BLOCK.WATER);
  const hitThroughWater = world.raycast({ x: 2.5, y: 37.5, z: 5.5 }, { x: 1, y: 0, z: 0 }, 5.0);
  assert.equal(hitThroughWater.x, 5);
});

test("Explosion destroys nearby blocks while preserving bedrock and obsidian", () => {
  const world = new World(makeHeadlessScene(), {
    seed: "tnt-test",
    worldType: "flat",
  });
  world.ensureChunk(0, 0);
  world.setBlock(6, 36, 6, BLOCK.OBSIDIAN);
  world.setBlock(7, 36, 6, BLOCK.COBBLESTONE);

  world.explode(7, 36, 6, 2.5);
  assert.equal(world.getBlock(7, 36, 6), BLOCK.AIR);
  assert.equal(world.getBlock(6, 36, 6), BLOCK.OBSIDIAN);
  assert.equal(world.getBlock(7, 0, 6), BLOCK.BEDROCK);
  void SEA_LEVEL;
});

test("Nether terrain generator creates ceiling/floor bedrock and netherrack cavern", () => {
  const gen = new WorldGenerator("nether-seed", "default", "nether");
  const chunk = new Chunk(0, 0);
  gen.generateChunk(chunk);

  let netherrackCount = 0;
  for (let x = 0; x < CHUNK_SIZE; x++) {
    for (let z = 0; z < CHUNK_SIZE; z++) {
      assert.equal(chunk.getBlock(x, 0, z), BLOCK.BEDROCK);
      assert.equal(chunk.getBlock(x, WORLD_HEIGHT - 1, z), BLOCK.BEDROCK);
      for (let y = 1; y < WORLD_HEIGHT - 1; y++) {
        if (chunk.getBlock(x, y, z) === BLOCK.NETHERRACK) netherrackCount++;
      }
    }
  }
  assert.ok(netherrackCount > 1500, "Nether chunk should contain substantial netherrack volume");
});

test("Nether Portal ignition, arrival builder, and dual-dimension serialization work", () => {
  const world = new World(makeHeadlessScene(), {
    seed: "portal-test",
    worldType: "flat",
    dimension: "overworld",
  });
  world.ensureChunk(0, 0);

  // Build valid 4x5 Obsidian frame along X at (4..7, 36..40, 6)
  for (let dx = 0; dx < 4; dx++) {
    for (let dy = 0; dy < 5; dy++) {
      const edge = dx === 0 || dx === 3 || dy === 0 || dy === 4;
      world.setBlock(4 + dx, 36 + dy, 6, edge ? BLOCK.OBSIDIAN : BLOCK.AIR);
    }
  }

  assert.equal(world.tryLightPortal(5, 37, 6), true);
  assert.equal(world.getBlock(5, 37, 6), BLOCK.NETHER_PORTAL);
  assert.equal(world.getBlock(6, 39, 6), BLOCK.NETHER_PORTAL);

  // Incomplete frame cannot light
  world.setBlock(5, 40, 6, BLOCK.AIR);
  world.setBlock(5, 37, 6, BLOCK.AIR);
  assert.equal(world.tryLightPortal(5, 37, 6), false);

  const spawn = world.ensurePortalAt(8, 45, 8);
  assert.ok(spawn.x > 8 && spawn.y >= 46);
  assert.equal(world.getBlock(8, 45, 8), BLOCK.OBSIDIAN);
  assert.equal(world.getBlock(9, 46, 8), BLOCK.NETHER_PORTAL);

  const mockPlayer = { mode: "survival", pos: { x: 1, y: 40, z: 2 }, yaw: 0, pitch: 0, health: 20, hunger: 20, saturation: 5, oxygen: 300, flying: false, xp: 0, xpLevel: 0, spawnPoint: null };
  const mockInv = { slots: [], armor: [null, null, null, null], selectedSlot: 0 };
  const mockSky = { dayCount: 2, timeOfDay: 0.5, weather: "clear" };
  const saved = serializeGameState(
    { id: "w1", name: "DualDim" },
    world,
    mockPlayer,
    mockInv,
    mockSky,
    {
      dimStores: {
        nether: { modifiedBlocks: [["1,50,1", BLOCK.NETHER_BRICKS, 0]], chests: [], furnaces: [] },
      },
      advancements: ["wood", "nether"],
    }
  );
  assert.equal(saved.dimension, "overworld");
  assert.ok(saved.modifiedBlocks.length > 0);
  assert.equal(saved.nether.modifiedBlocks[0][1], BLOCK.NETHER_BRICKS);
  assert.deepEqual(saved.advancements, ["wood", "nether"]);
});
