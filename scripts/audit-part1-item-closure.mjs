#!/usr/bin/env node

import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildClosureAuthority, REQUIRED_GATE_IDS, sha256 } from "./part1-item-closure-authority-lib.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFileSync(resolve(ROOT, path), "utf8");
const parse = (path) => JSON.parse(read(path));
const exact = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function normalizeChapter(rawChapter) {
  const nodes = Array.isArray(rawChapter.nodes) ? rawChapter.nodes : [];
  const events = Array.isArray(rawChapter.events) ? rawChapter.events : [];
  return {
    ...rawChapter,
    objectives: Array.isArray(rawChapter.objectives) ? rawChapter.objectives : [],
    quest_tracks: Array.isArray(rawChapter.quest_tracks) ? rawChapter.quest_tracks : [],
    nodes,
    nodes_by_id: Object.fromEntries(nodes.map((node) => [node.node_id, node])),
    node_order: nodes.map((node) => node.node_id),
    events,
    events_by_id: Object.fromEntries(events.map((event) => [event.event_id, event])),
    event_order: Object.fromEntries(events.map((event, index) => [event.event_id, index])),
    ending_matrix: Array.isArray(rawChapter.ending_matrix) ? rawChapter.ending_matrix : [],
  };
}

function p2p4Fingerprint(runtime) {
  const ids = Object.keys(runtime.chapters ?? {}).filter((id) => !new Set(["CH01", "CH02", "CH03", "CH04", "CH05"]).has(id)).sort();
  return sha256(JSON.stringify(ids.map((id) => [id, runtime.chapters[id]])));
}

function hasChoiceCondition(chapter, eventId, choiceId, itemId) {
  const choice = chapter.events.find((event) => event.event_id === eventId)?.choices?.find((row) => row.choice_id === choiceId);
  return Boolean(choice?.conditions?.some((condition) => String(condition).split("|").some((part) => part.startsWith(`item:${itemId}`))));
}

function hasChoiceCost(chapter, eventId, choiceId, itemId) {
  const choice = chapter.events.find((event) => event.event_id === eventId)?.choices?.find((row) => row.choice_id === choiceId);
  return Boolean(choice?.effects?.some((effect) => effect.op === "remove_item" && String(effect.target).endsWith(itemId) && Number(effect.value ?? 1) > 0));
}

function hasProducerEffect(chapter, eventId, itemId) {
  const event = chapter.events.find((row) => row.event_id === eventId);
  return Boolean(
    event?.choices?.some((choice) => choice.effects?.some((effect) => effect.op === "grant_item" && String(effect.target).endsWith(itemId)))
    || event?.on_enter_effects?.some((effect) => effect.op === "grant_item" && String(effect.target).endsWith(itemId))
    || event?.on_complete_effects?.some((effect) => effect.op === "grant_item" && String(effect.target).endsWith(itemId))
    || event?.combat?.victory_effects?.some((effect) => effect.op === "grant_item" && String(effect.target).endsWith(itemId)),
  );
}

