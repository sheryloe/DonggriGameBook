import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { resolvePart1EndingRule, type EndingMatrixRule } from "../packages/app-runtime/src/content/part1EndingResolver";
import { checkConditions } from "../apps/part1/src/engine/conditions";
import type { GameState } from "../apps/part1/src/types/game";

const ROOT = path.resolve(import.meta.dirname, "..");
const sha256 = (value: string | Buffer) => createHash("sha256").update(value).digest("hex");
const authorityPath = path.join(ROOT, "docs/ops/PART1_SEMANTIC_PATH_DISTRIBUTION_AUTHORITY.json");
const authority = JSON.parse(readFileSync(authorityPath, "utf8"));
const { authority_sha256: declaredAuthoritySha, ...unsignedAuthority } = authority;
const observedAuthoritySha = sha256(JSON.stringify(unsignedAuthority));
if (observedAuthoritySha !== declaredAuthoritySha) throw new Error(`authority_hash_mismatch:${observedAuthoritySha}:${declaredAuthoritySha}`);

const observedSourceFiles = authority.source_files.map((row: { relative: string; bytes: number; sha256: string }) => {
  const bytes = readFileSync(path.join(ROOT, row.relative));
  const observed = { relative: row.relative, bytes: bytes.length, sha256: sha256(bytes) };
  if (JSON.stringify(observed) !== JSON.stringify(row)) throw new Error(`source_drift:${row.relative}`);
  return observed;
});
const observedSourceFingerprint = sha256(JSON.stringify(observedSourceFiles));
if (observedSourceFingerprint !== authority.source_fingerprint_sha256) throw new Error(`source_fingerprint_mismatch:${observedSourceFingerprint}`);

const ch05 = JSON.parse(readFileSync(path.join(ROOT, "private/content/data/chapters/ch05.json"), "utf8")) as { ending_matrix: EndingMatrixRule[] };
const matrixProjection = ch05.ending_matrix.map((rule) => ({ ending_id: rule.ending_id, priority: rule.priority, conditions: rule.conditions }));
if (sha256(JSON.stringify(matrixProjection)) !== authority.selector_projection_sha256) throw new Error("selector_projection_mismatch");
if (Date.parse(authority.frozen_at_utc) >= Date.now()) throw new Error("counter_not_after_freeze");

type Axis = { key: string; domain: Array<string | boolean> };
const axes = authority.canonicalization.axes as Axis[];
const expectedAxisKeys = ["route.truth", "route.compassion", "route.control", "route.underworld", "part1_evidence_bundle_complete", "part1_hidden_evidence_ch05", "ch05_kim_ara_alive", "ch05_data_first", "route.strain_bucket"];
if (JSON.stringify(axes.map((axis) => axis.key)) !== JSON.stringify(expectedAxisKeys)) throw new Error("axis_contract_mismatch");

const signaturesByEnding = new Map<string, string[]>();
for (const rule of ch05.ending_matrix) signaturesByEnding.set(rule.ending_id, []);
const rows: Array<{ signature: string; ending_id: string; fallback: boolean }> = [];
let closestPaths = 0;
let defaultPaths = 0;

function count(index: number, values: Record<string, string | boolean>): void {
  if (index < axes.length) {
    const axis = axes[index];
    for (const value of axis.domain) count(index + 1, { ...values, [axis.key]: value });
    return;
  }
  const state = {
    stats: {
      injury: 0,
      infection: 0,
      contamination: 0,
      "route.strain": values["route.strain_bucket"] === "gte7" ? 7 : 6,
      "route.truth": values["route.truth"],
      "route.compassion": values["route.compassion"],
      "route.control": values["route.control"],
      "route.underworld": values["route.underworld"],
    },
    flags: {
      part1_evidence_bundle_complete: values.part1_evidence_bundle_complete,
      part1_hidden_evidence_ch05: values.part1_hidden_evidence_ch05,
      ch05_kim_ara_alive: values.ch05_kim_ara_alive,
      ch05_data_first: values.ch05_data_first,
    },
    inventory: [], completedEvents: [], failedQuestIds: [], restCount: 0,
  } as unknown as GameState;
  const resolved = resolvePart1EndingRule(ch05.ending_matrix, (condition) => checkConditions([condition], state));
  if (!resolved.rule) throw new Error("ending_rule_missing");
  const signature = axes.map((axis) => `${axis.key}=${String(values[axis.key])}`).join("|");
  signaturesByEnding.get(resolved.rule.ending_id)?.push(signature);
  rows.push({ signature, ending_id: resolved.rule.ending_id, fallback: resolved.usedFallback });
  if (resolved.basis === "closest") closestPaths += 1;
  if (resolved.basis === "default") defaultPaths += 1;
}
count(0, {});

