# P1 감독 인계 — Claude 앱 → Codex 앱 (2026-12-08 밤, 2차)

이전 인계(`CODEX_APP_HANDOVER_20261206.md`)의 2·3·4절(규칙·커밋 절차·러너 띄우기)은 그대로 유효하다. 이 문서는 12-08 시점 상태와 붙여 넣을 프롬프트만 새로 적는다.

## 0. Codex 앱에 붙여 넣을 프롬프트

```
너는 DonggrolGameBook Part 1(P1) 출시 마무리의 감독이다. 작업 폴더 G:\Donggri_DevDrive\repos\DonggrolGameBook, 브랜치 p1/r129-release(PR sheryloe/DonggriGameBook#3).
먼저 읽어라: (1) G:\Donggri_DevDrive\repos\DonggrolGameBook\tools\p1-lanes\cli\CODEX_APP_HANDOVER_20261208.md (이 인계, 현재 상태), (2) 같은 폴더 CODEX_APP_HANDOVER_20261206.md 의 2~4절(규칙·커밋 절차·러너 띄우기), (3) G:\Donggri_DevDrive\AGENTS.md 와 저장소 AGENTS.md, (4) 인계 G:\Donggri_DevDrive\storage\codex-control\specs\20260907-donggrolgamebook-p1-quest-redesign-v1\handoff.md 의 끝 r249 절.

할 일:
1. 실행 중인 러너가 없는지 tasklist 로 확인한다(있으면 끄지 말고 기다린다).
2. r249 Opus 채점(4,475)을 읽고 한국어로 짧게 보고한다(점수·승격 가능 여부·사람이 할 일). 사용자 결정(문서 3절)이 나기 전에는 새 레인을 띄우지 않고, 띄운다면 앱 쪽 작은 정리만.
규칙: production 배포·PR 병합·자동 병합 금지, 삭제·되돌리기 명령 금지, 장 JSON·음성 잠금 금지, generated_at 만 바뀐 AUDIT 파일 커밋 금지, 감독은 측정을 직접 하지 않고 러너에 맡긴다(러너 계정 soosanens004).
```

## 1. 지금 상태

