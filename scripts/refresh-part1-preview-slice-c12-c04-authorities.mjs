#!/usr/bin/env node
// Re-seal docs/ops/PART1_C12_CURRENT_APPROACH_AUTHORITY.json and docs/ops/PART1_C04_329_CHOICE_TRUTH_AUTHORITY.json
// after the P1 choice-preview receipt slice (APR-DGB-P1-PREVIEW-RECEIPT-002).
//
//   node scripts/refresh-part1-preview-slice-c12-c04-authorities.mjs --plan
//   node scripts/refresh-part1-preview-slice-c12-c04-authorities.mjs --apply --confirm-part1-preview-slice-c12-c04 \
//        --plan-digest=<sha256 from --plan> --attempt-id=<YYYYMMDDTHHMMSSmmmZ-xxxxxxxx> --frozen-at-utc=<ISO ms Z>
//
// Formulas are ported verbatim from scripts/refresh-part1-step13-c12-authority.mjs and
// scripts/refresh-part1-step13-c04-authority.mjs (09-01 STEP-13 reseal). Additions, all deliberate:
//   - plan/apply split with a deterministic plan digest (no timestamps enter the digest);
//   - `authority.p2_p4_runtime_fingerprint_sha256` (c12) and `p2_p4_runtime_fingerprint_sha256` (c04) are
//     re-derived with p2p4Fingerprint(runtime) - the 09-05 NPC lane moved CH06~CH20, so the 09-04 value is stale;
//   - runtime parity (pack == private source for the 337-row projection) is verified BEFORE any write;
//   - deep-diff proves that only the allowed pointers change: c12 evidence/{6 fields}, current_source_files,
//     current_semantic_projection_sha256, p2_p4_runtime_fingerprint_sha256, excluded_outcome_digest_sha256;
//     c04 rows[i].evidence_sha256, rows_projection_sha256, source_semantic_projection_sha256,
//     p2_p4_runtime_fingerprint_sha256. primary_approach / secondary_approaches / review_status /
//     primary_counts / generated_at_utc are untouched (label, effects, conditions, next state, intent tags of the
//     44 sliced rows did not change; only the preview wording did).
//   - fresh E backup per attempt, prechange-manifest readback, CAS re-check, temp+rename per file, apply-result.

import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { p2p4Fingerprint } from "./part1-combat-reward-authority-lib.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const APPROVAL = "APR-DGB-P1-PREVIEW-RECEIPT-002";
const CONFIRM = "--confirm-part1-preview-slice-c12-c04";
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-09-05\p1-preview-receipt-c12-c04-reseal`;
const C12 = "docs/ops/PART1_C12_CURRENT_APPROACH_AUTHORITY.json";
const C04 = "docs/ops/PART1_C04_329_CHOICE_TRUTH_AUTHORITY.json";
const RUNTIME = "public/runtime-content/game-content-pack.json";
const EVIDENCE_FIELDS = ["label", "preview", "conditions", "effects", "next_event_id", "intent_tags"];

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

const sha = (value) => createHash("sha256").update(value).digest("hex");
const stable = (value) => Array.isArray(value)
  ? value.map(stable)
  : value && typeof value === "object"
    ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, stable(value[key])]))
    : value;
const sj = (value) => JSON.stringify(stable(value));
const prettyJson = (value) => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);
const repoPath = (relative) => path.join(ROOT, relative);
const readJson = (relative) => JSON.parse(fs.readFileSync(repoPath(relative), "utf8"));
const attemptId = suppliedAttempt ?? `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
const frozenAtUtc = suppliedFrozenAt ?? new Date().toISOString();
if (!/^[0-9]{8}T[0-9]{9}Z-[0-9a-f]{8}$/u.test(attemptId)) throw new Error(`invalid_attempt_id:${attemptId}`);
if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/u.test(frozenAtUtc) || !Number.isFinite(Date.parse(frozenAtUtc))) {
  throw new Error(`invalid_frozen_at_utc:${frozenAtUtc}`);
}
if (Date.parse(frozenAtUtc) > Date.now()) throw new Error(`frozen_at_in_future:${frozenAtUtc}`);

