# Donggrol TriVoice v1

`Qwen3-TTS 0.6B Base`, `CosyVoice3 0.5B`, `GPT-SoVITS V2`를 하나의 로컬 전용 라우팅 계약으로 묶는다.

이 디렉터리는 모델 가중치를 섞지 않는다. 동일 대사의 세 후보를 먼저 만들고 인간 블라인드 청취 뒤 화자별 주력 모델과 fallback을 고정하는 선택형 오케스트레이터다.

## 현재 안전 상태

- 설정·line-lock·3x3 canary 계획만 구현되어 있다.
- 생성, production routing, runtime promotion은 모두 `false`다.
- source transcript는 수정하지 않는다. 숫자 발음은 `spoken-text-overrides.json` sidecar에서만 바꾼다.
- 세 GPU 모델을 동시에 적재하지 않는다.
- 후보 파형을 합성하거나 겹치지 않는다.

## 명령

```bat
scripts\run-local-tts-orchestrator.bat verify
scripts\run-local-tts-orchestrator.bat doctor
scripts\run-local-tts-orchestrator.bat plan-canary
scripts\run-local-tts-orchestrator.bat plan-full --allow-provisional
node scripts\test-local-tts-orchestrator.mjs
```

`doctor`는 세 엔진과 열 개 reference가 모두 준비되지 않으면 종료 코드 `2`를 반환한다. 이는 설치나 생성을 수행하지 않는 정상적인 fail-closed 결과다.

`plan-canary`는 윤해인·한예지·오태식의 line-lock canary 각각을 세 엔진에 배치해 정확히 9개 후보 job을 stdout JSON으로 출력한다. 출력 파일은 만들지 않는다.

`plan-full`은 아직 인간 승인 전의 가설 라우팅이다. `--allow-provisional`을 명시해도 생성 권한은 생기지 않으며, 144줄의 계획만 출력한다.

## 승인된 1-NPC canary

`APR-DGB-LOCAL-TRIVOICE-ONE-NPC-002`는 윤해인 ordinal 2 한 줄을 현재 준비된 CosyVoice3로 생성하는 정확한 1회 범위다.

```bat
scripts\run-local-tts-one-npc.bat
```

출력은 `F:\DonggriPlatform_Asset\runtime\DonggrolGameBook\tts-orchestrator\trivoice-v1\ch01\yoon_haein\002\cosyvoice3-0.5b` 아래에 새 파일로만 기록된다. 게임 runtime 승격과 인간 청취 승인은 별도다.

## 다음 단계

1. 세 엔진의 exact model revision과 설치 경로를 동결한다.
2. 합법적 reference 3개를 먼저 준비하고 SHA-256을 기록한다.
3. 별도 승인으로 9개 canary만 비충돌 후보 경로에 생성한다.
4. 기계 QA와 실제 블라인드 청취를 완료한다.
5. 화자별 승자를 `speaker-profiles.json`에 반영하고 `human_approved`를 별도 승인으로 전환한다.
6. 승인된 exact SHA 후보만 기존 runtime promotion 계약으로 넘긴다.
