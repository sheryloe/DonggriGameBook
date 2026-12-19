# 레인 지시: 첫 로드 줄이기 설계 (행 9·94) — 읽기 전용, 보고서만

`tools/p1-lanes/cli/P1_LANE_WORKER_BRIEF.md` 규칙을 따른다(계정은 kbs0213). **추적 파일을 고치지 않는다.** 브라우저·DEV 서버를 띄우지 않는다(다른 작업자가 배포본을 측정 중이다). 파일·번들 분석은 node/python 스크립트로 한다. 최신 커밋 929b8bb(r173).
## 배경
재채점 r167 행 9·94(각 70점)의 조건: 진입 JS 300KB 이하(r169로 201KB 충족), **첫 로드 총량 2,000KB 이하**(지금 디코드 2,863KB / 전송 1,450KB), 375 LCP 0.4초 이하(중앙값 ~420ms). 첫 로드 구성(r169 배포본, 375): bootstrap.json 792KB, App 청크 249KB, 음성 목록 청크 172KB, 진입 스크립트 201KB, vendor-react 139KB, CSS 158KB, 1장 그림 ~1.1MB(포스터 232·티저 203·흉상 185·배경 141+134·티저 127·119). 읽을 곳: `apps/part1/src/loaders/contentLoader.ts`·`runtimeLoadPolicy.ts`(preloadEventMedia/preloadChapterEntryMedia), `apps/shared/createGameViteConfig.ts`(manualChunks, 슬림 플러그인), `public/runtime-content/part1/bootstrap.json`, `scripts/ops-part1-9500-step02-runtime-closure.mjs`·미디어 closure 문서(무엇이 해시로 봉인돼 있는지).
## 할 일
1. 첫 화면(타이틀→프롤로그→1장 브리핑)에 **실제로 필요한 바이트**를 코드로 추적해 구성표를 만든다(디코드/전송, 필요 시점: 즉시/첫 상호작용/1장 진입/이후).
2. 2,000KB 아래로 가는 안을 3개 이하로 설계한다. 각 안마다: 줄어드는 양(숫자), 바꿀 파일, 건드리는 봉인·핀(runtime closure, 미디어 closure, bootstrap 해시, 의미 권위, STEP-02 파일 수 등)과 재고정 비용, 사용자가 체감하는 위험(그림이 늦게 뜸, 오프라인 등), 되돌리는 법.
3. 가장 추천하는 안 하나와 근거, 구현 순서(앱 세션이 따라 할 수 있게), 검증 방법(어떤 수치를 어떻게 재는지).
## 산출물
`evidence/DonggrolGameBook/2026-10-28/lane-firstload/FIRSTLOAD_PLAN.md` 와 최종 메시지(300단어 이내, 구성표 요약·추천안·위험).
