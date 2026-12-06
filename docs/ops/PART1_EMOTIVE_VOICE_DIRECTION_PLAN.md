# P1 감정형 음성 연출 실행 계획

상태: `approved-for-local-foundation / audio-promotion-blocked`

## 1. 한 문장 방향

P1 음성은 370개 사건을 전부 읽는 내레이션이 아니라, **신호가 돌아오는 순간·사람의 관계가 바뀌는 순간·선택의 대가가 확정되는 순간**만 연기하는 희소한 드라마 레이어다.

좋은 TTS 엔진은 완성도를 보장하지 않는다. 후보 엔진이 무엇이든 아래 디렉션·정확 대본·청취 승인을 통과한 exact SHA-256 자산만 게임이 소비한다. Qwen3-TTS 0.6B CustomVoice는 공식 구현상 감정 `instruct`를 소비하지 않아 거부됐고, CosyVoice3 0.5B는 별도 설치 승인 전의 제안 상태다.

## 2. 현재 결함과 판정

| 우선순위 | 판정 | 현재 근거 | 조치 |
| --- | --- | --- | --- |
| P0 | 거절된 CH01 음성이 여전히 브리핑 진입 클릭에서 재생됨 | `BriefingScreen.tsx`의 `FIRST_SCREEN_CH01.mp3` 하드코딩 | 즉시 제거하고 승인 manifest 전까지 침묵 유지 |
| P1 | `RENEWED_PART1_VOICE_READY`를 켜면 모든 이벤트 경로를 추론 | `EventScreen.tsx` | exact allowlist manifest 조회로 교체 |
| P1 | 한 이벤트에서 첫 dialogue/system 블록 전체를 음성 대본으로 추출 | `narration.ts` | 음성 manifest의 `transcript`만 캡션 권위로 사용 |
| P1 | 기존 14개 앵커에 감정·행동·서브텍스트·호흡 계약이 없음 | `APR028_VOICEBOX_PRODUCTION_PLAN.json` | v2 디렉션 schema로 승격 |
| P1 | CH03 갈고리는 선택 소비자가 있으나 확인된 producer가 enemy registry drop뿐 | `ch03.json`, `enemy.registry.json`, 전투 보상 경로 | 고정 producer를 별도 콘텐츠 단계에서 추가 |
| P2 | 대부분 관계 수치가 P1 안에서 반응 대사로 회수되지 않음 | CH01~CH05 trust producer와 CH02 조건/결과 영수증 | 핵심 5개 관계 callback만 추가 검토 |
| P2 | 관찰 전 매 조우에서 관찰 2개가 고정 노출 | `encounterResolver.ts` | 챕터별 관찰 1개+가변 3개로 수정 검토 |
| 외부 | 감정 품질·모바일 ducking은 자동 검증 불가 | 사람 청취/실기기 미완료 | 별도 승인 게이트 유지 |

## 3. 최소 고효율 음성 세트

전체 목표는 12~16개다. 아래 1차 세트부터 승인하고, 실제 플레이에서 무음 구간이 문제일 때만 늘린다.

### 3.1 프롤로그·챕터 앵커

| 기능 | 이벤트/지점 | 화자 | 처리 |
| --- | --- | --- | --- |
| 첫 인간 음성 | 프롤로그 `call` 또는 첫 사용자 재생 클릭 | 윤해인 | 신규. `독도 관문 정상` 뒤 0.6초 침묵, 낮은 긴장 |
| CH01 계약 | `EV_CH01_BRIEFING` | 윤해인 | `tts_w11_001` 대본 검증 후 재연기 |
| CH02 진입 | `EV_CH02_ENTRY` | 정노아 | `tts_w11_002` 재연기 |
| CH03 진입 | `EV_CH03_ENTRY` | 류세온 또는 현장 교신 화자 확인 | `tts_w11_005` 화자 권위 재검증 후 재연기 |
| CH04 딜레마 | `EV_CH04_LINE_DECISION` | 한소명 | `tts_w11_006` 유지 후보 |
| CH05 진입 | `EV_CH05_ENTRY` | 김아라 | `tts_w11_007` 유지 후보 |

### 3.2 선택 압박·관계·악역·종결

