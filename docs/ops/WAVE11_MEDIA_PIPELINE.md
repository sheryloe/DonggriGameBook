# Wave 11 Media Pipeline

## 구현 상태

- Voice profiles: 24/24 registered
- Priority TTS anchors: exactly 38
- Google Lyria BGM cue contract: exactly 18
- BGM Part parity: P2 4, P3 4, P4 10
- Voicebox install root: `F:\DonggriPlatform_Asset\tools\voice\Voicebox`
- Generated/listened/casting/release flags: all false

## Voicebox hybrid contract

`public/runtime-content/voice-profiles.json` is the production queue. Every profile uses a deterministic Korean `qwen3_custom_voice` primary design. A `chatterbox_multilingual` option is also registered, but it remains `missing_licensed_reference` with null paths and null license evidence.

The pipeline must never:

- infer that an existing private WAV is licensed;
- download or fabricate a reference voice;
- substitute an unlicensed reference when Chatterbox input is missing;
- turn a generated file into listening, casting, or release approval.

Run the local preflight:

```powershell
npm run voicebox:wave11:doctor
```

Print the exact clone-only plan:

```powershell
node scripts/setup-wave11-voicebox.mjs --print-plan
```

The approved root agent may perform the clone after verifying the exact F-drive path:

```powershell
node scripts/setup-wave11-voicebox.mjs --apply --confirm=INSTALL_VOICEBOX_V0_5_0_AT_F_TOOL_ROOT
```

The setup helper refuses an existing destination and does not install dependencies, download models, generate speech, copy references, or change approvals. Post-clone dependency/model setup must follow the checked-out upstream instructions and remain in F storage. The upstream source build requires Bun, Rust, Python 3.11+, Tauri prerequisites, and `just`; a source checkout alone is not an executable installation.

## Music Making contract

`Music Making` is the operator workspace. It contains:

- `manifest.json`: exact 18 filenames and canonical contract pointers;
- `PROMPTS.md`: all exact Lyria prompts;
- `drop/README.md`: candidate drop rules;
- `review/README.md`: accountable listening rules.

Google generation is manual and does not use an API key. After all candidates are dropped, use the existing dry-run importer:

```powershell
npm run ops:import-bgm-candidates:part2-4 -- --source-dir "Music Making/drop"
```

Do not add `--apply` until all 18 files pass technical validation and the exact target/overwrite scope has been checked.

## Automated verification

```powershell
npm run qa:wave11:media
npm run qa:wave11:media-negative
```

The positive audit checks:

- all 24 NPCs have one distinct Voicebox profile;
- all 38 anchor lines have non-empty registered speakers;
- every anchor text still exists in the runtime scene block or NPC registry sample named by its source kind;
- every generated/listened/casting/release flag remains false;
- all 18 BGM rows match the existing batch kit, exact filenames, runtime paths, and prompt SHA-256;
- every exact Lyria prompt exists in `Music Making/PROMPTS.md`;
- no unknown file is present in `Music Making/drop`.

Mutation checks cover empty speaker, queue count drift, false human approval, BGM filename drift, and an unlicensed reference path.
