#!/usr/bin/env node

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const mode = process.argv.find((arg) => arg.startsWith("--self-test-")) ?? null;
const readJson = (...parts) => JSON.parse(readFileSync(join(root, ...parts), "utf8"));
const authority = readJson("private", "content", "data", "part1.character-canon.json");
const runtime = readJson("public", "runtime-content", "game-content-pack.json");
const chapters = new Map();
for (let number = 1; number <= 5; number += 1) {
  const id = `CH${String(number).padStart(2, "0")}`;
  chapters.set(id, readJson("private", "content", "data", "chapters", `${id.toLowerCase()}.json`));
}
const laterRaw = new Map();
for (let number = 6; number <= 20; number += 1) {
  const id = `CH${String(number).padStart(2, "0")}`;
  laterRaw.set(id, readFileSync(join(root, "private", "content", "data", "chapters", `${id.toLowerCase()}.json`)));
}

if (mode === "--self-test-missing-callback") authority.entry_callbacks.pop();
if (mode === "--self-test-duplicate-beat") authority.character_arcs[0].beats.final_state.ref = authority.character_arcs[0].beats.want.ref;
if (mode === "--self-test-exchange-regression") {
  const event = chapters.get("CH01").events.find((row) => row.event_id === "EV_CH01_EXTRACTION_PREP");
  event.text.scene_blocks = event.text.scene_blocks.filter((block) => block.block_id !== "EV_CH01_EXTRACTION_PREP_noah_reply");
}
if (mode === "--self-test-relation-regression") {
  const event = chapters.get("CH03").events.find((row) => row.event_id === "EV_CH03_POWER_ROUTING");
  event.text.scene_blocks = event.text.scene_blocks.filter((block) => block.speaker_id !== "npc_ryu_seon");
}
if (mode === "--self-test-clue-route") {
  const event = chapters.get("CH05").events.find((row) => row.event_id === "EV_CH05_ARC_RELAY_OUTCOME_CH05_RELAY_LOCK");
  event.next_event_id = null;
  for (const choice of event.choices ?? []) choice.next_event_id = null;
}
if (mode === "--self-test-baek") {
  const event = chapters.get("CH02").events.find((row) => row.event_id === "EV_CH02_BLACKMARKET_LEDGER");
  event.choices[0].effects = event.choices[0].effects.filter((effect) => effect.target !== "flag:baek_dohyeong_resolved_p1");
}
if (mode === "--self-test-remaining-final-state") {
  const event = chapters.get("CH05").events.find((row) => row.event_id === "EV_CH05_EXTRACTION");
  event.text.scene_blocks = event.text.scene_blocks.filter((block) => block.block_id !== "EV_CH05_EXTRACTION_oh_taesik_remote_radio");
}
if (mode === "--self-test-early-reveal") chapters.get("CH05").text = "차문식";
if (mode === "--self-test-p2-p4-drift") laterRaw.set("CH08", Buffer.concat([laterRaw.get("CH08"), Buffer.from("\n")])) ;
// 2026-09-06 (APR-DGB-REM-001, WI-118): the canon assertion is "No Baek NPC/name physical appearance after CH02".
// Physical appearance = the NPC present in a scene (speaker, participant, portrait, encounter), not ledger/signature/testimony
// mentions of his name, which the approved NPC-foreshadow lane placed in CH10/CH18 as payoff. Parsed later chapters are used
// for that structural check; raw bytes stay the authority for the P2~P4 invariance hashes.
const laterParsed = new Map([...laterRaw.entries()].map(([id, raw]) => [id, JSON.parse(raw.toString("utf8"))]));
if (mode === "--self-test-baek-return") {
  const event = laterParsed.get("CH10").events[0];
  event.text = event.text ?? {};
  event.text.scene_blocks = [...(event.text.scene_blocks ?? []), { block_id: "self_test_baek_return", kind: "dialogue", speaker_id: "npc_baek_dohyeong", speaker_label: "백도형", lines: ["자기 시험."] }];
}

