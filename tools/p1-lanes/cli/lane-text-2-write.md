# 레인 지시: 문장 레인 2단계 — 위험 문구 73개 쓰기 (읽기 전용: 문구 데이터 파일과 보고서만 만든다)

먼저 `G:\Donggri_DevDrive\repos\DonggrolGameBook\tools\p1-lanes\cli\P1_LANE_WORKER_BRIEF.md` 를 끝까지 읽고 규칙을 따른다(계정 이름은 그 문서에 lhb0212 라고 적혀 있지만 이번 실행은 wlflaqk12 이고 규칙은 같다). **이번 레인은 어떤 추적 파일도 고치지 않는다**(`apps/`·`packages/`·`scripts/`·`docs/`·`private/`·`public/` 읽기만). 장 JSON 에 문구를 넣는 일은 앱 세션이 이 레인의 결과로 한다. 만들 수 있는 것은 `F:/temp/text-lane/` 아래 파일과 증거 폴더 `G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/2026-10-28/lane-text-2/` 의 보고서뿐이다. **브라우저·DEV 서버는 띄우지 않는다**(앱 세션이 같은 시간에 DEV 서버로 화면을 고친다). 작업 폴더 `G:\Donggri_DevDrive\repos\DonggrolGameBook`, 최신 커밋 `289a360`(r171). 시작 전에 다른 작업자가 이 저장소를 쓰고 있지 않은지 확인한다(`Get-CimInstance Win32_Process`, 명령줄에 `DonggrolGameBook` 이 든 node·python·claude, 자기 자신 제외).

## 배경과 사용자 결정 (2026-10-28, 모두 확정)
독립 재채점 r167 에서 행 24·26·29 가 70점으로 남았다(`evidence/.../2026-09-16/gamer-review-r16/GAMER_SCORECARD_100.r167-absolute-20261028.md`, 기준표 `evidence/.../2026-10-21/P1_ROW_95_CRITERIA.md` 행 24·26·29). 직전 레인(1단계)이 선택지 333개를 엔진 규칙으로 분류했고 결과가 `F:/temp/text-lane/target_choices.json`(키 `summary`·`targets`(92)·`filled_abc`(37)), 규칙 코드가 `F:/temp/text-lane/classify.mjs`, 보고서가 `evidence/.../2026-10-28/lane-text-1/TEXT_LANE_SAMPLES.md` 에 있다. 먼저 이 보고서를 끝까지 읽는다. 사용자가 확정한 것:
1. **문체는 혼합.** A(되돌릴 수 없는 선택)는 `닫히는 것 · <무엇이 닫히는지>`, B(실패할 수 있는 선택)는 `실패하면 · <잃는 것>`, C(큰 대가)는 기준표에 없는 머리말 없이 짧은 평서 구절(예: 「철판 굉음이 다음 교전에 남는다」).
2. **범위는 73개.** `targets` 92개에서 (a) 대표 분류 A 인데 `reasons.A` 가 `set_route` 규칙뿐인 것, (b) 대표 분류 C 인데 `reasons.C` 가 소음(값 3)뿐인 것을 뺀다. 개수가 정확히 73이 아니면 그 숫자와 이유를 보고서에 적고 계속한다(막힌 게 아니다). 빠진 항목은 `dropped` 목록으로 남긴다.
3. 데이터가 사실이어야 한다. 글은 **확인된 사실만** 쓴다. 대사·내레이션 본문(`scene_blocks`)과 `preview`·`label`·`cost_label`·`gain_label` 은 읽기만 하고 바꾸지 않는다. 쓰는 것은 `risk_label` 한 필드뿐이다.

## 할 일
1. **대상 73개를 확정**한다(`F:/temp/text-lane/classify.mjs` 를 읽고 필요하면 `F:/temp/text-lane/target73.mjs` 로 재현 가능하게 걸러낸다). 장별·분류별 개수표를 보고서에 넣는다.
2. **선택지마다 근거를 읽고 문구를 쓴다.** 근거는 장 JSON(`private/content/data/chapters/ch0N.json` 의 해당 `choice_id`: `effects`·`quest_receipts`·`conditions`·`next_event_id`·전투 이벤트의 `defeat_effects`)과 엔진 코드(`apps/part1/src/engine/eventRunner.ts`·`encounterResolver.ts`·`utils/questReceipt.ts`)에서 확인한다. `target_choices.json` 의 `reasons`·`effects`·`closes_names` 를 출발점으로 쓰되 믿지 말고 한 번 더 읽는다.
   - **A**: `닫히는 것 · X`. X 는 이 선택으로 실제로 닫히는 의뢰·길·거래·관계의 이름이다(의뢰는 `quest_tracks` 의 제목, 길은 다음에 갈 수 있던 곳). 닫히는 근거가 의뢰 거절(`declined`)이나 문이 잠기는 효과로 코드에서 확인될 때만 쓴다. 확인이 안 되면 그 선택지는 `unsure` 목록에 넣고 문구를 쓰지 않는다.
   - **B**: `실패하면 · X`. X 는 지면 실제로 일어나는 일(`defeat_effects`, 전투 패배 처리, 이벤트가 끝나는지, 쉬고 다시 싸우는지)을 구체적인 사물·행동으로 쓴다. 숫자는 쓰지 않는다.
   - **C**: 머리말 없이 한 구절. 무엇이 어디에 남는지(예: 소음이 다음 교전의 성공을 깎는다는 것은 `encounterResolver.ts` 에서 확인된 사실)를 쓴다. 카드의 다른 칩(`cost_label`, 시간·소음 숫자)이 이미 말한 숫자를 되풀이하지 않는다.
