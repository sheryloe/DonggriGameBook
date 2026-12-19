import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ROOT = process.cwd();
const sha = (value) => createHash("sha256").update(value).digest("hex");
const read = (relative) => readFileSync(resolve(ROOT, relative));
const readJson = (relative) => JSON.parse(read(relative).toString("utf8").replace(/^\uFEFF/u, ""));
const readJsonMaybe = (relative) => { try { return readJson(relative); } catch { return null; } };
const chapterPaths = [1, 2, 3, 4, 5].map((n) => `private/content/data/chapters/ch0${n}.json`);
const chapters = chapterPaths.map(readJson);
const runtime = readJson("public/runtime-content/game-content-pack.json");
const previewAuthority = readJson("docs/ops/PART1_AUTHORED_PREVIEW_INVARIANCE.json");
const historicalTts = readJson("docs/ops/PART1_TTS_TEXT_LOCK.json");
const projection = readJsonMaybe("docs/ops/PART1_TTS_TEXT_PROJECTION_STEP13_V1.json");
const approvedVoice = readJson("apps/part1/src/content/approvedVoiceManifest.json");
const failures = [];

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
];

function narrativeRows(chapter) {
  const rows = [];
  for (const event of chapter.events ?? []) {
    const add = (pointer, value) => { if (typeof value === "string" && value.trim()) rows.push({ chapter_id: chapter.chapter_id, event_id: event.event_id, pointer, text: value.trim(), chars: value.trim().length }); };
    add("text.summary", event.text?.summary);
    (event.text?.body ?? []).forEach((line, index) => add(`text.body[${index}]`, line));
    add("text.carry_line", event.text?.carry_line);
    (event.text?.scene_blocks ?? []).forEach((block, blockIndex) => {
      (block.lines ?? []).forEach((line, lineIndex) => add(`text.scene_blocks[${blockIndex}].lines[${lineIndex}]`, line));
      add(`text.scene_blocks[${blockIndex}].emphasis`, block.emphasis);
    });
  }
  return rows;
}

const rows = chapters.flatMap(narrativeRows);
const formulaRows = rows.filter((row) => formulaPatterns.some((pattern) => pattern.test(row.text)));
const over120 = rows.filter((row) => row.chars > 120);
const over100 = rows.filter((row) => row.chars > 100);
const repeatedAcrossEvents = [...Map.groupBy(rows, (row) => row.text).entries()]
  .map(([text, matches]) => ({ text, events: [...new Set(matches.map((row) => `${row.chapter_id}/${row.event_id}`))], refs: matches }))
  .filter((row) => row.events.length >= 3 && row.text.length >= 18);
if (process.argv.includes("--self-test-formula")) formulaRows.push({ event_id: "fixture-formula" });
if (formulaRows.length !== 0) failures.push(`formula_rows:${formulaRows.length}`);
if (over120.length !== 0) failures.push(`narrative_over_120:${over120.length}`);
if (over100.length > 5) failures.push(`narrative_over_100:${over100.length}`);
if (repeatedAcrossEvents.length !== 0) failures.push(`cross_event_repeated_prose:${repeatedAcrossEvents.length}`);

const choices = new Map(chapters.flatMap((chapter) => (chapter.events ?? []).flatMap((event) => (event.choices ?? []).map((choice) => [choice.choice_id, choice]))));
let protectedPass = 0;
for (const row of previewAuthority.choices ?? []) {
  const choice = choices.get(row.choice_id);
  const actual = choice ? sha(String(choice.preview ?? "")) : null;
  if (actual === row.accepted_preview_sha256) protectedPass += 1;
  else failures.push(`protected_preview:${row.choice_id}`);
}
if (process.argv.includes("--self-test-preview")) failures.push("protected_preview:fixture");
if (protectedPass !== 48) failures.push(`protected_preview_count:${protectedPass}`);

const outcomes = chapters.flatMap((chapter) => (chapter.events ?? []).filter((event) => event.event_type === "outcome"));
const badOutcomes = outcomes.filter((event) => (event.choices ?? []).some((choice) => String(choice.preview ?? "") !== "" || (choice.effects ?? []).length !== 0));
if (process.argv.includes("--self-test-outcome")) badOutcomes.push({ event_id: "fixture-outcome" });
if (outcomes.length !== 213 || badOutcomes.length !== 0) failures.push(`outcome_contract:${outcomes.length}:${badOutcomes.length}`);

for (const chapter of chapters) {
  const runtimeChapter = runtime.chapters?.[chapter.chapter_id];
  if (!runtimeChapter || JSON.stringify(runtimeChapter.events) !== JSON.stringify(chapter.events)) failures.push(`runtime_parity:${chapter.chapter_id}`);
}
if (process.argv.includes("--self-test-runtime")) failures.push("runtime_parity:fixture");

if (historicalTts.content_sha256 !== "8eee3517f0d3bb2a60c4c95226daadfc99899bdc4b9652ebd6d037f15d03f9d6" || sha(read("docs/ops/PART1_TTS_TEXT_LOCK.json")) !== "7d800ca8b4fe373cbee7079b0e790bd254508ec5ee23d739ce1de99c2664c4f3") {
  failures.push("historical_tts_lock_drift");
}
if (process.argv.includes("--self-test-tts-history")) failures.push("historical_tts_lock_drift:fixture");
if (!projection || projection.schema !== "donggrol.part1.tts_text_projection.step13.v1" || projection.version !== "step13-v1" || projection.historical_lock?.overwritten !== false || projection.approved_audio_regenerated !== false) failures.push("tts_projection_identity");
for (const row of projection?.source_rows ?? []) if (sha(read(row.path)) !== row.sha256 || read(row.path).length !== row.bytes) failures.push(`tts_projection_source:${row.path}`);
if (approvedVoice.cues?.length !== 1 || approvedVoice.cues[0]?.runtimeApproved !== true || approvedVoice.cues[0]?.sourceTextSha256 !== "d073a24151642ab4c43cdcba2d35a633cc234b952080934a7e8c317659a195d8") failures.push("approved_voice_drift");

const result = {
  schema: "donggrol.part1.step13_editorial_audit.v1",
  pass: failures.length === 0,
  chapters: chapters.length,
  narrative_rows: rows.length,
  formula_rows: formulaRows.length,
  formula_ratio: rows.length ? formulaRows.length / rows.length : 1,
  narrative_over_120: over120.length,
  narrative_over_100: over100.length,
  repeated_across_events: repeatedAcrossEvents.length,
  protected_authored_previews: protectedPass,
  empty_outcome_previews: outcomes.length - badOutcomes.length,
  tts_projection_events: projection?.event_count ?? 0,
  tts_projection_sha256: projection?.content_sha256 ?? null,
  approved_audio_regenerated: false,
  failures,
};
console.log(JSON.stringify(result, null, 2));
if (!result.pass) process.exitCode = 1;
