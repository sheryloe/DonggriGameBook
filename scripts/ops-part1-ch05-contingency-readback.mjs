#!/usr/bin/env node
import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { buildPart1RuntimeContentFiles } from "./lib/part1-runtime-content-split.mjs";
import { p2p4Fingerprint } from "./part1-combat-reward-authority-lib.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const APPLY = process.argv.includes("--apply");
const CONFIRM = process.argv.includes("--confirm-part1-ch05-contingency-readback");
const APPROVAL = "APR-P1-CH05-CONTINGENCY-READBACK-001";
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-ch05-contingency-readback";
const CH05_PATH = "private/content/data/chapters/ch05.json";
const PACK_PATH = "public/runtime-content/game-content-pack.json";
const INDEX_PATH = "public/runtime-content/part1/content-index.json";
const CH05_SPLIT_PATH = "public/runtime-content/part1/chapters/ch05.json";
const CLOSURE_PATH = "apps/part1/src/content/runtimeClosure.json";
const TEST_PATH = "scripts/test-part1-consequence-readback.ts";
const PRODUCER_PATH = "scripts/ops-part1-consequence-readback.mjs";
const AGENCY_JSON_PATH = "docs/ops/PART1_AGENCY_OUTCOME_AUDIT.json";
const AGENCY_MD_PATH = "docs/ops/PART1_AGENCY_OUTCOME_AUDIT.md";
const EXPECTED_P2_P4 = "5849e5e4322afaec9463801a05acfd24c9272f33aed82212a7a28459111c621c";
const READBACKS = Object.freeze({
  ch05_start: "세 자격증명이 판독을 마치자 외곽문 잠금이 풀리고 진입 통로가 열린다.",
  ch05_contingency_entry: "정비 덕트 바닥에 떨어져 부상 12·소음 8·오염 8과 경로 부담 3을 남긴 채 진입한다.",
});
const readBuffer = (relative) => readFileSync(path.resolve(ROOT, relative));
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const jsonText = (value) => `${JSON.stringify(value, null, 2)}\n`;
const replaceOnceOrApplied = (source, before, after, label) => {
  const beforeCount = source.split(before).length - 1;
  const afterCount = source.split(after).length - 1;
  if (beforeCount === 1 && afterCount === 0) return source.replace(before, after);
  if (beforeCount === 0 && afterCount === 1) return source;
  throw new Error(`anchor_not_old_or_applied:${label}:${beforeCount}:${afterCount}`);
};
const diffPaths = (before, after, prefix = "") => {
  if (JSON.stringify(before) === JSON.stringify(after)) return [];
  if (before === null || after === null || typeof before !== "object" || typeof after !== "object") return [prefix];
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  return [...keys].flatMap((key) => diffPaths(before[key], after[key], prefix ? (Array.isArray(before) || Array.isArray(after) ? `${prefix}[${key}]` : `${prefix}.${key}`) : key));
};
const normalizeChapter = (chapter) => {
  const nodes = Array.isArray(chapter.nodes) ? chapter.nodes : [];
  const events = Array.isArray(chapter.events) ? chapter.events : [];
  return { ...chapter, objectives: Array.isArray(chapter.objectives) ? chapter.objectives : [], quest_tracks: Array.isArray(chapter.quest_tracks) ? chapter.quest_tracks : [], nodes, nodes_by_id: Object.fromEntries(nodes.map((node) => [node.node_id, node])), node_order: nodes.map((node) => node.node_id), events, events_by_id: Object.fromEntries(events.map((event) => [event.event_id, event])), event_order: Object.fromEntries(events.map((event, index) => [event.event_id, index])), ending_matrix: Array.isArray(chapter.ending_matrix) ? chapter.ending_matrix : [] };
};
const protectedChoiceProjection = (choice) => ({ choice_id: choice.choice_id, label: choice.label, preview: choice.preview, conditions: choice.conditions ?? [], effects: choice.effects ?? [], next_event_id: choice.next_event_id, intent_tags: choice.intent_tags, gain_label: choice.gain_label, cost_label: choice.cost_label, risk_label: choice.risk_label, condition_label: choice.condition_label, condition_hint: choice.condition_hint, current_label: choice.current_label });

