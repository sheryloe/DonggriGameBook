# 레인 지시: 행 24·29 기준 재해석과 최소 구현안 (읽기 전용, 보고서만)

`tools/p1-lanes/cli/P1_LANE_WORKER_BRIEF.md` 규칙을 따른다(이번 실행은 kbs0213). **추적 파일 수정·브라우저·DEV 서버 금지**(다른 작업자가 배포본을 측정 중). 최신 커밋 17f3616. 읽을 것: 채점표 `evidence/DonggrolGameBook/2026-09-16/gamer-review-r16/GAMER_SCORECARD_100.r176-absolute-20261028.md` 의 행 24·26·29 상세와 「새 결함」, 기준표 `evidence/.../2026-10-21/P1_ROW_95_CRITERIA.md` 의 같은 행, `F:/temp/text-lane/target_choices.json`·`new_risk_labels*.json`·`count_tokens.mjs` 출력, 메모리 `no-ai-sounding-sentences.md`.
## 질문
행 29 는 「실패할 수 있는 선택지마다 카드에 『실패하면』 줄」 「비어 있는 risk_label 0」(95점), 행 24 는 「선택 카드 기본 노출 숫자 토큰 4개 이하」 「라벨 문장 안 숫자 0」이다. 지금 r176 채점에서 둘 다 70점이다.
1. **행 29**: 채점자가 센 분모(「실패할 수 있는 선택지」)가 무엇이고 지금 몇 개가 충족인지 채점표 근거(측정 스크립트·표본)로 재현한다. 「비어 있는 risk_label 0」이 정말 전체 643개를 뜻하는지, 아니면 실패할 수 있는 선택지만인지 기준표 문장을 근거로 해석한다. 남은 미충족을 **종류별로**(전투인데 문구 없음, 이미 문구가 있지만 「실패하면」로 시작하지 않음, 실패 가능성이 없는 단순 이어가기)로 나누고 개수를 적는다. 가장 적은 작업으로 조건을 채우는 안(예: 「실패하면」 머리말을 이미 문구가 있는 B 에 붙이기, 남은 B 몇 개 쓰기)을 낸다. 사실이 아닌 문구를 만들어야 하는 안은 쓰지 않는다.
2. **행 24**: 4개 초과 카드가 지금 몇 개인지(`count_tokens.mjs` 재실행; r174 로 「+N 상세」 → 「상세」, r175 로 라벨 숫자 9개 제거 뒤) 재현하고, 남은 카드를 줄이는 UI 안을 낸다(예: 계산 칩과 겹치는 authored 숫자 칩 제거, 숫자 토큰 정의 확인). 장 JSON 수정이 필요한 것과 UI 만으로 되는 것을 나눈다.
## 산출물
`evidence/DonggrolGameBook/2026-10-28/lane-criteria-reread/CRITERIA_24_29.md`(**저장소 최상위가 아니라 `G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/2026-10-28/lane-criteria-reread/`**) 와 최종 메시지(한글 300단어 이내: 개수표, 추천안, 위험).
