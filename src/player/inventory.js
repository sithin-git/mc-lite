import { BLOCK, ITEM, MAX_STACK } from "../constants.js";
import { getDef } from "../world/blocks.js";
import { matchCraftingRecipe, getSmeltResult } from "../crafting/recipes.js";

export class InventoryManager {
  constructor() {
    this.slots = new Array(36).fill(null); // 0..8 hotbar, 9..35 main inventory
    this.armor = new Array(4).fill(null); // 0=helmet, 1=chestplate, 2=leggings, 3=boots
    this.selectedSlot = 0;
    this.craftGrid = new Array(9).fill(null);
    this.craftSize = 2; // 2 in player inventory, 3 in crafting table
    this.cursor = null;
    this.activeContainer = null; // null | { type: "inventory" | "crafting" | "chest" | "furnace", key?: string }
  }

  getArmorDefense() {
    let total = 0;
    for (const s of this.armor) {
      if (!s) continue;
      const def = getDef(s.id);
      if (def.armor) total += def.armor.defense;
    }
    return Math.min(20, total);
  }

  damageArmor(amount = 1) {
    let brokeAny = false;
    for (let i = 0; i < 4; i++) {
      const s = this.armor[i];
      if (!s) continue;
      const def = getDef(s.id);
      if (!def.armor) continue;
      s.damage = (s.damage || 0) + amount;
      if (s.damage >= def.armor.durability) {
        this.armor[i] = null;
        brokeAny = true;
      }
    }
    return brokeAny;
  }

  initStarterItems(mode = "survival") {
    this.slots.fill(null);
    if (mode === "creative") {
      const starter = [
        BLOCK.GRASS,
        BLOCK.STONE,
        BLOCK.OAK_PLANKS,
        BLOCK.OAK_LOG,
        BLOCK.COBBLESTONE,
        BLOCK.GLASS,
        BLOCK.TORCH,
        BLOCK.TNT,
        ITEM.DIAMOND_PICKAXE,
      ];
      starter.forEach((id, i) => {
        this.slots[i] = { id, count: getDef(id).stackSize === 1 ? 1 : 64, damage: 0 };
      });
    } else {
      this.slots[0] = { id: ITEM.WOOD_PICKAXE, count: 1, damage: 0 };
      this.slots[1] = { id: ITEM.WOOD_AXE, count: 1, damage: 0 };
      this.slots[2] = { id: BLOCK.TORCH, count: 8, damage: 0 };
      this.slots[3] = { id: ITEM.BREAD, count: 4, damage: 0 };
    }
  }

  getSelectedItem() {
    return this.slots[this.selectedSlot] || null;
  }

  selectHotbar(idx) {
    this.selectedSlot = ((idx % 9) + 9) % 9;
  }

  addItem(id, count = 1, damage = 0) {
    if (!id || count <= 0) return 0;
    const def = getDef(id);
    const maxStack = def.stackSize || MAX_STACK;
    let remaining = count;

    // 1. Merge into existing stacks (check hotbar first, then main)
    if (maxStack > 1) {
      for (let i = 0; i < 36 && remaining > 0; i++) {
        const s = this.slots[i];
        if (s && s.id === id && s.count < maxStack) {
          const take = Math.min(remaining, maxStack - s.count);
          s.count += take;
          remaining -= take;
        }
      }
    }

    // 2. Fill empty slots
    for (let i = 0; i < 36 && remaining > 0; i++) {
      if (!this.slots[i]) {
        const take = Math.min(remaining, maxStack);
        this.slots[i] = { id, count: take, damage };
        remaining -= take;
      }
    }

    return count - remaining;
  }

  hasRoomFor(id, count = 1) {
    const def = getDef(id);
    const maxStack = def.stackSize || MAX_STACK;
    let cap = 0;
    for (let i = 0; i < 36; i++) {
      const s = this.slots[i];
      if (!s) cap += maxStack;
      else if (s.id === id && s.count < maxStack) cap += maxStack - s.count;
      if (cap >= count) return true;
    }
    return false;
  }

  countItem(id) {
    let total = 0;
    for (const s of this.slots) {
      if (s && s.id === id) total += s.count;
    }
    return total;
  }

  consumeItem(id, count = 1) {
    let rem = count;
    for (let i = 0; i < 36 && rem > 0; i++) {
      const s = this.slots[i];
      if (s && s.id === id) {
        const take = Math.min(rem, s.count);
        s.count -= take;
        rem -= take;
        if (s.count <= 0) this.slots[i] = null;
      }
    }
    return rem === 0;
  }

