# P2 CH06~10 3단계 콘텐츠 하드닝 감사

- task: `T-113`
- status: `chapter_hardening_complete_integration_gaps_remain`
- audit integrity: **true**
- chapter hardening complete: **true**
- automatic content candidate ready: **false**
- integration ready: **false**
- 콘텐츠·runtime export: **T-113 hardener 적용** / audit 자체 쓰기: **보고서만**
- package·lock 변경: **없음**
- 사람/청취/실기기/950/release GO: **false / false / false / false / false**
- P1 선행 자동 gate: **true (51/51)**

## 판정

CH06~10을 Hook/Decision/Payoff 3단계로 고정했고, 모든 critical event의 Toss 광고 blackout 메타를 app-runtime과 Toss 하단 배너 소비자까지 연결했다. CH07은 선택·보스에서 추적 지수를 읽고, CH08은 찢긴 장부와 소각된 위조 패스의 비용을, CH09는 배출 팬과 열린 좌석의 수치·인명 대가를 결과에서 회수한다. ID·순서·조건·효과·보상·5개 결말과 CH06 retention은 보존됐다. 승인된 분리 자산이 없는 CH10 route media와 오디오·사람·실기기 증거는 그대로 gap이다.

| 챕터 | 제목 | 3단계 저작 | beats | 단계 미디어 키 | event blackout 메타 | 남은 gap |
|---|---|---|---:|---|---|---:|
| CH06 | 하강 관문 | PASS | 3 | PASS | PASS | 0 |
| CH07 | 적색 회랑 | PASS | 3 | PASS | PASS | 0 |
| CH08 | 봉쇄선의 방 | PASS | 3 | PASS | PASS | 0 |
| CH09 | 연기 저장고 | PASS | 3 | PASS | PASS | 0 |
| CH10 | 침하 항만 | PASS | 3 | PASS | PASS | 0 |

## 챕터별 Hook / Decision / Payoff 고정안

| 챕터 | 단계 | runtime event | 역할 | art | music |
|---|---|---|---|---|---|
| CH06 | hook | EV_CH06_ENTRY | 관문 경보와 등록 충돌 | ch06_entry | ch06_entry |
| CH06 | decision | EV_CH06_APPROACH | 대기열·침수·등록 중 압력을 고른다 | ch06_approach | ch06_approach |
| CH06 | payoff | EV_CH06_RESULT | 선택한 줄의 사람과 비용을 회수한다 | ch06_result | ch06_result |
| CH07 | hook | EV_CH07_ENTRY | 경광등 네 번 전 추격 압박 | ch07_entry | ch07_entry |
| CH07 | decision | EV_CH07_APPROACH | 은폐와 질주의 박자를 고른다 | ch07_approach | ch07_approach |
| CH07 | payoff | EV_CH07_RESULT | 통제 돌파와 기록 탈출의 비용을 회수한다 | ch07_result | ch07_result |
| CH08 | hook | EV_CH08_ENTRY | 죽은 행정과 복구 불가 선택 예고 | ch08_entry | ch08_entry |
| CH08 | decision | EV_CH08_FIELD_HUB | 장부 원본과 위조 패스 상태를 확정한다 | ch08_field | ch08_field |
| CH08 | payoff | EV_CH08_RESULT | 깨끗한 접근과 훼손 접근의 책임을 회수한다 | ch08_result | ch08_result |
| CH09 | hook | EV_CH09_ENTRY | 연기·좌석·보급의 동시 압박 | ch09_entry | ch09_entry |
| CH09 | decision | EV_CH09_APPROACH | 환기와 승선 여력 중 하나를 고른다 | ch09_approach | ch09_approach |
| CH09 | payoff | EV_CH09_RESULT | 누가 탔고 무엇이 남았는지 배송표로 회수한다 | ch09_result | ch09_result |
| CH10 | hook | EV_CH10_ENTRY | CH07~09 영수증을 항만 제어판에 겹친다 | ch10_entry | ch10_entry |
| CH10 | decision | EV_CH10_ROUTE | 공개 질서·계약선·증언선을 잠근다 | ch10_route | ch10_route |
| CH10 | payoff | EV_CH10_RESULT | 다섯 결말과 남겨진 사람을 회수한다 | ch10_result | ch10_result |

