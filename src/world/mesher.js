import * as THREE from "three";
import { CHUNK_SIZE, WORLD_HEIGHT, BLOCK, BIOME } from "../constants.js";
import { getDef, isOpaque, RENDER_TYPE } from "./blocks.js";

const BIOME_TINTS = {
  [BIOME.PLAINS]: [1.0, 1.04, 0.92],
  [BIOME.FOREST]: [0.88, 1.02, 0.84],
  [BIOME.BIRCH_FOREST]: [0.95, 1.06, 0.88],
  [BIOME.DESERT]: [1.14, 0.98, 0.62],
  [BIOME.TAIGA]: [0.76, 0.96, 0.86],
  [BIOME.SNOWY_MOUNTAINS]: [0.82, 0.96, 0.92],
  [BIOME.OCEAN]: [0.92, 1.0, 0.94],
  [BIOME.SWAMP]: [0.74, 0.8, 0.56],
};

const FACE_DEFS = [
  {
    // 0: +Y Top
    dir: [0, 1, 0],
    shade: 1.0,
    corners: [
      [0, 1, 0],
      [0, 1, 1],
      [1, 1, 1],
      [1, 1, 0],
    ],
    uAxis: [1, 0, 0],
    vAxis: [0, 0, 1],
    faceName: "top",
  },
  {
    // 1: -Y Bottom
    dir: [0, -1, 0],
    shade: 0.52,
    corners: [
      [0, 0, 1],
      [0, 0, 0],
      [1, 0, 0],
      [1, 0, 1],
    ],
    uAxis: [1, 0, 0],
    vAxis: [0, 0, -1],
    faceName: "bottom",
  },
  {
    // 2: +X East
    dir: [1, 0, 0],
    shade: 0.72,
    corners: [
      [1, 0, 1],
      [1, 0, 0],
      [1, 1, 0],
      [1, 1, 1],
    ],
    uAxis: [0, 0, -1],
    vAxis: [0, 1, 0],
    faceName: "east",
  },
  {
    // 3: -X West
    dir: [-1, 0, 0],
    shade: 0.72,
    corners: [
      [0, 0, 0],
      [0, 0, 1],
      [0, 1, 1],
      [0, 1, 0],
    ],
    uAxis: [0, 0, 1],
    vAxis: [0, 1, 0],
    faceName: "west",
  },
  {
    // 4: +Z South
    dir: [0, 0, 1],
    shade: 0.85,
    corners: [
      [0, 0, 1],
      [1, 0, 1],
      [1, 1, 1],
      [0, 1, 1],
    ],
    uAxis: [1, 0, 0],
    vAxis: [0, 1, 0],
    faceName: "south",
  },
  {
    // 5: -Z North
    dir: [0, 0, -1],
    shade: 0.85,
    corners: [
      [1, 0, 0],
      [0, 0, 0],
      [0, 1, 0],
      [1, 1, 0],
    ],
    uAxis: [-1, 0, 0],
    vAxis: [0, 1, 0],
    faceName: "north",
  },
];

// Facing direction order: 0=South(+Z), 1=West(-X), 2=North(-Z), 3=East(+X)
const FACING_NAMES = ["south", "west", "north", "east"];
const AO_CURVE = [0.46, 0.67, 0.84, 1.0];

class MeshBuffer {
  constructor() {
    this.positions = [];
    this.uvs = [];
    this.lights = []; // [skyLight(0..1), blockLight(0..1), aoShade(0..1)]
    this.tints = [];  // [r, g, b]
    this.flags = [];  // 0=normal, 1=water, 2=portal, 3=flora, 4=leaves
    this.indices = [];
  }

