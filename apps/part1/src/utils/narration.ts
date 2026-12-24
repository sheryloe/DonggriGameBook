import { audioLevel, getAudioMix, playVoiceLine, stopActiveVoiceLine } from "./audio";
import { getPlayerSettings } from "./playerSettings";
import type { GameEvent, SceneBlock } from "../types/game";

type NarrationMood = "dialogue" | "narration" | "system";

interface NarrationOptions {
  mood?: NarrationMood;
  delay?: number;
  volume?: number;
  /** r237: called once when the authored recording is over (ended, failed, or never started because the channel is muted/blocked); not called when the narration is cancelled. */
  onSettled?: () => void;
}

let currentTimeout: number | null = null;
let lastNarrationKey = "";
let lastNarrationAt = 0;

declare global {
  interface Window {
    __part1NarrationDebug?: {
      authoredVoice: number;
      browserTts: number;
      scheduled: number;
      cancelled: number;
      lastText: string;
      lastAudioSrc?: string;
      lastSource: "authored" | "browser" | "none";
    };
  }
}

function markDebug(source: "authored" | "browser" | "none", text = ""): void {
  if ((typeof import.meta.env !== "undefined" && import.meta.env.DEV === false) || typeof window === "undefined") return;
  window.__part1NarrationDebug ??= {
    authoredVoice: 0,
    browserTts: 0,
    scheduled: 0,
    cancelled: 0,
    lastText: "",
    lastSource: "none",
  };
  if (source === "authored") window.__part1NarrationDebug.authoredVoice += 1;
  if (source === "browser") window.__part1NarrationDebug.browserTts += 1;
  window.__part1NarrationDebug.lastSource = source;
  window.__part1NarrationDebug.lastText = text;
}

let speechLifecycleInstalled = false;
/** Synthetic speech kept talking over another tab or app; stop it when the page is hidden. */
function ensureSpeechStopsWhenHidden(): void {
  if (speechLifecycleInstalled || typeof document === "undefined") return;
  speechLifecycleInstalled = true;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && typeof speechSynthesis !== "undefined") {
      try { speechSynthesis.cancel(); } catch { /* ignore */ }
    }
  });
}

export function cancelNarration(): void {
  if (typeof speechSynthesis !== "undefined") { try { speechSynthesis.cancel(); } catch { /* ignore */ } }
  if (typeof window === "undefined") return;
  stopActiveVoiceLine("narration-cancelled");
  if (currentTimeout !== null) {
    window.clearTimeout(currentTimeout);
    currentTimeout = null;
  }
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
  if (typeof import.meta.env === "undefined" || import.meta.env.DEV !== false) {
    window.__part1NarrationDebug ??= {
      authoredVoice: 0,
      browserTts: 0,
      scheduled: 0,
      cancelled: 0,
      lastText: "",
      lastSource: "none",
    };
    window.__part1NarrationDebug.cancelled += 1;
  }
}

function normalizeText(text: string): string {
  return text
    .replace(/\[[^\]]+\]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 260);
}

export function speakBrowserTts(text: string, _options: NarrationOptions = {}): void {
  const spokenText = normalizeText(text);
  if (!spokenText) {
    markDebug("none");
    return;
  }
  // Gamer review V3: synthetic speech only when the player switched it on in 설정; silence otherwise.
  if (!getPlayerSettings().browserTts || typeof speechSynthesis === "undefined") {
    markDebug("none", spokenText);
    return;
  }
  try {
    speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(spokenText);
    utterance.lang = "ko-KR";
    const voice = speechSynthesis.getVoices().find((entry) => /^ko/iu.test(entry.lang));
    if (voice) utterance.voice = voice;
    utterance.rate = 1;
    // The synthetic voice obeys the 음성 channel like recorded lines do; muted means silent, not full volume.
    const voiceMix = getAudioMix().voice;
    if (voiceMix <= 0) { markDebug("none", spokenText); return; }
    utterance.volume = voiceMix;
    ensureSpeechStopsWhenHidden();
    speechSynthesis.speak(utterance);
    markDebug("browser", spokenText);
  } catch {
    markDebug("none", spokenText);
  }
}

