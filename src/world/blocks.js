import { BLOCK, ITEM, TOOL_TYPE, TIER, ARMOR_SLOT } from "../constants.js";

export const RENDER_TYPE = {
  NONE: "none",
  CUBE: "cube",
  CROSS: "cross",
  TORCH: "torch",
  LIQUID: "liquid",
  SLAB: "slab",
  DOOR: "door",
  LADDER: "ladder",
  CROP: "crop",
  CACTUS: "cactus",
  BED: "bed",
  STAIRS: "stairs",
  FENCE: "fence",
  PORTAL: "portal",
};

/**
 * Master registry of all block definitions (IDs 0..127) and item definitions (IDs 128+).
 */
export const REGISTRY = {};

function defBlock(id, props) {
  REGISTRY[id] = {
    id,
    isBlock: true,
    isItem: false,
    placeBlock: id,
    solid: true,
    opaque: true,
    transparent: false,
    liquid: false,
    climbable: false,
    replaceable: false,
    flammable: false,
    lightLevel: 0,
    lightOpacity: 15,
    renderType: RENDER_TYPE.CUBE,
    hardness: 1.0,
    toolType: TOOL_TYPE.NONE,
    minTier: TIER.HAND,
    soundGroup: "stone",
    stackSize: 64,
    fuelTime: 0,
    color: 0x888888,
    creative: true,
    ...props,
  };
}

function defItem(id, props) {
  REGISTRY[id] = {
    id,
    isBlock: false,
    isItem: true,
    placeBlock: null,
    stackSize: 64,
    fuelTime: 0,
    food: null,
    tool: null,
    color: 0xffffff,
    creative: true,
    ...props,
  };
}

// --- BLOCK DEFINITIONS ---
defBlock(BLOCK.AIR, {
  name: "Air",
  solid: false,
  opaque: false,
  transparent: true,
  replaceable: true,
  lightOpacity: 0,
  renderType: RENDER_TYPE.NONE,
  hardness: 0,
  creative: false,
});

defBlock(BLOCK.GRASS, {
  name: "Grass Block",
  hardness: 0.6,
  toolType: TOOL_TYPE.SHOVEL,
  soundGroup: "grass",
  color: 0x6aaa40,
  textures: { top: "grass_top", bottom: "dirt", side: "grass_side" },
  tintTop: true,
});

defBlock(BLOCK.DIRT, {
  name: "Dirt",
  hardness: 0.5,
  toolType: TOOL_TYPE.SHOVEL,
  soundGroup: "grass",
  color: 0x866043,
  textures: { all: "dirt" },
});

defBlock(BLOCK.STONE, {
  name: "Stone",
  hardness: 1.5,
  toolType: TOOL_TYPE.PICKAXE,
  minTier: TIER.WOOD,
  soundGroup: "stone",
  color: 0x7d7d7d,
  textures: { all: "stone" },
});

defBlock(BLOCK.COBBLESTONE, {
  name: "Cobblestone",
  hardness: 2.0,
  toolType: TOOL_TYPE.PICKAXE,
  minTier: TIER.WOOD,
  soundGroup: "stone",
  color: 0x7a7a7a,
  textures: { all: "cobblestone" },
});

defBlock(BLOCK.BEDROCK, {
  name: "Bedrock",
  hardness: -1,
  soundGroup: "stone",
  color: 0x333333,
  textures: { all: "bedrock" },
});

defBlock(BLOCK.SAND, {
  name: "Sand",
  hardness: 0.5,
  toolType: TOOL_TYPE.SHOVEL,
  soundGroup: "sand",
  gravity: true,
  color: 0xdbcfa3,
  textures: { all: "sand" },
});

defBlock(BLOCK.SANDSTONE, {
  name: "Sandstone",
  hardness: 0.8,
  toolType: TOOL_TYPE.PICKAXE,
  minTier: TIER.WOOD,
  soundGroup: "stone",
  color: 0xd8ca9a,
  textures: { top: "sandstone_top", bottom: "sandstone_bottom", side: "sandstone_side" },
});

defBlock(BLOCK.GRAVEL, {
  name: "Gravel",
  hardness: 0.6,
  toolType: TOOL_TYPE.SHOVEL,
  soundGroup: "gravel",
  gravity: true,
  color: 0x837e7c,
  textures: { all: "gravel" },
});

defBlock(BLOCK.CLAY, {
  name: "Clay",
  hardness: 0.6,
  toolType: TOOL_TYPE.SHOVEL,
  soundGroup: "gravel",
  color: 0x9aa4b2,
  textures: { all: "clay" },
});

defBlock(BLOCK.OAK_LOG, {
  name: "Oak Log",
  hardness: 2.0,
  toolType: TOOL_TYPE.AXE,
  soundGroup: "wood",
  flammable: true,
  fuelTime: 15,
  color: 0x6b5130,
  textures: { top: "oak_log_top", bottom: "oak_log_top", side: "oak_log_side" },
});

defBlock(BLOCK.OAK_PLANKS, {
  name: "Oak Planks",
  hardness: 2.0,
  toolType: TOOL_TYPE.AXE,
  soundGroup: "wood",
  flammable: true,
  fuelTime: 15,
  color: 0xa2824e,
  textures: { all: "oak_planks" },
});

defBlock(BLOCK.OAK_LEAVES, {
  name: "Oak Leaves",
  opaque: false,
  transparent: true,
  lightOpacity: 1,
  hardness: 0.2,
  toolType: TOOL_TYPE.HOE,
  soundGroup: "leaves",
  flammable: true,
  color: 0x458b2c,
  textures: { all: "oak_leaves" },
});

defBlock(BLOCK.BIRCH_LOG, {
  name: "Birch Log",
  hardness: 2.0,
  toolType: TOOL_TYPE.AXE,
  soundGroup: "wood",
  flammable: true,
  fuelTime: 15,
  color: 0xd7d3cb,
  textures: { top: "birch_log_top", bottom: "birch_log_top", side: "birch_log_side" },
});

