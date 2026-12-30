import test from "node:test";
import assert from "node:assert/strict";
import { BLOCK, ITEM } from "../src/constants.js";
import {
  getMiningSeconds,
  getBlockDrops,
  findItemByName,
} from "../src/world/blocks.js";
import { matchCraftingRecipe, getSmeltResult } from "../src/crafting/recipes.js";
import { InventoryManager, tickFurnaceState } from "../src/player/inventory.js";

test("Shaped, mirrored, offset, and shapeless crafting recipes match accurately", () => {
  // 2x2 Crafting table inside 3x3 grid bottom-right offset
  const grid3 = new Array(9).fill(null);
  grid3[4] = { id: BLOCK.OAK_PLANKS, count: 1 };
  grid3[5] = { id: BLOCK.OAK_PLANKS, count: 1 };
  grid3[7] = { id: BLOCK.OAK_PLANKS, count: 1 };
  grid3[8] = { id: BLOCK.OAK_PLANKS, count: 1 };
  const craftTable = matchCraftingRecipe(grid3, 3);
  assert.equal(craftTable?.result.id, BLOCK.CRAFTING_TABLE);

  // Mirrored Stone Axe (mat on right instead of left)
  const axeGrid = new Array(9).fill(null);
  axeGrid[1] = { id: BLOCK.COBBLESTONE, count: 1 };
  axeGrid[2] = { id: BLOCK.COBBLESTONE, count: 1 };
  axeGrid[4] = { id: ITEM.STICK, count: 1 };
  axeGrid[5] = { id: BLOCK.COBBLESTONE, count: 1 };
  axeGrid[7] = { id: ITEM.STICK, count: 1 };
  const axe = matchCraftingRecipe(axeGrid, 3);
  assert.equal(axe?.result.id, ITEM.STONE_AXE);

  // Shapeless Oak Log -> 4 Oak Planks in 2x2 grid
  const grid2 = [{ id: BLOCK.OAK_LOG, count: 1 }, null, null, null];
  const planks = matchCraftingRecipe(grid2, 2);
  assert.equal(planks?.result.id, BLOCK.OAK_PLANKS);
  assert.equal(planks?.result.count, 4);

  // Diamond Pickaxe
  const pickGrid = [
    { id: ITEM.DIAMOND, count: 1 }, { id: ITEM.DIAMOND, count: 1 }, { id: ITEM.DIAMOND, count: 1 },
    null, { id: ITEM.STICK, count: 1 }, null,
    null, { id: ITEM.STICK, count: 1 }, null,
  ];
  assert.equal(matchCraftingRecipe(pickGrid, 3)?.result.id, ITEM.DIAMOND_PICKAXE);

  // Red Bed & Iron Chestplate
  const bedGrid = [
    { id: BLOCK.WOOL_WHITE, count: 1 }, { id: BLOCK.WOOL_WHITE, count: 1 }, { id: BLOCK.WOOL_WHITE, count: 1 },
    { id: BLOCK.OAK_PLANKS, count: 1 }, { id: BLOCK.OAK_PLANKS, count: 1 }, { id: BLOCK.OAK_PLANKS, count: 1 },
    null, null, null,
  ];
  assert.equal(matchCraftingRecipe(bedGrid, 3)?.result.id, ITEM.BED_ITEM);

  const chestGrid = [
    { id: ITEM.IRON_INGOT, count: 1 }, null, { id: ITEM.IRON_INGOT, count: 1 },
    { id: ITEM.IRON_INGOT, count: 1 }, { id: ITEM.IRON_INGOT, count: 1 }, { id: ITEM.IRON_INGOT, count: 1 },
    { id: ITEM.IRON_INGOT, count: 1 }, { id: ITEM.IRON_INGOT, count: 1 }, { id: ITEM.IRON_INGOT, count: 1 },
  ];
  assert.equal(matchCraftingRecipe(chestGrid, 3)?.result.id, ITEM.IRON_CHESTPLATE);
});

test("Armor defense sum and durability wear work cleanly", () => {
  const inv = new InventoryManager();
  inv.armor[0] = { id: ITEM.IRON_HELMET, count: 1, damage: 0 };
  inv.armor[1] = { id: ITEM.DIAMOND_CHESTPLATE, count: 1, damage: 0 };
  assert.equal(inv.getArmorDefense(), 10);
  inv.damageArmor(5);
  assert.equal(inv.armor[0].damage, 5);
  assert.equal(inv.armor[1].damage, 5);
});