function gateAudit(chapters, semantic, loot) {
  const failures = [];
  const semanticById = new Map(semantic.items.map((row) => [row.item_id, row]));
  const contracts = [
    ["itm_ammo_9mm", "CH01", "EV_CH01_BRIEFING", "EV_CH01_APPROACH/ch01_approach_force"],
    ["itm_flashlight", "CH01", "EV_CH01_BRIEFING", "node:YD-03->YD-04"],
    ["itm_mask_filter_basic", "CH01", "EV_CH01_BRIEFING", "EV_CH01_CONCOURSE_CACHE/ch01_scavenge_repurpose"],
    ["itm_boat_fuel_can", "CH02", "loot:lt_ch02_market_water", "EV_CH02_PIER_BARGAIN/ch02_pier_boat"],
    ["itm_climbing_hook", "CH03", "EV_CH03_SERVICE_AMBUSH", "EV_CH03_VERTICAL_ROUTE/ch03_vertical_outer"],
    ["itm_delivery_badge", "CH04", "EV_CH04_SECURITY_BADGES", "EV_CH04_VENDOR_BARTER/ch04_vendor_repair_trade"],
    ["itm_security_badge", "CH04", "EV_CH04_SECURITY_BADGES", "EV_CH05_ENTRY/ch05_start"],
    ["itm_route_clearance_pangyo", "CH04", "EV_CH04_VENDOR_BARTER", "EV_CH05_ENTRY/ch05_start"],
  ];
  for (const [itemId, chapterId, producerRef, gateRef] of contracts) {
    const semanticRow = semanticById.get(itemId);
    if (!semanticRow?.acquisition_context.actual_producers.length) failures.push(`gate_missing_producer:${itemId}`);
    if (producerRef.startsWith("EV_") && !hasProducerEffect(chapters[chapterId], producerRef, itemId)) failures.push(`gate_producer_effect:${itemId}:${producerRef}`);
    if (producerRef.startsWith("loot:")) {
      const tableId = producerRef.slice(5);
      const table = loot.loot_tables.find((row) => row.loot_table_id === tableId);
      if (!table?.entries.some((entry) => entry.item_id === itemId)) failures.push(`gate_loot_producer:${itemId}:${tableId}`);
      const gateEvent = gateRef.split("/")[0];
      const gateIndex = chapters[chapterId].events.findIndex((event) => event.event_id === gateEvent);
      const earlier = chapters[chapterId].events.slice(0, gateIndex).some((event) => event.choices?.some((choice) => choice.effects?.some((effect) => effect.op === "grant_loot_table" && String(effect.target).endsWith(tableId))));
      if (!earlier) failures.push(`gate_loot_not_before_gate:${itemId}:${tableId}`);
    }
    if (gateRef.startsWith("node:")) {
      const connection = chapters.CH01.nodes.find((node) => node.node_id === "YD-03")?.connections?.find((row) => row.to === "YD-04");
      if (!connection?.requires?.includes(`item:${itemId}>=1`)) failures.push(`gate_node_condition:${itemId}`);
    } else {
      const [eventId, choiceId] = gateRef.split("/");
      const gateChapter = eventId.startsWith("EV_CH05") ? chapters.CH05 : chapters[chapterId];
      const enforced = itemId === "itm_ammo_9mm"
        ? hasChoiceCost(gateChapter, eventId, choiceId, itemId)
        : hasChoiceCondition(gateChapter, eventId, choiceId, itemId);
      if (!enforced) failures.push(`gate_choice_condition_or_cost:${itemId}:${gateRef}`);
    }
  }
  return { failures, contracts };
}

const fixture = process.argv.find((arg) => arg.startsWith("--self-test-"));
const semantic = parse("private/content/data/part1.item-semantic-authority.json");
const authority = parse("private/content/data/part1.item-closure-authority.json");
const reviewPath = "private/content/data/part1.item-payoff-independent-review.json";
let reviewRaw = read(reviewPath);
const review = JSON.parse(reviewRaw);
const archivePath = "private/content/data/part1.evidence-archive-authority.json";
let archiveRaw = read(archivePath);
const evidenceArchive = JSON.parse(archiveRaw);
const evidenceRuntimePath = "apps/part1/src/utils/evidenceArchive.ts";
const evidenceRuntimeSource = read(evidenceRuntimePath);
const runtime = parse("public/runtime-content/game-content-pack.json");
const loot = parse("private/content/data/loot_tables.json");
const chapters = Object.fromEntries([1, 2, 3, 4, 5].map((number) => {
  const id = `CH${String(number).padStart(2, "0")}`;
  return [id, parse(`private/content/data/chapters/${id.toLowerCase()}.json`)];
}));
// 2026-09-15 (APR-DGB-QUEST-018 lane 5): item display names/descriptions re-authored (WI-168/171); review substance unchanged, bindings re-pinned.
const EXPECTED_REVIEW_SHA256 = "ed8001420b173151d5bd4b410774031219c573007d6dadfab21cc9b3513dd289";
const EXPECTED_SEMANTIC_SHA256 = "27d741e2a02a0d7c509944e7566ffe2e187cfe93091416f7c7f45ebc0f895a65";
const EXPECTED_ARCHIVE_SHA256 = "c2323012f6048737201ada8d6594ff0a45020bd35910f2e0ea0f14ae2c438e89";
const EXPECTED_ARCHIVE_RUNTIME_SHA256 = "7cbbad499ce7f59c4dcdd8d58b3d2f7b1a283b767c9ee21856572557407fda6f";

