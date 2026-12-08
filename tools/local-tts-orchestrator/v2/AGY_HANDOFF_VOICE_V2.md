# P1 음성 v2 — AGY 인계 명세서 (2026-10-03)

> 대상: AGY(작업 주체) + codex CLI(코드 수정 보조).
> 목표: Part 1(CH01~CH05)의 **장면 줄 754줄 전부**(대사 167·내레이션 455·시스템 132)를 로컬 TTS로 녹음해 게임에 넣고, 검사·봉인을 통과한 preview를 배포한다.
> 원칙: **추측 금지, 실측만.** 완료 보고는 명령과 그 출력(종료 코드·통과/실패 줄)으로만 한다. 사람 청취·승인 증거를 만들어 넣지 않는다.

---

## 0. 절대 규칙

1. **음성은 로컬 엔진만.** OpenAI·클라우드 TTS 금지(키 만료, 사용자 지시).
2. **한 줄 = 한 번 통째 생성.** 구절을 잘라 따로 만든 뒤 이어 붙이지 않는다(사용자가 들어 보고 어색하다고 거절). 한 문장 안의 분위기 변화는 연기 지시문으로 묘사한다.
3. **대본은 고치지 않는다.** 문장은 확정·승인됨(낭독용 401줄 + 화면 문구 711건 반영 완료). 문장이 이상하면 고치지 말고 보고한다.
4. **사람 승인은 사람만.** `transcriptVerifiedBy: "user-human-listening"`과 `--approval-ref`는 사용자가 실제로 청취·승인한 뒤 사용자가 준 id로만 쓴다. 임의의 승인 id·청취 기록·점수를 만들지 않는다(2026-10-02 AGY 「P1 완성」 보고에서 사람 증거 위조·게이트 우회가 확인됨 — 같은 일이 다시 생기면 작업 전체를 무효로 본다).
5. **게이트 우회 금지.** 실패한 검사는 고정값을 근거 없이 바꾸지 말고, 원인을 고치거나 "의도된 변경"인 경우에만 측정값으로 재고정하고 날짜 주석으로 이유를 남긴다. 캐논 동결 문구(canon-lock `PART1_AUTHORED_PREVIEW_INVARIANCE`, 보호 미리보기 48건, `APPROVED_MOVEMENT_TEXT` 등)는 재고정하지 말고 원문으로 되돌린다.
6. **git 상태 변경 금지**(commit·checkout·reset·stash·clean·rebase). 파일 삭제는 이 문서가 명시한 임시 파일만.
7. **production 배포 금지.** preview까지만. production 승격은 사용자가 직접 실행한다.
8. `docs/ops/`에 보고서를 다시 쓰는 감사가 있다. 감사 실행 전 `docs/ops`를 저장소 밖에 복사해 두고, 의도한 파일 외에는 실행 후 바이트 그대로 되돌린다(sha256 비교).
9. 줄 끝: 장 JSON은 `JSON.stringify(x, null, 2) + "\n"`(LF)로 바이트 동일 왕복. `git checkout`으로 되돌리면 autocrlf가 CRLF로 써서 해시 고정이 깨진다 → 되돌릴 땐 `git show HEAD:<path> > <path>`.

---

## 1. 현재 상태 (2026-10-03 실측)

| 항목 | 상태 |
|---|---|
| 대본·연기 지시 잠금 | `docs/ops/PART1_TTS_LINE_LOCK_V2.json` — 754줄, 화자 12(NPC 10 + narrator + system). 검사 `node scripts/part1-tts-line-lock-v2.mjs` → `pass: true` |
| 연기 지시 원본 | `F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator/directions-v2/directions-p1-754.json` (줄마다 영어 `direction` 12–35단어, `tone` 24종 중 1, `pace` slow/normal/brisk) |
| CH01 녹음 | **완료** — `F:/…/tts-orchestrator/production-v2/CH01/` (내레이션·시스템 106줄 중 101줄 기준 통과, 5줄은 3테이크 후에도 미달 → 청취로 판정; 대사 39줄, 받아쓰기 오차 중앙값 0). 청취 페이지 `LISTEN_CH01.html` |
| CH02~CH05 녹음 | 미착수 |
| 승격 도구 | `scripts/promote-part1-voice-v2.mjs` — CH01 시험 실행(임시 폴더) 통과: 145줄, 6.8MB, 14.2분, 장면 순서·파일 일치 확인 |
| 런타임 | 일부 완료(아래 §5). 남은 부분은 codex 지시서 `codex-tasks/01-voice-runtime.md` |
| 게임 매니페스트 | `apps/part1/src/content/approvedVoiceManifest.json` = 9월 승인본 169 cue(sha `0f44433f…`, 9500 계약이 고정). **아직 v2로 교체 안 함** |
| 최신 preview | r126 `https://e9f7e687.donggrolgamebook.pages.dev` (독립 채점 8,309/10,000). 음성·음향 구간 781/1000이 가장 큰 남은 여지 |

