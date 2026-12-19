# Part 1 BGM System Audit

- generated_at: 2026-09-18T07:00:48.385Z
- pass: true
- scope: Part 1 chronological 8-track BGM system
- slot_order_pass: true
- assets: 8/8
- mapped_music_keys: 53/53
- screen_hooks: 9/9
- track_distribution_pass: true
- audio_mixer_pass: true

## Chronological Tracks

| slot | title | file | bytes | sha256 | status |
|---:|---|---|---:|---|---|
| 1 | Beneath The Concrete | public/generated/audio/bgm/P1/system/P1_BGM_01_BENEATH_THE_CONCRETE.mp3 | 1941046 | 6e4de61fe140b5a0d05befd671f967244f8a670ed32b46b9b66df46ee4f464e5 | pass |
| 2 | Terminal Room | public/generated/audio/bgm/P1/system/P1_BGM_02_TERMINAL_ROOM.mp3 | 1619426 | 1a18d499ac713beaea633e0153e5a2323a8a52757448364e661a57f4ca23af93 | pass |
| 3 | Under Observation | public/generated/audio/bgm/P1/system/P1_BGM_03_UNDER_OBSERVATION.mp3 | 2631933 | d0ddc80b11aa8337bd817f04251410f918edc12aa75522b93702aefa20c41fe7 | pass |
| 4 | Hydraulic Stalking | public/generated/audio/bgm/P1/system/P1_BGM_04_HYDRAULIC_STALKING.mp3 | 1984305 | f04929ed44bd4184656511936357e16f48de38d3b732aa82deaff068bfbce847 | pass |
| 5 | Quiet at Thirty Stories | public/generated/audio/bgm/P1/system/P1_BGM_05_QUIET_AT_THIRTY_STORIES.mp3 | 1941046 | ba445f64dceee63b615884c822bbf7a214e64aeb9aa5a1916dd6cc36f9bd6db4 | pass |
| 6 | Beneath the Surface | public/generated/audio/bgm/P1/system/P1_BGM_06_BENEATH_THE_SURFACE.mp3 | 1599991 | 20a34e8423358f13f977e9173ae8b07c7faf4eed0208a3d10128522e7ec6d5a1 | pass |
| 7 | One Quiet Room | public/generated/audio/bgm/P1/system/P1_BGM_07_ONE_QUIET_ROOM.mp3 | 2530995 | 62d315f8cbac4cc2c303676832d00cbf6c1668e5caf1ec462a9f0a12070deeaf | pass |
| 8 | The Midnight Broadcast | public/generated/audio/bgm/P1/system/P1_BGM_08_THE_MIDNIGHT_BROADCAST.mp3 | 1854529 | e480cd983d741a5a578acb0c4a9d3625358e05f71403f07bf8109775f885aee6 | pass |

## Screen Hooks

| file | imports bgm | calls startPart1Bgm |
|---|---|---|
| apps/part1/src/screens/PrologueScreen.tsx | true | true |
| apps/part1/src/screens/BriefingScreen.tsx | true | true |
| apps/part1/src/screens/ChapterMapScreen.tsx | true | true |
| apps/part1/src/screens/EventScreen.tsx | true | true |
| apps/part1/src/screens/BattleScreen.tsx | true | true |
| apps/part1/src/screens/SafehouseScreen.tsx | true | true |
| apps/part1/src/screens/DeadlineConsequenceScreen.tsx | true | true |
| apps/part1/src/screens/ResultScreen.tsx | true | true |
| apps/part1/src/screens/FailureScreen.tsx | true | true |

## Unmapped Music Keys

- none

## Track Distribution

| track | references |
|---|---:|
| bgm01 | 8 |
| bgm02 | 9 |
| bgm03 | 6 |
| bgm04 | 15 |
| bgm05 | 11 |
| bgm06 | 9 |
| bgm07 | 9 |
| bgm08 | 5 |

## Audio Mixer

| check | pass |
|---|---|
| storage_key | true |
| exports_get_set | true |
| channel_multiplier | true |
| app_toggle | true |
| app_sliders | true |
| css_panel | true |
