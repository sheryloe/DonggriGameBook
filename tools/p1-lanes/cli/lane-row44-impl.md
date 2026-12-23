# 레인 지시: 릴리스 r187 — 행 44 기한 실패 줄이기 (제3장 구조 사건 이동 + 설계된 손실 해석) (구현 + 체인 + 검증)

`tools/p1-lanes/cli/P1_LANE_WORKER_BRIEF.md` 를 끝까지 읽고 규칙을 따른다. **금지 추가:** 파일 삭제(`rm` 포함; 임시 파일은 `F:/temp` 에 둔다), **프로세스를 이름으로 종료하지 말 것**(다른 프로젝트의 vite 가 5391 포트에 있다). 서버는 네가 띄운 것만 `Get-NetTCPConnection -LocalPort 5173,5181` 의 PID 로 끈다. 커밋·푸시·production 배포 금지, `apps/`·`packages/` 새 파일 금지. 이번 실행은 wlflaqk12(Sonnet 5.5). 작업 폴더 `G:\Donggri_DevDrive\repos\DonggrolGameBook`, 브랜치 `p1/r129-release`, 최신 커밋 `12a1b8a`(r186). 릴리스 **r187**. 보고는 한글.
## 읽을 것
- 1단계 보고서 `G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/2026-10-29/lane-step1/STEP1_REPORT.md` 의 행 44 절(원인·해결안 A/B/D·추천 B+D)과 플랜 `.../lane-plan-460/PLAN_460.md` 4.1, 설계 `.../2026-10-28/lane-row44/ROW44_PLAN.md`, 채점표 `.../2026-09-16/gamer-review-r16/GAMER_SCORECARD_100.r181-absolute-20261028.md` 행 44·45·46·10·29.
- 메모리 `part1-content-text-lane.md`(장 JSON 배포 순서), `part1-count-pins-inventory.md`(고정 지점), `part1-r149-r154-absolute-rescore.md`(r175~r184 파이프라인 요약: `pa.mjs` 로 closure·C12/C04·전투 보상, 측정 핀은 백업으로 옛 값 재현 후 재고정, 의미 권위 v44 이후 복사 스크립트 `evidence/.../2026-10-29/lane-text-r184/semantic-refresh-v44/`, 가드 `F:/temp/text-lane/runguard.mjs`).
## 사용자 결정 (2026-10-29)
행 44 기한 재조정 승인. 이미 r181 로 CH03 구조 17→33h, CH04 거래선 15→19h 가 들어갔다(CH05 중계 14h 는 설계된 손실로 유지). 이번에 **제3장 구조 사건을 상층 노드(JS-06)로 옮겨**(B안) 33h 안에 닿게 한다. D안 해석(설계된 손실 제외)은 채점 해석이라 코드 변경이 아니다.
## 할 일
1. 1단계 보고서가 짚은 `ch03.json` 의 네 곳(구조 사건 `EV_CH03_RESCUE_DETOUR` 의 노드 id·진입 조건·보스 직행 경로·「불빛을 끈다」 선택지로 구조 사건이 닫히는 곳)을 읽고 **정확히 무엇을 어떻게 바꾸는지** 먼저 표로 적는다(변경 필드 경로·현재값→새값). 음성 있는 줄(`scene_blocks` 의 `lines`, `docs/ops/PART1_TTS_TEXT_LOCK.json`·`PART1_TTS_DIALOGUE_LINE_LOCK.json`)은 바꾸지 않는다. 노드 id·이벤트 id·choice_id 는 바꾸지 않고(기존 JSON ID 변경 금지), 이벤트가 걸린 `node_id`·조건·지도 연결만 바꾼다. 같은 변경이 지도 화면(노드 위치·연결선)에서 겹침·끊김을 만들지 않는지 확인한다.
2. 정적 검증: `node scripts/audit-part1-deadline-reach.mjs`(새 최단 도달 시간과 기한 33h 여유), `tools/p1-lanes/measure/quest_chain_solver.mjs` 로 구조 의뢰가 모든 경로(보스 직행 포함)에서 닿을 수 있는지, `node scripts/qa-part1-five-ending-dispatch.mjs` 5/5.
3. 반영 순서(`part1-content-text-lane.md`): 장 JSON 수정(`json.dumps(d, ensure_ascii=False, indent=2)+"\n"` 왕복, 원본 사본은 `F:/temp/r187/before/`) → `npm run private:export` → `pa.mjs` 로 runtime closure·C12/C04·전투 보상 → 가드(`runguard.mjs`)가 알려 주는 **측정 핀**(choice-resource current/prior, encounter-copy digest, outcome-presentation 투영 등)은 수정 전 백업으로 옛 값이 재현되는지 확인한 뒤 새 값으로 → 의미 권위 v45(v44 스크립트 복사, refresh_reason 에 이유; 엔딩 비율 [24,64,48,96,280] 이 달라지면 멈추고 보고) → 디스패치 → 체인(브리프 3~7번; 증거 `.../2026-10-29/lane-ui-r187/dispatch/`, `P1_SKIP_PROMOTE=1 P1_LANE=lane-ui-r187 bash tools/local-tts-orchestrator/v2/b2_finalize.sh USER-20261029-P1-R187-RULES`).
4. 효과 측정: 배포본 자연 완주 3판 이상(전략 first/second 섞기; `tools/p1-lanes/measure/driver.mjs`, cfg 는 `F:/temp/rescore-r153/cfg_m375.json` 복사, outRoot `F:/temp/r187-runs`)에서 판당 기한 실패 수와 제3장 구조 의뢰 결과를 r181 재채점(판당 2·3·3·2건, 구조 4/4 실패)과 비교해 적는다. 실패가 줄지 않으면 이유를 숫자로 적고 멈춘다(추측으로 더 고치지 않는다).
## 하지 않는 것
ID 변경, 음성 줄 변경, 엔딩 분포 변경, 새 그림, 커밋·푸시·production 배포.
## 산출물
최종 메시지(한글 450단어 이내): 변경표, 정적 검증 결과, 핀·의미 권위, 체인 결과(preview URL, readback, content-guard), 효과 측정(전후), 이상한 점, 돌려놓은 파일.
## 멈춤 조건
산출물을 보고했을 때, 같은 이유로 두 번 실패했을 때(출력 그대로 보고), 엔딩 분포가 바뀌었을 때, 한도에 닿았을 때(어디까지 했는지 적는다).