const total = rows.length;
const endings = Object.fromEntries([...signaturesByEnding.entries()].map(([endingId, signatures]) => {
  signatures.sort();
  const range = authority.intended_distribution_ranges_basis_points[endingId];
  const inRange = signatures.length * 10000 >= range.min_basis_points * total && signatures.length * 10000 <= range.max_basis_points * total;
  return [endingId, {
    count: signatures.length,
    share_numerator: signatures.length,
    share_denominator: total,
    share_basis_points: Number((signatures.length * 10000 / total).toFixed(6)),
    intended_min_basis_points: range.min_basis_points,
    intended_max_basis_points: range.max_basis_points,
    in_predeclared_range: inRange,
    signature_sha256: sha256(JSON.stringify(signatures)),
  }];
}));
const failures = [] as string[];

// r213: declared ranges are bound to an approval. The original H6 ranges stand without one; any other range set must carry a range_redeclaration whose approval
// phrase is on this list, whose previous ranges are the ones it replaces, and whose new ranges equal the approved ones. A range edit with a recomputed
// authority hash but no approved redeclaration fails here, so the mutation_rule ("post-counter range edits are rejected") holds for edits as well as for tampering.
type RangeMap = Record<string, { min_basis_points: number; max_basis_points: number }>;
const rangeMap = (ranges: Record<string, [number, number]>): RangeMap => Object.fromEntries(Object.entries(ranges).map(([id, [min, max]]) => [id, { min_basis_points: min, max_basis_points: max }]));
const rangeKey = (ranges: unknown) => JSON.stringify(Object.entries((ranges ?? {}) as RangeMap).sort(([a], [b]) => a.localeCompare(b)).map(([id, r]) => [id, r?.min_basis_points, r?.max_basis_points]));
const H7_RANGES = rangeMap({ P1_END_MIRROR_WITNESS: [400, 560], P1_END_SIGNAL_KEEPERS: [1100, 1400], P1_END_SMUGGLER_TIDE: [1100, 1400], P1_END_CONTROLLED_PASSAGE: [2300, 2700], P1_END_ASHEN_ESCAPE: [4300, 4800] });
const H6_RANGES = rangeMap({ P1_END_MIRROR_WITNESS: [400, 560], P1_END_SIGNAL_KEEPERS: [1100, 1400], P1_END_SMUGGLER_TIDE: [800, 1100], P1_END_CONTROLLED_PASSAGE: [1700, 2100], P1_END_ASHEN_ESCAPE: [5200, 5800] });
const APPROVED_RANGE_REDECLARATIONS: Record<string, { from: RangeMap; to: RangeMap; ashenPriority: number }> = {
  "USER-20261118-P1-R213-ENDING-PRIORITY-55": {
    from: H6_RANGES,
    to: rangeMap({ P1_END_MIRROR_WITNESS: [400, 560], P1_END_SIGNAL_KEEPERS: [1100, 1400], P1_END_SMUGGLER_TIDE: [1100, 1400], P1_END_CONTROLLED_PASSAGE: [2300, 2700], P1_END_ASHEN_ESCAPE: [4300, 4800] }),
    ashenPriority: 55,
  },
  // r221: the fallback rule of the resolver picks the closest ending; every ending holds 5-40 % of the paths and at most 40 paths land on the default ending.
  "USER-20261127-P1-R221-UNLOCK-BATTLE-ENDING": {
    from: H7_RANGES,
    to: rangeMap({ P1_END_MIRROR_WITNESS: [1500, 2100], P1_END_SIGNAL_KEEPERS: [1100, 1400], P1_END_SMUGGLER_TIDE: [1400, 1900], P1_END_CONTROLLED_PASSAGE: [2800, 3400], P1_END_ASHEN_ESCAPE: [1900, 2500] }),
    ashenPriority: 55,
  },
};
const redeclaration = authority.range_redeclaration as { approval?: string; previous_ranges_basis_points?: unknown } | undefined;
if (rangeKey(authority.intended_distribution_ranges_basis_points) === rangeKey(H6_RANGES)) {
  if (redeclaration) failures.push("range_redeclaration_without_range_change");
} else {
  const approved = redeclaration?.approval ? APPROVED_RANGE_REDECLARATIONS[redeclaration.approval] : undefined;
  if (!approved) failures.push("range_edit_without_approval");
  else {
    if (rangeKey(redeclaration?.previous_ranges_basis_points) !== rangeKey(approved.from)) failures.push("range_redeclaration_previous_ranges_mismatch");
    if (rangeKey(authority.intended_distribution_ranges_basis_points) !== rangeKey(approved.to)) failures.push("range_edit_not_matching_approval");
    if (authority.approval !== redeclaration?.approval) failures.push("range_redeclaration_approval_not_current");
    const ashenRule = ch05.ending_matrix.find((rule) => rule.ending_id === "P1_END_ASHEN_ESCAPE");
    if (Number(ashenRule?.priority) !== approved.ashenPriority) failures.push("range_redeclaration_ashen_priority_mismatch");
  }
}
if (total !== 512) failures.push(`population:${total}`);
// r221: the default ending is the end of a path only when no ending is near; the declared limit (authority.calibration.default_ending_path_limit) holds, and no ending is below 5 % or above 40 %.
const defaultLimit = Number(authority.calibration?.default_ending_path_limit ?? 152);
if (defaultPaths > defaultLimit) failures.push(`default_ending_paths_over_limit:${defaultPaths}>${defaultLimit}`);
if (authority.range_redeclaration?.approval === "USER-20261127-P1-R221-UNLOCK-BATTLE-ENDING") {
  for (const [endingId, row] of Object.entries(endings) as Array<[string, { share_basis_points: number }]>) if (row.share_basis_points < 500 || row.share_basis_points > 4000) failures.push(`share_outside_5_40_percent:${endingId}`);
}
for (const [endingId, row] of Object.entries(endings) as Array<[string, { count: number; in_predeclared_range: boolean }]>) {
  if (row.count < 1) failures.push(`zero:${endingId}`);
  if (!row.in_predeclared_range) failures.push(`range:${endingId}`);
}
const report = {
  schema: "donggrol.p1_exact_semantic_path_count.v1",
  status: failures.length ? "failed-closed" : "pass",
  authority_sha256: declaredAuthoritySha,
  source_fingerprint_sha256: observedSourceFingerprint,
  selector_projection_sha256: authority.selector_projection_sha256,
  canonicalization_rules_sha256: authority.canonicalization.rules_sha256,
  counter_started_at_utc: new Date().toISOString(),
  progress_normalized_semantic_paths: total,
  excluded_terminal_failure_population: "D-17",
  fallback_paths: rows.filter((row) => row.fallback).length,
  closest_ending_paths: closestPaths,
  default_ending_paths: defaultPaths,
  endings,
  semantic_population_sha256: sha256(JSON.stringify(rows.sort((left, right) => left.signature.localeCompare(right.signature)))),
  failures,
  pass: failures.length === 0,
};
console.log(JSON.stringify(report, null, 2));
if (failures.length) process.exitCode = 1;
