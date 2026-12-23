# P1 기준 자산 격차 감사 · P2~P4 이미지 생성 큐

생성 근거: `private/content/data/chapters/ch01~ch20.json`(art_key 실사용),
`packages/app-runtime/src/assets/runtimeArtOverrides.json`(런타임 바인딩),
`public/generated/images`(실제 파일), `private/prompts/antigravity/chapters`(프롬프트 팩).

---

## 0. 결론 요약

| 질문 | 답 |
|---|---|
| 설계문서가 P1 스토리라인 기준으로 최신화돼 있나 | **아니다.** 유일한 PRN은 2026-04-02 기준이고 실제 구조와 무관하다. |
| P1 이미지가 더 필요한가 | **일부 필요.** 다만 P1의 SVG 잔재 10건은 생성이 아니라 **재바인딩**이다. |
| P2~P4에 만들 게 있나 | **있다. 신규 생성 47장 + 재바인딩 30키 + PNG 최적화 61장.** 신규 47장 중 **44장이 P4**. |

---

## 1. 설계문서 현행화 상태 — 미달

| 문서 | 마지막 내용 변경 | 문서가 말하는 것 | 실제 | 판정 |
|---|---|---|---|---|
| `docs/project-prn/donggrolgamebook-rebuild-prn.md` | 2026-04-02 | Story 1/2 2편, `/story/:id`, `src/pages`, 상태=`supplies`+`noise`(0~9), BGM 1곡 | 4파트×5챕터=20챕터, `apps/part1~4` + `packages/app-runtime` 모노레포, 생존루프(day/timeBlock/injury/infection/deadline), BGM 24곡 계약, TTS 144라인 | **무효** |
| `AGENTS.md` | — | "구현 대상은 CH01~CH05" | CH01~CH20 존재 | **범위 낡음** |
| `docs/ops/PART1_DIRECTION.md` | 2026-08-08 | "Part 1의 코드·콘텐츠 작업은 끝났다" | 이후 커밋 5건(8/9~8/10)이 챕터 재작성·NPC 컷아웃·엔딩 재연결 수행 | **선언 무효** |
| `docs/ops/STORY_STRUCTURE_REVIEW.md` | — | P1 355 이벤트 / 473 선택지 | P1 **370 / 540** (P2 88, P3 88, P4 92는 그대로) | 수치 낡음, **진단은 유효**(격차가 오히려 벌어짐) |
| `docs/ops/PART1_4_MISSING_VISUAL_ASSET_QUEUE.md` | — | `no_missing_runtime_visuals`, `tasks: 0` | SVG 플레이스홀더 15건 + CH18~20 포스터/티저 전무 | **사실과 다름** |
| `docs/ops/APR031_P2_P4_POST_P1_DIRECTION.md` | — | P2~P4 "구현·생성·runtime mapping 금지" | — | **살아있는 게이트** — Codex 발주 전 해제 여부 결정 필요 |

현행 P1 스토리라인을 담은 단일 설계문서는 **없다**. 사실상의 명세가
`private/content/data/chapters/*.json` + `docs/ops/*` 300여 개 감사문서에 흩어져 있다.

---

## 2. 자산 해상도 감사 (콘텐츠가 실제로 요구하는 art_key 기준)

| 파트 | art_key | override 바인딩 | 파일탐색 해결 | 미해결 | **플레이스홀더 SVG로 해결** |
|---|---:|---:|---:|---:|---:|
| P1 | 75 | 74 | 1 | 0 | **23** (실파일 10개) |
| P2 | 58 | 51 | 7 | 0 | **3** |
| P3 | 80 | 58 | 19 | **3** | **3** |
| P4 | 93 | 78 | 14 | **1** | **25** (실파일 15개) |

override 소스 파일 자체의 디스크 누락은 0건. 문제는 **품질 계층**이다.

| 파트 | 바인딩 확장자 | 고유 소스 | 평균 용량 |
|---|---|---:|---:|
| P1 | webp 35 / **jpg 13** / svg 10 / png 1 | 59 | 133 KB |
| P2 | png 22 | 22 | **2,293 KB** |
| P3 | png 19 | 19 | **2,356 KB** |
| P4 | png 20 / **svg 15** | 34 | 1,366 KB |

- 실사(photoreal) `.jpg` 계층 13장은 **전부 P1 전용**이다. P2~P4에는 이 계층이 없다.
- P2/P3의 PNG는 장당 2.3 MB — 모바일/Toss 기준 최적화 대상.

