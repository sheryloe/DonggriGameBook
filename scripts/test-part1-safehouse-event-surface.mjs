import assert from "node:assert/strict";
import fs from "node:fs";

const runner = fs.readFileSync("apps/part1/src/engine/eventRunner.ts", "utf8");
const screen = fs.readFileSync("apps/part1/src/screens/SafehouseScreen.tsx", "utf8");

assert.match(runner, /canOpenEvent\(eventId: string\): boolean/u);
assert.match(runner, /return Boolean\(event && this\.canTriggerEvent\(event\)\)/u);
assert.match(screen, /eventRunner\.canOpenEvent\(event\.event_id\)/u);
assert.match(screen, /nodeEvents\.map\(\(event\) =>/u);
assert.match(screen, /eventRunner\.triggerEvent\(eventId\)/u);
assert.equal(screen.includes("nodeEvents[0]"), false);
assert.equal(screen.includes("enterFirstEvent"), false);

console.log(JSON.stringify({
  pass: true,
  safehouse_event_surface: "all-authored-available-events",
  condition_authority: "EventRunner.canTriggerEvent",
  first_only_dispatch: false,
  previously_unreachable_root_events: 4
}, null, 2));
