// Re-declare docs/ops/PART1_SEMANTIC_PATH_DISTRIBUTION_AUTHORITY.json for ending matrix variant G
// (APR-DGB-P1-DEC-003, USER-20260906-P1-DECISIONS-001). Same schema and nine axes as the 2026-08-17 authority;
// calibration uses the app's real condition evaluator and resolver (the same pair gate 21 uses), so the counts
// are exactly what qa:part1:semantic-path-count will observe. Intended ranges are declared here for G.
//
//   npx tsx scripts/ops-part1-semantic-path-distribution-authority-g.ts --plan  --attempt-id=<id> --frozen-at-utc=<iso>
//   npx tsx scripts/ops-part1-semantic-path-distribution-authority-g.ts --apply --attempt-id=<id> --frozen-at-utc=<iso> \
//        --confirm-part1-semantic-path-distribution-authority-g --plan-digest=<sha256>
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { resolvePart1EndingRule, type EndingMatrixRule } from "../packages/app-runtime/src/content/part1EndingResolver";
import { checkConditions } from "../apps/part1/src/engine/conditions";
import type { GameState } from "../apps/part1/src/types/game";

const ROOT = path.resolve(import.meta.dirname, "..");
const CONFIRM = "--confirm-part1-semantic-path-distribution-authority-g";
const TARGET = "docs/ops/PART1_SEMANTIC_PATH_DISTRIBUTION_AUTHORITY.json";

const argv = process.argv.slice(2);
const has = (flag: string) => argv.includes(flag);
const valueArg = (prefix: string) => argv.find((arg) => arg.startsWith(prefix))?.slice(prefix.length) ?? null;
const planMode = has("--plan"), applyMode = has("--apply"), confirmed = has(CONFIRM);
const suppliedDigest = valueArg("--plan-digest="), attemptId = valueArg("--attempt-id="), frozenAt = valueArg("--frozen-at-utc=");
for (const arg of argv) if (!["--plan", "--apply", CONFIRM].includes(arg) && !["--plan-digest=", "--attempt-id=", "--frozen-at-utc=", "--variant="].some((p) => arg.startsWith(p))) throw new Error(`unknown_argument:${arg}`);
if (planMode === applyMode) throw new Error("exactly_one_mode_required");
if (confirmed && !applyMode) throw new Error("confirmation_without_apply");
if (!attemptId || !frozenAt) throw new Error("attempt_id_and_frozen_at_required");
if (!/^[0-9]{8}T[0-9]{9}Z-[0-9a-f]{8}$/u.test(attemptId)) throw new Error(`invalid_attempt_id:${attemptId}`);
if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/u.test(frozenAt) || Date.parse(frozenAt) >= Date.now()) throw new Error(`invalid_frozen_at_utc:${frozenAt}`);
if (applyMode && (!confirmed || !suppliedDigest)) throw new Error(`apply_requires:${CONFIRM},--plan-digest`);

const sha256 = (value: string | Buffer) => createHash("sha256").update(value).digest("hex");
const readRepo = (relative: string) => fs.readFileSync(path.join(ROOT, relative));
const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;

const current = JSON.parse(readRepo(TARGET).toString("utf8"));
const sourcePaths: string[] = current.source_files.map((row: { relative: string }) => row.relative);
if (sourcePaths.length !== 12) throw new Error(`source_files_count:${sourcePaths.length}`);
const sourceFiles = sourcePaths.map((relative) => ({ relative, bytes: readRepo(relative).length, sha256: sha256(readRepo(relative)) }));
const sourceFingerprint = sha256(JSON.stringify(sourceFiles));