---

## 2. TTS 만드는 방식

### 2.1 장비·모델 (로컬)

| 용도 | 모델 | 위치 | 실행 파이썬 |
|---|---|---|---|
| 내레이션·시스템 | Qwen3-TTS 1.7B **VoiceDesign** (fp16) | `E:/DonggriPlatform_Asset/models/tts/Qwen3-TTS-12Hz-1.7B-VoiceDesign/5ecdb673…` | `F:/DonggriPlatform_Asset/tools/voice/Qwen3TTS06B/.venv/Scripts/python.exe` |
| 대사 | Fun-CosyVoice3-0.5B-2512 **instruct2** (fp32) | `E:/DonggriPlatform_Asset/models/tts/Fun-CosyVoice3-0.5B-2512/29e01c4e…` | `F:/DonggriPlatform_Asset/tools/voice/CosyVoice3-P1-v1/venv/Scripts/python.exe` |
| 받아쓰기 검사 | Whisper-small (CPU) | `E:/DonggriPlatform_Asset/models/asr/openai-whisper-small/973afd24…` | CosyVoice venv |
| 목소리 유사도 | CAM++ `campplus.onnx` (CosyVoice 모델 폴더) | 〃 | CosyVoice venv |

GPU는 GTX 1660 Ti 6GB 하나 → **한 번에 엔진 하나만** 돌린다. 실측 속도: Qwen 1테이크 ≈ 55초, CH01 전체(145줄) ≈ 2.5시간. 754줄 전체는 대략 12~14시간.

### 2.2 목소리

- **내레이터 = 목소리 A** (`A_archivist_male`, 40대 남성 기록관, 낮고 건조한 바리톤, 다큐멘터리 낭독, 과장 금지). 설계문은 `F:/…/tts-orchestrator/narrator-v1/design/designs.json`, 기준 테이크 `A_archivist_male.take1.wav`. 사용자가 후보 3개를 듣고 고른 목소리다 — 바꾸지 않는다.
- **시스템 줄**도 같은 목소리 A(지시문에서 더 담담하게).
- **인물 대사** = NPC 10명 참조 음성 `tools/local-tts-orchestrator/reference-manifest.json`(10초 슬라이스). 성별 정정: 류세온=여성, 한소명=남성(`V1_CHARACTER_BIBLE §1-1`).

### 2.3 생성 규칙

**내레이션·시스템 (Qwen VoiceDesign)**
```
instruct = <목소리 A 설계문> + " Read the whole line as one continuous, natural Korean utterance. " + <줄의 direction> + <pace 문장>
generate_voice_design(text=<줄>, instruct=instruct, language="korean", do_sample=True, temperature=0.7, top_p=0.9)
```
- 시드: `730000 + crc32(id) % 10000 * 10 + take` (재현 가능).
- 줄마다 1테이크 → 고르기 → 기준 미달 줄만 2번째, 3번째 테이크.
- 앞뒤 무음 잘라내고 피크 0.891로 정규화, 24kHz WAV.

**대사 (CosyVoice3 instruct2)**
```
inference_instruct2(<줄>, "You are a helpful assistant. " + TONES[tone] + "<|endofprompt|>", <인물 참조 wav>, stream=False, speed=1.0, text_frontend=False)
```
- `TONES` = 24종 어조의 중국어 지시문 표(`tools/local-tts-orchestrator/v2/beat_production.py`의 `TONES`). 지시문은 반드시 중국어 표를 쓴다(그 형식이 모델에 맞음).
- 줄마다 최대 4테이크, 받아쓰기 오차 ≤0.03이고 길이 정상이면 중단. 가장 낮은 오차(길이 초과는 뒤로)를 채택.
- 시드: `920000 + 줄순번*10 + take`.

### 2.4 테이크 고르기 기준

