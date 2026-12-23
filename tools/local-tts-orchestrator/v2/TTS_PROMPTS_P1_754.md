# P1 TTS 프롬프트 전체 (754줄, 2026-10-05)

원본: `docs/ops/PART1_TTS_LINE_LOCK_V2.json` (현재 대본과 일치 검사 통과). 줄 하나 = 생성 한 번(통째). 구절을 잘라 붙이지 않는다.

## 공통

### 내레이션·시스템 — Qwen3-TTS 1.7B VoiceDesign (목소리 A)

```
model.generate_voice_design(text=<줄>, instruct=<아래 INSTRUCT>, language="korean", do_sample=True, temperature=0.7, top_p=0.9)
```

INSTRUCT = 목소리 A 설계문 + " Read the whole line as one continuous, natural Korean utterance. " + 줄별 지시 + 속도 문장

목소리 A 설계문 (모든 내레이션·시스템 줄 공통, 아래 표에서는 생략):

> A Korean man in his early forties narrating a documentary about a ruined city. Low, dry, steady baritone with a slightly rough texture, close to the microphone. Calm and restrained, unhurried pacing with natural pauses, quietly grave. Never theatrical, never bright, never like an advertisement or a news anchor.

속도 문장: slow = "Speak a little slower than normal." · brisk = "Speak a little faster than normal." · normal = 없음

### 대사 — CosyVoice3 instruct2 (인물 참조 목소리)

```
model.inference_instruct2(<줄>, "You are a helpful assistant. " + <어조 지시> + "<|endofprompt|>", <인물 참조 wav>, stream=False, speed=1.0, text_frontend=False)
```

어조 지시표 (CosyVoice는 짧은 중국어 지시만 받는다):

| 어조 | 지시 |
|---|---|
| calm | 请用冷静、低沉的语气说一句话。 |
| urgent | 请用急促、紧迫的语气说一句话。 |
| firm | 请用坚定、克制的语气说一句话。 |
| weary | 请用疲惫、压抑的语气说一句话。 |
| held_anger | 请用压抑着愤怒的语气说一句话。 |
| casual | 请用轻松、漫不经心的语气说一句话。 |
| threat | 请用低沉、带有威胁的语气慢慢地说一句话。 |
| hesitant | 请用犹豫、小心翼翼的语气说一句话。 |
| worried | 请用担忧、不安的语气说一句话。 |
| grave | 请用沉重、严肃的语气慢慢地说一句话。 |
| hushed | 请用压低声音、小声地说一句话。 |
| dry | 请用平淡、干巴巴的语气说一句话。 |
| bitter | 请用苦涩、带着讽刺的语气说一句话。 |
| tender | 请用温和、带着安慰的语气说一句话。 |
| tense | 请用紧张、屏住呼吸的语气说一句话。 |
| resolved | 请用下定决心的语气坚定地说一句话。 |
| cold_polite | 请用冷淡、有礼貌的语气说一句话。 |
| sorrow | 请用悲伤、克制的语气说一句话。 |
| command | 请用果断、命令的语气说一句话。 |
| wry | 请用带着冷笑、嘲讽的语气说一句话。 |
| pleading | 请用恳求的语气说一句话。 |
| defensive | 请用辩解、不服气的语气说一句话。 |
| relief | 请用松了一口气、带着激动的语气说一句话。 |
| earnest | 请用认真、诚恳的语气说一句话。 |

인물 참조 목소리:

| 인물 | 참조 wav |
|---|---|
| 윤해인 | `F:\DonggriPlatform_Asset\runtime\DonggrolGameBook\tts-orchestrator\trivoice-v1\references\yoon_haein\6756688ce8a031ae\yoon_haein.prompt10s.wav` |
| 오태식 | `F:\DonggriPlatform_Asset\runtime\DonggrolGameBook\tts-orchestrator\trivoice-v1\references\oh_taesik\5af4f5766b5bb1a3\oh_taesik.prompt10s.wav` |
| 한예지 | `F:\DonggriPlatform_Asset\runtime\DonggrolGameBook\tts-orchestrator\trivoice-v1\references\han_yeji\df59aa13288e2091\han_yeji.prompt10s.wav` |
| 정노아 | `F:\DonggriPlatform_Asset\runtime\DonggrolGameBook\tts-orchestrator\trivoice-v1\references\jung_noah\e36c4eac8185a6ef\jung_noah.prompt10s.wav` |
| 백도형 | `F:\DonggriPlatform_Asset\runtime\DonggrolGameBook\tts-orchestrator\trivoice-v1\references\baek_dohyeong\e0775f17c23655c0\baek_dohyeong.prompt10s.wav` |
| 서진서 | `F:\DonggriPlatform_Asset\runtime\DonggrolGameBook\tts-orchestrator\trivoice-v1\references\seo_jinseo\c7dec27a644c3a54\seo_jinseo.prompt10s.wav` |
| 류세온 | `F:\DonggriPlatform_Asset\runtime\DonggrolGameBook\tts-orchestrator\trivoice-v1\references\han_somyeong\8fd6986ee847e911\han_somyeong.prompt10s.wav` |
| 안보경 | `F:\DonggriPlatform_Asset\runtime\DonggrolGameBook\tts-orchestrator\trivoice-v1\references\ahn_bogyeong\89f1ce962f4376a8\ahn_bogyeong.prompt10s.wav` |
| 한소명 | `F:\DonggriPlatform_Asset\runtime\DonggrolGameBook\tts-orchestrator\trivoice-v1\references\ryu_seon\9c9b23346a690c04\ryu_seon.prompt10s.wav` |
| 김아라 | `F:\DonggriPlatform_Asset\runtime\DonggrolGameBook\tts-orchestrator\trivoice-v1\references\kim_ara\870e3c8949b25d31\kim_ara.prompt10s.wav` |

각 대사 줄의 영어 지시(direction)는 CosyVoice에 들어가지 않는다 — 어조 선택과 사람 검수용 메모다.

---

줄 수: {"narration":455,"dialogue":167,"system":132}

## CH01

### 죽은 주파수 `EV_CH01_BRIEFING`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 1 | 내레이션 | Qwen 목소리 A | 새벽 네 시, 죽어 있던 송신탑이 잠깐 깨어났다. 편성실 스피커에서 18초 동안 소리가 흘러나왔다. | Open low and hushed on the hour, a faint lift of wonder as the tower wakes, then settle into plain factual weight on the eighteen seconds. Speak a little slower than normal. |
| 2 | 내레이션 | Qwen 목소리 A | 방송 시작 음악이 몇 소절 흐르다 끊겼다. 잡음 사이로 누군가 말했다. "독도 관문 정상." 그게 전부였다. | Steady recounting of the cut music, then quieter and careful for the quoted words, read flatly as something overheard; the final sentence short and dry, letting the emptiness sit. Speak a little slower than normal. |
| 3 | 윤해인 | CosyVoice3 | 들었지? 살아 있어. | 어조 **earnest** → 请用认真、诚恳的语气说一句话。 · 참고: A quick checking question to the listener, then the second phrase firmer and lower, conviction held in check, stated as plain fact rather than hope. |
| 4 | 윤해인 | CosyVoice3 | 기록을 건질지 사람부터 찾을지, 안에 들어가면 바로 정해야 해. | 어조 **firm** → 请用坚定、克制的语气说一句话。 · 참고: Lays out the two options evenly, a short pause at the comma, then tightens into a matter-of-fact warning that closes flat and unadorned. |
| 5 | 오태식 | CosyVoice3 | 장비는 여섯 점. 수령표에 손도장부터 찍고 나가라. | 어조 **command** → 请用果断、命令的语气说一句话。 · 참고: Low pressed voice reading procedure: the count stated flat, a beat at the period, then the instruction delivered heavily, the ending sinking toward the floor. |
| 6 | 오태식 | CosyVoice3 | 가져간 건 전부 적힌다. 두고 온 것도 적힌다. | 어조 **grave** → 请用沉重、严肃的语气慢慢地说一句话。 · 참고: Same unemotional cadence for both halves; the second sentence slightly slower and heavier, so the parallel lands as a quiet reminder of consequence. |
| 7 | 한예지 | CosyVoice3 | 저기… 안에서 둘 다는 못 데려온다는 거죠? | 어조 **hesitant** → 请用犹豫、小心翼翼的语气说一句话。 · 참고: Starts tentative and breathy on the trailing opener, gathers just enough courage for the question, the ending rising and uncertain, seeking confirmation. |
| 8 | 한예지 | CosyVoice3 | 그럼… 뭘 먼저 찾을지, 지금 정해 두는 게 낫지 않아요? | 어조 **worried** → 请用担忧、不安的语气说一句话。 · 참고: Short breath on the hesitation, then a careful suggestion that builds slightly through the comma, the end lifting into a polite, anxious question. |
| 9 | 윤해인 | CosyVoice3 | 둘 다 들었지. 목록이든 이름이든, 하나를 버리라는 말은 아니야. | 어조 **calm** → 请用冷静、低沉的语气说一句话。 · 참고: Acknowledges both colleagues evenly, then measured reassurance through the list, softening slightly on the refusal so the line closes steady and flat. |
| 10 | 윤해인 | CosyVoice3 | 안에서 뭘 먼저 볼지, 그 순서만 정하자. | 어조 **resolved** → 请用下定决心的语气坚定地说一句话。 · 참고: Practical and narrowing, a brief pause at the comma, then a calm decisive close that turns the argument into one simple shared task. |
| 11 | 윤해인 | CosyVoice3 | 방송동 옥상 스피커는 전원만 물리면 계속 울려. | 어조 **dry** → 请用平淡、干巴巴的语气说一句话。 · 참고: Informational, almost offhand, sharing a useful detail about the roof speaker; even rhythm with slight emphasis on the condition, closing flat. |
| 12 | 윤해인 | CosyVoice3 | 예비 배터리 한 개면 내려올 때 발소리를 덮을 수 있어. | 어조 **calm** → 请用冷静、低沉的语气说一句话。 · 참고: Follows the previous thought as a quiet tactical suggestion, a little lower and more deliberate, ending on a plain practical note. |
| 13 | 시스템 | Qwen 목소리 A | 국회 앞 잿길에 들어서는 순간부터, 무엇을 먼저 건질지 정해야 한다. | The narrator states the rule of the mission: a measured opening, a slight hold at the comma, then the obligation delivered low and level, without emphasis. |

### 잿길 초입 `EV_CH01_APPROACH`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 14 | 내레이션 | Qwen 목소리 A | 방송동 입구에 재가 쌓여 있다. 들어갈 길은 두 갈래다. | Observant and spare, describing the ash-covered entrance as seen, then the second sentence slightly crisper, setting up the choice without drama. |
| 15 | 윤해인 | CosyVoice3 | 이 신호, 누가 남겼는지부터 알아보자. | 어조 **earnest** → 请用认真、诚恳的语气说一句话。 · 참고: Quietly focused, a small pause after the opening noun, then a purposeful suggestion that closes level and determined. |
| 16 | 윤해인 | CosyVoice3 | 먼지 쌓인 데를 보면, 그 사람 흔적이 남아 있을 거야. | 어조 **hushed** → 请用压低声音、小声地说一句话。 · 참고: Lower and observant, almost thinking aloud while scanning the dust; a soft pause at the comma, ending with restrained confidence. |
| 17 | 시스템 | Qwen 목소리 A | 조용히 들어가면 들키지 않는다. 셔터를 쏴서 열면, 총소리가 로비 안까지 울린다. | Even, measured statement of two outcomes; the first plain, the second slightly weightier toward its end, consequence laid out without a warning tone. |

### 멈춘 로비 `EV_CH01_LOBBY_SEARCH`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 18 | 내레이션 | Qwen 목소리 A | 무너진 보안게이트 안쪽으로 재가 무릎까지 쌓였다. 그 밑으로 종이 몇 장이 삐죽 나와 있다. | Slow, observant description of the ruined gate and deep ash, then a faint narrowing of attention on the paper edges, closing curious but restrained. Speak a little slower than normal. |
| 19 | 내레이션 | Qwen 목소리 A | 잡음부터 줄인다. 한 번 묻힌 목소리는 다시 살려 내기 어렵다. | A short practical first sentence, then the second turns reflective and quieter, a sober truth about buried voices landing gently at the end. |
| 20 | 시스템 | Qwen 목소리 A | 로비에서 건진 종이 몇 장을 주머니에 넣는다. 나머지는 어둠 속에 두고 간다. | Plain record of what was pocketed, then the second sentence lower and slower, a muted acknowledgment of everything left in the dark. |

### 침수 자료실 `EV_CH01_ARCHIVE_DECISION`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 21 | 내레이션 | Qwen 목소리 A | 자료실 서가 사이로 검은 물이 허리까지 차오르고 있다. | Quiet, ominous observation; the voice tightens a little as the black water rises to the waist, ending low and unhurried. Speak a little slower than normal. |
| 22 | 윤해인 | CosyVoice3 | 누가 구조 신호를 지웠는지 확인해야 해. | 어조 **firm** → 请用坚定、克制的语气说一句话。 · 참고: Controlled urgency beneath a flat surface; steady through the question of who erased the signal, landing on the obligation with quiet insistence. |
| 23 | 윤해인 | CosyVoice3 | 오염돼도 상관없어. 저 기록은 건져야 해. | 어조 **resolved** → 请用下定决心的语气坚定地说一句话。 · 참고: Brushes off the danger briskly in the first sentence, then a beat, and the second comes lower and unshakeable, a decision already made. |
| 24 | 시스템 | Qwen 목소리 A | 로그를 챙기면 다음 방송의 근거가 된다. 두고 가면 그 기록은 영영 사라진다. | Balanced presentation of the stakes: neutral on the first outcome, then slower and heavier on the loss, the last word settling with finality. |

### 복도 끝의 강민재 `EV_CH01_WRITER_RESCUE`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 25 | 내레이션 | Qwen 목소리 A | 편집실 책상 아래에서 마른기침이 한 번 더 들린다. | Hushed and attentive, as if listening in the dark; a slight lift of recognition on the dry cough, closing very quietly. Speak a little slower than normal. |
| 26 | 윤해인 | CosyVoice3 | 저 사람이 맞춰 본 누락 명단, 증언해 줄 사람이 없으면 그냥 종이야. | 어조 **dry** → 请用平淡、干巴巴的语气说一句话。 · 참고: Low and reasoning, as if nodding toward the man; brief pause at the comma, then the conclusion stated bluntly and flat, understating its weight. |
| 27 | 윤해인 | CosyVoice3 | 명단만 말고, 그걸 적은 사람까지 데려가자. | 어조 **earnest** → 请用认真、诚恳的语气说一句话。 · 참고: Gentler now, a short pause after the first phrase, then a warm but firm proposal to bring the writer along, closing steady. |
| 28 | 시스템 | Qwen 목소리 A | 강민재를 데려가면 다음 검문에서 그가 증언해 줄 수 있다. 두고 가면, 윤해인은 한동안 입을 닫을 것이다. | Even statement of the benefit, then after the comma a quieter, heavier note on the companion falling silent, measured and unsentimental. |

### 옥상 송신기 `EV_CH01_ROOFTOP_SIGNAL`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 29 | 내레이션 | Qwen 목소리 A | 옥상 안테나가 빗속에서 한 바퀴 돌다가 멈춘다. | Slow and observant, the voice following the antenna through its single turn in the rain, settling softly as it stops. Speak a little slower than normal. |
| 30 | 윤해인 | CosyVoice3 | 신호를 못 들어서 안 오는 게 아니야. | 어조 **bitter** → 请用苦涩、带着讽刺的语气说一句话。 · 참고: Quiet realization with an undertone of bitterness, steady and low throughout, closing flatly on the denial. |
| 31 | 윤해인 | CosyVoice3 | 수신까지 확인됐는데 인정을 못 받은 이름이 있어. 그게 누군지 봐야겠어. | 어조 **held_anger** → 请用压抑着愤怒的语气说一句话。 · 참고: Controlled anger under factual reporting; the first sentence tight and precise, then a beat, and a quieter determined resolve to find that name. |
| 32 | 시스템 | Qwen 목소리 A | 방송을 살려 두면 옥상 소리가 더 크게 울린다. 회선을 끊으면 구조 요청도 같이 끊긴다. | Measured trade-off: the first half neutral and informative, the second half slower, the repeated idea of cutting given gentle, sober weight. |

### 편집괴 `EV_CH01_BOSS_BROADCAST`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 33 | 내레이션 | Qwen 목소리 A | 스튜디오 스피커마다 끊긴 말소리가 겹쳐서 울린다. | Low and tense, a restrained unease describing the overlapping broken voices, held to a slow even rhythm. Speak a little slower than normal. |
| 34 | 내레이션 | Qwen 목소리 A | 편집괴가 소리 나는 쪽으로 몸을 일으킨다. 그러고는 송출 콘솔 앞을 막아선다. | Quiet dread building as the creature rises toward the sound, a held beat at the period, then the blocking stated low and firm, menace without volume. |
| 35 | 윤해인 | CosyVoice3 | 괴물보다 스피커부터 봐. | 어조 **urgent** → 请用急促、紧迫的语气说一句话。 · 참고: Quick, low tactical instruction under pressure, clipped and focused, no raised voice, closing hard and flat. |
| 36 | 윤해인 | CosyVoice3 | 우리가 살린 목소리야. 저 소음에 다시 묻히게 두지 마. | 어조 **earnest** → 请用认真、诚恳的语气说一句话。 · 참고: Starts with quiet ownership and conviction, then the second sentence tightens into a firm plea, intense but controlled, ending flat. |
| 37 | 시스템 | Qwen 목소리 A | 편집괴를 쓰러뜨려야 방송 기록 한 건을 안고 빠져나갈 수 있다. | Clear objective spoken with restrained tension at a steady pace, the condition stressed slightly, finishing low and certain. |

### 첫 귀환 `EV_CH01_EXTRACTION`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 38 | 내레이션 | Qwen 목소리 A | 비상계단 문이 닫히자 스튜디오 잡음이 조금 멀어진다. | A long exhale carried in the voice; tension eases gradually through the line, the receding noise mirrored by a softer close. Speak a little slower than normal. |
| 39 | 내레이션 | Qwen 목소리 A | 윤해인은 방송 기록 1건과 증폭기 1개를 방수포 위에 나란히 놓는다. | Careful, inventory-like narration, deliberate on each item laid side by side, conveying a quiet ritual rather than triumph. Speak a little slower than normal. |
| 40 | 윤해인 | CosyVoice3 | 건진 기록도 여기 있고, 놓친 이름도 여기 적혀 있어. | 어조 **weary** → 请用疲惫、压抑的语气说一句话。 · 참고: Even and plain on the recovered record, then after the comma a subtle drop in warmth on the missed names, closing with sober acceptance. |
| 41 | 윤해인 | CosyVoice3 | 다음 수로 검문에선, 이 기록으로 누가 먼저 지나갈지가 달라져. | 어조 **resolved** → 请用下定决心的语气坚定地说一句话。 · 참고: Looking ahead, measured and quietly weighty; a pause at the comma, then the consequence at the checkpoint stated plainly, ending level. |
| 42 | 오태식 | CosyVoice3 | 회수 목록은 다 채웠다. 빈칸에는 누굴 두고 왔는지까지 적어라. | 어조 **command** → 请用果断、命令的语气说一句话。 · 참고: Low procedural acknowledgment with no praise, a beat at the period, then the order delivered heavier, sinking at the end. |
| 43 | 오태식 | CosyVoice3 | 목록은 자랑하려고 쓰는 게 아니다. 다음 사람이 어디서부터 찾을지 보라고 쓰는 거다. | 어조 **grave** → 请用沉重、严肃的语气慢慢地说一句话。 · 참고: Slow, thick-chested correction: flat dismissal of pride first, then the real purpose spelled out heavily, each phrase closing downward. |
| 44 | 한예지 | CosyVoice3 | 빈칸에 사람 이름을 적어 두면, 다음 원정 때 그 사람부터 찾을 수 있겠죠? | 어조 **hesitant** → 请用犹豫、小心翼翼的语气说一句话。 · 참고: Careful and slightly breathless, building a small hope through the clause, a pause at the comma, ending on a rising, hopeful question. |
| 45 | 한예지 | CosyVoice3 | 이번엔… 누가 빠졌는지까지 제가 적어 둘게요. | 어조 **earnest** → 请用认真、诚恳的语气说一句话。 · 참고: Hesitant trailing start, then quietly volunteering, gaining a little steadiness toward the end while staying soft and slightly breathy. |
| 46 | 한예지 | CosyVoice3 | 수신 확인된 이름이랑 구조 승인된 이름… 칸을 나눠 적어야겠죠? | 어조 **hesitant** → 请用犹豫、小心翼翼的语气说一句话。 · 참고: Thinking aloud carefully, lingering on the trailing pause, then a tentative proposal to split the columns, with a rising, uncertain ending. |
| 47 | 한예지 | CosyVoice3 | 이번에도… 확인은 됐는데 승인은 안 난 사람이 있어요. | 어조 **worried** → 请用担忧、不安的语气说一句话。 · 참고: Quiet hesitation, then a troubled report, the voice dropping slightly on the person never approved, a small worried weight at the end. |
| 48 | 윤해인 | CosyVoice3 | 그래. 끝낸 일 꾸미려고 적는 거 아니야. 못 끝낸 걸 다음 사람한테 넘기려고 적는 거지. | 어조 **resolved** → 请用下定决心的语气坚定地说一句话。 · 참고: Brief agreement, then a plain correction without heat, the last sentence slower and warmer, closing flat with quiet conviction. |
| 49 | 내레이션 | Qwen 목소리 A | 옥상에서 잡은 그 신호는, 구조 요청이 아니었다. | Quiet revelation: a steady build to the comma, a held pause, then the negation delivered low and deliberate, letting the implication settle. Speak a little slower than normal. |
| 50 | 내레이션 | Qwen 목소리 A | 같은 간격으로 되풀이되는, 대답하라는 요구였다. 그 형식이 자료실에서 되살린 피난 명부의 칸 순서와 똑같았다. | Measured unease rising slowly; the demand named with weight, then the second sentence quieter and colder as the matching format is recognised, ending on a chill. Speak a little slower than normal. |
| 51 | 내레이션 | Qwen 목소리 A | 한참 뒤에야 윤해인이 낮게 말했다. "우리한테 묻고 있는 거야." | Slow lead-in after a long silence, then the quoted words dropped to a near hush, flat and unsettled, the realization left hanging at the end. Speak a little slower than normal. |
| 52 | 시스템 | Qwen 목소리 A | 봉인하고 나면 다시 돌아올 수 없다. 방송동과는 오늘 새벽으로 끝이다. | Calm finality: the first sentence stated plainly, the second slightly slower, closing the broadcast building with quiet, unsentimental weight. |

### 보안실 잔광 `EV_CH01_SECURITY_OFFICE`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 53 | 내레이션 | Qwen 목소리 A | 보안실 유리는 안쪽에서 깨졌다. 카드함은 잠겼고 로그 단말만 아직 깜박인다. | Observant and investigative, noting the glass broken from inside, then cataloguing the room evenly, ending on the still-blinking terminal. |
| 54 | 시스템 | Qwen 목소리 A | 경비 사무실 명찰함에서 남은 이름표를 챙긴다. 여기서 빠진 이름은 다음 방송에서 뒤로 밀린다. | Practical action stated plainly, then the second sentence lower, carrying the quiet cost borne by the names left out. |

### 주파수 보정 `EV_CH01_SIGNAL_CALIBRATION`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 55 | 내레이션 | Qwen 목소리 A | 안테나 케이블 피복이 벗겨진 자리에 물이 맺혀 있다. 눈금판은 아직 읽히지만, 단자는 그대로 드러나 있다. | Close, careful inspection of the dripping cable, a slight turn at the comma, and the exposed terminal noted with quiet caution. |
| 56 | 시스템 | Qwen 목소리 A | 옥상 송신기의 약한 신호가 아래층까지 퍼진다. 그 소리를 듣고 따라오는 것도 있다. | Neutral on the weak signal spreading downstairs, then the second sentence drops lower and slower, a restrained ominous note at the end. |

### 중계기 방어 `EV_CH01_SIGNAL_RELAY_DEFENSE`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 57 | 내레이션 | Qwen 목소리 A | 신호가 한 번 중계될 때마다, 아래 거리의 수신기들이 같이 켜진다. | Tense observation whose rhythm mirrors the relay cycle, a short pause at the comma, then the waking receivers stated with growing unease. |
| 58 | 내레이션 | Qwen 목소리 A | 숨을 고른다. 길이 보일 때까지는 몸을 내밀지 않는다. | Breath-like and low: the first sentence short and controlled, then patient discipline in the second, held quiet to the end. Speak a little slower than normal. |
| 59 | 시스템 | Qwen 목소리 A | 옥상 송신기 신호는 길을 찾게 해 준다. 하지만 가까이 있는 것들도 깨운다. | Balanced statement: matter-of-fact on the benefit, then the turn on the conjunction, the warning delivered lower and without emphasis. |

### 비상 봉쇄 `EV_CH01_LOCKDOWN`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 60 | 내레이션 | Qwen 목소리 A | 봉쇄 셔터가 세 칸 중 두 칸까지 내려왔다. 남은 한 칸 아래로 아직 손이 들어간다. | Compressed urgency without volume, tracking the descending shutter, then the slim remaining gap noted quickly, ending taut. Speak a little faster than normal. |
| 61 | 시스템 | Qwen 목소리 A | 로비에서 건진 기록은 다음 방송에 쓰인다. 못 챙긴 건 여기 두고 간다. | Plain bookkeeping tone; the first half neutral, the second shorter and flatter, a small quiet resignation at the end. |

### 기록 보관함 매복 `EV_CH01_ARCHIVE_AMBUSH`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 62 | 내레이션 | Qwen 목소리 A | 물속에서 무언가 서류함을 밀었다. 종이가 한 장씩 떠오른다. | Hushed alarm under a level surface; the unseen push stated low, then slower and watchful as the pages rise one by one. Speak a little slower than normal. |
| 63 | 내레이션 | Qwen 목소리 A | 발끝을 세우고 벽 그림자를 따라간다. 살아남아야 다음 기록도 쓸 수 있다. | Low and stealthy in the first sentence, then grim quiet reasoning in the second about surviving to write again, closing flat and resolute. |
| 64 | 시스템 | Qwen 목소리 A | 자료실에서 건진 기록 한 장이면, 다음 사람이 어디 있는지 알 수 있다. 못 건진 칸은 빈칸으로 남는다. | Measured hope in the first clause, a pause at the comma, then the empty-cell sentence slower and heavier, a muted sense of loss. |

### 복도 함정 `EV_CH01_CORRIDOR_TRAP`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 65 | 내레이션 | Qwen 목소리 A | 복도 중간에 전선이 발목 높이로 팽팽하게 걸려 있다. 끊으면 소리가 나고, 넘어가려면 시간이 걸린다. | Careful, close-eyed description of the taut wire, then the dilemma laid out evenly, a slight hold at the comma between the two costs. |
| 66 | 내레이션 | Qwen 목소리 A | 복도가 조용해졌다. 윤해인의 무전 소리만 작게 들린다. | Settling into stillness: the first sentence soft and short, the second quieter still, as if listening to the faint radio. Speak a little slower than normal. |
| 67 | 시스템 | Qwen 목소리 A | 편집실 복도 뒤쪽, 꺼진 스피커에서 짧게 잡음이 튀었다. | Neutral setup up to the comma, then a slight sharpening on the burst of static, a small unease left unexplained. |

### 제어실 복구 `EV_CH01_CONTROL_RESTORE`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 68 | 내레이션 | Qwen 목소리 A | 제어판 잠금등에 빨간불이 들어와 있다. 배선함은 오염수에 반쯤 잠겼다. | Technical observation, steady and clear, the red lock light noted plainly, then a slightly graver tone on the half-submerged wiring. |
| 69 | 내레이션 | Qwen 목소리 A | 편집실 복도에선 머뭇거릴수록 소리가 난다. 어느 쪽을 먼저 살릴지 지금 정해야 한다. | Pressure building quietly; the first sentence a low warning, the second firmer and quicker, a decision demanded without raising the voice. |

### 스튜디오 접근 `EV_CH01_STUDIO_APPROACH`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 70 | 내레이션 | Qwen 목소리 A | 스튜디오 방음문이 손가락 두 개만큼 열려 있다. 안쪽에서 끊긴 말소리가 겹쳐 들린다. | Close and quiet, measuring the narrow gap in the door, then dropping lower on the overlapping voices inside, unease kept beneath the surface. Speak a little slower than normal. |

### 탈출 돌파 `EV_CH01_ESCAPE_RUN`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 71 | 내레이션 | Qwen 목소리 A | 비상계단 아래로 물소리가 올라온다. 위쪽 문은 아직 닫히지 않았다. | Alert and listening, the rising water noted with tension, then a small lift of possibility on the door that is still open. |
| 72 | 내레이션 | Qwen 목소리 A | 이길 필요는 없다. 문만 열고 빠지면 된다. | Clipped and clear-headed: the first sentence dismissive of the fight, the second simple and decisive, closing short. Speak a little faster than normal. |
| 73 | 내레이션 | Qwen 목소리 A | 손목에 힘을 뺀다. 소리 없이 빠지는 길로 간다. | Deliberately loosened, almost a breath; the first sentence soft and physical, the second quiet and certain, with no hurry. |
| 74 | 윤해인 | CosyVoice3 | 탄을 아껴도 다치면 끝이야. 빠르게 열고 조용히 빠져. | 어조 **urgent** → 请用急促、紧迫的语气说一句话。 · 참고: Low, quick practical warning, the first sentence weighted on getting hurt, then the instruction crisp and clipped, closing flat. |
| 75 | 시스템 | Qwen 목소리 A | 샛강 비상계단 문턱을 소리 없이 넘는다. 시끄러울수록 다음 길은 험해진다. | A quiet record of crossing the threshold without a sound, then a measured lesson in the second sentence, delivered low and plain. |

### 정비 터널 `EV_CH01_SERVICE_TUNNEL`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 76 | 내레이션 | Qwen 목소리 A | 잿길 아래 정비 터널 입구가 잔해에 반쯤 막혔다. 안쪽 공기가 바깥보다 차다. | Observant exploration at a steady pace through the half-blocked entrance, then a cooler, quieter note on the chill of the inside air. |

