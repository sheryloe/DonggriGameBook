# DonggrolGameBook Part 1 Storyline Review Input

<!-- PART1_STORYLINE_REVIEW_INPUT_META
{
  "schema": "donggrol.part1.storyline_review_input.v2",
  "generated_at": "2026-08-13T00:24:51.396Z",
  "source_hashes": {
    "private/content/data/chapters/ch01.json": "81287c14e563f68a70e6c69b1eb99b299bdc3f20e69b635dc9b3d1e7d5192198",
    "private/content/data/chapters/ch02.json": "e0ece85850bddec2b5f36b769fe9437c77fa0247ac44011913b7df61af40083a",
    "private/content/data/chapters/ch03.json": "f12dd34303f93edae7fd5ef5c272fac9ea83003930bbbfca7cc02c4e9be4ba75",
    "private/content/data/chapters/ch04.json": "0577997d08e55d84038a17e119851354a319bae567da5484f96a023ffcb2a08c",
    "private/content/data/chapters/ch05.json": "a20c5534cd8837ff40f0dae377673a46936db3e6cdea1b4eb16d002bf4131d33"
  },
  "note": "Generated from current CH01-CH05 source JSON. This artifact is review input only; Public GO still requires real TTS/mobile/audio evidence."
}
PART1_STORYLINE_REVIEW_INPUT_META -->

Generated: 2026-08-13T00:24:51.396Z

이 문서는 현재 원본 `private/content/data/chapters/ch01.json`~`ch05.json`에서 생성한 스토리라인 재검토 입력이다. 낡은 pre-polish council 문구가 아니라 현재 JSON의 summary, carry line, scene block, choice preview, gain/cost/risk label을 기준으로 한다.

## Review Boundary

- 목적: CH01~CH05 스토리 자연스러움, 초반 몰입, boss aftermath, same-next 체감 분기, 선택지 agency를 재평가한다.
- Public GO: 이 입력만으로는 선언할 수 없다. 실제 사람 TTS 청취, 실제 390px 모바일 첫 3분, physical mobile audio unlock 증거가 별도로 필요하다.
- Stale phrase guard: pre-polish 선택지 템플릿과 boss carry-line 반복 문구가 본문에 남아 있으면 입력은 실패로 본다.

## CH01 잿빛 개장

- Role: 초입 안내·첫 교신·첫 결전: 폐방송동 회수전
- Boss event: EV_CH01_BOSS_BROADCAST
- Objective: 방송동 로비를 통과한다. | 필수 | 완료: item:itm_shortwave_amplifier>=1
- Objective: 옥상 송신기를 다시 켠다. | 필수 | 완료: item:itm_broadcast_log>=1
- Objective: 편집실 잔류자를 확인한다. | 필수 | 완료: flag:chapter_01_completed
- Objective: 마지막 멘트를 회수한다. | 선택 | 완료: flag:ch01_power_restored
- Objective: 침수 은닉 물자를 확보하거나 포기한다. | 선택 | 완료: flag:ch01_signal_calibrated
- Objective: 순찰 편집체를 정리한다. | 선택 | 완료: flag:ch01_patrol_cleared
- Objective: 편집실 잔류자의 결정을 확인한다. | 선택 | 완료: flag:rescued_writer
- Objective: 편집실 복도의 매복을 정리한다. | 선택 | 완료: flag:ch01_security_cleared
- Objective: 침수 은닉 물자를 조사해 장비를 확보한다. | 선택 | 완료: flag:ch01_cache_cleared
- Objective: 옥상 송신기 릴레이를 복구한다. | 선택 | 완료: flag:ch01_relay_repaired
- Objective: 회랑 물자 루트를 확보한다. | 선택 | 완료: flag:ch01_scavenge_done

### EV_CH01_BRIEFING - 죽은 주파수

- Type/node: briefing / YD-01
- Summary: 폐방송동에서 구조 신호가 한 번 되살아난다. 윤해인은 기록과 사람을 동시에 데려올 수 없다고 경고한다.
- Carry line: 첫 응답을 확인한 뒤 방송동으로 들어간다. 다음 화면의 두 선택이 이번 원정의 첫 영수증이 된다.
- Scene: 꺼진 스피커에서 숨 한 번이 새어 나온다.
- Scene: 윤해인은 잡음을 낮추고 송신 위치를 여의도 방송동으로 좁힌다.
- Scene: 들었지? 살아 있어.
- Scene: 기록을 건질지 사람부터 찾을지, 안에 들어가면 바로 정해야 해.
- Choices:
  - 회선을 열고 방송동으로 간다: 기본 장비 6종·9mm 12발·신뢰 +1를 얻지만 즉시 원정 시작을 감수한다. 첫 선택 전 장비 확인이 남는다. 다음 분기 EV_CH01_APPROACH.

### EV_CH01_APPROACH - 잿길 위 초입 안내

- Type/node: exploration / YD-02
- Summary: 무너진 입구 너머에서 구조 신호가 다시 울린다. 조용히 흔적을 읽을지, 탄을 써서 시간을 살지 정해야 한다.
- Carry line: 이 선택의 소음과 탄약 사용량이 멈춘 로비의 수색 여유로 이어진다.
- Scene: 재가 쌓인 입구에 두 길이 남아 있다.
- Scene: 왼쪽 사무실에는 물자 흔적이, 정면 셔터 뒤에는 구조 신호가 있다.
- Scene: 조용히 가면 흔적을 더 볼 수 있어.
- Scene: 정면을 뚫으면 빠르지만 네 탄과 우리 위치를 같이 내줘야 해.
- Choices:
  - 발소리를 죽이고 사무실을 훑는다: 소음 -1·물자 수색을 얻지만 진입 시간 증가를 감수한다. 구조 신호 지연이 남는다. 다음 분기 EV_CH01_AGENCY_OUTCOME_CH01_APPROACH_CAREFUL.
  - 탄 4발로 셔터를 뚫는다: 즉시 돌파를 얻지만 9mm 탄 -4를 감수한다. 소음 +4가 남는다. 다음 분기 EV_CH01_AGENCY_OUTCOME_CH01_APPROACH_FORCE.

### EV_CH01_LOBBY_SEARCH - 멈춘 로비

- Type/node: exploration / YD-03
- Summary: 방송동 로비에는 아직 손대지 않은 흔적이 남아 있다. 재와 젖은 전선, 끊긴 주파수 속에서 챙길 것과 버릴 것이 갈린다.
- Carry line: 멈춘 로비에 남은 이름을 접어 넣는다. 누락된 이름은 다음 송출에서 더 작게 들릴 것이다.
- Scene: 방송동 로비에는 아직 손대지 않은 흔적이 남아 있다.
- Scene: 멈춘 로비너머에서 무전기의 낮은 잡음이 희미하게 답했다. 방송동 로비의 남은 선택은 빠르게 작아지고 있었다.
- Scene: 노이즈를 먼저 눌러 둔다. 사람의 목소리는 한 번 묻히면 다시 같은 높이로 돌아오지 않는다.
- Scene: 방송동 로비의 먼지 낀 문장을 주머니에 넣는다. 가져가지 못한 줄은 어둠 쪽으로 가라앉는다.
- Choices:
  - 기록을 회수한다: 방송동 로비에서 오염 2를 치른다. 이어서 기록 회수 결과. 다음 분기 EV_CH01_AGENCY_OUTCOME_CH01_LOBBY_ARCHIVE.
  - 흔적을 지우고 빠진다: 기록 복원을 얻지만 회수 지연을 감수한다. 퇴로 축소가 남는다. 다음 분기 EV_CH01_AGENCY_OUTCOME_CH01_LOBBY_CORRIDOR.

### EV_CH01_ARCHIVE_DECISION - 침수 자료실

- Type/node: choice / YD-05
- Summary: 물이 차오르는 자료실에는 방송 로그 1건이 남아 있다. 지금 들어가면 기록은 살지만 오염과 시간이 따라온다.
- Carry line: 방송 로그를 건졌는지 포기했는지가 옥상 송출과 다음 검문에서 진실의 무게로 다시 읽힌다.
- Scene: 서가 아래 물이 허리까지 차오르고 있다.
- Scene: 붉은 보관함 안에서 방송 로그의 마지막 페이지가 떠오른다.
- Scene: 들어가면 오염을 피할 수 없어.
- Scene: 그래도 저 기록을 놓치면 누가 구조 신호를 지웠는지 영영 모르게 돼.
- Choices:
  - 오염 8을 감수하고 방송 로그를 건진다: 방송 로그 1건을 얻지만 오염 +8를 감수한다. 긴장 +1가 남는다. 다음 분기 EV_CH01_AGENCY_OUTCOME_CH01_ARCHIVE_OPEN.
  - 자료실을 봉쇄하고 소음을 낮춘다: 소음 -1를 얻지만 방송 로그 포기를 감수한다. 진실 루트 침묵이 남는다. 다음 분기 EV_CH01_AGENCY_OUTCOME_CH01_ARCHIVE_SKIP.

### EV_CH01_WRITER_RESCUE - 복도 끝의 생존자

- Type/node: dialogue / YD-04
- Summary: 편집실 끝에 필자 한 명이 남아 있다. 데려가면 짐이 2 늘지만, 버리면 다음 방송에서 그의 이름도 사라진다.
- Carry line: 구조 여부는 옥상 방송의 명분과 CH02에서 사람을 먼저 볼 수 있는 이유로 남는다.
- Scene: 편집실 책상 아래에서 마른기침이 들린다.
- Scene: 필자는 걷지 못하고 원고 가방만 품에 안고 있다.
- Scene: 업으면 이동이 느려져.
- Scene: 그래도 여기 두고 가면 그 사람이 쓴 이름도 같이 사라져.
- Choices:
  - 필자를 업고 함께 나간다: 생존자 1명·신뢰 +1를 얻지만 적재 무게 +2를 감수한다. 이동 지연이 남는다. 다음 분기 EV_CH01_AGENCY_OUTCOME_CH01_WRITER_RESCUE.
  - 퇴로를 지키고 필자를 남긴다: 퇴로 속도 유지를 얻지만 기록국 평판 -1를 감수한다. 긴장 +1가 남는다. 다음 분기 EV_CH01_AGENCY_OUTCOME_CH01_WRITER_LEAVE.

### EV_CH01_ROOFTOP_SIGNAL - 옥상 송신기

- Type/node: dialogue / YD-07
- Summary: 옥상 송신기가 살아난다. 방송을 유지하면 증폭기와 원본 테이프를 얻지만 소음 8과 긴장 2를 감수해야 한다.
- Carry line: 방송 유지 여부와 증폭기 1개가 보스전 뒤 CH02 검문 회선으로 이어진다.
- Scene: 옥상 안테나가 빗물 속에서 한 번 회전한다.
- Scene: 아래 거리의 수신기들이 동시에 켜지며 위치를 드러낸다.
- Scene: 계속 보내면 구조선은 우리를 찾아.
- Scene: 대신 저 아래 있는 것들도 똑같이 이 위치를 듣게 돼.
- Choices:
  - 방송을 유지해 구조선을 부른다: 증폭기 1개·원본 테이프 1개를 얻지만 소음 +8를 감수한다. 긴장 +2가 남는다. 다음 분기 EV_CH01_AGENCY_OUTCOME_CH01_SIGNAL_KEEP_BROADCAST.
  - 증폭기만 챙기고 방송을 끊는다: 증폭기 1개를 얻지만 구조 방송 포기를 감수한다. 진실 점수 -1가 남는다. 다음 분기 EV_CH01_AGENCY_OUTCOME_CH01_SIGNAL_CUT_BROADCAST.

