import type {
  CampaignLineage,
  ChapterId,
  FlagValue,
  GameContentPack,
  PartCarryFlags,
  RuntimeSnapshot,
  StatValue
} from "../types/game";

function campaignPartIdForChapter(chapterId: string): "P1" | "P2" | "P3" | "P4" | null {
  const match = /^CH(\d{2})$/u.exec(chapterId);
  const chapter = match ? Number(match[1]) : 0;
  if (!Number.isInteger(chapter) || chapter < 1 || chapter > 20) return null;
  return `P${Math.ceil(chapter / 5)}` as "P1" | "P2" | "P3" | "P4";
}

export const CAMPAIGN_HANDOFF_STORAGE_KEY = "donggrol:campaign-handoff:v1";

export const PART1_CAMPAIGN_AXIS_STAT_KEYS = [
  "campaign.P1.axis.record",
  "campaign.P1.axis.rescue",
  "campaign.P1.axis.order",
  "campaign.P1.axis.debt"
] as const;

export interface Part1CampaignAxes {
  record: number;
  rescue: number;
  order: number;
  debt: number;
}

export function hasCompletePart1Evidence(flags: Record<string, FlagValue>): boolean {
  return [1, 2, 3, 4].every((chapter) => flags[`part1_evidence_ch0${chapter}`] === true);
}

function truthy(value: unknown): number {
  return value === true ? 1 : 0;
}

/**
 * Divisors that bring each running score to exactly 3 at its measured P1 ceiling.
 * Measured by walking ch01-ch05 and taking the least/most generous choice per event:
 *   route.truth_score       -7 .. 35  ->  floor(35/11) = 3
 *   route.compassion_score  -5 .. 17  ->  floor(17/5)  = 3
 *   route.control_score    -12 .. 24  ->  floor(24/8)  = 3
 *   route.strain             3 .. 77  ->  floor(77/25) = 3
 * Rounding up instead caps them at 2 and discards two thirds of the range.
 */
const PART1_AXIS_DIVISOR = {
  record: 11,
  rescue: 5,
  order: 8,
  debt: 25
} as const;

const PART1_AXIS_MAX = 5;

function scoreTerm(value: StatValue | undefined, divisor: number): number {
  return Math.floor(Math.max(0, Number(value ?? 0)) / divisor);
}

function clampAxis(value: number): number {
  return Math.min(PART1_AXIS_MAX, Math.max(0, value));
}

/**
 * P1 axes: `clamp(0, 5, floor(max(0, score) / divisor) + booleanTerms)`.
 *
 * The score term is what makes CH01-CH04 count. Every axis used to read a
 * `route.*` enum, and `set_value` overwrites those unconditionally, so CH05's
 * last three choices erased 67 of the 76 earlier writes. The `route.*_score`
 * keys were already accumulating 59 times across P1 with nothing reading them;
 * they hold the history the enums throw away, so they became the axis input.
 *
 * `debt` no longer counts `!ch05_kim_ara_alive` or `!evidenceComplete`. Each was
 * the exact complement of a term on another axis, so a single event moved two
 * axes in opposite directions and was counted twice. Losing Kim Ara already adds
 * strain (+2 on `ch05_ara_wait`), which the score term picks up. `left_writer`
 * is the same shape but is kept: it is the one debt the prose names directly.
 *
 * `route.underworld` stays an enum comparison. Its `_score` sibling is written
 * only 5 times and with inverted sign - clean choices add, underworld choices
 * subtract - so a score gate would hand SMUGGLER_TIDE to honest players. The
 * enum also carries five states (force/clean/forge/service/broker) a scalar
 * cannot.
 */
export function derivePart1CampaignAxes(
  stats: Record<string, StatValue>,
  flags: Record<string, FlagValue>
): Part1CampaignAxes {
  const evidenceComplete = hasCompletePart1Evidence(flags);
  const record = clampAxis(
    scoreTerm(stats["route.truth_score"], PART1_AXIS_DIVISOR.record)
      + truthy(evidenceComplete)
      + truthy(flags.baek_ledger_seized === true && flags.p2_selection_prefix_clue === true)
  );
  const rescue = clampAxis(
    scoreTerm(stats["route.compassion_score"], PART1_AXIS_DIVISOR.rescue)
      + truthy(flags.ch05_kim_ara_alive === true)
      + truthy(flags.rescued_writer === true)
  );
  const order = clampAxis(
    scoreTerm(stats["route.control_score"], PART1_AXIS_DIVISOR.order)
      + truthy(flags.ch05_data_first === true)
      + truthy(stats["route.truth"] === "silence")
  );
  const debt = clampAxis(
    scoreTerm(stats["route.strain"], PART1_AXIS_DIVISOR.debt)
      + truthy(flags.left_writer === true)
      + truthy(stats["route.underworld"] === "forge")
  );
  return { record, rescue, order, debt };
}

