import {
  CHUNK_SIZE,
  WORLD_HEIGHT,
  SEA_LEVEL,
  BLOCK,
  BIOME,
  ITEM,
} from "../constants.js";
import { NoiseGenerator, hashSeed, hash2D, mulberry32 } from "../math/noise.js";

export class WorldGenerator {
  constructor(seed = "minecraft", worldType = "default", dimension = "overworld") {
    this.seed = hashSeed(seed);
    this.worldType = worldType;
    this.dimension = dimension;
    this.continentNoise = new NoiseGenerator(this.seed + 11);
    this.detailNoise = new NoiseGenerator(this.seed + 23);
    this.ridgeNoise = new NoiseGenerator(this.seed + 37);
    this.tempNoise = new NoiseGenerator(this.seed + 53);
    this.humidNoise = new NoiseGenerator(this.seed + 71);
    this.caveNoiseA = new NoiseGenerator(this.seed + 101);
    this.caveNoiseB = new NoiseGenerator(this.seed + 137);
    this.cavernNoise = new NoiseGenerator(this.seed + 173);
  }

  getClimate(wx, wz) {
    const temp = this.tempNoise.fbm2D(wx * 0.0032, wz * 0.0032, 3, 0.5, 2.0);
    const humid = this.humidNoise.fbm2D(wx * 0.0032, wz * 0.0032, 3, 0.5, 2.0);
    const cont = this.continentNoise.fbm2D(wx * 0.0045, wz * 0.0045, 3, 0.5, 2.0);
    return { temp, humid, cont };
  }

  getBiomeFromClimate(temp, humid, cont) {
    if (this.worldType === "flat") return BIOME.PLAINS;
    if (cont < -0.22) return BIOME.OCEAN;
    if (temp > 0.22 && humid < -0.04) return BIOME.DESERT;
    if (temp < -0.2) {
      return cont > 0.16 ? BIOME.SNOWY_MOUNTAINS : BIOME.TAIGA;
    }
    if (humid > 0.24 && cont < 0.05) return BIOME.SWAMP;
    if (humid > 0.08) {
      return temp > 0.04 ? BIOME.BIRCH_FOREST : BIOME.FOREST;
    }
    if (cont > 0.25 && temp < 0.05) return BIOME.SNOWY_MOUNTAINS;
    return BIOME.PLAINS;
  }

  getBiome(wx, wz) {
    if (this.worldType === "flat") return BIOME.PLAINS;
    const { temp, humid, cont } = this.getClimate(wx, wz);
    return this.getBiomeFromClimate(temp, humid, cont);
  }

  getRawTerrainHeight(wx, wz, rawCache = null) {
    if (this.worldType === "flat") return 36;
    const key = rawCache ? (wx & 0xffff) * 65536 + (wz & 0xffff) : 0;
    if (rawCache && rawCache.has(key)) return rawCache.get(key);

    const { temp, humid, cont } = this.getClimate(wx, wz);
    const biome = this.getBiomeFromClimate(temp, humid, cont);

    const baseDetail = this.detailNoise.fbm2D(wx * 0.015, wz * 0.015, 4, 0.5, 2.0);
    const ridge = 1 - Math.abs(this.ridgeNoise.noise2D(wx * 0.012, wz * 0.012));

    let height = SEA_LEVEL + 4;
    if (biome === BIOME.OCEAN) {
      height = SEA_LEVEL - 12 + baseDetail * 8 + cont * 14;
    } else if (biome === BIOME.SWAMP) {
      height = SEA_LEVEL + 0.5 + baseDetail * 3.5;
    } else if (biome === BIOME.DESERT) {
      height = SEA_LEVEL + 4 + baseDetail * 8 + cont * 6;
    } else if (biome === BIOME.PLAINS) {
      height = SEA_LEVEL + 3 + baseDetail * 5 + cont * 5;
    } else if (biome === BIOME.FOREST || biome === BIOME.BIRCH_FOREST) {
      height = SEA_LEVEL + 5 + baseDetail * 9 + cont * 8;
    } else if (biome === BIOME.TAIGA) {
      height = SEA_LEVEL + 7 + baseDetail * 11 + ridge * 5;
    } else if (biome === BIOME.SNOWY_MOUNTAINS) {
      const peak = Math.pow(Math.max(0, ridge), 1.6) * 34;
      height = SEA_LEVEL + 12 + baseDetail * 14 + peak + cont * 12;
    }

    if (this.worldType === "amplified") {
      height = SEA_LEVEL + (height - SEA_LEVEL) * 1.65 + ridge * 18;
    }

    const res = Math.max(4, Math.min(WORLD_HEIGHT - 16, Math.round(height)));
    if (rawCache) rawCache.set(key, res);
    return res;
  }

