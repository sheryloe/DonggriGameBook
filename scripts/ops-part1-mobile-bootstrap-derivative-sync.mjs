#!/usr/bin/env node
import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { buildPart1RuntimeContentFiles } from "./lib/part1-runtime-content-split.mjs";
import { p2p4Fingerprint } from "./part1-combat-reward-authority-lib.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const APPLY = process.argv.includes("--apply");
const CONFIRM = process.argv.includes("--confirm-part1-mobile-bootstrap-derivative-sync");
const APPROVAL = "APR-P1-MOBILE-BOOTSTRAP-DERIVATIVE-SYNC-002";
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-mobile-bootstrap-derivative-sync";
const FULL_PACK = "public/runtime-content/game-content-pack.json";
const INDEX_PATH = "public/runtime-content/part1/content-index.json";
const CH05_CHUNK_PATH = "public/runtime-content/part1/chapters/ch05.json";
const CLOSURE_PATH = "apps/part1/src/content/runtimeClosure.json";
const TEST_PATHS = ["scripts/test-part1-mobile-bootstrap.ts", "scripts/templates/part1-mobile-bootstrap/test-part1-mobile-bootstrap.ts"];
const EXPECTED_P2_P4 = "5849e5e4322afaec9463801a05acfd24c9272f33aed82212a7a28459111c621c";
const EXPECTED_FULL_PACK = { bytes: 5_928_178, sha256: "db5560e1fa7586c38290b370dad3a4d885c2fd35349aeb8b4abb14003c9ba2cf" };
const readBuffer = (relative) => readFileSync(path.resolve(ROOT, relative));
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const jsonText = (value) => `${JSON.stringify(value, null, 2)}\n`;
const replaceOnce = (source, before, after, label) => {
  const first = source.indexOf(before);
  if (first < 0 || source.indexOf(before, first + before.length) >= 0) throw new Error(`anchor_not_exactly_once:${label}`);
  return source.slice(0, first) + after + source.slice(first + before.length);
};
const normalizeChapter = (chapter) => {
  const nodes = Array.isArray(chapter.nodes) ? chapter.nodes : [];
  const events = Array.isArray(chapter.events) ? chapter.events : [];
  return { ...chapter, objectives: Array.isArray(chapter.objectives) ? chapter.objectives : [], quest_tracks: Array.isArray(chapter.quest_tracks) ? chapter.quest_tracks : [], nodes, nodes_by_id: Object.fromEntries(nodes.map((node) => [node.node_id, node])), node_order: nodes.map((node) => node.node_id), events, events_by_id: Object.fromEntries(events.map((event) => [event.event_id, event])), event_order: Object.fromEntries(events.map((event, index) => [event.event_id, index])), ending_matrix: Array.isArray(chapter.ending_matrix) ? chapter.ending_matrix : [] };
};

const fullPackBytes = readBuffer(FULL_PACK);
if (fullPackBytes.length !== EXPECTED_FULL_PACK.bytes || sha256(fullPackBytes) !== EXPECTED_FULL_PACK.sha256) throw new Error(`full_pack_drift:${fullPackBytes.length}:${sha256(fullPackBytes)}`);
const pack = JSON.parse(fullPackBytes.toString("utf8"));
for (const chapterId of ["CH01", "CH02", "CH03", "CH04", "CH05"]) {
  const source = JSON.parse(readBuffer(`private/content/data/chapters/${chapterId.toLowerCase()}.json`).toString("utf8"));
  if (JSON.stringify(pack.chapters[chapterId]) !== JSON.stringify(normalizeChapter(source))) throw new Error(`p1_source_runtime_projection_drift:${chapterId}`);
}
const p2p4 = p2p4Fingerprint(pack);
if (p2p4 !== EXPECTED_P2_P4) throw new Error(`p2_p4_fingerprint_drift:${p2p4}`);