export function part1CampaignAxisStats(axes: Part1CampaignAxes): Record<string, number> {
  return {
    "campaign.P1.axis.record": axes.record,
    "campaign.P1.axis.rescue": axes.rescue,
    "campaign.P1.axis.order": axes.order,
    "campaign.P1.axis.debt": axes.debt
  };
}

const PART_REPUTATION_INITIALIZERS = {
  P2: {
    "reputation.blockade_bureau": (axes: Part1CampaignAxes) => axes.order - axes.record,
    "reputation.harbor_contract": (axes: Part1CampaignAxes) => axes.debt + axes.rescue
  },
  P3: {
    "reputation.quarantine_line": (axes: Part1CampaignAxes) => axes.order,
    "reputation.disclosure_bloc": (axes: Part1CampaignAxes) => axes.record
  },
  P4: {
    "reputation.gate_control": (axes: Part1CampaignAxes) => axes.order,
    "reputation.salt_station": (axes: Part1CampaignAxes) => axes.rescue
  }
} as const;

function campaignAxisValue(stats: Record<string, StatValue>, axis: keyof Part1CampaignAxes): number {
  const value = Number(stats[`campaign.P1.axis.${axis}`] ?? 0);
  return Number.isFinite(value) ? value : 0;
}

/**
 * Convert the carried P1 axes into the two local reputation defaults for the
 * target part. The function is pure and returns no key outside that target,
 * so the caller can apply it after the normal lineage/record merge without
 * disturbing existing carried stats or relationships.
 */
export function derivePartReputationInitialStats(
  targetPartId: string,
  stats: Record<string, StatValue>
): Record<string, number> {
  const initializers = PART_REPUTATION_INITIALIZERS[targetPartId as keyof typeof PART_REPUTATION_INITIALIZERS];
  if (!initializers) return {};
  const axes: Part1CampaignAxes = {
    record: campaignAxisValue(stats, "record"),
    rescue: campaignAxisValue(stats, "rescue"),
    order: campaignAxisValue(stats, "order"),
    debt: campaignAxisValue(stats, "debt")
  };
  return Object.fromEntries(
    Object.entries(initializers).map(([key, initializer]) => [key, initializer(axes)])
  );
}

export interface CampaignHandoffRecord {
  schema: "donggrol.campaign_handoff.v1";
  record_id: string;
  source_part_id: string;
  source_chapter_id: ChapterId;
  target_part_id: string;
  target_chapter_id: ChapterId;
  ending_id: string | null;
  carryover_keys: string[];
  stats: Record<string, StatValue>;
  flags: Record<string, FlagValue>;
  /** Exact cross-part evidence items. Kept deliberately narrow; this is not a general inventory transfer. */
  inventory?: Record<string, number>;
  part1_carry_flags: PartCarryFlags | null;
  campaign_lineage?: CampaignLineage | null;
  created_at: string;
}

export const CAMPAIGN_LINEAGE_STAT_KEYS = [
  "route.truth",
  "route.compassion",
  "route.control",
  "route.underworld",
  "route.strain",
  "official_lane",
  "broker_lane",
  "witness_chain",
  "capacity_ethics",
  "harbor_force",
  "flood_pressure",
  "queue_pressure",
  "pursuit_meter",
  "stamp_auth",
  "p3.route_access",
  "p3.public_evidence",
  "p3.medical_reserve",
  "p3.power_margin",
  "p3.sacrifice_load",
  ...PART1_CAMPAIGN_AXIS_STAT_KEYS
] as const;

