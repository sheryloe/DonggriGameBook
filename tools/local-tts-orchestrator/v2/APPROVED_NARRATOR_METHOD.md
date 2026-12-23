# 사용자가 고른 내레이션 생성 방식 — 「② Qwen 통째 + 흐름 지시」

2026-10-02 비교 청취(`F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator/narrator-v1/NARRATOR_WHOLE_COMPARE.html`)에서 사용자가 고른 방식:

| 방식 | 사용자 판정 |
|---|---|
| ① 구절을 따로 만들어 이어 붙이기 | 어색함 — 쓰지 않는다 |
| **② Qwen VoiceDesign으로 문장 통째 + 문장 안 흐름을 지시문으로** | **「이게 괜찮네」 — 채택** |
| ③ CosyVoice3로 원본 목소리 복제 통째 | 채택 안 함 |

목소리는 **A · 40대 남성 기록관**.
원본 스크립트: `approved_method2_narrator_whole_qwen.py`(이 폴더, 당시 그대로). 그때 들은 결과물: `narrator-v1/whole/A_archivist_male.{brief,ambush,return}.qwen.take{1,2}.wav`.

---

## 1. 모델·호출 (그대로 쓴다)

```python
model = Qwen3TTSModel.from_pretrained(
    "E:/DonggriPlatform_Asset/models/tts/Qwen3-TTS-12Hz-1.7B-VoiceDesign/5ecdb67327fd37bb2e042aab12ff7391903235d3",
    device_map="cuda:0", dtype=torch.float16)

wavs, rate = model.generate_voice_design(
    text=<한국어 한 줄 전체>,
    instruct=f"{VOICE_A} {ARC}",          # 목소리 설계문 + 그 줄의 흐름 지시
    language="korean", do_sample=True, temperature=0.7, top_p=0.9)
audio = audio * (0.891 / max(abs(audio)))  # 피크 정규화만. 자르거나 이어 붙이지 않는다.
```
- 실행 파이썬: `F:/DonggriPlatform_Asset/tools/voice/Qwen3TTS06B/.venv/Scripts/python.exe`
- 시드: 당시 `97000 + take`(테이크 2개).
- **한 줄 = 한 번 생성.** 문장을 구절로 쪼개지 않는다.

## 2. 목소리 A 설계문 (VOICE_A, 그대로)

```
A Korean man in his early forties narrating a documentary about a ruined city. Low, dry, steady baritone with a slightly rough texture, close to the microphone. Calm and restrained, unhurried pacing with natural pauses, quietly grave. Never theatrical, never bright, never like an advertisement or a news anchor.
```
(원본: `narrator-v1/design/designs.json` → `designs.A_archivist_male`)

## 3. 흐름 지시(ARC) — 사용자가 듣고 고른 세 줄의 실제 지시문

| 장면 | 문장 | ARC (instruct 뒤에 붙인 문장) |
|---|---|---|
| 브리핑 도입 | 새벽 네 시, 꺼진 송신탑이 한 번 떨었고 편성실 스피커가 열여덟 초 동안 살아났다. | Read it as one continuous sentence with natural Korean phrasing. Start quiet and matter-of-fact on the time, let the voice drop slightly in wonder at the dead tower trembling, and end with restrained tension on the speaker coming alive. No exaggeration. |
| 매복 직전 | 물속에서 무언가 서류함을 밀어 종이가 한 장씩 떠오른다. 지금 정해야 한다. | Low and hushed for the first sentence as if not to be heard, then a short pause, and the last sentence firm and urgent but still quiet. |
| 귀환 | 살린 목소리는 가방 안에 있고, 놓친 이름은 아직 저 아래에 있다. | Tired and steady for the first half, then the second half heavier and quieter, holding back grief. Slow, natural pacing. |

(이 문장들은 비교용 예시다. 실제 대본은 그 뒤 낭독용으로 고쳐졌다 — 예: 「열여덟 초」→「18초」. 녹음은 반드시 현재 대본으로.)

## 4. ARC 쓰는 법 (이 세 예시에서 뽑은 규칙)

1. **문장 안에서 분위기가 어디서 어떻게 바뀌는지** 순서대로 쓴다: 시작(어떻게 시작) → 전환(어느 말에서 무엇으로) → 끝(어떻게 내려앉는지).
2. 바뀌는 지점을 **실제 내용 단어**로 짚는다(「on the time」, 「at the dead tower trembling」, 「the second half」).
3. 감정은 절제: `quiet`, `restrained`, `held back`, `still quiet`, `No exaggeration`.
4. 멈춤은 문장부호에서만: `a short pause` 정도.
5. 금지: 외치기·울먹임·웃음·사투리·효과음·과장, 아나운서·광고 톤.
6. 길이: 1~3문장(대략 15~40단어). 영어로.
7. 첫 줄 앞에 `Read it as one continuous sentence with natural Korean phrasing.`을 붙이면 끊김이 줄었다.

754줄 전체에 이 규칙으로 쓴 ARC는 `TTS_PROMPTS_P1_754.md`(표의 「프롬프트」 칸)와 `docs/ops/PART1_TTS_LINE_LOCK_V2.json`의 `direction`에 있다. 대량 생성 스크립트 `narration_whole_qwen.py`는 같은 방식에 `Read the whole line as one continuous, natural Korean utterance.`와 속도 문장(slow/brisk)을 덧붙인 것이다.

## 5. AGY 음성이 로봇처럼 나온 원인과 차이 (기록)

- 줄 대사를 **CosyVoice 짧은 중국어 어조 한 개**로만 지시하거나, 구절을 잘라 따로 만든 뒤 붙이면 억양이 끊기고 기계적으로 들린다.
- 참조 음성(ref_text) 전사와 함께 넣는 복제 방식은 앞부분 발음이 뭉개졌다(`part1-tts-engine-state` 기록).
- 채택된 방식은 **같은 VoiceDesign 모델 + 같은 목소리 설계문 + 줄마다 흐름을 영어로 서술 + 한 번에 통째 생성**이다. 이 네 가지를 바꾸지 않는다.