  getSurfaceHeight(wx, wz, rawCache = null) {
    if (this.worldType === "flat") return 36;
    // Smooth 3-point cross average to soften biome boundaries cleanly
    const h0 = this.getRawTerrainHeight(wx, wz, rawCache);
    const h1 = this.getRawTerrainHeight(wx + 3, wz, rawCache);
    const h2 = this.getRawTerrainHeight(wx - 3, wz, rawCache);
    const h3 = this.getRawTerrainHeight(wx, wz + 3, rawCache);
    const h4 = this.getRawTerrainHeight(wx, wz - 3, rawCache);
    return Math.round((h0 * 2 + h1 + h2 + h3 + h4) / 6);
  }

  generateChunk(chunk, lootCallbacks = null) {
    const baseX = chunk.cx * CHUNK_SIZE;
    const baseZ = chunk.cz * CHUNK_SIZE;

    if (this.dimension === "nether") {
      this.generateNetherChunk(chunk);
      return;
    }

    if (this.worldType === "flat") {
      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        for (let lz = 0; lz < CHUNK_SIZE; lz++) {
          chunk.setBiome(lx, lz, BIOME.PLAINS);
          chunk.heightMap[lx * CHUNK_SIZE + lz] = 36;
          chunk.setBlock(lx, 0, lz, BLOCK.BEDROCK);
          for (let y = 1; y <= 31; y++) chunk.setBlock(lx, y, lz, BLOCK.STONE);
          for (let y = 32; y <= 34; y++) chunk.setBlock(lx, y, lz, BLOCK.DIRT);
          chunk.setBlock(lx, 35, lz, BLOCK.GRASS);
        }
      }
      chunk.decorated = true;
      chunk.dirty = true;
      chunk.lightDirty = true;
      return;
    }

    // 1. Base Terrain + Strata + Caves + Water
    const rawCache = new Map();
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      const wx = baseX + lx;
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        const wz = baseZ + lz;
        const biome = this.getBiome(wx, wz);
        const h = this.getSurfaceHeight(wx, wz, rawCache);
        chunk.setBiome(lx, lz, biome);
        chunk.heightMap[lx * CHUNK_SIZE + lz] = h;

        // Bedrock
        chunk.setBlock(lx, 0, lz, BLOCK.BEDROCK);
        if (hash2D(wx, wz, this.seed + 1) < 0.5) chunk.setBlock(lx, 1, lz, BLOCK.BEDROCK);

        const isBeach = h >= SEA_LEVEL - 2 && h <= SEA_LEVEL + 2 && biome !== BIOME.SNOWY_MOUNTAINS;