// --- current source population (formula from refresh-part1-step13-c12-authority.mjs) ----------------
const source = [];
const outcomes = [];
const sourceFiles = [];
for (let n = 1; n <= 5; n += 1) {
  const relative = `private/content/data/chapters/ch${String(n).padStart(2, "0")}.json`;
  const bytes = fs.readFileSync(repoPath(relative));
  const chapter = JSON.parse(bytes.toString("utf8"));
  sourceFiles.push({ chapter_id: chapter.chapter_id, relative, bytes: bytes.length, sha256: sha(bytes) });
  for (const event of chapter.events) {
    for (const choice of event.choices ?? []) {
      const row = {
        row_key: `${chapter.chapter_id}::${event.event_id}::${choice.choice_id}`,
        label: choice.label ?? "",
        preview: choice.preview ?? "",
        conditions: choice.conditions ?? [],
        effects: choice.effects ?? [],
        next_event_id: choice.next_event_id ?? null,
        intent_tags: choice.intent_tags ?? [],
      };
      const structuralOutcome = event.event_type !== "outcome"
        && /_OUTCOME_/u.test(event.event_id)
        && /_continue$/u.test(choice.choice_id)
        && (choice.effects ?? []).length === 0;
      (event.event_type === "outcome" || structuralOutcome ? outcomes : source).push(row);
    }
  }
}
if (source.length !== 337 || outcomes.length !== 302) throw new Error(`population_drift:${source.length}:${outcomes.length}`);

// --- runtime parity (formula from audit-part1-c12-current-approach-authority.mjs) -------------------
const runtime = readJson(RUNTIME);
const runtimeProjection = [];
for (const id of ["CH01", "CH02", "CH03", "CH04", "CH05"]) {
  for (const event of runtime.chapters[id].events) {
    if (event.event_type === "outcome") continue;
    for (const choice of event.choices ?? []) {
      if (/_OUTCOME_/u.test(event.event_id) && /_continue$/u.test(choice.choice_id) && (choice.effects ?? []).length === 0) continue;
      runtimeProjection.push({ row_key: `${id}::${event.event_id}::${choice.choice_id}`, label: choice.label ?? "", preview: choice.preview ?? "", conditions: choice.conditions ?? [], effects: choice.effects ?? [], next_event_id: choice.next_event_id ?? null, intent_tags: choice.intent_tags ?? [] });
    }
  }
}
if (sj(runtimeProjection) !== sj(source)) throw new Error("runtime_projection_stale:run_private_export_first");
const p2p4 = p2p4Fingerprint(runtime);
const sourceProjectionSha = sha(sj(source));
const outcomeDigest = sha(sj(outcomes));

// --- c12 ---------------------------------------------------------------------------------------------
const c12Before = fs.readFileSync(repoPath(C12));
const c12 = JSON.parse(c12Before.toString("utf8"));
if (c12.rows.length !== 337) throw new Error(`c12_row_count:${c12.rows.length}`);
const byKey = new Map(source.map((row) => [row.row_key, row]));
const evidenceDrift = [];
for (const [index, row] of c12.rows.entries()) {
  const current = byKey.get(row.row_key);
  if (!current) throw new Error(`missing_current_row:${row.row_key}`);
  if (source[index].row_key !== row.row_key) throw new Error(`row_order_drift:${index}:${row.row_key}`);
  const nextEvidence = Object.fromEntries(EVIDENCE_FIELDS.map((field) => [field, current[field]]));
  const changedFields = EVIDENCE_FIELDS.filter((field) => sj(row.evidence?.[field]) !== sj(current[field]));
  if (changedFields.length) evidenceDrift.push({ row_key: row.row_key, fields: changedFields });
  row.evidence = nextEvidence;
}
const before = {
  c12_source_projection: c12.authority.current_semantic_projection_sha256,
  c12_outcome_digest: c12.method.excluded_outcome_digest_sha256,
  c12_p2p4: c12.authority.p2_p4_runtime_fingerprint_sha256,
};
c12.authority.current_source_files = sourceFiles;
c12.authority.current_semantic_projection_sha256 = sourceProjectionSha;
c12.authority.p2_p4_runtime_fingerprint_sha256 = p2p4;
c12.method.excluded_outcome_digest_sha256 = outcomeDigest;
const A = ["information", "social", "stealth", "resource", "force"];
const counts = Object.fromEntries(A.map((approach) => [approach, c12.rows.filter((row) => row.primary_approach === approach).length]));
if (sj(counts) !== sj(c12.validation.primary_counts)) throw new Error("primary_counts_drift");
const c12After = prettyJson(c12);

