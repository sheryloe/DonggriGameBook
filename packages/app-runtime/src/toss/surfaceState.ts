import type { ChapterId, UIScreenType } from "../types/game";

export const TOSS_SURFACE_STATE_SCHEMA = "donggrol.toss_surface_state.v1" as const;
export const TOSS_SURFACE_STATE_EVENT = "donggrol:toss-surface-state" as const;

export type TossSurfacePhase =
  | "boot"
  | "briefing"
  | "navigation"
  | "decision"
  | "respite"
  | "resolution"
  | "combat"
  | "ending";

export interface TossSurfaceState {
  schema: typeof TOSS_SURFACE_STATE_SCHEMA;
  part_id: string;
  chapter_id: ChapterId | null;
  screen: UIScreenType | "boot";
  phase: TossSurfacePhase;
  checkpoint_id: string;
  is_loading: boolean;
  is_cutscene: boolean;
  is_combat_critical: boolean;
  is_ad_blackout: boolean;
  has_blocking_modal: boolean;
  ad_eligible: boolean;
}

export interface DeriveTossSurfaceStateInput {
  partId: string;
  chapterId?: ChapterId | null;
  screen?: UIScreenType | null;
  checkpointId?: string | null;
  bootState: "idle" | "loading" | "ready" | "error";
  isNarrativeRevealing?: boolean;
  isAdBlackout?: boolean;
  hasBlockingModal?: boolean;
}

const AD_ELIGIBLE_SCREENS = new Set<UIScreenType>([
  "world_map",
  "safehouse",
  "loot_resolution",
  "result_summary",
  "ending_gallery"
]);

function phaseForScreen(screen: UIScreenType | null | undefined): TossSurfacePhase {
  switch (screen) {
    case "chapter_briefing":
      return "briefing";
    case "world_map":
      return "navigation";
    case "event_dialogue":
    case "route_select":
      return "decision";
    case "safehouse":
      return "respite";
    case "loot_resolution":
    case "result_summary":
      return "resolution";
    case "boss_intro":
    case "combat_arena":
      return "combat";
    case "ending_gallery":
      return "ending";
    default:
      return "boot";
  }
}

export function deriveTossSurfaceState(input: DeriveTossSurfaceStateInput): TossSurfaceState {
  const screen = input.screen ?? "boot";
  const isLoading = input.bootState !== "ready" || screen === "boot";
  const isNarrativeRevealing = Boolean(input.isNarrativeRevealing);
  const isCombatCritical = screen === "boss_intro" || screen === "combat_arena";
  const isCutscene = screen === "chapter_briefing" || screen === "boss_intro" || isNarrativeRevealing;
  const isAdBlackout = Boolean(input.isAdBlackout);
  const hasBlockingModal = Boolean(input.hasBlockingModal);
  const adEligible =
    screen !== "boot" &&
    AD_ELIGIBLE_SCREENS.has(screen) &&
    !isLoading &&
    !isCutscene &&
    !isCombatCritical &&
    !isAdBlackout &&
    !hasBlockingModal;

  return {
    schema: TOSS_SURFACE_STATE_SCHEMA,
    part_id: input.partId,
    chapter_id: input.chapterId ?? null,
    screen,
    phase: phaseForScreen(input.screen),
    checkpoint_id:
      input.checkpointId ??
      (input.chapterId && screen !== "boot" ? `${input.chapterId}:${screen}` : `boot:${input.partId}`),
    is_loading: isLoading,
    is_cutscene: isCutscene,
    is_combat_critical: isCombatCritical,
    is_ad_blackout: isAdBlackout,
    has_blocking_modal: hasBlockingModal,
    ad_eligible: adEligible
  };
}

export function publishTossSurfaceState(state: TossSurfaceState): void {
  if (typeof window === "undefined") {
    return;
  }

  window.dispatchEvent(
    new CustomEvent<TossSurfaceState>(TOSS_SURFACE_STATE_EVENT, {
      detail: state
    })
  );
}