defBlock(BLOCK.BIRCH_PLANKS, {
  name: "Birch Planks",
  hardness: 2.0,
  toolType: TOOL_TYPE.AXE,
  soundGroup: "wood",
  flammable: true,
  fuelTime: 15,
  color: 0xc5b47e,
  textures: { all: "birch_planks" },
});

defBlock(BLOCK.BIRCH_LEAVES, {
  name: "Birch Leaves",
  opaque: false,
  transparent: true,
  lightOpacity: 1,
  hardness: 0.2,
  toolType: TOOL_TYPE.HOE,
  soundGroup: "leaves",
  flammable: true,
  color: 0x5c9e3d,
  textures: { all: "birch_leaves" },
});

defBlock(BLOCK.SPRUCE_LOG, {
  name: "Spruce Log",
  hardness: 2.0,
  toolType: TOOL_TYPE.AXE,
  soundGroup: "wood",
  flammable: true,
  fuelTime: 15,
  color: 0x3b2714,
  textures: { top: "spruce_log_top", bottom: "spruce_log_top", side: "spruce_log_side" },
});

defBlock(BLOCK.SPRUCE_PLANKS, {
  name: "Spruce Planks",
  hardness: 2.0,
  toolType: TOOL_TYPE.AXE,
  soundGroup: "wood",
  flammable: true,
  fuelTime: 15,
  color: 0x6d4e2e,
  textures: { all: "spruce_planks" },
});

defBlock(BLOCK.SPRUCE_LEAVES, {
  name: "Spruce Leaves",
  opaque: false,
  transparent: true,
  lightOpacity: 1,
  hardness: 0.2,
  toolType: TOOL_TYPE.HOE,
  soundGroup: "leaves",
  flammable: true,
  color: 0x2e5b37,
  textures: { all: "spruce_leaves" },
});

defBlock(BLOCK.COAL_ORE, {
  name: "Coal Ore",
  hardness: 3.0,
  toolType: TOOL_TYPE.PICKAXE,
  minTier: TIER.WOOD,
  soundGroup: "stone",
  color: 0x555555,
  textures: { all: "coal_ore" },
});

defBlock(BLOCK.IRON_ORE, {
  name: "Iron Ore",
  hardness: 3.0,
  toolType: TOOL_TYPE.PICKAXE,
  minTier: TIER.STONE,
  soundGroup: "stone",
  color: 0xb68d75,
  textures: { all: "iron_ore" },
});

defBlock(BLOCK.GOLD_ORE, {
  name: "Gold Ore",
  hardness: 3.0,
  toolType: TOOL_TYPE.PICKAXE,
  minTier: TIER.IRON,
  soundGroup: "stone",
  color: 0xf4cf48,
  textures: { all: "gold_ore" },
});

defBlock(BLOCK.DIAMOND_ORE, {
  name: "Diamond Ore",
  hardness: 3.0,
  toolType: TOOL_TYPE.PICKAXE,
  minTier: TIER.IRON,
  soundGroup: "stone",
  color: 0x5de6db,
  textures: { all: "diamond_ore" },
});

defBlock(BLOCK.REDSTONE_ORE, {
  name: "Redstone Ore",
  hardness: 3.0,
  toolType: TOOL_TYPE.PICKAXE,
  minTier: TIER.IRON,
  lightLevel: 5,
  soundGroup: "stone",
  color: 0xc22222,
  textures: { all: "redstone_ore" },
});

defBlock(BLOCK.GLASS, {
  name: "Glass",
  opaque: false,
  transparent: true,
  lightOpacity: 0,
  hardness: 0.3,
  soundGroup: "glass",
  color: 0xc8e6ff,
  textures: { all: "glass" },
});

defBlock(BLOCK.WATER, {
  name: "Water",
  solid: false,
  opaque: false,
  transparent: true,
  liquid: true,
  replaceable: true,
  lightOpacity: 2,
  renderType: RENDER_TYPE.LIQUID,
  hardness: -1,
  soundGroup: "water",
  color: 0x3377ee,
  textures: { all: "water" },
  creative: false,
});

defBlock(BLOCK.LAVA, {
  name: "Lava",
  solid: false,
  opaque: false,
  transparent: true,
  liquid: true,
  replaceable: true,
  lightLevel: 15,
  lightOpacity: 1,
  renderType: RENDER_TYPE.LIQUID,
  hardness: -1,
  soundGroup: "water",
  color: 0xee5511,
  textures: { all: "lava" },
  creative: false,
});

defBlock(BLOCK.OBSIDIAN, {
  name: "Obsidian",
  hardness: 12.0,
  toolType: TOOL_TYPE.PICKAXE,
  minTier: TIER.DIAMOND,
  soundGroup: "stone",
  color: 0x1b122b,
  textures: { all: "obsidian" },
});

defBlock(BLOCK.CRAFTING_TABLE, {
  name: "Crafting Table",
  hardness: 2.5,
  toolType: TOOL_TYPE.AXE,
  soundGroup: "wood",
  interactable: true,
  fuelTime: 15,
  color: 0x9c6e42,
  textures: {
    top: "crafting_top",
    bottom: "oak_planks",
    front: "crafting_front",
    side: "crafting_side",
  },
});

defBlock(BLOCK.FURNACE, {
  name: "Furnace",
  hardness: 3.5,
  toolType: TOOL_TYPE.PICKAXE,
  minTier: TIER.WOOD,
  soundGroup: "stone",
  interactable: true,
  color: 0x6f6f6f,
  textures: {
    top: "furnace_top",
    bottom: "furnace_top",
    front: "furnace_front",
    side: "furnace_side",
  },
});

