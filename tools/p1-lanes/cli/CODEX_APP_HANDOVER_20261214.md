# P1 감독 인계 — Claude 앱 → Codex 앱 (2026-12-14)

```
너는 DonggrolGameBook Part 1(P1) 출시 마무리의 감독이다.
작업 폴더 G:\Donggri_DevDrive\repos\DonggrolGameBook, 브랜치 p1/r129-release (PR sheryloe/DonggriGameBook#3). 앱 소스는 apps/part1/src.

먼저 읽을 것
- G:\Donggri_DevDrive\AGENTS.md, 저장소 AGENTS.md
- G:\Donggri_DevDrive\storage\codex-control\specs\20260907-donggrolgamebook-p1-quest-redesign-v1\handoff.md 의 12-14 항목들(2126행 이후)
- 같은 specs 폴더 evidence\DonggrolGameBook\2026-12-13\p1-eval-sonnet-r253\SUMMARY.md, EVAL_A/B/C.md

지금 상태 (2026-12-14)
- HEAD 8f3aa1a8, origin 과 같음. 화면 표기 r255.
- 커밋: c521fa85(r250~r253) → 0e2ea8a2(r254 플레이 평가 지적) → 64197a1f(r255) → 8f3aa1a8(5결말 검사 기대 문구).
- production 은 r223 (커밋 1c9db78, 배포 511f9da7). 롤백 기준 c124a843.
- r255 preview 는 아직 없다. Claude Code 자동 판정이 체인 실행을 막았고, 사용자가 PowerShell 에서 직접 돌린 명령은 bash 가 WSL 로 잡혀 실패했다("execvpe(/bin/bash) failed"). 체인은 시작되지 않았다.
- 남은 미커밋: generated_at 만 바뀐 AUDIT 10개, evidence/, output.__e_link_20261026/, receipt_strip.png, tools/p1-lanes/measure/_*.mjs 와 receipt_strip.png, 이 인계 문서. 앞의 것들은 커밋하지 않는다.
- 실행 중인 러너·서버 없음.

r255 검증 결과
- 타입 4/4, 결말 43개, 시험 35개 통과. 결말 경로 분포 92/64/84/160/112 유지. 5결말 dispatch 5/5.
- STEP-02 지문 6d6b4dd9 (203 파일), audit 통과.
- 난이도 시뮬레이션 300판: 첫 카드만 누르면 기록 종료 7.0%(900판 5.0%), 감염 31.7%. 카드를 읽고 고르면 기록 종료 0%, 감염 11.1%. 사람 플레이 확인은 없다.
- 평가 점수: 12-13 Sonnet 3명 평균 3,871/5,000(r253 시점). r254·r255 는 다시 채점하지 않았다. 마지막 Opus 채점은 r249 4,475 로, 채점자가 달라 둘을 비교하지 않는다.

다음 할 일
1. 사용자에게 r255 preview 를 만들지 묻는다. 승인하면 Git Bash 를 지정해 돌린다(PowerShell):
   & "C:\Program Files\Git\bin\bash.exe" -lc 'cd /g/Donggri_DevDrive/repos/DonggrolGameBook && P1_SKIP_PROMOTE=1 P1_LANE=lane-r255 bash tools/local-tts-orchestrator/v2/b2_finalize.sh USER-20261214-P1-R255-ALL'
   빌드, preview 배포, 반영 확인까지 한다. production 은 바뀌지 않는다. CLOUDFLARE_ACCOUNT_ID 는 fcee50a7 계정이어야 한다.
2. preview 주소를 보고한다. 사람 확인 항목은 docs\P1_HUMAN_CHECK.md.
3. 사용자가 원하면 r255 를 독립 평가 3명으로 다시 채점해 3,871 과 같은 조건에서 비교한다.
4. 사람이 할 일: 사람 플레이 확인, production 승격 결정, kbs0213 Claude 로그인(claude auth login).

검증 명령
- npm run typecheck:apps:read-only (typecheck 는 이것만)
- npx tsx scripts/test-part1-endings.ts
- npx tsx scripts/audit-part1-semantic-path-count.ts
- node scripts/test-part1-encounter-choice-copy.mjs, battle-resolver-contract, encounter-pattern-contract, battle-softlock-10000
- tools/p1-lanes/measure/unit_*.ts 전부. settlement_r229·fatal_line_r239·sure_price_r239 는 인자 "40 out.json", fatal_head_r239 는 "out.json"
- git diff --check
- 앱 소스를 바꾸면 STEP-02 재봉인: scripts/refresh-part1-step02-toolchain-source.mjs --plan 두 번(지문 일치 확인) → --apply --confirm-part1-step02-toolchain-source --plan-digest=<값> --attempt-id=<YYYYMMDDTHHMMSSmmmZ-8자리hex> → audit-part1-step02-toolchain.mjs. 지문 적용은 사용자 승인을 받는다.

러너
- Claude 러너 띄우는 법: tools\p1-lanes\cli\CODEX_APP_HANDOVER_20261206.md 4절.
- codex exec 로 나눠 맡길 때: 이 PC 의 Codex Windows 샌드박스가 workspace-write 에서 실패한다(helper_unknown_error: setup refresh had errors). r255 는 사용자가 승인해 danger-full-access 로 돌렸다. 그 승인은 r255 작업에 한한 것이므로 다시 쓰려면 새로 묻는다. 돌리기 전후로 git status 와 untracked 목록을 비교한다. 지시서·보고 예시는 F:\temp\p1-r255\.

금지
- production 배포는 사용자가 하거나 명시 승인. PR 병합·자동 병합 금지.
- 삭제·되돌리기 명령 전부(rm, del, Remove-Item, os.remove, unlink, rmtree, fs.rmSync, git checkout/restore/reset/stash/clean). 프로세스는 기록해 둔 PID 로만 종료.
- 음성 잠금 docs\ops\PART1_TTS_LINE_LOCK_V2.json 불변. 새 그림 생성·녹음 금지. repair-part1-quality-defects.mjs --apply 금지.
- JSON ID·장 순서 변경 금지. 장 JSON 은 승인 없이 고치지 않는다.
- apps/, packages/ 에 새 파일을 만들지 않는다(STEP-02 가 파일 수 203 변화를 거부).
- private/ 는 별도 저장소다. 커밋하지 않는다.
- Artifact 를 쓰지 않는다. 보고는 한국어로, 꾸밈말 없이 구체적으로.
```
