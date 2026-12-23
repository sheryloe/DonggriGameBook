# P1 감독 인계 — Claude 앱 → Codex 앱 (2026-12-06 22:30 기준)

## 0. Codex 앱에 붙여 넣을 프롬프트

```
너는 DonggrolGameBook Part 1(P1) 출시 마무리의 감독이다. 작업 폴더 G:\Donggri_DevDrive\repos\DonggrolGameBook, 브랜치 p1/r129-release(PR sheryloe/DonggriGameBook#3).
먼저 이 문서를 끝까지 읽어라: G:\Donggri_DevDrive\repos\DonggrolGameBook\tools\p1-lanes\cli\CODEX_APP_HANDOVER_20261206.md
그다음 G:\Donggri_DevDrive\AGENTS.md, 저장소 AGENTS.md, 인계 G:\Donggri_DevDrive\storage\codex-control\specs\20260907-donggrolgamebook-p1-quest-redesign-v1\handoff.md 의 끝 r247·r248 절을 읽는다.

할 일:
1. 지금 돌고 있는 r248 레인 러너(soosan0213, PID 52492)가 끝나기를 기다린다. 중간에 끄지 않는다.
2. 끝나면 REPORT(…/evidence/DonggrolGameBook/2026-12-06/lane-r248/REPORT.md)를 읽고, 문서 3절 「커밋 절차」대로 ⑦ 목록만 커밋·푸시하고 handoff.md r248 절 「### 상태」 밑에 커밋 줄을 넣는다.
3. 한국어로 짧게 보고한다(점수·바뀐 것·사람이 할 일). 다음 레인은 문서 5절의 결정이 나기 전에는 작은 앱 정리만.
규칙은 문서 2절이 전부다. 특히: production 배포·PR 병합·자동 병합 금지, 삭제 명령 금지, 장 JSON·음성 잠금 금지, 감독은 측정을 직접 하지 않고 러너에 맡긴다.
```

## 1. 지금 상태