defBlock(BLOCK.LIT_FURNACE, {
  name: "Lit Furnace",
  hardness: 3.5,
  toolType: TOOL_TYPE.PICKAXE,
  minTier: TIER.WOOD,
  lightLevel: 13,
  soundGroup: "stone",
  interactable: true,
  creative: false,
  color: 0xee8833,
  textures: {
    top: "furnace_top",
    bottom: "furnace_top",
    front: "furnace_front_lit",
    side: "furnace_side",
  },
});

defBlock(BLOCK.CHEST, {
  name: "Chest",
  hardness: 2.5,
  toolType: TOOL_TYPE.AXE,
  soundGroup: "wood",
  interactable: true,
  fuelTime: 15,
  color: 0x9f7034,
  textures: {
    top: "chest_top",
    bottom: "chest_top",
    front: "chest_front",
    side: "chest_side",
  },
});

defBlock(BLOCK.TORCH, {
  name: "Torch",
  solid: false,
  opaque: false,
  transparent: true,
  lightLevel: 14,
  lightOpacity: 0,
  renderType: RENDER_TYPE.TORCH,
  hardness: 0.05,
  soundGroup: "wood",
  color: 0xffcc44,
  textures: { all: "torch" },
});

defBlock(BLOCK.GLOWSTONE, {
  name: "Glowstone",
  lightLevel: 15,
  hardness: 0.3,
  soundGroup: "glass",
  color: 0xf9d878,
  textures: { all: "glowstone" },
});

defBlock(BLOCK.TNT, {
  name: "TNT",
  hardness: 0.1,
  soundGroup: "grass",
  interactable: true,
  flammable: true,
  color: 0xdb4437,
  textures: { top: "tnt_top", bottom: "tnt_bottom", side: "tnt_side" },
});

defBlock(BLOCK.BRICKS, {
  name: "Bricks",
  hardness: 2.0,
  toolType: TOOL_TYPE.PICKAXE,
  minTier: TIER.WOOD,
  soundGroup: "stone",
  color: 0x9b4d3e,
  textures: { all: "bricks" },
});

defBlock(BLOCK.BOOKSHELF, {
  name: "Bookshelf",
  hardness: 1.5,
  toolType: TOOL_TYPE.AXE,
  soundGroup: "wood",
  flammable: true,
  fuelTime: 15,
  color: 0x9c7244,
  textures: { top: "oak_planks", bottom: "oak_planks", side: "bookshelf" },
});

defBlock(BLOCK.SNOW, {
  name: "Snow Block",
  hardness: 0.3,
  toolType: TOOL_TYPE.SHOVEL,
  soundGroup: "snow",
  color: 0xf4f9fc,
  textures: { all: "snow" },
});

defBlock(BLOCK.ICE, {
  name: "Ice",
  opaque: false,
  transparent: true,
  lightOpacity: 2,
  slippery: true,
  hardness: 0.5,
  toolType: TOOL_TYPE.PICKAXE,
  soundGroup: "glass",
  color: 0x99ccff,
  textures: { all: "ice" },
});

defBlock(BLOCK.CACTUS, {
  name: "Cactus",
  opaque: false,
  transparent: true,
  lightOpacity: 0,
  renderType: RENDER_TYPE.CACTUS,
  hardness: 0.4,
  soundGroup: "cloth",
  damage: 1,
  color: 0x45802b,
  textures: { top: "cactus_top", bottom: "cactus_bottom", side: "cactus_side" },
});

defBlock(BLOCK.SUGAR_CANE, {
  name: "Sugar Cane",
  solid: false,
  opaque: false,
  transparent: true,
  lightOpacity: 0,
  renderType: RENDER_TYPE.CROSS,
  hardness: 0.05,
  soundGroup: "grass",
  color: 0x82b84a,
  textures: { all: "sugar_cane" },
});

defBlock(BLOCK.TALL_GRASS, {
  name: "Tall Grass",
  solid: false,
  opaque: false,
  transparent: true,
  replaceable: true,
  lightOpacity: 0,
  renderType: RENDER_TYPE.CROSS,
  hardness: 0.05,
  soundGroup: "grass",
  color: 0x5c9b38,
  textures: { all: "tall_grass" },
});

defBlock(BLOCK.POPPY, {
  name: "Poppy",
  solid: false,
  opaque: false,
  transparent: true,
  lightOpacity: 0,
  renderType: RENDER_TYPE.CROSS,
  hardness: 0.05,
  soundGroup: "grass",
  color: 0xd93025,
  textures: { all: "poppy" },
});

defBlock(BLOCK.DANDELION, {
  name: "Dandelion",
  solid: false,
  opaque: false,
  transparent: true,
  lightOpacity: 0,
  renderType: RENDER_TYPE.CROSS,
  hardness: 0.05,
  soundGroup: "grass",
  color: 0xf4d03f,
  textures: { all: "dandelion" },
});

defBlock(BLOCK.OAK_SAPLING, {
  name: "Oak Sapling",
  solid: false,
  opaque: false,
  transparent: true,
  lightOpacity: 0,
  renderType: RENDER_TYPE.CROSS,
  hardness: 0.05,
  soundGroup: "grass",
  fuelTime: 5,
  color: 0x5e9032,
  textures: { all: "oak_sapling" },
});

defBlock(BLOCK.FARMLAND, {
  name: "Farmland",
  hardness: 0.6,
  toolType: TOOL_TYPE.SHOVEL,
  soundGroup: "grass",
  color: 0x593a22,
  textures: { top: "farmland_wet", bottom: "dirt", side: "dirt" },
  creative: false,
});

defBlock(BLOCK.WHEAT_CROP, {
  name: "Wheat Crop",
  solid: false,
  opaque: false,
  transparent: true,
  lightOpacity: 0,
  renderType: RENDER_TYPE.CROP,
  hardness: 0.05,
  soundGroup: "grass",
  color: 0xd0b850,
  textures: { all: "wheat_stage_7" },
  creative: false,
});

