#!/usr/bin/env node
import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { p2p4Fingerprint } from "./part1-combat-reward-authority-lib.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const TARGET_RELATIVE = "scripts/audit-part1-choice-resource-repeat-safety.mjs";
const TARGET = path.join(ROOT, TARGET_RELATIVE);
const APPLY = process.argv.includes("--apply");
const CONFIRM_FLAG = "--confirm-part1-choice-resource-authority-retry-003";
const CONFIRM = process.argv.includes(CONFIRM_FLAG);
const APPROVAL = "APR-P1-QUEST-STATE-SEMANTIC-FIXTURE-RETRY-002";
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-choice-resource-authority-retry-003";
const OLD_CURRENT = "46207214010161b0089a76f19cac6a8dc363bae3fe0a63f998d0082cc8de7216";
const OLD_PRIOR = "39791815c5e7191100ab68dea1bd7b72d9f72cb1f462242c48753c3e8a229f50";
const NEW_CURRENT = "e305ee18752369b35bb8d7b68807364969ae01e18689357c149db132876ea8b6";
const NEW_PRIOR = "d707ee94664497e01829392ef08bd47a52e786a32ba59f443d731997032a89a3";
const EXPECTED_P2_P4 = "5849e5e4322afaec9463801a05acfd24c9272f33aed82212a7a28459111c621c";
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const parse = (relative) => JSON.parse(readFileSync(path.join(ROOT, relative), "utf8"));
const replaceExactlyOnce = (source, before, after, label) => {
  const first = source.indexOf(before);
  if (first < 0 || source.indexOf(before, first + before.length) >= 0) throw new Error(`anchor_not_exactly_once:${label}`);
  return source.slice(0, first) + after + source.slice(first + before.length);
};
const chapters = Object.fromEntries([1, 2, 3, 4, 5].map((number) => {
  const chapter = parse(`private/content/data/chapters/ch${String(number).padStart(2, "0")}.json`);
  return [chapter.chapter_id, chapter];
}));
const runtime = parse("public/runtime-content/game-content-pack.json");
const flatten = (input) => Object.values(input).flatMap((chapter) => chapter.events.flatMap((event) => (event.choices ?? []).map((choice) => ({ chapter: chapter.chapter_id, event, ...choice }))));
const choiceProjection = (rows) => rows.map((row) => {
  const { chapter, event, ...choice } = row;
  return [chapter, event.event_id, choice];
});
const time = (event, choice) => {
  if (event.event_type === "outcome") return 0;
  const loot = [...(choice.effects ?? []), ...(event.on_complete_effects ?? [])].some((effect) => effect.op === "grant_loot_table");
  return loot || /loot|search|scavenge/u.test(String(event.event_type).toLowerCase()) ? 2 : 1;
};
const distribution = (rows) => ({
  choices: rows.length,
  outcomes: rows.filter((row) => row.event.event_type === "outcome").length,
  actionable: rows.filter((row) => row.event.event_type !== "outcome").length,
  time1: rows.filter((row) => row.event.event_type !== "outcome" && time(row.event, row) === 1).length,
  time2: rows.filter((row) => row.event.event_type !== "outcome" && time(row.event, row) === 2).length,
});

const currentRows = flatten(chapters);
const runtimeRows = flatten(Object.fromEntries(["CH01", "CH02", "CH03", "CH04", "CH05"].map((id) => [id, runtime.chapters[id]])));
const retro = structuredClone(chapters);
const retroEvent = retro.CH05.events.find((event) => event.event_id === "EV_CH05_ENTRY");
retroEvent.choices = retroEvent.choices.filter((choice) => choice.choice_id !== "ch05_contingency_entry");
const priorRows = flatten(retro);
if (JSON.stringify(distribution(currentRows)) !== JSON.stringify({ choices: 540, outcomes: 211, actionable: 329, time1: 265, time2: 64 })) throw new Error("current_distribution_drift");
if (JSON.stringify(distribution(priorRows)) !== JSON.stringify({ choices: 539, outcomes: 211, actionable: 328, time1: 264, time2: 64 })) throw new Error("prior_distribution_drift");
if (JSON.stringify(choiceProjection(currentRows)) !== JSON.stringify(choiceProjection(runtimeRows))) throw new Error("source_runtime_choice_projection_drift");
if (sha256(JSON.stringify(choiceProjection(currentRows))) !== NEW_CURRENT) throw new Error("current_projection_not_frozen_value");
if (sha256(JSON.stringify(choiceProjection(priorRows))) !== NEW_PRIOR) throw new Error("prior_projection_not_frozen_value");
if (p2p4Fingerprint(runtime) !== EXPECTED_P2_P4) throw new Error("p2_p4_fingerprint_drift");
const protectedManifest = parse("docs/ops/PART1_AUTHORED_PREVIEW_INVARIANCE.json");
let protectedMatches = 0;
for (const row of protectedManifest.choices ?? []) {
  const choice = chapters[row.chapter_id]?.events.find((event) => event.event_id === row.event_id)?.choices?.find((item) => item.choice_id === row.choice_id);
  if (choice && sha256(Buffer.from(String(choice.preview ?? ""), "utf8")) === row.accepted_preview_sha256) protectedMatches += 1;
}
if (protectedMatches !== 48) throw new Error(`protected_preview_drift:${protectedMatches}`);