| 항목 | 값 |
|---|---|
| production | **r223** (커밋 `1c9db78`, 배포 511f9da7). 롤백 기준 c124a843 |
| 마지막 커밋 | **r247 `3ff97f5`** (preview https://3a601baf.donggrolgamebook.pages.dev/, 빌드 `F:/DonggriPlatform_Asset/staging/DonggrolGameBook/p1-production-builds/20261206-1927-lane-voice-b2/p1/4a82e6fcd46`) |
| 진행 중 | **r248** 레인 러너 (soosan0213, Fable 5.2 high, launcher PID `52492`, 21:10 시작). 지시서 `G:\Donggri_DevDrive\runtime\BloggerGent\storage\cli-tasks\prompts\p1-r248-boss-stamp.md`, 진행 기록 `F:/temp/r248/progress.md`. 22:12 체인 rc=0, preview https://328d9c3e.donggrolgamebook.pages.dev/ (최종 회귀 측정 중). 작업 트리의 미커밋 변경(App.tsx·BattleScreen.tsx·ChapterMapScreen.tsx·css·봉인·P1_HUMAN_CHECK.md)은 **r248 러너의 작업**이다 — 건드리지 않는다 |
| 최신 채점 | r247 Opus **4,470**/5,000 (평균 89.4) `…/evidence/DonggrolGameBook/2026-12-06/p1-eval-5000-r247/P1_EVAL_5000_OPUS_R247.md`. r244 Codex 블라인드 4,240 `F:/temp/eval-5000-r244-codex/review.md`. 목표 4,500(평균 9.0) |
| 승격 문서 | `G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/RELEASE_R247_PROMOTION.md` (r248 이 끝나면 RELEASE_R248_PROMOTION.md 가 생김) |
| 사람 기록지 | `docs/P1_HUMAN_CHECK.md` — A(폰 15분)·B(청취 10분)·C(크레딧 5분) 모두 빈칸 |

12-06 레인 기록 (모두 PR #3 에 푸시됨):

| 릴리스 | 커밋 | preview | 내용 |
|---|---|---|---|
| r242 | 7634fa2 | 5385d824 | 320 지도 머리 접기, 옛 탭 청크 한 번 새로고침 |
| r243 | 42f892e | 077f39d8 | 지도 접기 480px, 「선택으로 ↓」, N라운드, 결말 스냅샷 접기 |
| r244 | ca182b6 | f4bcd82f | 첫 교전 안내 누락 수정(채점 Opus 4,450·Codex 4,240) |
| r245 | 69d66da | be9ff60c | 큰 글자 320 보스 머리 접기, 「치명」 통일, 첫 경로 변화 결말 줄, HUD 수치 예 |
| r246 | 2b95f9c | 52b430ad | 접힌 지도 줄·결말 줄 짧게, HUD 예 줄 접기 |
| r247 | 3ff97f5 | 3a601baf | 바로가기 자리, 보스 카드 높이, 결말 이름 둘(채점 Opus 4,470) |
| r248 | (진행 중) | 328d9c3e | 큰 글자 320 보스 첫 손, 판정 도장 자리, 320 도착 막대 한 줄, 보스 카드 부분 확률 |

## 2. 규칙 (사용자 지시, 그대로 지킨다)

- production 배포는 사용자만(또는 명시 승인 뒤). **PR 병합·자동 병합 금지.**
- 삭제 명령 금지: `rm`, `rm -rf`, `rm -f`, `del`, `Remove-Item`, `os.remove`, `unlink`, `shutil.rmtree` — `/dev/null`·빈 폴더 포함. 임시 파일은 `F:/temp/` 아래 새 이름으로.
- 프로세스는 기록된 PID 로만 끈다.
- 음성 잠금 `docs/ops/PART1_TTS_LINE_LOCK_V2.json`(754줄) 변경 금지. 새 그림 생성·새 녹음 금지.
- `repair-part1-quality-defects.mjs --apply` 실행 금지. JSON ID·장 순서 변경 금지. 장 JSON 문장은 사용자 승인 없이는 잠김.
- `typecheck:apps:read-only` 만 쓴다(쓰기 typecheck 금지).
- `private/` 는 별도 저장소 — 커밋하지 않는다.
- generated_at 만 바뀐 AUDIT 6개는 **커밋하지 않는다**: `docs/ops/PART1_BOSS_LOCK_TEACHING_AUDIT.{json,md}`, `PART1_CH01_FIRST10_AUDIT.{json,md}`, `PART1_CONDITION_SAFETY_AUDIT.{json,md}`. 되돌릴 땐 bash `git show HEAD:<f> > <f>`(git checkout 은 CRLF 로 써서 해시 핀이 깨진다).
- 복구·되돌리기는 항목별로 평가해 보고하고 사용자 확인 뒤에만.
- 보고는 한국어, AI 티 나는 문장(대구·경구·여운 마무리) 금지. 사용자 이메일 등 개인 정보는 외부로 내보내지 않는다.
- 커밋 메시지 끝: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` (Codex 가 커밋하면 사용자에게 꼬리 줄을 물어 정한다).
- **러너 계정: soosan0213** (12-06 18:25 사용자 지시). 레인 러너 모델 Fable 5.2 high, 채점 러너 Opus 5.5.
- **감독은 최종 결과만 받는다** (사용자 지시): 측정·검증을 직접 돌리지 않는다. 레인이 못 잰 칸은 다음 지시서나 이어하기 러너에 넣는다.

## 3. 커밋 절차 (레인이 끝날 때마다)

1. 결과: `G:/Donggri_DevDrive/runtime/BloggerGent/storage/cli-tasks/logs/*-<task>.result.md` 끝부분, REPORT `…/evidence/DonggrolGameBook/<날짜>/lane-rNNN/REPORT.md`.
2. REPORT 가 없고 결과에 「hit your limit」이면: `F:/temp/rNNN/progress.md` 를 읽고 이어하기 지시서(앞에 「이어하기 안내」 문단 + 원 지시서; 예 `p1-r246b-fold-lines-resume.md`)를 만들어 한도 풀린 뒤 띄운다.
3. AUDIT 6개 되돌림(위 bash 명령).
4. ⑦ 목록 추출: `sed -n '/^## ⑦/,/^커밋 한 줄/p' REPORT.md | grep -o '`[^`]*\.[a-z]*`' | tr -d '`' | grep -E '^(apps|docs|packages|tools)/' | grep -v 'AUDIT\|_r24._err'`
5. 커밋 줄: `sed -n 's/^커밋 한 줄: `\(.*\)`$/\1/p' REPORT.md`, 빈 줄, Co-Authored-By 줄 → 파일 → `git add <목록>` → `git commit -q -F <파일>` → `git push -q`.
6. handoff.md 의 그 릴리스 절 「### 상태」 다음 줄에 `- rNNN 는 커밋 \`id\`(감독 커밋, preview \`xxxxxxxx\`).` 를 넣는다.

## 4. 러너 띄우기

- 지시서는 `G:\Donggri_DevDrive\runtime\BloggerGent\storage\cli-tasks\prompts\` 에 쓴다. 최근 형식은 `p1-r248-boss-stamp.md` 를 본떠라(공통 지시 `tools/p1-lanes/cli/P1_LANE_WORKER_BRIEF.md` 읽기, 승인 문구 `USER-YYYYMMDD-P1-RNNN-…`, 잠김 목록, 할 일, 순서(단위 시험 → 체인 `P1_SKIP_PROMOTE=1 P1_LANE=lane-rNNN bash tools/local-tts-orchestrator/v2/b2_finalize.sh <승인 문구>` → 최종 빌드 회귀 → postdeploy → handoff 절 → RELEASE_RNNN_PROMOTION.md → HUMAN_CHECK 주소 → REPORT ①~⑧), 2시간 45분 상한).
- 띄우기: `F:/temp/r248/launch.ps1` 을 복사해 task 이름과 `F:\temp\rNNN\` 만 바꾼 뒤 `powershell -NoProfile -ExecutionPolicy Bypass -File F:/temp/rNNN/launch.ps1`. 내용은 `G:\Donggri_DevDrive\runtime\BloggerGent\scripts\claude-cli.cmd run --task <이름> --prompt-file <지시서> --account soosan0213 --model claude-fable-5-2 --effort high --preset full --no-rotate --ignore-cap --cwd <저장소> --add-dir G:\Donggri_DevDrive\storage\codex-control --add-dir F:\temp --add-dir F:\DonggriPlatform_Asset --timeout 28800`. PID 는 `F:/temp/rNNN/launcher_pid.txt`.
- 채점: Opus 채점 지시서 `p1-eval-5000-r247.md` 를 본떠 대상 preview·빌드·커밋·직전 점수만 바꾼다(모델 `claude-opus-5-5`). Codex 블라인드는 `F:/temp/r244/mkcodex.py` 로 사진·head.md 를 만들고 `codex exec --skip-git-repo-check -m gpt-6.1-sol -c model_reasoning_effort=high -s read-only -C <저장소> -i img/s01.png … -o review.md - < prompt.md`.

## 5. 사용자가 정할 것 (4,500 으로 가는 길)

채점자(Opus) 판단: 앱만으로 오를 곳은 거의 소진. 남은 레버:
1. **사람 확인 30분** — `docs/P1_HUMAN_CHECK.md` A·B·C. 37·45·46·47·49 에 약 +45~55 → 이것만으로 4,500 초과 예상. (추천)
2. **잠금 해제** — 장 JSON 문장(결말 요약과 「그 뒤, 남은 것」 첫 문단 중복, 동결 명칭 「잠실 하층」, 김아라 반말 한 줄), webp(성능 44), 서비스 워커(오프라인 재시작 39). 각 +5~10.
3. **production 승격** — r247(또는 r248) preview. 막는 결함 없음. 명령은 RELEASE_R24x_PROMOTION.md:
   `$env:CLOUDFLARE_ACCOUNT_ID='fcee50a75e6c8d5df8aca2c1e61ad949'; npx wrangler pages deploy "<빌드 폴더>" --project-name=donggrolgamebook --branch=main --commit-dirty=true` (사용자가 직접), 뒤에 `node tools/p1-lanes/measure/postdeploy_check_r24x.mjs https://donggrolgamebook.pages.dev/ <빌드 폴더>`.

승격 전에 알고 갈 것(채점 r247 ⑥): 음성 켜면 띠 전에 본문이 4~45px 스스로 올라감(사람 확인 필요), production 옛 탭(r223)에는 청크 복구가 없음.

## 6. 남은 앱 결함 (r247 REPORT ⑥ 중 r248 이 안 맡은 것)

- 음성 켠 채 띠를 누른 장면은 녹음 끝난 뒤에도 본문이 펼쳐짐(r239 규칙, 그대로 둘지 결정).
- 결말 줄 붙은 도착에서 첫 변화 문장은 「펼치기」 뒤에만.
- 320 사건 14장면 첫 카드가 창 아래, 결말 요약 중복(장 JSON).
- r242 ⑥: 장 파일 불일치 안내 새로고침, 재개 창 여백, `_redirects`·`og:url`(index.html 잠김), HUD 칩 줄바꿈.
