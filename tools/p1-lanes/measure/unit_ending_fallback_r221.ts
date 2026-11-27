// r221: explore / verify the fallback rule of the ending selector on the 512 semantic paths of the distribution authority.
//   npx tsx tools/p1-lanes/measure/unit_ending_fallback_r221.ts [--rule=<name>] [--detail]
// Prints the distribution (count, default count) per candidate rule. The rule named `shipped` calls the real resolver in packages/app-runtime.
import fs from "node:fs";
import { checkConditions } from "../../../apps/part1/src/engine/conditions";
import { resolvePart1EndingRule } from "../../../packages/app-runtime/src/content/part1EndingResolver";

const ROOT = "G:/Donggri_DevDrive/repos/DonggrolGameBook";
const authority = JSON.parse(fs.readFileSync(`${ROOT}/docs/ops/PART1_SEMANTIC_PATH_DISTRIBUTION_AUTHORITY.json`, "utf8"));
const ch05 = JSON.parse(fs.readFileSync(`${ROOT}/private/content/data/chapters/ch05.json`, "utf8"));
const matrix = ch05.ending_matrix as Array<{ ending_id: string; priority: number; conditions: string[] }>;
const axes = authority.canonicalization.axes as Array<{ key: string; domain: Array<string | boolean> }>;
const detail = process.argv.includes("--detail");
const only = process.argv.find((a) => a.startsWith("--rule="))?.split("=")[1] ?? null;

const states: Array<{ values: Record<string, string | boolean>; state: any }> = [];
function walk(i: number, values: Record<string, string | boolean>) {
  if (i < axes.length) { for (const v of axes[i].domain) walk(i + 1, { ...values, [axes[i].key]: v }); return; }
  states.push({
    values, state: {
      stats: { injury: 0, infection: 0, contamination: 0, "route.strain": values["route.strain_bucket"] === "gte7" ? 7 : 6, "route.truth": values["route.truth"], "route.compassion": values["route.compassion"], "route.control": values["route.control"], "route.underworld": values["route.underworld"] },
      flags: { part1_evidence_bundle_complete: values.part1_evidence_bundle_complete, part1_hidden_evidence_ch05: values.part1_hidden_evidence_ch05, ch05_kim_ara_alive: values.ch05_kim_ara_alive, ch05_data_first: values.ch05_data_first },
      inventory: [], completedEvents: [], failedQuestIds: [], restCount: 0,
    },
  });
}
walk(0, {});

const byPriority = [...matrix].sort((a, b) => b.priority - a.priority);
const ASHEN = "P1_END_ASHEN_ESCAPE";
const isHuman = (c: string) => /^!?flag:ch05_kim_ara_alive$/u.test(c);

type Rule = (state: any) => { id: string; fallback: boolean };
const holds = (state: any) => (c: string) => checkConditions([c], state);
const strict = (state: any) => { const r = byPriority.find((rule) => rule.conditions.every((c) => holds(state)(c))); return r ? { id: r.ending_id, fallback: false } : null; };

