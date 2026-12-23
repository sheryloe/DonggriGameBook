export const TOSS_SURFACE_EVENT_NAME = "donggrol:toss-surface-state" as const;
export const TOSS_SURFACE_SCHEMA = "donggrol.toss_surface_state.v1" as const;
export const TOSS_AD_DIAGNOSTIC_EVENT = "donggrol:toss-ad-diagnostic" as const;
export const TOSS_AD_TEST_BANNER_ID = "ait-ad-test-banner-id" as const;
export const TOSS_AD_MIN_VERSION = "5.241.0" as const;
export const TOSS_RELEASE_MANIFEST_SCHEMA = "donggrol.toss_release_manifest.v1" as const;
export const TOSS_TECHNICAL_BUILD_MANIFEST_SCHEMA = "donggrol.toss_technical_build_manifest.v1" as const;

export const CAMPAIGN_PART_IDS = ["P1", "P2", "P3", "P4"] as const;
export type TossPartId = (typeof CAMPAIGN_PART_IDS)[number];

export type TossBannerState =
  | "unsupported"
  | "idle"
  | "initializing"
  | "ready"
  | "attached"
  | "no_fill"
  | "failed";

export interface TossSurfaceStateDetail {
  schema: typeof TOSS_SURFACE_SCHEMA;
  part_id: string;
  chapter_id: string | null;
  screen: string;
  phase: string;
  checkpoint_id: string;
  is_loading: boolean;
  is_cutscene: boolean;
  is_combat_critical: boolean;
  is_ad_blackout: boolean;
  has_blocking_modal: boolean;
  ad_eligible: boolean;
}

export type TossAdMode = "disabled" | "test" | "production";

export interface TossAdConfig {
  mode: TossAdMode;
  enabled: boolean;
  adGroupId: string | null;
  error: "invalid_mode" | "production_id_missing" | "production_id_is_test" | null;
}

export interface TossAdDiagnostic {
  schema: "donggrol.toss_ad_diagnostic.v1";
  at: string;
  state: TossBannerState;
  event: string;
  part_id: TossPartId | null;
  checkpoint_id: string | null;
  technical_only: true;
  score_delta: 0;
}

const STABLE_AD_SCREENS = new Set([
  "catalog",
  "world_map",
  "safehouse",
  "loot_resolution",
  "result_summary",
  "ending_gallery"
]);

const SURFACE_KEYS = new Set([
  "schema",
  "part_id",
  "chapter_id",
  "screen",
  "phase",
  "checkpoint_id",
  "is_loading",
  "is_cutscene",
  "is_combat_critical",
  "is_ad_blackout",
  "has_blocking_modal",
  "ad_eligible"
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isTossPartId(value: unknown): value is TossPartId {
  return typeof value === "string" && CAMPAIGN_PART_IDS.includes(value as TossPartId);
}

export function isTossSurfaceStateDetail(value: unknown): value is TossSurfaceStateDetail {
  if (!isRecord(value) || Object.keys(value).some((key) => !SURFACE_KEYS.has(key))) {
    return false;
  }

  return (
    value.schema === TOSS_SURFACE_SCHEMA &&
    typeof value.part_id === "string" &&
    (value.chapter_id === null || typeof value.chapter_id === "string") &&
    typeof value.screen === "string" &&
    value.screen.length > 0 &&
    typeof value.phase === "string" &&
    value.phase.length > 0 &&
    typeof value.checkpoint_id === "string" &&
    value.checkpoint_id.length > 0 &&
    typeof value.is_loading === "boolean" &&
    typeof value.is_cutscene === "boolean" &&
    typeof value.is_combat_critical === "boolean" &&
    typeof value.is_ad_blackout === "boolean" &&
    typeof value.has_blocking_modal === "boolean" &&
    typeof value.ad_eligible === "boolean"
  );
}

export function isSurfaceAdEligible(
  value: unknown,
  expectedPartId: TossPartId | null
): value is TossSurfaceStateDetail {
  if (!isTossSurfaceStateDetail(value)) return false;
  if (expectedPartId !== null && value.part_id !== expectedPartId) return false;

  return (
    value.ad_eligible &&
    STABLE_AD_SCREENS.has(value.screen) &&
    !value.is_loading &&
    !value.is_cutscene &&
    !value.is_combat_critical &&
    !value.is_ad_blackout &&
    !value.has_blocking_modal
  );
}

export function isBannerRailVisible(state: TossBannerState): boolean {
  return state === "attached";
}

export function resolveTossAdConfig(modeValue: unknown, productionIdValue: unknown): TossAdConfig {
  const mode = typeof modeValue === "string" ? modeValue.trim().toLowerCase() : "disabled";
  const productionId = typeof productionIdValue === "string" ? productionIdValue.trim() : "";

  if (mode === "disabled" || mode.length === 0) {
    return { mode: "disabled", enabled: false, adGroupId: null, error: null };
  }
  if (mode === "test") {
    return { mode: "test", enabled: true, adGroupId: TOSS_AD_TEST_BANNER_ID, error: null };
  }
  if (mode !== "production") {
    return { mode: "disabled", enabled: false, adGroupId: null, error: "invalid_mode" };
  }
  if (!productionId) {
    return { mode: "production", enabled: false, adGroupId: null, error: "production_id_missing" };
  }
  if (productionId === TOSS_AD_TEST_BANNER_ID) {
    return { mode: "production", enabled: false, adGroupId: null, error: "production_id_is_test" };
  }
  return { mode: "production", enabled: true, adGroupId: productionId, error: null };
}

export function parseReleasedPartIds(value: unknown): ReadonlySet<TossPartId> {
  const requested =
    typeof value === "string"
      ? value
          .split(",")
          .map((item) => item.trim().toUpperCase())
          .filter(isTossPartId)
      : [];
  const requestedSet = new Set<TossPartId>(requested);
  const cumulative = new Set<TossPartId>();

  for (const partId of CAMPAIGN_PART_IDS) {
    if (!requestedSet.has(partId)) break;
    cumulative.add(partId);
  }

  return cumulative;
}

export function recordTossAdDiagnostic(
  state: TossBannerState,
  event: string,
  partId: TossPartId | null,
  checkpointId: string | null
): void {
  if (typeof window === "undefined") return;
  const detail: TossAdDiagnostic = {
    schema: "donggrol.toss_ad_diagnostic.v1",
    at: new Date().toISOString(),
    state,
    event,
    part_id: partId,
    checkpoint_id: checkpointId,
    technical_only: true,
    score_delta: 0
  };
  window.dispatchEvent(new CustomEvent<TossAdDiagnostic>(TOSS_AD_DIAGNOSTIC_EVENT, { detail }));
}