### 순찰 감염체 `EV_CH01_PATROL_AMBUSH`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 77 | 내레이션 | Qwen 목소리 A | 천막 사이에서 그림자가 하나씩 일어선다. 세는 사이에도 자꾸 늘어난다. | A slow tense count in the voice, each rising shadow registered, then the second sentence tightening as the number keeps growing. Speak a little slower than normal. |
| 78 | 내레이션 | Qwen 목소리 A | 무릎을 낮춘다. 길이 열리기 전에는 아무도 머리를 들지 않는다. | Low and controlled: a short physical instruction first, then the rule of silence stated firmly in a near hush. |
| 79 | 시스템 | Qwen 목소리 A | 국회 앞 잿길을 조용히 지나가면 뒤쫓는 게 없다. 대신 재 위에 찍힌 발자국은 오래 남는다. | Matter-of-fact reassurance in the first sentence, then the trade-off on the conjunction, a slower drier close on footprints that last. |

### 튀는 배전반 `EV_CH01_POWER_RESET`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 80 | 내레이션 | Qwen 목소리 A | 배전반에서 불꽃이 한 번 튀더니, 조명 세 칸이 켜졌다. 언제 다시 꺼질지는 아무도 모른다. | Brief alertness at the spark, a pause at the comma, a faint release as the lights come on, then uncertainty settles in lower. |
| 81 | 시스템 | Qwen 목소리 A | 전원이 다시 도는 몇 초 사이에 건진 것만 남는다. 물에 잠긴 기록은 다시 펼 수 없다. | Tight and time-aware in the first sentence, then the loss stated slowly and plainly, closing on an irrevocable finality. Speak a little slower than normal. |

### 철수 준비 `EV_CH01_EXTRACTION_PREP`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 82 | 내레이션 | Qwen 목소리 A | 계단참에 누가 먼저 다녀간 발자국이 있다. 아직 마르지 않았다. | Watchful discovery of the footprints, a beat at the period, then the short second sentence quieter and sharper, implying someone is near. Speak a little slower than normal. |
| 83 | 정노아 | CosyVoice3 | 그쪽이 기록국 회수대지? 소문보다 늦게 왔네. | 어조 **wry** → 请用带着冷笑、嘲讽的语气说一句话。 · 참고: Relaxed and unhurried, sizing them up with a knowing question, then a dry clipped remark about arriving late, half teasing, ending abruptly. |
| 84 | 정노아 | CosyVoice3 | 나가는 길은 하나 더 있어. 공짜는 아니고, 지금은 외상으로 해 둘게. | 어조 **casual** → 请用轻松、漫不经心的语气说一句话。 · 참고: Easy dealer's rhythm, offering the route casually, a small turn at the comma to price it, landing on the credit with a clipped shrug. |
| 85 | 정노아 | CosyVoice3 | 수로 쪽에서 다시 봐. 거기선 총보다 도장 찍힌 종이가 더 비싸거든. | 어조 **dry** → 请用平淡、干巴巴的语气说一句话。 · 참고: A parting line tossed off, then a lower knowing aside that stamped paper is worth more than guns, closing clipped and confident. |
| 86 | 윤해인 | CosyVoice3 | 외상은 적어 둘게. 네가 길을 열면, 누가 그 길로 갔는지 우리도 숨기지 않아. | 어조 **firm** → 请用坚定、克制的语气说一句话。 · 참고: Flat acknowledgment of the debt, then a measured counter-condition, steady through the comma, closing firm and plain with no warmth offered. |
| 87 | 정노아 | CosyVoice3 | 좋아. 그럼 다음 수로에선 기록으로 받지. 이름 지워 주고 받는 돈 말고. | 어조 **wry** → 请用带着冷笑、嘲讽的语气说一句话。 · 참고: Quick agreement, then terms laid out in a relaxed ledger voice, the last phrase dropped with a slight edge of distaste, cut short. |
| 88 | 정노아 | CosyVoice3 | 계단까지 앞장서는 건 별개야. 먹을 걸로 쳐 줘. | 어조 **casual** → 请用轻松、漫不经心的语气说一句话。 · 참고: Businesslike pivot that separates the escort from the deal, then a short clipped request for food, tossed off without pressure. |
| 89 | 정노아 | CosyVoice3 | 식량바 하나면 아래 두 층은 내가 먼저 밟아 줄게. | 어조 **casual** → 请用轻松、漫不经心的语气说一句话。 · 참고: Sweetens the offer with easy confidence in a steady relaxed rhythm, the promise closed off short like a handshake. |
| 90 | 시스템 | Qwen 목소리 A | 샛강 비상계단에 발을 디딜 때까지, 뭘 두고 나왔는지는 기록국이 다 적는다. | Even, slightly austere reminder, steady to the comma, then the bureau's record-keeping stated plainly, closing low. |

### 회랑 교전 `EV_CH01_CONCOURSE_SKIRMISH`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 91 | 내레이션 | Qwen 목소리 A | 버스 잔해 양쪽에서 동시에 뭔가 움직인다. 가운데 길이 제일 넓고, 제일 밝다. | Quiet alarm at movement on both sides, then the second sentence slower and wary, the wide bright path sounding more like a trap. |
| 92 | 시스템 | Qwen 목소리 A | 중앙 홀 난간은 몸을 낮춰 넘어야 한다. 크게 흔들면 뒤따라오는 발소리가 늘어난다. | Low instruction, steady and practical about crossing the railing, then a soft warning in the second sentence, delivered without alarm. |

### 기록 보관함 `EV_CH01_ARCHIVE_VAULT`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 93 | 내레이션 | Qwen 목소리 A | 보관함 문은 물에 불어 뻑뻑하다. 한 번 열면 다시 닫히지 않는다. | Tactile and observant on the swollen door, then the second sentence slower, its finality stated quietly as a warning. Speak a little slower than normal. |
| 94 | 시스템 | Qwen 목소리 A | 침수 자료실에서 챙긴 증거는 다음 방송에 쓰인다. 놓친 건 물속에 그대로 남는다. | Neutral consequence summary: the first half factual, the second shorter and lower, a quiet drop on what stays underwater. |

### 로비 봉쇄 `EV_CH01_LOBBY_LOCKDOWN`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 95 | 내레이션 | Qwen 목소리 A | 로비 셔터가 내려오면서, 안쪽 사람들이 반쯤 가려졌다. | Tension in the descending shutter, a pause at the comma, then quiet concern as the people inside are half hidden from view. Speak a little slower than normal. |
| 96 | 내레이션 | Qwen 목소리 A | 셔터가 반쯤 내려온 채 멈췄다. 틈으로 젖은 전선 끝에서 불꽃이 튄다. | The halted shutter stated flat and still, a beat, then sharper alertness on the sparking wire, kept low and controlled. |
| 97 | 시스템 | Qwen 목소리 A | 봉쇄된 로비 접수대에서 남은 이름표를 챙긴다. 문이 닫힌 뒤에 부른 이름은 기록에 늦게 오른다. | Plain record of collecting the name tags, then a slower, muted consequence about names called too late, closing with restrained regret. |

### 침수 자료실 키패드 `EV_CH01_ARCHIVE_KEYPAD`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 98 | 내레이션 | Qwen 목소리 A | 키패드 숫자 네 개가 유독 닳아 있다. 물은 벌써 손목까지 올라왔다. | Sharp observational interest on the worn keys, then a quick shift to tension as the water reaches the wrist, ending taut. |
| 99 | 시스템 | Qwen 목소리 A | 키패드로 연 칸에서만 건질 수 있다. 잠긴 칸 안의 것은 기록에 남지 않는다. | Clipped statement of the rule, then a plain, slightly lower sentence about what never reaches the record, no emphasis, just procedure. |

### 계단실 매복 `EV_CH01_STAIRWELL_AMBUSH`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 100 | 내레이션 | Qwen 목소리 A | 계단참 조명이 하나씩 꺼지며 위층부터 어두워진다. | Slow, creeping dread, the voice darkening gradually along the line as the lights go out floor by floor from above. Speak a little slower than normal. |
| 101 | 시스템 | Qwen 목소리 A | 편집실 복도에서 불을 끈다. 길은 지켰지만, 손끝엔 먼지가 잔뜩 묻었다. | Short decisive action, then a small sense of accomplishment that turns at the comma into tired acknowledgment of the dust and cost. |

### 젖은 안테나 `EV_CH01_ROOFTOP_CALIBRATION`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 102 | 내레이션 | Qwen 목소리 A | 안테나 축에 빗물이 고여서, 도는 게 조금씩 늦다. | Patient and close, noticing the rainwater in the bearing, a slight pause at the comma, then the lagging rotation described gently. Speak a little slower than normal. |
| 103 | 시스템 | Qwen 목소리 A | 옥상 송신기에 불이 들어온다. 길은 잘 보이지만, 그만큼 조용하기는 어려워진다. | A brief lift as the transmitter lights up, then measured balancing of the cost after the comma, ending even and dry. |

### 철수 점검 `EV_CH01_EXIT_CHECK`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 104 | 내레이션 | Qwen 목소리 A | 계단 아래 물이 두 칸 올라왔다. 위로 갈수록 발자국이 젖어 있다. | Matter-of-fact on the rising water, then quieter suspicion in the second sentence as the wet footprints lead upward. |
| 105 | 정노아 | CosyVoice3 | 물건은 안 훔쳐. 나는 그냥 먼저 줍는 거야. | 어조 **wry** → 请用带着冷笑、嘲讽的语气说一句话。 · 참고: Relaxed self-justification, the first sentence almost lazy, then the distinction drawn with dry amusement, clipped at the end. |
| 106 | 정노아 | CosyVoice3 | 하나만 기억해. 여기서 뭘 두고 가는지, 나 말고도 다들 보고 있어. | 어조 **firm** → 请用坚定、克制的语气说一句话。 · 참고: Lower and more serious, a short opener to get attention, then an even warning that others are watching too, ending clipped and pointed. |

### 편집실 복도 매복 `EV_CH01_SECURITY_CLEAR`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 107 | 내레이션 | Qwen 목소리 A | 복도 끝 방화문을 안쪽에서 두 번 두드리는 소리가 나더니, 조용해진다. | Attentive and slow, tracking the two knocks, a held pause at the comma, and a hushed close as silence returns. Speak a little slower than normal. |
| 108 | 시스템 | Qwen 목소리 A | 편집실 복도 끝을 조용히 정리한다. 살아서 나가는 길은 대개 조용한 쪽에 있다. | Quiet efficient action first, then a calm, almost proverbial lesson in the second sentence, unhurried and plain. |

### 벽을 치는 붉은 보관함 `EV_CH01_CACHE_SEARCH`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 109 | 내레이션 | Qwen 목소리 A | 선반 아래 방수 상자가 물에 떠서 벽에 부딪히고 있다. | Observant and slightly curious, describing the floating case with a gentle rhythm like its knocking against the wall. |
| 110 | 내레이션 | Qwen 목소리 A | 물 빠진 바닥에 재가 앉았다. 발자국을 보면 누가 먼저 다녀갔는지 알 수 있다. | Quiet detective reading of the floor: the first sentence still, the second slightly sharper as the footprints give away an earlier visitor. |
| 111 | 시스템 | Qwen 목소리 A | 보관함을 연 흔적은 뚜껑에 남는다. 열지 않은 칸은 아무도 모르고 지나간다. | Measured statement of trace and consequence; the first sentence plain, the second softer, almost wistful about what goes unnoticed. |

### 빗물 속 릴레이 `EV_CH01_POWER_RELAY`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 112 | 내레이션 | Qwen 목소리 A | 릴레이 단자 두 개가 끊겼다. 하나는 손이 닿고 하나는 난간 밖이다. | Technical assessment, flat on the broken terminals, then parallel phrasing with a small cautious drop on the one beyond the railing. |
| 113 | 시스템 | Qwen 목소리 A | 릴레이를 살리면 방송이 더 멀리 나간다. 손이 안 닿은 쪽 기록은 이번 방송에서 빠진다. | Balanced trade-off: a slight lift on the broadcast's reach, then a lower, quieter note on the record that will be missing. |

### 회랑 잔해 수색 `EV_CH01_CONCOURSE_SCAVENGE`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 114 | 내레이션 | Qwen 목소리 A | 천막 기둥에 물자 자루가 매달려 있다. 바로 밑에는 유리가 깔려 있다. | Observant and level, spotting the hanging supply sack, then a careful wary note on the broken glass beneath, without alarm. |
| 115 | 내레이션 | Qwen 목소리 A | 쓸 수 있는 물자는 대개 가장 위험한 곳에 남아 있다. | Weary wisdom delivered dry and low, one steady unhurried line closing on a quiet understatement. Speak a little slower than normal. |
| 116 | 내레이션 | Qwen 목소리 A | 챙기는 만큼 오래 버틸 수 있다. 대신 유리 위에 발자국이 남는다. | Practical encouragement in the first sentence, then the trade-off turning lower and more cautious, closing even. |
| 117 | 시스템 | Qwen 목소리 A | 국회 앞 잿길에서 물자를 챙긴다. 가방은 무거워지고, 지나온 바닥에는 흔적이 오래 남는다. | Simple action stated plainly, then a slower weighted second sentence, the heavy bag and lasting traces given quiet emphasis. |

### 회랑 물자 더미 `EV_CH01_CONCOURSE_CACHE`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 118 | 내레이션 | Qwen 목소리 A | 더미 위쪽은 이미 누가 헤집었다. 아래쪽은 손대지 않은 채다. | Dry note on the picked-over top of the pile, then a slight lift of interest in the untouched bottom, kept understated. |
| 119 | 내레이션 | Qwen 목소리 A | 챙긴 걸로 다음 문은 버틸 수 있다. 대신 꾸물대다간 유리에 비쳐 걸린다. | Reassuring on the gathered supplies, then the turn sharpens into a low caution against lingering, closing tight. |
| 120 | 시스템 | Qwen 목소리 A | 국회 앞 잿길에서 쓸 만한 것들을 묶는다. 오래 버틸 수 있지만, 대신 빠져나가는 건 조금 늦어진다. | Tidy, practical narration of bundling supplies, a balanced middle clause, then a mild measured cost at the end, unhurried. |

### 보안실 락커 `EV_CH01_SECURITY_LOCKER`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 121 | 내레이션 | Qwen 목소리 A | 락커 문 넷 중 셋이 열린 채다. 남은 하나에만 번호표가 붙어 있다. | Counting the open lockers evenly, then narrowing attention to the last tagged one, a subtle note of curiosity at the end. |

### 침수 통로 잔해 `EV_CH01_ARCHIVE_RUINS`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 122 | 내레이션 | Qwen 목소리 A | 무너진 서가 때문에 통로가 반으로 좁아졌다. 건너편은 물이 더 깊다. | Measured assessment of the narrowed passage, then the second sentence quieter and more wary about the deeper water beyond. |
| 123 | 시스템 | Qwen 목소리 A | 잔해에서 건진 증거는 젖은 채로도 읽힌다. 물속에 둔 것은 다음 사람도 찾지 못한다. | A small reassurance in the first sentence, then the loss for whoever comes next stated slowly and plainly, closing low. |

### 편집실 임시 대피처 `EV_CH01_WRITER_SAFEHOUSE`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 124 | 내레이션 | Qwen 목소리 A | 임시 대피처 문은 안쪽에서 의자로 막아 놨다. 두드리면 안이 먼저 조용해진다. | Gentle and careful, describing the barricaded door, then quieter on the second sentence, sensing the frightened people inside. Speak a little slower than normal. |

### 옥상 잔해 `EV_CH01_ROOFTOP_SWEEP`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 125 | 내레이션 | Qwen 목소리 A | 옥상 가장자리에 누가 표식을 묶어 두었다. 매듭이 아직 단단하다. | Observant discovery of the tied marker, a beat at the period, then the firm knot noted with quiet significance, someone was here recently. |
| 126 | 시스템 | Qwen 목소리 A | 옥상 송신기에 켜 둔 표식 덕에 다음 문을 찾을 수 있다. 대신 어둠 속에 있는 것들도 그 자리를 알게 된다. | Mild benefit first, steady, then the second sentence darker and slower, the warning about what waits in the dark delivered low. |

### 샛강 비상함 `EV_CH01_ESCAPE_BACKTRACK`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 127 | 내레이션 | Qwen 목소리 A | 내려온 계단에 두고 온 것들이 아직 보인다. 물은 그 사이로 올라오고 있다. | Looking back with quiet regret at what was left on the stairs, then a tense undertone as the water climbs between them. Speak a little slower than normal. |
| 128 | 내레이션 | Qwen 목소리 A | 샛강 비상계단에 남은 시간은 많지 않다. 하나를 건지면 다른 하나가 멀어진다. | Time pressure stated plainly, then the dilemma in the second sentence balanced and sober, closing with a soft weight. |
| 129 | 시스템 | Qwen 목소리 A | 샛강 잔해 뒤쪽, 꺼진 스피커에서 짧게 잡음이 튀었다. | Flat locating phrase up to the comma, then a quick alert lift on the static burst, left hanging without explanation. Speak a little faster than normal. |

### 하나씩 죽은 스피커 `EV_CH01_BOSS_BROADCAST_OUTCOME_FIGHT`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 130 | 내레이션 | Qwen 목소리 A | 스피커가 하나씩 꺼지고, 겹쳐 울리던 말소리가 끊겼다. 콘솔 위에 송출 기록 한 건이 남았다. | Slow winding down as each speaker dies, a pause at the comma, then quiet relief and a still, almost reverent note on the surviving record. Speak a little slower than normal. |
| 131 | 내레이션 | Qwen 목소리 A | 밀어낸 자리에 발자국과 젖은 케이블이 그대로 있었다. 소리는 잦아들었지만, 흔적은 그대로 남았다. | Tired, reflective survey of the aftermath; the second sentence turns at the comma from fading sound to a sober closing note on the traces. Speak a little slower than normal. |

### 밖으로 나간 십수 초 `EV_CH01_BOSS_BROADCAST_OUTCOME_LIVE`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 132 | 내레이션 | Qwen 목소리 A | 송출 표시등이 켜진 채, 편집괴가 계단 쪽으로 밀려났다. 그 십몇 초가 고스란히 방송으로 나갔다. | Steady account of the push down the stairs, a pause at the comma, then a quieter awe that those seconds went out live. |
| 133 | 내레이션 | Qwen 목소리 A | 기록국 회선이 그 몇 초를 그대로 받아 적었다. 소리는 옥상까지 올라갔다. 그러는 동안 어깨를 다쳐 피가 비쳤다. | Measured record of the line catching every second and the sound reaching the roof, then the final sentence lower and plainer, the injury noted without self-pity. Speak a little slower than normal. |

### 18초 중계 주기 `EV_CH01_SIGNAL_RELAY_DEFENSE_OUTCOME_HOLD`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 134 | 내레이션 | Qwen 목소리 A | 안테나 그늘에서 중계 주기가 세 번 도는 걸 끝까지 셌다. 간격은 18초였다. | Patient and exact, counting through the first sentence, then the interval delivered crisply as a quiet discovery. Speak a little slower than normal. |
| 135 | 내레이션 | Qwen 목소리 A | 윤해인이 그 숫자를 받아 적었다. 기다리는 동안 발밑 자갈이 두 번 달그락거렸다. | Calm note of the companion writing the number down, then hushed tension remembered in the rattling gravel, low to the end. |

### 꺼 버린 송신기 `EV_CH01_SIGNAL_RELAY_DEFENSE_OUTCOME_CUT`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 136 | 내레이션 | Qwen 목소리 A | 송신기 전원을 내리자 옥상이 한 번에 조용해졌다. 젖은 송출표만 난간에 남겨 두고 내려왔다. | The sudden silence carried in a softer voice, then the second sentence quiet and spare, the wet log left behind on the railing. Speak a little slower than normal. |
| 137 | 내레이션 | Qwen 목소리 A | 위층 사람들은 누가 다녀갔는지 알지 못했다. 이쪽에는 그편이 나았다. | Even statement that the people above never knew, then a dry understated verdict, short and unapologetic. |

### 날짜가 남은 서류 `EV_CH01_ARCHIVE_AMBUSH_OUTCOME_FIGHT`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 138 | 내레이션 | Qwen 목소리 A | 젖은 서류 뭉치를 가슴에 안고 물 밖으로 나왔다. 종이는 반쯤 붙어 있었지만 날짜는 읽혔다. | Effortful emergence in the first sentence, then the second turns gently hopeful at the contrast, closing on quiet relief that the date survived. |
| 139 | 내레이션 | Qwen 목소리 A | 팔뚝이 캐비닛 모서리에 길게 베였다. 기록국에 넘길 건 그 종이뿐이다. | Plain and unflinching about the long cut, then the second sentence quieter, a sober acceptance that the paper is the only gain. |

### 끌어낸 서류함 `EV_CH01_ARCHIVE_AMBUSH_OUTCOME_WADE`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 140 | 내레이션 | Qwen 목소리 A | 서류함을 통째로 끌어내 문턱 위에 올렸다. 안쪽은 열어 보지 않았다. | Labored physical action told evenly, then the second sentence short and reserved, a deliberate restraint in leaving the box unopened. |
| 141 | 내레이션 | Qwen 목소리 A | 허리까지 젖은 옷이 아직 안 말랐다. 지하시장 쪽은 이런 물건을 알아본다. | Tired discomfort of the soaked clothes noted plainly, then a dry knowing turn about the black market, ending understated. |

### 단숨에 가로지른 복도 `EV_CH01_STAIRWELL_AMBUSH_OUTCOME_BREAK`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 142 | 내레이션 | Qwen 목소리 A | 복도를 한 번에 가로질렀다. 발소리가 꺼진 스피커들에 부딪혀 울렸다. | Brisk momentum in the first sentence, then the echoing footsteps described with rising unease, kept low and quick. Speak a little faster than normal. |
| 143 | 내레이션 | Qwen 목소리 A | 생존자가 있는 방 문 앞에 먼저 도착했다. 뒤에서 무언가가 같은 속도로 따라왔다. | A brief flicker of relief at arriving first, then the second sentence colder and lower as something matches pace behind. |

### 불을 끈 계단참 `EV_CH01_STAIRWELL_AMBUSH_OUTCOME_DARK`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 144 | 내레이션 | Qwen 목소리 A | 불을 끄고, 계단참 모퉁이에서 하나씩 처리했다. 소리는 다른 층까지 퍼지지 않았다. | Controlled and methodical, a short pause at the comma, then the contained silence reported calmly, almost clinical. |
| 145 | 내레이션 | Qwen 목소리 A | 손등과 정강이가 난간에 부딪혔다. 계단은 끝까지 이쪽이 지켰다. | Plain tally of the bruises, then a quietly firm second sentence, satisfaction held back to a low steady close. |

## CH02

### 검은 수로 진입 `EV_CH02_ENTRY`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 146 | 내레이션 | Qwen 목소리 A | 샛강 물이 무릎까지 차오르고 검문 표지판이 물속에서 흔들린다. | Opening a new chapter, low and atmospheric; the rising water given weight and the swaying sign described with a slow, uneasy rhythm. Speak a little slower than normal. |
| 147 | 내레이션 | Qwen 목소리 A | 방송동에서 가져온 증폭기에서, 윤해인의 구조 신호가 아직 새어 나온다. | Linking back to the broadcast building, a pause at the comma, then a faint warmth of persistence as the rescue signal still leaks out. Speak a little slower than normal. |
| 148 | 정노아 | CosyVoice3 | 여기선 번호표 안 봐. 얼굴부터 보지. | 어조 **dry** → 请用平淡、干巴巴的语气说一句话。 · 참고: Laid-back local knowledge: the first sentence dismissive of number tags, the second clipped and knowing, closing short like a house rule. |
| 149 | 정노아 | CosyVoice3 | 순찰만 넘기면 창고든 천막이든, 하나는 오늘 안에 볼 수 있어. 둘 다는 욕심이고. | 어조 **wry** → 请用带着冷笑、嘲讽的语气说一句话。 · 참고: Relaxed bargaining rhythm laying out the options, a pause at the comma, then a clipped tag dismissing greed, ending flat. |
| 150 | 시스템 | Qwen 목소리 A | 물에 잠긴 길의 순찰부터 넘겨야, 어느 쪽으로든 갈 수 있다. | Objective stated clearly and evenly, a slight hold at the comma, closing on the open routes with measured firmness. |
| 151 | 시스템 | Qwen 목소리 A | 검문선 뒤로 물러설 길은 없다. 시장 쪽과 수로 쪽, 두 갈래가 앞에 있다. | Quiet finality about there being no retreat, then the two paths presented level and spaced, a choice laid down without pressure. |
| 152 | 내레이션 | Qwen 목소리 A | 여의도에서 구조한 강민재가 젖은 누락 명단을 안고 검문선 앞에 섰다. 수로에서도 그가 증언해 줄 수 있다. | Warm but restrained acknowledgment of the rescued writer standing at the line, then quiet confidence in his testimony, unsentimental. |
| 153 | 내레이션 | Qwen 목소리 A | 여의도 편집실에서 가져온 건 대조 원고뿐이다. 강민재가 없으니, 증언 없이 기록만 들고 검문선을 넘어야 한다. | Flat reckoning of what was brought, then a heavier pause at the comma, the absence of the witness carried with quiet regret. |
| 154 | 내레이션 | Qwen 목소리 A | 여의도 잔해에서 챙긴 보급품이 가방 밑에서 아직 젖어 있다. 늦게 나온 탓에 발목까지 물때가 올라왔다. | Matter-of-fact about the damp supplies, then a tired, slightly rueful second sentence about the late exit and the grime at the ankles. |
| 155 | 내레이션 | Qwen 목소리 A | 여의도를 곧장 빠져나온 탓에 가방은 가볍다. 철수 길에 본 야광 화살표가 아직 눈에 선하다. | Light and matter-of-fact about the empty bag, then softer and reflective as the glowing arrow from the retreat is remembered. |

### 썩은 시장 `EV_CH02_MARKET_SWEEP`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 156 | 내레이션 | Qwen 목소리 A | 시장 통로가 냉동창고와 천막촌으로 갈라진다. | Simple orienting observation, even and clear, giving the cold storage and the tent camp each their own small weight. |
| 157 | 내레이션 | Qwen 목소리 A | 수위 표시등이 깜박인다. 다음 경보까지 시간이 많지 않다. | A short alert first sentence, then the time pressure stated low and quick, tension present without any raised voice. |
| 158 | 윤해인 | CosyVoice3 | 천막 사람들 대부분은 검역 도장이 없어서 여기 남은 거야. | 어조 **dry** → 请用平淡、干巴巴的语气说一句话。 · 참고: Understated explanation, flat and factual, a faint edge of disapproval at the injustice of the stamps, closing level. |
| 159 | 윤해인 | CosyVoice3 | 종이 없는 사람들부터 보자. 창고는 그다음이고. | 어조 **resolved** → 请用下定决心的语气坚定地说一句话。 · 참고: Decisive priority setting, quiet and sure, then the afterthought about the warehouse dropped casually as a lower, shorter close. |
| 160 | 시스템 | Qwen 목소리 A | 천막 안 사람들이, 누가 뭘 가져가는지 하나하나 세고 있다. | Quiet observation with growing awareness of being watched, a pause at the comma, then the counting conveyed slow and pointed. |

### 차갑게 남은 창고 `EV_CH02_COLD_STORAGE`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 161 | 내레이션 | Qwen 목소리 A | 냉각로 문에 성에가 두껍게 끼었다. 냉각로를 켜면 소리가 나고, 안 켜면 안이 안 보인다. | Cold, careful description of the frosted door, then the dilemma laid out evenly across the comma, neither option favored. |
| 162 | 시스템 | Qwen 목소리 A | 냉동창고 물자를 챙기면 밤을 오래 버틸 수 있다. 대신 발자국도 그만큼 또렷하게 남는다. | Practical benefit first, steady, then the trade-off with a slight lowering on the clearer footprints, closing plain. |

### 물 위의 거래 `EV_CH02_BLACKMARKET`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 163 | 내레이션 | Qwen 목소리 A | 정노아는 젖은 장부 위에 검역패스를 올려놓는다. | Deliberate and watchful, the placing of the pass described slowly, as if the room has gone still for the deal. Speak a little slower than normal. |
| 164 | 내레이션 | Qwen 목소리 A | 천막 뒤 보급 상자는 잠겨 있지 않지만 모두가 보고 있다. | Even start on the unlocked crate, then a quiet tightening on the turn, ending with a sense of many eyes watching. |
| 165 | 정노아 | CosyVoice3 | 돈은 젖으면 끝이야. 약속은 마르지도 않고. | 어조 **wry** → 请用带着冷笑、嘲讽的语气说一句话。 · 참고: A relaxed merchant's aphorism: the first sentence dismissive of money, the second dry and knowing, cut off short with easy confidence. |
| 166 | 정노아 | CosyVoice3 | 훔쳐 가도 돼. 다음 물길에서 네 얼굴값으로 받으면 되니까. | 어조 **threat** → 请用低沉、带有威胁的语气慢慢地说一句话。 · 참고: Easygoing permission on the surface, then a lower casual threat in the second sentence, unbothered and clipped. |
| 167 | 백도형 | CosyVoice3 | 문이 닫혔으니까, 저는 열쇠를 판 거고요. | 어조 **defensive** → 请用辩解、不服气的语气说一句话。 · 참고: Quick and slippery, a smooth justification rolling past the comma, the ending trailing and noncommittal as if the matter were obvious. |
| 168 | 백도형 | CosyVoice3 | 그게 죄라면 문을 만든 쪽부터 물으시죠. | 어조 **defensive** → 请用辩解、不服气的语气说一句话。 · 참고: Polite on the surface but evasive, a fast deflecting rhythm, the end left loose and drifting rather than closed. |
| 169 | 정노아 | CosyVoice3 | 문 만든 쪽은 나중에 따지고, 오늘 네가 판 이름부터 내놔. 장부 보면 다 나와. | 어조 **held_anger** → 请用压抑着愤怒的语气说一句话。 · 참고: Unhurried but hardening, setting the excuse aside, then a clipped demand with contained anger, and a flat final sentence that ends it. |
| 170 | 시스템 | Qwen 목소리 A | 다음에 이 시장에 오면, 여기서 어떻게 거래했는지 다들 얼굴 보고 떠올린다. | Measured consequence, steady up to the comma, then the market's long memory delivered quietly and evenly. |

