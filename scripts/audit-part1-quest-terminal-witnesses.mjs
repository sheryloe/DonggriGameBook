import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CHAPTER_IDS = ["CH01", "CH02", "CH03", "CH04", "CH05"];
const parse = (path) => JSON.parse(readFileSync(resolve(ROOT, path), "utf8"));
const read = (path) => readFileSync(resolve(ROOT, path), "utf8");
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const findOne = (rows, key, value) => {
  const matches = (rows ?? []).filter((row) => row?.[key] === value);
  return matches.length === 1 ? matches[0] : null;
};

function withoutHash(row) {
  const { witness_payload_sha256: _hash, ...payload } = row;
  return payload;
}

function p2p4Fingerprint(runtime) {
  const ids = Object.keys(runtime.chapters ?? {}).filter((id) => !CHAPTER_IDS.includes(id)).sort();
  return sha256(JSON.stringify(ids.map((id) => [id, runtime.chapters[id]])));
}

function canonicalSuccess(resolutionQuest, chapter) {
  const event = findOne(chapter.events, "event_id", resolutionQuest.event_id);
  if (!event) return null;
  return resolutionQuest.choices
    .filter((choice) => choice.outcome === "successful")
    .map((choice, authoredIndex) => ({ choice, authoredIndex, live: findOne(event.choices, "choice_id", choice.choice_id) }))
    .filter((row) => row.live)
    .sort((left, right) => (left.live.conditions ?? []).length - (right.live.conditions ?? []).length || left.authoredIndex - right.authoredIndex)[0] ?? null;
}

function producerCanEmit(step, event) {
  const choice = findOne(event?.choices, "choice_id", step.choice_id);
  if (!choice) return false;
  const effects = [...(choice.effects ?? []), ...(step.resolution === "victory" ? event.combat?.victory_effects ?? [] : [])];
  return (step.produces ?? []).every((condition) => {
    const target = String(condition).replace(/^(flag|item):/u, "").replace(/>=.*$/u, "");
    return effects.some((effect) => String(effect.target ?? "").replace(/^(flag|item):/u, "") === target);
  });
}