| 기능 | 이벤트/지점 | 화자 | 처리 |
| --- | --- | --- | --- |
| CH01 첫 압박 | `EV_CH01_APPROACH` | 윤해인 | `tts_w11_025`; 001과 겹치면 drop |
| CH01 핵심 결정 | `EV_CH01_BOSS_BROADCAST` | 윤해인 | `tts_w11_026` 유지 후보 |
| CH01 하층 증언 | `EV_CH01_EXTRACTION_PREP` | 안보경 | NPC 대사와 3인칭 서술 분리, 대사만 생성 |
| 기록국 갈등 | 실제 오태식/한예지 callback 이벤트를 먼저 식별 | 오태식·한예지 | registry 문구를 임의 이벤트에 붙이지 않음 |
| 백도형 종결 | CH02의 실제 압수/위조망 종결 이벤트 | 백도형 | drop하지 않음. 공손한 절차어가 무너지는 순간을 짧게 연기 |
| CH04 결전 | `EV_CH04_BOSS_PICKER` | 한소명 | `tts_w11_029` 유지 후보 |
| CH05 접촉 | 실제 김아라 contact 이벤트 | 김아라 | `tts_w11_030` 유지 후보 |
| CH05 결전 | `EV_CH05_BOSS_LINES` | 김아라 | `tts_w11_031` 유지 후보, 030과 합치지 않음 |
| P1 엔딩 | 선택된 ending별 한 줄 또는 동일 화자의 조건부 callback | 관계/증거 결과에 따름 | 엔딩 권위와 함께 별도 승인 |

## 4. 감정 디렉션 계약

모든 생성 항목은 다음 필드를 가진다.

```json
{
  "voice_id": "p1.ch01.yoon_haein.briefing.v001",
  "event_id": "EV_CH01_BRIEFING",
  "speaker_id": "npc_yoon_haein",
  "function": "chapter_anchor",
  "transcript": "확정 대본",
  "source_text_sha256": "64 hex",
  "public_mask": "냉정한 교신 오퍼레이터",
  "private_subtext": "살아 있다는 사실에 안도했지만 오판의 책임을 숨긴다",
  "action_verb": "확인시키고 결정을 재촉한다",
  "emotion": "억눌린 안도와 경계",
  "intensity": 0.36,
  "pace_wpm": 245,
  "breath": "첫 문장 전 짧은 들숨, 문장 사이 숨을 과시하지 않음",
  "pauses_ms": [{ "after": "살아 있어.", "ms": 420 }],
  "pronunciation": [{ "token": "여의도", "spoken": "여의도" }],
  "forbidden_delivery": ["광고 내레이션", "뉴스 앵커", "울먹임", "영웅적 고조"],
  "scene_acoustics": "좁은 무전 대역, 효과는 후처리에서 적용하고 원본 생성에는 과장 금지",
  "engine_id": "selected-engine-after-capability-smoke-test",
  "engine_commit": "pinned by TTS SDD",
  "model_id": "selected-model-after-approval",
  "model_revision": "pinned by TTS SDD",
  "voice_identity": "licensed-or-owned-reference-contract",
  "reference_audio_sha256": null,
  "seed": 0,
  "candidate_sha256": null,
  "transcript_verified": false,
  "human_listening": "pending",
  "runtime_approved": false
}
```

`emotion`만 쓰지 않는다. `public_mask + private_subtext + action_verb`가 연기의 실제 원인이고, `intensity`는 감정의 크기만 제한한다.

### 4.1 캐릭터 프롬프트 핵심

- 윤해인: “30대 초반 여성 교신 오퍼레이터. 짧고 정확하게 상대의 행동을 재촉한다. 표면은 냉정하지만 단어 사이에 아주 짧은 안도가 샌다. 낮은 긴장, 얕은 들숨, 과장된 슬픔·광고·뉴스 앵커 톤 금지.”
- 정노아: “가벼운 농담을 방패로 쓰지만 가격과 위험은 정확하게 말한다. 문장 끝을 장난스럽게 올리지 말고, 계산이 끝난 마지막 단어만 또렷하게. 도덕 교사 톤 금지.”
- 안보경: “설비명, 위험, 결과 순서. 낮고 투박하며 감정보다 현장 책임이 먼저다. 분노를 소리로 키우지 말고 짧게 끊는다.”
- 류세온: “예의 바른 질서 관리자. 정원과 수용량을 설명하듯 일정한 속도. 악당 웃음·협박·냉혈 과장 금지. 자신이 합리적이라고 진심으로 믿는다.”
- 한소명: “오래 근무한 야간 감독. 앞 문장은 피곤한 업무 보고처럼, 마지막 문장만 속도를 늦춰 죄책감을 드러낸다. 분노 폭발 금지.”
- 김아라: “설계 오류를 인정하는 연구원. 가능한 것과 불가능한 것을 분리해 단정한다. 용서를 구하는 울먹임 없이, 사실을 끝까지 말하는 데 힘을 쓴다.”
- 백도형: “절차가 자신을 보호한다고 믿는 중개인. 공손한 존댓말과 수동태로 책임을 밀어낸다. 종결 순간에도 소리치는 악당이 아니라 문장 구조가 처음으로 흔들린다.”