const CAMPAIGN_LINEAGE_FLAG_KEYS = [
  "ch05_kim_ara_alive",
  "part1_evidence_bundle_complete",
  "part1_hidden_evidence_ch05",
  "rescued_writer",
  "left_writer",
  "baek_dohyeong_network_disabled",
  "baek_dohyeong_resolved_p1",
  "baek_dohyeong_detained",
  "baek_dohyeong_expelled",
  "baek_ledger_seized",
  "baek_forge_destroyed",
  "p2_selection_prefix_clue",
  "p1_blockade_bureau_named",
  "ch05_core_preserved",
  "ch05_core_damaged",
  // canon 3-1 makes this the P2->P3 exchange: the family registry stub was
  // matched to the roster. It was written in CH07 and could never be read on
  // the far side, because a flag not on this list does not cross the boundary.
  "p2.family_stub_matched",
  // canon 3-2 / 3-3, the two P3->P4 exchanges. Same failure as above: named as
  // crossings, absent from the list, so they could not cross. 8-15 now requires
  // written + consumed + allowlisted to close as one unit.
  "p3.witness_capsule_carried",
  "p3.false_quarantine_slip_held"
] as const;

const CAMPAIGN_HANDOFF_ITEM_KEYS = new Set([
  "itm_counterfeit_quarantine_pass"
]);

const CAMPAIGN_PART_IDS = new Set(["P1", "P2", "P3", "P4"]);
const CAMPAIGN_LINEAGE_STAT_KEY_SET = new Set<string>(CAMPAIGN_LINEAGE_STAT_KEYS);
const CAMPAIGN_LINEAGE_FLAG_KEY_SET = new Set<string>(CAMPAIGN_LINEAGE_FLAG_KEYS);

interface CampaignLineageInput {
  previous?: CampaignLineage | null;
  sourcePartId: string;
  endingId?: string | null;
  carryoverKeys: string[];
  stats: Record<string, StatValue>;
  flags: Record<string, FlagValue>;
  createdAt: string;
}

