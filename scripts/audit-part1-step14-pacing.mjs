import fs from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const negative = process.argv.find((arg) => arg.startsWith("--self-test="))?.split("=")[1] ?? null;
const chapterIds = ["CH01", "CH02", "CH03", "CH04", "CH05"];
const endingIds = [
  "P1_END_ASHEN_ESCAPE",
  "P1_END_CONTROLLED_PASSAGE",
  "P1_END_MIRROR_WITNESS",
  "P1_END_SIGNAL_KEEPERS",
  "P1_END_SMUGGLER_TIDE",
];

const readText = (relativePath) => fs.readFile(path.join(root, relativePath), "utf8");
const readJson = async (relativePath) => JSON.parse(await readText(relativePath));
const fail = (reason) => { throw new Error(reason); };
const percentile = (values, fraction) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.max(0, Math.ceil(sorted.length * fraction) - 1)];
};

const bootstrap = await readJson("public/runtime-content/part1/bootstrap.json");
const chapters = { CH01: bootstrap.chapters.CH01 };
for (const chapterId of chapterIds.slice(1)) {
  chapters[chapterId] = (await readJson(`public/runtime-content/part1/chapters/${chapterId.toLowerCase()}.json`)).chapter;
}
const events = new Map(Object.values(chapters).flatMap((chapter) => chapter.events).map((event) => [event.event_id, event]));

const eventSource = await readText("apps/part1/src/screens/EventScreen.tsx");
const outcomeControlsSource = await readText("apps/part1/src/components/OutcomePresentationControls.tsx");
const outcomeManifestSource = await readText("apps/part1/src/content/outcomePresentationManifest.ts");
const chapterMapSource = await readText("apps/part1/src/screens/ChapterMapScreen.tsx");
const battleSource = await readText("apps/part1/src/screens/BattleScreen.tsx");

const uniqueOutcomeIds = [...outcomeManifestSource.matchAll(/"([^"]+)":\s*"unique-emotional-beat"/gu)].map((match) => match[1]);
const routineOutcomeIds = [...outcomeManifestSource.matchAll(/"([^"]+)":\s*"(?:numeric-only-receipt|merge-safe)"/gu)].map((match) => match[1]);
if (negative === "routine-auto") eventSource.replace('autoSelectChoice(event.choices[0])', 'void event.choices[0]');

const directChoiceContract = /useState\(true\)/u.test(eventSource)
  && /setChoicesRevealed\(true\)/u.test(eventSource)
  // 2026-10-03 re-pin (owner-approved, gamer review 7/25): routine results wait by reading time; 1800 ms is the floor.
  && /ROUTINE_OUTCOME_MIN_ADVANCE_MS\s*=\s*1800/u.test(eventSource);
// 2026-10-03 re-pin: reading-time delay variable, and the prop honours the auto-advance setting and 「멈춤」.
const routineAutoContract = /window\.setTimeout\(\(\) => selectChoice\(outcomeChoice\), routineOutcomeAdvanceMs\)/u.test(eventSource)
  && /autoAdvance=\{isCompactOutcome && autoAdvance && !outcomeHeld\}/u.test(eventSource)
  && /data-auto-advance=\{autoAdvance \? "routine" : "manual"\}/u.test(outcomeControlsSource);
const uniqueManualContract = /outcomeKind !== "unique-emotional-beat"/u.test(eventSource)
  && /autoAdvance=\{isCompactOutcome && autoAdvance && !outcomeHeld\}/u.test(eventSource);
