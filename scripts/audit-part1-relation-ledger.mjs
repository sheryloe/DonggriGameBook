#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";

const root = path.resolve(import.meta.dirname, "..");
const mode = process.argv.find((arg) => arg.startsWith("--self-test-")) ?? null;
const utilityPath = path.join(root, "apps", "part1", "src", "utils", "relationshipLedger.ts");
const componentPath = path.join(root, "apps", "part1", "src", "components", "RelationshipLedger.tsx");
const statsPath = path.join(root, "apps", "part1", "src", "components", "StatsModal.tsx");
const resultPath = path.join(root, "apps", "part1", "src", "screens", "ResultScreen.tsx");
const runnerPath = path.join(root, "apps", "part1", "src", "engine", "eventRunner.ts");
const storePath = path.join(root, "apps", "part1", "src", "store", "gameStore.ts");

const expectedAxes = [
  "trust.npc_yoon_haein", "trust.npc_jung_noah", "trust.npc_seo_jinseo", "trust.npc_ahn_bogyeong",
  "trust.npc_ryu_seon", "trust.npc_han_somyeong", "trust.npc_kim_ara", "reputation.record_bureau",
  "reputation.under_market", "reputation.jamsil_lower", "reputation.jamsil_upper",
  "reputation.munjeong_logistics", "reputation.pangyo_survivors",
];
const expectedCarry = [
  "ch05_kim_ara_alive", "part1_evidence_bundle_complete", "part1_hidden_evidence_ch05", "rescued_writer",
  "left_writer", "baek_dohyeong_network_disabled", "baek_dohyeong_resolved_p1", "baek_dohyeong_detained",
  "baek_dohyeong_expelled", "baek_ledger_seized", "baek_forge_destroyed", "p2_selection_prefix_clue",
];

function read(filePath) {
  return fs.existsSync(filePath) ? fs.readFileSync(filePath, "utf8") : "";
}

function collectEffects(value, rows = [], context = {}) {
  if (Array.isArray(value)) {
    for (const entry of value) collectEffects(entry, rows, context);
  } else if (value && typeof value === "object") {
    const nextContext = {
      ...context,
      event_id: typeof value.event_id === "string" ? value.event_id : context.event_id,
      choice_id: typeof value.choice_id === "string" ? value.choice_id : context.choice_id,
    };
    if ((value.op === "add_trust" || value.op === "add_reputation") && typeof value.target === "string") rows.push({ ...value, ...nextContext });
    for (const entry of Object.values(value)) collectEffects(entry, rows, nextContext);
  }
  return rows;
}

let utility = read(utilityPath);
let component = read(componentPath);
let stats = read(statsPath);
let result = read(resultPath);
const runner = read(runnerPath);
const store = read(storePath);
if (mode === "--self-test-missing-axis") utility = utility.replace('  { key: "trust.npc_yoon_haein",', '  { key: "trust.npc_yoon_haein_missing",');
if (mode === "--self-test-missing-carry") utility = utility.replace('  "rescued_writer",', '  "rescued_writer_missing",');
if (mode === "--self-test-missing-ui") stats = stats.replace("        <RelationshipLedger />\n", "");

const effects = [];
for (let index = 1; index <= 5; index += 1) {
  const chapter = JSON.parse(fs.readFileSync(path.join(root, "private", "content", "data", "chapters", `ch0${index}.json`), "utf8"));
  collectEffects(chapter, effects, { chapter_id: `CH0${index}` });
}
const authoredAxes = [...new Set(effects.map((effect) => effect.target))].sort();
const failures = [];
if (JSON.stringify(authoredAxes) !== JSON.stringify([...expectedAxes].sort())) failures.push("authored_relation_axis_set_mismatch");
if (effects.length !== 150) failures.push(`relation_effect_count:${effects.length}`);
for (const key of expectedAxes) if (!utility.includes(`key: "${key}"`)) failures.push(`missing_axis:${key}`);
for (const key of expectedCarry) if (!utility.includes(`  "${key}",`)) failures.push(`missing_carry:${key}`);
if (!utility.includes("score < 0") || !utility.includes("score <= 2") || !utility.includes("score <= 5") || !utility.includes("score <= 8")) failures.push("tier_contract_missing");
if (!utility.includes("확보되지 않은 증거를 추측하지 않습니다.")) failures.push("honest_unknown_copy_missing");
if (!component.includes('data-testid="part1-relationship-ledger"') || !component.includes("후속 인계 원장")) failures.push("relationship_component_missing");
if (!stats.includes("<RelationshipLedger />")) failures.push("stats_relationship_ledger_missing");
if (!result.includes('<RelationshipLedger variant="result" />')) failures.push("result_relationship_ledger_missing");

