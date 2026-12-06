import {
  PART1_CAMPAIGN_AXIS_STAT_KEYS,
  createCampaignLineageSnapshot,
  derivePart1CampaignAxes,
  hasCompletePart1Evidence,
  part1CampaignAxisStats,
  persistCampaignHandoffRecord,
  type CampaignHandoffRecord
} from "@donggrol/app-runtime/campaign-handoff";
import type { EndingId, PartCarryFlags } from "@donggrol/app-runtime/game-types";
import type { GameState } from "../types/game";
import type { EndingVerdict } from "./survival";

const PART1_ENDING_IDS = new Set<EndingId>([
  "P1_END_SIGNAL_KEEPERS",
  "P1_END_CONTROLLED_PASSAGE",
  "P1_END_SMUGGLER_TIDE",
  "P1_END_ASHEN_ESCAPE",
  "P1_END_MIRROR_WITNESS"
]);

const PART1_CARRYOVER_KEYS = [
  "route.truth",
  "route.compassion",
  "route.control",
  "route.underworld",
  "route.strain"
] as const;

const PART1_HANDOFF_KEYS = [
  ...PART1_CARRYOVER_KEYS,
  ...PART1_CAMPAIGN_AXIS_STAT_KEYS
] as const;

function routeString(state: GameState, key: string): string {
  const value = state.stats[key];
  return typeof value === "string" && value.length > 0 ? value : "unresolved";
}

function routeNumber(state: GameState, key: string): number {
  const value = Number(state.stats[key]);
  return Number.isFinite(value) ? value : 0;
}

export function persistPart1CampaignHandoff(state: GameState, ending: EndingVerdict): boolean {
  if (!PART1_ENDING_IDS.has(ending.endingId as EndingId)) {
    return false;
  }

  const endingId = ending.endingId as EndingId;
  const evidenceBundleComplete = hasCompletePart1Evidence(state.flags);
  const kimAraAlive = Boolean(state.flags.ch05_kim_ara_alive);
  const part1CarryFlags: PartCarryFlags = {
    ending_id: endingId,
    truth_route: routeString(state, "route.truth"),
    compassion_route: routeString(state, "route.compassion"),
    control_route: routeString(state, "route.control"),
    underworld_route: routeString(state, "route.underworld"),
    strain: routeNumber(state, "route.strain"),
    kim_ara_alive: kimAraAlive,
    evidence_bundle_complete: evidenceBundleComplete
  };
  const createdAt = new Date().toISOString();
  const routeStats = {
    "route.truth": part1CarryFlags.truth_route,
    "route.compassion": part1CarryFlags.compassion_route,
    "route.control": part1CarryFlags.control_route,
    "route.underworld": part1CarryFlags.underworld_route,
    "route.strain": part1CarryFlags.strain
  };
  // WI-163: the P2 axes absorb the accumulated route scores (canon §route.*_score); passing only the
  // route strings zeroed the score term and lost CH01~04 on the handoff.
  const scoreStats = Object.fromEntries(
    ["route.truth_score", "route.compassion_score", "route.control_score", "route.underworld_score"]
      .map((key) => [key, Number(state.stats[key] ?? 0)])
      .filter(([, value]) => Number.isFinite(value as number)),
  );
  const axisStats = part1CampaignAxisStats(derivePart1CampaignAxes({ ...routeStats, ...scoreStats }, {
    ...state.flags,
    part1_evidence_bundle_complete: evidenceBundleComplete
  }));
  const relationshipStats = Object.fromEntries(
    Object.entries(state.stats)
      .filter(([key, value]) => /^(?:trust|reputation|rep)\./u.test(key) && Number.isFinite(Number(value)))
      .map(([key, value]) => [key, Number(value)])
  );
  relationshipStats["trust.npc_kim_ara"] ??= routeNumber(state, "trust.npc_kim_ara");
  const lineageFlags = {
    ch05_kim_ara_alive: kimAraAlive,
    part1_evidence_bundle_complete: evidenceBundleComplete,
    part1_hidden_evidence_ch05: Boolean(state.flags.part1_hidden_evidence_ch05),
    rescued_writer: Boolean(state.flags.rescued_writer),
    left_writer: Boolean(state.flags.left_writer),
    baek_dohyeong_network_disabled: Boolean(state.flags.baek_dohyeong_network_disabled),
    baek_dohyeong_resolved_p1: Boolean(state.flags.baek_dohyeong_resolved_p1),
    baek_dohyeong_detained: Boolean(state.flags.baek_dohyeong_detained),
    baek_dohyeong_expelled: Boolean(state.flags.baek_dohyeong_expelled),
    baek_ledger_seized: Boolean(state.flags.baek_ledger_seized),
    baek_forge_destroyed: Boolean(state.flags.baek_forge_destroyed),
    p2_selection_prefix_clue: Boolean(state.flags.p2_selection_prefix_clue),
    p1_blockade_bureau_named: Boolean(state.flags.p1_blockade_bureau_named),
    ch05_core_preserved: Boolean(state.flags.ch05_core_preserved),
    ch05_core_damaged: Boolean(state.flags.ch05_core_damaged)
  };
  const handoffInventory = Object.fromEntries(
    state.inventory
      .filter((entry) => entry.item_id === "itm_counterfeit_quarantine_pass" && entry.quantity > 0)
      .map((entry) => [entry.item_id, entry.quantity])
  );
  const lineage = createCampaignLineageSnapshot({
    sourcePartId: "P1",
    endingId,
    carryoverKeys: [...PART1_HANDOFF_KEYS],
    stats: { ...routeStats, ...axisStats, ...relationshipStats },
    flags: lineageFlags,
    createdAt
  });
  const record: CampaignHandoffRecord = {
    schema: "donggrol.campaign_handoff.v1",
    record_id: `P1:CH05:${createdAt}:${endingId}`,
    source_part_id: "P1",
    source_chapter_id: "CH05",
    target_part_id: "P2",
    target_chapter_id: "CH06",
    ending_id: endingId,
    carryover_keys: [...PART1_HANDOFF_KEYS],
    stats: { ...lineage.stats, ...lineage.relationships },
    flags: {
      ...lineage.flags,
      ch05_kim_ara_alive: kimAraAlive,
      part1_evidence_bundle_complete: evidenceBundleComplete
    },
    inventory: handoffInventory,
    part1_carry_flags: part1CarryFlags,
    campaign_lineage: lineage,
    created_at: createdAt
  };

  return persistCampaignHandoffRecord(record);
}
