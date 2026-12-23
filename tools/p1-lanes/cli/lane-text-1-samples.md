# 레인 지시: 문장 레인 1단계 — 위험 문구 대상 목록과 샘플 10개 (읽기 전용, 파일 수정 없음)

먼저 `G:\Donggri_DevDrive\repos\DonggrolGameBook\tools\p1-lanes\cli\P1_LANE_WORKER_BRIEF.md` 를 끝까지 읽고 규칙을 따른다. **이번 레인은 어떤 추적 파일도 고치지 않는다**(`apps/`·`packages/`·`scripts/`·`docs/`·`private/`·`public/` 읽기만). 만들 수 있는 것은 `F:/temp/text-lane/` 아래 결과물과 증거 폴더 `G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/2026-10-28/lane-text-1/` 의 보고서뿐이다. 작업 폴더 `G:\Donggri_DevDrive\repos\DonggrolGameBook`, 최신 커밋 `289a360`(r171). 다른 작업자·서버가 이 저장소를 쓰고 있지 않은지 시작 전에 확인한다.

## 배경 (사용자 결정, 2026-10-28)
독립 재채점 r167(8,448점, `evidence/.../2026-09-16/gamer-review-r16/GAMER_SCORECARD_100.r167-absolute-20261028.md`)에서 행 24(숫자 과다)·26(결정의 무게)·29(실패 조건 사전 인지)가 70점으로 가장 크게 남았다. 기준표 `evidence/.../2026-10-21/P1_ROW_95_CRITERIA.md` 의 행 24·26·29 「95점이 되려면」을 먼저 읽는다. 사용자는 **「위험하거나 되돌릴 수 없는 선택지(대략 80~120개)에만」 선택지의 위험 문구를 쓰는 것**을 승인했다. 선택지 라벨·위험 문구는 음성이 없는 문장이라 쓸 수 있고, **대사·내레이션 본문(음성이 있는 문장)과 `scene_blocks` 는 절대 바꾸지 않는다.** 사용자는 문구를 쓰기 전에 **샘플 10개를 보고 문체를 고르기로** 했다. 이 레인이 그 샘플까지 만든다. 실제 JSON 수정은 사용자 승인 뒤 다음 레인에서 한다.

## 읽을 것
1. 메모리 색인 `C:\Users\wlflq\.claude\projects\G--Donggri-DevDrive-repos-DonggrolGameBook\memory\MEMORY.md` 에서 `no-ai-sounding-sentences.md`, `part1-content-text-lane.md`, `part1-unrendered-authored-fields.md`, `part1-count-pins-inventory.md`.
2. 장 데이터 `private/content/data/chapters/ch01.json`~`ch05.json` (이벤트의 `choices[]`: `choice_id`, `label`, `preview`, `effects`, `conditions`, `risk_label`, `cost_label`, `gain_label`, `condition_label`, `condition_hint`, `current_label`, `consequence_text`, `quest_receipts`, `resolution_mode`). 현재 선택지 643개 중 갈림길(한 이벤트에 선택지 2개 이상) 333개, 그중 `risk_label` 이 빈 것 236개, 이미 쓴 것 103개(예: 「편집실 구조 경로가 닫힌다」「소음 +4」「구조 신호 지연」).
3. 카드가 이 필드를 어떻게 그리는지: `apps/part1/src/screens/EventScreen.tsx` 의 `chipList`, `compactChoicePreview`, `previewLead`, 선택 카드 JSX(`choice-chip`·`choice-chip-risk`), `apps/part1/src/styles/event-polish.css`, `apps/part1/src/index.css` 의 `.choice-chip*`·`.novel-choice-card`. `risk_label` 이 카드의 어디에, 어떤 라벨(em)과 함께, 몇 글자까지 안전하게 보이는지 375px 기준으로 확인한다(DEV 서버 `npm run dev:part1`, `tools/p1-lanes/measure/probe_choice_chip.mjs` 사용 가능; 끝나면 서버를 끈다).
4. 엔진이 선택의 결과를 어떻게 계산하는지(`apps/part1/src/engine/eventRunner.ts`, `requirements.ts`, `questState`) — 「실패하면」과 「닫히는 것」이 사실이어야 하므로, 문구는 `effects`·`conditions`·퀘스트 상태 규칙에서 **확인된 사실**만 쓴다(추측 금지).