---

## 3. P1 기준선 정의 (CH01이 도달한 최고 수준)

챕터 1개당:

| 계층 | 키 패턴 | CH01 | CH02~05 |
|---|---|---:|---:|
| 포스터(브리핑+결과 카드) | `poster_chXX_<slug>.webp` | 1 | 각 1 |
| 티저 배경 3종 | `teaser_chXX_{entry,pressure,preclimax}.webp` | 3 | 각 3 |
| 챕터 배경 2종 | `bg_chXX_<slug>_{primary,secondary}` | 2 | 각 2 |
| NPC 초상 | `portrait_npc_<name>_chXX_{anchor,support}.webp` | 2(+허브 2) | 각 2 |
| 위협/보스 | `threat_<boss>.webp` | 1 | 각 1 |
| **실사 장면 스틸** | `p1_chXX_<scene>.jpg` | **4** | CH02 1 · CH03 1 · CH04 1 · CH05 2 |
| **실사 보스/위협** | `boss_p1_chXX_*.jpg` / `threat_p1_chXX_*.png` | **2** | **0** |
| 생존 실패 화면(공용) | `p1_survival_failure_{human,infected}.jpg` | 2(전역) | — |

즉 **P1 안에서도 CH01만 완성 기준이고 CH02~CH05는 실사 계층이 얇다.**

---

## 4. 생성 큐 — Codex 발주 대상

### 4-A. 신규 생성 필요 (총 47장)

| # | 파트 | 챕터 | 산출물 | 수량 | 프롬프트 소스 |
|---|---|---|---|---:|---|
| A1 | P2 | CH06 | 보스 위협 이미지 (`ch06_boss`) — P2에서 유일하게 없음 | 1 | `CH06_southern_gate_collapse/threat/threat_signature.md` |
| A2 | P3 | CH11 | 보스 위협 이미지 (`ch11_boss`) — P3에서 유일하게 없음 | 1 | `CH11_thousand_lane_relay/threat/threat_signature.md` |
| A3 | P3 | CH12 | `portrait_kim_ara` CH12 카메오 초상 | 1 | `CH12_bias_station/portrait/` 신규 |
| A4 | P4 | CH16 | 챕터 아트 6종 (entry / route / queue / broadcast / boss / result) — 현재 전부 v2 SVG | 6 | `CH16_fracture_harbor/*` |
| A5 | P4 | CH18 | 보스 `threat_salt_ration_wretch` (SVG만 존재) | 1 | `CH18_salt_station_judgement/threat/` |
| A6 | P4 | CH19 | 보스 `threat_outer_wave_lord` (SVG만 존재) | 1 | `CH19_east_sea_outpost/threat/` |
| A7 | P4 | CH20 | 회상 3종 `ch20_recall_p{1,2,3}` | 3 | 신규 (P1/P2/P3 키비주얼 회상) |
| A8 | P4 | CH20 | 루트 3종 `ch20_route_{order,witness,solidarity}` | 3 | `CH20_dokdo_gate_core/*` |
| A9 | P4 | CH20 | 결과 카드 3종 `ch20_result_{order,witness,solidarity}` | 3 | `CH20_dokdo_gate_core/*` |
| A10 | P4 | CH18~20 | 포스터 `poster_ch{18,19,20}_*` — CH01~17만 존재 | 3 | 각 `poster/poster_keyart.md` |
| A11 | P4 | CH18~20 | 티저 3종×3챕터 `teaser_ch{18,19,20}_{entry,pressure,preclimax}` — CH01~17만 존재 | 9 | 각 `teaser/teaser_frame_0{1,2,3}.md` |
| A12 | P4 | CH18~20 | NPC 초상: CH18 support, CH19 anchor+support, CH20 anchor+support (CH19·CH20은 챕터 전용 초상 0장) | 5 | 각 `portrait/*.md` |
| A13 | P4 | 엔딩 | 엔딩 스틸 5 + 썸네일 5 (`ending_p4_*`, `ending_thumb_p4_*`) — 전부 SVG | 10 | `APR031_P2_P4_POST_P1_DIRECTION.md` 엔딩 순서 고정 |

**파트별 합계 — P2 1장 · P3 2장 · P4 44장 · 총 47장.**

> A13 엔딩 10장은 `PART4_CH20_FINALE_ASSETS.md`의 엔딩 ID·순서를 반드시 보존해야 한다.

### 4-B. 생성 불필요 — 재바인딩만 (art_key 30개 / SVG 실파일 10개 + 별칭 4건)

