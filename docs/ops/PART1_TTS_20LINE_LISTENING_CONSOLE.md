# Part 1 TTS 20-line Listening Console

- generated_at: 2026-08-12T22:15:45.291Z
- source_packet_generated_at: 2026-08-12T22:15:39.419Z
- runtime_audio_set_fingerprint: `f50b39a7dbdf132df11e3c5e2ddd892a1def802d3a161c353e013ecb12c0d86a`
- html: `docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.html`
- target_export_path: `docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT.json`
- template_only: true
- use_as_proof: false
- ready_for_manual_import: false
- public_go_allowed: false
- manual_score_autofill_allowed: false
- playback_observation_guard_enabled: true
- min_observed_playback_seconds_per_audio: 3
- total_observed_playback_seconds_required: 120
- default_decision_owner: (blank)
- default_exported_at: (blank)

## Operator Rules

- Listen to runtime and Chatterbox audio for every row before entering scores.
- Each runtime and Chatterbox audio control must accumulate at least 3 seconds of observed browser playback before export.
- The total observed TTS comparison playback must be at least 120 seconds across 40 audio controls.
- Keep every row pending until the listener has actually chosen a decision.
- Use an accountable decision_owner identity; placeholder names such as self-test, test, anonymous, sample, or role-only labels are rejected.
- For regen_needed or waive, enter the score actually heard for the current runtime; a low selected score intentionally keeps the export not ready until the issue is resolved.
- Every row must include a row-specific note, at least 24 characters and 5 words, with listening substance such as runtime, Chatterbox, TTS, voice, line, tone, pace, pronunciation, noise, volume, timing, or emotion.
- Near-duplicate notes that only change row numbers, order words, or tiny suffixes are rejected.
- Export JSON from the browser, then run npm run ops:part1:tts-evidence-closeout -- --confirm-real-listening so the closeout runner inspects duplicate download candidates, imports the real export, audits it, and reruns the doctor.
- Use --input on the closeout runner only after intentionally selecting an exact numbered browser download.
- This console is not proof and cannot open Public GO.

## Rows

