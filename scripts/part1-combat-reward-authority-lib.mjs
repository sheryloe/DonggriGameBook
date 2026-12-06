import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

export const ROOT = resolve(import.meta.dirname, "..");
export const CHAPTER_IDS = ["CH01", "CH02", "CH03", "CH04", "CH05"];
export const EMPTY_REWARD_EVENTS = ["EV_CH01_STAIRWELL_AMBUSH", "EV_CH02_PIER_AMBUSH", "EV_CH05_COOLING_BREACH"];
export const AUTHORITY_PATH = "private/content/data/part1.combat-reward-authority.json";
export const sha256 = (value) => createHash("sha256").update(value).digest("hex");
export const stableJson = (value) => `${JSON.stringify(value, null, 2)}\n`;
export const readJson = (path) => JSON.parse(readFileSync(resolve(ROOT, path), "utf8"));
export const fileHash = (path) => sha256(readFileSync(resolve(ROOT, path)));

function cleanTarget(value) {
  return String(value ?? "").replace(/^(flag|item|loot):/u, "");
}

function effectPayload(effect, effectIndex) {
  return { effect_index: effectIndex, op: effect.op, target: cleanTarget(effect.target), value: effect.value ?? null, meta: effect.meta ?? null };
}

function combatProjection(chapters) {
  return CHAPTER_IDS.flatMap((chapterId) => (chapters[chapterId]?.events ?? [])
    .filter((event) => event.combat)
    .map((event) => ({
      chapter_id: chapterId,
      event_id: event.event_id,
      node_id: event.node_id ?? null,
      repeatable: event.repeatable === true,
      once_per_run: event.once_per_run === true,
      encounter_table_id: event.combat.encounter_table_id,
      boss_id: event.combat.boss_id ?? null,
      victory_effects: (event.combat.victory_effects ?? []).map(effectPayload),
    })));
}

function reachableNodes(chapter) {
  const seen = new Set();
  const queue = [chapter.entry_node_id];
  while (queue.length > 0) {
    const nodeId = queue.shift();
    if (!nodeId || seen.has(nodeId)) continue;
    seen.add(nodeId);
    const node = chapter.nodes.find((entry) => entry.node_id === nodeId);
    for (const edge of node?.connections ?? []) queue.push(edge.to);
  }
  return seen;
}

function incomingEventEdges(chapter, eventId) {
  return chapter.events.flatMap((event) => (event.choices ?? [])
    .filter((choice) => choice.next_event_id === eventId)
    .map((choice) => ({ event_id: event.event_id, choice_id: choice.choice_id })));
}

function encounterEnemyIds(runtime, event) {
  const encounter = runtime.encounter_tables?.[event.combat.encounter_table_id];
  return [...new Set([
    ...(event.combat.boss_id ? [event.combat.boss_id] : []),
    ...(encounter?.units ?? []).map((row) => row.enemy_id),
    ...(encounter?.enemies ?? []).map((row) => row.enemy_id),
  ])].sort();
}

export function p2p4Fingerprint(runtime) {
  const ids = Object.keys(runtime.chapters ?? {}).filter((id) => !CHAPTER_IDS.includes(id)).sort();
  return sha256(JSON.stringify(ids.map((id) => [id, runtime.chapters[id]])));
}