const ch05 = JSON.parse(readRepo("private/content/data/chapters/ch05.json").toString("utf8")) as { ending_matrix: EndingMatrixRule[] };
const matrixProjection = ch05.ending_matrix.map((rule) => ({ ending_id: rule.ending_id, priority: rule.priority, conditions: rule.conditions }));
const MATRIX_G: Record<string, string[]> = {
  P1_END_MIRROR_WITNESS: ["route.truth=truth", "route.compassion=rescue", "route.control=bypass", "flag:part1_evidence_bundle_complete|flag:part1_hidden_evidence_ch05|campaign.P1.axis.record>=3", "flag:ch05_kim_ara_alive"],
  P1_END_SIGNAL_KEEPERS: ["route.truth=truth", "route.compassion=rescue", "route.control=lock", "flag:ch05_kim_ara_alive"],
  P1_END_SMUGGLER_TIDE: ["route.underworld=forge", "route.control=bypass", "route.truth=silence"],
  P1_END_CONTROLLED_PASSAGE: ["route.control=lock", "flag:ch05_data_first|campaign.P1.axis.order>=2", "route.truth=silence"],
  P1_END_ASHEN_ESCAPE: ["route.strain>=7", "!flag:ch05_kim_ara_alive"],
};
// 2026-09-06 variant H6 (APR-DGB-REM-002): controlled = lock + silence; signal = truth + lock + companion alive.
const MATRIX_H6: Record<string, string[]> = { ...MATRIX_G, P1_END_SIGNAL_KEEPERS: ["route.truth=truth", "route.control=lock", "flag:ch05_kim_ara_alive"], P1_END_CONTROLLED_PASSAGE: ["route.control=lock", "route.truth=silence"] };
// 2026-11-18 variant H7 (USER-20261118-P1-R213-ENDING-PRIORITY-55): same conditions as H6; only the ashen escape priority moves 110 -> 55 (ch05.json), so every other
// ending whose own conditions hold wins over it. Ranges for smuggler, controlled and ashen are re-declared below, written as a new variant with the old ones kept in
// range_redeclaration; the H6 entry is untouched.
const MATRIX_H7: Record<string, string[]> = { ...MATRIX_H6 };
const H6_RANGES = { P1_END_MIRROR_WITNESS: [400, 560], P1_END_SIGNAL_KEEPERS: [1100, 1400], P1_END_SMUGGLER_TIDE: [800, 1100], P1_END_CONTROLLED_PASSAGE: [1700, 2100], P1_END_ASHEN_ESCAPE: [5200, 5800] } as const;
const H7_RANGES = { P1_END_MIRROR_WITNESS: [400, 560], P1_END_SIGNAL_KEEPERS: [1100, 1400], P1_END_SMUGGLER_TIDE: [1100, 1400], P1_END_CONTROLLED_PASSAGE: [2300, 2700], P1_END_ASHEN_ESCAPE: [4300, 4800] } as const;
const H7_APPROVAL = "USER-20261118-P1-R213-ENDING-PRIORITY-55";
const OVERLAP_H6 = [
  { left: "P1_END_MIRROR_WITNESS", right: "P1_END_SMUGGLER_TIDE", winner: "P1_END_MIRROR_WITNESS", reason: "priority 100 > 70 when truth·rescue·bypass overlap forge (mirror needs truth, smuggler needs silence, so the overlap is empty after G)" },
  { left: "P1_END_ASHEN_ESCAPE", right: "all", winner: "P1_END_ASHEN_ESCAPE", reason: "priority 110 collapse only when route.strain>=7 AND ch05_kim_ara_alive is false; otherwise ashen is reached solely as the no-match fallback" },
];
const OVERLAP_H7 = [
  OVERLAP_H6[0],
  { left: "P1_END_ASHEN_ESCAPE", right: "P1_END_CONTROLLED_PASSAGE", winner: "P1_END_CONTROLLED_PASSAGE", reason: "priority 60 > 55 when route.strain>=7 AND ch05_kim_ara_alive is false overlap lock AND silence" },
  { left: "P1_END_ASHEN_ESCAPE", right: "P1_END_SMUGGLER_TIDE", winner: "P1_END_SMUGGLER_TIDE", reason: "priority 70 > 55 when route.strain>=7 AND ch05_kim_ara_alive is false overlap forge AND bypass AND silence" },
  { left: "P1_END_ASHEN_ESCAPE", right: "none", winner: "P1_END_ASHEN_ESCAPE", reason: "priority 55 is the lowest: ashen is reached when only its own conditions (route.strain>=7 AND ch05_kim_ara_alive false) hold, or as the no-match fallback" },
];
// 2026-11-27 variant H8 (USER-20261127-P1-R221-UNLOCK-BATTLE-ENDING): same conditions and priorities as H7; only the fallback rule of the resolver changes. When no ending's own conditions all hold, the ending
// with the fewest unmet conditions is taken (ties by priority), but never one with an unmet person/relay/forgery condition (Kim Ara alive, route.control, route.underworld); the default ashen ending
// is taken only when no ending is near. Ranges are re-declared: every ending at least 5 %, none above 40 %, at most 40 of the 512 paths on the default ending.
const MATRIX_H8: Record<string, string[]> = { ...MATRIX_H7 };
const H8_RANGES = { P1_END_MIRROR_WITNESS: [1500, 2100], P1_END_SIGNAL_KEEPERS: [1100, 1400], P1_END_SMUGGLER_TIDE: [1400, 1900], P1_END_CONTROLLED_PASSAGE: [2800, 3400], P1_END_ASHEN_ESCAPE: [1900, 2500] } as const;
const H8_APPROVAL = "USER-20261127-P1-R221-UNLOCK-BATTLE-ENDING";
const OVERLAP_H8 = [
  OVERLAP_H7[0],
  OVERLAP_H7[1],
  OVERLAP_H7[2],
  { left: "P1_END_ASHEN_ESCAPE", right: "none", winner: "P1_END_ASHEN_ESCAPE", reason: "priority 55 is the lowest: ashen is reached when its own conditions (route.strain>=7 AND ch05_kim_ara_alive false) hold, or as the default ending when no other ending is near (Kim Ara lost, relay bypassed, no forged pass)" },
  { left: "all", right: "all", winner: "closest ending", reason: "when no ending's conditions all hold, the ending with the fewest unmet conditions is taken (ties by priority); an ending with an unmet Kim Ara, route.control or route.underworld condition is never taken as the closest ending" },
];
const VARIANTS = {
  g: { matrix: MATRIX_G, approval: "APR-DGB-P1-DEC-003", status: "decision-g-frozen", ranges: { P1_END_MIRROR_WITNESS: [400, 560], P1_END_SIGNAL_KEEPERS: [550, 750], P1_END_SMUGGLER_TIDE: [800, 1100], P1_END_CONTROLLED_PASSAGE: [800, 1100], P1_END_ASHEN_ESCAPE: [6700, 7300] }, backup: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-09-06\p1-decisions-semantic-authority`, reason: "ending matrix variant G applied by scripts/ops-part1-ending-matrix-g.mjs (USER-20260906-P1-DECISIONS-001): ashen = strain>=7 AND companion dead; smuggler adds silence; mirror evidence OR; signal drops strain cap. Intended ranges re-declared for G; c12/c04 and runtime closure are resealed after this file." },
  h6: { matrix: MATRIX_H6, approval: "APR-DGB-REM-002", status: "decision-h6-frozen", ranges: { P1_END_MIRROR_WITNESS: [400, 560], P1_END_SIGNAL_KEEPERS: [1100, 1400], P1_END_SMUGGLER_TIDE: [800, 1100], P1_END_CONTROLLED_PASSAGE: [1700, 2100], P1_END_ASHEN_ESCAPE: [5200, 5800] }, backup: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-09-06\p1-remainder-semantic-authority`, reason: "ending matrix variant H6 applied by scripts/ops-part1-ending-matrix-g.mjs --variant=h6 (USER-20260906-P1-REMAINDER-001): controlled = lock AND silence (data_first gate dropped); signal = truth AND lock AND companion alive (compassion=rescue dropped). Measured 512-population: ashen 5469 · mirror 469 · signal 1250 · smuggler 938 · controlled 1875 bp. Intended ranges re-declared; c12/c04 and runtime closure are resealed after this file." },
  h8: { matrix: MATRIX_H8, approval: H8_APPROVAL, status: "decision-h8-frozen", ranges: H8_RANGES, backup: "E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-11-27/lane-r221/p1-r221-semantic-authority", reason: "ending matrix variant H8 (USER-20261127-P1-R221-UNLOCK-BATTLE-ENDING): conditions and priorities as H7; the fallback rule picks the closest ending (fewest unmet conditions, ties by priority, never one with an unmet Kim Ara / route.control / route.underworld condition) and takes the default ashen ending only when none is near" },
  h7: { matrix: MATRIX_H7, approval: H7_APPROVAL, status: "decision-h7-frozen", ranges: H7_RANGES, backup: "E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-11-18/lane-r213/p1-r213-semantic-authority", reason: "ending matrix variant H7 (USER-20261118-P1-R213-ENDING-PRIORITY-55): ashen escape priority 110 -> 55 in ch05.json, conditions unchanged; smuggler, controlled and ashen ranges re-declared. Measured 512-population: ashen 4531 · mirror 469 · signal 1250 · smuggler 1250 · controlled 2500 bp." },
} as const;
const variantArg = (argv.find((arg) => arg.startsWith("--variant="))?.slice("--variant=".length) ?? "g") as keyof typeof VARIANTS;
if (!VARIANTS[variantArg]) throw new Error(`unknown_variant:${variantArg}`);
const VARIANT = VARIANTS[variantArg];
const APPROVAL = VARIANT.approval;
const BACKUP_ROOT = VARIANT.backup;
for (const row of matrixProjection) if (JSON.stringify(row.conditions) !== JSON.stringify(VARIANT.matrix[row.ending_id])) throw new Error(`matrix_not_variant_${variantArg}:${row.ending_id}`);

