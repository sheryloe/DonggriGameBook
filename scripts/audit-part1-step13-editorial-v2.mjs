import { validateApprovedP1VoiceAuthority } from "../apps/toss/toss-build-contract.mjs";
import {OUTCOME_AUTHORITY_PATH, OUTCOME_AUTHORITY_SHA256, alignOutcomeAuthority} from "./lib/part1-outcome-authority.mjs";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ROOT = process.cwd();
const PHASE = process.argv.find((arg) => arg.startsWith("--phase="))?.split("=")[1] ?? "postedit";
const sha = (value) => createHash("sha256").update(value).digest("hex");
const read = (relative) => readFileSync(resolve(ROOT, relative));
const readText = (relative) => read(relative).toString("utf8").replace(/^\uFEFF/u, "");
const readJson = (relative) => JSON.parse(readText(relative));
const stable = (value) => Array.isArray(value)
  ? value.map(stable)
  : value && typeof value === "object"
    ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, stable(value[key])]))
    : value;
const digest = (value) => sha(JSON.stringify(stable(value)));
const chapterPaths = [1, 2, 3, 4, 5].map((n) => `private/content/data/chapters/ch0${n}.json`);
const chapters = chapterPaths.map(readJson);
const runtime = readJson("public/runtime-content/game-content-pack.json");
const previewAuthority = readJson("docs/ops/PART1_AUTHORED_PREVIEW_INVARIANCE.json");
const outcomeAuthority = readJson(OUTCOME_AUTHORITY_PATH);
if(sha(read(OUTCOME_AUTHORITY_PATH))!==OUTCOME_AUTHORITY_SHA256)throw Error("outcome_authority_hash");
const historicalTts = readJson("docs/ops/PART1_TTS_TEXT_LOCK.json");
const projection = PHASE === "candidate" ? null : readJson("docs/ops/PART1_TTS_TEXT_PROJECTION_STEP13_V1.json");
const approvedVoice = readJson("apps/part1/src/content/approvedVoiceManifest.json");
const p2p4 = readJson("docs/ops/PART2_P4_NARRATIVE_INVARIANCE.json");
const failures = [];

const fixture = process.argv.find((arg) => arg.startsWith("--self-test="))?.split("=")[1] ?? null;
if (fixture === "formula") chapters[0].events.slice(0, 80).forEach((event, index) => { event.text.summary = `이번 선택으로 시험 값 ${index}을 얻었다.`; });
if (fixture === "preview-pattern") {
  let mutated = 0;
  for (const chapter of chapters) for (const event of chapter.events ?? []) for (const choice of event.choices ?? []) {
    if (event.event_type !== "outcome" && mutated < 80) { choice.preview = "위험을 값으로 치른다"; mutated += 1; }
  }
}
if (fixture === "preview") previewAuthority.choices[0].accepted_preview_sha256 = "0".repeat(64);
if (fixture === "outcome") chapters.flatMap((c) => c.events).find((e) => e.event_type === "outcome").choices[0].preview = "금지";
if (fixture === "runtime") runtime.chapters.CH01.events[0].title = "drift";
if (fixture === "tts-history") historicalTts.content_sha256 = "0".repeat(64);
if (fixture === "voice") approvedVoice.cues[0].runtimeApproved = false;
if (fixture === "p2p4") p2p4.file_sha256.CH06 = "0".repeat(64);
if (fixture === "projection" && projection) projection.content_sha256 = "0".repeat(64);

const formulaPatterns = [
  /이번 선택으로 .+ 얻었다/u,
  /얻은 것은 .+(?:고|이고), 치른 것은/u,
  /치른 값은 .+남은 위험은/u,
  /가져가는 값으로 .+ 치렀다/u,
  /챙기고 자리를 떴다/u,
  /(?:확보한|손에 남은) 것은/u,
  /값으로 치렀다.+뒤에는 .+ 남는다/u,
  /.+ 얻고 .+ 내줬다/u,
  /내준 것은 .+다\. 그 자리에 .+ 들어섰다/u,
  /대가로 .+ 내줬고, .+ 다음 구간까지 따라붙는다/u,
  /붙잡을 시간이 얇아진다/u,
  /손대지 않은 흔적이 남아 있다/u,
  /재와 젖은 전선, 끊긴 주파수 속에서 챙길 것과 버릴 것이 갈린다/u,
  /(?:다음 화면|선택 영수증|결과 영수증|재진입 영수증)/u,
];
const previewPatterns = [
  /(?:대가|값|위험).{0,12}치른다/u,
  /로 이어질 때 남는 대가를 확인한다/u,
  /첫 흔적을 .+로 잇는다/u,
  /다음 구역로/u,
  /에서 .{0,48}치른다/u,
  /이어서 .{0,36}결과/u,
  /노선을 굳힌다/u,
  /그만큼 .+ 따라온다/u,
];
const fragmentPatterns = [/(?:접근|진입|돌파|이동|수색|확보|회수|정리|유지|방어|우회|전환|작동|추적|확인|선택)로?$/u, /(?:하고|하며|해서|면서|지만|거나|도록|위해)$/u];