test("Mining speed and harvest drops obey tool tiers and crop stages", () => {
  const handStone = getMiningSeconds(BLOCK.STONE, 0);
  const pickStone = getMiningSeconds(BLOCK.STONE, ITEM.WOOD_PICKAXE);
  assert.ok(pickStone < handStone, "Pickaxe must mine stone faster than hand");

  assert.deepEqual(getBlockDrops(BLOCK.STONE, 0, 0), []);
  assert.deepEqual(getBlockDrops(BLOCK.STONE, 0, ITEM.WOOD_PICKAXE), [{ id: BLOCK.COBBLESTONE, count: 1 }]);

  assert.deepEqual(getBlockDrops(BLOCK.DIAMOND_ORE, 0, ITEM.STONE_PICKAXE), []);
  assert.deepEqual(getBlockDrops(BLOCK.DIAMOND_ORE, 0, ITEM.IRON_PICKAXE), [{ id: ITEM.DIAMOND, count: 1 }]);

  const matureDrops = getBlockDrops(BLOCK.WHEAT_CROP, 7, 0, () => 0);
  assert.equal(matureDrops[0].id, ITEM.WHEAT);
  assert.equal(matureDrops[1].id, ITEM.WHEAT_SEEDS);
});

test("Inventory stacking, tool durability breaking, and recipe auto-fill work", () => {
  const inv = new InventoryManager();
  inv.addItem(BLOCK.COBBLESTONE, 70);
  assert.equal(inv.slots[0].count, 64);
  assert.equal(inv.slots[1].count, 6);

  inv.slots[2] = { id: ITEM.WOOD_PICKAXE, count: 1, damage: 58 };
  inv.selectHotbar(2);
  const broke = inv.damageSelectedTool(1);
  assert.equal(broke, true);
  assert.equal(inv.slots[2], null);

  // Auto-fill Torches recipe from Coal + Stick
  inv.slots.fill(null);
  inv.addItem(ITEM.COAL, 1);
  inv.addItem(ITEM.STICK, 1);
  const torchRec = {
    type: "shaped",
    pattern: [[ITEM.COAL], [ITEM.STICK]],
    result: { id: BLOCK.TORCH, count: 4 },
  };
  inv.craftSize = 2;
  assert.equal(inv.tryAutoFillRecipe(torchRec), true);
  assert.equal(inv.getCraftOutput()?.id, BLOCK.TORCH);
  assert.equal(inv.getCraftOutput()?.count, 4);
});

test("Furnace smelting cooks Iron Ore with Coal and toggles Lit Furnace block", () => {
  let blockId = BLOCK.FURNACE;
  const mockWorld = {
    getBlock: () => blockId,
    getMeta: () => 0,
    setBlock: (_x, _y, _z, id) => {
      blockId = id;
    },
  };
  const state = {
    input: { id: BLOCK.IRON_ORE, count: 2, damage: 0 },
    fuel: { id: ITEM.COAL, count: 1, damage: 0 },
    output: null,
    burnTime: 0,
    burnMax: 0,
    cookTime: 0,
  };

  assert.equal(getSmeltResult(BLOCK.IRON_ORE), ITEM.IRON_INGOT);
  tickFurnaceState(mockWorld, "0,40,0", state, 2.5);
  assert.equal(blockId, BLOCK.LIT_FURNACE);
  assert.equal(state.fuel, null); // consumed 1 coal into burnTime

  tickFurnaceState(mockWorld, "0,40,0", state, 2.5);
  assert.equal(state.output?.id, ITEM.IRON_INGOT);
  assert.equal(state.output?.count, 1);
  assert.equal(state.input?.count, 1);

  assert.equal(findItemByName("diamond_pickaxe")?.id, ITEM.DIAMOND_PICKAXE);
});

test("Nether and Shears crafting recipes and mining drops work properly", () => {
  // Shears (2 iron ingots diagonally in 2x2)
  const shearsGrid = [
    null, { id: ITEM.IRON_INGOT, count: 1 },
    { id: ITEM.IRON_INGOT, count: 1 }, null,
  ];
  assert.equal(matchCraftingRecipe(shearsGrid, 2)?.result.id, ITEM.SHEARS);

  // Quartz Block (2x2 quartz)
  const quartzGrid = [
    { id: ITEM.QUARTZ, count: 1 }, { id: ITEM.QUARTZ, count: 1 },
    { id: ITEM.QUARTZ, count: 1 }, { id: ITEM.QUARTZ, count: 1 },
  ];
  assert.equal(matchCraftingRecipe(quartzGrid, 2)?.result.id, BLOCK.QUARTZ_BLOCK);

  // Nether Bricks (2x2 netherrack)
  const brickGrid = [
    { id: BLOCK.NETHERRACK, count: 1 }, { id: BLOCK.NETHERRACK, count: 1 },
    { id: BLOCK.NETHERRACK, count: 1 }, { id: BLOCK.NETHERRACK, count: 1 },
  ];
  assert.equal(matchCraftingRecipe(brickGrid, 2)?.result.id, BLOCK.NETHER_BRICKS);

  // Nether Quartz Ore requires pickaxe and drops Nether Quartz
  assert.deepEqual(getBlockDrops(BLOCK.NETHER_QUARTZ_ORE, 0, 0), []);
  assert.deepEqual(getBlockDrops(BLOCK.NETHER_QUARTZ_ORE, 0, ITEM.WOOD_PICKAXE), [{ id: ITEM.QUARTZ, count: 1 }]);
  assert.equal(findItemByName("shears")?.id, ITEM.SHEARS);
  assert.equal(findItemByName("quartz")?.id, ITEM.QUARTZ);
});