const sourceBefore = JSON.parse(readBuffer(CH05_PATH).toString("utf8"));
const sourceAfter = structuredClone(sourceBefore);
const entryBefore = sourceBefore.events.find((event) => event.event_id === "EV_CH05_ENTRY");
const entryAfter = sourceAfter.events.find((event) => event.event_id === "EV_CH05_ENTRY");
if (!entryBefore || !entryAfter || entryBefore.choices.length !== 2 || entryAfter.choices.length !== 2) throw new Error("ch05_entry_choice_cardinality");
for (const choice of entryAfter.choices) {
  const expected = READBACKS[choice.choice_id];
  if (!expected) throw new Error(`unexpected_entry_choice:${choice.choice_id}`);
  const current = String(choice.consequence_text ?? "");
  if (current && current !== expected) throw new Error(`consequence_preimage_drift:${choice.choice_id}`);
  choice.consequence_text = expected;
}
const contentDiffPaths = diffPaths(sourceBefore, sourceAfter);
const expectedSuffixes = [".choices[0].consequence_text", ".choices[1].consequence_text"];
if (contentDiffPaths.length > 0 && (contentDiffPaths.length !== 2 || !expectedSuffixes.every((suffix) => contentDiffPaths.some((row) => row.endsWith(suffix))))) throw new Error(`content_diff_not_exact:${JSON.stringify(contentDiffPaths)}`);
const beforeChoiceProjectionSha = sha256(Buffer.from(JSON.stringify(entryBefore.choices.map(protectedChoiceProjection))));
const afterChoiceProjectionSha = sha256(Buffer.from(JSON.stringify(entryAfter.choices.map(protectedChoiceProjection))));
if (beforeChoiceProjectionSha !== afterChoiceProjectionSha) throw new Error("protected_choice_projection_drift");

const packBeforeBytes = readBuffer(PACK_PATH);
const packBefore = JSON.parse(packBeforeBytes.toString("utf8"));
if (p2p4Fingerprint(packBefore) !== EXPECTED_P2_P4) throw new Error("p2_p4_preimage_drift");
const packAfter = structuredClone(packBefore);
packAfter.chapters.CH05 = normalizeChapter(sourceAfter);
for (const chapterId of ["CH01", "CH02", "CH03", "CH04"]) if (JSON.stringify(packAfter.chapters[chapterId]) !== JSON.stringify(packBefore.chapters[chapterId])) throw new Error(`non_target_pack_drift:${chapterId}`);
if (p2p4Fingerprint(packAfter) !== EXPECTED_P2_P4) throw new Error("p2_p4_postimage_drift");
const previewManifest = JSON.parse(readBuffer("docs/ops/PART1_AUTHORED_PREVIEW_INVARIANCE.json").toString("utf8"));
const liveChoices = new Map();
for (const chapterId of ["CH01", "CH02", "CH03", "CH04", "CH05"]) for (const event of packAfter.chapters[chapterId].events) for (const choice of event.choices ?? []) liveChoices.set(`${chapterId}/${event.event_id}/${choice.choice_id}`, choice);
const protectedPreviewMismatches = previewManifest.choices.filter((row) => {
  const choice = liveChoices.get(`${row.chapter_id}/${row.event_id}/${row.choice_id}`);
  return !choice || sha256(Buffer.from(String(choice.preview ?? ""), "utf8")) !== row.accepted_preview_sha256;
});
if (previewManifest.choices.length !== 48 || protectedPreviewMismatches.length !== 0) throw new Error(`protected_preview_drift:${protectedPreviewMismatches.map((row) => row.choice_id).join(",")}`);
const packAfterBytes = Buffer.from(jsonText(packAfter));

const split = buildPart1RuntimeContentFiles(packAfter, packAfterBytes);
for (const row of [split.bootstrap, split.chapters.CH02, split.chapters.CH03, split.chapters.CH04]) {
  if (!readBuffer(`public/runtime-content/part1/${row.relativePath}`).equals(Buffer.from(row.body))) throw new Error(`non_target_derivative_drift:${row.relativePath}`);
}
const splitCh05 = JSON.parse(split.chapters.CH05.body);
if (JSON.stringify(splitCh05.chapter) !== JSON.stringify(normalizeChapter(sourceAfter))) throw new Error("ch05_source_split_drift");

const closureBefore = JSON.parse(readBuffer(CLOSURE_PATH).toString("utf8"));
const closureAfter = structuredClone(closureBefore);
closureAfter.source_full_pack_sha256 = sha256(packAfterBytes);
closureAfter.content_index.bytes = Buffer.byteLength(split.index.body);
closureAfter.content_index.sha256 = sha256(Buffer.from(split.index.body));
closureAfter.content_version = `p1-${closureAfter.source_full_pack_sha256.slice(0, 16)}-${closureAfter.media.closure_sha256.slice(0, 16)}`;

