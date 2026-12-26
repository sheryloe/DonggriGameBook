// r290: the first hand of each of the five bosses, drawn 200 times: how many of the four cards answer the threat's move (what was marked 「잘 듣는다」 up to r285) and how many carry the mark now (BattleScreen.markedAnswers).
// Usage: npx tsx tools/p1-lanes/measure/first_hand_marks_r290.ts [draws=200]
import fs from "node:fs";
import { registerHooks } from "node:module";
registerHooks({ load: (url, context, next) => (/\.css(\?|$)/u.test(url) ? { format: "module", source: "export default {};", shortCircuit: true } : (() => {
  const loaded = next(url, context) as any;
  return /apps\/part1\/src\//u.test(url) && loaded.source ? { ...loaded, source: String(typeof loaded.source === "string" ? loaded.source : Buffer.from(loaded.source).toString("utf8")).replaceAll("import.meta.env.DEV", "false") } : loaded;
})()) });
const R = await import("../../../apps/part1/src/utils/encounterResolver") as any;
const DRAWS = Number(process.argv[2] ?? 200);
let seed = 20261224; Math.random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
// The rule of BattleScreen.markedAnswers, read from its source so that the two cannot drift apart.
const source = fs.readFileSync("apps/part1/src/screens/BattleScreen.tsx", "utf8");
const body = /export function markedAnswers\([^)]*\): string\[\] \{\s*return ([\s\S]*?);\s*\}/u.exec(source)?.[1];
if (!body) throw new Error("markedAnswers not found");
const marked = new Function("answers", `return ${body}`) as (answers: { id: string; chance: number }[]) => string[];
const loadout = R.survivalLoadoutBonus([]);
let badNow = 0;
for (const id of ["ch01", "ch02", "ch03", "ch04", "ch05"]) {
  const chapter = JSON.parse(fs.readFileSync(`private/content/data/chapters/${id}.json`, "utf8")), chapterId = chapter.chapter_id;
  const table = chapter.events.find((event: any) => event.event_id === chapter.boss_event_id).combat.encounter_table_id;
  const move = R.threatMoveFor({ chapterId, enemyGroupId: table, usedPatterns: {} });
  const before = [0, 0, 0, 0, 0], now = [0, 0, 0, 0, 0];
  for (let draw = 0; draw < DRAWS; draw += 1) {
    const hand = R.ensureAffordableEncounterPatterns(R.pickEncounterPatterns(chapterId, chapterId === "CH01" ? "ruin" : "x", false, loadout, table, 10, 10, false, move), 80) as any[];
    const context = { chapterId, enemyGroupId: table, isBoss: true, isHumanThreat: false, observedBonus: 0, noise: 20, pressurePercent: 80, injury: 10, infection: 10, loadout, stamina: 80, usedPatterns: {} };
    const answers = hand.filter((pattern) => R.threatMoveAnswered(pattern, move) && R.canAffordEncounterPattern(pattern, 80)).map((pattern) => ({ id: pattern.id, chance: R.resolvePatternChance(pattern, context) }));
    before[answers.length] += 1; now[marked(answers).length] += 1;
  }
  badNow += now[3] + now[4];
  const share = (rows: number[]) => `${(((rows[3] + rows[4]) / DRAWS) * 100).toFixed(1)}%`;
  console.log(`${chapterId} ${table} ${R.THREAT_MOVES[move].label}: 세 장 이상 표시 전 ${share(before)} (0~4장 ${before.join("/")}) → 후 ${share(now)} (0~4장 ${now.join("/")})`);
}
console.log(`세 장 이상 표시된 첫 손패(후) ${badNow}`);
process.exit(badNow ? 1 : 0);
