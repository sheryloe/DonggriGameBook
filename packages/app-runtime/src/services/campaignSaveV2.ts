import type {
  CampaignPartProgress,
  CampaignSaveLineage,
  CampaignSaveLoadResult,
  CampaignSaveV2,
  P4EndingId,
  StorageLike
} from "../types/campaignSaveV2";
import { P4_ENDING_IDS } from "../types/campaignSaveV2";
import type { CampaignPartId } from "../types/partCatalog";
import { CAMPAIGN_PART_IDS, deriveUnlockedPartIds, isCampaignPartId } from "./partCatalog";

export const CAMPAIGN_SAVE_V2_STORAGE_KEY = "donggrol:campaign-save:v2";
export const CAMPAIGN_SAVE_V2_LAST_VALID_KEY = "donggrol:campaign-save:v2:last-valid";
export const LEGACY_HANDOFF_STORAGE_KEY = "donggrol:campaign-handoff:v1";

const PART_END_CHAPTERS: Record<CampaignPartId, string> = {
  P1: "CH05",
  P2: "CH10",
  P3: "CH15",
  P4: "CH20"
};

const LEGACY_RUNTIME_KEYS: Record<CampaignPartId, string> = {
  P1: "donggrolgamebook:donggrolgamebook-p1:main:runtime-v3",
  P2: "donggrolgamebook:donggrolgamebook-p2:main:runtime-v3",
  P3: "donggrolgamebook:donggrolgamebook-p3:main:runtime-v3",
  P4: "donggrolgamebook:donggrolgamebook-p4:main:runtime-v3"
};