export function buildCombatRewardAuthority(runtimeOverride) {
  const runtime = runtimeOverride ?? readJson("public/runtime-content/game-content-pack.json");
  const sourceChapters = Object.fromEntries(CHAPTER_IDS.map((chapterId) => [chapterId, readJson(`private/content/data/chapters/${chapterId.toLowerCase()}.json`)]));
  const sourceProjection = combatProjection(sourceChapters);
  const runtimeProjection = combatProjection(runtime.chapters);
  const sourceHash = sha256(JSON.stringify(sourceProjection));
  const runtimeHash = sha256(JSON.stringify(runtimeProjection));
  if (sourceHash !== runtimeHash) throw new Error(`source_runtime_combat_drift:${sourceHash}:${runtimeHash}`);

  const battles = [];
  for (const row of runtimeProjection) {
    const chapter = runtime.chapters[row.chapter_id];
    const event = chapter.events.find((entry) => entry.event_id === row.event_id);
    const nodeReachable = reachableNodes(chapter).has(row.node_id);
    const incoming = incomingEventEdges(chapter, row.event_id);
    const effects = row.victory_effects.map((effect) => ({ ...effect, effect_fingerprint_sha256: sha256(JSON.stringify(effect)) }));
    const payload = {
      chapter_id: row.chapter_id,
      event_id: row.event_id,
      node_id: row.node_id,
      encounter_table_id: row.encounter_table_id,
      boss_id: row.boss_id,
      eligible_enemy_ids: encounterEnemyIds(runtime, event),
      choice_mode: (event.choices?.length ?? 0) > 0 ? "choice_bearing" : "immediate",
      repeatable: row.repeatable,
      once_per_run: row.once_per_run,
      reachability: { entry_node_id: chapter.entry_node_id, node_reachable: nodeReachable, incoming_event_edges: incoming },
      reward_effects: effects,
      excluded_empty_reward: effects.length === 0,
    };
    battles.push({ ...payload, battle_payload_sha256: sha256(JSON.stringify(payload)) });
  }

  const rewardBattles = battles.filter((row) => row.reward_effects.length > 0);
  const empty = battles.filter((row) => row.reward_effects.length === 0).map((row) => row.event_id).sort();
  const authority = {
    schema: "donggrol.part1.combat_reward_authority.v1",
    version: "2026-08-17.1",
    claim_boundary: "P1 CH01-CH05 authored combat.victory_effects only; choice effects, event completion effects, enemy drops, and P2-P4 are excluded.",
    inventory: {
      combat_events: battles.length,
      reward_battles: rewardBattles.length,
      authored_reward_rows: rewardBattles.reduce((sum, row) => sum + row.reward_effects.length, 0),
      immediate_reward_battles: rewardBattles.filter((row) => row.choice_mode === "immediate").length,
      empty_reward_exclusions: empty.length,
    },
    expected_empty_reward_event_ids: EMPTY_REWARD_EVENTS,
    source_bindings: {
      source_combat_projection_sha256: sourceHash,
      runtime_combat_projection_sha256: runtimeHash,
      runtime_pack_sha256: fileHash("public/runtime-content/game-content-pack.json"),
      p2_p4_runtime_fingerprint_sha256: p2p4Fingerprint(runtime),
      persist_version: 8,
    },
    battles,
  };
  return { ...authority, authority_projection_sha256: sha256(JSON.stringify(authority)) };
}

export function validateCombatRewardAuthority(authority, runtimeOverride) {
  const expected = buildCombatRewardAuthority(runtimeOverride);
  const failures = [];
  if (authority.schema !== expected.schema) failures.push("schema");
  if (authority.inventory?.combat_events !== 31) failures.push("combat_events");
  if (authority.inventory?.reward_battles !== 28) failures.push("reward_battles");
  if (authority.inventory?.authored_reward_rows !== 51) failures.push("authored_reward_rows");
  if (authority.inventory?.immediate_reward_battles !== 5) failures.push("immediate_reward_battles");
  if (authority.inventory?.empty_reward_exclusions !== 3) failures.push("empty_reward_exclusions");
  if (JSON.stringify([...authority.expected_empty_reward_event_ids].sort()) !== JSON.stringify([...EMPTY_REWARD_EVENTS].sort())) failures.push("empty_reward_ids");
  if (authority.battles?.length !== 31) failures.push("battle_rows");
  const ids = new Set(authority.battles?.map((row) => `${row.chapter_id}:${row.event_id}`));
  if (ids.size !== 31) failures.push("duplicate_battle");
  if (authority.battles?.some((row) => !row.reachability?.node_reachable)) failures.push("unreachable");
  if (authority.battles?.some((row) => row.repeatable || !row.once_per_run)) failures.push("farming_contract");
  if (authority.battles?.some((row) => row.reward_effects.some((effect, index) => effect.effect_index !== index))) failures.push("effect_order");
  if (authority.battles?.some((row) => row.reward_effects.some((effect) => {
    const { effect_fingerprint_sha256, ...payload } = effect;
    return effect_fingerprint_sha256 !== sha256(JSON.stringify(payload));
  }))) failures.push("effect_fingerprint");
  if (authority.battles?.some((row) => {
    const { battle_payload_sha256, ...payload } = row;
    return battle_payload_sha256 !== sha256(JSON.stringify(payload));
  })) failures.push("battle_fingerprint");
  const { authority_projection_sha256, ...authorityPayload } = authority;
  if (authority_projection_sha256 !== sha256(JSON.stringify(authorityPayload))) failures.push("authority_fingerprint");
  if (authority.authority_projection_sha256 !== expected.authority_projection_sha256) failures.push("projection_drift");
  return { pass: failures.length === 0, failures, expected };
}