defBlock(BLOCK.LADDER, {
  name: "Ladder",
  solid: false,
  opaque: false,
  transparent: true,
  climbable: true,
  lightOpacity: 0,
  renderType: RENDER_TYPE.LADDER,
  hardness: 0.4,
  toolType: TOOL_TYPE.AXE,
  soundGroup: "wood",
  fuelTime: 15,
  color: 0x9b7444,
  textures: { all: "ladder" },
});

defBlock(BLOCK.DOOR_BOTTOM, {
  name: "Oak Door",
  opaque: false,
  transparent: true,
  lightOpacity: 0,
  renderType: RENDER_TYPE.DOOR,
  hardness: 3.0,
  toolType: TOOL_TYPE.AXE,
  soundGroup: "wood",
  interactable: true,
  creative: false,
  color: 0x9c7244,
  textures: { all: "door_bottom" },
});

defBlock(BLOCK.DOOR_TOP, {
  name: "Oak Door Top",
  opaque: false,
  transparent: true,
  lightOpacity: 0,
  renderType: RENDER_TYPE.DOOR,
  hardness: 3.0,
  toolType: TOOL_TYPE.AXE,
  soundGroup: "wood",
  interactable: true,
  creative: false,
  color: 0x9c7244,
  textures: { all: "door_top" },
});

defBlock(BLOCK.WOOL_WHITE, {
  name: "White Wool",
  hardness: 0.8,
  soundGroup: "cloth",
  flammable: true,
  fuelTime: 5,
  color: 0xeeeeee,
  textures: { all: "wool_white" },
});

defBlock(BLOCK.WOOL_RED, {
  name: "Red Wool",
  hardness: 0.8,
  soundGroup: "cloth",
  flammable: true,
  fuelTime: 5,
  color: 0xc0392b,
  textures: { all: "wool_red" },
});

defBlock(BLOCK.WOOL_BLUE, {
  name: "Blue Wool",
  hardness: 0.8,
  soundGroup: "cloth",
  flammable: true,
  fuelTime: 5,
  color: 0x2e5cb8,
  textures: { all: "wool_blue" },
});

defBlock(BLOCK.WOOL_YELLOW, {
  name: "Yellow Wool",
  hardness: 0.8,
  soundGroup: "cloth",
  flammable: true,
  fuelTime: 5,
  color: 0xf1c40f,
  textures: { all: "wool_yellow" },
});

defBlock(BLOCK.WOOL_GREEN, {
  name: "Green Wool",
  hardness: 0.8,
  soundGroup: "cloth",
  flammable: true,
  fuelTime: 5,
  color: 0x3b8c32,
  textures: { all: "wool_green" },
});

defBlock(BLOCK.IRON_BLOCK, {
  name: "Block of Iron",
  hardness: 5.0,
  toolType: TOOL_TYPE.PICKAXE,
  minTier: TIER.STONE,
  soundGroup: "stone",
  color: 0xd8d8d8,
  textures: { all: "iron_block" },
});

defBlock(BLOCK.GOLD_BLOCK, {
  name: "Block of Gold",
  hardness: 3.0,
  toolType: TOOL_TYPE.PICKAXE,
  minTier: TIER.IRON,
  soundGroup: "stone",
  color: 0xf7d046,
  textures: { all: "gold_block" },
});

defBlock(BLOCK.DIAMOND_BLOCK, {
  name: "Block of Diamond",
  hardness: 5.0,
  toolType: TOOL_TYPE.PICKAXE,
  minTier: TIER.IRON,
  soundGroup: "stone",
  color: 0x62ede2,
  textures: { all: "diamond_block" },
});

defBlock(BLOCK.COAL_BLOCK, {
  name: "Block of Coal",
  hardness: 5.0,
  toolType: TOOL_TYPE.PICKAXE,
  minTier: TIER.WOOD,
  soundGroup: "stone",
  fuelTime: 800,
  color: 0x222222,
  textures: { all: "coal_block" },
});

defBlock(BLOCK.OAK_SLAB, {
  name: "Oak Slab",
  opaque: false,
  transparent: true,
  lightOpacity: 0,
  renderType: RENDER_TYPE.SLAB,
  hardness: 2.0,
  toolType: TOOL_TYPE.AXE,
  soundGroup: "wood",
  fuelTime: 7.5,
  color: 0xa2824e,
  textures: { all: "oak_planks" },
});

defBlock(BLOCK.COBBLE_SLAB, {
  name: "Cobblestone Slab",
  opaque: false,
  transparent: true,
  lightOpacity: 0,
  renderType: RENDER_TYPE.SLAB,
  hardness: 2.0,
  toolType: TOOL_TYPE.PICKAXE,
  minTier: TIER.WOOD,
  soundGroup: "stone",
  color: 0x7a7a7a,
  textures: { all: "cobblestone" },
});

defBlock(BLOCK.DEAD_BUSH, {
  name: "Dead Bush",
  solid: false,
  opaque: false,
  transparent: true,
  replaceable: true,
  lightOpacity: 0,
  renderType: RENDER_TYPE.CROSS,
  hardness: 0.05,
  soundGroup: "grass",
  color: 0x8f6b3a,
  textures: { all: "dead_bush" },
});

defBlock(BLOCK.PUMPKIN, {
  name: "Pumpkin",
  hardness: 1.0,
  toolType: TOOL_TYPE.AXE,
  soundGroup: "wood",
  color: 0xd87f24,
  textures: { top: "pumpkin_top", bottom: "pumpkin_top", front: "pumpkin_face", side: "pumpkin_side" },
});

