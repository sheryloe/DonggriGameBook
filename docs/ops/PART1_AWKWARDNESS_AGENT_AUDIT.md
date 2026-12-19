# Part 1 어색함 감사

- 생성 시각: 2026-09-04T10:10:15.067Z
- 범위: Part 1 CH01~CH05
- 점수: 100/100
- 상태: pass
- critical: 0
- major: 0
- minor: 0
- info: 146
- 점수 정책: critical과 major만 감점합니다. global duplicate와 similar n-gram은 info로만 기록합니다.
- 자체 테스트: pass

## 위험 분류

- 같은 이벤트 안의 동일 라벨: P0 / major
- 실제 `next_event_id` 그래프로 직접 이어지는 이벤트의 동일 라벨: P1 / major
- 그 밖의 전역 반복 및 유사 n-gram: info (점수 제외)
- 위치 표시는 원문 첫 등장 검색이 아니라 eventId/choiceId 범위 안에서 계산하며 authority 필드를 함께 기록

## 챕터별 점수

| 챕터 | 이벤트 | 선택지 | 발견 | 점수 |
|---|---:|---:|---:|---:|
| CH01 | 107 | 146 | 61 | 100 |
| CH02 | 94 | 127 | 35 | 100 |
| CH03 | 85 | 125 | 22 | 100 |
| CH04 | 84 | 115 | 16 | 100 |
| CH05 | 91 | 126 | 12 | 100 |

## 규칙별 발견

- duplicate_label_global: 134
- similar_ngram_repeat: 12

## 상위 발견

