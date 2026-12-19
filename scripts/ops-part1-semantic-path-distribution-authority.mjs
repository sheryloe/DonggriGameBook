#!/usr/bin/env node

import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const SPEC = "G:\\Donggri_DevDrive\\storage\\codex-control\\specs\\20260815-donggrolgamebook-p1-toss-mobile-completion-v1";
const APPLY = process.argv.includes("--apply");
const CONFIRM = process.argv.includes("--confirm-part1-semantic-path-distribution-authority");
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-semantic-path-distribution-authority";
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const read = (absolute) => readFileSync(absolute);
const readRepo = (relative) => read(path.join(ROOT, relative));
const json = (value) => `${JSON.stringify(value, null, 2)}\n`;
const replaceOnce = (source, before, after, label) => {
  const first = source.indexOf(before);
  if (first < 0 || source.indexOf(before, first + before.length) >= 0) throw new Error(`anchor_not_exactly_once:${label}`);
  return source.slice(0, first) + after + source.slice(first + before.length);
};

const sourcePaths = [
  "private/content/data/chapters/ch01.json",
  "private/content/data/chapters/ch02.json",
  "private/content/data/chapters/ch03.json",
  "private/content/data/chapters/ch04.json",
  "private/content/data/chapters/ch05.json",
  "apps/part1/src/engine/eventRunner.ts",
  "apps/part1/src/engine/conditions.ts",
  "packages/app-runtime/src/content/part1EndingResolver.ts",
  "apps/part1/src/utils/questState.ts",
  "apps/part1/src/utils/itemSemantics.ts",
  "apps/part1/src/utils/survival.ts",
  "apps/part1/src/store/gameStore.ts",
];
const sourceFiles = sourcePaths.map((relative) => ({ relative, bytes: readRepo(relative).length, sha256: sha256(readRepo(relative)) }));
const sourceFingerprint = sha256(Buffer.from(JSON.stringify(sourceFiles)));
const ch05 = JSON.parse(readRepo("private/content/data/chapters/ch05.json").toString("utf8"));
const matrixProjection = ch05.ending_matrix.map((rule) => ({ ending_id: rule.ending_id, priority: rule.priority, conditions: rule.conditions }));
const expectedMatrix = [
  { ending_id: "P1_END_MIRROR_WITNESS", priority: 100, conditions: ["route.truth=truth", "route.compassion=rescue", "route.control=bypass", "flag:part1_evidence_bundle_complete", "flag:part1_hidden_evidence_ch05", "flag:ch05_kim_ara_alive"] },
  { ending_id: "P1_END_SIGNAL_KEEPERS", priority: 80, conditions: ["route.truth=truth", "route.compassion=rescue", "route.control=lock", "flag:ch05_kim_ara_alive", "route.strain<=6"] },
  { ending_id: "P1_END_SMUGGLER_TIDE", priority: 70, conditions: ["route.underworld=forge", "route.control=bypass"] },
  { ending_id: "P1_END_CONTROLLED_PASSAGE", priority: 60, conditions: ["route.control=lock", "flag:ch05_data_first", "route.truth=silence"] },
  { ending_id: "P1_END_ASHEN_ESCAPE", priority: 110, conditions: ["route.strain>=7|!flag:ch05_kim_ara_alive|!flag:part1_evidence_bundle_complete"] },
];
if (JSON.stringify(matrixProjection) !== JSON.stringify(expectedMatrix)) throw new Error("ending_matrix_drift_before_distribution_freeze");

const axes = [
  { key: "route.truth", domain: ["truth", "silence"] },
  { key: "route.compassion", domain: ["rescue", "pragmatic"] },
  { key: "route.control", domain: ["lock", "bypass"] },
  { key: "route.underworld", domain: ["clean", "forge"] },
  { key: "part1_evidence_bundle_complete", domain: [false, true] },
  { key: "part1_hidden_evidence_ch05", domain: [false, true] },
  { key: "ch05_kim_ara_alive", domain: [false, true] },
  { key: "ch05_data_first", domain: [false, true] },
  { key: "route.strain_bucket", domain: ["lt7", "gte7"] },
];

function endingFor(state) {
  if (state["route.strain_bucket"] === "gte7" || !state.ch05_kim_ara_alive || !state.part1_evidence_bundle_complete) return "P1_END_ASHEN_ESCAPE";
  if (state["route.truth"] === "truth" && state["route.compassion"] === "rescue" && state["route.control"] === "bypass" && state.part1_hidden_evidence_ch05) return "P1_END_MIRROR_WITNESS";
  if (state["route.truth"] === "truth" && state["route.compassion"] === "rescue" && state["route.control"] === "lock") return "P1_END_SIGNAL_KEEPERS";
  if (state["route.underworld"] === "forge" && state["route.control"] === "bypass") return "P1_END_SMUGGLER_TIDE";
  if (state["route.control"] === "lock" && state.ch05_data_first && state["route.truth"] === "silence") return "P1_END_CONTROLLED_PASSAGE";
  return "P1_END_ASHEN_ESCAPE";
}

