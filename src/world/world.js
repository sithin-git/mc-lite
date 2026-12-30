import { CHUNK_SIZE, WORLD_HEIGHT, BLOCK, ITEM } from "../constants.js";
import { Chunk } from "./chunk.js";
import { WorldGenerator, createStarterLoot } from "./generator.js";
import { computeChunkInitialLight, updateLightAt } from "./lighting.js";
import { getDef, isLiquid, isReplaceable, isSolid } from "./blocks.js";

export class World {
  constructor(scene, options = {}) {
    this.scene = scene;
    this.meshBuilder = options.meshBuilder || null;
    this.seed = options.seed ?? "minecraft";
    this.worldType = options.worldType ?? "default";
    this.dimension = options.dimension ?? "overworld";
    this.renderDistance = options.renderDistance ?? 5;
    this.smoothLighting = options.smoothLighting ?? true;

    this.generator = new WorldGenerator(this.seed, this.worldType, this.dimension);
    this.chunks = new Map();
    this.modifiedBlocks = new Map(); // "x,y,z" -> { id, meta } for compact persistence
    this.chests = new Map(); // "x,y,z" -> Array(27)
    this.furnaces = new Map(); // "x,y,z" -> { input, fuel, output, burnTime, burnMax, cookTime }
    this.waterQueue = [];
    this.randomTickAccum = 0;
    this.waterTickAccum = 0;

    this.onSpawnChestLoot = (wx, wy, wz, rand) => {
      const k = `${wx},${wy},${wz}`;
      if (!this.chests.has(k)) this.chests.set(k, createStarterLoot(rand));
    };
  }

  static chunkKey(cx, cz) {
    return `${cx},${cz}`;
  }

  static posKey(x, y, z) {
    return `${x},${y},${z}`;
  }

  hasChunk(cx, cz) {
    return this.chunks.has(`${cx},${cz}`);
  }

  hasChunkAtWorld(wx, wz) {
    const cx = Math.floor(wx / CHUNK_SIZE);
    const cz = Math.floor(wz / CHUNK_SIZE);
    return this.chunks.has(`${cx},${cz}`);
  }

  getChunk(cx, cz) {
    return this.chunks.get(`${cx},${cz}`) || null;
  }

