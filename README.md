# MC Lite

A modular, browser-based Minecraft-inspired voxel survival & creative sandbox built with vanilla JavaScript and Three.js r160. Zero npm dependencies, zero external CDN requests — Three.js is bundled locally in `vendor/` so it works cleanly on GitHub Pages and offline.

## Live Demo (GitHub Pages)

After pushing this repository to GitHub and enabling Pages below, your game will be live at:

```text
https://sithin-git.github.io/mc-lite/
```

## Host on GitHub Pages

### Option 1 — GitHub Actions (Recommended)
Runs `npm run build`, `npm run build:pages`, and `npm test`, then deploys the optimized single-bundle `dist/` output on every push to `main`.

1. Push this folder to a GitHub repository (`main` branch).
2. Open **Settings → Pages → Build and deployment**.
3. Set **Source** to **GitHub Actions**.
4. Open the **Actions** tab and wait for **Deploy to GitHub Pages** to finish (or click **Run workflow** manually).

### Option 2 — Deploy from Branch (Instant)
Because `index.html`, `src/`, `vendor/`, and `.nojekyll` live at the repository root using relative paths, branch deployment also works out of the box:

1. Open **Settings → Pages → Build and deployment**.
2. Set **Source** to **Deploy from a branch**.
3. Select branch **`main`** and folder **`/ (root)`**, then click **Save**.

## Features

- **Survival & Creative Modes** with default and flat world generation
- **Overworld & Nether Dimensions** with nether portals and dual-dimension saving
- **Crafting, Smelting, Chests & Farming** (shaped/shapeless recipes, furnace smelting, tool tiers, durability, armor, XP, crops)
- **Chunked Voxel World** with deterministic seeded terrain, biomes, sky/block BFS lighting, 3D DDA raycasting, and explosions
- **Day/Night Cycle, Weather, Sleeping & Mobs**
- **Procedural Assets** — canvas-generated pixel-art texture atlas, item sprites, UI textures, and Web Audio SFX/music
- **Local World Saves** stored automatically in browser IndexedDB (with `localStorage` fallback)
- **HUD & Utilities** — minimap, advancements, chat/commands, debug overlay, 1st/3rd person view

## Controls

| Action | Key / Input |
| :--- | :--- |
| Move | `W` `A` `S` `D` |
| Jump / Swim Up | `Space` (double-tap to fly in Creative) |
| Sneak / Edge Guard | `Shift` |
| Sprint | `Ctrl` or double-tap `W` |
| Break / Attack | Left Click (hold to mine) |
| Use / Place / Eat / Sleep | Right Click |
| Pick Block | Middle Click |
| Inventory & Armor | `E` |
| Drop Item / Stack | `Q` / `Ctrl+Q` |
| Chat & Commands | `T` or `/` |
| Debug Overlay | `F3` |
| Perspective (1st / 3rd) | `F5` |
| Toggle Minimap | `M` |
| Pause Menu | `Esc` or `P` |

## Run Locally

Requires Node.js (no `npm install` needed — zero npm dependencies):

```bash
# Start local dev server at http://127.0.0.1:4173/
npm run dev

# Rebuild standalone bundle (mc lite.html)
npm run build

# Build clean GitHub Pages output (dist/)
npm run build:pages

# Run test suite
npm test
```

## Project Structure

```text
mc-lite/
├── .github/workflows/deploy-pages.yml  # CI test + GitHub Pages deploy
├── .nojekyll                           # Disables Jekyll on GitHub Pages
├── index.html                          # Modular entry point (relative paths)
├── mc lite.html                        # Built standalone bundle
├── favicon.svg / favicon.ico           # Pixel-art grass block icons
├── package.json                        # Zero-dependency scripts
├── vendor/
│   ├── three.module.min.js             # Bundled Three.js r160
│   └── THREE-LICENSE.txt               # Three.js MIT License
├── scripts/
│   ├── build.mjs                       # Bundles src/ into mc lite.html & dist/
│   └── serve.mjs                       # Local static dev server
├── src/                                # Modular game source
│   ├── audio/ crafting/ entities/ math/
│   ├── player/ sky/ storage/ textures/
│   ├── ui/ world/
│   ├── constants.js
│   └── main.js
└── tests/                              # Node.js built-in test suite
```

## Pushing to GitHub

```bash
git init -b main
git add .
git commit -m "Initial commit: MC Lite voxel game with GitHub Pages"
git remote add origin https://github.com/sithin-git/mc-lite.git
git push -u origin main
```

## License

- Project code: MIT License — see [LICENSE](LICENSE).
- Bundled Three.js r160: MIT License — see [vendor/THREE-LICENSE.txt](vendor/THREE-LICENSE.txt).
