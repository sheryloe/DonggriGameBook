#!/usr/bin/env node
// Re-seal docs/ops/PART1_SEMANTIC_PATH_DISTRIBUTION_AUTHORITY.json after the P1 choice-preview receipt
// slice (APR-DGB-P1-PREVIEW-RECEIPT-002).
//
//   node scripts/refresh-part1-preview-slice-authorities.mjs --plan
//   node scripts/refresh-part1-preview-slice-authorities.mjs --apply --confirm-part1-preview-slice-authorities \
//        --plan-digest=<sha256 from --plan> --attempt-id=<YYYYMMDDTHHMMSSmmmZ-xxxxxxxx> --frozen-at-utc=<ISO ms Z>
//
// Descendant of scripts/refresh-part1-final-text-authorities.mjs (T-133). Differences, all deliberate:
//   - ONE target. The outcome-presentation constant in scripts/audit-part1-outcome-presentation.mjs is NOT
//     touched: its projection excludes `preview` (the script says so itself - "incoming choice preview" is
//     an excluded unrelated field), so a preview-only slice cannot move it. This helper re-derives the
//     projection and refuses to run if it does not still equal EXPECTED_OUTCOME.
//   - New E backup root dated 2026-09-05 and a new approval id; the T-133 root/approval are consumed.
//   - `status` becomes "p1-preview-receipt-slice-resealed"; `supersedes_authority_sha256` chains to the
//     T-133 authority (554941cf…).
// Everything else in the authority (selector projection, canonicalization rules, intended ranges) must be
// byte-identical to the previous sealed value or the run stops.