function audit(input) {
  const failures = [];
  const authority = input.authority;
  const successes = authority.successful_witnesses ?? [];
  const policyFailures = authority.policy_failure_witnesses ?? [];
  const declines = authority.declined_truth_paths ?? [];
  const resolutionIds = input.resolution.quests.map((row) => row.quest_id);
  const ledgerById = new Map(input.ledger.quests.map((row) => [row.quest_id, row]));
  const { authority_projection_sha256: projectionHash, ...authorityProjection } = authority;

  if (authority.schema !== "donggrol.part1.quest_terminal_witness_authority.v1") failures.push("schema");
  if (projectionHash !== sha256(JSON.stringify(authorityProjection))) failures.push("authority_projection_hash");
  if (authority.inventory?.quests !== 27 || successes.length !== 27 || policyFailures.length !== 27 || authority.inventory?.canonical_witnesses !== 54) failures.push(`inventory:${successes.length}:${policyFailures.length}`);
  if (new Set(successes.map((row) => row.quest_id)).size !== 27 || new Set(policyFailures.map((row) => row.quest_id)).size !== 27) failures.push("witness_identity_unique");
  if (JSON.stringify(successes.map((row) => row.quest_id)) !== JSON.stringify(resolutionIds)) failures.push("success_identity_order");
  if (JSON.stringify(policyFailures.map((row) => row.quest_id)) !== JSON.stringify(resolutionIds)) failures.push("failure_identity_order");
  if (new Set(declines.map((row) => row.quest_id)).size !== 9 || declines.length !== 11) failures.push(`decline_inventory:${new Set(declines.map((row) => row.quest_id)).size}:${declines.length}`);
  if (JSON.stringify(authority.inventory?.failure_policies) !== JSON.stringify({ mission_failure: 5, deadline: 6, missed_at_chapter_exit: 16 })) failures.push("policy_inventory");
  if (authority.source_bindings?.persist_version !== 7 || !input.storeSource.includes("version: 7")) failures.push("persist_v7");
  if (!authority.source_bindings?.f12_last_choice_semantic_binding_required || !input.lastChoiceAudit.includes("semanticBinding")) failures.push("f12_semantic_binding");
  if (authority.source_bindings?.quest_resolution_authority_sha256 !== sha256(input.resolutionRaw)) failures.push("resolution_hash_binding");
  if (authority.source_bindings?.quest_arc_ledger_sha256 !== sha256(input.ledgerRaw)) failures.push("ledger_hash_binding");
  if (authority.source_bindings?.p2_p4_runtime_fingerprint_sha256 !== p2p4Fingerprint(input.runtime)) failures.push("p2_p4_fingerprint");

  const signatureKeys = JSON.stringify(authority.terminal_signature_fields ?? []);
  if (/ending_id|ending_count/u.test(signatureKeys)) failures.push("ending_coupled_to_terminal_signature");
  if (JSON.stringify(authority.forbidden_terminal_signature_fields) !== JSON.stringify(["ending_id", "ending_count"])) failures.push("ending_forbidden_fields");

  for (const row of [...successes, ...policyFailures, ...declines]) {
    if (row.witness_payload_sha256 !== sha256(JSON.stringify(withoutHash(row)))) failures.push(`payload_hash:${row.witness_id ?? `${row.quest_id}:${row.choice_id}`}`);
  }

  for (const row of successes) {
    const resolutionQuest = findOne(input.resolution.quests, "quest_id", row.quest_id);
    const source = input.source[row.chapter_id];
    const runtimeChapter = input.runtime.chapters[row.chapter_id];
    const sourceEvent = findOne(source?.events, "event_id", row.event_id);
    const runtimeEvent = findOne(runtimeChapter?.events, "event_id", row.event_id);
    const indexedEvent = runtimeChapter?.events_by_id?.[row.event_id];
    const canonical = resolutionQuest ? canonicalSuccess(resolutionQuest, source) : null;
    if (!resolutionQuest || !sourceEvent || !runtimeEvent || !indexedEvent) { failures.push(`success_ref:${row.quest_id}`); continue; }
    if (canonical?.choice.choice_id !== row.choice_id) failures.push(`canonical_choice:${row.quest_id}:${row.choice_id}`);
    if (JSON.stringify(sourceEvent) !== JSON.stringify(runtimeEvent) || JSON.stringify(sourceEvent) !== JSON.stringify(indexedEvent)) failures.push(`event_parity:${row.quest_id}`);
    const choice = findOne(sourceEvent.choices, "choice_id", row.choice_id);
    const receipt = (choice?.quest_receipts ?? []).filter((entry) => entry.quest_track_id === row.quest_id);
    if (receipt.length !== 1 || receipt[0].outcome !== "successful") failures.push(`success_receipt:${row.quest_id}`);
    if (JSON.stringify(row.event_conditions) !== JSON.stringify(sourceEvent.conditions ?? []) || JSON.stringify(row.choice_conditions) !== JSON.stringify(choice?.conditions ?? [])) failures.push(`condition_binding:${row.quest_id}`);
    for (const step of row.producer_chain ?? []) {
      const producerEvent = findOne(source.events, "event_id", step.event_id);
      if (!producerEvent || !producerCanEmit(step, producerEvent)) failures.push(`producer_chain:${row.quest_id}:${step.event_id}:${step.choice_id}`);
    }
    if (row.browser_route_claimed !== false) failures.push(`browser_claim:${row.quest_id}`);
  }

  const policyCounts = { mission_failure: 0, deadline: 0, missed_at_chapter_exit: 0 };
  for (const row of policyFailures) {
    const ledger = ledgerById.get(row.quest_id);
    if (!ledger || ledger.failure_policy !== row.failure_policy) failures.push(`failure_policy:${row.quest_id}`);
    if (Object.hasOwn(policyCounts, row.failure_policy)) policyCounts[row.failure_policy] += 1;
    const expectedKind = row.failure_policy === "missed_at_chapter_exit" ? "missed" : "failed";
    if (row.terminal_kind !== expectedKind) failures.push(`terminal_kind:${row.quest_id}`);
    if (row.failure_policy === "mission_failure") {
      const event = findOne(input.source[row.chapter_id]?.events, "event_id", row.trigger?.event_id);
      if (!event?.combat || (event.choices ?? []).length !== 0) failures.push(`main_failure_event:${row.quest_id}`);
    }
    if (row.browser_route_claimed !== false) failures.push(`failure_browser_claim:${row.quest_id}`);
  }
  if (JSON.stringify(policyCounts) !== JSON.stringify({ mission_failure: 5, deadline: 6, missed_at_chapter_exit: 16 })) failures.push(`policy_counts:${JSON.stringify(policyCounts)}`);

  for (const row of declines) {
    const sourceEvent = findOne(input.source[row.chapter_id]?.events, "event_id", row.event_id);
    const choice = findOne(sourceEvent?.choices, "choice_id", row.choice_id);
    const exact = (choice?.quest_receipts ?? []).filter((entry) => entry.quest_track_id === row.quest_id && entry.outcome === "declined");
    if (exact.length !== 1) failures.push(`decline_truth:${row.quest_id}:${row.choice_id}`);
  }

  return { failures, policyCounts };
}