        for (let y = 1; y <= h; y++) {
          if (y === 1 && chunk.getBlock(lx, 1, lz) === BLOCK.BEDROCK) continue;

          // 3D Cave carving (not below y=2, keep thin surface cap near ocean)
          if (y >= 3 && !(y >= SEA_LEVEL - 4 && h <= SEA_LEVEL)) {
            const cA = this.caveNoiseA.noise3D(wx * 0.048, y * 0.058, wz * 0.048);
            const cB = this.caveNoiseB.noise3D(wx * 0.048 + 41, y * 0.058, wz * 0.048 - 17);
            const tunnel = Math.abs(cA) < 0.095 && Math.abs(cB) < 0.095;
            const cavern =
              y < 32 &&
              this.cavernNoise.noise3D(wx * 0.03, y * 0.04, wz * 0.03) > 0.44;
            if (tunnel || cavern) {
              if (y <= 7) {
                chunk.setBlock(lx, y, lz, BLOCK.LAVA);
              }
              continue;
            }
          }

          let block = BLOCK.STONE;
          const depth = h - y;

          if (biome === BIOME.DESERT) {
            if (depth <= 2) block = BLOCK.SAND;
            else if (depth <= 6) block = BLOCK.SANDSTONE;
          } else if (biome === BIOME.SNOWY_MOUNTAINS) {
            if (y >= 64) {
              block = depth === 0 ? BLOCK.SNOW : depth <= 2 ? BLOCK.STONE : BLOCK.STONE;
            } else if (depth === 0) {
              block = y > SEA_LEVEL ? BLOCK.GRASS : BLOCK.GRAVEL;
            } else if (depth <= 2) {
              block = BLOCK.DIRT;
            }
          } else if (biome === BIOME.OCEAN || h < SEA_LEVEL - 1) {
            if (depth <= 1) {
              block = hash2D(wx, wz, this.seed + 9) < 0.25 ? BLOCK.CLAY : hash2D(wx, wz, this.seed + 13) < 0.5 ? BLOCK.GRAVEL : BLOCK.SAND;
            } else if (depth <= 3) {
              block = BLOCK.DIRT;
            }
          } else if (isBeach && biome !== BIOME.SWAMP) {
            if (depth <= 2) block = BLOCK.SAND;
            else if (depth <= 4) block = BLOCK.SANDSTONE;
          } else {
            if (depth === 0) block = BLOCK.GRASS;
            else if (depth <= 3) block = BLOCK.DIRT;
          }

          chunk.setBlock(lx, y, lz, block);
        }