type Axis = { key: string; domain: Array<string | boolean> };
const axes = current.canonicalization.axes as Axis[];
const expectedAxisKeys = ["route.truth", "route.compassion", "route.control", "route.underworld", "part1_evidence_bundle_complete", "part1_hidden_evidence_ch05", "ch05_kim_ara_alive", "ch05_data_first", "route.strain_bucket"];
if (JSON.stringify(axes.map((a) => a.key)) !== JSON.stringify(expectedAxisKeys)) throw new Error("axis_contract_mismatch");

const counts: Record<string, number> = Object.fromEntries(matrixProjection.map((r) => [r.ending_id, 0]));
let fallbackCount = 0;
let closestCount = 0;
let defaultCount = 0;
const walk = (index: number, values: Record<string, string | boolean>) => {
  if (index < axes.length) { for (const value of axes[index].domain) walk(index + 1, { ...values, [axes[index].key]: value }); return; }
  const state = {
    stats: { injury: 0, infection: 0, contamination: 0, "route.strain": values["route.strain_bucket"] === "gte7" ? 7 : 6, "route.truth": values["route.truth"], "route.compassion": values["route.compassion"], "route.control": values["route.control"], "route.underworld": values["route.underworld"] },
    flags: { part1_evidence_bundle_complete: values.part1_evidence_bundle_complete, part1_hidden_evidence_ch05: values.part1_hidden_evidence_ch05, ch05_kim_ara_alive: values.ch05_kim_ara_alive, ch05_data_first: values.ch05_data_first },
    inventory: [], completedEvents: [], currentEventId: null, currentChapterId: "CH05", campaign: { P1: { axis: { record: 0, order: 0 } } },
  } as unknown as GameState;
  const resolved = resolvePart1EndingRule(ch05.ending_matrix, (condition) => checkConditions([condition], state));
  counts[resolved.rule!.ending_id] += 1;
  if (resolved.usedFallback) fallbackCount += 1;
  if (resolved.basis === "closest") closestCount += 1;
  if (resolved.basis === "default") defaultCount += 1;
};
walk(0, {});
const total = Object.values(counts).reduce((s, v) => s + v, 0);
if (total !== 512 || Object.values(counts).some((v) => v < 1)) throw new Error(`calibration_population_invalid:${total}:${JSON.stringify(counts)}`);