| 항목 | 값 |
|---|---|
| production | **r223** (커밋 `1c9db78`, 배포 511f9da7). 롤백 기준 c124a843 |
| 마지막 커밋 | **r249 체인 `d660b5f9`** (preview https://9d1e96bb.donggrolgamebook.pages.dev/, 빌드 `F:/DonggriPlatform_Asset/staging/DonggrolGameBook/p1-production-builds/20261208-2258-lane-voice-b2/p1/d4ba2cbc942`). 바로 앞 `9c2d21c3`(r249 본작업), `5731aaa`(r248, Codex 감독) |
| 실행 중 러너 | **없음** (r249 Opus 채점 PID 45960 은 23:52 에 끝남. 새 러너를 띄우기 전 `tasklist` 로 한 번 더 확인) |
| 최신 채점 | **r249 Opus 4,475**/5,000 (평균 89.5, r247 4,470 대비 +5: 31 시각·그림 85→90). 파일 `…/evidence/DonggrolGameBook/2026-12-08/p1-eval-5000-r249/P1_EVAL_5000_OPUS_R249.md`. r244 Codex 블라인드 4,240. 목표 4,500 까지 25점 — 채점자 판단: 앱 레버 소진, 남은 건 사람 확인 |
| 작업 트리 | 변경 표시된 것은 generated_at 만 바뀐 AUDIT 10개(`PART1_BOSS_LOCK_TEACHING_AUDIT`·`CH01_FIRST10_AUDIT`·`CONDITION_SAFETY_AUDIT`·`BGM_SYSTEM_AUDIT`·`AGENCY_OUTCOME_AUDIT` 의 json·md) — 커밋·되돌리기 모두 하지 않는다 |
| 승격 문서 | `G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/RELEASE_R249_PROMOTION.md` |
| 사람 기록지 | `docs/P1_HUMAN_CHECK.md` — A(폰 15분)·B(청취 10분)·C(크레딧)·D~H 모두 빈칸 |

12-08 기록 (PR #3 에 푸시됨):

| 릴리스 | 커밋 | 내용 |
|---|---|---|
| r248 | 5731aaa | 큰 글자 320 보스 첫 손, 판정 도장 자리, 320 도착 막대 한 줄 (Codex 감독 커밋) |
| r249 | 9c2d21c3 | 펼친 HUD 패널·지도 안내, 큰 글자 320×568 설정 패널 HUD 아래 고정(클릭 42/42), 접근성 감사 기준 수정(route-states 85/85), 화면 표기 r249 |
| r249 체인 | d660b5f9 | 디스패치 5/5, 체인 rc=0, preview 9d1e96bb(readback 19/19, content-guard 0), 봉인 4개 갱신, `postdeploy_check_r249.mjs` |

preview 에서 확인한 것: 번들 24/24 일치, 표기 r249, 오류 0, 결말 1칸(320 신호 수호자) 도달·axe 0, 지도 설정·오디오 패널 42/42. **preview 에서 다시 안 잰 것**: 결말 나머지 19칸, 음성, WebKit, 지도 37곳, 큰 글자 보스(로컬 빌드 측정이 근거; 체인 빌드와는 index.html 과 JS 11개만 다름).

## 2. 이번 세션의 사용자 결정

- 12-08 「soosanens004 러너로 진행해」: 레인 러너 계정은 soosanens004(Fable 5.2 high, 채점은 Opus 5.5).
- 12-08 「추천안으로 진행해」: r249 커밋 + preview 체인 승인(배포는 preview 브랜치만, 이미 완료).
- 12-08 「결과 보고 다하고 codex에게 이관할거 줘」: 감독을 다시 Codex 앱으로 넘긴다.
- production 배포·PR 병합은 계속 사용자 몫(승인 없음).

## 3. 사용자가 정할 것

1. **사람 확인 30분** (`docs/P1_HUMAN_CHECK.md` A·B·C, D~H) — 채점자 추정 +45~55점, 이것만으로 4,500 초과 예상. 추천.
2. **production 승격** — preview 9d1e96bb(r249). 막는 결함은 없다는 것이 러너 판정. 명령은 `RELEASE_R249_PROMOTION.md`:
   `$env:CLOUDFLARE_ACCOUNT_ID='fcee50a75e6c8d5df8aca2c1e61ad949'; npx wrangler pages deploy "<빌드 폴더>" --project-name=donggrolgamebook --branch=main --commit-dirty=true` (사용자가 직접), 뒤에 `node tools/p1-lanes/measure/postdeploy_check_r249.mjs https://donggrolgamebook.pages.dev/ <빌드 폴더>`.
3. **잠금 해제 여부** — 장 JSON 문장(결말 요약 중복, 「잠실 하층」), webp(성능), 서비스 워커(오프라인 재시작), 크레딧 자료(그림·BGM 도구·기간). 각 +5~10.

## 3-1. r249 채점 요약 (Opus 4,475)

- 오른 항목: 31 시각·그림 85→90 (새 그림 YD-01·JS-01 두 칸). 내린 항목 0.
- 3판 완주(375 음성 켬 거울의 증언 37.5분, 360 둘째 손·375 자동 통제된 통로): 패배 0, 정산 불일치 0, 요소 넘침 0, axe 0(173상태), 교전 중 새로고침 5/5 같은 손패. 번들 24/24 일치.
- 95 에서 더 못 오른 항목: 27 HUD(소음 밑 「−N%p」 뜻이 화면에 없음), 34 큰 글자(320 보스 첫 손 둘째 카드 57px 만 보임), 36 고정 띠(판정 도장이 위협 이름 줄을 덮음), 48 접근성 90(낭독기 기록 없음).
- 사람 기록지가 비어 37·45·46·47 은 상한 80. 승격을 막는 앱 결함 없음. 알고 갈 것: 사람 확인 0건, 보스 첫 라운드 꺼진 자동 단추가 같은 문장을 두 번 읽을 수 있음(낭독기 미확인), 판정 도장이 위협 머리 줄을 1.2초 덮음.
- 측정 중 오류 28건은 23:29 에 11초간 측정 PC DNS 실패(앱 회귀 아님, 두 판 모두 결말 도달). 긴 작업 수가 r247 6 → 88~141 로 튄 것은 다른 node 38개 부하 때문으로 보고 회귀로 판정하지 않았다 — 부하 없는 PC 에서 한 판 다시 재면 확인된다(다음 레인 첫 일 후보).
- 21번 패배 정산 사진은 r244 평가 사진 재사용(「치명」 이름 바꾸기 전 문구).

## 4. 남은 앱 결함 (r249 REPORT ⑥ 기준)

- 다음 레인 후보 1: 소음 밑 「−N%p」 뜻 한 줄, 320 보스 첫 손 둘째 카드 57px → 창 안, 판정 도장이 위협 이름 줄을 덮는 것, 부하 없는 PC 재측정 한 판.

- 보스전 첫 라운드의 꺼진 자동 단추가 같은 문장을 두 번 읽을 수 있음(낭독기 미확인) — 다음 레인 1순위.
- 지도에서 설정 패널이 지도 카드를 가림(다른 화면과 같은 동작, 부작용으로 기록).
- 음성 켠 채 띠를 누른 장면은 녹음이 끝나도 본문이 펼쳐진 채(r239 규칙, 그대로 둘지 결정).
- 새 그림 JS-01(`bg_ch03_lowfloor_arcade_lobby_v01.webp`, `.gitignore` 대상) 수용 여부와 크레딧은 사용자 판단.
- r242~r247 ⑥ 의 나머지(320 사건 14장면 첫 카드, 결말 요약 중복(장 JSON), `_redirects`·`og:url`(index.html 잠김)).
