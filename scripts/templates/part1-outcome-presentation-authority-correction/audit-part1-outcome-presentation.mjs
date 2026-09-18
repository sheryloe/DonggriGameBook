import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const repoRoot = process.cwd();
const reviewPath = path.resolve(repoRoot, "../../storage/codex-control/reports/DonggrolGameBook/2026-08-15/p1-quality-ledgers/reviews/reviewer-d-outcome-adjudication.json");
const targetPath = path.join(repoRoot, "apps/part1/src/content/outcomePresentationManifest.ts");
const eventScreenPath = path.join(repoRoot, "apps/part1/src/screens/EventScreen.tsx");
const outcomeControlsPath = path.join(repoRoot, "apps/part1/src/components/OutcomePresentationControls.tsx");
const expectedReviewSha = "048c79e071e4974d957c409953cb6d6e9cda7db09682de1af3225ae1c7fb37d0";
const historicalSourceFingerprint = "74c218f7d2131e50347946fabea6e5497399e8ae3c29a41fac75c8f71e6d598e";
const expectedSemanticProjectionSha256 = "4244f1877eccc631969aca67e71e29dcb84514251944bdf425b664e68966472c";
const allowed = new Set(["unique-emotional-beat", "numeric-only-receipt", "merge-safe"]);
const auditRuntime = process.argv.includes("--audit-runtime");
const printProjection = process.argv.includes("--print-projection");
const selfTest = process.argv.find((arg) => arg.startsWith("--self-test="))?.split("=")[1] ?? null;
if (process.argv.includes("--apply") || process.argv.some((arg) => arg.startsWith("--confirm-"))) {
  throw new Error("read_only_audit:manifest_writes_are_not_supported");
}

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const textProjection = (event) => ({
  summary: event.text?.summary ?? "",
  body: event.text?.body ?? [],
  carry_line: event.text?.carry_line ?? "",
  scene_blocks: event.text?.scene_blocks ?? [],
});
const choiceProjection = (event, choice) => ({
  source_event_id: event.event_id,
  choice_id: choice.choice_id,
  label: choice.label,
  conditions: choice.conditions ?? [],
  effects: choice.effects ?? [],
});

const reviewRaw = await readFile(reviewPath);
if (sha256(reviewRaw) !== expectedReviewSha) throw new Error(`review authority drift: ${sha256(reviewRaw)}`);
const review = JSON.parse(reviewRaw);

async function loadChapters() {
  const chapters = [];
  for (let number = 1; number <= 5; number += 1) {
    const chapterId = `CH${String(number).padStart(2, "0")}`;
    const relativePath = `private/content/data/chapters/ch${String(number).padStart(2, "0")}.json`;
    chapters.push({ chapterId, relativePath, chapter: JSON.parse(await readFile(path.join(repoRoot, relativePath), "utf8")) });
  }
  return chapters;
}

function buildState(chapters) {
  const allEvents = new Map();
  const outcomes = new Map();
  for (const { chapterId, chapter } of chapters) {
    for (const event of chapter.events) {
      const key = `${chapterId}::${event.event_id}`;
      allEvents.set(key, event);
      if (event.event_type === "outcome") outcomes.set(key, event);
    }
  }
  return { allEvents, outcomes };
}

function incomingChoices(chapterId, outcomeId, allEvents) {
  const rows = [];
  for (const [key, event] of allEvents) {
    if (!key.startsWith(`${chapterId}::`)) continue;
    for (const choice of event.choices ?? []) {
      if (choice.next_event_id === outcomeId) rows.push(choiceProjection(event, choice));
    }
  }
  return rows.sort((left, right) => `${left.source_event_id}\0${left.choice_id}`.localeCompare(`${right.source_event_id}\0${right.choice_id}`));
}

function validateAndProject(rows, state) {
  const errors = [];
  const rowIds = new Set();
  const eventKeys = new Set();
  const projection = [];
  for (const row of rows) {
    const eventKey = `${row.chapter_id}::${row.event_id}`;
    if (rowIds.has(row.row_id)) errors.push(`duplicate_row:${row.row_id}`);
    if (eventKeys.has(eventKey)) errors.push(`duplicate_event:${eventKey}`);
    if (!allowed.has(row.final_decision)) errors.push(`invalid_decision:${eventKey}`);
    const event = state.outcomes.get(eventKey);
    if (!event) errors.push(`unknown_outcome:${eventKey}`);
    if (event) {
      const outcomeChoices = (event.choices ?? []).map((choice) => ({
        choice_id: choice.choice_id,
        label: choice.label,
        conditions: choice.conditions ?? [],
        effects: choice.effects ?? [],
        next_event_id: choice.next_event_id ?? null,
      }));
      if (outcomeChoices.length !== 1) errors.push(`outcome_choice_count:${eventKey}:${outcomeChoices.length}`);
      const eventEffects = {
        on_enter_effects: event.on_enter_effects ?? [],
        on_complete_effects: event.on_complete_effects ?? [],
        choice_effects: outcomeChoices.flatMap((choice) => choice.effects),
      };
      if (Object.values(eventEffects).flat().length !== 0) errors.push(`outcome_effects_present:${eventKey}`);
      const actualText = textProjection(event);
      const currentIncoming = incomingChoices(row.chapter_id, row.event_id, state.allEvents);
      projection.push({
        row_id: row.row_id,
        chapter_id: row.chapter_id,
        event_id: row.event_id,
        final_decision: row.final_decision,
        event_type: event.event_type,
        title: event.title,
        text: actualText,
        npc_ids: event.npc_ids ?? [],
        incoming_choices: currentIncoming,
        outcome_choices: outcomeChoices,
        outcome_effects: eventEffects,
      });
    }
    rowIds.add(row.row_id);
    eventKeys.add(eventKey);
  }
  for (const eventKey of state.outcomes.keys()) if (!eventKeys.has(eventKey)) errors.push(`extra_outcome:${eventKey}`);
  if (rows.length !== 211) errors.push(`row_count:${rows.length}`);
  projection.sort((left, right) => `${left.chapter_id}\0${left.event_id}`.localeCompare(`${right.chapter_id}\0${right.event_id}`));
  return { errors, projection, sha256: sha256(JSON.stringify(projection)) };
}

