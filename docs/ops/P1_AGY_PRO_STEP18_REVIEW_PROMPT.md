DonggrolGameBook P1 STEP-18 독립 고난도 감사다. 제공된 line-numbered read-only snapshot만 사용하고 도구를 호출하거나 파일을 수정하지 마라.

Finding-first로 다음을 검토하라.
1. UI-only runner가 window.__part1, page.evaluate, locator.evaluate, 직접 engine/store 호출 없이 실제 보이는 DOM 입력만 쓰는지.
2. report가 3회 CH05 ending 완주, 각 최소 choices/battles, reload exact, map navigation, media blackout, offline click, reconnect, page error zero를 실제로 증명하는지.
3. 테스트 드라이버가 탈출 노드 지연이나 deterministic Math.random으로 결과를 허위 조작하는지, 아니면 허용 가능한 재현성/경로 선택인지.
4. 활성 spec STEP-17~20에서 현재 로컬 증거만으로 닫을 수 있는 누락과 외부 물리/인간/독립리뷰 blocker를 분리하라.
5. 품질 claim은 반드시 QUALITY_HOLD / UNPROVEN이어야 한다.

각 finding에 severity(P0-P3), file:line, 근거, 최소 수정안을 적어라. P0/P1이 없으면 명시하고, 마지막에 다음 3개 안전 작업을 제시하라.