function textRows(chapter, includeChoices = true) {
  const rows = [];
  const add = (event, pointer, value, kind = "narrative") => {
    const text = String(value ?? "").replace(/\s+/gu, " ").trim();
    if (text) rows.push({ chapter_id: chapter.chapter_id, event_id: event.event_id, pointer, kind, text, chars: [...text].length, sha256: sha(text) });
  };
  for (const event of chapter.events ?? []) {
    add(event, "text.summary", event.text?.summary);
    (event.text?.body ?? []).forEach((line, i) => add(event, `text.body[${i}]`, line));
    add(event, "text.carry_line", event.text?.carry_line);
    (event.text?.scene_blocks ?? []).forEach((block, bi) => {
      (block.lines ?? []).forEach((line, li) => add(event, `text.scene_blocks[${bi}].lines[${li}]`, line));
      add(event, `text.scene_blocks[${bi}].emphasis`, block.emphasis);
    });
    if (includeChoices) (event.choices ?? []).forEach((choice, ci) => {
      add(event, `choices[${ci}].label`, choice.label, "choice_label");
      add(event, `choices[${ci}].preview`, choice.preview, "choice_preview");
    });
  }
  return rows;
}

function speakableRows(sourceChapters) {
  const normalize = (v) => String(v ?? "").replace(/\s+/gu, " ").trim();
  return sourceChapters.flatMap((chapter) => (chapter.events ?? []).map((event) => {
    const lines = [];
    for (const block of event.text?.scene_blocks ?? []) {
      for (const line of block.lines ?? []) if (normalize(line)) lines.push(normalize(line));
      if (normalize(block.emphasis)) lines.push(normalize(block.emphasis));
    }
    for (const line of event.text?.body ?? []) if (normalize(line)) lines.push(normalize(line));
    if (lines.length === 0) {
      const fallback = normalize(event.text?.summary ?? event.title);
      if (fallback) lines.push(fallback);
    }
    const text = lines.join(" ");
    return { chapter_id: chapter.chapter_id, event_id: event.event_id, event_type: event.event_type, title: event.title, chars: [...text].length, sha256: sha(text), text };
  }).filter((row) => row.text));
}

const narrative = chapters.flatMap((chapter) => textRows(chapter, false));
const allScreenRows = chapters.flatMap((chapter) => textRows(chapter, true));
const repeatedFormulaTexts = new Set([...Map.groupBy(narrative, (row) => row.text).entries()]
  .filter(([text, matches]) => text.length >= 18 && new Set(matches.map((row) => `${row.chapter_id}/${row.event_id}`)).size >= 3)
  .map(([text]) => text));
const isFormula = (row) => formulaPatterns.some((pattern) => pattern.test(row.text)) || repeatedFormulaTexts.has(row.text);
const formulaRows = narrative.filter(isFormula);
const chapterFormula = Object.fromEntries(chapters.map((chapter) => {
  const rows = narrative.filter((row) => row.chapter_id === chapter.chapter_id);
  const hits = rows.filter(isFormula);
  return [chapter.chapter_id, { rows: rows.length, formula: hits.length, ratio: rows.length ? Number((hits.length / rows.length).toFixed(6)) : 1 }];
}));
if ((formulaRows.length / Math.max(1, narrative.length)) > 0.10) failures.push(`formula_ratio:${formulaRows.length}/${narrative.length}`);
for (const [chapterId, row] of Object.entries(chapterFormula)) if (row.ratio > 0.12) failures.push(`formula_ratio_${chapterId}:${row.formula}/${row.rows}`);
const over120 = narrative.filter((row) => row.chars > 120);
const over100 = narrative.filter((row) => row.chars > 100);
if (over120.length) failures.push(`narrative_over_120:${over120.length}`);
if (over100.length > 5) failures.push(`narrative_over_100:${over100.length}`);

