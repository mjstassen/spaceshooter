/**
 * Zero-dependency bundler that packs index.html + css/style.css + src/*.js
 * into a single standalone, double-clickable HTML file: dist/neon-void-single.html
 *
 * Usage: node scripts/build-single.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

const moduleOrder = [
  "src/config.js",
  "src/audio.js",
  "src/background.js",
  "src/effects.js",
  "src/player.js",
  "src/enemies.js",
  "src/boss.js",
  "src/waves.js",
  "src/main.js"
];

const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const css = fs.readFileSync(path.join(root, "css/style.css"), "utf8");

function stripModuleSyntax(code) {
  // Remove multi-line or single-line import statements
  let out = code.replace(/^\s*import\s+[\s\S]*?from\s+["'][^"']+["'];?\s*$/gm, "");
  // Remove leading 'export ' keyword on declarations
  out = out.replace(/^\s*export\s+(?=(const|let|var|function|class)\b)/gm, "");
  return out.trim();
}

const combinedJs = moduleOrder
  .map((relPath) => {
    const raw = fs.readFileSync(path.join(root, relPath), "utf8");
    return `/* === ${relPath} === */\n${stripModuleSyntax(raw)}`;
  })
  .join("\n\n");

const bundledHtml = html
  .replace(
    /<link\s+rel="stylesheet"\s+href="css\/style\.css"\s*\/?>/,
    () => `<style>\n${css}\n  </style>`
  )
  .replace(
    /<script\s+type="module"\s+src="src\/main\.js"><\/script>/,
    () => `<script>\n(() => {\n"use strict";\n\n${combinedJs}\n})();\n  </script>`
  );

const distDir = path.join(root, "dist");
fs.mkdirSync(distDir, { recursive: true });
const outPath = path.join(distDir, "neon-void-single.html");
fs.writeFileSync(outPath, bundledHtml, "utf8");
console.log(`Built standalone file: ${outPath} (${(bundledHtml.length / 1024).toFixed(1)} KB)`);
