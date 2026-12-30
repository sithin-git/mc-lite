import { CHUNK_SIZE, WORLD_HEIGHT, BLOCK } from "../constants.js";
import { getLightEmission, getLightOpacity } from "./blocks.js";

const DIRS = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];

/**
 * Computes initial skylight and blocklight for a newly generated chunk,
 * then spreads light smoothly into dark areas via BFS.
 */
export function computeChunkInitialLight(world, chunk) {
  const baseX = chunk.cx * CHUNK_SIZE;
  const baseZ = chunk.cz * CHUNK_SIZE;
  const skyQueue = [];
  const blockQueue = [];

  for (let lx = 0; lx < CHUNK_SIZE; lx++) {
    for (let lz = 0; lz < CHUNK_SIZE; lz++) {
      let sky = 15;
      let hitOpaque = false;
      for (let y = WORLD_HEIGHT - 1; y >= 0; y--) {
        const id = chunk.getBlock(lx, y, lz);
        const emit = getLightEmission(id);
        if (emit > 0) {
          chunk.setBlockLight(lx, y, lz, emit);
          blockQueue.push(baseX + lx, y, baseZ + lz, emit);
        }

        if (!hitOpaque) {
          const op = getLightOpacity(id);
          if (op >= 15) {
            hitOpaque = true;
            sky = 0;
          } else {
            sky = Math.max(0, sky - op);
          }
        }
        chunk.setSkyLight(lx, y, lz, sky);
        if (sky > 1) {
          // Only enqueue cells adjacent to darker neighbors or below canopy
          if (hitOpaque || sky < 15 || y <= 75) {
            skyQueue.push(baseX + lx, y, baseZ + lz, sky);
          }
        }
      }
    }
  }

  propagateSkyBFS(world, skyQueue, false);
  propagateBlockBFS(world, blockQueue, false);
  chunk.lightDirty = false;
}

function propagateSkyBFS(world, queue, markDirty = true) {
  let head = 0;
  while (head < queue.length) {
    const x = queue[head++];
    const y = queue[head++];
    const z = queue[head++];
    const level = queue[head++];
    if (level <= 1) continue;

    for (let d = 0; d < 6; d++) {
      const nx = x + DIRS[d][0];
      const ny = y + DIRS[d][1];
      const nz = z + DIRS[d][2];
      if (ny < 0 || ny >= WORLD_HEIGHT) continue;
      if (!world.hasChunkAtWorld(nx, nz)) continue;

      const blockId = world.getBlock(nx, ny, nz);
      const op = getLightOpacity(blockId);
      if (op >= 15) continue;

      // Sunlight propagating straight down without attenuation keeps full strength if op == 0
      const stepCost = d === 3 && level === 15 && op === 0 ? 0 : Math.max(1, op);
      const nextLevel = level - stepCost;
      if (nextLevel <= 0) continue;

      const cur = world.getSkyLight(nx, ny, nz);
      if (nextLevel > cur) {
        world.setSkyLight(nx, ny, nz, nextLevel, markDirty);
        queue.push(nx, ny, nz, nextLevel);
      }
    }
  }
}

function propagateBlockBFS(world, queue, markDirty = true) {
  let head = 0;
  while (head < queue.length) {
    const x = queue[head++];
    const y = queue[head++];
    const z = queue[head++];
    const level = queue[head++];
    if (level <= 1) continue;

    for (let d = 0; d < 6; d++) {
      const nx = x + DIRS[d][0];
      const ny = y + DIRS[d][1];
      const nz = z + DIRS[d][2];
      if (ny < 0 || ny >= WORLD_HEIGHT) continue;
      if (!world.hasChunkAtWorld(nx, nz)) continue;

      const blockId = world.getBlock(nx, ny, nz);
      const op = getLightOpacity(blockId);
      if (op >= 15) continue;

      const nextLevel = level - Math.max(1, op);
      if (nextLevel <= 0) continue;

      const cur = world.getBlockLight(nx, ny, nz);
      if (nextLevel > cur) {
        world.setBlockLight(nx, ny, nz, nextLevel, markDirty);
        queue.push(nx, ny, nz, nextLevel);
      }
    }
  }
}

/**
 * Updates skylight and blocklight cleanly after a block changes at (wx, wy, wz).
 */
