// Judge NPC design takes with Gemini and write a zero-shot reference manifest with the best take per NPC.
//   node pick_designs.mjs <design_dir> <manifest_out.json>
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
const D = path.dirname(fileURLToPath(import.meta.url));
const [dir, outPath] = process.argv.slice(2);
const meta = JSON.parse(fs.readFileSync(`${dir}/designs.json`, "utf8"));
const items = meta.results.map((r) => ({ id: `${r.design}#${r.take}`, file: `${dir}/${r.file}`, text: meta.reference_text }));
fs.writeFileSync(`${dir}/judge-items.json`, JSON.stringify(items, null, 1));
execFileSync(process.execPath, [path.join(D, "gemini_judge.mjs"), `${dir}/judge-items.json`, `${dir}/judge-results.json`, "6"], { stdio: "inherit" });
const judged = JSON.parse(fs.readFileSync(`${dir}/judge-results.json`, "utf8"));
const best = {};
for (const j of judged) {
  const [design, take] = j.id.split("#");
  const r = meta.results.find((x) => x.design === design && x.take === Number(take));
  const key = [j.naturalness, -Math.abs(r.seconds - 12)];
  if (!best[design] || key[0] > best[design].key[0] || (key[0] === best[design].key[0] && key[1] > best[design].key[1])) best[design] = { key, r, j };
}
const references = {};
for (const [design, b] of Object.entries(best)) {
  const slice = path.resolve(`${dir}/${b.r.file}`).replace(/\//g, "\\");
  references[design] = { source: "qwen3-tts-1.7b-voicedesign local", slice, slice_sha256: createHash("sha256").update(fs.readFileSync(slice)).digest("hex"), ref_text: meta.reference_text, take: b.r.take, seconds: b.r.seconds, naturalness: b.j.naturalness, issue: b.j.issue, rights: "project-generated (local Qwen3-TTS VoiceDesign, no external voice)" };
  console.log(`[PICK] ${design} take${b.r.take} ${b.j.naturalness}/10 ${b.j.issue}`);
}
fs.writeFileSync(outPath, JSON.stringify({ schema: "donggrol.cosy_zeroshot_reference_manifest.v5", prepared_at_utc: new Date().toISOString(), design_model: meta.model, references }, null, 1));
console.log(`[PICK-DONE] ${Object.keys(references).length} voices`);
