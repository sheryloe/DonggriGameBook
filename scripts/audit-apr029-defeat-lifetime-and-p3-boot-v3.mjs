import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const normalize = (source) => source.replaceAll("\r\n", "\n");
const storePath = path.join(root, "packages", "app-runtime", "src", "store", "gameStore.ts");
const appPath = path.join(root, "packages", "app-runtime", "src", "App.tsx");
const urgencyPath = path.join(root, "packages", "app-runtime", "src", "narrative", "urgency.ts");

function audit(rawStore, rawApp, rawUrgency) {
  const store = normalize(rawStore);
  const app = normalize(rawApp);
  const urgency = normalize(rawUrgency);
  const start = store.indexOf(`} else if (turnResult.outcome === "defeat") {`);
  const end = store.indexOf("\n        set({\n          runtime: nextRuntime,", start);
  assert.ok(start >= 0 && end > start);
  const branch = store.slice(start, end);
  const routeIndex = branch.indexOf("nextRuntime = continueFromNextTarget(");
  const preAssignIndex = branch.indexOf("asExtendedRuntime(nextRuntime).fail_state = failState;");
  const postAssignIndex = branch.lastIndexOf("asExtendedRuntime(nextRuntime).fail_state = failState;");
  assert.ok(preAssignIndex >= 0 && preAssignIndex < routeIndex, "fail state must enter runtime before any routing");
  assert.ok(postAssignIndex > routeIndex, "event target must restore fail state after openEvent");
  assert.match(branch, /if \(!nextRuntime\.chapter_outcome && nextRuntime\.current_event_id\)/u);
  const noTargetStart = store.indexOf("  if (!targetEventId) {");
  const noTargetEnd = store.indexOf("\n  }", noTargetStart);
  const noTarget = store.slice(noTargetStart, noTargetEnd);
  assert.match(noTarget, /const nextRuntime = structuredClone\(runtime\);/u);
  assert.doesNotMatch(noTarget, /fail_state\s*=\s*null/u);
  assert.match(store, /asExtendedRuntime\(nextRuntime\)\.fail_state = null;\s+recordEventStory\(nextRuntime, event, "choice"/u);
  assert.match(store, /extendedRuntime\.chapter_result_payload = chapterResultPayload;\s+extendedRuntime\.fail_state = null;/u);
  assert.match(app, /CURRENT_PART_ID !== "P3" \|\| runtime\.ui_screen === "chapter_briefing"/u);
  assert.match(urgency, /input\.partId === "P3" && input\.screen !== "chapter_briefing"/u);
}

const store = fs.readFileSync(storePath, "utf8");
const app = fs.readFileSync(appPath, "utf8");
const urgency = fs.readFileSync(urgencyPath, "utf8");
audit(store, app, urgency);
const negatives = [
  () => audit(store.replace("          asExtendedRuntime(nextRuntime).fail_state = failState;", "          void failState;"), app, urgency),
  () => audit(store.replace("const nextRuntime = structuredClone(runtime);\r\n    nextRuntime.current_event_id", "const nextRuntime = structuredClone(runtime);\r\n    asExtendedRuntime(nextRuntime).fail_state = null;\r\n    nextRuntime.current_event_id"), app, urgency),
  () => audit(store.replace("            asExtendedRuntime(nextRuntime).fail_state = failState;", "            void failState;"), app, urgency),
  () => audit(store, app.replace(` || runtime.ui_screen === "chapter_briefing"`, ""), urgency),
  () => audit(store, app, urgency.replace(` && input.screen !== "chapter_briefing"`, ""))
];
let detected=0;for(const negative of negatives){try{negative();}catch{detected+=1;}}
assert.equal(detected, negatives.length);
console.log(`[apr029-defeat-lifetime-p3-boot] PASS pre-route=1 post-route=1 no-target-preserve=1 p3-visual-boot-gate=1 negative=${detected}/${negatives.length}`);
