import type { EvidenceArchiveEntry, EvidenceArchiveSource, InventoryItem } from "../types/game";

export interface EvidenceArchiveAuthorityEntry {
  itemId: string;
  objectiveIds: string[];
  questTrackIds: string[];
  sources: EvidenceArchiveSource[];
}

const choiceSources = (chapterId: string, eventId: string, choiceIds: string[]): EvidenceArchiveSource[] => choiceIds.map((choiceId) => ({ chapterId, eventId, choiceId, effectPath: "choice.effects" }));
const victorySource = (chapterId: string, eventId: string): EvidenceArchiveSource => ({ chapterId, eventId, choiceId: null, effectPath: "combat.victory_effects" });

export const EVIDENCE_ARCHIVE_AUTHORITY: readonly EvidenceArchiveAuthorityEntry[] = [
  { itemId: "itm_arkp_access_key", objectiveIds: ["obj_ch05_01"], questTrackIds: ["qt_ch05_main"], sources: choiceSources("CH05", "EV_CH05_KIM_ARA", ["ch05_ara_first"]) },
  { itemId: "itm_broadcast_log", objectiveIds: ["obj_ch01_02"], questTrackIds: ["qt_ch01_main"], sources: [...choiceSources("CH01", "EV_CH01_ARCHIVE_DECISION", ["ch01_archive_open"]), victorySource("CH01", "EV_CH01_BOSS_BROADCAST")] },
  { itemId: "itm_counterfeit_quarantine_pass", objectiveIds: [], questTrackIds: [], sources: choiceSources("CH02", "EV_CH02_BLACKMARKET", ["ch02_market_trade"]) },
  { itemId: "itm_data_key_fragment", objectiveIds: [], questTrackIds: [], sources: [victorySource("CH03", "EV_CH03_BOSS_GARDEN")] },
  { itemId: "itm_dokdo_signal_auth", objectiveIds: ["obj_ch05_03"], questTrackIds: ["qt_ch05_main"], sources: choiceSources("CH05", "EV_CH05_DATA_ACCESS", ["ch05_data_record", "ch05_data_limited", "ch05_data_broadcast"]) },
  { itemId: "itm_highcap_capacitor", objectiveIds: ["obj_ch03_01"], questTrackIds: ["qt_ch03_main"], sources: choiceSources("CH03", "EV_CH03_UPPER_NEGOTIATION", ["ch03_upper_side", "ch03_lower_side", "ch03_negotiate_both"]) },
  { itemId: "itm_news_opening_tape", objectiveIds: [], questTrackIds: ["qt_ch01_side_access"], sources: choiceSources("CH01", "EV_CH01_ROOFTOP_SIGNAL", ["ch01_signal_keep_broadcast"]) },
  { itemId: "itm_relay_lens", objectiveIds: ["obj_ch03_02"], questTrackIds: ["qt_ch03_main"], sources: [victorySource("CH03", "EV_CH03_BOSS_GARDEN")] },
  { itemId: "itm_river_relay_battery", objectiveIds: ["obj_ch02_01"], questTrackIds: ["qt_ch02_main"], sources: choiceSources("CH02", "EV_CH02_COLD_STORAGE", ["ch02_cold_on", "ch02_cold_off"]) },
  { itemId: "itm_shortwave_amplifier", objectiveIds: ["obj_ch01_01"], questTrackIds: ["qt_ch01_main"], sources: choiceSources("CH01", "EV_CH01_ROOFTOP_SIGNAL", ["ch01_signal_keep_broadcast", "ch01_signal_cut_broadcast"]) },
  { itemId: "itm_southern_corridor_data", objectiveIds: ["obj_ch05_02"], questTrackIds: ["qt_ch05_main"], sources: choiceSources("CH05", "EV_CH05_DATA_ACCESS", ["ch05_data_record", "ch05_data_limited", "ch05_data_broadcast"]) },
  { itemId: "itm_waterway_map", objectiveIds: ["obj_ch02_02"], questTrackIds: ["qt_ch02_main"], sources: choiceSources("CH02", "EV_CH02_PIER_BARGAIN", ["ch02_pier_boat", "ch02_pier_land"]) },
] as const;