const protectedIds = new Set(previewAuthority.choices.map((row) => row.choice_id));
const choiceIndex = new Map();
const choiceRows = [];
for (const chapter of chapters) for (const event of chapter.events ?? []) for (const [index, choice] of (event.choices ?? []).entries()) {
  const row = { chapter_id: chapter.chapter_id, event_id: event.event_id, event_type: event.event_type, index, choice };
  choiceIndex.set(choice.choice_id, row);
  choiceRows.push(row);
}
const protectedTuples = previewAuthority.choices.map((row) => {
  const actual = choiceIndex.get(row.choice_id);
  return { chapter_id: row.chapter_id, event_id: row.event_id, choice_id: row.choice_id, preview_sha256: actual ? sha(String(actual.choice.preview ?? "")) : null };
});
const badProtected = protectedTuples.filter((row, i) => row.chapter_id !== previewAuthority.choices[i].chapter_id || row.event_id !== previewAuthority.choices[i].event_id || row.preview_sha256 !== previewAuthority.choices[i].accepted_preview_sha256);
if (protectedTuples.length !== 48 || badProtected.length) failures.push(`protected_preview:${protectedTuples.length}:${badProtected.length}`);

const outcomeRows = chapters.flatMap((chapter) => (chapter.events ?? []).filter((event) => event.event_type === "outcome").map((event) => ({ chapter_id: chapter.chapter_id, event })));

const actualOutcomeIds = outcomeRows.map((row) => `${row.chapter_id}/${row.event.event_id}`);
const expectedOutcomeIds = alignOutcomeAuthority(outcomeAuthority.rows,actualOutcomeIds).map(row=>`${row.chapter_id}/${row.event_id}`);
const badOutcomes = outcomeRows.filter(({ event }) => event.choices?.length !== 1
  || String(event.choices[0]?.preview ?? "") !== ""
  || (event.choices[0]?.effects ?? []).length !== 0
  || (event.on_enter_effects ?? []).length !== 0
  || (event.on_complete_effects ?? []).length !== 0);
if (outcomeRows.length !== 213 || JSON.stringify(actualOutcomeIds) !== JSON.stringify(expectedOutcomeIds) || badOutcomes.length) failures.push(`outcome_contract:${outcomeRows.length}:${badOutcomes.length}`);

const editable = choiceRows.filter((row) => row.event_type !== "outcome" && !protectedIds.has(row.choice.choice_id));
const patternedPreviews = editable.filter((row) => previewPatterns.some((pattern) => pattern.test(String(row.choice.preview ?? "").trim())));
const previewFragments = editable.filter((row) => {
  const value = String(row.choice.preview ?? "").trim();
  return value && (fragmentPatterns.some((pattern) => pattern.test(value)) || (!/[.!?…]$/u.test(value) && [...value].length < 22));
});
const malformedStory = editable.filter((row) => row.event_type === "story" && (/[·,:\-]$/u.test(String(row.choice.label ?? "").trim()) || /로 이어질 때 남는 대가를 확인한다|다음 구역로/u.test(String(row.choice.preview ?? ""))));
if ((patternedPreviews.length / Math.max(1, editable.length)) > 0.10) failures.push(`editable_preview_pattern:${patternedPreviews.length}/${editable.length}`);
if (previewFragments.length) failures.push(`editable_preview_fragments:${previewFragments.length}`);
if (malformedStory.length) failures.push(`malformed_story_choices:${malformedStory.length}`);

for (const chapter of chapters) {
  const live = runtime.chapters?.[chapter.chapter_id];
  if (!live) { failures.push(`runtime_missing:${chapter.chapter_id}`); continue; }
  for (const key of Object.keys(chapter)) if (JSON.stringify(live[key]) !== JSON.stringify(chapter[key])) failures.push(`runtime_parity:${chapter.chapter_id}:${key}`);
  const eventOrder = Object.fromEntries((chapter.events ?? []).map((event, index) => [event.event_id, index]));
  const eventMap = Object.fromEntries((chapter.events ?? []).map((event) => [event.event_id, event]));
  if (JSON.stringify(live.event_order) !== JSON.stringify(eventOrder) || JSON.stringify(live.events_by_id) !== JSON.stringify(eventMap)) failures.push(`runtime_event_index:${chapter.chapter_id}`);
}

