# 레인 지시: 플랜 6단계 릴리스 r186 — 이벤트 카드·본문 (구현 + 체인 + 검증)

`tools/p1-lanes/cli/P1_LANE_WORKER_BRIEF.md` 를 끝까지 읽고 규칙을 따른다(커밋·푸시·삭제(`rm` 포함; 임시 파일은 `F:/temp` 에 둔다)·production 배포 금지, `apps/`·`packages/` 새 파일 금지; 이번 실행은 kbs0213, Sonnet 5.5). 작업 폴더 `G:\Donggri_DevDrive\repos\DonggrolGameBook`, 브랜치 `p1/r129-release`, 최신 커밋 `0d6b4c1`(r185). 다른 작업자가 없으니 DEV(5173)·QA(5181) 서버는 네가 쓴다. 릴리스 번호 **r186**. 보고는 한글.
## 읽을 것
`G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/2026-10-29/lane-plan-460/PLAN_460.md` 2절 (가)표의 이벤트 화면 행(행 65·68·24·22 등)과 3절 6단계, 채점표 `.../2026-09-16/gamer-review-r16/GAMER_SCORECARD_100.r181-absolute-20261028.md` 의 해당 원자(375 이벤트 문서 2,500px 이하, 본문 시작이 첫 화면 y 300px 안, 카드 높이, 숫자 토큰), 메모리 `part1-r149-r154-absolute-rescore.md`.
## 사용자 결정 (2026-10-29) — 중요한 제약
- 행 24: **「미리보기 문장에 숫자가 있으면 접어 두는」 (b)안은 사용자가 하지 않기로 했다.** 카드의 행동 문장(미리보기 첫 문장)을 숨기지 않는다. 허용된 것은 「+N 상세」→「상세」(r174 완료)와 라벨 안 숫자 수정(r184 완료).
- 이벤트 화면 높이(행 65·68)는 줄이되 **본문(음성 있는 대사·내레이션)의 글자·순서는 바꾸지 않는다.** 장 JSON 을 바꾸지 않는다(화면 코드·CSS 만). 위험 칩 「주의」, 첫 탭 처리(r165), 「건너뛰기」 동작은 유지한다.
## 할 일
플랜 6단계 중 사용자 제약에 걸리지 않는 항목을 구현한다: 375 이벤트 문서 2,775px → 2,500px 이하(가장 큰 이벤트 `EV_CH03_ENTRY` 계열 기준; 접히는 블록·간격·패딩·카드 간격·「이 선택이 남기는 것」 줄 등 시각 요소만), 본문 시작 y 300px 안, 카드 높이(위험 칩으로 늘어난 평균 +19px 되돌리는 방법; 단 칩은 숨기지 않는다). 항목마다 전후 측정값(375·360·1280; 이벤트 높이는 `F:/temp/r166-runs/r167_m375_dev2/event_tall_*.json` 방식 덤프나 `tools/p1-lanes/measure/probe_event_page.mjs` 류로 같은 이벤트를 비교)을 적는다. 타입 검사, DEV 375 자연 완주 1회(`driver.mjs`, outRoot `F:/temp/r186-runs`), 릴리스 체인(브리프 3~7번; 증거 `.../2026-10-29/lane-ui-r186/dispatch/`, `P1_SKIP_PROMOTE=1 P1_LANE=lane-ui-r186 bash tools/local-tts-orchestrator/v2/b2_finalize.sh USER-20261029-P1-R186-UI`; generated_at 만 바뀐 AUDIT 는 `git show HEAD:<경로> > <경로>` 로 복원, 봉인 파일 변경과 `PART1_CHAPTER_QUALITY.json` 의 실제 수치 변화는 그대로 둔다), 배포본 375·1280 자연 완주.
## 산출물
최종 메시지(한글 400단어 이내): 변경 파일, 항목별 전후 측정값, 체인 결과, 배포본 완주, 구현하지 않은 항목과 이유, 이상한 점, 돌려놓은 파일.
## 멈춤 조건
산출물을 보고했을 때, 같은 이유로 두 번 실패했을 때(출력 그대로 보고), 한도에 닿았을 때(어디까지 했는지 적는다).