defBlock(BLOCK.JACK_O_LANTERN, {
  name: "Jack o'Lantern",
  hardness: 1.0,
  toolType: TOOL_TYPE.AXE,
  lightLevel: 15,
  soundGroup: "wood",
  color: 0xf4a922,
  textures: { top: "pumpkin_top", bottom: "pumpkin_top", front: "pumpkin_lit", side: "pumpkin_side" },
});

defBlock(BLOCK.MOSSY_COBBLE, {
  name: "Mossy Cobblestone",
  hardness: 2.0,
  toolType: TOOL_TYPE.PICKAXE,
  minTier: TIER.WOOD,
  soundGroup: "stone",
  color: 0x5d7a55,
  textures: { all: "mossy_cobble" },
});

defBlock(BLOCK.BED_FOOT, {
  name: "Bed",
  opaque: false,
  transparent: true,
  lightOpacity: 0,
  renderType: RENDER_TYPE.BED,
  hardness: 0.2,
  soundGroup: "wood",
  interactable: true,
  creative: false,
  color: 0xc0392b,
  textures: { top: "bed_foot_top", bottom: "oak_planks", side: "bed_side" },
});

defBlock(BLOCK.BED_HEAD, {
  name: "Bed Head",
  opaque: false,
  transparent: true,
  lightOpacity: 0,
  renderType: RENDER_TYPE.BED,
  hardness: 0.2,
  soundGroup: "wood",
  interactable: true,
  creative: false,
  color: 0xeeeeee,
  textures: { top: "bed_head_top", bottom: "oak_planks", side: "bed_side" },
});

defBlock(BLOCK.OAK_STAIRS, {
  name: "Oak Stairs",
  opaque: false,
  transparent: true,
  lightOpacity: 0,
  renderType: RENDER_TYPE.STAIRS,
  hardness: 2.0,
  toolType: TOOL_TYPE.AXE,
  soundGroup: "wood",
  fuelTime: 15,
  color: 0xa2824e,
  textures: { all: "oak_planks" },
});

defBlock(BLOCK.COBBLE_STAIRS, {
  name: "Cobblestone Stairs",
  opaque: false,
  transparent: true,
  lightOpacity: 0,
  renderType: RENDER_TYPE.STAIRS,
  hardness: 2.0,
  toolType: TOOL_TYPE.PICKAXE,
  minTier: TIER.WOOD,
  soundGroup: "stone",
  color: 0x7a7a7a,
  textures: { all: "cobblestone" },
});

defBlock(BLOCK.OAK_FENCE, {
  name: "Oak Fence",
  opaque: false,
  transparent: true,
  lightOpacity: 0,
  renderType: RENDER_TYPE.FENCE,
  hardness: 2.0,
  toolType: TOOL_TYPE.AXE,
  soundGroup: "wood",
  fuelTime: 15,
  color: 0xa2824e,
  textures: { all: "oak_planks" },
});

defBlock(BLOCK.NETHERRACK, {
  name: "Netherrack",
  hardness: 0.4,
  toolType: TOOL_TYPE.PICKAXE,
  minTier: TIER.WOOD,
  soundGroup: "stone",
  color: 0x723232,
  textures: { all: "netherrack" },
});

defBlock(BLOCK.SOUL_SAND, {
  name: "Soul Sand",
  hardness: 0.5,
  toolType: TOOL_TYPE.SHOVEL,
  soundGroup: "sand",
  color: 0x4f3b2e,
  textures: { all: "soul_sand" },
});

defBlock(BLOCK.NETHER_QUARTZ_ORE, {
  name: "Nether Quartz Ore",
  hardness: 3.0,
  toolType: TOOL_TYPE.PICKAXE,
  minTier: TIER.WOOD,
  soundGroup: "stone",
  color: 0xb84c4c,
  textures: { all: "nether_quartz_ore" },
});

defBlock(BLOCK.QUARTZ_BLOCK, {
  name: "Block of Quartz",
  hardness: 0.8,
  toolType: TOOL_TYPE.PICKAXE,
  minTier: TIER.WOOD,
  soundGroup: "stone",
  color: 0xeee9e0,
  textures: { all: "quartz_block" },
});

defBlock(BLOCK.NETHER_BRICKS, {
  name: "Nether Bricks",
  hardness: 2.0,
  toolType: TOOL_TYPE.PICKAXE,
  minTier: TIER.WOOD,
  soundGroup: "stone",
  color: 0x3b1b20,
  textures: { all: "nether_bricks" },
});

defBlock(BLOCK.NETHER_PORTAL, {
  name: "Nether Portal",
  solid: false,
  opaque: false,
  transparent: true,
  lightLevel: 11,
  lightOpacity: 0,
  renderType: RENDER_TYPE.PORTAL,
  hardness: -1,
  soundGroup: "glass",
  creative: false,
  color: 0x9b36e8,
  textures: { all: "nether_portal" },
});

