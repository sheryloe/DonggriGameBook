#!/usr/bin/env node

import { createHash, randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const CONFIRM = "--confirm-part1-final-text-authorities";
const EXPECTED_OUTCOME = "0d293d8271fdf810286124bdffc216e41b27fe42e112c2d3edba4bc280a48a02";
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-09-04\p1-final-text-authority-reseal`;
const TARGETS = [
  "scripts/audit-part1-outcome-presentation.mjs",
  "docs/ops/PART1_SEMANTIC_PATH_DISTRIBUTION_AUTHORITY.json",
];
const SOURCE_PATHS = [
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

const argv = process.argv.slice(2);
const args = new Set(argv);
const planMode = args.has("--plan");
const applyMode = args.has("--apply");
const confirmed = args.has(CONFIRM);
const valueArg = (prefix) => argv.find((arg) => arg.startsWith(prefix))?.slice(prefix.length) ?? null;
const suppliedDigest = valueArg("--plan-digest=");
const suppliedAttempt = valueArg("--attempt-id=");
const suppliedFrozenAt = valueArg("--frozen-at-utc=");
const allowedArg = (arg) => ["--plan", "--apply", CONFIRM].includes(arg)
  || ["--plan-digest=", "--attempt-id=", "--frozen-at-utc="].some((prefix) => arg.startsWith(prefix));
for (const arg of argv) if (!allowedArg(arg)) throw new Error(`unknown_argument:${arg}`);
if (planMode === applyMode) throw new Error("exactly_one_mode_required:--plan_or_--apply");
if (confirmed && !applyMode) throw new Error("confirmation_without_apply");
if (applyMode && (!confirmed || !suppliedDigest || !suppliedAttempt || !suppliedFrozenAt)) {
  throw new Error(`apply_requires:${CONFIRM},--plan-digest,--attempt-id,--frozen-at-utc`);
}

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const stable = (value) => JSON.stringify(value);
const prettyJson = (value) => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);
const repoPath = (relative) => path.join(ROOT, relative);
const read = (relative) => fs.readFileSync(repoPath(relative));
const attemptId = suppliedAttempt ?? `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
const frozenAtUtc = suppliedFrozenAt ?? new Date().toISOString();
if (!/^[0-9]{8}T[0-9]{9}Z-[0-9a-f]{8}$/u.test(attemptId)) throw new Error(`invalid_attempt_id:${attemptId}`);
if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/u.test(frozenAtUtc) || !Number.isFinite(Date.parse(frozenAtUtc))) {
  throw new Error(`invalid_frozen_at_utc:${frozenAtUtc}`);
}

const beforeOutcome = read(TARGETS[0]);
const outcomeText = beforeOutcome.toString("utf8");
const projectionRun = spawnSync(process.execPath, [repoPath(TARGETS[0]), "--print-projection"], {
  cwd: ROOT,
  encoding: "utf8",
  maxBuffer: 20_000_000,
});
if (projectionRun.status !== 0) throw new Error(`outcome_projection_failed:${projectionRun.stderr || projectionRun.stdout}`);
const projection = JSON.parse(projectionRun.stdout);
if (projection.semantic_projection_sha256 !== EXPECTED_OUTCOME || projection.rows !== 211 || projection.validation_errors.length !== 0) {
  throw new Error(`outcome_projection_mismatch:${stable(projection)}`);
}
const expectedLinePattern = /const expectedSemanticProjectionSha256 = "([0-9a-f]{64})";/gu;
const matches = [...outcomeText.matchAll(expectedLinePattern)];
if (matches.length !== 1) throw new Error(`outcome_expected_constant_count:${matches.length}`);
const oldOutcomeExpected = matches[0][1];
const afterOutcomeText = outcomeText.replace(
  `const expectedSemanticProjectionSha256 = "${oldOutcomeExpected}";`,
  `const expectedSemanticProjectionSha256 = "${EXPECTED_OUTCOME}";`,
);
const afterOutcome = Buffer.from(afterOutcomeText);
if (afterOutcomeText.replace(EXPECTED_OUTCOME, oldOutcomeExpected) !== outcomeText) throw new Error("outcome_diff_not_single_constant");
for (const invariant of [
  "const expectedReviewSha = \"048c79e071e4974d957c409953cb6d6e9cda7db09682de1af3225ae1c7fb37d0\";",
  "const historicalSourceFingerprint = \"74c218f7d2131e50347946fabea6e5497399e8ae3c29a41fac75c8f71e6d598e\";",
]) if (!afterOutcomeText.includes(invariant)) throw new Error(`outcome_historical_invariant_missing:${invariant}`);

