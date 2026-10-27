#!/usr/bin/env node

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const read = (relative) => readFileSync(resolve(ROOT, relative), "utf8");
const parse = (relative) => JSON.parse(read(relative));
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const fixture = process.argv.find((value) => value.startsWith("--self-test-")) ?? null;

const expectedIds = [
  "P1_END_MIRROR_WITNESS",
  "P1_END_SIGNAL_KEEPERS",
  "P1_END_SMUGGLER_TIDE",
  "P1_END_CONTROLLED_PASSAGE",
  "P1_END_ASHEN_ESCAPE",
];
const forbiddenRevealTokens = ["차문식", "메인 빌런", "최종 배후", "설계 책임자는", "미러핸드의 수장"];

function lines(scene) {
  return [scene?.human_cost, ...(scene?.surviving_relationship ?? []), scene?.carry_question];
}

function validate(matrix, runtimeMatrix) {
  const failures = [];
  if (matrix.length !== 5) failures.push(`ending_count:${matrix.length}`);
  if (matrix.map((row) => row.ending_id).join("|") !== expectedIds.join("|")) failures.push("ending_order_or_identity");
  if (JSON.stringify(matrix) !== JSON.stringify(runtimeMatrix)) failures.push("source_runtime_matrix_parity");

  const projections = [];
  for (const rule of matrix) {
    const scene = rule.closing_scene;
    const sceneLines = lines(scene);
    if (!scene || typeof scene !== "object" || Array.isArray(scene)) failures.push(`${rule.ending_id}:scene_shape`);
    if (typeof scene?.human_cost !== "string" || scene.human_cost.trim().length < 30) failures.push(`${rule.ending_id}:human_cost`);
    if (!Array.isArray(scene?.surviving_relationship) || scene.surviving_relationship.length !== 2) failures.push(`${rule.ending_id}:surviving_relationship`);
    // r156 (2026-10-27, user approval): the closing line may be a plain sentence; it still must be a sentence (terminal check below) and name 하항.
    if (typeof scene?.carry_question !== "string" || !scene.carry_question.trim()) failures.push(`${rule.ending_id}:carry_question`);
    if (sceneLines.length < 3 || sceneLines.length > 5 || sceneLines.some((line) => typeof line !== "string" || !line.trim())) failures.push(`${rule.ending_id}:sentence_count_or_empty`);
    if (!sceneLines.every((line) => typeof line === "string" && /[.?!]$/u.test(line.trim()))) failures.push(`${rule.ending_id}:sentence_terminal`);
    if (!scene.carry_question.includes("하항")) failures.push(`${rule.ending_id}:p2_p4_carry_place`);
    const joined = sceneLines.join(" ");
    for (const token of forbiddenRevealTokens) if (joined.includes(token)) failures.push(`${rule.ending_id}:hidden_villain_reveal:${token}`);
    projections.push({ ending_id: rule.ending_id, lines: sceneLines });
  }

  if (new Set(projections.map((row) => sha256(row.lines.join("\n")))).size !== 5) failures.push("closing_scene_not_distinct");
  const mirror = matrix.find((row) => row.ending_id === "P1_END_MIRROR_WITNESS");
  const signal = matrix.find((row) => row.ending_id === "P1_END_SIGNAL_KEEPERS");
  const ashen = matrix.find((row) => row.ending_id === "P1_END_ASHEN_ESCAPE");
  if (![mirror, signal].every((row) => lines(row?.closing_scene).join(" ").includes("김아라"))) failures.push("kim_ara_alive_relationship_missing");
  if (lines(ashen?.closing_scene).join(" ").includes("김아라")) failures.push("ashen_kim_ara_survival_assumption");
  return { failures, projections };
}

const source = parse("private/content/data/chapters/ch05.json");
const runtime = parse("public/runtime-content/game-content-pack.json");
const chunk = parse("public/runtime-content/part1/chapters/ch05.json");
const indexBytes = readFileSync(resolve(ROOT, "public/runtime-content/part1/content-index.json"));
const index = JSON.parse(indexBytes.toString("utf8"));
const packBytes = readFileSync(resolve(ROOT, "public/runtime-content/game-content-pack.json"));
const closure = parse("apps/part1/src/content/runtimeClosure.json");
const matrix = structuredClone(source.ending_matrix);
const runtimeMatrix = structuredClone(runtime.chapters.CH05.ending_matrix);

if (fixture === "--self-test-missing-axis") delete matrix[0].closing_scene.human_cost;
if (fixture === "--self-test-duplicate-scene") matrix[1].closing_scene = structuredClone(matrix[0].closing_scene);
if (fixture === "--self-test-villain-reveal") matrix[2].closing_scene.carry_question = "하항의 최종 배후 차문식은 누구를 노리는가?";
if (fixture === "--self-test-ashen-survival-assumption") matrix[4].closing_scene.surviving_relationship[0] = "김아라는 살아남아 서지훈 곁을 지켰다.";

const report = validate(matrix, fixture ? matrix : runtimeMatrix);
if (!fixture && JSON.stringify(runtimeMatrix) !== JSON.stringify(chunk.chapter.ending_matrix)) report.failures.push("full_pack_part1_chunk_parity");
if (!fixture && (index.source_full_pack.bytes !== packBytes.length || index.source_full_pack.sha256 !== sha256(packBytes))) report.failures.push("content_index_full_pack_integrity");
if (!fixture && (closure.source_full_pack_sha256 !== sha256(packBytes) || closure.content_index.bytes !== indexBytes.length || closure.content_index.sha256 !== sha256(indexBytes))) report.failures.push("runtime_closure_integrity");

const result = {
  schema: "donggrol.p1_ending_closing_scene_audit.v1",
  pass: fixture ? report.failures.length > 0 : report.failures.length === 0,
  fixture,
  failures: report.failures,
  endings: report.projections.length,
  sentence_counts: Object.fromEntries(report.projections.map((row) => [row.ending_id, row.lines.length])),
  projection_sha256: sha256(JSON.stringify(report.projections)),
};
console.log(JSON.stringify(result, null, 2));
if (!result.pass) process.exitCode = 1;