export function updateLightAt(world, wx, wy, wz, oldId, newId) {
  const oldEmit = getLightEmission(oldId);
  const newEmit = getLightEmission(newId);
  const oldOp = getLightOpacity(oldId);
  const newOp = getLightOpacity(newId);

  // 1. Block light removal (if old emitted or opacity increased)
  if (oldEmit > 0 || newOp > oldOp) {
    const oldVal = Math.max(oldEmit, world.getBlockLight(wx, wy, wz));
    if (oldVal > 0) {
      const remQ = [wx, wy, wz, oldVal];
      const addQ = [];
      world.setBlockLight(wx, wy, wz, 0, true);
      let head = 0;
      while (head < remQ.length) {
        const x = remQ[head++];
        const y = remQ[head++];
        const z = remQ[head++];
        const val = remQ[head++];

        for (let d = 0; d < 6; d++) {
          const nx = x + DIRS[d][0];
          const ny = y + DIRS[d][1];
          const nz = z + DIRS[d][2];
          if (ny < 0 || ny >= WORLD_HEIGHT) continue;
          if (!world.hasChunkAtWorld(nx, nz)) continue;
          const nLight = world.getBlockLight(nx, ny, nz);
          if (nLight !== 0 && nLight < val) {
            world.setBlockLight(nx, ny, nz, 0, true);
            remQ.push(nx, ny, nz, nLight);
            const nEmit = getLightEmission(world.getBlock(nx, ny, nz));
            if (nEmit > 0) {
              world.setBlockLight(nx, ny, nz, nEmit, true);
              addQ.push(nx, ny, nz, nEmit);
            }
          } else if (nLight >= val) {
            addQ.push(nx, ny, nz, nLight);
          }
        }
      }
      propagateBlockBFS(world, addQ, true);
    }
  }

  // 2. Block light addition
  if (newEmit > 0) {
    world.setBlockLight(wx, wy, wz, newEmit, true);
    propagateBlockBFS(world, [wx, wy, wz, newEmit], true);
  } else if (newOp < oldOp) {
    const addQ = [];
    for (let d = 0; d < 6; d++) {
      const nx = wx + DIRS[d][0];
      const ny = wy + DIRS[d][1];
      const nz = wz + DIRS[d][2];
      if (ny < 0 || ny >= WORLD_HEIGHT) continue;
      const nLight = world.getBlockLight(nx, ny, nz);
      if (nLight > 1) addQ.push(nx, ny, nz, nLight);
    }
    propagateBlockBFS(world, addQ, true);
  }

  // 3. Skylight update
  if (newOp > oldOp) {
    const oldSky = world.getSkyLight(wx, wy, wz);
    if (oldSky > 0) {
      const remQ = [wx, wy, wz, oldSky];
      const addQ = [];
      world.setSkyLight(wx, wy, wz, 0, true);
      let head = 0;
      while (head < remQ.length) {
        const x = remQ[head++];
        const y = remQ[head++];
        const z = remQ[head++];
        const val = remQ[head++];
        for (let d = 0; d < 6; d++) {
          const nx = x + DIRS[d][0];
          const ny = y + DIRS[d][1];
          const nz = z + DIRS[d][2];
          if (ny < 0 || ny >= WORLD_HEIGHT) continue;
          if (!world.hasChunkAtWorld(nx, nz)) continue;
          const nSky = world.getSkyLight(nx, ny, nz);
          if (nSky !== 0 && (nSky < val || (d === 3 && val === 15 && nSky === 15))) {
            world.setSkyLight(nx, ny, nz, 0, true);
            remQ.push(nx, ny, nz, nSky);
          } else if (nSky >= val) {
            addQ.push(nx, ny, nz, nSky);
          }
        }
      }
      propagateSkyBFS(world, addQ, true);
    }
  } else if (newOp < oldOp) {
    const addQ = [];
    const aboveSky = wy + 1 >= WORLD_HEIGHT ? 15 : world.getSkyLight(wx, wy + 1, wz);
    let maxSky = aboveSky === 15 && newOp === 0 ? 15 : Math.max(0, aboveSky - Math.max(1, newOp));
    for (let d = 0; d < 6; d++) {
      if (d === 2) continue;
      const nx = wx + DIRS[d][0];
      const ny = wy + DIRS[d][1];
      const nz = wz + DIRS[d][2];
      if (ny < 0 || ny >= WORLD_HEIGHT) continue;
      const nSky = world.getSkyLight(nx, ny, nz);
      maxSky = Math.max(maxSky, nSky - Math.max(1, newOp) - 1);
      if (nSky > 1) addQ.push(nx, ny, nz, nSky);
    }
    if (maxSky > 0) {
      world.setSkyLight(wx, wy, wz, maxSky, true);
      addQ.push(wx, wy, wz, maxSky);
    }
    propagateSkyBFS(world, addQ, true);
  }
}

export { BLOCK };
