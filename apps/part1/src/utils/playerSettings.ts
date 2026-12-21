// Player-facing settings (gamer review J2): text speed, font scale, browser-TTS fallback, screen shake.
// Stored per browser; the game renders correctly when storage is unavailable.
export type TextSpeed = "slow" | "normal" | "instant";
export type FontScale = "normal" | "large";
export interface PlayerSettings {
  textSpeed: TextSpeed;
  fontScale: FontScale;
  browserTts: boolean;
  screenShake: boolean;
  /** Gamer review 97: brighter secondary text and stronger panel edges for low-contrast screens. */
  highContrast: boolean;
  /** a11y 2.2.1: when false, no screen moves on by itself — single-path scenes, short outcomes, the encounter
   * settlement and the boss card wait for the player's tap/Enter. */
  autoAdvance: boolean;
  /** Voice v2 (2026-10-03): recorded narration/system lines play with the dialogue; off = dialogue voice only. */
  narrationVoice: boolean;
}

const KEY = "donggri-part1-player-settings-v1";
const DEFAULTS: PlayerSettings = { textSpeed: "normal", fontScale: "normal", browserTts: false, screenShake: true, highContrast: false, autoAdvance: true, narrationVoice: true };
let current: PlayerSettings = load();
const listeners = new Set<(settings: PlayerSettings) => void>();

function load(): PlayerSettings {
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(KEY) : null;
    if (!raw) return { ...DEFAULTS };
    const parsed = JSON.parse(raw) as Partial<PlayerSettings>;
    return {
      textSpeed: parsed.textSpeed === "slow" || parsed.textSpeed === "instant" ? parsed.textSpeed : "normal",
      fontScale: parsed.fontScale === "large" ? "large" : "normal",
      browserTts: parsed.browserTts === true,
      screenShake: parsed.screenShake !== false,
      highContrast: parsed.highContrast === true,
      autoAdvance: parsed.autoAdvance !== false,
      narrationVoice: parsed.narrationVoice !== false,
    };
  } catch {
    return { ...DEFAULTS };
  }
}

function applyToDocument(settings: PlayerSettings): void {
  if (typeof document === "undefined" || !document.documentElement) return;
  document.documentElement.setAttribute("data-font-scale", settings.fontScale);
  document.documentElement.setAttribute("data-text-speed", settings.textSpeed);
  document.documentElement.setAttribute("data-contrast", settings.highContrast ? "high" : "normal");
  // Gamer review 58/97: turning 흔들림 off also calms the glitch after-images, flicker and screen flashes (the same set the
  // OS 「동작 줄이기」 setting stops), not only the shake.
  document.documentElement.setAttribute("data-motion", settings.screenShake ? "full" : "reduced");
}

export function getPlayerSettings(): PlayerSettings {
  return current;
}

export function updatePlayerSettings(patch: Partial<PlayerSettings>): PlayerSettings {
  current = { ...current, ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    /* storage unavailable: settings live for this page only */
  }
  applyToDocument(current);
  for (const listener of listeners) listener(current);
  return current;
}

export function subscribePlayerSettings(listener: (settings: PlayerSettings) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** r268: whether the 설정 panel is open. On a phone it covers the whole screen, so a scene that moves on by itself waits while it is up (EventScreen, like 보관함 and 내 정보). */
let settingsPanelOpen = false;
const panelListeners = new Set<() => void>();
export function setSettingsPanelOpen(open: boolean): void {
  if (settingsPanelOpen === open) return;
  settingsPanelOpen = open;
  for (const listener of panelListeners) listener();
}
export function isSettingsPanelOpen(): boolean {
  return settingsPanelOpen;
}
export function subscribeSettingsPanel(listener: () => void): () => void {
  panelListeners.add(listener);
  return () => { panelListeners.delete(listener); };
}

/** Typewriter multiplier: slow reads at 1.6× the base delay, instant reveals at once. */
export function textSpeedMultiplier(settings: PlayerSettings = current): number {
  return settings.textSpeed === "slow" ? 1.6 : 1;
}

applyToDocument(current);