export function playAuthoredOrBrowserTts(audioSrc: string | null, fallbackText: string, options: NarrationOptions = {}): void {
  cancelNarration();
  const spokenText = normalizeText(fallbackText);
  if ((typeof import.meta.env === "undefined" || import.meta.env.DEV !== false) && typeof window !== "undefined") {
    window.__part1NarrationDebug ??= {
      authoredVoice: 0,
      browserTts: 0,
      scheduled: 0,
      cancelled: 0,
      lastText: "",
      lastSource: "none",
    };
    window.__part1NarrationDebug.scheduled += 1;
    window.__part1NarrationDebug.lastAudioSrc = audioSrc ?? undefined;
    window.__part1NarrationDebug.lastText = spokenText;
  }
  const narrationKey = `${audioSrc ?? "browser"}:${spokenText}`;
  const now = typeof performance !== "undefined" ? performance.now() : Date.now();
  if (currentTimeout !== null && narrationKey === lastNarrationKey && now - lastNarrationAt < 1400) {
    return;
  }
  lastNarrationKey = narrationKey;
  lastNarrationAt = now;

  if (audioSrc) {
    currentTimeout = window.setTimeout(() => {
      const audio = playVoiceLine(audioSrc, options.volume ?? 0.86);
      audio?.addEventListener(
        "error",
        () => {
          markDebug("none", spokenText);
        },
        { once: true },
      );
      if (options.onSettled) {
        const settled = options.onSettled;
        if (!audio || audioLevel(audio) === 0) {
          settled();
        } else {
          // r237: the recording's end releases the body fold; a watchdog (file length + 3 s, 25 s until the length is known) keeps a stuck element from holding the page open.
          let watchdog = 0;
          let done = false;
          const onState = (stateEvent: Event) => {
            const detail = (stateEvent as CustomEvent<{ kind?: string; reason?: string; src?: string }>).detail;
            if (detail?.kind !== "voice-playback-stopped" || detail.reason !== "play-rejected" || !detail.src) return;
            let same = false;
            try { same = new URL(detail.src, window.location.href).href === audio.src; } catch { same = false; }
            if (same) finish();
          };
          const finish = () => { if (done) return; done = true; window.clearTimeout(watchdog); window.removeEventListener("part1-audio-state", onState); settled(); };
          window.addEventListener("part1-audio-state", onState);
          const arm = () => { window.clearTimeout(watchdog); watchdog = window.setTimeout(finish, (Number.isFinite(audio.duration) ? audio.duration : 25) * 1000 + 3000); };
          arm();
          if (audio.readyState < 1) audio.addEventListener("loadedmetadata", arm, { once: true });
          audio.addEventListener("ended", finish, { once: true });
          audio.addEventListener("error", finish, { once: true });
          audio.addEventListener("pause", () => { if (audio.ended || audio.currentTime === 0) finish(); }, { once: true });
        }
      }
      markDebug(audio ? "authored" : "none", fallbackText);
      currentTimeout = null;
    }, options.delay ?? 450);
    return;
  }
  speakBrowserTts(spokenText);
}

function firstSpeakableLine(blocks: SceneBlock[], body: string[]): { text: string; mood: NarrationMood } {
  const dialogue = blocks.find((block) => block.kind === "dialogue" && block.lines.some((line) => line.trim()));
  if (dialogue) {
    return { text: dialogue.lines.join(" "), mood: "dialogue" };
  }
  const narration = blocks.find((block) => block.kind === "narration" && block.lines.some((line) => line.trim()));
  if (narration) {
    return { text: narration.lines.join(" "), mood: "narration" };
  }
  return { text: body.join(" "), mood: "narration" };
}

export function eventNarrationText(
  event: GameEvent | undefined,
  visibleBlocks?: SceneBlock[],
): { text: string; mood: NarrationMood } {
  if (!event) return { text: "", mood: "narration" };
  const authoredBlocks = event.text?.scene_blocks ?? [];
  return firstSpeakableLine(
    visibleBlocks ?? authoredBlocks,
    authoredBlocks.length > 0 ? [] : event.text?.body ?? [],
  );
}
