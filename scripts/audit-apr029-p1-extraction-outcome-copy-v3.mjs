import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root=process.cwd();
const cases=[
 ["ch01","EV_CH01_AGENCY_OUTCOME_CH01_EXTRACT_SALVAGE",/잔존 물자/u,/철수 지연/u],
 ["ch01","EV_CH01_AGENCY_OUTCOME_CH01_EXTRACT_IMMEDIATE",/보급 포기/u,/소음 \+1/u],
 ["ch02","EV_CH02_EXTRACTION_PREP_OUTCOME_CH02_EXTRACT_SORT",/보급 묶음/u,/철수 순서 지연/u],
 ["ch02","EV_CH02_EXTRACTION_PREP_OUTCOME_CH02_EXTRACT_RUN",/구조 신호/u,/소음 \+1/u],
 ["ch03","EV_CH03_EXTRACTION_PRESSURE_OUTCOME_CH03_EXTRACT_SMOKE",/소음 -1/u,/방향 표식/u],
 ["ch03","EV_CH03_EXTRACTION_PRESSURE_OUTCOME_CH03_EXTRACT_PUSH",/부상 \+4/u,/운반 여유/u]
];
function load(id){return JSON.parse(fs.readFileSync(path.join(root,"private","content","data","chapters",`${id}.json`),"utf8"));}
function audit(chapters){
 for(const [chapter,eventId,gainPattern,costPattern] of cases){
  const event=chapters[chapter].events.find((row)=>row.event_id===eventId);assert.ok(event);
  const text=JSON.stringify({text:event.text,choice:event.choices[0]});
  assert.doesNotMatch(text,/CH0[1-3]-0\d+/u);
  assert.doesNotMatch(text,/선택 뒤 남은 현장 흔적|낮게 흔들리고 선택의 대가가 표식에 남았다/u);
  assert.match(text,gainPattern);assert.match(text,costPattern);
  assert.ok(event.text.summary.length>=35 && event.text.body.every((line)=>line.length>=35));
 }
}
const chapters={ch01:load("ch01"),ch02:load("ch02"),ch03:load("ch03")};audit(chapters);
const negatives=[
 ()=>{const m=structuredClone(chapters);m.ch01.events.find((e)=>e.event_id===cases[0][1]).text.summary="CH01-027 선택 뒤 남은 현장 흔적.";audit(m);},
 ()=>{const m=structuredClone(chapters);m.ch02.events.find((e)=>e.event_id===cases[3][1]).choices[0].risk_label="위험";audit(m);},
 ()=>{const m=structuredClone(chapters);m.ch03.events.find((e)=>e.event_id===cases[5][1]).text.body=["짧음"];audit(m);}
];
let detected=0;for(const negative of negatives){try{negative();}catch{detected+=1;}}assert.equal(detected,negatives.length);
console.log(`[apr029-p1-extraction-outcome-copy] PASS outcomes=${cases.length}/${cases.length} synthetic-copy=0 negative=${detected}/${negatives.length}`);