const ALLOWED_LINEAGE_STAT_KEYS = new Set([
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
  "campaign.P1.axis.record",
  "campaign.P1.axis.rescue",
  "campaign.P1.axis.order",
  "campaign.P1.axis.debt"
]);
const ALLOWED_LINEAGE_FLAG_KEYS = new Set([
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
  "p2.family_stub_matched",
  "p3.witness_capsule_carried",
  "p3.false_quarantine_slip_held"
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isPrimitive(value: unknown): value is string | number | boolean | null {
  return value === null || ["string", "number", "boolean"].includes(typeof value);
}

function isP4EndingId(value: unknown): value is P4EndingId {
  return typeof value === "string" && P4_ENDING_IDS.includes(value as P4EndingId);
}

function isEndingIdForPart(value: unknown, partId: CampaignPartId): value is string {
  if (partId === "P4") return isP4EndingId(value);
  return typeof value === "string" && new RegExp(`^${partId}_END_[A-Z0-9_]+$`, "u").test(value);
}

function isAllowedStatKey(key: string): boolean {
  return ALLOWED_LINEAGE_STAT_KEYS.has(key) || /^campaign\.P[1-4]\.ending_id$/u.test(key);
}

function isAllowedFlagKey(key: string): boolean {
  return ALLOWED_LINEAGE_FLAG_KEYS.has(key) || /^campaign\.lineage\.P[1-4]$/u.test(key);
}

function isRelationshipKey(key: string): boolean {
  return /^(?:trust|reputation|rep)\./u.test(key);
}

function hasExactPartOrder(partIds: unknown, allowPrefix: boolean): partIds is CampaignPartId[] {
  if (!Array.isArray(partIds) || !partIds.every(isCampaignPartId)) return false;
  if (new Set(partIds).size !== partIds.length) return false;
  if (!allowPrefix && partIds.length !== CAMPAIGN_PART_IDS.length) return false;
  return partIds.every((partId, index) => CAMPAIGN_PART_IDS[index] === partId);
}

function isLineage(value: unknown): value is CampaignSaveLineage {
  if (!isRecord(value)) return false;
  if (!hasExactPartOrder(value.completed_part_ids, true)) return false;
  if (!isRecord(value.ending_ids)) return false;
  if (!Object.entries(value.ending_ids).every(([partId, endingId]) => isCampaignPartId(partId) && isEndingIdForPart(endingId, partId))) {
    return false;
  }
  if (!isRecord(value.stats) || !Object.entries(value.stats).every(([key, entry]) => isAllowedStatKey(key) && isPrimitive(entry))) {
    return false;
  }
  if (!isRecord(value.flags) || !Object.entries(value.flags).every(([key, entry]) => isAllowedFlagKey(key) && isPrimitive(entry))) {
    return false;
  }
  return (
    isRecord(value.relationships) &&
    Object.entries(value.relationships).every(
      ([key, entry]) => isRelationshipKey(key) && typeof entry === "number" && Number.isFinite(entry)
    )
  );
}

function isPartProgress(value: unknown, partId: CampaignPartId): value is CampaignPartProgress {
  if (!isRecord(value)) return false;
  return (
    value.part_id === partId &&
    ["not_started", "in_progress", "completed"].includes(String(value.status)) &&
    (value.last_chapter_id === null || (typeof value.last_chapter_id === "string" && /^CH(?:0[1-9]|1[0-9]|20)$/u.test(value.last_chapter_id))) &&
    (value.ending_id === null || isEndingIdForPart(value.ending_id, partId)) &&
    typeof value.updated_at === "string" &&
    value.updated_at.length > 0
  );
}

export function isCampaignSaveV2(value: unknown): value is CampaignSaveV2 {
  if (!isRecord(value)) return false;
  const completedPartIds = value.completed_part_ids;
  const unlockedPartIds = value.unlocked_part_ids;
  const partProgress = value.part_progress;
  if (!hasExactPartOrder(completedPartIds, true) || !hasExactPartOrder(unlockedPartIds, true)) {
    return false;
  }
  if (!isCampaignPartId(value.active_part_id) || !isRecord(partProgress) || !isLineage(value.lineage)) {
    return false;
  }
  if (!Array.isArray(value.p4_ending_ids) || !value.p4_ending_ids.every(isP4EndingId) || new Set(value.p4_ending_ids).size !== value.p4_ending_ids.length) {
    return false;
  }

  const derivedUnlocked = deriveUnlockedPartIds(completedPartIds);
  const progressValid = CAMPAIGN_PART_IDS.every((partId) => isPartProgress(partProgress[partId], partId));
  const completionStateMatches = CAMPAIGN_PART_IDS.every((partId) => {
    const progress = partProgress[partId] as CampaignPartProgress;
    return completedPartIds.includes(partId) ? progress.status === "completed" : progress.status !== "completed";
  });
  const p4Progress = partProgress.P4 as CampaignPartProgress;
  const p4EndingStateMatches =
    value.p4_ending_ids.length === 0 ||
    (
      completedPartIds.includes("P4") &&
      value.current_p4_ending_id === p4Progress.ending_id &&
      value.current_p4_ending_id !== null
    );

  return (
    value.schema === "donggrol.campaign_save.v2" &&
    Number.isSafeInteger(value.revision) &&
    Number(value.revision) >= 1 &&
    typeof value.save_id === "string" &&
    value.save_id.length > 0 &&
    JSON.stringify(unlockedPartIds) === JSON.stringify(derivedUnlocked) &&
    unlockedPartIds.includes(value.active_part_id) &&
    progressValid &&
    completionStateMatches &&
    p4EndingStateMatches &&
    value.lineage.completed_part_ids.join("|") === completedPartIds.join("|") &&
    (value.current_p4_ending_id === null || isP4EndingId(value.current_p4_ending_id)) &&
    (value.current_p4_ending_id === null || value.p4_ending_ids.includes(value.current_p4_ending_id)) &&
    ["none", "campaign_handoff_v1", "runtime_v3"].includes(String(value.migrated_from)) &&
    typeof value.created_at === "string" &&
    value.created_at.length > 0 &&
    typeof value.updated_at === "string" &&
    value.updated_at.length > 0
  );
}

function emptyProgress(partId: CampaignPartId, now: string): CampaignPartProgress {
  return {
    part_id: partId,
    status: partId === "P1" ? "in_progress" : "not_started",
    last_chapter_id: null,
    ending_id: null,
    updated_at: now
  };
}

export function createInitialCampaignSaveV2(now = new Date().toISOString()): CampaignSaveV2 {
  return {
    schema: "donggrol.campaign_save.v2",
    revision: 1,
    save_id: `campaign-${now}`,
    active_part_id: "P1",
    unlocked_part_ids: ["P1"],
    completed_part_ids: [],
    part_progress: Object.fromEntries(
      CAMPAIGN_PART_IDS.map((partId) => [partId, emptyProgress(partId, now)])
    ) as Record<CampaignPartId, CampaignPartProgress>,
    lineage: {
      completed_part_ids: [],
      ending_ids: {},
      stats: {},
      flags: {},
      relationships: {}
    },
    p4_ending_ids: [],
    current_p4_ending_id: null,
    created_at: now,
    updated_at: now,
    migrated_from: "none"
  };
}

export function completeCampaignPart(
  input: CampaignSaveV2,
  partId: CampaignPartId,
  endingId: string | null,
  now = new Date().toISOString()
): CampaignSaveV2 {
  if (!isCampaignSaveV2(input) || !input.unlocked_part_ids.includes(partId)) return input;
  if (endingId !== null && !isEndingIdForPart(endingId, partId)) return input;
  if (input.completed_part_ids.includes(partId)) {
    if (partId !== "P4" || !endingId || !isP4EndingId(endingId) || input.p4_ending_ids.includes(endingId)) {
      return input;
    }
    const replay = structuredClone(input);
    replay.revision += 1;
    replay.updated_at = now;
    replay.p4_ending_ids = [...replay.p4_ending_ids, endingId];
    replay.current_p4_ending_id = endingId;
    replay.lineage.ending_ids.P4 = endingId;
    replay.lineage.stats["campaign.P4.ending_id"] = endingId;
    replay.part_progress.P4 = {
      ...replay.part_progress.P4,
      ending_id: endingId,
      updated_at: now
    };
    return replay;
  }

  const partIndex = CAMPAIGN_PART_IDS.indexOf(partId);
  const precedingParts = CAMPAIGN_PART_IDS.slice(0, partIndex);
  if (!precedingParts.every((candidate) => input.completed_part_ids.includes(candidate))) return input;

  const completedPartIds = CAMPAIGN_PART_IDS.slice(0, partIndex + 1);
  const unlockedPartIds = deriveUnlockedPartIds(completedPartIds);
  const nextPartId = CAMPAIGN_PART_IDS[partIndex + 1] ?? partId;
  const next = structuredClone(input);
  next.revision += 1;
  next.completed_part_ids = [...completedPartIds];
  next.unlocked_part_ids = unlockedPartIds;
  next.active_part_id = nextPartId;
  next.updated_at = now;
  next.part_progress[partId] = {
    part_id: partId,
    status: "completed",
    last_chapter_id: PART_END_CHAPTERS[partId],
    ending_id: endingId,
    updated_at: now
  };
  if (nextPartId !== partId) {
    next.part_progress[nextPartId] = {
      ...next.part_progress[nextPartId],
      status: "in_progress",
      updated_at: now
    };
  }
  next.lineage.completed_part_ids = [...completedPartIds];
  if (endingId) next.lineage.ending_ids[partId] = endingId;
  next.lineage.flags[`campaign.lineage.${partId}`] = true;
  if (endingId) next.lineage.stats[`campaign.${partId}.ending_id`] = endingId;
  if (partId === "P4" && endingId && isP4EndingId(endingId)) {
    next.p4_ending_ids = [...new Set([...next.p4_ending_ids, endingId])];
    next.current_p4_ending_id = endingId;
  }
  return next;
}

function parseJson(raw: string | null): unknown {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

function parseLegacyLineage(value: unknown): CampaignSaveLineage | null {
  if (!isRecord(value) || value.schema !== "donggrol.campaign_lineage.v1") return null;
  const normalized = {
    completed_part_ids: value.completed_part_ids,
    ending_ids: value.ending_ids,
    stats: value.stats,
    flags: value.flags,
    relationships: value.relationships
  };
  return isLineage(normalized) ? normalized : null;
}

function migrateLegacyHandoff(raw: unknown, now: string): CampaignSaveV2 | null {
  if (!isRecord(raw) || raw.schema !== "donggrol.campaign_handoff.v1") return null;
  if (!isCampaignPartId(raw.source_part_id) || !isCampaignPartId(raw.target_part_id)) return null;
  const sourceIndex = CAMPAIGN_PART_IDS.indexOf(raw.source_part_id);
  if (sourceIndex >= CAMPAIGN_PART_IDS.length - 1 || CAMPAIGN_PART_IDS[sourceIndex + 1] !== raw.target_part_id) return null;
  if (raw.source_chapter_id !== PART_END_CHAPTERS[raw.source_part_id]) return null;
  const lineage = parseLegacyLineage(raw.campaign_lineage);
  if (!lineage || !lineage.completed_part_ids.includes(raw.source_part_id)) return null;

  let save = createInitialCampaignSaveV2(now);
  for (const partId of lineage.completed_part_ids) {
    save = completeCampaignPart(save, partId, lineage.ending_ids[partId] ?? null, now);
  }
  if (save.completed_part_ids.length !== lineage.completed_part_ids.length) return null;
  save.lineage = structuredClone(lineage);
  save.unlocked_part_ids = deriveUnlockedPartIds(save.completed_part_ids);
  save.active_part_id = raw.target_part_id;
  save.migrated_from = "campaign_handoff_v1";
  return isCampaignSaveV2(save) ? save : null;
}

function readCompletedLegacyRuntime(raw: unknown, partId: CampaignPartId): string | null | undefined {
  if (!isRecord(raw) || !isRecord(raw.state) || !isRecord(raw.state.runtime)) return undefined;
  const runtime = raw.state.runtime;
  if (runtime.current_chapter_id !== PART_END_CHAPTERS[partId] || !isRecord(runtime.chapter_outcome)) return undefined;
  if (runtime.chapter_outcome.campaign_complete !== true) return undefined;
  const endingId = runtime.chapter_outcome.ending_id;
  if (endingId === null || endingId === undefined) return null;
  return isEndingIdForPart(endingId, partId) ? endingId : undefined;
}

export function migrateLegacyCampaignSave(
  storage: Pick<StorageLike, "getItem">,
  now = new Date().toISOString()
): CampaignSaveV2 | null {
  const handoffRaw = storage.getItem(LEGACY_HANDOFF_STORAGE_KEY);
  let save: CampaignSaveV2 | null = null;
  if (handoffRaw !== null) {
    save = migrateLegacyHandoff(parseJson(handoffRaw), now);
    if (!save) return null;
  }

  let runtimeMigrated = false;
  let next = save ?? createInitialCampaignSaveV2(now);
  for (const partId of CAMPAIGN_PART_IDS) {
    const raw = storage.getItem(LEGACY_RUNTIME_KEYS[partId]);
    if (raw === null) {
      if (!next.completed_part_ids.includes(partId)) break;
      continue;
    }
    const endingId = readCompletedLegacyRuntime(parseJson(raw), partId);
    if (endingId === undefined) {
      if (next.completed_part_ids.includes(partId)) continue;
      return null;
    }
    next = completeCampaignPart(next, partId, endingId, now);
    runtimeMigrated = true;
  }

  if (!save && !runtimeMigrated) return null;
  if (runtimeMigrated) next.migrated_from = "runtime_v3";
  return isCampaignSaveV2(next) ? next : null;
}

export function persistCampaignSaveV2(storage: StorageLike, save: CampaignSaveV2): boolean {
  if (!isCampaignSaveV2(save)) return false;
  try {
    const previous = parseJson(storage.getItem(CAMPAIGN_SAVE_V2_STORAGE_KEY));
    if (isCampaignSaveV2(previous)) {
      storage.setItem(CAMPAIGN_SAVE_V2_LAST_VALID_KEY, JSON.stringify(previous));
    }
    storage.setItem(CAMPAIGN_SAVE_V2_STORAGE_KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}

export function loadCampaignSaveV2(
  storage: StorageLike,
  now = new Date().toISOString()
): CampaignSaveLoadResult {
  const warnings: string[] = [];
  const active = parseJson(storage.getItem(CAMPAIGN_SAVE_V2_STORAGE_KEY));
  if (isCampaignSaveV2(active)) return { save: active, source: "active_v2", warnings };
  if (active !== null) warnings.push("active_v2_invalid");

  const lastValid = parseJson(storage.getItem(CAMPAIGN_SAVE_V2_LAST_VALID_KEY));
  if (isCampaignSaveV2(lastValid)) {
    warnings.push("restored_last_valid_v2");
    return { save: lastValid, source: "last_valid_v2", warnings };
  }
  if (lastValid !== null) warnings.push("last_valid_v2_invalid");

  const migrated = migrateLegacyCampaignSave(storage, now);
  if (migrated) {
    persistCampaignSaveV2(storage, migrated);
    return { save: migrated, source: "legacy_migration", warnings };
  }

  const save = createInitialCampaignSaveV2(now);
  persistCampaignSaveV2(storage, save);
  return { save, source: "new", warnings };
}

export function synchronizeCampaignSaveV2FromLegacy(
  storage: StorageLike,
  now = new Date().toISOString()
): CampaignSaveLoadResult {
  const current = loadCampaignSaveV2(storage, now);
  const migrated = migrateLegacyCampaignSave(storage, now);
  if (!migrated || migrated.completed_part_ids.length <= current.save.completed_part_ids.length) return current;
  const upgraded: CampaignSaveV2 = {
    ...migrated,
    save_id: current.save.save_id,
    revision: current.save.revision + 1,
    created_at: current.save.created_at,
    updated_at: now,
    p4_ending_ids: [...new Set([...current.save.p4_ending_ids, ...migrated.p4_ending_ids])],
    current_p4_ending_id: migrated.current_p4_ending_id ?? current.save.current_p4_ending_id
  };
  persistCampaignSaveV2(storage, upgraded);
  return { save: upgraded, source: "legacy_migration", warnings: current.warnings };
}
