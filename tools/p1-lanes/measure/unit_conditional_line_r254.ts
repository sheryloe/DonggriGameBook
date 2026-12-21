// r254: the CH02 entry amplifier line is shown only when the record holds the amplifier.
import assert from "node:assert/strict";
import fs from "node:fs";
import { applyConditionalSceneLines, ch02Recovery, choiceCardLabel, CONDITIONAL_SCENE_LINES } from "../../../apps/part1/src/utils/deadlineEventPolicy";
import { choiceEndingShiftLine, closestEndingBriefingLine, endingIfEndedNowLine, endingMissedChoiceLines, endingNameFor, routeMoveEndingLine } from "../../../apps/part1/src/components/EndingCompass";
import { resolveRouteSummary } from "../../../apps/part1/src/components/RouteSummaryReceipt";
import { strainDisplayName } from "../../../apps/part1/src/utils/koreanLabels";
import { isSettingsPanelOpen, setSettingsPanelOpen, subscribeSettingsPanel } from "../../../apps/part1/src/utils/playerSettings";
import { buildPart1ResultReceipt } from "../../../apps/part1/src/utils/resultReceipt";

const chapter = JSON.parse(fs.readFileSync("private/content/data/chapters/ch02.json", "utf8"));
const entry = chapter.events.find((event: any) => event.event_id === "EV_CH02_ENTRY");
const state = (inventory: any[], flags = {}) => ({ stats: {}, flags, inventory }) as any;
assert.ok(entry.text.scene_blocks.find((block: any) => block.block_id === "EV_CH02_ENTRY_lit_narration").lines[1].includes("증폭기"));
const without = applyConditionalSceneLines("EV_CH02_ENTRY", entry.text.scene_blocks, state([]));
assert.equal(without.replaced.length, 1);
assert.ok(without.blocks.every((block: any) => block.lines.every((line: string) => !line.includes("증폭기에서"))));
const held = applyConditionalSceneLines("EV_CH02_ENTRY", entry.text.scene_blocks, state([{ item_id: "itm_shortwave_amplifier", quantity: 1 }]));
assert.equal(held.replaced.length, 0);
assert.equal(held.blocks, entry.text.scene_blocks);
const looted = applyConditionalSceneLines("EV_CH02_ENTRY", entry.text.scene_blocks, state([], { ch01_exit_readback_immediate: true, ch01_escape_loot: true }));
assert.equal(looted.replaced.length, 2);
assert.ok(looted.blocks.find(block => block.block_id === "EV_CH02_ENTRY_exit_immediate_readback")?.lines[0].includes("비상함"));
assert.equal(applyConditionalSceneLines("EV_CH01_BRIEFING", entry.text.scene_blocks, state([])).replaced.length, 0);
const finale = JSON.parse(fs.readFileSync("private/content/data/chapters/ch05.json", "utf8"));
for (const [source, id, blockId, guard, changed, original] of [
  [chapter, "EV_CH02_PIER_BARGAIN", "EV_CH02_PIER_BARGAIN_baek_fallback_receipt", "설비만", { baek_dohyeong_expelled: true }, { baek_dohyeong_expelled: true, ch02_ledger_skip: true }],
  [finale, "EV_CH05_EXTRACTION", "EV_CH05_EXTRACTION_kim_reaction", "네가 보낸", { ch05_kim_ara_alive: true, ch05_data_record_only: true }, { ch05_kim_ara_alive: true, ch05_data_broadcasted: true }],
] as const) {
  const blocks = source.events.find((event: any) => event.event_id === id).text.scene_blocks;
  const index = blocks.findIndex((block: any) => block.block_id === blockId);
  assert.ok(blocks[index].lines[0].includes(guard));
  const alt = applyConditionalSceneLines(id, blocks, state([], changed));
  assert.deepEqual(alt.replaced, [`${blockId}::0`], "suppress only the replaced recording");
  assert.equal(alt.blocks[index].lines[0], CONDITIONAL_SCENE_LINES[`${id}::${blockId}::0`].otherwise);
  assert.ok(!alt.blocks[index].lines[0].includes(guard));
  assert.equal(applyConditionalSceneLines(id, blocks, state([], original)).blocks, blocks);
  assert.equal(applyConditionalSceneLines(id, blocks.filter((block: any) => block.block_id !== blockId), state([], changed)).replaced.length, 0);
}
const exitBlocks = chapter.events.find((event: any) => event.event_id === "EV_CH02_EXTRACTION").text.scene_blocks;
const garden = JSON.parse(fs.readFileSync("private/content/data/chapters/ch03.json", "utf8"));
const gardenBlocks = garden.events.find((event: any) => event.event_id === "EV_CH03_ENTRY").text.scene_blocks;
for (const [id, blocks, flags] of [
  ["EV_CH02_ENTRY", entry.text.scene_blocks, { ch01_exit_readback_immediate: true }],
  ["EV_CH03_ENTRY", gardenBlocks, { ch02_exit_readback_signal: true }],
] as const) {
  const adjusted = applyConditionalSceneLines(id, blocks, state([], flags));
  assert.doesNotMatch(JSON.stringify(adjusted.blocks), /가방은 가볍/);
}
for (const num of [1, 2, 3, 4]) {
  const source = JSON.parse(fs.readFileSync(`private/content/data/chapters/ch0${num}.json`, "utf8"));
  const id = `EV_CH0${num}_EXTRACTION`;
  const blocks = source.events.find((event: any) => event.event_id === id).text.scene_blocks;
  // r267: the closing line stays as written, so its recording plays. The no-return notice belongs to the result screen.
  const adjusted = applyConditionalSceneLines(id, blocks, state([]));
  const closing = (list: any[]) => list.find((block: any) => block.block_id === `${id}_lit_consequence`);
  assert.ok(closing(blocks).lines[0].length > 0);
  assert.deepEqual(closing(adjusted.blocks), closing(blocks));
  assert.ok(!adjusted.replaced.some((key) => key.startsWith(`${id}_lit_consequence::`)));
  assert.doesNotMatch(JSON.stringify(adjusted.blocks), /정산에서 남은 목표를 확인하자/);
}
for (const battery of [false, true]) for (const map of [false, true]) {
  const record = state([
    { item_id: "itm_river_relay_battery", quantity: Number(battery) },
    { item_id: "itm_waterway_map", quantity: Number(map) },
  ]);
  const recovery = ch02Recovery(record);
  assert.equal(recovery.summary, `강변 중계배터리 ${battery ? "확보" : "미확보"} · 수로 지도 ${map ? "확보" : "미확보"}`);
  assert.equal(recovery.both, battery && map);
  const exit = applyConditionalSceneLines("EV_CH02_EXTRACTION", exitBlocks, record);
  assert.deepEqual(exit.replaced, battery && map ? [] : ["EV_CH02_EXTRACTION_lit_narration::1"]);
  const readback = applyConditionalSceneLines("EV_CH03_ENTRY", gardenBlocks, record);
  assert.deepEqual(readback.replaced, battery ? [] : ["EV_CH03_ENTRY_exit_supplies_readback::0"]);
  assert.equal(readback.blocks.find(block => block.block_id === "EV_CH03_ENTRY_exit_supplies_readback")?.lines[0].includes("배터리"), battery);
}
assert.match(ch02Recovery({ ...state([]), evidenceArchive: { itm_river_relay_battery: { quantityAcquired: 1 } } }).summary, /배터리 확보 후 현재 없음/);
assert.match(choiceCardLabel("ch01_security_to_archive", ""), /보관함 위치/);
const trade = chapter.events.find((event: any) => event.event_id === "EV_CH02_BLACKMARKET").choices.find((choice: any) => choice.choice_id === "ch02_market_trade");
assert.ok(trade.effects.some((effect: any) => effect.target === "item:itm_counterfeit_quarantine_pass"));
assert.match(choiceCardLabel(trade.choice_id, trade.label), /위조 검역 패스/);
const result = buildPart1ResultReceipt({
  chapterId: "CH02", completedEvents: [trade.next_event_id], flags: {}, stats: {},
  requiredObjectives: chapter.objectives.filter((objective: any) => objective.required)
    .map((objective: any) => ({ id: objective.objective_id, done: objective.objective_id !== "obj_ch02_03" })),
});
assert.match(result[1].text, /위조 검역 패스/);
assert.match(result[2].text, /2\/3.*배수문 개폐 결정/);
assert.doesNotMatch(result[2].text, /강변 중계배터리/);
for (const done of [true, false, undefined]) {
  const power = buildPart1ResultReceipt({
    chapterId: "CH03", completedEvents: ["EV_CH03_POWER_ROUTING_OUTCOME_CH03_POWER_UPPER"],
    flags: { ch03_power_to_upper: true }, stats: {},
    requiredObjectives: done === undefined ? undefined : [{ id: "obj_ch03_03", done }],
  });
  assert.match(power[1].text, /상층 설비에 전력을 보내 류세온의 신뢰/);
  assert.equal(power[1].text.includes("대피소 규칙은 미정"), done === false);
}
// r267: an ending no record fully met names the card that settled each missing condition and the card that fills it.
const chapters: Record<string, any> = Object.fromEntries([1, 2, 3, 4, 5].map((num) => [`CH0${num}`, JSON.parse(fs.readFileSync(`private/content/data/chapters/ch0${num}.json`, "utf8"))]));
const evidence = "flag:part1_evidence_bundle_complete|flag:part1_hidden_evidence_ch05|campaign.P1.axis.record>=3";
const firstCards = {
  stats: { "route.truth": "silence" }, flags: { part1_evidence_ch01: true, part1_evidence_ch03: true },
  completedEvents: ["EV_CH05_DATA_ACCESS", "EV_CH05_DATA_ACCESS_OUTCOME_CH05_DATA_RECORD"],
};
const missed = endingMissedChoiceLines((id) => chapters[id], ["route.truth=truth", evidence], firstCards);
assert.equal(missed.length, 2);
assert.match(missed[0], /「공개 자료 접속」에서 「데이터를 저장하고 외부 공개를 막는다」 카드를 골라/);
assert.match(missed[0], /「인증값과 회랑 지도를 전면 송출한다」/);
assert.match(missed[1], /제2장 「백도형의 위조 장부」, 제4장 「의료 상자 분배」에서 빠졌습니다/);
assert.match(missed[1], /「하강 코어를 깨고 숨은 증거를 꺼낸다」/);
// Without a finished scene that explains the value nothing is guessed.
assert.deepEqual(endingMissedChoiceLines((id) => chapters[id], ["route.truth=truth"], { ...firstCards, completedEvents: [] }), []);
assert.deepEqual(endingMissedChoiceLines(() => null, ["route.truth=truth", evidence], firstCards), []);
// r268: one name per ending. The card, the briefing and the 「지금 이대로 끝나면」 line print the same string, and it carries the title the ending screen shows.
const matrix = chapters.CH05.ending_matrix;
const names = matrix.map((rule: any) => endingNameFor(matrix, rule.ending_id));
assert.equal(names[0], "진실 · 구조 · 우회 쪽 결말 「거울의 증언」");
assert.equal(names[4], "누적 부담 쪽 결말 「잿빛 탈출」");
assert.equal(new Set(names).size, 5);
matrix.forEach((rule: any, index: number) => assert.ok(names[index].endsWith(`「${rule.title}」`)));
const rescued = { stats: { "route.truth": "silence", "route.control": "bypass", "route.compassion": "rescue" }, flags: { ch05_kim_ara_alive: true } };
const settledAra = new Set(["ch05_kim_ara_alive"]);
assert.ok(closestEndingBriefingLine(matrix, rescued.stats, rescued.flags, [], settledAra)?.includes(`${names[0]} · 조건 3/5`));
assert.ok(endingIfEndedNowLine(matrix, rescued.stats, rescued.flags, [])?.includes(names[0]));
const vent = chapters.CH05.events.find((event: any) => event.event_id === "EV_CH05_COOLING_BREAK").choices[0];
const ventLine = choiceEndingShiftLine(matrix, { "route.truth": "truth", "route.control": "lock", "route.compassion": "pragmatic", "route.strain": 6 }, {}, [], vent.effects);
assert.ok(ventLine?.text.includes(`이대로 끝나면 ${names[3]} → `) || ventLine?.text.includes(`이대로 끝나면 ${names[1]} → `), ventLine?.text);
assert.doesNotMatch(ventLine!.text, /미발견/);
assert.match(routeMoveEndingLine(matrix, [{ key: "route.control", before: null, after: "lock" }], { "route.control": "lock" }, {}, []) ?? "", /^이 변화로 가까워진 결말: 「신호 수호자」, 「통제된 통로」$/);
// r268: the carry-over paragraph is drawn on the entry scene only, in every chapter whose data asks for it.
const carried = { "widget_state.route_summary": "연막을 치고 유리정원을 빠져나온 덕에 문정 진입은 조용했다." };
for (const id of ["CH02", "CH03", "CH04", "CH05"]) {
  const shown = chapters[id].events.filter((event: any) => resolveRouteSummary(event, carried)).map((event: any) => event.event_id);
  assert.deepEqual(shown, [`EV_${id}_ENTRY`]);
  assert.ok(chapters[id].events.filter((event: any) => event.presentation?.widget_overrides?.includes("route_summary")).length > 1, "the data still asks for more");
}
// r268: a stored 「Day 3 새벽: …」 line is drawn with the clock's notation; a 「Day」 inside a sentence is left alone.
assert.equal(strainDisplayName("Day 12 새벽: 이동 (+2시간)"), "D12 새벽: 이동 (+2시간)");
assert.equal(strainDisplayName("기록 Day 3 새벽"), "기록 Day 3 새벽");
// r268: a scene can tell that the 설정 panel is up, and is told once per change.
let told = 0;
const stop = subscribeSettingsPanel(() => { told += 1; });
setSettingsPanelOpen(true); setSettingsPanelOpen(true);
assert.equal(isSettingsPanelOpen(), true);
setSettingsPanelOpen(false); stop(); setSettingsPanelOpen(true); setSettingsPanelOpen(false);
assert.equal(told, 2);
console.log(missed.join("\n"));
console.log("unit_conditional_line_r254 PASS");