## 남은 구현 우선순위

| 순위 | gate | 범위 | 현재 증거 | 다음 구현 |
|---:|---|---|---|---|
| 1 | P2_voice_three_stage_event_coverage | P2 공통 | event_bound_stage_anchors=3/15 | 12개 앵커 안에서 각 챕터 핵심 장면 결속을 재배치하거나 승인된 범위에서 이벤트 앵커를 보강한다. |
| 2 | P2_audio_generated_and_listened | P2 공통 | generated=false, listening=false, casting=false | 7 BGM·12 Voice를 생성한 뒤 전 길이 청취·캐스팅 승인을 별도 import한다. |

## Toss 하단 광고 경계

surface state는 decision/combat 화면과 loading/cutscene/modal 동안 광고를 막는다. 추가로 P2의 모든 Hook/Decision/Payoff critical event에 `toss_ad_blackout`를 기록하고, app-runtime이 이를 `is_ad_blackout`으로 발행하며 Toss 하단 배너 소비자가 다시 fail-closed로 검사한다. Toss WebView 실기기 미노출 증거는 아직 false다. no-fill 또는 SDK 실패 시 게임은 광고 없이 계속되어야 한다.

## 미디어와 사람 증거

- P2 manifest: BGM 7/7, Voice 12/12
- 3단계 event-bound Voice: 3/15
- generation/listening/casting: false/false/false
- 생성 상태와 사람 청취·캐스팅·release 승인은 서로 대체하지 않는다.

## Hard invariant 검사

| 검사 | 결과 | 상세 |
|---|---|---|
| P1_dependency_automatic_gate | PASS | automatic=true, checks=51/51, human/timing/release=false/false/false |
| CH06_identity_hash | PASS | expected=b8c74473ec6a684c12133c0d6e67dd254f83a4fba97d8d01ecc22b1bc4c9484f, actual=b8c74473ec6a684c12133c0d6e67dd254f83a4fba97d8d01ecc22b1bc4c9484f |
| CH06_gameplay_hash | PASS | expected=99f756e82ee281a4ebe28f6b4b1047a3bd2ddd13f21e2255f12ec2b850a8a201, actual=99f756e82ee281a4ebe28f6b4b1047a3bd2ddd13f21e2255f12ec2b850a8a201 |
| CH06_runtime_source_field_parity | PASS | all private source fields match runtime export |
| CH07_identity_hash | PASS | expected=de11d10ad60eb17c4e81ee48b7997af7108cdce58dab3a52997c9996df234b3b, actual=de11d10ad60eb17c4e81ee48b7997af7108cdce58dab3a52997c9996df234b3b |
| CH07_gameplay_hash | PASS | expected=f210e1421ce90d9f7b44aaf442e3e82e6799f014d0afae9f21ef0d543daf2e5b, actual=f210e1421ce90d9f7b44aaf442e3e82e6799f014d0afae9f21ef0d543daf2e5b |
| CH07_runtime_source_field_parity | PASS | all private source fields match runtime export |
| CH08_identity_hash | PASS | expected=2a752932207da528160b6ec273901b4dff8ecd220d211914d0d9e041657d061e, actual=2a752932207da528160b6ec273901b4dff8ecd220d211914d0d9e041657d061e |
| CH08_gameplay_hash | PASS | expected=87b524e22dddd9b761c64d9ed3d241f35f5020aa9991e7a05addf7dfe4384fdf, actual=87b524e22dddd9b761c64d9ed3d241f35f5020aa9991e7a05addf7dfe4384fdf |
| CH08_runtime_source_field_parity | PASS | all private source fields match runtime export |
| CH09_identity_hash | PASS | expected=febd9386fd0aebe199f460b8847c83bfae1a5f48e97e59b4e2dbc722599e7e99, actual=febd9386fd0aebe199f460b8847c83bfae1a5f48e97e59b4e2dbc722599e7e99 |
| CH09_gameplay_hash | PASS | expected=42939e4fd22ff5a89546d85d9d6ff6177e38911bc4c9a91046c74569e437d7b0, actual=42939e4fd22ff5a89546d85d9d6ff6177e38911bc4c9a91046c74569e437d7b0 |
| CH09_runtime_source_field_parity | PASS | all private source fields match runtime export |
| CH10_identity_hash | PASS | expected=219597dd33ff02c0f5c9566e39d6ff01f6359f7dae52a19d95be98c714cd62b6, actual=219597dd33ff02c0f5c9566e39d6ff01f6359f7dae52a19d95be98c714cd62b6 |
| CH10_gameplay_hash | PASS | expected=d3ab21bfa3be8261d7137db5284f6f6f758249f3d8481596bb1d01bc69d81b68, actual=d3ab21bfa3be8261d7137db5284f6f6f758249f3d8481596bb1d01bc69d81b68 |
| CH10_runtime_source_field_parity | PASS | all private source fields match runtime export |
| CH06_RET_gate_widget | PASS | gate_stability=7/7 |
| CH06_RET_route_pressure | PASS | pressure_choices=5/5 |
| CH06_RET_approach_divergence | PASS | choices=3, distinct_next=3 |
| CH06_RET_callbacks_and_anchor | PASS | callbacks=3/3, anchor_routes=broker_lane,official_lane,witness_chain |
| CH06_RET_do_jaeyoon_binding | PASS | bound_dialogue=5/5 |
| CH06_RET_guarded_relief | PASS | guarded=3/3 |
| CH06_RET_runtime_export | PASS | private source fields match runtime export |
| CH06_RET_weighted_gate_runtime | PASS | gate stability resolver keeps queue + flood*2 + pursuit*2 weighting |
| TOSS_general_surface_ad_guard | PASS | decision/combat screens are ineligible and loading/cutscene/combat/modal states suppress ads |
| human_claims_protected | PASS | human/listening/device/950/release=false/false/false/false/false/false/false/false |