const declaredAxes = [...utility.matchAll(/\{ key: "([^"]+)", kind: "(trust|reputation)", label: "([^"]+)", affiliation: "([^"]+)", introducedIn: "(CH\d+)" \}/gu)]
  .map((match) => ({ key: match[1], kind: match[2], label: match[3], affiliation: match[4], introduced_in: match[5] }));
const clamp = (key, value) => key.startsWith("trust.") ? Math.max(-3, Math.min(3, Math.round(value))) : Math.max(-3, Math.min(9, Math.round(value)));
const traceRows = expectedAxes.map((key) => {
  const producer = effects.find((effect) => effect.target === key && Number(effect.value ?? 1) !== 0);
  const axis = declaredAxes.find((entry) => entry.key === key);
  return {
    key,
    producer: producer ? { chapter_id: producer.chapter_id, event_id: producer.event_id ?? null, choice_id: producer.choice_id ?? null, op: producer.op, value: Number(producer.value ?? 1) } : null,
    memory: "gameStore.stats",
    consumer: "RelationshipLedger",
    baseline: axis ? { label: axis.label, affiliation: axis.affiliation, score: 0 } : null,
    treatment: axis && producer ? { label: axis.label, affiliation: axis.affiliation, score: clamp(key, Number(producer.value ?? 1)) } : null,
  };
});
const tracePayload = JSON.stringify(traceRows);
const traceProjection = createHash("sha256").update(tracePayload).digest("hex");
const uniqueVisibleReactions = new Set(traceRows.map((row) => row.baseline ? `${row.baseline.label}|${row.baseline.affiliation}` : "missing"));
if (declaredAxes.length !== 13 || new Set(declaredAxes.map((row) => row.key)).size !== 13) failures.push(`declared_axis_rows:${declaredAxes.length}`);
for (const row of traceRows) {
  if (!row.producer?.event_id) failures.push(`producer_trace_missing:${row.key}`);
  if (!row.baseline || !row.treatment || row.baseline.score === row.treatment.score) failures.push(`positive_control_trace_missing:${row.key}`);
}
if (!runner.includes('case "add_trust":') || !runner.includes('case "add_reputation":') || !runner.includes("store.updateStat(target, amount")) failures.push("relation_memory_producer_wiring_missing");
if (!store.includes("isRelationshipStatKey(normalizedKey)") || !store.includes("clampRelationshipValue(normalizedKey")) failures.push("relation_memory_clamp_missing");
if (!component.includes("relationships.map((entry)") || !component.includes("data-relation-key={entry.key}") || !component.includes("{entry.label}") || !component.includes("{entry.status}")) failures.push("relation_visible_consumer_missing");
if (uniqueVisibleReactions.size !== 13) failures.push(`unique_visible_reactions:${uniqueVisibleReactions.size}`);

const expectedRejected = Boolean(mode);
const pass = expectedRejected ? failures.length > 0 : failures.length === 0;
const report = {
  pass,
  expected_rejected: expectedRejected || undefined,
  self_test: mode?.replace(/^--/u, "") ?? undefined,
  failures,
  relationship_effects: effects.length,
  axes: expectedAxes.length,
  trust_axes: expectedAxes.filter((key) => key.startsWith("trust.")).length,
  reputation_axes: expectedAxes.filter((key) => key.startsWith("reputation.")).length,
  carry_flags: expectedCarry.length,
  producer_memory_consumer_traces: traceRows.length,
  positive_control_traces: traceRows.length * 2,
  unique_player_visible_reactions: uniqueVisibleReactions.size,
  trace_projection_sha256: traceProjection,
};
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
if (!pass) process.exitCode = 1;