const updateCountAuthority = (source, label) => {
  let value = source;
  value = replaceOnceOrApplied(value, "assert.equal(groups, 26);", "assert.equal(groups, 27);", `${label}:groups`);
  value = replaceOnceOrApplied(value, "assert.equal(choices, 52);", "assert.equal(choices, 54);", `${label}:choices`);
  value = replaceOnceOrApplied(value, "same-next=26 choices=52 distinct=52 source-runtime=52/52", "same-next=27 choices=54 distinct=54 source-runtime=54/54", `${label}:console`);
  return value;
};
const testAfter = Buffer.from(updateCountAuthority(readBuffer(TEST_PATH).toString("utf8"), "test"));
const producerAfter = Buffer.from(updateCountAuthority(readBuffer(PRODUCER_PATH).toString("utf8"), "producer"));

const agencyBefore = JSON.parse(readBuffer(AGENCY_JSON_PATH).toString("utf8"));
const agencyAfter = structuredClone(agencyBefore);
agencyAfter.totals.sameNextGroups = 27;
agencyAfter.totals.resolvedSameNextGroups = 27;
agencyAfter.totals.unresolvedSameNextGroups = 0;
const gate = agencyAfter.checks.find((row) => row.id === "AGENCY-OUTCOME-006");
if (!gate) throw new Error("agency_gate_missing");
gate.status = "pass";
gate.evidence = "sameNextGroups=27, resolved=27, unresolved=0";
const ch05Agency = agencyAfter.chapters.find((row) => row.chapterId === "CH05");
if (!ch05Agency) throw new Error("agency_ch05_missing");
ch05Agency.choices = 98;
const group = { source_event_id: "EV_CH05_ENTRY", next_event_id: "EV_CH05_RAMP_SWARM", choice_ids: ["ch05_start", "ch05_contingency_entry"], consequence_texts: [READBACKS.ch05_start, READBACKS.ch05_contingency_entry], resolved: true };
const groupIndex = ch05Agency.sameNextGroups.findIndex((row) => row.source_event_id === group.source_event_id && row.next_event_id === group.next_event_id);
if (groupIndex >= 0) ch05Agency.sameNextGroups[groupIndex] = group; else ch05Agency.sameNextGroups.unshift(group);
ch05Agency.resolvedSameNextGroups = 6;
ch05Agency.unresolvedSameNextGroups = [];
if (ch05Agency.sameNextGroups.length !== 6) throw new Error(`agency_ch05_group_count:${ch05Agency.sameNextGroups.length}`);

let agencyMd = readBuffer(AGENCY_MD_PATH).toString("utf8");
agencyMd = replaceOnceOrApplied(agencyMd, "same-next readback: 26/26 resolved", "same-next readback: 27/27 resolved", "agency-md-summary");
agencyMd = replaceOnceOrApplied(agencyMd, "sameNextGroups=26, resolved=26, unresolved=0", "sameNextGroups=27, resolved=27, unresolved=0", "agency-md-gate");
agencyMd = replaceOnceOrApplied(agencyMd, "| CH05 | 97 | 34 | 34 | 15 | 5 | 0 |", "| CH05 | 98 | 34 | 34 | 15 | 6 | 0 |", "agency-md-ch05");

const allSameNext = [];
for (const chapterId of ["CH01", "CH02", "CH03", "CH04", "CH05"]) for (const event of packAfter.chapters[chapterId].events) {
  const byNext = new Map();
  for (const choice of event.choices ?? []) if (choice.next_event_id) byNext.set(choice.next_event_id, [...(byNext.get(choice.next_event_id) ?? []), choice]);
  for (const choices of byNext.values()) if (choices.length > 1) allSameNext.push(choices);
}
const readbackChoices = allSameNext.flat();
if (allSameNext.length !== 27 || readbackChoices.length !== 54) throw new Error(`readback_count_drift:${allSameNext.length}:${readbackChoices.length}`);
if (allSameNext.some((rows) => rows.some((choice) => String(choice.consequence_text ?? "").trim().length < 12) || new Set(rows.map((choice) => String(choice.consequence_text).trim())).size !== rows.length)) throw new Error("readback_resolution_drift");

