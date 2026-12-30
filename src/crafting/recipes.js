import { BLOCK, ITEM } from "../constants.js";

export const SMELTING_RECIPES = {
  [BLOCK.IRON_ORE]: ITEM.IRON_INGOT,
  [BLOCK.GOLD_ORE]: ITEM.GOLD_INGOT,
  [BLOCK.SAND]: BLOCK.GLASS,
  [BLOCK.COBBLESTONE]: BLOCK.STONE,
  [ITEM.CLAY_BALL]: ITEM.BRICK,
  [BLOCK.OAK_LOG]: ITEM.COAL,
  [BLOCK.BIRCH_LOG]: ITEM.COAL,
  [BLOCK.SPRUCE_LOG]: ITEM.COAL,
  [ITEM.RAW_PORKCHOP]: ITEM.COOKED_PORKCHOP,
  [ITEM.RAW_BEEF]: ITEM.STEAK,
  [ITEM.RAW_CHICKEN]: ITEM.COOKED_CHICKEN,
};

export function getSmeltResult(inputId) {
  return SMELTING_RECIPES[inputId] || null;
}

const ANY_PLANKS = [BLOCK.OAK_PLANKS, BLOCK.BIRCH_PLANKS, BLOCK.SPRUCE_PLANKS];
const ANY_LOG = [BLOCK.OAK_LOG, BLOCK.BIRCH_LOG, BLOCK.SPRUCE_LOG];
const ANY_WOOL = [BLOCK.WOOL_WHITE, BLOCK.WOOL_RED, BLOCK.WOOL_BLUE, BLOCK.WOOL_YELLOW, BLOCK.WOOL_GREEN];

function matchesIng(itemId, ing) {
  if (ing === null || ing === 0) return !itemId;
  if (Array.isArray(ing)) return ing.includes(itemId);
  return itemId === ing;
}

