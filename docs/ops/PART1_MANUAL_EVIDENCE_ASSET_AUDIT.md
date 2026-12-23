# Part 1 수동 모바일 증거 파일 감사

- 생성 시각: 2026-09-02T04:26:00.255Z
- 감사 통과: true
- MANUAL-003 해시 입력 준비: false
- 파일 수: 0
- screenshot: 0
- video: 0
- 공개 테스트 GO 허용: false

## 검사

| ID | 상태 | 요구사항 | 증거 |
|---|---|---|---|
| ASSET-001 | 통과 (pass) | 모바일 증거 파일 해시 manifest 생성기가 실행 가능해야 한다. | exit=0, schema=donggrol.part1.manual_evidence_asset_manifest.v1 |
| ASSET-002 | 통과 (pass) | manifest schema가 고정되어야 한다. | schema=donggrol.part1.manual_evidence_asset_manifest.v1 |
| ASSET-003 | 통과 (pass) | 기록된 파일은 읽을 수 있고 screenshot/video SHA-256만 포함해야 한다. | files=0, hashed=0, invalidHashes=0, unreadable=0, unsupported=0 |
| ASSET-004 | 통과 (pass) | 해시 manifest만으로 공개 테스트 GO가 열리면 안 된다. | public_go_allowed=false |

## 다음 단계

- 실제 기기 screenshot/video 증거를 docs/ops/manual-evidence-assets/ 아래에 둔 뒤 npm run ops:part1:evidence-assets를 다시 실행한다.