const before = readFileSync(TARGET);
let desired = before.toString("utf8");
const alreadyApplied = desired.includes(NEW_CURRENT) && desired.includes(NEW_PRIOR) && !desired.includes(OLD_CURRENT) && !desired.includes(OLD_PRIOR);
if (!alreadyApplied) {
  desired = replaceExactlyOnce(desired, OLD_CURRENT, NEW_CURRENT, "current_projection_sha256");
  desired = replaceExactlyOnce(desired, OLD_PRIOR, NEW_PRIOR, "prior_projection_sha256");
}
const after = Buffer.from(desired);
const changed = !before.equals(after);
const report = {
  schema: "donggrol.p1_choice_resource_authority_retry_003_ops.v1",
  approval: APPROVAL,
  mode: APPLY ? "apply" : "plan",
  status: changed ? (APPLY ? "committed-preverification" : "planned") : "already-applied-no-write",
  required_apply_flags: ["--apply", CONFIRM_FLAG],
  exact_diff_paths: changed ? ["PART1_CH05_CONTINGENCY_CHOICE_AUTHORITY.current_projection_sha256", "PART1_CH05_CONTINGENCY_CHOICE_AUTHORITY.prior_projection_sha256"] : [],
  authority: { current_projection_sha256: NEW_CURRENT, prior_projection_sha256: NEW_PRIOR, current_distribution: distribution(currentRows), prior_distribution: distribution(priorRows), protected_preview_hashes: protectedMatches, p2_p4_runtime_fingerprint_sha256: EXPECTED_P2_P4 },
  target: { relative: TARGET_RELATIVE, before_bytes: before.length, before_sha256: sha256(before), after_bytes: after.length, after_sha256: sha256(after), changed },
  excluded: ["content", "runtime pack", "P2-P4", "package.json", "SDD", "other authorities", "git", "delete", "deploy"],
  writes_performed: false,
  recovery: null,
};
if (APPLY) {
  if (!CONFIRM) throw new Error(`missing_confirmation:${CONFIRM_FLAG}`);
  if (changed) {
    const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
    const backupDir = path.join(BACKUP_ROOT, attemptId);
    if (existsSync(backupDir)) throw new Error(`backup_exists:${backupDir}`);
    const backupFile = path.join(backupDir, "files", TARGET_RELATIVE);
    mkdirSync(path.dirname(backupFile), { recursive: true });
    copyFileSync(TARGET, backupFile);
    if (!readFileSync(backupFile).equals(before)) throw new Error("backup_readback_mismatch");
    const manifest = Buffer.from(`${JSON.stringify({ schema: "donggrol.p1_choice_resource_authority_retry_003_backup.v1", attempt_id: attemptId, created_at_utc: new Date().toISOString(), approval: APPROVAL, files: [{ relative: TARGET_RELATIVE, bytes: before.length, sha256: sha256(before) }] }, null, 2)}\n`);
    writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifest);
    writeFileSync(TARGET, after);
    if (!readFileSync(TARGET).equals(after)) throw new Error("write_readback_mismatch");
    report.writes_performed = true;
    report.recovery = { backup_dir: backupDir, manifest_sha256: sha256(manifest) };
    writeFileSync(path.join(backupDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`);
  }
}
console.log(JSON.stringify(report, null, 2));