function hard(state: any, hardRe: RegExp): { id: string; fallback: boolean } {
  const hit = strict(state); if (hit) return hit;
  const cands = byPriority.filter((r) => r.ending_id !== ASHEN).map((r) => ({ r, miss: r.conditions.filter((c) => !holds(state)(c)) })).filter((x) => !x.miss.some((c) => hardRe.test(c) || c.startsWith('flag:part1_evidence') && hardRe.test('evidence')));
  if (!cands.length) return { id: ASHEN, fallback: true };
  cands.sort((a, b) => a.miss.length - b.miss.length || b.r.priority - a.r.priority);
  return { id: cands[0].r.ending_id, fallback: true };
}
const rules: Record<string, Rule> = {
  // today: no rule matched -> ashen
  old: (state) => strict(state) ?? { id: ASHEN, fallback: true },
  // the real resolver (shipped rule)
  shipped: (state) => { const r = resolvePart1EndingRule(matrix as any, holds(state)); return { id: r.rule!.ending_id, fallback: r.usedFallback }; },
  // A: closest ending = fewest unmet conditions among the four non-ashen endings; an ending with an unmet human condition (Kim Ara alive) is out; ties by priority; ashen only if nothing is left
  closest: (state) => {
    const hit = strict(state); if (hit) return hit;
    const cands = byPriority.filter((r) => r.ending_id !== ASHEN).map((r) => ({ r, miss: r.conditions.filter((c) => !holds(state)(c)) })).filter((x) => !x.miss.some(isHuman));
    if (!cands.length) return { id: ASHEN, fallback: true };
    cands.sort((a, b) => a.miss.length - b.miss.length || b.r.priority - a.r.priority);
    return { id: cands[0].r.ending_id, fallback: true };
  },
  // A2: like A, but the default ashen ending is a candidate too (its person condition is the lost Kim Ara)
  closestWithAshen: (state) => {
    const hit = strict(state); if (hit) return hit;
    const cands = byPriority.map((r) => ({ r, miss: r.conditions.filter((c) => !holds(state)(c)) })).filter((x) => !x.miss.some(isHuman));
    if (!cands.length) return { id: ASHEN, fallback: true };
    cands.sort((a, b) => a.miss.length - b.miss.length || b.r.priority - a.r.priority);
    return { id: cands[0].r.ending_id, fallback: true };
  },
  // H: closest among endings whose hard conditions are all met (hard = what the ending text states as fact); soft ones may be unmet
  hardA: (state) => hard(state, /^!?flag:ch05_kim_ara_alive$|^route\.control=|^route\.underworld=|evidence/u),
  hardB: (state) => hard(state, /^!?flag:ch05_kim_ara_alive$|^route\.control=|^route\.underworld=/u),
  hardC: (state) => hard(state, /^!?flag:ch05_kim_ara_alive$|^route\.control=|^route\.underworld=|evidence|^route\.truth=/u),
  hardD: (state) => hard(state, /^!?flag:ch05_kim_ara_alive$|^route\.control=/u),
  // B: most conditions met (count), human condition out, ties by priority
  mostMet: (state) => {
    const hit = strict(state); if (hit) return hit;
    const cands = byPriority.filter((r) => r.ending_id !== ASHEN).map((r) => ({ r, miss: r.conditions.filter((c) => !holds(state)(c)), met: r.conditions.filter((c) => holds(state)(c)).length })).filter((x) => !x.miss.some(isHuman));
    if (!cands.length) return { id: ASHEN, fallback: true };
    cands.sort((a, b) => b.met - a.met || b.r.priority - a.r.priority);
    return { id: cands[0].r.ending_id, fallback: true };
  },
  // C: ratio met, human condition out, ties by priority
  ratio: (state) => {
    const hit = strict(state); if (hit) return hit;
    const cands = byPriority.filter((r) => r.ending_id !== ASHEN).map((r) => ({ r, miss: r.conditions.filter((c) => !holds(state)(c)), met: r.conditions.filter((c) => holds(state)(c)).length })).filter((x) => !x.miss.some(isHuman));
    if (!cands.length) return { id: ASHEN, fallback: true };
    cands.sort((a, b) => b.met / b.r.conditions.length - a.met / a.r.conditions.length || b.r.priority - a.r.priority);
    return { id: cands[0].r.ending_id, fallback: true };
  },
  // D: least unmet, ties to the LOWER priority (the more modest ending)
  closestLow: (state) => {
    const hit = strict(state); if (hit) return hit;
    const cands = byPriority.filter((r) => r.ending_id !== ASHEN).map((r) => ({ r, miss: r.conditions.filter((c) => !holds(state)(c)) })).filter((x) => !x.miss.some(isHuman));
    if (!cands.length) return { id: ASHEN, fallback: true };
    cands.sort((a, b) => a.miss.length - b.miss.length || a.r.priority - b.r.priority);
    return { id: cands[0].r.ending_id, fallback: true };
  },
};

function run(name: string) {
  const rule = rules[name]; const counts: Record<string, number> = {}; const defaults: Record<string, number> = {}; let fallback = 0;
  const rowsOut: any[] = [];
  for (const { values, state } of states) {
    const v = rule(state);
    if (detail && v.fallback) { const r = matrix.find((m) => m.ending_id === v.id)!; const miss = r.conditions.filter((c) => !holds(state)(c)).map((c) => c.replace('flag:part1_evidence_bundle_complete|flag:part1_hidden_evidence_ch05|campaign.P1.axis.record>=3', 'evidence').replace('flag:ch05_kim_ara_alive', 'alive')).join(' & '); const k = `${v.id.replace('P1_END_', '')} unmet[${miss}]`; (globalThis as any).__miss ??= {}; (globalThis as any).__miss[k] = ((globalThis as any).__miss[k] ?? 0) + 1; }
    counts[v.id] = (counts[v.id] ?? 0) + 1; if (v.fallback) { fallback += 1; defaults[v.id] = (defaults[v.id] ?? 0) + 1; }
    if (detail) rowsOut.push({ sig: axes.map((a) => `${a.key.replace("route.", "").replace("part1_", "").replace("ch05_", "")}=${String(values[a.key])}`).join(" "), ...v });
  }
  console.log(`-- ${name}: total ${states.length}, fallback ${fallback}`);
  for (const m of matrix) console.log(`   ${m.ending_id.padEnd(28)} ${String(counts[m.ending_id] ?? 0).padStart(4)}  ${(((counts[m.ending_id] ?? 0) * 100) / states.length).toFixed(1).padStart(5)}%  via-fallback ${defaults[m.ending_id] ?? 0}`);
  if (detail) console.log(Object.entries((globalThis as any).__miss ?? {}).sort().map(([k, v]) => `   ${k}: ${v}`).join(String.fromCharCode(10)));
  (globalThis as any).__miss = {};
  if (detail) fs.writeFileSync(`F:/temp/r221/fallback_${name}.json`, JSON.stringify(rowsOut, null, 1));
}
for (const name of Object.keys(rules)) if (!only || only === name) { try { run(name); } catch (e) { console.log(`-- ${name}: ${String(e).slice(0, 120)}`); } }