### 선착장의 거래 `EV_CH02_PIER_BARGAIN`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 171 | 내레이션 | Qwen 목소리 A | 폐선착장에는 작은 보트 한 척만 떠 있고, 육로 표지판은 물속으로 반쯤 잠겼다. | Quiet harbor scene, the lone boat noted plainly, a pause at the comma, then the half-sunken sign in a lower, bleaker register. |
| 172 | 서진서 | CosyVoice3 | 보트는 공짜가 아니야. | 어조 **dry** → 请用平淡、干巴巴的语气说一句话。 · 참고: Blunt and short, a flat delivery with no persuasion at all, the price implied in a curt final syllable. |
| 173 | 서진서 | CosyVoice3 | 육로는 돈 대신 네 몸으로 값을 치르게 돼. | 어조 **grave** → 请用沉重、严肃的语气慢慢地说一句话。 · 참고: Low and matter-of-fact, the overland alternative stated without sympathy, a slight weight on paying with the body, closing curt. |
| 174 | 서진서 | CosyVoice3 | 도장 없는 사람은 원래 안 태워. 너희를 태우면 그 값은 내 장부에 달리는 거야. | 어조 **firm** → 请用坚定、克制的语气说一句话。 · 참고: Gruff explanation: the rule stated short, then the second sentence steady and transactional, naming his own risk without complaint. |
| 175 | 서진서 | CosyVoice3 | 그러니 육로로 가도 원망 안 해. 내 장부에 안 남을 뿐이지. | 어조 **dry** → 请用平淡、干巴巴的语气说一句话。 · 참고: Shrugging indifference, even and brief, then a clipped tag about his ledger that closes the negotiation without warmth. |
| 176 | 시스템 | Qwen 목소리 A | 어느 길로 가든 수로 지도 한 장은 받는다. 치르는 값만 다르다. | Even reassurance in the first sentence, then a short plain second line weighing only the different costs. |
| 177 | 시스템 | Qwen 목소리 A | 설비만 끊긴 위조망은 선착장 경비가 닫아 버렸다. 백도형은 출입표를 뺏기고 철문 밖으로 쫓겨났다. 다시는 못 들어온다. | Brisk factual report of the shutdown, then the expulsion told plainly, and the last short sentence lowered into quiet finality. |

### 청음 `EV_CH02_SLUICE_BOSS`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 178 | 내레이션 | Qwen 목소리 A | 제어반 앞에 수문 포낭체, 청음이 버티고 선다. 물속 진동으로 이쪽 움직임을 읽는다. | Low and tense, naming the creature with a held beat at the comma, then the second sentence quieter, an eerie sense of being sensed. Speak a little slower than normal. |
| 179 | 내레이션 | Qwen 목소리 A | 열린 수문과 잠긴 수문이 서로 다른 소리로 울린다. | Listening closely, evenly balanced between the open and closed gates, tension kept underneath a quiet steady delivery. Speak a little slower than normal. |
| 180 | 정노아 | CosyVoice3 | 저건 물소리로 우리 위치를 읽어. | 어조 **hushed** → 请用压低声音、小声地说一句话。 · 참고: Dropped low and quick, his easy rhythm tightened, a warning shared under the breath, closing clipped. |
| 181 | 정노아 | CosyVoice3 | 끝나면 바로 문이야. 열든 잠그든, 물은 안 기다려. | 어조 **urgent** → 请用急促、紧迫的语气说一句话。 · 참고: Practical and quick: the plan stated in a clipped first sentence, then a short pause at the comma and a firm reminder that time is short. |
| 182 | 윤해인 | CosyVoice3 | 문을 열면 뒤쪽 천막에 찬 물이 먼저 빠져. 잠그면 우리가 먼저 나가고. | 어조 **tense** → 请用紧张、屏住呼吸的语气说一句话。 · 참고: Rapidly weighing the trade-off, flat and precise on opening the gate, the second option shorter and heavier, ending unresolved. |
| 183 | 윤해인 | CosyVoice3 | 뒤쪽에 몇 명인지 알고 나서 정할래. 싸우는 동안 세어 줘. | 어조 **firm** → 请用坚定、克制的语气说一句话。 · 참고: Decisive but humane, refusing to choose blind, then a quick low request to count during the fight, steady and flat. |
| 184 | 시스템 | Qwen 목소리 A | 물이 빠지고 접근선이 열려야, 여기서 나갈 수 있다. | Objective stated with restrained tension, a hold at the comma, the exit condition closing low and clear. |

### 수로를 나서며 `EV_CH02_EXTRACTION`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 185 | 내레이션 | Qwen 목소리 A | 동작 쪽 암거에 닿자, 검은 물이 발목 아래로 빠진다. | A gradual release in the voice as the culvert is reached, a slight pause at the comma, then the receding water told with quiet ease. Speak a little slower than normal. |
| 186 | 내레이션 | Qwen 목소리 A | 정노아는 중계배터리 1개를, 서진서는 수로 지도 1장을 방수포 위에 놓는다. | Careful inventory narration, each item placed with a deliberate rhythm, the comma separating the two hands evenly. Speak a little slower than normal. |
| 187 | 내레이션 | Qwen 목소리 A | 강민재는 여기까지였다. 원고와 함께 여의도 기록국으로 가는 배에 태워 보냈다. 그는 끝까지 말없이 손만 들어 보였다. | A quiet parting: the first sentence lowered and final, the second gentle and plain, the last slow and tender, ending in restrained sadness. Speak a little slower than normal. |
| 188 | 정노아 | CosyVoice3 | 누구와 거래했는지는 다음 시장에서도 따라와. | 어조 **dry** → 请用平淡、干巴巴的语气说一句话。 · 참고: Laid-back warning about reputation following you to the next market, steady and easy, closing clipped with a knowing edge. |
| 189 | 정노아 | CosyVoice3 | 어느 문을 닫았는지는, 그 뒤에 남은 사람들이 안 잊어. | 어조 **grave** → 请用沉重、严肃的语气慢慢地说一句话。 · 참고: More serious now, a slower pause at the comma, then the memory of those left behind stated quietly and firmly. |
| 190 | 서진서 | CosyVoice3 | 보트 값 낸 쪽이든 육로로 돈 쪽이든, 물길에선 다 티가 나. | 어조 **dry** → 请用平淡、干巴巴的语气说一句话。 · 참고: Blunt observation listing both choices curtly, a short pause at the comma, then a flat verdict that everything shows on the water. |
| 191 | 서진서 | CosyVoice3 | 내 배는 떠나. 그래도 오늘 닫은 수문이랑 남은 사람 이름은 장부에 적어 둔다. | 어조 **resolved** → 请用下定决心的语气坚定地说一句话。 · 참고: Curt departure note, then a quieter stubborn turn, promising to keep the gate and the names in his ledger with gruff, understated decency. |
| 192 | 윤해인 | CosyVoice3 | 수문이랑 거래 영수증은 챙겼어. 다음엔 누가 길값을 냈는지 안 숨길게. | 어조 **earnest** → 请用认真、诚恳的语气说一句话。 · 참고: Plain report of the receipts kept, then a measured, sincere promise in the second sentence, closing flat without flourish. |
| 193 | 정노아 | CosyVoice3 | 좋아. 다음 시장에서는 그 장부부터 펼치자. 길값은 그다음이고. | 어조 **casual** → 请用轻松、漫不经心的语气说一句话。 · 참고: Easy acceptance, then a relaxed plan for the next market, the final tag dropped casually with a hint of respect. |
| 194 | 시스템 | Qwen 목소리 A | 봉인하고 나면 다시 돌아올 수 없다. 수로가 등 뒤에서 닫힌다. | Chapter-closing finality: the first sentence measured and still, the second slower and lower, like a door quietly shutting. Speak a little slower than normal. |

### 수로 정찰 `EV_CH02_ALLEY_SCOUT`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 195 | 내레이션 | Qwen 목소리 A | 상자 몇 개가 골목 어귀에서 반쯤 잠긴 채 떠 있다. 물살에 밀려 천천히 안쪽으로 들어간다. | Observant and drifting, matching the slow current, the half-sunken crates described gently and without urgency. Speak a little slower than normal. |
| 196 | 내레이션 | Qwen 목소리 A | 상자를 하나 더 건지면 배에 앉을 자리가 하나 줄어든다. | Simple arithmetic delivered quietly, the cost of taking more landing softly on the lost seat in the boat. |
| 197 | 시스템 | Qwen 목소리 A | 수문 아래 울림이 발밑까지 올라온다. 시장 입구 물이 어느 골목으로 빠지는지 보면, 그쪽이 나갈 길이다. | A subtle tremor of attention on the rumble underfoot, then a clear practical hint, a pause at the comma, ending with a calm pointer. |

### 수몰 골목 매복 `EV_CH02_WATERLOGGED_AMBUSH`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 198 | 내레이션 | Qwen 목소리 A | 천막 사이가 좁아서 둘이 나란히 못 지나간다. 물 때문에 작은 소리도 크게 울린다. | Low and constrained, describing the tight passage, then softer still on the echoing water, as if keeping one's own voice down. |
| 199 | 시스템 | Qwen 목소리 A | 천막 사이를 몸을 낮춰 지나가면 물이 흔적을 지워 준다. 대신 물이 한 번 튀면, 그 소리가 천막촌 끝까지 간다. | Reassuring first sentence, then a turn into quiet caution, a pause at the comma, the splash's reach delivered low and wary. |

### 배수문 점검 `EV_CH02_SLUICE_DIAGNOSTIC`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 200 | 내레이션 | Qwen 목소리 A | 제어반 계기가 셋 중 둘만 살아 있다. 남은 하나는 바늘이 끝까지 넘어가 있다. | Methodical check of the gauges, then a slight drop in tone on the pinned needle, quiet concern beneath the facts. |
| 201 | 시스템 | Qwen 목소리 A | 설비를 살리면 문이 열린다. 그 소리에 잠잠하던 것들도 깨어난다. | Plain positive outcome first, then the second sentence lowered into a restrained warning, closing ominous but calm. |

### 수문 잠금 `EV_CH02_WATERLOCK`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 202 | 내레이션 | Qwen 목소리 A | 수문 잠금대가 반쯤 내려온 채 굳었다. 그 아래로 물이 빠르게 빠져나간다. | Steady on the jammed lock bar, then a slightly quicker second sentence carrying the rushing water, controlled tension throughout. |
| 203 | 시스템 | Qwen 목소리 A | 젖은 천막이 잠깐 흔들림을 멈춘다. 발목을 감는 물살 속에서, 손에 든 것부터 다시 센다. | A brief lull captured softly, then grounded and methodical through the second sentence, recounting what is in hand with calm focus. Speak a little slower than normal. |

### 떠도는 냉동 팔레트 `EV_CH02_CHANNEL_CLEAR`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 204 | 내레이션 | Qwen 목소리 A | 통로를 막은 냉동 팔레트가 물에 떠서 조금씩 돌아간다. | Observant, the slow rotation of the pallet mirrored in a patient delivery, describing the obstacle without urgency. Speak a little slower than normal. |
| 205 | 시스템 | Qwen 목소리 A | 냉동창고에서 건진 보급품으로 조금 더 버틸 수 있다. 대신 오래 머문 만큼 흔적이 남는다. | Modest gain stated plainly, then the familiar trade-off delivered dryly, lower and unhurried at the close. |

### 수중 매복 `EV_CH02_SUBMERGED_AMBUSH`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 206 | 내레이션 | Qwen 목소리 A | 잠긴 문 손잡이 아래로 기포가 일정한 간격으로 올라온다. | Hushed attention on the rising bubbles, evenly paced like their interval, an unspoken menace underneath. Speak a little slower than normal. |
| 207 | 내레이션 | Qwen 목소리 A | 천막촌 사이로 수면이 낮게 일렁인다. 물결이 갈라지는 쪽을 보면, 다음에 빠질 길이 보인다. | Quiet reading of the water surface, then a calm practical insight in the second sentence, a pause at the comma, closing steady. |
| 208 | 시스템 | Qwen 목소리 A | 물에 잠긴 천막 사이를 조용히 지나가면 뒤쫓는 게 없다. 대신 일으킨 물결은 한참 뒤까지 퍼진다. | Measured reassurance, then the conjunction turns it into a quiet cost, the spreading ripples given a slow trailing close. |

### 젖은 부두 신호등 `EV_CH02_PIER_SIGNAL`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 209 | 내레이션 | Qwen 목소리 A | 부두 신호등 전구 셋 중 하나만 남았다. 그것도 젖어 있다. | Counting down to the last bulb evenly, then the short second sentence flat and deflated, a dry understatement. |
| 210 | 시스템 | Qwen 목소리 A | 폐선착장에 불 하나를 살린다. 길은 보이지만, 주변에서도 이쪽이 보인다. | Small accomplishment in the first sentence, then a balanced turn at the comma into exposure, ending wary and low. |

### 수문 탈출 `EV_CH02_SLICE_ESCAPE`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 211 | 내레이션 | Qwen 목소리 A | 암거 끝에서 물이 두 방향으로 갈린다. 한쪽은 넓고 한쪽은 빠르다. | Clear, level description of the fork, then the two options given parallel, evenly weighted rhythm, closing open. |

### 침수 순찰 `EV_CH02_FLOOD_AMBUSH`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 212 | 내레이션 | Qwen 목소리 A | 검은 물 위로 순찰체의 어깨가 솟는다. 발목까지 물에 잠긴 채 첫 싸움이 시작된다. | Quiet dread as the shoulder breaks the surface, then a steadier, grim second sentence marking the first fight, tense without volume. |
| 213 | 윤해인 | CosyVoice3 | 길게 싸우지 마. | 어조 **command** → 请用果断、命令的语气说一句话。 · 참고: A short low instruction in the middle of a fight, clipped and calm under pressure, closing flat. |
| 214 | 윤해인 | CosyVoice3 | 밀어내고 시장 안쪽에서 누구를 먼저 볼지 정하자. | 어조 **resolved** → 请用下定决心的语气坚定地说一句话。 · 참고: Following on steadily, focusing beyond the fight to who comes first, measured and practical, ending level with quiet determination. |
| 215 | 시스템 | Qwen 목소리 A | 순찰을 물리치면 물길은 곧장 썩은 시장 입구로 이어진다. | Straightforward objective at an even pace, a slight forward lean toward the market entrance at the end. |

### 배수 제어 `EV_CH02_DRAINAGE_CTRL`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 216 | 내레이션 | Qwen 목소리 A | 배수 제어실 수위계 바늘이 빨간 눈금 사이를 오락가락한다. | Close, watchful description of the wavering needle, a steady voice with a faint nervous undercurrent. |
| 217 | 윤해인 | CosyVoice3 | 열면 길은 넓어지고 물살도 세져. | 어조 **calm** → 请用冷静、低沉的语气说一句话。 · 참고: Neutral weighing aloud, the wider path and the stronger current given equal flat weight, closing plainly. |
| 218 | 윤해인 | CosyVoice3 | 잠그면 안전해지지만 뒤쪽 사람들은 더 기다려야 해. | 어조 **worried** → 请用担忧、不安的语气说一句话。 · 참고: Mirrors the previous line, then softens and lowers on the people kept waiting behind, a muted concern at the end. |
| 219 | 시스템 | Qwen 목소리 A | 제어반에 남긴 손자국은, 다음에 이 문을 여는 사람이 보게 된다. | Quiet observation with a held pause at the comma, then the future witness to these handprints noted plainly and soberly. |

### 바지선 응급수리 `EV_CH02_BARGE_REPAIR`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 220 | 내레이션 | Qwen 목소리 A | 바지선 선체에 손바닥만 한 구멍이 났다. 물은 생각보다 빨리 들어온다. | Plain damage report, then a quickening tension in the second sentence as the water enters faster than expected. |
| 221 | 내레이션 | Qwen 목소리 A | 구멍을 막는 동안 골목 입구의 물이 한 뼘 더 올라왔다. | Effortful, time-aware delivery, quiet concern growing toward the hand-span rise of the water at the end. |
| 222 | 시스템 | Qwen 목소리 A | 폐선착장 너머, 수문 아래쪽에서 울림이 희미하게 돌아왔다. 손댈 수 있는 배는 이제 한 척뿐이었다. | Distant and hushed on the faint echo, a pause at the comma, then the last remaining boat stated slowly with sober finality. Speak a little slower than normal. |

### 암거 수위선 `EV_CH02_EXTRACTION_PREP`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 223 | 내레이션 | Qwen 목소리 A | 암거 벽에 지난 수위가 세 줄로 남았다. 지금 물은 가장 위 줄 아래다. | Reading the old water marks evenly, then the second sentence quieter and more pointed, the danger implied by how close the water is. |
| 224 | 시스템 | Qwen 목소리 A | 부표의 빨간 불빛이 물살에 흔들린다. 암거 안으로 되돌아오는 물의 간격을 세면서, 빠져나갈 때를 잰다. | Still and observant on the red buoy light, then patient counting in the second sentence, a pause at the comma, closing focused. Speak a little slower than normal. |

### 수로 점검 `EV_CH02_WATERWAY_CHECK`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 225 | 내레이션 | Qwen 목소리 A | 수로 점검구 뚜껑이 열린 채 물살에 부딪히고 있다. | Plain observation, steady and unhurried, with a faint rhythm like the lid knocking in the current. |
| 226 | 내레이션 | Qwen 목소리 A | 방수포 위에 펼칠 자리는 넓지 않다. 두고 갈 것부터 정해야 한다. | Practical constraint stated simply, then a quieter, resigned second sentence about choosing what to abandon first. |
| 227 | 시스템 | Qwen 목소리 A | 천막이 다시 흔들렸다. 물 위에서는 발소리가 멀리까지 번졌다. | A short alert first sentence, then the spreading footsteps described slower and lower, with lingering unease. |

### 통제실 측문 `EV_CH02_GATE_ASSAULT`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 228 | 내레이션 | Qwen 목소리 A | 통제실 측문 유리에 안쪽에서 붙인 종이가 보인다. 무엇이 적혔는지는 젖어서 읽히지 않는다. | Curious, investigative attention on the paper behind the glass, then a slight frustration as the second sentence admits it cannot be read. |

### 수몰시장 잔해 `EV_CH02_MARKET_LOCKDOWN`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 229 | 내레이션 | Qwen 목소리 A | 무너진 좌판 때문에 통로가 반으로 좁아졌다. 건너편에는 아직 물건이 있다. | Even description of the narrowed aisle, then a small lift of interest on the goods still waiting beyond, understated. |
| 230 | 내레이션 | Qwen 목소리 A | 상자를 오래 안고 있을수록, 배를 붙잡는 손이 늦어진다. | Quiet practical wisdom, a beat at the comma, then the slower hand on the boat delivered with sober weight. |

### 냉동창고 봉인 `EV_CH02_COLD_SEAL`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 231 | 내레이션 | Qwen 목소리 A | 봉인 테이프가 문틀에서 반쯤 떨어져 얼어붙었다. | Cold, still observation of the frozen tape, slow and spare, noting the broken seal without alarm. Speak a little slower than normal. |
| 232 | 내레이션 | Qwen 목소리 A | 보급품이 있으면 더 버틸 수 있다. 대신 성에 위에 머문 자리가 그대로 찍힌다. | Mild encouragement, then the trade-off on the conjunction, the marks left in the frost noted with a dry, lowered close. |
| 233 | 시스템 | Qwen 목소리 A | 냉동창고 보급품을 나눠 챙긴다. 손은 든든한데, 주변은 그만큼 덜 조용해진다. | Practical sharing out of supplies, a small satisfaction on full hands, then a pause at the comma and a tired note on the lost quiet. |

### 폐선착장 매복 `EV_CH02_PIER_AMBUSH`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 234 | 내레이션 | Qwen 목소리 A | 시야 가장자리, 폐선착장 끝에서 그림자가 몸을 일으킨다. | Low, sudden awareness at the edge of sight, a pause at the comma, the rising shadow drawn out with quiet menace. Speak a little slower than normal. |
| 235 | 내레이션 | Qwen 목소리 A | 계류줄이 하나씩 팽팽해진다. 무언가 그 줄을 따라 오고 있다. | Building tension rope by rope, then the second sentence colder and more hushed, the approaching danger left unnamed. Speak a little slower than normal. |
| 236 | 시스템 | Qwen 목소리 A | 폐선착장 다리는 살살 밟으면 건널 수 있다. 널빤지를 크게 울리면, 물 밑에서 먼저 반응이 온다. | Soft practical guidance for crossing, then a lower warning after the comma, keeping the voice careful and quiet. |

### 배수문 제어반 `EV_CH02_SLUICE_OVERRIDE`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 237 | 내레이션 | Qwen 목소리 A | 키 재설정 화면에 앞서 쓰던 사람 번호가 아직 떠 있다. | Investigative and faintly uneasy, noticing the previous user's number, the end lingering on the trace left behind. |
| 238 | 내레이션 | Qwen 목소리 A | 배수문 키 옆에 분필 화살표 두 개가 그려져 있다. 서로 반대쪽을 가리킨다. | Observant, plainly noting the two chalk arrows, then a dry understated second sentence on their contradiction. |
| 239 | 시스템 | Qwen 목소리 A | 사람들이 샛강 배수문 통제실 구석으로 모여들었다. 서지훈은 젖은 천막 사이에서 숨을 고르며, 아직 안 닫힌 수문 하나를 찾았다. | Steady scene-setting of the gathering crowd, then quieter and focused on the survivor catching breath, a pause at the comma, ending on a small discovery. |

### 수위 표시봉 `EV_CH02_TIDE_SCAN`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 240 | 내레이션 | Qwen 목소리 A | 수위 표시봉이 물속에서 흔들린다. 물이 벌써 눈금 끝을 넘어섰다. | Observing the swaying gauge evenly, then a worried tightening in the second sentence as the water passes the end of the scale. |
| 241 | 내레이션 | Qwen 목소리 A | 수몰시장 입구의 불빛이 한 번 더 깜빡인다. 물이 오를 때마다 그렇다. | Quiet noting of the flicker at the entrance, then a calm explanatory second sentence linking it to the rising water. |

### 침수 매복 `EV_CH02_DROWNED_AMBUSH`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 242 | 내레이션 | Qwen 목소리 A | 부교 판자가 하나씩 들리며 그 아래가 드러난다. | Slow, mounting suspense as the planks lift one by one, the reveal of what lies beneath left hanging at the end. Speak a little slower than normal. |
| 243 | 내레이션 | Qwen 목소리 A | 폐선착장 수면이 낮게 일렁인다. 물이 빠지는 쪽, 도크 바깥 계단으로 먼저 빠질 수 있다. | Low watchful first sentence, then a practical escape route in the second, a pause at the comma, delivered calmly. |
| 244 | 시스템 | Qwen 목소리 A | 부교를 방패로 쓰면 소리는 줄지만, 널빤지가 더 빨리 삭는다. 그 대가는 다음에 건널 사람이 치른다. | Even trade-off through the comma, then the second sentence slower and soberly weighted on who will pay the price. |

### 수몰시장 뒤편 `EV_CH02_MARKET_BACKALLEY`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 245 | 내레이션 | Qwen 목소리 A | 시장 뒤편 배수로에서 수문 울림이 올라온다. 물이 빠지는 쪽 골목으로 먼저 빠질 수 있다. | Attentive to the rumble rising from the drain, then a steady practical hint about the exit in the second sentence, unhurried. |
| 246 | 내레이션 | Qwen 목소리 A | 뒤편 골목은 앞보다 물이 낮다. 대신 나가는 문이 하나뿐이다. | Mild relief on the lower water, then a cautious turn toward the single exit, closing narrow and wary. |
| 247 | 내레이션 | Qwen 목소리 A | 남길 짐을 고르는 동안 출구 쪽 물소리가 조금씩 낮아진다. 물이 빠져 있는 동안만 지나갈 수 있다. | Quiet sorting rhythm, attention drifting to the falling water, then the narrow window of passage stated firmly and low. |
| 248 | 시스템 | Qwen 목소리 A | 수몰시장 입구의 공기가 무거워졌다. 검은 물이 발목까지 차올랐다. | Heavy atmospheric note: the first sentence weighted and still, the second slow and low as the black water rises. Speak a little slower than normal. |

### 다시 들어간 뒷골목 `EV_CH02_MARKET_BACKALLEY_LOOP`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 249 | 내레이션 | Qwen 목소리 A | 같은 자리를 두 번째 지난다. 처음에 못 본 것이 아직 거기 있다. | Familiar ground noted with dry calm, then a small sharpening of attention on what was missed the first time. |
| 250 | 내레이션 | Qwen 목소리 A | 필요한 걸 챙겨 넣는 사이, 반사체가 조금씩 이쪽으로 고개를 돌린다. | Busy and focused at first, a pause at the comma, then a slow chill creeping in as the creature turns its head. |
| 251 | 시스템 | Qwen 목소리 A | 젖은 천막 아래에서 챙긴 만큼 가방이 무거워진다. 물속 발자국은 지워지지 않는다. | The plain weight of the haul first, then the second sentence lower and final about the footprints that remain in the water. |

### 냉각로 탐색 `EV_CH02_COLD_CRAWL`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 252 | 내레이션 | Qwen 목소리 A | 냉동창고 통로에 낀 성에가 숨만 쉬어도 떨린다. 냉각기 뒤쪽 하역문, 거기가 세 번째 출구다. | Barely breathing, delicate on the trembling frost, then a quiet discovery of the third exit, a short pause at the comma. |
| 253 | 내레이션 | Qwen 목소리 A | 냉각로 안쪽으로 사람 하나가 기어 들어갈 틈이 있다. | Measured, assessing the narrow gap in the cooling duct, a matter-of-fact tone with a faint hint of reluctance. |

### 백도형의 위조 장부 `EV_CH02_BLACKMARKET_LEDGER`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 254 | 내레이션 | Qwen 목소리 A | 장부는 젖었는데 잉크가 번지지 않았다. 물에 젖지 않는 종이를 쓴 것이다. | Puzzled observation of the unsmudged ink first, then a cool deduction in the second sentence, quiet and pointed. |
| 255 | 내레이션 | Qwen 목소리 A | 천막 안 등불이 하나 꺼졌다. 장부 넘기는 소리만 남았다. | A soft dimming in the voice with the lamp, then near-hushed on the turning pages, stillness at the end. Speak a little slower than normal. |
| 256 | 내레이션 | Qwen 목소리 A | 탈출선 자리는 넓지 않다. 장부에 적힌 이름은 그보다 많다. | Plain constraint first, then a heavier, quieter second sentence, the arithmetic of who can be saved left aching. Speak a little slower than normal. |
| 257 | 정노아 | CosyVoice3 | 거래는 말보다 빠르게 새어 나가. 발자국부터 지워. | 어조 **firm** → 请用坚定、克制的语气说一句话。 · 참고: Relaxed wisdom tightening into an instruction: the first sentence low and knowing, the second clipped and practical. |
| 258 | 백도형 | CosyVoice3 | 저야 사람들한테 희망을 팔았을 뿐이죠. | 어조 **defensive** → 请用辩解、不服气的语气说一句话。 · 참고: Light and quick, a polite self-excuse in a slippery tone, the ending trailing off as if it were harmless. |
| 259 | 백도형 | CosyVoice3 | 판매 불가 표시는… 제가 만든 게 아니거든요. | 어조 **defensive** → 请用辩解、不服气的语气说一句话。 · 참고: Hesitates on the trailing pause, then speeds into a smooth denial, the close sliding away unresolved. |
| 260 | 윤해인 | CosyVoice3 | 장부를 공개하면 위조망도, 피해자 이름도 다 드러나. 뭘 가릴지부터 정해. | 어조 **grave** → 请用沉重、严肃的语气慢慢地说一句话。 · 참고: Weighing both consequences flatly through the commas, then a short firm directive, sober and unadorned. |
| 261 | 정노아 | CosyVoice3 | 만든 사람이 따로 있어도 판 사람은 여기 있지. 장부는 가져가고 네 위조망은 여기서 끝내. | 어조 **held_anger** → 请用压抑着愤怒的语气说一句话。 · 참고: Calm logic delivered pointedly, the first sentence dry, then the verdict lower and harder, contained anger closing clipped. |
| 262 | 시스템 | Qwen 목소리 A | 천막이 다시 흔들렸다. 장부를 넘기는 소리가 천막 서너 채를 건너갔다. | A short sentence noting the shaking tent, then the carrying sound of turning pages traced softly across the camp, uneasy. |

### 부두 엔진 점검 `EV_CH02_PIER_ENGINE`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 263 | 내레이션 | Qwen 목소리 A | 엔진 덮개가 열린 채 부품 몇 개가 갑판에 놓여 있다. 누가 고치다 말았다. | Observant inventory of the open engine and scattered parts, then a short dry deduction in the second sentence. |
| 264 | 내레이션 | Qwen 목소리 A | 시동을 걸어 보면 소리가 난다. 걸지 않으면 이 배가 움직이는지 알 수 없다. | Even framing of the dilemma, both sentences balanced, the second slightly uncertain at its close. |
| 265 | 시스템 | Qwen 목소리 A | 엔진이 도는 소리는 부두 끝까지 간다. 배가 움직이는 만큼 이쪽 위치도 함께 알려진다. | Measured warning about the engine noise carrying, then a steady matched trade-off, closing low and plain. |

### 배수문 방벽 `EV_CH02_SLUICE_PREP`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 266 | 내레이션 | Qwen 목소리 A | 방벽 자재가 벽에 기대어 있다. 세우려면 두 사람이 필요하다. | Plain observation of the leaning barrier panels, then a practical note in the second sentence, simple and level. |
| 267 | 내레이션 | Qwen 목소리 A | 방벽 아래 모래주머니가 반쯤 쓸려 나갔다. 손보지 않으면 다음 물살에 넘어간다. | Inspecting the washed-out sandbags evenly, then a firmer, concerned warning in the second sentence about the next surge. |
| 268 | 내레이션 | Qwen 목소리 A | 방벽 너머에서 물이 한 번씩 문을 민다. 그때마다 경첩이 삐걱거린다. | Slow rhythmic menace mirroring the pushes of the water, a low tense delivery listening to the creaking hinges. Speak a little slower than normal. |
| 269 | 시스템 | Qwen 목소리 A | 배수문이 조금 열리자 물비린내가 확 빠져나갔다. 서지훈은 젖은 천막 사이에서 숨을 고르며 남은 시간을 쟀다. | A brief release as the gate opens and the smell rushes out, then a calm focused second sentence on the survivor measuring the time left. |