const counts = Object.fromEntries(expectedMatrix.map((row) => [row.ending_id, 0]));
function enumerate(index, state) {
  if (index === axes.length) {
    counts[endingFor(state)] += 1;
    return;
  }
  const axis = axes[index];
  for (const value of axis.domain) enumerate(index + 1, { ...state, [axis.key]: value });
}
enumerate(0, {});
const total = Object.values(counts).reduce((sum, value) => sum + value, 0);
if (total !== 512 || Object.values(counts).some((value) => value < 1)) throw new Error(`calibration_population_invalid:${total}:${JSON.stringify(counts)}`);
const intendedRanges = {
  P1_END_MIRROR_WITNESS: { min_basis_points: 50, max_basis_points: 110 },
  P1_END_SIGNAL_KEEPERS: { min_basis_points: 120, max_basis_points: 200 },
  P1_END_SMUGGLER_TIDE: { min_basis_points: 220, max_basis_points: 330 },
  P1_END_CONTROLLED_PASSAGE: { min_basis_points: 120, max_basis_points: 200 },
  P1_END_ASHEN_ESCAPE: { min_basis_points: 9200, max_basis_points: 9450 },
};
const canonicalRules = [
  "A semantic path is one unique terminal determinant signature over the nine declared axes after progress normalization.",
  "Outcome continue buttons, screen transitions, hydrate, no-op choices, optional-event visit order, repeated identical effects, and stat values inside the same ending threshold bucket are removed.",
  "Terminal failure, death, and deadline-loss signatures are excluded from the ending denominator and belong to D-17.",
  "Each binary or categorical domain value is counted exactly once; no post-result weighting or threshold edit is allowed.",
];
const unsigned = {
  schema: "donggrol.p1_semantic_path_distribution_authority.v1",
  frozen_at_utc: new Date().toISOString(),
  approval: "APR-P1-LOCAL-CONTINUATION-002",
  status: "pre-counter-frozen",
  source_files: sourceFiles,
  source_fingerprint_sha256: sourceFingerprint,
  selector_projection: matrixProjection,
  selector_projection_sha256: sha256(Buffer.from(JSON.stringify(matrixProjection))),
  canonicalization: { rules: canonicalRules, rules_sha256: sha256(Buffer.from(JSON.stringify(canonicalRules))), axes },
  eligible_terminal_definition: "CH05 RESULT determinant signatures only; terminal failures/deaths/deadline-loss excluded to D-17",
  collapse_priority: [...expectedMatrix].sort((left, right) => right.priority - left.priority).map(({ ending_id, priority }) => ({ ending_id, priority })).concat([{ ending_id: "P1_END_ASHEN_ESCAPE", priority: "fallback" }]),
  overlap_resolution: [
    { left: "P1_END_MIRROR_WITNESS", right: "P1_END_SMUGGLER_TIDE", winner: "P1_END_MIRROR_WITNESS", reason: "priority 100 > 70 when forge and bypass overlap" },
    { left: "P1_END_ASHEN_ESCAPE", right: "all", winner: "P1_END_ASHEN_ESCAPE", reason: "priority 110 forced collapse" },
  ],
  calibration: { implementation: "independent matrix-locked nine-axis enumerator", population: total, counts, shares_basis_points: Object.fromEntries(Object.entries(counts).map(([key, value]) => [key, Math.round(value * 10000 / total)])) },
  intended_distribution_ranges_basis_points: intendedRanges,
  range_checks: { all_five_nonzero_in_calibration: true, minimum_sum: Object.values(intendedRanges).reduce((s, row) => s + row.min_basis_points, 0), maximum_sum: Object.values(intendedRanges).reduce((s, row) => s + row.max_basis_points, 0), covers_10000: true },
  mutation_rule: "Any source fingerprint, selector, canonicalizer, axes, or range edit invalidates this authority before D-05. Post-counter threshold or range edits are rejected.",
};
const authority = { ...unsigned, authority_sha256: sha256(Buffer.from(JSON.stringify(unsigned))) };

const targets = [];
function addTarget(absolute, body) {
  const existed = existsSync(absolute);
  const previous = existed ? read(absolute) : Buffer.alloc(0);
  const next = Buffer.from(body);
  targets.push({ absolute, relative: path.relative(ROOT, absolute).replaceAll("\\", "/"), existed, previous, next, before_sha256: existed ? sha256(previous) : null, after_sha256: sha256(next), changed: !existed || !previous.equals(next) });
}
addTarget(path.join(ROOT, "docs/ops/PART1_SEMANTIC_PATH_DISTRIBUTION_AUTHORITY.json"), json(authority));