  consumeSelected(count = 1) {
    const s = this.slots[this.selectedSlot];
    if (!s) return false;
    s.count -= count;
    if (s.count <= 0) this.slots[this.selectedSlot] = null;
    return true;
  }

  damageSelectedTool(amount = 1) {
    const s = this.slots[this.selectedSlot];
    if (!s) return false;
    const def = getDef(s.id);
    if (!def.tool) return false;
    s.damage = (s.damage || 0) + amount;
    if (s.damage >= def.tool.durability) {
      this.slots[this.selectedSlot] = null;
      return true; // tool broke
    }
    return false;
  }

  getCraftOutput() {
    const active = [];
    for (let r = 0; r < this.craftSize; r++) {
      for (let c = 0; c < this.craftSize; c++) {
        active.push(this.craftGrid[r * 3 + c]);
      }
    }
    const match = matchCraftingRecipe(active, this.craftSize);
    return match ? { ...match.result, damage: 0 } : null;
  }

  takeCraftOutput(craftAll = false) {
    const out = this.getCraftOutput();
    if (!out) return false;

    const consumeOneCraft = () => {
      for (let r = 0; r < this.craftSize; r++) {
        for (let c = 0; c < this.craftSize; c++) {
          const idx = r * 3 + c;
          const s = this.craftGrid[idx];
          if (s) {
            s.count--;
            if (s.count <= 0) this.craftGrid[idx] = null;
          }
        }
      }
    };

    if (craftAll) {
      let crafted = 0;
      while (crafted < 64) {
        const cur = this.getCraftOutput();
        if (!cur || cur.id !== out.id) break;
        if (!this.hasRoomFor(cur.id, cur.count)) break;
        this.addItem(cur.id, cur.count, 0);
        consumeOneCraft();
        crafted++;
      }
      return crafted > 0;
    }

    const maxStack = getDef(out.id).stackSize || MAX_STACK;
    if (!this.cursor) {
      this.cursor = { id: out.id, count: out.count, damage: 0 };
      consumeOneCraft();
      return true;
    }
    if (this.cursor.id === out.id && this.cursor.count + out.count <= maxStack) {
      this.cursor.count += out.count;
      consumeOneCraft();
      return true;
    }
    return false;
  }

  returnCraftGridToInventory(dropFn) {
    for (let i = 0; i < 9; i++) {
      const s = this.craftGrid[i];
      if (!s) continue;
      const added = this.addItem(s.id, s.count, s.damage || 0);
      if (added < s.count && dropFn) {
        dropFn(s.id, s.count - added);
      }
      this.craftGrid[i] = null;
    }
    if (this.cursor) {
      const added = this.addItem(this.cursor.id, this.cursor.count, this.cursor.damage || 0);
      if (added < this.cursor.count && dropFn) {
        dropFn(this.cursor.id, this.cursor.count - added);
      }
      this.cursor = null;
    }
  }

  handleSlotClick(containerArray, index, button = 0, shiftKey = false, shiftTargetArray = null) {
    const slot = containerArray[index];

    if (shiftKey && slot && shiftTargetArray) {
      const def = getDef(slot.id);
      const maxS = def.stackSize || MAX_STACK;
      // Try merge first, then empty
      if (maxS > 1) {
        for (let i = 0; i < shiftTargetArray.length && slot.count > 0; i++) {
          const ts = shiftTargetArray[i];
          if (ts && ts.id === slot.id && ts.count < maxS) {
            const take = Math.min(slot.count, maxS - ts.count);
            ts.count += take;
            slot.count -= take;
          }
        }
      }
      for (let i = 0; i < shiftTargetArray.length && slot.count > 0; i++) {
        if (!shiftTargetArray[i]) {
          const take = Math.min(slot.count, maxS);
          shiftTargetArray[i] = { id: slot.id, count: take, damage: slot.damage || 0 };
          slot.count -= take;
        }
      }
      if (slot.count <= 0) containerArray[index] = null;
      return;
    }

    if (button === 0) {
      if (!this.cursor && slot) {
        this.cursor = slot;
        containerArray[index] = null;
      } else if (this.cursor && !slot) {
        containerArray[index] = this.cursor;
        this.cursor = null;
      } else if (this.cursor && slot) {
        const maxS = getDef(slot.id).stackSize || MAX_STACK;
        if (slot.id === this.cursor.id && maxS > 1) {
          const move = Math.min(this.cursor.count, maxS - slot.count);
          slot.count += move;
          this.cursor.count -= move;
          if (this.cursor.count <= 0) this.cursor = null;
        } else {
          containerArray[index] = this.cursor;
          this.cursor = slot;
        }
      }
    } else if (button === 2) {
      if (!this.cursor && slot) {
        const half = Math.ceil(slot.count / 2);
        this.cursor = { id: slot.id, count: half, damage: slot.damage || 0 };
        slot.count -= half;
        if (slot.count <= 0) containerArray[index] = null;
      } else if (this.cursor && !slot) {
        containerArray[index] = { id: this.cursor.id, count: 1, damage: this.cursor.damage || 0 };
        this.cursor.count--;
        if (this.cursor.count <= 0) this.cursor = null;
      } else if (this.cursor && slot && slot.id === this.cursor.id) {
        const maxS = getDef(slot.id).stackSize || MAX_STACK;
        if (slot.count < maxS) {
          slot.count++;
          this.cursor.count--;
          if (this.cursor.count <= 0) this.cursor = null;
        }
      }
    }
  }