### EV_CH01_BOSS_BROADCAST - 편집괴

- Type/node: boss / YD-06
- Summary: 편집괴가 송출실을 막는다. 살아 있는 방송과 회수한 기록을 지키려면 소음이 가득한 스튜디오를 통과해야 한다.
- Carry line: 보스 승리로 방송 기록 1건을 확정하고, 지금까지의 구조·방송 선택을 첫 귀환 결과로 넘긴다.
- Scene: 스튜디오 스피커마다 잘린 문장이 겹쳐 울린다.
- Scene: 편집괴는 소리를 따라 몸을 세우고 송출 콘솔 앞을 막아선다.
- Scene: 괴물보다 스피커부터 봐.
- Scene: 우리가 살린 목소리를 저 소음 속에 다시 묻히게 두면 안 돼.
- Choices:
  - 스피커를 끊고 편집괴를 밀어낸다: 방송 기록 1건·퇴로를 얻지만 전투 자원 소모를 감수한다. 소음 잔류가 남는다. 다음 분기 EV_CH01_ESCAPE_RUN.
  - 방송을 켠 채로 편집괴를 계단으로 몬다: 메인 스튜디오에서 진실 점수 1과 기록국 평판 1을 얻고 소음 3과 부상 2를 치른다. 진실 공개 노선을 굳힌다. 다음 분기 EV_CH01_ESCAPE_RUN.

### EV_CH01_SECURITY_OFFICE - 보안실 잔광

- Type/node: choice / YD-03
- Summary: 보안실 잔광 앞에서 기록을 붙잡을 시간이 얇아진다. 보안실 잔광의 불빛이 두 갈래로 갈라진다. 한쪽은 사람의 숨이고, 다른 한쪽은 사라질 기록이다.
- Carry line: 보안실 잔광의 작은 기록 하나가 다음 사람의 위치표가 된다. 비워 둔 칸은 침묵으로 굳는다.
- Scene: 보안실 잔광 앞에서 손이 멈춘다. 한쪽을 열면 다른 쪽은 더 늦어진다.
- Scene: 다음 흔적은 꺼진 스피커 옆에 남았다. 방송동 로비의 길은 열렸지만, 돌아갈 시간은 조금 줄었다.
- Scene: 방송동 로비의 공기가 잠깐 얇아졌다. 무전기의 낮은 잡음이 흔들리는 사이, 서지훈은 발끝의 재를 털며 남은 시간을 쟀다.
- Scene: 재 묻은 케이블이 잠깐 멎었다. 서지훈은 방송동 로비 앞에서 꺼진 스피커 아래로 몸을 낮추고 손에 든 것을 다시 세었다.
- Choices:
  - 부상 위험을 낮춘다: 방송동 로비에서 보급 수색 1회를 얻고 소음 2를 치른다. 다음 분기 EV_CH01_AGENCY_OUTCOME_CH01_SECURITY_CARD.
  - 부상을 줄이며 기록을 확인한다: 방송동 로비에서 소음 1 감소를 얻는다. 이어서 잿빛 개장 결과. 다음 분기 EV_CH01_AGENCY_OUTCOME_CH01_SECURITY_LOGS.

### EV_CH01_SIGNAL_CALIBRATION - 주파수 보정

- Type/node: scene / YD-07
- Summary: 주파수 보정이 잠깐의 틈을 만든다. 옥상 송신기의 공기가 가라앉기 전에 챙길 것과 버릴 것을 나눈다.
- Carry line: 주파수 보정의 회선이 켜진다. 길은 또렷해지고 침묵은 얇아진다.
- Scene: 옥상 송신기의 정적 사이로 주파수 보정의 짧은 틈이 열린다.
- Scene: 재 묻은 케이블이 잠깐 멎었다. 서지훈은 옥상 송신기 앞에서 꺼진 스피커 아래로 몸을 낮추고 손에 든 것을 다시 세었다.
- Scene: 다음 흔적은 꺼진 스피커 옆에 남았다. 옥상 송신기의 길은 열렸지만, 돌아갈 시간은 조금 줄었다.
- Scene: 옥상 송신기의 작은 신호가 바닥을 훑는다. 따라오는 귀도 그 빛을 놓치지 않는다.
- Choices:
  - 신호를 확인한다: 북문 복도에서 안전거리를 벌린다. 물자는 줄고 단서 일부가 뒤에 남는다. 다음 분기 EV_CH01_AGENCY_OUTCOME_CH01_SIGNAL_PRECISE.
  - 옥상 송신기에서 신호를 확인한다: 옥상 송신기에서 오염 2를 치른다. 이어서 신호 확인 강행 돌파 결과. 다음 분기 EV_CH01_AGENCY_OUTCOME_CH01_SIGNAL_FORCE.

### EV_CH01_SIGNAL_RELAY_DEFENSE - 중계기 방어

- Type/node: danger / YD-07
- Summary: 중계기 방어가 옥상 송신기의 숨통을 죈다. 한 번 크게 움직이면 방송동은 큰 소리보다 늦은 망설임에 먼저 반응한다.
- Carry line: 중계기 방어에서 켜 둔 표식이 다음 문을 찾게 한다. 대신 어둠도 그 위치를 기억한다.
- Scene: 옥상 송신기의 공기가 낮게 눌리고, 중계기 방어가 발밑으로 다가온다.
- Scene: 옥상 송신기 너머에서 젖은 송출표가 희미하게 답했다. 옥상 송신기의 남은 선택은 빠르게 작아지고 있었다.
- Scene: 숨을 한 박자 늦춘다. 길이 보일 때까지 몸을 먼저 내밀지 않는다.
- Scene: 옥상 송신기의 신호는 길을 밝히지만, 동시에 가까운 귀를 깨운다.
- Choices:
  - 신호를 확인한다: 윤해인 신뢰 1를 얻지만 소음 1를 감수한다. 퇴로 축소가 남는다. 다음 분기 EV_CH01_STUDIO_APPROACH.
  - 송신기를 끄고 흔적만 지운다: 옥상 송신기에서 소음 2 감소와 잠실 상층 평판 1을 얻는다. 침묵 노선을 굳힌다. 다음 분기 EV_CH01_STUDIO_APPROACH.

### Ending Matrix Signal

- []

## CH02 검은 수로

- Role: 첫 실전 원정, 수몰 지형, 암시장과 배수문 선택
- Boss event: EV_CH02_SLUICE_BOSS
- Objective: 침수 시장 진입선을 연다. | 필수 | 완료: item:itm_river_relay_battery>=1
- Objective: 이동 경로를 정찰한다. | 필수 | 완료: item:itm_waterway_map>=1
- Objective: 위조 수문 기록을 확인한다. | 필수 | 완료: flag:ch02_gate_opened|flag:ch02_gate_closed
- Objective: 수위 지표를 측정한다. | 선택 | 완료: flag:ch02_flood_patrol_clear
- Objective: 배수문 우회를 검토한다. | 선택 | 완료: flag:ch02_drainage_stable
- Objective: 시장 뒤편 보급선을 훑는다. | 선택 | 완료: flag:ch02_barge_repair
- Objective: 수위 스캔으로 안전한 진입로를 확보한다. | 선택 | 완료: flag:ch02_tide_scan_done
- Objective: 침수 구역 매복을 정리한다. | 선택 | 완료: flag:ch02_ambush_cleared
- Objective: 배수문 제어실 진입을 확보한다. | 선택 | 완료: flag:ch02_sluice_access|flag:ch02_sluice_override
- Objective: 수몰시장 보급 수색로를 정리한다. | 선택 | 완료: flag:ch02_market_route_done

### EV_CH02_ENTRY - 검은 수로 진입

- Type/node: briefing / NR-01
- Summary: 방송동에서 가져온 기록과 증폭기가 샛강 검문대 위에 놓인다. 검은 물은 물자보다 사람을 먼저 삼키고 있다.
- Carry line: 침수 순찰을 빠르게 넘기면 냉동창고와 생존자 천막 중 첫 수색 대상을 고르게 된다.
- Scene: 샛강 물이 무릎까지 차오르고 검문 표지판이 물속에서 흔들린다.
- Scene: 방송동의 증폭기에서는 아직 윤해인의 구조 주파수가 새어 나온다.
- Scene: 여기선 번호보다 얼굴을 먼저 봐.
- Scene: 순찰만 넘기면 물자 창고와 사람 천막 중 하나부터 확인할 수 있어.
- Choices:
  - 검은 수로로 내려간다: 수몰시장 진입을 얻지만 오염 +2를 감수한다. 침수 순찰이 남는다. 다음 분기 EV_CH02_FLOOD_AMBUSH.

### EV_CH02_MARKET_SWEEP - 썩은 시장

- Type/node: exploration / NR-02
- Summary: 냉동창고에는 보급품이, 젖은 천막에는 아직 움직이는 사람들이 있다. 먼저 확인한 쪽만 안전한 시간을 얻는다.
- Carry line: 물자와 사람 중 먼저 택한 대상이 정노아의 거래 조건과 수문 앞 평판으로 이어진다.
- Scene: 시장 통로가 냉동창고와 천막촌으로 갈라진다.
- Scene: 수위 표시는 다음 경보까지 시간이 많지 않다고 깜박인다.
- Scene: 창고부터 가면 보급은 건져.
- Scene: 천막부터 가면 사람들이 우리가 누구 편인지 먼저 보게 돼.
- Choices:
  - 냉동창고부터 수색한다: 보급 수색 1회를 얻지만 오염 +4를 감수한다. 천막 구조 지연이 남는다. 다음 분기 EV_CH02_AGENCY_OUTCOME_CH02_MARKET_STORAGE.
  - 젖은 천막의 사람부터 확인한다: 암시장 평판 +1를 얻지만 냉동창고 지연을 감수한다. 보급 손실 가능이 남는다. 다음 분기 EV_CH02_AGENCY_OUTCOME_CH02_MARKET_TENTS.

### EV_CH02_COLD_STORAGE - 차갑게 남은 창고

- Type/node: exploration / NR-03
- Summary: 차갑게 남은 창고: 냉동창고에는 아직 손대지 않은 흔적이 남아 있다. 기름막, 젖은 천막, 물속 발자국 속에서 챙길 것과 버릴 것이 갈린다.
- Carry line: 차갑게 남은 창고의 보급을 나눈다. 손은 든든해지고, 주변의 침묵은 한 겹 더 얇아진다.
- Scene: 냉동창고에는 아직 손대지 않은 흔적이 남아 있다.
- Scene: 차갑게 남은 창고너머에서 물비린내 나는 통로가 희미하게 답했다. 냉동창고의 남은 선택은 빠르게 작아지고 있었다.
- Scene: 그곳 아래 물결이 잠깐 편을 드는 척한다. 하지만 바닥은 지나간 몸을 오래 붙든다.
- Scene: 냉동창고의 가장자리로 숨이 모였다. 서지훈은 젖은 천막 사이로 숨을 고르며 냉동창고에서 아직 닫히지 않은 길을 찾았다.
- Choices:
  - 냉각로를 확인한다: 냉동창고에서 강변 중계배터리 1개와 보급 수색 1회를 얻고 소음 6을 치른다. 다음 분기 EV_CH02_AGENCY_OUTCOME_CH02_COLD_ON.
  - 냉동창고에서 냉각로를 확인한다: 냉동창고에서 강변 중계배터리 1개와 소음 1 감소를 얻는다. 다음 분기 EV_CH02_AGENCY_OUTCOME_CH02_COLD_OFF.