### 무릎까지 찬 검은 물 `EV_CH02_ENTRY_OUTCOME_GO`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 270 | 내레이션 | Qwen 목소리 A | 사다리를 타고 검은 수로로 내려섰다. 물은 무릎까지 왔고 기름 냄새가 목에 걸렸다. | Steady descent narrated plainly, then the second sentence more physical and close, the oil smell given a quiet grimness. |
| 271 | 내레이션 | Qwen 목소리 A | 순찰 불빛이 지나간 뒤 첫 수색 지점을 골랐다. 옷에 밴 기름 냄새는 나중에 씻어야 한다. | Careful timing in the first sentence, then a dry, almost wry practical aside about washing the smell out later. |

### 먼저 센 열한 명 `EV_CH02_ENTRY_OUTCOME_WRITER`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 272 | 내레이션 | Qwen 목소리 A | 강민재를 앞세워, 입구에 선 사람들 수부터 셌다. 열한 명이었다. | Careful and humane, a pause at the comma, then the count landing quietly with weight on the number eleven. Speak a little slower than normal. |
| 273 | 내레이션 | Qwen 목소리 A | 물건은 그다음에 봤다. 사람부터 먼저 센 걸, 그 사람들도 다 봤다. | Plain priority stated, then a gentle warmth in the second sentence as the people noticed, restrained and unsentimental. |

### 수로까지 이어진 방송 `EV_CH02_ENTRY_OUTCOME_BROADCAST`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 274 | 내레이션 | Qwen 목소리 A | 증폭기를 검문 회선에 물렸다. 옥상에서 끊지 않고 둔 방송이 수로 안까지 들려왔다. | Practical connection first, then a quiet wonder as the uncut broadcast reaches into the waterway, restrained. |
| 275 | 내레이션 | Qwen 목소리 A | 젖은 벽에 부딪혀 소리가 두 배로 울렸다. 그 소리는 밖에서도 들렸다. | The doubled echo described evenly, then the second sentence lower, a sober note that it was heard outside as well. |

### 무너뜨린 매복선 `EV_CH02_WATERLOGGED_AMBUSH_OUTCOME_CLEAR`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 276 | 내레이션 | Qwen 목소리 A | 천막 지지대를 걷어내자, 숨어 있던 놈들이 한쪽으로 무너졌다. 천막 주인들이 그걸 다 봤다. | Brisk account of the collapse, a pause at the comma, then measured awareness that the tent owners witnessed everything. |
| 277 | 내레이션 | Qwen 목소리 A | 무너진 지지대에 어깨가 눌렸다. 지하시장 사람들은 누가 그걸 걷어냈는지 기억한다. | Plain note of the pinned shoulder, then a quiet weight in the second sentence about the market's memory of who did it. |

### 크게 돈 물길 `EV_CH02_WATERLOGGED_AMBUSH_OUTCOME_DETOUR`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 278 | 내레이션 | Qwen 목소리 A | 천막촌을 크게 돌아 물길로 빠졌다. 아무도 다치지 않았다. | Even account of the long detour, then a soft release in the short second sentence that nobody was hurt. |
| 279 | 내레이션 | Qwen 목소리 A | 멀리 돌아간 만큼 물속에 오래 있었다. 다리가 무거워졌고, 아래층 사람들이 길을 터 줬다. | Tired accounting of the long route, then the comma turns gently toward the people below who made way, a quiet warmth. Speak a little slower than normal. |

### 소리 없이 연 문 `EV_CH02_SUBMERGED_AMBUSH_OUTCOME_QUIET`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 280 | 내레이션 | Qwen 목소리 A | 잠긴 문을 소리 없이 열고, 안쪽부터 먼저 차지했다. 물속에서 손이 세 번 미끄러졌다. | Quiet controlled account of the silent entry, a pause at the comma, then the slipping hands recalled with tense restraint. |
| 281 | 내레이션 | Qwen 목소리 A | 갈비뼈 쪽이 오래 아팠다. 문정 물류 사람들이 그 문을 기억한다. | Low acknowledgment of lingering pain in the ribs, then a measured note that the logistics crew will remember that door. |

### 부숴 연 문 `EV_CH02_SUBMERGED_AMBUSH_OUTCOME_FORCE`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 282 | 내레이션 | Qwen 목소리 A | 문을 부수자 물이 한꺼번에 밀려 나갔다. 소리가 수로 전체를 훑고 지나갔다. | Brisk momentum on the breaking door and rushing water, then a slower sweep through the second sentence as the sound travels. Speak a little faster than normal. |
| 283 | 내레이션 | Qwen 목소리 A | 막고 있던 것들이 소리에 흩어졌다. 위층 사람들은 이런 방식을 알아본다. | Plain result first, then a dry knowing remark about the upper levels recognising this kind of approach. |

### 먼저 차지한 제어반 `EV_CH02_GATE_ASSAULT_OUTCOME_ASSAULT`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 284 | 내레이션 | Qwen 목소리 A | 측문을 부수고 제어반 앞을 먼저 차지했다. 수문 순번은 이쪽이 정하게 됐다. | Decisive account of taking the control panel, then a steady, slightly heavy note of acquired control in the second sentence. |
| 285 | 내레이션 | Qwen 목소리 A | 부순 문짝이 통제실 바닥에 남았다. 그 문으로 드나들던 건 지하시장 사람들이었다. | Quiet survey of the broken door on the floor, then a sober realization in the second sentence about whose door it was. Speak a little slower than normal. |

### 나눠 적은 순번 `EV_CH02_GATE_ASSAULT_OUTCOME_NEGOTIATE`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 286 | 내레이션 | Qwen 목소리 A | 제어반 앞에서 순번을 나눠 적었다. 세 번째 칸까지 양쪽 이름이 섞였다. | Patient, measured account of writing the shared order, ending on the mixed names with quiet satisfaction. |
| 287 | 내레이션 | Qwen 목소리 A | 합의까지 시간이 걸렸고 그만큼 늦어졌다. 두 쪽 모두 그 종이를 갖고 있다. | Tired acknowledgment of the delay, then a steadier second sentence carrying the value of the paper both sides now hold. |

### 불 꺼진 선착장 `EV_CH02_PIER_AMBUSH_OUTCOME_DARK`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 288 | 내레이션 | Qwen 목소리 A | 선착장 조명을 끄고, 계류줄 뒤에서 매복한 놈들을 처리했다. 어둠 속에서 쇠붙이 소리가 여러 번 났다. | Low and controlled recounting of the fight in the dark, a pause at the comma, then the clanging metal remembered quietly. |
| 289 | 내레이션 | Qwen 목소리 A | 소리는 물 위로 멀리 퍼졌다. 거래할 길은 아직 막히지 않았다. | The spreading sound noted evenly, then a measured reassurance that the trading route is still open. |

### 불 켜 둔 선착장 `EV_CH02_PIER_AMBUSH_OUTCOME_LIT`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 290 | 내레이션 | Qwen 목소리 A | 조명을 켠 채로 선착장을 빠르게 훑었다. 상자 두 개를 열어 볼 시간이 있었다. | Quick, efficient narration of the lit sweep, then a small satisfaction on the time gained to open two crates, kept modest. Speak a little faster than normal. |
| 291 | 내레이션 | Qwen 목소리 A | 밝은 데서는 이쪽도 훤히 보였다. 팔에 긁힌 자국이 남았다. 상인들도 이쪽 얼굴을 봤다. | Plain exposure noted first, the scratch stated flatly, then the final sentence lower and pointed about faces being seen. |

### 방패로 세운 부교 `EV_CH02_DROWNED_AMBUSH_OUTCOME_PUSH`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 292 | 내레이션 | Qwen 목소리 A | 부서진 부교를 세워 방패로 삼고 밀어냈다. 판자가 두 번 쪼개졌다. | Effortful, forward-pressing narration of the shield push, then the short second sentence clipped and hard on the splintering planks. |
| 293 | 내레이션 | Qwen 목소리 A | 밀어낸 자리로 곧장 나아갔다. 정강이와 손목이 부교 모서리에 부딪혔다. | Steady forward motion, then the bruised shin and wrist listed plainly, no complaint, a tired close. |

### 조수를 기다린 두 시간 `EV_CH02_DROWNED_AMBUSH_OUTCOME_WAIT`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 294 | 내레이션 | Qwen 목소리 A | 물러서서 조수가 빠지기를 기다렸다. 두 시간 동안 아무 소리도 내지 않았다. | Patient and still, the waiting stretched in an unhurried delivery, the two silent hours given gentle weight. Speak a little slower than normal. |
| 295 | 내레이션 | Qwen 목소리 A | 기다리는 동안 다리 아래 사람들이 먼저 건넜다. 발은 무거워졌지만 아무도 잃지 않았다. | Quiet observation of others crossing first, then a tired turn into soft relief on the final clause that no one was lost. Speak a little slower than normal. |

## CH03

### 유리정원 진입 `EV_CH03_ENTRY`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 296 | 내레이션 | Qwen 목소리 A | 잠실 캐슬원. 깨진 외벽 너머로 위층 재배등과 지하 손전등이 번갈아 깜박인다. | Opens on the place name, set down plainly, then eases into the image of alternating lights, observant and low, letting the final blink settle quietly. Speak a little slower than normal. |
| 297 | 내레이션 | Qwen 목소리 A | 승강기 층수 표시는 0에 멈춰 있다. 경고음만 계속 울린다. | Flat report of the stalled floor counter, a short beat at the period, then the endless warning tone noted with quiet unease that stays contained. |
| 298 | 류세온 | CosyVoice3 | 한 건물인데, 위층과 아래층이 서로 남처럼 대합니다. | 어조 **cold_polite** → 请用冷淡、有礼貌的语气说一句话。 · 참고: Measured and polite, she states the oddity of one building split in two, a slight cool distance on the comparison, closing evenly in formal register. |
| 299 | 류세온 | CosyVoice3 | 처음에 말을 잘못 꺼내면, 축전기를 구해도 두 층을 함께 움직이지 못합니다. | 어조 **earnest** → 请用认真、诚恳的语气说一句话。 · 참고: Careful warning built through the conditional clause, pausing at the comma, then lands the consequence gently but unmistakably, keeping a courteous distance throughout. |
| 300 | 안보경 | CosyVoice3 | 같이 움직일 생각이면 위아래부터 가르지 마. 물과 전기는 줄 하나에서 나와. | 어조 **firm** → 请用坚定、克制的语气说一句话。 · 참고: Short and solid, an order not a plea; the first sentence cuts the split down, the second states the shared line as plain fact, closing low. |
| 301 | 류세온 | CosyVoice3 | 줄은 하나여도 책임은 나뉩니다. 어느 쪽을 먼저 끊을지 정하지 않으면, 결국 다 끊깁니다. | 어조 **cold_polite** → 请用冷淡、有礼貌的语气说一句话。 · 참고: Polite concession on the first clause, then turns cooler and more deliberate, laying out the cost step by step and settling the final word with quiet weight. |
| 302 | 시스템 | Qwen 목소리 A | 지하에서는 안보경이 이쪽을 믿을지부터 저울질한다. | Even, observant notice of someone weighing trust below, a slight lowering on the final verb as though watching from a distance. |
| 303 | 시스템 | Qwen 목소리 A | 지하에서 안보경을 처음 마주한다. 첫인상은 되돌릴 수 없다. | Factual first clause, small pause, then the second sentence drops lower and slower, stating that first impressions are permanent without dramatizing it. Speak a little slower than normal. |
| 304 | 내레이션 | Qwen 목소리 A | 수몰시장에서 기름천에 싸 온 배터리와 약품 때문에 가방이 무겁다. 그만큼 위로 오르는 걸음이 느려졌다. | Recalls the oil-wrapped batteries with plain weight, a brief pause at the period, then the slower climb is admitted as a dry, tired consequence. |
| 305 | 내레이션 | Qwen 목소리 A | 구조등만 보고 뛰어나온 탓에 상자는 확인하지 못했다. 가방은 가볍지만 손에 남은 것도 적다. | Quiet admission of the rushed escape, a slight regret entering at the second sentence, landing on how little is left in hand. |

### 안보경의 지하 `EV_CH03_BASEMENT_MEET`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 306 | 내레이션 | Qwen 목소리 A | 계단참에는 물 배급표와 환자 이름이 같은 테이프로 붙어 있다. | Observant and close, noticing ration slips and patient names under the same tape; let the shared tape land softly as the telling detail. Speak a little slower than normal. |
| 307 | 내레이션 | Qwen 목소리 A | 안보경은 빈 물통 두 개를 세워 남은 몫을 보여 준다. | Simple action described plainly, the two empty jugs given a small weight, ending quietly on what little remains. |
| 308 | 안보경 | CosyVoice3 | 충성 같은 거 필요 없어. 오늘 밤까지 버틸 순서, 그거면 돼. | 어조 **dry** → 请用平淡、干巴巴的语气说一句话。 · 참고: Brushes off loyalty in a blunt first sentence, then narrows down to what matters, tonight's order, closing short and practical. |
| 309 | 안보경 | CosyVoice3 | 어느 편도 안 든다는 말도 누구한테는 거절로 들리고. | 어조 **firm** → 请用坚定、克制的语气说一句话。 · 참고: Lower and more pointed, a practical warning that neutrality has a cost, trailing slightly on the final clause as she lets it sink in. |
| 310 | 시스템 | Qwen 목소리 A | 지하 대피소는 오늘 본 얼굴을 오래 기억한다. | Plain, unhurried notice that the shelter will remember faces; steady through, with a faint weight on the last words. Speak a little slower than normal. |

### 위로 오르는 길 `EV_CH03_VERTICAL_ROUTE`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 311 | 내레이션 | Qwen 목소리 A | 비상계단에는 유리 조각이 깔려 있다. 승강기 문은 손가락 하나 들어갈 만큼 벌어져 있다. | Survey tone, noting broken glass on the stairs, short pause, then the narrow elevator gap described with careful precision. |
| 312 | 내레이션 | Qwen 목소리 A | 외벽 난간은 멀쩡한데, 갈고리를 걸 데가 멀다. | Starts mildly reassured about the railing, then the turn at the comma tightens into a practical doubt about the distant anchor point. |
| 313 | 윤해인 | CosyVoice3 | 계단은 버틸 만하지만 조용하진 않아. | 어조 **dry** → 请用平淡、干巴巴的语气说一句话。 · 참고: Understated assessment, the stairs allowed as workable, then a flat caveat about noise, closed plainly without emphasis. |
| 314 | 윤해인 | CosyVoice3 | 갈고리 있어? 없으면 승강기를 다시 돌려야 하는데, 그건 소리가 커. | 어조 **casual** → 请用轻松、漫不经心的语气说一句话。 · 참고: Quick practical question about the hook, slight lift on it, then lays out the fallback evenly and ends on the noise with mild concern. |
| 315 | 시스템 | Qwen 목소리 A | 어느 길로 오르든, 올라가면 전력을 어느 층에 줄지 정해야 한다. | Neutral framing on the route clause, then a firmer lower register naming the real decision waiting upstairs about power. |

### 모델하우스 잔해 `EV_CH03_SHOWROOM_SWEEP`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 316 | 내레이션 | Qwen 목소리 A | 모델하우스 진열장 안에 아직 가격표가 붙어 있다. 유리는 안쪽에서 깨졌다. | Quietly observant, price tags noted almost wryly, then a small pause and the inward-broken glass delivered lower, letting its meaning settle. Speak a little slower than normal. |
| 317 | 내레이션 | Qwen 목소리 A | 배전반 하나에 아래층 조명과 위층 엘리베이터가 같이 연결돼 있다. 한쪽을 켜면 다른 쪽이 꺼진다. | Technical observation spoken plainly, the shared wiring explained evenly, then the final sentence lands with a measured, dry finality. |

### 전력 분배 `EV_CH03_POWER_ROUTING`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 318 | 내레이션 | Qwen 목소리 A | 발전실 축전기 잔량 표시가 세 칸 중 한 칸만 켜진다. | Single quiet reading of the gauge, steady and close, with a slight drop on one lit bar out of three. Speak a little slower than normal. |
| 319 | 윤해인 | CosyVoice3 | 한 번 올리면 다른 두 선은 바로 죽어. | 어조 **dry** → 请用平淡、干巴巴的语气说一句话。 · 참고: Flat statement of fact, no softening, the dying lines said plainly and closed with a clipped ending. |
| 320 | 윤해인 | CosyVoice3 | 누구한테 전기를 줬는지, 두 사람 다 알게 돼. | 어조 **worried** → 请用担忧、不安的语气说一句话。 · 참고: Same dry voice turning a little more serious, noting that both people will know, ending low and level. |
| 321 | 안보경 | CosyVoice3 | 회로는 거짓말을 안 해. 위를 켜면 아래가 꺼져. 반대도 같고. | 어조 **firm** → 请用坚定、克制的语气说一句话。 · 참고: Blunt certainty about the circuit, short sentences each closed hard, the last fragment tossed off as obvious. |
| 322 | 안보경 | CosyVoice3 | 엘리베이터 전원을 올리면 소리도 같이 올라가. | 어조 **worried** → 请用担忧、不安的语气说一句话。 · 참고: Practical warning, plain on the power clause, then a lower, cautionary weight on the noise rising with it. |
| 323 | 안보경 | CosyVoice3 | 펜트하우스든 지하주차장이든 배선은 한 줄이야. 불나면 같이 타고. | 어조 **grave** → 请用沉重、严肃的语气慢慢地说一句话。 · 참고: Gruff and level, penthouse and parking lot named as equals, a pause, then the burning together stated grimly and short. |
| 324 | 류세온 | CosyVoice3 | 그렇다면 아래층 사정만 책임이라고 하지는 마십시오. 위쪽에도 아이와 환자가 있습니다. | 어조 **held_anger** → 请用压抑着愤怒的语气说一句话。 · 참고: Courteous but stiffened, objecting with controlled restraint, then the second sentence softens slightly naming children and patients upstairs. |
| 325 | 안보경 | CosyVoice3 | 그러니까 네 편 말고 회로를 봐. 누굴 켰는지만 안 숨기면 다음 순서는 짤 수 있어. | 어조 **firm** → 请用坚定、克制的语气说一句话。 · 참고: Steady rebuke without heat, redirecting to the circuit, then easing into a pragmatic offer that the next order can still be worked out. |
| 326 | 시스템 | Qwen 목소리 A | 전기를 어디로 보내느냐에 따라, 오늘 밤 소리도 사람들 믿음도 달라진다. | Measured statement of stakes, the condition set up evenly, then the outcome lands on noise and trust with quiet gravity. |

### 류세온의 상층 `EV_CH03_UPPER_NEGOTIATION`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 327 | 내레이션 | Qwen 목소리 A | 축전기 단자에는 상층과 지하층의 봉인 스티커가 겹쳐 붙어 있다. | Close detail of overlapping seal stickers, observed carefully, ending with a quiet sense of contested ownership. Speak a little slower than normal. |
| 328 | 내레이션 | Qwen 목소리 A | 류세온과 안보경이 같은 장비를 두고, 각자 쓸 사람 명단을 펼친다. | Builds tension softly, two leaders over one device, slowing on each unrolling their own list of names. Speak a little slower than normal. |
| 329 | 류세온 | CosyVoice3 | 전력을 만든 쪽과 필요한 쪽이 다르다고 해서, 주인이 둘이 되지는 않습니다. | 어조 **cold_polite** → 请用冷淡、有礼貌的语气说一句话。 · 참고: Precise and composed, she draws the distinction through the clause, then lands the ownership point with cool formal certainty. |
| 330 | 류세온 | CosyVoice3 | 어느 쪽에 서시든, 오늘 얻은 몫은 잊지 마십시오. | 어조 **wry** → 请用带着冷笑、嘲讽的语气说一句话。 · 참고: Gracious opening, then a quiet edge at the end, reminding without threatening that today's share will be remembered. |
| 331 | 안보경 | CosyVoice3 | 그 축전기, 만든 건 위층이 아니라 지하 정비반이야. 위층은 봉인 스티커만 붙였고. | 어조 **dry** → 请用平淡、干巴巴的语气说一句话。 · 참고: Flat correction delivered with dry certainty, crediting the basement crew, then dismissing the upstairs stickers with a curt tail. |
| 332 | 안보경 | CosyVoice3 | 그러니 주인 얘기는 접어. 오늘 어느 층 불을 켤지만 정해. | 어조 **command** → 请用果断、命令的语气说一句话。 · 참고: Closes the argument firmly, brushing ownership aside, then a direct instruction to decide only whose lights come on. |
| 333 | 시스템 | Qwen 목소리 A | 축전기 주인이 누구로 정해지느냐에 따라, 위층 태도도 달라진다. | Neutral and measured, explaining how the ownership call shifts the upper floor's stance, closing evenly. |
| 334 | 시스템 | Qwen 목소리 A | 여기서 미루면, 이 건물에서 축전기는 다시 못 구한다. 빈손으로 떠나게 된다. | Starts as a plain warning, slows toward the irrecoverable loss, then the final sentence drops low about leaving empty-handed. Speak a little slower than normal. |

### 유리 위를 걷다 `EV_CH03_SKYBRIDGE`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 335 | 내레이션 | Qwen 목소리 A | 금 간 유리다리에서, 지하층 불빛과 위층 불빛이 한꺼번에 보인다. | Exposed and still, the cracked glass bridge noted carefully, then a soft widening as both floors' lights appear at once. Speak a little slower than normal. |
| 336 | 내레이션 | Qwen 목소리 A | 반대편 손전등이 짧고 길게 구조 신호를 반복한다. | Quiet and attentive, tracking the short and long flashes with a slight pull of tension toward the repetition. |
| 337 | 윤해인 | CosyVoice3 | 신호를 올리면 저 사람들은 우리를 볼 거야. 다른 것들도 같이 보겠지. | 어조 **worried** → 请用担忧、不安的语气说一句话。 · 참고: Low and plain, the first sentence a simple fact, then a flatter, darker second thought about what else will see. |
| 338 | 윤해인 | CosyVoice3 | 모른 척 지나가면 조용히 가. 저 신호는 거기서 끊기고. | 어조 **sorrow** → 请用悲伤、克制的语气说一句话。 · 참고: Even voice laying out the quiet option, then the last clause drops slightly, admitting the signal simply ends there. |
| 339 | 시스템 | Qwen 목소리 A | 신호에 답하면 누군가는 진실을 듣게 된다. 그만큼 일행의 신경도 곤두선다. | Measured statement, the truth reaching someone, then a short pause and a tighter tone about frayed nerves. |

### 유리정원 `EV_CH03_BOSS_GARDEN`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 340 | 내레이션 | Qwen 목소리 A | 물 대는 관이 고동칠 때마다, 유리 바닥 아래에서 뿌리가 솟는다. 전망 접합체, 유리정원이다. | Low, tense and quiet, the pulsing pipe and rising roots building slowly, then naming the creature with restrained dread. Speak a little slower than normal. |
| 341 | 내레이션 | Qwen 목소리 A | 중계 렌즈가 덩굴 한가운데서 희미하게 빛을 낸다. | Hushed focus on the faint glow at the center of the vines, steady and close, letting the image hang. Speak a little slower than normal. |
| 342 | 류세온 | CosyVoice3 | 렌즈를 깨뜨리면 길은 빨리 열립니다. 다음 도시와 연결할 방법은 사라집니다. | 어조 **tense** → 请用紧张、屏住呼吸的语气说一句话。 · 참고: Calm, careful trade-off: the quick path stated first, a pause, then the lost connection named with quiet seriousness. |
| 343 | 류세온 | CosyVoice3 | 전력선을 살리셨지요. 그 값은 지금 받아 두셔야 합니다. 나중엔 아무도 기억하지 않습니다. | 어조 **cold_polite** → 请用冷淡、有礼貌的语气说一句话。 · 참고: Polite recognition, then urging firmly to collect the debt now, ending on a cool, knowing note about memory fading. |
| 344 | 안보경 | CosyVoice3 | 렌즈는 위층 물건이 아니야. 저 정원에 심은 건 지하 사람들이고. | 어조 **held_anger** → 请用压抑着愤怒的语气说一句话。 · 참고: Sharp correction about the lens, then lower and heavier as she names the basement people buried in the garden. |
| 345 | 안보경 | CosyVoice3 | 사람부터 끌어내. 렌즈는 뿌리 밑에서 안 도망가. | 어조 **command** → 请用果断、命令的语气说一句话。 · 참고: Direct order to pull people out first, then a dry practical reassurance that the lens is not going anywhere. |
| 346 | 시스템 | Qwen 목소리 A | 군락체를 걷어 내야 그 속의 중계 렌즈와 데이터 키 조각에 손이 닿는다. | Taut and quiet, describing what must be cleared before reaching the lens, steady pace with focused resolve at the end. |

### 잠실권 이탈 `EV_CH03_EXTRACTION`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 347 | 내레이션 | Qwen 목소리 A | 유리정원 출구에서 불빛이 반은 지하로, 반은 위층으로 갈라진다. | Reflective and still, the light splitting half down, half up, delivered with a soft balance across the commas. Speak a little slower than normal. |
| 348 | 내레이션 | Qwen 목소리 A | 안보경은 배급표를, 류세온은 전력표를 축전기 옆에 내려놓는다. | Plain account of two people setting down their records, each object given equal quiet weight, ending in stillness. Speak a little slower than normal. |
| 349 | 류세온 | CosyVoice3 | 누구에게 전력을 드렸는지는 숫자로 남았습니다. | 어조 **cold_polite** → 请用冷淡、有礼貌的语气说一句话。 · 참고: Composed, slightly formal statement that the decision is now recorded in numbers, closed with cool finality. |
| 350 | 류세온 | CosyVoice3 | 상자들의 도시에서는 이 렌즈가 어느 문을 열지, 두 분 모두 보시게 됩니다. | 어조 **earnest** → 请用认真、诚恳的语气说一句话。 · 참고: Looking ahead with careful courtesy, a faint pointedness on which door the lens opens, settling on both of you seeing it. |
| 351 | 안보경 | CosyVoice3 | 숫자는 남았고, 꺼진 층도 남았어. 다음 도시에서는 이 기록부터 내놔. | 어조 **bitter** → 请用苦涩、带着讽刺的语气说一句话。 · 참고: Weary but firm, acknowledging the numbers and the dark floor in parallel, then a blunt instruction to bring this record first. |
| 352 | 한예지 | CosyVoice3 | 저기… 위층 명단과 아래층 명단에서 같은 이름이 빠진 거죠? | 어조 **hesitant** → 请用犹豫、小心翼翼的语气说一句话。 · 참고: Hesitant start at the trailing pause, short breath, then carefully checking the missing name, ending on a soft rising question. |
| 353 | 한예지 | CosyVoice3 | 그럼 저는 이 두 장을 들고 뒤로 빠질게요. | 어조 **hesitant** → 请用犹豫、小心翼翼的语气说一句话。 · 참고: Small decision offered tentatively, voice a little steadier but still light, ending with a soft upward lilt. |
| 354 | 한예지 | CosyVoice3 | 다음에 오는 사람이… 그 사람부터 찾게 해야 하잖아요? | 어조 **earnest** → 请用认真、诚恳的语气说一句话。 · 참고: Trails at the ellipsis, gathers courage, then an earnest rising check that the missing person must be looked for first. |
| 355 | 류세온 | CosyVoice3 | 숨기지 않겠습니다. 다만 다음 배분에서도 같은 기준을 요구하겠습니다. | 어조 **resolved** → 请用下定决心的语气坚定地说一句话。 · 참고: Plain promise not to hide anything, then a slight firming at the contrast, demanding the same standard next time with polite resolve. |
| 356 | 시스템 | Qwen 목소리 A | 봉인하고 나면 다시 돌아올 수 없다. 유리정원이 등 뒤에서 어두워진다. | Final, measured statement that there is no return, a pause, then softer as the garden darkens behind. Speak a little slower than normal. |

### 계단실 매복 `EV_CH03_STAIR_AMBUSH`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 357 | 내레이션 | Qwen 목소리 A | 계단참마다 비상등이 하나씩 꺼져 있다. 위로 갈수록 어둡다. | Quiet tension, each landing's light counted down evenly, then a lower, slower close on the darkness above. Speak a little slower than normal. |
| 358 | 내레이션 | Qwen 목소리 A | 서비스 계단실은 불이 나갔다. 난간을 짚은 손바닥에 먼지가 두껍게 묻는다. | Low, close description of the dead stairwell, the dust on the palm noted with tactile, restrained attention. |
| 359 | 내레이션 | Qwen 목소리 A | 계단실 유리에 비친 빛이 흔들린다. 물러날 곳은 빛을 등진 쪽 층계참이다. | Alert observation of shifting reflected light, slight tightening, then a practical note of the retreat point said calmly. |
| 360 | 시스템 | Qwen 목소리 A | 계단실은 위아래로 소리를 그대로 옮긴다. 여기서 낸 소리는 두 층에서 동시에 들린다. | Plain explanation of the acoustics, then the second sentence leans in a little, warning that noise reaches both floors at once. |

### 정전 복구 `EV_CH03_BLACKOUT_REPAIR`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 361 | 내레이션 | Qwen 목소리 A | 배전반 차단기 열두 개 중 셋만 올라가 있다. 나머지는 손자국이 남은 채 내려가 있다. | Careful inventory of breakers, three up, then a lowered tone on the rest left down with handprints. |
| 362 | 안보경 | CosyVoice3 | 여기 남은 건 돈 쥔 쪽보다 렌치 쥔 쪽이 많아. | 어조 **wry** → 请用带着冷笑、嘲讽的语气说一句话。 · 참고: Dry, slightly proud remark contrasting money and wrenches, closed short with a working person's bluntness. |
| 363 | 안보경 | CosyVoice3 | 배전반은 내가 잠가. 어느 층부터 켤지는 네가 정하고. | 어조 **command** → 请用果断、命令的语气说一句话。 · 참고: Claims the panel with flat authority, small pause, then hands over the choice of floors directly and plainly. |

### 구조 신호 응답 `EV_CH03_RESCUE_DETOUR`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 364 | 내레이션 | Qwen 목소리 A | 다리 중간쯤, 아래층에서 손전등 불빛이 짧게, 길게 깜박인다. | Midway, quiet and watchful, the short and long flashes paced out deliberately across the commas. Speak a little slower than normal. |
| 365 | 내레이션 | Qwen 목소리 A | 구조 신호에 두 번 응답이 왔다가 끊겼다. 멈춘 에스컬레이터 위쪽에서였다. | Factual note of two replies, a quiet drop at the cutoff, then locating them above the stopped escalator. |
| 366 | 내레이션 | Qwen 목소리 A | 스카이브리지 유리 난간이 바람에 낮게 운다. 빛이 비치지 않는 난간 안쪽 통로가, 물러날 세 번째 길이다. | Soft attention to the railing's low moan in the wind, then steadier as the third fallback path is identified. Speak a little slower than normal. |