// --- ITEM DEFINITIONS ---
defItem(ITEM.STICK, { name: "Stick", fuelTime: 5, sprite: "stick", color: 0x8a6436 });
defItem(ITEM.COAL, { name: "Coal", fuelTime: 80, sprite: "coal", color: 0x222222 });
defItem(ITEM.IRON_INGOT, { name: "Iron Ingot", sprite: "iron_ingot", color: 0xd8d8d8 });
defItem(ITEM.GOLD_INGOT, { name: "Gold Ingot", sprite: "gold_ingot", color: 0xf4cf48 });
defItem(ITEM.DIAMOND, { name: "Diamond", sprite: "diamond", color: 0x5de6db });
defItem(ITEM.REDSTONE, { name: "Redstone Dust", sprite: "redstone", color: 0xcc2222 });
defItem(ITEM.FLINT, { name: "Flint", sprite: "flint", color: 0x3b3b3b });
defItem(ITEM.CLAY_BALL, { name: "Clay Ball", sprite: "clay_ball", color: 0x9aa4b2 });
defItem(ITEM.BRICK, { name: "Brick", sprite: "brick", color: 0x9b4d3e });
defItem(ITEM.PAPER, { name: "Paper", sprite: "paper", color: 0xf0f0e8 });
defItem(ITEM.BOOK, { name: "Book", sprite: "book", color: 0x7b4e2b });
defItem(ITEM.GUNPOWDER, { name: "Gunpowder", sprite: "gunpowder", color: 0x626262 });
defItem(ITEM.BONE, { name: "Bone", sprite: "bone", color: 0xe6e2d0 });
defItem(ITEM.ARROW, { name: "Arrow", sprite: "arrow", color: 0x8a6436 });
defItem(ITEM.LEATHER, { name: "Leather", sprite: "leather", color: 0x8b4a26 });
defItem(ITEM.WHEAT_SEEDS, { name: "Wheat Seeds", placeBlock: BLOCK.WHEAT_CROP, sprite: "wheat_seeds", color: 0x7da442 });
defItem(ITEM.WHEAT, { name: "Wheat", sprite: "wheat", color: 0xdcc050 });
defItem(ITEM.STRING, { name: "String", sprite: "string", color: 0xeaeaea });
defItem(ITEM.OAK_DOOR_ITEM, { name: "Oak Door", placeBlock: BLOCK.DOOR_BOTTOM, sprite: "oak_door_item", color: 0x9c7244 });
defItem(ITEM.BED_ITEM, { name: "Red Bed", stackSize: 1, placeBlock: BLOCK.BED_FOOT, sprite: "bed_item", color: 0xc0392b });
defItem(ITEM.BONEMEAL, { name: "Bone Meal", sprite: "bonemeal", color: 0xf0eee8 });
defItem(ITEM.FEATHER, { name: "Feather", sprite: "feather", color: 0xf4f4f4 });
defItem(ITEM.ENDER_PEARL, { name: "Ender Pearl", stackSize: 16, sprite: "ender_pearl", color: 0x1e8c7a });
defItem(ITEM.QUARTZ, { name: "Nether Quartz", sprite: "quartz", color: 0xeee9e0 });
defItem(ITEM.SHEARS, {
  name: "Shears",
  stackSize: 1,
  sprite: "shears",
  tool: { type: TOOL_TYPE.SHEARS, tier: TIER.IRON, speed: 5, durability: 238, damage: 1 },
  color: 0xc8ccd0,
});

// Foods
defItem(ITEM.BREAD, { name: "Bread", sprite: "bread", food: { hunger: 5, saturation: 6 }, color: 0xc28a40 });
defItem(ITEM.APPLE, { name: "Apple", sprite: "apple", food: { hunger: 4, saturation: 2.4 }, color: 0xd92b2b });
defItem(ITEM.RAW_PORKCHOP, { name: "Raw Porkchop", sprite: "raw_porkchop", food: { hunger: 3, saturation: 1.8 }, color: 0xe68d89 });
defItem(ITEM.COOKED_PORKCHOP, { name: "Cooked Porkchop", sprite: "cooked_porkchop", food: { hunger: 8, saturation: 12.8 }, color: 0xb97a52 });
defItem(ITEM.RAW_BEEF, { name: "Raw Beef", sprite: "raw_beef", food: { hunger: 3, saturation: 1.8 }, color: 0xc44845 });
defItem(ITEM.STEAK, { name: "Steak", sprite: "steak", food: { hunger: 8, saturation: 12.8 }, color: 0x78432b });
defItem(ITEM.RAW_CHICKEN, { name: "Raw Chicken", sprite: "raw_chicken", food: { hunger: 2, saturation: 1.2 }, color: 0xf0c2b8 });
defItem(ITEM.COOKED_CHICKEN, { name: "Cooked Chicken", sprite: "cooked_chicken", food: { hunger: 6, saturation: 7.2 }, color: 0xc98242 });
defItem(ITEM.ROTTEN_FLESH, { name: "Rotten Flesh", sprite: "rotten_flesh", food: { hunger: 4, saturation: 0.8 }, color: 0x766134 });

// Utility items
defItem(ITEM.FLINT_AND_STEEL, {
  name: "Flint and Steel",
  stackSize: 1,
  sprite: "flint_and_steel",
  tool: { type: TOOL_TYPE.FLINT_AND_STEEL, tier: TIER.IRON, speed: 1, durability: 64, damage: 1 },
  color: 0x999999,
});
defItem(ITEM.BUCKET, { name: "Bucket", stackSize: 16, sprite: "bucket", color: 0xb8c0c8 });
defItem(ITEM.WATER_BUCKET, { name: "Water Bucket", stackSize: 1, sprite: "water_bucket", color: 0x3377ee });
defItem(ITEM.LAVA_BUCKET, { name: "Lava Bucket", stackSize: 1, fuelTime: 1000, sprite: "lava_bucket", color: 0xee5511 });
defItem(ITEM.BOW, {
  name: "Bow",
  stackSize: 1,
  sprite: "bow",
  tool: { type: TOOL_TYPE.BOW, tier: TIER.WOOD, speed: 1, durability: 384, damage: 2 },
  color: 0x8a6436,
});

