# 레인 지시: r171 릴리스 — 공유 이미지(og:image)·AI 그림 표기·자동 진행 대기 단축 (구현 + 체인 + 검증)

먼저 `G:\Donggri_DevDrive\repos\DonggrolGameBook\tools\p1-lanes\cli\P1_LANE_WORKER_BRIEF.md` 를 끝까지 읽고 규칙을 따른다(커밋·푸시·삭제·production 배포 금지, apps/·packages/ 새 파일 금지 등). 계정 이름은 그 문서에 lhb0212 라고 적혀 있지만 이번 실행은 kbs0213 이고 규칙은 같다. 작업 폴더 `G:\Donggri_DevDrive\repos\DonggrolGameBook`, 브랜치 `p1/r129-release`, 최신 커밋 `2f34d3b`(r170, preview b2a16cb2). 이번 릴리스 번호는 **r171**. 시작 전에 이 저장소를 쓰는 다른 작업자·서버가 없는지 확인한다(`Get-CimInstance Win32_Process` 로 명령줄에 `DonggrolGameBook` 이 든 node·python·claude, 자기 자신 제외). 브라우저는 한 번에 하나만 띄운다. `tools/p1-lanes/measure/_m.mjs`·`_s.mjs`·`probe_restart_chain.mjs`·`probe_thumbs_clean.mjs` 는 옛 임시 파일이니 건드리지 않는다.

## 현재 작업 트리 (앱 세션이 이미 고쳐 둔 것 — 되돌리지 않는다)
`git status --short` 에서 아래 세 파일이 수정된 상태(미커밋)다. 내용을 확인만 하고 그대로 둔다.
1. `apps/shared/createGameViteConfig.ts` — `createPart1OgImagePlugin`(빌드 때 index.html 에 og:image·og:image:alt·twitter:card·twitter:image 를 넣는다. 이미지는 media index 의 `/generated/images/poster_ch01_yeouido_ash.webp` 행의 object_key 를 `https://donggrolgamebook.pages.dev/` 뒤에 붙인 주소). 줄바꿈은 CRLF.
2. `apps/part1/src/screens/EventScreen.tsx` — 한 갈래 장면 자동 진행 대기 `SINGLE_PATH_FALLBACK_MIN_MS` 4200→3000, `MAX` 7000→5000(사용자 결정 2026-10-28, 눌러서 바로 진행은 그대로).
3. `tools/p1-lanes/measure/driver.mjs` — cfg `engine: "webkit"` 옵션(iPhone 13 프로필).
(그 밖에 `docs/ops/*AUDIT*` 의 generated_at 만 바뀐 파일이 보일 수 있다 — 아래 체인 뒤 처리 규칙대로 되돌린다.)

## 할 일 (순서대로, 한 번에 하나)
### 1. 서비스 정보에 「AI 생성 그림 표기」 한 단락 추가 (사용자가 문장을 고른 것, 한 글자도 바꾸지 않는다)
`public/service-info.html` 은 한 줄짜리 HTML 이다. 마지막 `</section></body></html>` 앞, 기존 「AI 생성 음원 표기」 `<section>…</section>` 바로 뒤에 같은 모양의 섹션을 붙인다.
```
<section><h2>AI 생성 그림 표기</h2><p>배경·포스터·티저·인물 흉상·지도 노드 그림은 AI 이미지 생성 도구로 만든 그림입니다. 실제로 촬영한 사진이나 실존 인물의 초상, 외부 공식 자료는 포함하지 않습니다.</p></section>
```
- 이 파일의 줄바꿈·인코딩(UTF-8, BOM 없음)을 그대로 둔다. 파이썬으로 읽고 쓸 때 `newline=""` 로 바이트를 보존한다.
- 이 파일은 `docs/ops/PART1_9500_QUALITY_CONTRACT.json` 에 whole-file 해시로 봉인돼 있다. 손으로 계약을 고치지 않는다. 체인(`b2_finalize.sh`)이 `refresh-part1-9500-quality-contract-authority.mjs` plan/apply 로 다시 봉인한다(로그의 「9500 ok」).
- 편집 뒤 `node scripts/audit-part1-web-noads-public-disclosures.mjs` 가 통과하는지 확인한다.

### 2. 타입 검사와 DEV 확인
- `npm run -s typecheck:apps:read-only` 통과.
- DEV 서버(`npm run dev:part1`, 5173)를 띄워 `driver.mjs` 375×812 자연 완주 1회(cfg 는 `F:/temp/rescore-r153/cfg_m375.json` 을 복사해 `url`=`http://localhost:5173/`, `outRoot`=`F:/temp/r171-runs`, `name`=`r171_m375_dev`). 기대: `ended: ending-reached`, `issues` 전부 0, `audio.errors` 0. 확률적이라 `step-limit` 으로 끝나면 한 번 더. 끝나면 DEV 서버를 끈다.

