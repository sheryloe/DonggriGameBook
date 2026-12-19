# Toss-First Runtime Surface Audit

- Pass: true
- Checks: 10/10
- Ad-eligible screens: world_map, safehouse, loot_resolution, result_summary, ending_gallery

| Check | Pass | Detail |
| --- | --- | --- |
| schema_and_event_are_versioned | true | The runtime publishes a versioned, stable Toss surface event. |
| eligible_screens_are_bounded | true | Only stable screens may request a banner: world_map, safehouse, loot_resolution, result_summary, ending_gallery. |
| unsafe_states_fail_closed | true | Boot, loading, cutscene, combat-critical, event-blackout, and blocking-modal states cannot be ad eligible. |
| combat_is_explicitly_classified | true | Boss introduction and combat remain ad-free critical gameplay. |
| app_publishes_runtime_transitions | true | Chapter, event, screen, narrative reveal, and authored blackout changes update the Toss shell. |
| ending_playback_blocks_banner | true | Ending video or voice-sensitive playback makes result/gallery surfaces ad-ineligible. |
| bounded_game_scroll_region | true | The game owns one bounded scroll region between Toss chrome and the bottom rail. |
| audio_controls_meet_touch_floor | true | Shared audio controls meet the 44px minimum touch target. |
| audio_lifecycle_is_guarded | true | Backgrounding pauses audio and foregrounding requires the existing lifecycle path. |
| surface_contract_never_scores_ads | true | Ad state is isolated from scoring and gameplay rewards. |

광고 상태는 게임 점수·보상·완료 판정과 분리되며, 불명확한 화면 상태는 광고 비허용으로 처리합니다.
