# 레인 지시: r181 릴리스 마무리 — 기한 재조정(행 44) 체인 (이미 편집된 작업 트리에서 검증 + 체인)

`tools/p1-lanes/cli/P1_LANE_WORKER_BRIEF.md` 를 끝까지 읽고 규칙을 따른다(커밋·푸시·삭제·production 배포 금지, `apps/`·`packages/` 새 파일 금지; 계정은 ksc0). 작업 폴더 `G:\Donggri_DevDrive\repos\DonggrolGameBook`, 브랜치 `p1/r129-release`, 최신 커밋 `ed21363`(r180). 시작 전에 이 저장소를 쓰는 다른 작업자·서버가 없는지 확인한다. 이번 릴리스 번호는 **r181**.
## 현재 작업 트리 (앱 세션이 이미 고쳐 둔 것 — 되돌리지 않는다)
사용자 결정(2026-10-28): 기한 재조정 승인, 설계 후보 C 를 일부만 채택(CH03 구조 17→33h, CH04 거래선 15→19h; **CH05 중계 14h 는 그대로** — 디스패치의 「Ara-first 중계 실패」 증인이 설계된 손실이라 26h 로 늘리면 깨진다).
- `apps/part1/src/utils/survival.ts`: `PART1_DEADLINES` 의 CH03 rescue 33, CH04 vendor 19 (승인 주석 한 줄 포함).
- 값 미러: `scripts/qa-part1-five-ending-dispatch.mjs`(CH03 33, CH04 19, 주석 「before 33 hours」), `tools/p1-lanes/measure/quest_chain_solver.mjs`, `tools/p1-lanes/measure/probe_deadline_agg.mjs`.
- `scripts/audit-part1-deadline-reach.mjs`: `MAX_SLACK` 12→20(CH03 최단 13h 대비 여유 20h 허용; 주석에 이유).
- `docs/ops/PART1_SEMANTIC_PATH_DISTRIBUTION_AUTHORITY.json`: v43 로 봉인 완료(`evidence/.../2026-10-28/lane-rules-r181/semantic-refresh-v43/*.apply-result.json` 에 `committed-verified`, 엔딩 [24,64,48,96,280] 불변). 이 파일을 다시 쓰지 않는다.
- 엔딩 5개 디스패치는 이미 이 값으로 5/5 통과했지만, 그 뒤 `MAX_SLACK` 스크립트와 v43 봉인이 바뀌었으므로 아래 4번에서 다시 돌린다.
## 할 일 (순서대로, 한 번에 하나)
1. `git diff --stat` 로 위 목록과 같은 변경인지만 확인한다(추가 변경 없음).
2. 가드 전 단계: `node F:/temp/text-lane/runguard.mjs > F:/temp/r181_guard.log 2>&1` 후 끝의 `FAILED:` 줄을 본다(content-guard 의 모든 서브 스텝을 돌리고 STEP-02·9500 은 제외한다). `bounded-state-reachability` 만 실패하면(낡은 디스패치) 4번 뒤에 다시 돈다. 그 밖의 실패는 고치지 말고 출력 그대로 보고한다.
3. `npm run -s typecheck:apps:read-only` 통과 확인.
4. QA 서버 `npx vite --config apps/part1/vite.config.ts --port 5181 --strictPort --host 127.0.0.1` 백그라운드 → `node scripts/qa-part1-five-ending-dispatch.mjs http://127.0.0.1:5181/` → `output/part1-five-ending-dispatch/*/result.json` 5개 모두 `"pass": true` 이고 수정 시각이 방금인지 확인 → QA 서버 종료. 실패하면 멈추고 `deadline_witnesses` 의 false 항목을 그대로 보고한다. 통과하면 2번을 한 번 더.
5. 증거 폴더 `G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/2026-10-28/lane-ui-r181/dispatch/` 에 결과 5개를 `<ENDING>.result.json` 으로 복사.
6. 체인: `P1_SKIP_PROMOTE=1 P1_LANE=lane-ui-r181 bash tools/local-tts-orchestrator/v2/b2_finalize.sh USER-20261028-P1-R181-RULES > F:/temp/r181_chain.log 2>&1` (약 15분, 백그라운드 실행 후 로그 끝을 읽는다). 성공 기준: 로그 끝에 `preview https://....donggrolgamebook.pages.dev`, `readback 19 / 19`, 증거 폴더 `content-guard.log` 끝 `exit=0`. STEP-02 가 `source_file_count_changed` 면 새 파일을 만든 것이다. Cloudflare 배포가 「non-interactive … CLOUDFLARE_API_TOKEN」 로 한 번 실패하면 같은 빌드 폴더로 `npx wrangler pages deploy "<build>" --project-name=donggrolgamebook --branch=preview-260914 --commit-dirty=true` 만 손으로 다시 하고 체인 스크립트의 readback `node -e` 블록을 같은 코드로 실행한다.
7. 체인 뒤 `docs/ops/PART1_AGENCY_OUTCOME_AUDIT.json|md`, `PART1_BOSS_LOCK_TEACHING_AUDIT.json|md`, `PART1_CH01_FIRST10_AUDIT.json|md`, `PART1_CONDITION_SAFETY_AUDIT.json|md`, `PART1_CHAPTER_QUALITY.json` 중 **generated_at 만 바뀐 파일**은 `git show HEAD:<경로> > <경로>`(Bash, 바이트 그대로)로 되돌린다. 봉인(`runtimeClosure.json`, STEP02 락, 미디어 인덱스, `PART1_9500_QUALITY_CONTRACT.json`, C12/C04, 의미 권위)의 변경은 둔다.
8. 배포본 검증: 체인이 만든 preview URL 로 `tools/p1-lanes/measure/driver.mjs` 375×812 자연 완주 1회(cfg 는 `F:/temp/rescore-r153/cfg_m375.json` 을 복사해 `url`·`name`=`r181_m375_prev`·`outRoot`=`F:/temp/r181-runs`). 기대: `ended: ending-reached`, `issues` 전부 0, `audio.errors` 0. 제3·제4장의 기한 안내 문구(「기한 33시간」/「기한 19시간」)가 실제 화면에 나왔는지 `steps.jsonl` 의 `hud` 필드에서 확인해 적는다.
## 하지 않는 것
위 목록 밖의 추적 파일 수정, 커밋·푸시·삭제·production 배포. 확인하지 않은 것을 했다고 쓰지 않는다.
## 산출물
최종 메시지(한글, 300단어 이내): 변경 확인, 가드 결과, 디스패치 5/5, 체인 결과(preview URL, readback, content-guard), 돌려놓은 파일, 배포본 완주 결과와 기한 문구, 이상한 점. 사용량은 러너가 찍는다.
## 멈춤 조건
산출물을 보고했을 때, 같은 이유로 두 번 실패했을 때(출력 그대로 보고), 한도에 닿았을 때(어디까지 했는지 적는다).
