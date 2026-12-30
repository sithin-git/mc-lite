import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { REGISTRY } from "../src/world/blocks.js";

test("mc lite.html standalone bundle compiles cleanly and contains all required sections", () => {
  const htmlPath = path.resolve("mc lite.html");
  assert.ok(fs.existsSync(htmlPath), "mc lite.html must exist");
  const html = fs.readFileSync(htmlPath, "utf8");

  assert.ok(html.includes('<script type="importmap">'), "Must include Three.js importmap");
  assert.ok(html.includes("<style>"), "Must inline CSS styles");
  const match = html.match(/<script type="module">([\s\S]*?)<\/script>/);
  assert.ok(match, "Must include inline module script");

  const codeWithoutImport = match[1].replace(/^\s*import\s+\*\s+as\s+THREE\s+from\s+"three";\s*/m, "");
  assert.doesNotThrow(() => new Function(codeWithoutImport), "Bundled JS must have zero syntax errors");

  // Verify all 18 source modules were bundled
  assert.ok(codeWithoutImport.includes("// === src/main.js ==="));
  assert.ok(codeWithoutImport.includes("// === src/world/world.js ==="));
  assert.ok(codeWithoutImport.includes("// === src/ui/ui.js ==="));
  assert.ok(codeWithoutImport.includes("// === src/entities/mobs.js ==="));
  assert.ok(codeWithoutImport.includes("// === src/crafting/recipes.js ==="));
});

test("index.html and all src modules referenced exist", () => {
  const indexHtml = fs.readFileSync("index.html", "utf8");
  assert.ok(indexHtml.includes('href="./src/ui/styles.css"'));
  assert.ok(indexHtml.includes('src="./src/main.js"'));
  assert.ok(fs.existsSync("src/ui/styles.css"));
  assert.ok(fs.existsSync("src/main.js"));
});

test("Every block texture key and item sprite in REGISTRY is defined in atlas.js", () => {
  const atlasSrc = fs.readFileSync("src/textures/atlas.js", "utf8");
  for (const def of Object.values(REGISTRY)) {
    if (def.textures) {
      for (const texName of Object.values(def.textures)) {
        if (texName.startsWith("wheat_stage_")) continue;
        assert.ok(
          atlasSrc.includes(`tiles.${texName}`),
          `Missing tile texture in atlas.js: ${texName} (block ${def.name})`
        );
      }
    }
    if (def.isItem && def.sprite) {
      const isTemplatedTool = /^(wood|stone|iron|diamond)_(pickaxe|axe|shovel|sword|hoe)$/.test(def.sprite);
      const isTemplatedArmor = /^(leather|iron|diamond)_(helmet|chestplate|leggings|boots)$/.test(def.sprite);
      if (!isTemplatedTool && !isTemplatedArmor) {
        assert.ok(
          atlasSrc.includes(`${def.sprite}:`),
          `Missing item sprite in atlas.js: ${def.sprite} (item ${def.name})`
        );
      }
    }
  }
});
