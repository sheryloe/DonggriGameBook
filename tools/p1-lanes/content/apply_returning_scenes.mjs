// r286: puts the blocks of r286_returning_scenes.json into the chapter files, in front of the block each scene names (null = at the end). Running it again gives the same bytes.
// Usage: node tools/p1-lanes/content/apply_returning_scenes.mjs [--check] [--dir <chapter folder>] [--base <folder with the chapter files as they were before r286>]
//   --check: writes nothing, exit 1 when a chapter differs from what the list gives.   --base: also proves that taking the new blocks out gives the old bytes back.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const valueOf = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
const check = args.includes("--check");
const dir = valueOf("--dir") ?? path.resolve(here, "../../../private/content/data/chapters");
const base = valueOf("--base");
const { scenes } = JSON.parse(fs.readFileSync(path.join(here, "r286_returning_scenes.json"), "utf8"));
const text = (data) => `${JSON.stringify(data, null, 2)}\n`;
const ours = new Set(scenes.flatMap((scene) => scene.blocks.map((block) => block.block_id)));
if (ours.size !== scenes.reduce((count, scene) => count + scene.blocks.length, 0)) throw new Error("a block_id is listed twice");
let failed = 0;

for (const chapter of ["ch01", "ch02", "ch03", "ch04", "ch05"]) {
  const file = path.join(dir, `${chapter}.json`);
  const raw = fs.readFileSync(file, "utf8");
  const data = JSON.parse(raw);
  if (text(data) !== raw) throw new Error(`${chapter}: the file does not round-trip`);
  // Every earlier copy is taken out first, so a changed or removed scene leaves nothing behind.
  for (const event of data.events) if (event.text?.scene_blocks) event.text.scene_blocks = event.text.scene_blocks.filter((block) => !ours.has(block.block_id) && !block.block_id.includes("_r286_"));
  const bare = text(data);
  const known = new Set(data.events.flatMap((event) => (event.text?.scene_blocks ?? []).map((block) => block.block_id)));
  let added = 0;
  for (const scene of scenes.filter((entry) => entry.chapter === chapter)) {
    const blocks = data.events.find((event) => event.event_id === scene.event_id)?.text?.scene_blocks;
    if (!blocks?.length) throw new Error(`${scene.event_id}: no scene blocks`);
    const at = scene.before === null ? blocks.length : blocks.findIndex((block) => block.block_id === scene.before);
    if (at < 1) throw new Error(`${scene.event_id}: ${scene.before} not found, or it opens the scene`);
    for (const block of scene.blocks) if (known.has(block.block_id) || !block.block_id.startsWith(`${scene.event_id}_r286_`)) throw new Error(`${block.block_id}: bad block_id`);
    blocks.splice(at, 0, ...structuredClone(scene.blocks));
    added += scene.blocks.length;
  }
  const wanted = text(data);
  const same = wanted === raw;
  let note = "";
  if (base) { const untouched = fs.readFileSync(path.join(base, `${chapter}.json`), "utf8") === bare; note = untouched ? " · without them = base bytes" : " · DIFFERS FROM BASE"; if (!untouched) failed += 1; }
  if (check) { if (!same) failed += 1; } else if (!same) fs.writeFileSync(file, wanted);
  console.log(`${chapter} blocks ${added} ${same ? "same" : check ? "DIFFERENT" : "written"}${note}`);
}
process.exit(failed ? 1 : 0);