### 다리 끝 채비 `EV_CH03_PREP_GLASS`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 367 | 내레이션 | Qwen 목소리 A | 하늘다리 이음매가 바람에 맞춰 조금씩 어긋나는 소리가 난다. | Quiet, attentive listening to the joints shifting in the wind, slow and level with faint unease. Speak a little slower than normal. |
| 368 | 시스템 | Qwen 목소리 A | 바깥 바람이 유리벽 사이로 들어와 불 꺼진 쇼윈도를 흔들었다. 서지훈은 계단 난간을 붙잡고 남은 시간을 쟀다. | Wind and dark windows described evenly, then the second sentence narrows to a person gripping the rail, counting time with quiet strain. |

### 송신정원 출구 `EV_CH03_EXTRACTION_PRESSURE`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 369 | 내레이션 | Qwen 목소리 A | 송신정원 화분 사이로 케이블이 지나간다. 화분은 말랐고 케이블은 살아 있다. | Observant, then the contrast lands quietly: dead pots, live cable, each half given equal measured weight. |
| 370 | 시스템 | Qwen 목소리 A | 빠져나가는 길을 열면 정원 쪽 소음이 한 번에 커진다. 남은 사람은 그 소리로 방향을 안다. | Measured warning that opening the exit raises noise at once, then a grave note that those left behind will follow the sound. |

### 서비스 계단 매복 `EV_CH03_SERVICE_AMBUSH`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 371 | 내레이션 | Qwen 목소리 A | 기둥 사이 천막이 한꺼번에 흔들린다. 안에 있는 사람들이 흔든 게 아니다. | Sudden stillness broken; the tents stir described tensely and quietly, then a low, certain close that it was not people. Speak a little faster than normal. |
| 372 | 시스템 | Qwen 목소리 A | 지하 2층 주차장 난민구역 앞에서, 데려갈 사람과 두고 갈 사람을 또 나눠야 했다. 빈 쇼룸에서 새어 나온 불빛이 다음 길을 가늘게 비췄다. | Heavy with the repeated sorting of who goes and who stays, then softening slightly as faint light shows the next path. Speak a little slower than normal. |

### 쇼룸 보급품 `EV_CH03_SHOWROOM_CACHE`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 373 | 내레이션 | Qwen 목소리 A | 모델하우스 주방 수납장이 열린 채다. 실제로 쓸 수 있는 것은 그 안에만 있다. | Practical scan of the open cabinet, plain first, then a dry narrowing on the only usable things inside. |
| 374 | 시스템 | Qwen 목소리 A | 챙긴 짐만큼 오래 버틸 수 있다. 하지만 유리 위를 지날 때는 걸음이 한 박자 늦어진다. | Even trade-off, extra supplies granted plainly, then the turn at the contrast slows into the cost on the glass. |

### 쇼룸 매복 `EV_CH03_SHOWROOM_AMBUSH`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 375 | 내레이션 | Qwen 목소리 A | 겹겹이 선 유리벽에 같은 그림자가 여러 번 비친다. 어느 게 진짜인지 금방 알 수 없다. | Low and wary, the multiplied shadows described slowly, then uncertainty creeping into the second sentence. Speak a little slower than normal. |
| 376 | 시스템 | Qwen 목소리 A | 유리에 비친 모습이 소리보다 먼저 들킨다. 몸을 낮출수록 위층이 늦게 알아챈다. | Quiet warning that reflections betray before sound, then a lower, advisory close about staying down. |

### 하늘다리 접근 `EV_CH03_SKYBRIDGE_ACCESS`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 377 | 내레이션 | Qwen 목소리 A | 라운지 창 너머로 다리가 보인다. 건너편은 여기보다 밝다. | Simple view through the window, steady, with a slight lift of contrast on the brighter far side. |
| 378 | 시스템 | Qwen 목소리 A | 라운지 너머로 위층 바람 소리가 희미하게 들렸다. 위층으로 가는 길은 이제 스카이브리지 하나뿐이다. | Faint wind noted softly, then a firm, narrowed close that only the skybridge remains as the way up. |

### 지하 은닉 물자 `EV_CH03_BASEMENT_CACHE`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 379 | 내레이션 | Qwen 목소리 A | 주차 구획선 위에 매트가 깔렸다. 그 밑에 상자를 숨긴 자국이 있다. | Observant and low, mats over parking lines, then a slightly sharper note on the hidden crate marks. |
| 380 | 내레이션 | Qwen 목소리 A | 불 꺼진 쇼윈도가 발소리에 낮게 떨린다. 여차하면 빛이 안 닿는 화물 계단으로 물러난다. | Hushed attention to the trembling window, then a quiet practical plan to fall back to the dark stairs. |
| 381 | 시스템 | Qwen 목소리 A | 난민구역 물자 앞에서, 누구 몫부터 셀지 의견이 갈렸다. 유리벽에 망설이는 얼굴이 먼저 비쳤다. | Measured account of a disagreement over shares, then a softer, rueful image of a hesitant face in the glass. Speak a little slower than normal. |

### 결전 준비 `EV_CH03_GLASS_PREP`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 382 | 내레이션 | Qwen 목소리 A | 정원에 물 대는 관은 아직 돌아간다. 물은 나오지 않는다. | Steady, the pipe still turning, short pause, then a flat, ominous drop on no water coming out. Speak a little slower than normal. |
| 383 | 시스템 | Qwen 목소리 A | 준비한 만큼 몸이 먼저 움직인다. 건너뛴 준비는 싸움 한가운데서 발목을 잡는다. | Practical maxim in two halves, the first plainly encouraging, the second cooler and heavier about skipped preparation. |

### 지하 구역 정찰 `EV_CH03_BASEMENT_SURVEY`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 384 | 내레이션 | Qwen 목소리 A | 지하는 층 표시등만으로 방향을 잡는다. 그마저 두 칸이 꺼졌다. | Low, careful navigation by floor lights, then a quiet drop on the two that have gone out. Speak a little slower than normal. |
| 385 | 안보경 | CosyVoice3 | 지하는 창이 없어. 시간을 잃으면 순서도 잃고. | 어조 **firm** → 请用坚定、克制的语气说一句话。 · 참고: Clipped facts, no windows down here, then a stern warning that lost time means lost order. |
| 386 | 안보경 | CosyVoice3 | 명단은 내가 쥐고 있어. 권한이 아니라 책임이고. | 어조 **earnest** → 请用认真、诚恳的语气说一句话。 · 참고: Plainly claims the list, then lowers and steadies, correcting it from power to responsibility with quiet weight. |
| 387 | 시스템 | Qwen 목소리 A | 지하를 한 바퀴 도는 동안 명단을 두 번 고쳐 적었다. 벽에 부딪힌 말소리가 엉뚱한 쪽에서 메아리쳤다. | Weary note of rewriting the list twice, then an uneasy, quieter image of voices echoing from the wrong direction. |

### 서비스 계단 교전 `EV_CH03_SERVICE_SPIRAL`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 388 | 내레이션 | Qwen 목소리 A | 버려진 차가 계단 입구를 막고 있다. 밀면 소리가 위층까지 들린다. | Plain obstacle described, then a cautious lowering on how far the noise would carry. |
| 389 | 시스템 | Qwen 목소리 A | 계단 입구를 여는 동안, 난민구역 사람들이 누가 먼저 올라가는지 지켜본다. 순서는 여기서 정해진다. | Even at first, watched by the refugees, then the final short sentence lands firmly that order is decided here. |

### 멈춘 보급 카트 `EV_CH03_SHOWROOM_STORAGE`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 390 | 내레이션 | Qwen 목소리 A | 보급 라인 카트가 통로 한가운데 멈춰 있다. 반은 비었고 반은 봉인된 채다. | Neutral observation of the stalled cart, then a balanced, careful half-empty, half-sealed close. |
| 391 | 시스템 | Qwen 목소리 A | 보급 라인에서 상자를 빼 갈수록, 여기 사람들의 오늘 밤은 길어진다. 빈 선반은 다음 사람 눈에 그대로 보인다. | Quiet moral weight, each crate taken lengthening their night, then a dry note that empty shelves are plainly seen. Speak a little slower than normal. |

### 상층 다시 뒤지기 `EV_CH03_LUXURY_SCAVENGE`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 392 | 내레이션 | Qwen 목소리 A | 같은 층을 다시 돈다. 아까 지나친 진열장이 아직 닫혀 있다. | Routine repetition noted flatly, then a hint of renewed interest at the cabinet still closed. |
| 393 | 시스템 | Qwen 목소리 A | 한 바퀴 더 돌면 챙긴 것은 늘어난다. 아래층에서 시간을 세는 사람들도 그만큼 오래 기다린다. | Practical gain first, then slower and heavier, the people below counting the time longer. |

### 전력 과부하 `EV_CH03_POWER_OVERRUN`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 394 | 내레이션 | Qwen 목소리 A | 과부하 경고등이 세 번 깜박이고 한 번 쉰다. 그 간격이 조금씩 짧아진다. | Tight and quiet, counting the warning rhythm, then a subtle quickening as the interval shortens. Speak a little faster than normal. |
| 395 | 시스템 | Qwen 목소리 A | 발전실 기계 소리에 사람 목소리가 묻혔다가, 한꺼번에 터져 나왔다. 벽에 부딪힌 말소리가 엉뚱한 쪽에서 메아리쳤다. | Machine noise burying voices, then a release as they burst out, closing on an uneasy hushed echo. |

### 라운지 경비 `EV_CH03_UPPER_SECURITY_SWEEP`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 396 | 내레이션 | Qwen 목소리 A | 라운지 경보등이 유리벽마다 비친다. 불빛이 어디서 나는지 알기 어렵다. | Watchful and low, alarm lights in every pane, then a puzzled quiet over where the light comes from. |

### 라운지 `EV_CH03_UPPER_SUPPLY`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 397 | 내레이션 | Qwen 목소리 A | 라운지 보급함은 이미 열려 있다. 남은 것은 무겁고 부피가 큰 것들뿐이다. | Flat, slightly disappointed observation that the box is open and only bulky things remain. |
| 398 | 내레이션 | Qwen 목소리 A | 위층 라운지에서 잠깐 숨쉬기가 힘들어졌다. 깨진 유리에 비친 빛이 흔들렸고, 서지훈은 계단 난간을 붙잡고 남은 시간을 쟀다. | Breath tightening in the lounge, slower through the shaking light, settling on a person gripping the rail counting time. Speak a little slower than normal. |
| 399 | 시스템 | Qwen 목소리 A | 라운지에서 나눈 물자는 위층 몫에서 빠진다. 누가 받았는지는 라운지 사람들이 세어 둔다. | Plain accounting of the share coming out of the upper floor, then a cool note that the lounge people keep count. |

### 하늘다리 돌풍 `EV_CH03_SKYBRIDGE_WIND`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 400 | 내레이션 | Qwen 목소리 A | 다리 위 바람이 일정한 간격으로 세진다. 그 사이에만 건널 수 있다. | Rhythmic observation of the gusts, steady, then a narrowed focus on the gaps that allow crossing. |
| 401 | 시스템 | Qwen 목소리 A | 유리 난간에 번지던 금이 잠깐 멈췄다. 불 꺼진 층계를 눈으로 재 보고, 손에 든 것부터 다시 센다. | Brief relief as the crack stops spreading, then a methodical recounting of what is in hand. |

### 정원 앞 정비대 `EV_CH03_GLASS_ARMORY`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 402 | 내레이션 | Qwen 목소리 A | 전초 정비대에 공구가 종류별로 놓였다. 한 자리만 비어 있다. | Orderly description of the tool rack, then a quiet, pointed note on the single empty slot. |
| 403 | 시스템 | Qwen 목소리 A | 정비해 둔 자리는 나중에 다시 찾아올 수 있다. 다만 표시를 남긴 만큼 바깥에서도 눈에 띈다. | Practical benefit stated plainly, then a cautious turn that markings are also visible from outside. |

### 유리정원 접근 `EV_CH03_GARDEN_APPROACH`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 404 | 내레이션 | Qwen 목소리 A | 정원 유리 바닥 아래로 뿌리가 지나가는 것이 보인다. | Low, slow, uneasy observation of roots passing beneath the glass floor, kept quiet and close. Speak a little slower than normal. |
| 405 | 시스템 | Qwen 목소리 A | 무전 기록을 맞춰 보면 이름 하나가 확실해진다. 그 이름은 위층에서도 알게 된다. | Measured certainty about one name confirmed, then a cooler note that the upper floor will know it too. |

### 아래층 문부터 두드리다 `EV_CH03_ENTRY_OUTCOME_SHELTER`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 406 | 내레이션 | Qwen 목소리 A | 아래층 대피소 문을 먼저 두드렸다. 안보경은 어떻게 나누는지부터 말했다. | Plain report of knocking below first, then her speaking of distribution, delivered as recorded fact. |
| 407 | 내레이션 | Qwen 목소리 A | 위층 사람들 눈에는 그 순서가 달리 보였다. 아래층부터 찾아간 일이 기록에 남았다. | Quieter shift to how the upper floor saw it, ending with measured weight that the choice is on record. |

### 보트를 대고 곧장 오르다 `EV_CH03_ENTRY_OUTCOME_BOAT`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 408 | 내레이션 | Qwen 목소리 A | 보트를 댄 자리에서 곧장 위로 올랐다. 아래층 통로가 젖은 채 열려 있었다. | Brisk recounting of the direct climb, then noting the wet open passage below with mild attention. |
| 409 | 내레이션 | Qwen 목소리 A | 물길을 잡고 들어온 셈이다. 배를 댄 자리로 다시 나갈 수도 있다. | Slight satisfaction at entering by water, then a practical reassurance that the boat exit remains. |

### 물을 피해 돌아오다 `EV_CH03_ENTRY_OUTCOME_LAND`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 410 | 내레이션 | Qwen 목소리 A | 물을 피해 돌아가느라 늦게 도착했다. 장비는 젖지 않았다. | Admits the late arrival plainly, then a small dry consolation that the gear stayed dry. |
| 411 | 내레이션 | Qwen 목소리 A | 늦은 사이에 안쪽은 조용해져 있었다. 조용하다고 좋은 건 아니었다. | Quiet observation that the inside went still, then a lower, uneasy note that stillness is no comfort. Speak a little slower than normal. |

### 수로 지도를 펴다 `EV_CH03_ENTRY_OUTCOME_MAP`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 412 | 내레이션 | Qwen 목소리 A | 수로에서 챙긴 지도를 펴 보니, 배관층과 축척이 딱 맞았다. 헤맬 일이 없어졌다. | Mild satisfaction as the map matches the scale, closing with understated relief at no wandering. |
| 413 | 내레이션 | Qwen 목소리 A | 지도에 없는 통로 하나가 먼저 눈에 들어왔다. 그것부터 짚고 들어갔다. | Alert interest at an unmapped passage, steady and decisive on checking it first. |

### 군락체를 밀어내고 렌즈를 챙기다 `EV_CH03_BOSS_GARDEN_OUTCOME_LENS`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 414 | 내레이션 | Qwen 목소리 A | 군락체를 온실 밖으로 밀어내고 출구를 열었다. 중계 렌즈와 파편을 회수했다. | Exhaled aftermath, the push and opening stated firmly, then quieter on recovering the lens and fragments. |
| 415 | 내레이션 | Qwen 목소리 A | 유리 아래 흙에 발자국이 여럿 남았다. 그중 몇은 이쪽 것이 아니었다. | Low and unsettled, the footprints noted, then a cold drop on the ones that were not ours. Speak a little slower than normal. |

### 사람부터 끌어내다 `EV_CH03_BOSS_GARDEN_OUTCOME_PEOPLE`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 416 | 내레이션 | Qwen 목소리 A | 사람부터 온실 밖으로 끌어냈다. 렌즈는 그다음에 챙겼다. | Steady, the people first stated with quiet conviction, then the lens mentioned almost as an afterthought. |
| 417 | 내레이션 | Qwen 목소리 A | 끌어내는 동안 등이 유리에 쓸렸다. 아래층 사람들이 그 순서를 봤다. | Physical cost noted plainly, back scraping glass, then a weightier close that the people below saw the order. |

### 진열대를 엎어 매복을 가르다 `EV_CH03_SHOWROOM_AMBUSH_OUTCOME_SPLIT`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 418 | 내레이션 | Qwen 목소리 A | 진열대를 엎어서 숨어 있던 놈들을 둘로 갈랐다. 떨어진 쪽부터 하나씩 처리했다. | Brisk aftermath of the ambush, the split described efficiently, then clipped about clearing them one by one. Speak a little faster than normal. |
| 419 | 내레이션 | Qwen 목소리 A | 넘어진 진열대에 무릎이 눌렸다. 아래층에서 쓸 만한 것이 그 자리에 남았다. | Wincing understatement of the pinned knee, then a calmer note that useful supplies were left there. |

### 유리를 깨고 지나가다 `EV_CH03_SHOWROOM_AMBUSH_OUTCOME_GLASS`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 420 | 내레이션 | Qwen 목소리 A | 쇼룸 유리를 깨고 단숨에 지났다. 파편이 바닥 전체에 깔렸다. | Quick, decisive account of breaking through, then slower on the shards covering the whole floor. Speak a little faster than normal. |
| 421 | 내레이션 | Qwen 목소리 A | 깨지는 소리가 두 층 위까지 울렸다. 위층에서는 그 소리를 반겼다. | The sound carrying two floors described plainly, then a dry, slightly bitter note that upstairs welcomed it. |

### 말없이 지하로 내려가다 `EV_CH03_BASEMENT_SURVEY_OUTCOME_SCOUT`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 422 | 내레이션 | Qwen 목소리 A | 말없이 지하로 내려가 통로부터 익혔다. 난민구역에 숨겨 둔 물자가 어디 있는지도 확인했다. | Quiet, careful recounting of learning the passages, then a small satisfied note on locating the hidden supplies. |
| 423 | 내레이션 | Qwen 목소리 A | 위층은 누가 내려갔는지 모른다. 아는 것은 이쪽뿐이다. | Lower and confiding, upstairs does not know, then a short private close that only we know. Speak a little slower than normal. |

### 위층에 알리고 내려가다 `EV_CH03_BASEMENT_SURVEY_OUTCOME_ANNOUNCE`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 424 | 내레이션 | Qwen 목소리 A | 내려가기 전에 위층에 알렸다. 몇 명이 난간에 나와 지켜봤다. | Plain account of announcing first, then a watchful note on the few faces at the railing. |
| 425 | 내레이션 | Qwen 목소리 A | 알린 만큼 시간이 들었고 발이 무거워졌다. 위층은 이쪽이 무엇을 찾는지 안다. | Tired admission of the time cost, then a cooler awareness that upstairs knows what we are after. |

### 경보등으로 경비를 묶다 `EV_CH03_UPPER_SECURITY_SWEEP_OUTCOME_DECOY`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 426 | 내레이션 | Qwen 목소리 A | 라운지 경보등을 켜서 경비를 유리벽 쪽으로 끌어냈다. 반대편이 비었다. | Tactical recounting of luring the guards, then a short satisfied drop that the far side emptied. Speak a little faster than normal. |
| 427 | 내레이션 | Qwen 목소리 A | 경보가 짧게 울렸다. 위층 사람들은 경비가 어디로 몰렸는지 봤다. | Brief alarm noted flatly, then a guarded observation that the upper floor saw where the guards went. |

### 물자를 아래층으로 돌리다 `EV_CH03_UPPER_SECURITY_SWEEP_OUTCOME_DIVERT`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 428 | 내레이션 | Qwen 목소리 A | 경비를 피해 물자를 아래층으로 돌렸다. 상자 여섯 개가 계단으로 내려갔다. | Quiet efficiency, diverting supplies past the guards, then counting six boxes going down with steady care. |
| 429 | 내레이션 | Qwen 목소리 A | 좁은 통로에서 어깨가 여러 번 부딪혔다. 아래층 사람들이 그 상자 여섯 개를 셌다. | Tired physical detail of shoulders bumping, then a meaningful slower note on the people below counting those boxes. Speak a little slower than normal. |

### 무전 기록을 맞춰 보다 `EV_CH03_GARDEN_APPROACH_OUTCOME_CROSSCHECK`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 430 | 내레이션 | Qwen 목소리 A | 송신정원에 먼저 들어가 무전 기록을 대조했다. 날짜가 두 군데 어긋나 있었다. | Methodical account of comparing records, then a quietly alert note that two dates did not match. |
| 431 | 내레이션 | Qwen 목소리 A | 맞춰 보는 동안 발밑 자갈이 계속 버석거렸다. 위층은 이쪽이 먼저 들어간 걸 안다. | Gravel crunching underfoot described softly, then a cooler awareness that upstairs knows we went first. |

### 기록을 남기고 문을 열어 두다 `EV_CH03_GARDEN_APPROACH_OUTCOME_RECORD`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 432 | 내레이션 | Qwen 목소리 A | 기록을 남기고 정원 문을 열어 둔 채 나왔다. 다음 사람이 같은 것을 볼 수 있다. | Even and deliberate, leaving the record and the door open, ending with a quiet sense of purpose for whoever comes next. |
| 433 | 내레이션 | Qwen 목소리 A | 열어 둔 만큼 바깥 공기가 들어왔다. 기록국 회선이 그 사본을 받았다. | Outside air drifting in noted plainly, then a steady, conclusive note that the records line received the copy. |

## CH04

### 상자들의 도시 `EV_CH04_ENTRY`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 434 | 내레이션 | Qwen 목소리 A | 냉장 상자의 온도 경고등이 붉게 깜박이며 입구를 비춘다. | Opens low and close on the blinking red warning, steady and observant, letting the light reaching the entrance settle with quiet unease. Speak a little slower than normal. |
| 435 | 한소명 | CosyVoice3 | 약은 아직 차가운데, 누가 먼저 받느냐로 다들 달아올랐네. | 어조 **wry** → 请用带着冷笑、嘲讽的语气说一句话。 · 참고: Tired man's wry observation, cold medicine against heated tempers, a sigh carried under the comma and closing flat. |
| 436 | 한소명 | CosyVoice3 | 매복만 넘기면… 이름 순서를 또 내가 정해야겠네. | 어조 **weary** → 请用疲惫、压抑的语气说一句话。 · 참고: Starts on the ambush as a plain hurdle, trails at the ellipsis, then settles heavily on having to set the name order again. |
| 437 | 시스템 | Qwen 목소리 A | 냉장 상자를 받겠다는 쪽이 둘로 갈린다. 기록국, 그리고 문정 생존자. | Even statement of the split, short pause, then names the two claimants one after the other with deliberate weight. |
| 438 | 시스템 | Qwen 목소리 A | 유리정원에서 빠져나올 때 남긴 기록을 맞춰 본 다음, 약을 처음 받을 사람 이름을 적는다. | Procedural and calm, first matching the records from the glass garden, then slowing on writing the first recipient's name. |
| 439 | 내레이션 | Qwen 목소리 A | 유리정원에서 친 연막 냄새가 아직 옷에 배어 있다. 소리 없이 빠져나온 덕에, 컨테이너 사이에 매복한 쪽이 늦게 눈치챈다. | Smoke smell recalled quietly, then a faint satisfaction rising through the second sentence as the ambushers notice too late. |
| 440 | 내레이션 | Qwen 목소리 A | 난간을 몸으로 넘다 생긴 멍이 걸을 때마다 욱신거린다. 문정에 닿는 값을 몸으로 먼저 치렀다. | Aching bruise described plainly with each step, then a dry, grim acceptance that the price was paid in body first. |

### 의료 상자 분배 `EV_CH04_COLD_ALLOC`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 441 | 내레이션 | Qwen 목소리 A | 냉장창고 온도 표시가 한 칸씩 아래로 내려가고 있다. | Quiet watchfulness over the temperature display dropping notch by notch, steady and slow with restrained concern. Speak a little slower than normal. |
| 442 | 윤해인 | CosyVoice3 | 기록을 남기면 다음 배급을 증명할 수 있어. | 어조 **dry** → 请用平淡、干巴巴的语气说一句话。 · 참고: Plain, practical case for keeping records, closed flatly as a simple fact about proving the next ration. |
| 443 | 윤해인 | CosyVoice3 | 지금 기다리는 사람한텐… 다음 배급이 없을 수도 있고. | 어조 **sorrow** → 请用悲伤、克制的语气说一句话。 · 참고: Same flat voice that falters at the ellipsis, then lands quietly and honestly on there being no next ration. |
| 444 | 한소명 | CosyVoice3 | 기록국에 넘긴 약은 지난달에도 여기로 안 돌아왔어. 증명은 됐는데 약은 없었지. | 어조 **bitter** → 请用苦涩、带着讽刺的语气说一句话。 · 참고: Restrained frustration recalling last month, steady at first, then the second sentence cuts with bitter irony about proof without medicine. |
| 445 | 한소명 | CosyVoice3 | 나는 기다리는 사람한테 먼저 주고 싶어. 종이는 그다음이야. | 어조 **earnest** → 请用认真、诚恳的语气说一句话。 · 참고: Softer and personal, stating his wish to give to those waiting first, then dismissing paper plainly as secondary. |
| 446 | 시스템 | Qwen 목소리 A | 누구에게 약을 줬는지, 냉장 상자가 몇 개 남았는지가 배분 장부에 적힌다. | Neutral ledger tone, listing who received medicine and how many boxes remain, closing on the record with quiet finality. |

### 한소명의 안내 `EV_CH04_LOBBY_MEET`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 447 | 내레이션 | Qwen 목소리 A | 로비 분류대 앞에 상자와 사람이 똑같은 번호표를 달고 줄 서 있다. | Observant and slow, the queue described, then a cool emphasis on boxes and people wearing identical number tags. Speak a little slower than normal. |
| 448 | 내레이션 | Qwen 목소리 A | 분류표는 젖지도 않았다. 그 종이 한 장이 사람을 냉정하게 나누고 있었다. | Dry note that the sheet is not even damp, short pause, then a colder, heavier close on paper dividing people. Speak a little slower than normal. |
| 449 | 내레이션 | Qwen 목소리 A | 한소명이 앞장선다. 머리 위로 집게가 지나갈 때마다 걸음을 멈춘다. | Simple movement as he leads, then a watchful hush each time the overhead claw passes and he stops. |
| 450 | 시스템 | Qwen 목소리 A | 컨베이어는 멈췄다. 그래도 상자 순서를 보면, 누가 먼저 빠져나갔는지 알 수 있었다. | Plain fact that the conveyor stopped, then reading the box order with a quietly grim realisation of who left first. |

### 철로와 배송 터널 `EV_CH04_ROUTE_SELECTION`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 451 | 내레이션 | Qwen 목소리 A | 두 길은 결국 같은 검문소 뒤편에서 다시 만난다. | Brief, level line; the two routes converging stated calmly, a slight weight on the checkpoint behind. |
| 452 | 윤해인 | CosyVoice3 | 배송 터널은 검역 없이 뚫린 길이야. 그래서 빠르고 그래서 오염됐어. | 어조 **dry** → 请用平淡、干巴巴的语气说一句话。 · 참고: Matter-of-fact about the unchecked tunnel, then repeating the reason twice with dry, clipped logic, ending flat on contamination. |
| 453 | 윤해인 | CosyVoice3 | 나는 철로로 가고 싶어. 인계장 장부에 누가 실려 갔는지 남아 있을 거야. | 어조 **earnest** → 请用认真、诚恳的语气说一句话。 · 참고: States her preference plainly for once, then a quieter, more invested tone about the ledger recording who was taken. |
| 454 | 시스템 | Qwen 목소리 A | 어느 길로 왔는지, 얼마나 젖고 얼마나 걸렸는지가 보안 배지 심사까지 따라간다. | Even listing of route, wetness and time, then a measured note that it follows all the way to the badge check. |
| 455 | 시스템 | Qwen 목소리 A | 인계장에서 길을 정하지 않으면, 판교로 갈 선로는 끝내 못 정한다. 여기로 다시 돌아올 틈도 없다. | Firm warning built through the conditional, a pause, then lower and final that there is no chance to return. Speak a little slower than normal. |

### 보안 사무실 탈취 `EV_CH04_SECURITY_BADGES`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 456 | 내레이션 | Qwen 목소리 A | 배송 배지와 보안 배지가 서로 다른 잠금함에 들어 있다. | Practical observation of the two badges sitting in separate lockers, plain and attentive throughout. |
| 457 | 내레이션 | Qwen 목소리 A | 옆 단말기에는 원본 회수 기록이 떠 있고, 위조 장치도 같이 켜져 있다. | Noting the recovery log first, then a subtle cooler shift at the forgery device also switched on. |
| 458 | 윤해인 | CosyVoice3 | 배지 두 개 다 있어야 해. 하나라도 없으면 판교는 문도 안 열어 줘. | 어조 **firm** → 请用坚定、克制的语气说一句话。 · 참고: Clear requirement, both badges, then a flat matter-of-fact warning that Pangyo will not even open the door. |
| 459 | 윤해인 | CosyVoice3 | 원본은 느려. 위조는 빠른데, 그만큼 시끄럽고 빚도 우리가 떠안아야 해. | 어조 **worried** → 请用担忧、不安的语气说一句话。 · 참고: Weighs the options dryly, slow original, quick forgery, then trails into the cost of noise and debt landing on us. |
| 460 | 한소명 | CosyVoice3 | 위조 단말은 백도형 물건이야. 수로에서 끝났다던 그 사람 장치가 여기까지 와 있어. | 어조 **grave** → 请用沉重、严肃的语气慢慢地说一句话。 · 참고: Recognition with a low, uneasy weight on the name, then a quieter disbelief that the device has reached here. |
| 461 | 한소명 | CosyVoice3 | 원본은 느리지. 근데 저 단말로 찍은 배지는, 미러센터가 출처를 읽거든. | 어조 **worried** → 请用担忧、不安的语气说一句话。 · 참고: Concedes the slowness with a sigh, then turns pointed, warning plainly that the Mirror Center reads the source. |
| 462 | 시스템 | Qwen 목소리 A | 원본인지 위조인지, 배지를 몇 개 챙겼는지가 보안 장부에 남는다. | Neutral record-keeping tone, original or forged and how many, logged evenly in the security ledger. |

