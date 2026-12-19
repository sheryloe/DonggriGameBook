/**
 * r212: table of which ending the CH05 matrix gives for every combination of the route values the endings ask for,
 * and where the ending screen's 「우선순위가 앞선」 sentence (EndingCompass overriddenBy) can appear.
 *
 * Run from the repo root:  npx tsx tools/p1-lanes/measure/probe_ending_variants.ts [--ashen=55] [--json=out.json]
 * --ashen=N  evaluates the matrix with the ashen escape priority replaced by N (default: the value in ch05.json).
 * Read-only. The matrix is evaluated by selectPart1Ending (the same code the ending screen uses); the sentence
 * condition is the one in EndingCompass.overriddenBy (applied priority > row priority, every condition of the row held).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { selectPart1Ending } from "../../../apps/part1/src/utils/survival";
import { checkConditions } from "../../../apps/part1/src/engine/conditions";
import { hasCompletePart1Evidence } from "../../../packages/app-runtime/src/services/campaignHandoff";
import type { EndingMatrixRule } from "../../../packages/app-runtime/src/content/part1EndingResolver";
import type { GameState } from "../../../apps/part1/src/types/game";

const arg = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const chapter = JSON.parse(readFileSync(resolve("private/content/data/chapters/ch05.json"), "utf8")) as { ending_matrix: EndingMatrixRule[] };
const matrix: EndingMatrixRule[] = chapter.ending_matrix.map((rule) => ({ ...rule }));
const ashenOverride = arg("ashen");
if (ashenOverride) matrix.find((rule) => rule.ending_id === "P1_END_ASHEN_ESCAPE")!.priority = Number(ashenOverride);

const SHORT: Record<string, string> = { P1_END_MIRROR_WITNESS: "거울", P1_END_SIGNAL_KEEPERS: "신호", P1_END_SMUGGLER_TIDE: "밀수", P1_END_CONTROLLED_PASSAGE: "통제", P1_END_ASHEN_ESCAPE: "잿빛" };
const priority = (id: string) => Number(matrix.find((rule) => rule.ending_id === id)?.priority ?? 0);

type Variant = { truth: string; control: string; compassion: string; underworld: string; strain: number; evidence: boolean; ara: boolean };
const variants: Variant[] = [];
for (const truth of ["truth", "silence"]) for (const control of ["lock", "bypass"]) for (const compassion of ["rescue", "leave"]) for (const underworld of ["forge", "clean"])
  for (const strain of [3, 9]) for (const evidence of [true, false]) for (const ara of [true, false]) variants.push({ truth, control, compassion, underworld, strain, evidence, ara });

function build(v: Variant): GameState {
  const flags: Record<string, boolean> = { ch05_kim_ara_alive: v.ara };
  if (v.evidence) Object.assign(flags, { part1_evidence_ch01: true, part1_evidence_ch02: true, part1_evidence_ch03: true, part1_evidence_ch04: true });
  return { stats: { injury: 10, contamination: 10, "route.truth": v.truth, "route.control": v.control, "route.compassion": v.compassion, "route.underworld": v.underworld, "route.strain": v.strain }, flags, inventory: [], failedQuestIds: [], restCount: 1 } as unknown as GameState;
}

const rows: Array<Record<string, unknown>> = [];
const tally: Record<string, number> = {};
const sentenceBy: Record<string, number> = {};
let fallbackCount = 0;
let unexplained = 0;
for (const v of variants) {
  const state = build(v);
  const verdict = selectPart1Ending(state, matrix);
  const checkState = { ...state, flags: { ...state.flags, part1_evidence_bundle_complete: hasCompletePart1Evidence(state.flags) } } as unknown as Parameters<typeof checkConditions>[1];
  // Rows whose every condition holds but which were not the ending: the screen says why. Explained by a higher priority = the 「우선순위가 앞선」 sentence.
  const fullyMetOthers = matrix.filter((rule) => rule.ending_id !== verdict.endingId && rule.conditions.every((c) => checkConditions([String(c)], checkState)));
  const overridden = fullyMetOthers.map((rule) => ({ id: rule.ending_id, explained: priority(verdict.endingId) > priority(rule.ending_id) }));
  const fallback = verdict.reasons.some((r) => r.includes("기본 결말"));
  tally[verdict.endingId] = (tally[verdict.endingId] ?? 0) + 1;
  if (fallback) fallbackCount += 1;
  for (const o of overridden) {
    if (o.explained) sentenceBy[`${SHORT[o.id]}←${SHORT[verdict.endingId]}`] = (sentenceBy[`${SHORT[o.id]}←${SHORT[verdict.endingId]}`] ?? 0) + 1;
    else unexplained += 1;
  }
  rows.push({ ...v, ending: verdict.endingId, fallback, overridden });
}

const out = { ashenPriority: priority("P1_END_ASHEN_ESCAPE"), total: variants.length, tally, fallbackCount, sentenceBy, unexplained };
console.log(JSON.stringify(out, null, 1));
// Same-strain high slice: the combinations where the ashen escape's strain >= 7 holds.
const grid: Record<string, Record<string, number>> = {};
for (const r of rows as Array<Variant & { ending: string }>) {
  const key = `strain${r.strain >= 7 ? "9" : "3"}_ara${r.ara ? "alive" : "lost"}`;
  grid[key] = grid[key] ?? {};
  grid[key][SHORT[r.ending]] = (grid[key][SHORT[r.ending]] ?? 0) + 1;
}
console.log(JSON.stringify(grid, null, 1));
const jsonPath = arg("json");
if (jsonPath) writeFileSync(jsonPath, JSON.stringify({ ...out, grid, rows }, null, 1));
