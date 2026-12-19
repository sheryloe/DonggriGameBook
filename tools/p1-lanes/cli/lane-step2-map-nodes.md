# 레인 지시: 플랜 2단계 릴리스 r182 — 지도·노드 (구현 + 체인 + 검증)

`tools/p1-lanes/cli/P1_LANE_WORKER_BRIEF.md` 를 끝까지 읽고 규칙을 따른다(커밋·푸시·삭제·production 배포 금지, `apps/`·`packages/` 새 파일 금지; 이번 실행은 wlflaqk12, Sonnet 5.5). 작업 폴더 `G:\Donggri_DevDrive\repos\DonggrolGameBook`, 브랜치 `p1/r129-release`, 최신 커밋은 `git log --oneline -1`. 다른 작업자가 **읽기 전용으로 배포본**을 측정 중이니 DEV(5173)·QA(5181) 서버는 네가 쓴다. 이번 릴리스 번호는 **r182**. 보고는 한글.
## 읽을 것
`evidence/DonggrolGameBook/2026-10-29/lane-plan-460/PLAN_460.md` 2절 (가)표에서 지도·노드 행(48·49·82·89·90 등)과 3절 2단계, 4.3, 채점표 `.../GAMER_SCORECARD_100.r181-absolute-20261028.md` 의 해당 행 원자, 메모리 `part1-art-overrides-derivative.md`·`part1-media-two-public-roots.md`·`part1-r149-r154-absolute-rescore.md`.
## 사용자 결정 (2026-10-29)
플랜 8단계 진행 승인. 이미지·음성 자산은 「완료」(새 그림 생성·재녹음 없음, 비파괴 후처리만). 이 단계는 **그림 파일을 새로 만들지 않고, 이미 있는 그림으로 노드 배정을 바꾸거나 표시 쪽(밝기·문장)을 고친다.**
## 할 일 (플랜 2단계 요지: 지도·노드)
1. 노드 썸네일이 동점일 때 알파벳순으로 뽑혀 같은 그림이 중복 배정되는 원인을 코드에서 찾아(썸네일 선택 로직), 중복이 생기지 않게 고친다. 이미 있는 그림 중 노드와 맞는 것으로 재배정하는 규칙(예: NR-06 배수문 그림 활용)을 플랜대로 구현한다. 배정 표(노드 id → 그림)를 데이터(기존 art overrides 구조; 파생본·미디어 closure·도구 잠금까지 한 레인: 메모리 `part1-art-overrides-derivative.md`)로 바꿀 때 절차를 따른다.
2. 잠긴 노드 썸네일 밝기와 잠김 안내 문장 3줄을 플랜 대로 맞춘다.
3. 행별 원자(채점표)가 실제로 충족되는지 측정한다: 중복 배정 0, 잠긴 노드 밝기 값, 375·1280 지도 화면 겹침·잘림 0(`tools/p1-lanes/measure/probe_thumbs_pix.mjs`·`thumbs_stats.py`(python -X utf8), `driver_scan.mjs`).
4. 타입 검사, DEV 서버 375 자연 완주 1회(`driver.mjs`, outRoot `F:/temp/r182-runs`; ending-reached·오류 0), 릴리스 체인(브리프 3~7번: QA 서버 5181 → 엔딩 5개 디스패치(수정 시각 확인) → 증거 `.../2026-10-29/lane-ui-r182/dispatch/` → `P1_SKIP_PROMOTE=1 P1_LANE=lane-ui-r182 bash tools/local-tts-orchestrator/v2/b2_finalize.sh USER-20261029-P1-R182-UI` → generated_at 만 바뀐 `docs/ops/*AUDIT*`·`PART1_CHAPTER_QUALITY.json` 은 `git show HEAD:<경로> > <경로>` 로 복원, 봉인 파일 변경은 둔다), 배포본 375·1280 완주(`outRoot F:/temp/r182-runs`).
## 하지 않는 것
새 그림 생성, 원본 그림 변경·삭제, 장 JSON 본문 변경, 커밋·푸시·production 배포.
## 산출물
최종 메시지(한글 400단어 이내): 변경 파일, 노드 배정표 전후, 원자별 측정값 전후, 체인 결과(preview URL, readback, content-guard), 배포본 완주, 이상한 점, 돌려놓은 파일.
## 멈춤 조건
산출물을 보고했을 때, 같은 이유로 두 번 실패했을 때(출력 그대로 보고), 한도에 닿았을 때(어디까지 했는지 적는다).
