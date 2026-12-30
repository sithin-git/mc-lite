export function hashSeed(seed) {
  if (typeof seed === "number" && Number.isFinite(seed)) return seed | 0;
  const str = String(seed || "minecraft");
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h | 0;
}

export function mulberry32(seed) {
  let a = seed | 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash2D(x, z, seed = 0) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263) + Math.imul(seed | 0, 1442695041);
  h = (h ^ (h >>> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function hash3D(x, y, z, seed = 0) {
  let h =
    Math.imul(x | 0, 374761393) +
    Math.imul(y | 0, 668265263) +
    Math.imul(z | 0, 1442695041) +
    Math.imul(seed | 0, 1597334677);
  h = (h ^ (h >>> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const GRAD3 = [
  [1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0],
  [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1],
  [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1],
];

/**
 * Classic seeded Perlin-style gradient noise supporting fast 2D & 3D queries.
 */
export class NoiseGenerator {
  constructor(seed = 12345) {
    this.seed = hashSeed(seed);
    this.perm = new Uint8Array(512);
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;
    const rand = mulberry32(this.seed);
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = p[i];
      p[i] = p[j];
      p[j] = tmp;
    }
    for (let i = 0; i < 512; i++) this.perm[i] = p[i & 255];
  }

  static fade(t) {
    return t * t * t * (t * (t * 6 - 15) + 10);
  }

  static lerp(a, b, t) {
    return a + t * (b - a);
  }

  noise2D(x, y) {
    const X = Math.floor(x) & 255;
    const Y = Math.floor(y) & 255;
    const xf = x - Math.floor(x);
    const yf = y - Math.floor(y);
    const u = NoiseGenerator.fade(xf);
    const v = NoiseGenerator.fade(yf);

    const p = this.perm;
    const aa = p[p[X] + Y] % 12;
    const ab = p[p[X] + Y + 1] % 12;
    const ba = p[p[X + 1] + Y] % 12;
    const bb = p[p[X + 1] + Y + 1] % 12;

    const g00 = GRAD3[aa][0] * xf + GRAD3[aa][1] * yf;
    const g10 = GRAD3[ba][0] * (xf - 1) + GRAD3[ba][1] * yf;
    const g01 = GRAD3[ab][0] * xf + GRAD3[ab][1] * (yf - 1);
    const g11 = GRAD3[bb][0] * (xf - 1) + GRAD3[bb][1] * (yf - 1);

    const x1 = NoiseGenerator.lerp(g00, g10, u);
    const x2 = NoiseGenerator.lerp(g01, g11, u);
    return NoiseGenerator.lerp(x1, x2, v);
  }

  noise3D(x, y, z) {
    const X = Math.floor(x) & 255;
    const Y = Math.floor(y) & 255;
    const Z = Math.floor(z) & 255;
    const xf = x - Math.floor(x);
    const yf = y - Math.floor(y);
    const zf = z - Math.floor(z);
    const u = NoiseGenerator.fade(xf);
    const v = NoiseGenerator.fade(yf);
    const w = NoiseGenerator.fade(zf);

    const p = this.perm;
    const A = p[X] + Y;
    const AA = p[A] + Z;
    const AB = p[A + 1] + Z;
    const B = p[X + 1] + Y;
    const BA = p[B] + Z;
    const BB = p[B + 1] + Z;

    const dot = (gi, dx, dy, dz) => {
      const g = GRAD3[gi % 12];
      return g[0] * dx + g[1] * dy + g[2] * dz;
    };

    const g000 = dot(p[AA], xf, yf, zf);
    const g100 = dot(p[BA], xf - 1, yf, zf);
    const g010 = dot(p[AB], xf, yf - 1, zf);
    const g110 = dot(p[BB], xf - 1, yf - 1, zf);
    const g001 = dot(p[AA + 1], xf, yf, zf - 1);
    const g101 = dot(p[BA + 1], xf - 1, yf, zf - 1);
    const g011 = dot(p[AB + 1], xf, yf - 1, zf - 1);
    const g111 = dot(p[BB + 1], xf - 1, yf - 1, zf - 1);

    const x00 = NoiseGenerator.lerp(g000, g100, u);
    const x10 = NoiseGenerator.lerp(g010, g110, u);
    const x01 = NoiseGenerator.lerp(g001, g101, u);
    const x11 = NoiseGenerator.lerp(g011, g111, u);

    const y0 = NoiseGenerator.lerp(x00, x10, v);
    const y1 = NoiseGenerator.lerp(x01, x11, v);
    return NoiseGenerator.lerp(y0, y1, w);
  }

  fbm2D(x, y, octaves = 4, persistence = 0.5, lacunarity = 2.0) {
    let total = 0;
    let amp = 1;
    let freq = 1;
    let maxVal = 0;
    for (let i = 0; i < octaves; i++) {
      total += this.noise2D(x * freq, y * freq) * amp;
      maxVal += amp;
      amp *= persistence;
      freq *= lacunarity;
    }
    return total / maxVal;
  }

  fbm3D(x, y, z, octaves = 3, persistence = 0.5, lacunarity = 2.0) {
    let total = 0;
    let amp = 1;
    let freq = 1;
    let maxVal = 0;
    for (let i = 0; i < octaves; i++) {
      total += this.noise3D(x * freq, y * freq, z * freq) * amp;
      maxVal += amp;
      amp *= persistence;
      freq *= lacunarity;
    }
    return total / maxVal;
  }
}
