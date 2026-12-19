// r221: reads sim_battle_r221.ts output (before / after) and prints the per-fight table plus the count of fights where the 「always first card」 play is worse than the 「reads the card faces」 play.
//   node tools/p1-lanes/measure/summarize_sim_r221.mjs <before.json> <after.json>
import fs from "node:fs";
const [beforePath, afterPath] = process.argv.slice(2);
const T = { presses: 0.15, injury: 1.0, supplies: 0.03, stamina: 1.0 };
function table(o) {
  let worse = 0, worseP = 0, worseI = 0, worseS = 0, worseAny = 0;
  const rows = o.refRun.map((r) => {
    const f = r.FIRST, s = r.SMART;
    const dp = f.presses - s.presses, di = f.dInjury - s.dInjury, ds = f.supplies - s.supplies, dst = s.dStamina - f.dStamina;
    const wp = dp >= T.presses, wi = di >= T.injury, wsup = ds >= T.supplies;
    if (wp) worseP += 1; if (wi) worseI += 1; if (wsup) worseS += 1; if (wp || wi || wsup) worseAny += 1;
    return `${r.eventId.padEnd(30)} FIRST pr ${f.presses.toFixed(2)} inj ${f.dInjury.toFixed(1)} sta ${f.dStamina.toFixed(1)} sup ${f.supplies.toFixed(2)} | SMART pr ${s.presses.toFixed(2)} inj ${s.dInjury.toFixed(1)} sta ${s.dStamina.toFixed(1)} sup ${s.supplies.toFixed(2)} | first worse: ${[wp ? "presses" : null, wi ? "injury" : null, wsup ? "supplies" : null].filter(Boolean).join("+") || "-"}`;
  });
  const sum = (k, p) => o.refRun.reduce((a, r) => a + r[p][k], 0);
  return { rows, worseP, worseI, worseS, worseAny, totalFirst: sum("presses", "FIRST"), totalSmart: sum("presses", "SMART"), injFirst: sum("dInjury", "FIRST"), injSmart: sum("dInjury", "SMART"), staFirst: sum("dStamina", "FIRST"), staSmart: sum("dStamina", "SMART"), supFirst: sum("supplies", "FIRST"), supSmart: sum("supplies", "SMART"), obsOver3First: Math.max(...o.refRun.map((r) => r.FIRST.obsRepeatOver3)), obsOver3Mean: o.refRun.reduce((a, r) => a + r.FIRST.obsRepeatOver3, 0) / o.refRun.length };
}
for (const [name, p] of [["BEFORE (r219 rules)", beforePath], ["AFTER (r221 rules)", afterPath]]) {
  const o = JSON.parse(fs.readFileSync(p, "utf8")); const t = table(o);
  console.log(`== ${name} — ${o.trials} trials/fight, seed ${o.seed}`);
  console.log(t.rows.join("\n"));
  console.log(`fights where first-card play is worse: any ${t.worseAny}/15 (presses ${t.worseP}, injury ${t.worseI}, supplies ${t.worseS}); total presses FIRST ${t.totalFirst.toFixed(1)} SMART ${t.totalSmart.toFixed(1)}; injury FIRST ${t.injFirst.toFixed(0)} SMART ${t.injSmart.toFixed(0)}; stamina FIRST ${t.staFirst.toFixed(0)} SMART ${t.staSmart.toFixed(0)}; supplies FIRST ${t.supFirst.toFixed(2)} SMART ${t.supSmart.toFixed(2)}; fights with a ◎ card pressed >3 times (FIRST mean share) ${(t.obsOver3Mean * 100).toFixed(1)}% max ${(t.obsOver3First * 100).toFixed(1)}%`);
  console.log("boss win rate (stressed start: injury 35, infection 18, noise 80, stamina 45):");
  for (const b of o.byTable) console.log(`  ${b.eventId.padEnd(26)} FIRST ${b.FIRST.win} HIGH ${b.HIGH.win} SMART ${b.SMART.win}`);
}