const failures = [];
const check = (condition, code) => { if (!condition) failures.push(code); };
const eventOf = (chapterId, eventId, set = chapters) => set.get(chapterId)?.events?.find((event) => event.event_id === eventId);
const dialogueSpeakers = (event) => (event?.text?.scene_blocks ?? []).filter((block) => block.kind === "dialogue" && block.speaker_id).map((block) => block.speaker_id);
const hasBackAndForth = (speakers) => speakers.some((speaker, index) => speakers.slice(index + 2).includes(speaker) && new Set(speakers.slice(index + 1, speakers.lastIndexOf(speaker))).size > 0);
const sourceBlob = () => JSON.stringify([...chapters.values()]);

function resolveRef(ref) {
  const [chapterId, eventId, leaf, lineToken] = ref.split("/");
  const event = eventOf(chapterId, eventId);
  if (!event) return null;
  if (leaf?.startsWith("choice:")) {
    const choiceId = leaf.slice("choice:".length);
    const choice = event.choices?.find((row) => row.choice_id === choiceId);
    return choice ? { chapterId, event, choice, order: [Number(chapterId.slice(2)), chapters.get(chapterId).events.indexOf(event), 999, 0] } : null;
  }
  const block = event.text?.scene_blocks?.find((row) => row.block_id === leaf);
  const lineIndex = Number(String(lineToken ?? "").replace(/^L/u, "")) - 1;
  const line = block?.lines?.[lineIndex];
  if (!block || typeof line !== "string" || line.length === 0) return null;
  return { chapterId, event, block, line, order: [Number(chapterId.slice(2)), chapters.get(chapterId).events.indexOf(event), event.text.scene_blocks.indexOf(block), lineIndex] };
}

const compareOrder = (left, right) => left.find((value, index) => value !== right[index]) === undefined
  ? 0
  : left[left.findIndex((value, index) => value !== right[index])] - right[left.findIndex((value, index) => value !== right[index])];

function isReachable(chapterId, fromEventId, toEventId) {
  if (fromEventId === toEventId) return true;
  const chapter = chapters.get(chapterId);
  const byId = new Map((chapter?.events ?? []).map((event) => [event.event_id, event]));
  const queue = [fromEventId];
  const seen = new Set(queue);
  while (queue.length > 0) {
    const current = byId.get(queue.shift());
    const nextIds = [current?.next_event_id, ...(current?.choices ?? []).map((choice) => choice.next_event_id)].filter(Boolean);
    for (const nextId of nextIds) {
      if (nextId === toEventId) return true;
      if (!seen.has(nextId) && byId.has(nextId)) { seen.add(nextId); queue.push(nextId); }
    }
  }
  return false;
}

function refPrecedes(left, right) {
  if (!left || !right) return false;
  const leftChapter = Number(left.chapterId.slice(2));
  const rightChapter = Number(right.chapterId.slice(2));
  if (leftChapter !== rightChapter) return leftChapter < rightChapter;
  if (left.event.event_id === right.event.event_id) return compareOrder(left.order, right.order) <= 0;
  return isReachable(left.chapterId, left.event.event_id, right.event.event_id);
}

check(authority.entry_callbacks.length === 4, `entry_callback_count:${authority.entry_callbacks.length}`);
for (const callback of authority.entry_callbacks) {
  const event = eventOf(callback.chapter_id, callback.event_id);
  const runtimeEvent = runtime.chapters?.[callback.chapter_id]?.events?.find((row) => row.event_id === callback.event_id);
  check(Boolean(event), `callback_event_missing:${callback.chapter_id}`);
  check(JSON.stringify(event) === JSON.stringify(runtimeEvent), `callback_runtime_drift:${callback.chapter_id}`);
  for (let index = 0; index < callback.branch_flags.length; index += 1) {
    const branch = callback.branch_flags[index];
    const readback = callback.readback_flags[index];
    check(event?.on_enter_effects?.some((effect) => effect.op === "set_flag" && effect.target === readback && effect.meta?.if === branch), `callback_readback_missing:${callback.chapter_id}:${branch}`);
    check(event?.on_enter_effects?.some((effect) => effect.op === "set_value" && effect.target === "widget_state.route_summary" && effect.meta?.if === branch), `callback_summary_missing:${callback.chapter_id}:${branch}`);
  }
}

