# Music Making

P2-P4용 Google Lyria BGM 24곡을 사람이 직접 생성하고 검토하기 위한 작업 폴더다. API 키나 자동 Google 계정 조작은 사용하지 않는다.

## 작업 순서

1. `PROMPTS.md`에서 한 곡의 프롬프트를 그대로 복사해 Google Lyria에 입력한다.
2. 결과물을 프롬프트에 적힌 정확한 파일명으로 내보낸다.
3. 24개 파일을 모두 `drop` 폴더에 넣는다.
4. 저장소 루트에서 `npm run qa:wave11:media`를 실행해 파일명·프롬프트·매니페스트 정합성을 검사한다.
5. 기존 후보 importer의 dry-run을 실행한다.
   - `npm run ops:import-bgm-candidates:part2-4 -- --source-dir "Music Making/drop"`
6. 기술 검사가 통과해도 생성·청취·루프·장면 적합성·출시 승인은 모두 `false`다. 실제 청취 후 `review/README.md` 절차를 따른다.

## 고정 규칙

- 곡 수: 정확히 24
- Part 분배: P2 7곡, P3 5곡, P4 12곡, 총 24곡
- 출력: stereo MP3, 44.1 kHz 또는 48 kHz
- 길이 목표: 120~180초
- 보컬, 합창, 음성 질감, 가사, 제목 낭독 금지
- 첫 마디와 마지막 마디가 페이드아웃이나 강한 충격음 없이 루프되어야 한다.
- 다른 이름으로 저장하거나 기존 런타임 파일을 덮어쓰지 않는다.

`manifest.json`은 작업 폴더의 파일명 계약이고, `../public/runtime-content/music-making.json`은 런타임용 계약이다. 두 파일과 기존 `PART2_4_GEMINI_BGM_BATCH_KIT.json`의 24개 행은 감사 스크립트가 함께 검증한다.
