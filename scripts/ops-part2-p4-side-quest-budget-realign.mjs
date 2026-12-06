#!/usr/bin/env node
// B-001: realign CH06..CH20 `side_quest_budget` in private/content/data/chapters.index.json to the
// canon value 2 (CHAPTER_IMPLEMENTATION_CONTRACT.md:14 - one 인물형 + one 세계관형 side quest per
// chapter). The declared 3~5 predates the reclassification of the 26 route tracks to kind
// "route_marker"; in every affected chapter side(2) + route_marker(N) equals the old declaration, so
// the declaration was counting route markers as side quests. The validator
// (scripts/private-validation.mjs:420,430) is deliberately NOT changed - it keeps guarding "at least 2
// real side quests"; only the fifteen numbers move.
//
//   node scripts/ops-part2-p4-side-quest-budget-realign.mjs --plan
//   node scripts/ops-part2-p4-side-quest-budget-realign.mjs --apply --confirm-p2-p4-side-quest-budget \
//        --plan-digest=<sha256 from --plan> --attempt-id=<YYYYMMDDTHHMMSSmmmZ-xxxxxxxx> --frozen-at-utc=<ISO ms Z>
//
// Same contract as scripts/refresh-part1-final-text-authorities.mjs: one mode, echoed plan digest,
// fresh E backup that must not pre-exist, readback, CAS, temp+rename, no automatic retry.

import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const APPROVAL = "APR-DGB-SIDEQUEST-BUDGET-AUTHORITY-002";
const CONFIRM = "--confirm-p2-p4-side-quest-budget";
const TARGET = "private/content/data/chapters.index.json";
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-09-05\p2-p4-side-quest-budget-realign`;
const EXPECTED_BEFORE_SHA256 = "ed6e03ea361e248a65f4c888e4bfadd48c8bba0282df10fab1eb914dd00b2b46";
const EXPECTED_BEFORE_BYTES = 11483;
const CANON_SIDE_PER_CHAPTER = 2;
const EXPECTED_ROUTE_MARKER_TOTAL = 26;
// chapter -> declared budget observed on 2026-09-05 (source: chapters.index.json lines 79..261)
const EXPECTED_CURRENT = {
  CH06: 4, CH07: 3, CH08: 4, CH09: 3, CH10: 4,
  CH11: 3, CH12: 4, CH13: 5, CH14: 4, CH15: 4,
  CH16: 3, CH17: 3, CH18: 5, CH19: 4, CH20: 3,
};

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
const attemptId = suppliedAttempt ?? `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
const frozenAtUtc = suppliedFrozenAt ?? new Date().toISOString();
if (!/^[0-9]{8}T[0-9]{9}Z-[0-9a-f]{8}$/u.test(attemptId)) throw new Error(`invalid_attempt_id:${attemptId}`);
if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/u.test(frozenAtUtc) || !Number.isFinite(Date.parse(frozenAtUtc))) {
  throw new Error(`invalid_frozen_at_utc:${frozenAtUtc}`);
}

// --- target preconditions ----------------------------------------------------------------------
const before = fs.readFileSync(repoPath(TARGET));
const beforeText = before.toString("utf8");
if (before.length !== EXPECTED_BEFORE_BYTES) throw new Error(`before_bytes_drift:${before.length}`);
if (sha256(before) !== EXPECTED_BEFORE_SHA256) throw new Error(`before_sha256_drift:${sha256(before)}`);
if (beforeText.charCodeAt(0) === 0xfeff) throw new Error("bom_present");
if (beforeText.includes("\r\n")) throw new Error("crlf_present");
const index = JSON.parse(beforeText);
if (`${JSON.stringify(index, null, 2)}\n` !== beforeText) throw new Error("roundtrip_not_byte_stable");
if (!Array.isArray(index.chapters) || index.chapters.length !== 20) throw new Error(`chapter_count_drift:${index.chapters?.length}`);

// --- chapter-level preconditions: side == 2, route_marker == old budget - 2, total 26 -----------
const chapterFacts = [];
let routeMarkerTotal = 0;
for (const entry of index.chapters) {
  const expected = EXPECTED_CURRENT[entry.chapter_id];
  if (expected === undefined) continue; // CH01~CH05 are not part of this lane
  if (entry.side_quest_budget !== expected) throw new Error(`declared_budget_drift:${entry.chapter_id}:${entry.side_quest_budget}`);
  const chapterRelative = `private/content/data/chapters/${entry.chapter_id.toLowerCase()}.json`;
  const chapterRaw = fs.readFileSync(repoPath(chapterRelative));
  const chapter = JSON.parse(chapterRaw.toString("utf8"));
  const kinds = { main: 0, side: 0, route_marker: 0, other: 0 };
  for (const track of chapter.quest_tracks ?? []) kinds[track.kind in kinds ? track.kind : "other"] += 1;
  if (kinds.other) throw new Error(`unknown_track_kind:${entry.chapter_id}`);
  if (kinds.side !== CANON_SIDE_PER_CHAPTER) throw new Error(`side_track_count_drift:${entry.chapter_id}:${kinds.side}`);
  if (kinds.route_marker !== expected - CANON_SIDE_PER_CHAPTER) throw new Error(`route_marker_count_drift:${entry.chapter_id}:${kinds.route_marker}`);
  routeMarkerTotal += kinds.route_marker;
  chapterFacts.push({ chapter_id: entry.chapter_id, chapter_sha256: sha256(chapterRaw), declared_before: expected, declared_after: CANON_SIDE_PER_CHAPTER, ...kinds });
}
if (chapterFacts.length !== 15) throw new Error(`affected_chapter_count:${chapterFacts.length}`);
if (routeMarkerTotal !== EXPECTED_ROUTE_MARKER_TOTAL) throw new Error(`route_marker_total_drift:${routeMarkerTotal}`);

