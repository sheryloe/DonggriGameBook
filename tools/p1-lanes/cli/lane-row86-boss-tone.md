# 레인 지시: 릴리스 r188 — 행 86 제3장 보스 그림 색 보정 적용 (구현 + 체인 + 검증)

`tools/p1-lanes/cli/P1_LANE_WORKER_BRIEF.md` 를 끝까지 읽고 규칙을 따른다. **추가 금지:** 파일 삭제(`rm` 포함; 임시 파일은 `F:/temp` 에 둔다), **프로세스를 이름으로 종료하지 말 것**(다른 프로젝트 vite 가 5391 에 있다; 서버는 `Get-NetTCPConnection -LocalPort 5173,5181` 의 PID 로 네가 띄운 것만 끈다). 커밋·푸시·production 배포 금지, `apps/`·`packages/` 새 파일 금지. 이번 실행은 lhb0212(Sonnet 5.5). 작업 폴더 `G:\Donggri_DevDrive\repos\DonggrolGameBook`, 브랜치 `p1/r129-release`, 최신 커밋 `deed7d7`(r187). 릴리스 **r188**. 보고는 한글.
## 읽을 것
메모리 `part1-art-overrides-derivative.md`(원본 runtimeArtOverrides.json 만 고치면 화면이 안 바뀐다: 파생본·미디어 폐쇄·도구 잠금·R2 까지 한 레인), `part1-media-two-public-roots.md`(/generated 의 실제 루트는 작업공간 루트 `public/`), `part1-art-api-window-dropin.md`(바인딩된 그림은 같은 크기로 덮어쓰고 원본은 백업), `part1-r149-r154-absolute-rescore.md`(r155 포스터 교체 때 `MSYS_NO_PATHCONV=1`, `art_index_rebind.mjs`, `art_media_refresh.sh`), 1단계 보고서 `G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/2026-10-29/lane-step1/STEP1_REPORT.md` 의 행 86 절과 `F:/temp/step1/boss_tone/`(제3장 보정 사본 `CH03_corrected_copy.png`, `boss_tone_params.json`, 전후 비교 `CH03_before_after.jpg`), 도구 `tools/p1-lanes/art_media_refresh.sh`·`art_index_rebind.mjs`·`art_replace_image.py`.
## 사용자 결정 (2026-10-29)
행 86 보스 그림 색 보정을 허용했다(새 그림 생성 아님, 같은 그림의 비파괴 색 보정). 전후 비교로 제3장만 ΔE 4.63 → 1.04 로 임계(3.0) 안에 들어온다(이득 0.87, 채도 0.72). **제4·5장 보스는 건드리지 않는다.**
## 할 일
1. 제3장 보스(유리정원 보스) 그림의 실제 화면 경로(런타임 /generated 경로, art override, 미디어 인덱스 행)를 확인한다. 같은 이름·같은 크기·같은 형식(webp)으로 보정본을 만들어 덮어쓴다. **원본은 `E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-10-29/art-boss-tone/` 에 먼저 복사**하고 sha 를 기록한다. 보정은 `boss_tone_params.json` 의 값(이득 0.87·감마 1.00·채도 0.72)을 쓰고, 보정본을 원본과 나란히 눈으로 확인한다(얼굴·파편 디테일 뭉개짐, 밴딩 없음). PSNR/상관과 ΔE 를 적는다.
2. 파생본·미디어 폐쇄·도구 잠금·R2 갱신은 기존 그림 레인 도구와 메모리 절차를 따른다(`part1ImmutableMediaIndex.json` 의 해당 행 sha·bytes 가 바뀐다). 체인의 readback(19/19)에 이 그림이 들어가는지와 별개로, 배포본에서 그림 파일의 sha 가 새 값인지 확인한다(해시 경로 `p1/<prefix>/generated/...`).
3. 측정: 보스 5명 그림과 장 배경의 팔레트 거리(1단계의 ΔE 스크립트가 `F:/temp/step1/` 에 있다)를 다시 재서 제3장이 3.0 이하임을 확인하고 1·2·4·5장은 변하지 않았음을 적는다. 보스 화면(375·1280)에서 그림이 정상 표시되는지(`brokenImg` 0) 확인한다.
4. 타입 검사, DEV 375 자연 완주 1회(`driver.mjs`, outRoot `F:/temp/r188-runs`), 릴리스 체인(브리프 3~7번: 엔딩 5개 디스패치(수정 시각 확인) → 증거 `.../2026-10-29/lane-ui-r188/dispatch/` → `P1_SKIP_PROMOTE=1 P1_LANE=lane-ui-r188 bash tools/local-tts-orchestrator/v2/b2_finalize.sh USER-20261029-P1-R188-ART`; wrangler OAuth 오류가 나면 같은 빌드 폴더로 `npx wrangler pages deploy "<build>" --project-name=donggrolgamebook --branch=preview-260914 --commit-dirty=true` 와 체인의 readback `node -e` 블록을 손으로; generated_at 만 바뀐 AUDIT 는 `git show HEAD:<경로> > <경로>` 로 복원), 배포본 375·1280 자연 완주.
## 하지 않는 것
새 그림 생성, 제4·5장 그림 변경, 원본 백업 없이 덮어쓰기, 커밋·푸시·production 배포.
## 산출물
최종 메시지(한글 400단어 이내): 변경 경로와 원본·보정본 sha·바이트, 보정 전후 ΔE, 육안 판정, 체인 결과(preview URL, readback, content-guard), 배포본 그림 sha 확인, 완주 결과, 이상한 점, 돌려놓은 파일. **보고서 파일도 하나 써 둔다**(`G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/2026-10-29/lane-ui-r188/REPORT.md`): 마지막 메시지가 유실될 수 있다.
## 멈춤 조건
산출물을 보고했을 때, 같은 이유로 두 번 실패했을 때(출력 그대로 보고), 한도에 닿았을 때(어디까지 했는지 적는다).
