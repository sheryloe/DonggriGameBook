import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root=process.cwd();
const cases=[
 {chapter:"ch01",eventId:"EV_CH01_AGENCY_OUTCOME_CH01_EXTRACT_SALVAGE",gain:"잔존 물자 확보",cost:"철수 지연",risk:"다음 관문 압박"},
 {chapter:"ch01",eventId:"EV_CH01_AGENCY_OUTCOME_CH01_EXTRACT_IMMEDIATE",gain:"즉시 이탈",cost:"보급 포기",risk:"소음 +1"},
 {chapter:"ch02",eventId:"EV_CH02_EXTRACTION_PREP_OUTCOME_CH02_EXTRACT_SORT",gain:"보급 묶음 확보",cost:"철수 순서 지연",risk:"수위 상승 전 이동"},
 {chapter:"ch02",eventId:"EV_CH02_EXTRACTION_PREP_OUTCOME_CH02_EXTRACT_RUN",gain:"구조 신호 우선",cost:"보급 포기",risk:"소음 +1"},
 {chapter:"ch03",eventId:"EV_CH03_EXTRACTION_PRESSURE_OUTCOME_CH03_EXTRACT_SMOKE",gain:"소음 -1",cost:"방향 표식 흐림",risk:"다음 배분 판단 지연"},
 {chapter:"ch03",eventId:"EV_CH03_EXTRACTION_PRESSURE_OUTCOME_CH03_EXTRACT_PUSH",gain:"즉시 이탈",cost:"부상 +4",risk:"운반 여유 감소"}
];
const load=(id)=>JSON.parse(fs.readFileSync(path.join(root,"private","content","data","chapters",`${id}.json`),"utf8"));
function audit(chapters){
 for(const row of cases){
  const event=chapters[row.chapter].events.find((entry)=>entry.event_id===row.eventId);assert.ok(event);
  const choice=event.choices[0];assert.equal(event.choices.length,1);
  const text=JSON.stringify({text:event.text,choice});
  assert.doesNotMatch(text,/CH0[1-3]-0\d+/u);
  assert.doesNotMatch(text,/선택 뒤 남은 현장 흔적|낮게 흔들리고 선택의 대가가 표식에 남았다/u);
  assert.equal(choice.gain_label,row.gain);assert.equal(choice.cost_label,row.cost);assert.equal(choice.risk_label,row.risk);
  assert.match(text,new RegExp(row.gain.replace(/[.*+?^${}()|[\]\\]/gu,"\\$&"),"u"));
  assert.match(text,new RegExp(row.cost.replace(/[.*+?^${}()|[\]\\]/gu,"\\$&"),"u"));
  assert.match(text,new RegExp(row.risk.replace(/[.*+?^${}()|[\]\\]/gu,"\\$&"),"u"));
  assert.ok(event.text.summary.length>=35 && event.text.body.every((line)=>line.length>=35));
 }
}
const chapters={ch01:load("ch01"),ch02:load("ch02"),ch03:load("ch03")};audit(chapters);
const negatives=[
 ()=>{const m=structuredClone(chapters);m.ch01.events.find((e)=>e.event_id===cases[0].eventId).text.summary="CH01-027 선택 뒤 남은 현장 흔적.";audit(m);},
 ()=>{const m=structuredClone(chapters);m.ch02.events.find((e)=>e.event_id===cases[3].eventId).choices[0].risk_label="위험";audit(m);},
 ()=>{const m=structuredClone(chapters);m.ch03.events.find((e)=>e.event_id===cases[5].eventId).text.body=["짧음"];audit(m);}
];
let detected=0;for(const negative of negatives){try{negative();}catch{detected+=1;}}assert.equal(detected,negatives.length);
console.log(`[apr029-p1-extraction-outcome-copy] PASS outcomes=${cases.length}/${cases.length} synthetic-copy=0 exact-choice-fields=18/18 negative=${detected}/${negatives.length}`);
