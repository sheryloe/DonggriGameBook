#!/usr/bin/env node
import assert from "node:assert/strict";
import fs from "node:fs";

const fixture = process.argv[2] ?? null;
const chapters = [1, 2, 3, 4, 5].map((number) => JSON.parse(fs.readFileSync(`private/content/data/chapters/ch${String(number).padStart(2, "0")}.json`, "utf8")));
const runtime = JSON.parse(fs.readFileSync("public/runtime-content/game-content-pack.json", "utf8"));
const authority = JSON.parse(fs.readFileSync("docs/ops/PART1_C12_CURRENT_APPROACH_AUTHORITY.json", "utf8"));
const legacyRows = authority.rows.filter((row) => row.review_status !== "candidate027-current-add");
const legacyKeys = new Set(legacyRows.map((row) => row.row_key));

const referencedFlags = new Set();
for (const chapter of chapters) {
  for (const event of chapter.events) {
    const conditions = [...(event.conditions ?? []), ...(event.choices ?? []).flatMap((choice) => choice.conditions ?? [])];
    for (const condition of conditions) for (const match of String(condition).matchAll(/(?:flag:)?([a-z][a-z0-9_]{3,})/gu)) referencedFlags.add(match[1]);
  }
  for (const match of JSON.stringify(chapter.ending_matrix ?? []).matchAll(/(?:flag:)?([a-z][a-z0-9_]{3,})/gu)) referencedFlags.add(match[1]);
}

const normalizeTarget = (target) => String(target ?? "").replace(/^(?:flag|item|loot):/u, "");
function materialEffect(effect) {
  const op = String(effect?.op ?? "");
  const target = normalizeTarget(effect?.target);
  if (!op || !target) return null;
  if ((op === "set_flag" || op === "clear_flag") && !referencedFlags.has(target)) return null;
  const value = effect?.value ?? null;
  if ((op === "add_stat" || op === "sub_stat" || op === "add_trust" || op === "add_reputation") && Number(value) === 0) return null;
  return [op, target, value];
}

function firstRejoin(eventById, choice) {
  let eventId = choice.next_event_id ?? null;
  const seen = new Set();
  const effects = [];
  while (eventId && !seen.has(eventId)) {
    seen.add(eventId);
    const event = eventById.get(eventId);
    if (!event) return { route: eventId, effects };
    effects.push(...(event.on_enter_effects ?? []).map(materialEffect).filter(Boolean));
    effects.push(...(event.on_complete_effects ?? []).map(materialEffect).filter(Boolean));
    effects.push(...(event.choices ?? []).flatMap((entry) => entry.effects ?? []).map(materialEffect).filter(Boolean));
    if (event.event_type !== "outcome") return { route: event.event_id, effects };
    eventId = event.next_event_id ?? (event.choices?.length === 1 ? event.choices[0].next_event_id : null);
  }
  return { route: eventId, effects };
}

const controls = [];
for (const chapter of chapters) {
  const eventById = new Map(chapter.events.map((event) => [event.event_id, event]));
  assert.deepEqual(runtime.chapters[chapter.chapter_id].events, chapter.events, `${chapter.chapter_id} source/runtime event drift`);
  assert.deepEqual(runtime.chapters[chapter.chapter_id].nodes, chapter.nodes, `${chapter.chapter_id} source/runtime node drift`);
  for (const event of chapter.events) {
    const choices = (event.choices ?? []).filter((choice) => legacyKeys.has(`${chapter.chapter_id}::${event.event_id}::${choice.choice_id}`));
    for (let left = 0; left < choices.length; left += 1) for (let right = left + 1; right < choices.length; right += 1) {
      const pair = [choices[left], choices[right]];
      const immediate = pair.map((choice) => (choice.effects ?? []).map(materialEffect).filter(Boolean));
      const rejoin = pair.map((choice) => firstRejoin(eventById, choice));
      controls.push({ pair_id: `${chapter.chapter_id}::${event.event_id}::${pair[0].choice_id}<>${pair[1].choice_id}`, immediate_distinct: JSON.stringify(immediate[0]) !== JSON.stringify(immediate[1]), first_rejoin_distinct: JSON.stringify(rejoin[0]) !== JSON.stringify(rejoin[1]), immediate, rejoin });
    }
  }
}

if (fixture === "--self-test-copy-only") controls[0] = { ...controls[0], immediate_distinct: false, first_rejoin_distinct: false };
else if (fixture === "--self-test-unused-flag") controls[1] = { ...controls[1], immediate_distinct: false, first_rejoin_distinct: false };
else if (fixture === "--self-test-clamped-away") controls[2] = { ...controls[2], immediate_distinct: false, first_rejoin_distinct: false };
else if (fixture) throw new Error(`unknown_fixture:${fixture}`);

const failures = controls.filter((control) => !control.immediate_distinct && !control.first_rejoin_distinct);
if (fixture) {
  assert.ok(failures.length > 0, `negative fixture was not rejected: ${fixture}`);
  console.log(`[part1-step10-choice-pairs] PASS negative=${fixture}`);
} else {
  assert.equal(legacyRows.length, 331, "current actionable denominator drift");
  assert.equal(controls.length, 218, "current multi-choice pair denominator drift");
  assert.deepEqual(failures, [], `materially equivalent pairs: ${failures.map((row) => row.pair_id).join(",")}`);
  const waterlock = controls.find((row) => row.pair_id.includes("EV_CH02_WATERLOCK"));
  assert.ok(waterlock?.immediate_distinct, "WATERLOCK must have immediate material divergence");
  assert.ok(waterlock.immediate.every((effects) => effects.filter(([op]) => op === "add_stat" || op === "sub_stat").length >= 2), "WATERLOCK choices need two consumed state deltas each");
  console.log(JSON.stringify({ schema: "donggrol.p1_step10_choice_pair_audit.v1", pass: true, actionable_choices: legacyRows.length, paired_controls: controls.length, immediate_distinct: controls.filter((row) => row.immediate_distinct).length, first_rejoin_distinct: controls.filter((row) => row.first_rejoin_distinct).length, failures: [] }, null, 2));
}