### EV_CH02_BLACKMARKET - 물 위의 거래

- Type/node: dialogue / NR-04
- Summary: 정노아가 위조 검역패스 1장을 내민다. 정식 거래로 신뢰를 살릴지, 천막을 털어 당장 물자를 챙길지 정한다.
- Carry line: 정노아의 신뢰·암시장 평판·위조 흔적이 CH03 이후 검문과 거래 영수증에 남는다.
- Scene: 정노아는 젖은 장부 위에 검역패스를 올려놓는다.
- Scene: 천막 뒤 보급 상자는 잠겨 있지 않지만 모두가 보고 있다.
- Scene: 돈보다 약속이 오래가.
- Scene: 훔쳐 가도 돼. 대신 다음 물길에서 네 얼굴값을 치르게 될 거야.
- Choices:
  - 정노아와 정식 거래한다: 검역패스 1장을 얻지만 거래 약속을 감수한다. 통행 기록 노출이 남는다. 다음 분기 EV_CH02_AGENCY_OUTCOME_CH02_MARKET_TRADE.
  - 천막을 털어 물자를 챙긴다: 시장 물자 1회를 얻지만 신뢰·평판 -2를 감수한다. 소음 +5·긴장 +1가 남는다. 다음 분기 EV_CH02_AGENCY_OUTCOME_CH02_MARKET_ROB.

### EV_CH02_PIER_BARGAIN - 선착장의 거래

- Type/node: dialogue / NR-05
- Summary: 서진서가 보트 한 자리를 제안한다. 연료 1통을 내고 빠르게 갈지, 오염 5를 감수하고 육로를 밟을지 정한다.
- Carry line: 보트·육로 선택과 수로 지도 1장이 배수문 보스와 CH03 진입 경로에 남는다.
- Scene: 폐선착장에 작은 보트 한 척만 떠 있다.
- Scene: 육로 표지판은 물속으로 반쯤 잠겼다.
- Scene: 보트는 공짜가 아니야.
- Scene: 육로는 돈 대신 네 몸으로 값을 치르게 돼.
- Choices:
  - 연료 1통을 내고 보트로 간다: 수로 지도 1장·신뢰 +1를 얻지만 보트 연료 -1를 감수한다. 선착장 빚이 남는다. 다음 분기 EV_CH02_AGENCY_OUTCOME_CH02_PIER_BOAT.
  - 오염을 감수하고 육로로 간다: 수로 지도 1장을 얻지만 오염 +5를 감수한다. 육로 매복이 남는다. 다음 분기 EV_CH02_AGENCY_OUTCOME_CH02_PIER_LAND.

### EV_CH02_SLUICE_BOSS - 청음

- Type/node: boss / NR-06
- Summary: 청음이 배수문 통제실을 막는다. 앞서 정한 개방·잠금 원칙을 지킨 채 퇴로를 확정해야 한다.
- Carry line: 청음을 넘긴 뒤 빠른 동작선과 안전 동작선 중 하나를 고정하고 회수품 결산으로 넘어간다.
- Scene: 물속 진동을 읽은 청음이 제어반 앞에 몸을 세운다.
- Scene: 열린 수문과 잠긴 수문이 서로 다른 소리로 울린다.
- Scene: 저건 물소리로 우리 위치를 읽어.
- Scene: 싸움이 끝나면 문을 열지 닫을지도 바로 확정해야 해.
- Choices:
  - 수문을 열고 빠른 동작선으로 간다: 빠른 동작 접근선을 얻지만 수문 개방 책임을 감수한다. 물살·추적 부담이 남는다. 다음 분기 EV_CH02_AGENCY_OUTCOME_CH02_SLUICE_OPEN.
  - 수문을 닫고 안전 동작선으로 간다: 안전 동작 접근선을 얻지만 뒤쪽 통로 폐쇄를 감수한다. 대기열 고립이 남는다. 다음 분기 EV_CH02_AGENCY_OUTCOME_CH02_SLUICE_CLOSE.

### EV_CH02_ALLEY_SCOUT - 수로 정찰

- Type/node: choice / NR-02
- Summary: 수로 정찰 앞에서 경로를 붙잡을 시간이 얇아진다. 가져갈 것의 이름을 부르는 순간, 두고 갈 것의 얼굴도 떠오른다.
- Carry line: 수로 정찰에서 남긴 발자국은 검은 물결 사이로 오래 번졌다.
- Scene: 수로 정찰앞에서 손이 멈춘다. 수몰시장 입구의 숨결이 한 박자 낮아졌다. 검은 물이 발목 아래에서 답을 재촉했다.
- Scene: 수몰시장 입구의 공기가 잠깐 얇아졌다. 물비린내 나는 통로가 흔들리는 사이, 서지훈은 젖은 천막 사이로 숨을 고르며 남은 시간을 쟀다.
- Scene: 수몰시장 입구의 물살에 소리를 맡긴다. 덮인 소리만큼 젖은 냄새가 남는다.
- Scene: 젖은 상자 하나가 목숨 하나의 자리를 밀어낼 수 있다. 지금 멈추면 통로보다 후회가 먼저 닫힌다.
- Choices:
  - 냉각로를 확인한다: 수몰시장 입구에서 보급 수색 1회를 얻고 소음 2를 치른다. 다음 분기 EV_CH02_AGENCY_OUTCOME_CH02_ALLEY_COLD.
  - 후퇴 가능한 거리를 지킨다: 수몰시장 입구에서 소음 1 감소를 얻는다. 이어서 검은 수로 결과. 다음 분기 EV_CH02_AGENCY_OUTCOME_CH02_ALLEY_MARKET.

### EV_CH02_WATERLOGGED_AMBUSH - 수몰 골목 매복

- Type/node: danger / NR-04
- Summary: 수몰 골목 매복이 암시장 천막촌의 숨통을 죈다. 한 번 크게 움직이면 물은 흔적을 지우는 대신 소리를 멀리 보낸다.
- Carry line: 수몰 골목 매복을 낮게 넘기면 길이 남는다. 크게 흔들면 뒤따르는 발소리가 먼저 늘어난다.
- Scene: 암시장 천막촌의 공기가 낮게 눌리고, 수몰 골목 매복이 발밑으로 다가온다.
- Scene: 다음 흔적은 검은 수면 옆에 남았다. 암시장 천막촌의 길은 열렸지만, 돌아갈 시간은 조금 줄었다.
- Scene: 암시장 천막촌의 공기가 잠깐 얇아졌다. 물비린내 나는 통로가 흔들리는 사이, 서지훈은 젖은 천막 사이로 숨을 고르며 남은 시간을 쟀다.
- Scene: 젖은 천막이 잠깐 멎었다. 서지훈은 암시장 천막촌 앞에서 발목의 물살을 견디며 손에 든 것을 다시 세었다.
- Choices:
  - 장애물을 치운다: 암시장 천막촌에서 지하시장 평판 1을 얻고 부상 2를 치른다. 다음 분기 EV_CH02_CHANNEL_CLEAR.
  - 천막을 돌아 물길로 크게 우회한다: 암시장 천막촌에서 잠실 아래층 평판 1을 얻고 오염 2와 누적 부담 1을 치른다. 구조 우선 노선을 굳힌다. 다음 분기 EV_CH02_CHANNEL_CLEAR.

### EV_CH02_SLUICE_DIAGNOSTIC - 배수문 점검

- Type/node: choice / NR-06
- Summary: 배수문 점검 앞에서 설비를 붙잡을 시간이 얇아진다. 남은 칸을 세는 동안 수문 안쪽의 숨도 함께 줄어든다.
- Carry line: 수문 틈이 열리자 물속 울림이 한 박자 늦게 위치를 드러냈다.
- Scene: 배수문 점검앞에서 손이 멈춘다. 샛강 배수문 통제실의 숨결이 한 박자 낮아졌다. 젖은 천막이 늦은 숨을 낮게 눌렀다.
- Scene: 젖은 천막이 잠깐 멎었다. 서지훈은 샛강 배수문 통제실 앞에서 발목의 물살을 견디며 손에 든 것을 다시 세었다.
- Scene: 샛강 배수문 통제실에서 물소리를 빌린다. 너무 믿으면 따라오는 시선도 물길을 탄다.
- Scene: 살린 설비는 문을 열고, 그 소리는 닫혀 있던 위협도 깨운다.
- Choices:
  - 동행자의 위치를 잡는다: 샛강 배수문 통제실에서 소음 1을 치른다. 이어서 검은 수로 결과. 다음 분기 EV_CH02_AGENCY_OUTCOME_CH02_SLUICE_RESET.
  - 샛강 배수문 통제실에서 우회로로 돌아 통과한다: 샛강 배수문 통제실에서 오염 2를 치른다. 이어서 우회 통과 결과. 다음 분기 EV_CH02_AGENCY_OUTCOME_CH02_SLUICE_BYPASS.

### EV_CH02_WATERLOCK - 수문 잠금

- Type/node: choice / NR-02
- Summary: 수문 잠금 앞에서 설비를 붙잡을 시간이 얇아진다. 보급을 더듬는 손이 길어질수록 철수선의 그림자는 짧아진다.
- Carry line: 젖은 콘크리트 너머로 청음의 반향이 짧게 갈라졌다.
- Scene: 수문 잠금앞에서 손이 멈춘다. 수몰시장 입구의 숨결이 한 박자 낮아졌다. 수문 쪽 울림이 남은 시간을 작게 쪼갰다.
- Scene: 수몰시장 입구 너머에서 부표의 붉은 점멸이 희미하게 답했다. 수몰시장 입구의 남은 선택은 빠르게 작아지고 있었다.
- Scene: 수몰시장 입구의 검은 물은 조용하다. 조용한 만큼 무엇을 삼켰는지도 늦게 알려 준다.
- Scene: 젖은 천막이 잠깐 멎었다. 서지훈은 수몰시장 입구 앞에서 발목의 물살을 견디며 손에 든 것을 다시 세었다.
- Choices:
  - 창고를 수색한다: 감염 회피를 얻지만 우회 비용을 감수한다. 오염 확산이 남는다. 다음 분기 EV_CH02_AGENCY_OUTCOME_CH02_WATERLOCK_STORAGE.
  - 천막을 확인한다: 단서 확보를 얻지만 손실 감수를 감수한다. 전투 조기화가 남는다. 다음 분기 EV_CH02_AGENCY_OUTCOME_CH02_WATERLOCK_TENTS.

### Ending Matrix Signal

- []

