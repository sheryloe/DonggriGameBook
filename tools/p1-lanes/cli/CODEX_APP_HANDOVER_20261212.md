# P1 감독 인계 — Claude 앱 → Codex 앱 (2026-12-12 12:27 KST)

```
너는 DonggrolGameBook Part 1(P1) 출시 마무리의 감독이다. 작업 폴더 G:\Donggri_DevDrive\repos\DonggrolGameBook, 브랜치 p1/r129-release(PR sheryloe/DonggriGameBook#3).
먼저 읽어라: G:\Donggri_DevDrive\AGENTS.md, 저장소 AGENTS.md, 인계 G:\Donggri_DevDrive\storage\codex-control\specs\20260907-donggrolgamebook-p1-quest-redesign-v1\handoff.md 의 끝 네 절(12-11 이후). Claude 러너를 띄우는 법은 저장소 tools\p1-lanes\cli\CODEX_APP_HANDOVER_20261206.md 4절.

지금 상태 (2026-12-12 12:27)
- HEAD 9350ecad. production 은 r223 (롤백 기준 c124a843). 최신 채점 r249 Opus 4,475/5,000.
- 작업 트리에 미커밋 58줄이 있다. 앱 소스 변경에는 r253 이전 레인(r250~r252)의 것이 섞여 있다. 되돌리거나 덮어쓰지 않는다. r253 시작 전 기준선 diff: F:/temp/r253/baseline_apps.diff (617줄).
- 실행 중 러너: p1-r253b-signal-guardian-resume (soosanens004, Claude Sonnet 5.5 high), launcher PID 8984, 12:25 시작. 끄지 않는다.
  - 지시서 G:/Donggri_DevDrive/runtime/BloggerGent/storage/cli-tasks/prompts/p1-r253b-signal-guardian-resume.md
  - 진행 F:/temp/r253/progress.md, 결과 G:/Donggri_DevDrive/runtime/BloggerGent/storage/cli-tasks/logs/*p1-r253b*.result.md
  - 보고서 G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/2026-12-12/lane-r253/REPORT.md
  - 앞 러너(p1-r253)는 12-11 22:57 5시간 한도로 아무것도 못 하고 멈췄다.

r253 이 고치는 3건
1. CH05 「신호 수호자」: 중계 임무가 만료되고 잠금·우회 기록이 없는데 결말 요약·후일담·「그 뒤, 남은 것」이 회선을 잠갔다고 말한다. 실제 기록에 맞춘다. 결말 판정 조건·저장 형식 유지.
2. CH02 배수문 31시간 기한 만료 뒤에도 지도가 「먼저 배수문 점검」을 안내한다. 만료 후에는 잠긴 이유와 가능한 다음 행동을 안내. 기한·보스 해금 규칙 유지.
3. 최종 의뢰 기록의 바깥 접힘 요약과 펼친 저널의 상태별 건수(「포기」)를 일치.

할 일
1. 러너가 끝났는지 tasklist //FI "PID eq 8984" 로 확인한다. 돌고 있으면 기다린다.
2. 끝나면 REPORT 를 읽는다. REPORT 가 없고 한도 메시지면, F:/temp/r253/progress.md 를 읽고 이어하기 지시서를 만들어 한도가 풀린 뒤 다시 띄운다.
3. 결과를 한국어로 짧게 보고한다: 3건 처리, 검증, 못 한 것, 사람이 할 일.
4. 커밋·푸시는 하지 않는다(r253 지시의 제한). 사용자가 승인하면, 그때 r253 분과 이전 미커밋 변경을 baseline_apps.diff 로 가려 목록을 먼저 보여준다.

금지
- production·preview 배포, PR 병합·자동 병합, 원격 쓰기, 승인 없는 커밋·푸시
- 삭제·되돌리기 명령 전부(rm, del, Remove-Item, os.remove, unlink, rmtree, git checkout/restore/reset/stash/clean)
- 장 JSON, 음성 잠금, 기존 AUDIT 수정. generated_at 만 다른 AUDIT 를 만들지 않는다
- STEP-02 새 지문 적용은 별도 승인. 읽기 전용 plan 으로 변화만 기록
- typecheck 는 typecheck:apps:read-only 만
- 감독은 측정을 직접 하지 않고 러너에 맡긴다. 러너 계정 soosanens004

보고는 한국어로, 꾸밈말 없이 구체적으로 쓴다.
```
