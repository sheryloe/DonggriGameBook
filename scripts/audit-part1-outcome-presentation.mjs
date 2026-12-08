import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const repoRoot = process.cwd();
const reviewPath = path.resolve(repoRoot, "../../storage/codex-control/reports/DonggrolGameBook/2026-09-08/p1-codex-takeover/reviews/reviewer-d-outcome-adjudication.v4.json");
const targetPath = path.join(repoRoot, "apps/part1/src/content/outcomePresentationManifest.ts");
const eventScreenPath = path.join(repoRoot, "apps/part1/src/screens/EventScreen.tsx");
const outcomeControlsPath = path.join(repoRoot, "apps/part1/src/components/OutcomePresentationControls.tsx");
const expectedReviewSha = "f91b615f583ab3df75eb5f3cc63bca0ad782f0849cb322e3509b2d479fd41953";
const historicalSourceFingerprint = "74c218f7d2131e50347946fabea6e5497399e8ae3c29a41fac75c8f71e6d598e";
// 2026-09-15 (APR-DGB-QUEST-018 lane 5): outcome bodies re-authored per reviewer A/B (WI-152~154/162/172/173); decisions unchanged, projection re-pinned.
// 2026-09-16 (lane 6, USER-20260915-P1-GOAL-9800 / WI-167·170·177): incoming choice labels re-authored to match effects; outcome bodies and decisions unchanged, projection re-pinned from the measured value.
// 2026-10-03 display-text-v1 (711 on-screen rewrites, outcome titles name what happened): measured re-pin.
// r156 (2026-10-27, user-approved text lane): the live first lines of EV_CH04_TUNNEL_CACHE_OUTCOME_CH04_CACHE_FARM and EV_CH05_LOBBY_CHECKPOINT_OUTCOME_CH05_LOBBY_BYPASS no longer claim a delay / combat room the choice does not give; measured re-pin (reverting only those two lines reproduces the previous sha 54c2a5c9...).
// r187 (2026-10-29, user-approved row 44 option B): the two CH03 rescue outcomes now continue to EV_CH03_UPPER_NEGOTIATION and sit on JS-06, and the three CH03 blackout outcomes continue to EV_CH03_RESCUE_DETOUR; measured re-pin (the pre-edit ch03.json reproduces the previous sha fadbf9a8...).
const expectedSemanticProjectionSha256 = "c77ffee7c4d9250d67083090a7ed88c3d8543bf67af6c461c91643d9f9db638d"; // r226 measured re-pin (USER-20261202-P1-R226-CHAPTER-TEXT-ENDINGS: outcome summary/body lines outside the voice lock reworded: repeated frames, 군락체 -> 유리정원, 지하층 -> 아래층, restated body lines, one Kim Ara line; effects, conditions and next events untouched; previous c788598f…); before that: r220 measured re-pin (USER-20261127-P1-R220-UNLOCK-TEXT-RUNNER: 긴장→누적 부담 in two outcome lines, one typo, ending hints; previous dbb64099…); before that: r200 measured re-pin (sentence-review lane: outcome continue labels and two story/outcome sentences); prior r117 measured re-pin: 47 outcome lines matched to their own effects (noise, items, injury), one gain label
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
  if (rows.length !== 213) errors.push(`row_count:${rows.length}`);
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
if (counts["unique-emotional-beat"] !== 16 || counts["numeric-only-receipt"] !== 76 || counts["merge-safe"] !== 121) throw new Error(`decision count drift: ${JSON.stringify(counts)}`);

const target = await readFile(targetPath, "utf8");
for (const token of [expectedReviewSha, historicalSourceFingerprint, "OUTCOME_PRESENTATION_SOURCE_FINGERPRINT"]) {
  if (!target.includes(token)) throw new Error(`historical runtime authority missing: ${token}`);
}
const mapping = [...target.matchAll(/"(EV_[^"]+)": "(unique-emotional-beat|numeric-only-receipt|merge-safe)"/g)];
const runtimeMap = new Map(mapping.map(match=>[match[1],match[2]]));
if(mapping.length!==213||runtimeMap.size!==213||rows.some(row=>runtimeMap.get(row.event_id)!==row.final_decision))throw Error("runtime_outcome_mapping_drift");
const runtimeChecks = [];
if (auditRuntime) {
  const eventScreen = await readFile(eventScreenPath, "utf8");
  const outcomeControls = await readFile(outcomeControlsPath, "utf8");
  for (const token of ["outcomePresentationKind(event.event_id)", "OutcomeProgressionControl", "isOutcome"]) {
    if (!eventScreen.includes(token)) throw new Error(`EventScreen contract missing: ${token}`);
    runtimeChecks.push(`EventScreen:${token}`);
  }
  // 2026-09-18 (gamer review 25/20): the merge-safe verdict is now used — those recaps are resolved before paint instead of
  // costing a screen. The fold must stay limited to merge-safe, keep one authored choice, and run through the engine.
  for (const token of [
    "export const MERGE_SAFE_OUTCOME_FOLD = true;",
    'if (outcomePresentationKind(eventId) !== "merge-safe") return null;',
    "(event.choices?.length ?? 0) !== 1",
    "eventRunner.selectChoice(choice);",
  ]) {
    if (!eventScreen.includes(token)) throw new Error(`EventScreen merge-safe fold contract missing: ${token}`);
    runtimeChecks.push(`EventScreen:fold:${token.slice(0, 40)}`);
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
