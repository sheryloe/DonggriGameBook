#!/usr/bin/env node

import { createHash, randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const TARGET_RELATIVE = "public/runtime-content/game-content-pack.json";
const SOURCE_RELATIVE = "private/content/data/chapters/ch05.json";
const TARGET = path.join(ROOT, TARGET_RELATIVE);
const SOURCE = path.join(ROOT, SOURCE_RELATIVE);
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-ch05-runtime-pack-sync";
const CONFIRM_FLAG = "--confirm-part1-ch05-runtime-pack-sync";
const args = new Set(process.argv.slice(2));
const allowedArgs = new Set(["--apply", CONFIRM_FLAG, "--self-test"]);
for (const arg of args) if (!allowedArgs.has(arg)) throw new Error(`unknown_argument:${arg}`);
const APPLY = args.has("--apply");
const CONFIRM = args.has(CONFIRM_FLAG);
const SELF_TEST = args.has("--self-test");
if (CONFIRM && !APPLY) throw new Error("confirmation_without_apply");
if (SELF_TEST && (APPLY || CONFIRM)) throw new Error("self_test_must_be_read_only");

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const read = (absolute) => readFileSync(absolute);
const parse = (absolute) => JSON.parse(read(absolute).toString("utf8").replace(/^\uFEFF/u, ""));
const json = (value) => `${JSON.stringify(value, null, 2)}\n`;
const projection = (value) => Buffer.from(JSON.stringify(value));
const projectionSha = (value) => sha256(projection(value));

function normalizeChapter(chapter) {
  const nodes = Array.isArray(chapter.nodes) ? chapter.nodes : [];
  const events = Array.isArray(chapter.events) ? chapter.events : [];
  const nodeIds = nodes.map((node) => node.node_id);
  const eventIds = events.map((event) => event.event_id);
  if (new Set(nodeIds).size !== nodeIds.length) throw new Error("duplicate_ch05_node_id");
  if (new Set(eventIds).size !== eventIds.length) throw new Error("duplicate_ch05_event_id");
  return {
    ...chapter,
    objectives: Array.isArray(chapter.objectives) ? chapter.objectives : [],
    quest_tracks: Array.isArray(chapter.quest_tracks) ? chapter.quest_tracks : [],
    nodes,
    nodes_by_id: Object.fromEntries(nodes.map((node) => [node.node_id, node])),
    node_order: nodeIds,
    events,
    events_by_id: Object.fromEntries(events.map((event) => [event.event_id, event])),
    event_order: Object.fromEntries(events.map((event, index) => [event.event_id, index])),
    ending_matrix: Array.isArray(chapter.ending_matrix) ? chapter.ending_matrix : [],
  };
}

const beforeBytes = read(TARGET);
const beforePack = parse(TARGET);
const privateCh05Bytes = read(SOURCE);
const privateCh05 = parse(SOURCE);
const normalizedCh05 = normalizeChapter(privateCh05);
if (privateCh05.chapter_id !== "CH05") throw new Error(`private_chapter_id_mismatch:${privateCh05.chapter_id}`);
if (!beforePack.chapters || !beforePack.chapters.CH05) throw new Error("runtime_ch05_missing");

const chapterKeysBefore = Object.keys(beforePack.chapters);
const p1ProtectedIds = ["CH01", "CH02", "CH03", "CH04"];
const p2p4Ids = chapterKeysBefore.filter((chapterId) => ![...p1ProtectedIds, "CH05"].includes(chapterId));
if (p2p4Ids.length === 0) throw new Error("p2_p4_chapter_projection_empty");
const protectedChapterHashesBefore = Object.fromEntries([...p1ProtectedIds, ...p2p4Ids].map((chapterId) => {
  if (!beforePack.chapters[chapterId]) throw new Error(`protected_chapter_missing:${chapterId}`);
  return [chapterId, { bytes: projection(beforePack.chapters[chapterId]).length, sha256: projectionSha(beforePack.chapters[chapterId]) }];
}));
const p2p4ProjectionBefore = p2p4Ids.map((chapterId) => [chapterId, beforePack.chapters[chapterId]]);
const p2p4ProjectionBeforeSha = projectionSha(p2p4ProjectionBefore);
const topLevelBefore = Object.fromEntries(Object.entries(beforePack).filter(([key]) => key !== "chapters"));
const topLevelBeforeSha = projectionSha(topLevelBefore);

const afterPack = structuredClone(beforePack);
afterPack.chapters.CH05 = normalizedCh05;
const afterBody = Buffer.from(json(afterPack));
const reparsedAfter = JSON.parse(afterBody.toString("utf8"));
if (JSON.stringify(Object.keys(reparsedAfter.chapters)) !== JSON.stringify(chapterKeysBefore)) throw new Error("chapter_key_order_drift");
if (projectionSha(Object.fromEntries(Object.entries(reparsedAfter).filter(([key]) => key !== "chapters"))) !== topLevelBeforeSha) throw new Error("top_level_pack_projection_drift");

const protectedChapterHashesAfter = Object.fromEntries([...p1ProtectedIds, ...p2p4Ids].map((chapterId) => [chapterId, {
  bytes: projection(reparsedAfter.chapters[chapterId]).length,
  sha256: projectionSha(reparsedAfter.chapters[chapterId]),
}]));
if (JSON.stringify(protectedChapterHashesAfter) !== JSON.stringify(protectedChapterHashesBefore)) throw new Error("protected_chapter_bytes_or_projection_drift");
const p2p4ProjectionAfterSha = projectionSha(p2p4Ids.map((chapterId) => [chapterId, reparsedAfter.chapters[chapterId]]));
if (p2p4ProjectionAfterSha !== p2p4ProjectionBeforeSha) throw new Error("p2_p4_projection_drift");
if (JSON.stringify(reparsedAfter.chapters.CH05) !== JSON.stringify(normalizedCh05)) throw new Error("normalized_ch05_write_projection_mismatch");
if (JSON.stringify(normalizedCh05.events_by_id) !== JSON.stringify(Object.fromEntries(normalizedCh05.events.map((event) => [event.event_id, event])))) throw new Error("ch05_events_by_id_contract_failure");
if (JSON.stringify(normalizedCh05.event_order) !== JSON.stringify(Object.fromEntries(normalizedCh05.events.map((event, index) => [event.event_id, index])))) throw new Error("ch05_event_order_contract_failure");
if (JSON.stringify(normalizedCh05.nodes_by_id) !== JSON.stringify(Object.fromEntries(normalizedCh05.nodes.map((node) => [node.node_id, node])))) throw new Error("ch05_nodes_by_id_contract_failure");
if (JSON.stringify(normalizedCh05.node_order) !== JSON.stringify(normalizedCh05.nodes.map((node) => node.node_id))) throw new Error("ch05_node_order_contract_failure");

const report = {
  schema: "donggrol.p1_ch05_runtime_pack_sync_ops.v1",
  approval: "APR-P1-QUEST-STATE-SEMANTIC-FIXTURE-RETRY-002",
  mode: SELF_TEST ? "self-test" : APPLY ? "apply" : "plan",
  status: SELF_TEST ? "self-test-passed" : APPLY ? "terminal-verified" : "planned",
  exact_write_allowlist: [TARGET],
  source: {
    absolute: SOURCE,
    bytes: privateCh05Bytes.length,
    sha256: sha256(privateCh05Bytes),
    normalized_projection_bytes: projection(normalizedCh05).length,
    normalized_projection_sha256: projectionSha(normalizedCh05),
  },
  target: {
    absolute: TARGET,
    before_bytes: beforeBytes.length,
    before_sha256: sha256(beforeBytes),
    after_bytes: afterBody.length,
    after_sha256: sha256(afterBody),
    changed: !beforeBytes.equals(afterBody),
  },
  ch05: {
    nodes: normalizedCh05.nodes.length,
    events: normalizedCh05.events.length,
    choices: normalizedCh05.events.reduce((sum, event) => sum + (event.choices?.length ?? 0), 0),
    node_order_rows: normalizedCh05.node_order.length,
    nodes_by_id_rows: Object.keys(normalizedCh05.nodes_by_id).length,
    event_order_rows: Object.keys(normalizedCh05.event_order).length,
    events_by_id_rows: Object.keys(normalizedCh05.events_by_id).length,
  },
  protected: {
    chapter_key_order: chapterKeysBefore,
    p1_ch01_ch04: p1ProtectedIds,
    p2_p4_chapter_ids: p2p4Ids,
    protected_chapter_hashes_before: protectedChapterHashesBefore,
    protected_chapter_hashes_after: protectedChapterHashesAfter,
    p2_p4_projection_sha256_before: p2p4ProjectionBeforeSha,
    p2_p4_projection_sha256_after: p2p4ProjectionAfterSha,
    top_level_projection_sha256_before: topLevelBeforeSha,
    top_level_projection_sha256_after: projectionSha(Object.fromEntries(Object.entries(reparsedAfter).filter(([key]) => key !== "chapters"))),
  },
  required_apply_flags: ["--apply", CONFIRM_FLAG],
  forbidden_writes: ["private/", "apps/", "packages/", "other public/runtime-content files", "SDD", "P2-P4"],
  writes_performed: false,
  canon_lock_verified: false,
  recovery: null,
};

if (APPLY) {
  if (!CONFIRM) throw new Error("missing_confirmation");
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = path.join(BACKUP_ROOT, attemptId);
  if (existsSync(backupDir)) throw new Error(`backup_exists:${backupDir}`);
  const backupPath = path.join(backupDir, "files", TARGET_RELATIVE);
  mkdirSync(path.dirname(backupPath), { recursive: true });
  copyFileSync(TARGET, backupPath);
  if (!read(backupPath).equals(beforeBytes)) throw new Error("backup_readback_mismatch");
  const tooling = [
    "scripts/ops-part1-ch05-runtime-pack-sync.mjs",
    "scripts/ops-part1-ch05-runtime-pack-sync.bat",
  ].map((relative) => {
    const body = read(path.join(ROOT, relative));
    return { relative, bytes: body.length, sha256: sha256(body) };
  });
  const manifestBody = Buffer.from(json({
    schema: "donggrol.p1_ch05_runtime_pack_sync_backup.v1",
    attempt_id: attemptId,
    created_at_utc: new Date().toISOString(),
    exact_write_allowlist: [TARGET],
    target: { absolute: TARGET, backup: backupPath, bytes: beforeBytes.length, sha256: sha256(beforeBytes) },
    readonly_source: report.source,
    protected_before: report.protected,
    tooling,
  }));
  const manifestPath = path.join(backupDir, "prechange-manifest.json");
  writeFileSync(manifestPath, manifestBody);
  if (!read(manifestPath).equals(manifestBody)) throw new Error("manifest_readback_mismatch");
  if (!beforeBytes.equals(afterBody)) writeFileSync(TARGET, afterBody);
  if (!read(TARGET).equals(afterBody)) throw new Error("target_readback_mismatch");

  const canonLock = spawnSync(process.execPath, [path.join(ROOT, "scripts/audit-part1-canon-lock.mjs")], {
    cwd: ROOT,
    encoding: "utf8",
    maxBuffer: 10_000_000,
  });
  if (canonLock.status !== 0) throw new Error(`canon_lock_postwrite_failed:${canonLock.stderr || canonLock.stdout}`);
  const canonResult = JSON.parse(canonLock.stdout);
  if (!canonResult.pass || canonResult.runtime_private_chapters_equal !== 5) throw new Error("canon_lock_postwrite_result_mismatch");
  report.writes_performed = !beforeBytes.equals(afterBody);
  report.canon_lock_verified = true;
  report.recovery = {
    attempt_id: attemptId,
    backup_dir: backupDir,
    prechange_manifest_sha256: sha256(manifestBody),
  };
  writeFileSync(path.join(backupDir, "result.json"), json(report));
}

console.log(JSON.stringify(report, null, 2));