const historicalFileSha = sha(read("docs/ops/PART1_TTS_TEXT_LOCK.json"));
if (historicalFileSha !== "7d800ca8b4fe373cbee7079b0e790bd254508ec5ee23d739ce1de99c2664c4f3"
  || historicalTts.event_count !== 355 || historicalTts.total_chars !== 53559
  || historicalTts.content_sha256 !== "8eee3517f0d3bb2a60c4c95226daadfc99899bdc4b9652ebd6d037f15d03f9d6") failures.push("historical_tts_lock_drift");

const currentTtsRows = speakableRows(chapters);
if (projection) {
  const expectedScreen = allScreenRows.map(({ chapter_id, event_id, pointer, kind, chars, sha256 }) => ({ chapter_id, event_id, pointer, kind, chars, sha256 }));
  const expectedTts = currentTtsRows.map(({ text, ...row }) => row);
  const expectedOutcomes = outcomeRows.map(({ chapter_id, event }) => ({ chapter_id, event_id: event.event_id, choice_id: event.choices[0].choice_id, next_event_id: event.choices[0].next_event_id ?? null, event_next_event_id: event.next_event_id ?? null, preview_sha256: sha(""), choice_effects_sha256: digest([]), on_enter_effects_sha256: digest([]), on_complete_effects_sha256: digest([]) }));
  if (projection.schema !== "donggrol.part1.tts_text_projection.step13.v1" || projection.version !== "step13-v1"
    || projection.audio_generation_authorized !== false || projection.approved_audio_regenerated !== false
    || projection.historical_lock?.overwritten !== false) failures.push("tts_projection_identity");
  if (projection.screen_text_projection_sha256 !== digest(expectedScreen) || projection.tts_event_projection_sha256 !== digest(expectedTts)) failures.push("tts_projection_content");
  if (JSON.stringify(projection.long_text_rows) !== JSON.stringify(expectedScreen.filter((row) => row.kind === "narrative" && row.chars > 100))) failures.push("tts_projection_long_text_rows");
  if (projection.protected_preview_projection_sha256 !== digest(protectedTuples) || projection.outcome_projection_sha256 !== digest(expectedOutcomes)) failures.push("tts_projection_protected_contracts");
  for (const row of [...(projection.source_rows ?? []),...(projection.contract_sources ?? []),...(projection.binding_sources ?? [])]) if (sha(read(row.path)) !== row.sha256 || read(row.path).length !== row.bytes) failures.push(`tts_projection_source:${row.path}`);
  if(!projection.contract_sources?.some(row=>row.path===OUTCOME_AUTHORITY_PATH&&row.sha256===OUTCOME_AUTHORITY_SHA256))failures.push("tts_projection_outcome_authority");
  const canonical = structuredClone(projection); delete canonical.content_sha256;
  if (projection.content_sha256 !== digest(canonical)) failures.push("tts_projection_self_hash");
}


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
try { validateCurrentStep13Voices(approvedVoice, readJson("packages/app-runtime/src/assets/part1ImmutableMediaIndex.json")); } catch { failures.push("approved_voice_drift"); }
const cue = approvedVoice.cues?.[0];
const audioPath = "public/generated/audio/tts/P1/CH01/FIRST_SCREEN_CH01.mp3";
const prologue = readText("apps/part1/src/content/prologueSequence.ts");
if (approvedVoice.schema !== "donggrol.part1.approved_voice_manifest.v1" || approvedVoice.cues?.length !== 2
  || cue?.voiceId !== "p1_ch01_prologue_yoon_haein_cosyvoice3_medium_v003" || cue?.prologueBeatId !== "city"
  || cue?.speakerId !== "npc_yoon_haein" || cue?.function !== "prologue" || cue?.sourceTextSha256 !== sha(String(cue?.transcript ?? ""))
  || cue?.sourceTextSha256 !== "d073a24151642ab4c43cdcba2d35a633cc234b952080934a7e8c317659a195d8"
  || cue?.runtimePath !== "/generated/audio/tts/P1/CH01/FIRST_SCREEN_CH01.mp3" || cue?.bytes !== 100652
  || cue?.sha256 !== "40a747ba4c3dd7d57e0f6d62b63258c1344bcf12cd2b114e33dc16cfba0ece81"
  || cue?.runtimeApproved !== true || !["user-human-listening", "user-batch-approval+machine-asr"].includes(cue?.approval?.transcriptVerifiedBy)
  || cue?.approval?.referenceCommercialRuntimeRightsConfirmed !== true || read(audioPath).length !== cue?.bytes || sha(read(audioPath)) !== cue?.sha256
  || !prologue.includes('id: "city"') || !prologue.includes('title: "서울은 길보다 먼저 신호를 잃었다."') || !prologue.includes('body: "대피 방송이 멎은 뒤에도, 여의도의 송신탑 하나는 꺼지지 않았다."')) failures.push("approved_voice_drift");