### 분류 라인 앞에서 `EV_CH04_LINE_DECISION`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 463 | 내레이션 | Qwen 목소리 A | 분류 벨트 위에서, 의료 상자는 이쪽, 피난 표찰은 저쪽을 가리킨다. | Balanced and observant, medical boxes this way, evacuation tags that way, each direction given equal weight. Speak a little slower than normal. |
| 464 | 내레이션 | Qwen 목소리 A | 주 전원 스위치가 켜질 때마다 터널 전체가 울린다. | Low and heavy, the whole tunnel reverberating each time the main switch engages, kept restrained. |
| 465 | 한소명 | CosyVoice3 | 라인을 돌리면 약이 먼저 가. 여기 남은 사람들은 그 소리를 밤새 듣고. | 어조 **weary** → 请用疲惫、压抑的语气说一句话。 · 참고: Explains plainly that running the line sends medicine first, then a weary turn toward those left hearing it all night. |
| 466 | 한소명 | CosyVoice3 | 끄면 사람부터 보내. 의료품은 그 자리에 멈춰 있고. | 어조 **grave** → 请用沉重、严肃的语气慢慢地说一句话。 · 참고: Mirrors the other option in a flatter tone, people sent first, then the medicine left standing still, closed with a sigh. |
| 467 | 시스템 | Qwen 목소리 A | 피커를 돌렸는지, 한소명이 어떻게 받아들였는지가 마지막 분배 명단에 같이 적힌다. | Measured statement that the picker choice and his reaction both go on the final list, steady to the end. |

### 분류 라인 '피커' `EV_CH04_BOSS_PICKER`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 468 | 내레이션 | Qwen 목소리 A | 패키지 분류 메인홀 안쪽. 자동분류 접합체 피커의 스캐너 불빛이 칼날보다 먼저 닿았다. | Sets the location quietly, then tension builds as the scanner light arrives before the blade, kept low and controlled. Speak a little slower than normal. |
| 469 | 내레이션 | Qwen 목소리 A | 피커의 집게는 서지훈보다 먼저, 의료 상자와 생존자 팔찌를 한 칸에 밀어 넣었다. 놈의 약점은 철판이 아니라 순서표였다. | Steady description of the claw shoving boxes and wristbands together, then a sharper, deliberate insight that its weakness is the order sheet. |
| 470 | 한소명 | CosyVoice3 | 때려 부수면 길은 열려. 그런데 어느 칸을 먼저 살렸는지는 기록에 남아. | 어조 **grave** → 请用沉重、严肃的语气慢慢地说一句话。 · 참고: Blunt first clause about smashing through, then a sobering turn that what was saved first stays on record. |
| 471 | 한소명 | CosyVoice3 | 저 라인은 사람을 죽이는 게 아니라, 사람이 서로를 뒤로 미루게 만들어. | 어조 **bitter** → 请用苦涩、带着讽刺的语气说一句话。 · 참고: Low and bitter insight, correcting himself mid-line, landing heavily on people pushing each other back. |
| 472 | 시스템 | Qwen 목소리 A | 컨베이어가 마지막으로 쇳소리를 냈다. 챙긴 물자도 있지만, 명단에서 놓친 이름도 있다. | Final screech of the conveyor noted, then a mixed close, supplies gained but a quieter grief over names missed. Speak a little slower than normal. |

### 판교 진입권 `EV_CH04_EXTRACTION`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 473 | 내레이션 | Qwen 목소리 A | 판교 방면 차단문이 배지 두 장을 차례로 읽고 열린다. | Procedural and steady, the gate reading two badges in turn and opening, a small release at the end. |
| 474 | 내레이션 | Qwen 목소리 A | 한소명은 물류선 기록과 생존자 명단을 같은 봉투에 넣는다. | Quiet, careful action of placing records and survivor list in the same envelope, given quiet significance. Speak a little slower than normal. |
| 475 | 한소명 | CosyVoice3 | 어느 상자를 먼저 보냈는지보다 누가 기다렸는지가 오래 남네. | 어조 **sorrow** → 请用悲伤、克制的语气说一句话。 · 참고: Reflective and tired, comparing boxes sent to people who waited, letting the last phrase linger softly. |
| 476 | 한소명 | CosyVoice3 | …미러센터는 배지 출처까지 읽어. 여기서 고른 건 못 숨겨. | 어조 **grave** → 请用沉重、严肃的语气慢慢地说一句话。 · 참고: Begins after a held breath, then a plain sober warning that the badge source is read and nothing here can be hidden. |
| 477 | 시스템 | Qwen 목소리 A | 봉인하고 나면 다시 돌아올 수 없다. 분류센터 컨베이어는 멈춘 채 남는다. | Measured statement of no return, a pause, then a quieter image of the conveyor left frozen behind. Speak a little slower than normal. |

### 의료 상자 선로 `EV_CH04_RAIL_JAM`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 478 | 내레이션 | Qwen 목소리 A | 인계장 선로 위에 의료 상자가 연결쇠로 묶인 채 멈췄다. 풀면 한꺼번에 굴러간다. | Observant on the chained boxes stalled on the rail, then a tighter caution that releasing them sends all rolling at once. |
| 479 | 시스템 | Qwen 목소리 A | 연결쇠를 푸는 만큼 의료 상자가 넘어간다. 남은 순서는 뒤에 오는 사람이 그대로 떠안는다. | Plain cause and effect for the released boxes, then a heavier close about the remaining order passed to whoever comes next. |

### 보안실 모니터 `EV_CH04_SECURITY_SWEEP`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 480 | 내레이션 | Qwen 목소리 A | 보안 사무실 모니터 여섯 개 중 둘만 켜졌다. 켜진 둘이 같은 복도를 비춘다. | Low and watchful, counting six monitors and two lit, then a subtle unease as both show the same corridor. Speak a little slower than normal. |
| 481 | 시스템 | Qwen 목소리 A | 보안 사무실 출입 대장에서, 남은 이름이 적힌 장을 접어 넣는다. 여기서 지운 이름은 분류기가 다시 부르지 않는다. | Quiet act of folding the page of names, then a grave, slower close that erased names are never called again. Speak a little slower than normal. |

### 라인 재가동 점검 `EV_CH04_PRE_BOSS_CHECK`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 482 | 내레이션 | Qwen 목소리 A | 메인홀 분류 라인이 멈춘 자리에 상자가 세 겹으로 쌓였다. 순서표는 아직 붙어 있다. | Survey of boxes stacked three deep, steady, then a small pointed note that the order tags are still attached. |
| 483 | 시스템 | Qwen 목소리 A | 분류 메인홀의 컨베이어가 멈췄다. 멈춘 집게 하나가 상자를 쥔 채 흔들린다. | Stillness stated first, then tension creeps in describing a single frozen claw swaying with a box in its grip. Speak a little slower than normal. |

### 물류 터널 매복 `EV_CH04_TUNNEL_AMBUSH`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 484 | 내레이션 | Qwen 목소리 A | 바퀴 달린 냉장 상자가 쾅 소리를 내며 터널 한가운데로 밀려온다. | Sudden and tense but quiet, the crate rolling in with a bang described in a tight, controlled voice. Speak a little faster than normal. |
| 485 | 내레이션 | Qwen 목소리 A | 운반 감염체의 사슬이 상자 손잡이에 감겨 있다. | Lower, focused detail of the chain wrapped around the handle, steady and grim. |
| 486 | 윤해인 | CosyVoice3 | 상자부터 떼어 내. 오래 싸우면 약이 먼저 죽어. | 어조 **urgent** → 请用急促、紧迫的语气说一句话。 · 참고: Quick clipped instruction to free the box, then a flat urgent reason that the medicine dies first. |
| 487 | 윤해인 | CosyVoice3 | 끝나면 누구에게 보낼지도 미루지 마. | 어조 **firm** → 请用坚定、克制的语气说一句话。 · 참고: Calmer follow-up, plain and dry, reminding not to put off deciding who receives it afterward. |
| 488 | 시스템 | Qwen 목소리 A | 매복을 걷어 내면 의료 상자를 누구 손에 먼저 쥐여 줄지 정해야 한다. | Measured statement that clearing the ambush leads straight into deciding whose hands get the medical box first. |

### 현장 거래 `EV_CH04_VENDOR_BARTER`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 489 | 내레이션 | Qwen 목소리 A | 좌판이 분류대 위에 차려졌다. 저울 대신 분류표를 쓴다. | Mildly wry observation of a stall on the sorting table, then a dry note that sort tags replace scales. |
| 490 | 내레이션 | Qwen 목소리 A | 멈춘 컨베이어가 눈에 들어왔다. 여기서 못 챙긴 것은, 다음 방에서 그대로 위험이 된다. | Plain glance at the stopped conveyor, then a cautious, measured warning that anything missed becomes danger next. |
| 491 | 시스템 | Qwen 목소리 A | 자동분류센터 로비 구석마다 사람들이 등을 붙이고 서 있었다. 서지훈은 분류표의 빈칸을 접으며 아직 값이 붙지 않은 물건을 골랐다. | Observant of people pressed against corners, then quieter and more focused as he folds the blank slip and chooses unpriced goods. Speak a little slower than normal. |

### 대피 순서 재분류 `EV_CH04_EXTRACTION_PREP`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 492 | 내레이션 | Qwen 목소리 A | 멈춘 집게 아래로, 냉장 의료 상자에서 물방울이 떨어졌다. 바닥에는 생존자 팔찌가 젖은 종이처럼 들러붙어 있었다. | Slow and heavy, water dripping beneath the claw, then a quieter, sorrowful image of wristbands stuck like wet paper. Speak a little slower than normal. |
| 493 | 내레이션 | Qwen 목소리 A | 상자와 사람을 한꺼번에 챙길 수는 없었다. 서지훈은 그걸 너무 늦게 알았다. | Plain admission that both cannot be saved, a pause, then a lower note of regret that he realised too late. Speak a little slower than normal. |
| 494 | 한소명 | CosyVoice3 | 약을 먼저 보내면, 뒤쪽 사람들이 오늘 밤은 넘길 수 있어. | 어조 **worried** → 请用担忧、不安的语气说一句话。 · 참고: Thinking aloud, steady and careful, the medicine-first option with a faint relief that the back rows survive tonight. |
| 495 | 한소명 | CosyVoice3 | 명단이 먼저면… 여기 남은 사람들, 내일 아침에도 이름으로 불리겠지. | 어조 **tender** → 请用温和、带着安慰的语气说一句话。 · 참고: Hesitates at the ellipsis, then softens toward the people left behind being called by name tomorrow, gentle and heavy. |
| 496 | 시스템 | Qwen 목소리 A | 물자와 사람 중 무엇을 먼저 실을지 정해야 한다. 그 대가는 바로 눈앞에서 치른다. | Firm statement that the choice must be made, then a grave, slower note that the cost is paid right here. Speak a little slower than normal. |

### 하역 구역 매복 `EV_CH04_LOADING_AMBUSH`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 497 | 내레이션 | Qwen 목소리 A | 지게차 두 대가 통로를 좁혔다. 그 사이가 사람 하나 폭이다. | Tight observation of two forklifts narrowing the aisle, then a hushed weight on the one-person gap. |
| 498 | 시스템 | Qwen 목소리 A | 적재 경사로를 낮게 넘으면 바닥에 자국이 남는다. 컨베이어가 크게 흔들리면, 분류기가 먼저 이쪽으로 돈다. | Cautious practical note about leaving marks, then a sharper warning that a big shake turns the sorter toward us. |

### 냉장창고 점검 `EV_CH04_COLD_AUDIT`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 499 | 내레이션 | Qwen 목소리 A | 냉장창고 온도계가 영하를 벗어나 있다. 안쪽 상자들은 아직 차갑다. | Reads the thermometer with concern, short pause, then mild relief that the boxes inside are still cold. |
| 500 | 시스템 | Qwen 목소리 A | 냉각 패널을 연 만큼 안쪽 물자가 나오고, 그만큼 창고 온도도 올라간다. | Balanced trade-off, supplies coming out as the panel opens, and the warehouse warming by just as much. |

### 라인 준비 `EV_CH04_LINE_PREP`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 501 | 내레이션 | Qwen 목소리 A | 라인 재가동 버튼 위에 손자국이 여럿이다. 아무도 누르지 않았다. | Observant, many handprints on the button, then a quiet, telling close that nobody pressed it. Speak a little slower than normal. |
| 502 | 시스템 | Qwen 목소리 A | 상자 그림자가 눈앞을 스쳤다. 패키지 분류 메인홀에서 놓친 것은, 다음 방에서 위험이 된다. | A shadow flicking past noted with a start, then a calmer warning that anything missed becomes danger in the next room. |

### 철수 점검 `EV_CH04_EXIT_CHECK`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 503 | 내레이션 | Qwen 목소리 A | 터널 물이 무릎 높이에서 멈췄다. 더 오르지도 빠지지도 않는다. | Still and close, water halted at knee height, then a flat uneasy note that it neither rises nor drains. Speak a little slower than normal. |
| 504 | 내레이션 | Qwen 목소리 A | 멈춘 컨베이어가 레일에 남은 떨림으로 낮게 울린다. 물러날 곳은 떨림이 멎는 쪽 터널이다. | Low hum of the stopped conveyor described softly, then a practical identification of the retreat tunnel where the tremor ends. |

### 라인 전원 복구 `EV_CH04_LINE_REPAIR`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 505 | 내레이션 | Qwen 목소리 A | 전원반 차단기가 내려간 채 봉인 스티커가 붙었다. 스티커에 날짜가 없다. | Inspection tone on the lowered breaker and seal, then a small suspicious beat that the sticker has no date. |
| 506 | 시스템 | Qwen 목소리 A | 메인홀에서는 컨베이어가 멈춘 뒤에도 롤러가 한참을 굴렀다. | Quiet image of rollers still turning long after the stop, unhurried and slightly eerie. Speak a little slower than normal. |

### 받는 사람 없는 보관함 `EV_CH04_TUNNEL_CACHE`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 507 | 내레이션 | Qwen 목소리 A | 보관함 문에 분류표가 그대로 붙어 있다. 받을 사람 칸은 비었다. | Observant on the intact tag, then a softer, poignant note that the recipient field is blank. |
| 508 | 시스템 | Qwen 목소리 A | 배송 터널 안쪽은 공기가 탁했다. 레일 아래에서 금속음이 간간이 울렸다. | Heavy air noted plainly, then a watchful pause on the metallic sound under the rail. |

### 둑길 적재물 `EV_CH04_EMBANKMENT_SWEEP`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 509 | 내레이션 | Qwen 목소리 A | 둑길 아래로 물이 낮게 흐른다. 트럭은 바퀴를 하늘로 두고 멈춰 있다. | Calm opening on the low water, then a dry, slightly stark image of the truck wheels up. Speak a little slower than normal. |
| 510 | 내레이션 | Qwen 목소리 A | 적재함 문틈으로 상자 모서리가 보인다. 꺼내려면 둑 아래로 내려가야 한다. | Interested glance at box corners through the gap, then a practical note that reaching them means climbing down. |

### 둑길 관측 `EV_CH04_EMBANKMENT_WATCH`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 511 | 내레이션 | Qwen 목소리 A | 바람이 둑을 타고 정면으로 분다. 아래쪽 물소리가 발소리를 지운다. | Open and windswept, the wind described steadily, then a quieter note that water noise covers footsteps. |
| 512 | 내레이션 | Qwen 목소리 A | 센터 지붕 환기구는 도는 것과 멈춘 것이 섞여 있다. 그걸 보면 어느 쪽 전기가 살아 있는지 알 수 있다. | Analytical observation of mixed vents, then a slightly sharper insight that they reveal which power is alive. |

### 인계장 장부 `EV_CH04_RAIL_MANIFEST`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 513 | 내레이션 | Qwen 목소리 A | 장부의 마지막 줄에서 글씨가 흐트러진다. 쓰다 만 이름이 반쯤 남아 있다. | Close reading of the ledger, handwriting breaking apart, then a soft, grave weight on the half-written name. Speak a little slower than normal. |
| 514 | 내레이션 | Qwen 목소리 A | 옆 칸에는 받을 사람 명단이 붙어 있다. 절반은 벌써 지워졌다. | Plain note of the recipient list, then a lower, quieter close that half are already crossed out. Speak a little slower than normal. |

### 보안실 사물함 `EV_CH04_SECURITY_LOCKERS`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 515 | 내레이션 | Qwen 목소리 A | 사물함 문마다 이름표가 붙어 있다. 절반은 테이프로 덧씌워졌다. | Observant listing of name tags, then a slightly curious note that half are taped over. |
| 516 | 내레이션 | Qwen 목소리 A | 맨 끝 칸만 자물쇠가 걸려 있다. 안에서 무언가 굴러다니는 소리가 난다. | Narrowing focus to the last locked locker, then hushed and alert at something rolling inside. |

### 터널 대피선 `EV_CH04_TUNNEL_SIDING`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 517 | 내레이션 | Qwen 목소리 A | 대피선 입구에 카트 두 대가 가로놓여 있다. 누군가 일부러 막아 둔 모양이다. | Practical observation of two carts across the siding, then a guarded inference that someone blocked it on purpose. |
| 518 | 내레이션 | Qwen 목소리 A | 그 너머로 통로가 이어진다. 얼마나 깊은지는 들어가 봐야 안다. | The passage continuing beyond, steady, then a quieter uncertainty about how deep it goes. Speak a little slower than normal. |

### 냉장창고 재고 `EV_CH04_COLD_ROOM_TALLY`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 519 | 내레이션 | Qwen 목소리 A | 문을 열자 남은 냉기가 발목까지 내려앉는다. 전원은 아직 이쪽만 살아 있다. | Cold air settling at the ankles described softly, then a plain note that only this side still has power. Speak a little slower than normal. |
| 520 | 내레이션 | Qwen 목소리 A | 상자마다 이름표가 붙어 있는데, 몇 장은 벌써 젖어서 글씨가 번졌다. | Name tags on every box noted evenly, then a gentle sadness at the comma for those already blurred by damp. |

### 로비 게시판 `EV_CH04_LOBBY_BOARD`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 521 | 내레이션 | Qwen 목소리 A | 공지 아래로 손으로 쓴 쪽지가 여러 장 겹쳐 있다. 찾는 사람 이름이 적혀 있다. | Observant on the layered handwritten notes, then softening as the names of people being searched for appear. Speak a little slower than normal. |
| 522 | 내레이션 | Qwen 목소리 A | 제일 최근 쪽지는 잉크가 아직 덜 말랐다. 누군가 오늘 다녀갔다. | Attentive detail of wet ink, a slight quickening of interest, closing on someone having passed today. |

### 메인홀 낙하 슈트 `EV_CH04_MAINHALL_CHUTE`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 523 | 내레이션 | Qwen 목소리 A | 슈트 입구에 손자국이 남아 있다. 누군가 여기로 내려갔다. | Close look at handprints at the chute mouth, then a quiet certainty that someone went down here. |
| 524 | 내레이션 | Qwen 목소리 A | 아래에서 올라오는 공기가 미지근하다. 아직 사람이 있다는 뜻이다. | Lukewarm air noted plainly, then a small hopeful lift at the meaning that people are still below. |

### 냉장 상자 앞을 막아서다 `EV_CH04_ENTRY_OUTCOME_GO`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 525 | 내레이션 | Qwen 목소리 A | 수송 터널로 들어가 냉장 상자 앞부터 막았다. 안쪽 온도계는 아직 초록불이었다. | Brisk report of entering and guarding the crate, then a small relieved note that the gauge was still green. |
| 526 | 내레이션 | Qwen 목소리 A | 첫 배분 지점까지 상자를 밀고 갔다. 바퀴 하나가 계속 한쪽으로 돌았다. | Effort of pushing the crate described plainly, then a dry, weary detail of the wheel pulling to one side. |

### 축전기로 냉장 회선을 살리다 `EV_CH04_ENTRY_OUTCOME_CAPACITOR`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 527 | 내레이션 | Qwen 목소리 A | 축전기를 연결하자 냉장 회선 세 칸이 다시 살아났다. 상자가 깨지기 전이었다. | Satisfied report of three cooling lines coming back, then a quiet, relieved close that it was before the crates broke. |
| 528 | 내레이션 | Qwen 목소리 A | 회선을 쥔 쪽이 온도를 정하게 됐다. 축전기 잔량은 절반으로 줄었다. | Cooler observation that whoever holds the line sets the temperature, then a dry note of the charge halved. |

### 렌즈로 적재 표를 읽다 `EV_CH04_ENTRY_OUTCOME_LENS`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 529 | 내레이션 | Qwen 목소리 A | 렌즈로 멀리서 적재 표를 읽었다. 상자 여섯 개 중 두 개는 표에 없었다. | Calm account of reading the manifest from afar, then sharper attention on two boxes missing from the list. |
| 530 | 내레이션 | Qwen 목소리 A | 가까이 가지 않고도 목록을 얻었다. 표에 없는 둘이 어디로 가는지는 아직 모른다. | Mild satisfaction at gaining the list safely, then a lingering unease about where the unlisted two are going. |

### 센서를 끊어 피커를 세우다 `EV_CH04_BOSS_PICKER_OUTCOME_CUT`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 531 | 내레이션 | Qwen 목소리 A | 순서 센서를 끊자 피커 라인이 통째로 멎었다. 퇴로가 열리고 진입권 하나를 챙겼다. | Decisive aftermath, the line stopping dead, then a steadier note of the exit opening and a pass secured. |
| 532 | 내레이션 | Qwen 목소리 A | 멈춘 라인 위에 분류 안 된 상자가 그대로 쌓였다. 누구 건지 적혀 있지 않았다. | Quieter, unsorted boxes piled on the stopped line, closing gravely on nobody's name written on them. Speak a little slower than normal. |

### 라인을 돌린 채 물자만 빼내다 `EV_CH04_BOSS_PICKER_OUTCOME_KEEP`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 533 | 내레이션 | Qwen 목소리 A | 라인을 돌린 채로 물자만 빼냈다. 라인은 계속 돌았고, 우리 몫은 그 틈에 빼 왔다. | Practical recounting of pulling supplies while the line ran, steady, with a dry note on slipping our share out. |
| 534 | 내레이션 | Qwen 목소리 A | 기계 돌아가는 소리가 홀 전체에 울렸다. 손등은 벨트에 쓸렸다. 문정 사람들은 우리가 라인을 멈추지 않은 걸 봤다. | Machine noise filling the hall, a beat on the scraped hand, then a heavier close that the Munjeong people saw us not stop it. |

### 연결쇠를 풀어 화차를 밀다 `EV_CH04_RAIL_JAM_OUTCOME_LINK`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 535 | 내레이션 | Qwen 목소리 A | 의료 상자 사이 연결쇠를 풀어 인계 선로를 열었다. 화차가 한 칸씩 밀려 나갔다. | Matter-of-fact account of unlocking the couplings, then a steady image of cars rolling out one by one. |
| 536 | 내레이션 | Qwen 목소리 A | 쇠 풀리는 소리가 두 번 났다. 문정 물류 쪽은 이 선로를 다시 쓸 수 있게 됐다. | Two clanks noted precisely, then a quietly positive close that Munjeong logistics can use the line again. |

### 선로를 끊고 걸어 넘다 `EV_CH04_RAIL_JAM_OUTCOME_WALK`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 537 | 내레이션 | Qwen 목소리 A | 선로를 끊고 걸어서 넘어갔다. 상자는 손으로 옮겼다. | Plain, tired report of cutting the line and walking, then the boxes carried by hand stated flatly. |
| 538 | 내레이션 | Qwen 목소리 A | 자갈 위를 오래 걸어 무릎이 굳었고 어깨가 쓸렸다. 아래층 사람들이 그 짐을 받았다. | Physical strain of stiff knees and scraped shoulders, then a softer close on the people below receiving the load. Speak a little slower than normal. |

### 경비를 셔터 안에 가두다 `EV_CH04_SECURITY_SWEEP_OUTCOME_SHUTTER`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 539 | 내레이션 | Qwen 목소리 A | 보안 셔터를 내려 경비를 사무실 안에 가뒀다. 문 아래로 불빛만 새어 나왔다. | Brief tactical report of trapping the guards, then a quieter image of light leaking under the door. |
| 540 | 내레이션 | Qwen 목소리 A | 셔터가 내려앉는 소리가 한 번 났다. 문정 물류 쪽은 그 사무실이 조용해진 것을 반겼다. | Single heavy shutter thud noted, then a dry note that Munjeong logistics welcomed the silence. |

### 보안 기록을 통째로 복사하다 `EV_CH04_SECURITY_SWEEP_OUTCOME_COPY`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 541 | 내레이션 | Qwen 목소리 A | 보안 기록을 통째로 복사했다. 출입 시각과 배지 번호가 같은 줄에 있었다. | Methodical report of copying everything, then a sharpened interest that times and badge numbers sat on one line. |
| 542 | 내레이션 | Qwen 목소리 A | 복사기가 한참 뜨겁게 돌았고, 그만큼 시간이 들었다. 기록국은 그 기록을 전부 받았다. | Copier running hot and time lost, said wearily, then a plain close that the records office got it all. |

### 컨베이어로 매복을 밀어내다 `EV_CH04_LOADING_AMBUSH_OUTCOME_CONVEYOR`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 543 | 내레이션 | Qwen 목소리 A | 고장 난 컨베이어를 억지로 돌려, 숨어 있던 놈들을 로비 밖으로 밀어냈다. 벨트가 중간에 찢어졌다. | Forceful recounting of forcing the conveyor and pushing them out, then a blunt drop as the belt tears. Speak a little faster than normal. |
| 544 | 내레이션 | Qwen 목소리 A | 찢어진 벨트에 손바닥이 베였고 기름이 옷에 배었다. 로비는 지나갈 수 있게 됐다. | Wincing understatement of the cut palm and oil, then a calmer close that the lobby is passable. |

### 지게차로 통로를 막다 `EV_CH04_LOADING_AMBUSH_OUTCOME_BLOCK`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 545 | 내레이션 | Qwen 목소리 A | 지게차를 밀어 통로를 막고 돌아 나왔다. 뒤쪽이 완전히 닫혔다. | Brisk account of blocking with the forklift and backing out, then final and firm that the rear is sealed. Speak a little faster than normal. |
| 546 | 내레이션 | Qwen 목소리 A | 쇠가 벽에 부딪히는 소리가 길게 울렸다. 돌아 나온 만큼 늦었고, 지하시장 쪽은 막힌 그 길을 써먹는다. | Long metal echo described, then a dry, slightly sour note that the delay helps the underground market. |

### 선로부터 살피다 `EV_CH04_LINE_PREP_OUTCOME_RAIL`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 547 | 내레이션 | Qwen 목소리 A | 선로부터 살폈다. 이음매 두 곳이 어긋나 있었다. | Careful inspection report, plain, then an alert note on two misaligned joints. |
| 548 | 내레이션 | Qwen 목소리 A | 살피는 동안 발소리가 홀에 퍼졌다. 분류 라인은 아직 돌고 있었다. | Footsteps spreading through the hall noted quietly, then a low tension that the line was still running. |

### 사람 배치부터 정하다 `EV_CH04_LINE_PREP_OUTCOME_PEOPLE`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 549 | 내레이션 | Qwen 목소리 A | 선로보다 사람 배치를 먼저 정했다. 12명이 어디 설지 종이에 적었다. | Steady and deliberate, people placed before rails, then a precise note of writing twelve positions on paper. |
| 550 | 내레이션 | Qwen 목소리 A | 적는 동안 라인은 계속 돌았고 시간이 밀렸다. 아래층 사람들이 그 종이를 봤다. | Time slipping as the line ran, said with mild strain, then a quiet close that the people below saw the paper. |

### 적재함을 열다 `EV_CH04_EMBANKMENT_SWEEP_OUTCOME_HAUL`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 551 | 내레이션 | Qwen 목소리 A | 둑 아래로 내려가 적재함을 열었다. 안쪽 절반이 아직 젖지 않았다. | Practical report of opening the cargo box, then a small pleased note that half was still dry. |
| 552 | 내레이션 | Qwen 목소리 A | 등에 진 무게가 둑을 오르는 동안 계속 늘었다. 문정 쪽은 그 적재함 번호를 안다. | Growing weight on the climb described wearily, then a cooler awareness that Munjeong knows that box number. Speak a little slower than normal. |

### 위치만 표시하고 지나다 `EV_CH04_EMBANKMENT_SWEEP_OUTCOME_MARK`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 553 | 내레이션 | Qwen 목소리 A | 위치만 표시하고 둑길을 지났다. 적재함은 열지 않았다. | Restrained account of marking and passing by, then a plain note that the box stayed closed. |
| 554 | 내레이션 | Qwen 목소리 A | 지나가는 발소리가 줄었다. 표시는 다음 사람이 읽을 수 있게 남았다. | Quieter footsteps noted softly, then a gentle purposeful close about leaving the mark for the next person. Speak a little slower than normal. |

### 도는 환기구를 세다 `EV_CH04_EMBANKMENT_WATCH_OUTCOME_COUNT`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 555 | 내레이션 | Qwen 목소리 A | 환기구가 몇 개나 도는지 끝까지 셌다. 14개 중 9개만 돌고 있었다. | Patient counting recalled, then a precise, quietly telling result of nine out of fourteen turning. |
| 556 | 내레이션 | Qwen 목소리 A | 세는 동안 바람이 계속 등을 밀었고 시간이 들었다. 어느 쪽이 살아 있는지는 이제 안다. | Wind pushing the back and time spent, said with fatigue, then a firm satisfied close that we now know which side lives. |

### 바람이 멎기 전에 건너다 `EV_CH04_EMBANKMENT_WATCH_OUTCOME_CROSS`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 557 | 내레이션 | Qwen 목소리 A | 바람이 멎기 전에 둑을 건넜다. 발밑 흙이 두 번 무너졌다. | Quick crossing recalled tightly, then a tense beat on the ground crumbling twice underfoot. Speak a little faster than normal. |
| 558 | 내레이션 | Qwen 목소리 A | 건너는 소리가 물 위로 퍼졌다. 지하시장 쪽은 이 시간대에 둑을 쓰는 사람을 안다. | Sound spreading over water noted plainly, then a cool warning that the market knows who crosses at this hour. |

