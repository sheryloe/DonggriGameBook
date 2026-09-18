# Part 1 BGM Chronological Listening Console

- generated_at: 2026-07-14T07:17:28.572Z
- source_bgm_system_generated_at: 2026-07-13T06:47:51.722Z
- html: `docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.html`
- target_export_path: `docs/ops/PART1_BGM_CHRONO_LISTENING_EXPORT.json`
- template_only: true
- use_as_proof: false
- ready_for_manual_import: false
- public_go_allowed: false
- substitutes_tts_or_mobile_proof: false
- draft_recovery_enabled: true
- draft_download_name: `PART1_BGM_CHRONO_LISTENING_DRAFT.json`
- scene_fit_guard_enabled: true
- min_scene_fit_rationale_chars: 48
- min_scene_fit_rationale_words: 7
- playback_observation_guard_enabled: true
- min_observed_playback_seconds_per_row: 20
- total_observed_playback_seconds_required: 160

## Operator Rules

- Listen to the 8 BGM tracks in slot order before the TTS 20-line listening session.
- Use this only to catch mood, loop, masking, or mobile-start risks.
- The download button stays locked until all 8 rows have scores, risk checks, decisions, narrative function, scene-fit rationale, concrete notes, accountable non-placeholder reviewer, timestamp, and playback.
- Each row must accumulate at least 20 seconds of observed browser playback before export; total observed playback must be at least 160 seconds.
- Each row must explain why this BGM fits the current scene or game function in at least 48 characters and 7 words, anchored to the track title/source.
- Each note must be row-specific, at least 24 characters, at least 5 words, and mention listening substance such as mood, loop, TTS masking, mobile start, mix, voice, or ambience.
- Near-duplicate notes that only change row numbers, order words, or tiny suffixes are rejected.
- Use Download Draft and Load Draft only to prevent local note loss during the listening pass; a draft is not proof and cannot be imported.
- Use the row status column and first incomplete row hint to finish missing fields without guessing.
- Use an accountable reviewer identity; placeholder names such as self-test, test, anonymous, sample, or role-only labels are rejected.
- Do not use BGM context as a replacement for the TTS human listening export.
- Do not use BGM context as a replacement for physical mobile/Toss-like WebView proof.
- Export JSON from the browser, then place it at docs/ops/PART1_BGM_CHRONO_LISTENING_EXPORT.json for audit if you want to preserve notes.
- This console is not proof and cannot open Public GO.

## Tracks

| slot | title | source | default_decision | audio | sha256 |
| ---: | --- | --- | --- | --- | --- |
| 1 | Beneath The Concrete | Beneath_The_Concrete.mp3 | pending | `public/generated/audio/bgm/P1/system/P1_BGM_01_BENEATH_THE_CONCRETE.mp3` | `afd77a463ea7adc28b2c80a34ff8d8efc761db4333751c929f5345fdae7dfeab` |
| 2 | Terminal Room | Terminal_Room_.mp3 | pending | `public/generated/audio/bgm/P1/system/P1_BGM_02_TERMINAL_ROOM.mp3` | `191048a4ecec35e89824a208f2d7e18fae5d9c2d52bb9f9503d9e5f28ee89853` |
| 3 | Under Observation | Under_Observation.mp3 | pending | `public/generated/audio/bgm/P1/system/P1_BGM_03_UNDER_OBSERVATION.mp3` | `2bf2d81b91b148ea752a9656554ae697f54679036b37f7a9531f5690ca724667` |
| 4 | Hydraulic Stalking | Hydraulic_Stalking.mp3 | pending | `public/generated/audio/bgm/P1/system/P1_BGM_04_HYDRAULIC_STALKING.mp3` | `cff13cfd5bb0238ab094707e6871d3c529813c8f6b868c772585fcda12d27e52` |
| 5 | Quiet at Thirty Stories | Quiet_at_Thirty_Stories.mp3 | pending | `public/generated/audio/bgm/P1/system/P1_BGM_05_QUIET_AT_THIRTY_STORIES.mp3` | `92a6e70664a004102a8a4d87bb6f12ca8570ce0f2b3ef7f3ae1357f9d33235fe` |
| 6 | Beneath the Surface | Beneath_the_Surface.mp3 | pending | `public/generated/audio/bgm/P1/system/P1_BGM_06_BENEATH_THE_SURFACE.mp3` | `e7a5117c27b067a4066947e7506298d5a3574bc89e786c0d3c0c98598e34263c` |
| 7 | One Quiet Room | One_Quiet_Room.mp3 | pending | `public/generated/audio/bgm/P1/system/P1_BGM_07_ONE_QUIET_ROOM.mp3` | `444c6a8db81b564e039b8b2ed1a1e175e1263aad76f5ade27508a9ef3a17162a` |
| 8 | The Midnight Broadcast | The_Midnight_Broadcast.mp3 | pending | `public/generated/audio/bgm/P1/system/P1_BGM_08_THE_MIDNIGHT_BROADCAST.mp3` | `082bbb89dd2902fd8bdb8a59ddece77a8a833be480a9a4a7dfda97975df70620` |
