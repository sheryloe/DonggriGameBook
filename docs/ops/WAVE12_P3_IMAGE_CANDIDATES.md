# Wave 12 P3 이미지 후보

## 상태

- 생성 방식: Codex built-in `image_gen`
- 호출 수: 자산별 정확히 1회, 총 19회
- 기술 상태: `candidate`
- 사람 시각 승인: `false`
- 출시 승인: `false`
- 런타임 매핑 변경: 없음
- `media-pack.json`, `runtimeArtOverrides.json` 변경: 없음
- blocked rows: 0

## 결과

워크벤치의 P3 `replacement_required` 그룹 14개를 모두 처리했다. 6개 이상 키에서 재사용되던 CH11~CH15 배경 5개는 각각 2개 후보로 분리해 모든 배경 후보가 최대 5개 런타임 키만 담당하도록 제안했다.

| 종류 | 후보 수 | 바이트 |
|---|---:|---:|
| 배경 | 10 | 24,500,228 |
| 결과 카드 | 5 | 11,788,546 |
| 위협체 | 4 | 9,553,782 |
| 합계 | 19 | 45,842,556 |

모든 후보는 `1672x941` PNG다. 19개 target과 SHA256은 모두 고유하며, Codex generated-image authority 원본과 bytes/SHA256이 정확히 일치한다.

## 배경 분할

| source | candidate target | 제안 런타임 키 |
|---|---|---|
| `public/generated/images/bg_ch11_thousand_lane_relay_primary.webp` | `public/generated/images/p3_wave12_ch11_relay_approach_v01.png` | `ch11_approach`, `ch11_anchor`, `ch11_field`, `ch11_relay`, `ch11_triage` |
| 동일 | `public/generated/images/p3_wave12_ch11_relay_operations_v01.png` | `ch11_scavenge`, `ch11_prep`, `ch11_result`, `briefing_p3_ch11` |
| `public/generated/images/bg_ch12_bias_station_primary.webp` | `public/generated/images/p3_wave12_ch12_bias_intake_v01.png` | `ch12_entry`, `ch12_approach`, `ch12_anchor`, `ch12_field`, `ch12_audit` |
| 동일 | `public/generated/images/p3_wave12_ch12_bias_audit_v01.png` | `ch12_callsign`, `ch12_scavenge`, `ch12_prep`, `ch12_result`, `briefing_p3_ch12` |
| `public/generated/images/bg_ch13_white_log_archive_primary.webp` | `public/generated/images/p3_wave12_ch13_archive_arrival_v01.png` | `ch13_entry`, `ch13_approach`, `ch13_anchor`, `ch13_field`, `ch13_freezer` |
| 동일 | `public/generated/images/p3_wave12_ch13_archive_thaw_v01.png` | `ch13_slots`, `ch13_scavenge`, `ch13_prep`, `ch13_result`, `briefing_p3_ch13` |
| `public/generated/images/bg_ch14_medical_substation_primary.webp` | `public/generated/images/p3_wave12_ch14_substation_approach_v01.png` | `ch14_entry`, `ch14_approach`, `ch14_anchor`, `ch14_field`, `ch14_breaker` |
| 동일 | `public/generated/images/p3_wave12_ch14_substation_breakers_v01.png` | `ch14_lines`, `ch14_scavenge`, `ch14_prep`, `ch14_result`, `briefing_p3_ch14` |
| `public/generated/images/bg_ch15_sealed_relay_corridor_primary.webp` | `public/generated/images/p3_wave12_ch15_corridor_arrival_v01.png` | `ch15_entry`, `ch15_approach`, `ch15_anchor`, `ch15_field`, `ch15_evac` |
| 동일 | `public/generated/images/p3_wave12_ch15_handoff_chamber_v01.png` | `ch15_handoff`, `ch15_scavenge`, `ch15_prep`, `ch15_result`, `briefing_p3_ch15` |

## 결과·위협체

| source | candidate target | runtime keys |
|---|---|---|
| `public/generated/images/poster_ch11_thousand_lane_relay.webp` | `public/generated/images/p3_wave12_ch11_result_v01.png` | `CH11:result_p3_ch11` |
| `public/generated/images/poster_ch12_bias_station.webp` | `public/generated/images/p3_wave12_ch12_result_v01.png` | `CH12:result_p3_ch12` |
| `public/generated/images/poster_ch13_white_log_archive.webp` | `public/generated/images/p3_wave12_ch13_result_v01.png` | `CH13:result_p3_ch13` |
| `public/generated/images/poster_ch14_medical_substation.webp` | `public/generated/images/p3_wave12_ch14_result_v01.png` | `CH14:result_p3_ch14` |
| `public/generated/images/poster_ch15_sealed_relay_corridor.webp` | `public/generated/images/p3_wave12_ch15_result_v01.png` | `CH15:result_p3_ch15` |
| `public/generated/images/threat_resonance_priest.webp` | `public/generated/images/p3_wave12_ch12_threat_bias_marshal_v01.png` | `CH12:ch12_boss`, `CH12:boss_bias_marshal` |
| `public/generated/images/threat_white_yard_tower.webp` | `public/generated/images/p3_wave12_ch13_threat_archive_pursuer_v01.png` | `CH13:ch13_boss`, `CH13:boss_archive_pursuer` |
| `public/generated/images/threat_mist_transformer.webp` | `public/generated/images/p3_wave12_ch14_threat_substation_watcher_v01.png` | `CH14:ch14_boss`, `CH14:boss_substation_watcher` |
| `public/generated/images/threat_quarantine_sentinel.webp` | `public/generated/images/p3_wave12_ch15_threat_relay_judge_v01.png` | `CH15:ch15_boss`, `CH15:boss_relay_judge` |

## 프롬프트 세트

모든 호출은 `stylized-concept` 또는 `illustration-story` 용도로 구성했다. 공통 프롬프트는 고해상도 16:9 한국형 아포칼립스 시네마틱 게임 아트, 환경·챕터 고유 메커니즘 중심, 읽을 수 있는 텍스트·문자·숫자·로고·워터마크·UI·콜라주 금지를 포함한다. 배경은 CH11 relay 조사, CH12 편향 대기열, CH13 해동 아카이브, CH14 연쇄 전력망, CH15 누적 handoff를 서로 다른 시점으로 분리했다. 결과 카드는 각 선택의 비용을, 위협체는 Bias Marshal, Archive Pursuer, Substation Watcher, Relay Judge를 각각 고유 실루엣으로 요청했다.

## 검증 및 다음 게이트

- PNG magic/IHDR, bytes, dimensions, SHA256: 19/19 통과
- authority ↔ project copy bytes/SHA256: 19/19 exact match
- 고재사용 배경 후보당 제안 키 5개 이하: 10/10 통과
- 사람 시각 승인과 exact-hash 승인: 아직 수행하지 않음
- 런타임 mapping 및 출시 반입: 수행하지 않음

후보별 전체 source path, authority path, runtime target, bytes, dimensions, SHA256은 `WAVE12_P3_IMAGE_CANDIDATES.json`이 기계 판독 원본이다.