// Intended ranges (basis points) declared per variant; measured G: 잿빛 7031 · 거울 469 · 신호 625 · 밀수 938 · 통제 938.
if (variantArg === "h8" && defaultCount > 40) throw new Error(`default_ending_paths_over_limit:${defaultCount}`);
const intendedRanges = Object.fromEntries(Object.entries(VARIANT.ranges).map(([id, [min, max]]) => [id, { min_basis_points: min, max_basis_points: max }])) as Record<string, { min_basis_points: number; max_basis_points: number }>;
const shares = Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, Math.round((v * 10000) / total)]));
for (const [id, range] of Object.entries(intendedRanges)) if (shares[id] < range.min_basis_points || shares[id] > range.max_basis_points) throw new Error(`calibration_outside_intended:${id}:${shares[id]}`);
const minimumSum = Object.values(intendedRanges).reduce((s, r) => s + r.min_basis_points, 0);
const maximumSum = Object.values(intendedRanges).reduce((s, r) => s + r.max_basis_points, 0);
if (!(minimumSum <= 10000 && maximumSum >= 10000)) throw new Error("ranges_do_not_cover_10000");

const canonicalRules = [
  ...current.canonicalization.rules,
  "campaign.P1.axis.* alternatives inside an OR condition are outside the nine axes and evaluate false in calibration (record 0, order 0).",
  "AND is expressed as separate array entries; the engine evaluates '|' as OR inside one entry and does not parse '&'.",
];
const unsigned = {
  schema: current.schema,
  frozen_at_utc: frozenAt,
  approval: APPROVAL,
  status: VARIANT.status,
  source_files: sourceFiles,
  source_fingerprint_sha256: sourceFingerprint,
  selector_projection: matrixProjection,
  selector_projection_sha256: sha256(JSON.stringify(matrixProjection)),
  canonicalization: { rules: canonicalRules, rules_sha256: sha256(JSON.stringify(canonicalRules)), axes },
  eligible_terminal_definition: current.eligible_terminal_definition,
  collapse_priority: [...matrixProjection].sort((l, r) => Number(r.priority) - Number(l.priority)).map(({ ending_id, priority }) => ({ ending_id, priority })).concat([{ ending_id: "P1_END_ASHEN_ESCAPE", priority: "fallback" as unknown as number }]),
  overlap_resolution: variantArg === "h8" ? OVERLAP_H8 : variantArg === "h7" ? OVERLAP_H7 : OVERLAP_H6,
  calibration: { implementation: "engine evaluator (checkConditions) + resolvePart1EndingRule over the nine-axis population", population: total, counts, fallback_count: fallbackCount, ...(variantArg === "h8" ? { closest_ending_paths: closestCount, default_ending_paths: defaultCount, default_ending_path_limit: 40 } : {}), shares_basis_points: shares },
  intended_distribution_ranges_basis_points: intendedRanges,
  range_checks: { all_five_nonzero_in_calibration: true, minimum_sum: minimumSum, maximum_sum: maximumSum, covers_10000: true },
  ...(variantArg === "h8" ? { range_redeclaration: {
    approval: H8_APPROVAL,
    declared_on: "2026-11-27",
    decision: "fallback rule of the ending resolver changed (closest ending instead of the default ashen ending) and intended ranges re-declared as a new variant; the user approved this chat decision in advance of the counter run (11-24 battle design + ending verdict, 11-27 go ahead with everything that is properly in progress)",
    previous_variant_status: current.status,
    previous_authority_sha256: current.authority_sha256,
    previous_ashen_priority: 55,
    new_ashen_priority: 55,
    previous_ranges_basis_points: current.intended_distribution_ranges_basis_points,
    previous_counts: current.calibration.counts,
    previous_shares_basis_points: current.calibration.shares_basis_points,
    changed_ranges: Object.fromEntries(Object.keys(H8_RANGES).map((id) => [id, { from: H7_RANGES[id as keyof typeof H7_RANGES], to: H8_RANGES[id as keyof typeof H8_RANGES] }])),
    reason: "with the closest-ending fallback the counts move from [24, 64, 64, 128, 232] (152 default-ending paths) to the declared distribution; the default ending is reached by at most 40 of 512 paths and every ending holds at least 5 % and at most 40 %.",
  } } : {}),
  ...(variantArg === "h7" ? { range_redeclaration: {
    approval: H7_APPROVAL,
    declared_on: "2026-11-18",
    decision: "ashen escape priority 110 -> 55 and intended ranges re-declared as a new variant; the user approved this chat decision in advance of the counter run",
    previous_variant_status: current.status,
    previous_authority_sha256: current.authority_sha256,
    previous_ashen_priority: 110,
    new_ashen_priority: 55,
    previous_ranges_basis_points: current.intended_distribution_ranges_basis_points,
    previous_counts: current.calibration.counts,
    previous_shares_basis_points: current.calibration.shares_basis_points,
    changed_ranges: Object.fromEntries(Object.keys(H7_RANGES).filter((id) => JSON.stringify(H7_RANGES[id as keyof typeof H7_RANGES]) !== JSON.stringify(H6_RANGES[id as keyof typeof H6_RANGES])).map((id) => [id, { from: H6_RANGES[id as keyof typeof H6_RANGES], to: H7_RANGES[id as keyof typeof H7_RANGES] }])),
    reason: "with priority 55 the smuggler tide, controlled passage and ashen escape counts move to [64, 128, 232] of 512; the old ranges no longer contain them.",
  } } : {}),
  mutation_rule: current.mutation_rule,
  refresh_reason: VARIANT.reason,
  supersedes_authority_sha256: current.authority_sha256,
};
const authority = { ...unsigned, authority_sha256: sha256(JSON.stringify(unsigned)) };
const before = readRepo(TARGET);
const after = Buffer.from(json(authority));
const plan = { schema: "donggrol.p1_semantic_authority_g_plan.v1", approval: APPROVAL, attempt_id: attemptId, frozen_at_utc: frozenAt, target: TARGET, before_sha256: sha256(before), after_sha256: sha256(after), supersedes: current.authority_sha256, authority_sha256: authority.authority_sha256, source_fingerprint_sha256: sourceFingerprint, selector_projection_sha256: unsigned.selector_projection_sha256, calibration: unsigned.calibration, intended: intendedRanges };
const planDigest = sha256(JSON.stringify(plan));
const attemptDir = path.join(BACKUP_ROOT, attemptId);
if (planMode) { console.log(JSON.stringify({ ...plan, plan_digest: planDigest, status: "planned", writes: 0 }, null, 2)); process.exit(0); }
if (suppliedDigest !== planDigest) throw new Error(`plan_digest_mismatch:${planDigest}`);
if (fs.existsSync(attemptDir)) throw new Error(`attempt_dir_exists:${attemptDir}`);
const backupFile = path.join(attemptDir, "files", ...TARGET.split("/"));
fs.mkdirSync(path.dirname(backupFile), { recursive: true });
fs.copyFileSync(path.join(ROOT, TARGET), backupFile);
if (sha256(fs.readFileSync(backupFile)) !== plan.before_sha256) throw new Error("backup_readback_mismatch");
fs.writeFileSync(path.join(attemptDir, "prechange-manifest.json"), json({ schema: "donggrol.prechange_manifest.v1", approval: APPROVAL, attempt_id: attemptId, files: [{ relative: TARGET, bytes: before.length, sha256: plan.before_sha256, backup: backupFile }] }));
if (sha256(fs.readFileSync(path.join(ROOT, TARGET))) !== plan.before_sha256) throw new Error("cas_mismatch_before_write");
const tmp = path.join(ROOT, `${TARGET}.${attemptId}.tmp`);
fs.writeFileSync(tmp, after);
if (sha256(fs.readFileSync(tmp)) !== plan.after_sha256) { fs.rmSync(tmp); throw new Error("tmp_readback_mismatch"); }
fs.renameSync(tmp, path.join(ROOT, TARGET));
const finalSha = sha256(fs.readFileSync(path.join(ROOT, TARGET)));
const result = { schema: "donggrol.p1_semantic_authority_g_apply_result.v1", approval: APPROVAL, attempt_id: attemptId, plan_digest: planDigest, status: finalSha === plan.after_sha256 ? "committed-preverification" : "failed-closed", target: TARGET, before_sha256: plan.before_sha256, after_sha256: finalSha, authority_sha256: authority.authority_sha256, backup_dir: attemptDir, applied_at_utc: new Date().toISOString() };
fs.writeFileSync(path.join(attemptDir, "apply-result.json"), json(result));
console.log(JSON.stringify(result, null, 2));
if (result.status !== "committed-preverification") process.exit(1);
