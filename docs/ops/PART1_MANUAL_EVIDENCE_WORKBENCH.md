# Part 1 수동 증거 통합 Workbench

- 생성 시각: 2026-08-12T22:15:44.377Z
- HTML: `docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH.html`
- JSON: `docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH.json`
- 수동 packet 기준: 2026-08-12T22:15:39.709Z
- TTS 비교 packet 기준: 2026-08-12T22:15:39.419Z
- runtime/Chatterbox 준비: 20/20, 20/20
- Public GO 자동 선언: false

## 사용 순서

1. `docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH.html`을 브라우저에서 연다.
2. 상단 진행률을 보면서 `runtime→Chatterbox 비교 재생`, `다음 미완료 줄`, `모든 오디오 정지`, row별 빠른 판정 버튼으로 20개 줄의 runtime/Chatterbox 청취 점수와 결정을 채운다.
   - 단축키: `P` 비교 재생, `N` 다음 줄, `1` runtime 유지, `2` Chatterbox 승격, `3` 재생성 후보, `4` waiver.
3. 실제 360-430px 모바일 기기에서 `현재 화면 폭 입력`, `테스트 시작 시각 입력`, `audio unlock 통과 기록` 버튼으로 모바일 timestamp를 채운 뒤 첫 3분 체감 점수와 메모를 사람이 입력한다.
4. 스크린샷 또는 동영상 증거 파일을 workbench의 파일 선택 칸에 넣어 SHA-256을 자동 계산한다.
5. 같은 파일을 `docs/ops/manual-evidence-assets/` 아래에 둔다.
6. `npm run ops:part1:evidence-assets`로 증거 파일 해시 manifest를 갱신한다.
7. workbench에서 `PART1_MANUAL_EVIDENCE_FILLED.json`을 export한다.
8. `npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json`을 실행한다.
9. `npm run qa:part1:gates`, `npm run qa:part1:manual-proof`, `npm run qa:part1:completion-path`를 이어서 실행한다.

이 workbench는 실제 증거를 만들지 않는다. 사람이 입력한 증거를 importer가 검증할 수 있는 형태로 묶는다.
