# 레인 지시: 플랜 3단계 릴리스 r183 — 결과·결말·전투 (구현 + 체인 + 검증)

`tools/p1-lanes/cli/P1_LANE_WORKER_BRIEF.md` 를 끝까지 읽고 규칙을 따른다(커밋·푸시·삭제(`rm` 포함; 임시 파일도 지우지 말고 `F:/temp` 에 둔다)·production 배포 금지, `apps/`·`packages/` 새 파일 금지; 이번 실행은 kbs0213, Sonnet 5.5). 작업 폴더 `G:\Donggri_DevDrive\repos\DonggrolGameBook`, 브랜치 `p1/r129-release`, 최신 커밋은 `git log --oneline -1`(r182 `4d9e3c9`). 다른 작업자가 읽기 전용(문구 데이터·보고서)으로만 일하니 DEV(5173)·QA(5181) 서버는 네가 쓴다. 릴리스 번호 **r183**. 보고는 한글.
## 읽을 것
`G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/2026-10-29/lane-plan-460/PLAN_460.md` 2절 (가)표의 결과·결말·전투 행들과 3절 3단계(결말 버튼 4→3, 정산 타일, 전투 숫자 칩, 첫 화면 카드 3장), 채점표 `.../2026-09-16/gamer-review-r16/GAMER_SCORECARD_100.r181-absolute-20261028.md` 의 해당 행 원자와 새 결함(결말 CTA 4개·「다시 듣기」, 375 결말 화면 3,146px, 위험 칩으로 커진 카드 높이, 375 첫 교전에서 카드 3장이 안 보이는 경우), 메모리 `part1-r149-r154-absolute-rescore.md`(함정: `!important` 가 먼저 먹는 index.css, 375/360/1280 측정, 접힘 폴드).
## 사용자 결정 (2026-10-29)
플랜 8단계 진행 승인. 구조·배치 변경 허용. **음성이 있는 대사·내레이션 본문은 고치지 않는다**(재녹음 없음). 새 그림·새 녹음 없음.
## 할 일
플랜 3단계 목록을 순서대로 구현한다(결말 화면 CTA 4→3개로 줄이고 모든 CTA 가 화면 변화를 일으키게, 장 결과 정산 타일 정리, 전투 카드 숫자 칩 줄이기, 375 첫 교전 카드 3장 보이기). 항목마다 **전후 측정값**(375·360·1280)을 적고, 플랜의 기대와 다르면 그렇다고 적는다. 각 변경이 기존 사용자 결정과 충돌하지 않는지 확인한다(예: 「다시 듣기」는 r168 에서 「듣는 중…」 피드백이 들어갔다; 「최종 기록 전체 보기」 폴드 동작 유지; 위험 칩 「주의」 라벨 유지).
타입 검사, DEV 375 자연 완주 1회(`driver.mjs`, outRoot `F:/temp/r183-runs`), 릴리스 체인(브리프 3~7번 그대로: QA 서버 5181 → 엔딩 5개 디스패치(수정 시각 확인) → 증거 `.../2026-10-29/lane-ui-r183/dispatch/` → `P1_SKIP_PROMOTE=1 P1_LANE=lane-ui-r183 bash tools/local-tts-orchestrator/v2/b2_finalize.sh USER-20261029-P1-R183-UI` → generated_at 만 바뀐 AUDIT·`PART1_CHAPTER_QUALITY.json` 은 `git show HEAD:<경로> > <경로>` 로 복원), 배포본 375·1280 자연 완주. 장 JSON 을 바꾸면 안 된다(이 단계는 화면 코드·CSS 만).
## 산출물
최종 메시지(한글 400단어 이내): 변경 파일, 항목별 전후 측정값, 체인 결과(preview URL, readback, content-guard), 배포본 완주, 이상한 점, 돌려놓은 파일.
## 멈춤 조건
산출물을 보고했을 때, 같은 이유로 두 번 실패했을 때(출력 그대로 보고), 한도에 닿았을 때(어디까지 했는지 적는다).
