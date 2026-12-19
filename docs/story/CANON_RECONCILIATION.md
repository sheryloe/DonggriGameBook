# V001 Canon Registry35 Reconciliation

**상태:** `terminal-verified`  
**작업:** `WI-112`  
**승인:** `APR-STORYLINE-INTEGRITY-V001-REGISTRY35-003`  
**입력 registry SHA-256:** `9C02C584B21AFC93AB1C8DA4997237D46073875D98078AC0F5DAEFF5BC617460`

## 목적과 권위

`data_scope=★검증대상` 37행 중 이미 `superseded-by-v1.0`인 2행을 보존하고,
`conflict-review 31 + pending-reconcile 4 = open 35`를 행별로 대조·보정한다.

- 7대 V1 정본과 live data가 우선한다.
- 보정된 legacy/source 문서는 `v1.0-reconciled-source`로 닫는다.
- 이 상태는 `v1.0-canon` 승격이나 구현 권위 부여가 아니다.
- 충돌 문구를 실제로 제거했거나 독립 대조가 끝난 행만 종결한다.
- 게임 데이터·앱·자산 생성·TTS/BGM·Git·배포·삭제는 이 작업에서 변경하지 않는다.

## 진행 상황

| 묶음 | 전체 | 종결 | 상태 |
|---|---:|---:|---|
| README 독립 검토 | 1 | 1 | `v1.0-reconciled-source` 종결 |
| 비챕터 실제 충돌 | 10 | 10 | 독립 검토 PASS |
| 챕터 청사진 | 20 | 20 | CH01~10·CH11~20 독립 검토 PASS |
| pending-reconcile 독립 검증 | 4 | 4 | 독립 검토 PASS |
| **합계** | **35** | **35** | **100.0%** |

## 행별 대장

`preflight`는 현재 파일을 정본과 대조한 결과다. `terminal`은 실제 보정·독립 검토·registry
bytes/SHA 갱신까지 통과한 뒤에만 `v1.0-reconciled-source`로 바꾼다.

