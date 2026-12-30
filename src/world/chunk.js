import { CHUNK_SIZE, WORLD_HEIGHT, BLOCK } from "../constants.js";

const COLUMN_STRIDE = WORLD_HEIGHT;
const Z_STRIDE = CHUNK_SIZE * WORLD_HEIGHT;

export class Chunk {
  constructor(cx, cz) {
    this.cx = cx;
    this.cz = cz;
    this.key = `${cx},${cz}`;

    const volume = CHUNK_SIZE * WORLD_HEIGHT * CHUNK_SIZE;
    this.blocks = new Uint8Array(volume);
    this.meta = new Uint8Array(volume);
    // High 4 bits: sky light (0..15), Low 4 bits: block light (0..15)
    this.light = new Uint8Array(volume);
    this.biomes = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE);
    this.heightMap = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE);

    this.dirty = true;
    this.lightDirty = true;
    this.modified = false;
    this.decorated = false;

    // Three.js mesh handles managed by Renderer/World
    this.meshes = {
      opaque: null,
      cutout: null,
      water: null,
    };
  }

  static index(lx, y, lz) {
    return lx * Z_STRIDE + lz * COLUMN_STRIDE + y;
  }

  inBounds(lx, y, lz) {
    return (
      lx >= 0 &&
      lx < CHUNK_SIZE &&
      lz >= 0 &&
      lz < CHUNK_SIZE &&
      y >= 0 &&
      y < WORLD_HEIGHT
    );
  }

  getBlock(lx, y, lz) {
    if (!this.inBounds(lx, y, lz)) return BLOCK.AIR;
    return this.blocks[Chunk.index(lx, y, lz)];
  }

  setBlock(lx, y, lz, id, meta = 0) {
    if (!this.inBounds(lx, y, lz)) return false;
    const idx = Chunk.index(lx, y, lz);
    if (this.blocks[idx] === id && this.meta[idx] === meta) return false;
    this.blocks[idx] = id;
    this.meta[idx] = meta;
    this.dirty = true;
    this.lightDirty = true;
    return true;
  }

  getMeta(lx, y, lz) {
    if (!this.inBounds(lx, y, lz)) return 0;
    return this.meta[Chunk.index(lx, y, lz)];
  }

  setMeta(lx, y, lz, val) {
    if (!this.inBounds(lx, y, lz)) return;
    const idx = Chunk.index(lx, y, lz);
    if (this.meta[idx] !== val) {
      this.meta[idx] = val;
      this.dirty = true;
    }
  }

  getSkyLight(lx, y, lz) {
    if (y >= WORLD_HEIGHT) return 15;
    if (!this.inBounds(lx, y, lz)) return 0;
    return (this.light[Chunk.index(lx, y, lz)] >> 4) & 0x0f;
  }

  setSkyLight(lx, y, lz, val) {
    if (!this.inBounds(lx, y, lz)) return;
    const idx = Chunk.index(lx, y, lz);
    this.light[idx] = (this.light[idx] & 0x0f) | ((val & 0x0f) << 4);
  }

  getBlockLight(lx, y, lz) {
    if (!this.inBounds(lx, y, lz)) return 0;
    return this.light[Chunk.index(lx, y, lz)] & 0x0f;
  }

  setBlockLight(lx, y, lz, val) {
    if (!this.inBounds(lx, y, lz)) return;
    const idx = Chunk.index(lx, y, lz);
    this.light[idx] = (this.light[idx] & 0xf0) | (val & 0x0f);
  }

  getBiome(lx, lz) {
    if (lx < 0 || lx >= CHUNK_SIZE || lz < 0 || lz >= CHUNK_SIZE) return 0;
    return this.biomes[lx * CHUNK_SIZE + lz];
  }

  setBiome(lx, lz, biome) {
    if (lx < 0 || lx >= CHUNK_SIZE || lz < 0 || lz >= CHUNK_SIZE) return;
    this.biomes[lx * CHUNK_SIZE + lz] = biome;
  }
}
