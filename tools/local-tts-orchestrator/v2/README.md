# P1 음성 v2 파이프라인 (2026-10-03)

장면 대사·내레이션·시스템 줄 **754줄 전부**를 줄 단위 음성으로 만드는 순서. 음성 생성은 로컬 엔진만 쓴다(외부 API 없음). 사용자 결정: 음성 생성(GPU 단계)은 다른 작업이 모두 끝난 뒤 **맨 마지막**에 한다.

## 0. 권위

| 무엇 | 위치 |
|---|---|
| 대본·연기 지시 잠금 (754줄: 대사 167·내레이션 455·시스템 132) | `docs/ops/PART1_TTS_LINE_LOCK_V2.json` — 쓰기/검사 `node scripts/part1-tts-line-lock-v2.mjs [--write --directions=…]` |
| 줄별 연기 지시 원본 | `F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator/directions-v2/directions-p1-754.json` |
| 내레이터 목소리 A 설계 | `F:/…/tts-orchestrator/narrator-v1/design/designs.json` (`A_archivist_male`) · 기준 테이크 `A_archivist_male.take1.wav` |
| 인물 목소리 참조 | `tools/local-tts-orchestrator/reference-manifest.json` (NPC 10명) |
| 게임이 읽는 음성 목록 | `apps/part1/src/content/approvedVoiceManifest.json` |

대본(장 JSON)을 고치면 잠금 검사가 `text_drift`로 실패한다 → 지시문을 고친 뒤 `--write`로 잠금을 다시 쓰고, 바뀐 줄만 다시 녹음한다.

## 1. 녹음 (GPU, 맨 마지막 단계)

```bash
bash tools/local-tts-orchestrator/v2/run_chapter.sh CH01
```

- 내레이션·시스템: Qwen3-TTS 1.7B VoiceDesign, 목소리 A + 줄별 흐름 지시, **문장 통째 1회 생성**(구절을 잘라 붙이지 않는다). 줄마다 1테이크 → 고르기 → 떨어진 줄만 2·3번째 테이크.
- 대사: CosyVoice3 instruct2, 인물 참조 + 줄별 어조, 문장 통째, 최대 4테이크(받아쓰기 일치 시 중단).
- 고르기: Whisper-small 받아쓰기 오차(숫자 있는 줄 ≤0.25, 그 외 ≤0.12) + CAM++ 목소리 유사도(≥0.5) + 길이 상한.
- 출력: `F:/…/tts-orchestrator/production-v3/<CH>/ (v2 = 10-03~07 시험본, 보존)` — `lines/<id>.wav`, `takes/`, `narration-selection.json`, `dialogue-results.jsonl`, 청취 페이지 `LISTEN_<CH>.html`.
- 속도(GTX 1660 Ti 6GB 실측): Qwen 1테이크 ≈ 55초, CH01(145줄) 전체 ≈ 2.5시간.

## 2. 사용자 청취·승인

`LISTEN_<CH>.html`을 듣고 어색한 줄 번호를 받는다 → 해당 `takes/`·`lines/` 파일만 지우고 `run_chapter.sh`를 다시 돌리면 그 줄만 새로 뽑는다. 승인 기록 id(예: `USER-2026xxxx-P1-VOICE-CH01`)를 받는다.

## 3. 승격 (게임 파일 변경)

```bash
node scripts/promote-part1-voice-v2.mjs --chapter=CH01 --source=F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator/production-v2/CH01 --plan
node scripts/promote-part1-voice-v2.mjs --chapter=CH01 --source=… --apply --approval-ref=<승인 id>
```

- 잠금 검사 통과 + 현재 문장과 같은 줄만 받는다. 빠진 줄이 있으면 거부(`--allow-partial`로 부분 승격).
- 인코딩: loudnorm −16 LUFS / TP −1.5 → 24 kHz 모노 MP3 64 kb/s → `public/generated/audio/tts/P1/<CH>/<blockId>_L<n>.mp3`(작업공간 루트 public/만 서빙됨).
- 매니페스트: 그 장의 해당 줄 cue를 교체·추가(`dialogue_line` / `narration_line`(speakerId `narrator`) / `system_line`(`system`)), 프롤로그·사건 단위 cue는 유지, 장면 순서로 재정렬. 기존 파일·매니페스트는 E:에 먼저 백업.
- 시험 실행: `--out-root=<scratch dir>`(리포지토리 미변경).

## 4. 봉인 체인 (승격 뒤)

1. `node scripts/ops-part1-cloudflare-handoff.mjs --apply --confirm-part1-cloudflare-handoff` (로컬 매니페스트만 씀)
2. `node scripts/refresh-part1-media-closure-v12.mjs --plan` → `--apply --confirm-part1-media-closure-v12 --plan-digest=… --attempt-id=…` (TTS 개수는 매니페스트에서 계산, `P1_HANDOFF_DAY`로 날짜 지정 가능)
3. `refresh-part1-runtime-art-overrides-derivative.mjs`(변화 없으면 생략) → `refresh-part1-9500-quality-contract-authority.mjs`(tts 지문 재도출) → `refresh-part1-step02-toolchain-source.mjs`
4. 다섯 엔딩 재현(`qa:part1:five-ending-dispatch`, 5181) → `qa:part1:content-guard` → 빌드(`VITE_PART1_ASSET_DELIVERY=same-origin-pages`) → preview 배포 → 읽기 검증 → 재채점.

## 5. 런타임

- EventScreen이 사건의 줄 cue를 장면 순서로 이어 재생, 조건으로 숨은 블록은 건너뜀, 내레이션 줄 재생 중엔 화자 표시 해제, 줄이 재생되기 전에 그 줄 글자가 다 보이도록 맞춤.
- 설정 「내레이션 음성」(기본 켬): 끄면 대사만 재생.
- 다음 사건의 앞 줄 2개를 미리 받음.

## 6. 음성 개수에 묶인 고정값 (매니페스트 기준으로 일반화됨)

- `audit-part1-web-media-deploy-closure.mjs`: tts 행 수 = 매니페스트 고유 파일 수.
- `refresh-part1-media-closure-v12.mjs`: `approved_tts` = 매니페스트 고유 파일 수.
- `audit-part1-voice-direction.mjs`·`toss-build-contract`: cue마다 파일 bytes/sha, mp3·ASCII 경로 — 승격 도구가 지킨다.
- 9500 품질 계약의 tts 블록: `refresh-part1-9500-quality-contract-authority.mjs`로 재도출.
- `audit-part1-cinematic-prologue.mjs`: 프롤로그 cue를 바꿀 때만.
