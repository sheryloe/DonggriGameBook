import { validateApprovedP1VoiceAuthority } from "../apps/toss/toss-build-contract.mjs";
import {OUTCOME_AUTHORITY_PATH, OUTCOME_AUTHORITY_SHA256, alignOutcomeAuthority} from "./lib/part1-outcome-authority.mjs";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const ROOT = process.cwd();
const explicitOutput = process.argv.find(arg=>arg.startsWith("--output="))?.slice(9);
const OUT = explicitOutput ?? "docs/ops/PART1_TTS_TEXT_PROJECTION_STEP13_V1.json";
const WRITE = process.argv.includes("--write");
const CONFIRM = process.argv.includes("--confirm-step13-text-projection");
const sha = (value) => createHash("sha256").update(value).digest("hex");
const read = (path) => readFileSync(resolve(ROOT, path));
const json = (path) => JSON.parse(read(path).toString("utf8").replace(/^\uFEFF/u, ""));
const stable = (value) => Array.isArray(value) ? value.map(stable) : value && typeof value === "object" ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, stable(value[key])])) : value;
const digest = (value) => sha(JSON.stringify(stable(value)));
const paths = [1, 2, 3, 4, 5].map((n) => `private/content/data/chapters/ch0${n}.json`);
const chapters = paths.map(json);
const runtimePath = "public/runtime-content/game-content-pack.json";
const runtime = json(runtimePath);
const historicalPath = "docs/ops/PART1_TTS_TEXT_LOCK.json";
const historical = json(historicalPath);
const voicePath = "apps/part1/src/content/approvedVoiceManifest.json";
const voice = json(voicePath);
const prologuePath = "apps/part1/src/content/prologueSequence.ts";
const previewPath = "docs/ops/PART1_AUTHORED_PREVIEW_INVARIANCE.json";
const previewAuthority = json(previewPath);
const outcomePath = OUTCOME_AUTHORITY_PATH;
const outcomeAuthority = json(outcomePath);
if(sha(read(outcomePath))!==OUTCOME_AUTHORITY_SHA256)throw Error("outcome_authority_hash");
const audioPath = "public/generated/audio/tts/P1/CH01/FIRST_SCREEN_CH01.mp3";
const normalize = (v) => String(v ?? "").replace(/\s+/gu, " ").trim();

for (const chapter of chapters) {
  const live = runtime.chapters?.[chapter.chapter_id];
  if (!live || JSON.stringify(live.events) !== JSON.stringify(chapter.events) || JSON.stringify(live.events_by_id) !== JSON.stringify(Object.fromEntries(chapter.events.map((event) => [event.event_id, event])))) throw new Error(`runtime_stale:${chapter.chapter_id}`);
}
if (sha(read(historicalPath)) !== "7d800ca8b4fe373cbee7079b0e790bd254508ec5ee23d739ce1de99c2664c4f3" || historical.content_sha256 !== "8eee3517f0d3bb2a60c4c95226daadfc99899bdc4b9652ebd6d037f15d03f9d6") throw new Error("historical_tts_lock_drift");

// APR-DGB-QUEST-013: exact approved prologue + 69-B authority; no new cue approval.
function validateCurrentStep13Voices(authority, immutableIndex, readBytes = read) {
  validateApprovedP1VoiceAuthority(authority, immutableIndex);
  if (digest(authority) !== "a69cc6a76b8b7de7c179e3d3c637c8d37d6d84d283afaa2ab232b6042bf7eb2c") throw new Error("approved_voice_drift:exact_two_cue_authority");
  for (const cue of authority.cues) {
    if (sha(cue.transcript) !== cue.sourceTextSha256) throw new Error("approved_voice_drift:transcript");
    const body = readBytes("public" + cue.runtimePath);
    if (body.length !== cue.bytes || sha(body) !== cue.sha256) throw new Error("approved_voice_drift:audio_bytes");
  }
  return authority.cues;
}
validateCurrentStep13Voices(voice, json("packages/app-runtime/src/assets/part1ImmutableMediaIndex.json"));