  pushQuad(p0, p1, p2, p3, u0, v0, u1, v1, l0, l1, l2, l3, flipDiag = false, tint = [1, 1, 1], flag = 0) {
    const base = this.positions.length / 3;
    this.positions.push(
      p0[0], p0[1], p0[2],
      p1[0], p1[1], p1[2],
      p2[0], p2[1], p2[2],
      p3[0], p3[1], p3[2]
    );
    this.uvs.push(u0, v0, u1, v0, u1, v1, u0, v1);
    this.lights.push(
      l0[0], l0[1], l0[2],
      l1[0], l1[1], l1[2],
      l2[0], l2[1], l2[2],
      l3[0], l3[1], l3[2]
    );
    this.tints.push(
      tint[0], tint[1], tint[2],
      tint[0], tint[1], tint[2],
      tint[0], tint[1], tint[2],
      tint[0], tint[1], tint[2]
    );
    this.flags.push(flag, flag, flag, flag);
    if (flipDiag) {
      this.indices.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
    } else {
      this.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }

  pushBox(x0, y0, z0, x1, y1, z1, uvsByFace, light, tint = [1, 1, 1], flag = 0) {
    for (let f = 0; f < 6; f++) {
      const face = FACE_DEFS[f];
      const uv = typeof uvsByFace === "function" ? uvsByFace(face.faceName, f) : uvsByFace;
      const c = face.corners;
      const p0 = [c[0][0] ? x1 : x0, c[0][1] ? y1 : y0, c[0][2] ? z1 : z0];
      const p1 = [c[1][0] ? x1 : x0, c[1][1] ? y1 : y0, c[1][2] ? z1 : z0];
      const p2 = [c[2][0] ? x1 : x0, c[2][1] ? y1 : y0, c[2][2] ? z1 : z0];
      const p3 = [c[3][0] ? x1 : x0, c[3][1] ? y1 : y0, c[3][2] ? z1 : z0];
      const lt = [light[0], light[1], light[2] * face.shade];
      this.pushQuad(p0, p1, p2, p3, uv.u0, uv.v0, uv.u1, uv.v1, lt, lt, lt, lt, false, tint, flag);
    }
  }

  toGeometry() {
    if (this.indices.length === 0) return null;
    const geom = new THREE.BufferGeometry();
    geom.setAttribute("position", new THREE.Float32BufferAttribute(this.positions, 3));
    geom.setAttribute("uv", new THREE.Float32BufferAttribute(this.uvs, 2));
    geom.setAttribute("aLight", new THREE.Float32BufferAttribute(this.lights, 3));
    geom.setAttribute("aTint", new THREE.Float32BufferAttribute(this.tints, 3));
    geom.setAttribute("aFlag", new THREE.Float32BufferAttribute(this.flags, 1));
    geom.setIndex(this.indices);
    geom.computeBoundingSphere();
    return geom;
  }
}

export function createVoxelMaterials(atlasTexture) {
  const sharedUniforms = {
    uMap: { value: atlasTexture },
    uSkyIntensity: { value: 1.0 },
    uSkyTint: { value: new THREE.Color(0xffffff) },
    uTorchTint: { value: new THREE.Color(0xffaa52) },
    uFogColor: { value: new THREE.Color(0x88b8ff) },
    uFogNear: { value: 42 },
    uFogFar: { value: 100 },
    uTime: { value: 0 },
    uSmoothLighting: { value: 1.0 },
    uPlayerPos: { value: new THREE.Vector3() },
    uCameraPos: { value: new THREE.Vector3() },
    uSunDir: { value: new THREE.Vector3(0.4, 0.8, -0.3) },
    uHandLight: { value: 0.0 },
  };

  const makeShader = ({ alphaTest = 0, transparent = false, doubleSide = false, isWater = false }) =>
    new THREE.ShaderMaterial({
      uniforms: sharedUniforms,
      transparent,
      depthWrite: !transparent,
      side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
      vertexShader: /* glsl */ `
        attribute vec3 aLight;
        attribute vec3 aTint;
        attribute float aFlag;
        varying vec2 vUv;
        varying vec3 vLight;
        varying vec3 vTint;
        varying float vFlag;
        varying float vDist;
        varying vec3 vWorldPos;
        uniform float uTime;
        void main() {
          vUv = uv;
          vLight = aLight;
          vTint = aTint;
          vFlag = aFlag;
          vec3 pos = position;

          if (aFlag > 2.5 && aFlag < 3.5) {
            float topWeight = step(0.25, fract(pos.y));
            float swayX = sin(uTime * 2.1 + pos.x * 0.9 + pos.z * 0.7) * 0.045;
            float swayZ = cos(uTime * 1.7 + pos.z * 0.85 - pos.x * 0.5) * 0.035;
            pos.x += swayX * topWeight;
            pos.z += swayZ * topWeight;
          } else if (aFlag > 3.5) {
            pos.x += sin(uTime * 1.6 + pos.x * 0.65 + pos.y * 0.4 + pos.z * 0.5) * 0.018;
            pos.y += cos(uTime * 1.4 + pos.z * 0.7 + pos.x * 0.4) * 0.012;
          }

          ${
            isWater
              ? `
            if (aFlag > 0.5 && aFlag < 1.5) {
              float wave = sin(pos.x * 1.35 + uTime * 2.3) * cos(pos.z * 1.35 + uTime * 1.9) * 0.045;
              if (fract(pos.y) > 0.68 && fract(pos.y) < 0.96) {
                pos.y += wave;
              }
            }
          `
              : ""
          }
          vWorldPos = pos;
          vec4 mv = modelViewMatrix * vec4(pos, 1.0);
          vDist = length(mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        uniform float uSkyIntensity;
        uniform vec3 uSkyTint;
        uniform vec3 uTorchTint;
        uniform vec3 uFogColor;
        uniform float uFogNear;
        uniform float uFogFar;
        uniform float uTime;
        uniform float uSmoothLighting;
        uniform vec3 uPlayerPos;
        uniform vec3 uCameraPos;
        uniform vec3 uSunDir;
        uniform float uHandLight;
        varying vec2 vUv;
        varying vec3 vLight;
        varying vec3 vTint;
        varying float vFlag;
        varying float vDist;
        varying vec3 vWorldPos;

        vec3 linearToSrgb(vec3 c) {
          c = max(c, vec3(0.0001));
          return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
        }

        void main() {
          vec4 tex = texture2D(uMap, vUv);
          ${alphaTest > 0 ? `if (tex.a < ${alphaTest.toFixed(2)}) discard;` : ""}

          float sky = pow(max(vLight.x, 0.0001), 1.2) * uSkyIntensity;
          float handBoost = 0.0;
          if (uHandLight > 0.01) {
            float pd = length(vWorldPos - uPlayerPos);
            handBoost = clamp(1.0 - pd / 10.0, 0.0, 1.0) * uHandLight;
          }
          float block = max(pow(max(vLight.y, 0.0001), 1.45), handBoost * 0.9);
          float ao = mix(1.0, vLight.z, uSmoothLighting);

          vec3 lightCol = clamp(uSkyTint * sky + uTorchTint * block * 0.95, vec3(0.025, 0.032, 0.052), vec3(1.22));
          vec3 lit = tex.rgb * vTint * lightCol * ao;
          float outAlpha = tex.a;

          if (vFlag > 0.5 && vFlag < 1.5) {
            vec3 viewDir = normalize(uCameraPos - vWorldPos + vec3(0.0, 0.0001, 0.0));
            float n1 = sin(vWorldPos.x * 3.1 + uTime * 2.4) * cos(vWorldPos.z * 2.9 - uTime * 1.9);
            float n2 = cos((vWorldPos.x + vWorldPos.z) * 4.7 - uTime * 3.1);
            vec3 rippleN = normalize(vec3((n1 + n2) * 0.09, 1.0, (n1 - n2) * 0.09));
            float fresnel = pow(clamp(1.0 - abs(dot(viewDir, rippleN)), 0.0001, 1.0), 3.0);
            vec3 reflDir = reflect(-viewDir, rippleN);
            float sunSpec = pow(max(dot(reflDir, normalize(uSunDir + vec3(0.0, 0.0001, 0.0))), 0.0001), 56.0) * uSkyIntensity;
            vec3 skyRefl = mix(uFogColor * 0.65, uSkyTint * 0.85, 0.5);
            lit = mix(lit * vec3(0.75, 0.95, 1.15), skyRefl, fresnel * 0.52) + vec3(1.0, 0.95, 0.82) * sunSpec * 0.65;
            outAlpha = clamp(0.68 + fresnel * 0.25, 0.68, 0.93);
          } else if (vFlag > 1.5 && vFlag < 2.5) {
            float swirl = sin(vWorldPos.y * 5.0 - uTime * 3.8) * cos((vWorldPos.x + vWorldPos.z) * 5.0 + uTime * 2.7);
            lit = mix(vec3(0.28, 0.04, 0.55), vec3(0.78, 0.22, 1.0), 0.55 + swirl * 0.35);
            outAlpha = 0.84;
          }

          float fogFactor = smoothstep(uFogNear, uFogFar, vDist);
          vec3 finalLinear = mix(lit, uFogColor, fogFactor);
          gl_FragColor = vec4(linearToSrgb(finalLinear), outAlpha);
        }
      `,
    });

  return {
    uniforms: sharedUniforms,
    opaque: makeShader({ alphaTest: 0, transparent: false, doubleSide: false }),
    cutout: makeShader({ alphaTest: 0.45, transparent: false, doubleSide: true }),
    water: makeShader({ alphaTest: 0, transparent: true, doubleSide: true, isWater: true }),
  };
}

function resolveFaceTile(def, faceName, meta) {
  const t = def.textures || {};
  if (def.id === BLOCK.WHEAT_CROP) {
    return `wheat_stage_${Math.min(7, meta & 7)}`;
  }
  if (t.all) return t.all;
  if (faceName === "top") return t.top || t.side || "stone";
  if (faceName === "bottom") return t.bottom || t.top || t.side || "stone";
  if (t.front) {
    const facing = FACING_NAMES[meta & 3] || "south";
    if (faceName === facing) return t.front;
  }
  return t.side || "stone";
}

function createChunkAccessor(world, chunk) {
  const baseX = chunk.cx * CHUNK_SIZE;
  const baseZ = chunk.cz * CHUNK_SIZE;
  const grid = new Array(9);
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      grid[(dx + 1) * 3 + (dz + 1)] = dx === 0 && dz === 0 ? chunk : world.getChunk(chunk.cx + dx, chunk.cz + dz);
    }
  }
  const Z_STRIDE = CHUNK_SIZE * WORLD_HEIGHT;

  const fastBlock = (wx, wy, wz) => {
    if (wy < 0 || wy >= WORLD_HEIGHT) return BLOCK.AIR;
    let lx = wx - baseX;
    let gx = 1;
    if (lx < 0) { gx = 0; lx += CHUNK_SIZE; }
    else if (lx >= CHUNK_SIZE) { gx = 2; lx -= CHUNK_SIZE; }
    let lz = wz - baseZ;
    let gz = 1;
    if (lz < 0) { gz = 0; lz += CHUNK_SIZE; }
    else if (lz >= CHUNK_SIZE) { gz = 2; lz -= CHUNK_SIZE; }
    if (lx < 0 || lx >= CHUNK_SIZE || lz < 0 || lz >= CHUNK_SIZE) return world.getBlock(wx, wy, wz);
    const c = grid[gx * 3 + gz];
    return c ? c.blocks[lx * Z_STRIDE + lz * WORLD_HEIGHT + wy] : BLOCK.AIR;
  };

  const fastSky = (wx, wy, wz) => {
    if (wy >= WORLD_HEIGHT) return 15;
    if (wy < 0) return 0;
    let lx = wx - baseX;
    let gx = 1;
    if (lx < 0) { gx = 0; lx += CHUNK_SIZE; }
    else if (lx >= CHUNK_SIZE) { gx = 2; lx -= CHUNK_SIZE; }
    let lz = wz - baseZ;
    let gz = 1;
    if (lz < 0) { gz = 0; lz += CHUNK_SIZE; }
    else if (lz >= CHUNK_SIZE) { gz = 2; lz -= CHUNK_SIZE; }
    if (lx < 0 || lx >= CHUNK_SIZE || lz < 0 || lz >= CHUNK_SIZE) return world.getSkyLight(wx, wy, wz);
    const c = grid[gx * 3 + gz];
    return c ? (c.light[lx * Z_STRIDE + lz * WORLD_HEIGHT + wy] >> 4) & 0x0f : 15;
  };

  const fastBlk = (wx, wy, wz) => {
    if (wy < 0 || wy >= WORLD_HEIGHT) return 0;
    let lx = wx - baseX;
    let gx = 1;
    if (lx < 0) { gx = 0; lx += CHUNK_SIZE; }
    else if (lx >= CHUNK_SIZE) { gx = 2; lx -= CHUNK_SIZE; }
    let lz = wz - baseZ;
    let gz = 1;
    if (lz < 0) { gz = 0; lz += CHUNK_SIZE; }
    else if (lz >= CHUNK_SIZE) { gz = 2; lz -= CHUNK_SIZE; }
    if (lx < 0 || lx >= CHUNK_SIZE || lz < 0 || lz >= CHUNK_SIZE) return world.getBlockLight(wx, wy, wz);
    const c = grid[gx * 3 + gz];
    return c ? c.light[lx * Z_STRIDE + lz * WORLD_HEIGHT + wy] & 0x0f : 0;
  };

  return { fastBlock, fastSky, fastBlk };
}

