# Wave 11 P4 몰입도 보강

## 범위

- 작업: `T-081`, 검증: `T-086`
- 승인: `APR-020`
- 원본: `private/content/data/chapters/ch16.json` ~ `ch20.json`
- 보존: 기존 챕터 순서, 모든 이벤트/선택지 ID, CH20의 다섯 엔딩 ID
- 제외: 보호 점수, GO, 인간 플레이·감상 증거, 배포, Git 원격 작업

## 챕터별 보강

| 챕터 | 리듬 | 보강된 핵심 이벤트 | 자동 콜백 |
| --- | --- | --- | --- |
| CH16 | 역할 승계 | `EV_CH16_ROUTE`에서 서진서가 신도겸에게 완장·권한·책임을 인계 | `flag:p4.successor_order`, `flag:p4.successor_witness`, `flag:p4.successor_solidarity` |
| CH17 | 수문·군중·명단 | `EV_CH17_ROUTE`, `EV_CH17_FIELD_HUB`, `EV_CH17_ACTION_A/B`에서 실인원과 통행 명단의 불일치 및 모은재·문라희의 책임을 분리 | `flag:p4.gate_manifest_order`, `flag:p4.gate_manifest_witness`, `flag:p4.gate_manifest_solidarity` |
| CH18 | 다중 증언 청문 | `EV_CH18_HEARING` → `EV_CH18_VOTE` → `EV_CH18_BOSS`를 신도겸·남수련·윤해인의 서로 다른 목소리로 구성하고 모은재의 누락 명단을 청문대에 연결 | `flag:p4.hearing_procedure_kept`, `flag:p4.hearing_floor_opened` |
| CH19 | 정치적 대치와 잠금 | `EV_CH19_ENTRY`의 차문식 통치안, `EV_CH19_ROUTE`의 윤해인 공개 책임 반박, `EV_CH19_VERDICT_DRAFT`의 김아라 최종 잠금으로 3단 대치를 구성 | `flag:p4.political_confrontation_opened` 및 기존 3개 `execution_lock` |
| CH20 | 마지막 수신자 에필로그 | P1~P3 회수 화자를 등록하고 `P4_END_LAST_RECEIVER`에 누락 명단 송신·새벽 회신음·에필로그를 명시 | `flag:p4.last_receiver_transmission` |

## 자동 감사

읽기 전용 감사:

```text
node scripts/audit-part4-pre-verdict-wave11.mjs
```

결과:

- `8/8` 검사 통과
- CH16~CH20 이벤트 수: `17 / 17 / 19 / 18 / 21`
- 그래프 참조 오류: `0`
- 핵심 화자 등록·이벤트 연결: `21/21`
- CH20 엔딩: 기존 다섯 ID와 순서 유지
- 인간 몰입도 증거: `false`
- 릴리스 GO: `false`

변이 검사:

```text
node scripts/audit-part4-pre-verdict-wave11.mjs --self-test-drop-event
node scripts/audit-part4-pre-verdict-wave11.mjs --self-test-role-succession
node scripts/audit-part4-pre-verdict-wave11.mjs --self-test-gate-manifest
node scripts/audit-part4-pre-verdict-wave11.mjs --self-test-hearing-speaker
node scripts/audit-part4-pre-verdict-wave11.mjs --self-test-political-lock
node scripts/audit-part4-pre-verdict-wave11.mjs --self-test-last-receiver
node scripts/audit-part4-pre-verdict-wave11.mjs --self-test-unknown-speaker
```

일곱 변이는 모두 감사 실패로 탐지된다.

## 남은 경계

- 자동 감사는 구조와 저자 의도를 검증하지만 실제 몰입감·정치적 긴장·감정적 여운을 증명하지 않는다.
- 공개 런타임 `game-content-pack.json` 반영은 상위 IMPLEMENT가 승인된 전체 Wave 11 통합 순서에서 `private:export`와 회귀 검증을 함께 수행한다.
- 비핵심 대화 블록에는 기존 빈 `speaker_id`가 남아 있다. 이번 작업은 Wave 11 핵심 21개 화자 바인딩만 닫았으며, 전체 TTS 38줄 계약은 T-083/T-086에서 별도로 검증한다.