## CH03 유리정원

- Role: 수직 탐색, 계층 갈등, 고층 공포 도입
- Boss event: EV_CH03_BOSS_GARDEN
- Objective: 수직 쇼핑몰 진입선을 확보한다. | 필수 | 완료: item:itm_highcap_capacitor>=1
- Objective: 상층 전력을 안정화한다. | 필수 | 완료: item:itm_relay_lens>=1
- Objective: 구조 신호를 확인한다. | 필수 | 완료: flag:ch03_upper_side|flag:ch03_lower_side|flag:ch03_balanced
- Objective: 블랙아웃 우회 전력을 검토한다. | 선택 | 완료: flag:ch03_service_clear
- Objective: 스카이브리지 구조선을 붙든다. | 선택 | 완료: flag:ch03_blackout_repair
- Objective: 상층 보급 수색로를 훑는다. | 선택 | 완료: flag:ch03_rescue_detour_done
- Objective: 쇼룸 매복을 정리한다. | 선택 | 완료: flag:ch03_showroom_cleared
- Objective: 계단실 매복을 정리한다. | 선택 | 완료: flag:ch03_stair_cleared
- Objective: 정전 구간을 복구하거나 우회한다. | 선택 | 완료: flag:ch03_blackout_fixed
- Objective: 스카이브리지 구조 요청을 처리한다. | 선택 | 완료: flag:ch03_rescue_complete
- Objective: 결전에 앞서 장비를 정비한다. | 선택 | 완료: flag:ch03_prep_done
- Objective: 상층 보급 수색로를 정리한다. | 선택 | 완료: flag:ch03_luxury_route_done

### EV_CH03_ENTRY - 유리정원 진입

- Type/node: briefing / JS-01
- Summary: 유리정원 한 건물 안에서 지하와 상층이 서로 다른 대피소가 됐다. 류세온의 승강기는 멈췄고, 아래에서는 안보경이 제한된 물과 약을 나누고 있다.
- Carry line: 첫 대면에서 지하층을 공개 지지할지 중립을 지킬지 고른다. 이 선택은 곧바로 층별 신뢰 영수증으로 이어진다.
- Scene: 깨진 외벽 너머로 상층의 재배등과 지하의 손전등이 번갈아 깜박인다.
- Scene: 승강기 층수 표시는 0에서 멈춘 채 경고음만 반복한다.
- Scene: 한 건물인데도 위와 아래가 서로를 외부인처럼 취급해.
- Scene: 첫마디를 잘못 고르면 축전기를 구해도 둘을 함께 움직일 수 없어.
- Choices:
  - 아래층 대피소와 먼저 마주한다: 첫 협상 기회를 얻지만 상층의 경계를 감수한다. 층별 갈등 노출이 남는다. 다음 분기 EV_CH03_BASEMENT_MEET.

### EV_CH03_BASEMENT_MEET - 안보경의 지하

- Type/node: dialogue / JS-02
- Summary: 안보경은 지하층 생존자 명단과 남은 물통을 함께 내민다. 공개 지지는 지하층 신뢰를 얻지만, 중립은 양쪽 말을 들을 여지를 남긴다.
- Carry line: 안보경 신뢰와 지하층 평판의 변화가 전력 배분 협상에 그대로 따라간다.
- Scene: 계단참에는 물 배급표와 환자 이름이 같은 테이프로 붙어 있다.
- Scene: 안보경은 빈 물통 두 개를 세워 남은 몫을 보여 준다.
- Scene: 우리가 원하는 건 충성이 아니라 오늘 밤까지 버틸 순서예요.
- Scene: 다만 아무 편도 들지 않겠다는 말도 누군가에게는 거절로 들려요.
- Choices:
  - 지하층 배분안을 공개 지지한다: 안보경 신뢰 +2·지하 평판 +2를 얻지만 상층 협상 부담을 감수한다. 공개 지지의 책임이 남는다. 다음 분기 EV_CH03_BASEMENT_MEET_OUTCOME_CH03_BASEMENT_SUPPORT.
  - 양쪽 제안을 듣기 전까지 중립을 지킨다: 양쪽 협상 여지를 얻지만 즉시 신뢰 없음을 감수한다. 우유부단 평가가 남는다. 다음 분기 EV_CH03_BASEMENT_MEET_OUTCOME_CH03_BASEMENT_NEUTRAL.
  - 지하 물자는 두고 곧장 서비스로로 오른다: B2 주차장 난민구역에서 누적 부담 1을 치른다. 이어서 서비스 계단 교전. 다음 분기 EV_CH03_SERVICE_SPIRAL.

### EV_CH03_VERTICAL_ROUTE - 수직 이동 선택

- Type/node: choice / JS-03
- Summary: 위층으로 가는 길은 비상계단, 강제 승강기, 외벽 세 갈래다. 각 경로는 속도보다 소음과 장비 조건이 다르다.
- Carry line: 선택한 수직 이동 방식은 전력 제어반에 도착했을 때 들킨 정도와 사용 가능한 협상 시간을 바꾼다.
- Scene: 비상계단에는 유리 파편이 깔렸고 승강기 문은 손가락 하나 들어갈 만큼 벌어져 있다.
- Scene: 외벽 난간은 온전하지만 갈고리를 걸 지점이 멀다.
- Scene: 계단은 버틸 만하지만 조용하진 않아.
- Scene: 갈고리가 있다면 밖으로 돌아갈 수 있어. 없으면 승강기를 깨워야 해.
- Choices:
  - 비상계단을 밀고 올라간다: 안정적인 수직 이동을 얻지만 소음 +2를 감수한다. 계단 매복이 남는다. 다음 분기 EV_CH03_VERTICAL_ROUTE_OUTCOME_CH03_VERTICAL_STAIRS.
  - 승강기 문을 강제로 연다: 빠른 상층 진입을 얻지만 소음 +6를 감수한다. 강제 가동 흔적이 남는다. 다음 분기 EV_CH03_VERTICAL_ROUTE_OUTCOME_CH03_VERTICAL_ELEVATOR.
  - 등반 갈고리로 외벽을 돈다: 소음 -1를 얻지만 갈고리 필요를 감수한다. 추락 위험이 남는다. 다음 분기 EV_CH03_VERTICAL_ROUTE_OUTCOME_CH03_VERTICAL_OUTER.

### EV_CH03_SHOWROOM_SWEEP - 모델하우스 잔해

- Type/node: exploration / JS-04
- Summary: 모델하우스 잔해: 중층 쇼룸 존에는 아직 손대지 않은 흔적이 남아 있다. 깨진 유리, 상하층의 불빛, 흔들리는 외벽 속에서 챙길 것과 버릴 것이 갈린다.
- Carry line: 모델하우스 잔해에서 고른 길은 반사광 속에 다른 얼굴로 남았다.
- Scene: 중층 쇼룸 존에는 아직 손대지 않은 흔적이 남아 있다.
- Scene: 모델하우스 잔해너머에서 유리 난간의 균열이 희미하게 답했다. 중층 쇼룸 존의 남은 선택은 빠르게 작아지고 있었다.
- Scene: 멈춘 에스컬레이터가 잠깐 멎었다. 서지훈은 중층 쇼룸 존 앞에서 정전된 층계를 가늠하고 손에 든 것을 다시 세었다.
- Scene: 하층의 생존, 상층의 협상, 전력 통제가 한 회로에서 충돌한다. 지금 멈추면 통로보다 후회가 먼저 닫힌다.
- Choices:
  - 감염 흔적을 우회한다: 중층 쇼룸 존에서 보급 수색 1회를 얻고 소음 4를 치른다. 다음 분기 EV_CH03_SHOWROOM_SWEEP_OUTCOME_CH03_SHOWROOM_LOOT.
  - 중층 쇼룸 존에서 밀어붙여 돌파한다: 중층 쇼룸 존에서 휴대 충전기 1개를 얻는다. 이어서 압박 돌파 결과. 다음 분기 EV_CH03_SHOWROOM_SWEEP_OUTCOME_CH03_SHOWROOM_RUSH.

### EV_CH03_POWER_ROUTING - 전력 분배

- Type/node: choice / JS-05
- Summary: 살아 있는 전력선은 하나뿐이다. 승강기를 깨우면 이동이 빨라지고, 지하 급수나 상층 설비에 보내면 한쪽 대피소가 오늘 밤을 버틴다.
- Carry line: 전력 배분 결과와 층별 신뢰 수치가 류세온과 안보경의 최종 협상에 다시 제시된다.
- Scene: 제어반의 세 레버 아래에 승강기, 지하 급수, 상층 재배등이 손글씨로 적혀 있다.
- Scene: 축전기 잔량 표시가 세 칸 중 한 칸만 켜진다.
- Scene: 한 번 올리면 다른 두 선은 바로 죽어.
- Scene: 누구에게 전력을 보냈는지 둘 다 알게 될 거야.
- Choices:
  - 전력을 승강기에 몰아 이동선을 연다: 승강기 이동선을 얻지만 소음 +7를 감수한다. 양쪽 생활 전력 중단이 남는다. 다음 분기 EV_CH03_POWER_ROUTING_OUTCOME_CH03_POWER_ELEVATOR.
  - 아래층 급수에 전력을 보낸다: 안보경 신뢰 +2·지하 평판 +2를 얻지만 상층 설비 중단을 감수한다. 류세온 반발이 남는다. 다음 분기 EV_CH03_POWER_ROUTING_OUTCOME_CH03_POWER_LOWER.
  - 상층 설비에 전력을 보낸다: 류세온 신뢰 +2·상층 평판 +2를 얻지만 지하 급수 중단을 감수한다. 안보경 반발이 남는다. 다음 분기 EV_CH03_POWER_ROUTING_OUTCOME_CH03_POWER_UPPER.

### EV_CH03_UPPER_NEGOTIATION - 류세온의 상층

- Type/node: dialogue / JS-06
- Summary: 고용량 축전기 1개를 앞에 두고 류세온과 안보경이 소유권을 다툰다. 한쪽에 서거나, 둘이 공유할 조건을 걸 수 있다.
- Carry line: 축전기 소유와 두 사람의 신뢰 수치는 옥상 구조 신호와 CH04 전력 근거로 이어진다.
- Scene: 축전기 단자에는 상층과 지하층의 봉인 스티커가 겹쳐 붙어 있다.
- Scene: 류세온과 안보경은 같은 장비를 두고 서로 다른 사용 명단을 펼친다.
- Scene: 전력을 만든 쪽과 필요한 쪽이 다르다고 소유권까지 둘로 갈리진 않아.
- Scene: 어느 쪽에 서든 오늘 얻은 숫자를 기억해 둬.
- Choices:
  - 류세온의 상층 운영권을 인정한다: 축전기 1개·류세온 신뢰 +2를 얻지만 지하층 반발을 감수한다. 상층 독점이 남는다. 다음 분기 EV_CH03_UPPER_NEGOTIATION_OUTCOME_CH03_UPPER_SIDE.
  - 안보경의 아래층 배분권을 인정한다: 축전기 1개·안보경 신뢰 +2를 얻지만 상층 반발을 감수한다. 지하 우선 배분이 남는다. 다음 분기 EV_CH03_UPPER_NEGOTIATION_OUTCOME_CH03_LOWER_SIDE.
  - 공동 사용표를 만들고 두 사람의 서명을 받는다: 축전기 1개·양쪽 신뢰 +1를 얻지만 공동 관리 부담을 감수한다. 합의 파기 가능성이 남는다. 다음 분기 EV_CH03_UPPER_NEGOTIATION_OUTCOME_CH03_NEGOTIATE_BOTH.
  - 상층 보급을 미루고 연결교로 향한다: 상층 라운지에서 누적 부담 1을 치른다. 이어서 하늘다리 접근. 다음 분기 EV_CH03_SKYBRIDGE_ACCESS.

