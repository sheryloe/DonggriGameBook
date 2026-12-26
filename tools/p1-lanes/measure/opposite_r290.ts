// r290: two opposite runs side by side: per chapter the returning lines each of them read, and for every ending two runs whose three ending lines differ.
// Usage: npx tsx tools/p1-lanes/measure/opposite_r290.ts <runs A.json[,more]> <runs B.json[,more]> <pool.json> <out.md>
import fs from "node:fs";
import { part1ReturningChoices } from "../../../apps/part1/src/content/part1EndingCoda";

const [fileA, fileB, pool, out] = process.argv.slice(2);
const load = (files: string) => files.split(",").flatMap((file) => JSON.parse(fs.readFileSync(file, "utf8")) as any[]);
const { scenes } = JSON.parse(fs.readFileSync("tools/p1-lanes/content/r286_returning_scenes.json", "utf8"));
// the sentence is taken from the source file, so runs written before a wording fix show the current words
const textOf = new Map<string, string>(scenes.flatMap((scene: any) => scene.blocks.map((block: any) => [block.block_id, block.lines.join(" ")])));
const linesOf = (run: any) => { const map = new Map<string, string>(); for (const shown of run.shown) for (const block of shown.blocks) if (textOf.has(block.id)) map.set(shown.event, textOf.get(block.id)!); return map; };
const A = load(fileA).filter((run) => run.finished), B = load(fileB).filter((run) => run.finished);
const read = new Map([...A, ...B].map((run) => [run, linesOf(run)]));
let best: any = null;
for (const [i, a] of A.entries()) for (const [j, b] of B.entries()) {
  const la = read.get(a)!, lb = read.get(b)!;
  const rows = scenes.filter((scene: any) => la.has(scene.event_id) && lb.has(scene.event_id) && la.get(scene.event_id) !== lb.get(scene.event_id));
  const per = ["ch02", "ch03", "ch04", "ch05"].map((chapter) => rows.filter((scene: any) => scene.chapter.toLowerCase() === chapter).length);
  const score = Math.min(per[0], 3) * 10 + per.slice(1).reduce((sum, n) => sum + Math.min(n, 5) * 10, 0) + rows.length;
  if (!best || score > best.score) best = { score, i, j, per, rows, la, lb, a, b };
}
const md = [`판 A ${best.i}번(${best.a.ending}) · 판 B ${best.j}번(${best.b.ending}) — 달라진 문장: 2장 ${best.per[0]} · 3장 ${best.per[1]} · 4장 ${best.per[2]} · 5장 ${best.per[3]}`, "", "| 장·사건 | 판 A | 판 B |", "|---|---|---|"];
for (const scene of best.rows) md.push(`| ${scene.event_id} | ${best.la.get(scene.event_id)} | ${best.lb.get(scene.event_id)} |`);
const all = [...load(pool), ...A, ...B].filter((run) => run.ending);
md.push("", "| 결말 | 한 판 | 반대로 고른 판 | 다른 줄 |", "|---|---|---|---|");
for (const ending of [...new Set(all.map((run) => run.ending))].sort()) {
  const texts = [...new Set(all.filter((run) => run.ending === ending).map((run) => JSON.stringify(part1ReturningChoices(ending, run.state.flags).map((row) => row.text))))].map((text) => JSON.parse(text) as string[]);
  let pick: any = null;
  for (const x of texts) for (const y of texts) { const differ = x.filter((line) => !y.includes(line)).length; if (!pick || differ > pick.differ) pick = { x, y, differ }; }
  md.push(`| ${ending} | ${pick.x.join("<br>")} | ${pick.y.join("<br>")} | ${pick.differ} |`);
}
fs.writeFileSync(out, md.join("\n") + "\n");
console.log(md.join("\n"));