| 기준 | 값 |
|---|---|
| 받아쓰기 오차(CER, 한글·숫자만 비교) | 숫자 포함 줄 ≤ 0.25, 그 외 ≤ 0.12 |
| 목소리 A 유사도(CAM++ 코사인) | ≥ 0.5 (내레이션) |
| 길이 상한 | 내레이션 `1.5 + 0.32 × 글자수` 초, 대사 `1.2 + 0.36 × 글자수` 초 |

기준 통과 테이크 중 `유사도 − 오차`가 가장 큰 것. 3테이크 후에도 미달이면 가장 나은 것을 쓰되 청취 페이지에 표시해 사람이 판정.

**주의:** 받아쓰기 오차는 숫자 표기 차이(「18초」↔「십팔 초」) 때문에 높게 나올 수 있다 → 숫자 줄은 기준이 느슨하고, 최종 판정은 사람 청취.

### 2.5 실행 (장 단위)

```bash
bash tools/local-tts-orchestrator/v2/run_chapter.sh CH02
```
순서: 내레이션 1테이크 → 대사 → 고르기 → 미달 줄 2·3테이크 → 고르기 → `LISTEN_CH02.html`. 출력 `F:/…/tts-orchestrator/production-v2/CH02/`.
- 재개 가능: 이미 있는 테이크·줄은 건너뛴다. 프로세스가 죽으면 같은 명령을 다시 실행.
- 진행: `narration.log`(`[GEN] n/N … eta=`), `dialogue.log`(`[LINE]`), `stages.log`(단계).
- 특정 줄 재녹음: `takes/<id>.t*.wav`와 `lines/<id>.wav`를 지우고 다시 실행(지우는 건 이 두 종류만).
- 한 장 끝나면 **사용자에게 청취 페이지를 보내고 승인 id를 받는다.** 승인 전 승격 금지.

---

## 3. 승격 (게임 파일 변경)

```bash
# 계획 (아무것도 안 바꿈)
node scripts/promote-part1-voice-v2.mjs --chapter=CH02 --source=F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator/production-v2/CH02 --plan
# 시험 (저장소 밖 폴더로만 출력)
node scripts/promote-part1-voice-v2.mjs --chapter=CH02 --source=… --apply --approval-ref=DRYRUN --out-root=<저장소 밖 임시 폴더>
# 실제 (사용자 승인 id 필수)
node scripts/promote-part1-voice-v2.mjs --chapter=CH02 --source=… --apply --approval-ref=<사용자가 준 id>
```
- 잠금 검사 통과 + 현재 문장과 같은 줄만 받는다. 빠진 줄이 있으면 거부(`--allow-partial`은 사용자 지시가 있을 때만).
- 인코딩: loudnorm −16 LUFS / TP −1.5 → 24kHz 모노 MP3 64kb/s (`node_modules/ffmpeg-static`), 경로 `public/generated/audio/tts/P1/<CH>/<blockId>_L<n>.mp3` (**작업공간 루트 `public/`만 서빙됨**; `apps/part1/public`은 옛 사본). ffmpeg `silenceremove`는 일부 클립에서 무한 대기 → 쓰지 않는다.
- 매니페스트: 그 장의 해당 줄 cue 교체·추가(`dialogue_line` / `narration_line` speakerId `narrator` / `system_line` speakerId `system`), 프롤로그·사건 단위 cue 유지, 장면 순서 재정렬, 원본은 `E:/DonggriPlatform_Asset/backups/DonggrolGameBook/<날짜>/p1-voice-v2-promotion/`에 먼저 백업.
- 승격 후 확인: `node scripts/audit-part1-voice-direction.mjs`, 매니페스트의 cue마다 파일 bytes/sha 일치.

---

## 4. 봉인 체인 (승격 뒤, 순서 고정)

각 단계는 `--plan`으로 다이제스트를 받고 `--apply --confirm-… --plan-digest=… --attempt-id=<YYYYMMDDTHHMMSSmmmZ-8hex>`로 적용한다. 출력 JSON을 증거 폴더에 저장한다.

