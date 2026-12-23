// r254: the CH02 entry amplifier line is shown only when the record holds the amplifier.
// r277: route.control=bypass reads 「통제 회피」 on every screen (it read 「우회」, the same word as bypassing the line at the server hall); only that word changed in the expectations below.
import assert from "node:assert/strict";
import fs from "node:fs";
import { applyConditionalSceneLines, ch02Recovery, choiceCardLabel, CONDITIONAL_SCENE_LINES } from "../../../apps/part1/src/utils/deadlineEventPolicy";
import { choiceEndingShiftLine, closestEndingBriefingLine, endingIfEndedNowLine, endingMissedChoiceLines, endingNameFor, routeMoveEndingLine, settledFinalChapterFlags } from "../../../apps/part1/src/components/EndingCompass";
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
// r269 (Fable check M2·M3): two kinds of name. A list row with no record is named as r157 approved: route words while this browser has not seen the ending (no title), the title once it has.
// The ending a forecast or the ending screen points to (endingNameFor with the record) carries its title, after the route words of only the conditions that record meets.
const matrix = chapters.CH05.ending_matrix;
const seenStore: Record<string, string> = {};
(globalThis as any).localStorage = { getItem: (key: string) => seenStore[key] ?? null, setItem: (key: string, value: string) => { seenStore[key] = value; }, removeItem: (key: string) => { delete seenStore[key]; } };
const names = matrix.map((rule: any) => endingNameFor(matrix, rule.ending_id));
assert.deepEqual(names, ["진실 · 구조 · 통제 회피 쪽 결말", "진실 · 통제 유지 쪽 결말", "위조 · 통제 회피 · 침묵 쪽 결말", "통제 유지 · 침묵 쪽 결말", "누적 부담 쪽 결말"]);
matrix.forEach((rule: any, index: number) => assert.ok(!names[index].includes(rule.title), names[index]));
seenStore["donggri-part1-endings-seen-v1"] = JSON.stringify(matrix.map((rule: any) => rule.ending_id));
assert.deepEqual(matrix.map((rule: any) => endingNameFor(matrix, rule.ending_id)), matrix.map((rule: any) => `「${rule.title}」`));
assert.match(routeMoveEndingLine(matrix, [{ key: "route.control", before: null, after: "lock" }], { "route.control": "lock" }, {}, []) ?? "", /^이 변화로 가까워진 결말: 「신호 수호자」, 「통제된 통로」$/);
seenStore["donggri-part1-endings-seen-v1"] = "[]";
assert.equal(routeMoveEndingLine(matrix, [{ key: "route.control", before: null, after: "lock" }], { "route.control": "lock" }, {}, []), "이 변화로 가까워진 결말: 진실 · 통제 유지 쪽 결말, 통제 유지 · 침묵 쪽 결말");
// The pointed name: 「진실」 is not met here (the truth route is 「침묵」), so it is not in the name; with nothing met the title stands alone.
const rescued = { stats: { "route.truth": "silence", "route.control": "bypass", "route.compassion": "rescue" }, flags: { ch05_kim_ara_alive: true } };
const pointedMirror = endingNameFor(matrix, matrix[0].ending_id, { ...rescued, inventory: [] });
assert.equal(pointedMirror, "구조 · 통제 회피 쪽 결말 「거울의 증언」");
assert.equal(endingNameFor(matrix, matrix[0].ending_id, { stats: {}, flags: {}, inventory: [] }), "「거울의 증언」");
const settledAra = new Set(["ch05_kim_ara_alive"]);
assert.ok(closestEndingBriefingLine(matrix, rescued.stats, rescued.flags, [], settledAra)?.includes(`${pointedMirror} · 조건 3/5`));
assert.equal(endingIfEndedNowLine(matrix, rescued.stats, rescued.flags, [], settledAra), `지금 이대로 끝나면: ${pointedMirror} · 조건을 다 채운 결말이 없어 가장 가까운 결말로 정해짐`);
const vent = chapters.CH05.events.find((event: any) => event.event_id === "EV_CH05_COOLING_BREAK").choices[0];
const ventLine = choiceEndingShiftLine(matrix, { "route.truth": "truth", "route.control": "lock", "route.compassion": "pragmatic", "route.strain": 6 }, {}, [], vent.effects);
// r269 review: before the rescue scene the card says 「예상 결말」, because 「지금 이대로 끝나면」 on the briefing names another ending for the same record (「통제된 통로」). Once the scene is passed both say 「이대로 끝나면」.
assert.match(ventLine?.text ?? "", / · 예상 결말 진실 · 통제 유지 쪽 결말 「신호 수호자」 → 진실 · 통제 회피 쪽 결말 「거울의 증언」$/);
assert.doesNotMatch(ventLine!.text, /미발견|이대로 끝나면/);
assert.match(choiceEndingShiftLine(matrix, { "route.truth": "truth", "route.control": "lock", "route.strain": 6 }, { ch05_kim_ara_alive: true }, [], vent.effects, { settledFlags: settledAra })?.text ?? "", /이대로 끝나면 진실 · 통제 유지 쪽 결말 「신호 수호자」 → 진실 · 통제 회피 쪽 결말 「거울의 증언」 \(예상\)$/);
// r269 review: 「조건 충족」 is said only when every condition of that ending holds, 김아라 생존 included, whatever the rescue scene's state (every CH05 card, truth × control × strain × hidden evidence).
const finaleEvents = chapters.CH05.events as any[];
let fulfilledLines = 0;
for (const truth of ["truth", "silence"]) for (const control of ["lock", "bypass"]) for (const strain of [0, 7]) for (const hidden of [false, true]) for (const rescue of ["open", "waited", "alive"]) {
  const stats: Record<string, unknown> = { "route.truth": truth, "route.control": control, "route.compassion": "rescue", "route.underworld": "forge", "route.strain": strain };
  const flags: Record<string, boolean> = { ...(hidden ? { part1_hidden_evidence_ch05: true } : {}), ...(rescue === "alive" ? { ch05_kim_ara_alive: true } : {}) };
  const settled = settledFinalChapterFlags(matrix, finaleEvents, rescue === "open" ? [] : ["EV_CH05_KIM_ARA"], flags);
  for (const event of finaleEvents) for (const choice of (event.choices ?? []).length > 1 ? event.choices : []) {
    const line = choiceEndingShiftLine(matrix, stats, flags, [], choice.effects ?? [], { settledFlags: settled })?.text ?? "";
    if (!/「(?:거울의 증언|신호 수호자)」(?: \(조건 충족\)| 조건을 (?:계속 )?충족)$/u.test(line)) continue;
    fulfilledLines += 1;
    assert.ok(flags.ch05_kim_ara_alive || (choice.effects ?? []).some((effect: any) => effect.op === "set_flag" && effect.target === "flag:ch05_kim_ara_alive"), `${choice.choice_id} (${rescue}): ${line}`);
  }
}
assert.ok(fulfilledLines > 0);
// r269 review: at 하부 비상벙커 no road leads back to the rescue scene, so 김아라 생존 is decided there and the forecast is the ending the result screen gives. One step earlier (격리실, 서버홀) it is still open.
const skipped = { stats: { "route.truth": "truth", "route.control": "lock", "route.strain": 3 }, flags: {} as Record<string, boolean> };
const settledAt = (nodeId: string) => settledFinalChapterFlags(matrix, finaleEvents, ["EV_CH05_DATA_ACCESS"], skipped.flags, { nodes: chapters.CH05.nodes, nodeId });
for (const nodeId of ["PG-01", "PG-02", "PG-03", "PG-04", "PG-05", "PG-06"]) assert.equal(settledAt(nodeId).has("ch05_kim_ara_alive"), false, nodeId);
assert.equal(settledAt("PG-07").has("ch05_kim_ara_alive"), true);
assert.match(closestEndingBriefingLine(matrix, skipped.stats, skipped.flags, [], settledAt("PG-06")) ?? "", /「신호 수호자」/);
assert.match(closestEndingBriefingLine(matrix, skipped.stats, skipped.flags, [], settledAt("PG-07")) ?? "", /「통제된 통로」/);
// r269 (Fable check M1): at the chapter 5 briefing (no chapter 5 scene passed) the forecast leaves 김아라 생존 open, so every ending can be forecast.
// 324 records: four route axes (unset or one of three values), route.strain 0 or 7, the four chapter evidence flags or none. Before r269: 잿빛 탈출 228, 통제된 통로 72, 밀수 조류 24, the other two 0.
const forecastCount = new Map<string, number>();
let briefedRecords = 0;
const allEvidence = { part1_evidence_ch01: true, part1_evidence_ch02: true, part1_evidence_ch03: true, part1_evidence_ch04: true };
for (const truth of [undefined, "truth", "silence"]) for (const control of [undefined, "lock", "bypass"]) for (const compassion of [undefined, "rescue", "pragmatic"])
  for (const underworld of [undefined, "forge", "clean"]) for (const strain of [0, 7]) for (const evidenceHeld of [false, true]) {
    const stats: Record<string, unknown> = { "route.strain": strain };
    if (truth) stats["route.truth"] = truth;
    if (control) stats["route.control"] = control;
    if (compassion) stats["route.compassion"] = compassion;
    if (underworld) stats["route.underworld"] = underworld;
    const flags: Record<string, boolean> = evidenceHeld ? { ...allEvidence } : {};
    const settledAtStart = settledFinalChapterFlags(matrix, chapters.CH05.events, [], flags);
    const line = closestEndingBriefingLine(matrix, stats, flags, [], settledAtStart) ?? "";
    const title = matrix.find((rule: any) => line.includes(`「${rule.title}」`))?.title ?? "(none)";
    forecastCount.set(title, (forecastCount.get(title) ?? 0) + 1);
    briefedRecords += 1;
    // 「지금 이대로 끝나면」 keeps its meaning (the whole record, 김아라 not alive yet) and says that it is read before the rescue scene.
    assert.match(endingIfEndedNowLine(matrix, stats, flags, [], settledAtStart) ?? "", /^지금 이대로 끝나면\(김아라 구조 장면 전 기준\): /);
  }
assert.equal(briefedRecords, 324);
for (const rule of matrix) assert.ok((forecastCount.get(rule.title) ?? 0) > 0, `${rule.title} is never forecast: ${JSON.stringify(Object.fromEntries(forecastCount))}`);
assert.equal(forecastCount.get("(none)") ?? 0, 0);
console.log(`CH05 briefing forecast over 324 records: ${JSON.stringify(Object.fromEntries(forecastCount))}`);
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
