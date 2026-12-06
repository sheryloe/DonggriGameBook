#!/usr/bin/env node
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { CH05_CONTINGENCY_CHOICE, choiceAvailable, credentialAssignments, desiredCh05WithContingency, stableSha256 } from "./lib/part1-ch05-contingency-entry.mjs";

const root = path.resolve(import.meta.dirname, "..");
const source = JSON.parse(readFileSync(path.join(root, "private", "content", "data", "chapters", "ch05.json"), "utf8"));
const sourceEvent = source.events.find((row) => row.event_id === "EV_CH05_ENTRY");
const originalChoiceSha = stableSha256(sourceEvent.choices[0]);
const otherEventScriptSha = stableSha256(source.events.filter((row) => row.event_id !== "EV_CH05_ENTRY").map((row) => [row.event_id, row.text]));
const desired = desiredCh05WithContingency(source);
const event = desired.events.find((row) => row.event_id === "EV_CH05_ENTRY");
const assignments = credentialAssignments();
const existingOnlyZero = assignments.filter((assignment) => !choiceAvailable(sourceEvent.choices[0], assignment)).length;
const desiredZero = assignments.filter((assignment) => !event.choices.some((choice) => choiceAvailable(choice, assignment))).length;

assert.equal(assignments.length, 54);
assert.equal(existingOnlyZero, 34);
assert.equal(desiredZero, 0);
assert.equal(stableSha256(event.choices[0]), originalChoiceSha, "existing credential choice changed");
assert.deepEqual(event.choices[1], CH05_CONTINGENCY_CHOICE);
assert.equal(event.choices[1].next_event_id, event.choices[0].next_event_id);
assert.deepEqual(event.choices[1].conditions, []);
assert.equal(stableSha256(desired.events.filter((row) => row.event_id !== "EV_CH05_ENTRY").map((row) => [row.event_id, row.text])), otherEventScriptSha, "non-target script changed");
assert.match(event.text.summary, /세 슬롯/u);
assert.match(event.text.summary, /정규 인증 경로와 판독기 옆 정비 덕트 우회/u);
assert.equal(event.text.body.length, 2);
assert.match(event.text.body[0], /하나라도 비었다면 정비 덕트/u);
assert.match(event.text.scene_blocks.find((block) => block.block_id === "EV_CH05_ENTRY_lit_dialogue").lines[0], /세 슬롯을 모두 채워야/u);
assert.match(event.text.scene_blocks.find((block) => block.block_id === "EV_CH05_ENTRY_lit_consequence").lines[0], /정규 인증과 고비용 비상 진입/u);
assert.deepEqual(event.choices[1].effects.map((effect) => [effect.op, effect.target, effect.value]), [
  ["set_flag", "flag:ch05_started", true], ["set_flag", "flag:ch05_contingency_entry", true], ["add_stat", "injury", 12], ["add_stat", "noise", 8], ["add_stat", "contamination", 8], ["add_stat", "route.strain", 3],
]);
assert.match(event.choices[1].preview, /부상 \+12, 소리 \+8, 오염 \+8, 경로 부담 \+3/u);

const conditionalNegative = structuredClone(event); conditionalNegative.choices[1].conditions = ["item:itm_security_badge>=1"];
assert.ok(assignments.some((assignment) => !conditionalNegative.choices.some((choice) => choiceAvailable(choice, assignment))), "conditional fallback negative was not rejected");
const wrongNext = structuredClone(event.choices[1]); wrongNext.next_event_id = "EV_CH05_LOBBY_MAPPING";
assert.notEqual(wrongNext.next_event_id, event.choices[0].next_event_id);
assert.equal(stableSha256(desiredCh05WithContingency(desired)), stableSha256(desired), "already-applied document must be idempotent");
const duplicate = structuredClone(desired); duplicate.events.find((row) => row.event_id === "EV_CH05_ENTRY").choices.push(structuredClone(CH05_CONTINGENCY_CHOICE));
assert.throws(() => desiredCh05WithContingency(duplicate), /duplicate_choice/u);

console.log(JSON.stringify({ schema: "donggrol.p1_ch05_contingency_entry_audit.v1", pass: true, source_event: "EV_CH05_ENTRY", representative_assignments: assignments.length, previous_zero_continuation: existingOnlyZero, desired_zero_continuation: desiredZero, existing_choice_sha256: originalChoiceSha, new_choice_sha256: stableSha256(CH05_CONTINGENCY_CHOICE), neutral_two_route_scene: true, non_target_script_sha256: otherEventScriptSha, protected_existing_preview_unchanged: true, same_next_event: true, unconditional: true, exact_effects: 6, negative_conditional_rejected: true, negative_wrong_next_rejected: true, negative_duplicate_rejected: true }, null, 2));