import { createHash, randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const APPROVAL = "APR-DGB-P1-PREVIEW-RECEIPT-002";
const CONFIRM = "--confirm-part1-preview-slice-authorities";
const EXPECTED_OUTCOME = "0d293d8271fdf810286124bdffc216e41b27fe42e112c2d3edba4bc280a48a02";
const EXPECTED_SUPERSEDED = "554941cfc17ea042472ef8a4aacc105e436583514433bca9d7127f35ba35a389";
const NEW_STATUS = "p1-preview-receipt-slice-resealed";
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-09-05\p1-preview-receipt-authority-reseal`;
const TARGET = "docs/ops/PART1_SEMANTIC_PATH_DISTRIBUTION_AUTHORITY.json";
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
// Later slices chain onto the authority this helper sealed before; each run must name the exact sha it expects to
// supersede, the status it stamps, and the approval it runs under. Defaults keep the 2026-09-05 preview-slice run.
const EXPECTED_SUPERSEDED_ARG = valueArg("--expect-superseded=");
const STATUS_ARG = valueArg("--status=");
const APPROVAL_ARG = valueArg("--approval=");
if (EXPECTED_SUPERSEDED_ARG && !/^[0-9a-f]{64}$/u.test(EXPECTED_SUPERSEDED_ARG)) throw new Error("invalid_expect_superseded");
if (STATUS_ARG && !/^[a-z0-9-]{8,80}$/u.test(STATUS_ARG)) throw new Error("invalid_status");
if (APPROVAL_ARG && !/^APR-[A-Z0-9-]{6,60}$/u.test(APPROVAL_ARG)) throw new Error("invalid_approval");
const allowedArg = (arg) => ["--plan", "--apply", CONFIRM].includes(arg)
  || ["--plan-digest=", "--attempt-id=", "--frozen-at-utc=", "--expect-superseded=", "--status=", "--approval="].some((prefix) => arg.startsWith(prefix));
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
if (Date.parse(frozenAtUtc) > Date.now()) throw new Error(`frozen_at_in_future:${frozenAtUtc}`);

// --- outcome projection must be unchanged (preview is an excluded field) --------------------------
const projectionRun = spawnSync(process.execPath, ["scripts/audit-part1-outcome-presentation.mjs", "--print-projection"], { cwd: ROOT, encoding: "utf8" });
if (projectionRun.status !== 0) throw new Error(`outcome_projection_probe_failed:${projectionRun.stderr?.slice(0, 400)}`);
const projectionText = projectionRun.stdout;
const probe = JSON.parse(projectionText.slice(projectionText.indexOf("{")));
const observedOutcome = probe.semantic_projection_sha256 ?? probe.projection_sha256 ?? probe.current_semantic_projection_sha256;
if (observedOutcome !== EXPECTED_OUTCOME) throw new Error(`outcome_projection_moved:${observedOutcome}`);

// --- current authority -------------------------------------------------------------------------
const before = read(TARGET);
const oldAuthority = JSON.parse(before.toString("utf8"));
const oldAuthoritySha = oldAuthority.authority_sha256;
const { authority_sha256: _drop, ...oldUnsigned } = oldAuthority;
if (sha256(Buffer.from(stable(oldUnsigned))) !== oldAuthoritySha) throw new Error("old_authority_hash_mismatch");
const expectedSuperseded = EXPECTED_SUPERSEDED_ARG ?? EXPECTED_SUPERSEDED;
const newStatus = STATUS_ARG ?? NEW_STATUS;
const approvalId = APPROVAL_ARG ?? APPROVAL;
if (oldAuthoritySha !== expectedSuperseded) throw new Error(`unexpected_superseded_authority:${oldAuthoritySha}`);
if (oldAuthority.source_files.length !== SOURCE_PATHS.length) throw new Error("source_list_length_drift");
for (let index = 0; index < SOURCE_PATHS.length; index += 1) {
  if (oldAuthority.source_files[index].relative !== SOURCE_PATHS[index]) throw new Error(`source_relative_drift:${index}`);
}

const sourceFiles = SOURCE_PATHS.map((relative) => {
  const body = read(relative);
  return { relative, bytes: body.length, sha256: sha256(body) };
});
const sourceFingerprint = sha256(Buffer.from(stable(sourceFiles)));
const driftedSources = sourceFiles.filter((row, index) => row.sha256 !== oldAuthority.source_files[index].sha256).map((row) => row.relative);
if (sourceFingerprint === oldAuthority.source_fingerprint_sha256) throw new Error("already_current:no_write_needed");

const refreshedUnsigned = {
  ...oldUnsigned,
  frozen_at_utc: frozenAtUtc,
  status: newStatus,
  source_files: sourceFiles,
  source_fingerprint_sha256: sourceFingerprint,
  supersedes_authority_sha256: oldAuthoritySha,
};
const refreshedAuthority = { ...refreshedUnsigned, authority_sha256: sha256(Buffer.from(stable(refreshedUnsigned))) };
const allowedAuthorityKeys = new Set(["frozen_at_utc", "status", "source_files", "source_fingerprint_sha256", "supersedes_authority_sha256", "authority_sha256"]);
for (const key of new Set([...Object.keys(oldAuthority), ...Object.keys(refreshedAuthority)])) {
  if (!allowedAuthorityKeys.has(key) && stable(oldAuthority[key]) !== stable(refreshedAuthority[key])) {
    throw new Error(`forbidden_authority_field_diff:${key}`);
  }
}
const after = prettyJson(refreshedAuthority);

const planContract = {
  approval: approvalId,
  target: TARGET,
  before_sha256: sha256(before),
  before_bytes: before.length,
  after_sha256: sha256(after),
  after_bytes: after.length,
  outcome_projection_sha256_unchanged: EXPECTED_OUTCOME,
  superseded_authority_sha256: oldAuthoritySha,
  new_authority_sha256: refreshedAuthority.authority_sha256,
  new_status: newStatus,
  source_fingerprint_before: oldAuthority.source_fingerprint_sha256,
  source_fingerprint_after: sourceFingerprint,
  drifted_sources: driftedSources,
  source_files: sourceFiles,
  preserved: { selector_projection_sha256: oldAuthority.selector_projection_sha256, canonicalization_rules_sha256: oldAuthority.canonicalization?.rules_sha256 ?? null },
};
const planDigest = sha256(Buffer.from(stable(planContract)));
if (applyMode && suppliedDigest !== planDigest) throw new Error(`plan_digest_mismatch:${planDigest}:${suppliedDigest}`);

const report = {
  schema: "donggrol.p1_preview_slice_authorities_reseal.v1",
  mode: planMode ? "plan" : "apply",
  status: planMode ? "planned" : "prebackup",
  plan_digest: planDigest,
  attempt_id: attemptId,
  frozen_at_utc: frozenAtUtc,
  ...planContract,
  writes_performed: false,
  recovery: null,
  required_apply_flags: ["--apply", CONFIRM, `--plan-digest=${planDigest}`, `--attempt-id=${attemptId}`, `--frozen-at-utc=${frozenAtUtc}`],
};

if (applyMode) {
  const backupDir = path.join(BACKUP_ROOT, attemptId);
  if (fs.existsSync(backupDir)) throw new Error(`backup_attempt_exists:${backupDir}`);
  const backupPath = path.join(backupDir, "files", TARGET);
  fs.mkdirSync(path.dirname(backupPath), { recursive: true });
  fs.copyFileSync(repoPath(TARGET), backupPath);
  const backupBody = fs.readFileSync(backupPath);
  if (!backupBody.equals(before)) throw new Error("backup_readback_mismatch");
  const manifest = {
    schema: "donggrol.p1_preview_slice_authorities_backup.v1",
    approval: APPROVAL,
    attempt_id: attemptId,
    created_at_utc: new Date().toISOString(),
    plan_digest: planDigest,
    files: [{ relative: TARGET, source: repoPath(TARGET), backup: backupPath, bytes: backupBody.length, sha256: sha256(backupBody), readback_verified: true }],
  };
  const manifestBody = prettyJson(manifest);
  const manifestPath = path.join(backupDir, "prechange-manifest.json");
  fs.writeFileSync(manifestPath, manifestBody);
  if (!fs.readFileSync(manifestPath).equals(manifestBody)) throw new Error("manifest_readback_mismatch");
  if (!fs.readFileSync(repoPath(TARGET)).equals(before)) throw new Error("target_cas_drift_after_backup");
  const temporary = `${repoPath(TARGET)}.pslice-${attemptId}.tmp`;
  fs.writeFileSync(temporary, after);
  if (!fs.readFileSync(temporary).equals(after)) throw new Error("temporary_readback_mismatch");
  fs.renameSync(temporary, repoPath(TARGET));
  if (!fs.readFileSync(repoPath(TARGET)).equals(after)) throw new Error("target_readback_mismatch");
  report.status = "committed-preverification";
  report.writes_performed = true;
  report.recovery = { attempt_id: attemptId, backup_dir: backupDir, prechange_manifest: manifestPath, prechange_manifest_sha256: sha256(manifestBody), backup_readback_verified: true };
  const receiptBody = prettyJson(report);
  const receiptPath = path.join(backupDir, "apply-result.json");
  fs.writeFileSync(receiptPath, receiptBody);
  if (!fs.readFileSync(receiptPath).equals(receiptBody)) throw new Error("apply_receipt_readback_mismatch");
}

console.log(JSON.stringify(report, null, 2));