1. `node scripts/ops-part1-cloudflare-handoff.mjs --apply --confirm-part1-cloudflare-handoff` — 로컬 업로드 매니페스트만 씀(업로드 없음).
2. `node scripts/refresh-part1-media-closure-v12.mjs --plan` → apply — 색인·media-rights·runtimeClosure 미디어 부분. TTS 개수는 매니페스트 고유 파일 수로 자동 계산(`P1_HANDOFF_DAY`로 핸드오프 날짜 지정 가능).
3. `node scripts/refresh-part1-runtime-art-overrides-derivative.mjs --plan` (`nothing_changed`면 생략).
4. `node scripts/refresh-part1-9500-quality-contract-authority.mjs --plan` → apply — 9500 계약의 tts 지문 재도출.
5. `node scripts/refresh-part1-step02-toolchain-source.mjs --plan` → apply — 소스 지문 재봉인. **새 .ts/.tsx 파일을 추가하면 이 단계가 `source_file_count_changed`로 거부한다** → 새 파일 대신 기존 모듈을 확장한다.
6. 다섯 엔딩 브라우저 재현: vite를 5181에서 띄우고(`npx vite --config apps/part1/vite.config.ts --port 5181 --strictPort --host 127.0.0.1`) `npm run qa:part1:five-ending-dispatch` → 5/5 `pass: true`. 다른 dev 서버가 떠 있으면 가드의 `runtime-network-cache`가 exit 127로 실패한 적 있음 → 재현 후 서버를 내린다.
7. 전체 가드: `npm run qa:part1:content-guard > <증거>/content-guard.log 2>&1; echo "exit=$?" >> <증거>/content-guard.log` → 마지막 줄 `exit=0`이어야 한다(첫 실패에서 멈추는 && 체인이므로, 고친 뒤 처음부터 다시).
8. 빌드: `VITE_PART1_ASSET_DELIVERY=same-origin-pages VITE_PART1_STAGING_OUT_DIR=<새 F: 경로> node node_modules/vite/bin/vite.js build --config apps/part1/vite.config.ts` (빌드 폴더는 매번 새 경로).
9. preview 배포: `npx wrangler pages deploy <빌드> --project-name=donggrolgamebook --branch=preview-260914 --commit-dirty=true` (wrangler 계정 wlflaqk@gmail.com, fcee50a7…). 배포 후 빌드 파일 10개 이상을 배포 URL에서 받아 sha256 대조.
10. production 승격 스크립트만 만들어 두고 **사용자에게 넘긴다.**

### 음성 개수에 묶인 고정값 (이미 매니페스트 기준으로 일반화됨)
- `scripts/audit-part1-web-media-deploy-closure.mjs`: tts 행 수 = 매니페스트 고유 파일 수, 승인 안 된 tts 파일 금지.
- `scripts/refresh-part1-media-closure-v12.mjs`: `approved_tts` = 매니페스트 고유 파일 수.
- `apps/toss/toss-build-contract.mjs` `validateApprovedP1VoiceAuthority`: mp3만, ASCII 경로, 색인과 bytes/sha 일치 — 승격 도구가 지킨다.
- `scripts/audit-part1-cinematic-prologue.mjs`: 프롤로그 cue(`FIRST_SCREEN_CH01.mp3`, 100652 bytes, 6.264초)를 바꿀 때만 재고정.
- 옛 대사 전용 잠금 `docs/ops/PART1_TTS_DIALOGUE_LINE_LOCK.json`(167)은 v2 잠금으로 대체됨(가드 밖).

---

## 5. 런타임 (codex CLI로 마무리)

### 이미 들어간 것 (Claude, 타입 검사 통과)
- `apps/part1/src/content/approvedVoiceManifest.ts`: `function`에 `narration_line`·`system_line`, 새 함수 `isNarrationVoiceCue(cue)`, `orderLineCuesByScene(cues, visibleBlockIds, { narrationVoice })`.
- `apps/part1/src/utils/playerSettings.ts`: `narrationVoice`(기본 켬, 저장됨). `App.tsx` 설정 패널에 「내레이션 음성」 토글.

### 남은 것 → codex 지시서 `tools/local-tts-orchestrator/v2/codex-tasks/01-voice-runtime.md`
1. EventScreen이 줄 cue를 `orderLineCuesByScene`으로 장면 순서·보이는 블록·설정에 맞춰 재생.
2. 내레이션·시스템 줄 재생 중 화자 강조 해제(CH01 패널 포함).
3. 음성이 나오는 장면은 그 줄의 클립이 시작될 때 그 줄 글자가 다 보이게.
4. `contentLoader.preloadEventMedia`가 현재·다음 사건의 앞 줄 클립 2개를 미리 받음.
5. 넘기기·선택 시 음성 중단 확인.
6. 단위 검사 `scripts/test-part1-voice-v2-runtime-order.ts` 추가·실행.

