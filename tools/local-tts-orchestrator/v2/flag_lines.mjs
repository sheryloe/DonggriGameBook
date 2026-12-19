// After listening: mark the chosen take of the given lines as bad. Appends {run,id,take,note} to <root>/excluded.json,
// stores the note in <root>/user-flags.json, removes CHAPTER_DONE (so b2_run.sh revisits the chapter) and re-runs decide_b2.
//   node flag_lines.mjs <chapter_root> <row number | line id> ... [--note="..."]
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
const args = process.argv.slice(2);
const root = path.resolve(args[0]);
const note = (args.find((a) => a.startsWith("--note=")) ?? "--note=").slice(7) || "사용자 청취: 이상함";
const D = JSON.parse(fs.readFileSync(path.join(root, "decision.json"), "utf8"));
const exFile = path.join(root, "excluded.json"), flFile = path.join(root, "user-flags.json");
const excluded = fs.existsSync(exFile) ? JSON.parse(fs.readFileSync(exFile, "utf8")) : [];
const flags = fs.existsSync(flFile) ? JSON.parse(fs.readFileSync(flFile, "utf8")) : {};
const touched = [];
for (const a of args.slice(1).filter((a) => !a.startsWith("--"))) {
  const row = /^\d+$/.test(a) ? D.rows[Number(a) - 1] : D.rows.find((r) => r.id === a);
  if (!row) { console.log(`unknown line: ${a}`); continue; }
  flags[row.id] = note;
  if (row.pick) excluded.push({ run: row.pick.run, id: row.id, take: row.pick.take, note, at: new Date().toISOString() });
  touched.push(row.id);
}
fs.writeFileSync(exFile, JSON.stringify(excluded, null, 1));
fs.writeFileSync(flFile, JSON.stringify(flags, null, 1));
if (fs.existsSync(path.join(root, "CHAPTER_DONE"))) fs.unlinkSync(path.join(root, "CHAPTER_DONE"));
const out = execFileSync(process.execPath, [path.join(import.meta.dirname, "decide_b2.mjs"), root], { encoding: "utf8" });
console.log(JSON.stringify({ flagged: touched, excluded_total: excluded.length }));
console.log(out.trim());