const expectedCast = ["npc_ahn_bogyeong","npc_baek_dohyeong","npc_han_somyeong","npc_han_yeji","npc_jung_noah","npc_kim_ara","npc_oh_taesik","npc_ryu_seon","npc_seo_jinseo","npc_yoon_haein"];
check(JSON.stringify(authority.character_arcs.map((row) => row.npc_id).sort()) === JSON.stringify(expectedCast), "character_arc_cast_drift");
const beatOrder = ["want", "boundary_fear", "direct_reaction", "final_state"];
const allBeatRefs = [];
for (const arc of authority.character_arcs) {
  check(JSON.stringify(Object.keys(arc.beats)) === JSON.stringify(beatOrder), `character_beat_shape:${arc.npc_id}`);
  const resolved = beatOrder.map((beat) => resolveRef(arc.beats[beat]?.ref ?? ""));
  for (let index = 0; index < beatOrder.length; index += 1) {
    const beat = beatOrder[index];
    const witness = resolved[index];
    allBeatRefs.push(arc.beats[beat]?.ref);
    check(Boolean(witness), `character_beat_missing:${arc.npc_id}:${beat}`);
    if (witness?.block) check(witness.block.speaker_id === arc.npc_id, `character_speaker_mismatch:${arc.npc_id}:${beat}`);
    check(sourceBlob().includes(arc.beats[beat]?.trigger ?? "__missing__"), `character_trigger_missing:${arc.npc_id}:${beat}`);
    if (index > 0 && resolved[index - 1] && witness) check(refPrecedes(resolved[index - 1], witness), `character_beat_order:${arc.npc_id}:${beat}`);
  }
}
check(allBeatRefs.length === 40 && new Set(allBeatRefs).size === 40, `character_unique_beat_refs:${new Set(allBeatRefs).size}/40`);

const remainingFinalStates = [
  {
    npcId: "npc_han_yeji",
    ref: "CH03/EV_CH03_EXTRACTION/EV_CH03_EXTRACTION_han_yeji_testimony/L2",
    trigger: "ch03_finish",
    consequenceBlockId: "EV_CH03_EXTRACTION_lit_consequence"
  },
  {
    npcId: "npc_oh_taesik",
    ref: "CH05/EV_CH05_EXTRACTION/EV_CH05_EXTRACTION_oh_taesik_stay/L2",
    trigger: "ch05_finish",
    consequenceBlockId: "EV_CH05_EXTRACTION_lit_consequence",
    remoteMarkerBlockId: "EV_CH05_EXTRACTION_oh_taesik_remote_radio",
    exactLines: [
      "사람은 남하로 인계했다. 기록은 여의도에 남겼다.",
      "가져갈 건 네 수령표다. 남을 건 내 손도장이다."
    ]
  }
];
for (const expected of remainingFinalStates) {
  const arc = authority.character_arcs.find((row) => row.npc_id === expected.npcId);
  const witness = resolveRef(expected.ref);
  check(arc?.beats?.final_state?.ref === expected.ref, `remaining_final_state_ref:${expected.npcId}`);
  check(arc?.beats?.final_state?.trigger === expected.trigger, `remaining_final_state_trigger:${expected.npcId}`);
  check(witness?.block?.kind === "dialogue" && witness.block.speaker_id === expected.npcId, `remaining_final_state_dialogue:${expected.npcId}`);
  check(witness?.block?.lines?.length === 2, `remaining_final_state_line_count:${expected.npcId}`);
  if (expected.exactLines) check(JSON.stringify(witness?.block?.lines) === JSON.stringify(expected.exactLines), `remaining_final_state_line_drift:${expected.npcId}`);
  check((witness?.block?.conditions ?? []).length === 0, `remaining_final_state_unconditional:${expected.npcId}`);
  check(witness?.event?.npc_ids?.includes(expected.npcId), `remaining_final_state_npc_binding:${expected.npcId}`);
  const blocks = witness?.event?.text?.scene_blocks ?? [];
  check(blocks.indexOf(witness?.block) < blocks.findIndex((block) => block.block_id === expected.consequenceBlockId), `remaining_final_state_before_consequence:${expected.npcId}`);
  if (expected.remoteMarkerBlockId) {
    const witnessIndex = blocks.indexOf(witness?.block);
    const marker = blocks[witnessIndex - 1];
    check(marker?.block_id === expected.remoteMarkerBlockId, `remaining_final_state_remote_marker_adjacent:${expected.npcId}`);
    check(marker?.kind === "narration" && !marker.speaker_id, `remaining_final_state_remote_marker_media:${expected.npcId}`);
    check(marker?.lines?.length === 1 && /여의도/u.test(marker.lines[0]) && /무전|원격/u.test(marker.lines[0]), `remaining_final_state_remote_marker_text:${expected.npcId}`);
  }
}