const beforeAuthority = read(TARGETS[1]);
const oldAuthority = JSON.parse(beforeAuthority.toString("utf8"));
const { authority_sha256: oldAuthoritySha, ...oldUnsigned } = oldAuthority;
if (sha256(Buffer.from(stable(oldUnsigned))) !== oldAuthoritySha) throw new Error("old_authority_hash_mismatch");
if (stable(oldAuthority.source_files.map((row) => row.relative)) !== stable(SOURCE_PATHS)) throw new Error("source_path_contract_drift");
const sourceFiles = SOURCE_PATHS.map((relative) => {
  const body = read(relative);
  return { relative, bytes: body.length, sha256: sha256(body) };
});
const sourceFingerprint = sha256(Buffer.from(stable(sourceFiles)));
const ch05 = JSON.parse(read("private/content/data/chapters/ch05.json").toString("utf8"));
const selectorProjection = ch05.ending_matrix.map((rule) => ({
  ending_id: rule.ending_id,
  priority: rule.priority,
  conditions: rule.conditions,
}));
if (stable(selectorProjection) !== stable(oldAuthority.selector_projection)) throw new Error("selector_projection_drift");
if (sha256(Buffer.from(stable(selectorProjection))) !== oldAuthority.selector_projection_sha256) throw new Error("selector_projection_hash_mismatch");
if (sha256(Buffer.from(stable(oldAuthority.canonicalization.rules))) !== oldAuthority.canonicalization.rules_sha256) {
  throw new Error("canonicalization_rules_hash_mismatch");
}

const refreshedUnsigned = {
  ...oldUnsigned,
  frozen_at_utc: frozenAtUtc,
  status: "final-p1-text-source-resealed",
  source_files: sourceFiles,
  source_fingerprint_sha256: sourceFingerprint,
  supersedes_authority_sha256: oldAuthoritySha,
};
const refreshedAuthority = {
  ...refreshedUnsigned,
  authority_sha256: sha256(Buffer.from(stable(refreshedUnsigned))),
};
const allowedAuthorityKeys = new Set([
  "frozen_at_utc",
  "status",
  "source_files",
  "source_fingerprint_sha256",
  "supersedes_authority_sha256",
  "authority_sha256",
]);
for (const key of new Set([...Object.keys(oldAuthority), ...Object.keys(refreshedAuthority)])) {
  if (!allowedAuthorityKeys.has(key) && stable(oldAuthority[key]) !== stable(refreshedAuthority[key])) {
    throw new Error(`forbidden_authority_field_diff:${key}`);
  }
}
for (let index = 0; index < sourceFiles.length; index += 1) {
  if (oldAuthority.source_files[index].relative !== sourceFiles[index].relative) throw new Error(`source_relative_drift:${index}`);
}
const afterAuthority = prettyJson(refreshedAuthority);
const backupDir = path.join(BACKUP_ROOT, attemptId);
const targets = [
  { relative: TARGETS[0], before: beforeOutcome, after: afterOutcome, allowed_fields: ["expectedSemanticProjectionSha256"] },
  { relative: TARGETS[1], before: beforeAuthority, after: afterAuthority, allowed_fields: [...allowedAuthorityKeys] },
].map((row) => ({
  ...row,
  absolute: repoPath(row.relative),
  before_bytes: row.before.length,
  before_sha256: sha256(row.before),
  after_bytes: row.after.length,
  after_sha256: sha256(row.after),
  changed: !row.before.equals(row.after),
}));
const planContract = {
  approval: "APR-DGB-STORYLINE-P1-AUTHORITY-RESEAL-001",
  attempt_id: attemptId,
  frozen_at_utc: frozenAtUtc,
  backup_dir: backupDir,
  expected_outcome_projection: EXPECTED_OUTCOME,
  observed_outcome_projection: projection.semantic_projection_sha256,
  old_outcome_expected: oldOutcomeExpected,
  old_authority_sha256: oldAuthoritySha,
  new_authority_sha256: refreshedAuthority.authority_sha256,
  old_source_fingerprint_sha256: oldAuthority.source_fingerprint_sha256,
  new_source_fingerprint_sha256: sourceFingerprint,
  invariant_contract: {
    historical_review_sha256: "048c79e071e4974d957c409953cb6d6e9cda7db09682de1af3225ae1c7fb37d0",
    historical_source_fingerprint: "74c218f7d2131e50347946fabea6e5497399e8ae3c29a41fac75c8f71e6d598e",
    selector_projection_sha256: oldAuthority.selector_projection_sha256,
    canonicalization_rules_sha256: oldAuthority.canonicalization.rules_sha256,
    calibration: oldAuthority.calibration,
    intended_distribution_ranges_basis_points: oldAuthority.intended_distribution_ranges_basis_points,
    range_checks: oldAuthority.range_checks,
  },
  targets: targets.map(({ before: _before, after: _after, ...row }) => row),
};
const planDigest = sha256(Buffer.from(stable(planContract)));
if (applyMode && suppliedDigest !== planDigest) throw new Error(`plan_digest_mismatch:${planDigest}:${suppliedDigest}`);

