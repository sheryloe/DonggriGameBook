export type TossPartBackAction =
  | "dismiss_exit_confirm"
  | "request_overlay_close"
  | "show_exit_confirm"
  | "leave_immediately";

export interface TossPartBackState {
  exitConfirmOpen: boolean;
  blockingOverlayOpen: boolean;
  runtimeMounted: boolean;
}

export const TOSS_BLOCKING_OVERLAY_SELECTOR = [
  "[aria-modal='true']:not([data-toss-part-exit-confirm='true'])",
  "[data-part1-resume-gate='true']",
  "[data-part1-audio-mixer='true']",
  "[data-part1-manual-capture-overlay='true']",
  "[data-runtime-overlay-open='true']"
].join(",");

export function decideTossPartBackAction(state: TossPartBackState): TossPartBackAction {
  if (state.exitConfirmOpen) return "dismiss_exit_confirm";
  if (state.blockingOverlayOpen) return "request_overlay_close";
  if (state.runtimeMounted) return "show_exit_confirm";
  return "leave_immediately";
}
