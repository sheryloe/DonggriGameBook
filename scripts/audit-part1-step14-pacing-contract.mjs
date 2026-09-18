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
  routine_outcome_auto: /setTimeout\(\(\) => selectChoice\(outcomeChoice\), ROUTINE_OUTCOME_ADVANCE_MS\)/u.test(sources.event)
    && /data-auto-advance=\{autoAdvance \? "routine" : "manual"\}/u.test(sources.outcome),
  unique_outcome_manual: /autoAdvance=\{isCompactOutcome\}/u.test(sources.event),
  single_path_auto: /data-single-path-auto/u.test(sources.event)
    && /setTimeout\(\(\) => selectChoice\(singlePathChoice\), ROUTINE_OUTCOME_ADVANCE_MS\)/u.test(sources.event),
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