export const RECIPES = [
  // Basic Wood & Planks (shapeless)
  { type: "shapeless", ingredients: [BLOCK.OAK_LOG], result: { id: BLOCK.OAK_PLANKS, count: 4 } },
  { type: "shapeless", ingredients: [BLOCK.BIRCH_LOG], result: { id: BLOCK.BIRCH_PLANKS, count: 4 } },
  { type: "shapeless", ingredients: [BLOCK.SPRUCE_LOG], result: { id: BLOCK.SPRUCE_PLANKS, count: 4 } },
  { type: "shaped", pattern: [[ANY_PLANKS], [ANY_PLANKS]], result: { id: ITEM.STICK, count: 4 } },
  { type: "shaped", pattern: [[ANY_PLANKS, ANY_PLANKS], [ANY_PLANKS, ANY_PLANKS]], result: { id: BLOCK.CRAFTING_TABLE, count: 1 } },
  { type: "shaped", pattern: [[ITEM.COAL], [ITEM.STICK]], result: { id: BLOCK.TORCH, count: 4 } },
  {
    type: "shaped",
    pattern: [
      [BLOCK.COBBLESTONE, BLOCK.COBBLESTONE, BLOCK.COBBLESTONE],
      [BLOCK.COBBLESTONE, 0, BLOCK.COBBLESTONE],
      [BLOCK.COBBLESTONE, BLOCK.COBBLESTONE, BLOCK.COBBLESTONE],
    ],
    result: { id: BLOCK.FURNACE, count: 1 },
  },
  {
    type: "shaped",
    pattern: [
      [ANY_PLANKS, ANY_PLANKS, ANY_PLANKS],
      [ANY_PLANKS, 0, ANY_PLANKS],
      [ANY_PLANKS, ANY_PLANKS, ANY_PLANKS],
    ],
    result: { id: BLOCK.CHEST, count: 1 },
  },
  {
    type: "shaped",
    pattern: [
      [ANY_PLANKS, ANY_PLANKS],
      [ANY_PLANKS, ANY_PLANKS],
      [ANY_PLANKS, ANY_PLANKS],
    ],
    result: { id: ITEM.OAK_DOOR_ITEM, count: 3 },
  },
  {
    type: "shaped",
    pattern: [
      [ITEM.STICK, 0, ITEM.STICK],
      [ITEM.STICK, ITEM.STICK, ITEM.STICK],
      [ITEM.STICK, 0, ITEM.STICK],
    ],
    result: { id: BLOCK.LADDER, count: 3 },
  },
  { type: "shaped", pattern: [[ANY_PLANKS, ANY_PLANKS, ANY_PLANKS]], result: { id: BLOCK.OAK_SLAB, count: 6 } },
  { type: "shaped", pattern: [[BLOCK.COBBLESTONE, BLOCK.COBBLESTONE, BLOCK.COBBLESTONE]], result: { id: BLOCK.COBBLE_SLAB, count: 6 } },

  // Tools: Wood, Stone, Iron, Diamond
  ...[
    { mat: ANY_PLANKS, pick: ITEM.WOOD_PICKAXE, axe: ITEM.WOOD_AXE, shovel: ITEM.WOOD_SHOVEL, sword: ITEM.WOOD_SWORD, hoe: ITEM.WOOD_HOE },
    { mat: BLOCK.COBBLESTONE, pick: ITEM.STONE_PICKAXE, axe: ITEM.STONE_AXE, shovel: ITEM.STONE_SHOVEL, sword: ITEM.STONE_SWORD, hoe: ITEM.STONE_HOE },
    { mat: ITEM.IRON_INGOT, pick: ITEM.IRON_PICKAXE, axe: ITEM.IRON_AXE, shovel: ITEM.IRON_SHOVEL, sword: ITEM.IRON_SWORD, hoe: ITEM.IRON_HOE },
    { mat: ITEM.DIAMOND, pick: ITEM.DIAMOND_PICKAXE, axe: ITEM.DIAMOND_AXE, shovel: ITEM.DIAMOND_SHOVEL, sword: ITEM.DIAMOND_SWORD, hoe: ITEM.DIAMOND_HOE },
  ].flatMap((t) => [
    {
      type: "shaped",
      pattern: [
        [t.mat, t.mat, t.mat],
        [0, ITEM.STICK, 0],
        [0, ITEM.STICK, 0],
      ],
      result: { id: t.pick, count: 1 },
    },
    {
      type: "shaped",
      pattern: [
        [t.mat, t.mat],
        [t.mat, ITEM.STICK],
        [0, ITEM.STICK],
      ],
      result: { id: t.axe, count: 1 },
    },
    {
      type: "shaped",
      pattern: [[t.mat], [ITEM.STICK], [ITEM.STICK]],
      result: { id: t.shovel, count: 1 },
    },
    {
      type: "shaped",
      pattern: [[t.mat], [t.mat], [ITEM.STICK]],
      result: { id: t.sword, count: 1 },
    },
    {
      type: "shaped",
      pattern: [
        [t.mat, t.mat],
        [0, ITEM.STICK],
        [0, ITEM.STICK],
      ],
      result: { id: t.hoe, count: 1 },
    },
  ]),

  // Utility & Combat
  { type: "shapeless", ingredients: [ITEM.IRON_INGOT, ITEM.FLINT], result: { id: ITEM.FLINT_AND_STEEL, count: 1 } },
  {
    type: "shaped",
    pattern: [
      [ITEM.IRON_INGOT, 0, ITEM.IRON_INGOT],
      [0, ITEM.IRON_INGOT, 0],
    ],
    result: { id: ITEM.BUCKET, count: 1 },
  },
  {
    type: "shaped",
    pattern: [
      [0, ITEM.STICK, ITEM.STRING],
      [ITEM.STICK, 0, ITEM.STRING],
      [0, ITEM.STICK, ITEM.STRING],
    ],
    result: { id: ITEM.BOW, count: 1 },
  },
  { type: "shaped", pattern: [[ITEM.FLINT], [ITEM.STICK]], result: { id: ITEM.ARROW, count: 4 } },
  {
    type: "shaped",
    pattern: [
      [ITEM.GUNPOWDER, BLOCK.SAND, ITEM.GUNPOWDER],
      [BLOCK.SAND, ITEM.GUNPOWDER, BLOCK.SAND],
      [ITEM.GUNPOWDER, BLOCK.SAND, ITEM.GUNPOWDER],
    ],
    result: { id: BLOCK.TNT, count: 1 },
  },

  // Food, Farming & Paper
  { type: "shaped", pattern: [[ITEM.WHEAT, ITEM.WHEAT, ITEM.WHEAT]], result: { id: ITEM.BREAD, count: 1 } },
  { type: "shaped", pattern: [[BLOCK.SUGAR_CANE, BLOCK.SUGAR_CANE, BLOCK.SUGAR_CANE]], result: { id: ITEM.PAPER, count: 3 } },
  { type: "shapeless", ingredients: [ITEM.PAPER, ITEM.PAPER, ITEM.PAPER, ITEM.LEATHER], result: { id: ITEM.BOOK, count: 1 } },
  {
    type: "shaped",
    pattern: [
      [ANY_PLANKS, ANY_PLANKS, ANY_PLANKS],
      [ITEM.BOOK, ITEM.BOOK, ITEM.BOOK],
      [ANY_PLANKS, ANY_PLANKS, ANY_PLANKS],
    ],
    result: { id: BLOCK.BOOKSHELF, count: 1 },
  },
  {
    type: "shaped",
    pattern: [
      [ITEM.BRICK, ITEM.BRICK],
      [ITEM.BRICK, ITEM.BRICK],
    ],
    result: { id: BLOCK.BRICKS, count: 1 },
  },
  {
    type: "shaped",
    pattern: [
      [ITEM.STRING, ITEM.STRING],
      [ITEM.STRING, ITEM.STRING],
    ],
    result: { id: BLOCK.WOOL_WHITE, count: 1 },
  },
  { type: "shapeless", ingredients: [BLOCK.PUMPKIN, BLOCK.TORCH], result: { id: BLOCK.JACK_O_LANTERN, count: 1 } },
  { type: "shapeless", ingredients: [BLOCK.WOOL_WHITE, BLOCK.POPPY], result: { id: BLOCK.WOOL_RED, count: 1 } },
  { type: "shapeless", ingredients: [BLOCK.WOOL_WHITE, BLOCK.DANDELION], result: { id: BLOCK.WOOL_YELLOW, count: 1 } },

  // Compacting 3x3 Mineral Blocks <-> Ingots
  ...[
    { item: ITEM.IRON_INGOT, blk: BLOCK.IRON_BLOCK },
    { item: ITEM.GOLD_INGOT, blk: BLOCK.GOLD_BLOCK },
    { item: ITEM.DIAMOND, blk: BLOCK.DIAMOND_BLOCK },
    { item: ITEM.COAL, blk: BLOCK.COAL_BLOCK },
  ].flatMap((m) => [
    {
      type: "shaped",
      pattern: [
        [m.item, m.item, m.item],
        [m.item, m.item, m.item],
        [m.item, m.item, m.item],
      ],
      result: { id: m.blk, count: 1 },
    },
    { type: "shapeless", ingredients: [m.blk], result: { id: m.item, count: 9 } },
  ]),
  { type: "shapeless", ingredients: [ANY_LOG, ITEM.COAL], result: { id: BLOCK.TORCH, count: 4 } },
  { type: "shapeless", ingredients: [ITEM.BONE], result: { id: ITEM.BONEMEAL, count: 3 } },
  {
    type: "shaped",
    pattern: [
      [ANY_WOOL, ANY_WOOL, ANY_WOOL],
      [ANY_PLANKS, ANY_PLANKS, ANY_PLANKS],
    ],
    result: { id: ITEM.BED_ITEM, count: 1 },
  },
  {
    type: "shaped",
    pattern: [
      [ANY_PLANKS, 0, 0],
      [ANY_PLANKS, ANY_PLANKS, 0],
      [ANY_PLANKS, ANY_PLANKS, ANY_PLANKS],
    ],
    result: { id: BLOCK.OAK_STAIRS, count: 4 },
  },
  {
    type: "shaped",
    pattern: [
      [BLOCK.COBBLESTONE, 0, 0],
      [BLOCK.COBBLESTONE, BLOCK.COBBLESTONE, 0],
      [BLOCK.COBBLESTONE, BLOCK.COBBLESTONE, BLOCK.COBBLESTONE],
    ],
    result: { id: BLOCK.COBBLE_STAIRS, count: 4 },
  },
  {
    type: "shaped",
    pattern: [
      [ANY_PLANKS, ITEM.STICK, ANY_PLANKS],
      [ANY_PLANKS, ITEM.STICK, ANY_PLANKS],
    ],
    result: { id: BLOCK.OAK_FENCE, count: 3 },
  },
  {
    type: "shaped",
    pattern: [[ITEM.FLINT], [ITEM.STICK], [ITEM.FEATHER]],
    result: { id: ITEM.ARROW, count: 4 },
  },
  {
    type: "shaped",
    pattern: [
      [0, ITEM.IRON_INGOT],
      [ITEM.IRON_INGOT, 0],
    ],
    result: { id: ITEM.SHEARS, count: 1 },
  },
  {
    type: "shaped",
    pattern: [
      [ITEM.QUARTZ, ITEM.QUARTZ],
      [ITEM.QUARTZ, ITEM.QUARTZ],
    ],
    result: { id: BLOCK.QUARTZ_BLOCK, count: 1 },
  },
  {
    type: "shaped",
    pattern: [
      [BLOCK.NETHERRACK, BLOCK.NETHERRACK],
      [BLOCK.NETHERRACK, BLOCK.NETHERRACK],
    ],
    result: { id: BLOCK.NETHER_BRICKS, count: 4 },
  },

  // Armor Sets (Leather, Iron, Diamond)
  ...[
    { mat: ITEM.LEATHER, head: ITEM.LEATHER_HELMET, chest: ITEM.LEATHER_CHESTPLATE, legs: ITEM.LEATHER_LEGGINGS, boots: ITEM.LEATHER_BOOTS },
    { mat: ITEM.IRON_INGOT, head: ITEM.IRON_HELMET, chest: ITEM.IRON_CHESTPLATE, legs: ITEM.IRON_LEGGINGS, boots: ITEM.IRON_BOOTS },
    { mat: ITEM.DIAMOND, head: ITEM.DIAMOND_HELMET, chest: ITEM.DIAMOND_CHESTPLATE, legs: ITEM.DIAMOND_LEGGINGS, boots: ITEM.DIAMOND_BOOTS },
  ].flatMap((a) => [
    {
      type: "shaped",
      pattern: [
        [a.mat, a.mat, a.mat],
        [a.mat, 0, a.mat],
      ],
      result: { id: a.head, count: 1 },
    },
    {
      type: "shaped",
      pattern: [
        [a.mat, 0, a.mat],
        [a.mat, a.mat, a.mat],
        [a.mat, a.mat, a.mat],
      ],
      result: { id: a.chest, count: 1 },
    },
    {
      type: "shaped",
      pattern: [
        [a.mat, a.mat, a.mat],
        [a.mat, 0, a.mat],
        [a.mat, 0, a.mat],
      ],
      result: { id: a.legs, count: 1 },
    },
    {
      type: "shaped",
      pattern: [
        [a.mat, 0, a.mat],
        [a.mat, 0, a.mat],
      ],
      result: { id: a.boots, count: 1 },
    },
  ]),
];