const base = {
  authority: parse("private/content/data/part1.quest-terminal-witness-authority.json"),
  resolution: parse("private/content/data/part1.quest-resolution-authority.json"),
  resolutionRaw: read("private/content/data/part1.quest-resolution-authority.json"),
  ledger: parse("private/content/data/part1.quest-arc-ledger.json"),
  ledgerRaw: read("private/content/data/part1.quest-arc-ledger.json"),
  runtime: parse("public/runtime-content/game-content-pack.json"),
  source: Object.fromEntries(CHAPTER_IDS.map((id) => [id, parse(`private/content/data/chapters/${id.toLowerCase()}.json`)])),
  storeSource: read("apps/part1/src/store/gameStore.ts"),
  lastChoiceAudit: read("scripts/audit-part1-last-choice-receipt.mjs"),
};

const input = structuredClone(base);
input.resolutionRaw = base.resolutionRaw;
input.ledgerRaw = base.ledgerRaw;
input.storeSource = base.storeSource;
input.lastChoiceAudit = base.lastChoiceAudit;
const fixture = process.argv.find((arg) => arg.startsWith("--self-test-"));
if (fixture === "--self-test-missing-witness") input.authority.successful_witnesses.pop();
else if (fixture === "--self-test-policy-drift") input.authority.policy_failure_witnesses[0].failure_policy = "deadline";
else if (fixture === "--self-test-unreachable-choice") input.authority.successful_witnesses[0].choice_id = "fixture_missing_choice";
else if (fixture === "--self-test-runtime-drift") input.runtime.chapters.CH01.events_by_id.EV_CH01_EXTRACTION.choices[0].label = "fixture drift";
else if (fixture === "--self-test-ending-coupling") input.authority.terminal_signature_fields.push("ending_id");
else if (fixture === "--self-test-payload-hash") input.authority.successful_witnesses[0].witness_payload_sha256 = "0".repeat(64);
else if (fixture) throw new Error(`unknown_self_test:${fixture}`);

const report = audit(input);
if (fixture) {
  if (report.failures.length === 0) throw new Error(`fixture_not_rejected:${fixture}`);
  console.log(JSON.stringify({ pass: true, expected_rejected: true, fixture: fixture.slice(12), detected: report.failures }, null, 2));
} else {
  console.log(JSON.stringify({ schema: "donggrol.part1.quest_terminal_witness_audit.v1", pass: report.failures.length === 0, failures: report.failures, quests: input.authority.inventory.quests, canonical_witnesses: input.authority.inventory.canonical_witnesses, successful: input.authority.successful_witnesses.length, policy_failure: input.authority.policy_failure_witnesses.length, declined_quests: input.authority.inventory.declined_quests, declined_paths: input.authority.declined_truth_paths.length, policy_counts: report.policyCounts, authority_projection_sha256: input.authority.authority_projection_sha256, p2_p4_runtime_fingerprint_sha256: p2p4Fingerprint(input.runtime) }, null, 2));
  if (report.failures.length > 0) process.exitCode = 1;
}
