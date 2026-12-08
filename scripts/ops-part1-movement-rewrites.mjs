#!/usr/bin/env node

import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes("--confirm-part1-movement-rewrites");
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-15\p1-movement-rewrites`;
const REPORT_ROOT = resolve(ROOT, "../../storage/codex-control/reports/DonggrolGameBook/2026-08-15/p1-quality-ledgers/reviews");
const PACK_PATH = "public/runtime-content/game-content-pack.json";
const PROPOSALS = [
  {
    path: resolve(REPORT_ROOT, "movement-rewrite-ch01-ch02-v3.json"),
    sha256: "566985b1ce6dce80518426064d2cae340d435bec32f3d47732fa2af2c011414f",
    chapters: new Set(["CH01", "CH02"]),
    rows: 29,
  },
  {
    path: resolve(REPORT_ROOT, "movement-rewrite-ch04-ch05-v3.json"),
    sha256: "1c44d9da274546ae8623a743bf1fbe507c62dc905a8aaa892f0e29777555cc28",
    chapters: new Set(["CH04", "CH05"]),
    rows: 19,
  },
];
const CROSS_REVIEWS = [
  {
    path: resolve(REPORT_ROOT, "movement-cross-review-ch01-ch02-v3.json"),
    sha256: "d816717988478f83c53c9f92af29d8bf99a9d4c22b655d7054a8f0a4cb90cdf3",
    rows: 29,
    accepted: 12,
  },
  {
    path: resolve(REPORT_ROOT, "movement-cross-review-ch04-ch05-v3.json"),
    sha256: "cfcd1c8d09d3bf2f5327ef2eb6b5efebb28faef02412b6cb36a4c2e8461b6e95",
    rows: 19,
    accepted: 6,
  },
];
const CHAPTER_IDS = ["CH01", "CH02", "CH04", "CH05"];
const CHAPTER_PATHS = Object.fromEntries(CHAPTER_IDS.map((id) => [id, `private/content/data/chapters/${id.toLowerCase()}.json`]));
const FORBIDDEN = ["결과를 안고", "자리를 떴다", "흔적을 따라", "방향으로", "앞의 표식", "공기가 무거워"];
const EXPECTED_COUNTS = { CH01: 4, CH02: 8, CH04: 3, CH05: 3 };

if (APPLY && !CONFIRMED) throw new Error("missing_confirmation:--confirm-part1-movement-rewrites");

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function stableDigest(value) {
  return sha256(JSON.stringify(value));
}

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

function findEvent(chapter, eventId) {
  const matches = (chapter.events ?? []).filter((event) => event.event_id === eventId);
  if (matches.length !== 1) throw new Error(`event_cardinality:${chapter.chapter_id}:${eventId}:${matches.length}`);
  return matches[0];
}

function fieldAccessor(event, fieldPath, rowId) {
  if (fieldPath === "text.body[0]") {
    if (!Array.isArray(event.text?.body) || typeof event.text.body[0] !== "string") throw new Error(`body_shape:${rowId}`);
    return {
      get: () => event.text.body[0],
      set: (value) => { event.text.body[0] = value; },
    };
  }
  const match = /^choices\[([^\]]+)\]\.label$/u.exec(fieldPath);
  if (!match) throw new Error(`unsupported_field:${rowId}:${fieldPath}`);
  const choices = (event.choices ?? []).filter((choice) => choice.choice_id === match[1]);
  if (choices.length !== 1 || typeof choices[0].label !== "string") throw new Error(`choice_field_cardinality:${rowId}:${match[1]}:${choices.length}`);
  return {
    get: () => choices[0].label,
    set: (value) => { choices[0].label = value; },
  };
}

function structureAuthority(chapters) {
  return CHAPTER_IDS.map((chapterId) => ({
    chapter_id: chapterId,
    events: chapters[chapterId].events.map((event) => ({
      event_id: event.event_id,
      next_event_id: event.next_event_id ?? null,
      choices: (event.choices ?? []).map((choice) => choice.choice_id),
    })),
  }));
}

function previewAuthority(chapters) {
  return CHAPTER_IDS.flatMap((chapterId) => chapters[chapterId].events.flatMap((event) => (event.choices ?? []).map((choice) => ({
    chapter_id: chapterId,
    event_id: event.event_id,
    choice_id: choice.choice_id,
    preview: choice.preview ?? null,
  }))));
}

function p2P4Projection(pack) {
  return stableDigest(Array.from({ length: 15 }, (_, offset) => {
    const id = `CH${String(offset + 6).padStart(2, "0")}`;
    return [id, pack.chapters?.[id] ?? null];
  }));
}

const proposalRows = [];
const proposalAuthorities = [];
for (const proposal of PROPOSALS) {
  const bytes = readFileSync(proposal.path);
  const digest = sha256(bytes);
  if (digest !== proposal.sha256) throw new Error(`proposal_hash_drift:${proposal.path}:${digest}`);
  const document = JSON.parse(bytes.toString("utf8"));
  if (!Array.isArray(document.rows) || document.rows.length !== proposal.rows) throw new Error(`proposal_row_count:${proposal.path}:${document.rows?.length}`);
  for (const row of document.rows) {
    const chapterId = row.chapter_id ?? row.event_id?.slice(3, 7);
    if (!proposal.chapters.has(chapterId)) throw new Error(`proposal_chapter_scope:${row.row_id}:${chapterId}`);
    proposalRows.push({ ...row, chapter_id: chapterId });
  }
  proposalAuthorities.push({ path: proposal.path, bytes: bytes.byteLength, sha256: digest, rows: document.rows.length });
}

if (proposalRows.length !== 48) throw new Error(`proposal_total:${proposalRows.length}`);
const uniqueRows = new Set(proposalRows.map((row) => row.row_id));
const uniqueTargets = new Set(proposalRows.map((row) => `${row.chapter_id}:${row.event_id}:${row.field_path}`));
if (uniqueRows.size !== proposalRows.length) throw new Error("duplicate_row_id");
if (uniqueTargets.size !== proposalRows.length) throw new Error("duplicate_target");

const proposalById = new Map(proposalRows.map((row) => [row.row_id, row]));
const reviewAuthorities = [];
const acceptedRowIds = new Set();
let reviewedRows = 0;
for (const review of CROSS_REVIEWS) {
  const bytes = readFileSync(review.path);
  const digest = sha256(bytes);
  if (digest !== review.sha256) throw new Error(`cross_review_hash_drift:${review.path}:${digest}`);
  const document = JSON.parse(bytes.toString("utf8"));
  if (!Array.isArray(document.rows) || document.rows.length !== review.rows) throw new Error(`cross_review_row_count:${review.path}:${document.rows?.length}`);
  const accepted = document.rows.filter((row) => row.verdict === "accept");
  if (accepted.length !== review.accepted) throw new Error(`cross_review_accept_count:${review.path}:${accepted.length}`);
  for (const row of document.rows) {
    const proposal = proposalById.get(row.row_id);
    if (!proposal) throw new Error(`cross_review_unknown_row:${row.row_id}`);
    const reviewedNextEventId = row.next_event_id ?? row.declared_next_event_id;
    if (row.event_id !== proposal.event_id || row.field_path !== proposal.field_path || row.current_text !== proposal.current_text || row.proposed_text !== proposal.proposed_text || reviewedNextEventId !== proposal.next_event_id) {
      throw new Error(`cross_review_identity_drift:${row.row_id}`);
    }
    if (!new Set(["accept", "reject", "needs-rewrite"]).has(row.verdict)) throw new Error(`cross_review_verdict:${row.row_id}:${row.verdict}`);
    if (row.verdict === "accept") acceptedRowIds.add(row.row_id);
  }
  reviewedRows += document.rows.length;
  reviewAuthorities.push({ path: review.path, bytes: bytes.byteLength, sha256: digest, rows: document.rows.length, accepted: accepted.length });
}
if (reviewedRows !== 48 || acceptedRowIds.size !== 18) throw new Error(`cross_review_coverage:${reviewedRows}:${acceptedRowIds.size}`);
const selectedRows = proposalRows.filter((row) => acceptedRowIds.has(row.row_id));
for (const [chapterId, expected] of Object.entries(EXPECTED_COUNTS)) {
  const actual = selectedRows.filter((row) => row.chapter_id === chapterId).length;
  if (actual !== expected) throw new Error(`chapter_row_count:${chapterId}:${actual}:${expected}`);
}

const sourceBefore = Object.fromEntries(CHAPTER_IDS.map((id) => [id, readJson(resolve(ROOT, CHAPTER_PATHS[id]))]));
const sourceAfter = structuredClone(sourceBefore);
const packBefore = readJson(resolve(ROOT, PACK_PATH));
const packAfter = structuredClone(packBefore);
const changes = [];

for (const row of selectedRows) {
  if (typeof row.proposed_text !== "string" || row.proposed_text.length < 18 || row.proposed_text.length > 48) throw new Error(`proposed_length:${row.row_id}`);
  if ((row.proposed_text.match(/[.!?]/gu) ?? []).length !== 1 || !/[.!?]$/u.test(row.proposed_text)) throw new Error(`sentence_shape:${row.row_id}`);
  const forbidden = FORBIDDEN.filter((token) => row.proposed_text.includes(token));
  if (forbidden.length) throw new Error(`forbidden_template:${row.row_id}:${forbidden.join("|")}`);
  if (!Array.isArray(row.anchors) || new Set(row.anchors).size < 2) throw new Error(`anchor_count:${row.row_id}`);

  const sourceEvent = findEvent(sourceAfter[row.chapter_id], row.event_id);
  const sourceField = fieldAccessor(sourceEvent, row.field_path, row.row_id);
  if (sourceField.get() !== row.current_text) throw new Error(`source_current_drift:${row.row_id}`);
  if (sourceEvent.next_event_id !== row.next_event_id) throw new Error(`source_next_drift:${row.row_id}:${sourceEvent.next_event_id}:${row.next_event_id}`);
  findEvent(sourceAfter[row.chapter_id], row.next_event_id);

  const runtimeChapter = packAfter.chapters?.[row.chapter_id];
  if (!runtimeChapter) throw new Error(`runtime_chapter_missing:${row.chapter_id}`);
  const runtimeEvent = (runtimeChapter.events ?? []).find((event) => event.event_id === row.event_id);
  const runtimeById = runtimeChapter.events_by_id?.[row.event_id];
  if (!runtimeEvent || !runtimeById) throw new Error(`runtime_event_missing:${row.row_id}`);
  const runtimeField = fieldAccessor(runtimeEvent, row.field_path, row.row_id);
  const runtimeByIdField = fieldAccessor(runtimeById, row.field_path, row.row_id);
  if (runtimeField.get() !== row.current_text || runtimeByIdField.get() !== row.current_text) throw new Error(`runtime_current_drift:${row.row_id}`);

  sourceField.set(row.proposed_text);
  runtimeField.set(row.proposed_text);
  runtimeByIdField.set(row.proposed_text);
  changes.push({ row_id: row.row_id, chapter_id: row.chapter_id, event_id: row.event_id, field_path: row.field_path, before: row.current_text, after: row.proposed_text });
}

const authorityBefore = {
  structure: stableDigest(structureAuthority(sourceBefore)),
  previews: stableDigest(previewAuthority(sourceBefore)),
  p2_p4: p2P4Projection(packBefore),
};
const authorityAfter = {
  structure: stableDigest(structureAuthority(sourceAfter)),
  previews: stableDigest(previewAuthority(sourceAfter)),
  p2_p4: p2P4Projection(packAfter),
};
for (const field of Object.keys(authorityBefore)) if (authorityBefore[field] !== authorityAfter[field]) throw new Error(`authority_drift:${field}`);
for (const chapterId of CHAPTER_IDS) {
  for (const event of packAfter.chapters[chapterId].events) {
    if (stableDigest(event) !== stableDigest(packAfter.chapters[chapterId].events_by_id?.[event.event_id])) throw new Error(`runtime_projection_drift:${chapterId}:${event.event_id}`);
  }
}

const targetPaths = [...Object.values(CHAPTER_PATHS), PACK_PATH];
const targetRows = targetPaths.map((relativePath) => {
  const absolutePath = resolve(ROOT, relativePath);
  if (relative(ROOT, absolutePath).startsWith("..")) throw new Error(`path_boundary:${relativePath}`);
  const bytes = readFileSync(absolutePath);
  return { relative_path: relativePath, bytes: bytes.byteLength, sha256: sha256(bytes) };
});

const report = {
  schema: "donggrol.p1_movement_rewrites.v1",
  mode: APPLY ? "apply" : "plan",
  status: APPLY ? "committed-preverification" : "planned",
  generated_at: new Date().toISOString(),
  proposal_authorities: proposalAuthorities,
  cross_review_authorities: reviewAuthorities,
  rejected_after_cross_review: proposalRows.length - selectedRows.length,
  change_count: changes.length,
  chapter_counts: EXPECTED_COUNTS,
  changes,
  authority_before: authorityBefore,
  authority_after: authorityAfter,
  target_count: targetRows.length,
  target_bytes: targetRows.reduce((sum, row) => sum + row.bytes, 0),
  target_rows: targetRows,
  backup_dir: null,
  manifest_sha256: null,
  pass: true,
};

if (APPLY) {
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = join(BACKUP_ROOT, attemptId);
  mkdirSync(backupDir, { recursive: true });
  for (const row of targetRows) {
    const source = resolve(ROOT, row.relative_path);
    const current = readFileSync(source);
    if (current.byteLength !== row.bytes || sha256(current) !== row.sha256) throw new Error(`prewrite_drift:${row.relative_path}`);
    const backup = join(backupDir, "files", ...row.relative_path.split("/"));
    mkdirSync(dirname(backup), { recursive: true });
    copyFileSync(source, backup);
    const copied = readFileSync(backup);
    if (copied.byteLength !== row.bytes || sha256(copied) !== row.sha256) throw new Error(`backup_verification_failed:${row.relative_path}`);
  }
  const manifest = { ...report, backup_dir: backupDir, target_rows: targetRows.map((row) => ({ ...row, backup_verified: true })) };
  const manifestPath = join(backupDir, "manifest.json");
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  report.backup_dir = backupDir;
  report.manifest_sha256 = sha256(readFileSync(manifestPath));

  for (const chapterId of CHAPTER_IDS) writeFileSync(resolve(ROOT, CHAPTER_PATHS[chapterId]), `${JSON.stringify(sourceAfter[chapterId], null, 2)}\n`, "utf8");
  writeFileSync(resolve(ROOT, PACK_PATH), `${JSON.stringify(packAfter, null, 2)}\n`, "utf8");

  for (const change of changes) {
    const source = readJson(resolve(ROOT, CHAPTER_PATHS[change.chapter_id]));
    const event = findEvent(source, change.event_id);
    if (fieldAccessor(event, change.field_path, change.row_id).get() !== change.after) throw new Error(`postwrite_source_drift:${change.row_id}`);
    const pack = readJson(resolve(ROOT, PACK_PATH));
    const runtimeChapter = pack.chapters[change.chapter_id];
    const runtimeEvent = runtimeChapter.events.find((entry) => entry.event_id === change.event_id);
    const runtimeById = runtimeChapter.events_by_id?.[change.event_id];
    if (!runtimeEvent || !runtimeById
      || fieldAccessor(runtimeEvent, change.field_path, change.row_id).get() !== change.after
      || fieldAccessor(runtimeById, change.field_path, change.row_id).get() !== change.after) throw new Error(`postwrite_runtime_drift:${change.row_id}`);
  }
}

console.log(JSON.stringify(report, null, 2));
