import assert from "node:assert/strict";
import fs from "node:fs";

const fixture = process.argv.find((arg) => arg.startsWith("--self-test="))?.split("=")[1] ?? null;
const read = (file) => fs.readFileSync(file, "utf8");
const sources = {
  event: read("apps/part1/src/screens/EventScreen.tsx"),
  outcome: read("apps/part1/src/components/OutcomePresentationControls.tsx"),
  map: read("apps/part1/src/screens/ChapterMapScreen.tsx"),
  runner: read("apps/part1/src/engine/eventRunner.ts"),
};

if (fixture === "single-path") sources.event = sources.event.replace("data-single-path-auto", "data-single-path-disabled");
if (fixture === "optional-defer") sources.map = sources.map.replace("if (canDeferTravel && !isTravelTarget)", "if (false)");
if (fixture === "completed-before-travel") sources.runner = sources.runner.replace("const resolvedEventId = this.resolveNextUncompletedEventId(nextEventId);", "const resolvedEventId = nextEventId;");
if (fixture === "exit-complete") sources.runner = sources.runner.replace(
  /(if \(chapter\?\.exit_node_ids\?\.includes\(store\.currentNodeId \?\? ""\)\) \{\s+)this\.completeChapter\(\);/u,
  "$1store.setScreen(\"CHAPTER_MAP\");",
);

const checks = {
  // 2026-10-03 re-pin (owner-approved, gamer review 7/25): the flat 1.8 s routine-result wait became a reading-time wait
  // (1 s + 55 ms a letter, 1.8-9 s, ×1.6 on 「느리게」); the floor stays 1800.
  routine_outcome_auto: /setTimeout\(\(\) => selectChoice\(outcomeChoice\), routineOutcomeAdvanceMs\)/u.test(sources.event)
    && /const routineOutcomeAdvanceMs = outcomeReadingDelayMs\(/u.test(sources.event)
    && /ROUTINE_OUTCOME_MIN_ADVANCE_MS = 1800;/u.test(sources.event)
    && /data-auto-advance=\{autoAdvance \? "routine" : "manual"\}/u.test(sources.outcome),
  // 2026-10-03 re-pin: the prop also honours the player's auto-advance setting and the per-result 「멈춤」; unique beats
  // still never auto-advance (isCompactOutcome is false for them).
  unique_outcome_manual: /autoAdvance=\{isCompactOutcome && autoAdvance && !outcomeHeld\}/u.test(sources.event),
  single_path_auto: /data-single-path-auto/u.test(sources.event)
    // 2026-10-03 re-pin: this pin was already stale — single-path scenes have used their own reading/voice delay
    // (singlePathAdvanceDelay, 4.2-7 s) since gamer review 73/80, not the routine-result constant.
    && /setTimeout\(\(\) => selectChoice\(singlePathChoice\), singlePathAdvanceDelay\)/u.test(sources.event),
  optional_travel_explicit_defer: /data-testid="defer-optional-travel"/u.test(sources.map)
    && /if \(canDeferTravel && !isTravelTarget\)/u.test(sources.map),
  stranded_travel_deferrable: /travelTarget\.node_id !== currentNodeId\s+&& reachableIds\.size === 0/u.test(sources.map)
    && /Number\(travelEvent\.priority \?\? 0\) < 70 \|\| travelTargetIsStranded/u.test(sources.map),
  completed_lock_before_travel: /const resolvedEventId = this\.resolveNextUncompletedEventId\(nextEventId\);[\s\S]*?const nextEvent =/u.test(sources.runner),
  same_node_mandatory_chain: /Number\(event\.priority \?\? 0\) >= 70 && this\.canTriggerEvent\(event\)/u.test(sources.runner),
  exit_auto_complete: /chapter\?\.exit_node_ids\?\.includes\(store\.currentNodeId \?\? ""\)\) \{\s+this\.completeChapter\(\);/u.test(sources.runner),
};
const pass = Object.values(checks).every(Boolean);
if (fixture) {
  assert.equal(pass, false, `negative fixture was not rejected: ${fixture}`);
  console.log(`[part1-step14-pacing-contract] NEGATIVE PASS fixture=${fixture}`);
} else {
  assert.equal(pass, true, JSON.stringify(checks));
  console.log(`[part1-step14-pacing-contract] PASS ${Object.keys(checks).length}/${Object.keys(checks).length}`);
}