function trimGrid(grid, size) {
  let minR = size, maxR = -1, minC = size, maxC = -1;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (grid[r * size + c]?.id) {
        minR = Math.min(minR, r);
        maxR = Math.max(maxR, r);
        minC = Math.min(minC, c);
        maxC = Math.max(maxC, c);
      }
    }
  }
  if (maxR < 0) return null;
  const rows = [];
  for (let r = minR; r <= maxR; r++) {
    const row = [];
    for (let c = minC; c <= maxC; c++) {
      row.push(grid[r * size + c]?.id || 0);
    }
    rows.push(row);
  }
  return rows;
}

function matchPattern(trimmed, pattern, mirror = false) {
  const h = pattern.length;
  const w = pattern[0].length;
  if (trimmed.length !== h || trimmed[0].length !== w) return false;
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const pc = mirror ? w - 1 - c : c;
      if (!matchesIng(trimmed[r][c], pattern[r][pc])) return false;
    }
  }
  return true;
}

/**
 * Matches a 2x2 or 3x3 crafting grid against RECIPES.
 */
export function matchCraftingRecipe(grid, size) {
  const items = [];
  for (let i = 0; i < size * size; i++) {
    if (grid[i]?.id) items.push(grid[i].id);
  }
  if (items.length === 0) return null;

  const trimmed = trimGrid(grid, size);

  for (const recipe of RECIPES) {
    if (recipe.type === "shapeless") {
      if (items.length !== recipe.ingredients.length) continue;
      const pool = [...items];
      let ok = true;
      for (const ing of recipe.ingredients) {
        const idx = pool.findIndex((id) => matchesIng(id, ing));
        if (idx < 0) {
          ok = false;
          break;
        }
        pool.splice(idx, 1);
      }
      if (ok) return recipe;
    } else if (recipe.type === "shaped" && trimmed) {
      if (matchPattern(trimmed, recipe.pattern, false) || matchPattern(trimmed, recipe.pattern, true)) {
        return recipe;
      }
    }
  }
  return null;
}

export function getRecipeGridSlots(recipe, gridSize = 3) {
  const out = new Array(gridSize * gridSize).fill(0);
  if (recipe.type === "shapeless") {
    for (let i = 0; i < recipe.ingredients.length && i < out.length; i++) {
      const ing = recipe.ingredients[i];
      out[i] = Array.isArray(ing) ? ing[0] : ing;
    }
  } else {
    const h = recipe.pattern.length;
    const w = recipe.pattern[0].length;
    if (h > gridSize || w > gridSize) return null;
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) {
        const ing = recipe.pattern[r][c];
        out[r * gridSize + c] = Array.isArray(ing) ? ing[0] : ing;
      }
    }
  }
  return out;
}
