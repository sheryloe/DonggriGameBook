# P1 Cloudflare R2 실행 계획

- Wrangler: `4.122.0`
- Bucket: `donggrolgamebook-p1-media`
- Immutable prefix: `p1/7ec930d2119b3268`
- Closure: 195 files / 52267463 bytes / `7ec930d2119b3268ea2002a28cc91f9a1ed648cb08db5cf8f77485288cf6e98a`
- Manifest: `G:\Donggri_DevDrive\storage\codex-control\reports\DonggrolGameBook\2026-09-06\p1-cloudflare-staging-handoff\upload-manifest.json`
- Staging: exact Web origin과 Cloudflare 인증을 받은 뒤 bucket/CORS/r2.dev/upload/remote SHA-256 audit + 텍스트 자산 압축 확인
- Production: exact custom domain과 zone ID를 받은 뒤 domain/cache rule/tiered cache/r2.dev disable/실URL audit + 텍스트 자산 압축 확인
- 금지: 기존 object 덮어쓰기, 삭제, purge, manifest 밖 업로드, 토큰 기록

## 2026-09-06 갱신

- 2026-08-13 매니페스트(125 files / `d7beea9f45bad66a…`)는 폐쇄가 옮겨가 더 이상 현재 미디어를 가리키지 않는다. 역사 증거로 보존하고 새 매니페스트로 대체했다.
- 195개 object 전부 로컬에 있고 bytes·SHA-256이 불변 색인과 일치함을 확인했다(업로드 0건).
- 압축 확인을 두 단계에 추가했다: 무압축 origin에서는 저속망 첫 화면이 예산을 넘긴다(WI-129). 브로틀리 적용 시 첫 CTA 14.3초 → 4.6초.