const report = {
  schema: "donggrol.p1_final_text_authorities_reseal.v1",
  mode: planMode ? "plan" : "apply",
  status: planMode ? "planned" : "prebackup",
  plan_digest: planDigest,
  ...planContract,
  writes_performed: false,
  recovery: null,
  required_apply_flags: [
    "--apply",
    CONFIRM,
    `--plan-digest=${planDigest}`,
    `--attempt-id=${attemptId}`,
    `--frozen-at-utc=${frozenAtUtc}`,
  ],
};

if (applyMode) {
  if (fs.existsSync(backupDir)) throw new Error(`backup_attempt_exists:${backupDir}`);
  fs.mkdirSync(path.join(backupDir, "files"), { recursive: true });
  const backupFiles = [];
  for (const target of targets) {
    const backupPath = path.join(backupDir, "files", target.relative);
    fs.mkdirSync(path.dirname(backupPath), { recursive: true });
    fs.copyFileSync(target.absolute, backupPath);
    const backupBody = fs.readFileSync(backupPath);
    if (sha256(backupBody) !== target.before_sha256 || !backupBody.equals(target.before)) {
      throw new Error(`backup_readback_mismatch:${target.relative}`);
    }
    backupFiles.push({
      relative: target.relative,
      source: target.absolute,
      backup: backupPath,
      bytes: backupBody.length,
      sha256: sha256(backupBody),
      readback_verified: true,
    });
  }
  const manifest = {
    schema: "donggrol.p1_final_text_authorities_backup.v1",
    approval: planContract.approval,
    attempt_id: attemptId,
    created_at_utc: new Date().toISOString(),
    plan_digest: planDigest,
    files: backupFiles,
  };
  const manifestBody = prettyJson(manifest);
  const manifestPath = path.join(backupDir, "prechange-manifest.json");
  fs.writeFileSync(manifestPath, manifestBody);
  const manifestReadback = fs.readFileSync(manifestPath);
  const manifestSha = sha256(manifestBody);
  if (!manifestReadback.equals(manifestBody) || sha256(manifestReadback) !== manifestSha) throw new Error("manifest_readback_mismatch");
  for (const target of targets) {
    const live = fs.readFileSync(target.absolute);
    if (!live.equals(target.before)) throw new Error(`target_cas_drift_after_backup:${target.relative}`);
  }
  for (const target of targets) {
    const temporary = `${target.absolute}.t133-${attemptId}.tmp`;
    fs.writeFileSync(temporary, target.after);
    if (!fs.readFileSync(temporary).equals(target.after)) throw new Error(`temporary_readback_mismatch:${target.relative}`);
    fs.renameSync(temporary, target.absolute);
    if (!fs.readFileSync(target.absolute).equals(target.after)) throw new Error(`target_readback_mismatch:${target.relative}`);
  }
  report.status = "committed-preverification";
  report.writes_performed = true;
  report.recovery = {
    attempt_id: attemptId,
    backup_dir: backupDir,
    file_count: backupFiles.length,
    total_bytes: backupFiles.reduce((sum, row) => sum + row.bytes, 0),
    prechange_manifest: manifestPath,
    prechange_manifest_sha256: manifestSha,
    backup_readback_verified: true,
  };
  const receiptBody = prettyJson(report);
  const receiptPath = path.join(backupDir, "apply-result.json");
  fs.writeFileSync(receiptPath, receiptBody);
  if (!fs.readFileSync(receiptPath).equals(receiptBody)) throw new Error("apply_receipt_readback_mismatch");
}

console.log(JSON.stringify(report, null, 2));
