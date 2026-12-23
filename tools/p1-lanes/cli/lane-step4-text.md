# 레인 지시: 플랜 4단계 — 음성 없는 문장 문구 작성 (읽기 전용, 데이터 파일만)

`tools/p1-lanes/cli/P1_LANE_WORKER_BRIEF.md` 규칙을 따른다(이번 실행은 lhb0212). **추적 파일·`private/` 수정 금지, 브라우저·DEV 서버 금지, 파일 삭제(`rm`) 금지.** 보고는 한글. 최신 커밋 `4d9e3c9`. 먼저 읽을 것: `.../2026-10-29/lane-plan-460/PLAN_460.md` 2절 (가)표의 문장 행과 3절 4단계(도입·이음새·「닫히는 것」·「실패하면」·라벨 22자), 채점표 `.../GAMER_SCORECARD_100.r181-absolute-20261028.md` 의 해당 행 원자(행 12·14·18·22·23·26 등), 메모리 `no-ai-sounding-sentences.md`·`part1-content-text-lane.md`, 이전 문장 레인 산출물 `F:/temp/text-lane/` (분류·문구 규칙과 검사 스크립트).
## 사용자 결정 (2026-10-29)
플랜 진행 승인. 음성 없는 문장(선택지 라벨·결과문·장 요약·목표·힌트·UI 문구)은 수정 허용. **음성이 있는 줄(대사·내레이션 `scene_blocks` 의 `lines`)과 음성 잠금 파일(`docs/ops/PART1_TTS_TEXT_LOCK.json`, `PART1_TTS_DIALOGUE_LINE_LOCK.json`)에 묶인 문장은 절대 바꾸지 않는다.**
## 할 일
플랜 4단계 목록의 행마다: (1) 미충족 원자와 센 방법을 재현하고(조건 원문, 개수), (2) 고칠 문장 목록을 코드로 뽑고(음성 잠금과의 교집합 0 확인), (3) 새 문구를 쓴다 — 구체적인 사물·행동, 대구·경구·여운 마무리·「아니라」 금지, 새 숫자 금지, 선택지 라벨은 22자 이하, 사실은 엔진(`effects`·`conditions`)과 장면에서 확인된 것만. 확인이 안 되면 `unsure`. (4) 행 24 의 「B2」 라벨 5개(`ch03_basement_neutral_continue`, `ch03_cache_open_continue`, `ch03_cache_open`, `ch03_cache_skip`, `ch03_service_clear`; 사용자 승인: 「B2 주차장」→「지하 주차장」식 표기 변경)는 장소 이름이 다른 필드·테스트·퀘스트 영수증에서 어떻게 쓰이는지 grep 으로 참조 목록을 먼저 만들고 안전한 새 라벨 5개를 쓴다.
## 산출물
`F:/temp/step4/new_texts.json`(items: id, 위치(파일·event_id·필드 경로), old, new, 근거, 음성 잠금 교집합 여부; unsure; 행별 현재 충족률과 적용 후 예상), 보고서 `G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/2026-10-29/lane-step4/STEP4_TEXT.md`(저장소 최상위 아님: 전 문구 표), 최종 메시지(한글 400단어 이내: 행별 개수·샘플 10개·위험).
## 멈춤 조건
산출물을 만들었을 때, 같은 이유로 두 번 막혔을 때, 한도에 닿았을 때(어디까지 했는지 적고 그때까지의 JSON 저장).
