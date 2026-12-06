export type Part1TossScreen =
  | "PROLOGUE"
  | "BRIEFING"
  | "CHAPTER_MAP"
  | "EVENT"
  | "BATTLE"
  | "SAFEHOUSE"
  | "DEADLINE_CONSEQUENCE"
  | "RESULT"
  | "FAILURE";

export interface Part1TossAdPolicyInput {
  screen: Part1TossScreen | string;
  runtimeMounted: boolean;
  inventoryOpen: boolean;
  statsOpen: boolean;
  domBlocking: boolean;
  videoPlaying: boolean;
  authoredVoicePlaying: boolean;
}

export interface Part1TossAdPolicy {
  stableAdSurface: boolean;
  hardBlackout: boolean;
  dynamicBlackout: boolean;
  isAdBlackout: boolean;
  isCutscene: boolean;
  isCombat: boolean;
  hasBlockingModal: boolean;
  adEligible: boolean;
}

export function derivePart1TossAdPolicy(input: Part1TossAdPolicyInput): Part1TossAdPolicy {
  const stableAdSurface = input.screen === "CHAPTER_MAP" || input.screen === "SAFEHOUSE";
  const isCutscene = input.screen === "PROLOGUE" || input.screen === "BRIEFING" || input.videoPlaying;
  const isCombat = input.screen === "BATTLE";
  const hasBlockingModal = input.inventoryOpen || input.statsOpen || input.domBlocking || input.videoPlaying;
  const hardBlackout = !input.runtimeMounted || !stableAdSurface;
  const dynamicBlackout = hasBlockingModal || input.videoPlaying || input.authoredVoicePlaying;
  const isAdBlackout = hardBlackout || dynamicBlackout;
  const adEligible =
    input.runtimeMounted &&
    stableAdSurface &&
    !dynamicBlackout &&
    !isCutscene &&
    !isCombat;

  return {
    stableAdSurface,
    hardBlackout,
    dynamicBlackout,
    isAdBlackout,
    isCutscene,
    isCombat,
    hasBlockingModal,
    adEligible,
  };
}