if (fixture === "--self-test-missing-row") authority.rows.pop();
else if (fixture === "--self-test-preservation-field") authority.rows.find((row) => row.preservation.required).preservation.reason = "";
else if (fixture === "--self-test-review-pending") authority.rows.find((row) => row.preservation.required).preservation.independent_review.status = "pending";
else if (fixture === "--self-test-gate-precedence") {
  const event = chapters.CH03.events.find((row) => row.event_id === "EV_CH03_SERVICE_AMBUSH");
  event.combat.victory_effects = event.combat.victory_effects.filter((effect) => !String(effect.target).endsWith("itm_climbing_hook"));
}
else if (fixture === "--self-test-runtime-drift") runtime.chapters.CH05.title = "fixture";
else if (fixture === "--self-test-review-hash-drift") reviewRaw += " ";
else if (fixture === "--self-test-false-active-acceptance") review.items.find((row) => row.classification.startsWith("active-")).independent_acceptance = { accepted: true };
else if (fixture === "--self-test-ammo-precedence") {
  const event = chapters.CH01.events.find((row) => row.event_id === "EV_CH01_BRIEFING");
  event.choices.forEach((choice) => { choice.effects = choice.effects.filter((effect) => !String(effect.target).endsWith("itm_ammo_9mm")); });
}
else if (fixture === "--self-test-archive-missing") evidenceArchive.entries.pop();
else if (fixture === "--self-test-archive-hash-drift") archiveRaw += " ";
else if (fixture === "--self-test-false-archive-acceptance") evidenceArchive.entries[0].item_id = "itm_flashlight";
else if (fixture && fixture !== "--self-test-review-pending") throw new Error(`unknown_fixture:${fixture}`);

const expected = buildClosureAuthority(semantic, review, evidenceArchive, evidenceRuntimeSource);

const failures = [];
if (sha256(reviewRaw) !== EXPECTED_REVIEW_SHA256) failures.push(`independent_review_hash:${sha256(reviewRaw)}`);
if (review.authority_binding?.sha256 !== EXPECTED_SEMANTIC_SHA256 || semantic && sha256(read("private/content/data/part1.item-semantic-authority.json")) !== EXPECTED_SEMANTIC_SHA256) failures.push("independent_review_semantic_binding");
if (sha256(archiveRaw) !== EXPECTED_ARCHIVE_SHA256) failures.push(`evidence_archive_hash:${sha256(archiveRaw)}`);
if (sha256(evidenceRuntimeSource) !== EXPECTED_ARCHIVE_RUNTIME_SHA256) failures.push(`evidence_archive_runtime_hash:${sha256(evidenceRuntimeSource)}`);
if (evidenceArchive.entries?.length !== 12 || new Set(evidenceArchive.entries.map((row) => row.item_id)).size !== 12) failures.push("evidence_archive_population");
for (const entry of evidenceArchive.entries ?? []) {
  if (!evidenceRuntimeSource.includes(`\"${entry.item_id}\"`)) failures.push(`evidence_archive_runtime_item_missing:${entry.item_id}`);
  for (const source of entry.sources ?? []) {
    const event = runtime.chapters?.[source.chapter_id]?.events?.find((row) => row.event_id === source.event_id);
    const effects = source.effect_path === "choice.effects"
      ? event?.choices?.find((row) => row.choice_id === source.choice_id)?.effects
      : source.effect_path === "combat.victory_effects" && source.choice_id === null ? event?.combat?.victory_effects : null;
    if (!effects?.some((effect) => effect.op === "grant_item" && String(effect.target).replace(/^item:/u, "") === entry.item_id)) failures.push(`false_archive_acceptance:${entry.item_id}:${source.event_id}`);
  }
}
for (const token of ["recordEvidenceAcquisition", "normalizeEvidenceArchive", "legacy_inventory_migration"]) if (!evidenceRuntimeSource.includes(token)) failures.push(`evidence_archive_runtime_contract:${token}`);
if (review.items?.length !== 86 || new Set(review.items.map((row) => row.item_id)).size !== 86) failures.push("independent_review_population");
for (const row of review.items ?? []) {
  const preserved = row.classification.startsWith("preserved-") || row.classification === "deprecated";
  if (preserved && !(row.accepted === true && row.review_decision === "preservation_accepted")) failures.push(`preserved_review_not_accepted:${row.item_id}`);
  if (!preserved && (row.accepted === true || row.independent_acceptance !== null)) failures.push(`false_active_acceptance:${row.item_id}`);
}
if (authority.schema !== expected.schema) failures.push("authority_schema");
if (authority.rows.length !== 86 || new Set(authority.rows.map((row) => row.item_id)).size !== 86) failures.push(`authority_population:${authority.rows.length}`);
if (!exact(authority.source, expected.source)) failures.push("semantic_authority_drift");
for (const row of authority.rows) {
  if (!row.item_id || !row.closure_class || !row.provenance?.catalog || !row.producer?.status || !row.consumer?.status || !row.payoff?.status || !row.gap?.status) failures.push(`required_fields:${row.item_id ?? "missing"}`);
  if (row.preservation?.required && (!row.preservation.reason || !row.preservation.disposition || !row.preservation.proposed_future_route || !row.preservation.independent_review?.status)) failures.push(`preservation_fields:${row.item_id}`);
}
for (const [key, value] of Object.entries(expected.counts)) if (authority.counts?.[key] !== value) failures.push(`count:${key}:${authority.counts?.[key]}:${value}`);
if (authority.counts?.total !== 86 || authority.counts?.executable_direct !== 42 || authority.counts?.executable_archive !== 12 || authority.counts?.active_open_gap !== 0 || authority.counts?.preserved !== 44) failures.push("closure_final_counts");
const gate = gateAudit(chapters, semantic, loot);
failures.push(...gate.failures);
for (const chapterId of ["CH04", "CH05"]) if (!exact(normalizeChapter(chapters[chapterId]), runtime.chapters[chapterId])) failures.push(`source_runtime_chapter_drift:${chapterId}`);
const repairTrade = chapters.CH04.events.find((event) => event.event_id === "EV_CH04_VENDOR_BARTER")?.choices?.find((choice) => choice.choice_id === "ch04_vendor_repair_trade");
if (!repairTrade?.effects?.some((effect) => effect.op === "set_flag" && effect.target === "flag:ch04_delivery_badge_converted_to_clearance" && effect.value === true)) failures.push("converted_badge_flag_missing");
const ch05Start = chapters.CH05.events.find((event) => event.event_id === "EV_CH05_ENTRY")?.choices?.find((choice) => choice.choice_id === "ch05_start");
if (!ch05Start?.conditions?.includes("item:itm_delivery_badge>=1|flag:ch04_delivery_badge_converted_to_clearance")) failures.push("converted_badge_gate_missing");
if (ch05Start?.conditions?.includes("item:itm_delivery_badge>=1")) failures.push("stale_delivery_badge_gate");
const p2p4 = p2p4Fingerprint(runtime);
if (p2p4 !== "0a92f6c6572f5c7cda9f306a514ea105bb911708fc215ff7efe1fc201e293061") failures.push(`p2_p4_runtime_drift:${p2p4}`);