### EV_CH03_SKYBRIDGE - 유리 위를 걷다

- Type/node: danger / JS-07
- Summary: 유리다리 건너편에서 구조 신호가 세 번 깜박인다. 신호탄을 올리면 사람을 부를 수 있지만 위치가 드러나고, 침묵하면 소음을 줄인 채 보스 구역으로 간다.
- Carry line: 구조 신호 여부와 진실 수치는 중계 렌즈 회수 뒤 두 대피소의 결산 문장으로 되돌아온다.
- Scene: 금이 간 유리다리 아래로 지하층과 상층의 불빛이 동시에 보인다.
- Scene: 반대편 손전등이 짧고 길게 구조 신호를 반복한다.
- Scene: 신호를 올리면 저 사람들은 우리를 볼 거야. 다른 것들도 같이 보겠지.
- Scene: 지금 지나치면 조용히 갈 수 있지만 그 신호는 끊길 거야.
- Choices:
  - 신호탄을 올리고 구조 요청에 답한다: 신호탄 1개·진실 +1를 얻지만 소음 +8·긴장 +2를 감수한다. 구조 우회가 남는다. 다음 분기 EV_CH03_RESCUE_DETOUR.
  - 불빛을 끄고 유리다리를 건넌다: 소음 -1를 얻지만 진실 점수 -1를 감수한다. 구조 신호 포기가 남는다. 다음 분기 EV_CH03_GLASS_PREP.

### EV_CH03_BOSS_GARDEN - 유리정원

- Type/node: boss / JS-08
- Summary: 유리온실의 군락체가 중계 렌즈와 데이터 키 파편을 감싸고 있다. 전력과 구조 선택을 지킨 채 온실 출구를 열어야 한다.
- Carry line: 승리하면 중계 렌즈 1개와 데이터 키 파편 1개를 확보하고 두 대피소의 선택을 최종 결산한다.
- Scene: 관수관이 박동할 때마다 군락체의 뿌리가 유리 바닥 아래에서 솟는다.
- Scene: 중계 렌즈는 덩굴 한가운데서 희미한 송신광을 되쏜다.
- Scene: 렌즈를 깨뜨리면 길은 빨리 열려도 다음 도시와 연결할 방법이 없어.
- Scene: 전력선을 살렸다면 지금 그 선택값을 받아낼 때야.
- Choices:
  - 군락체를 밀어내고 중계 렌즈를 회수한다: 중계 렌즈 1개·키 파편 1개를 얻지만 전투 자원 소모를 감수한다. 온실 붕괴가 남는다. 다음 분기 EV_CH03_EXTRACTION_PRESSURE.
  - 렌즈를 포기하고 사람부터 끌어낸다: 옥상 송신정원에서 연민 점수 1과 잠실 아래층 평판 2를 얻고 부상 2를 치른다. 구조 우선 노선을 굳힌다. 다음 분기 EV_CH03_EXTRACTION_PRESSURE.

### EV_CH03_STAIR_AMBUSH - 계단실 매복

- Type/node: combat / JS-03
- Summary: 계단실 매복이 서비스 계단실의 시야를 끊는다. 길을 열려면 먼저 소리와 피를 줄여야 한다.
- Carry line: 계단실 매복을 소리 없이 지나치면 뒤편이 비어 있다. 대신 놓친 흔적은 오래 남는다.
- Scene: 계단실 매복이 시야 가장자리에서 몸을 일으킨다.
- Scene: 서비스 계단실의 숨결이 한 박자 낮아졌다. 반사광이 몸보다 늦게 따라붙었다.
- Scene: 서비스 계단실의 소음이 낮아지는 틈에 서지훈은 정전된 층계를 가늠하고 발을 옮겼다. 정전된 쇼윈도만 뒤에 남았다.
- Scene: 상층 바람이 낮게 흔들렸다. 서비스 계단실에서 서지훈은 반사광을 피해 첫 퇴로를 먼저 가늠했다.
- Choices:
  - 서비스 계단실에서 다음 구역으로 이동한다: 서비스 계단실에서 잠실 상층 평판 1을 얻고 소음 1을 치른다. 전진 노선을 굳힌다. 다음 분기 EV_CH03_SHOWROOM_SWEEP.
  - 계단을 봉쇄하고 배관로로 돈다: 서비스 계단실에서 지하시장 평판 1을 얻고 오염 2와 누적 부담 1을 치른다. 우회 노선을 굳힌다. 다음 분기 EV_CH03_SHOWROOM_SWEEP.
  - 전시장 탐색을 건너뛰고 전력실로 강행한다: 전시장 탐색을 건너뛰는 대신 누적 부담 1과 소음 2를 치르고 전력 분배로 향한다. 다음 분기 EV_CH03_POWER_ROUTING.

### EV_CH03_BLACKOUT_REPAIR - 정전 복구

- Type/node: choice / JS-05
- Summary: 정전 복구 앞에서 경로를 붙잡을 시간이 얇아진다. 정전 복구 앞에서 데려갈 이름과 놓을 이름이 다시 갈라졌다. 반사광이 몸보다 늦게 따라붙었다.
- Carry line: 정전 복구의 대가는 엘리베이터 문틈의 찬 빛처럼 늦게 따라붙었다.
- Scene: 정전 복구앞에서 손이 멈춘다. 발전실의 숨결이 한 박자 낮아졌다. 깨진 창가가 같은 말을 다른 방향으로 되비췄다.
- Scene: 발전실 너머에서 정전된 쇼윈도가 희미하게 답했다. 발전실의 남은 선택은 빠르게 작아지고 있었다.
- Scene: 유리 난간의 균열이 잠깐 멎었다. 서지훈은 발전실 앞에서 정전된 층계를 가늠하고 손에 든 것을 다시 세었다.
- Scene: 발전실 앞에서 데려갈 이름과 놓을 이름이 다시 갈라졌다. 깨진 창가가 같은 말을 다른 방향으로 되비췄다. 지금 멈추면 통로보다 후회가 먼저 닫힌다.
- Choices:
  - 발전실에서 고장 난 곳을 고친다: 발전실에서 질서 점수 1과 잠실 상층 평판 1을 얻고 소음 1을 치른다. 통제 노선을 굳힌다. 다음 분기 EV_CH03_BLACKOUT_REPAIR_OUTCOME_CH03_BLACKOUT_FIX.
  - 발전실에서 우회로로 돌아 통과한다: 발전실에서 지하시장 평판 1을 얻고 오염 2, 질서 점수 1, 누적 부담 1을 치른다. 우회 노선을 굳힌다. 다음 분기 EV_CH03_BLACKOUT_REPAIR_OUTCOME_CH03_BLACKOUT_BYPASS.
  - 발전실에서 판단을 보류한다: 생존자 정보를 얻지만 소음 2, 질서 점수 1, 누적 부담 1를 감수한다. 선택지 축소가 남는다. 다음 분기 EV_CH03_BLACKOUT_REPAIR_OUTCOME_CH03_BLACKOUT_SKIP.

### Ending Matrix Signal

- []

## CH04 상자들의 도시

- Role: 물류 복원, 이동 인프라 체감, 인간-시스템 갈등 심화
- Boss event: EV_CH04_BOSS_PICKER
- Objective: 판교 물류 진입선을 통과한다. | 필수 | 완료: item:itm_delivery_badge>=1, item:itm_security_badge>=1
- Objective: 의료 상자 선로를 판단한다. | 필수 | 완료: item:itm_route_clearance_pangyo>=1
- Objective: 한소명의 기록을 회수한다. | 필수 | 완료: flag:ch04_rail_route|flag:ch04_delivery_route
- Objective: 현장 분류 협상을 마친다. | 선택 | 완료: flag:ch04_tunnel_clear
- Objective: 판교 진입 분류표를 확보한다. | 선택 | 완료: flag:ch04_rail_jam_fixed
- Objective: 정비창 거래를 마친다. | 선택 | 완료: flag:ch04_vendor_bartered
- Objective: 현장 상인의 거래를 정리한다. | 선택 | 완료: flag:ch04_vendor_trade
- Objective: 철도 인계장의 장애를 제거한다. | 선택 | 완료: flag:ch04_rail_jam_cleared
- Objective: 라인 전원을 안정화한다. | 선택 | 완료: flag:ch04_line_repair_on
- Objective: 배송 터널 은닉 물자를 확인한다. | 선택 | 완료: flag:ch04_tunnel_cache

### EV_CH04_ENTRY - 상자들의 도시

- Type/node: briefing / MJ-01
- Summary: 상자들의 도시로 이어지는 수송 터널은 물류 표식만 남고 사람의 순서는 사라졌다. 한소명은 냉장 약품부터 누구에게 보낼지 묻는다.
- Carry line: 터널 매복을 넘기면 냉장 약품을 기록국과 현장 생존자 중 어디에 배분할지 바로 결정한다.
- Scene: 컨테이너 벽마다 지워진 배송 번호와 새로 적힌 생존자 이름이 겹친다.
- Scene: 냉장 상자의 온도 경고등이 붉게 깜박인다.
- Scene: 약은 차갑게 남았는데 받을 사람의 순서만 뜨거워졌어요.
- Scene: 매복을 넘기면 누구 이름부터 적을지 바로 정해야 해요.
- Choices:
  - 수송 터널로 들어가 냉장 상자를 지킨다: 냉장 약품 배분 기회를 얻지만 터널 전투를 감수한다. 온도 제한이 남는다. 다음 분기 EV_CH04_TUNNEL_AMBUSH.

### EV_CH04_COLD_ALLOC - 의료 상자 분배

- Type/node: choice / MJ-02
- Summary: 냉장 약품을 기록국에 넘기면 배분 기록과 물자를 얻고, 문정 생존자에게 보내면 현장 신뢰를 얻는다. 두 곳 모두 지금 답을 요구한다.
- Carry line: 첫 배분 결과는 한소명 신뢰와 물류선 우선순위를 결정할 때 다시 제시된다.
- Scene: 기록국 수령표와 문정 생존자 명단이 냉장 상자 위에 나란히 놓인다.
- Scene: 온도 표시가 한 칸씩 내려간다.
- Scene: 기록을 남기면 다음 배급을 증명할 수 있어.
- Scene: 하지만 지금 기다리는 사람에게는 다음 배급이 없을 수도 있어.
- Choices:
  - 기록국에 약품과 수령표를 넘긴다: 보급 1회·기록국 평판 +2를 얻지만 현장 약품 부족을 감수한다. 문정 생존자 반발이 남는다. 다음 분기 EV_CH04_COLD_ALLOC_OUTCOME_CH04_COLD_RECORD.
  - 문정 생존자에게 약품을 직접 보낸다: 문정 평판 +2·한소명 신뢰 +1를 얻지만 공식 수령 기록 없음을 감수한다. 다음 배급 증명 약화가 남는다. 다음 분기 EV_CH04_COLD_ALLOC_OUTCOME_CH04_COLD_LOCALS.

