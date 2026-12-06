import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const storePath = path.join(root, "packages", "app-runtime", "src", "store", "gameStore.ts");
const urgencyPath = path.join(root, "packages", "app-runtime", "src", "narrative", "urgency.ts");
const normalize = (source) => source.replaceAll("\r\n", "\n");

function audit(rawStoreSource, rawUrgencySource) {
  const storeSource = normalize(rawStoreSource);
  const urgencySource = normalize(rawUrgencySource);
  const defeatStart = storeSource.indexOf(`} else if (turnResult.outcome === "defeat") {`);
  const defeatEnd = storeSource.indexOf("\n        set({\n          runtime: nextRuntime,", defeatStart);
  assert.ok(defeatStart >= 0 && defeatEnd > defeatStart, "defeat branch must be bounded");
  const defeatBranch = storeSource.slice(defeatStart, defeatEnd);

  assert.match(defeatBranch, /const failState: FailStateSnapshot = \{/u);
  assert.match(defeatBranch, /nextRuntime = continueFromNextTarget\(/u);
  assert.match(
    defeatBranch,
    /if \(!nextRuntime\.chapter_outcome && nextRuntime\.current_event_id\) \{\s+asExtendedRuntime\(nextRuntime\)\.fail_state = failState;/u
  );
  assert.ok(
    defeatBranch.indexOf("continueFromNextTarget(") < defeatBranch.lastIndexOf("fail_state = failState"),
    "failure must be restored after destination routing"
  );
  assert.match(storeSource, /asExtendedRuntime\(nextRuntime\)\.fail_state = null;\s+recordEventStory\(nextRuntime, event, "choice"/u);
  assert.match(storeSource, /extendedRuntime\.chapter_result_payload = chapterResultPayload;\s+extendedRuntime\.fail_state = null;/u);

  assert.match(urgencySource, /input\.partId === "P3" && input\.screen !== "chapter_briefing"/u);
  assert.match(urgencySource, /id: failReason/u);
  assert.match(urgencySource, /lead\?\.id === "setback"/u);
  return true;
}

const storeSource = fs.readFileSync(storePath, "utf8");
const urgencySource = fs.readFileSync(urgencyPath, "utf8");
audit(storeSource, urgencySource);

const negativeMutations = [
  {
    name: "capture_removed",
    store: storeSource.replace("const failState: FailStateSnapshot = {", "const ignoredFailState: FailStateSnapshot = {"),
    urgency: urgencySource
  },
  {
    name: "restore_removed",
    store: storeSource.replace("asExtendedRuntime(nextRuntime).fail_state = failState;", "asExtendedRuntime(nextRuntime).fail_state = null;"),
    urgency: urgencySource
  },
  {
    name: "chapter_guard_removed",
    store: storeSource.replace("!nextRuntime.chapter_outcome && nextRuntime.current_event_id", "nextRuntime.current_event_id"),
    urgency: urgencySource
  },
  {
    name: "p3_briefing_guard_removed",
    store: storeSource,
    urgency: urgencySource.replace(` && input.screen !== "chapter_briefing"`, "")
  },
  {
    name: "setback_identity_removed",
    store: storeSource,
    urgency: urgencySource.replace("id: failReason", `id: "fail"`)
  }
];

let detected = 0;
for (const mutation of negativeMutations) {
  try {
    audit(mutation.store, mutation.urgency);
  } catch {
    detected += 1;
  }
}
assert.equal(detected, negativeMutations.length, "every negative mutation must be detected");

console.log(`[apr029-defeat-urgency-lifetime] PASS positive=1 negative=${detected}/${negativeMutations.length}`);
