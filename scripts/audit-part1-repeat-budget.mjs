import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), "utf8");
const parse = (relativePath) => JSON.parse(read(relativePath));
const chapterIds = ["CH01", "CH02", "CH03", "CH04", "CH05"];
const expected = {
  CH01: ["EV_CH01_CONCOURSE_CACHE"],
  CH02: ["EV_CH02_MARKET_BACKALLEY_LOOP", "EV_CH02_COLD_CRAWL"],
  CH03: ["EV_CH03_LUXURY_SCAVENGE"],
  CH04: ["EV_CH04_VENDOR_BARTER", "EV_CH04_TUNNEL_CACHE"],
  CH05: ["EV_CH05_SERVER_PURGE", "EV_CH05_LOBBY_SCAN"],
};

const sourceChapters = Object.fromEntries(chapterIds.map((id, index) => [id, parse(`private/content/data/chapters/ch${String(index + 1).padStart(2, "0")}.json`)]));
const runtimePack = parse("public/runtime-content/game-content-pack.json");
const store = read("apps/part1/src/store/gameStore.ts");
const runner = read("apps/part1/src/engine/eventRunner.ts");
const map = read("apps/part1/src/screens/ChapterMapScreen.tsx");
const packageJson = parse("package.json");

function eventIds(chapter) {
  return (chapter.events ?? Object.values(chapter.events_by_id ?? {})).filter((event) => event.repeatable).map((event) => event.event_id);
}

function sameIds(left, right) {
  return JSON.stringify([...left].sort()) === JSON.stringify([...right].sort());
}

function audit(input = { sourceChapters, runtimePack, store, runner, map, packageJson }) {
  const failures = [];
  for (const chapterId of chapterIds) {
    const source = input.sourceChapters[chapterId];
    const runtime = input.runtimePack.chapters[chapterId];
    if (source.field_action_budget !== 2 || runtime.field_action_budget !== 2) failures.push(`${chapterId}:field_action_budget_not_2`);
    if (!sameIds(source.repeatable_scavenging_events ?? [], expected[chapterId])) failures.push(`${chapterId}:source_repeat_metadata_mismatch`);
    if (!sameIds(runtime.repeatable_scavenging_events ?? [], expected[chapterId])) failures.push(`${chapterId}:runtime_repeat_metadata_mismatch`);
    if (!sameIds(eventIds(source), expected[chapterId])) failures.push(`${chapterId}:source_repeat_flag_mismatch`);
    if (!sameIds(eventIds(runtime), expected[chapterId])) failures.push(`${chapterId}:runtime_repeat_flag_mismatch`);
  }
  if (!input.store.includes("resetChapterState: (fieldActionBudget: number) => void;")) failures.push("store_budget_reset_contract_missing");
  if (!input.store.includes("consumeFieldAction: (authoredMax: number, eventId: string) => void;")) failures.push("store_budget_consume_contract_missing");
  if (!input.store.includes("const current = Math.min(safeMax")) failures.push("legacy_budget_clamp_missing");
  if (input.store.includes("fieldActionBudget: 100")) failures.push("placeholder_budget_100_remains");
  if (!input.runner.includes("store.resetChapterState(chapter.field_action_budget);")) failures.push("runner_chapter_budget_init_missing");
  if (!input.runner.includes("this.getRepeatActionsRemaining() <= 0")) failures.push("runner_repeat_exhaustion_gate_missing");
  if ((input.runner.match(/this\.settleRepeatAction\(/gu) ?? []).length !== 4) failures.push("runner_repeat_settlement_paths_incomplete");
  if (!input.runner.includes("if (!event.repeatable || !wasRepeatAttempt) return;")) failures.push("first_completion_free_contract_missing");
  if (!input.map.includes("추가 탐색: {repeatActionsRemaining}/{chapter.field_action_budget}")) failures.push("map_repeat_budget_visibility_missing");
  if (!input.packageJson.scripts["qa:part1:repeat-budget"]) failures.push("repeat_budget_qa_script_missing");
  if (!input.packageJson.scripts["qa:part1:content-guard"]?.includes("qa:part1:repeat-budget")) failures.push("content_guard_repeat_budget_missing");
  return failures;
}

if (process.argv.includes("--self-test-metadata-regression")) {
  const regressed = structuredClone(sourceChapters);
  regressed.CH02.repeatable_scavenging_events = [];
  const rejected = audit({ sourceChapters: regressed, runtimePack, store, runner, map, packageJson }).includes("CH02:source_repeat_metadata_mismatch");
  if (!rejected) throw new Error("metadata_regression_was_not_rejected");
  console.log("[P1 repeat budget] PASS negative=metadata-regression");
  process.exit(0);
}

if (process.argv.includes("--self-test-runtime-cap-regression")) {
  const regressed = runner.replaceAll("this.getRepeatActionsRemaining() <= 0", "false");
  const rejected = audit({ sourceChapters, runtimePack, store, runner: regressed, map, packageJson }).includes("runner_repeat_exhaustion_gate_missing");
  if (!rejected) throw new Error("runtime_cap_regression_was_not_rejected");
  console.log("[P1 repeat budget] PASS negative=runtime-cap-regression");
  process.exit(0);
}

if (process.argv.includes("--self-test-legacy-clamp-regression")) {
  const regressed = store.replace("const current = Math.min(safeMax", "const current = Math.max(safeMax");
  const rejected = audit({ sourceChapters, runtimePack, store: regressed, runner, map, packageJson }).includes("legacy_budget_clamp_missing");
  if (!rejected) throw new Error("legacy_clamp_regression_was_not_rejected");
  console.log("[P1 repeat budget] PASS negative=legacy-clamp-regression");
  process.exit(0);
}

const failures = audit();
console.log(JSON.stringify({ pass: failures.length === 0, failures, chapters: 5, repeat_events: 8, repeat_actions_per_chapter: 2, first_completion_free: true }, null, 2));
if (failures.length > 0) process.exitCode = 1;