### 명단을 손으로 베끼다 `EV_CH04_RAIL_MANIFEST_OUTCOME_MANIFEST`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 559 | 내레이션 | Qwen 목소리 A | 명단을 손으로 베껴 기록국으로 넘겼다. 이름이 스물셋, 빈칸이 아홉이었다. | Careful account of copying by hand, then a grave counting of twenty-three names and nine blanks. Speak a little slower than normal. |
| 560 | 내레이션 | Qwen 목소리 A | 베끼는 데 시간이 들었고 손이 굳었다. 기록국은 빈칸까지 그대로 받았다. | Stiff hands and lost time admitted plainly, then a quiet close that the office received even the blanks. |

### 수령품만 챙기다 `EV_CH04_RAIL_MANIFEST_OUTCOME_STOCK`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 561 | 내레이션 | Qwen 목소리 A | 장부는 두고, 남은 물건만 챙겼다. 상자 네 개가 나왔다. | Practical, leaving the ledger behind and taking goods, then a flat count of four boxes. |
| 562 | 내레이션 | Qwen 목소리 A | 상자를 옮기는 소리가 인계장에 울렸다. 지하시장 쪽은 그런 물건의 값을 안다. | Echo of moving boxes noted, then a cool knowing close that the market knows the worth of such things. |

### 잠긴 칸을 부수다 `EV_CH04_SECURITY_LOCKERS_OUTCOME_FORCE`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 563 | 내레이션 | Qwen 목소리 A | 잠긴 칸을 부수고 안을 확인했다. 셋 중 둘은 비어 있었다. | Brisk report of breaking in, then a flat disappointment that two of three were empty. Speak a little faster than normal. |
| 564 | 내레이션 | Qwen 목소리 A | 부수는 소리가 사무실 밖까지 갔다. 남은 하나에서 나온 것은 챙겼다. | The noise carrying outside noted with concern, then a plain close on taking what the last one held. |

### 이름표만 옮겨 적다 `EV_CH04_SECURITY_LOCKERS_OUTCOME_NAMES`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 565 | 내레이션 | Qwen 목소리 A | 이름표만 옮겨 적고 칸은 닫아 뒀다. 열둘 중 넷이 같은 성이었다. | Careful, restrained account of copying tags, then a quietly curious note that four share a surname. |
| 566 | 내레이션 | Qwen 목소리 A | 적는 데 시간이 들었다. 기록국과 아래층 양쪽이 그 이름들을 기다린다. | Time taken stated simply, then a weightier close that both the office and the floor below await those names. |

### 대피선 안으로 들어가다 `EV_CH04_TUNNEL_SIDING_OUTCOME_ENTER`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 567 | 내레이션 | Qwen 목소리 A | 카트를 밀어내고 대피선으로 들어갔다. 안쪽 공기에서 쇳물 냄새가 났다. | Pushing in recounted steadily, then a lower, uneasy note on the smell of molten metal. |
| 568 | 내레이션 | Qwen 목소리 A | 오래 있을 곳은 아니었다. 이 대피선을 쓰는 건 지하시장 사람들이다. | Short judgement that this is no place to stay, then a cool note on who uses the siding. |

### 카트로 대피선을 막다 `EV_CH04_TUNNEL_SIDING_OUTCOME_SEAL`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 569 | 내레이션 | Qwen 목소리 A | 카트를 더 쌓아 대피선을 막았다. 뒤에서 오는 것도 여기서 멈춘다. | Firm report of stacking carts, then a resolved close that whatever follows stops here. |
| 570 | 내레이션 | Qwen 목소리 A | 쌓는 데 시간이 걸렸고 팔이 굳었다. 위층 사람들은 막힌 쪽을 좋아한다. | Stiff arms and lost time noted wearily, then a dry remark that the upper floors like it sealed. |

### 이름표를 떼고 다 싣다 `EV_CH04_COLD_ROOM_TALLY_OUTCOME_ALL`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 571 | 내레이션 | Qwen 목소리 A | 이름표를 떼고 약품을 전부 실었다. 상자가 짐칸에 꽉 찼다. | Plain report of loading everything, then a heavy fullness on the cargo bay packed tight. |
| 572 | 내레이션 | Qwen 목소리 A | 무게가 늘어 바퀴가 눌렸다. 어느 상자가 누구 것이었는지는 이제 알 수 없다. | Weight pressing the wheels noted, then a quieter, regretful close that ownership can no longer be known. Speak a little slower than normal. |

### 이름표대로 나눠 싣다 `EV_CH04_COLD_ROOM_TALLY_OUTCOME_KEEP`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 573 | 내레이션 | Qwen 목소리 A | 이름표대로만 나누어 실었다. 표가 없는 상자 넷은 그대로 뒀다. | Careful loading by name described, then a measured note of four untagged boxes left behind. |
| 574 | 내레이션 | Qwen 목소리 A | 나누는 데 시간이 오래 걸렸다. 아래층 사람들은 자기 이름이 붙은 것을 받았다. | Long sorting admitted plainly, then a warmer close that people below got what bore their names. Speak a little slower than normal. |

### 쪽지를 전부 찍다 `EV_CH04_LOBBY_BOARD_OUTCOME_PHOTO`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 575 | 내레이션 | Qwen 목소리 A | 게시판 쪽지를 전부 사진으로 찍었다. 서른한 장이었고, 그중 네 장은 같은 글씨였다. | Methodical account of photographing every note, then a focused beat on four in the same hand. |
| 576 | 내레이션 | Qwen 목소리 A | 찍는 동안 로비에 서 있어야 했다. 기록국은 서른한 장 전부를 받았다. | Standing exposed in the lobby noted with slight unease, then a plain close that all thirty-one reached the office. |

### 게시판 옆에서 기다리다 `EV_CH04_LOBBY_BOARD_OUTCOME_WAIT`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 577 | 내레이션 | Qwen 목소리 A | 게시판 옆에서 누가 오나 기다렸다. 두 명이 왔고, 한 명은 쪽지를 떼어 갔다. | Patient waiting recalled quietly, then an alert note on two arrivals and one removing a note. |
| 578 | 내레이션 | Qwen 목소리 A | 기다린 시간만큼 늦어졌다. 아래층 사람들은 누가 왔는지 알게 됐다. | Lateness admitted simply, then a measured close that the people below learned who came. |

### 슈트를 타고 내려가다 `EV_CH04_MAINHALL_CHUTE_OUTCOME_DESCEND`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 579 | 내레이션 | Qwen 목소리 A | 슈트를 타고 아래층으로 내려갔다. 사람들이 있는 층에 직접 닿았다. | Brisk descent recalled plainly, then a relieved landing on reaching the floor with people directly. |
| 580 | 내레이션 | Qwen 목소리 A | 내려오는 동안 등이 금속에 쓸렸다. 아래층은 위에서 사람이 내려온 것을 봤다. | Back scraping metal noted as a wince, then a softer close that those below saw someone come down. |

### 슈트로 신호만 보내다 `EV_CH04_MAINHALL_CHUTE_OUTCOME_SIGNAL`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 581 | 내레이션 | Qwen 목소리 A | 슈트에 대고 신호만 내려보냈다. 짧게 세 번 두드리고, 한 번 길게. | Quiet and precise, describing the signal knocks, three short and one long, paced to match. Speak a little slower than normal. |
| 582 | 내레이션 | Qwen 목소리 A | 소리만 아래로 내려가고, 우리는 홀에 남았다. 그 신호는 문정 사람들이 쓰는 방식이다. | Only sound going down while we stay, said evenly, then a knowing close that this is how Munjeong people signal. |

## CH05

### 미러센터 접근 `EV_CH05_ENTRY`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 583 | 내레이션 | Qwen 목소리 A | 외곽문 판독기 화면에 칸 세 개가 차례로 뜬다. 배송 배지, 보안 배지, 진입권. | Steady and observant as three slots appear in turn, then the three items read out evenly, each given a small beat. Speak a little slower than normal. |
| 584 | 내레이션 | Qwen 목소리 A | 꺼진 판독기 옆 정비 덕트에서 먼지 섞인 바람이 샌다. 건물 안쪽에서 오는 구조 무전은 잡음에 묻힌다. | Close detail of dusty air from the duct, then a quieter, concerned close as the rescue radio drowns in static. |
| 585 | 김아라 | CosyVoice3 | 정규 인증은 세 칸이 다 차야 열려요. 하나라도 비면… 남는 건 판독기 옆 정비 덕트. | 어조 **earnest** → 请用认真、诚恳的语气说一句话。 · 참고: Clear and precise about the full authentication, then slows at the ellipsis and lands the duct as the only remaining option. |
| 586 | 김아라 | CosyVoice3 | 안에 들어오면 지도로 길을 찾을 수 있어요. 기록은… 여기서 무슨 일이 있었는지 남겨 주고요. | 어조 **tender** → 请用温和、带着安慰的语气说一句话。 · 참고: Practical reassurance about the map inside, then pauses at the ellipsis and softens into asking that the record be kept. |
| 587 | 한소명 | CosyVoice3 | 세 칸 다 채운 사람만 들이면, 바깥에서 약 기다린 사람은 또 번호가 되겠네. | 어조 **bitter** → 请用苦涩、带着讽刺的语气说一句话。 · 참고: Tired, sigh-weighted objection built through the conditional, landing bitterly on people outside becoming numbers again. |
| 588 | 김아라 | CosyVoice3 | 그래서 덕트를 남겨 둔 거야. 규칙 밖 사람도 들이려면, 안에서 누군가는 위험을 떠안아야 해. | 어조 **resolved** → 请用下定决心的语气坚定地说一句话。 · 참고: Direct and composed, explaining why the duct was left, then firmer on the clause that someone inside must carry the risk. |
| 589 | 시스템 | Qwen 목소리 A | 판독기 세 칸을 다 못 채우면, 남는 길은 정비 덕트뿐이다. 그 길은 몸으로 비싸게 치른다. | Plain conditional about the three slots, then the second sentence lowers, noting the duct is paid for dearly with the body. |
| 590 | 시스템 | Qwen 목소리 A | 경사로에 몰린 무리를 뚫고 나면, 죽은 캠퍼스 로비가 나온다. 거기 단말에서 무엇부터 볼지 정해야 한다. | Forward-looking and steady, breaking through to the dead lobby, then a focused note on deciding what to check first. |
| 591 | 내레이션 | Qwen 목소리 A | 먼저 실어 보낸 냉장 상자 덕에 회복 물자는 남았다. 한소명은 뒤칸으로 밀린 사람들 이름을 자꾸 입에 올린다. | Measured relief at supplies kept, then heavier as he keeps naming the people pushed to the back. Speak a little slower than normal. |
| 592 | 내레이션 | Qwen 목소리 A | 명단을 먼저 보낸 덕에 사람 수는 지켰다. 깨진 의료 상자만큼, 앞으로 치료에 쓸 약은 모자라다. | Small satisfaction at keeping people, then a sober turn on the medicine that will be short. |

### 죽은 캠퍼스 로비 `EV_CH05_LOBBY_MAPPING`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 593 | 내레이션 | Qwen 목소리 A | 안내 단말의 지도가 깜박인다. 경비 서버는 자동 삭제까지 남은 시간을 세고 있다. | Observant of the blinking map, then a cooler, ticking tension as the server counts down to deletion. |
| 594 | 내레이션 | Qwen 목소리 A | 복도 끝 두 문 위에 냉각실과 기록실 표지가 번갈아 켜진다. | Quiet, alternating rhythm as the cooling room and records room signs light up in turn at the corridor's end. Speak a little slower than normal. |
| 595 | 윤해인 | CosyVoice3 | 지도부터면 조용히 갈 수 있어. | 어조 **dry** → 请用平淡、干巴巴的语气说一句话。 · 참고: Short understated suggestion, plain and dry, closing level on the quiet route. |
| 596 | 윤해인 | CosyVoice3 | 기록을 건드리면 물자는 나오겠지. 경비도 같이 깨고. | 어조 **worried** → 请用担忧、不安的语气说一句话。 · 참고: Concedes the supplies flatly, short pause, then a drier warning that the guards wake too. |
| 597 | 시스템 | Qwen 목소리 A | 지도에 남긴 표시와 챙긴 로그를 보고, 앞으로 갈 길을 정한다. | Neutral planning tone, marks and logs reviewed, closing evenly on deciding the way forward. |

### 공중 보행로 가든 `EV_CH05_SKYWALK`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 598 | 내레이션 | Qwen 목소리 A | 인증값, 공개 범위, 김아라 구조. 셋 다 냉각이 버티는 동안 끝내야 한다. | Lists three tasks with deliberate weight on each, then tightens on finishing while the cooling still holds. |
| 599 | 내레이션 | Qwen 목소리 A | 공중 보행로 아래로 냉각기 돌아가는 소리가 낮게 들린다. 유리 바닥에 먼지 발자국이 한 줄 나 있다. | Low hum of coolers described softly, then a quieter, alert note on a single line of dusty footprints. Speak a little slower than normal. |

### 냉각실 밸브 `EV_CH05_COOLING_ROUTE`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 600 | 내레이션 | Qwen 목소리 A | 냉각관 표면에 서리가 번진다. 우회 회로에는 과열 경고가 떠 있다. | Frost spreading noted with cold attention, then a sharper note at the overheating warning on the bypass. |
| 601 | 내레이션 | Qwen 목소리 A | 수동 밸브 옆에는 냉각 젤 보관함이 하나 남아 있다. | Calm, plain observation of a single gel box left beside the manual valve. |
| 602 | 윤해인 | CosyVoice3 | 이 냉각관은 격리실 쪽까지 이어져 있어. 우회로를 열면 그쪽이 먼저 더워져. | 어조 **worried** → 请用担忧、不安的语气说一句话。 · 참고: Explains the pipe running to isolation in dry fact, then a quieter worry that the bypass heats that side first. |
| 603 | 윤해인 | CosyVoice3 | 시간이 좀 걸려도, 제대로 식혀서 안정시키고 가자. 젤은 덤이고. | 어조 **casual** → 请用轻松、漫不经心的语气说一句话。 · 참고: Patient recommendation to do it properly, steady, then a light dry aside that the gel is a bonus. |
| 604 | 시스템 | Qwen 목소리 A | 냉각관을 어떻게 다뤘는지는 격리실 앞까지 그대로 따라온다. | Measured statement that how the pipe is handled follows right to the isolation room door. |

### 김아라 `EV_CH05_KIM_ARA`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 605 | 내레이션 | Qwen 목소리 A | 격리문 너머 김아라가 접근 키를 유리창에 들어 보인다. | Still and tense, a woman behind the isolation door holding up a key to the glass, delivered quietly. Speak a little slower than normal. |
| 606 | 내레이션 | Qwen 목소리 A | 데이터실 삭제까지 남은 시간과, 격리문 압력이 버틸 시간이 같이 줄어든다. | Builds pressure evenly as two clocks shrink together, deletion and door pressure, ending taut and low. |
| 607 | 김아라 | CosyVoice3 | 나부터 꺼내 주면, 접근 키는 바로 줄게요. | 어조 **earnest** → 请用认真、诚恳的语气说一句话。 · 참고: Clear conditional offer through the glass, composed and precise, the promise of the key closing firmly. |
| 608 | 김아라 | CosyVoice3 | 데이터부터 가도 돼요. 그렇게 정했다는 것만… 없던 일로 하진 마요. | 어조 **pleading** → 请用恳求的语气说一句话。 · 참고: Grants the other option calmly, then slows at the ellipsis into a quiet plea not to pretend it never happened. |
| 609 | 한소명 | CosyVoice3 | 약 상자를 뒤로 미룬 건 나야. 사람까지 그렇게는 못 해. | 어조 **resolved** → 请用下定决心的语气坚定地说一句话。 · 참고: Owns his past choice with a heavy breath, then firms, refusing to do the same with a person. |
| 610 | 한소명 | CosyVoice3 | 데이터부터 가겠다면 격리문은 내가 다시 두드릴게. 그건 네가 정하는 게 아니야. | 어조 **held_anger** → 请用压抑着愤怒的语气说一句话。 · 참고: Conditional, steady, promising to knock on the door himself, then a flat, unbending close that it is not yours to decide. |
| 611 | 시스템 | Qwen 목소리 A | 격리문은 한 번 닫히면 다시 안 열린다. 구조를 미루면 김아라는 돌아오지 못한다. 살았는지 죽었는지는 그대로 기록에 남는다. | Stark and measured: the door closes for good, the cost of delay stated plainly, ending grave on the record of life or death. Speak a little slower than normal. |

### 공개 자료 접속 `EV_CH05_DATA_ACCESS`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 612 | 내레이션 | Qwen 목소리 A | 독도 인증 파형과 남부 회랑 지도가 같은 화면에 겹쳐 뜬다. | Observant and close, two documents overlapping on one screen, given a faint sense of significance. Speak a little slower than normal. |
| 613 | 내레이션 | Qwen 목소리 A | 공개 범위를 고르는 눈금이 세 칸이다. 기록 보관, 제한 공개, 전면 송출. | Explains the three-step scale evenly, then reads out the three options with a deliberate beat between each. |
| 614 | 윤해인 | CosyVoice3 | 이 파형, 구조 방송 아니야. 누굴 들일지 거르는 인증선이지. | 어조 **cold_polite** → 请用冷淡、有礼貌的语气说一句话。 · 참고: Flat correction that it is no rescue broadcast, then a colder, quieter reveal that it is a screening line. |
| 615 | 윤해인 | CosyVoice3 | 규칙은 내보내고, 사람 위치는 지우자. 그게 기록국 일이야. | 어조 **resolved** → 请用下定决心的语气坚定地说一句话。 · 참고: Practical plan to release rules and erase locations, then a steady, convinced close on this being the bureau's job. |
| 616 | 한소명 | CosyVoice3 | 공개하면 바깥 사람 위치까지 같이 흘러. 기록을 살리려다 사람을 표적으로 만들 순 없어. | 어조 **worried** → 请用担忧、不安的语气说一句话。 · 참고: Worried warning that locations spill too, then a firmer refusal to make people into targets to save records. |
| 617 | 김아라 | CosyVoice3 | 이름이랑 위치는 지우고, 구조 규칙하고 선별 규칙만 내보내면 돼. 숨기는 거랑 보호하는 건 달라. | 어조 **earnest** → 请用认真、诚恳的语气说一句话。 · 참고: Precise and patient, specifying what to remove and what to release, then a clear distinction between hiding and protecting. |
| 618 | 한소명 | CosyVoice3 | 그 선은 네가 지켜. 공개할 거면 살아 있는 사람 위치부터 가려. | 어조 **firm** → 请用坚定、克制的语气说一句话。 · 참고: Grudging acceptance placing the line on her, then a firm condition to cover living people's locations first. |
| 619 | 내레이션 | Qwen 목소리 A | 격리실 채널은 끝내 응답이 없었다. 신원과 위치를 어디까지 가릴지, 김아라 없이 남은 사람들이 정해야 한다. | Heavy silence from the channel stated quietly, then a slower, grieving weight on deciding without her. Speak a little slower than normal. |
| 620 | 내레이션 | Qwen 목소리 A | 격리실과는 아직 연결이 안 됐다. 격리문 너머에 물어볼 새도 없이, 어디까지 공개할지 먼저 정해야 한다. | Uneasy note of no connection yet, then a pressing, slightly faster close that the scope must be decided first. |
| 621 | 시스템 | Qwen 목소리 A | 인증 항목이 네 칸 뜬다. 신원, 검역, 경로, 수용량. 하나라도 비면 그 사람은 명단에서 빠진다. | Clinical reading of four fields, each item spaced evenly, then a cold, flat close on being dropped from the list. Speak a little slower than normal. |
| 622 | 시스템 | Qwen 목소리 A | 결재자 이름은 지워져 있다. 직책 코드 뒤로 똑같은 승인 해시만 세 번 되풀이된다. | Notes the erased approver plainly, then a quieter, uneasy weight on the same code repeating three times. Speak a little slower than normal. |
| 623 | 시스템 | Qwen 목소리 A | 많이 공개할수록 진실은 멀리 가고, 그만큼 소리도 커진다. | Balanced trade-off, truth travelling further, then a measured warning that the noise rises with it. |

### 미러코어 접합체 '회선' `EV_CH05_BOSS_LINES`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 624 | 내레이션 | Qwen 목소리 A | 코어를 감싼 광섬유가 팔다리처럼 천장까지 뻗어 있다. 미러코어 접합체, 회선이다. | Low, controlled dread as fibers stretch like limbs to the ceiling, then naming the creature in a quiet, cold voice. Speak a little slower than normal. |
| 625 | 내레이션 | Qwen 목소리 A | 하강 관문 화면에 길이 두 개 뜬다. 보존, 그리고 긴급 파괴. | Focused, terse reading of two options on the screen, preservation then emergency destruction, spaced deliberately. |
| 626 | 윤해인 | CosyVoice3 | 회선을 살려 두면, 다음 문은 읽어 낼 수 있어. | 어조 **calm** → 请用冷静、低沉的语气说一句话。 · 참고: Quick, level assessment that keeping the line lets the next door be read, closing plain. |
| 627 | 윤해인 | CosyVoice3 | 부수면 숨긴 게 나와. 그 아래 길은 같이 죽고. | 어조 **grave** → 请用沉重、严肃的语气慢慢地说一句话。 · 참고: Dry counterpart, breaking reveals what was hidden, then lower that the path below dies with it. |
| 628 | 김아라 | CosyVoice3 | 저 코어가 독도 인증선을 되쏘는 거울이야. 구조 방송이 아니라 검역 인증선. | 어조 **held_anger** → 请用压抑着愤怒的语气说一句话。 · 참고: Clear identification of the core as a mirror, then a precise, harder correction naming it a quarantine screening line. |
| 629 | 김아라 | CosyVoice3 | 나는 부수는 쪽이야. 나를 가둔 규칙이 저기서 나왔으니까. 그래도 결정은 그쪽이 해. | 어조 **bitter** → 请用苦涩、带着讽刺的语气说一句话。 · 참고: States her bias openly, then a quieter, bitter reason, and finally steadies to hand the decision back with restraint. |
| 630 | 시스템 | Qwen 목소리 A | 코어를 어떻게 했는지, 탈출 준비는 됐는지. 오늘 밤 마지막 기록은 그것부터 적는다. | Two short questions read as plain record items, then a grave close that tonight's last entry begins with them. Speak a little slower than normal. |

### 남하 결정 `EV_CH05_EXTRACTION`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 631 | 내레이션 | Qwen 목소리 A | 벙커 중계반에서 옥상 송신등 표시가 꺼진다. 남은 건 지하로 내려가는 관문 표시뿐이다. | Quiet ending as the rooftop transmitter light goes out, then a lower note that only the descending gate remains. Speak a little slower than normal. |
| 632 | 내레이션 | Qwen 목소리 A | 구조 요청을 보냈던 무전 기록과 데이터 봉투를, 코어 상태표 옆에 내려놓는다. | Careful, deliberate action of laying the radio record and data envelope beside the core status sheet, measured and still. Speak a little slower than normal. |
| 633 | 윤해인 | CosyVoice3 | 사람하고 기록을 따로 세면 또 같은 실수야. | 어조 **firm** → 请用坚定、克制的语气说一句话。 · 참고: Dry, pointed warning against counting people and records separately, closed flat on the same mistake. |
| 634 | 윤해인 | CosyVoice3 | 하강 관문은 뭘 공개했고 뭘 부쉈는지부터 읽어. | 어조 **dry** → 请用平淡、干巴巴的语气说一句话。 · 참고: Plain statement of what the gate reads first, steady and unemotional, ending on what was broken. |
| 635 | 김아라 | CosyVoice3 | 센터 문은 닫아도 네가 보낸 규칙은 남아. 다음 사람은 이 기록으로 선별표를 다시 볼 수 있어. | 어조 **tender** → 请用温和、带着安慰的语气说一句话。 · 참고: Quietly reassuring, the rules outlasting the closed door, then a hopeful but measured close about the next person reviewing. |
| 636 | 한소명 | CosyVoice3 | 사람부터 지켜 준 기록이면 가져가. 또 숫자부터 세면, 여기서 막을 거야. | 어조 **firm** → 请用坚定、克制的语气说一句话。 · 참고: Grants permission conditionally, then a firm, lowered warning that he will stop it if numbers come first again. |
| 637 | 김아라 | CosyVoice3 | 그 약속까지 넘길 때 같이 적어. 내가 살든 못 살든, 누구도 기준을 혼자 숨기지 못하게. | 어조 **resolved** → 请用下定决心的语气坚定地说一句话。 · 참고: Earnest request to write the promise down, then steadier through the clause about her own fate, landing resolute on no one hiding the standard. |
| 638 | 내레이션 | Qwen 목소리 A | 격리실 무전 기록은 마지막 호출 두 번을 끝으로 끊겨 있었다. | Quiet, heavy statement that the radio log ends after two last calls, kept restrained. Speak a little slower than normal. |
| 639 | 내레이션 | Qwen 목소리 A | 생존자 명단의 김아라 칸은 비어 있다. 데려오지 못한 그 이름도 인계 봉투에 같이 넣어 봉했다. | Blank space on the list noted softly, then a slower, grieving close as her name is sealed into the envelope. Speak a little slower than normal. |
| 640 | 내레이션 | Qwen 목소리 A | 여의도에 남은 오태식의 무전이 미러센터 벙커 중계반에 잡혔다. | Plain report of a distant radio voice reaching the bunker relay, steady with a faint sense of arrival. |
| 641 | 오태식 | CosyVoice3 | 사람은 남하로 인계했다. 기록은 여의도에 남겼다. | 어조 **grave** → 请用沉重、严肃的语气慢慢地说一句话。 · 참고: Low, slow, procedural report in two paired sentences, each closing downward like a stamp, no sentiment at all. |
| 642 | 오태식 | CosyVoice3 | 가져갈 건 네 수령표다. 남을 건 내 손도장이다. | 어조 **resolved** → 请用下定决心的语气坚定地说一句话。 · 참고: Same pressed low voice, the first sentence handing over, the second turning it to what stays behind, settling to the floor. |
| 643 | 시스템 | Qwen 목소리 A | 봉인하고 나면 다시 돌아올 수 없다. 미러센터의 불빛은 여기서 끝난다. | Final, measured statement of no return, a pause, then a quieter close as the center's light ends here. Speak a little slower than normal. |

### 독도 신호 정체 `EV_CH05_SIGNAL_RELAY`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 644 | 내레이션 | Qwen 목소리 A | 보행로 중계기 표시등은 두 칸만 켜져 있고, 한 칸은 꺼져 있다. | Observant count of the indicator lights, two lit, then a quieter note on the one dark. |
| 645 | 내레이션 | Qwen 목소리 A | 독도 신호의 박자가 화면 구석에서 반복된다. 여의도 옥상에서 처음 들은 그 박자다. | Rhythm of the signal noted carefully, then a softer recognition that it is the beat first heard on the rooftop. Speak a little slower than normal. |
| 646 | 내레이션 | Qwen 목소리 A | 내보내면 모두가 듣고, 잠그면 이 방에 있는 사람만 안다. | Balanced choice in two halves, broadcasting to all versus locking to this room, the second half lower and closer. |
| 647 | 시스템 | Qwen 목소리 A | 독도 쪽으로 고정한 주파수는 이제 양쪽에서 들린다. 부르는 쪽도, 찾는 쪽도. | Plain statement that both sides can hear it now, then a cooler, deliberate naming of callers and seekers. |

### 격리 구역 격벽 `EV_CH05_CONTAINMENT_BREACH`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 648 | 내레이션 | Qwen 목소리 A | 아크-P 서버홀 격리문이 안쪽에서 한 번 크게 울렸다. 문틀 위 경고등이 붉게 바뀐다. | Sudden heavy boom from inside described tensely but quietly, then the warning light turning red noted low. Speak a little faster than normal. |
| 649 | 내레이션 | Qwen 목소리 A | 격벽 레일에 먼지가 없다. 최근에 한 번 닫혔다. | Close observation, no dust on the rail, then a flat, telling inference that it was shut recently. |
| 650 | 시스템 | Qwen 목소리 A | 격벽이 열린 쪽으로 공기가 먼저 빠져나갔다. 서류 몇 장이 따라 날렸다. | Air rushing out described steadily, then a lighter, eerie image of papers fluttering after it. |

### 벙커 채비 `EV_CH05_PREP_FINAL`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 651 | 내레이션 | Qwen 목소리 A | 벙커 벽에 비상 물자 목록이 붙어 있다. 절반은 이미 줄을 그어 지웠다. | Plain observation of the list on the wall, then a sober weight on half already crossed out. |

### 진입 경사로 난전 `EV_CH05_RAMP_SWARM`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 652 | 내레이션 | Qwen 목소리 A | 비상등 아래로 군집 감염체가 층마다 겹쳐 내려온다. | Tense and controlled, the swarm layering down floor by floor under emergency lights, kept quiet and heavy. Speak a little slower than normal. |
| 653 | 내레이션 | Qwen 목소리 A | 로비 안내판과 서버실 표지가, 서로 반대쪽을 가리키며 깜박인다. | Alert, slightly faster description of two signs blinking in opposite directions, confusion held in check. |
| 654 | 윤해인 | CosyVoice3 | 길게 끌지 마. 센터가 통째로 깬다. | 어조 **urgent** → 请用急促、紧迫的语气说一句话。 · 참고: Clipped warning not to drag it out, then flat and urgent that the whole center wakes. |
| 655 | 윤해인 | CosyVoice3 | 밀어내자마자 하나만 잡아. 지도든 기록이든. | 어조 **command** → 请用果断、命令的语气说一句话。 · 참고: Quick tactical instruction, grab one thing only, then an even, almost dismissive close: map or record. |
| 656 | 시스템 | Qwen 목소리 A | 무리를 뚫고 나면 죽은 캠퍼스 로비 문이 눈앞이다. | Steady, forward note that the lobby door is right ahead once through the swarm. |

### 보안 제어 단말 `EV_CH05_SECURITY_CONSOLE`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 657 | 내레이션 | Qwen 목소리 A | 보안 단말 화면에 마지막 로그인 시각이 남았다. 그날 이후로 아무도 없다. | Quiet reading of the last login time, then a hollow, lonely close that nobody came after. Speak a little slower than normal. |
| 658 | 시스템 | Qwen 목소리 A | 꺼진 화면의 희미한 빛이 로비 바닥에 흔들린다. 냉각음이 끊기는 틈이, 세 번째로 물러날 수 있는 때다. | Faint light on the floor described softly, then a practical note that the gaps in the cooling hum are the third chance to retreat. |