## 5. 런타임 소비 계약

1. `voice_id -> exact runtime path/bytes/SHA-256/transcript` immutable manifest만 사용한다.
2. `eventId -> 추론 경로`는 금지한다. manifest에 없거나 `runtime_approved=false`면 정상적인 묵음이다.
3. CH01의 거절 음성 하드코딩은 제거한다.
4. 프롤로그 첫 음성은 자동 재생하지 않는다. 사용자가 `기록 재생`을 누른 뒤 `call` beat에서 시작하거나 별도의 명시적 재생 버튼으로 시작한다.
5. 자막 권위는 manifest의 exact transcript이며 화면의 동일 문장을 강조한다. 음성이 임의로 이벤트 전체를 읽지 않는다.
6. 화면 전환/skip/choice는 음성을 중단한다. 중단은 120~200ms fade-out을 사용하되 다음 선택을 막지 않는다.
7. 다시 듣기는 해당 승인 음성이 있는 화면에만 제공한다. 누락 음원은 버튼을 숨기고 오류 문구를 만들지 않는다.
8. 현재 BGM duck/lifecycle/한 번에 한 음성 계약은 재사용한다.
9. 디버그 증거에는 `voice_id`, expected/observed SHA, playback start/end/interrupted, caption match, lifecycle resume를 남긴다.

## 6. 단계별 실행

### 단계 A — 음원 없이 즉시 가능

1. empty-by-default 승인 voice manifest와 타입/검증기를 추가한다.
2. 브리핑의 거절 음성 하드코딩과 전 이벤트 경로 추론을 제거한다.
3. 승인 manifest에 없는 음성이 호출되지 않는 negative test를 추가한다.
4. `npm run qa:part1:content-guard`.
5. CH03 갈고리 producer와 관계 callback/관찰 반복을 읽기 감사하고 exact 수정 manifest를 만든다.

### 단계 B — 별도 TTS handoff 필요

1. 먼저 exact 엔진이 감정 지시를 실제 소비하는지 low/medium/high 동일 대사 smoke test로 입증한다. 지시를 무시하는 엔진은 후보 수와 무관하게 거부한다.
2. TTS 작업의 후보 파일, 프롬프트, seed, engine commit, model revision, reference provenance, transcript hash, ASR 결과를 수신한다.
3. 후보를 본 manifest의 `candidate` 상태로만 가져온다.
4. listening console은 low/medium/high를 같은 대사로 A/B/C 비교한다.
5. 어떤 후보도 runtime path에 복사하지 않는다.

### 단계 C — 사용자 청취 결정 필요

1. 자연스러움, 캐릭터 정체성, 장면 적합성, 감정 절제, 발음, 모바일 명료도를 각각 평가한다.
2. 한 항목이라도 critical이면 regenerate 또는 reject한다.
3. exact SHA 승인을 받은 항목만 `runtime_approved=true`인 별도 immutable manifest로 승격한다.
4. 승격 후 프롤로그/이벤트 실제 브라우저에서 caption·interrupt·ducking을 검증한다.

### 단계 D — 비-TTS 완성도

1. `itm_climbing_hook`의 고정 producer를 추가해 외벽 선택이 실제로 도달 가능하게 한다.
2. 윤해인·정노아·안보경/류세온·한소명·김아라 관계 수치가 P1에서 적어도 한 번 대사/선택/결과로 회수되는지 검증한다.
3. 관찰 전 고정 선택지를 2개에서 1개로 줄이고 챕터 문법에 맞는 관찰을 선택한다.
4. 각 단계 후 `qa:part1:content-guard`와 전용 negative test를 실행한다.

### 단계 E — 외부 유보

- 실제 360~430px 모바일 첫 3분
- 실제 모바일 audio unlock/lifecycle/ducking
- Cloudflare immutable upload/domain
- Toss 병렬 개발

## 7. 완료 기준

- 거절 음성 재생 0.
- 추론형 370개 음성 경로 0.
- 승인 전 candidate의 runtime 재생 0.
- 모든 승인 음성은 exact transcript/bytes/SHA/model revision/seed/prompt/청취 기록 보유.
- CH03 외벽 선택 도달 증거 보유.
- 핵심 NPC 관계 callback과 관찰 패턴 반복 감소가 자동·브라우저 증거로 확인됨.
- content guard, typecheck, production build 통과.
- 사람 청취와 모바일 실기기 전에는 공개 완료를 선언하지 않음.
