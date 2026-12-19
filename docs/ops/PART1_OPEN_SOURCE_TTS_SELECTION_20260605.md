# Part 1 Open Source TTS Selection 2026-06-05

- Decision: use Chatterbox Multilingual as the primary open-source Korean TTS path for Part 1 manual listening preparation.
- Repo integration status: configured through `chatterbox:setup:win`, `chatterbox:queue:part1`, `chatterbox:generate:part1 -- --backend=windows`, `chatterbox:audit:part1`, and the existing 20-line listening packet.
- Public GO status: not proven. This document selects and sets up the TTS pipeline; it does not replace human listening.

## Why Chatterbox

- Official Chatterbox supports Korean (`ko`) in its multilingual language list.
- The official repository and Resemble page describe Chatterbox as open-source / MIT licensed.
- The package is available on PyPI as `chatterbox-tts`; latest observed version during setup was `0.1.7`.
- The repo already has a Chatterbox queue, speaker profiles, reference WAVs, audition/runtime sync scripts, and audit scripts.
- Chatterbox-Flash is newer research as of 2026-06-05, but the current repo has no Flash-specific runner and the published paper positions it as a streaming zero-shot model rather than an already integrated production path here.
- Raon-OpenTTS is notable recent open research, but the paper describes English-focused open-data/open-model work. It is not the fastest path for Korean Part 1 manual listening inside this repo today.

## Local Setup Result

- Windows isolated home: `F:\DonggriPlatform_Asset\tools\voice\ChatterboxLocalWin`
- Python: Codex bundled Python 3.12.13, isolated venv under the F-backed asset/runtime area.
- Installed packages: `chatterbox-tts==0.1.7`, `imageio-ffmpeg`.
- Torch: `2.6.0+cpu`
- CUDA: unavailable on this machine during setup.
- FFmpeg source: `imageio_ffmpeg` binary recorded in `F:\DonggriPlatform_Asset\tools\voice\ChatterboxLocalWin\ffmpeg-path.txt`.
- Hugging Face cache mode: `HF_HUB_DISABLE_SYMLINKS=1` to avoid Windows symlink privilege failure.

## Probe Result

- Probe command: `npm run chatterbox:generate:part1 -- --backend=windows --id=EV_CH01_BRIEFING --limit=1 --device=cpu --force --seed=605`
- Result: success, one Chatterbox audition MP3 generated for `EV_CH01_BRIEFING`.
- Audit result after probe: `completed_audition=1`, `failed=0`, `reference_ready=275`.
- CPU-only limitation: a 20-line batch exceeded 30 minutes and was stopped after the parent command timed out. No public GO claim is made from the partial Chatterbox batch.

## Current TTS Evidence Boundary

- Existing runtime MP3 20-line readiness remains the public-test listening candidate set.
- `npm run tts:part1:20line:audit` passes technically: 20/20 files exist and parse.
- The remaining MANUAL-001 gate still requires actual human listening scores: average >= 90, critical defect 0, 20/20 scored rows.

## 2026-06-06 Currentness Note

- Rechecked the official Chatterbox repository, Resemble Chatterbox model page, Chatterbox-Flash paper, and NVIDIA Chatterbox Multilingual model card.
- Chatterbox remains the fastest practical Part 1 route because this repo already has queue generation, Windows-local setup, 20 runtime files, 20 Chatterbox audition files, comparison HTML, and guarded import/apply scripts.
- Chatterbox-Flash is relevant follow-up research for streaming zero-shot TTS, but switching to it now would add integration risk and would not remove the actual MANUAL-001 human-listening requirement.
- Chatterbox Turbo is attractive for latency and paralinguistic tags, but the current Part 1 blocker is not generation latency; it is manual scoring and real mobile/audio proof.
- Decision remains unchanged: keep Chatterbox Multilingual as the open-source fallback/augmentation path, then finish the 20-line listening evidence instead of starting a new TTS integration.

## 2026-06-06 Execution Update

