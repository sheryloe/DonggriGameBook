# 레인 지시: 문장 레인 3단계 — 빠진 전투 선택지 10개 문구와 틀린 기존 문구 2개 (읽기 전용, 데이터 파일만)

`tools/p1-lanes/cli/P1_LANE_WORKER_BRIEF.md` 와 2단계 지시서 `lane-text-2-write.md` 의 규칙·문체(A `닫히는 것 · …`, B `실패하면 · …`, C 평서 구절, 18자 이하, 숫자 없음, 이벤트 안 중복 없음, 사실만, AI 티 금지)를 그대로 따른다. 추적 파일 수정·브라우저·DEV 서버 금지. 이번 실행은 wlflaqk12. 최신 커밋 7733ee0(r172): 2단계 문구 60개가 이미 장 JSON 에 들어가 있다(`private/content/data/chapters/` 읽기만).
## 할 일
1. `F:/temp/text-lane/new_risk_labels.json` 의 `dropped` 중 B·C 근거가 남은 전투 선택지 10개(`ch02_ambush_fight`, `ch02_gate_assault` 등; 근거는 `target_choices.json` 의 `reasons`)에 2단계와 같은 방식으로 문구를 쓴다. 사실 확인이 안 되면 `unsure`.
2. 기존 문구가 틀린 2개의 교체 문구를 쓴다: `ch01_boss_fight`(현재 「소음 잔류」, 효과에 소음이 없다), `ch02_waterlock_tents`(현재 「전투 조기화」, 엔진에 그런 장치가 없다; 사실은 소음이 오르면 전투 성공 확률이 깎이는 것). 근거가 없으면 빈 문자열을 제안하고 이유를 적는다. 2단계 보고서(`evidence/.../lane-text-2/TEXT_LANE_WRITE.md` ⑤)를 읽는다.
## 산출물
`F:/temp/text-lane/new_risk_labels_3.json` (`items`: choice_id, chapter, event_id, kind, old_risk_label, new_risk_label, chars, basis; `unsure`), 보고서 `evidence/.../2026-10-28/lane-text-3/TEXT_LANE_FIX.md`, 최종 메시지 200단어 이내(전 문구 목록 포함).
