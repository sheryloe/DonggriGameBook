# P2-P4 Human Evidence Kit

- status: `operator_templates_ready_real_evidence_pending`
- source packet: `7b818357b3ad2fd7b913851ab5566dadc7a9f8b5a69af7ba57469f05fdb8ef51`
- human evidence proven: `false`
- scorecard recompute allowed: `false`
- release GO: `false`

## 완료 계약

각 Part는 오디오 전수 청취, 서로 다른 참가자 3명의 블라인드 플레이, 현재 비주얼 전수 검수, Web/PWA와 Toss WebView 실기기 세션을 모두 제출해야 한다. 모든 평가 점수는 48/50 이상이어야 하며 캡처 파일의 실제 SHA-256과 바이트 수가 기록값과 일치해야 한다.

| Part | Audio rows (B/S/V/SV) | Missing (B/S/V/SV) | Visual rows | Blind sessions | Device modes |
| --- | --- | --- | ---: | ---: | --- |
| P2 | 35 (7/4/12/12) | 7/0/12/12 | 26 | 3 | web_pwa, toss_webview |
| P3 | 20 (5/4/11/0) | 5/0/11/0 | 38 | 3 | web_pwa, toss_webview |
| P4 | 39 (12/10/17/0) | 12/0/11/0 | 45 | 3 | web_pwa, toss_webview |

## 실행 순서

1. BGM 파일을 정확한 runtime path에 넣고 `npm run audio-prompts:part2-4`와 `npm run ops:part2-4:human-evidence-kit`을 다시 실행한다.
2. 해당 Part의 `.template.json`을 `PARTx_HUMAN_EVIDENCE_FILLED.json`으로 만든 뒤 실제 세션 중에만 값을 기록한다.
3. 캡처 파일은 허용된 E evidence 또는 G reports 경로에 보관하고 SHA-256·바이트·시각을 입력한다.
4. `npm run ops:part2-4:import-human-evidence -- --input docs/ops/PARTx_HUMAN_EVIDENCE_FILLED.json --confirm-real-evidence`를 실행한다.
5. importer 통과 뒤에도 출시 GO는 닫힌 상태이며, 별도 scorecard recompute와 전체 캠페인 회귀가 필요하다.

## 운영자 선언

`본인은 이 증거를 실제로 직접 수행하고 기록했으며 자동 생성 평가가 아님을 확인합니다.`

