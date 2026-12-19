import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), "utf8");
const parse = (relativePath) => JSON.parse(read(relativePath));
const chapterIds = ["CH01", "CH02", "CH03", "CH04", "CH05"];
const sourceChapters = Object.fromEntries(chapterIds.map((id, index) => [id, parse(`private/content/data/chapters/ch${String(index + 1).padStart(2, "0")}.json`)]));
const runtimePack = parse("public/runtime-content/game-content-pack.json");
const utility = read("apps/part1/src/utils/questState.ts");
const journal = read("apps/part1/src/components/QuestJournal.tsx");
const stats = read("apps/part1/src/components/StatsModal.tsx");
const result = read("apps/part1/src/screens/ResultScreen.tsx");
const packageJson = parse("package.json");

function audit(input = { sourceChapters, runtimePack, utility, journal, stats, result, packageJson }) {
  const failures = [];
  let total = 0;
  let main = 0;
  let side = 0;
  let objectiveDerived = 0;
  for (const chapterId of chapterIds) {
    const source = input.sourceChapters[chapterId];
    const runtime = input.runtimePack.chapters[chapterId];
    const sourceIds = (source.quest_tracks ?? []).map((quest) => quest.quest_track_id);
    const runtimeIds = (runtime.quest_tracks ?? []).map((quest) => quest.quest_track_id);
    if (JSON.stringify(sourceIds) !== JSON.stringify(runtimeIds)) failures.push(`${chapterId}:source_runtime_quest_order_mismatch`);
    const events = new Set((source.events ?? []).map((event) => event.event_id));
    const objectives = new Map((source.objectives ?? []).map((objective) => [objective.objective_id, objective]));
    for (const quest of source.quest_tracks ?? []) {
      total += 1;
      if (quest.kind === "main") main += 1; else side += 1;
      if (!quest.completion_event_id) objectiveDerived += 1;
      if (quest.entry_event_id && !events.has(quest.entry_event_id)) failures.push(`${chapterId}:${quest.quest_track_id}:entry_event_missing`);
      if (quest.completion_event_id && !events.has(quest.completion_event_id)) failures.push(`${chapterId}:${quest.quest_track_id}:completion_event_missing`);
      if (!quest.completion_event_id && (quest.objective_ids?.length ?? 0) === 0) failures.push(`${chapterId}:${quest.quest_track_id}:no_completion_authority`);
      for (const objectiveId of quest.objective_ids ?? []) {
        const objective = objectives.get(objectiveId);
        if (!objective) failures.push(`${chapterId}:${quest.quest_track_id}:objective_missing:${objectiveId}`);
        else if ((objective.complete_when?.length ?? 0) === 0) failures.push(`${chapterId}:${quest.quest_track_id}:objective_condition_missing:${objectiveId}`);
      }
    }
  }
  if (total !== 27 || main !== 5 || side !== 22 || objectiveDerived !== 10) failures.push(`quest_inventory_drift:${total}:${main}:${side}:${objectiveDerived}`);
  for (const marker of ["locked", "active", "completed", "declined", "failed", "completedByObjectives", "questResolutionReceipts", "receipt?.outcome", "failedQuestIds.includes"]) if (!input.utility.includes(marker)) failures.push(`quest_state_marker_missing:${marker}`);
  if (input.utility.includes("completedByEvent")) failures.push("completion_event_success_fallback_reintroduced");
  if (!input.utility.includes('quest.kind === "main"')) failures.push("main_quest_default_active_missing");
  if (!input.utility.includes("checkConditions(quest.unlock_when, state)")) failures.push("quest_unlock_condition_missing");
  if (!input.journal.includes('data-testid="part1-quest-journal"')) failures.push("quest_journal_test_surface_missing");
  if (!input.journal.includes('locked ? "미확인 의뢰"')) failures.push("locked_quest_spoiler_guard_missing");
  if (!input.stats.includes("<QuestJournal />")) failures.push("stats_quest_journal_missing");
  if (!input.result.includes('<QuestJournal variant="result" />')) failures.push("result_quest_journal_missing");
  if (!input.packageJson.scripts["qa:part1:quest-state"]) failures.push("quest_state_qa_script_missing");
  if (!input.packageJson.scripts["qa:part1:content-guard"]?.includes("qa:part1:quest-state")) failures.push("content_guard_quest_state_missing");
  return { failures, total, main, side, objectiveDerived };
}

if (process.argv.includes("--self-test-missing-objective")) {
  const regressed = structuredClone(sourceChapters);
  regressed.CH01.quest_tracks.find((quest) => quest.quest_track_id === "qt_ch01_side_access").objective_ids.push("obj_missing");
  const report = audit({ sourceChapters: regressed, runtimePack, utility, journal, stats, result, packageJson });
  if (!report.failures.some((failure) => failure.includes("objective_missing:obj_missing"))) throw new Error("missing_objective_was_not_rejected");
  console.log("[P1 quest state] PASS negative=missing-objective");
  process.exit(0);
}

if (process.argv.includes("--self-test-missing-ui")) {
  const regressed = journal.replace('data-testid="part1-quest-journal"', "");
  const report = audit({ sourceChapters, runtimePack, utility, journal: regressed, stats, result, packageJson });
  if (!report.failures.includes("quest_journal_test_surface_missing")) throw new Error("missing_ui_was_not_rejected");
  console.log("[P1 quest state] PASS negative=missing-ui");
  process.exit(0);
}

const report = audit();
console.log(JSON.stringify({ pass: report.failures.length === 0, failures: report.failures, quests: report.total, main: report.main, side: report.side, objective_derived: report.objectiveDerived }, null, 2));
if (report.failures.length > 0) process.exitCode = 1;