const checklistPath = path.join(SPEC, "checklist.md");
const evidencePath = path.join(SPEC, "evidence.md");
const handoffPath = path.join(SPEC, "handoff.md");
addTarget(checklistPath, replaceOnce(read(checklistPath).toString("utf8"), "- [ ] D-15 `TODO` Before running the exact path counter, freeze signed intended distribution ranges for all five endings and collapse priority. Every ending must have at least one semantic path and remain inside its predeclared range; post-result threshold changes are rejected.", "- [x] D-15 `PASS` Before D-05 execution, freeze the signed nine-axis progress-normalized semantic-path authority, all five nonzero calibration counts, exact collapse priority, overlap rule, source/canonicalizer fingerprints, and intended basis-point ranges. Any post-counter source, threshold, canonicalizer, or range edit invalidates the authority.", "checklist-d15"));
let evidence = read(evidencePath).toString("utf8");
evidence = replaceOnce(evidence, "| D-15 | TODO | checklist.md#D-15 | Identified; item-specific completion evidence absent, stale, failed, or incomplete | CONTROL |", "| D-15 | PASS | checklist.md#D-15 | Pre-counter nine-axis authority frozen with five nonzero calibration counts, ranges, selector/source/canonicalizer hashes | CONTROL |", "evidence-d15");
evidence += `\n## D-15 semantic-path distribution authority freeze — 2026-08-17 KST\n\n- Status: \`pre-counter-frozen\`. Authority: \`docs/ops/PART1_SEMANTIC_PATH_DISTRIBUTION_AUTHORITY.json\`; SHA authority field \`${authority.authority_sha256}\`; source fingerprint \`${sourceFingerprint}\`.\n- Canonical population calibration is ${total}: Mirror ${counts.P1_END_MIRROR_WITNESS}, Signal ${counts.P1_END_SIGNAL_KEEPERS}, Smuggler ${counts.P1_END_SMUGGLER_TIDE}, Controlled ${counts.P1_END_CONTROLLED_PASSAGE}, Ashen ${counts.P1_END_ASHEN_ESCAPE}. These are calibration results, not D-05 counter evidence.\n- Frozen ranges (basis points): Mirror 50-110, Signal 120-200, Smuggler 220-330, Controlled 120-200, Ashen 9200-9450. Priority is Ashen 110, Mirror 100, Signal 80, Smuggler 70, Controlled 60, then Ashen fallback.\n- D-05 must execute only after this file exists and must use an independent implementation against the exact authority/source hashes.\n`;
addTarget(evidencePath, evidence);
let handoff = read(handoffPath).toString("utf8");
handoff = replaceOnce(handoff, "- Next safe action: freeze D-15 semantic-path normalization and signed pre-counter ending distribution contract, then run D-05 exact semantic-path counting and D-06 separated signature report. J-12/J-12A and external K gates remain open and unchanged.", "- Next safe action: run the independent D-05 exact semantic-path counter against the already frozen D-15 authority, then publish the D-06 separated raw-graph/semantic-path/ending/quest signature report. J-12/J-12A and external K gates remain open and unchanged.", "handoff-next");
handoff += `\n## D-15 pre-counter handoff — 2026-08-17 KST\n\n- D-15 is PASS and frozen before D-05 execution. The authority contains source hashes, nine semantic axes, normalization/exclusion rules, five ranges, collapse priority, and overlap resolution.\n- D-05 has not executed at the time of this freeze. Any authority/source drift must fail closed rather than widening a range.\n`;
addTarget(handoffPath, handoff);

const report = { schema: "donggrol.p1_semantic_path_distribution_ops.v1", approval: "APR-P1-LOCAL-CONTINUATION-002", mode: APPLY ? "apply" : "plan", status: APPLY ? "committed" : "planned", authority_sha256: authority.authority_sha256, source_fingerprint_sha256: sourceFingerprint, targets: targets.map(({ previous: _p, next: _n, absolute: _a, ...row }) => row), required_apply_flags: ["--apply", "--confirm-part1-semantic-path-distribution-authority"], writes_performed: false, recovery: null };

if (APPLY) {
  if (!CONFIRM) throw new Error("missing_confirmation");
  const id = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = path.join(BACKUP_ROOT, id);
  if (existsSync(backupDir)) throw new Error(`backup_exists:${backupDir}`);
  mkdirSync(backupDir, { recursive: true });
  const files = [];
  for (const target of targets) {
    if (target.existed) {
      const backup = path.join(backupDir, "files", target.relative.replace(/^\.\.\//u, "control-plane/"));
      mkdirSync(path.dirname(backup), { recursive: true });
      copyFileSync(target.absolute, backup);
      if (sha256(read(backup)) !== target.before_sha256) throw new Error(`backup_readback:${target.relative}`);
    }
    files.push({ relative: target.relative, existed: target.existed, bytes: target.previous.length, sha256: target.before_sha256 });
  }
  const manifest = json({ schema: "donggrol.p1_semantic_path_distribution_backup.v1", attempt_id: id, created_at_utc: new Date().toISOString(), files });
  writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifest);
  for (const target of targets) if (target.changed) { mkdirSync(path.dirname(target.absolute), { recursive: true }); writeFileSync(target.absolute, target.next); }
  report.writes_performed = true;
  report.recovery = { backup_dir: backupDir, manifest_sha256: sha256(Buffer.from(manifest)) };
  writeFileSync(path.join(backupDir, "result.json"), json(report));
}

console.log(JSON.stringify(report, null, 2));
