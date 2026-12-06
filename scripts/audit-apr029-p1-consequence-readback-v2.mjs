import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const load = (id) => JSON.parse(fs.readFileSync(path.join(root, "private", "content", "data", "chapters", `${id.toLowerCase()}.json`), "utf8"));
const contracts = [
  ["CH01", "EV_CH01_EXTRACTION_PREP", "ch01_extract_salvage", "flag:ch01_exit_salvage", "CH02", "EV_CH02_ENTRY", "flag:ch01_exit_readback_salvage"],
  ["CH01", "EV_CH01_EXTRACTION_PREP", "ch01_extract_immediate", "flag:ch01_exit_immediate", "CH02", "EV_CH02_ENTRY", "flag:ch01_exit_readback_immediate"],
  ["CH02", "EV_CH02_EXTRACTION_PREP", "ch02_extract_sort", "flag:ch02_exit_supplies_sorted", "CH03", "EV_CH03_ENTRY", "flag:ch02_exit_readback_supplies"],
  ["CH02", "EV_CH02_EXTRACTION_PREP", "ch02_extract_run", "flag:ch02_exit_signal_first", "CH03", "EV_CH03_ENTRY", "flag:ch02_exit_readback_signal"],
  ["CH03", "EV_CH03_EXTRACTION_PRESSURE", "ch03_extract_smoke", "flag:ch03_exit_smoke", "CH04", "EV_CH04_ENTRY", "flag:ch03_exit_readback_smoke"],
  ["CH03", "EV_CH03_EXTRACTION_PRESSURE", "ch03_extract_push", "flag:ch03_exit_push", "CH04", "EV_CH04_ENTRY", "flag:ch03_exit_readback_push"],
  ["CH04", "EV_CH04_EXTRACTION_PREP", "ch04_extract_sort", "flag:ch04_medical_crates_first", "CH05", "EV_CH05_ENTRY", "flag:ch04_exit_readback_medical"],
  ["CH04", "EV_CH04_EXTRACTION_PREP", "ch04_extract_run", "flag:ch04_survivors_first", "CH05", "EV_CH05_ENTRY", "flag:ch04_exit_readback_survivors"]
];

function audit(chapters) {
  for (const [fromChapter, fromEvent, choiceId, sourceFlag, toChapter, toEvent, readbackFlag] of contracts) {
    const choice = chapters[fromChapter].events.find((event) => event.event_id === fromEvent)?.choices?.find((row) => row.choice_id === choiceId);
    assert.ok(choice, `${choiceId}: missing`);
    assert.equal(choice.effects.filter((effect) => effect.op === "set_flag" && effect.target === sourceFlag && effect.value === true).length, 1);
    const entry = chapters[toChapter].events.find((event) => event.event_id === toEvent);
    assert.ok(entry.presentation.widget_overrides.includes("route_summary"), `${toEvent}: route_summary must be visible`);
    const receipt = entry.on_enter_effects.find((effect) => effect.op === "set_flag" && effect.target === readbackFlag);
    const summary = entry.on_enter_effects.find((effect) => effect.op === "set_value" && effect.target === "widget_state.route_summary" && effect.meta?.if === sourceFlag);
    assert.equal(receipt?.meta?.if, sourceFlag, `${readbackFlag}: exact source condition required`);
    assert.equal(receipt?.value, true);
    assert.ok(typeof summary?.value === "string" && summary.value.length >= 35, `${readbackFlag}: substantive widget summary required`);
    const conditioned = entry.on_enter_effects.filter((effect) => effect.meta?.if === sourceFlag);
    assert.ok(conditioned.every((effect) => ["set_flag", "set_value"].includes(effect.op)), `${toEvent}: no stat reapplication`);
  }
}

const chapters = Object.fromEntries(["CH01", "CH02", "CH03", "CH04", "CH05"].map((id) => [id, load(id)]));
audit(chapters);
const negatives = [
  () => { const m=structuredClone(chapters);m.CH01.events.find((e)=>e.event_id==="EV_CH01_EXTRACTION_PREP").choices[0].effects=[];audit(m); },
  () => { const m=structuredClone(chapters);m.CH02.events.find((e)=>e.event_id==="EV_CH02_ENTRY").presentation.widget_overrides=[];audit(m); },
  () => { const m=structuredClone(chapters);m.CH03.events.find((e)=>e.event_id==="EV_CH03_ENTRY").on_enter_effects.find((e)=>e.target==="flag:ch02_exit_readback_supplies").meta.if="flag:wrong";audit(m); },
  () => { const m=structuredClone(chapters);m.CH04.events.find((e)=>e.event_id==="EV_CH04_ENTRY").on_enter_effects.find((e)=>e.target==="widget_state.route_summary").value="짧음";audit(m); },
  () => { const m=structuredClone(chapters);m.CH05.events.find((e)=>e.event_id==="EV_CH05_ENTRY").on_enter_effects.push({op:"add_stat",target:"route.strain",value:1,meta:{if:"flag:ch04_medical_crates_first"}});audit(m); }
];
let detected=0;for(const negative of negatives){try{negative();}catch{detected+=1;}}
assert.equal(detected,negatives.length);
console.log(`[apr029-p1-consequence-readback] PASS contracts=${contracts.length}/${contracts.length} destination-stat-reapplication=0 negative=${detected}/${negatives.length}`);