// Tools across 4 tiers
const TOOL_TIERS = [
  { prefix: "Wood", label: "Wooden", tier: TIER.WOOD, speed: 2, durability: 59, baseDmg: 4, ids: [ITEM.WOOD_PICKAXE, ITEM.WOOD_AXE, ITEM.WOOD_SHOVEL, ITEM.WOOD_SWORD, ITEM.WOOD_HOE], color: 0xa2824e },
  { prefix: "Stone", label: "Stone", tier: TIER.STONE, speed: 4, durability: 131, baseDmg: 5, ids: [ITEM.STONE_PICKAXE, ITEM.STONE_AXE, ITEM.STONE_SHOVEL, ITEM.STONE_SWORD, ITEM.STONE_HOE], color: 0x8a8a8a },
  { prefix: "Iron", label: "Iron", tier: TIER.IRON, speed: 6, durability: 250, baseDmg: 6, ids: [ITEM.IRON_PICKAXE, ITEM.IRON_AXE, ITEM.IRON_SHOVEL, ITEM.IRON_SWORD, ITEM.IRON_HOE], color: 0xd8d8d8 },
  { prefix: "Diamond", label: "Diamond", tier: TIER.DIAMOND, speed: 8, durability: 1561, baseDmg: 7, ids: [ITEM.DIAMOND_PICKAXE, ITEM.DIAMOND_AXE, ITEM.DIAMOND_SHOVEL, ITEM.DIAMOND_SWORD, ITEM.DIAMOND_HOE], color: 0x4ae5d8 },
];

for (const t of TOOL_TIERS) {
  const [pick, axe, shovel, sword, hoe] = t.ids;
  const key = t.prefix.toLowerCase();
  defItem(pick, {
    name: `${t.label} Pickaxe`,
    stackSize: 1,
    sprite: `${key}_pickaxe`,
    color: t.color,
    tool: { type: TOOL_TYPE.PICKAXE, tier: t.tier, speed: t.speed, durability: t.durability, damage: Math.max(2, t.baseDmg - 2) },
  });
  defItem(axe, {
    name: `${t.label} Axe`,
    stackSize: 1,
    sprite: `${key}_axe`,
    color: t.color,
    tool: { type: TOOL_TYPE.AXE, tier: t.tier, speed: t.speed, durability: t.durability, damage: t.baseDmg + 1 },
  });
  defItem(shovel, {
    name: `${t.label} Shovel`,
    stackSize: 1,
    sprite: `${key}_shovel`,
    color: t.color,
    tool: { type: TOOL_TYPE.SHOVEL, tier: t.tier, speed: t.speed, durability: t.durability, damage: Math.max(1.5, t.baseDmg - 2.5) },
  });
  defItem(sword, {
    name: `${t.label} Sword`,
    stackSize: 1,
    sprite: `${key}_sword`,
    color: t.color,
    tool: { type: TOOL_TYPE.SWORD, tier: t.tier, speed: 1.5, durability: t.durability, damage: t.baseDmg },
  });
  defItem(hoe, {
    name: `${t.label} Hoe`,
    stackSize: 1,
    sprite: `${key}_hoe`,
    color: t.color,
    tool: { type: TOOL_TYPE.HOE, tier: t.tier, speed: t.speed, durability: t.durability, damage: 1 },
  });
}

// Armor sets (Leather, Iron, Diamond)
const ARMOR_TIERS = [
  {
    key: "leather",
    label: "Leather",
    color: 0x8f522a,
    durability: [55, 80, 75, 65],
    defense: [1, 3, 2, 1],
    ids: [ITEM.LEATHER_HELMET, ITEM.LEATHER_CHESTPLATE, ITEM.LEATHER_LEGGINGS, ITEM.LEATHER_BOOTS],
  },
  {
    key: "iron",
    label: "Iron",
    color: 0xd8dce0,
    durability: [165, 240, 225, 195],
    defense: [2, 6, 5, 2],
    ids: [ITEM.IRON_HELMET, ITEM.IRON_CHESTPLATE, ITEM.IRON_LEGGINGS, ITEM.IRON_BOOTS],
  },
  {
    key: "diamond",
    label: "Diamond",
    color: 0x4ae5d8,
    durability: [363, 528, 495, 429],
    defense: [3, 8, 6, 3],
    ids: [ITEM.DIAMOND_HELMET, ITEM.DIAMOND_CHESTPLATE, ITEM.DIAMOND_LEGGINGS, ITEM.DIAMOND_BOOTS],
  },
];

const ARMOR_NAMES = ["Helmet", "Chestplate", "Leggings", "Boots"];
const ARMOR_KEYS = ["helmet", "chestplate", "leggings", "boots"];
const ARMOR_SLOTS = [ARMOR_SLOT.HELMET, ARMOR_SLOT.CHESTPLATE, ARMOR_SLOT.LEGGINGS, ARMOR_SLOT.BOOTS];

for (const tier of ARMOR_TIERS) {
  for (let i = 0; i < 4; i++) {
    defItem(tier.ids[i], {
      name: `${tier.label} ${ARMOR_NAMES[i]}`,
      stackSize: 1,
      sprite: `${tier.key}_${ARMOR_KEYS[i]}`,
      color: tier.color,
      armor: {
        slot: ARMOR_SLOTS[i],
        defense: tier.defense[i],
        durability: tier.durability[i],
        color: tier.color,
      },
    });
  }
}

export function getDef(id) {
  return REGISTRY[id] || REGISTRY[BLOCK.AIR];
}

export function isSolid(id) {
  return !!getDef(id).solid;
}

export function isOpaque(id) {
  return !!getDef(id).opaque;
}

export function isReplaceable(id) {
  return !!getDef(id).replaceable;
}

export function isLiquid(id) {
  return !!getDef(id).liquid;
}

export function getLightEmission(id) {
  return getDef(id).lightLevel || 0;
}

export function getLightOpacity(id) {
  const op = getDef(id).lightOpacity;
  return op !== undefined ? op : 15;
}

/**
 * Compute mining duration in seconds for breaking blockId with heldItemId.
 * Matches Minecraft's core formula: hardness * 1.5 (if can harvest) or hardness * 5 (if wrong tier),
 * divided by tool speed multiplier if matching tool type.
 */