const openRows = authority.rows.filter((row) => row.gap.status === "open").map((row) => row.item_id);
const reviewPending = authority.rows.filter((row) => row.preservation.independent_review?.status === "pending").map((row) => row.item_id);
const completion = {
  F04: { pass: failures.length === 0 && openRows.length === 0, reason: openRows.length ? `active_open_gaps:${openRows.length}` : null },
  F05: { pass: gate.failures.length === 0, required_gate_items: REQUIRED_GATE_IDS.length },
  F06: { pass: failures.length === 0 && openRows.length === 0, reason: openRows.length ? `producer_consumer_payoff_gaps:${openRows.length}` : null },
  F07: { pass: failures.length === 0 && reviewPending.length === 0, reason: reviewPending.length ? `independent_review_pending:${reviewPending.length}` : null },
};

if (fixture) {
  const rejected = fixture === "--self-test-review-pending" ? !completion.F07.pass : failures.length > 0;
  if (!rejected) throw new Error(`fixture_not_rejected:${fixture}`);
  console.log(JSON.stringify({ pass: true, expected_rejected: true, fixture, failures, completion }, null, 2));
} else {
  console.log(JSON.stringify({
    schema: "donggrol.p1_item_closure_audit.v1",
    pass: failures.length === 0,
    failures,
    counts: authority.counts,
    gate_precedence: { pass: gate.failures.length === 0, contracts: gate.contracts.length },
    open_gap_item_ids: openRows,
    preservation_review_pending_ids: reviewPending,
    completion,
    p2_p4_runtime_fingerprint_sha256: p2p4,
  }, null, 2));
  if (failures.length > 0) process.exitCode = 1;
}