const screenRows = [];
const add = (chapter, event, pointer, kind, value) => { const text = normalize(value); if (text) screenRows.push({ chapter_id: chapter.chapter_id, event_id: event.event_id, pointer, kind, chars: [...text].length, sha256: sha(text) }); };
for (const chapter of chapters) for (const event of chapter.events) {
  add(chapter, event, "text.summary", "narrative", event.text?.summary);
  (event.text?.body ?? []).forEach((line, i) => add(chapter, event, `text.body[${i}]`, "narrative", line));
  add(chapter, event, "text.carry_line", "narrative", event.text?.carry_line);
  (event.text?.scene_blocks ?? []).forEach((block, bi) => {
    (block.lines ?? []).forEach((line, li) => add(chapter, event, `text.scene_blocks[${bi}].lines[${li}]`, "narrative", line));
    add(chapter, event, `text.scene_blocks[${bi}].emphasis`, "narrative", block.emphasis);
  });
  (event.choices ?? []).forEach((choice, ci) => {
    add(chapter, event, `choices[${ci}].label`, "choice_label", choice.label);
    add(chapter, event, `choices[${ci}].preview`, "choice_preview", choice.preview);
  });
}
const ttsRows = chapters.flatMap((chapter) => chapter.events.map((event) => {
  const lines = [];
  for (const block of event.text?.scene_blocks ?? []) { for (const line of block.lines ?? []) if (normalize(line)) lines.push(normalize(line)); if (normalize(block.emphasis)) lines.push(normalize(block.emphasis)); }
  for (const line of event.text?.body ?? []) if (normalize(line)) lines.push(normalize(line));
  if (!lines.length && normalize(event.text?.summary ?? event.title)) lines.push(normalize(event.text?.summary ?? event.title));
  const text = lines.join(" ");
  return { chapter_id: chapter.chapter_id, event_id: event.event_id, event_type: event.event_type, title: event.title, chars: [...text].length, sha256: sha(text) };
}).filter((row) => row.chars));
const old = new Map(historical.entries.map((row) => [`${row.chapter_id}/${row.event_id}`, row]));
const current = new Map(ttsRows.map((row) => [`${row.chapter_id}/${row.event_id}`, row]));
const comparison = [...new Set([...old.keys(), ...current.keys()])].sort().map((key) => ({ key, status: !old.has(key) ? "added" : !current.has(key) ? "removed" : old.get(key).sha256 === current.get(key).sha256 ? "unchanged" : "changed", historical_sha256: old.get(key)?.sha256 ?? null, current_sha256: current.get(key)?.sha256 ?? null }));
const cue = voice.cues[0];
const choiceIndex = new Map(chapters.flatMap((chapter) => chapter.events.flatMap((event) => (event.choices ?? []).map((choice) => [choice.choice_id, { chapter_id: chapter.chapter_id, event_id: event.event_id, choice }]))));
const protectedPreviewRows = previewAuthority.choices.map((row) => {
  const currentRow = choiceIndex.get(row.choice_id);
  if (!currentRow || currentRow.chapter_id !== row.chapter_id || currentRow.event_id !== row.event_id || sha(String(currentRow.choice.preview ?? "")) !== row.accepted_preview_sha256) throw new Error(`protected_preview_drift:${row.choice_id}`);
  return { chapter_id: row.chapter_id, event_id: row.event_id, choice_id: row.choice_id, preview_sha256: row.accepted_preview_sha256 };
});
const outcomeRows = chapters.flatMap((chapter) => chapter.events.filter((event) => event.event_type === "outcome").map((event) => {
  if (event.choices?.length !== 1 || String(event.choices[0].preview ?? "") !== "" || (event.choices[0].effects ?? []).length || (event.on_enter_effects ?? []).length || (event.on_complete_effects ?? []).length) throw new Error(`outcome_contract_drift:${event.event_id}`);
  return { chapter_id: chapter.chapter_id, event_id: event.event_id, choice_id: event.choices[0].choice_id, next_event_id: event.choices[0].next_event_id ?? null, event_next_event_id: event.next_event_id ?? null, preview_sha256: sha(""), choice_effects_sha256: digest([]), on_enter_effects_sha256: digest([]), on_complete_effects_sha256: digest([]) };
}));
alignOutcomeAuthority(outcomeAuthority.rows,outcomeRows.map(row=>`${row.chapter_id}/${row.event_id}`));
if (protectedPreviewRows.length !== 48 || outcomeRows.length !== 213) throw new Error("protected_contract_count_or_order_drift");
const cityTitle = "서울은 길보다 먼저 신호를 잃었다.";
const cityBody = "대피 방송이 멎은 뒤에도, 여의도의 송신탑 하나는 꺼지지 않았다.";
const prologueSource = read(prologuePath).toString("utf8");
if (!prologueSource.includes(`title: "${cityTitle}"`) || !prologueSource.includes(`body: "${cityBody}"`)) throw new Error("approved_voice_city_binding_drift");
const projection = {
  schema: "donggrol.part1.tts_text_projection.step13.v1", version: "step13-v1",
  authority: "current edited screen text projection; no audio generation or promotion authority",
  audio_generation_authorized: false, approved_audio_regenerated: false,
  historical_lock: { path: historicalPath, bytes: read(historicalPath).length, file_sha256: sha(read(historicalPath)), event_count: historical.event_count, total_chars: historical.total_chars, content_sha256: historical.content_sha256, overwritten: false },
  source_rows: [...paths, runtimePath].map((path) => ({ path, bytes: read(path).length, sha256: sha(read(path)) })),
  screen_text_rows: screenRows, screen_text_projection_sha256: digest(screenRows),
  long_text_rows: screenRows.filter((row) => row.kind === "narrative" && row.chars > 100),
  tts_event_rows: ttsRows, tts_event_projection_sha256: digest(ttsRows),
  historical_comparison: { unchanged: comparison.filter((r) => r.status === "unchanged").length, changed: comparison.filter((r) => r.status === "changed").length, added: comparison.filter((r) => r.status === "added").length, removed: comparison.filter((r) => r.status === "removed").length, rows: comparison },
  protected_preview_rows: protectedPreviewRows, protected_preview_projection_sha256: digest(protectedPreviewRows),
  outcome_rows: outcomeRows, outcome_projection_sha256: digest(outcomeRows),
  approved_voice_rows: [{ voice_id: cue.voiceId, beat_id: cue.prologueBeatId, speaker_id: cue.speakerId, function: cue.function, transcript_sha256: cue.sourceTextSha256, prologue_title_sha256: sha(cityTitle), prologue_body_sha256: sha(cityBody), prologue_title_body_projection_sha256: digest([cityTitle, cityBody]), audio_path: audioPath, audio_bytes: cue.bytes, audio_sha256: cue.sha256, runtime_approved: cue.runtimeApproved, human_listening: cue.approval.transcriptVerifiedBy, commercial_runtime_rights: cue.approval.referenceCommercialRuntimeRightsConfirmed }, ...voice.cues.slice(1).map((entry) => ({ voice_id: entry.voiceId, event_id: entry.eventId, speaker_id: entry.speakerId, function: entry.function, transcript_sha256: entry.sourceTextSha256, audio_path: "public" + entry.runtimePath, audio_bytes: entry.bytes, audio_sha256: entry.sha256, runtime_approved: entry.runtimeApproved, human_listening: entry.approval.transcriptVerifiedBy, commercial_runtime_rights: entry.approval.referenceCommercialRuntimeRightsConfirmed }))],
  contract_sources: [previewPath, outcomePath, "docs/ops/PART2_P4_NARRATIVE_INVARIANCE.json"].map((path) => ({ path, bytes: read(path).length, sha256: sha(read(path)) })),
  binding_sources: [voicePath, prologuePath, "apps/part1/src/content/approvedVoiceManifest.ts", "apps/part1/src/utils/prologueVoice.ts", "packages/app-runtime/src/assets/part1ImmutableMediaIndex.json"].map((path) => ({ path, bytes: read(path).length, sha256: sha(read(path)) })),
};
projection.content_sha256 = digest(projection);
if (WRITE && !CONFIRM) throw new Error("missing_confirmation:--confirm-step13-text-projection");
if (WRITE) writeFileSync(resolve(ROOT, OUT), `${JSON.stringify(projection, null, 2)}\n`, {encoding:"utf8",flag:explicitOutput?"wx":"w"});
console.log(JSON.stringify({ schema: "donggrol.part1.tts_text_projection_writer.v1", mode: WRITE ? "write" : "plan", output: OUT, screen_text_rows: screenRows.length, tts_event_rows: ttsRows.length, historical_comparison: projection.historical_comparison, content_sha256: projection.content_sha256, wrote: WRITE }, null, 2));