const outputs = new Map([
  [CH05_PATH, Buffer.from(jsonText(sourceAfter))],
  [PACK_PATH, packAfterBytes],
  [INDEX_PATH, Buffer.from(split.index.body)],
  [CH05_SPLIT_PATH, Buffer.from(split.chapters.CH05.body)],
  [CLOSURE_PATH, Buffer.from(jsonText(closureAfter))],
  [TEST_PATH, testAfter],
  [PRODUCER_PATH, producerAfter],
  [AGENCY_JSON_PATH, Buffer.from(jsonText(agencyAfter))],
  [AGENCY_MD_PATH, Buffer.from(agencyMd)],
]);
const rows = [...outputs].map(([relative, after]) => { const before = readBuffer(relative); return { relative, before, after, before_bytes: before.length, before_sha256: sha256(before), after_bytes: after.length, after_sha256: sha256(after), changed: !before.equals(after) }; });
const changed = rows.some((row) => row.changed);
const report = {
  schema: "donggrol.p1_ch05_contingency_readback_ops.v1",
  approval: APPROVAL,
  mode: APPLY ? "apply" : "plan",
  status: changed ? (APPLY ? "committed-preverification" : "planned") : "already-applied-no-write",
  required_apply_flags: ["--apply", "--confirm-part1-ch05-contingency-readback"],
  proof: { content_diff_paths: contentDiffPaths, protected_choice_projection_before_sha256: beforeChoiceProjectionSha, protected_choice_projection_after_sha256: afterChoiceProjectionSha, readbacks: READBACKS, groups: 27, choices: 54, distinct: 54, source_runtime_split_ch05_equal: true, full_pack: { bytes: packAfterBytes.length, sha256: sha256(packAfterBytes) }, content_index: { bytes: Buffer.byteLength(split.index.body), sha256: sha256(Buffer.from(split.index.body)) }, ch05_split: { bytes: Buffer.byteLength(split.chapters.CH05.body), sha256: sha256(Buffer.from(split.chapters.CH05.body)) }, p2_p4_runtime_fingerprint_sha256: p2p4Fingerprint(packAfter), protected_previews: { total: previewManifest.choices.length, hash_matches: previewManifest.choices.length - protectedPreviewMismatches.length, mismatches: protectedPreviewMismatches.length }, ch01_ch04_derivatives_unchanged: 4 },
  targets: rows.map(({ before, after, ...row }) => row),
  expected_followup_drifts: ["semantic source fingerprint", "D07 browser freshness", "combat reward runtime-pack binding", "other direct full-pack SHA authorities"],
  excluded: ["package.json", "SDD", "CH01-CH04 content", "CH06-CH20", "P2-P4", "choice IDs/labels/previews/effects/next", "git", "delete", "deploy"],
  writes_performed: false,
  recovery: null,
};

if (APPLY) {
  if (!CONFIRM) throw new Error("missing_confirmation:--confirm-part1-ch05-contingency-readback");
  if (!changed) { console.log(JSON.stringify(report, null, 2)); process.exit(0); }
  const id = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = path.join(BACKUP_ROOT, id);
  if (existsSync(backupDir)) throw new Error(`backup_exists:${backupDir}`);
  mkdirSync(BACKUP_ROOT, { recursive: true });
  mkdirSync(backupDir, { recursive: false });
  const manifestRows = [];
  for (const row of rows) { const destination = path.join(backupDir, "files", row.relative); mkdirSync(path.dirname(destination), { recursive: true }); copyFileSync(path.resolve(ROOT, row.relative), destination); const copied = readFileSync(destination); if (!copied.equals(row.before)) throw new Error(`backup_readback:${row.relative}`); manifestRows.push({ relative: row.relative, bytes: row.before_bytes, sha256: row.before_sha256 }); }
  const manifest = jsonText({ schema: "donggrol.p1_ch05_contingency_readback_backup.v1", attempt_id: id, created_at_utc: new Date().toISOString(), approval: APPROVAL, files: manifestRows });
  writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifest);
  for (const row of rows) if (row.changed) writeFileSync(path.resolve(ROOT, row.relative), row.after);
  for (const row of rows) if (sha256(readBuffer(row.relative)) !== row.after_sha256) throw new Error(`write_readback:${row.relative}`);
  report.writes_performed = true;
  report.recovery = { backup_dir: backupDir, manifest_sha256: sha256(Buffer.from(manifest)) };
  writeFileSync(path.join(backupDir, "result.json"), jsonText(report));
}

console.log(JSON.stringify(report, null, 2));