// --- change: exactly fifteen numbers -----------------------------------------------------------
const next = JSON.parse(beforeText);
for (const entry of next.chapters) if (entry.chapter_id in EXPECTED_CURRENT) entry.side_quest_budget = CANON_SIDE_PER_CHAPTER;
const afterText = `${JSON.stringify(next, null, 2)}\n`;
const after = Buffer.from(afterText);
const beforeLines = beforeText.split("\n");
const afterLines = afterText.split("\n");
if (beforeLines.length !== afterLines.length) throw new Error("line_count_changed");
const changedLines = [];
for (let i = 0; i < beforeLines.length; i += 1) {
  if (beforeLines[i] !== afterLines[i]) {
    if (!/^\s*"side_quest_budget": [0-9]+,?$/u.test(beforeLines[i]) || !/^\s*"side_quest_budget": 2,?$/u.test(afterLines[i])) {
      throw new Error(`unexpected_line_change:${i + 1}`);
    }
    changedLines.push({ line: i + 1, before: beforeLines[i].trim(), after: afterLines[i].trim() });
  }
}
if (changedLines.length !== 15) throw new Error(`changed_line_count:${changedLines.length}`);

const planContract = {
  approval: APPROVAL,
  target: TARGET,
  before_sha256: sha256(before),
  before_bytes: before.length,
  after_sha256: sha256(after),
  after_bytes: after.length,
  canon_side_per_chapter: CANON_SIDE_PER_CHAPTER,
  route_marker_total: routeMarkerTotal,
  budget_sum_before: chapterFacts.reduce((sum, row) => sum + row.declared_before, 0),
  budget_sum_after: chapterFacts.length * CANON_SIDE_PER_CHAPTER,
  changed_lines: changedLines,
  chapters: chapterFacts,
  untouched: ["CH01", "CH02", "CH03", "CH04", "CH05", "scripts/private-validation.mjs", "private/content/data/chapters/*.json"],
};
const planDigest = sha256(Buffer.from(stable(planContract)));
if (applyMode && suppliedDigest !== planDigest) throw new Error(`plan_digest_mismatch:${planDigest}:${suppliedDigest}`);

const report = {
  schema: "donggrol.p2_p4_side_quest_budget_realign.v1",
  mode: planMode ? "plan" : "apply",
  status: planMode ? "planned" : "prebackup",
  plan_digest: planDigest,
  attempt_id: attemptId,
  frozen_at_utc: frozenAtUtc,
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
  const backupDir = path.join(BACKUP_ROOT, attemptId);
  if (fs.existsSync(backupDir)) throw new Error(`backup_attempt_exists:${backupDir}`);
  const backupPath = path.join(backupDir, "files", TARGET);
  fs.mkdirSync(path.dirname(backupPath), { recursive: true });
  fs.copyFileSync(repoPath(TARGET), backupPath);
  const backupBody = fs.readFileSync(backupPath);
  if (!backupBody.equals(before)) throw new Error("backup_readback_mismatch");
  const manifest = {
    schema: "donggrol.p2_p4_side_quest_budget_backup.v1",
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
  const temporary = `${repoPath(TARGET)}.b001-${attemptId}.tmp`;
  fs.writeFileSync(temporary, after);
  if (!fs.readFileSync(temporary).equals(after)) throw new Error("temporary_readback_mismatch");
  fs.renameSync(temporary, repoPath(TARGET));
  if (!fs.readFileSync(repoPath(TARGET)).equals(after)) throw new Error("target_readback_mismatch");
  report.status = "committed-preverification";
  report.writes_performed = true;
  report.recovery = {
    attempt_id: attemptId,
    backup_dir: backupDir,
    prechange_manifest: manifestPath,
    prechange_manifest_sha256: sha256(manifestBody),
    backup_readback_verified: true,
  };
  const receiptBody = prettyJson(report);
  const receiptPath = path.join(backupDir, "apply-result.json");
  fs.writeFileSync(receiptPath, receiptBody);
  if (!fs.readFileSync(receiptPath).equals(receiptBody)) throw new Error("apply_receipt_readback_mismatch");
}

console.log(JSON.stringify(report, null, 2));