1. [info/duplicate_label_global] private/content/data/chapters/ch01.json:832 EV_CH01_LOBBY_SEARCH/ch01_lobby_corridor label: 흔적을 지우고 빠진다
2. [info/duplicate_label_global] private/content/data/chapters/ch01.json:2304 EV_CH01_ARCHIVE_AMBUSH/ch01_archive_fight label: 침수 자료실에서 기록을 회수한다
3. [info/duplicate_label_global] private/content/data/chapters/ch01.json:2658 EV_CH01_STUDIO_APPROACH/ch01_studio_wait label: 소리를 죽이고 접근한다
4. [info/duplicate_label_global] private/content/data/chapters/ch01.json:2856 EV_CH01_SERVICE_TUNNEL/ch01_tunnel_silent label: 불빛을 낮추고 정리한다
5. [info/duplicate_label_global] private/content/data/chapters/ch01.json:3073 EV_CH01_POWER_RESET/ch01_power_bypass label: 우회로로 돌아 통과한다
6. [info/similar_ngram_repeat] private/content/data/chapters/ch01.json:3073 EV_CH01_POWER_RESET/ch01_power_bypass label: 우회로로 돌아 통과한다
7. [info/duplicate_label_global] private/content/data/chapters/ch01.json:3045 EV_CH01_POWER_RESET/ch01_power_main label: 소리를 죽이고 접근한다
8. [info/duplicate_label_global] private/content/data/chapters/ch01.json:3203 EV_CH01_EXTRACTION_PREP/ch01_extract_immediate label: 불빛을 낮추고 정리한다
9. [info/duplicate_label_global] private/content/data/chapters/ch01.json:3176 EV_CH01_EXTRACTION_PREP/ch01_extract_salvage label: 위협을 끊고 틈을 만든다
10. [info/duplicate_label_global] private/content/data/chapters/ch01.json:3431 EV_CH01_ARCHIVE_VAULT/ch01_archive_vault_open label: 침수 자료실에서 기록을 회수한다
11. [info/duplicate_label_global] private/content/data/chapters/ch01.json:3665 EV_CH01_ARCHIVE_KEYPAD/ch01_archive_emergency label: 오염을 무릅쓰고 기록을 회수한다
12. [info/duplicate_label_global] private/content/data/chapters/ch01.json:4139 EV_CH01_SECURITY_CLEAR/ch01_security_to_archive label: 편집실 복도에서 기록을 회수한다
13. [info/duplicate_label_global] private/content/data/chapters/ch01.json:4177 EV_CH01_SECURITY_CLEAR/ch01_security_to_writer label: 생존자를 확인한다
14. [info/duplicate_label_global] private/content/data/chapters/ch01.json:4408 EV_CH01_POWER_RELAY/ch01_relay_bypass label: 우회로로 돌아 통과한다
15. [info/similar_ngram_repeat] private/content/data/chapters/ch01.json:4408 EV_CH01_POWER_RELAY/ch01_relay_bypass label: 우회로로 돌아 통과한다
16. [info/duplicate_label_global] private/content/data/chapters/ch01.json:4798 EV_CH01_SECURITY_LOCKER/ch01_locker_archive_open label: 편집실 복도에서 기록을 회수한다
17. [info/duplicate_label_global] private/content/data/chapters/ch01.json:4862 EV_CH01_SECURITY_LOCKER/ch01_locker_writer_open label: 생존자를 확인한다
18. [info/duplicate_label_global] private/content/data/chapters/ch01.json:4998 EV_CH01_ARCHIVE_RUINS/ch01_archive_detour label: 오염을 무릅쓰고 기록을 회수한다
19. [info/duplicate_label_global] private/content/data/chapters/ch01.json:5162 EV_CH01_ROOFTOP_SWEEP/ch01_rooftop_sweep label: 후퇴 가능한 거리를 지킨다
20. [info/similar_ngram_repeat] private/content/data/chapters/ch01.json:5359 EV_CH01_AGENCY_OUTCOME_CH01_APPROACH_CAREFUL/ch01_approach_careful_continue label: 챙겨 다음으로 간다
21. [info/duplicate_label_global] private/content/data/chapters/ch01.json:5450 EV_CH01_AGENCY_OUTCOME_CH01_LOBBY_ARCHIVE/ch01_lobby_archive_continue label: 동행 신뢰를 확인하고 자리를 옮긴다
22. [info/similar_ngram_repeat] private/content/data/chapters/ch01.json:5450 EV_CH01_AGENCY_OUTCOME_CH01_LOBBY_ARCHIVE/ch01_lobby_archive_continue label: 확인하고 자리를 옮긴다
23. [info/duplicate_label_global] private/content/data/chapters/ch01.json:5497 EV_CH01_AGENCY_OUTCOME_CH01_LOBBY_CORRIDOR/ch01_lobby_corridor_continue label: 다음 구역으로 이동한다
24. [info/similar_ngram_repeat] private/content/data/chapters/ch01.json:5497 EV_CH01_AGENCY_OUTCOME_CH01_LOBBY_CORRIDOR/ch01_lobby_corridor_continue label: 다음 구역으로 이동한다
25. [info/duplicate_label_global] private/content/data/chapters/ch01.json:5545 EV_CH01_AGENCY_OUTCOME_CH01_ARCHIVE_OPEN/ch01_archive_open_continue label: 감염 회피를 손에 쥔 채 움직인다
26. [info/duplicate_label_global] private/content/data/chapters/ch01.json:5638 EV_CH01_AGENCY_OUTCOME_CH01_WRITER_RESCUE/ch01_writer_rescue_continue label: 단서 확보를 챙겨 다음으로 간다
27. [info/similar_ngram_repeat] private/content/data/chapters/ch01.json:5638 EV_CH01_AGENCY_OUTCOME_CH01_WRITER_RESCUE/ch01_writer_rescue_continue label: 챙겨 다음으로 간다
28. [info/similar_ngram_repeat] private/content/data/chapters/ch01.json:5638 EV_CH01_AGENCY_OUTCOME_CH01_WRITER_RESCUE/ch01_writer_rescue_continue label: 확보를 챙겨 다음으로
29. [info/duplicate_label_global] private/content/data/chapters/ch01.json:5685 EV_CH01_AGENCY_OUTCOME_CH01_WRITER_LEAVE/ch01_writer_leave_continue label: 다음 레이드 힌트를 손에 쥔 채 움직인다
30. [info/duplicate_label_global] private/content/data/chapters/ch01.json:5732 EV_CH01_AGENCY_OUTCOME_CH01_SIGNAL_KEEP_BROADCAST/ch01_signal_keep_broadcast_continue label: 장부에 적고 일어선다
31. [info/duplicate_label_global] private/content/data/chapters/ch01.json:5781 EV_CH01_AGENCY_OUTCOME_CH01_SIGNAL_CUT_BROADCAST/ch01_signal_cut_broadcast_continue label: 장비 보호를 챙겨 다음으로 간다
32. [info/duplicate_label_global] private/content/data/chapters/ch01.json:5826 EV_CH01_AGENCY_OUTCOME_CH01_SECURITY_CARD/ch01_security_card_continue label: 다음 구역으로 이동한다
33. [info/similar_ngram_repeat] private/content/data/chapters/ch01.json:5826 EV_CH01_AGENCY_OUTCOME_CH01_SECURITY_CARD/ch01_security_card_continue label: 다음 구역으로 이동한다
34. [info/duplicate_label_global] private/content/data/chapters/ch01.json:5871 EV_CH01_AGENCY_OUTCOME_CH01_SECURITY_LOGS/ch01_security_logs_continue label: 방송동 로비에서 다음 구역으로 이동한다
35. [info/duplicate_label_global] private/content/data/chapters/ch01.json:5914 EV_CH01_AGENCY_OUTCOME_CH01_SIGNAL_PRECISE/ch01_signal_precise_continue label: 보급 보존을 챙겨 다음으로 간다
36. [info/duplicate_label_global] private/content/data/chapters/ch01.json:5959 EV_CH01_AGENCY_OUTCOME_CH01_SIGNAL_FORCE/ch01_signal_force_continue label: 교신 단축을 손에 쥔 채 움직인다
37. [info/duplicate_label_global] private/content/data/chapters/ch01.json:6004 EV_CH01_AGENCY_OUTCOME_CH01_CORRIDOR_CUT/ch01_corridor_cut_continue label: 편집실 복도에서 다음 구역으로 이동한다
38. [info/duplicate_label_global] private/content/data/chapters/ch01.json:6049 EV_CH01_AGENCY_OUTCOME_CH01_CORRIDOR_DASH/ch01_corridor_dash_continue label: 편집실 복도에서 다음 구역으로 이동한다
39. [info/duplicate_label_global] private/content/data/chapters/ch01.json:6096 EV_CH01_AGENCY_OUTCOME_CH01_CONTROL_REPAIR/ch01_control_repair_continue label: 정찰 근거를 손에 쥔 채 움직인다
40. [info/duplicate_label_global] private/content/data/chapters/ch01.json:6322 EV_CH01_AGENCY_OUTCOME_CH01_ESCAPE_SAFE/ch01_escape_safe_continue label: 경보 지연을 챙겨 다음으로 간다
41. [info/duplicate_label_global] private/content/data/chapters/ch01.json:6626 EV_CH01_DIRECTOR98_CH01_ARCHIVE_VAULT_OPEN/ch01_archive_vault_open_continue label: 정찰 근거를 손에 쥔 채 움직인다
42. [info/duplicate_label_global] private/content/data/chapters/ch01.json:6715 EV_CH01_DIRECTOR98_CH01_LOBBY_MANUAL/ch01_lobby_manual_continue label: 방송동 로비에서 다음 구역으로 이동한다
43. [info/duplicate_label_global] private/content/data/chapters/ch01.json:6850 EV_CH01_DIRECTOR98_CH01_ARCHIVE_BYPASS/ch01_archive_bypass_continue label: 퇴로 표시를 챙겨 다음으로 간다
44. [info/duplicate_label_global] private/content/data/chapters/ch01.json:6896 EV_CH01_DIRECTOR98_CH01_SIGNAL_FAST/ch01_signal_fast_continue label: 경보 지연을 손에 쥔 채 움직인다
45. [info/duplicate_label_global] private/content/data/chapters/ch01.json:6942 EV_CH01_DIRECTOR98_CH01_SIGNAL_SPARE/ch01_signal_spare_continue label: 여기서 더 지체하지 않는다
46. [info/duplicate_label_global] private/content/data/chapters/ch01.json:6986 EV_CH01_DIRECTOR98_CH01_EXIT_CHECK/ch01_exit_check_continue label: 위협 위치 확인을 챙겨 다음으로 간다
47. [info/duplicate_label_global] private/content/data/chapters/ch01.json:7030 EV_CH01_DIRECTOR98_CH01_EXIT_SKIP/ch01_exit_skip_continue label: 생존자 정보를 손에 쥔 채 움직인다
48. [info/duplicate_label_global] private/content/data/chapters/ch01.json:7114 EV_CH01_DIRECTOR98_CH01_SECURITY_TO_WRITER/ch01_security_to_writer_continue label: 가방 정리를 챙겨 다음으로 간다
49. [info/duplicate_label_global] private/content/data/chapters/ch01.json:7198 EV_CH01_DIRECTOR98_CH01_CACHE_SKIP/ch01_cache_skip_continue label: 소음 감소를 확인하고 자리를 옮긴다
50. [info/similar_ngram_repeat] private/content/data/chapters/ch01.json:7198 EV_CH01_DIRECTOR98_CH01_CACHE_SKIP/ch01_cache_skip_continue label: 확인하고 자리를 옮긴다