const chapters = await loadChapters();
const state = buildState(chapters);
const rows = structuredClone(review.rows);
const positiveFixture = new Set(["allowed-preview-drift", "allowed-quest-metadata-drift"]);
if (selfTest === "missing-row") rows.pop();
else if (selfTest === "invalid-decision") rows[0].final_decision = "dramatic";
else if (selfTest === "unknown-event") rows[0].event_id = "EV_UNKNOWN";
else if (selfTest === "changed-decision") rows[0].final_decision = "merge-safe";
else if (selfTest === "missing-event") state.outcomes.delete(`${rows[0].chapter_id}::${rows[0].event_id}`);
else if (selfTest === "extra-event") state.outcomes.set("CH01::EV_TEST_EXTRA_OUTCOME", { event_id: "EV_TEST_EXTRA_OUTCOME", event_type: "outcome", choices: [] });
else if (selfTest === "changed-choice-id") {
  const incoming = [...state.allEvents.values()].find((event) => event.choices?.some((choice) => choice.next_event_id === rows[0].event_id));
  incoming.choices.find((choice) => choice.next_event_id === rows[0].event_id).choice_id = "changed_choice_id";
} else if (selfTest === "changed-effect") {
  const incoming = [...state.allEvents.values()].find((event) => event.choices?.some((choice) => choice.next_event_id === rows[0].event_id));
  incoming.choices.find((choice) => choice.next_event_id === rows[0].event_id).effects.push({ op: "add_stat", target: "noise", value: 99 });
} else if (selfTest === "changed-visible-field") state.outcomes.get(`${rows[0].chapter_id}::${rows[0].event_id}`).text.summary += " 변경";
else if (selfTest === "allowed-preview-drift") {
  const incoming = [...state.allEvents.values()].find((event) => event.choices?.some((choice) => choice.next_event_id === rows[0].event_id));
  incoming.choices.find((choice) => choice.next_event_id === rows[0].event_id).preview += " 진실한 보충";
} else if (selfTest === "allowed-quest-metadata-drift") state.outcomes.get(`${rows[0].chapter_id}::${rows[0].event_id}`).quest_surface = { status: "fixture-only" };
else if (selfTest) throw new Error(`unknown self-test: ${selfTest}`);

const result = validateAndProject(rows, state);
if (printProjection) {
  console.log(JSON.stringify({ semantic_projection_sha256: result.sha256, rows: result.projection.length, validation_errors: result.errors }, null, 2));
  process.exit(result.errors.length === 0 ? 0 : 1);
}
if (selfTest) {
  const expectedAccepted = positiveFixture.has(selfTest);
  const projectionMatches = result.sha256 === expectedSemanticProjectionSha256;
  const pass = expectedAccepted ? result.errors.length === 0 && projectionMatches : result.errors.length > 0 || !projectionMatches;
  if (!pass) throw new Error(`self-test false result: ${selfTest}`);
  console.log(JSON.stringify({ pass: true, fixture: selfTest, expected: expectedAccepted ? "accepted" : "rejected", detected: result.errors, projection_matches: projectionMatches }, null, 2));
  process.exit(0);
}

if (result.errors.length > 0) throw new Error(result.errors.join("\n"));
if (result.sha256 !== expectedSemanticProjectionSha256) throw new Error(`semantic projection drift: ${result.sha256}`);
const counts = Object.fromEntries([...allowed].map((decision) => [decision, rows.filter((row) => row.final_decision === decision).length]));
if (counts["unique-emotional-beat"] !== 14 || counts["numeric-only-receipt"] !== 76 || counts["merge-safe"] !== 121) throw new Error(`decision count drift: ${JSON.stringify(counts)}`);

const target = await readFile(targetPath, "utf8");
for (const token of [expectedReviewSha, historicalSourceFingerprint, "OUTCOME_PRESENTATION_SOURCE_FINGERPRINT"]) {
  if (!target.includes(token)) throw new Error(`historical runtime authority missing: ${token}`);
}
const runtimeChecks = [];
if (auditRuntime) {
  const eventScreen = await readFile(eventScreenPath, "utf8");
  const outcomeControls = await readFile(outcomeControlsPath, "utf8");
  for (const token of ["outcomePresentationKind(event.event_id)", "OutcomeProgressionControl", "isOutcome"]) {
    if (!eventScreen.includes(token)) throw new Error(`EventScreen contract missing: ${token}`);
    runtimeChecks.push(`EventScreen:${token}`);
  }
  for (const token of ["outcome-progression-control", "outcome-receipt", "outcome-copy-receipt", "다음 기록으로"]) {
    if (!outcomeControls.includes(token)) throw new Error(`OutcomePresentationControls contract missing: ${token}`);
    runtimeChecks.push(`OutcomePresentationControls:${token}`);
  }
}

console.log(JSON.stringify({
  schema: "donggrol.p1_outcome_presentation_semantic_projection.v2",
  pass: true,
  review_sha256: expectedReviewSha,
  historical_source_fingerprint: historicalSourceFingerprint,
  historical_provenance_preserved: true,
  semantic_projection_sha256: result.sha256,
  rows: result.projection.length,
  counts,
  excluded_unrelated_fields: ["chapter bytes", "quest metadata", "incoming choice preview"],
  runtime_checks: runtimeChecks,
}, null, 2));
