import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (relativePath) => readFileSync(resolve(ROOT, relativePath));
const parse = (relativePath) => JSON.parse(read(relativePath).toString("utf8"));
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const chapterIds = ["CH01", "CH02", "CH03", "CH04", "CH05"];
const authority = parse("private/content/data/part1.quest-role-authority.json");
const sourceChapters = Object.fromEntries(chapterIds.map((id, index) => [id, parse(`private/content/data/chapters/ch${String(index + 1).padStart(2, "0")}.json`)]));
const runtimePack = parse("public/runtime-content/game-content-pack.json");

function audit(input) {
  const failures = [];
  const primary = input.authority.primary_narrative_side_tracks ?? [];
  const bounded = input.authority.bounded_objective_quests ?? [];
  const primarySet = new Set(primary);
  const boundedSet = new Set(bounded);
  const sourceSide = [];
  const runtimeSide = [];
  let main = 0;
  for (const chapterId of chapterIds) {
    const sourceQuests = input.sourceChapters[chapterId].quest_tracks ?? [];
    const runtimeQuests = input.runtimePack.chapters[chapterId].quest_tracks ?? [];
    const sourceIds = sourceQuests.map((quest) => quest.quest_track_id);
    const runtimeIds = runtimeQuests.map((quest) => quest.quest_track_id);
    if (JSON.stringify(sourceIds) !== JSON.stringify(runtimeIds)) failures.push(`${chapterId}:source_runtime_quest_order_mismatch`);
    main += sourceQuests.filter((quest) => quest.kind === "main").length;
    sourceSide.push(...sourceQuests.filter((quest) => quest.kind === "side").map((quest) => quest.quest_track_id));
    runtimeSide.push(...runtimeQuests.filter((quest) => quest.kind === "side").map((quest) => quest.quest_track_id));
    const chapterPrimary = primary.filter((id) => id.startsWith(`qt_${chapterId.toLowerCase()}_`));
    if (chapterPrimary.length !== 2) failures.push(`${chapterId}:primary_track_count:${chapterPrimary.length}`);
    for (const id of chapterPrimary) if (!id.startsWith(`qt_${chapterId.toLowerCase()}_side_`)) failures.push(`${chapterId}:primary_track_identity:${id}`);
  }
  if (input.authority.schema !== "donggrol.part1.quest_role_authority.v1") failures.push("schema");
  if (input.authority.decision !== "keep_all_22_side_quests") failures.push("decision");
  if (main !== 5 || sourceSide.length !== 22 || runtimeSide.length !== 22) failures.push(`inventory:${main}:${sourceSide.length}:${runtimeSide.length}`);
  if (primary.length !== 10 || primarySet.size !== 10) failures.push(`primary_inventory:${primary.length}:${primarySet.size}`);
  if (bounded.length !== 12 || boundedSet.size !== 12) failures.push(`bounded_inventory:${bounded.length}:${boundedSet.size}`);
  for (const id of primary) if (boundedSet.has(id)) failures.push(`role_overlap:${id}`);
  const classified = [...primary, ...bounded].sort();
  const sourceSorted = [...sourceSide].sort();
  if (JSON.stringify(classified) !== JSON.stringify(sourceSorted)) failures.push("source_side_classification_drift");
  if (JSON.stringify([...runtimeSide].sort()) !== JSON.stringify(sourceSorted)) failures.push("runtime_side_classification_drift");
  const sourceById = new Map(chapterIds.flatMap((chapterId) => input.sourceChapters[chapterId].quest_tracks ?? []).map((quest) => [quest.quest_track_id, quest]));
  for (const id of primary) {
    const quest = sourceById.get(id);
    if (!quest) failures.push(`primary_missing:${id}`);
    else if (quest.completion_event_id) failures.push(`primary_not_objective_derived:${id}`);
  }
  for (const id of bounded) {
    const quest = sourceById.get(id);
    if (!quest) failures.push(`bounded_missing:${id}`);
    else if (!quest.entry_event_id || !quest.completion_event_id) failures.push(`bounded_not_event_bounded:${id}`);
  }
  if ((input.authority.known_open_completion_producers ?? []).length !== 0) failures.push("known_open_completion_producer_count");
  const producerHistory = input.authority.producer_preflight_history;
  if (producerHistory?.reported_missing_count !== 7 || producerHistory?.reported_missing?.length !== 7) failures.push("producer_history_reported_inventory");
  if (producerHistory?.recursive_effect_false_positive_count !== 5 || producerHistory?.recursive_effect_false_positives?.length !== 5) failures.push("producer_history_false_positive_inventory");
  if (producerHistory?.corrected_condition_mismatch_count !== 2 || producerHistory?.corrected_condition_mismatches?.length !== 2) failures.push("producer_history_correction_inventory");
  if (producerHistory?.objective_conditions !== 12 || producerHistory?.producer_witnesses !== 12) failures.push("producer_history_witness_inventory");
  return { failures, primary, bounded, sourceSide, main };
}

let input = { authority: structuredClone(authority), sourceChapters: structuredClone(sourceChapters), runtimePack: structuredClone(runtimePack) };
let fixture = null;
if (process.argv.includes("--self-test-missing-role")) {
  fixture = "missing-role";
  input.authority.bounded_objective_quests.pop();
} else if (process.argv.includes("--self-test-overlap")) {
  fixture = "overlap";
  input.authority.bounded_objective_quests[0] = input.authority.primary_narrative_side_tracks[0];
} else if (process.argv.includes("--self-test-source-drift")) {
  fixture = "source-drift";
  input.sourceChapters.CH01.quest_tracks.find((quest) => quest.kind === "side").quest_track_id = "qt_ch01_regressed";
} else if (process.argv.includes("--self-test-runtime-drift")) {
  fixture = "runtime-drift";
  input.runtimePack.chapters.CH01.quest_tracks.pop();
}

const report = audit(input);
if (fixture) {
  if (report.failures.length === 0) throw new Error(`fixture_not_rejected:${fixture}`);
  console.log(JSON.stringify({ pass: true, expected_rejected: true, fixture, detected: report.failures }, null, 2));
  process.exit(0);
}
console.log(JSON.stringify({
  pass: report.failures.length === 0,
  failures: report.failures,
  decision_id: authority.decision_id,
  all_quests: report.main + report.sourceSide.length,
  main: report.main,
  side: report.sourceSide.length,
  primary_narrative_side_tracks: report.primary.length,
  bounded_objective_quests: report.bounded.length,
  known_open_completion_producers: authority.known_open_completion_producers.length,
  producer_preflight_history: { reported: authority.producer_preflight_history.reported_missing_count, recursive_effect_false_positives: authority.producer_preflight_history.recursive_effect_false_positive_count, corrected_condition_mismatches: authority.producer_preflight_history.corrected_condition_mismatch_count, producer_witnesses: authority.producer_preflight_history.producer_witnesses },
  quest_id_digest_sha256: sha256(Buffer.from([...report.sourceSide].sort().join("\n"))),
  authority_sha256: sha256(read("private/content/data/part1.quest-role-authority.json")),
  claim_boundary: authority.claim_boundary,
}, null, 2));
if (report.failures.length > 0) process.exitCode = 1;