`.webp`/`.png` 실파일이 이미 있는데 override가 `.svg`를 가리키는 경우. **코드 수정, 이미지 발주 아님.**

| 파트 | 챕터 | 현재 SVG 바인딩 | 대체할 실파일 |
|---|---|---|---|
| P1 | CH01 | `bg_ch01_yeouido_ash_primary.svg` → `bg_broadcast_corridor,bg_sorting_hall` | 동명 `.webp` |
| P1 | CH01 | `bg_ch01_yeouido_ash_secondary.svg` → `bg_service_stair,bg_emergency_stairs,map_p1_ch01` | 동명 `.webp` |
| P1 | CH02 | `bg_ch02_flooded_market_{primary,secondary}.svg` (4키) | 동명 `.webp` |
| P1 | CH03 | `bg_ch03_jamsil_vertical_{primary,secondary}.svg` (5키) | 동명 `.webp` |
| P1 | CH04 | `bg_ch04_munjeong_logistics_{primary,secondary}.svg` (5키) | 동명 `.webp` |
| P1 | CH05 | `bg_ch05_pangyo_server_{primary,secondary}.svg` (4키) | 동명 `.webp` |
| P2 | CH06 | `ch06_entry`, `ch06_route` → SVG 파일탐색 | `p2_wave12_ch06_gate_approach_bg_v01.png` |
| P3 | CH11 | `ch11_entry`, `ch11_route` → SVG 파일탐색 | `p3_wave12_ch11_relay_approach_v01.png` |
| P3 | CH12·CH15 | `portrait_nam_suryeon` 미해결 | `portrait_npc_nam_suryeon_ch12_anchor.webp` / `_ch15_support.webp` |
| P4 | CH18 | `portrait_yoon_haein` 미해결 | `portrait_npc_yoon_haein_ch18_anchor.webp` |

### 4-C. 최적화 (생성 아님)

- P2 PNG 22장 · P3 PNG 19장 · P4 PNG 20장 → **평균 2.3 MB**. webp 변환 + 반응형 파생
  (`-480w/-768w/-1280w`, `boss_p1_ch01_*` 방식) 필요. 현재 반응형 파생이 있는 자산은 P1 1건뿐.
- `p4_wave11_cha_munsik_portrait_canary_v01.png`이 CH19·CH20 두 챕터에 재사용 중이고 파일명이
  `canary`(테스트 자산)다. 정식 초상으로 교체 권장.

### 4-D. 전 파트 공통 미해결

- **아이템 아이콘 0 / 128.** 런타임에 `/generated/icons/items/<key>.<ext>` 해석 경로가
  (`manifest.ts:16,117`) 있으나 디렉터리는 `.gitkeep`뿐이고, `inventory.items.json` 128개 아이템 중
  `icon`/`art_key` 필드를 가진 항목은 0개다. 아이콘 계층 전체가 미착수.
- **챕터 맵 전용 아트 0 / 20.** `map_p1_ch01`~`map_p4_ch20`이 전부 배경 secondary에 별칭 연결돼 있다.
  전용 맵 아트를 만들 것인지 별칭을 유지할 것인지 결정 필요.

---

## 5. 프롬프트 팩 상태

`private/prompts/antigravity/chapters/` — 20챕터 **전부** 존재. 챕터당 10파일 기준 스키마
(bg_primary, bg_secondary, portrait_anchor, portrait_support, poster_keyart,
teaser_frame_01~03, threat_signature, chapter_manifest.json). CH01만 13파일(허브 초상 2 + 위협 1 추가).

**주의:** CH07~CH19에 슬러그가 다른 중복 디렉터리 12개가 있다
(예: `CH16_fracture_harbor` vs `CH16_fractured_dune_loss`). 발주 전 정본을 확정해야 한다.
런타임이 참조하는 쪽은 `runtime-asset-manifest.json`의 `prompt_hint` 경로다.

---

## 6. 발주 전 선행 결정

1. `APR031_P2_P4_POST_P1_DIRECTION.md`의 P2~P4 생성 금지 게이트를 해제할지.
2. 실사 `.jpg` 장면 계층을 P2~P4에도 적용할지 (적용 시 챕터 JSON에 신규 art_key 추가 필요 —
   이미지 생성만으로는 화면에 뜨지 않는다).
3. 프롬프트 팩 중복 슬러그 12건의 정본 확정.
4. 아이템 아이콘 128종 착수 여부.