3. **형식 제약**(카드의 「위험·주의」 칩에 들어간다. 375px 에서 칩 본문 14자 이하면 2줄, 8자 이하면 1줄이다).
   - 머리말·가운뎃점·공백을 모두 센 **전체 길이 18자 이하**를 목표로 한다. 넘으면 줄일 수 있는 만큼 줄이고, 그래도 넘는 것은 `chars` 와 함께 `over_limit` 로 표시한다.
   - **숫자(0-9)를 새로 쓰지 않는다**(행 24: 카드 기본 노출 숫자 토큰 4개 이하).
   - 한 이벤트 안의 선택지끼리 문구가 같으면 안 된다. 같은 장면의 `cost_label`·`gain_label` 과 같은 말도 안 된다.
   - 한국어 조사·문장부호는 `scripts/lint-part1-korean.mjs`(191행 근처 `risk_label` 검사)와 `scripts/` 의 `risk_label` 을 다루는 검사들(grep)을 읽고 거기에 걸리지 않게 쓴다. 고치지 말고 읽은 규칙대로 쓰는 것만 한다. 새 문구를 그 검사 규칙의 사본으로 직접 돌려 보고(임시 스크립트, `F:/temp/text-lane/`) 결과를 보고서에 적는다.
   - **AI 티 나는 문장 금지**: 대구·경구·여운 마무리·「~하게 된다」식 예고·감정 형용사. 구체적인 사물·행동으로(`C:\Users\wlflq\.claude\projects\G--Donggri-DevDrive-repos-DonggrolGameBook\memory\no-ai-sounding-sentences.md` 를 읽는다). 기존 97개 문구(`filled`)의 결(짧은 명사구·평서)을 참고하되 그대로 베끼지 않는다.
4. **스스로 점검**: 73개 전부에 대해 (a) 사실 근거 한 줄(어떤 효과·코드가 근거인지) (b) 글자 수 (c) 숫자 없음 (d) 같은 이벤트 안 중복 없음 (e) 검사 규칙 통과 여부를 표로 적는다. 의심스러운 것은 문구를 쓰지 말고 `unsure` 에 넣는다 — 틀린 경고를 카드에 쓰는 것이 문구가 비는 것보다 나쁘다.
5. (시간이 남으면, 낮은 우선순위) `target_choices.json` 의 `filled_abc`(이미 문구가 있는 A·B·C 37개)가 사실과 맞는지 같은 방법으로 확인해 틀린 것·애매한 것만 표로 적는다. 고치지는 않는다.

## 산출물
- `F:/temp/text-lane/new_risk_labels.json`: UTF-8, LF, 들여쓰기 2칸. `{ "generated_for": "r171 289a360", "count": 73, "items": [ { "choice_id", "chapter", "event_id", "kind": "A|B|C", "new_risk_label", "chars", "basis" } ], "dropped": [ { "choice_id", "reason" } ], "unsure": [ { "choice_id", "reason" } ], "over_limit": [ ... ] }`. `items` 는 장·이벤트·선택지 순.
- 보고서 `evidence/.../2026-10-28/lane-text-2/TEXT_LANE_WRITE.md`: ① 개수표(92 → 73, 뺀 항목과 사유) ② **73개 전체 표**(장, choice_id, 선택지 label, 분류, 새 문구, 글자 수, 근거) ③ 점검표(위 4번) ④ unsure·over_limit 목록과 이유 ⑤ (있으면) 기존 37개의 틀린 것 ⑥ 앞으로 앱 세션이 JSON 에 넣을 때 주의할 점.
- 최종 메시지(한국어, 300단어 이내): 개수(쓴 것·unsure·over_limit), 분류별 대표 문구 각 4개(A 4·B 4·C 4), 가장 어려웠던 것, 보고서와 JSON 경로.

## 하지 않는 것
추적 파일 수정, `private/` 장 JSON 수정, 커밋·푸시·삭제, 브라우저·DEV 서버 실행, 확인하지 않은 사실을 문구에 쓰는 것, 선택지 `label`·`preview` 변경 제안을 파일에 쓰는 것(보고서 ⑥에 적는 것은 괜찮다).

## 멈춤 조건
산출물을 만들었을 때, 같은 이유로 막혀 두 번 실패했을 때, 한도에 닿았을 때(어디까지 했는지 적고 그때까지의 JSON 을 저장한다).
