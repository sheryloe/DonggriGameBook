You are working in the repository G:/Donggri_DevDrive/repos/DonggrolGameBook (Korean post-apocalypse web game; Part 1 lives in apps/part1, React + Vite + Zustand, TypeScript). Make the Part 1 runtime ready to play recorded voice for EVERY spoken scene line (dialogue, narration, system). No audio is generated in this task.

HARD RULES
- Edit only: apps/part1/src/content/approvedVoiceManifest.ts, apps/part1/src/screens/EventScreen.tsx, apps/part1/src/utils/narration.ts, apps/part1/src/utils/audio.ts, apps/part1/src/utils/playerSettings.ts, apps/part1/src/loaders/contentLoader.ts, the existing settings panel component (find it: grep "playerSettings" in apps/part1/src/components), and test/audit scripts under scripts/ only if a check must follow an intended change (add a one-line dated comment `// 2026-10-03 voice v2 runtime:` explaining).
- Do NOT create new .ts/.tsx files (a toolchain lock pins the source file count). New .css is allowed.
- Do NOT edit apps/part1/src/content/approvedVoiceManifest.json, anything under public/, private/, docs/ops/, apps/part1/src/engine, apps/part1/src/store, apps/part1/src/types.
- Do NOT run git commands that change state (commit, checkout, reset, stash, clean). Do not delete files.
- Keep these literal tokens in EventScreen.tsx (an audit greps them): `approvedVoiceCueForEvent`, `voiceCue?.transcript ?? narration.text`, `playAuthoredOrBrowserTts(voiceLine, narrationText`, `voiceId: voiceCue?.voiceId ?? null`. Keep PrologueScreen's three `playCh01PrologueVoice()` calls untouched.
- Player-facing text is Korean, plain spoken style.

CURRENT STATE (measured)
- approvedVoiceManifest.ts: cue type has voiceId, eventId?, prologueBeatId?, blockId?, lineIndex?, speakerId, function, transcript, sourceTextSha256, runtimePath, bytes, sha256, durationSeconds, runtimeApproved, approval{...}. `function` union: prologue, chapter_anchor, decision_pressure, relationship_callback, villain_resolution, ending_payoff, dialogue_line. Line cues are keyed `eventId::blockId::lineIndex`; `approvedVoiceCuesForEventLines(eventId)` returns cues in MANIFEST order (not sorted).
- EventScreen.tsx (~lines 450-610): builds line cue list filtered to visible blocks (conditional blocks hidden), plays them in sequence (700 ms first delay, 260 ms gaps, watchdog durationSeconds*1.25+1 s, `setSpeaking({eventId, blockId})`, stops when voice volume is 0, cleanup stops voice on leave). If an event has any line cue, the event-level cue is not played. Typewriter reveal timing is fixed (delay = blockIndex*420 + lineIndex*160, speed 25) and not synced with voice. `speaking` is only used by the CH01 vertical-slice panel and only for kind === "dialogue" blocks.
- Today 169 cues exist (1 prologue, 1 event-level, 167 dialogue_line). The next recording pass will add cues with function "narration_line" (speakerId "narrator") and "system_line" (speakerId "system") for every narration/system line, plus new dialogue_line cues.
- contentLoader.preloadEventMedia preloads only event-level cues; line clips are fetched on demand.
- utils/playerSettings.ts holds settings (e.g. browserTts default false) persisted to storage; there is a settings panel UI.

ALREADY DONE (2026-10-03, by Claude — keep, build on it)
- approvedVoiceManifest.ts: function union has "narration_line" | "system_line"; new exports `isNarrationVoiceCue(cue)` and `orderLineCuesByScene(cues, visibleBlockIds, { narrationVoice })` (scene order + visible-block filter + narration filter).
- utils/playerSettings.ts: `narrationVoice` (default true, persisted); App.tsx settings panel has the 「내레이션 음성」 toggle (id part1-setting-narration-voice).
- So steps 1 and 6 below are done; do steps 2-5 and 7 using those helpers (EventScreen: replace the manifest-order lineCues with orderLineCuesByScene(approvedVoiceCuesForEventLines(eventId), sceneBlocks.map(b => b.block_id), { narrationVoice: getPlayerSettings().narrationVoice })).

DO
1. approvedVoiceManifest.ts: accept function "narration_line" | "system_line" and speakerId "narrator" | "system" (schema string unchanged); line-cue map works for them.
2. Scene order: in EventScreen (or in the manifest helper given the event's scene_blocks), order an event's line cues by the event's scene_blocks order (block index, then lineIndex), not manifest order. Keep skipping cues whose block is hidden by conditions.
3. Speaker state: when a narration/system cue plays, do not leave a previous dialogue speaker highlighted (clear it / neutral state), including the CH01 vertical-slice panel.
4. Reveal coherence: when a scene has line voice playing, make each line fully visible no later than its clip starts (e.g. force-complete the typewriter up to that line when its clip starts). With no voice / muted / voice off, keep today's timing exactly.
5. Preload: preload the first 2 line clips of the current event and of its next event(s) via contentLoader.preloadEventMedia (use the same preload helper as event cues); never preload a whole chapter.
6. Setting 「내레이션 음성」: new player setting `narrationVoice` (default true), persisted like the others, toggle in the settings panel with a short Korean description (「끄면 대사만 음성으로 나온다」). When false, skip narration_line and system_line cues in the EventScreen sequence.
7. Skip/advance: long voiced sequences must stop when the player advances/chooses (existing cancelNarration/stopActiveVoiceLine paths) — verify and fix if not.

VERIFY (run and report results; fix failures you caused)
- npx tsc -p apps/part1 --noEmit
- node scripts/audit-part1-voice-direction.mjs
- node scripts/test-part1-toss-approved-voice-closure.mjs (if it needs a build, report that instead)
- node scripts/audit-part1-cinematic-prologue.mjs
- grep scripts/ for tests referencing EventScreen.tsx, narration.ts, audio.ts, playerSettings, approvedVoiceManifest and run the ones that are plain node/tsx scripts.
- Some audits rewrite report files under docs/ops when they run. Before running audits, copy docs/ops to a temp folder outside the repo; after running, restore every docs/ops file byte-exact (compare sha256) — docs/ops must end unchanged.
- Add a small tsx unit check (as a script under scripts/, e.g. scripts/test-part1-voice-v2-runtime-order.ts) that builds an in-memory manifest with dialogue + narration + system cues for one CH01 event in shuffled order and asserts the ordering helper returns scene order and that the narrationVoice=false filter drops narration/system cues. Run it.

FINAL MESSAGE: list changed files with line ranges, what each change does, and the exact test commands with pass/fail.