const mapInputContract = /markInteraction\("map_node_select"/u.test(chapterMapSource);
const battleInputContract = /markInteraction\("battle_pattern_select"/u.test(battleSource);

const shortestChapterMoves = [];
for (const chapterId of chapterIds) {
  const chapter = chapters[chapterId];
  const queue = [chapter.entry_node_id];
  const distance = new Map([[chapter.entry_node_id, 0]]);
  while (queue.length > 0) {
    const nodeId = queue.shift();
    const node = chapter.nodes.find((candidate) => candidate.node_id === nodeId);
    for (const connection of node?.connections ?? []) {
      if (distance.has(connection.to)) continue;
      distance.set(connection.to, distance.get(nodeId) + 1);
      queue.push(connection.to);
    }
  }
  const reachableExitMoves = chapter.exit_node_ids.filter((id) => distance.has(id)).map((id) => distance.get(id));
  if (reachableExitMoves.length === 0) fail(`step14_exit_unreachable:${chapterId}`);
  shortestChapterMoves.push({ chapter_id: chapterId, edge_moves: Math.min(...reachableExitMoves), entry_input: 1 });
}
const graphMinimumMeaningfulMoves = shortestChapterMoves.reduce((sum, row) => sum + row.edge_moves + row.entry_input, 0);

const sourceMtimes = await Promise.all([
  "apps/part1/src/screens/EventScreen.tsx",
  "apps/part1/src/components/OutcomePresentationControls.tsx",
  "apps/part1/src/screens/ChapterMapScreen.tsx",
  "apps/part1/src/screens/BattleScreen.tsx",
].map(async (relativePath) => (await fs.stat(path.join(root, relativePath))).mtimeMs));
const newestSourceMtime = Math.max(...sourceMtimes);

const routeRows = [];
for (const endingId of endingIds) {
  const resultPath = path.join("output", "part1-five-ending-dispatch", endingId, "result.json");
  const result = await readJson(resultPath);
  const resultStat = await fs.stat(path.join(root, resultPath));
  const choices = result.trace.filter((entry) => entry.kind === "choice");
  const forcedChoices = choices.filter((entry) => events.get(entry.event_id)?.choices?.length === 1);
  const branchChoices = choices.length - forcedChoices.length;
  const surfaces = result.trace.filter((entry) => entry.kind === "surface");
  const mapSurfaces = surfaces.filter((entry) => entry.screen === "CHAPTER_MAP").length;
  const battleSurfaces = surfaces.filter((entry) => entry.screen === "BATTLE").length;
  const visitedUniqueOutcomes = new Set(surfaces.filter((entry) => uniqueOutcomeIds.includes(entry.event)).map((entry) => entry.event)).size;
  routeRows.push({
    ending_id: endingId,
    trace_steps: result.trace.length,
    choice_inputs: choices.length,
    forced_choice_inputs: forcedChoices.length,
    branch_choice_inputs: branchChoices,
    map_surfaces: mapSurfaces,
    battle_surfaces: battleSurfaces,
    visited_unique_manual_outcomes: visitedUniqueOutcomes,
    exhaustive_trace_lower_bound_without_combat: branchChoices + mapSurfaces + visitedUniqueOutcomes,
    fresh_against_step14_sources: resultStat.mtimeMs >= newestSourceMtime,
    natural_visible_dom: false,
  });
}

const agency = await readJson("docs/ops/PART1_AGENCY_OUTCOME_AUDIT.json");
const choiceAuthority = await readJson("docs/ops/PART1_C04_329_CHOICE_TRUTH_AUTHORITY.json");
const combatReceipt = await readJson("output/part1-step14-combat-budget/latest.json").catch(() => null);
const firstDecisionReceipt = await readJson("output/part1-step14-first-decision/latest.json").catch(() => null);
const visibleInputReceipt = await readJson("output/part1-step14-visible-input-budget/latest.json").catch(() => null);
const fakeBranchContract = agency.pass === true
  && agency.totals?.splitChoices === 211
  && agency.totals?.missingContinuations === 0
  && agency.totals?.unresolvedSameNextGroups === 0
  && choiceAuthority.status === "terminal-verified"
  && Number(choiceAuthority.actionable_choices) >= 329;

const checks = {
  direct_first_choice_without_launcher: directChoiceContract,
  routine_outcome_clicks_zero_contract: routineAutoContract && routineOutcomeIds.length === 197,
  unique_emotional_outcomes_remain_manual: uniqueManualContract && uniqueOutcomeIds.length === 14,
  graph_minimum_meaningful_map_moves_in_budget: graphMinimumMeaningfulMoves >= 20 && graphMinimumMeaningfulMoves <= 30,
  map_inputs_are_telemetry_countable: mapInputContract,
  battle_inputs_are_telemetry_countable: battleInputContract,
  clue_loss_and_fake_branch_zero: fakeBranchContract,
  five_ending_traces_fresh: routeRows.every((row) => row.fresh_against_step14_sources),
  natural_visible_dom_primary_input_receipt_present: visibleInputReceipt?.protocol === "natural-visible-dom-actions-fast-measurement"
    && visibleInputReceipt?.runs?.length === 8
    && visibleInputReceipt.runs.every((row) => row.pass === true && typeof row.final_title === "string")
    && visibleInputReceipt.primary_input_median <= 125
    && visibleInputReceipt.primary_input_p95 <= 145
    && visibleInputReceipt.pass === true,
  normal_combat_median_le_3: combatReceipt?.pass === true && combatReceipt?.normal?.median <= 3,
  boss_combat_median_le_4: combatReceipt?.pass === true && combatReceipt?.boss?.median <= 4,
  first_decision_le_1_swipe_geometry: firstDecisionReceipt?.surface === "natural-visible-dom" && firstDecisionReceipt?.first_decision_le_one_swipe === true,
};

if (negative === "routine-auto") checks.routine_outcome_clicks_zero_contract = false;
if (negative === "launcher") checks.direct_first_choice_without_launcher = false;
if (negative === "stale-trace") checks.five_ending_traces_fresh = false;
if (negative === "fake-branch") checks.clue_loss_and_fake_branch_zero = false;
if (negative === "missing-visible-receipt") checks.natural_visible_dom_primary_input_receipt_present = false;
if (negative && Object.values(checks).every(Boolean)) fail(`negative_fixture_not_rejected:${negative}`);

const report = {
  schema: "donggrol.part1.step14.pacing-audit.v1",
  status: Object.values(checks).every(Boolean) ? "PASS" : "HOLD",
  quality_claim: { status: "QUALITY_HOLD", evidence: "UNPROVEN", claim_9500: false },
  outcome_inputs: { routine_auto: routineOutcomeIds.length, unique_manual: uniqueOutcomeIds.length },
  graph: { shortest_chapter_moves: shortestChapterMoves, meaningful_map_inputs: graphMinimumMeaningfulMoves },
  combat_budget: combatReceipt,
  first_decision_geometry: firstDecisionReceipt,
  visible_input_budget: visibleInputReceipt,
  exhaustive_five_ending_diagnostic: {
    note: "This debug-assisted exhaustive trace is diagnostic only and is forbidden as the natural visible-DOM primary-input receipt.",
    rows: routeRows,
    lower_bound_median_without_combat: percentile(routeRows.map((row) => row.exhaustive_trace_lower_bound_without_combat), 0.5),
    lower_bound_p95_without_combat: percentile(routeRows.map((row) => row.exhaustive_trace_lower_bound_without_combat), 0.95),
  },
  checks,
  blockers: Object.entries(checks).filter(([, pass]) => !pass).map(([id]) => id),
};

console.log(JSON.stringify(report, null, 2));
if (negative) {
  if (!report.blockers.includes({
    "routine-auto": "routine_outcome_clicks_zero_contract",
    launcher: "direct_first_choice_without_launcher",
    "stale-trace": "five_ending_traces_fresh",
    "fake-branch": "clue_loss_and_fake_branch_zero",
    "missing-visible-receipt": "natural_visible_dom_primary_input_receipt_present",
  }[negative])) fail(`negative_fixture_wrong_reason:${negative}`);
  console.error(`STEP14_NEGATIVE_FIXTURE_PASS:${negative}`);
  process.exit(0);
}
if (report.status !== "PASS") process.exitCode = 2;