- `npm run tts:part1:20line:audit` passed with runtime MP3 `20/20`, technical pass `20/20`, total duration `3.34` minutes, and average duration `10.02` seconds.
- Runtime 20-line audio set fingerprint is `652fd7fe1d28aff58f3a720f8871cf2a89a4b695a53f8083518906f24f399f71`.
- `npm run ops:part1:tts-comparison` produced a fresh runtime-vs-Chatterbox comparison packet with runtime `20/20`, Chatterbox audition `20/20`, and the same runtime fingerprint.
- `npm run qa:part1:tts-comparison` passed `11/11` checks, including runtime hash coverage and fingerprint alignment.
- `npm run ops:part1:manual-workbench` and `npm run qa:part1:manual-workbench` refreshed the manual evidence workbench with 20 runtime lines and 20 Chatterbox candidates.
- Operational decision: do not start another open-source TTS setup now. The fastest high-confidence path is to use the existing Chatterbox comparison packet and record actual human listening scores, regen/waiver decisions, and mobile/audio evidence.

## 2026-06-06 Latest Open-Source TTS Recheck

- Checked current public sources again because the remaining blocker is TTS proof, not automatic scoring.
- Chatterbox remains the selected practical path for Part 1 because the official repository lists Korean (`ko`), provides a direct Python/PyPI install path, and the repo already has Windows-local setup, queue generation, 20 Chatterbox audition files, comparison packet, fingerprinted runtime hashes, and guarded import.
- Chatterbox-Flash is newer research with streaming zero-shot goals and lower real-time factor potential, but switching now would require a new runner and would not remove the human listening requirement.
- Raon-OpenTTS is a notable May 2026 open-model/open-data release, but its paper emphasizes English benchmarks and robustness research rather than a ready Korean game-dialogue replacement inside this repo.
- Supertonic 3 is interesting for CPU/on-device multilingual TTS and Korean samples, but it is open-weight/OpenRAIL-M rather than the already integrated MIT Chatterbox path; adopting it now would create a new proof surface.
- IndexTTS2 has strong emotion/duration controls, but the checked public page describes English/Mandarin support and CUDA-oriented setup, so it is not the best Korean Part 1 path today.
- Decision remains: keep runtime MP3 plus Chatterbox Multilingual candidates, use `PART1_MANUAL_EVIDENCE_WORKBENCH.html` for the 20-line human comparison, and only regenerate/waive individual lines after listening evidence.

## 2026-06-07 Latest Open-Source TTS Recheck

- Rechecked public sources again during the remaining-risk closeout run because the user requested a latest open-source option if TTS was hard.
- Chatterbox remains the selected practical path:
  - the official GitHub listing still includes Korean (`ko`) in the Chatterbox-Multilingual supported languages;
  - the Resemble Chatterbox page still positions Chatterbox as open-source multilingual TTS with zero-shot cloning;
  - NVIDIA's Chatterbox Multilingual model card still describes a 500M multilingual TTS model and links back to the official repository;
  - this repo already has runtime `20/20`, Chatterbox audition `20/20`, comparison HTML, manual workbench export/import, and guard scripts.
- Chatterbox-Flash remains a relevant newer follow-up because the paper targets streaming zero-shot TTS, but it is still a new integration path for this repo and does not remove the human listening gate.
- Raon-OpenTTS remains a notable 2026 open TTS release, but the currently checked paper/source framing is stronger as general open TTS research than as a ready Korean Part 1 game-dialogue replacement here.
- Current technical evidence after this recheck:
  - `npm run tts:part1:20line:audit`: pass, runtime audio `20/20`, total duration `3.34` minutes, fingerprint `652fd7fe1d28aff58f3a720f8871cf2a89a4b695a53f8083518906f24f399f71`.
  - `npm run ops:part1:tts-comparison`: pass, runtime `20/20`, Chatterbox `20/20`.
  - `npm run qa:part1:tts-comparison`: pass, `11/11`, audio tags `40`.
  - `npm run ops:part1:manual-workbench`: pass, runtime `20/20`, Chatterbox `20/20`.
  - `npm run qa:part1:manual-workbench`: pass, checks `23`, failed `0` after rerunning the audit sequentially.
- Decision remains unchanged: do not start a new TTS integration now. The fastest 98+ path is to score the existing runtime-vs-Chatterbox 20-line packet and record regen/waiver decisions through the guarded workbench.

## 2026-06-07 Second Recheck And Execution Lock