## Negative mutations

| mutation | 결과 | 차단 검사 |
|---|---|---|
| p1-dependency | PASS | P1_dependency_automatic_gate |
| identity-drift | PASS | CH06_identity_hash |
| gameplay-drift | PASS | CH07_gameplay_hash |
| runtime-export-drift | PASS | CH08_runtime_source_field_parity |
| three-stage-metadata | PASS | CH06_three_stage_authored |
| critical-ad-marker | PASS | CH06_critical_ad_blackout_metadata |
| event-blackout-runtime | PASS | TOSS_event_level_blackout_runtime |
| ch06-retention | PASS | CH06_RET_gate_widget |
| ch07-pursuit | PASS | CH07_pursuit_to_rhythm_and_boss |
| ch08-irreversible | PASS | CH08_irreversible_ledger_and_pass_state |
| ch08-payoff-readback | PASS | CH08_exact_damage_and_burn_payoff_readback |
| ch09-valve | PASS | CH09_valve_fan_decision_state |
| ch09-dialogue | PASS | CH09_isoran_dialogue_and_result_cadence |
| ch09-payoff-readback | PASS | CH09_valve_state_payoff_readback |
| ch10-route-recall | PASS | CH10_order_broker_witness_receipt_recovery |
| ch10-route-art-collision | PASS | CH10_route_payoff_unique_media |
| ch10-route-music-collision | PASS | CH10_route_payoff_unique_media |
| ch10-route-audio-collision | PASS | CH10_route_payoff_unique_media |
| false-human | PASS | human_claims_protected |

## 범위 밖

package/lock 수정, CH10 미승인 route media 연결, 이미지·음성·BGM 생성, 사람 증거 import, 점수·GO 상승, 번들/dist/AIT, Git 작업, 배포는 수행하지 않았다.