실행:
```bash
bash tools/local-tts-orchestrator/v2/codex-tasks/run-codex-task.sh 01-voice-runtime
```
- 이 PC에서 `codex exec -s workspace-write`는 Windows 샌드박스 오류(`setup refresh had errors`)로 명령을 하나도 실행하지 못한다(2026-10-03 두 번 재현). 그래서 스크립트는 `-s danger-full-access`를 쓴다 — 지시서의 금지 규칙(파일 범위, git 금지, docs/ops 복원)을 그대로 지키게 한다.
- codex 보고는 믿지 말고 검증: `npx tsc -p apps/part1 --noEmit`, `node scripts/audit-part1-voice-direction.mjs`, `node scripts/test-part1-toss-approved-voice-closure.mjs`, `node scripts/audit-part1-cinematic-prologue.mjs`, 새 단위 검사, 그리고 `git diff --stat`로 지시서 밖 파일이 바뀌지 않았는지.

### codex CLI 쓰는 법 (일반)
- 범위가 분명한 코드 수정·조사는 codex에게: 지시서를 `codex-tasks/NN-이름.md`로 쓰고 `run-codex-task.sh NN-이름`.
- 지시서에 반드시: 수정 허용 파일 목록, 금지 목록(engine/store/types/content JSON/docs/ops/public/git), 새 .ts/.tsx 금지, 지켜야 할 리터럴 토큰, 검증 명령, docs/ops 복원.
- 판단(대본·승인·고정값 재고정 여부)과 봉인 체인은 AGY가 직접 한다.
- 이미지 생성도 codex: `python %USERPROFILE%/.claude/skills/image-gen-cli/scripts/gen_image.py --provider codex --prompt-file <txt> --out <png> --size 1536x1024` (화풍: 어두운 유화풍, 청회색, 붉은 점광 하나, 글자 없음).

---

## 6. 작업 순서 (AGY 체크리스트)

- [ ] 1. codex로 런타임 마무리(§5) → 검증 명령 전부 통과 확인.
- [ ] 2. CH01 청취 페이지를 사용자에게 보내고 어색한 줄 번호 받기 → 그 줄만 재녹음 → 승인 id 받기.
- [ ] 3. CH01 승격(§3) → 시험 실행 → 실제 승격.
- [ ] 4. CH02~CH05 녹음(§2.5) — 장마다 청취 → 재녹음 → 승인 → 승격. (GPU 하나: 녹음은 순차)
- [ ] 5. 봉인 체인(§4) 1~9 → preview.
- [ ] 6. DEV에서 실제 재생 확인: CH01 브리핑에서 내레이션→대사가 장면 순서로 나오고, 「내레이션 음성」을 끄면 대사만 나오고, 넘기면 멈추는지. 증거는 콘솔 `part1-audio-state` 이벤트·스크린샷.
- [ ] 7. 결과 보고: 장별 줄 수·통과 수·재녹음 줄·승인 id·가드 로그 마지막 줄·preview URL·읽기 검증 수.

## 7. 보고 형식

```
CH0n 녹음: 내레이션 a/b 통과, 대사 c줄(오차 중앙값 x), 재녹음 d줄 → LISTEN_CH0n.html
승인: <사용자 id> (사용자 메시지 인용)
승격: cue N개, mp3 M MB, 백업 경로
가드: <로그 경로> 마지막 줄 exit=0
preview: <URL>, 읽기 검증 k/k
```
증거 폴더: `G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/<날짜>/lane-voice-v2-<CH>/`.

## 8. 참고 파일

- 실행 순서 요약: `tools/local-tts-orchestrator/v2/README.md`
- 생성 스크립트: `tools/local-tts-orchestrator/v2/{narration_whole_qwen.py, dialogue_whole_cosy.py, narration_select.py, build_listen.mjs, run_chapter.sh, beat_production.py(TONES·채점 공용)}`
- 잠금: `scripts/part1-tts-line-lock-v2.mjs`, `docs/ops/PART1_TTS_LINE_LOCK_V2.json`
- 승격: `scripts/promote-part1-voice-v2.mjs`
- 미디어 폐쇄: `scripts/refresh-part1-media-closure-v12.mjs`
- 최근 채점표: `G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/2026-09-16/gamer-review-r16/GAMER_SCORECARD_100.r126-preview-20261003.md`
