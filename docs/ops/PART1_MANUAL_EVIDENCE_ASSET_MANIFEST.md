# Part 1 수동 모바일 증거 파일 해시 manifest

- 생성 시각: 2026-09-02T04:26:00.235Z
- 입력 폴더: `docs/ops/manual-evidence-assets`
- 허용 확장자: .heic, .heif, .jpeg, .jpg, .m4v, .mov, .mp4, .png, .webm, .webp
- screenshot 파일: 0
- video 파일: 0
- MANUAL-003 해시 입력 준비: false
- Public GO 허용: false

## 사용 방법

- 실제 기기에서 찍은 screenshot 또는 video 파일을 `docs/ops/manual-evidence-assets/` 아래에 둔다.
- `npm run ops:part1:evidence-assets`를 실행해 SHA-256을 계산한다.
- manifest의 `sha256` 값을 `docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json`의 `mobile.screenshot_sha256` 또는 `mobile.video_sha256`에 입력한다.
- 이 manifest는 해시 계산 도구일 뿐이며, 실제 모바일/audio 품질 판정을 대체하지 않는다.
- Public GO는 MANUAL-001/002/003 입력과 post-manual 98+ 리뷰가 모두 통과한 뒤에만 가능하다.

## Files

| kind | file | bytes | sha256 |
| --- | --- | ---: | --- |