function sampleSmoothLight(acc, wx, wy, wz, face, cornerIdx, smooth) {
  const dir = face.dir;
  const c = face.corners[cornerIdx];
  const nx = wx + dir[0];
  const ny = wy + dir[1];
  const nz = wz + dir[2];

  const cSky = acc.fastSky(nx, ny, nz) / 15;
  const cBlk = acc.fastBlk(nx, ny, nz) / 15;

  if (!smooth) {
    return [cSky, cBlk, face.shade];
  }

  // Determine the two tangent offsets pointing outward from this vertex on the face plane
  const sx = c[0] === 1 ? 1 : -1;
  const sy = c[1] === 1 ? 1 : -1;
  const sz = c[2] === 1 ? 1 : -1;

  let o1, o2, oc;
  if (dir[1] !== 0) {
    o1 = [sx, 0, 0];
    o2 = [0, 0, sz];
    oc = [sx, 0, sz];
  } else if (dir[0] !== 0) {
    o1 = [0, sy, 0];
    o2 = [0, 0, sz];
    oc = [0, sy, sz];
  } else {
    o1 = [sx, 0, 0];
    o2 = [0, sy, 0];
    oc = [sx, sy, 0];
  }

  const b1 = isOpaque(acc.fastBlock(nx + o1[0], ny + o1[1], nz + o1[2])) ? 1 : 0;
  const b2 = isOpaque(acc.fastBlock(nx + o2[0], ny + o2[1], nz + o2[2])) ? 1 : 0;
  const bc = isOpaque(acc.fastBlock(nx + oc[0], ny + oc[1], nz + oc[2])) ? 1 : 0;
  const aoLevel = b1 && b2 ? 0 : 3 - (b1 + b2 + bc);
  const ao = AO_CURVE[aoLevel] * face.shade;

  let skySum = cSky;
  let blkSum = cBlk;
  let count = 1;
  if (!b1) {
    skySum += acc.fastSky(nx + o1[0], ny + o1[1], nz + o1[2]) / 15;
    blkSum += acc.fastBlk(nx + o1[0], ny + o1[1], nz + o1[2]) / 15;
    count++;
  }
  if (!b2) {
    skySum += acc.fastSky(nx + o2[0], ny + o2[1], nz + o2[2]) / 15;
    blkSum += acc.fastBlk(nx + o2[0], ny + o2[1], nz + o2[2]) / 15;
    count++;
  }
  if (!bc && (!b1 || !b2)) {
    skySum += acc.fastSky(nx + oc[0], ny + oc[1], nz + oc[2]) / 15;
    blkSum += acc.fastBlk(nx + oc[0], ny + oc[1], nz + oc[2]) / 15;
    count++;
  }

  return [skySum / count, blkSum / count, ao];
}