        // Fill water up to SEA_LEVEL
        for (let y = h + 1; y <= SEA_LEVEL; y++) {
          if (chunk.getBlock(lx, y, lz) === BLOCK.AIR) {
            if (y === SEA_LEVEL && (biome === BIOME.SNOWY_MOUNTAINS || biome === BIOME.TAIGA)) {
              chunk.setBlock(lx, y, lz, biome === BIOME.SNOWY_MOUNTAINS ? BLOCK.ICE : BLOCK.WATER);
            } else {
              chunk.setBlock(lx, y, lz, BLOCK.WATER);
            }
          }
        }
      }
    }

    // 2. Ores & Underground Pockets
    const rand = mulberry32(hashSeed(`${this.seed}_${chunk.cx}_${chunk.cz}`));
    this.generateOres(chunk, rand);

    // 3. Vegetation & Structures (Trees, Cacti, Flowers, Sugar Cane, Wells/Ruins)
    this.decorateChunk(chunk, rand, lootCallbacks);

    chunk.decorated = true;
    chunk.dirty = true;
    chunk.lightDirty = true;
  }

  generateOres(chunk, rand) {
    const placeVein = (blockId, attempts, maxY, minY, veinSize) => {
      for (let i = 0; i < attempts; i++) {
        let vx = Math.floor(rand() * CHUNK_SIZE);
        let vy = minY + Math.floor(rand() * Math.max(1, maxY - minY));
        let vz = Math.floor(rand() * CHUNK_SIZE);
        for (let s = 0; s < veinSize; s++) {
          if (chunk.inBounds(vx, vy, vz) && chunk.getBlock(vx, vy, vz) === BLOCK.STONE) {
            chunk.setBlock(vx, vy, vz, blockId);
          }
          vx += Math.floor(rand() * 3) - 1;
          vy += Math.floor(rand() * 3) - 1;
          vz += Math.floor(rand() * 3) - 1;
        }
      }
    };

    placeVein(BLOCK.DIRT, 8, 70, 8, 9);
    placeVein(BLOCK.GRAVEL, 6, 65, 6, 8);
    placeVein(BLOCK.COAL_ORE, 18, 75, 10, 9);
    placeVein(BLOCK.IRON_ORE, 14, 58, 5, 7);
    placeVein(BLOCK.GOLD_ORE, 5, 28, 3, 5);
    placeVein(BLOCK.REDSTONE_ORE, 6, 18, 2, 6);
    placeVein(BLOCK.DIAMOND_ORE, 3, 15, 2, 5);
  }

  decorateChunk(chunk, rand, lootCallbacks) {
    const baseX = chunk.cx * CHUNK_SIZE;
    const baseZ = chunk.cz * CHUNK_SIZE;

    // Keep trees within safe chunk margins or clip cleanly inside chunk
    for (let lx = 1; lx < CHUNK_SIZE - 1; lx++) {
      for (let lz = 1; lz < CHUNK_SIZE - 1; lz++) {
        const wx = baseX + lx;
        const wz = baseZ + lz;
        // Keep spawn clear around (0,0)
        if (Math.abs(wx) <= 2 && Math.abs(wz) <= 2) continue;

        const biome = chunk.getBiome(lx, lz);
        const h = chunk.heightMap[lx * CHUNK_SIZE + lz];
        const surface = chunk.getBlock(lx, h, lz);
        if (h < SEA_LEVEL || chunk.getBlock(lx, h + 1, lz) !== BLOCK.AIR) continue;

        const r = rand();

        // Trees (leave 2-block border inside chunk so canopies stay clean & fast)
        if (lx >= 2 && lx <= CHUNK_SIZE - 3 && lz >= 2 && lz <= CHUNK_SIZE - 3) {
          if (
            (biome === BIOME.FOREST && r < 0.045) ||
            (biome === BIOME.BIRCH_FOREST && r < 0.04) ||
            (biome === BIOME.PLAINS && r < 0.005) ||
            (biome === BIOME.SWAMP && r < 0.015) ||
            (biome === BIOME.TAIGA && r < 0.035)
          ) {
            if (surface === BLOCK.GRASS) {
              if (biome === BIOME.TAIGA) {
                this.placeSpruceTree(chunk, lx, h + 1, lz, rand);
              } else if (biome === BIOME.BIRCH_FOREST || (biome === BIOME.FOREST && rand() < 0.25)) {
                this.placeOakOrBirchTree(chunk, lx, h + 1, lz, rand, true);
              } else {
                this.placeOakOrBirchTree(chunk, lx, h + 1, lz, rand, false);
              }
              continue;
            }
          }
        }

        // Desert features
        if (biome === BIOME.DESERT && surface === BLOCK.SAND) {
          if (r < 0.012) {
            const ch = 1 + Math.floor(rand() * 3);
            for (let dy = 1; dy <= ch; dy++) {
              chunk.setBlock(lx, h + dy, lz, BLOCK.CACTUS);
            }
          } else if (r < 0.03) {
            chunk.setBlock(lx, h + 1, lz, BLOCK.DEAD_BUSH);
          }
          continue;
        }

        // Sugar cane along water shores
        if ((surface === BLOCK.SAND || surface === BLOCK.GRASS) && h === SEA_LEVEL) {
          const adjWater =
            chunk.getBlock(lx + 1, h, lz) === BLOCK.WATER ||
            chunk.getBlock(lx - 1, h, lz) === BLOCK.WATER ||
            chunk.getBlock(lx, h, lz + 1) === BLOCK.WATER ||
            chunk.getBlock(lx, h, lz - 1) === BLOCK.WATER;
          if (adjWater && r < 0.14) {
            const sh = 1 + Math.floor(rand() * 3);
            for (let dy = 1; dy <= sh; dy++) chunk.setBlock(lx, h + dy, lz, BLOCK.SUGAR_CANE);
            continue;
          }
        }

        // Grass, flowers, pumpkins
        if (surface === BLOCK.GRASS) {
          if (r < 0.14) {
            chunk.setBlock(lx, h + 1, lz, BLOCK.TALL_GRASS);
          } else if (r < 0.165) {
            chunk.setBlock(lx, h + 1, lz, rand() < 0.5 ? BLOCK.POPPY : BLOCK.DANDELION);
          } else if (r < 0.167 && biome === BIOME.PLAINS) {
            chunk.setBlock(lx, h + 1, lz, BLOCK.PUMPKIN);
          }
        }
      }
    }

    // Occasional Surface Village, Ruin, Desert Well, and Underground Mineshaft
    if (chunk.cx !== 0 || chunk.cz !== 0) {
      const rStruct = rand();
      const lx = 7, lz = 7;
      const biome = chunk.getBiome(lx, lz);
      const h = chunk.heightMap[lx * CHUNK_SIZE + lz];
      if (h > SEA_LEVEL + 1 && biome !== BIOME.OCEAN && biome !== BIOME.SNOWY_MOUNTAINS) {
        if (rStruct < 0.035 && biome !== BIOME.DESERT) {
          this.placeVillageCottage(chunk, 5, h, 5, rand, lootCallbacks);
          this.placeWheatFarm(chunk, 11, h, 7);
        } else if (rStruct < 0.085) {
          if (biome === BIOME.DESERT) this.placeDesertWell(chunk, lx, h, lz);
          else this.placeMossyRuin(chunk, lx, h, lz, rand, lootCallbacks);
        }
      }
      if (rand() < 0.07) {
        this.placeMineshaftSegment(chunk, 20 + Math.floor(rand() * 8), rand, lootCallbacks);
      }
    }
  }

  generateNetherChunk(chunk) {
    const baseX = chunk.cx * CHUNK_SIZE;
    const baseZ = chunk.cz * CHUNK_SIZE;
    const rand = mulberry32(hashSeed(`${this.seed}_nether_${chunk.cx}_${chunk.cz}`));
    const NETHER_SEA = 31;

    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      const wx = baseX + lx;
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        const wz = baseZ + lz;
        chunk.setBiome(lx, lz, BIOME.DESERT);
        chunk.heightMap[lx * CHUNK_SIZE + lz] = 64;
        chunk.setBlock(lx, 0, lz, BLOCK.BEDROCK);
        chunk.setBlock(lx, WORLD_HEIGHT - 1, lz, BLOCK.BEDROCK);
        if (rand() < 0.5) chunk.setBlock(lx, 1, lz, BLOCK.BEDROCK);
        if (rand() < 0.5) chunk.setBlock(lx, WORLD_HEIGHT - 2, lz, BLOCK.BEDROCK);

        for (let y = 1; y < WORLD_HEIGHT - 1; y++) {
          if (chunk.getBlock(lx, y, lz) === BLOCK.BEDROCK) continue;
          const n = this.cavernNoise.fbm3D(wx * 0.032, y * 0.045, wz * 0.032, 3, 0.5, 2.0);
          const ridge = this.caveNoiseA.noise3D(wx * 0.05, y * 0.06, wz * 0.05);
          const isOpen = n > -0.02 && (y > 26 && y < 108) && Math.abs(ridge) < 0.65;
          if (!isOpen) {
            const nearLava = y >= NETHER_SEA - 1 && y <= NETHER_SEA + 4 && this.detailNoise.noise2D(wx * 0.05, wz * 0.05) > 0.25;
            chunk.setBlock(lx, y, lz, nearLava ? BLOCK.SOUL_SAND : BLOCK.NETHERRACK);
          } else if (y <= NETHER_SEA) {
            chunk.setBlock(lx, y, lz, BLOCK.LAVA);
          }
        }
      }
    }

    // Nether Quartz Ore & Ceiling Glowstone Clusters
    for (let i = 0; i < 16; i++) {
      let vx = Math.floor(rand() * CHUNK_SIZE);
      let vy = 10 + Math.floor(rand() * 100);
      let vz = Math.floor(rand() * CHUNK_SIZE);
      for (let s = 0; s < 6; s++) {
        if (chunk.inBounds(vx, vy, vz) && chunk.getBlock(vx, vy, vz) === BLOCK.NETHERRACK) {
          chunk.setBlock(vx, vy, vz, BLOCK.NETHER_QUARTZ_ORE);
        }
        vx += Math.floor(rand() * 3) - 1;
        vy += Math.floor(rand() * 3) - 1;
        vz += Math.floor(rand() * 3) - 1;
      }
    }

    for (let c = 0; c < 4; c++) {
      const gx = 2 + Math.floor(rand() * 12);
      const gz = 2 + Math.floor(rand() * 12);
      for (let y = 106; y >= 55; y--) {
        if (chunk.getBlock(gx, y, gz) === BLOCK.NETHERRACK && chunk.getBlock(gx, y - 1, gz) === BLOCK.AIR) {
          for (let dx = -1; dx <= 1; dx++) {
            for (let dz = -1; dz <= 1; dz++) {
              for (let dy = -2; dy <= 0; dy++) {
                if (rand() < 0.65 && chunk.getBlock(gx + dx, y + dy - 1, gz + dz) === BLOCK.AIR) {
                  chunk.setBlock(gx + dx, y + dy - 1, gz + dz, BLOCK.GLOWSTONE);
                }
              }
            }
          }
          break;
        }
      }
    }

    // Occasional Nether Brick Pillar
    if (rand() < 0.14) {
      const px = 7, pz = 7;
      for (let y = 30; y <= 98; y++) {
        chunk.setBlock(px, y, pz, BLOCK.NETHER_BRICKS);
        chunk.setBlock(px + 1, y, pz, BLOCK.NETHER_BRICKS);
      }
    }

    chunk.decorated = true;
    chunk.dirty = true;
    chunk.lightDirty = true;
  }

  placeVillageCottage(chunk, cx, baseH, cz, rand, lootCallbacks) {
    // Clear & level foundation (cx-2..cx+2, cz-2..cz+2)
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        for (let y = baseH - 2; y <= baseH; y++) {
          chunk.setBlock(cx + dx, y, cz + dz, BLOCK.COBBLESTONE);
        }
        for (let dy = 1; dy <= 6; dy++) {
          chunk.setBlock(cx + dx, baseH + dy, cz + dz, BLOCK.AIR);
        }
      }
    }
    // Walls & Corner Logs
    for (let dy = 1; dy <= 3; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        for (let dz = -2; dz <= 2; dz++) {
          const onEdge = Math.abs(dx) === 2 || Math.abs(dz) === 2;
          if (!onEdge) continue;
          const isCorner = Math.abs(dx) === 2 && Math.abs(dz) === 2;
          if (isCorner) {
            chunk.setBlock(cx + dx, baseH + dy, cz + dz, BLOCK.OAK_LOG);
          } else if (dx === 0 && dz === 2 && dy <= 2) {
            chunk.setBlock(cx + dx, baseH + dy, cz + dz, dy === 1 ? BLOCK.DOOR_BOTTOM : BLOCK.DOOR_TOP, 0);
          } else if (dy === 2 && (dx === 0 || dz === 0)) {
            chunk.setBlock(cx + dx, baseH + dy, cz + dz, BLOCK.GLASS);
          } else {
            chunk.setBlock(cx + dx, baseH + dy, cz + dz, BLOCK.OAK_PLANKS);
          }
        }
      }
    }
    // Pitched Roof
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        chunk.setBlock(cx + dx, baseH + 4, cz + dz, BLOCK.OAK_PLANKS);
      }
    }
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        chunk.setBlock(cx + dx, baseH + 5, cz + dz, BLOCK.OAK_SLAB);
      }
    }
    // Interior: Crafting Table, Furnace, Bed, Torch, Chest
    chunk.setBlock(cx - 1, baseH + 1, cz - 1, BLOCK.CRAFTING_TABLE);
    chunk.setBlock(cx, baseH + 1, cz - 1, BLOCK.FURNACE, 0);
    chunk.setBlock(cx + 1, baseH + 1, cz - 1, BLOCK.CHEST, 0);
    chunk.setBlock(cx + 1, baseH + 1, cz, BLOCK.BED_FOOT, 2);
    chunk.setBlock(cx + 1, baseH + 1, cz + 1, BLOCK.BED_HEAD, 2);
    chunk.setBlock(cx - 1, baseH + 3, cz, BLOCK.TORCH, 0);
    if (lootCallbacks?.onSpawnChestLoot) {
      const wx = chunk.cx * CHUNK_SIZE + cx + 1;
      const wz = chunk.cz * CHUNK_SIZE + cz - 1;
      lootCallbacks.onSpawnChestLoot(wx, baseH + 1, wz, rand);
    }
  }

  placeWheatFarm(chunk, fx, baseH, fz) {
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        const edge = Math.abs(dx) === 2 || Math.abs(dz) === 2;
        chunk.setBlock(fx + dx, baseH, fz + dz, edge ? BLOCK.OAK_LOG : BLOCK.FARMLAND, 1);
        chunk.setBlock(fx + dx, baseH + 1, fz + dz, BLOCK.AIR);
        if (dx === 0 && !edge) {
          chunk.setBlock(fx + dx, baseH, fz + dz, BLOCK.WATER, 0);
        } else if (!edge) {
          chunk.setBlock(fx + dx, baseH + 1, fz + dz, BLOCK.WHEAT_CROP, 6 + (Math.abs(dx + dz) % 2));
        } else if (!(dx === -2 && dz === 0)) {
          chunk.setBlock(fx + dx, baseH + 1, fz + dz, BLOCK.OAK_FENCE);
        }
      }
    }
  }

  placeMineshaftSegment(chunk, y, rand, lootCallbacks) {
    for (let lz = 2; lz <= 13; lz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const lx = 8 + dx;
        chunk.setBlock(lx, y - 1, lz, BLOCK.OAK_PLANKS);
        for (let dy = 0; dy <= 2; dy++) {
          chunk.setBlock(lx, y + dy, lz, BLOCK.AIR);
        }
      }
      if (lz % 4 === 2) {
        chunk.setBlock(7, y, lz, BLOCK.OAK_FENCE);
        chunk.setBlock(9, y, lz, BLOCK.OAK_FENCE);
        chunk.setBlock(7, y + 1, lz, BLOCK.OAK_FENCE);
        chunk.setBlock(9, y + 1, lz, BLOCK.OAK_FENCE);
        chunk.setBlock(7, y + 2, lz, BLOCK.OAK_PLANKS);
        chunk.setBlock(8, y + 2, lz, BLOCK.OAK_PLANKS);
        chunk.setBlock(9, y + 2, lz, BLOCK.OAK_PLANKS);
        chunk.setBlock(8, y + 1, lz, BLOCK.TORCH);
      }
    }
    chunk.setBlock(7, y, 8, BLOCK.CHEST, 3);
    if (lootCallbacks?.onSpawnChestLoot) {
      const wx = chunk.cx * CHUNK_SIZE + 7;
      const wz = chunk.cz * CHUNK_SIZE + 8;
      lootCallbacks.onSpawnChestLoot(wx, y, wz, rand);
    }
  }

  placeOakOrBirchTree(chunk, lx, y, lz, rand, isBirch) {
    const log = isBirch ? BLOCK.BIRCH_LOG : BLOCK.OAK_LOG;
    const leaves = isBirch ? BLOCK.BIRCH_LEAVES : BLOCK.OAK_LEAVES;
    const height = 4 + Math.floor(rand() * 3);
    if (y + height + 2 >= WORLD_HEIGHT) return;

    for (let dy = height - 2; dy <= height; dy++) {
      const rad = dy === height ? 1 : 2;
      for (let dx = -rad; dx <= rad; dx++) {
        for (let dz = -rad; dz <= rad; dz++) {
          if (Math.abs(dx) === 2 && Math.abs(dz) === 2 && rand() < 0.5) continue;
          if (dx === 0 && dz === 0 && dy < height) continue;
          if (chunk.getBlock(lx + dx, y + dy, lz + dz) === BLOCK.AIR) {
            chunk.setBlock(lx + dx, y + dy, lz + dz, leaves);
          }
        }
      }
    }
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        if (dx !== 0 && dz !== 0) continue;
        if (chunk.getBlock(lx + dx, y + height + 1, lz + dz) === BLOCK.AIR) {
          chunk.setBlock(lx + dx, y + height + 1, lz + dz, leaves);
        }
      }
    }
    for (let dy = 0; dy < height; dy++) {
      chunk.setBlock(lx, y + dy, lz, log);
    }
  }

  placeSpruceTree(chunk, lx, y, lz, rand) {
    const height = 6 + Math.floor(rand() * 3);
    if (y + height + 2 >= WORLD_HEIGHT) return;
    for (let dy = 2; dy <= height + 1; dy++) {
      const rad = dy === height + 1 ? 0 : dy >= height - 1 ? 1 : (dy % 2 === 0 ? 2 : 1);
      for (let dx = -rad; dx <= rad; dx++) {
        for (let dz = -rad; dz <= rad; dz++) {
          if (Math.abs(dx) === 2 && Math.abs(dz) === 2) continue;
          if (dx === 0 && dz === 0 && dy < height) continue;
          if (chunk.getBlock(lx + dx, y + dy, lz + dz) === BLOCK.AIR) {
            chunk.setBlock(lx + dx, y + dy, lz + dz, BLOCK.SPRUCE_LEAVES);
          }
        }
      }
    }
    for (let dy = 0; dy < height; dy++) {
      chunk.setBlock(lx, y + dy, lz, BLOCK.SPRUCE_LOG);
    }
  }

  placeDesertWell(chunk, lx, h, lz) {
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        chunk.setBlock(lx + dx, h, lz + dz, BLOCK.SANDSTONE);
        chunk.setBlock(lx + dx, h + 1, lz + dz, BLOCK.SANDSTONE);
      }
    }
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        if (dx === 0 || dz === 0) {
          chunk.setBlock(lx + dx, h + 1, lz + dz, BLOCK.WATER);
          chunk.setBlock(lx + dx, h, lz + dz, BLOCK.WATER);
        }
      }
    }
    // 4 pillars + roof
    for (const [px, pz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      chunk.setBlock(lx + px, h + 2, lz + pz, BLOCK.SANDSTONE);
      chunk.setBlock(lx + px, h + 3, lz + pz, BLOCK.SANDSTONE);
    }
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        chunk.setBlock(lx + dx, h + 4, lz + dz, BLOCK.SANDSTONE);
      }
    }
  }

  placeMossyRuin(chunk, lx, h, lz, rand, lootCallbacks) {
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        chunk.setBlock(lx + dx, h, lz + dz, rand() < 0.4 ? BLOCK.MOSSY_COBBLE : BLOCK.COBBLESTONE);
        const edge = Math.abs(dx) === 2 || Math.abs(dz) === 2;
        if (edge && !(dx === 0 && dz === 2)) {
          const wallH = 1 + Math.floor(rand() * 3);
          for (let dy = 1; dy <= wallH; dy++) {
            chunk.setBlock(lx + dx, h + dy, lz + dz, rand() < 0.45 ? BLOCK.MOSSY_COBBLE : BLOCK.COBBLESTONE);
          }
        } else {
          for (let dy = 1; dy <= 3; dy++) chunk.setBlock(lx + dx, h + dy, lz + dz, BLOCK.AIR);
        }
      }
    }
    chunk.setBlock(lx, h + 1, lz, BLOCK.CHEST, 2);
    chunk.setBlock(lx - 1, h + 2, lz - 1, BLOCK.TORCH, 0);
    if (lootCallbacks?.onSpawnChestLoot) {
      const wx = chunk.cx * CHUNK_SIZE + lx;
      const wz = chunk.cz * CHUNK_SIZE + lz;
      lootCallbacks.onSpawnChestLoot(wx, h + 1, wz, rand);
    }
  }
}

export function createStarterLoot(rand) {
  const pool = [
    { id: ITEM.BREAD, count: 2 + Math.floor(rand() * 3) },
    { id: ITEM.IRON_INGOT, count: 2 + Math.floor(rand() * 4) },
    { id: ITEM.APPLE, count: 1 + Math.floor(rand() * 3) },
    { id: ITEM.WHEAT_SEEDS, count: 3 + Math.floor(rand() * 4) },
    { id: ITEM.COAL, count: 4 + Math.floor(rand() * 6) },
    { id: ITEM.ARROW, count: 4 + Math.floor(rand() * 8) },
    { id: ITEM.GOLD_INGOT, count: 1 + Math.floor(rand() * 3) },
    { id: ITEM.DIAMOND, count: rand() < 0.35 ? 1 : 0 },
  ].filter((x) => x.count > 0);
  const slots = new Array(27).fill(null);
  for (const item of pool) {
    const slot = Math.floor(rand() * 27);
    if (!slots[slot]) slots[slot] = item;
  }
  return slots;
}