| # | doc_id | path | baseline | preflight | source of truth | terminal |
|---:|---|---|---|---|---|---|
| 1 | 캐릭터-001 | `private/story/world/common-npc-reappearance-matrix.md` | conflict-review | 백도형 P2 본인 재등장 충돌 | V1_CHARACTER_BIBLE §6 | v1.0-reconciled-source · 260828 |
| 2 | 아이템-001 | `private/story/world/design/items-defense-recovery-50.md` | conflict-review | 50종 현행화·crafting 미구현 구분 필요 | V1_QUEST_ITEM_BIBLE §2·§6·§8 | v1.0-reconciled-source · 260828 |
| 3 | 자산계약-001 | `private/story/world/design/prompt-link-contract.md` | pending-reconcile | 소비자 의미 전수 검증 필요 | chapters.index + boss-intro generator/consumer | v1.0-reconciled-source · 260828 |
| 4 | 퀘스트-001 | `private/story/world/design/sidequest-expansion-p1-p4.md` | conflict-review | 71개 계획과 40/40 정본 충돌 | V1_QUEST_ITEM_BIBLE §1·§4 + V1_CANON_MASTER §10 | v1.0-reconciled-source · 260828 |
| 5 | 세계관-003 | `private/story/world/design/story-pipeline-master.md` | pending-reconcile | 20개 binding·data 전수 검증 필요 | V1_STORYLINE 두 문서 + ch01~20 | v1.0-reconciled-source · 260828 |
| 6 | 감염체-001 | `private/story/world/infected-lineage-matrix.md` | conflict-review | CH04 누락·CH12 구명칭 | V1_WORLD_BIBLE §7 + V1_CANON_MASTER §5-3 | v1.0-reconciled-source · 260828 |
| 7 | 자산계약-002 | `private/story/world/presentation/KEYART_SELECTION.md` | pending-reconcile | 미래 target 9개 계약 의미 검증 필요 | KEYART_SELECTION + filesystem + consumer | v1.0-reconciled-source · 260828 |
| 8 | 세계관-011 | `private/story/world/story-bible/CHAPTER_IMPLEMENTATION_CONTRACT.md` | conflict-review | 현행 schema·capacity_slot 계약 충돌 | V1_CANON_MASTER §10 + WI-91 | v1.0-reconciled-source · 260828 |
| 9 | 캐릭터-002 | `private/story/world/story-bible/CHARACTER_NETWORK_01_20.md` | conflict-review | 안보경·류세온 최종 상태 충돌 | V1_CHARACTER_BIBLE §6 | v1.0-reconciled-source · 260828 |
| 10 | 파트바이블-001 | `private/story/world/story-bible/PART_BIBLE_P1.md` | conflict-review | 낙원회 조직 존속 충돌 | V1_WORLD_BIBLE §6 | v1.0-reconciled-source · 260828 |
| 11 | 파트바이블-002 | `private/story/world/story-bible/PART_BIBLE_P2.md` | conflict-review | 백도형 P2 본인 축 충돌 | V1_CHARACTER_BIBLE §6 | v1.0-reconciled-source · 260828 |
| 12 | 파트바이블-003 | `private/story/world/story-bible/PART_BIBLE_P3.md` | conflict-review | 안보경 CH15·류세온 P4 충돌 | V1_CHARACTER_BIBLE §6 + V1_STORYLINE_CH11_CH20 | v1.0-reconciled-source · 260828 |
| 13 | 파트바이블-004 | `private/story/world/story-bible/PART_BIBLE_P4.md` | pending-reconcile | Gen B·5엔딩·7대 정본 관계 전수 검증 필요 | V1_CANON_MASTER §1·§8 | v1.0-reconciled-source · 260828 |
| 14 | 자산계약-004 | `private/story/world/story-bible/PROMPT_PACK_IMAGE_VIDEO.md` | conflict-review | 순수 초록·구보스명·결합 규약 충돌 | V1_CANON_MASTER §9·§10 + V1_WORLD_BIBLE §7-4 | v1.0-reconciled-source · 260828 |
| 15 | 세계관-013 | `private/story/world/story-bible/README.md` | conflict-review | 현행 권위/legacy 분리·non-binding status 독립 검토 PASS | V1_CANON_MASTER + CANON_VERSION_REGISTRY | v1.0-reconciled-source · 260828 |
| 16 | 챕터-001 | `private/story/world/story-bible/chapters/CHAPTER_BLUEPRINT_CH01.md` | conflict-review | 사이드퀘스트 payoff 충돌 | V1_QUEST_ITEM_BIBLE §4-1 + ch01 | v1.0-reconciled-source · 260828 |
| 17 | 챕터-002 | `private/story/world/story-bible/chapters/CHAPTER_BLUEPRINT_CH02.md` | conflict-review | 백도형·낙원회·보스명 충돌 | V1 정본 | v1.0-reconciled-source · 260828 |
| 18 | 챕터-003 | `private/story/world/story-bible/chapters/CHAPTER_BLUEPRINT_CH03.md` | conflict-review | 보스명 충돌 | V1_WORLD_BIBLE §7-4 | v1.0-reconciled-source · 260828 |
| 19 | 챕터-004 | `private/story/world/story-bible/chapters/CHAPTER_BLUEPRINT_CH04.md` | conflict-review | 낙원회·보스명 충돌 | V1_WORLD_BIBLE §6·§7-4 | v1.0-reconciled-source · 260828 |
| 20 | 챕터-005 | `private/story/world/story-bible/chapters/CHAPTER_BLUEPRINT_CH05.md` | conflict-review | 차문식 조기 공개·보스명 충돌 | V1 정본 | v1.0-reconciled-source · 260828 |
| 21 | 챕터-006 | `private/story/world/story-bible/chapters/CHAPTER_BLUEPRINT_CH06.md` | conflict-review | NPC 오기·보스명 충돌 | V1 정본 | v1.0-reconciled-source · 260828 |
| 22 | 챕터-007 | `private/story/world/story-bible/chapters/CHAPTER_BLUEPRINT_CH07.md` | conflict-review | 백도형 잔당·보스명 충돌 | V1_WORLD_BIBLE §6·§7-4 | v1.0-reconciled-source · 260828 |
| 23 | 챕터-008 | `private/story/world/story-bible/chapters/CHAPTER_BLUEPRINT_CH08.md` | conflict-review | 제목·무대·차문식·보스명 충돌 | V1 정본 | v1.0-reconciled-source · 260828 |
| 24 | 챕터-009 | `private/story/world/story-bible/chapters/CHAPTER_BLUEPRINT_CH09.md` | conflict-review | 보스명 충돌 | V1_WORLD_BIBLE §7-4 | v1.0-reconciled-source · 260828 |
| 25 | 챕터-010 | `private/story/world/story-bible/chapters/CHAPTER_BLUEPRINT_CH10.md` | conflict-review | 백도형·capacity_slot·보스명 충돌 | V1 정본 | v1.0-reconciled-source · 260828 |
| 26 | 챕터-011 | `private/story/world/story-bible/chapters/CHAPTER_BLUEPRINT_CH11.md` | conflict-review | 제목·무대·류세온·백도형 증언·보스명 충돌 | V1 정본 | v1.0-reconciled-source · 260828 |
| 27 | 챕터-012 | `private/story/world/story-bible/chapters/CHAPTER_BLUEPRINT_CH12.md` | conflict-review | 제목·무대·차문식·보스명 충돌 | V1 정본 | v1.0-reconciled-source · 260828 |
| 28 | 챕터-013 | `private/story/world/story-bible/chapters/CHAPTER_BLUEPRINT_CH13.md` | conflict-review | 제목·류세온·보스명 충돌 | V1 정본 | v1.0-reconciled-source · 260828 |
| 29 | 챕터-014 | `private/story/world/story-bible/chapters/CHAPTER_BLUEPRINT_CH14.md` | conflict-review | no-fight 합치·보스명 잔여 | V1 정본 | v1.0-reconciled-source · 260828 |
| 30 | 챕터-015 | `private/story/world/story-bible/chapters/CHAPTER_BLUEPRINT_CH15.md` | conflict-review | 제목·무대·안보경·차문식·보스명 충돌 | V1 정본 | v1.0-reconciled-source · 260828 |
| 31 | 챕터-016 | `private/story/world/story-bible/chapters/CHAPTER_BLUEPRINT_CH16.md` | conflict-review | 제목·무대·보스명 충돌 | V1 정본 | v1.0-reconciled-source · 260828 |
| 32 | 챕터-017 | `private/story/world/story-bible/chapters/CHAPTER_BLUEPRINT_CH17.md` | conflict-review | 보스명 충돌 | V1_WORLD_BIBLE §7-4 | v1.0-reconciled-source · 260828 |
| 33 | 챕터-018 | `private/story/world/story-bible/chapters/CHAPTER_BLUEPRINT_CH18.md` | conflict-review | 류세온·강민재·보스명 충돌 | V1 정본 | v1.0-reconciled-source · 260828 |
| 34 | 챕터-019 | `private/story/world/story-bible/chapters/CHAPTER_BLUEPRINT_CH19.md` | conflict-review | 류세온·보스명 충돌 | V1 정본 | v1.0-reconciled-source · 260828 |
| 35 | 챕터-020 | `private/story/world/story-bible/chapters/CHAPTER_BLUEPRINT_CH20.md` | conflict-review | 3대5 엔딩·보스명 충돌 | V1 정본 | v1.0-reconciled-source · 260828 |

## 보존되는 비차단 2행

- `엔딩-001` — `superseded-by-v1.0`
- `세계관-007` — `superseded-by-v1.0`

두 역사 원본은 삭제하거나 현재 source로 재승격하지 않는다.

## 최종 게이트

- 행별 terminal `35/35`
- `data_scope=★검증대상` 분모 `37`
- `conflict-review 0`, `pending-reconcile 0`, 기존 superseded `2`
- registry schema/status/path/bytes/SHA/doc_id/stamp 문제 `0`
- WI-00 `Closed/PASS`, agreement `stale 0`
- terminal freeze: `HOLD · A9 · D-open3 · WI-113 Open`; `registry-open0`은 해소됨
- 최종 agreement: `2026-08-28T12:52:03.764Z` · SHA-256 `EF4268C35DA3CB76AB47C44F894932B3E281218ED481ADB34418FABD31094D74`