// --- c04 (formula from refresh-part1-step13-c04-authority.mjs) --------------------------------------
const c04Before = fs.readFileSync(repoPath(C04));
const c04 = JSON.parse(c04Before.toString("utf8"));
const c04Rows = c12.rows.map((row) => ({ row_key: row.row_key, review_status: row.review_status, evidence_sha256: sha(JSON.stringify(stable(row.evidence))) }));
if (c04Rows.length !== 337 || c04.rows.length !== 337) throw new Error(`c04_row_count:${c04Rows.length}:${c04.rows.length}`);
const c04Drift = c04Rows.filter((row, index) => row.evidence_sha256 !== c04.rows[index].evidence_sha256 || row.row_key !== c04.rows[index].row_key || row.review_status !== c04.rows[index].review_status).length;
before.c04_source_projection = c04.source_semantic_projection_sha256;
before.c04_rows_projection = c04.rows_projection_sha256;
before.c04_p2p4 = c04.p2_p4_runtime_fingerprint_sha256;
c04.source_semantic_projection_sha256 = sourceProjectionSha;
c04.rows = c04Rows;
c04.rows_projection_sha256 = sha(JSON.stringify(stable(c04Rows)));
c04.p2_p4_runtime_fingerprint_sha256 = p2p4;
const c04After = prettyJson(c04);

// --- deep-diff guard: only the allowed pointers may change ---------------------------------------------
function diffPointers(a, b, pointer, out) {
  if (typeof a !== typeof b || Array.isArray(a) !== Array.isArray(b)) { out.push(pointer); return; }
  if (Array.isArray(a)) { if (a.length !== b.length) { out.push(pointer); return; } a.forEach((v, i) => diffPointers(v, b[i], `${pointer}/${i}`, out)); return; }
  if (a && typeof a === "object") { for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) diffPointers(a[key], b[key], `${pointer}/${key}`, out); return; }
  if (a !== b) out.push(pointer);
}
const c12Diffs = [];
diffPointers(JSON.parse(c12Before.toString("utf8")), JSON.parse(c12After.toString("utf8")), "", c12Diffs);
const c12Allowed = (pointer) => /^\/authority\/current_source_files(\/|$)/u.test(pointer)
  || pointer === "/authority/current_semantic_projection_sha256" || pointer === "/authority/p2_p4_runtime_fingerprint_sha256"
  || pointer === "/method/excluded_outcome_digest_sha256" || /^\/rows\/\d+\/evidence(\/|$)/u.test(pointer);
const c12Forbidden = c12Diffs.filter((pointer) => !c12Allowed(pointer));
if (c12Forbidden.length) throw new Error(`c12_forbidden_diff:${c12Forbidden.slice(0, 5).join(",")}`);
const c04Diffs = [];
diffPointers(JSON.parse(c04Before.toString("utf8")), JSON.parse(c04After.toString("utf8")), "", c04Diffs);
const c04Allowed = (pointer) => ["/source_semantic_projection_sha256", "/rows_projection_sha256", "/p2_p4_runtime_fingerprint_sha256"].includes(pointer) || /^\/rows\/\d+\/evidence_sha256$/u.test(pointer);
const c04Forbidden = c04Diffs.filter((pointer) => !c04Allowed(pointer));
if (c04Forbidden.length) throw new Error(`c04_forbidden_diff:${c04Forbidden.slice(0, 5).join(",")}`);
if (!c12Diffs.length && !c04Diffs.length) throw new Error("already_current:no_write_needed");