| no | chapter | event_id | label | default_decision | runtime_score | chatterbox_score | runtime_audio | chatterbox_audio |
| ---: | --- | --- | --- | --- | ---: | ---: | --- | --- |
| 1 | CH01 | EV_CH01_BRIEFING | CH01 출격 브리핑 | pending |  |  | `public/generated/audio/tts/P1/CH01/EV_CH01_BRIEFING.mp3` | `public/generated/audio/tts-audition/P1/CH01/chatterbox-multilingual-v2/EV_CH01_BRIEFING.mp3` |
| 2 | CH01 | EV_CH01_BOSS_BROADCAST | CH01 보스 방송 | pending |  |  | `public/generated/audio/tts/P1/CH01/EV_CH01_BOSS_BROADCAST.mp3` | `public/generated/audio/tts-audition/P1/CH01/chatterbox-multilingual-v2/EV_CH01_BOSS_BROADCAST.mp3` |
| 3 | CH01 | EV_CH01_EXTRACTION | CH01 철수 판단 | pending |  |  | `public/generated/audio/tts/P1/CH01/EV_CH01_EXTRACTION.mp3` | `public/generated/audio/tts-audition/P1/CH01/chatterbox-multilingual-v2/EV_CH01_EXTRACTION.mp3` |
| 4 | CH01 | EV_CH01_EXTRACTION_PREP | CH01 철수 준비 | pending |  |  | `public/generated/audio/tts/P1/CH01/EV_CH01_EXTRACTION_PREP.mp3` | `public/generated/audio/tts-audition/P1/CH01/chatterbox-multilingual-v2/EV_CH01_EXTRACTION_PREP.mp3` |
| 5 | CH02 | EV_CH02_ENTRY | CH02 수문 진입 | pending |  |  | `public/generated/audio/tts/P1/CH02/EV_CH02_ENTRY.mp3` | `public/generated/audio/tts-audition/P1/CH02/chatterbox-multilingual-v2/EV_CH02_ENTRY.mp3` |
| 6 | CH02 | EV_CH02_SLUICE_BOSS | CH02 수문 보스 | pending |  |  | `public/generated/audio/tts/P1/CH02/EV_CH02_SLUICE_BOSS.mp3` | `public/generated/audio/tts-audition/P1/CH02/chatterbox-multilingual-v2/EV_CH02_SLUICE_BOSS.mp3` |
| 7 | CH02 | EV_CH02_EXTRACTION | CH02 철수 | pending |  |  | `public/generated/audio/tts/P1/CH02/EV_CH02_EXTRACTION.mp3` | `public/generated/audio/tts-audition/P1/CH02/chatterbox-multilingual-v2/EV_CH02_EXTRACTION.mp3` |
| 8 | CH02 | EV_CH02_EXTRACTION_PREP | CH02 철수 준비 | pending |  |  | `public/generated/audio/tts/P1/CH02/EV_CH02_EXTRACTION_PREP.mp3` | `public/generated/audio/tts-audition/P1/CH02/chatterbox-multilingual-v2/EV_CH02_EXTRACTION_PREP.mp3` |
| 9 | CH03 | EV_CH03_ENTRY | CH03 정원 진입 | pending |  |  | `public/generated/audio/tts/P1/CH03/EV_CH03_ENTRY.mp3` | `public/generated/audio/tts-audition/P1/CH03/chatterbox-multilingual-v2/EV_CH03_ENTRY.mp3` |
| 10 | CH03 | EV_CH03_BOSS_GARDEN | CH03 정원 보스 | pending |  |  | `public/generated/audio/tts/P1/CH03/EV_CH03_BOSS_GARDEN.mp3` | `public/generated/audio/tts-audition/P1/CH03/chatterbox-multilingual-v2/EV_CH03_BOSS_GARDEN.mp3` |
| 11 | CH03 | EV_CH03_EXTRACTION | CH03 철수 | pending |  |  | `public/generated/audio/tts/P1/CH03/EV_CH03_EXTRACTION.mp3` | `public/generated/audio/tts-audition/P1/CH03/chatterbox-multilingual-v2/EV_CH03_EXTRACTION.mp3` |
| 12 | CH03 | EV_CH03_EXTRACTION_PRESSURE | CH03 철수 압박 | pending |  |  | `public/generated/audio/tts/P1/CH03/EV_CH03_EXTRACTION_PRESSURE.mp3` | `public/generated/audio/tts-audition/P1/CH03/chatterbox-multilingual-v2/EV_CH03_EXTRACTION_PRESSURE.mp3` |
| 13 | CH04 | EV_CH04_ENTRY | CH04 분류장 진입 | pending |  |  | `public/generated/audio/tts/P1/CH04/EV_CH04_ENTRY.mp3` | `public/generated/audio/tts-audition/P1/CH04/chatterbox-multilingual-v2/EV_CH04_ENTRY.mp3` |
| 14 | CH04 | EV_CH04_BOSS_PICKER | CH04 분류기 보스 | pending |  |  | `public/generated/audio/tts/P1/CH04/EV_CH04_BOSS_PICKER.mp3` | `public/generated/audio/tts-audition/P1/CH04/chatterbox-multilingual-v2/EV_CH04_BOSS_PICKER.mp3` |
| 15 | CH04 | EV_CH04_EXTRACTION | CH04 철수 | pending |  |  | `public/generated/audio/tts/P1/CH04/EV_CH04_EXTRACTION.mp3` | `public/generated/audio/tts-audition/P1/CH04/chatterbox-multilingual-v2/EV_CH04_EXTRACTION.mp3` |
| 16 | CH04 | EV_CH04_PRE_BOSS_CHECK | CH04 보스 전 점검 | pending |  |  | `public/generated/audio/tts/P1/CH04/EV_CH04_PRE_BOSS_CHECK.mp3` | `public/generated/audio/tts-audition/P1/CH04/chatterbox-multilingual-v2/EV_CH04_PRE_BOSS_CHECK.mp3` |
| 17 | CH04 | EV_CH04_EXTRACTION_PREP | CH04 철수 준비 | pending |  |  | `public/generated/audio/tts/P1/CH04/EV_CH04_EXTRACTION_PREP.mp3` | `public/generated/audio/tts-audition/P1/CH04/chatterbox-multilingual-v2/EV_CH04_EXTRACTION_PREP.mp3` |
| 18 | CH05 | EV_CH05_ENTRY | CH05 종착역 진입 | pending |  |  | `public/generated/audio/tts/P1/CH05/EV_CH05_ENTRY.mp3` | `public/generated/audio/tts-audition/P1/CH05/chatterbox-multilingual-v2/EV_CH05_ENTRY.mp3` |
| 19 | CH05 | EV_CH05_BOSS_LINES | CH05 보스 대사 | pending |  |  | `public/generated/audio/tts/P1/CH05/EV_CH05_BOSS_LINES.mp3` | `public/generated/audio/tts-audition/P1/CH05/chatterbox-multilingual-v2/EV_CH05_BOSS_LINES.mp3` |
| 20 | CH05 | EV_CH05_EXTRACTION | CH05 철수 엔딩 | pending |  |  | `public/generated/audio/tts/P1/CH05/EV_CH05_EXTRACTION.mp3` | `public/generated/audio/tts-audition/P1/CH05/chatterbox-multilingual-v2/EV_CH05_EXTRACTION.mp3` |