const AUTHORITY_BY_ITEM = new Map(EVIDENCE_ARCHIVE_AUTHORITY.map((entry) => [entry.itemId, entry]));
const sourceKey = (source: EvidenceArchiveSource): string => [source.chapterId ?? "", source.eventId ?? "", source.choiceId ?? "", source.effectPath].join("|");

export function isEvidenceArchiveItem(itemId: string): boolean {
  return AUTHORITY_BY_ITEM.has(itemId.replace(/^item:/u, ""));
}

export function isAllowedEvidenceSource(itemId: string, source: EvidenceArchiveSource): boolean {
  if (source.effectPath === "legacy_inventory_migration") return source.chapterId === null && source.eventId === null && source.choiceId === null;
  return AUTHORITY_BY_ITEM.get(itemId)?.sources.some((candidate) => sourceKey(candidate) === sourceKey(source)) ?? false;
}

export function recordEvidenceAcquisition(archive: Record<string, EvidenceArchiveEntry>, itemId: string, quantity: number, source: EvidenceArchiveSource, elapsedHours: number): Record<string, EvidenceArchiveEntry> {
  const normalizedItemId = itemId.replace(/^item:/u, "");
  const numericQuantity = Number(quantity);
  const safeQuantity = Math.floor(numericQuantity);
  if (!Number.isFinite(numericQuantity) || !isEvidenceArchiveItem(normalizedItemId) || safeQuantity < 1 || !isAllowedEvidenceSource(normalizedItemId, source)) return archive;
  const existing = archive[normalizedItemId];
  const sources = existing?.sources.some((candidate) => sourceKey(candidate) === sourceKey(source)) ? existing.sources : [...(existing?.sources ?? []), source];
  return {
    ...archive,
    [normalizedItemId]: existing
      ? { ...existing, quantityAcquired: existing.quantityAcquired + safeQuantity, sources }
      : { itemId: normalizedItemId, firstDiscoveredChapterId: source.chapterId, firstDiscoveredAt: Math.max(0, Number(elapsedHours) || 0), quantityAcquired: safeQuantity, sources, read: false },
  };
}

export function markEvidenceArchiveRead(archive: Record<string, EvidenceArchiveEntry>, itemId: string): Record<string, EvidenceArchiveEntry> {
  const existing = archive[itemId];
  return !existing || existing.read ? archive : { ...archive, [itemId]: { ...existing, read: true } };
}

export function migrateHeldEvidenceArchive(inventory: readonly InventoryItem[], elapsedHours: number): Record<string, EvidenceArchiveEntry> {
  let archive: Record<string, EvidenceArchiveEntry> = {};
  for (const entry of inventory) archive = recordEvidenceAcquisition(archive, entry.item_id, Number(entry.quantity), { chapterId: null, eventId: null, choiceId: null, effectPath: "legacy_inventory_migration" }, elapsedHours);
  return archive;
}

export function normalizeEvidenceArchive(raw: unknown): Record<string, EvidenceArchiveEntry> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const normalized: Record<string, EvidenceArchiveEntry> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!isEvidenceArchiveItem(key) || !value || typeof value !== "object" || Array.isArray(value)) continue;
    const candidate = value as Partial<EvidenceArchiveEntry>;
    const numericQuantity = Number(candidate.quantityAcquired);
    const quantity = Math.floor(numericQuantity);
    if (!Number.isFinite(numericQuantity) || candidate.itemId !== key || quantity < 1) continue;
    const sources = Array.isArray(candidate.sources) ? candidate.sources.filter((source): source is EvidenceArchiveSource => Boolean(source && typeof source === "object" && isAllowedEvidenceSource(key, source as EvidenceArchiveSource))) : [];
    const dedupedSources = [...new Map(sources.map((source) => [sourceKey(source), source])).values()];
    if (dedupedSources.length === 0) continue;
    normalized[key] = { itemId: key, firstDiscoveredChapterId: typeof candidate.firstDiscoveredChapterId === "string" ? candidate.firstDiscoveredChapterId : dedupedSources[0].chapterId, firstDiscoveredAt: Math.max(0, Number(candidate.firstDiscoveredAt) || 0), quantityAcquired: quantity, sources: dedupedSources, read: candidate.read === true };
  }
  return normalized;
}
