import * as THREE from "three";
import { BLOCK, ITEM } from "../constants.js";
import { REGISTRY, RENDER_TYPE } from "../world/blocks.js";

const ATLAS_SIZE = 512;
const CELL_SIZE = 24;
const TILE_SIZE = 16;
const PAD = 4;
const COLS = Math.floor(ATLAS_SIZE / CELL_SIZE); // 21

function makeSeededRand(seed = 1337) {
  let s = seed | 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function shade(rgb, r, amount = 0.25) {
  const f = 1 - amount * 0.5 + r * amount;
  return [
    Math.max(0, Math.min(255, Math.round(rgb[0] * f))),
    Math.max(0, Math.min(255, Math.round(rgb[1] * f))),
    Math.max(0, Math.min(255, Math.round(rgb[2] * f))),
    rgb[3] ?? 255,
  ];
}

function hexToRgb(hex) {
  return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255, 255];
}

function drawTileCanvas(fn, seed = 101) {
  const c = document.createElement("canvas");
  c.width = TILE_SIZE;
  c.height = TILE_SIZE;
  const ctx = c.getContext("2d");
  const img = ctx.createImageData(TILE_SIZE, TILE_SIZE);
  const rand = makeSeededRand(seed);
  for (let y = 0; y < TILE_SIZE; y++) {
    for (let x = 0; x < TILE_SIZE; x++) {
      const col = fn(x, y, rand);
      const idx = (y * TILE_SIZE + x) * 4;
      img.data[idx] = col[0];
      img.data[idx + 1] = col[1];
      img.data[idx + 2] = col[2];
      img.data[idx + 3] = col[3] ?? 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function drawPatternTile(rows, palette) {
  const c = document.createElement("canvas");
  c.width = TILE_SIZE;
  c.height = TILE_SIZE;
  const ctx = c.getContext("2d");
  for (let y = 0; y < TILE_SIZE; y++) {
    const row = rows[y] || "";
    for (let x = 0; x < TILE_SIZE; x++) {
      const ch = row[x] || ".";
      const color = palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return c;
}

const oreTile = (oreRgb, seed) =>
  drawTileCanvas((x, y, r) => {
    const rand = r();
    const n = ((x * 7 + y * 13) % 19 === 0 || (x * 3 + y * 11) % 17 === 0) && x > 1 && x < 14 && y > 1 && y < 14;
    const n2 = (x + 1) % 5 === 0 && y % 4 === 2 && x > 2 && x < 13 && y > 2 && y < 13;
    if (n || n2 || (rand < 0.09 && x > 2 && x < 13 && y > 2 && y < 13)) {
      return shade(oreRgb, rand, 0.3);
    }
    return shade([126, 126, 126], rand, 0.25);
  }, seed);

const logSideTile = (barkA, barkB, seed) =>
  drawTileCanvas((x, y, r) => {
    const rand = r();
    const stripe = (x % 4 === 0 || (x + y * 3) % 11 === 0);
    return shade(stripe ? barkB : barkA, rand, 0.22);
  }, seed);

const logTopTile = (bark, woodA, woodB, seed) =>
  drawTileCanvas((x, y, r) => {
    const rand = r();
    const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
    if (d > 6.3) return shade(bark, rand, 0.18);
    return shade(Math.floor(d) % 2 === 0 ? woodA : woodB, rand, 0.14);
  }, seed);

const planksTile = (base, dark, seed) =>
  drawTileCanvas((x, y, r) => {
    const rand = r();
    if (y % 4 === 3) return shade(dark, rand, 0.1);
    const joint = y < 4 || (y >= 8 && y < 12) ? x === 5 : x === 12;
    if (joint) return shade(dark, rand, 0.12);
    return shade(base, rand, 0.18);
  }, seed);

const leavesTile = (c1, c2, seed) =>
  drawTileCanvas((x, y, r) => {
    const rand = r();
    if ((x + y * 5) % 6 === 0 && rand < 0.55) return [0, 0, 0, 0];
    if (rand < 0.15) return [0, 0, 0, 0];
    return shade(rand < 0.5 ? c1 : c2, rand, 0.28);
  }, seed);

const woolTile = (rgb, seed) =>
  drawTileCanvas((x, y, r) => {
    const rand = r();
    const weave = (x + y) % 2 === 0 ? 0.96 : 1.04;
    const c = shade(rgb, rand, 0.16);
    return [Math.min(255, c[0] * weave), Math.min(255, c[1] * weave), Math.min(255, c[2] * weave), 255];
  }, seed);

const metalBlockTile = (rgb, hi, lo, seed) =>
  drawTileCanvas((x, y, r) => {
    const rand = r();
    if (x === 0 || y === 0) return shade(hi, rand, 0.1);
    if (x === 15 || y === 15) return shade(lo, rand, 0.1);
    if (x === 1 || y === 1) return shade(hi, rand, 0.08);
    if (x === 14 || y === 14) return shade(lo, rand, 0.08);
    return shade(rgb, rand, 0.12);
  }, seed);

function generateAllTileCanvases() {
  const tiles = {};

  tiles.dirt = drawTileCanvas((x, y, r) => {
    const rand = r();
    return shade(rand < 0.12 ? [102, 72, 48] : [134, 96, 67], rand, 0.28);
  }, 1);

  // Grass top is grayscale-tinted by biome, or bright green by default; we bake lush green and modulate lightly
  tiles.grass_top = drawTileCanvas((x, y, r) => {
    const rand = r();
    return shade([114, 178, 72], rand, 0.26);
  }, 2);

  tiles.grass_side = drawTileCanvas((x, y, r) => {
    const rand = r();
    const edge = 3 + ((x * 5 + (x % 3)) % 3);
    if (y < edge) return shade([114, 178, 72], rand, 0.26);
    if (y === edge && rand < 0.5) return shade([92, 145, 56], rand, 0.2);
    return shade(rand < 0.12 ? [102, 72, 48] : [134, 96, 67], rand, 0.28);
  }, 3);

  tiles.stone = drawTileCanvas((x, y, r) => {
    const rand = r();
    const band = (x + y * 2) % 7 === 0 ? [114, 114, 114] : [126, 126, 126];
    return shade(band, rand, 0.22);
  }, 4);

  tiles.cobblestone = drawTileCanvas((x, y, r) => {
    const rand = r();
    const seam =
      y % 5 === 0 ||
      (x + Math.floor(y / 5) * 3) % 6 === 0;
    return shade(seam ? [82, 82, 82] : [130, 130, 130], rand, 0.28);
  }, 5);

  tiles.mossy_cobble = drawTileCanvas((x, y, r) => {
    const rand = r();
    const seam = y % 5 === 0 || (x + Math.floor(y / 5) * 3) % 6 === 0;
    if (!seam && ((x * 3 + y * 5) % 9 < 3)) return shade([74, 122, 58], rand, 0.26);
    return shade(seam ? [72, 84, 70] : [122, 126, 120], rand, 0.26);
  }, 6);

  tiles.bedrock = drawTileCanvas((x, y, r) => {
    const rand = r();
    return shade(rand < 0.35 ? [38, 38, 38] : [78, 78, 78], rand, 0.35);
  }, 7);

  tiles.sand = drawTileCanvas((x, y, r) => shade([219, 207, 163], r(), 0.16), 8);
  tiles.sandstone_top = drawTileCanvas((x, y, r) => shade([220, 208, 160], r(), 0.14), 9);
  tiles.sandstone_bottom = drawTileCanvas((x, y, r) => shade([196, 180, 132], r(), 0.18), 10);
  tiles.sandstone_side = drawTileCanvas((x, y, r) => {
    const rand = r();
    if (y === 3 || y === 12) return shade([186, 170, 122], rand, 0.14);
    if (y < 3) return shade([222, 210, 164], rand, 0.14);
    return shade([208, 194, 146], rand, 0.16);
  }, 11);

  tiles.gravel = drawTileCanvas((x, y, r) => {
    const rand = r();
    const c = rand < 0.25 ? [102, 98, 96] : rand < 0.75 ? [132, 128, 125] : [156, 152, 148];
    return shade(c, rand, 0.2);
  }, 12);

  tiles.clay = drawTileCanvas((x, y, r) => shade([156, 164, 178], r(), 0.14), 13);

  tiles.oak_log_side = logSideTile([104, 80, 48], [76, 56, 32], 14);
  tiles.oak_log_top = logTopTile([104, 80, 48], [176, 140, 86], [148, 114, 68], 15);
  tiles.oak_planks = planksTile([162, 130, 78], [114, 88, 50], 16);
  tiles.oak_leaves = leavesTile([66, 138, 42], [48, 112, 32], 17);

  tiles.birch_log_side = drawTileCanvas((x, y, r) => {
    const rand = r();
    const mark = (y % 5 === 2 && x > 2 && x < 7) || (y % 7 === 4 && x > 9 && x < 14);
    return shade(mark ? [54, 54, 54] : [228, 224, 218], rand, 0.12);
  }, 18);
  tiles.birch_log_top = logTopTile([216, 212, 206], [198, 176, 126], [176, 154, 108], 19);
  tiles.birch_planks = planksTile([196, 180, 124], [156, 140, 92], 20);
  tiles.birch_leaves = leavesTile([92, 156, 62], [74, 134, 48], 21);

  tiles.spruce_log_side = logSideTile([60, 40, 22], [42, 28, 14], 22);
  tiles.spruce_log_top = logTopTile([60, 40, 22], [134, 98, 60], [110, 78, 46], 23);
  tiles.spruce_planks = planksTile([114, 82, 48], [82, 58, 32], 24);
  tiles.spruce_leaves = leavesTile([46, 94, 54], [34, 72, 42], 25);

  tiles.coal_ore = oreTile([34, 34, 34], 26);
  tiles.iron_ore = oreTile([210, 174, 148], 27);
  tiles.gold_ore = oreTile([248, 212, 62], 28);
  tiles.diamond_ore = oreTile([94, 238, 228], 29);
  tiles.redstone_ore = oreTile([214, 34, 34], 30);

  tiles.glass = drawTileCanvas((x, y) => {
    if (x === 0 || y === 0 || x === 15 || y === 15) return [210, 236, 250, 230];
    if ((x === y && x >= 3 && x <= 6) || (x === y + 1 && x >= 10 && x <= 12)) {
      return [240, 252, 255, 180];
    }
    return [190, 228, 248, 36];
  }, 31);

  tiles.water = drawTileCanvas((x, y, r) => {
    const rand = r();
    const wave = Math.sin((x + y) * 0.6) > 0.35;
    return wave ? [64, 134, 240, 190] : [48, 112, 224, 180];
  }, 32);

  tiles.lava = drawTileCanvas((x, y, r) => {
    const rand = r();
    if ((x + y * 3) % 7 === 0 || rand < 0.16) return shade([252, 198, 56], rand, 0.15);
    if (rand < 0.45) return shade([242, 118, 24], rand, 0.2);
    return shade([206, 58, 14], rand, 0.2);
  }, 33);

  tiles.obsidian = drawTileCanvas((x, y, r) => {
    const rand = r();
    return shade(rand < 0.2 ? [56, 38, 84] : [22, 15, 34], rand, 0.3);
  }, 34);

  tiles.crafting_top = drawTileCanvas((x, y, r) => {
    const rand = r();
    if (x === 0 || y === 0 || x === 15 || y === 15) return shade([114, 80, 44], rand, 0.15);
    if (x === 5 || x === 10 || y === 5 || y === 10) return shade([76, 52, 28], rand, 0.1);
    return shade([156, 116, 68], rand, 0.16);
  }, 35);

  tiles.crafting_front = drawTileCanvas((x, y, r) => {
    const rand = r();
    if (y === 0 || y === 15 || x === 0 || x === 15) return shade([112, 82, 46], rand, 0.15);
    // Saw & hammer silhouettes
    if ((x >= 3 && x <= 6 && y >= 4 && y <= 11) || (x >= 10 && x <= 12 && y >= 5 && y <= 11)) {
      return shade([92, 98, 108], rand, 0.15);
    }
    return shade([156, 120, 72], rand, 0.18);
  }, 36);

  tiles.crafting_side = drawTileCanvas((x, y, r) => {
    const rand = r();
    if (y === 0 || y === 15 || x === 0 || x === 15) return shade([112, 82, 46], rand, 0.15);
    if (x >= 5 && x <= 10 && y >= 4 && y <= 11) return shade([84, 60, 34], rand, 0.14);
    return shade([156, 120, 72], rand, 0.18);
  }, 37);

  tiles.furnace_top = drawTileCanvas((x, y, r) => {
    const rand = r();
    if (x === 0 || y === 0 || x === 15 || y === 15) return shade([86, 86, 86], rand, 0.14);
    return shade([120, 120, 120], rand, 0.2);
  }, 38);

  tiles.furnace_side = tiles.cobblestone;

  tiles.furnace_front = drawTileCanvas((x, y, r) => {
    const rand = r();
    if (x >= 4 && x <= 11 && y >= 9 && y <= 14) return [24, 24, 24, 255];
    if (x >= 3 && x <= 12 && y >= 3 && y <= 6) return [36, 36, 36, 255];
    return shade([118, 118, 118], rand, 0.22);
  }, 39);

  tiles.furnace_front_lit = drawTileCanvas((x, y, r) => {
    const rand = r();
    if (x >= 4 && x <= 11 && y >= 9 && y <= 14) {
      return y >= 12 ? shade([255, 190, 60], rand, 0.2) : shade([245, 95, 25], rand, 0.25);
    }
    if (x >= 3 && x <= 12 && y >= 3 && y <= 6) return [42, 32, 28, 255];
    return shade([118, 118, 118], rand, 0.22);
  }, 40);

  tiles.chest_top = drawTileCanvas((x, y, r) => {
    const rand = r();
    if (x === 0 || y === 0 || x === 15 || y === 15) return shade([96, 66, 28], rand, 0.1);
    return shade([168, 122, 56], rand, 0.16);
  }, 41);

  tiles.chest_side = drawTileCanvas((x, y, r) => {
    const rand = r();
    if (x === 0 || y === 0 || x === 15 || y === 15 || y === 5) return shade([88, 60, 24], rand, 0.12);
    return shade([162, 116, 52], rand, 0.16);
  }, 42);

  tiles.chest_front = drawTileCanvas((x, y, r) => {
    const rand = r();
    if (x >= 7 && x <= 8 && y >= 4 && y <= 7) return [218, 218, 224, 255];
    if (x === 0 || y === 0 || x === 15 || y === 15 || y === 5) return shade([88, 60, 24], rand, 0.12);
    return shade([162, 116, 52], rand, 0.16);
  }, 43);

  tiles.torch = drawPatternTile(
    [
      "................",
      ".......YY.......",
      "......YWWY......",
      "......YOOY......",
      ".......OO.......",
      ".......BB.......",
      ".......BB.......",
      ".......BB.......",
      ".......bb.......",
      ".......BB.......",
      ".......bb.......",
      ".......BB.......",
      ".......bb.......",
      ".......BB.......",
      ".......bb.......",
      ".......bb.......",
    ],
    {
      Y: "#ffe855",
      W: "#fff8c8",
      O: "#ff8822",
      B: "#8c6236",
      b: "#6b4722",
    }
  );

  tiles.glowstone = drawTileCanvas((x, y, r) => {
    const rand = r();
    if ((x + y * 3) % 5 === 0) return shade([180, 128, 52], rand, 0.18);
    return shade(rand < 0.4 ? [255, 232, 138] : [242, 198, 86], rand, 0.18);
  }, 44);

  tiles.tnt_top = drawTileCanvas((x, y, r) => {
    const rand = r();
    if (x >= 5 && x <= 10 && y >= 5 && y <= 10) return [50, 50, 50, 255];
    return shade([196, 54, 40], rand, 0.18);
  }, 45);
  tiles.tnt_bottom = drawTileCanvas((x, y, r) => shade([182, 48, 36], r(), 0.2), 46);
  tiles.tnt_side = drawTileCanvas((x, y, r) => {
    const rand = r();
    if (y >= 5 && y <= 10) {
      // White label band with "TNT"
      const inT1 = (y === 6 && x >= 2 && x <= 4) || (x === 3 && y >= 6 && y <= 9);
      const inN =
        (x === 6 && y >= 6 && y <= 9) ||
        (x === 9 && y >= 6 && y <= 9) ||
        (x === 7 && y === 7) ||
        (x === 8 && y === 8);
      const inT2 = (y === 6 && x >= 11 && x <= 13) || (x === 12 && y >= 6 && y <= 9);
      if (inT1 || inN || inT2) return [24, 24, 24, 255];
      return [240, 240, 240, 255];
    }
    return shade(x % 2 === 0 ? [208, 52, 38] : [182, 44, 32], rand, 0.15);
  }, 47);

  tiles.bricks = drawTileCanvas((x, y, r) => {
    const rand = r();
    const mortar = y % 4 === 0 || ((x + (Math.floor(y / 4) % 2) * 4) % 8 === 0);
    if (mortar) return shade([196, 192, 184], rand, 0.1);
    return shade([156, 76, 62], rand, 0.22);
  }, 48);

  tiles.bookshelf = drawTileCanvas((x, y, r) => {
    const rand = r();
    if (y < 2 || y > 13 || y === 7 || y === 8) return shade([158, 126, 74], rand, 0.15);
    const colors = [
      [176, 46, 42],
      [48, 124, 58],
      [46, 86, 168],
      [196, 152, 54],
      [136, 72, 148],
    ];
    const bookIdx = Math.floor(x / 3) + Math.floor(y / 8) * 3;
    if (x % 3 === 0) return [64, 46, 28, 255];
    return shade(colors[bookIdx % colors.length], rand, 0.14);
  }, 49);

  tiles.snow = drawTileCanvas((x, y, r) => shade([242, 248, 252], r(), 0.08), 50);
  tiles.ice = drawTileCanvas((x, y, r) => {
    const rand = r();
    if (x + y === 12 || x + y === 20) return [220, 244, 255, 220];
    return [140, 198, 250, 180];
  }, 51);

  tiles.cactus_top = drawTileCanvas((x, y, r) => {
    const rand = r();
    if (x < 2 || x > 13 || y < 2 || y > 13) return shade([58, 114, 36], rand, 0.15);
    return shade([94, 154, 58], rand, 0.18);
  }, 52);
  tiles.cactus_bottom = drawTileCanvas((x, y, r) => shade([82, 134, 48], r(), 0.2), 53);
  tiles.cactus_side = drawTileCanvas((x, y, r) => {
    const rand = r();
    if ((x === 2 || x === 13) && y % 3 === 1) return [222, 232, 180, 255];
    if (x % 3 === 0) return shade([52, 104, 32], rand, 0.15);
    return shade([78, 138, 48], rand, 0.2);
  }, 54);

  tiles.sugar_cane = drawTileCanvas((x, y, r) => {
    const rand = r();
    if (x === 3 || x === 4 || x === 11 || x === 12 || (x >= 7 && x <= 8)) {
      if (y % 4 === 0) return shade([108, 166, 64], rand, 0.12);
      return shade([136, 196, 82], rand, 0.16);
    }
    return [0, 0, 0, 0];
  }, 55);

  tiles.tall_grass = drawPatternTile(
    [
      "................",
      "................",
      "..g.......g.....",
      "..g..g....g..g..",
      "..gg.g.g..g..g..",
      "..gg.ggg..gg.g..",
      ".ggg.ggg.ggg.gg.",
      ".gggggggggggggg.",
      ".gggggggggggggg.",
      "..gggggggggggg..",
      "..gggggggggggg..",
      "...gggggggggg...",
      "...gggggggggg...",
      "..gggggggggggg..",
      "..gggggggggggg..",
      "..dddddddddddd..",
    ],
    { g: "#63a63b", d: "#4b822b" }
  );

  tiles.poppy = drawPatternTile(
    [
      "................",
      "................",
      "......RRRR......",
      ".....RRRRRR.....",
      ".....RRKKRR.....",
      ".....RRRRRR.....",
      "......RRRR......",
      ".......GG.......",
      ".......GG.......",
      "......GGG.......",
      ".......GG.G.....",
      ".......GGG......",
      ".......GG.......",
      ".......GG.......",
      ".......GG.......",
      ".......GG.......",
    ],
    { R: "#d92b24", K: "#2a1210", G: "#4b8e2e" }
  );

  tiles.dandelion = drawPatternTile(
    [
      "................",
      "................",
      "................",
      ".....YYYYYY.....",
      "....YYYYYYYY....",
      "....YYOYYOYY....",
      ".....YYYYYY.....",
      ".......GG.......",
      ".......GG.......",
      "......GGG.......",
      ".......GG.......",
      ".......GGG......",
      ".......GG.......",
      ".......GG.......",
      ".......GG.......",
      ".......GG.......",
    ],
    { Y: "#f6d835", O: "#e2a218", G: "#4b8e2e" }
  );

  tiles.oak_sapling = drawPatternTile(
    [
      "................",
      ".....GGGG.......",
      "....GGGGGGG.....",
      "...GGGGGGGGG....",
      "...GGGGGGGGGG...",
      "....GGGGGGGG....",
      ".....GGGBGG.....",
      ".......BB.......",
      ".......BB.GG....",
      "......BBBGG.....",
      ".......BB.......",
      ".......BB.......",
      ".......BB.......",
      ".......BB.......",
      "......BBBB......",
      "................",
    ],
    { G: "#4b962e", B: "#6e4c2a" }
  );

  tiles.dead_bush = drawPatternTile(
    [
      "................",
      "................",
      "..b..........b..",
      "...b...b....b...",
      "....b..b...b....",
      ".....b.b..b.....",
      "..b...bbb.......",
      "...b..bb...b....",
      "....b.bb..b.....",
      ".....bbbb.......",
      "......bb........",
      "......bb........",
      "......bb........",
      "......bb........",
      ".....bbbb.......",
      "................",
    ],
    { b: "#8a6636" }
  );

  tiles.farmland_wet = drawTileCanvas((x, y, r) => {
    const rand = r();
    if (y % 4 === 0) return shade([58, 36, 20], rand, 0.14);
    return shade([86, 56, 32], rand, 0.18);
  }, 56);

  for (let s = 0; s < 8; s++) {
    tiles[`wheat_stage_${s}`] = drawTileCanvas((x, y, r) => {
      const rand = r();
      const height = 2 + s * 2;
      if (15 - y >= height) return [0, 0, 0, 0];
      if (x % 3 === 1) {
        const ripe = s >= 6 && y < 7;
        return shade(ripe ? [226, 198, 72] : s >= 4 ? [156, 182, 58] : [86, 152, 48], rand, 0.2);
      }
      return [0, 0, 0, 0];
    }, 60 + s);
  }

  tiles.ladder = drawPatternTile(
    [
      "..BB........BB..",
      "..BB........BB..",
      "..BBBBBBBBBBBB..",
      "..BB........BB..",
      "..BB........BB..",
      "..BBBBBBBBBBBB..",
      "..BB........BB..",
      "..BB........BB..",
      "..BBBBBBBBBBBB..",
      "..BB........BB..",
      "..BB........BB..",
      "..BBBBBBBBBBBB..",
      "..BB........BB..",
      "..BB........BB..",
      "..BBBBBBBBBBBB..",
      "..BB........BB..",
    ],
    { B: "#9c703c" }
  );

  tiles.door_top = drawTileCanvas((x, y, r) => {
    const rand = r();
    if (x < 2 || x > 13 || y < 2 || y === 8 || y === 15) return shade([136, 98, 54], rand, 0.14);
    if (x >= 4 && x <= 11 && y >= 3 && y <= 7) {
      if (x === 7 || x === 8 || y === 5) return shade([136, 98, 54], rand, 0.1);
      return [0, 0, 0, 0];
    }
    return shade([164, 122, 72], rand, 0.16);
  }, 70);

  tiles.door_bottom = drawTileCanvas((x, y, r) => {
    const rand = r();
    if (x === 12 && y <= 2) return [70, 70, 76, 255]; // handle
    if (x < 2 || x > 13 || y === 0 || y === 15) return shade([136, 98, 54], rand, 0.14);
    if (x >= 4 && x <= 11 && y >= 3 && y <= 12) return shade([132, 94, 52], rand, 0.12);
    return shade([164, 122, 72], rand, 0.16);
  }, 71);

  tiles.wool_white = woolTile([236, 236, 236], 72);
  tiles.wool_red = woolTile([186, 48, 42], 73);
  tiles.wool_blue = woolTile([48, 86, 178], 74);
  tiles.wool_yellow = woolTile([232, 198, 46], 75);
  tiles.wool_green = woolTile([64, 138, 48], 76);

  tiles.iron_block = metalBlockTile([216, 216, 216], [244, 244, 244], [154, 154, 154], 77);
  tiles.gold_block = metalBlockTile([246, 208, 64], [255, 242, 130], [186, 136, 24], 78);
  tiles.diamond_block = metalBlockTile([94, 236, 224], [176, 252, 248], [44, 168, 160], 79);
  tiles.coal_block = metalBlockTile([36, 36, 36], [56, 56, 56], [18, 18, 18], 80);

  tiles.pumpkin_top = drawTileCanvas((x, y, r) => {
    const rand = r();
    if (x >= 7 && x <= 8 && y >= 7 && y <= 8) return [98, 128, 42, 255];
    return shade(x % 3 === 0 ? [184, 100, 18] : [216, 128, 34], rand, 0.16);
  }, 81);
  tiles.pumpkin_side = drawTileCanvas((x, y, r) => {
    const rand = r();
    return shade(x % 4 === 0 ? [182, 96, 16] : [218, 128, 34], rand, 0.16);
  }, 82);
  const drawPumpkinFace = (lit) =>
    drawTileCanvas((x, y, r) => {
      const rand = r();
      const eyeL = x >= 3 && x <= 5 && y >= 4 && y <= 6;
      const eyeR = x >= 10 && x <= 12 && y >= 4 && y <= 6;
      const nose = x >= 7 && x <= 8 && y >= 7 && y <= 8;
      const mouth = y >= 10 && y <= 12 && x >= 3 && x <= 12 && !(y === 10 && (x === 5 || x === 10)) && !(y === 12 && (x === 7 || x === 8));
      if (eyeL || eyeR || nose || mouth) {
        return lit ? [255, 230, 90, 255] : [42, 24, 8, 255];
      }
      return shade(x % 4 === 0 ? [182, 96, 16] : [218, 128, 34], rand, 0.16);
    }, 83);
  tiles.pumpkin_face = drawPumpkinFace(false);
  tiles.pumpkin_lit = drawPumpkinFace(true);

  tiles.bed_foot_top = drawTileCanvas((x, y, r) => {
    const rand = r();
    if (x === 0 || x === 15 || y === 15) return shade([170, 40, 34], rand, 0.14);
    return shade([196, 52, 42], rand, 0.14);
  }, 84);
  tiles.bed_head_top = drawTileCanvas((x, y, r) => {
    const rand = r();
    if (y <= 6) {
      if (x === 0 || x === 15 || y === 0) return shade([210, 210, 210], rand, 0.1);
      return shade([242, 242, 242], rand, 0.08);
    }
    if (y === 7) return shade([200, 200, 200], rand, 0.1);
    return shade([196, 52, 42], rand, 0.14);
  }, 85);
  tiles.bed_side = drawTileCanvas((x, y, r) => {
    const rand = r();
    if (y >= 11) return shade([136, 98, 54], rand, 0.14);
    if (y >= 7 && y <= 10) return shade([188, 48, 38], rand, 0.14);
    return [0, 0, 0, 0];
  }, 86);

  tiles.netherrack = drawTileCanvas((x, y, r) => {
    const rand = r();
    if ((x + y * 3) % 7 === 0) return shade([84, 34, 34], rand, 0.25);
    return shade([118, 48, 46], rand, 0.3);
  }, 87);

  tiles.soul_sand = drawTileCanvas((x, y, r) => {
    const rand = r();
    const soul = ((x === 4 || x === 11) && y % 6 === 2) || (x >= 6 && x <= 9 && y % 6 === 4);
    return shade(soul ? [54, 40, 32] : [86, 66, 52], rand, 0.2);
  }, 88);

  tiles.nether_quartz_ore = drawTileCanvas((x, y, r) => {
    const rand = r();
    const vein = ((x * 5 + y * 9) % 13 < 3) && x > 1 && x < 14 && y > 1 && y < 14;
    if (vein) return shade([238, 232, 220], rand, 0.14);
    return shade([116, 46, 44], rand, 0.28);
  }, 89);

  tiles.quartz_block = drawTileCanvas((x, y, r) => {
    const rand = r();
    if (x === 0 || y === 0 || x === 15 || y === 15) return shade([216, 208, 196], rand, 0.08);
    return shade([238, 233, 224], rand, 0.08);
  }, 90);

  tiles.nether_bricks = drawTileCanvas((x, y, r) => {
    const rand = r();
    const mortar = y % 4 === 0 || ((x + (Math.floor(y / 4) % 2) * 4) % 8 === 0);
    return shade(mortar ? [32, 16, 18] : [58, 28, 32], rand, 0.2);
  }, 91);

  tiles.nether_portal = drawTileCanvas((x, y, r) => {
    const rand = r();
    const swirl = Math.sin(x * 0.7 + y * 0.5) > 0.1;
    return swirl ? [168, 56, 245, 205] : [118, 28, 205, 190];
  }, 92);

  return tiles;
}

/**
 * Builds the padded Texture Atlas + UV map.
 */
export function buildTextureAtlas() {
  const tiles = generateAllTileCanvases();
  const canvas = document.createElement("canvas");
  canvas.width = ATLAS_SIZE;
  canvas.height = ATLAS_SIZE;
  const ctx = canvas.getContext("2d");

  const uvMap = {};
  let idx = 0;

  for (const [name, tileCanvas] of Object.entries(tiles)) {
    const col = idx % COLS;
    const row = Math.floor(idx / COLS);
    const ox = col * CELL_SIZE + PAD;
    const oy = row * CELL_SIZE + PAD;

    ctx.drawImage(tileCanvas, ox, oy);
    // Extrude 4px border to prevent UV bleeding
    // Top & bottom
    ctx.drawImage(tileCanvas, 0, 0, TILE_SIZE, 1, ox, oy - PAD, TILE_SIZE, PAD);
    ctx.drawImage(tileCanvas, 0, TILE_SIZE - 1, TILE_SIZE, 1, ox, oy + TILE_SIZE, TILE_SIZE, PAD);
    // Left & right
    ctx.drawImage(tileCanvas, 0, 0, 1, TILE_SIZE, ox - PAD, oy, PAD, TILE_SIZE);
    ctx.drawImage(tileCanvas, TILE_SIZE - 1, 0, 1, TILE_SIZE, ox + TILE_SIZE, oy, PAD, TILE_SIZE);
    // Corners
    ctx.drawImage(tileCanvas, 0, 0, 1, 1, ox - PAD, oy - PAD, PAD, PAD);
    ctx.drawImage(tileCanvas, TILE_SIZE - 1, 0, 1, 1, ox + TILE_SIZE, oy - PAD, PAD, PAD);
    ctx.drawImage(tileCanvas, 0, TILE_SIZE - 1, 1, 1, ox - PAD, oy + TILE_SIZE, PAD, PAD);
    ctx.drawImage(tileCanvas, TILE_SIZE - 1, TILE_SIZE - 1, 1, 1, ox + TILE_SIZE, oy + TILE_SIZE, PAD, PAD);

    const u0 = ox / ATLAS_SIZE;
    const u1 = (ox + TILE_SIZE) / ATLAS_SIZE;
    const v1 = 1 - oy / ATLAS_SIZE;
    const v0 = 1 - (oy + TILE_SIZE) / ATLAS_SIZE;
    uvMap[name] = { u0, v0, u1, v1 };
    idx++;
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  // Build 10-stage break crack textures
  const crackTextures = [];
  for (let stage = 0; stage < 10; stage++) {
    const c = drawTileCanvas((x, y, r) => {
      const rand = r();
      const density = (stage + 1) / 10;
      const onCrack =
        (Math.abs(x - y) <= 0.6 && x > 7 - stage && x < 8 + stage) ||
        (Math.abs(x + y - 15) <= 0.6 && x > 7 - stage && x < 8 + stage) ||
        ((x * 3 + y * 5) % Math.max(2, 11 - stage) === 0 && rand < density * 0.85);
      return onCrack ? [10, 10, 10, Math.round(110 + stage * 12)] : [0, 0, 0, 0];
    }, 900 + stage);
    const t = new THREE.CanvasTexture(c);
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    crackTextures.push(t);
  }

  const icons = buildItemIcons(tiles);
  const uiTextures = buildUITextures(tiles, icons);
  const mobTextures = buildMobTextures();

  return {
    texture,
    uvMap,
    tiles,
    crackTextures,
    icons,
    uiTextures,
    mobTextures,
    getTileUV(name) {
      return uvMap[name] || uvMap.stone;
    },
  };
}

// --- ITEM PIXEL ART SPRITES & ISOMETRIC BLOCK ICONS ---
function buildItemIcons(tiles) {
  const icons = {};

  const renderIsoCube = (topTile, leftTile, rightTile, shape = "cube") => {
    const c = document.createElement("canvas");
    c.width = 32;
    c.height = 32;
    const ctx = c.getContext("2d");

    if (shape === "fence") {
      ctx.drawImage(topTile, 4, 4, 5, 16, 6, 4, 5, 24);
      ctx.drawImage(topTile, 4, 4, 5, 16, 21, 4, 5, 24);
      ctx.drawImage(leftTile, 0, 4, 16, 4, 3, 9, 26, 4);
      ctx.drawImage(leftTile, 0, 8, 16, 4, 3, 18, 26, 4);
      return c.toDataURL();
    }

    const topData = topTile.getContext("2d").getImageData(0, 0, 16, 16).data;
    const leftData = leftTile.getContext("2d").getImageData(0, 0, 16, 16).data;
    const rightData = rightTile.getContext("2d").getImageData(0, 0, 16, 16).data;

    const img = ctx.createImageData(32, 32);
    const out = img.data;
    const put = (px, py, r, g, b, a, mul) => {
      if (a < 20) return;
      const sx = Math.round(px);
      const sy = Math.round(py);
      const cr = Math.min(255, Math.round(r * mul));
      const cg = Math.min(255, Math.round(g * mul));
      const cb = Math.min(255, Math.round(b * mul));
      for (let dy = 0; dy < 2; dy++) {
        const yy = sy + dy;
        if (yy < 0 || yy >= 32) continue;
        for (let dx = 0; dx < 2; dx++) {
          const xx = sx + dx;
          if (xx < 0 || xx >= 32) continue;
          const o = (yy * 32 + xx) * 4;
          if (a >= 250) {
            out[o] = cr; out[o + 1] = cg; out[o + 2] = cb; out[o + 3] = 255;
          } else {
            const sa = a / 255;
            const inv = 1 - sa;
            out[o] = Math.round(cr * sa + out[o] * inv);
            out[o + 1] = Math.round(cg * sa + out[o + 1] * inv);
            out[o + 2] = Math.round(cb * sa + out[o + 2] * inv);
            out[o + 3] = Math.min(255, Math.round(a + out[o + 3] * inv));
          }
        }
      }
    };

    const yOffset = shape === "slab" ? 6 : 0;
    const vMax = shape === "slab" ? 8 : 16;

    for (let u = 0; u < 16; u++) {
      for (let v = 0; v < 16; v++) {
        if (shape === "stairs" && u < 8) continue;
        const idx = (v * 16 + u) * 4;
        const tx = 15 + (u - v) * 0.78;
        const ty = 2.5 + yOffset + (u + v) * 0.42;
        put(tx, ty, topData[idx], topData[idx + 1], topData[idx + 2], topData[idx + 3], 1.0);
      }
    }
    if (shape === "stairs") {
      // Lower step top
      for (let u = 0; u < 8; u++) {
        for (let v = 0; v < 16; v++) {
          const idx = (v * 16 + u) * 4;
          const tx = 15 + (u - v) * 0.78;
          const ty = 9.0 + (u + v) * 0.42;
          put(tx, ty, topData[idx], topData[idx + 1], topData[idx + 2], topData[idx + 3], 0.96);
        }
      }
    }
    for (let u = 0; u < 16; u++) {
      for (let v = 0; v < vMax; v++) {
        const idx = (v * 16 + u) * 4;
        if (!(shape === "stairs" && u < 8 && v < 8)) {
          const lx = 3 + u * 0.78;
          const ly = 9 + yOffset + u * 0.42 + v * 0.85;
          put(lx, ly, leftData[idx], leftData[idx + 1], leftData[idx + 2], leftData[idx + 3], 0.82);
        }
        const rx = 15.5 + u * 0.78;
        const ry = 15.5 + yOffset - u * 0.42 + v * 0.85;
        put(rx, ry, rightData[idx], rightData[idx + 1], rightData[idx + 2], rightData[idx + 3], 0.64);
      }
    }
    ctx.putImageData(img, 0, 0);
    return c.toDataURL();
  };

  const scaleTileIcon = (tile) => {
    const c = document.createElement("canvas");
    c.width = 32;
    c.height = 32;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(tile, 0, 0, 32, 32);
    return c.toDataURL();
  };

  // Block icons
  for (const def of Object.values(REGISTRY)) {
    if (!def.isBlock || def.id === BLOCK.AIR) continue;
    const t = def.textures || {};
    const flatTypes = [
      RENDER_TYPE.CROSS,
      RENDER_TYPE.TORCH,
      RENDER_TYPE.LADDER,
      RENDER_TYPE.CROP,
    ];
    if (flatTypes.includes(def.renderType)) {
      const tile = tiles[t.all || "stone"];
      icons[def.id] = scaleTileIcon(tile);
    } else {
      const top = tiles[t.top || t.all || "stone"];
      const left = tiles[t.front || t.side || t.all || "stone"];
      const right = tiles[t.side || t.all || "stone"];
      const shape =
        def.renderType === RENDER_TYPE.SLAB
          ? "slab"
          : def.renderType === RENDER_TYPE.STAIRS
            ? "stairs"
            : def.renderType === RENDER_TYPE.FENCE
              ? "fence"
              : "cube";
      icons[def.id] = renderIsoCube(top, left, right, shape);
    }
  }

  // Tool & item sprites
  const toolMasks = {
    pickaxe: [
      "................",
      "......MMMMM.....",
      ".....MMMMMMM....",
      "....MM....MMM...",
      "..........SMM...",
      ".........S.MM...",
      "........S..MM...",
      ".......S........",
      "......S.........",
      ".....S..........",
      "....S...........",
      "...S............",
      "..S.............",
      ".S..............",
      "................",
      "................",
    ],
    axe: [
      "................",
      ".......MMMM.....",
      "......MMMMMM....",
      "......MMMMMM....",
      "......MMM.SM....",
      ".......M.S......",
      "........S.......",
      ".......S........",
      "......S.........",
      ".....S..........",
      "....S...........",
      "...S............",
      "..S.............",
      ".S..............",
      "................",
      "................",
    ],
    shovel: [
      "................",
      "...........MMM..",
      "..........MMMMM.",
      "..........MMMMM.",
      "..........MMMM..",
      ".........SMMM...",
      "........S.......",
      ".......S........",
      "......S.........",
      ".....S..........",
      "....S...........",
      "...S............",
      "..S.............",
      ".S..............",
      "................",
      "................",
    ],
    sword: [
      "................",
      ".............MM.",
      "............MMM.",
      "...........MMM..",
      "..........MMM...",
      ".........MMM....",
      "........MMM.....",
      "....GG.MMM......",
      ".....GGGG.......",
      "....SSGG........",
      "...SS..G........",
      "..SS............",
      ".KS.............",
      "................",
      "................",
      "................",
    ],
    hoe: [
      "................",
      "......MMMMMM....",
      ".....MMMMMMM....",
      "..........SM....",
      ".........S......",
      "........S.......",
      ".......S........",
      "......S.........",
      ".....S..........",
      "....S...........",
      "...S............",
      "..S.............",
      ".S..............",
      "................",
      "................",
      "................",
    ],
  };

  const palettes = {
    wood: { M: "#a2824e", S: "#6d4e2a", G: "#6d4e2a", K: "#4a3319" },
    stone: { M: "#8a8a8a", S: "#6d4e2a", G: "#5a5a5a", K: "#4a3319" },
    iron: { M: "#dce0e4", S: "#6d4e2a", G: "#9ca2a8", K: "#4a3319" },
    diamond: { M: "#4ce6da", S: "#6d4e2a", G: "#2aa89e", K: "#4a3319" },
  };

  const itemSprites = {
    stick: drawPatternTile(
      [
        "................",
        "............BB..",
        "...........BB...",
        "..........BB....",
        ".........BB.....",
        "........BB......",
        ".......BB.......",
        "......BB........",
        ".....BB.........",
        "....BB..........",
        "...BB...........",
        "..BB............",
        "..b.............",
        "................",
        "................",
        "................",
      ],
      { B: "#8a6436", b: "#624420" }
    ),
    coal: drawPatternTile(
      [
        "................",
        "................",
        "......KKKK......",
        "....KKKKKKKK....",
        "...KKkKKKKKKK...",
        "...KKKKKKKKkK...",
        "...KKKKKKKKKK...",
        "....KKKKKKKK....",
        ".....KKKKKK.....",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
      ],
      { K: "#242424", k: "#464646" }
    ),
    iron_ingot: drawPatternTile(
      [
        "................",
        "................",
        "................",
        "......LLLLLL....",
        "....LLLLLLLLLL..",
        "...LLWWWWWWLLLL.",
        "...LLLLLLLLLLLL.",
        "....DDDDDDDDDD..",
        ".....DDDDDDDD...",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
      ],
      { L: "#d6d6d6", W: "#f4f4f4", D: "#969696" }
    ),
    gold_ingot: drawPatternTile(
      [
        "................",
        "................",
        "................",
        "......LLLLLL....",
        "....LLLLLLLLLL..",
        "...LLWWWWWWLLLL.",
        "...LLLLLLLLLLLL.",
        "....DDDDDDDDDD..",
        ".....DDDDDDDD...",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
      ],
      { L: "#f5cb3e", W: "#fff39c", D: "#c28c14" }
    ),
    diamond: drawPatternTile(
      [
        "................",
        "................",
        "......DDDD......",
        "....DDWWWWDD....",
        "...DDWWWWWWDD...",
        "...DDDDDDDDDD...",
        "....DDDDDDDD....",
        ".....DDDDDD.....",
        "......DDDD......",
        ".......DD.......",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
      ],
      { D: "#34dcd0", W: "#b6fffb" }
    ),
    redstone: drawPatternTile(
      [
        "................",
        "......RR........",
        ".....RRRR.......",
        "....RRRRRR......",
        "....RRLLRR......",
        "...RRRRRRRR.....",
        "....RRRRRR......",
        ".....RRRR.......",
        "......RR........",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
      ],
      { R: "#c41e1e", L: "#ff6666" }
    ),
    flint: drawPatternTile(
      [
        "................",
        ".......KK.......",
        "......KKKK......",
        ".....KKLLK......",
        "....KKKKKKK.....",
        "....KKKKKKK.....",
        ".....KKKKK......",
        "......KKK.......",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
      ],
      { K: "#323236", L: "#5a5a62" }
    ),
    clay_ball: drawPatternTile(
      [
        "................",
        "......CCCC......",
        "....CCCCCCCC....",
        "...CCLLCCCCCC...",
        "...CCCCCCCCCC...",
        "....CCCCCCCC....",
        ".....CCCCCC.....",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
      ],
      { C: "#95a0b0", L: "#b8c4d4" }
    ),
    brick: drawPatternTile(
      [
        "................",
        ".....RRRRR......",
        "...RRRRRRRRRR...",
        "...RRRRRRRRRR...",
        "....dddddddd....",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
      ],
      { R: "#a24c3e", d: "#763228" }
    ),
    paper: drawPatternTile(
      [
        "................",
        "....PPPPPPPP....",
        "...PPPPPPPPPP...",
        "...PPddPPPPPP...",
        "...PPPPPPPPPP...",
        "...PPddddPPPP...",
        "...PPPPPPPPPP...",
        "...PPPPPPPPPP...",
        "....PPPPPPPP....",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
      ],
      { P: "#f0f0ea", d: "#c6c6be" }
    ),
    book: drawPatternTile(
      [
        "................",
        ".....BBBBBB.....",
        "....BBBBBBBB....",
        "....BPPPPPPB....",
        "....BPPPPPPB....",
        "....BPPPPPPB....",
        "....BBBBBBBB....",
        ".....BBBBBB.....",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
      ],
      { B: "#7d4c24", P: "#efe8d4" }
    ),
    gunpowder: drawPatternTile(
      [
        "................",
        "......GG........",
        "....GGGGGG......",
        "...GGGggGGG.....",
        "...GGGGGGGG.....",
        "....GGGGGG......",
        ".....GGGG.......",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
      ],
      { G: "#5a5a5a", g: "#828282" }
    ),
    bone: drawPatternTile(
      [
        "................",
        "..WW........WW..",
        ".WWWW......WWWW.",
        "..WWWWWWWWWWWW..",
        "...WWWWWWWWWW...",
        "..WWWW....WWWW..",
        "..WW........WW..",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
      ],
      { W: "#eae4d0" }
    ),
    arrow: drawPatternTile(
      [
        "................",
        "..........MMM...",
        ".........MMMM...",
        "........SSMMM...",
        ".......SS.......",
        "......SS........",
        ".....SS.........",
        "....SS..........",
        "..FFSS..........",
        ".FFF............",
        ".FF.............",
        "................",
        "................",
        "................",
        "................",
        "................",
      ],
      { M: "#9ca4ae", S: "#8a6436", F: "#f0f0f0" }
    ),
    leather: drawPatternTile(
      [
        "................",
        "....LLLLLL......",
        "...LLLLLLLL.....",
        "...LLllLLLL.....",
        "....LLLLLLL.....",
        "....LLLLLL......",
        ".....LLLL.......",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
      ],
      { L: "#964e26", l: "#b8683a" }
    ),
    wheat_seeds: drawPatternTile(
      [
        "................",
        "................",
        ".....GG.........",
        "....GGGG....GG..",
        ".....GG....GGGG.",
        "............GG..",
        "......GG........",
        ".....GGGG.......",
        "......GG........",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
      ],
      { G: "#84b040" }
    ),
    wheat: drawPatternTile(
      [
        "................",
        ".........YYY....",
        "........YYYY....",
        ".......YYYY.....",
        "......YYYY......",
        ".....YYYY.......",
        "....GGGG........",
        "...GGGG.........",
        "..GGG...........",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
      ],
      { Y: "#e4c248", G: "#9ca444" }
    ),
    bread: drawPatternTile(
      [
        "................",
        "................",
        "....BBBBBBBB....",
        "...BLLLLLLLLB...",
        "..BBBBBBBBBBBB..",
        "..BddddddddddB..",
        "...BBBBBBBBBB...",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
      ],
      { B: "#b87a32", L: "#dba456", d: "#8c561e" }
    ),
    apple: drawPatternTile(
      [
        "................",
        ".......GG.......",
        ".......B........",
        "....RRRRRRRR....",
        "...RRRWWWRRRR...",
        "...RRRWWWRRRR...",
        "...RRRRRRRRRR...",
        "...RRRRRRRRRR...",
        "....RRRRRRRR....",
        ".....RRRRRR.....",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
      ],
      { G: "#4ea832", B: "#6b4822", R: "#da2626", W: "#ff8888" }
    ),
    raw_porkchop: drawPatternTile(
      [
        "................",
        "................",
        "....PPPPPPPP....",
        "...PPWWPPPPPP...",
        "...PPPPPPPPPP...",
        "....PPPPPPPP....",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
      ],
      { P: "#e88a86", W: "#fad2ce" }
    ),
    cooked_porkchop: drawPatternTile(
      [
        "................",
        "................",
        "....BBBBBBBB....",
        "...BBLLBBBBBB...",
        "...BBBBBBBBBB...",
        "....BBBBBBBB....",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
      ],
      { B: "#ba7c50", L: "#dba47c" }
    ),
    raw_beef: drawPatternTile(
      [
        "................",
        "................",
        "....RRRRRRRR....",
        "...RRWWWRRRRR...",
        "...RRRRRRRRRR...",
        "....RRRRRRRR....",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
      ],
      { R: "#c43838", W: "#f2c8c8" }
    ),
    steak: drawPatternTile(
      [
        "................",
        "................",
        "....BBBBBBBB....",
        "...BBLLBBBBBB...",
        "...BBBBBBBBBB...",
        "....BBBBBBBB....",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
      ],
      { B: "#783f26", L: "#a86646" }
    ),
    rotten_flesh: drawPatternTile(
      [
        "................",
        "................",
        "....GGGGGGGG....",
        "...GGBBGGGGGG...",
        "...GGGGGGGGGG...",
        "....GGGGGGGG....",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
      ],
      { G: "#786634", B: "#a44234" }
    ),
    flint_and_steel: drawPatternTile(
      [
        "................",
        "........IIII....",
        ".......IIIIII...",
        "......II...II...",
        "....KKII........",
        "...KKKK.........",
        "...KKKK.........",
        "....KK..........",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
      ],
      { I: "#b8c0c8", K: "#36363c" }
    ),
    bucket: drawPatternTile(
      [
        "................",
        "................",
        "...IIIIIIIIII...",
        "...IDDDDDDDDI...",
        "....IIIIIIII....",
        "....IIIIIIII....",
        ".....IIIIII.....",
        ".....IIIIII.....",
        "......IIII......",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
      ],
      { I: "#c4ccd4", D: "#6c747c" }
    ),
    water_bucket: drawPatternTile(
      [
        "................",
        "................",
        "...IIIIIIIIII...",
        "...IWWWWWWWWI...",
        "....IIIIIIII....",
        "....IIIIIIII....",
        ".....IIIIII.....",
        ".....IIIIII.....",
        "......IIII......",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
      ],
      { I: "#c4ccd4", W: "#3478ee" }
    ),
    lava_bucket: drawPatternTile(
      [
        "................",
        "................",
        "...IIIIIIIIII...",
        "...ILLLLLLLLI...",
        "....IIIIIIII....",
        "....IIIIIIII....",
        ".....IIIIII.....",
        ".....IIIIII.....",
        "......IIII......",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
      ],
      { I: "#c4ccd4", L: "#f06218" }
    ),
    string: drawPatternTile(
      [
        "................",
        ".....WWW........",
        "....WWWWW.......",
        "...WW...WW......",
        "...WW...WW......",
        "....WWWWW.......",
        ".....WWWWWW.....",
        ".........WWW....",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
      ],
      { W: "#eeeeee" }
    ),
    bow: drawPatternTile(
      [
        "................",
        ".......BBB......",
        ".....BBB.S......",
        "....BB...S......",
        "...BB....S......",
        "...B.....S......",
        "...B.....S......",
        "...BB....S......",
        "....BB...S......",
        ".....BBB.S......",
        ".......BBB......",
        "................",
        "................",
        "................",
        "................",
        "................",
      ],
      { B: "#8c5c2e", S: "#dcdcdc" }
    ),
    oak_door_item: drawPatternTile(
      [
        "................",
        ".....BBBBBB.....",
        ".....B....B.....",
        ".....B....B.....",
        ".....BBBBBB.....",
        ".....BBBBBB.....",
        ".....BBBBBB.....",
        ".....BBBKKB.....",
        ".....BBBBBB.....",
        ".....BBBBBB.....",
        ".....BBBBBB.....",
        "................",
        "................",
        "................",
        "................",
        "................",
      ],
      { B: "#9c7244", K: "#404048" }
    ),
    bed_item: drawPatternTile(
      [
        "................",
        "................",
        "................",
        "................",
        "..WWW...........",
        ".WWWWWRRRRRRRR..",
        ".WWWWWRRRRRRRRR.",
        ".BBBBBBBBBBBBBB.",
        ".BB..........BB.",
        ".BB..........BB.",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
      ],
      { W: "#f0f0f0", R: "#c43026", B: "#8e6232" }
    ),
    bonemeal: drawPatternTile(
      [
        "................",
        "................",
        ".......WW.......",
        ".....WWWWWW.....",
        "....WWWWWWWW....",
        "....WWwwwwWW....",
        ".....WWWWWW.....",
        "......WWWW......",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
      ],
      { W: "#f5f4ee", w: "#dcd8ce" }
    ),
    feather: drawPatternTile(
      [
        "................",
        "...........WWW..",
        "..........WWWW..",
        ".........WWWW...",
        "........WWWW....",
        ".......WWWW.....",
        "......WWWW......",
        ".....WWWS.......",
        "....WWWS........",
        "...WWWS.........",
        "..WW.S..........",
        "....S...........",
        "...S............",
        "................",
        "................",
        "................",
      ],
      { W: "#f4f4f4", S: "#c4c4c4" }
    ),
    raw_chicken: drawPatternTile(
      [
        "................",
        "................",
        "......PPPP......",
        "....PPPPPPPP....",
        "...PPPWWPPPPP...",
        "...PPPPPPPPPP...",
        "....PPPPPPPPWW..",
        ".....PPPPPP..WW.",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
      ],
      { P: "#efb8ad", W: "#f5ebd8" }
    ),
    cooked_chicken: drawPatternTile(
      [
        "................",
        "................",
        "......BBBB......",
        "....BBBBBBBB....",
        "...BBBLLBBBBB...",
        "...BBBBBBBBBB...",
        "....BBBBBBBBWW..",
        ".....BBBBBB..WW.",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
      ],
      { B: "#c67b38", L: "#e59f5c", W: "#f5ebd8" }
    ),
    ender_pearl: drawPatternTile(
      [
        "................",
        "................",
        ".....DDDDDD.....",
        "...DDMMMMMMDD...",
        "..DMMLLLLLLMMD..",
        "..DMLWWLLLLMMD..",
        "..DMLLLLLLLMMD..",
        "..DMMLLLLLLMMD..",
        "...DDMMMMMMDD...",
        ".....DDDDDD.....",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
      ],
      { D: "#0e4d43", M: "#1c806f", L: "#32c4ad", W: "#b8fff4" }
    ),
    quartz: drawPatternTile(
      [
        "................",
        "................",
        "......WWWW......",
        ".....WWLLWW.....",
        "....WWLLLLWW....",
        "....WWLLLLWW....",
        ".....WWLLWW.....",
        "......WWWW......",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
      ],
      { W: "#f4efe8", L: "#d6cec2" }
    ),
    shears: drawPatternTile(
      [
        "................",
        "..........III...",
        ".........IIII...",
        "........III.....",
        ".......III......",
        "......II........",
        "....DD..DD......",
        "...D..DD..D.....",
        "...D..DD..D.....",
        "....DD..DD......",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
      ],
      { I: "#d0d6dc", D: "#6a7078" }
    ),
  };

  for (const [tierKey, pal] of Object.entries(palettes)) {
    for (const [toolKey, mask] of Object.entries(toolMasks)) {
      itemSprites[`${tierKey}_${toolKey}`] = drawPatternTile(mask, pal);
    }
  }

  const armorMasks = {
    helmet: [
      "................",
      "................",
      "....MMMMMMMM....",
      "...MMMMMMMMMM...",
      "..MMLLMMMMLLMM..",
      "..MMMMMMMMMMMM..",
      "..MMMM....MMMM..",
      "..MMM......MMM..",
      "................",
      "................",
      "................",
      "................",
      "................",
      "................",
      "................",
      "................",
    ],
    chestplate: [
      "................",
      "................",
      "..MMM......MMM..",
      ".MMMMM....MMMMM.",
      ".MMMMMMLLMMMMMM.",
      ".MMMMMMMMMMMMMM.",
      "..MMMMMMMMMMMM..",
      "...MMMMMMMMMM...",
      "...MMMMMMMMMM...",
      "...MMMMMMMMMM...",
      "...MMMMMMMMMM...",
      "....MMMMMMMM....",
      "................",
      "................",
      "................",
      "................",
    ],
    leggings: [
      "................",
      "................",
      "...MMMMMMMMMM...",
      "...MMLLMMLLMM...",
      "...MMMMMMMMMM...",
      "...MMMM..MMMM...",
      "...MMMM..MMMM...",
      "...MMMM..MMMM...",
      "...MMMM..MMMM...",
      "...MMMM..MMMM...",
      "...MMM....MMM...",
      "...MMM....MMM...",
      "................",
      "................",
      "................",
      "................",
    ],
    boots: [
      "................",
      "................",
      "................",
      "................",
      "................",
      "...MMM....MMM...",
      "...MMM....MMM...",
      "...MMM....MMM...",
      "..MMMM....MMMM..",
      "..MMMM....MMMM..",
      "..MMMM....MMMM..",
      "................",
      "................",
      "................",
      "................",
      "................",
    ],
  };

  const armorPalettes = {
    leather: { M: "#8e5128", L: "#b46c3c" },
    iron: { M: "#c8ced4", L: "#f0f4f8" },
    diamond: { M: "#3ae0d2", L: "#a6fff8" },
  };

  for (const [tKey, pal] of Object.entries(armorPalettes)) {
    for (const [slotKey, mask] of Object.entries(armorMasks)) {
      itemSprites[`${tKey}_${slotKey}`] = drawPatternTile(mask, pal);
    }
  }

  for (const def of Object.values(REGISTRY)) {
    if (!def.isItem) continue;
    const tile = itemSprites[def.sprite] || tiles.stone;
    icons[def.id] = scaleTileIcon(tile);
  }

  icons._spriteCanvases = itemSprites;
  return icons;
}

function buildUITextures(tiles, icons) {
  // 1. Darkened Tiled Dirt Background (classic MC menu background)
  const dirtCanvas = document.createElement("canvas");
  dirtCanvas.width = 64;
  dirtCanvas.height = 64;
  const dCtx = dirtCanvas.getContext("2d");
  dCtx.imageSmoothingEnabled = false;
  dCtx.drawImage(tiles.dirt, 0, 0, 64, 64);
  dCtx.fillStyle = "rgba(18, 12, 8, 0.72)";
  dCtx.fillRect(0, 0, 64, 64);
  const dirtBgUrl = dirtCanvas.toDataURL();

  // 2. Authentic Stone Button Texture (normal & hover)
  const makeStoneBtn = (tintOverlay, lightEdge, darkEdge) => {
    const c = document.createElement("canvas");
    c.width = 200;
    c.height = 20;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    for (let x = 0; x < 200; x += 16) {
      ctx.drawImage(tiles.stone, x, 0, 16, 20);
    }
    ctx.fillStyle = tintOverlay;
    ctx.fillRect(0, 0, 200, 20);
    // 1px black outer border
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, 200, 1);
    ctx.fillRect(0, 19, 200, 1);
    ctx.fillRect(0, 0, 1, 20);
    ctx.fillRect(199, 0, 1, 20);
    // Inner top/left highlight
    ctx.fillStyle = lightEdge;
    ctx.fillRect(1, 1, 198, 1);
    ctx.fillRect(1, 1, 1, 18);
    // Inner bottom/right shadow
    ctx.fillStyle = darkEdge;
    ctx.fillRect(1, 18, 198, 1);
    ctx.fillRect(198, 1, 1, 18);
    return c.toDataURL();
  };

  const btnNormalUrl = makeStoneBtn("rgba(110, 110, 115, 0.35)", "rgba(255,255,255,0.38)", "rgba(0,0,0,0.48)");
  const btnHoverUrl = makeStoneBtn("rgba(98, 122, 208, 0.45)", "rgba(190,210,255,0.55)", "rgba(25,35,80,0.55)");

  // 3. Chunky 3D Pixel-Art "MINECRAFT" Block Title Logo
  const letters = {
    M: ["11...11", "111.111", "11.1.11", "11...11", "11...11", "11...11", "11...11"],
    I: ["11111", "..11.", "..11.", "..11.", "..11.", "..11.", "11111"],
    N: ["11..11", "111.11", "111111", "11.111", "11..11", "11..11", "11..11"],
    E: ["111111", "11....", "11111.", "11....", "11....", "11....", "111111"],
    C: [".11111", "11...1", "11....", "11....", "11....", "11...1", ".11111"],
    R: ["11111.", "11..11", "11..11", "11111.", "11.11.", "11..11", "11..11"],
    A: [".1111.", "11..11", "11..11", "111111", "11..11", "11..11", "11..11"],
    F: ["111111", "11....", "11111.", "11....", "11....", "11....", "11...."],
    T: ["111111", "..11..", "..11..", "..11..", "..11..", "..11..", "..11.."],
  };
  const word = "MINECRAFT";
  const pxScale = 6;
  let totalCols = 0;
  for (const ch of word) totalCols += letters[ch][0].length + 1;
  const logoCanvas = document.createElement("canvas");
  logoCanvas.width = (totalCols + 4) * pxScale;
  logoCanvas.height = 12 * pxScale;
  const lCtx = logoCanvas.getContext("2d");

  const rand = makeSeededRand(404);
  let curX = 2;
  for (const ch of word) {
    const grid = letters[ch];
    // 3D dark extrusion shadow first
    for (let r = 0; r < grid.length; r++) {
      for (let c = 0; c < grid[r].length; c++) {
        if (grid[r][c] !== "1") continue;
        for (let d = 1; d <= 2; d++) {
          lCtx.fillStyle = d === 2 ? "#1a1a1d" : "#3a3a40";
          lCtx.fillRect((curX + c) * pxScale + d * 3, (1 + r) * pxScale + d * 4, pxScale, pxScale);
        }
      }
    }
    // Stone/cracked face
    for (let r = 0; r < grid.length; r++) {
      for (let c = 0; c < grid[r].length; c++) {
        if (grid[r][c] !== "1") continue;
        const x = (curX + c) * pxScale;
        const y = (1 + r) * pxScale;
        const v = 185 + Math.floor(rand() * 45);
        lCtx.fillStyle = r === 0 ? "#ededf2" : r === 6 ? "#9e9ea6" : `rgb(${v},${v},${v + 4})`;
        lCtx.fillRect(x, y, pxScale, pxScale);
        // Subtle pixel bevel / crack detail
        if (rand() < 0.22) {
          lCtx.fillStyle = "#76767e";
          lCtx.fillRect(x + 2, y + 2, 2, 2);
        }
      }
    }
    curX += grid[0].length + 1;
  }
  const logoUrl = logoCanvas.toDataURL();

  // 4. Grass Block World Preview Icon
  const worldIconUrl = icons[BLOCK.GRASS] || "";

  return { dirtBgUrl, btnNormalUrl, btnHoverUrl, logoUrl, worldIconUrl };
}

function buildMobTextures() {
  const makeTex = (fn, seed) => {
    const c = drawTileCanvas(fn, seed);
    const t = new THREE.CanvasTexture(c);
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.NearestFilter;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return {
    creeper: makeTex((x, y, r) => shade(r() < 0.35 ? [56, 148, 46] : [78, 186, 66], r(), 0.25), 701),
    zombieSkin: makeTex((x, y, r) => shade(r() < 0.2 ? [76, 122, 58] : [98, 148, 76], r(), 0.2), 702),
    zombieShirt: makeTex((x, y, r) => shade(r() < 0.15 ? [30, 108, 118] : [42, 142, 154], r(), 0.18), 703),
    skeleton: makeTex((x, y, r) => shade(y % 4 === 1 && x > 3 && x < 12 ? [184, 184, 184] : [220, 220, 218], r(), 0.14), 704),
    cow: makeTex((x, y, r) => {
      const spot = ((x - 4) * (x - 4) + (y - 5) * (y - 5) < 12) || ((x - 12) * (x - 12) + (y - 11) * (y - 11) < 10);
      return shade(spot ? [232, 228, 222] : [72, 50, 34], r(), 0.18);
    }, 705),
    pig: makeTex((x, y, r) => shade([242, 158, 166], r(), 0.12), 706),
    sheep: makeTex((x, y, r) => shade([238, 238, 238], r(), 0.12), 707),
    chicken: makeTex((x, y, r) => shade([245, 245, 240], r(), 0.1), 708),
    spider: makeTex((x, y, r) => shade(r() < 0.25 ? [28, 24, 30] : [44, 38, 48], r(), 0.22), 709),
    enderman: makeTex((x, y, r) => shade([20, 20, 26], r(), 0.18), 710),
    pigmanSkin: makeTex((x, y, r) => shade((x + y * 3) % 7 === 0 ? [98, 156, 76] : [230, 152, 156], r(), 0.2), 711),
    steveSkin: makeTex((x, y, r) => shade([216, 168, 130], r(), 0.12), 712),
    steveShirt: makeTex((x, y, r) => shade([22, 158, 158], r(), 0.12), 713),
    stevePants: makeTex((x, y, r) => shade([44, 60, 140], r(), 0.14), 714),
    sun: makeTex((x, y) => {
      const edge = x <= 1 || y <= 1 || x >= 14 || y >= 14;
      return edge ? [255, 224, 110, 255] : [255, 250, 210, 255];
    }, 715),
    moon: makeTex((x, y, r) => {
      const crater = (x >= 4 && x <= 6 && y >= 4 && y <= 6) || (x >= 10 && x <= 12 && y >= 9 && y <= 11);
      return shade(crater ? [176, 186, 204] : [228, 236, 248], r(), 0.12);
    }, 716),
  };
}
