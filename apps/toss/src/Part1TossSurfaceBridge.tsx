import { useEffect, useMemo, useState } from "react";
import {
  publishTossSurfaceState,
  type TossSurfacePhase,
  type TossSurfaceState
} from "@donggrol/app-runtime";
import { useGameStore } from "../../part1/src/store/gameStore";
import { derivePart1TossAdPolicy, type Part1TossScreen } from "./part1TossAdPolicy";

type Part1Screen = Part1TossScreen;

const BLOCKING_SELECTORS = [
  "[aria-modal='true']",
  "[data-part1-resume-gate='true']",
  "[data-part1-back-confirm='true']",
  "[data-part1-audio-mixer='true']",
  "[data-part1-manual-capture-overlay='true']"
].join(",");

function normalizeScreen(value: string | null | undefined): Part1Screen {
  const screen = String(value ?? "PROLOGUE") as Part1Screen;
  return [
    "PROLOGUE",
    "BRIEFING",
    "CHAPTER_MAP",
    "EVENT",
    "BATTLE",
    "SAFEHOUSE",
    "DEADLINE_CONSEQUENCE",
    "RESULT",
    "FAILURE"
  ].includes(screen)
    ? screen
    : "PROLOGUE";
}

function commonScreen(screen: Part1Screen): TossSurfaceState["screen"] {
  switch (screen) {
    case "CHAPTER_MAP":
      return "world_map";
    case "EVENT":
    case "DEADLINE_CONSEQUENCE":
      return "event_dialogue";
    case "BATTLE":
      return "combat_arena";
    case "SAFEHOUSE":
      return "safehouse";
    case "RESULT":
    case "FAILURE":
      return "result_summary";
    default:
      return "chapter_briefing";
  }
}

function phaseFor(screen: Part1Screen): TossSurfacePhase {
  switch (screen) {
    case "CHAPTER_MAP":
      return "navigation";
    case "EVENT":
    case "DEADLINE_CONSEQUENCE":
      return "decision";
    case "BATTLE":
      return "combat";
    case "SAFEHOUSE":
      return "respite";
    case "RESULT":
    case "FAILURE":
      return "resolution";
    default:
      return "briefing";
  }
}

export function Part1TossSurfaceBridge() {
  const currentChapterId = useGameStore((state) => state.currentChapterId);
  const currentScreenId = useGameStore((state) => state.currentScreenId);
  const currentEventId = useGameStore((state) => state.currentEventId);
  const currentNodeId = useGameStore((state) => state.currentNodeId);
  const inventoryOpen = useGameStore((state) => state.isInventoryOpen);
  const statsOpen = useGameStore((state) => state.isStatsOpen);
  const [runtimeMounted, setRuntimeMounted] = useState(false);
  const [domBlocking, setDomBlocking] = useState(false);
  const [videoPlaying, setVideoPlaying] = useState(false);
  const [authoredVoicePlaying, setAuthoredVoicePlaying] = useState(false);

  useEffect(() => {
    const inspect = () => {
      setRuntimeMounted(Boolean(document.querySelector(".part1-app")));
      setDomBlocking(Boolean(document.querySelector(BLOCKING_SELECTORS)));
      setVideoPlaying(
        Array.from(document.querySelectorAll("video")).some(
          (video) => !video.paused && !video.ended
        )
      );
    };
    inspect();
    const observer = new MutationObserver(inspect);
    const inspectAudio = (event: Event) => {
      const detail = (event as CustomEvent<{ kind?: string; authored_voice_active?: boolean }>).detail;
      if (detail?.kind === "voice-playback-started" && detail.authored_voice_active === true) {
        setAuthoredVoicePlaying(true);
      } else if (detail?.kind === "voice-playback-stopped") {
        setAuthoredVoicePlaying(false);
      }
    };
    observer.observe(document.body, { childList: true, subtree: true, attributes: true });
    document.addEventListener("play", inspect, true);
    document.addEventListener("pause", inspect, true);
    document.addEventListener("ended", inspect, true);
    window.addEventListener("part1-audio-state", inspectAudio);
    return () => {
      observer.disconnect();
      document.removeEventListener("play", inspect, true);
      document.removeEventListener("pause", inspect, true);
      document.removeEventListener("ended", inspect, true);
      window.removeEventListener("part1-audio-state", inspectAudio);
    };
  }, []);

  const state = useMemo<TossSurfaceState>(() => {
    const screen = normalizeScreen(currentScreenId);
    const policy = derivePart1TossAdPolicy({
      screen,
      runtimeMounted,
      inventoryOpen,
      statsOpen,
      domBlocking,
      videoPlaying,
      authoredVoicePlaying,
    });
    // P1 result screens remain conservatively ad-free until ending/voice playback is proven idle.
    return {
      schema: "donggrol.toss_surface_state.v1",
      part_id: "P1",
      chapter_id: currentChapterId as TossSurfaceState["chapter_id"],
      screen: commonScreen(screen),
      phase: phaseFor(screen),
      checkpoint_id: `${currentChapterId ?? "CH01"}:${screen}:${currentEventId ?? currentNodeId ?? "root"}`,
      is_loading: !runtimeMounted,
      is_cutscene: policy.isCutscene,
      is_combat_critical: policy.isCombat,
      is_ad_blackout: policy.isAdBlackout,
      has_blocking_modal: policy.hasBlockingModal,
      ad_eligible: policy.adEligible
    };
  }, [
    currentChapterId,
    currentEventId,
    currentNodeId,
    currentScreenId,
    authoredVoicePlaying,
    domBlocking,
    inventoryOpen,
    runtimeMounted,
    statsOpen,
    videoPlaying
  ]);

  useEffect(() => publishTossSurfaceState(state), [state]);
  return null;
}