### EV_CH04_LOBBY_MEET - 한소명의 안내

- Type/node: dialogue / MJ-03
- Summary: 한소명의 안내의 공기는 짧게 가라앉았다. 상자 그림자 너머에서 구할 것과 버릴 것이 다른 속도로 멀어졌다.
- Carry line: 한소명의 안내의 대가는 컨베이어가 멈춘 자리에서 다시 분류됐다.
- Scene: 자동분류센터 로비에서 건네진 말은 설명보다 먼저 상처를 건드린다.
- Scene: 분류표는 젖지 않았다. 그래서 더 차갑게 사람을 나누고 있었다.
- Scene: 한소명의 안내의 소음이 낮아지는 틈에 서지훈은 집게선의 간격을 재며 발을 옮겼다. 레일 아래 금속음만 뒤에 남았다.
- Scene: 상자를 살리는 동선과 사람을 보내는 동선이 같은 레일을 쓴다. 자동분류센터 로비의 숨결이 한 박자 낮아졌다. 레일 아래의 금속음이 남은 숨을 세었다.
- Choices:
  - 퇴로를 먼저 표시한다: 자동분류센터 로비에서 한소명 신뢰 2와 문정 물류 평판 2를 얻는다. 다음 분기 EV_CH04_LOBBY_MEET_OUTCOME_CH04_LOBBY_HELP.
  - 자동분류센터 로비에서 위협을 끊고 틈을 만든다: 자동분류센터 로비에서 소음 1 감소를 얻는다. 이어서 접선 결과. 다음 분기 EV_CH04_LOBBY_MEET_OUTCOME_CH04_LOBBY_SOLO.

### EV_CH04_ROUTE_SELECTION - 판교 진입 분류

- Type/node: choice / MJ-04
- Summary: 수서 철로는 길지만 상태를 읽을 수 있고, 판교 배송 터널은 빠르지만 오염수가 차 있다.
- Carry line: 선택한 길은 보안 배지를 얻는 방식과 판교 진입 흔적에 남는다.
- Scene: 철로 표지판은 반쯤 남았고 배송 터널 바닥에는 탁한 물이 무릎 높이로 찼다.
- Scene: 두 길 모두 같은 검문소 뒤편에서 다시 만난다.
- Scene: 철로는 늦어도 예측할 수 있어.
- Scene: 배송 터널은 빠르지만 오염 4를 몸으로 받아야 해.
- Choices:
  - 수서 철로를 따라 상태를 확인하며 간다: 예측 가능한 철로를 얻지만 긴 이동 시간을 감수한다. 철로 매복이 남는다. 다음 분기 EV_CH04_ROUTE_SELECTION_OUTCOME_CH04_ROUTE_RAIL.
  - 판교 배송 터널로 빠르게 우회한다: 빠른 배송 터널을 얻지만 오염 +4를 감수한다. 침수 구간이 남는다. 다음 분기 EV_CH04_ROUTE_SELECTION_OUTCOME_CH04_ROUTE_DELIVERY.
  - 철도 인계장을 건너뛰고 분류선으로 간다: 철도 인계장에서 누적 부담 2와 소음 2를 치른다. 다음 분기 EV_CH04_LINE_DECISION.

### EV_CH04_SECURITY_BADGES - 보안 사무실 탈취

- Type/node: exploration / MJ-06
- Summary: 미러센터로 가려면 배송 배지와 보안 배지가 모두 필요하다. 원본을 회수하면 기록이 남고, 위조하면 소음과 지하 평판의 빚이 남는다.
- Carry line: 배지 2개의 출처는 CH05 검문과 한소명의 물류선 판단에 다시 읽힌다.
- Scene: 배송 배지와 보안 배지가 서로 다른 잠금함에 들어 있다.
- Scene: 옆 단말기에는 원본 회수 기록과 위조 장치가 동시에 켜져 있다.
- Scene: 둘 다 있어야 판교 문이 열려.
- Scene: 원본은 느리고 기록이 남고, 위조는 빠르지만 소리와 빚이 남아.
- Choices:
  - 잠금함을 열어 원본 배지 2개를 회수한다: 배지 2개·보급 1회를 얻지만 원본 회수 시간을 감수한다. 공식 기록 노출이 남는다. 다음 분기 EV_CH04_SECURITY_BADGES_OUTCOME_CH04_BADGE_ORIGINAL.
  - 단말기로 배지 2개를 위조한다: 위조 배지 2개를 얻지만 소음 +3·긴장 +1를 감수한다. -1가 남는다. 다음 분기 EV_CH04_SECURITY_BADGES_OUTCOME_CH04_BADGE_FORGE.

### EV_CH04_LINE_DECISION - 분류 라인의 선택

- Type/node: choice / MJ-05
- Summary: 물류선을 켜면 의료품이 먼저 움직이지만 소음이 커지고, 끄면 대기 중인 생존자를 먼저 내보낼 수 있다. 한소명은 어느 명단을 우선할지 묻는다.
- Carry line: 의료 우선 또는 생존자 우선 기록과 한소명 신뢰가 보스 뒤 판교 진입 결산에 남는다.
- Scene: 분류 벨트 위로 의료 상자와 피난 표찰이 서로 다른 방향을 가리킨다.
- Scene: 주 전원 스위치가 켜질 때마다 터널 전체가 울린다.
- Scene: 선을 켜면 약이 먼저 가요. 대신 여기 있는 사람들은 그 소리를 견뎌야 해요.
- Scene: 끄면 사람부터 보낼 수 있지만 의료품은 멈춥니다.
- Choices:
  - 물류선을 켜 의료품을 먼저 보낸다: 의료 우선·통제 점수 +1를 얻지만 소음 +8·긴장 +1를 감수한다. 한소명 신뢰 -1가 남는다. 다음 분기 EV_CH04_LINE_DECISION_OUTCOME_CH04_LINE_ON.
  - 물류선을 끄고 생존자를 먼저 보낸다: 소음 -1·한소명 신뢰 +1를 얻지만 의료품 운송 중단을 감수한다. 통제 점수 -1가 남는다. 다음 분기 EV_CH04_LINE_DECISION_OUTCOME_CH04_LINE_OFF.
  - 터널 보관함을 지나쳐 메인홀로 들어간다: 패키지 분류 메인홀에서 누적 부담 2를 치른다. 이어서 분류 라인 '피커'. 다음 분기 EV_CH04_BOSS_PICKER.

### EV_CH04_BOSS_PICKER - 분류 라인 '피커'

- Type/node: boss / MJ-05
- Summary: 피커는 패키지 분류 메인홀을 막아 선 괴물이 아니라, 의료 상자와 생존자 명단을 같은 속도로 삼키는 고장난 라인이다. 집게선이 내려올 때마다 누군가의 약과 누군가의 이름이 서로 바뀐다.
- Carry line: 피커를 멈추는 순간 전투는 끝나지만, 무엇을 먼저 보냈는지는 미러센터까지 따라온다.
- Scene: 패키지 분류 메인홀 안쪽에서 칼날보다 먼저 스캐너 빛이 도착했다.
- Scene: 집게선은 서지훈을 노리기 전에 의료 상자와 생존자 팔찌를 같은 칸에 밀어 넣었다. 피커의 약점은 철판이 아니라 순서표였다.
- Scene: 때려 부수면 길은 열려. 그런데 어느 칸을 먼저 살렸는지는 기록에 남아.
- Scene: 저 라인은 사람을 죽이는 게 아니라, 사람이 서로를 뒤로 미루게 만들어.
- Choices:
  - 피커 라인 정지: 퇴로 개방을 얻지만 대피 순서 부채를 감수한다. 판교 진입권 부담이 남는다. 다음 분기 EV_CH04_EXTRACTION_PREP.
  - 분류 라인을 살려 두고 물자를 먼저 뺀다: 패키지 분류 메인홀에서 질서 점수 2와 문정 물류 평판 2를 얻고 소음 3과 부상 2를 치른다. 물류 우선 노선을 굳힌다. 다음 분기 EV_CH04_EXTRACTION_PREP.

### EV_CH04_RAIL_JAM - 의료 상자 선로

- Type/node: combat / MJ-04
- Summary: 의료 상자 선로가 철도 인계장의 시야를 끊는다. 의료 상자 선로에서는 작은 소리도 다음 문까지 길게 번졌다. 컨베이어의 멈춘 턱이 이동 순서를 다시 물었다.
- Carry line: 의료 상자 선로의 보급을 나눈다. 손은 든든해지고, 주변의 침묵은 한 겹 더 얇아진다.
- Scene: 의료 상자 선로가 시야 가장자리에서 몸을 일으킨다.
- Scene: 철도 인계장의 남은 칸은 물건보다 먼저 숨을 요구했다. 레일 아래의 금속음이 남은 숨을 세었다.
- Scene: 피커의 집게선이 잠깐 멎었다. 서지훈은 철도 인계장 앞에서 집게선의 간격을 재며 손에 든 것을 다시 세었다.
- Scene: 철도 인계장 너머에서 멈춘 컨베이어가 희미하게 답했다. 철도 인계장의 남은 선택은 빠르게 작아지고 있었다.
- Choices:
  - 서둘러 다음 구역으로 이동한다: 철도 인계장에서 문정 물류 평판 2를 얻고 소음 1을 치른다. 물류 우선 노선을 굳힌다. 다음 분기 EV_CH04_SECURITY_BADGES.
  - 선로를 끊고 걸어서 넘어간다: 철도 인계장에서 잠실 아래층 평판 2를 얻고 누적 부담 2와 부상 2를 치른다. 구조 우선 노선을 굳힌다. 다음 분기 EV_CH04_SECURITY_BADGES.

### EV_CH04_SECURITY_SWEEP - 한소명 기록

- Type/node: danger / MJ-06
- Summary: 한소명 기록이 보안 사무실의 숨통을 죈다. 한 번 크게 움직이면 라인이 움직이면 물자뿐 아니라 사람의 순서도 함께 밀린다.
- Carry line: 한소명 기록의 작은 기록 하나가 다음 사람의 위치표가 된다. 비워 둔 칸은 침묵으로 굳는다.
- Scene: 보안 사무실의 공기가 낮게 눌리고, 한소명 기록이 발밑으로 다가온다.
- Scene: 보안 사무실의 숨결이 한 박자 낮아졌다. 보안 사무실의 공기가 무거워지며 레일 아래의 금속음이 남은 숨을 세었다.
- Scene: 보안 사무실 너머에서 멈춘 컨베이어가 희미하게 답했다. 보안 사무실의 남은 선택은 빠르게 작아지고 있었다.
- Scene: 보안 사무실 앞의 표식이 서로 다른 방향을 가리켰다. 집게선의 그림자가 팔꿈치 뒤를 스쳤다.
- Choices:
  - 보안 사무실에서 장애물을 치운다: 보안 사무실에서 문정 물류 평판 2를 얻고 소음 1을 치른다. 다음 분기 EV_CH04_LINE_DECISION.
  - 보안 기록을 통째로 복사한다: 보안 사무실에서 진실 점수 2와 기록국 평판 2를 얻고 오염 1과 누적 부담 1을 치른다. 진실 공개 노선을 굳힌다. 다음 분기 EV_CH04_LINE_DECISION.

