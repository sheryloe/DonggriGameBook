import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const read = (relativePath) => fs.readFileSync(path.join(process.cwd(), relativePath), "utf8");
const readJson = (relativePath) => JSON.parse(read(relativePath));
const ch01 = readJson("private/content/data/chapters/ch01.json");
const ch02 = readJson("private/content/data/chapters/ch02.json");

const WRITER_EVENT_ID = "EV_CH01_WRITER_RESCUE";
const ARCHIVE_OUTCOME_IDS = {
  open: "EV_CH01_AGENCY_OUTCOME_CH01_ARCHIVE_OPEN",
  skip: "EV_CH01_AGENCY_OUTCOME_CH01_ARCHIVE_SKIP",
};

const applyWriterEffects = (flags, effects = []) => {
  const next = { ...flags };
  for (const effect of effects) {
    if (effect.target === "flag:rescued_writer") {
      next.rescued = effect.op === "set_flag" ? Boolean(effect.value) : effect.op === "clear_flag" ? false : next.rescued;
    }
    if (effect.target === "flag:left_writer") {
      next.left = effect.op === "set_flag" ? Boolean(effect.value) : effect.op === "clear_flag" ? false : next.left;
    }
  }
  return next;
};

const auditWriterDecisionGraph = (chapter, { checkDirectArchiveRouting = true } = {}) => {
  const events = new Map(chapter.events.map((event) => [event.event_id, event]));
  const startEventId = chapter.quest_tracks.find((track) => track.kind === "main")?.entry_event_id;
  assert.ok(startEventId && events.has(startEventId), "CH01 main graph must have a valid entry event");

  for (const [route, eventId] of Object.entries(ARCHIVE_OUTCOME_IDS)) {
    const event = events.get(eventId);
    assert.ok(event, `archive-${route} outcome must exist`);
    if (checkDirectArchiveRouting) {
      assert.equal(event.next_event_id, WRITER_EVENT_ID, `archive-${route} outcome must continue to the writer decision`);
    }
  }

  const pending = [{
    eventId: startEventId,
    flags: { rescued: false, left: false },
    writerSeen: false,
    archiveRoute: "none",
  }];
  const visited = new Set();
  const endStates = [];

  while (pending.length > 0) {
    const state = pending.pop();
    if (state.eventId === "END_CH01") {
      endStates.push(state);
      continue;
    }

    const event = events.get(state.eventId);
    assert.ok(event, `graph target must resolve: ${state.eventId}`);
    const enteredFlags = applyWriterEffects(state.flags, event.on_enter_effects);
    const writerSeen = state.writerSeen || event.event_id === WRITER_EVENT_ID;
    const archiveRoute = event.event_id === ARCHIVE_OUTCOME_IDS.open
      ? "open"
      : event.event_id === ARCHIVE_OUTCOME_IDS.skip
        ? "skip"
        : state.archiveRoute;
    const signature = [event.event_id, Number(enteredFlags.rescued), Number(enteredFlags.left), Number(writerSeen), archiveRoute].join("|");
    if (visited.has(signature)) continue;
    visited.add(signature);

    const choices = event.choices?.length ? event.choices : [null];
    for (const choice of choices) {
      let flags = applyWriterEffects(enteredFlags, choice?.effects);
      flags = applyWriterEffects(flags, event.on_complete_effects);
      const nextEventId = choice?.next_event_id ?? event.next_event_id;
      if (!nextEventId) continue;
      pending.push({ eventId: nextEventId, flags, writerSeen, archiveRoute });
    }
  }

  assert.ok(endStates.length > 0, "CH01 graph must expose at least one start-to-END path");
  for (const state of endStates) {
    assert.ok(state.writerSeen, `start-to-END path must pass the writer decision (archive-${state.archiveRoute})`);
    assert.notEqual(state.flags.rescued, state.flags.left, `start-to-END path must end with rescued_writer XOR left_writer (archive-${state.archiveRoute})`);
  }
  for (const route of ["open", "skip"]) {
    const routeEnds = endStates.filter((state) => state.archiveRoute === route);
    assert.ok(routeEnds.length > 0, `archive-${route} must have a start-to-END path`);
    assert.ok(routeEnds.every((state) => state.writerSeen), `archive-${route} must pass the writer decision`);
  }

  return { endStates: endStates.length, visitedStates: visited.size };
};

for (const objectiveId of ["obj_ch01_03", "obj_ch01_side_writer"]) {
  const objective = ch01.objectives.find((entry) => entry.objective_id === objectiveId);
  assert.deepEqual(objective?.complete_when, ["flag:rescued_writer|flag:left_writer"], `${objectiveId} must close on either writer terminal state`);
}

const broadcast = ch01.events.flatMap((event) => event.choices).find((choice) => choice.choice_id === "ch01_signal_keep_broadcast");
assert.match(broadcast?.preview ?? "", /기록국 기본 \+1/u);
assert.match(broadcast?.preview ?? "", /강민재 증언 공유 시 추가 \+1/u);
const recordEffects = broadcast?.effects.filter((effect) => effect.op === "add_reputation" && effect.target === "reputation.record_bureau") ?? [];
assert.equal(recordEffects.length, 2);
assert.equal(recordEffects.filter((effect) => effect.meta?.if === "flag:ch01_writer_testimony_shared").length, 1);

const finish = ch02.events.find((event) => event.event_id === "EV_CH02_EXTRACTION")?.choices.find((choice) => choice.choice_id === "ch02_finish");
const backpack = finish?.effects.find((effect) => effect.op === "grant_item" && effect.target === "item:itm_backpack_salvage_10");
assert.equal(backpack?.meta?.if, "trust.npc_jung_noah>=1");

const economySource = read("apps/part1/src/utils/choiceEconomy.ts");
const screenSource = read("apps/part1/src/screens/EventScreen.tsx");
assert.match(economySource, /shouldApplyEffect\(effect, state\)/u);
assert.match(screenSource, /chipList\(choice, event, \{ stats, flags, inventory \}\)/u);

const graphSummary = auditWriterDecisionGraph(ch01);
for (const [route, eventId] of Object.entries(ARCHIVE_OUTCOME_IDS)) {
  const broken = structuredClone(ch01);
  broken.events.find((event) => event.event_id === eventId).next_event_id = "EV_CH01_CACHE_SEARCH";
  assert.throws(
    () => auditWriterDecisionGraph(broken, { checkDirectArchiveRouting: false }),
    new RegExp(`writer decision.*archive-${route}`, "u"),
    `negative fixture must reject archive-${route} bypass`,
  );
}

console.log(`[part1-remaining-storyline-slice] PASS objectives=2 broadcast-reputation=base+conditional backpack=conditional ui-state=bound graph-end-states=${graphSummary.endStates} graph-visited-states=${graphSummary.visitedStates} archive-negative-fixtures=2`);
