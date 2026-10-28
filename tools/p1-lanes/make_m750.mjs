// Makes the 375-wide small copies (750px wide, aspect kept, webp) of the CH01 first-load pictures. Originals are only read.
// Usage: node tools/p1-lanes/make_m750.mjs <quality> <outDir>      (outDir = public/generated/images for the real run)
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const sharp = require("sharp");
export const M750_SOURCES = [
  "poster_ch01_yeouido_ash",
  "teaser_ch01_preclimax",
  "teaser_ch01_pressure",
  "teaser_ch01_entry",
  "portrait_npc_yoon_haein_ch01_anchor",
  "bg_ch01_yeouido_ash_primary_v02",
  "bg_ch01_yeouido_ash_primary",
];
const [quality, outDir] = [Number(process.argv[2] ?? 75), process.argv[3]];
if (!outDir) throw new Error("outDir required");
fs.mkdirSync(outDir, { recursive: true });
const rows = [];
for (const name of M750_SOURCES) {
  const src = path.join("public/generated/images", `${name}.webp`);
  const dst = path.join(outDir, `${name}_m750.webp`);
  const before = fs.statSync(src).size;
  const meta = await sharp(src).metadata();
  await sharp(src).resize({ width: 750, withoutEnlargement: true }).webp({ quality, effort: 6 }).toFile(dst);
  const after = await sharp(dst).metadata();
  rows.push({ name, from: `${meta.width}x${meta.height}`, to: `${after.width}x${after.height}`, beforeB: before, afterB: fs.statSync(dst).size });
}
const sum = (k) => rows.reduce((s, r) => s + r[k], 0);
console.log(JSON.stringify({ quality, rows, beforeB: sum("beforeB"), afterB: sum("afterB"), savedB: sum("beforeB") - sum("afterB") }, null, 1));