const split = buildPart1RuntimeContentFiles(pack, fullPackBytes);
const unchangedDerivativeRows = [split.bootstrap, split.chapters.CH02, split.chapters.CH03, split.chapters.CH04];
for (const row of unchangedDerivativeRows) {
  const current = readBuffer(`public/runtime-content/part1/${row.relativePath}`);
  if (!current.equals(Buffer.from(row.body))) throw new Error(`non_target_derivative_drift:${row.relativePath}`);
}
const currentBootstrap = JSON.parse(readBuffer("public/runtime-content/part1/bootstrap.json").toString("utf8"));
const desiredCh05Chunk = JSON.parse(split.chapters.CH05.body);
if (JSON.stringify(desiredCh05Chunk.chapter) !== JSON.stringify(pack.chapters.CH05)) throw new Error("ch05_split_pack_projection_drift");
const sourceCh05 = JSON.parse(readBuffer("private/content/data/chapters/ch05.json").toString("utf8"));
if (JSON.stringify(desiredCh05Chunk.chapter) !== JSON.stringify(normalizeChapter(sourceCh05))) throw new Error("ch05_split_source_projection_drift");
const desiredIndex = JSON.parse(split.index.body);
if (desiredIndex.source_full_pack.bytes !== EXPECTED_FULL_PACK.bytes || desiredIndex.source_full_pack.sha256 !== EXPECTED_FULL_PACK.sha256) throw new Error("index_full_pack_binding_drift");
if (desiredIndex.chapters.CH05.bytes !== Buffer.byteLength(split.chapters.CH05.body) || desiredIndex.chapters.CH05.sha256 !== sha256(Buffer.from(split.chapters.CH05.body))) throw new Error("index_ch05_descriptor_drift");

const currentClosure = JSON.parse(readBuffer(CLOSURE_PATH).toString("utf8"));
const desiredClosure = structuredClone(currentClosure);
desiredClosure.source_full_pack_sha256 = EXPECTED_FULL_PACK.sha256;
desiredClosure.content_index.bytes = Buffer.byteLength(split.index.body);
desiredClosure.content_index.sha256 = sha256(Buffer.from(split.index.body));
desiredClosure.content_version = `p1-${EXPECTED_FULL_PACK.sha256.slice(0, 16)}-${desiredClosure.media.closure_sha256.slice(0, 16)}`;

const oldTestBlock = `assert(index.schema === "donggrol.p1_runtime_content.v1", "index_schema");
assert(index.source_full_pack.bytes === fullPack.length, "full_pack_bytes");
assert(index.source_full_pack.sha256 === sha256(fullPack), "full_pack_sha256");`;
const newTestBlock = `assert(index.schema === "donggrol.p1_runtime_content.v1", "index_schema");
const assertFullPackBinding = (candidate: Index): void => {
  assert(candidate.source_full_pack.bytes === fullPack.length, "full_pack_bytes");
  assert(candidate.source_full_pack.sha256 === sha256(fullPack), "full_pack_sha256");
};
if (process.argv.includes("--self-test-stale-index")) {
  const stale = structuredClone(index);
  stale.source_full_pack.bytes -= 1;
  let rejected = false;
  try { assertFullPackBinding(stale); } catch (error) { rejected = error instanceof Error && error.message === "full_pack_bytes"; }
  assert(rejected, "stale_index_not_rejected");
  console.log("[part1-mobile-bootstrap] SELF-TEST PASS rejected=stale-index");
  process.exit(0);
}
assertFullPackBinding(index);`;
const desiredTests = TEST_PATHS.map((relative) => {
  const source = readBuffer(relative).toString("utf8");
  if (source.includes(newTestBlock)) return [relative, Buffer.from(source)];
  return [relative, Buffer.from(replaceOnce(source, oldTestBlock, newTestBlock, `test-contract:${relative}`))];
});
if (!desiredTests[0][1].equals(desiredTests[1][1])) throw new Error("mobile_test_template_drift");