### EV_CH04_PRE_BOSS_CHECK - 라인 재가동 점검

- Type/node: dialogue / MJ-05
- Summary: 라인 재가동 점검 앞에서 말은 늦고 흔적은 빨랐다. 서지훈은 집게선의 간격을 재며 다음 방에 남을 위험을 가늠했다.
- Carry line: 라인 재가동 점검에서 남긴 선택은 레일 아래 금속음처럼 오래 울렸다.
- Scene: 패키지 분류 메인홀에서 건네진 말은 설명보다 먼저 상처를 건드린다.
- Scene: 피커의 집게선이 낮게 흔들렸다. 라인 재가동 점검에서 서지훈은 레일의 잔진동을 밟고 첫 퇴로를 먼저 가늠했다.
- Scene: 라인 재가동 앞의 표식이 서로 다른 방향을 가리켰다. 패키지 분류 메인홀의 공기가 무거워지며 컨베이어의 멈춘 턱이 이동 순서를 다시 물었다. 라인 재가동의 기척이 한 박자 낮아졌다. 차가운 상자 그림자가 좁은 길을 한 칸 줄였다.
- Scene: 패키지 분류 메인홀의 소음이 낮아지는 틈에 서지훈은 집게선의 간격을 재며 발을 옮겼다. 상자 그림자만 뒤에 남았다.
- Choices:
  - 준비를 가동한다: 패키지 분류 메인홀에서 소음 2를 치른다. 이어서 준비 가동 결과. 다음 분기 EV_CH04_PRE_BOSS_CHECK_OUTCOME_CH04_PREP_ON.
  - 패키지 분류 메인홀에서 채비를 갖춘다: 패키지 분류 메인홀에서 오염 1을 치른다. 이어서 준비 결과. 다음 분기 EV_CH04_PRE_BOSS_CHECK_OUTCOME_CH04_PREP_HOLD.

### Ending Matrix Signal

- []

## CH05 미러센터

- Role: 초반 아크 클라이맥스, 독도 신호 인증, 김아라 첫 합류
- Boss event: EV_CH05_BOSS_LINES
- Objective: 미러센터 로비를 스캔한다. | 필수 | 완료: item:itm_arkp_access_key>=1|flag:ch05_ara_delayed
- Objective: 독도 신호의 정체를 확인한다. | 필수 | 완료: item:itm_southern_corridor_data>=1
- Objective: 공개 범위를 결정한다. | 필수 | 완료: item:itm_dokdo_signal_auth>=1
- Objective: 김아라를 회수한다. | 선택 | 완료: flag:ch05_ramp_cleared
- Objective: 미러센터 결전을 마무리한다. | 선택 | 완료: flag:ch05_security_console
- Objective: 서버 흔적을 정리한다. | 선택 | 완료: flag:ch05_server_purged
- Objective: 로비 스캔을 완료한다. | 선택 | 완료: flag:ch05_lobby_scanned
- Objective: 냉각실 통로를 확보한다. | 선택 | 완료: flag:ch05_cooling_cleared
- Objective: 로비 감시망을 스캔한다. | 선택 | 완료: flag:ch05_hub_scan_done
- Objective: 냉각 구간의 폭주를 정리한다. | 선택 | 완료: flag:ch05_cooling_break_cleared
- Objective: 아크-P 릴레이를 정리한다. | 선택 | 완료: flag:ch05_relay_locked
- Objective: 결전에 앞서 코어 방호를 준비한다. | 선택 | 완료: flag:ch05_core_prep_done

### EV_CH05_ENTRY - 미러센터 접근

- Type/node: briefing / PG-01
- Summary: 배송 배지와 보안 배지, 판교 진입권이 미러센터 외곽문에서 차례로 읽힌다. 안쪽에서는 김아라의 짧은 구조 무전과 서버 경보가 겹친다.
- Carry line: 진입 전투를 넘기면 안전 지도와 서버 로그 중 무엇을 먼저 확보할지 정한다.
- Scene: 외곽문 판독기가 배지 두 장과 진입권을 순서대로 삼킨다.
- Scene: 건물 안쪽에서 김아라의 호출 부호가 한 번 들리고 곧 잡음에 묻힌다.
- Scene: 문은 열렸어. 이제 안에서 무엇을 먼저 읽을지가 문제야.
- Scene: 지도는 길을 살리고, 로그는 여기서 무슨 일이 있었는지 남겨.
- Choices:
  - 배지와 진입권으로 미러센터에 들어간다: 미러센터 출입을 얻지만 진입 전투를 감수한다. 김아라 신호 단절이 남는다. 다음 분기 EV_CH05_RAMP_SWARM.

### EV_CH05_LOBBY_MAPPING - 죽은 캠퍼스 로비

- Type/node: exploration / PG-02
- Summary: 로비 안내 단말에는 안전 지도가, 경비 서버에는 삭제 전 로그가 남아 있다. 둘 다 확인할 시간은 없다.
- Carry line: 지도 또는 로그 선택은 냉각실 경로와 김아라 구조 시점에 다시 읽힌다.
- Scene: 안내 단말의 지도는 점멸하고 경비 서버는 자동 삭제 카운트를 내린다.
- Scene: 복도 끝 두 문 위에 냉각실과 기록실 표지가 번갈아 켜진다.
- Scene: 지도는 소리를 줄이고 길을 보여 줘.
- Scene: 로그는 물자를 줄 수 있지만 경비 서버를 깨워야 해.
- Choices:
  - 안전 지도를 내려받고 조용히 이동한다: 안전 지도·소음 -1를 얻지만 서버 로그 포기를 감수한다. 삭제된 기록이 남는다. 다음 분기 EV_CH05_LOBBY_MAPPING_OUTCOME_CH05_LOBBY_MAP.
  - 경비 서버를 열어 로그와 물자를 훔친다: 서버 물자 1회를 얻지만 소음 +4를 감수한다. 경비 추적이 남는다. 다음 분기 EV_CH05_LOBBY_MAPPING_OUTCOME_CH05_LOBBY_LOGS.
  - 로비 수색을 접고 중계실로 직행한다: 캠퍼스 로비동에서 누적 부담 3과 소음 2를 치른다. 다음 분기 EV_CH05_ARC_RELAY.

### EV_CH05_SKYWALK - 공중 보행로 가든

- Type/node: danger / PG-03
- Summary: 공중 보행로 가든이 판교 미러센터의 숨통을 죈다. 한 번 크게 움직이면 서버는 침묵하지만 로그는 누가 무엇을 숨겼는지 기억한다.
- Carry line: 공중 보행로 가든의 기록은 냉각음 사이에서 꺼지지 않은 이름으로 남았다.
- Scene: 판교 미러센터의 공기가 낮게 눌리고, 공중 보행로 가든이 발밑으로 다가온다.
- Scene: 미러 회선의 떨림이 낮게 흔들렸다. 그곳에서 서지훈은 냉각음 사이의 틈을 듣고 세번째 퇴로를 먼저 가늠했다.
- Scene: 그곳의 소음이 낮아지는 틈에 서지훈은 서버 랙 사이로 시선을 낮추며 발을 옮겼다. 빈 화면의 잔광만 뒤에 남았다.
- Scene: 인증값, 공개 범위, 김아라 구조가 같은 냉각 시간에 묶인다. 공중 보행로의 기척이 한 박자 낮아졌다. 냉각음이 서버랙 사이에서 대답을 늦췄다.
- Choices:
  - 하늘다리로 빠르게 건넌다: 공중 보행로 가든에서 소음 5를 치른다. 이어서 하늘다리 빠른 돌파 결과. 다음 분기 EV_CH05_SKYWALK_OUTCOME_CH05_SKYWALK_FAST.
  - 하늘다리 아래로 돌아간다: 동행 신뢰를 얻지만 대기 시간을 감수한다. 물자 손상이 남는다. 다음 분기 EV_CH05_SKYWALK_OUTCOME_CH05_SKYWALK_DOWN.

### EV_CH05_COOLING_ROUTE - 냉각 루프 제어

- Type/node: choice / PG-04
- Summary: 냉각실을 안정화하면 냉각 젤 1개를 얻고, 우회 회로를 강제로 열면 장비 없이 통과하지만 소음이 커진다.
- Carry line: 냉각 방식은 김아라에게 도착하는 속도와 코어 구역의 소음 부담으로 이어진다.
- Scene: 냉각관 표면에 서리가 번지고 우회 회로는 과열 경고를 띄운다.
- Scene: 수동 밸브 옆에는 냉각 젤 보관함이 하나 남아 있다.
- Scene: 안정화하면 젤을 챙길 수 있어.
- Scene: 우회하면 빠르지만 소음 3이 센터 아래까지 내려갈 거야.
- Choices:
  - 냉각관을 안정화하고 젤을 회수한다: 냉각 젤 1개를 얻지만 안정화 시간을 감수한다. 김아라 도착 지연이 남는다. 다음 분기 EV_CH05_COOLING_ROUTE_OUTCOME_CH05_COOLING_STABLE.
  - 우회 회로를 강제로 열고 서두른다: 빠른 우회를 얻지만 소음 +3를 감수한다. 코어 경보가 남는다. 다음 분기 EV_CH05_COOLING_ROUTE_OUTCOME_CH05_COOLING_BYPASS.

### EV_CH05_KIM_ARA - 김아라

- Type/node: dialogue / PG-06
- Summary: 김아라의 구조 신호가 서버 잠금과 같은 회로에 묶여 있다. 먼저 구하면 접근 키와 신뢰를 얻고, 미루면 데이터실에 빨리 닿지만 관계와 긴장이 악화된다.
- Carry line: 김아라 생존·지연 기록은 데이터 공개 결정과 CH06 인계 문장에 분기 그대로 남는다.
- Scene: 격리문 너머 김아라가 접근 키를 유리창에 들어 보인다.
- Scene: 데이터실 삭제 카운트와 격리문 압력 경고가 동시에 줄어든다.
- Scene: 나를 먼저 열면 접근 키는 바로 줄게요.
- Scene: 데이터부터 가도 돼요. 대신 그 선택을 없던 일로 하진 마요.
- Choices:
  - 격리문을 열고 김아라부터 구한다: 김아라 신뢰 +2·접근 키 1개를 얻지만 데이터 삭제 시간을 감수한다. 격리문 개방이 남는다. 다음 분기 EV_CH05_KIM_ARA_OUTCOME_CH05_ARA_FIRST.
  - 데이터실을 먼저 확보하고 구조를 미룬다: 데이터 접근 시간을 얻지만 김아라 신뢰 -1·긴장 +2를 감수한다. 생존 불확실이 남는다. 다음 분기 EV_CH05_KIM_ARA_OUTCOME_CH05_ARA_WAIT.

### EV_CH05_DATA_ACCESS - 공개 자료 접속

