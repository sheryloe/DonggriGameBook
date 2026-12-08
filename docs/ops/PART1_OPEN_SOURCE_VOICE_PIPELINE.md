# Part 1 Open Source Voice Pipeline

Date: 2026-05-10

## Decision

Use Chatterbox Multilingual v2 as the first open-source audition provider for Part 1 Korean voice lines.

The goal is not to replace the current runtime TTS immediately. Chatterbox output goes to an audition path first, then a separate approval script can copy approved MP3 files into the runtime path.

## Why Chatterbox First

- Korean is listed as a supported language in the official Chatterbox repository.
- Chatterbox Multilingual is a 500M model with zero-shot cloning for 23+ languages.
- The official Resemble AI page states Chatterbox is MIT licensed and supports short-reference voice cloning plus emotion control.
- The model is small enough to audition locally before considering heavier alternatives.

## Alternatives Checked

| Candidate | Strength | Risk |
| --- | --- | --- |
| Chatterbox Multilingual | Korean, zero-shot cloning, emotion/exaggeration control, MIT license | Needs real reference recordings for best Korean voice consistency |
| CosyVoice 3 | Korean, zero-shot multilingual cloning, Apache-2.0, instruction support | Heavier integration and less direct fit with current Part 1 TTS queue |
| Higgs Audio v2 | Strong scene description and expressive audio generation | Recommends 24GB GPU for best performance |
| VibeVoice TTS | Already partially integrated locally | Official repository removed TTS code after responsible-use review |
| Zonos | Strong emotion controls and Apache-2.0 | Official supported languages do not include Korean in the checked repository |

## Local Paths

Reference recordings:

```text
private/reference/audio/voices/narrator.wav
private/reference/audio/voices/yoon_haein.wav
private/reference/audio/voices/han_somyeong.wav
private/reference/audio/voices/jung_noah.wav
private/reference/audio/voices/ryu_seon.wav
private/reference/audio/voices/ahn_bogyeong.wav
private/reference/audio/voices/kim_ara.wav
private/reference/audio/voices/seo_jinseo.wav
```

Audition outputs:

```text
public/generated/audio/tts-audition/P1/<CHAPTER>/chatterbox-multilingual-v2/<EVENT_ID>.mp3
```

Runtime outputs after approval:

```text
public/generated/audio/tts/P1/<CHAPTER>/<EVENT_ID>.mp3
```

## Commands

```powershell
Set-Location G:\Donggri_DevDrive\repos\DonggrolGameBook
npm run chatterbox:setup
npm run chatterbox:refs:part1
npm run chatterbox:queue:part1 -- --force
npm run chatterbox:generate:part1 -- --chapter=CH01 --limit=1 --allow-missing-reference
npm run chatterbox:audit:part1
```

Approve one audition line after listening:

```powershell
npm run chatterbox:sync:part1 -- --id=EV_CH01_BRIEFING --approve --play
```

Approve the full Part 1 set only after a listening pass:

```powershell
npm run chatterbox:sync:part1 -- --chapter=all --approve --confirm=part1-full-chatterbox
```

## Risk Controls

- Runtime MP3 files are never overwritten by generation.
- Full runtime approval requires an explicit confirmation token.
- Missing reference audio keeps queue items in `needs_reference`.
- `--allow-missing-reference` is only for technical probing, not production audition scoring.
- Use only voice recordings with explicit consent.

## Current Status

Updated: 2026-05-10 18:30 KST

| Gate | Status | Evidence |
| --- | --- | --- |
| Local install | PASS | `chatterbox-tts 0.1.7`, `torch 2.6.0+cu124`, CUDA `NVIDIA GeForce GTX 1660 Ti` |
| Reference audio | PASS | 8 WAV references generated under `private/reference/audio/voices` |
| Queue/source sync | PASS | 144 Part 1 queue items, reference_ready 144, needs_reference 0 |
| Technical generation | PASS | 3 Chatterbox audition MP3 files generated for CH01 |
| Full audition generation | FAIL | 3/144 complete, 141 remaining |
| Runtime approval | FAIL | 0/144 approved; listening approval required before sync |

Continue generation:

```powershell
npm run chatterbox:generate:part1 -- --chapter=all --batch-size=5
npm run chatterbox:audit:part1
```

Approve one listened line:

```powershell
npm run chatterbox:sync:part1 -- --id=EV_CH01_BRIEFING --approve --play
```

## Sources

- Chatterbox GitHub: https://github.com/resemble-ai/chatterbox
- Resemble AI Chatterbox model page: https://www.resemble.ai/learn/models/chatterbox
- CosyVoice GitHub: https://github.com/FunAudioLLM/CosyVoice
- Higgs Audio GitHub: https://github.com/boson-ai/higgs-audio
- VibeVoice GitHub: https://github.com/microsoft/VibeVoice