export function buildChunkMeshes(world, chunk, atlas, materials, smoothLighting = true) {
  const opaqueBuf = new MeshBuffer();
  const cutoutBuf = new MeshBuffer();
  const waterBuf = new MeshBuffer();
  const acc = createChunkAccessor(world, chunk);
  const cBlocks = chunk.blocks;
  const cMeta = chunk.meta;
  const Z_STRIDE = CHUNK_SIZE * WORLD_HEIGHT;

  const baseX = chunk.cx * CHUNK_SIZE;
  const baseZ = chunk.cz * CHUNK_SIZE;

  for (let lx = 0; lx < CHUNK_SIZE; lx++) {
    const wx = baseX + lx;
    for (let lz = 0; lz < CHUNK_SIZE; lz++) {
      const wz = baseZ + lz;
      const colBase = lx * Z_STRIDE + lz * WORLD_HEIGHT;
      const biomeTint = BIOME_TINTS[chunk.biomes[lx * CHUNK_SIZE + lz]] || [1, 1, 1];
      for (let y = 0; y < WORLD_HEIGHT; y++) {
        const id = cBlocks[colBase + y];
        if (id === BLOCK.AIR) continue;
        const def = getDef(id);
        const meta = cMeta[colBase + y];

        if (def.renderType === RENDER_TYPE.CUBE) {
          const target = def.transparent ? cutoutBuf : opaqueBuf;
          for (let f = 0; f < 6; f++) {
            const face = FACE_DEFS[f];
            const nId = acc.fastBlock(wx + face.dir[0], y + face.dir[1], wz + face.dir[2]);
            const nDef = getDef(nId);
            if (nDef.opaque) continue;
            if (id === BLOCK.GLASS && nId === BLOCK.GLASS) continue;
            if (id === BLOCK.ICE && nId === BLOCK.ICE) continue;

            const tile = resolveFaceTile(def, face.faceName, meta);
            const uv = atlas.getTileUV(tile);
            const c = face.corners;
            const p0 = [wx + c[0][0], y + c[0][1], wz + c[0][2]];
            const p1 = [wx + c[1][0], y + c[1][1], wz + c[1][2]];
            const p2 = [wx + c[2][0], y + c[2][1], wz + c[2][2]];
            const p3 = [wx + c[3][0], y + c[3][1], wz + c[3][2]];

            const l0 = sampleSmoothLight(acc, wx, y, wz, face, 0, smoothLighting);
            const l1 = sampleSmoothLight(acc, wx, y, wz, face, 1, smoothLighting);
            const l2 = sampleSmoothLight(acc, wx, y, wz, face, 2, smoothLighting);
            const l3 = sampleSmoothLight(acc, wx, y, wz, face, 3, smoothLighting);
            const flip = l0[2] + l2[2] < l1[2] + l3[2];
            const applyTint =
              (id === BLOCK.GRASS && f === 0) ||
              id === BLOCK.OAK_LEAVES ||
              id === BLOCK.BIRCH_LEAVES;
            const flag = id === BLOCK.OAK_LEAVES || id === BLOCK.BIRCH_LEAVES ? 4 : 0;
            target.pushQuad(p0, p1, p2, p3, uv.u0, uv.v0, uv.u1, uv.v1, l0, l1, l2, l3, flip, applyTint ? biomeTint : [1, 1, 1], flag);
          }
        } else if (def.renderType === RENDER_TYPE.LIQUID) {
          const aboveId = y + 1 < WORLD_HEIGHT ? cBlocks[colBase + y + 1] : BLOCK.AIR;
          const topH = aboveId === id ? 1.0 : Math.max(0.18, 0.88 - (meta & 7) * 0.11);
          const uv = atlas.getTileUV(def.textures.all);
          const target = id === BLOCK.WATER ? waterBuf : opaqueBuf;
          const flag = id === BLOCK.WATER ? 1 : 0;
          const sky = acc.fastSky(wx, y, wz) / 15;
          const blk = acc.fastBlk(wx, y, wz) / 15;

          for (let f = 0; f < 6; f++) {
            const face = FACE_DEFS[f];
            const nId = acc.fastBlock(wx + face.dir[0], y + face.dir[1], wz + face.dir[2]);
            if (nId === id || getDef(nId).opaque) continue;
            const c = face.corners;
            const p0 = [wx + c[0][0], y + (c[0][1] ? topH : 0), wz + c[0][2]];
            const p1 = [wx + c[1][0], y + (c[1][1] ? topH : 0), wz + c[1][2]];
            const p2 = [wx + c[2][0], y + (c[2][1] ? topH : 0), wz + c[2][2]];
            const p3 = [wx + c[3][0], y + (c[3][1] ? topH : 0), wz + c[3][2]];
            const lt = [sky, blk, face.shade];
            target.pushQuad(p0, p1, p2, p3, uv.u0, uv.v0, uv.u1, uv.v1, lt, lt, lt, lt, false, [1, 1, 1], flag);
          }
        } else if (def.renderType === RENDER_TYPE.CROSS) {
          const uv = atlas.getTileUV(def.textures.all);
          const sky = world.getSkyLight(wx, y, wz) / 15;
          const blk = world.getBlockLight(wx, y, wz) / 15;
          const lt = [sky, blk, 0.92];
          const t = id === BLOCK.TALL_GRASS ? biomeTint : [1, 1, 1];
          const a = 0.15, b = 0.85;
          cutoutBuf.pushQuad(
            [wx + a, y, wz + a], [wx + b, y, wz + b], [wx + b, y + 1, wz + b], [wx + a, y + 1, wz + a],
            uv.u0, uv.v0, uv.u1, uv.v1, lt, lt, lt, lt, false, t, 3
          );
          cutoutBuf.pushQuad(
            [wx + a, y, wz + b], [wx + b, y, wz + a], [wx + b, y + 1, wz + a], [wx + a, y + 1, wz + b],
            uv.u0, uv.v0, uv.u1, uv.v1, lt, lt, lt, lt, false, t, 3
          );
        } else if (def.renderType === RENDER_TYPE.CROP) {
          const tile = resolveFaceTile(def, "side", meta);
          const uv = atlas.getTileUV(tile);
          const sky = world.getSkyLight(wx, y, wz) / 15;
          const blk = world.getBlockLight(wx, y, wz) / 15;
          const lt = [sky, blk, 0.92];
          for (const d of [0.25, 0.75]) {
            cutoutBuf.pushQuad(
              [wx, y, wz + d], [wx + 1, y, wz + d], [wx + 1, y + 1, wz + d], [wx, y + 1, wz + d],
              uv.u0, uv.v0, uv.u1, uv.v1, lt, lt, lt, lt, false, [1, 1, 1], 3
            );
            cutoutBuf.pushQuad(
              [wx + d, y, wz], [wx + d, y, wz + 1], [wx + d, y + 1, wz + 1], [wx + d, y + 1, wz],
              uv.u0, uv.v0, uv.u1, uv.v1, lt, lt, lt, lt, false, [1, 1, 1], 3
            );
          }
        } else if (def.renderType === RENDER_TYPE.TORCH) {
          // 3D voxel stick + glowing flame tip
          const sky = world.getSkyLight(wx, y, wz) / 15;
          const blk = Math.max(0.98, world.getBlockLight(wx, y, wz) / 15);
          const stickUv = atlas.getTileUV("oak_log_side");
          const flameUv = atlas.getTileUV("glowstone");
          opaqueBuf.pushBox(wx + 0.4375, y, wz + 0.4375, wx + 0.5625, y + 0.56, wz + 0.5625, stickUv, [sky, blk, 0.95]);
          opaqueBuf.pushBox(wx + 0.42, y + 0.56, wz + 0.42, wx + 0.58, y + 0.72, wz + 0.58, flameUv, [1.0, 1.0, 1.0], [1.1, 0.95, 0.6]);
        } else if (def.renderType === RENDER_TYPE.BED) {
          const sky = world.getSkyLight(wx, y, wz) / 15;
          const blk = world.getBlockLight(wx, y, wz) / 15;
          const topTile = id === BLOCK.BED_HEAD ? "bed_head_top" : "bed_foot_top";
          const topUv = atlas.getTileUV(topTile);
          const sideUv = atlas.getTileUV("bed_side");
          const woodUv = atlas.getTileUV("oak_planks");
          opaqueBuf.pushBox(
            wx, y + 0.18, wz, wx + 1, y + 0.56, wz + 1,
            (faceName) => (faceName === "top" ? topUv : faceName === "bottom" ? woodUv : sideUv),
            [sky, blk, 1.0]
          );
          for (const [lx0, lz0] of [[0, 0], [0.81, 0], [0, 0.81], [0.81, 0.81]]) {
            opaqueBuf.pushBox(wx + lx0, y, wz + lz0, wx + lx0 + 0.19, y + 0.18, wz + lz0 + 0.19, woodUv, [sky, blk, 0.9]);
          }
        } else if (def.renderType === RENDER_TYPE.STAIRS) {
          const sky = world.getSkyLight(wx, y, wz) / 15;
          const blk = world.getBlockLight(wx, y, wz) / 15;
          const uv = atlas.getTileUV(def.textures.all);
          opaqueBuf.pushBox(wx, y, wz, wx + 1, y + 0.5, wz + 1, uv, [sky, blk, 1.0]);
          const dir = meta & 3;
          let sx0 = 0, sx1 = 1, sz0 = 0, sz1 = 1;
          if (dir === 0) sz1 = 0.5;
          else if (dir === 1) sx0 = 0.5;
          else if (dir === 2) sz0 = 0.5;
          else sx1 = 0.5;
          opaqueBuf.pushBox(wx + sx0, y + 0.5, wz + sz0, wx + sx1, y + 1.0, wz + sz1, uv, [sky, blk, 1.0]);
        } else if (def.renderType === RENDER_TYPE.FENCE) {
          const sky = world.getSkyLight(wx, y, wz) / 15;
          const blk = world.getBlockLight(wx, y, wz) / 15;
          const uv = atlas.getTileUV(def.textures.all);
          opaqueBuf.pushBox(wx + 0.375, y, wz + 0.375, wx + 0.625, y + 1, wz + 0.625, uv, [sky, blk, 1.0]);
          const connects = (nx, nz) => {
            const nid = world.getBlock(nx, y, nz);
            return nid === BLOCK.OAK_FENCE || isOpaque(nid);
          };
          if (connects(wx + 1, wz)) {
            opaqueBuf.pushBox(wx + 0.625, y + 0.75, wz + 0.4375, wx + 1, y + 0.9375, wz + 0.5625, uv, [sky, blk, 0.95]);
            opaqueBuf.pushBox(wx + 0.625, y + 0.375, wz + 0.4375, wx + 1, y + 0.5625, wz + 0.5625, uv, [sky, blk, 0.95]);
          }
          if (connects(wx - 1, wz)) {
            opaqueBuf.pushBox(wx, y + 0.75, wz + 0.4375, wx + 0.375, y + 0.9375, wz + 0.5625, uv, [sky, blk, 0.95]);
            opaqueBuf.pushBox(wx, y + 0.375, wz + 0.4375, wx + 0.375, y + 0.5625, wz + 0.5625, uv, [sky, blk, 0.95]);
          }
          if (connects(wx, wz + 1)) {
            opaqueBuf.pushBox(wx + 0.4375, y + 0.75, wz + 0.625, wx + 0.5625, y + 0.9375, wz + 1, uv, [sky, blk, 0.95]);
            opaqueBuf.pushBox(wx + 0.4375, y + 0.375, wz + 0.625, wx + 0.5625, y + 0.5625, wz + 1, uv, [sky, blk, 0.95]);
          }
          if (connects(wx, wz - 1)) {
            opaqueBuf.pushBox(wx + 0.4375, y + 0.75, wz, wx + 0.5625, y + 0.9375, wz + 0.375, uv, [sky, blk, 0.95]);
            opaqueBuf.pushBox(wx + 0.4375, y + 0.375, wz, wx + 0.5625, y + 0.5625, wz + 0.375, uv, [sky, blk, 0.95]);
          }
        } else if (def.renderType === RENDER_TYPE.PORTAL) {
          const uv = atlas.getTileUV("nether_portal");
          const lt = [1.0, 1.0, 1.0];
          if ((meta & 1) === 0) {
            waterBuf.pushBox(wx, y, wz + 0.375, wx + 1, y + 1, wz + 0.625, uv, lt, [1, 1, 1], 2);
          } else {
            waterBuf.pushBox(wx + 0.375, y, wz, wx + 0.625, y + 1, wz + 1, uv, lt, [1, 1, 1], 2);
          }
        } else if (def.renderType === RENDER_TYPE.SLAB) {
          const tile = resolveFaceTile(def, "all", meta);
          const uv = atlas.getTileUV(tile);
          const vMid = (uv.v0 + uv.v1) * 0.5;
          for (let f = 0; f < 6; f++) {
            const face = FACE_DEFS[f];
            if (f !== 0) {
              const nId = world.getBlock(wx + face.dir[0], y + face.dir[1], wz + face.dir[2]);
              if (isOpaque(nId)) continue;
            }
            const c = face.corners;
            const p0 = [wx + c[0][0], y + c[0][1] * 0.5, wz + c[0][2]];
            const p1 = [wx + c[1][0], y + c[1][1] * 0.5, wz + c[1][2]];
            const p2 = [wx + c[2][0], y + c[2][1] * 0.5, wz + c[2][2]];
            const p3 = [wx + c[3][0], y + c[3][1] * 0.5, wz + c[3][2]];
            const lt = [world.getSkyLight(wx, y, wz) / 15, world.getBlockLight(wx, y, wz) / 15, face.shade];
            const sideV1 = f < 2 ? uv.v1 : vMid;
            opaqueBuf.pushQuad(p0, p1, p2, p3, uv.u0, uv.v0, uv.u1, sideV1, lt, lt, lt, lt);
          }
        } else if (def.renderType === RENDER_TYPE.CACTUS) {
          const inset = 0.0625;
          for (let f = 0; f < 6; f++) {
            const face = FACE_DEFS[f];
            const tile = resolveFaceTile(def, face.faceName, meta);
            const uv = atlas.getTileUV(tile);
            const c = face.corners;
            const mapCoord = (v, axis) => {
              if (axis === 1) return y + v[1];
              const base = axis === 0 ? wx : wz;
              return base + (v[axis] === 0 ? inset : 1 - inset);
            };
            const p0 = [mapCoord(c[0], 0), mapCoord(c[0], 1), mapCoord(c[0], 2)];
            const p1 = [mapCoord(c[1], 0), mapCoord(c[1], 1), mapCoord(c[1], 2)];
            const p2 = [mapCoord(c[2], 0), mapCoord(c[2], 1), mapCoord(c[2], 2)];
            const p3 = [mapCoord(c[3], 0), mapCoord(c[3], 1), mapCoord(c[3], 2)];
            const lt = [world.getSkyLight(wx, y, wz) / 15, world.getBlockLight(wx, y, wz) / 15, face.shade];
            cutoutBuf.pushQuad(p0, p1, p2, p3, uv.u0, uv.v0, uv.u1, uv.v1, lt, lt, lt, lt);
          }
        } else if (def.renderType === RENDER_TYPE.LADDER) {
          const uv = atlas.getTileUV("ladder");
          const lt = [world.getSkyLight(wx, y, wz) / 15, world.getBlockLight(wx, y, wz) / 15, 0.9];
          const dir = meta & 3; // 0: on north wall (-Z) facing +Z, 1: east wall (+X) facing -X, 2: south wall (+Z), 3: west wall (-X)
          const eps = 0.04;
          if (dir === 0) {
            cutoutBuf.pushQuad([wx, y, wz + eps], [wx + 1, y, wz + eps], [wx + 1, y + 1, wz + eps], [wx, y + 1, wz + eps], uv.u0, uv.v0, uv.u1, uv.v1, lt, lt, lt, lt);
          } else if (dir === 1) {
            cutoutBuf.pushQuad([wx + 1 - eps, y, wz], [wx + 1 - eps, y, wz + 1], [wx + 1 - eps, y + 1, wz + 1], [wx + 1 - eps, y + 1, wz], uv.u0, uv.v0, uv.u1, uv.v1, lt, lt, lt, lt);
          } else if (dir === 2) {
            cutoutBuf.pushQuad([wx + 1, y, wz + 1 - eps], [wx, y, wz + 1 - eps], [wx, y + 1, wz + 1 - eps], [wx + 1, y + 1, wz + 1 - eps], uv.u0, uv.v0, uv.u1, uv.v1, lt, lt, lt, lt);
          } else {
            cutoutBuf.pushQuad([wx + eps, y, wz + 1], [wx + eps, y, wz], [wx + eps, y + 1, wz], [wx + eps, y + 1, wz + 1], uv.u0, uv.v0, uv.u1, uv.v1, lt, lt, lt, lt);
          }
        } else if (def.renderType === RENDER_TYPE.DOOR) {
          const tile = id === BLOCK.DOOR_TOP ? "door_top" : "door_bottom";
          const uv = atlas.getTileUV(tile);
          const lt = [world.getSkyLight(wx, y, wz) / 15, world.getBlockLight(wx, y, wz) / 15, 0.9];
          const open = (meta & 4) !== 0;
          const dir = (meta & 3) ^ (open ? 1 : 0);
          const thick = 0.18;
          let minX = 0, maxX = 1, minZ = 0, maxZ = 1;
          if (dir === 0) maxZ = thick;
          else if (dir === 1) minX = 1 - thick;
          else if (dir === 2) minZ = 1 - thick;
          else maxX = thick;

          for (let f = 0; f < 6; f++) {
            const face = FACE_DEFS[f];
            const c = face.corners;
            const p0 = [wx + (c[0][0] ? maxX : minX), y + c[0][1], wz + (c[0][2] ? maxZ : minZ)];
            const p1 = [wx + (c[1][0] ? maxX : minX), y + c[1][1], wz + (c[1][2] ? maxZ : minZ)];
            const p2 = [wx + (c[2][0] ? maxX : minX), y + c[2][1], wz + (c[2][2] ? maxZ : minZ)];
            const p3 = [wx + (c[3][0] ? maxX : minX), y + c[3][1], wz + (c[3][2] ? maxZ : minZ)];
            cutoutBuf.pushQuad(p0, p1, p2, p3, uv.u0, uv.v0, uv.u1, uv.v1, lt, lt, lt, lt);
          }
        }
      }
    }
  }

  // Replace existing meshes cleanly
  const disposeOld = (mesh) => {
    if (mesh) {
      if (mesh.parent) mesh.parent.remove(mesh);
      mesh.geometry.dispose();
    }
  };
  disposeOld(chunk.meshes.opaque);
  disposeOld(chunk.meshes.cutout);
  disposeOld(chunk.meshes.water);

  const oGeom = opaqueBuf.toGeometry();
  const cGeom = cutoutBuf.toGeometry();
  const wGeom = waterBuf.toGeometry();

  chunk.meshes.opaque = oGeom ? new THREE.Mesh(oGeom, materials.opaque) : null;
  chunk.meshes.cutout = cGeom ? new THREE.Mesh(cGeom, materials.cutout) : null;
  chunk.meshes.water = wGeom ? new THREE.Mesh(wGeom, materials.water) : null;

  chunk.dirty = false;
  return chunk.meshes;
}