if (projection) {
  const rows = projection.approved_voice_rows ?? [];
  if (rows.length !== approvedVoice.cues.length || approvedVoice.cues.some((entry, i) => {
    const row = rows[i];
    return !row || row.voice_id !== entry.voiceId || row.speaker_id !== entry.speakerId || row.function !== entry.function
      || row.transcript_sha256 !== entry.sourceTextSha256 || row.audio_path !== "public" + entry.runtimePath
      || row.audio_bytes !== entry.bytes || row.audio_sha256 !== entry.sha256 || row.runtime_approved !== true
      || row.human_listening !== entry.approval.transcriptVerifiedBy || row.commercial_runtime_rights !== true
      || (entry.eventId ? row.event_id !== entry.eventId : row.beat_id !== entry.prologueBeatId);
  })) failures.push("tts_projection_approved_voice_rows");
}

const p2Rows = [];
for (let n = 6; n <= 20; n += 1) {
  const chapterId = `CH${String(n).padStart(2, "0")}`;
  const path = `private/content/data/chapters/${chapterId.toLowerCase()}.json`;
  p2Rows.push({ file: path, bytes: read(path).length, sha256: sha(read(path)) });
}
if (p2Rows.length !== p2p4.files || p2Rows.reduce((sum, row) => sum + row.bytes, 0) !== p2p4.bytes
  || sha(JSON.stringify(p2Rows)) !== p2p4.projection_sha256
  || p2Rows.some((row) => p2p4.file_sha256[row.file.match(/ch\d+/u)[0].toUpperCase()] !== row.sha256)) failures.push("p2_p4_invariance");

const expectedFixtureFailure = {
  formula: "formula_ratio_CH01", "preview-pattern": "editable_preview_pattern", preview: "protected_preview",
  outcome: "outcome_contract", runtime: "runtime_parity", "tts-history": "historical_tts_lock_drift",
  voice: "approved_voice_drift", p2p4: "p2_p4_invariance", projection: "tts_projection_self_hash",
}[fixture];
const fixtureDetected = fixture ? failures.some((failure) => failure.startsWith(expectedFixtureFailure ?? "__unknown_fixture__")) : null;
const result = {
  schema: "donggrol.part1.step13_editorial_audit.v2",
  phase: PHASE, fixture, pass: fixture ? fixtureDetected === true : failures.length === 0, fixture_detected: fixtureDetected, chapters: chapters.length,
  narrative_rows: narrative.length, formula_rows: formulaRows.length, repeated_formula_texts: repeatedFormulaTexts.size,
  formula_ratio: Number((formulaRows.length / Math.max(1, narrative.length)).toFixed(6)),
  chapter_formula: chapterFormula, narrative_over_120: over120.length, narrative_over_100: over100.length,
  choices: choiceRows.length, protected_authored_previews: protectedTuples.length - badProtected.length,
  outcomes: outcomeRows.length - badOutcomes.length, editable_previews: editable.length,
  patterned_editable_previews: patternedPreviews.length, preview_fragments: previewFragments.length,
  malformed_story_choices: malformedStory.length, tts_projection_events: projection?.tts_event_rows?.length ?? currentTtsRows.length,
  approved_voice_cues: approvedVoice.cues?.length ?? 0, p2_p4_files: p2Rows.length,
  failures: [...new Set(failures)],
};
console.log(JSON.stringify(result, null, 2));
if (!result.pass) process.exitCode = 1;
