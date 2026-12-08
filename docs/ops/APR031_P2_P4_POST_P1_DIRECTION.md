# APR-031 P2→P3→P4 Post-P1 Direction Freeze

- 상태: `direction_frozen_waiting_for_p1_seal_and_qa_bundle`
- 구현·생성·runtime mapping: **금지**
- 선행 조건: P1 completion seal `sealed/GO`와 해시가 결합된 비배포 Web QA 번들
- 구현 순서: `P2 → P3 → P4`
- 장곡 수: P2 7 + P3 5 + P4 12 = **24곡**
- 원본 24곡 계약 SHA-256: `22e430c416d2940ac548d29183b71364a4c234b62c121839ca484fe87c4d1efa`

## 챕터 배정

| 파트 | 챕터 | 곡 수 | 완성 방향 |
|---|---:|---:|---|
| P2 | CH06 | 1 | 억류 명령과 뜨거운 침묵 |
| P2 | CH07 | 2 | 추격 meter와 boss 판정의 두 국면 |
| P2 | CH08 | 1 | 장부 훼손·위조의 복구 불가 상태 |
| P2 | CH09 | 1 | 무성 구역, 밸브·기침·대사의 여백 |
| P2 | CH10 | 2 | broker/witness 중심의 선택 계보와 불완전한 후일담 |
| P3 | CH11~15 | 각 1 | 조사 → 편향 → 해동 시계 → 전력 희생 → 누적 결말 |
| P4 | CH16 | 1 | 승계와 후계자 책임 |
| P4 | CH17 | 2 | 수용량·명부 불일치와 폐쇄 압력 |
| P4 | CH18 | 2 | 자백·마이크 차단·군중 개입 |
| P4 | CH19 | 2 | 반론과 비가역 판결 잠금 |
| P4 | CH20 | 5 | 기존 ending ID와 순서를 보존한 독립 후일담 |

## P4 엔딩 고정 순서

1. `P4_END_ORDERED_SELECTION` → `bgm_p4_result_order`
2. `P4_END_GATE_BROKEN` → `bgm_p4_result_solidarity`
3. `P4_END_WITNESSED_REDESIGN` → `bgm_p4_result_witness`
4. `P4_END_ARCHIVE_OF_ABSENCE` → `bgm_p4_final_verdict`
5. `P4_END_LAST_RECEIVER` → `bgm_p4_route_witness`

결정·판결 직전 3~8초 전환음은 승인된 장곡에서만 파생한다. 파생 파일은 원본 asset ID와 master SHA, 편집 recipe, 파생 SHA를 함께 기록하며 24곡에 추가 집계하지 않는다. 핵심 선택·전투·컷신·음성·결말 중 Toss 광고 blackout은 모든 파트에서 유지한다.

이 문서는 방향만 동결한다. P2~P4 코드, 미디어 파일, runtime mapping, 사람 승인 상태는 변경하지 않았다.
