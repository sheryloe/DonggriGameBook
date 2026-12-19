import crypto from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_SOURCE_RUNTIME_SYNC_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_SOURCE_RUNTIME_SYNC_AUDIT.md");
const part1ChapterIds = ["CH01", "CH02", "CH03", "CH04", "CH05"];

async function readJson(relativePath) {
  const text = await readFile(path.join(root, relativePath), "utf8");
  return JSON.parse(text.replace(/^\uFEFF/u, ""));
}

function normalizeChapter(rawChapter) {
  const nodes = Array.isArray(rawChapter.nodes) ? rawChapter.nodes : [];
  const events = Array.isArray(rawChapter.events) ? rawChapter.events : [];
  return {
    ...rawChapter,
    objectives: Array.isArray(rawChapter.objectives) ? rawChapter.objectives : [],
    quest_tracks: Array.isArray(rawChapter.quest_tracks) ? rawChapter.quest_tracks : [],
    nodes,
    nodes_by_id: Object.fromEntries(nodes.map((node) => [node.node_id, node])),
    node_order: nodes.map((node) => node.node_id),
    events,
    events_by_id: Object.fromEntries(events.map((event) => [event.event_id, event])),
    event_order: Object.fromEntries(events.map((event, index) => [event.event_id, index])),
    ending_matrix: Array.isArray(rawChapter.ending_matrix) ? rawChapter.ending_matrix : [],
  };
}

function stable(value) {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, stable(value[key])]));
  }
  return value;
}

function hash(value) {
  return crypto.createHash("sha256").update(JSON.stringify(stable(value))).digest("hex");
}

function choiceCount(chapter) {
  return (chapter.events ?? []).reduce((sum, event) => sum + (event.choices?.length ?? 0), 0);
}

function edgeCount(chapter) {
  return (chapter.nodes ?? []).reduce((sum, node) => sum + (node.connections?.length ?? 0), 0);
}

function signature(chapter) {
  return {
    chapter_id: chapter.chapter_id,
    title: chapter.title,
    entry_node_id: chapter.entry_node_id,
    node_count: chapter.nodes?.length ?? 0,
    event_count: chapter.events?.length ?? 0,
    choice_count: choiceCount(chapter),
    edge_count: edgeCount(chapter),
    node_order: chapter.nodes?.map((node) => node.node_id) ?? [],
    event_order: chapter.events?.map((event) => event.event_id) ?? [],
  };
}

const runtimePack = await readJson("public/runtime-content/game-content-pack.json");
const chapterOrder = Array.isArray(runtimePack.chapter_order) ? runtimePack.chapter_order : [];
const checks = [];

for (const chapterId of part1ChapterIds) {
  const sourcePath = `private/content/data/chapters/${chapterId.toLowerCase()}.json`;
  const sourceRaw = await readJson(sourcePath);
  const source = normalizeChapter(sourceRaw);
  const runtime = runtimePack.chapters?.[chapterId] ?? null;
  const sourceSig = signature(source);
  const runtimeSig = runtime ? signature(runtime) : null;
  const sourceHash = hash(source);
  const runtimeHash = runtime ? hash(runtime) : null;
  const pass = Boolean(runtime && sourceHash === runtimeHash && JSON.stringify(sourceSig) === JSON.stringify(runtimeSig));
  checks.push({
    chapter_id: chapterId,
    status: pass ? "pass" : "fail",
    source_path: sourcePath,
    runtime_path: `public/runtime-content/game-content-pack.json#/chapters/${chapterId}`,
    source_sha256: sourceHash,
    runtime_sha256: runtimeHash,
    source_signature: sourceSig,
    runtime_signature: runtimeSig,
  });
}

const orderPass =
  part1ChapterIds.every((chapterId) => chapterOrder.includes(chapterId)) &&
  part1ChapterIds.every((chapterId, index) => chapterOrder[index] === chapterId);
const failed = checks.filter((check) => check.status !== "pass");
const report = {
  schema: "donggrol.part1.source_runtime_sync_audit.v1",
  generated_at: new Date().toISOString(),
  pass: orderPass && failed.length === 0,
  scope: "private/content/data/chapters/ch01~ch05.json -> public/runtime-content/game-content-pack.json",
  order_pass: orderPass,
  chapter_order_prefix: chapterOrder.slice(0, 5),
  checked_chapters: checks.length,
  failed_chapters: failed.length,
  checks,
};

function markdown() {
  return [
    "# Part 1 Source Runtime Sync Audit",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 통과: ${report.pass}`,
    `- 범위: ${report.scope}`,
    `- chapter_order prefix 통과: ${report.order_pass}`,
    `- 검사 챕터: ${report.checked_chapters}`,
    `- 실패 챕터: ${report.failed_chapters}`,
    "",
    "| chapter | status | events | choices | source sha256 | runtime sha256 |",
    "|---|---|---:|---:|---|---|",
    ...checks.map(
      (check) =>
        `| ${check.chapter_id} | ${check.status} | ${check.source_signature.event_count} | ${check.source_signature.choice_count} | ${check.source_sha256} | ${check.runtime_sha256 ?? "missing"} |`,
    ),
    "",
  ].join("\n");
}

await mkdir(outputDir, { recursive: true });
await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await writeFile(mdOutput, markdown(), "utf8");

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      order_pass: report.order_pass,
      checked_chapters: report.checked_chapters,
      failed_chapters: report.failed_chapters,
      json: path.relative(root, jsonOutput),
      markdown: path.relative(root, mdOutput),
    },
    null,
    2,
  ),
);

if (!report.pass) process.exitCode = 1;