const planContract = {
  approval: APPROVAL,
  targets: [
    { relative: C12, before_bytes: c12Before.length, before_sha256: sha(c12Before), after_bytes: c12After.length, after_sha256: sha(c12After), diff_pointers: c12Diffs.length },
    { relative: C04, before_bytes: c04Before.length, before_sha256: sha(c04Before), after_bytes: c04After.length, after_sha256: sha(c04After), diff_pointers: c04Diffs.length },
  ],
  before,
  after: { source_projection: sourceProjectionSha, outcome_digest: outcomeDigest, p2p4_runtime_fingerprint: p2p4, c04_rows_projection: c04.rows_projection_sha256 },
  population: { source_rows: source.length, outcome_rows: outcomes.length, evidence_drift_rows: evidenceDrift.length, c04_drift_rows: c04Drift, primary_counts: counts },
  evidence_drift: evidenceDrift,
  source_files: sourceFiles,
};
const planDigest = sha(Buffer.from(sj(planContract)));
if (applyMode && suppliedDigest !== planDigest) throw new Error(`plan_digest_mismatch:${planDigest}:${suppliedDigest}`);

const report = {
  schema: "donggrol.p1_preview_slice_c12_c04_reseal.v1",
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
  const files = [];
  for (const [relative, body] of [[C12, c12Before], [C04, c04Before]]) {
    const backupPath = path.join(backupDir, "files", relative);
    fs.mkdirSync(path.dirname(backupPath), { recursive: true });
    fs.copyFileSync(repoPath(relative), backupPath);
    const copied = fs.readFileSync(backupPath);
    if (!copied.equals(body)) throw new Error(`backup_readback_mismatch:${relative}`);
    files.push({ relative, source: repoPath(relative), backup: backupPath, bytes: copied.length, sha256: sha(copied), readback_verified: true });
  }
  const manifestBody = prettyJson({ schema: "donggrol.p1_preview_slice_c12_c04_backup.v1", approval: APPROVAL, attempt_id: attemptId, created_at_utc: new Date().toISOString(), plan_digest: planDigest, files });
  const manifestPath = path.join(backupDir, "prechange-manifest.json");
  fs.writeFileSync(manifestPath, manifestBody);
  if (!fs.readFileSync(manifestPath).equals(manifestBody)) throw new Error("manifest_readback_mismatch");
  if (!fs.readFileSync(repoPath(C12)).equals(c12Before) || !fs.readFileSync(repoPath(C04)).equals(c04Before)) throw new Error("target_cas_drift_after_backup");
  const written = [];
  for (const [relative, after] of [[C12, c12After], [C04, c04After]]) {
    const temporary = `${repoPath(relative)}.c12c04-${attemptId}.tmp`;
    fs.writeFileSync(temporary, after);
    if (!fs.readFileSync(temporary).equals(after)) throw new Error(`temporary_readback_mismatch:${relative}`);
    fs.renameSync(temporary, repoPath(relative));
    if (!fs.readFileSync(repoPath(relative)).equals(after)) throw new Error(`target_readback_mismatch:${relative}:written=${written.join(",")}:recover_from=${backupDir}`);
    written.push(relative);
  }
  report.status = "committed-preverification";
  report.writes_performed = true;
  report.recovery = { attempt_id: attemptId, backup_dir: backupDir, file_count: files.length, prechange_manifest: manifestPath, prechange_manifest_sha256: sha(manifestBody), backup_readback_verified: true };
  const receiptBody = prettyJson(report);
  const receiptPath = path.join(backupDir, "apply-result.json");
  fs.writeFileSync(receiptPath, receiptBody);
  if (!fs.readFileSync(receiptPath).equals(receiptBody)) throw new Error("apply_receipt_readback_mismatch");
}

console.log(JSON.stringify(report, null, 2));