export function getMiningSeconds(blockId, heldItemId, inWater = false, onGround = true) {
  const b = getDef(blockId);
  if (b.hardness < 0) return Infinity;
  if (b.hardness === 0) return 0;

  const held = heldItemId ? getDef(heldItemId) : null;
  const tool = held?.tool || null;

  let canHarvest = b.minTier === TIER.HAND;
  let speedMult = 1;

  if (tool && b.toolType !== TOOL_TYPE.NONE && tool.type === b.toolType) {
    speedMult = tool.speed;
    if (tool.tier >= b.minTier) canHarvest = true;
  } else if (tool && tool.type === TOOL_TYPE.SWORD && b.id === BLOCK.OAK_LEAVES) {
    speedMult = 1.5;
  }

  let time = b.hardness * (canHarvest ? 1.5 : 5.0);
  time /= speedMult;
  if (inWater) time *= 5;
  if (!onGround) time *= 5;
  return Math.max(0.05, time);
}

/**
 * Returns array of { id, count } drops when blockId is broken by heldItemId in survival.
 */
export function getBlockDrops(blockId, meta = 0, heldItemId = 0, rand = Math.random) {
  const b = getDef(blockId);
  const held = heldItemId ? getDef(heldItemId) : null;
  const tool = held?.tool || null;

  const canHarvest =
    b.minTier === TIER.HAND ||
    (tool && tool.type === b.toolType && tool.tier >= b.minTier);

  if (!canHarvest) return [];

  switch (blockId) {
    case BLOCK.GRASS:
      return [{ id: BLOCK.DIRT, count: 1 }];
    case BLOCK.STONE:
      return [{ id: BLOCK.COBBLESTONE, count: 1 }];
    case BLOCK.COAL_ORE:
      return [{ id: ITEM.COAL, count: 1 }];
    case BLOCK.DIAMOND_ORE:
      return [{ id: ITEM.DIAMOND, count: 1 }];
    case BLOCK.NETHER_QUARTZ_ORE:
      return [{ id: ITEM.QUARTZ, count: 1 }];
    case BLOCK.NETHER_PORTAL:
      return [];
    case BLOCK.REDSTONE_ORE:
      return [{ id: ITEM.REDSTONE, count: 4 + Math.floor(rand() * 2) }];
    case BLOCK.CLAY:
      return [{ id: ITEM.CLAY_BALL, count: 4 }];
    case BLOCK.GLOWSTONE:
      return [{ id: BLOCK.GLOWSTONE, count: 1 }];
    case BLOCK.GLASS:
    case BLOCK.ICE:
      return [];
    case BLOCK.LIT_FURNACE:
      return [{ id: BLOCK.FURNACE, count: 1 }];
    case BLOCK.FARMLAND:
      return [{ id: BLOCK.DIRT, count: 1 }];
    case BLOCK.GRAVEL:
      return rand() < 0.14 ? [{ id: ITEM.FLINT, count: 1 }] : [{ id: BLOCK.GRAVEL, count: 1 }];
    case BLOCK.TALL_GRASS:
      return rand() < 0.2 ? [{ id: ITEM.WHEAT_SEEDS, count: 1 }] : [];
    case BLOCK.OAK_LEAVES:
    case BLOCK.BIRCH_LEAVES:
    case BLOCK.SPRUCE_LEAVES: {
      const drops = [];
      if (rand() < 0.08) drops.push({ id: BLOCK.OAK_SAPLING, count: 1 });
      if (blockId === BLOCK.OAK_LEAVES && rand() < 0.03) drops.push({ id: ITEM.APPLE, count: 1 });
      if (rand() < 0.04) drops.push({ id: ITEM.STICK, count: 1 });
      return drops;
    }
    case BLOCK.WHEAT_CROP:
      if (meta >= 7) {
        return [
          { id: ITEM.WHEAT, count: 1 },
          { id: ITEM.WHEAT_SEEDS, count: 1 + Math.floor(rand() * 3) },
        ];
      }
      return [{ id: ITEM.WHEAT_SEEDS, count: 1 }];
    case BLOCK.DOOR_BOTTOM:
    case BLOCK.DOOR_TOP:
      return [{ id: ITEM.OAK_DOOR_ITEM, count: 1 }];
    case BLOCK.BED_FOOT:
    case BLOCK.BED_HEAD:
      return [{ id: ITEM.BED_ITEM, count: 1 }];
    case BLOCK.BOOKSHELF:
      return [{ id: ITEM.BOOK, count: 3 }];
    case BLOCK.DEAD_BUSH:
      return rand() < 0.5 ? [{ id: ITEM.STICK, count: 1 + Math.floor(rand() * 2) }] : [];
    default:
      return b.isBlock && blockId !== BLOCK.AIR ? [{ id: blockId, count: 1 }] : [];
  }
}

export function getBlockXpDrop(blockId) {
  switch (blockId) {
    case BLOCK.COAL_ORE:
      return 1 + Math.floor(Math.random() * 2);
    case BLOCK.REDSTONE_ORE:
      return 2 + Math.floor(Math.random() * 3);
    case BLOCK.DIAMOND_ORE:
      return 4 + Math.floor(Math.random() * 4);
    case BLOCK.NETHER_QUARTZ_ORE:
      return 3 + Math.floor(Math.random() * 3);
    default:
      return 0;
  }
}

export function getAllCreativeEntries() {
  return Object.values(REGISTRY)
    .filter((d) => d.creative)
    .map((d) => d.id);
}

export function findItemByName(query) {
  const q = query.toLowerCase().replace(/[\s_-]+/g, "");
  for (const def of Object.values(REGISTRY)) {
    if (!def.name) continue;
    const norm = def.name.toLowerCase().replace(/[\s_-]+/g, "");
    const spr = def.sprite ? def.sprite.toLowerCase().replace(/[\s_-]+/g, "") : "";
    if (norm === q || spr === q) return def;
  }
  for (const def of Object.values(REGISTRY)) {
    if (!def.name) continue;
    const norm = def.name.toLowerCase().replace(/[\s_-]+/g, "");
    if (norm.includes(q)) return def;
  }
  return null;
}