- Rechecked current public sources again before the manual-proof closeout:
  - Resemble's Chatterbox page still presents Chatterbox as open-source multilingual TTS with zero-shot voice cloning and 23-language coverage.
  - The official GitHub listing still exposes a direct Chatterbox Multilingual Python path and includes Korean (`ko`) in the supported language list.
  - VibeVoice remains useful for long-form/multispeaker research, but the official Microsoft repository notes that the original TTS code was removed after release; the realtime path is not the fastest Korean Part 1 proof route here.
  - Raon-OpenTTS is the most notable May 2026 open TTS research addition, but its paper/source framing is stronger for open-data/open-model robustness research than for immediate Korean game-dialogue replacement in this repo.
- Repo-local execution after the recheck:
  - `npm run tts:part1:20line:audit`: pass, runtime audio `20/20`, total duration `3.34` minutes, fingerprint `652fd7fe1d28aff58f3a720f8871cf2a89a4b695a53f8083518906f24f399f71`.
  - `npm run ops:part1:tts-comparison`: pass, runtime `20/20`, Chatterbox `20/20`.
  - `npm run qa:part1:tts-comparison`: pass, checks `11/11`, audio tags `40`.
  - `npm run ops:part1:manual-filled-template`: pass, rows `20`, public test ready `false`.
  - `npm run ops:part1:manual-workbench`: pass, runtime `20/20`, Chatterbox `20/20`.
  - `npm run qa:part1:manual-workbench`: pass, checks `23`, failed `0`.
  - `npm run qa:part1:manual-workbench-session`: pass, checks `13`, failed `0`.
- Operational decision remains unchanged: keep Chatterbox Multilingual as the open-source candidate lane, do not start a new TTS integration now, and use `PART1_MANUAL_EVIDENCE_WORKBENCH.html` to capture actual human scores, regen/waiver decisions, and mobile/audio proof.

## 2026-06-08 Latest Open-Source TTS Recheck

- Rechecked current open-source/open-weight TTS candidates again because the remaining blocker is manual TTS proof.
- Qwen3-TTS is now a strong Korean-capable candidate on paper: its public repository describes Korean support, fast voice cloning, expressive control, and source install. It is a good follow-up candidate if Part 1 needs a new TTS lane.
- Chatterbox-TTS-Server is also a useful follow-up route because its current public page describes Chatterbox Multilingual/Turbo support, Korean among 23 languages, and a Web UI/API server. It may be better for long-running local operations than a one-off script path.
- Supertonic 3 is interesting for CPU/on-device Korean-capable TTS, but it would introduce a new model/license/proof surface and does not remove the human listening gate.
- Current repo-local evidence still favors the existing Chatterbox lane:
  - `npm run tts:part1:20line:audit`: pass, runtime audio `20/20`, total duration `3.34` minutes, fingerprint `652fd7fe1d28aff58f3a720f8871cf2a89a4b695a53f8083518906f24f399f71`.
  - `npm run ops:part1:tts-comparison`: pass, runtime `20/20`, Chatterbox `20/20`.
  - `npm run qa:part1:tts-comparison`: pass, checks `11/11`, audio tags `40`.
  - `npm run ops:part1:manual-workbench`: pass, runtime `20/20`, Chatterbox `20/20`.
  - `npm run qa:part1:manual-workbench`: pass, checks `23`, failed `0`.
  - `npm run qa:part1:manual-workbench-session`: pass, checks `13`, failed `0`.
- Decision remains unchanged for this release candidate: keep runtime MP3 plus Chatterbox Multilingual candidates, score the 20-line human listening packet, decide keep/promote/regen/waive per row, and only consider Qwen3-TTS or Chatterbox-TTS-Server if the current 20-line packet fails human listening.

## Sources

- Chatterbox official repository: https://github.com/resemble-ai/chatterbox
- Resemble AI Chatterbox page: https://www.resemble.ai/chatterbox/
- Chatterbox-Flash paper: https://arxiv.org/abs/2605.30748
- Chatterbox-Flash repository: https://github.com/resemble-ai/chatterbox-flash
- NVIDIA Chatterbox Multilingual model card: https://build.nvidia.com/resembleai/chatterbox-multilingual-tts/modelcard
- Raon-OpenTTS paper: https://arxiv.org/abs/2605.20830
- Qwen3-TTS official repository: https://github.com/QwenLM/Qwen3-TTS
- Chatterbox-TTS-Server repository: https://github.com/devnen/Chatterbox-TTS-Server
- Supertonic 3 project page: https://supertonic3.github.io/
- Hugging Face cache/symlink note: https://huggingface.co/docs/huggingface_hub/main/en/how-to-cache
