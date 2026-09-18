# P1 Web 외부 인계 계약

- 로컬 Web 기술 후보: `true`
- release complete: `false`
- Cloudflare 변경: `false`
- Toss 변경: `false`
- TTS runtime promotion: `true` (p1_ch01_prologue_yoon_haein_cosyvoice3_medium_v003, `40a747ba4c3dd7d57e0f6d62b63258c1344bcf12cd2b114e33dc16cfba0ece81`)

## Cloudflare 후속 권위

- bucket: `donggrolgamebook-p1-media`
- prefix: `p1/f284197203d5ebdd`
- closure: 125 files / 44537035 bytes / `f284197203d5ebdd7578e154f36c83a2aa5ef8ebad42ec26a74ed7894efa4e01`
- 공개 연결은 사용자 도메인과 별도 deploy 승인을 받은 뒤에만 수행한다.

## 순서

1. 감정형 TTS medium.v003 로컬 승격 완료; CDN 업로드는 후속 manifest와 함께 검증
2. Cloudflare staging 및 공개 Web 주소 연결
3. 실제 desktop/mobile Web 검증
4. Web 안정화 후 Toss 작업 시작
5. Flow 영상은 승인된 exact 파일이 생길 때 별도 삽입