function isRelationshipKey(key: string): boolean {
  return /^(?:trust|reputation|rep)\./u.test(key);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isCampaignPartId(value: unknown): value is string {
  return typeof value === "string" && CAMPAIGN_PART_IDS.has(value);
}

function isAllowedLineageStatKey(key: string): boolean {
  return CAMPAIGN_LINEAGE_STAT_KEY_SET.has(key)
    || /^campaign\.P[1-4]\.ending_id$/u.test(key)
    || /^campaign\.P[1-4]\.axis\.(?:record|rescue|order|debt)$/u.test(key);
}

function isAllowedLineageFlagKey(key: string): boolean {
  return CAMPAIGN_LINEAGE_FLAG_KEY_SET.has(key) || /^campaign\.lineage\.P[1-4]$/u.test(key);
}

function isAllowedRecordFlagKey(key: string): boolean {
  return isAllowedLineageFlagKey(key) || isAllowedLineageStatKey(key) || key === "part1.ending_id";
}

function isAllowedHandoffInventory(value: unknown): value is Record<string, number> {
  return value === undefined || (
    isRecord(value) &&
    Object.entries(value).every(([key, quantity]) =>
      CAMPAIGN_HANDOFF_ITEM_KEYS.has(key) &&
      Number.isSafeInteger(quantity) &&
      Number(quantity) > 0
    )
  );
}

function isCampaignLineage(value: unknown): value is CampaignLineage {
  if (!isRecord(value) || value.schema !== "donggrol.campaign_lineage.v1") return false;
  if (!Array.isArray(value.completed_part_ids) || !value.completed_part_ids.every(isCampaignPartId)) return false;
  if (new Set(value.completed_part_ids).size !== value.completed_part_ids.length) return false;
  if (!isRecord(value.ending_ids) || !Object.entries(value.ending_ids).every(([partId, endingId]) => isCampaignPartId(partId) && typeof endingId === "string" && endingId.length > 0)) return false;
  if (!isRecord(value.stats) || !Object.keys(value.stats).every(isAllowedLineageStatKey)) return false;
  if (!isRecord(value.flags) || !Object.keys(value.flags).every(isAllowedLineageFlagKey)) return false;
  if (!isRecord(value.relationships) || !Object.entries(value.relationships).every(([key, relationship]) => isRelationshipKey(key) && Number.isFinite(Number(relationship)))) return false;
  return typeof value.updated_at === "string" && value.updated_at.length > 0;
}

export function createCampaignLineageSnapshot({
  previous,
  sourcePartId,
  endingId,
  carryoverKeys,
  stats,
  flags,
  createdAt
}: CampaignLineageInput): CampaignLineage {
  const allowedStatKeys = new Set<string>([
    ...CAMPAIGN_LINEAGE_STAT_KEYS,
    ...carryoverKeys.filter(isAllowedLineageStatKey)
  ]);
  const nextStats: Record<string, StatValue> = Object.fromEntries(
    Object.entries(previous?.stats ?? {}).filter(([key]) => isAllowedLineageStatKey(key))
  );
  const nextRelationships: Record<string, number> = Object.fromEntries(
    Object.entries(previous?.relationships ?? {}).filter(([key, value]) => isRelationshipKey(key) && Number.isFinite(Number(value)))
  );
  const nextFlags: Record<string, FlagValue> = Object.fromEntries(
    Object.entries(previous?.flags ?? {}).filter(([key]) => isAllowedLineageFlagKey(key))
  );

  for (const [key, value] of Object.entries(stats)) {
    if (allowedStatKeys.has(key)) nextStats[key] = value;
    if (isRelationshipKey(key) && Number.isFinite(Number(value))) nextRelationships[key] = Number(value);
  }
  for (const key of CAMPAIGN_LINEAGE_FLAG_KEYS) {
    if (Object.prototype.hasOwnProperty.call(flags, key)) nextFlags[key] = flags[key];
  }

  const completedPartIds = [...new Set([...(previous?.completed_part_ids ?? []).filter(isCampaignPartId), sourcePartId])];
  const endingIds = Object.fromEntries(
    Object.entries(previous?.ending_ids ?? {}).filter(([partId, endingId]) => isCampaignPartId(partId) && typeof endingId === "string" && endingId.length > 0)
  );
  if (endingId) endingIds[sourcePartId] = endingId;
  nextFlags[`campaign.lineage.${sourcePartId}`] = true;
  if (endingId) nextStats[`campaign.${sourcePartId}.ending_id`] = endingId;

  return {
    schema: "donggrol.campaign_lineage.v1",
    completed_part_ids: completedPartIds,
    ending_ids: endingIds,
    stats: nextStats,
    flags: nextFlags,
    relationships: nextRelationships,
    updated_at: createdAt
  };
}

function browserStorage(): Storage | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function isCampaignHandoffRecord(value: unknown): value is CampaignHandoffRecord {
  if (!value || typeof value !== "object") {
    return false;
  }

  const record = value as Partial<CampaignHandoffRecord>;
  return (
    record.schema === "donggrol.campaign_handoff.v1" &&
    typeof record.record_id === "string" &&
    typeof record.source_part_id === "string" &&
    typeof record.source_chapter_id === "string" &&
    typeof record.target_part_id === "string" &&
    typeof record.target_chapter_id === "string" &&
    Array.isArray(record.carryover_keys) &&
    record.carryover_keys.every((key) => typeof key === "string" && isAllowedLineageStatKey(key)) &&
    new Set(record.carryover_keys).size === record.carryover_keys.length &&
    isRecord(record.stats) &&
    Object.keys(record.stats).every((key) => isAllowedLineageStatKey(key) || isRelationshipKey(key)) &&
    isRecord(record.flags) &&
    Object.keys(record.flags).every(isAllowedRecordFlagKey) &&
    isAllowedHandoffInventory(record.inventory) &&
    (record.campaign_lineage === undefined || record.campaign_lineage === null || isCampaignLineage(record.campaign_lineage))
  );
}

export function createCampaignHandoffRecord(
  content: GameContentPack,
  runtime: RuntimeSnapshot,
  sourcePartId: string
): CampaignHandoffRecord | null {
  const outcome = runtime.chapter_outcome;
  const targetChapterId = outcome?.next_chapter_id;
  if (!outcome?.campaign_complete || !targetChapterId) {
    return null;
  }

  const targetPartId = campaignPartIdForChapter(targetChapterId);
  if (!targetPartId || targetPartId === sourcePartId) {
    return null;
  }

  const sourceChapter = content.chapters[runtime.current_chapter_id];
  const carryoverKeys = [...new Set(sourceChapter?.carryover_keys ?? [])];
  const currentStats = Object.fromEntries(
    carryoverKeys
      .filter((key) => Object.prototype.hasOwnProperty.call(runtime.stats, key))
      .map((key) => [key, runtime.stats[key]])
  );
  const currentFlags = Object.fromEntries(
    carryoverKeys
      .filter((key) => Object.prototype.hasOwnProperty.call(runtime.flags, key))
      .map((key) => [key, runtime.flags[key]])
  );
  const createdAt = new Date().toISOString();
  const lineage = createCampaignLineageSnapshot({
    previous: runtime.campaign_lineage,
    sourcePartId,
    endingId: outcome.ending_id ?? null,
    carryoverKeys,
    stats: runtime.stats,
    flags: runtime.flags,
    createdAt
  });
  const stats = { ...lineage.stats, ...lineage.relationships, ...currentStats };
  const flags = { ...lineage.flags, ...currentFlags };
  const inventory = Object.fromEntries(
    Object.entries(runtime.inventory.quantities)
      .filter(([key, quantity]) => CAMPAIGN_HANDOFF_ITEM_KEYS.has(key) && Number(quantity) > 0)
      .map(([key, quantity]) => [key, Number(quantity)])
  );

  return {
    schema: "donggrol.campaign_handoff.v1",
    record_id: `${sourcePartId}:${runtime.current_chapter_id}:${runtime.run_seed}:${outcome.ending_id ?? "chapter"}`,
    source_part_id: sourcePartId,
    source_chapter_id: runtime.current_chapter_id,
    target_part_id: targetPartId,
    target_chapter_id: targetChapterId,
    ending_id: outcome.ending_id ?? null,
    carryover_keys: carryoverKeys,
    stats,
    flags,
    inventory,
    part1_carry_flags: runtime.part1_carry_flags,
    campaign_lineage: lineage,
    created_at: createdAt
  };
}

export function applyCampaignHandoffRecord(
  runtime: RuntimeSnapshot,
  targetPartId: string,
  record: CampaignHandoffRecord | null
): RuntimeSnapshot {
  if (!record || record.target_part_id !== targetPartId) {
    return runtime;
  }

  if (runtime.flags["campaign.handoff.record_id"] === record.record_id) {
    return runtime;
  }

  const nextRuntime = structuredClone(runtime);
  const lineage = record.campaign_lineage ?? null;
  const mergedStats = {
    ...nextRuntime.stats,
    ...(lineage?.stats ?? {}),
    ...(lineage?.relationships ?? {}),
    ...record.stats
  };
  nextRuntime.stats = {
    ...mergedStats,
    ...derivePartReputationInitialStats(targetPartId, mergedStats)
  };
  nextRuntime.flags = {
    ...nextRuntime.flags,
    ...(lineage?.flags ?? {}),
    ...record.flags,
    "campaign.handoff.applied": true,
    "campaign.handoff.record_id": record.record_id,
    "campaign.handoff.source_part": record.source_part_id,
    "campaign.handoff.source_chapter": record.source_chapter_id,
    "campaign.handoff.created_at": record.created_at
  };
  if (record.inventory) {
    nextRuntime.inventory.quantities = {
      ...nextRuntime.inventory.quantities,
      ...record.inventory
    };
  }
  if (record.ending_id) {
    nextRuntime.flags["campaign.handoff.ending_id"] = record.ending_id;
  }
  if (record.part1_carry_flags) {
    nextRuntime.part1_carry_flags = record.part1_carry_flags;
  }
  if (lineage) {
    nextRuntime.campaign_lineage = structuredClone(lineage);
    for (const [partId, endingId] of Object.entries(lineage.ending_ids)) {
      nextRuntime.stats[`campaign.${partId}.ending_id`] = endingId;
      nextRuntime.flags[`campaign.lineage.${partId}`] = true;
    }
  }
  return nextRuntime;
}

export function persistCampaignHandoff(
  content: GameContentPack,
  runtime: RuntimeSnapshot,
  sourcePartId: string
): boolean {
  const record = createCampaignHandoffRecord(content, runtime, sourcePartId);
  if (!record) {
    return false;
  }

  return persistCampaignHandoffRecord(record);
}

export function persistCampaignHandoffRecord(record: CampaignHandoffRecord): boolean {
  const storage = browserStorage();
  if (!storage) {
    return false;
  }

  try {
    storage.setItem(CAMPAIGN_HANDOFF_STORAGE_KEY, JSON.stringify(record));
    return true;
  } catch {
    return false;
  }
}

export function hydrateCampaignHandoff(runtime: RuntimeSnapshot, targetPartId: string): RuntimeSnapshot {
  const storage = browserStorage();
  if (!storage) {
    return runtime;
  }

  try {
    const raw = storage.getItem(CAMPAIGN_HANDOFF_STORAGE_KEY);
    if (!raw) {
      return runtime;
    }
    const parsed: unknown = JSON.parse(raw);
    return applyCampaignHandoffRecord(runtime, targetPartId, isCampaignHandoffRecord(parsed) ? parsed : null);
  } catch {
    return runtime;
  }
}
