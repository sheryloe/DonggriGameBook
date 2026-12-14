/**
 * r212: the 512-path normalized population of the semantic path authority, counted with the matrix as it is and with the ashen escape priority replaced.
 * Same walk as scripts/ops-part1-semantic-path-distribution-authority-g.ts (real evaluator + resolver). Read-only.
 *   npx tsx tools/p1-lanes/measure/probe_path_population.ts [--ashen=55]
 */
import fs from "node:fs";
import { resolvePart1EndingRule, type EndingMatrixRule } from "../../../packages/app-runtime/src/content/part1EndingResolver";
import { checkConditions } from "../../../apps/part1/src/engine/conditions";
import type { GameState } from "../../../apps/part1/src/types/game";
const arg = process.argv.find((a) => a.startsWith("--ashen="))?.slice(8);
const ch05 = JSON.parse(fs.readFileSync("private/content/data/chapters/ch05.json", "utf8")) as { ending_matrix: EndingMatrixRule[] };
const matrix = ch05.ending_matrix.map((r) => ({ ...r }));
if (arg) matrix.find((r) => r.ending_id === "P1_END_ASHEN_ESCAPE")!.priority = Number(arg);
const current = JSON.parse(fs.readFileSync("docs/ops/PART1_SEMANTIC_PATH_DISTRIBUTION_AUTHORITY.json", "utf8"));
const axes = current.canonicalization.axes as Array<{ key: string; domain: Array<string | boolean> }>;
const counts: Record<string, number> = Object.fromEntries(matrix.map((r) => [r.ending_id, 0]));
let fallback = 0;
const walk = (i: number, v: Record<string, string | boolean>) => {
  if (i < axes.length) { for (const value of axes[i].domain) walk(i + 1, { ...v, [axes[i].key]: value }); return; }
  const state = { stats: { injury: 0, infection: 0, contamination: 0, "route.strain": v["route.strain_bucket"] === "gte7" ? 7 : 6, "route.truth": v["route.truth"], "route.compassion": v["route.compassion"], "route.control": v["route.control"], "route.underworld": v["route.underworld"] }, flags: { part1_evidence_bundle_complete: v.part1_evidence_bundle_complete, part1_hidden_evidence_ch05: v.part1_hidden_evidence_ch05, ch05_kim_ara_alive: v.ch05_kim_ara_alive, ch05_data_first: v.ch05_data_first }, inventory: [], completedEvents: [], currentEventId: null, currentChapterId: "CH05", campaign: { P1: { axis: { record: 0, order: 0 } } } } as unknown as GameState;
  const r = resolvePart1EndingRule(matrix, (c) => checkConditions([c], state));
  counts[r.rule!.ending_id] += 1; if (r.usedFallback) fallback += 1;
};
walk(0, {});
const total = Object.values(counts).reduce((s, x) => s + x, 0);
console.log(JSON.stringify({ ashenPriority: matrix.find((r) => r.ending_id === "P1_END_ASHEN_ESCAPE")!.priority, total, counts, fallback, shares_bp: Object.fromEntries(Object.entries(counts).map(([k, x]) => [k, Math.round((x * 10000) / total)])), intended: current.intended_distribution_ranges_basis_points }, null, 1));
