import { synchronizeCampaignSaveV2FromLegacy } from "../../../packages/app-runtime/src/services/campaignSaveV2";
import type { TossPartId } from "./tossContracts";

export const TOSS_LIFECYCLE_DIAGNOSTIC_EVENT = "donggrol:toss-lifecycle-diagnostic" as const;

export type TossLifecycleReason = "visibility_hidden" | "pagehide" | "ad_click" | "manual_back";

export interface TossLifecycleDiagnostic {
  schema: "donggrol.toss_lifecycle_diagnostic.v1";
  at: string;
  reason: TossLifecycleReason;
  part_id: TossPartId | null;
  save_sync: "succeeded" | "failed";
  technical_only: true;
  score_delta: 0;
}

export function flushCampaignSaveV2(
  reason: TossLifecycleReason,
  partId: TossPartId | null
): TossLifecycleDiagnostic {
  let saveSync: TossLifecycleDiagnostic["save_sync"] = "succeeded";
  try {
    synchronizeCampaignSaveV2FromLegacy(window.localStorage);
  } catch {
    saveSync = "failed";
  }

  const detail: TossLifecycleDiagnostic = {
    schema: "donggrol.toss_lifecycle_diagnostic.v1",
    at: new Date().toISOString(),
    reason,
    part_id: partId,
    save_sync: saveSync,
    technical_only: true,
    score_delta: 0
  };

  window.dispatchEvent(
    new CustomEvent<TossLifecycleDiagnostic>(TOSS_LIFECYCLE_DIAGNOSTIC_EVENT, { detail })
  );
  return detail;
}