  /**
   * Tries to auto-fill a crafting recipe directly from the player's inventory into craftGrid.
   */
  tryAutoFillRecipe(recipe) {
    // Return current grid items back to inventory first
    this.returnCraftGridToInventory(null);
    const needed = new Map();
    const list = [];
    if (recipe.type === "shapeless") {
      for (let i = 0; i < recipe.ingredients.length; i++) {
        list.push({ idx: i, ing: recipe.ingredients[i] });
      }
    } else {
      const h = recipe.pattern.length;
      const w = recipe.pattern[0].length;
      if (h > this.craftSize || w > this.craftSize) return false;
      for (let r = 0; r < h; r++) {
        for (let c = 0; c < w; c++) {
          const ing = recipe.pattern[r][c];
          if (ing) list.push({ idx: r * 3 + c, ing });
        }
      }
    }

    // Resolve each ingredient from inventory
    const chosen = [];
    const tempCounts = new Map();
    for (const s of this.slots) {
      if (s) tempCounts.set(s.id, (tempCounts.get(s.id) || 0) + s.count);
    }

    for (const cell of list) {
      const opts = Array.isArray(cell.ing) ? cell.ing : [cell.ing];
      const matchId = opts.find((id) => (tempCounts.get(id) || 0) > 0);
      if (!matchId) return false;
      tempCounts.set(matchId, tempCounts.get(matchId) - 1);
      needed.set(matchId, (needed.get(matchId) || 0) + 1);
      chosen.push({ idx: cell.idx, id: matchId });
    }

    for (const [id, cnt] of needed.entries()) {
      this.consumeItem(id, cnt);
    }
    for (const item of chosen) {
      this.craftGrid[item.idx] = { id: item.id, count: 1, damage: 0 };
    }
    return true;
  }
}

export function tickFurnaceState(world, posKey, state, dt) {
  const [x, y, z] = posKey.split(",").map(Number);
  const smeltOut = state.input ? getSmeltResult(state.input.id) : null;
  const canCook =
    !!smeltOut &&
    (!state.output || (state.output.id === smeltOut && state.output.count < (getDef(smeltOut).stackSize || 64)));

  if (state.burnTime > 0) {
    state.burnTime = Math.max(0, state.burnTime - dt);
  }

  if (state.burnTime <= 0 && canCook && state.fuel) {
    const fuelDef = getDef(state.fuel.id);
    if (fuelDef.fuelTime > 0) {
      state.burnTime = fuelDef.fuelTime;
      state.burnMax = fuelDef.fuelTime;
      if (state.fuel.id === ITEM.LAVA_BUCKET) {
        state.fuel = { id: ITEM.BUCKET, count: 1, damage: 0 };
      } else {
        state.fuel.count--;
        if (state.fuel.count <= 0) state.fuel = null;
      }
    }
  }

  if (state.burnTime > 0 && canCook) {
    state.cookTime += dt;
    if (state.cookTime >= 4.5) {
      state.cookTime = 0;
      if (!state.output) state.output = { id: smeltOut, count: 1, damage: 0 };
      else state.output.count++;
      state.pendingXp = (state.pendingXp || 0) + 1;
      state.input.count--;
      if (state.input.count <= 0) state.input = null;
    }
  } else {
    state.cookTime = 0;
  }

  const curBlock = world.getBlock(x, y, z);
  const shouldLit = state.burnTime > 0;
  if (shouldLit && curBlock === BLOCK.FURNACE) {
    world.setBlock(x, y, z, BLOCK.LIT_FURNACE, world.getMeta(x, y, z));
  } else if (!shouldLit && curBlock === BLOCK.LIT_FURNACE) {
    world.setBlock(x, y, z, BLOCK.FURNACE, world.getMeta(x, y, z));
  }
}