### 서버 정리 `EV_CH05_SERVER_PURGE`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 659 | 내레이션 | Qwen 목소리 A | 서버 랙 사이 통로가 사람 하나 폭이다. 양쪽 팬이 아직 돈다. | Narrow aisle described closely, then a watchful note that fans on both sides still turn. |
| 660 | 시스템 | Qwen 목소리 A | 지운 건 되살릴 수 없다. 남긴 건 나중에 누가 조사하든 그대로 드러난다. | Plain finality about deletion, a pause, then a measured warning that what remains will be seen by any investigator. |

### 닫히는 방화문 `EV_CH05_EXIT_PRESSURE`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 661 | 내레이션 | Qwen 목소리 A | 벙커 출구 문이 안쪽에서 잠겼다. 열쇠 구멍은 바깥에 있다. | Locked door stated evenly, then a slightly disquieting beat that the keyhole is on the outside. |
| 662 | 내레이션 | Qwen 목소리 A | 벙커 서버실의 기계 잡음이 낮게 깔린다. 냉각음이 끊기는 틈에, 비상 통로로 물러날 수 있다. | Low machine noise described close, then a practical note on retreating through the emergency passage in the gaps. |

### 로비 스캔 `EV_CH05_LOBBY_SCAN`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 663 | 내레이션 | Qwen 목소리 A | 로비 안내 단말이 지도를 절반만 띄운다. 나머지 절반은 이미 지워졌다. | Observant that the map shows only half, then a quieter weight on the other half already erased. |
| 664 | 윤해인 | CosyVoice3 | 냉각선이 다시 얼기 전에 정해. 뭘 내보낼지. | 어조 **urgent** → 请用急促、紧迫的语气说一句话。 · 참고: Pressing but dry, the deadline first, then the question tacked on curtly at the end. |

### 냉각실 매복 `EV_CH05_COOLING_AMBUSH`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 665 | 내레이션 | Qwen 목소리 A | 냉각수 배관에 성에가 한쪽 면에만 붙었다. 그 반대편이 비어 있다. | Frost on one side noted carefully, then a tense, lower suggestion that the bare side hides something. Speak a little slower than normal. |
| 666 | 시스템 | Qwen 목소리 A | 냉각관 사이에서는 발소리가 어디서 나는지 알 수 없었다. 기록 화면이 꺼지기 전에 서둘러야 했다. | Disorientation among the pipes described quietly, then quickening slightly about the need to hurry before screens die. |

### 로비 검문 `EV_CH05_LOBBY_CHECKPOINT`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 667 | 내레이션 | Qwen 목소리 A | 검문대 단말이 한 사람 몫만 처리하고 멈춘다. 대기 줄은 그 뒤에 있다. | Plain account of the terminal handling one person, then a heavier note on the line left behind. |
| 668 | 윤해인 | CosyVoice3 | 검문 기록은 한쪽만 열려. 누구 이름을 먼저 넘길지, 지금. | 어조 **tense** → 请用紧张、屏住呼吸的语气说一句话。 · 참고: Flat fact that only one side opens, then the question pressed briefly, ending sharp on now. |

### 냉각설비 과열 `EV_CH05_COOLING_BREACH`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 669 | 내레이션 | Qwen 목소리 A | 밸브가 터지자 흰 증기가 무릎 높이로 깔렸다. 발밑 냉각수는 차가웠지만, 벽면 패널은 손을 대기 어려울 만큼 뜨거웠다. | Burst valve and knee-high steam described tensely, then contrasting cold water and scalding panels, kept quiet and controlled. |
| 670 | 내레이션 | Qwen 목소리 A | 서지훈은 총구를 낮추고 숨을 골랐다. 젖은 바닥에서 한 번 미끄러지면, 경보가 울리기도 전에 몸이 먼저 넘어간다. | Lowered weapon and steadied breath, calm first, then a quiet warning that one slip drops the body before the alarm. Speak a little slower than normal. |
| 671 | 김아라 | CosyVoice3 | 왼쪽 밸브 잡지 마. 거긴 끓고 있어. | 어조 **urgent** → 请用急促、紧迫的语气说一句话。 · 참고: Quick precise warning off the left valve, then a short clipped reason that it is boiling. |
| 672 | 김아라 | CosyVoice3 | 바닥 보고 와. 랙 밑에 전류 살아 있어. | 어조 **command** → 请用果断、命令的语气说一句话。 · 참고: Firm instruction to watch the floor, then a crisp, exact note that current is live under the rack. |
| 673 | 시스템 | Qwen 목소리 A | 냉각수, 열기, 젖은 금속, 가쁜 숨. 계기판보다 몸이 먼저 위험을 안다. | Four sensations listed with short even beats, then a measured close that the body knows danger before the gauges. |

### 자료 정리 `EV_CH05_DATA_SANITIZE`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 674 | 내레이션 | Qwen 목소리 A | 서버홀의 공기는 뜨거운 먼지와 소독약 냄새로 탁했다. 장갑 끝에 묻은 냉각수가 드라이브 슬롯 안으로 떨어졌다. | Thick hot air and disinfectant described closely, then a slow, tactile detail of coolant dripping into the slot. Speak a little slower than normal. |
| 675 | 내레이션 | Qwen 목소리 A | 서지훈은 파일명을 읽기 전에, 라벨에 적힌 사람 이름부터 닦았다. 자료도 구조자 명단도 똑같이 젖어 있었다. | Tender attention as he wipes names before filenames, then a quiet, sober close that data and rescue lists are equally soaked. Speak a little slower than normal. |
| 676 | 김아라 | CosyVoice3 | 그 드라이브, 뜨거워. 천으로 감싸. | 어조 **worried** → 请用担忧、不安的语气说一句话。 · 참고: Short practical caution about the hot drive, then a clipped, caring instruction to wrap it. |
| 677 | 김아라 | CosyVoice3 | 공개할 거면 이름부터 지워. 살아 있는 사람 위치가 그대로 있어. | 어조 **earnest** → 请用认真、诚恳的语气说一句话。 · 참고: Precise condition for disclosure, names first, then a lowered, serious reason about living people's locations. |
| 678 | 시스템 | Qwen 목소리 A | 증거를 하나 챙길 때마다 누군가의 위치도 같이 딸려 온다. 비워 둔 칸은 그대로 묻힌다. | Measured warning that evidence drags someone's location with it, then a quieter, sorrowful close on the empty fields buried. Speak a little slower than normal. |

### 냉각 구간 폭주 `EV_CH05_COOLING_BREAK`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 679 | 내레이션 | Qwen 목소리 A | 증기 배출판이 안쪽에서 밀려 휘었다. 그 뒤가 서버실이다. | Bent vent plate described tensely, then a focused low note that the server room lies behind it. |
| 680 | 시스템 | Qwen 목소리 A | 냉각이 끊기자 소리보다 열기가 먼저 문을 넘어왔다. 남은 기록이 꺼지기 전에 서둘러야 했다. | Heat crossing the door before the sound, said with quiet alarm, then a steady push to hurry before records go dark. |

### 릴레이 정리 `EV_CH05_ARC_RELAY`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 681 | 내레이션 | Qwen 목소리 A | 릴레이 포트 여덟 개 중 셋에 케이블이 꽂혀 있다. 어느 것이 어디로 가는지는 적혀 있지 않다. | Careful count of eight ports and three cables, then a puzzled, quieter note that destinations are unmarked. |
| 682 | 윤해인 | CosyVoice3 | 릴레이는 한 번뿐이야. 잠글 걸 골라. 나머진 흘러가. | 어조 **dry** → 请用平淡、干巴巴的语气说一句话。 · 참고: Dry, clipped explanation of one chance only, a plain instruction to choose, then a shrug that the rest drifts away. |
| 683 | 시스템 | Qwen 목소리 A | 어느 포트를 잠그고 어느 포트를 열어 뒀는지, 그대로 승인 기록에 남는다. 기계 잡음이 그걸 덮어 주지는 않는다. | Measured statement that each port's state is recorded, then a cooler close that machine noise will not cover it. |

### 코어 옮길 채비 `EV_CH05_CORE_PREP`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 684 | 내레이션 | Qwen 목소리 A | 코어 방호문 앞에 테이프로 선 두 줄이 그어져 있다. 한 줄은 뜯겨 나갔다. | Two taped lines before the door observed steadily, then a quieter note on one torn away. |
| 685 | 내레이션 | Qwen 목소리 A | 데려갈 사람과 두고 갈 사람을 나누는 동안, 코어실 너머에서 냉각팬이 하나씩 멈춘다. | Heavy sorting of who goes and who stays, then a slow, ominous rhythm as cooling fans stop one by one. Speak a little slower than normal. |
| 686 | 윤해인 | CosyVoice3 | 코어가 열리면 못 돌려. 누굴 지킬 건지부터. | 어조 **firm** → 请用坚定、克制的语气说一句话。 · 참고: Firm statement that the core cannot be undone, then a short, pressing demand to decide who to protect. |
| 687 | 시스템 | Qwen 목소리 A | 누구에게 방호복을 넘겼는지는 벙커 문이 닫힌 뒤에도 기록에 남는다. 한 벌 모자란 건 끝내 못 채운다. | Measured note on the protective suits being recorded, then a quieter, heavy close about the one suit never made up. Speak a little slower than normal. |

### 인터체인지 정체 `EV_CH05_INTERCHANGE_WRECK`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 688 | 내레이션 | Qwen 목소리 A | 차 사이로 지나가려면 몸을 옆으로 세워야 한다. 유리 조각이 발밑에서 계속 밟힌다. | Practical description of turning sideways between cars, then a steady note on glass crunching underfoot. |
| 689 | 내레이션 | Qwen 목소리 A | 가운데 승합차만 문이 닫혀 있다. 안쪽 유리에 김이 서려 있다. | Narrowing to the one closed van, then a hushed, alert note on breath fogging the inside glass. Speak a little slower than normal. |

### 무너진 안내판 `EV_CH05_INTERCHANGE_SIGN`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 690 | 내레이션 | Qwen 목소리 A | 안내판 뒷면에 손글씨가 층층이 덧쓰여 있다. 날짜가 하루씩 밀려 있다. | Curious reading of layered handwriting, then a quieter observation of dates shifting a day at a time. Speak a little slower than normal. |
| 691 | 내레이션 | Qwen 목소리 A | 드러난 케이블 중 하나는 아직 피복이 따뜻하다. | Short, sharpened note of interest that one exposed cable is still warm. |

### 보행로 은닉물 `EV_CH05_SKYWALK_CACHE`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 692 | 내레이션 | Qwen 목소리 A | 화단 흙 위에 발자국이 한 방향으로만 길게 나 있다. | Observant and quiet, a single long line of footprints in one direction across the soil. Speak a little slower than normal. |

### 격리실 관찰지 `EV_CH05_ISOLATION_LOGBOOK`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 693 | 내레이션 | Qwen 목소리 A | 기록지의 시간 간격이 뒤로 갈수록 벌어진다. 마지막 두 줄은 필체가 다르다. | Close reading as the time gaps widen, then a colder, quieter note that the last two lines are another hand. Speak a little slower than normal. |
| 694 | 내레이션 | Qwen 목소리 A | 문 안쪽 유리에는 손자국이 안에서 바깥으로 나 있다. | Low, restrained image of handprints on the inner glass, delivered with quiet dread at going from inside out. Speak a little slower than normal. |

### 냉각 분배관 `EV_CH05_COOLING_MANIFOLD`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 695 | 내레이션 | Qwen 목소리 A | 잠긴 밸브 손잡이마다 테이프가 감겨 있다. 급하게 감은 자국이다. | Observant of tape on each valve handle, then a dry inference that it was wrapped in a hurry. |
| 696 | 내레이션 | Qwen 목소리 A | 열려 있는 밸브 두 개 쪽에서만 관이 떨린다. 나머지 구역은 이미 포기한 모양이다. | Only two pipes trembling noted plainly, then a sober close that the rest were already given up. |

### 로비 접수대 `EV_CH05_LOBBY_RECEPTION`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 697 | 내레이션 | Qwen 목소리 A | 명부의 남은 장에는 사흘치 방문자가 적혀 있다. 마지막 날만 통째로 없다. | Reading three days of visitors evenly, then a quieter, pointed note that the last day is missing entirely. |
| 698 | 내레이션 | Qwen 목소리 A | 접수대 아래 서랍이 반쯤 열려 있다. 안쪽에서 무언가 빛을 반사한다. | Half-open drawer noted calmly, then a slight lift of curiosity at something reflecting light. |

### 벙커 배급대 `EV_CH05_BUNKER_RATIONS`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 699 | 내레이션 | Qwen 목소리 A | 두 무더기 사이에 분필로 선이 그어져 있다. 지워졌다가 다시 그어진 자국이다. | Observant of the chalk line, then a softer weight on it being erased and drawn again. Speak a little slower than normal. |
| 700 | 내레이션 | Qwen 목소리 A | 손대지 않은 쪽 상자 위에 이름 목록이 눌려 있다. | Quiet, tender detail of a name list pressed under the untouched boxes. Speak a little slower than normal. |

### 배지로 정문을 열다 `EV_CH05_ENTRY_OUTCOME_BADGE`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 701 | 내레이션 | Qwen 목소리 A | 배지를 판독기에 대자, 두 번째 만에 초록불이 들어왔다. 진입권은 한 번에 통과했다. | Small tension at the second try, then relief as the green light comes and the pass goes through at once. |
| 702 | 내레이션 | Qwen 목소리 A | 정문으로 들어왔다는 기록이 남았다. 안쪽 복도는 아직 불이 켜져 있었다. | Plain note that the front entry is on record, then a calm observation that the corridor lights are still on. |

### 정비 덕트로 기어들다 `EV_CH05_ENTRY_OUTCOME_DUCT`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 703 | 내레이션 | Qwen 목소리 A | 판독을 포기하고 정비 덕트로 몸을 밀어 넣었다. 어깨가 두 번 걸렸다. | Gritty account of abandoning the reader and squeezing in, then a wincing beat at the shoulders catching twice. |
| 704 | 내레이션 | Qwen 목소리 A | 금속이 계속 울렸고 팔과 옆구리가 긁혔다. 들어온 기록은 어디에도 남지 않았다. | Metal ringing and scrapes described wearily, then a cooler note that the entry is recorded nowhere. |

### 랙으로 격벽을 세우다 `EV_CH05_CONTAINMENT_BREACH_OUTCOME_SPLIT`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 705 | 내레이션 | Qwen 목소리 A | 서버 랙으로 격벽을 세워 격리 구역을 둘로 잘랐다. 사람들은 안전한 쪽에 남았다. | Decisive report of splitting the zone with racks, then a relieved close that people stayed on the safe side. |
| 706 | 내레이션 | Qwen 목소리 A | 랙을 미는 동안 손목이 꺾였다. 판교 생존자들은 이쪽이 어느 편에 섰는지 봤다. | Twisted wrist noted plainly, then a weighted close that the Pangyo survivors saw which side we took. |

### 격벽을 닫고 우회로를 뚫다 `EV_CH05_CONTAINMENT_BREACH_OUTCOME_BYPASS`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 707 | 내레이션 | Qwen 목소리 A | 격벽을 닫고 우회로를 뚫었다. 뚫은 자리로 찬 공기가 새어 들었다. | Practical account of sealing and cutting through, then a colder note of chill air leaking in. |
| 708 | 내레이션 | Qwen 목소리 A | 우회하는 동안 먼지와 냉매를 오래 들이켰다. 지하시장 쪽은 그런 통로를 안다. | Breathing dust and coolant recalled wearily, then a dry note that the market knows such passages. |

### 냉각수로 매복을 밀어내다 `EV_CH05_COOLING_AMBUSH_OUTCOME_FLUSH`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 709 | 내레이션 | Qwen 목소리 A | 냉각수 밸브를 열자, 물이 숨어 있던 놈들을 통로 밖으로 쓸어 냈다. 바닥이 한 번에 잠겼다. | Forceful flush described briskly, then a flat image of the floor flooding all at once. Speak a little faster than normal. |
| 710 | 내레이션 | Qwen 목소리 A | 신발이 다 젖었다. 판교 생존자들은 물이 어느 쪽으로 갔는지 봤다. | Soaked shoes noted with dry understatement, then a watchful note that the survivors saw where the water went. |

### 냉각수를 끊고 지나가다 `EV_CH05_COOLING_AMBUSH_OUTCOME_CUT`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 711 | 내레이션 | Qwen 목소리 A | 냉각수를 끊고, 열이 오르기 전에 지나갔다. 뒤쪽 온도계 바늘이 빨간 칸으로 넘어갔다. | Tight, quick account of cutting the coolant and passing, then a tense beat as the needle crosses into red. Speak a little faster than normal. |
| 712 | 내레이션 | Qwen 목소리 A | 밸브 소리가 길게 울렸고 서두른 만큼 숨이 찼다. 위층 사람들은 설비를 끊는 쪽을 알아본다. | Long valve sound and short breath recalled, then a cooler close that the upper floor recognises who cuts systems. |

### 랙 아래로 기어 나가다 `EV_CH05_COOLING_BREACH_OUTCOME_LOW`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 713 | 내레이션 | Qwen 목소리 A | 젖은 랙 아래 케이블을 끊고 낮게 빠져나갔다. 등이 바닥에 닿은 채였다. | Low, careful account of cutting cables and slipping out, then a tactile note of the back on the floor. |
| 714 | 내레이션 | Qwen 목소리 A | 케이블 끊는 소리가 세 번 났다. 전류가 흐르던 자리는 이제 비었다. | Three snaps counted evenly, then a quiet relief that the live current is gone. |

### 랙을 넘어뜨려 길을 내다 `EV_CH05_COOLING_BREACH_OUTCOME_TOPPLE`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 715 | 내레이션 | Qwen 목소리 A | 랙을 넘어뜨려 길을 만들었다. 쓰러진 랙이 통로 절반을 채웠다. | Blunt report of toppling the rack to make way, then a heavier note that it fills half the aisle. |
| 716 | 내레이션 | Qwen 목소리 A | 넘어지는 것을 손으로 받다가 손가락이 눌렸다. 문정 쪽은 이렇게 길을 내는 방식을 쓴다. | Crushed fingers admitted with restraint, then a dry note that this is how Munjeong clears a path. |

### 뜨거운 드라이브를 감싸 챙기다 `EV_CH05_DATA_SANITIZE_OUTCOME_TAKE`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 717 | 내레이션 | Qwen 목소리 A | 뜨거운 드라이브를 천으로 감싸 회수했다. 생존자 위치는 먼저 지웠다. | Careful account of wrapping and taking the drive, then a principled, steady note that locations were erased first. |
| 718 | 내레이션 | Qwen 목소리 A | 천으로 감쌌는데도 열이 올라왔다. 챙기는 사이에 무전이 한 번 잡혔다. 증거는 손에 넣었다. | Heat through the cloth and a brief radio contact, told evenly, then a quiet firm close that the evidence is in hand. |

### 목록만 찍어 두다 `EV_CH05_DATA_SANITIZE_OUTCOME_PHOTO`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 719 | 내레이션 | Qwen 목소리 A | 드라이브는 두고 목록만 사진으로 찍었다. 파일 이름이 마흔두 개였다. | Restrained choice to photograph only, plain, then a precise count of forty-two filenames. |
| 720 | 내레이션 | Qwen 목소리 A | 찍는 데 시간이 들었고 원본은 그 자리에 있다. 기록국은 목록 전부를 받았다. | Time spent and the original left behind, said evenly, then a plain close that the bureau got the full list. |

### 증기 배출판을 뜯다 `EV_CH05_COOLING_BREAK_OUTCOME_VENT`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 721 | 내레이션 | Qwen 목소리 A | 증기 배출판을 뜯어 서버실로 가는 틈을 열었다. 판이 한 번에 떨어졌다. | Brisk account of tearing off the vent, then a sharp, clean note that it fell in one go. Speak a little faster than normal. |
| 722 | 내레이션 | Qwen 목소리 A | 떨어지는 소리는 짧았다. 지하시장 쪽은 이 배출판 규격을 안다. | Brief clatter noted quietly, then a cool, knowing close that the market knows this vent's spec. |

### 벽에 세 줄을 긋고 나가다 `EV_CH05_COOLING_BREAK_OUTCOME_MARK`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 723 | 내레이션 | Qwen 목소리 A | 설비실에 표식을 남기고 정면으로 나갔다. 벽에 세 줄을 그었다. | Deliberate account of marking and leaving through the front, then a precise note of three lines on the wall. |
| 724 | 내레이션 | Qwen 목소리 A | 정면으로 나오는 동안 어깨를 부딪쳤고 시간이 들었다. 기록국은 그 표식을 읽을 수 있다. | Bumped shoulder and lost time recalled wearily, then a steadier close that the bureau can read the mark. |

### 닫힌 승합차를 열다 `EV_CH05_INTERCHANGE_WRECK_OUTCOME_VAN`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 725 | 내레이션 | Qwen 목소리 A | 닫힌 승합차를 열어 안을 확인했다. 뒷좌석에 두 사람이 있었다. | Tense opening of the closed van, then a hushed, weighty note of two people in the back seat. Speak a little slower than normal. |
| 726 | 내레이션 | Qwen 목소리 A | 문을 여는 동안 유리에 손이 베였다. 아래층 사람들은 그 차를 지나쳐 왔었다. | Cut hand noted plainly, then a quiet, rueful close that the people below had walked past that car. Speak a little slower than normal. |

### 차 사이로 조용히 지나다 `EV_CH05_INTERCHANGE_WRECK_OUTCOME_SLIP`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 727 | 내레이션 | Qwen 목소리 A | 차 사이로 몸을 세워 조용히 지났다. 아무 문도 열지 않았다. | Quiet, careful account of slipping through sideways, then a flat note that no door was opened. |
| 728 | 내레이션 | Qwen 목소리 A | 발소리는 줄었지만, 그만큼 시간이 걸렸다. 닫힌 차 안은 확인하지 않았다. | Fewer footsteps but more time, said evenly, then a lingering, uneasy close on the unchecked cars. Speak a little slower than normal. |

### 케이블로 전원을 되짚다 `EV_CH05_INTERCHANGE_SIGN_OUTCOME_CABLE`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 729 | 내레이션 | Qwen 목소리 A | 따뜻한 케이블을 따라 전원을 되짚었다. 배전함 두 개 뒤에서 끝이 나왔다. | Methodical tracing of the warm cable, then a small satisfaction at finding its end behind two boxes. |
| 730 | 내레이션 | Qwen 목소리 A | 되짚는 데 시간이 오래 걸렸다. 어느 회선이 아직 살아 있는지는 이제 안다. | Long time admitted plainly, then a firm close that we now know which line is alive. |

### 손글씨를 날짜순으로 읽다 `EV_CH05_INTERCHANGE_SIGN_OUTCOME_NOTES`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 731 | 내레이션 | Qwen 목소리 A | 덧쓰인 손글씨를 날짜순으로 읽었다. 마지막 줄은 나흘 전이었다. | Careful reading in date order, then a quieter, sobering note that the last line was four days ago. Speak a little slower than normal. |
| 732 | 내레이션 | Qwen 목소리 A | 읽는 동안 서 있어야 했다. 기록국은 그 날짜 순서를 받았다. | Standing exposed noted simply, then a neutral close that the bureau received the date order. |

### 방수포 짐을 가져가다 `EV_CH05_SKYWALK_CACHE_OUTCOME_TAKE`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 733 | 내레이션 | Qwen 목소리 A | 방수포를 풀어 짐을 가져갔다. 안쪽은 아직 마른 상태였다. | Practical report of unwrapping and taking the cache, then a pleased note that the inside was dry. |
| 734 | 내레이션 | Qwen 목소리 A | 방수포를 걷는 소리가 보행로에 퍼졌다. 지하시장 쪽은 이런 은닉을 알아본다. | Rustling tarp spreading over the walkway noted, then a cooler warning that the market recognises such caches. |

### 짐은 두고 발자국만 적다 `EV_CH05_SKYWALK_CACHE_OUTCOME_LEAVE`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 735 | 내레이션 | Qwen 목소리 A | 발자국 방향만 적어 두고 짐은 그대로 뒀다. 북동쪽이었다. | Restrained account of noting only the direction, then a short precise close: northeast. |
| 736 | 내레이션 | Qwen 목소리 A | 기록하는 데 시간이 들었다. 판교 생존자들은 자기 물건이 남아 있는 것을 봤다. | Time spent noted plainly, then a gentler close that the survivors saw their belongings left intact. |

### 관찰지를 떼어 챙기다 `EV_CH05_ISOLATION_LOGBOOK_OUTCOME_TAKE`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 737 | 내레이션 | Qwen 목소리 A | 관찰지를 떼어 증거로 챙겼다. 가장자리에 곰팡이가 번져 있었다. | Careful taking of the log as evidence, then a faintly uneasy note of mould spreading at the edges. |
| 738 | 내레이션 | Qwen 목소리 A | 떼는 동안 밀폐가 풀렸고 안쪽 공기가 새어 나왔다. 기록국은 그 원본을 받는다. | Seal breaking and inside air escaping, said with quiet concern, then a plain close that the bureau gets the original. |

### 격리실 문을 다시 봉하다 `EV_CH05_ISOLATION_LOGBOOK_OUTCOME_SEAL`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 739 | 내레이션 | Qwen 목소리 A | 문을 다시 봉하고 표식을 남겼다. 봉인선은 두 겹으로 둘렀다. | Steady report of resealing and marking, then a careful note of the seal line wrapped twice. |
| 740 | 내레이션 | Qwen 목소리 A | 봉하는 데 시간이 걸렸다. 위층 사람들은 닫힌 문을 확인하러 온다. | Time taken admitted, then a measured note that upstairs will come to check the closed door. |

### 지워진 결재자, 남은 발신 코드 `EV_CH05_ISOLATION_LOGBOOK_OUTCOME_BUREAU`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 741 | 내레이션 | Qwen 목소리 A | 결재자 이름은 지워져 있었다. 서식 번호와 발신 코드는 남아 있었다. | Cold observation that the approver name is erased, then a sharpened interest at the form number and code left behind. |
| 742 | 내레이션 | Qwen 목소리 A | 코드를 옮겨 적는 동안 안쪽 공기를 더 마셨다. 누가 했는지는 몰라도, 어느 기관인지는 드러났다. | Breathing more inside air while copying, said quietly, then a grim, certain close that the agency is exposed. Speak a little slower than normal. |

### 잠긴 밸브를 다 열다 `EV_CH05_COOLING_MANIFOLD_OUTCOME_OPEN`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 743 | 내레이션 | Qwen 목소리 A | 잠긴 밸브를 모두 다시 열었다. 물이 여덟 갈래로 동시에 나갔다. | Decisive report of reopening every valve, then a fuller note of water rushing eight ways at once. |
| 744 | 내레이션 | Qwen 목소리 A | 밸브 여는 소리가 겹쳐 울렸고 팔이 굳었다. 판교 생존자들 쪽 배관도 살아났다. | Overlapping valve noise and stiff arms recalled, then a warmer close that the survivors' pipes came alive too. |

### 의료 구역 쪽 둘만 남기다 `EV_CH05_COOLING_MANIFOLD_OUTCOME_TWO`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 745 | 내레이션 | Qwen 목소리 A | 두 개만 남기고 나머지를 잠갔다. 남긴 둘은 의료 구역 쪽이었다. | Measured account of locking all but two, then a steadier note that the two left serve the medical area. |
| 746 | 내레이션 | Qwen 목소리 A | 어느 쪽을 잠글지 정하는 데 시간이 들었다. 잠긴 여섯 곳 사람들은 그 결정을 나중에 안다. | Hard choosing admitted plainly, then a heavier close that people in the six locked areas will learn of it later. Speak a little slower than normal. |

### 서랍에서 열쇠 꾸러미를 찾다 `EV_CH05_LOBBY_RECEPTION_OUTCOME_DRAWER`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 747 | 내레이션 | Qwen 목소리 A | 서랍을 끝까지 열어 확인했다. 세 번째 칸에서 열쇠 꾸러미가 나왔다. | Thorough search recounted plainly, then a small lift of discovery at the key bundle in the third drawer. |
| 748 | 내레이션 | Qwen 목소리 A | 서랍 레일이 끝에서 크게 울렸다. 지하시장 쪽은 이런 열쇠의 값을 안다. | Loud rail clatter noted with slight unease, then a cool close that the market knows what such keys are worth. |

### 방문자 명부를 통째로 챙기다 `EV_CH05_LOBBY_RECEPTION_OUTCOME_LEDGER`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 749 | 내레이션 | Qwen 목소리 A | 남은 명부를 통째로 챙겼다. 마지막으로 적힌 날짜가 재난 이틀 뒤였다. | Taking the whole register stated plainly, then a quiet, grave weight on the last date two days after the disaster. Speak a little slower than normal. |
| 750 | 내레이션 | Qwen 목소리 A | 무게가 늘었고 챙기는 데 시간이 들었다. 기록국은 그 명부를 통째로 받는다. | Added weight and time admitted wearily, then a steady close that the bureau receives the entire register. |

### 분필선을 지키다 `EV_CH05_BUNKER_RATIONS_OUTCOME_LINE`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 751 | 내레이션 | Qwen 목소리 A | 바닥에 그어진 분필선을 지키고 내 몫만 가져왔다. 선 너머는 손대지 않았다. | Principled, steady account of keeping to the chalk line, then a quiet firm note that nothing beyond was touched. |
| 752 | 내레이션 | Qwen 목소리 A | 가져온 게 적어서 다음 구간이 빠듯해졌다. 벙커 사람들은 우리가 선을 지킨 걸 봤다. | Tight supplies ahead admitted soberly, then a warmer close that the bunker people saw us keep the line. |

### 분필선을 넘다 `EV_CH05_BUNKER_RATIONS_OUTCOME_CROSS`

| # | 화자 | 엔진 | 대사 | 프롬프트 (줄별 부분) |
|---|---|---|---|---|
| 753 | 내레이션 | Qwen 목소리 A | 선을 넘어 남은 쪽까지 챙겼다. 신발에 밟혀 분필 자국이 지워졌다. | Flat account of crossing the line and taking all, then a quieter, uneasy note of the chalk smeared by shoes. |
| 754 | 내레이션 | Qwen 목소리 A | 짐이 무거워졌다. 지하시장 쪽은 선을 넘는 사람을 따로 기억한다. | Heavy load stated briefly, then a cold close that the market remembers those who cross the line. |
