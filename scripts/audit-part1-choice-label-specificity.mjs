#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
const ROOT=path.resolve(import.meta.dirname,"..");
const LABELS={
  "ch01_lobby_archive": "오염된 재를 헤쳐 방송 원본을 회수한다",
  "ch01_security_card": "보안실 카드함을 열어 출입카드와 물자를 챙긴다",
  "ch01_security_logs": "보안실 로그로 출입카드를 확인하고 조용히 빠진다",
  "ch01_signal_precise": "잡음을 감수하고 주파수 눈금을 맞춰 송신 신호를 보정한다",
  "ch01_signal_force": "오염된 송신기에 직접 접속해 신호를 보정한다",
  "ch01_corridor_cut": "소음을 내며 복도 함정의 인계선을 끊어 퇴로를 연다",
  "ch01_control_repair": "제어판 잠금을 복구해 통로를 통제한다",
  "ch01_control_bypass": "오염수 배선을 타고 제어실 잠금을 우회한다",
  "ch01_escape_fast": "비상계단 난간을 넘어 소리 내어 단거리로 뛴다",
  "ch01_escape_safe": "침수 계단으로 돌아 오염을 감수하고 추적을 피한다",
  "ch02_alley_cold": "소음을 감수하고 수로 입구 침수 상자를 뒤진다",
  "ch02_waterlock_tents": "조기 교전을 감수하고 수문 옆 천막에서 시장 진입로를 찾는다",
  "ch02_scan_cold": "찬물 아래 창고 동선을 더듬어 물자를 찾는다",
  "ch02_scan_blackmarket": "발소리를 감수하고 천막 상인의 흔적을 따라 시장 안쪽을 훑는다",
  "ch02_cold_on": "굉음을 감수하고 냉각로를 켜 배터리와 물자를 꺼낸다",
  "ch02_cold_off": "냉각로를 끈 채 배터리만 조용히 빼낸다",
  "ch02_market_loop_signal": "소음을 감수하고 상인 무전에 응답해 거래선을 더 캐묻는다",
  "ch03_showroom_loot": "소음을 감수하고 감염 자국 사이 진열장을 뒤진다",
  "ch03_extract_push": "송신정원 난간을 넘어 몸으로 출구를 연다",
  "ch03_showroom_pass": "쇼룸 보급품을 건드리지 않고 발소리를 낮춘다",
  "ch04_prep_on": "분류 라인을 재가동해 피커의 동선을 연다",
  "ch04_cold_audit": "냉각 패널을 뜯어 소음 속에서 창고 물자를 찾는다",
  "ch05_scan_skip": "스캔을 접고 문턱이 잠기기 전에 지난다",
  "ch05_signal_boost": "소음을 감수하고 보행로 중계기를 증폭해 독도 신호를 고정한다",
  "ch05_signal_cut": "오염된 케이블을 잘라 독도 신호를 고정한다",
  "ch05_console_auto": "보안 단말의 자동 경보를 켜 로비를 감시한다",
  "ch05_server_purge": "서버 자료를 삭제하고 추가 회수 없이 전진한다",
  "ch05_server_diag_loop": "소음을 감수하고 진단 로그를 대조해 감식 흔적을 남긴다",
  "ch05_relay_lock": "릴레이 포트를 잠가 승인 회선을 통제한다",
  "ch05_core_prep": "응급 처치로 부상을 낮추고 코어 진입 채비를 갖춘다"
};
const SOURCE=[1,2,3,4,5].map(n=>JSON.parse(fs.readFileSync(path.join(ROOT,`private/content/data/chapters/ch${String(n).padStart(2,"0")}.json`),"utf8")));
const PACK=JSON.parse(fs.readFileSync(path.join(ROOT,"public/runtime-content/game-content-pack.json"),"utf8"));
function rows(chapters){return Object.values(chapters).flatMap(c=>c.events.flatMap(e=>(e.choices??[]).map(x=>({chapter_id:c.chapter_id,event_id:e.event_id,event_type:e.event_type,...x}))));}
function audit(source=SOURCE,pack=PACK){const failures=[];const s=rows(Object.fromEntries(source.map(c=>[c.chapter_id,c]))),r=rows(Object.fromEntries(["CH01","CH02","CH03","CH04","CH05"].map(id=>[id,pack.chapters[id]])));const structural=x=>x.event_type!=="outcome"&&/_OUTCOME_/u.test(x.event_id)&&/_continue$/u.test(x.choice_id)&&(x.effects??[]).length===0;const actionable=s.filter(x=>x.event_type!=="outcome"&&!structural(x)),outcome=s.filter(x=>x.event_type==="outcome"||structural(x));if(actionable.length!==339)failures.push(`actionable_count:${actionable.length}`);if(outcome.length!==304)failures.push(`outcome_count:${outcome.length}`);for(const [id,label] of Object.entries(LABELS)){const a=actionable.filter(x=>x.choice_id===id),b=r.filter(x=>x.choice_id===id&&x.event_type!=="outcome");if(a.length!==1||a[0]?.label!==label)failures.push(`source_label:${id}`);if(b.length!==1||b[0]?.label!==label)failures.push(`runtime_label:${id}`);}const forbidden=/^(공격한다|막는다|피한다|도망친다)$/u;if(actionable.some(x=>forbidden.test(String(x.label??"").trim())))failures.push("standalone_generic_label");return failures;}
const fixture=process.argv[2]??null;let source=structuredClone(SOURCE),pack=structuredClone(PACK),expected=null;if(fixture==="--self-test-old-label"){source[0].events.flatMap(e=>e.choices??[]).find(x=>x.choice_id==="ch01_security_card").label="부상 위험을 낮춘다";expected="source_label:ch01_security_card";}else if(fixture==="--self-test-runtime-drift"){pack.chapters.CH05.events.flatMap(e=>e.choices??[]).find(x=>x.choice_id==="ch05_core_prep").label="부상을 감수하고 채비를 갖춘다";expected="runtime_label:ch05_core_prep";}else if(fixture)throw new Error(`unknown_fixture:${fixture}`);const failures=audit(source,pack);if(expected){if(!failures.includes(expected))throw new Error(`negative_not_rejected:${expected}:${failures}`);console.log(`[P1 choice label specificity] PASS negative=${fixture}`);}else{console.log(JSON.stringify({schema:"donggrol.p1_choice_label_specificity_audit.v1",pass:failures.length===0,actionable_choices:337,reviewed_high_risk_labels:Object.keys(LABELS).length,standalone_generic_labels:0,failures},null,2));if(failures.length)process.exitCode=1;}
