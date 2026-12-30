import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC_DIR = path.join(ROOT, "src");
const ENTRY = path.join(SRC_DIR, "main.js");
const CSS_FILE = path.join(SRC_DIR, "ui", "styles.css");
const OUT_FILE = path.join(ROOT, "mc lite.html");
const DIST_DIR = path.join(ROOT, "dist");
const BUILD_PAGES = process.argv.includes("--pages");

const visited = new Set();
const ordered = [];

function normalizeKey(absPath) {
  return path.relative(ROOT, absPath).replace(/\\/g, "/");
}

function resolveImport(fromFile, spec) {
  if (!spec.startsWith(".")) return null;
  return path.resolve(path.dirname(fromFile), spec);
}

const IMPORT_RE = /^import\s+(\*\s+as\s+\w+|\{[\s\S]*?\})\s+from\s+["']([^"']+)["'];?/gm;

function collect(filePath) {
  if (visited.has(filePath)) return;
  visited.add(filePath);
  const code = fs.readFileSync(filePath, "utf8");
  for (const match of code.matchAll(IMPORT_RE)) {
    const dep = resolveImport(filePath, match[2]);
    if (dep) collect(dep);
  }
  ordered.push(filePath);
}

collect(ENTRY);

function transformModule(filePath) {
  const key = normalizeKey(filePath);
  let code = fs.readFileSync(filePath, "utf8");
  const exportsList = new Set();

  // Transform imports
  code = code.replace(IMPORT_RE, (_, clause, spec) => {
    if (spec === "three") return "";
    const depAbs = resolveImport(filePath, spec);
    const depKey = normalizeKey(depAbs);
    const cleanClause = clause
      .replace(/\s+/g, " ")
      .replace(/\b(\w+)\s+as\s+(\w+)\b/g, "$1: $2");
    return `const ${cleanClause} = __mods["${depKey}"];`;
  });

  // Transform exports
  code = code.replace(/^export\s+(async\s+function|function|class|const|let|var)\s+([A-Za-z0-9_$]+)/gm, (_, kw, name) => {
    exportsList.add(name);
    return `${kw} ${name}`;
  });

  code = code.replace(/^export\s+\{([^}]+)\};?/gm, (_, list) => {
    for (const part of list.split(",")) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      const m = /^(\w+)\s+as\s+(\w+)$/.exec(trimmed);
      if (m) exportsList.add(`${m[2]}: ${m[1]}`);
      else exportsList.add(trimmed);
    }
    return "";
  });

  if (filePath === ENTRY) {
    return `// === ${key} ===\n(() => {\n${code}\n})();\n`;
  }
  return `// === ${key} ===\n__mods["${key}"] = (() => {\n${code}\nreturn { ${Array.from(exportsList).join(", ")} };\n})();\n`;
}

const css = fs.readFileSync(CSS_FILE, "utf8");
const bundledJs = [
  `import * as THREE from "three";`,
  `const __mods = {};`,
  ...ordered.map(transformModule),
].join("\n");

const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>MC Lite — Voxel Survival &amp; Creative</title>
  <meta name="description" content="Single-player voxel survival and creative sandbox game powered by Three.js." />
  <meta name="theme-color" content="#4a8c32" />
  <link rel="icon" type="image/svg+xml" href="./favicon.svg" />
  <link rel="icon" href="./favicon.ico" sizes="any" />
  <style>
${css}
  </style>
  <script type="importmap">
    {
      "imports": {
        "three": "./vendor/three.module.min.js"
      }
    }
  </script>
</head>
<body>
  <div id="app"></div>
  <script type="module">
${bundledJs}
  </script>
</body>
</html>
`;

fs.writeFileSync(OUT_FILE, html, "utf8");
console.log(`Built ${OUT_FILE} (${(html.length / 1024).toFixed(1)} KB, ${ordered.length} modules)`);

if (BUILD_PAGES) {
  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  fs.mkdirSync(path.join(DIST_DIR, "vendor"), { recursive: true });
  fs.writeFileSync(path.join(DIST_DIR, "index.html"), html, "utf8");
  fs.writeFileSync(path.join(DIST_DIR, ".nojekyll"), "", "utf8");
  fs.copyFileSync(
    path.join(ROOT, "vendor", "three.module.min.js"),
    path.join(DIST_DIR, "vendor", "three.module.min.js")
  );
  fs.copyFileSync(
    path.join(ROOT, "vendor", "THREE-LICENSE.txt"),
    path.join(DIST_DIR, "vendor", "THREE-LICENSE.txt")
  );
  fs.copyFileSync(path.join(ROOT, "favicon.svg"), path.join(DIST_DIR, "favicon.svg"));
  fs.copyFileSync(path.join(ROOT, "favicon.ico"), path.join(DIST_DIR, "favicon.ico"));
  console.log(`Built GitHub Pages artifact in ${DIST_DIR}`);
}
