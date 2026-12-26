import assert from "node:assert/strict";
import fs from "node:fs";

const fixture = process.argv.find((arg) => arg.startsWith("--self-test="))?.split("=")[1] ?? null;
// r301: --only=<prefix> runs the checks whose name starts with the prefix (the default run is every check, as before).
const only = process.argv.find((arg) => arg.startsWith("--only="))?.split("=")[1] ?? "";
const read = (file) => fs.readFileSync(file, "utf8");
const sources = {
  event: read("apps/part1/src/screens/EventScreen.tsx"),
  outcome: read("apps/part1/src/components/OutcomePresentationControls.tsx"),
  map: read("apps/part1/src/screens/ChapterMapScreen.tsx"),
  runner: read("apps/part1/src/engine/eventRunner.ts"),
};

if (fixture === "single-path") sources.event = sources.event.replace("data-single-path-auto", "data-single-path-disabled");
// r301 fixtures: each one breaks one part of the silent-reading wait and must turn its own check false (see fixtureTargets).
const swap = (from, to) => { assert.ok(sources.event.includes(from), `fixture text not in the source: ${from}`); sources.event = sources.event.replace(from, to); };
if (fixture === "silent-read-from-hold") swap("const voiceSilentNow = Boolean(singlePathChoice) && voiceSilencedBySetting(shownVoiceCues, { voiceOff: voiceOffSetting, narrationVoice });", "const voiceSilentNow = Boolean(singlePathChoice) && voiceHold === \"skipped\";");
if (fixture === "silent-read-shorter") swap("return Math.max(fallbackMs, outcomeReadingDelayMs(visibleText, multiplier)", "return Math.min(fallbackMs, outcomeReadingDelayMs(visibleText, multiplier)");
if (fixture === "silent-read-no-recording") swap("if (cues.length === 0) return false;", "if (cues.length === 0) return sound.voiceOff;");
if (fixture === "silent-read-tap-typing") swap("setTypedMs(revealDone && !revealSkipped ? ", "setTypedMs(revealDone ? ");
if (fixture === "heard-tail") swap("const VOICE_TAIL_ADVANCE_MS = 1600;", "const VOICE_TAIL_ADVANCE_MS = 2600;");
if (fixture === "heard-fallback") swap("const SINGLE_PATH_FALLBACK_MAX_MS = 5000;", "const SINGLE_PATH_FALLBACK_MAX_MS = 9000;");
if (fixture === "wait-note") swap("`${Math.ceil(singlePathAdvanceDelay / 1000)}초 뒤 이어집니다`", "`${Math.ceil(singlePathHeardDelay / 1000)}초 뒤 이어집니다`");
if (fixture === "wait-bar") swap("-${singlePathAdvanceDelay}`} className=\"single-path-timer\"", "`} className=\"single-path-timer\"");
const fixtureTargets = {
  "silent-read-from-hold": "single_path_silent_read", "silent-read-shorter": "single_path_silent_read", "silent-read-no-recording": "single_path_silent_read", "silent-read-tap-typing": "single_path_silent_read",
  "heard-tail": "single_path_heard_waits", "heard-fallback": "single_path_heard_waits", "wait-note": "single_path_wait_shown", "wait-bar": "single_path_wait_shown",
};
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
  // r301 (user decision 2026-12-26): a player who hears the voice keeps every wait: 3-5 s after the text (decision 2026-10-28), 1.6 s after the last line, the 3-5 s again when a press showed the text.
  single_path_heard_waits: /const SINGLE_PATH_FALLBACK_MIN_MS = 3000;/u.test(sources.event)
    && /const SINGLE_PATH_FALLBACK_MAX_MS = 5000;/u.test(sources.event)
    && /const VOICE_TAIL_ADVANCE_MS = 1600;/u.test(sources.event)
    && /SINGLE_PATH_FALLBACK_MIN_MS \+ Math\.ceil\(narrationText\.length \/ 120\) \* 420,/u.test(sources.event)
    && /const singlePathVoiceTailDelay = singlePathHasVoice && voiceHold === "played" && \(foldBlocks\.length === 0 \|\| foldOpen\) \? VOICE_TAIL_ADVANCE_MS : singlePathFallbackDelay;/u.test(sources.event)
    && /const singlePathHeardDelay = revealSkipped \? Math\.max\(singlePathVoiceTailDelay, singlePathFallbackDelay\) : singlePathVoiceTailDelay;/u.test(sources.event),
  // r301: the reading wait is for a scene whose recordings the sound settings silence. It is read from the settings (not from how a line ended), is never under the old wait,
  // takes the typing time off except when a press showed the text, keeps the 30 s ceiling of the reading time, and a scene without recordings is left out.
  single_path_silent_read: /return Math\.max\(fallbackMs, outcomeReadingDelayMs\(visibleText, multiplier\) - Math\.max\(0, Math\.round\(typedMs\)\)\);/u.test(sources.event)
    && /const ROUTINE_OUTCOME_MAX_ADVANCE_MS = 30000;/u.test(sources.event)
    && /const voiceOffBySetting = \(\): boolean => getAudioMix\(\)\.voice <= 0 \|\| isPlayerSilent\(\);/u.test(sources.event)
    && /if \(cues\.length === 0\) return false;\s+return sound\.voiceOff \|\| \(!sound\.narrationVoice && cues\.every\(\(cue\) => isNarrationVoiceCue\(cue\)\)\);/u.test(sources.event)
    && /const voiceSilentNow = Boolean\(singlePathChoice\) && voiceSilencedBySetting\(shownVoiceCues, \{ voiceOff: voiceOffSetting, narrationVoice \}\);/u.test(sources.event)
    && /setTypedMs\(revealDone && !revealSkipped \? Math\.min\(typingPlan\.totalMs, /u.test(sources.event)
    && /const singlePathAdvanceDelay = singlePathSilentScene\s+\? singlePathSilentReadDelayMs\(singlePathVisible, textSpeedMultiplier\(\), typedMs, singlePathFallbackDelay\)\s+: singlePathHeardDelay;/u.test(sources.event),
  // r301: the card says the wait the timer uses, and its bar starts again with the timer when that wait changes.
  single_path_wait_shown: /`\$\{Math\.ceil\(singlePathAdvanceDelay \/ 1000\)\}초 뒤 이어집니다`/u.test(sources.event)
    && /key=\{`armed-\$\{event\.event_id\}-\$\{pageVisible \? "on" : "off"\}-\$\{singlePathAdvanceDelay\}`\} className="single-path-timer" aria-hidden="true" style=\{\{ animationDuration: `\$\{singlePathAdvanceDelay\}ms` \}\}/u.test(sources.event),
  optional_travel_explicit_defer: /data-testid="defer-optional-travel"/u.test(sources.map)
    && /if \(canDeferTravel && !isTravelTarget\)/u.test(sources.map),
  stranded_travel_deferrable: /travelTarget\.node_id !== currentNodeId\s+&& reachableIds\.size === 0/u.test(sources.map)
    && /Number\(travelEvent\.priority \?\? 0\) < 70 \|\| travelTargetIsStranded/u.test(sources.map),
  completed_lock_before_travel: /const resolvedEventId = this\.resolveNextUncompletedEventId\(nextEventId\);[\s\S]*?const nextEvent =/u.test(sources.runner),
  same_node_mandatory_chain: /Number\(event\.priority \?\? 0\) >= 70 && this\.canTriggerEvent\(event\)/u.test(sources.runner),
  exit_auto_complete: /chapter\?\.exit_node_ids\?\.includes\(store\.currentNodeId \?\? ""\)\) \{\s+this\.completeChapter\(\);/u.test(sources.runner),
};
const names = Object.keys(checks).filter((name) => name.startsWith(only));
assert.ok(names.length > 0, `no check starts with: ${only}`);
const pass = names.every((name) => checks[name]);
if (fixture) {
  assert.equal(pass, false, `negative fixture was not rejected: ${fixture}`);
  // An r301 fixture must be caught by its own check, not by one that was already failing.
  if (fixtureTargets[fixture]) assert.equal(checks[fixtureTargets[fixture]], false, `fixture ${fixture} did not turn ${fixtureTargets[fixture]} false`);
  console.log(`[part1-step14-pacing-contract] NEGATIVE PASS fixture=${fixture}`);
} else {
  assert.equal(pass, true, JSON.stringify(Object.fromEntries(names.map((name) => [name, checks[name]]))));
  console.log(`[part1-step14-pacing-contract] PASS ${names.length}/${names.length}${only ? ` (only=${only})` : ""}`);
}