### 3. 릴리스 체인 (브리프 「릴리스 체인」 3~7번 그대로)
- QA 서버 `npx vite --config apps/part1/vite.config.ts --port 5181 --strictPort --host 127.0.0.1` 백그라운드 → `node scripts/qa-part1-five-ending-dispatch.mjs http://127.0.0.1:5181/` → `output/part1-five-ending-dispatch/*/result.json` 5개 모두 `"pass": true` 인지 **파일 수정 시각이 방금인지** 확인 → QA 서버 종료.
- 증거 폴더 `G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/2026-10-28/lane-ui-r171/` 를 만들고 `dispatch/` 에 결과 5개를 `<ENDING>.result.json` 으로 복사.
- `P1_SKIP_PROMOTE=1 P1_LANE=lane-ui-r171 bash tools/local-tts-orchestrator/v2/b2_finalize.sh USER-20261028-P1-R171-UI > F:/temp/r171_chain.log 2>&1` (약 15분, 백그라운드 실행 후 로그 끝을 읽는다). 성공 기준: 로그 끝에 `preview https://....donggrolgamebook.pages.dev`, `readback 19 / 19`, `chain exit 0` 에 해당하는 종료, 증거 폴더 `content-guard.log` 끝이 `exit=0`.
  - `bounded-state-reachability ... stale_gameplay_inputs` 로 실패하면 엔딩 5개를 다시 돌린 뒤 체인을 다시 한다.
  - Cloudflare 배포가 「non-interactive … CLOUDFLARE_API_TOKEN」 로 한 번 실패하면 같은 빌드 폴더로 `npx wrangler pages deploy "<build>" --project-name=donggrolgamebook --branch=preview-260914 --commit-dirty=true` 만 손으로 다시 하고, 체인 스크립트의 readback `node -e` 블록을 같은 코드로 실행한다. 다른 이유의 실패는 고치지 말고 출력 그대로 보고한다.
- 체인 뒤 `git status --short` 에서 `docs/ops/*AUDIT*.json|md` 와 `PART1_CHAPTER_QUALITY.json` 중 **generated_at 만 바뀐 파일**은 `git show HEAD:<경로> > <경로>`(Bash, 바이트 그대로)로 되돌린다. `apps/part1/src/content/runtimeClosure.json`, `docs/ops/PART1_STEP02_TOOLCHAIN_LOCK.json`, `packages/app-runtime/src/assets/part1ImmutableMediaIndex.json`, `docs/ops/PART1_9500_QUALITY_CONTRACT.json` 의 변경은 봉인이니 둔다.

### 4. 배포본 검증 (체인이 만든 preview URL)
- 빌드 폴더(`F:/DonggriPlatform_Asset/staging/DonggrolGameBook/p1-production-builds/<최신>/p1/<해시>/`)의 `index.html` 에 `og:image`·`og:image:alt`·`twitter:card`·`twitter:image` 가 있고 주소가 `https://donggrolgamebook.pages.dev/p1/<hash>/generated/images/poster_ch01_yeouido_ash.webp` 모양인지, 그 파일이 같은 빌드 폴더 안에 실제로 있는지 확인한다.
- 같은 폴더의 `service-info.html` 에 새 단락이 들어갔는지, 배포본 `<preview>/service-info.html` 을 받아서도 확인한다(SPA HTML 로 덮이지 않았는지 본문으로 판단).
- `driver.mjs` 375×812 자연 완주를 **배포본 URL** 로 1회(`name`=`r171_m375_prev`, `outRoot`=`F:/temp/r171-runs`). 기대: `ended: ending-reached`, `issues` 0, `audio.errors` 0. 단일 경로 장면 자동 진행이 짧아졌는지 `steps.jsonl` 의 장면 체류 시간(같은 EVENT 가 이어진 단계 수)으로 r170 배포본 실행(`F:/temp/r166-runs/r169_m375_prev/steps.jsonl` 와 같은 구조)과 비교해 한 줄로 적는다(비교가 어려우면 「비교 불가」라고 쓴다).

## 하지 않는 것 (이번 레인)
- 추적 파일은 위 1번의 `public/service-info.html` 과 체인이 갱신하는 봉인 파일 외에는 고치지 않는다. 장 JSON·대사·그림·음성·점수표는 건드리지 않는다.
- 커밋·푸시·삭제·production 배포 금지. 테스트 빌드 폴더를 따로 만들지 않는다(체인 빌드를 쓴다).

## 산출물
최종 메시지(한국어, 350단어 이내): ① 바꾼 파일과 `git diff --stat`, ② 타입 검사·DEV 완주 결과, ③ 엔딩 5/5 와 체인 결과(preview URL, readback, content-guard), ④ 배포본 og 메타 확인(주소 원문), 서비스 정보 단락 확인, 배포본 완주 결과, ⑤ 이상한 점이나 실패(출력 그대로), ⑥ 돌려놓은 파일 목록, ⑦ 사용량(5시간·주간)은 러너가 찍는다.

## 멈춤 조건
위 산출물을 보고했을 때, 같은 이유로 측정·체인이 두 번 실패했을 때, 한도에 닿았을 때(어디까지 했는지 적는다), 메모리 부족(`ArrayMemoryError`, 커밋 메모리 60GB 이상)이면 5분 쉬고 한 번만 다시 하고 그래도 안 되면 멈추고 보고한다.
