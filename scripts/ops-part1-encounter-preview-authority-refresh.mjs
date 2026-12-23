#!/usr/bin/env node
import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const APPLY = process.argv.includes("--apply");
const CONFIRM = process.argv.includes("--confirm-part1-encounter-preview-authority-refresh");
const APPROVAL = "APR-P1-ENCOUNTER-PREVIEW-AUTHORITY-RETRY-001";
const TARGET = "scripts/test-part1-encounter-choice-copy.mjs";
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-encounter-preview-authority-refresh";
const OLD_SHA = "9874090f5deec3e66cf7f1b288ec0ba794071fb4157bc349a00e9006b4698338";
const NEW_SHA = "e8ada60ab0b72849eeed33bc53096dbb7dd2bad64c0f8a8dfd9310f7c3eaec9e";
const OLD_DIALOGUE_SHA = "44fb2fd16b2b66a4d3f534997ba05214b1b66471cdb67085a090945f2961e90d";
const NEW_DIALOGUE_SHA = "4f7cfd9fd3c3fc416527ae827835d0b2ceeb4a447a5e53832bf9b81eb07f4c8b";
const CH05_PRECHANGE = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-ch05-contingency-entry\\20260817T115045432Z-f544aa9d\\files\\private\\content\\data\\chapters\\ch05.json";
const NEW_TUPLE = [
  "CH05",
  "EV_CH05_ENTRY",
  "ch05_contingency_entry",
  "배지 판독을 포기하고 정비 덕트로 몸을 밀어 넣는다. 부상 +12, 소리 +8, 오염 +8, 경로 부담 +3이 남는다.",
];
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const projectionSha = (value) => sha256(Buffer.from(JSON.stringify(value)));
const rawTextSha = (value) => sha256(Buffer.from(String(value), "utf8"));
const readBuffer = (relative) => readFileSync(path.resolve(ROOT, relative));
const readText = (relative) => readBuffer(relative).toString("utf8");
const jsonText = (value) => `${JSON.stringify(value, null, 2)}\n`;
const replaceAuthority = (source, before, after, expectedCount, label) => {
  const beforeCount = source.split(before).length - 1;
  const afterCount = source.split(after).length - 1;
  if (beforeCount === expectedCount && afterCount === 0) return source.split(before).join(after);
  if (beforeCount === 0 && afterCount === expectedCount) return source;
  throw new Error(`authority_anchor_drift:${label}:${beforeCount}:${afterCount}`);
};
const diffPaths = (before, after, prefix = "text") => {
  if (JSON.stringify(before) === JSON.stringify(after)) return [];
  if (before === null || after === null || typeof before !== "object" || typeof after !== "object") return [prefix];
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  return [...keys].flatMap((key) => diffPaths(before[key], after[key], Array.isArray(before) || Array.isArray(after) ? `${prefix}[${key}]` : `${prefix}.${key}`));
};

const allChoices = [];
const allChoicesById = new Map();
const currentChapters = new Map();
for (const chapterId of ["CH01", "CH02", "CH03", "CH04", "CH05"]) {
  const chapter = JSON.parse(readText(`private/content/data/chapters/${chapterId.toLowerCase()}.json`));
  currentChapters.set(chapterId, chapter);
  for (const event of chapter.events ?? []) {
    for (const choice of event.choices ?? []) {
      const tuple = [chapterId, event.event_id, choice.choice_id, choice.preview];
      allChoicesById.set(tuple.slice(0, 3).join("/"), choice);
      if (!event.combat) allChoices.push(tuple);
    }
  }
}
const addedRows = allChoices.filter((row) => row[2] === NEW_TUPLE[2]);
const preExistingProjection = allChoices.filter((row) => row[2] !== NEW_TUPLE[2]);
if (allChoices.length !== 486) throw new Error(`noncombat_preview_count:${allChoices.length}`);
if (projectionSha(allChoices) !== NEW_SHA) throw new Error(`new_projection_sha:${projectionSha(allChoices)}`);
if (preExistingProjection.length !== 485 || projectionSha(preExistingProjection) !== OLD_SHA) throw new Error(`preexisting_projection_drift:${preExistingProjection.length}:${projectionSha(preExistingProjection)}`);
if (addedRows.length !== 1 || JSON.stringify(addedRows[0]) !== JSON.stringify(NEW_TUPLE)) throw new Error(`new_preview_delta_not_exact:${JSON.stringify(addedRows)}`);

const authoredManifest = JSON.parse(readText("docs/ops/PART1_AUTHORED_PREVIEW_INVARIANCE.json"));
const authoredMismatches = (authoredManifest.choices ?? []).filter((row) => {
  const choice = allChoicesById.get(`${row.chapter_id}/${row.event_id}/${row.choice_id}`);
  return !choice || rawTextSha(choice.preview ?? "") !== row.accepted_preview_sha256;
});
if (authoredManifest.historical_count !== 48 || authoredManifest.choices?.length !== 48 || authoredMismatches.length !== 0) throw new Error(`authored_preview_drift:${authoredMismatches.map((row) => row.choice_id).join(",")}`);

