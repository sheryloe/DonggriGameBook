# APR-031 P1 Voicebox Two-Line Canary

- state: **technical_pass_human_review_pending**
- technical pass: true
- generated: 2/2
- model: `Qwen/Qwen3-TTS-12Hz-0.6B-CustomVoice@8f9ebcf8826db6eeb9cdd4caa09d575a7f9ce4bd`
- dtype: `float32` (GTX 1660 Ti / Turing)
- human listening: false
- casting approval: false
- P1 14-line batch allowed: false

| Anchor | Chapter | Speaker | Preset | Seconds | SHA-256 |
|---|---|---|---|---:|---|
| tts_w11_001_yoon_haein_briefing | CH01 | 윤해인 | Sohee | 9.04 | aeae22fc64d2363abac76b5f322bbde4ab0eb9294c2f53c0da89e5f3c9157ba6 |
| tts_w11_006_han_somyeong_line_decision | CH04 | 한소명 | Eric | 9.44 | 3d71ffaeead35a310927d9c42b0b27e54df07b08eb423e31e17399cb2edbe697 |

기술 통과는 사람 청취나 캐스팅 승인이 아니다. 두 파일의 실제 전곡 청취·발음·역할 적합성 승인이 들어오기 전에는 P1 14문장 배치를 실행하지 않는다.