  ensureChunk(cx, cz) {
    const key = `${cx},${cz}`;
    let chunk = this.chunks.get(key);
    if (chunk) return chunk;
    chunk = new Chunk(cx, cz);
    this.generator.generateChunk(chunk, { onSpawnChestLoot: this.onSpawnChestLoot });
    this.chunks.set(key, chunk);

    // Apply any persisted player block edits inside this chunk
    for (const [pk, val] of this.modifiedBlocks.entries()) {
      const [bx, by, bz] = pk.split(",").map(Number);
      if (Math.floor(bx / CHUNK_SIZE) === cx && Math.floor(bz / CHUNK_SIZE) === cz) {
        const lx = ((bx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
        const lz = ((bz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
        chunk.setBlock(lx, by, lz, val.id, val.meta || 0);
        chunk.modified = true;
      }
    }

    computeChunkInitialLight(this, chunk);
    // Mark neighbor chunks dirty so border faces cull cleanly
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = this.getChunk(cx + dx, cz + dz);
      if (n) n.dirty = true;
    }
    return chunk;
  }

  getBlock(wx, wy, wz) {
    if (wy < 0 || wy >= WORLD_HEIGHT) return BLOCK.AIR;
    const x = Math.floor(wx), y = Math.floor(wy), z = Math.floor(wz);
    const cx = Math.floor(x / CHUNK_SIZE);
    const cz = Math.floor(z / CHUNK_SIZE);
    const chunk = this.chunks.get(`${cx},${cz}`);
    if (!chunk) return BLOCK.AIR;
    const lx = ((x % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const lz = ((z % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    return chunk.getBlock(lx, y, lz);
  }

  getMeta(wx, wy, wz) {
    if (wy < 0 || wy >= WORLD_HEIGHT) return 0;
    const x = Math.floor(wx), y = Math.floor(wy), z = Math.floor(wz);
    const cx = Math.floor(x / CHUNK_SIZE);
    const cz = Math.floor(z / CHUNK_SIZE);
    const chunk = this.chunks.get(`${cx},${cz}`);
    if (!chunk) return 0;
    const lx = ((x % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const lz = ((z % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    return chunk.getMeta(lx, y, lz);
  }

  setBlock(wx, wy, wz, id, meta = 0, recordEdit = true) {
    const x = Math.floor(wx), y = Math.floor(wy), z = Math.floor(wz);
    if (y < 0 || y >= WORLD_HEIGHT) return false;
    const cx = Math.floor(x / CHUNK_SIZE);
    const cz = Math.floor(z / CHUNK_SIZE);
    const chunk = this.ensureChunk(cx, cz);
    const lx = ((x % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const lz = ((z % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;

    const oldId = chunk.getBlock(lx, y, lz);
    const oldMeta = chunk.getMeta(lx, y, lz);
    if (oldId === id && oldMeta === meta) return false;

    chunk.setBlock(lx, y, lz, id, meta);
    chunk.modified = true;

    if (recordEdit) {
      this.modifiedBlocks.set(`${x},${y},${z}`, { id, meta });
    }

    // Clean up tile entities if broken
    if (oldId === BLOCK.CHEST && id !== BLOCK.CHEST) {
      this.chests.delete(`${x},${y},${z}`);
    }
    if ((oldId === BLOCK.FURNACE || oldId === BLOCK.LIT_FURNACE) && id !== BLOCK.FURNACE && id !== BLOCK.LIT_FURNACE) {
      this.furnaces.delete(`${x},${y},${z}`);
    }
    if (id === BLOCK.CHEST && !this.chests.has(`${x},${y},${z}`)) {
      this.chests.set(`${x},${y},${z}`, new Array(27).fill(null));
    }
    if (id === BLOCK.FURNACE && !this.furnaces.has(`${x},${y},${z}`)) {
      this.furnaces.set(`${x},${y},${z}`, {
        input: null,
        fuel: null,
        output: null,
        burnTime: 0,
        burnMax: 0,
        cookTime: 0,
      });
    }

    // Neighbor dirty marks on chunk edges
    if (lx === 0) this.markChunkDirty(cx - 1, cz);
    if (lx === CHUNK_SIZE - 1) this.markChunkDirty(cx + 1, cz);
    if (lz === 0) this.markChunkDirty(cx, cz - 1);
    if (lz === CHUNK_SIZE - 1) this.markChunkDirty(cx, cz + 1);

    updateLightAt(this, x, y, z, oldId, id);

    // Schedule liquid & falling sand checks
    this.scheduleBlockCheck(x, y, z);
    this.scheduleBlockCheck(x, y + 1, z);
    this.scheduleBlockCheck(x + 1, y, z);
    this.scheduleBlockCheck(x - 1, y, z);
    this.scheduleBlockCheck(x, y, z + 1);
    this.scheduleBlockCheck(x, y, z - 1);
    this.scheduleBlockCheck(x, y - 1, z);

    return true;
  }

  markChunkDirty(cx, cz) {
    const c = this.getChunk(cx, cz);
    if (c) c.dirty = true;
  }

  getSkyLight(wx, wy, wz) {
    if (wy >= WORLD_HEIGHT) return 15;
    if (wy < 0) return 0;
    const x = Math.floor(wx), y = Math.floor(wy), z = Math.floor(wz);
    const chunk = this.chunks.get(`${Math.floor(x / CHUNK_SIZE)},${Math.floor(z / CHUNK_SIZE)}`);
    if (!chunk) return 15;
    return chunk.getSkyLight(((x % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE, y, ((z % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE);
  }

  setSkyLight(wx, wy, wz, val, markDirty = true) {
    const x = Math.floor(wx), y = Math.floor(wy), z = Math.floor(wz);
    const cx = Math.floor(x / CHUNK_SIZE), cz = Math.floor(z / CHUNK_SIZE);
    const chunk = this.chunks.get(`${cx},${cz}`);
    if (!chunk) return;
    const lx = ((x % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const lz = ((z % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    chunk.setSkyLight(lx, y, lz, val);
    if (markDirty) {
      chunk.dirty = true;
      if (lx === 0) this.markChunkDirty(cx - 1, cz);
      if (lx === CHUNK_SIZE - 1) this.markChunkDirty(cx + 1, cz);
      if (lz === 0) this.markChunkDirty(cx, cz - 1);
      if (lz === CHUNK_SIZE - 1) this.markChunkDirty(cx, cz + 1);
    }
  }

  getBlockLight(wx, wy, wz) {
    if (wy < 0 || wy >= WORLD_HEIGHT) return 0;
    const x = Math.floor(wx), y = Math.floor(wy), z = Math.floor(wz);
    const chunk = this.chunks.get(`${Math.floor(x / CHUNK_SIZE)},${Math.floor(z / CHUNK_SIZE)}`);
    if (!chunk) return 0;
    return chunk.getBlockLight(((x % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE, y, ((z % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE);
  }

  setBlockLight(wx, wy, wz, val, markDirty = true) {
    const x = Math.floor(wx), y = Math.floor(wy), z = Math.floor(wz);
    const cx = Math.floor(x / CHUNK_SIZE), cz = Math.floor(z / CHUNK_SIZE);
    const chunk = this.chunks.get(`${cx},${cz}`);
    if (!chunk) return;
    const lx = ((x % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const lz = ((z % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    chunk.setBlockLight(lx, y, lz, val);
    if (markDirty) {
      chunk.dirty = true;
      if (lx === 0) this.markChunkDirty(cx - 1, cz);
      if (lx === CHUNK_SIZE - 1) this.markChunkDirty(cx + 1, cz);
      if (lz === 0) this.markChunkDirty(cx, cz - 1);
      if (lz === CHUNK_SIZE - 1) this.markChunkDirty(cx, cz + 1);
    }
  }

  getBiomeAt(wx, wz) {
    return this.generator.getBiome(Math.floor(wx), Math.floor(wz));
  }

  getSpawnPoint() {
    this.ensureChunk(0, 0);
    for (let y = WORLD_HEIGHT - 2; y >= 1; y--) {
      const id = this.getBlock(0, y, 0);
      if (isSolid(id)) {
        return { x: 0.5, y: y + 1.05, z: 0.5 };
      }
    }
    return { x: 0.5, y: 45, z: 0.5 };
  }

  scheduleBlockCheck(x, y, z) {
    if (y < 1 || y >= WORLD_HEIGHT - 1) return;
    if (this.waterQueue.length < 400) {
      this.waterQueue.push({ x, y, z });
    }
  }

  /**
   * Amanatides-Woo exact 3D DDA voxel raycast.
   */
  raycast(origin, dir, maxDist = 5.0) {
    let x = Math.floor(origin.x);
    let y = Math.floor(origin.y);
    let z = Math.floor(origin.z);

    const stepX = dir.x >= 0 ? 1 : -1;
    const stepY = dir.y >= 0 ? 1 : -1;
    const stepZ = dir.z >= 0 ? 1 : -1;

    const tDeltaX = dir.x === 0 ? Infinity : Math.abs(1 / dir.x);
    const tDeltaY = dir.y === 0 ? Infinity : Math.abs(1 / dir.y);
    const tDeltaZ = dir.z === 0 ? Infinity : Math.abs(1 / dir.z);

    let tMaxX = dir.x === 0 ? Infinity : ((dir.x > 0 ? x + 1 - origin.x : origin.x - x) * tDeltaX);
    let tMaxY = dir.y === 0 ? Infinity : ((dir.y > 0 ? y + 1 - origin.y : origin.y - y) * tDeltaY);
    let tMaxZ = dir.z === 0 ? Infinity : ((dir.z > 0 ? z + 1 - origin.z : origin.z - z) * tDeltaZ);

    let dist = 0;
    let nx = 0, ny = 0, nz = 0;

    while (dist <= maxDist) {
      const id = this.getBlock(x, y, z);
      if (id !== BLOCK.AIR && !isLiquid(id)) {
        return {
          x, y, z,
          nx, ny, nz,
          blockId: id,
          meta: this.getMeta(x, y, z),
          distance: dist,
        };
      }
      if (tMaxX < tMaxY) {
        if (tMaxX < tMaxZ) {
          dist = tMaxX;
          x += stepX;
          tMaxX += tDeltaX;
          nx = -stepX; ny = 0; nz = 0;
        } else {
          dist = tMaxZ;
          z += stepZ;
          tMaxZ += tDeltaZ;
          nx = 0; ny = 0; nz = -stepZ;
        }
      } else {
        if (tMaxY < tMaxZ) {
          dist = tMaxY;
          y += stepY;
          tMaxY += tDeltaY;
          nx = 0; ny = -stepY; nz = 0;
        } else {
          dist = tMaxZ;
          z += stepZ;
          tMaxZ += tDeltaZ;
          nx = 0; ny = 0; nz = -stepZ;
        }
      }
    }
    return null;
  }

  /**
   * Generates nearby chunks and rebuilds dirty meshes within a frame budget.
   */
  updateChunks(playerPos, immediateBurst = false) {
    const pcx = Math.floor(playerPos.x / CHUNK_SIZE);
    const pcz = Math.floor(playerPos.z / CHUNK_SIZE);
    const r = this.renderDistance;

    // 1. Unload distant chunks
    for (const [key, chunk] of this.chunks.entries()) {
      if (Math.abs(chunk.cx - pcx) > r + 2 || Math.abs(chunk.cz - pcz) > r + 2) {
        for (const m of Object.values(chunk.meshes)) {
          if (m) {
            this.scene.remove(m);
            m.geometry.dispose();
          }
        }
        this.chunks.delete(key);
      }
    }

    // 2. Generate missing chunks closest first
    const missing = [];
    for (let dx = -r; dx <= r; dx++) {
      for (let dz = -r; dz <= r; dz++) {
        if (dx * dx + dz * dz > (r + 0.5) * (r + 0.5)) continue;
        const cx = pcx + dx;
        const cz = pcz + dz;
        if (!this.hasChunk(cx, cz)) {
          missing.push({ cx, cz, dist: dx * dx + dz * dz });
        }
      }
    }
    missing.sort((a, b) => a.dist - b.dist);
    const genLimit = immediateBurst ? missing.length : 1;
    for (let i = 0; i < Math.min(genLimit, missing.length); i++) {
      this.ensureChunk(missing[i].cx, missing[i].cz);
    }

    // 3. Rebuild dirty meshes closest first
    const dirty = [];
    for (const chunk of this.chunks.values()) {
      if (chunk.dirty) {
        const d = (chunk.cx - pcx) ** 2 + (chunk.cz - pcz) ** 2;
        dirty.push({ chunk, d });
      }
    }
    dirty.sort((a, b) => a.d - b.d);
    const meshLimit = immediateBurst ? dirty.length : 2;
    if (this.meshBuilder) {
      for (let i = 0; i < Math.min(meshLimit, dirty.length); i++) {
        const c = dirty[i].chunk;
        const meshes = this.meshBuilder(this, c);
        if (meshes?.opaque) this.scene.add(meshes.opaque);
        if (meshes?.cutout) this.scene.add(meshes.cutout);
        if (meshes?.water) this.scene.add(meshes.water);
      }
    }
  }

  /**
   * Simulates falling sand/gravel, flowing water, crop growth, and furnaces.
   */
  tickWorld(dt, furnaceTickFn = null) {
    this.waterTickAccum += dt;
    if (this.waterTickAccum >= 0.2 && this.waterQueue.length > 0) {
      this.waterTickAccum = 0;
      const batch = this.waterQueue.splice(0, 32);
      for (const pos of batch) {
        const id = this.getBlock(pos.x, pos.y, pos.z);
        const def = getDef(id);

        // Gravity blocks (Sand, Gravel)
        if (def.gravity && pos.y > 1) {
          const below = this.getBlock(pos.x, pos.y - 1, pos.z);
          if (below === BLOCK.AIR || isLiquid(below) || isReplaceable(below)) {
            this.setBlock(pos.x, pos.y, pos.z, BLOCK.AIR);
            let dropY = pos.y - 1;
            while (dropY > 1 && (this.getBlock(pos.x, dropY - 1, pos.z) === BLOCK.AIR || isLiquid(this.getBlock(pos.x, dropY - 1, pos.z)))) {
              dropY--;
            }
            this.setBlock(pos.x, dropY, pos.z, id);
            continue;
          }
        }

        // Water flow
        if (id === BLOCK.WATER) {
          const level = this.getMeta(pos.x, pos.y, pos.z);
          const below = this.getBlock(pos.x, pos.y - 1, pos.z);
          if (pos.y > 1 && (below === BLOCK.AIR || isReplaceable(below)) && below !== BLOCK.WATER && below !== BLOCK.LAVA) {
            this.setBlock(pos.x, pos.y - 1, pos.z, BLOCK.WATER, 1);
          } else if (level < 4 && below !== BLOCK.AIR) {
            for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
              const nid = this.getBlock(pos.x + dx, pos.y, pos.z + dz);
              if (nid === BLOCK.AIR || (isReplaceable(nid) && !isLiquid(nid))) {
                this.setBlock(pos.x + dx, pos.y, pos.z + dz, BLOCK.WATER, level + 1);
              }
            }
          }
        }

        // Water + Lava interaction -> Obsidian / Cobblestone
        if (id === BLOCK.WATER || id === BLOCK.LAVA) {
          for (const [dx, dy, dz] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]) {
            const nid = this.getBlock(pos.x + dx, pos.y + dy, pos.z + dz);
            if (id === BLOCK.LAVA && nid === BLOCK.WATER) {
              const meta = this.getMeta(pos.x, pos.y, pos.z);
              this.setBlock(pos.x, pos.y, pos.z, meta === 0 ? BLOCK.OBSIDIAN : BLOCK.COBBLESTONE);
              break;
            }
          }
        }
      }
    }

    // Random block ticks (crop & sapling growth)
    this.randomTickAccum += dt;
    if (this.randomTickAccum >= 2.5) {
      this.randomTickAccum = 0;
      for (const chunk of this.chunks.values()) {
        for (let i = 0; i < 4; i++) {
          const lx = Math.floor(Math.random() * CHUNK_SIZE);
          const lz = Math.floor(Math.random() * CHUNK_SIZE);
          const wx = chunk.cx * CHUNK_SIZE + lx;
          const wz = chunk.cz * CHUNK_SIZE + lz;
          const topY = Math.min(WORLD_HEIGHT - 4, (chunk.heightMap[lx * CHUNK_SIZE + lz] || 40) + 6);
          for (let y = Math.max(1, topY - 12); y <= topY; y++) {
            const id = chunk.getBlock(lx, y, lz);
            if (id === BLOCK.WHEAT_CROP) {
              const m = chunk.getMeta(lx, y, lz);
              if (m < 7 && Math.random() < 0.35) {
                this.setBlock(wx, y, wz, BLOCK.WHEAT_CROP, m + 1);
              }
            } else if (id === BLOCK.OAK_SAPLING && Math.random() < 0.15) {
              this.growSapling(wx, y, wz);
            }
          }
        }
      }
    }

    // Active Furnace ticks
    if (furnaceTickFn) {
      for (const [key, state] of this.furnaces.entries()) {
        furnaceTickFn(key, state, dt);
      }
    }
  }

  growSapling(wx, wy, wz) {
    this.setBlock(wx, wy, wz, BLOCK.AIR);
    const h = 4 + Math.floor(Math.random() * 2);
    for (let dy = h - 2; dy <= h; dy++) {
      const rad = dy === h ? 1 : 2;
      for (let dx = -rad; dx <= rad; dx++) {
        for (let dz = -rad; dz <= rad; dz++) {
          if (Math.abs(dx) === 2 && Math.abs(dz) === 2 && Math.random() < 0.5) continue;
          if (dx === 0 && dz === 0 && dy < h) continue;
          if (this.getBlock(wx + dx, wy + dy, wz + dz) === BLOCK.AIR) {
            this.setBlock(wx + dx, wy + dy, wz + dz, BLOCK.OAK_LEAVES);
          }
        }
      }
    }
    this.setBlock(wx, wy + h + 1, wz, BLOCK.OAK_LEAVES);
    for (let dy = 0; dy < h; dy++) {
      this.setBlock(wx, wy + dy, wz, BLOCK.OAK_LOG);
    }
  }

  explode(cx, cy, cz, radius = 3.2) {
    const destroyed = [];
    const rCeil = Math.ceil(radius);
    for (let dx = -rCeil; dx <= rCeil; dx++) {
      for (let dy = -rCeil; dy <= rCeil; dy++) {
        for (let dz = -rCeil; dz <= rCeil; dz++) {
          const dist = Math.hypot(dx, dy, dz);
          if (dist > radius + (Math.random() - 0.5) * 0.7) continue;
          const bx = Math.floor(cx + dx);
          const by = Math.floor(cy + dy);
          const bz = Math.floor(cz + dz);
          const id = this.getBlock(bx, by, bz);
          if (id === BLOCK.AIR || id === BLOCK.BEDROCK || id === BLOCK.OBSIDIAN) continue;
          if (isLiquid(id)) continue;
          destroyed.push({ x: bx, y: by, z: bz, id });
          this.setBlock(bx, by, bz, BLOCK.AIR);
        }
      }
    }
    return destroyed;
  }

  /**
   * Attempts to ignite a closed Obsidian Nether Portal frame near (wx, wy, wz).
   */
  tryLightPortal(wx, wy, wz) {
    for (const axis of ["x", "z"]) {
      const stepX = axis === "x" ? 1 : 0;
      const stepZ = axis === "z" ? 1 : 0;

      // Walk to left/bottom inner corner
      let lx = wx, lz = wz, ly = wy;
      for (let i = 0; i < 6; i++) {
        if (this.getBlock(lx - stepX, ly, lz - stepZ) === BLOCK.AIR) {
          lx -= stepX;
          lz -= stepZ;
        } else break;
      }
      for (let i = 0; i < 6; i++) {
        if (this.getBlock(lx, ly - 1, lz) === BLOCK.AIR) ly--;
        else break;
      }

      // Measure inner air width & height
      let w = 0;
      while (w < 6 && this.getBlock(lx + w * stepX, ly, lz + w * stepZ) === BLOCK.AIR) w++;
      let h = 0;
      while (h < 6 && this.getBlock(lx, ly + h, lz) === BLOCK.AIR) h++;

      if (w < 2 || h < 3 || w > 5 || h > 5) continue;

      // Verify full obsidian border & pure air interior
      let valid = true;
      for (let dx = -1; dx <= w && valid; dx++) {
        for (let dy = -1; dy <= h && valid; dy++) {
          const bx = lx + dx * stepX;
          const by = ly + dy;
          const bz = lz + dx * stepZ;
          const isCorner = (dx === -1 || dx === w) && (dy === -1 || dy === h);
          if (isCorner) continue;
          const isEdge = dx === -1 || dx === w || dy === -1 || dy === h;
          const b = this.getBlock(bx, by, bz);
          if (isEdge) {
            if (b !== BLOCK.OBSIDIAN) valid = false;
          } else {
            if (b !== BLOCK.AIR) valid = false;
          }
        }
      }
      if (!valid) continue;

      const meta = axis === "x" ? 0 : 1;
      for (let dx = 0; dx < w; dx++) {
        for (let dy = 0; dy < h; dy++) {
          this.setBlock(lx + dx * stepX, ly + dy, lz + dx * stepZ, BLOCK.NETHER_PORTAL, meta);
        }
      }
      return true;
    }
    return false;
  }

  ensurePortalAt(wx, wy, wz) {
    const px = Math.floor(wx), py = Math.max(34, Math.min(90, Math.floor(wy))), pz = Math.floor(wz);
    for (let dx = -2; dx <= 3; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        this.setBlock(px + dx, py - 1, pz + dz, this.dimension === "nether" ? BLOCK.NETHER_BRICKS : BLOCK.COBBLESTONE);
        for (let dy = 0; dy <= 5; dy++) {
          this.setBlock(px + dx, py + dy, pz + dz, BLOCK.AIR);
        }
      }
    }
    for (let dx = 0; dx <= 3; dx++) {
      for (let dy = 0; dy <= 4; dy++) {
        const edge = dx === 0 || dx === 3 || dy === 0 || dy === 4;
        this.setBlock(px + dx, py + dy, pz, edge ? BLOCK.OBSIDIAN : BLOCK.NETHER_PORTAL, 0);
      }
    }
    return { x: px + 1.5, y: py + 1.1, z: pz + 1.5 };
  }
}

export { ITEM };
