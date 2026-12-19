# 레인 지시: 결과문 첫 문장 고치기 (행 23) 와 라벨 안 숫자 14개 (행 24) — 문구 데이터만 만든다(읽기 전용)

`tools/p1-lanes/cli/P1_LANE_WORKER_BRIEF.md` 규칙을 따른다. **추적 파일·`private/` 장 JSON 을 고치지 않는다**(앱 세션이 넣는다). 브라우저·DEV 서버 금지. 최신 커밋 929b8bb. 먼저 읽을 것: 설계 보고서 `evidence/DonggrolGameBook/2026-10-28/lane-result-text/RESULT_TEXT_PLAN.md`(행 23·24 구역), 메모리 `no-ai-sounding-sentences.md`, `part1-content-text-lane.md`. 사용자 승인(2026-10-28): 결과문·선택지 라벨은 음성 없는 문장이라 고쳐도 된다. **동결 대상은 건드리지 않는다**(보호 미리보기 48개, DIRECTOR98 요약, `docs/ops/PART1_TTS_DIALOGUE_LINE_LOCK.json` 의 음성 줄, 동결 3쌍).
## 작업 A (kbs0213 담당): 결과문 첫 문장 약 64개
1. 설계 보고서의 판정 규칙으로 「결과 본문 첫 문장이 선택 라벨의 동사·사물을 지명하지 않는」 쌍을 다시 뽑는다(`F:/temp/text-lane/` 에 스크립트). 동결 대상은 제외하고 목록(choice_id, 이벤트, 라벨, 현재 첫 문장)을 만든다. 90% 도달에 필요한 만큼(약 64개)만 고친다.
2. 각 쌍의 새 첫 문장을 쓴다: 라벨의 동사·사물을 그대로 지명하고, 효과가 실제로 일으킨 일(`effects`)과 모순되지 않는 구체적인 문장. 두 번째 문장 이후는 그대로 둔다. AI 티(대구·경구·여운) 금지, 새 숫자 금지(기존 숫자가 첫 문장에 있으면 유지). 사실 확인이 안 되면 `unsure`.
3. 산출: `F:/temp/text-lane/new_result_first_sentences.json`(items: event_id, field 경로(예: 결과 이벤트의 `text` 구조상 위치), old, new, basis; unsure; 확인한 현재 충족률과 적용 후 예상 충족률). 샘플 10개를 최종 메시지에 낸다.
## 작업 B (lhb0212 담당): 라벨 안 숫자 14개
`F:/temp/text-lane/count_tokens.mjs` 결과의 「라벨 안 숫자」 14개 선택지(`F:/temp/text-lane/` 의 출력 파일 참고)의 `label` 에서 숫자를 뺀 새 라벨을 쓴다(같은 뜻, 같은 동사·사물, 장소 이름처럼 숫자가 아닌 것(예 「B2」)은 그대로). 라벨은 다른 곳(결과문 첫 문장, 퀘스트 영수증, 테스트 핀)이 문자열로 참조할 수 있으므로 **각 라벨의 참조 위치를 `scripts/`·`apps/part1/src`·`private/` 에서 grep 해 목록**으로 남긴다. 산출: `F:/temp/text-lane/new_labels_no_digits.json`(items: choice_id, old, new, references[]), 최종 메시지에 14개 전부.
## 산출물
각자의 JSON 과 보고서 `evidence/DonggrolGameBook/2026-10-28/lane-result-text/WRITE_A.md` / `WRITE_B.md`(전 문구 표), 최종 메시지는 한글로 300단어 이내.