check(authority.relation_arcs.length === 3, `relation_arc_count:${authority.relation_arcs.length}`);
for (const arc of authority.relation_arcs) {
  const refs = [arc.first_position, arc.value_conflict, arc.later_reaction];
  let previousOrder = null;
  for (const ref of refs) {
    const [chapterId, eventId] = ref.split("/");
    const event = eventOf(chapterId, eventId);
    const speakers = new Set(dialogueSpeakers(event));
    check(arc.npc_ids.every((npcId) => speakers.has(npcId)), `relation_pair_missing:${arc.id}:${eventId}`);
    const order = { chapterId, event };
    if (previousOrder) {
      const earlierChapter = Number(previousOrder.chapterId.slice(2));
      const laterChapter = Number(chapterId.slice(2));
      check(earlierChapter < laterChapter || (earlierChapter === laterChapter && isReachable(chapterId, previousOrder.event.event_id, eventId)), `relation_arc_order:${arc.id}`);
    }
    previousOrder = order;
  }
}

let backAndForthCount = 0;
for (const ref of authority.exchange_events) {
  const [chapterId, eventId] = ref.split("/");
  const speakers = dialogueSpeakers(eventOf(chapterId, eventId));
  const pass = new Set(speakers).size >= 2 && hasBackAndForth(speakers);
  if (pass) backAndForthCount += 1;
  else failures.push(`exchange_not_back_and_forth:${ref}`);
}
check(backAndForthCount >= 7, `exchange_count:${backAndForthCount}<7`);

for (const clue of authority.major_clues) {
  check(Boolean(resolveRef(clue.clue_ref)), `clue_ref_missing:${clue.id}`);
  const [, clueEventId] = clue.clue_ref.split("/");
  check(clue.route_entries.length >= 2 && new Set(clue.route_entries).size === clue.route_entries.length, `clue_route_count:${clue.id}`);
  for (const routeRef of clue.route_entries) {
    const [chapterId, eventId] = routeRef.split("/");
    const route = eventOf(chapterId, eventId);
    check(route?.next_event_id === clueEventId || route?.choices?.some((choice) => choice.next_event_id === clueEventId), `clue_route_not_connected:${clue.id}:${eventId}`);
  }
  check(typeof clue.payoff === "string" && clue.payoff.length >= 40, `clue_payoff_missing:${clue.id}`);
}

const ledger = eventOf("CH02", authority.baek_closure.ledger_event);
const take = ledger?.choices?.find((choice) => choice.choice_id === "ch02_ledger_take");
const skip = ledger?.choices?.find((choice) => choice.choice_id === "ch02_ledger_skip");
const targets = (choice) => new Set(choice?.effects?.map((effect) => effect.target));
for (const flag of authority.baek_closure.required_flags) {
  check(targets(take).has(flag), `baek_take_required_missing:${flag}`);
  check(targets(skip).has(flag), `baek_skip_required_missing:${flag}`);
}
check(targets(take).has(authority.baek_closure.terminal_variants[0]), "baek_detained_missing");
check(targets(skip).has(authority.baek_closure.terminal_variants[1]), "baek_expelled_missing");
const fallbackTargets = new Set(eventOf("CH02", authority.baek_closure.fallback_event)?.on_enter_effects?.map((effect) => effect.target));
for (const flag of [...authority.baek_closure.required_flags, authority.baek_closure.terminal_variants[1]]) check(fallbackTargets.has(flag), `baek_fallback_missing:${flag}`);