const outputs = new Map([
  [INDEX_PATH, Buffer.from(split.index.body)],
  [CH05_CHUNK_PATH, Buffer.from(split.chapters.CH05.body)],
  [CLOSURE_PATH, Buffer.from(jsonText(desiredClosure))],
  ...desiredTests,
]);
const rows = [...outputs].map(([relative, after]) => {
  const before = readBuffer(relative);
  return { relative, before, after, before_bytes: before.length, before_sha256: sha256(before), after_bytes: after.length, after_sha256: sha256(after), changed: !before.equals(after) };
});
const changed = rows.some((row) => row.changed);
const report = {
  schema: "donggrol.p1_mobile_bootstrap_derivative_sync_ops.v1",
  approval: APPROVAL,
  mode: APPLY ? "apply" : "plan",
  status: changed ? (APPLY ? "committed-preverification" : "planned") : "already-applied-no-write",
  required_apply_flags: ["--apply", "--confirm-part1-mobile-bootstrap-derivative-sync"],
  proof: {
    full_pack: EXPECTED_FULL_PACK,
    p1_source_runtime_projection_equal: 5,
    ch05_source_pack_split_equal: true,
    p2_p4_runtime_fingerprint_sha256: p2p4,
    unchanged_derivative_files: unchangedDerivativeRows.map((row) => ({ relative: row.relativePath, bytes: Buffer.byteLength(row.body), sha256: sha256(Buffer.from(row.body)) })),
    transport_contract: { chapter_order: desiredIndex.chapter_order, bootstrap_chapters: Object.keys(currentBootstrap.chapters).length, deferred_chapters: Object.keys(desiredIndex.chapters).length, reconciliation_chapters: currentBootstrap.legacy_reconciliation_chapters.length, p2_p4_fetchable_paths: 0 },
    index: { bytes: Buffer.byteLength(split.index.body), sha256: sha256(Buffer.from(split.index.body)), ch05_descriptor: desiredIndex.chapters.CH05 },
    closure: { content_version: desiredClosure.content_version, source_full_pack_sha256: desiredClosure.source_full_pack_sha256, content_index: desiredClosure.content_index, media_unchanged: JSON.stringify(desiredClosure.media) === JSON.stringify(currentClosure.media) },
  },
  targets: rows.map(({ before, after, ...row }) => row),
  excluded: ["private gameplay content", "app gameplay code", "package.json", "CH01-CH04 derivatives", "CH06-CH20", "P2-P4", "SDD", "git", "delete", "deploy"],
  writes_performed: false,
  recovery: null,
};

if (APPLY) {
  if (!CONFIRM) throw new Error("missing_confirmation:--confirm-part1-mobile-bootstrap-derivative-sync");
  if (!changed) { console.log(JSON.stringify(report, null, 2)); process.exit(0); }
  const id = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = path.join(BACKUP_ROOT, id);
  if (existsSync(backupDir)) throw new Error(`backup_exists:${backupDir}`);
  mkdirSync(BACKUP_ROOT, { recursive: true });
  mkdirSync(backupDir, { recursive: false });
  const manifestRows = [];
  for (const row of rows) {
    const destination = path.join(backupDir, "files", row.relative);
    mkdirSync(path.dirname(destination), { recursive: true });
    copyFileSync(path.resolve(ROOT, row.relative), destination);
    const copied = readFileSync(destination);
    if (!copied.equals(row.before)) throw new Error(`backup_readback:${row.relative}`);
    manifestRows.push({ relative: row.relative, bytes: row.before_bytes, sha256: row.before_sha256 });
  }
  const manifest = jsonText({ schema: "donggrol.p1_mobile_bootstrap_derivative_sync_backup.v1", attempt_id: id, created_at_utc: new Date().toISOString(), approval: APPROVAL, files: manifestRows });
  writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifest);
  for (const row of rows) if (row.changed) writeFileSync(path.resolve(ROOT, row.relative), row.after);
  for (const row of rows) if (sha256(readBuffer(row.relative)) !== row.after_sha256) throw new Error(`write_readback:${row.relative}`);
  report.writes_performed = true;
  report.recovery = { backup_dir: backupDir, manifest_sha256: sha256(Buffer.from(manifest)) };
  writeFileSync(path.join(backupDir, "result.json"), jsonText(report));
}

console.log(JSON.stringify(report, null, 2));