- Type/node: choice / PG-05
- Summary: 독도 인증값 1건과 남부 회랑 데이터 1건을 확보할 수 있다. 기록만 숨길지, 생존자에게 제한 공개할지, 전면 송출할지 결정해야 한다.
- Carry line: 세 선택 모두 핵심 데이터 2건을 얻지만 진실 경로, 판교 평판, 소음이 달라져 파트 1 결산에 남는다.
- Scene: 독도 인증 파형과 남부 회랑 지도가 같은 화면에 겹쳐 뜬다.
- Scene: 공개 범위 슬라이더가 기록 보관, 제한 공개, 전면 송출 세 칸에서 멈춘다.
- Scene: 데이터는 챙길 수 있어. 문제는 누가 지금 보게 하느냐야.
- Scene: 숨기면 조용하고, 모두에게 보내면 소음 7을 각오해야 해.
- Choices:
  - 데이터 2건을 저장하고 외부 공개를 막는다: 데이터 1건·인증값 1건을 얻지만 진실 점수 -1를 감수한다. 정보 독점이 남는다. 다음 분기 EV_CH05_DATA_ACCESS_OUTCOME_CH05_DATA_RECORD.
  - 판교 생존자에게만 제한 공개한다: 데이터 2건·판교 평판 +1를 얻지만 전면 공개 포기를 감수한다. 선별 공개 책임이 남는다. 다음 분기 EV_CH05_DATA_ACCESS_OUTCOME_CH05_DATA_LIMITED.
  - 인증값과 회랑 지도를 전면 송출한다: 데이터 각 1건·진실 +2를 얻지만 소음 +7를 감수한다. 미러센터 위치 노출이 남는다. 다음 분기 EV_CH05_DATA_ACCESS_OUTCOME_CH05_DATA_BROADCAST.
  - 코어 채비 없이 회선 앞에 선다: 아크-P 서버홀에서 누적 부담 3과 부상 2를 치른다. 다음 분기 EV_CH05_BOSS_LINES.

### EV_CH05_BOSS_LINES - 미러코어 접합체 '회선'

- Type/node: boss / PG-07
- Summary: 라인 키퍼가 하강 코어를 감싼다. 코어를 보존하면 다음 관문의 구조를 지키고, 파괴하면 숨은 증거를 얻는 대신 긴장 2가 남는다.
- Carry line: 코어 보존·파괴 기록은 독도 신호 공개와 함께 CH06 하강 관문의 첫 상태가 된다.
- Scene: 코어를 감싼 광섬유가 라인 키퍼의 팔다리처럼 천장까지 뻗는다.
- Scene: 하강 관문 표시가 보존과 긴급 파괴 두 경로로 갈라진다.
- Scene: 코어를 살리면 다음 문을 읽을 수 있어요.
- Scene: 부수면 숨긴 증거는 나오겠지만 그 아래 길도 상처 입어요.
- Choices:
  - 라인 키퍼를 끊고 하강 코어를 보존한다: 온전한 하강 코어를 얻지만 숨은 증거 포기를 감수한다. 코어 재가동 위험이 남는다. 다음 분기 EV_CH05_BOSS_LINES_OUTCOME_CH05_CORE_PRESERVE.
  - 하강 코어를 깨고 숨은 증거를 꺼낸다: 숨은 증거를 얻지만 긴장 +2를 감수한다. 손상된 하강 관문이 남는다. 다음 분기 EV_CH05_BOSS_LINES_OUTCOME_CH05_CORE_BREAK.

### EV_CH05_SIGNAL_RELAY - 독도 신호 정체

- Type/node: choice / PG-03
- Summary: 독도 신호 정체 앞에서 신호를 붙잡을 시간이 얇아진다. 독도 신호 앞의 표식이 서로 다른 방향을 가리켰다. 미러 회선의 빈 화면이 다음 이름을 기다렸다.
- Carry line: 독도 신호 정체의 회선이 켜진다. 길은 또렷해지고 침묵은 얇아진다.
- Scene: 독도 신호 정체앞에서 손이 멈춘다. 독도 신호의 기척이 한 박자 낮아졌다. 공중 보행로 가든의 공기가 무거워지며 냉각음이 서버랙 사이에서 대답을 늦췄다.
- Scene: 독도 신호 앞의 표식이 서로 다른 방향을 가리켰다. 미러 회선의 빈 화면이 다음 이름을 기다렸다.
- Scene: 카드키의 푸른 점이 낮게 흔들렸다. 공중 보행로 가든에서 서지훈은 냉각음 사이의 틈을 듣고 첫 퇴로를 먼저 가늠했다.
- Scene: 독도 신호 앞의 표식이 서로 다른 방향을 가리켰다. 서버실의 흰 소음이 선택의 끝을 가렸다.
- Choices:
  - 서둘러 신호를 확인한다: 공중 보행로 가든에서 소음 2를 치른다. 이어서 신호 확인 결과. 다음 분기 EV_CH05_SIGNAL_RELAY_OUTCOME_CH05_SIGNAL_BOOST.
  - 오염을 무릅쓰고 공중 보행로 가든에서 신호를 확인한다: 공중 보행로 가든에서 오염 1을 치른다. 이어서 신호 확인 결과. 다음 분기 EV_CH05_SIGNAL_RELAY_OUTCOME_CH05_SIGNAL_CUT.

### EV_CH05_CONTAINMENT_BREACH - 공개 범위

- Type/node: danger / PG-05
- Summary: 공개 범위가 아크-P 서버홀의 숨통을 죈다. 한 번 크게 움직이면 서버는 침묵하지만 로그는 누가 무엇을 숨겼는지 기억한다.
- Carry line: 아래에서 회선의 시선이 갈라지고 퇴로 표식이 흐려졌다.
- Scene: 아크-P 서버홀의 공기가 낮게 눌리고, 공개 범위가 발밑으로 다가온다.
- Scene: 아크-P 서버홀 앞의 표식이 서로 다른 방향을 가리켰다. 아크-P 서버홀의 공기가 무거워지며 미러 회선의 빈 화면이 다음 이름을 기다렸다.
- Scene: 아크-P 서버홀의 공기가 잠깐 얇아졌다. 서버실 흰 소음이 흔들리는 사이, 서지훈은 빈 화면의 잔광을 확인하며 남은 시간을 쟀다.
- Scene: 아크-P 서버홀 앞의 표식이 서로 다른 방향을 가리켰다. 아크-P 서버홀 앞에서 데려갈 이름과 놓을 이름이 갈라지는 동안 냉각음이 서버랙 사이에서 대답을 늦췄다.
- Choices:
  - 아크-P 서버홀에서 장애물을 치운다: 아크-P 서버홀에서 판교 생존자 평판 3을 얻고 부상 2를 치른다. 다음 분기 EV_CH05_PREP_FINAL.
  - 격벽을 닫고 우회로를 뚫는다: 아크-P 서버홀에서 지하시장 평판 3을 얻고 오염 3과 소음 2를 치른다. 우회 노선을 굳힌다. 다음 분기 EV_CH05_PREP_FINAL.

### EV_CH05_PREP_FINAL - 최종 준비

- Type/node: dialogue / PG-07
- Summary: 최종 준비 앞에서 말은 늦고 흔적은 빨랐다. 서지훈은 냉각음 사이의 틈을 듣고 다음 방에 남을 위험을 가늠했다.
- Carry line: 최종 준비의 기록은 냉각음 사이에서 꺼지지 않은 이름으로 남았다.
- Scene: 하부 비상벙커에서 건네진 말은 설명보다 먼저 상처를 건드린다.
- Scene: 최종 준비의 가장자리로 숨이 모였다. 서지훈은 빈 화면의 잔광을 확인하며 하부 비상벙커에서 아직 닫히지 않은 길을 찾았다.
- Scene: 하부 비상벙커 너머에서 미러 회선의 떨림이 희미하게 답했다. 하부 비상벙커의 남은 선택은 빠르게 작아지고 있었다.
- Scene: 하부 비상벙커 앞의 표식이 서로 다른 방향을 가리켰다. 서버실의 흰 소음이 선택의 끝을 가렸다. 하부 비상벙커의 불빛이 한 번 더 깜빡이기 전에 발을 옮긴다.
- Choices:
  - 하부 비상벙커에서 채비를 갖춘다: 하부 비상벙커에서 소음 2를 치른다. 이어서 준비 결과. 다음 분기 EV_CH05_PREP_FINAL_OUTCOME_CH05_PREP_READY.
  - 하부 비상벙커에서 서둘러 채비한다: 하부 비상벙커에서 소음 1 감소를 얻는다. 이어서 준비 압박 돌파 결과. 다음 분기 EV_CH05_PREP_FINAL_OUTCOME_CH05_PREP_RUSH.

### Ending Matrix Signal

- [{"ending_id":"P1_END_MIRROR_WITNESS","title":"거울의 증언","summary":"모든 기록과 증거를 들고 빠져나왔지만, 우회 회선의 흔적이 남아 이후 추적의 대가를 피할 수 없다.","priority":100,"hint":"모든 증거를 모으고 김아라를 살린 뒤, 마지막엔 우회 회선을 감수해야 한다.","conditions":["route.truth=truth","route.compassion=rescue","route.control=bypass","flag:part1_hidden_evidence_ch05","flag:ch05_kim_ara_alive"]},{"ending_id":"P1_END_SIGNAL_KEEPERS","title":"신호 수호자","summary":"기록은 살아 있고 사람도 살렸다. 그러나 선별 회선을 잠근 채 들고 나가야 하는 무게가 남는다.","priority":80,"hint":"진실, 구조, 잠금 루트를 끝까지 유지하고 긴장도를 낮게 눌러야 한다.","conditions":["route.truth=truth","route.compassion=rescue","route.control=lock","flag:ch05_kim_ara_alive","route.strain<=6"]},{"ending_id":"P1_END_SMUGGLER_TIDE","title":"밀수 조류","summary":"위조와 우회로 살아남았지만, 공적인 기록과 공동체 신뢰는 대부분 떠내려갔다.","priority":70,"hint":"암시장과 위조 루트, 우회 제어를 밀어붙이면 이 결말에 가까워진다.","conditions":["route.underworld=forge","route.control=bypass"]},{"ending_id":"P1_END_CONTROLLED_PASSAGE","title":"통제된 통로","summary":"질서는 지켰고 통로도 확보했다. 다만 진실은 일부만 남겨둔 채 다음 장으로 넘어간다.","priority":60,"hint":"통제는 잠그고, 자료는 우선 확보하되 전면 공개는 피해야 한다.","conditions":["route.control=lock","flag:ch05_data_first","route.truth=silence"]},{"ending_id":"P1_END_ASHEN_ESCAPE","title":"잿빛 탈출","summary":"생존만 겨우 건졌고, 구조와 증거는 재 속에 흩어졌다. 다음 여정은 소문과 후회 위에서 시작된다.","priority":10,"hint":"피로가 과도하게 쌓이거나 김아라를 놓치거나, 증거 수집에 실패하면 이 결말로 떨어진다.","conditions":["route.strain>=7|!flag:ch05_kim_ara_alive|!flag:part1_hidden_evidence_ch05"]}]