const p1Text = JSON.stringify([...chapters.values()]);
check(!p1Text.includes("차문식") && !p1Text.includes("npc_cha_munsik"), "hidden_antagonist_revealed_in_p1");
const ch06to18 = [...laterRaw.entries()].filter(([id]) => id !== "CH19" && id !== "CH20").map(([, raw]) => raw.toString("utf8")).join("\n");
check(!ch06to18.includes("차문식") && !ch06to18.includes("npc_cha_munsik"), "hidden_antagonist_revealed_before_ch19");
check(laterRaw.get("CH19").toString("utf8").includes("npc_cha_munsik"), "ch19_reveal_authority_missing");
const ch06to20 = [...laterRaw.values()].map((raw) => raw.toString("utf8")).join("\n");
const baekPhysicalAppearances = [];
for (const [chapterId, chapter] of laterParsed) {
  for (const event of chapter.events ?? []) {
    if ((event.npc_ids ?? []).includes("npc_baek_dohyeong")) baekPhysicalAppearances.push(`${chapterId}:${event.event_id}:npc_ids`);
    if (String(event.presentation?.portrait_art_key ?? "").includes("baek_dohyeong")) baekPhysicalAppearances.push(`${chapterId}:${event.event_id}:portrait`);
    for (const block of event.text?.scene_blocks ?? []) {
      if (block.speaker_id === "npc_baek_dohyeong" || String(block.portrait_art_key ?? "").includes("baek_dohyeong")) baekPhysicalAppearances.push(`${chapterId}:${event.event_id}:${block.block_id}`);
    }
    if (JSON.stringify(event.combat ?? null).includes("baek_dohyeong")) baekPhysicalAppearances.push(`${chapterId}:${event.event_id}:combat`);
  }
  for (const node of chapter.nodes ?? []) if (JSON.stringify(node.npc_ids ?? node.npcs ?? []).includes("npc_baek_dohyeong")) baekPhysicalAppearances.push(`${chapterId}:node:${node.node_id}`);
}
check(baekPhysicalAppearances.length === 0, `baek_physical_return_conflict${baekPhysicalAppearances.length ? `:${baekPhysicalAppearances.join(",")}` : ""}`);
check(laterRaw.get("CH08").toString("utf8").includes("flag:p2_selection_prefix_clue"), "selection_prefix_payoff_missing");
for (const key of ["campaign.P1.axis.record", "campaign.P1.axis.rescue", "campaign.P1.axis.order", "campaign.P1.axis.debt"]) check(ch06to20.includes(key), `campaign_axis_consumer_missing:${key}`);
check(laterRaw.get("CH18").toString("utf8").includes("flag:part1_evidence_bundle_complete"), "evidence_payoff_missing");
check(authority.later_conflict_ledger.length === 5, `later_conflict_ledger_count:${authority.later_conflict_ledger.length}`);

const invarianceAuthority = readJson("docs", "ops", "PART2_P4_NARRATIVE_INVARIANCE.json");
const rows = [...laterRaw.entries()].map(([chapterId, raw]) => ({
  file: `private/content/data/chapters/${chapterId.toLowerCase()}.json`,
  bytes: raw.length,
  sha256: createHash("sha256").update(raw).digest("hex")
}));
const laterProjection = createHash("sha256").update(JSON.stringify(rows)).digest("hex");
const laterBytes = rows.reduce((sum, row) => sum + row.bytes, 0);
check(rows.every((row) => invarianceAuthority.file_sha256[row.file.match(/ch(\d+)\.json$/u)?.[1] ? `CH${row.file.match(/ch(\d+)\.json$/u)[1]}` : ""] === row.sha256), "p2_p4_file_hash_drift");
check(laterProjection === invarianceAuthority.projection_sha256 && laterBytes === invarianceAuthority.bytes, "p2_p4_projection_drift");

const expectedRejected = Boolean(mode);
const pass = expectedRejected ? failures.length > 0 : failures.length === 0;
const result = {
  schema: "donggrol.part1.character_canon_audit.v1",
  mode: mode ?? "normal",
  pass,
  expected_rejected: expectedRejected || undefined,
  failures,
  entry_callbacks: authority.entry_callbacks.length,
  character_arcs: authority.character_arcs.length,
  character_beat_refs: allBeatRefs.length,
  remaining_character_final_states: remainingFinalStates.length,
  relation_arcs: authority.relation_arcs.length,
  back_and_forth_exchanges: backAndForthCount,
  major_clues: authority.major_clues.length,
  clue_routes: authority.major_clues.reduce((sum, clue) => sum + clue.route_entries.length, 0),
  baek_closure: "ledger-take-or-skip-plus-pier-fallback",
  antagonist_reveal: "hidden-through-CH18/revealed-CH19",
  p2_p4: { files: rows.length, bytes: laterBytes, projection_sha256: laterProjection, writes_performed: false }
};
console.log(JSON.stringify(result, null, 2));
if (!pass) process.exitCode = 1;
