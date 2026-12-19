import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const AUTHORITY_PATH = resolve(ROOT, "private/content/data/part1.dramatic-spine.json");
const RUNTIME_PATH = resolve(ROOT, "public/runtime-content/game-content-pack.json");
const RECEIPT_PATH = resolve(ROOT, "apps/part1/src/utils/resultReceipt.ts");
const STAGES = ["entry_goal", "pressure", "reversal", "pivotal_choice", "climax", "aftermath"];
const CHAPTERS = ["CH01", "CH02", "CH03", "CH04", "CH05"];

const fixture = process.argv.find((arg) => arg.startsWith("--self-test-")) ?? null;
const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
const sha256 = (value) => createHash("sha256").update(value).digest("hex");

function successors(event) {
  return [...new Set([
    event.next_event_id,
    ...(event.choices ?? []).map((choice) => choice.next_event_id),
  ].filter(Boolean))];
}

function hasOrderedWitness(events, targets) {
  const byId = new Map(events.map((event) => [event.event_id, event]));
  const queue = [[targets[0], 0]];
  const seen = new Set();
  while (queue.length) {
    const [eventId, index] = queue.shift();
    const key = `${eventId}:${index}`;
    if (seen.has(key)) continue;
    seen.add(key);
    let nextIndex = index;
    if (eventId === targets[index + 1]) nextIndex += 1;
    if (nextIndex === targets.length - 1) return true;
    const event = byId.get(eventId);
    if (!event) continue;
    for (const next of successors(event)) queue.push([next, nextIndex]);
  }
  return false;
}

function producerHasState(event, stateRef) {
  const effects = [...(event.on_enter_effects ?? []), ...(event.on_complete_effects ?? [])];
  for (const choice of event.choices ?? []) effects.push(...(choice.effects ?? []));
  return effects.some((effect) => effect.target === stateRef);
}

function validate(authority, runtime, receiptSource) {
  const failures = [];
  if (authority.schema !== "donggrol.part1.dramatic_spine.v1") failures.push("schema");
  if (!Array.isArray(authority.chapters) || authority.chapters.length !== 5) failures.push("chapter_count");
  const chapterIds = authority.chapters?.map((chapter) => chapter.chapter_id) ?? [];
  if (JSON.stringify(chapterIds) !== JSON.stringify(CHAPTERS)) failures.push("chapter_order");
  let rowCount = 0;
  for (const chapter of authority.chapters ?? []) {
    const number = chapter.chapter_id.slice(-2).toLowerCase();
    const source = readJson(resolve(ROOT, `private/content/data/chapters/ch${number}.json`));
    const runtimeChapter = runtime.chapters?.[chapter.chapter_id];
    if (!runtimeChapter) {
      failures.push(`${chapter.chapter_id}:runtime_missing`);
      continue;
    }
    if (JSON.stringify(source.events) !== JSON.stringify(runtimeChapter.events)) failures.push(`${chapter.chapter_id}:runtime_drift`);
    const stages = chapter.stages ?? [];
    rowCount += stages.length;
    if (stages.length !== 6) failures.push(`${chapter.chapter_id}:stage_count`);
    if (JSON.stringify(stages.map((row) => row.stage)) !== JSON.stringify(STAGES)) failures.push(`${chapter.chapter_id}:stage_order`);
    const ids = stages.map((row) => row.event_id);
    const sourceIds = new Set(source.events.map((event) => event.event_id));
    for (const id of ids) if (!sourceIds.has(id)) failures.push(`${chapter.chapter_id}:unknown_event:${id}`);
    if (ids.length === 6 && ids.every((id) => sourceIds.has(id)) && !hasOrderedWitness(source.events, ids)) failures.push(`${chapter.chapter_id}:no_ordered_witness`);
    const payoff = chapter.seed_payoff;
    const producer = source.events.find((event) => event.event_id === payoff?.producer_event_id);
    if (!producer || !producerHasState(producer, payoff?.state_ref)) failures.push(`${chapter.chapter_id}:state_producer`);
    if (!payoff?.receipt_marker || !receiptSource.includes(payoff.receipt_marker)) failures.push(`${chapter.chapter_id}:receipt_marker`);
  }
  if (rowCount !== 30) failures.push(`row_count:${rowCount}`);
  return { failures, rowCount };
}

const authority = readJson(AUTHORITY_PATH);
const runtime = readJson(RUNTIME_PATH);
let receiptSource = readFileSync(RECEIPT_PATH, "utf8");

if (fixture === "--self-test-missing-row") authority.chapters[0].stages.pop();
if (fixture === "--self-test-unknown-event") authority.chapters[0].stages[1].event_id = "EV_CH01_DOES_NOT_EXIST";
if (fixture === "--self-test-wrong-order") authority.chapters[0].stages.reverse();
if (fixture === "--self-test-missing-payoff-marker") receiptSource = receiptSource.replace(authority.chapters[0].seed_payoff.receipt_marker, "fixture_removed_marker");
if (fixture === "--self-test-runtime-drift") runtime.chapters.CH01.events[0].title = "fixture runtime drift";

const result = validate(authority, runtime, receiptSource);
if (fixture) {
  if (result.failures.length === 0) throw new Error(`negative_fixture_false_pass:${fixture}`);
  console.log(JSON.stringify({ pass: true, fixture, detected: result.failures }, null, 2));
  process.exit(0);
}
if (result.failures.length) throw new Error(`dramatic_spine_failed:${result.failures.join(",")}`);

console.log(JSON.stringify({
  pass: true,
  schema: authority.schema,
  chapters: authority.chapters.length,
  rows: result.rowCount,
  stages: STAGES,
  ordered_witnesses: authority.chapters.length,
  seed_payoff_receipt_witnesses: authority.chapters.length,
  authority_sha256: sha256(readFileSync(AUTHORITY_PATH)),
  runtime_sha256: sha256(readFileSync(RUNTIME_PATH)),
  claim_boundary: "same-chapter state-derived receipt only; cross-chapter consumption and human review are not claimed",
}, null, 2));