const before = readBuffer(TARGET);
let desiredText = before.toString("utf8");
const oldCh05 = JSON.parse(readFileSync(CH05_PRECHANGE, "utf8"));
const oldCh05ById = new Map((oldCh05.events ?? []).map((event) => [event.event_id, event]));
const currentCh05ById = new Map((currentChapters.get("CH05").events ?? []).map((event) => [event.event_id, event]));
const changedDialogueEvents = [...currentCh05ById].filter(([eventId, event]) => JSON.stringify(event.text) !== JSON.stringify(oldCh05ById.get(eventId)?.text));
if (changedDialogueEvents.length !== 1 || changedDialogueEvents[0][0] !== "EV_CH05_ENTRY") throw new Error(`dialogue_delta_not_exact:${changedDialogueEvents.map(([eventId]) => eventId).join(",")}`);
const oldEntryText = oldCh05ById.get("EV_CH05_ENTRY")?.text;
const currentEntryText = currentCh05ById.get("EV_CH05_ENTRY")?.text;
const dialogueFieldPaths = diffPaths(oldEntryText, currentEntryText);
const dialogueProjection = (historical) => ["CH01", "CH02", "CH03", "CH04", "CH05"].flatMap((chapterId) => {
  const chapter = chapterId === "CH05" && historical ? oldCh05 : currentChapters.get(chapterId);
  return (chapter.events ?? []).map((event) => [chapterId, event.event_id, event.text]);
});
const guardPrefix = desiredText.slice(0, desiredText.indexOf("const APPROVED_QUEST_RESOLUTION_EFFECTS"));
if (guardPrefix.includes('"EV_CH05_ENTRY"') || guardPrefix.includes('"EV_CH05_ENTRY_')) throw new Error("entry_unexpectedly_normalized_by_dialogue_guard");
desiredText = replaceAuthority(desiredText, OLD_SHA, NEW_SHA, 2, "noncombat-preview-sha");
desiredText = replaceAuthority(desiredText, "noncombat-previews=485", "noncombat-previews=486", 1, "noncombat-preview-count");
desiredText = replaceAuthority(desiredText, OLD_DIALOGUE_SHA, NEW_DIALOGUE_SHA, 1, "dialogue-projection-sha");
const after = Buffer.from(desiredText);
const changed = !before.equals(after);
const report = {
  schema: "donggrol.p1_encounter_preview_authority_refresh_ops.v1",
  approval: APPROVAL,
  mode: APPLY ? "apply" : "plan",
  status: changed ? (APPLY ? "committed-preverification" : "planned") : "already-applied-no-write",
  required_apply_flags: ["--apply", "--confirm-part1-encounter-preview-authority-refresh"],
  proof: {
    current_projection_count: allChoices.length,
    current_projection_sha256: projectionSha(allChoices),
    pre_existing_projection_count: preExistingProjection.length,
    pre_existing_projection_sha256: projectionSha(preExistingProjection),
    exact_added_tuple: addedRows[0],
    exact_added_count: addedRows.length,
    authored_preview_count: authoredManifest.choices.length,
    authored_preview_hash_matches: authoredManifest.choices.length - authoredMismatches.length,
    authored_preview_hash_mismatches: authoredMismatches.length,
    dialogue_changed_event_count: changedDialogueEvents.length,
    dialogue_changed_event_id: changedDialogueEvents[0][0],
    dialogue_changed_field_paths: dialogueFieldPaths,
    raw_dialogue_projection_before_sha256: projectionSha(dialogueProjection(true)),
    raw_dialogue_projection_after_sha256: projectionSha(dialogueProjection(false)),
    guarded_dialogue_projection_before_sha256: OLD_DIALOGUE_SHA,
    guarded_dialogue_projection_after_sha256: NEW_DIALOGUE_SHA,
    entry_excluded_from_guard_normalizations: true,
  },
  target: {
    relative: TARGET,
    before_bytes: before.length,
    before_sha256: sha256(before),
    after_bytes: after.length,
    after_sha256: sha256(after),
    changed,
  },
  excluded: ["content", "package.json", "P2-P4", "SDD", "other tests", "git", "delete", "deploy"],
  writes_performed: false,
  recovery: null,
};

if (APPLY) {
  if (!CONFIRM) throw new Error("missing_confirmation:--confirm-part1-encounter-preview-authority-refresh");
  if (!changed) {
    console.log(JSON.stringify(report, null, 2));
    process.exit(0);
  }
  const id = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = path.join(BACKUP_ROOT, id);
  if (existsSync(backupDir)) throw new Error(`backup_exists:${backupDir}`);
  mkdirSync(BACKUP_ROOT, { recursive: true });
  mkdirSync(backupDir, { recursive: false });
  const destination = path.join(backupDir, "files", TARGET);
  mkdirSync(path.dirname(destination), { recursive: true });
  copyFileSync(path.resolve(ROOT, TARGET), destination);
  const copied = readFileSync(destination);
  if (!copied.equals(before)) throw new Error("backup_readback_mismatch");
  const manifest = jsonText({ schema: "donggrol.p1_encounter_preview_authority_refresh_backup.v1", attempt_id: id, created_at_utc: new Date().toISOString(), approval: APPROVAL, files: [{ relative: TARGET, bytes: before.length, sha256: sha256(before) }] });
  writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifest);
  writeFileSync(path.resolve(ROOT, TARGET), after);
  if (sha256(readBuffer(TARGET)) !== sha256(after)) throw new Error("write_readback_mismatch");
  report.writes_performed = true;
  report.recovery = { backup_dir: backupDir, manifest_sha256: sha256(Buffer.from(manifest)) };
  writeFileSync(path.join(backupDir, "result.json"), jsonText(report));
}

console.log(JSON.stringify(report, null, 2));
