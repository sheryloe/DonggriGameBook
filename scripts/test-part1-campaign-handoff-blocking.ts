import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolvePart1CampaignHandoffAdvance } from "../apps/part1/src/utils/campaignHandoffAdvance";

assert.equal(resolvePart1CampaignHandoffAdvance(false, false), "advance");
assert.equal(resolvePart1CampaignHandoffAdvance(true, true), "advance");
assert.equal(resolvePart1CampaignHandoffAdvance(true, false), "blocked");

const source = readFileSync("apps/part1/src/screens/ResultScreen.tsx", "utf8");
assert.match(source, /const persisted = !requiresHandoff \|\| persistPart1CampaignHandoff/u);
assert.match(source, /resolvePart1CampaignHandoffAdvance\(requiresHandoff, persisted\) === "blocked"/u);
assert.match(source, /data-part1-handoff-recovery="true"/u);
for (const label of ["저장 다시 시도", "현재 기록 유지", "저장 없이 종료"]) assert.match(source, new RegExp(label, "u"));
const blockedBranch = source.slice(source.indexOf('=== "blocked"'), source.indexOf("setHandoffStatus(\"idle\")"));
assert.doesNotMatch(blockedBranch, /nextChapter/u);

console.log(JSON.stringify({ pass: true, saved: "advance", failed: "blocked", recovery_paths: ["retry", "retain-local-state", "warned-exit"], false_completion_claims: 0 }, null, 2));