## 할 일
1. **분류 규칙을 만들고 대상 목록을 뽑는다.** 갈림길 333개를 아래에 비춰 분류한다. 규칙은 코드로 구현해 재현 가능하게 한다(`F:/temp/text-lane/classify.mjs`).
   - A. 되돌릴 수 없는 선택(그 선택 뒤 어떤 퀘스트·경로·거래·NPC 관계가 **다시 열리지 않거나 실패로 굳는 것**: `set_route` 잠금, 퀘스트를 실패·놓침으로 만드는 flag, 아이템 영구 소모, 신뢰 하락이 문턱을 넘는 것, 기한 의뢰를 포기하는 것 등 — 엔진 규칙으로 확인되는 것만).
   - B. 실패할 수 있는 선택(확률·`resolution_mode: bypass`·전투로 이어지는 것·판정이 있는 것).
   - C. 큰 대가(부상·감염·소음·오염이 큰 값, 물자 영구 소모).
   - D. 단순 이어가기(위 어디에도 안 드는 것) — 이번 대상에서 뺀다.
   각 분류의 개수, `risk_label` 이 이미 있는 것과 빈 것의 교차표, 그리고 **문구를 새로 쓸 대상 목록**(A·B·C 중 `risk_label` 이 비었거나 사실과 다른 것)을 `F:/temp/text-lane/target_choices.json`(choice_id, 장, 이벤트, 현재 label, 현재 risk_label, 분류, 근거 effects 요약)으로 만든다. 사용자가 승인한 범위는 대략 80~120개다. 대상이 이 범위를 많이 벗어나면(예: 200개) 규칙을 조이는 안과 그대로 가는 안을 숫자와 함께 적는다.
2. **샘플 10개.** 장·분류(A·B·C)가 고루 섞이게 10개를 골라 각각 현재 값과 **제안 문구 두 가지(문체 안 1·2)** 를 쓴다. 한 문구는 카드의 「위험」 칩에 들어가므로 짧아야 한다(UI 확인 결과를 근거로 글자 수 한도를 정한다). 문구에는 숫자 토큰을 새로 늘리지 않는다(행 24: 카드 기본 노출 숫자 토큰 4개 이하). 두 문체의 방향은 다음과 같다.
   - 안 1 「닫히는 것」형: 되돌릴 수 없는 선택(A)에 `닫히는 것 · <무엇이 닫히는지>`(예: 「닫히는 것 · 편집실 구조 경로」), 실패할 수 있는 선택(B)에 `실패하면 · <잃는 것>`(예: 「실패하면 · 소음이 오르고 길이 막힌다」). 기준표 문장(「닫히는 것」「실패하면」)을 그대로 쓴다.
   - 안 2 서술형: 같은 사실을 짧은 평서 구절로(예: 「편집실 구조 경로가 닫힌다」처럼 기존 103개와 같은 결). 기준표 문장은 쓰지 않는다.
   - 둘 다 구체적인 사물·행동으로 쓴다. 대구·경구·여운 마무리·「~하게 될 것이다」식 예고 금지(`no-ai-sounding-sentences.md`).
3. **카드에 어떻게 보일지** 안 1·안 2 각각을 DEV 서버에서 375×812 카드 한 장에 임시로 넣어 보고(저장 파일 수정 금지 — 브라우저 안에서 DOM 텍스트만 바꿔 캡처) 줄 수·카드 높이(기준 130px 이하)를 잰다. 스크린샷을 `F:/temp/text-lane/` 에 둔다.
4. **다음 레인에서 건드릴 고정 지점**을 목록으로 적는다(`part1-content-text-lane.md` 의 순서: 장 JSON → `private:export` → 런타임 closure·C12/C04·전투 보상 → 측정형 핀 재고정 → 의미 권위 재봉인). `risk_label` 변경이 어느 핀(outcome-presentation 투영, choice-resource, encounter-choice-copy, 의미 권위 등)에 걸리는지 읽기만으로 확인한다.

## 산출물
- `F:/temp/text-lane/target_choices.json`, `classify.mjs`, 캡처 이미지.
- 보고서 `evidence/.../2026-10-28/lane-text-1/TEXT_LANE_SAMPLES.md`: ① 분류 규칙과 개수표, ② 대상 목록 요약(장별 개수), ③ 카드 표시 확인 결과(칩 위치·글자 수 한도·높이), ④ **샘플 10개 표**(choice_id, label, 현재 risk_label, 근거 effects, 안 1, 안 2, 카드 줄 수), ⑤ 다음 레인의 고정 지점 목록과 예상 소요, ⑥ 모르는 것·사용자 결정이 필요한 것.
- 최종 메시지(한국어, 350단어 이내): 대상 개수, 샘플 10개(안 1·안 2 요약), 가장 큰 위험, 보고서 경로.

## 하지 않는 것
추적 파일 수정·커밋·푸시·삭제·production 배포. 장 JSON·`scene_blocks`·대사·내레이션 변경. 새 파일을 `apps/`·`packages/` 아래에 만드는 것. 확인하지 않은 사실을 문구에 쓰는 것.

## 멈춤 조건
보고서를 완성했을 때, 같은 이유로 측정이 두 번 실패했을 때, 한도에 닿았을 때(어디까지 했는지 적는다).
