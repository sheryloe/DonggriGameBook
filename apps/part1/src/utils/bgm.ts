import { restartStoryBgm, startStoryBgm } from "./audio";

export type Part1BgmScreen =
  | "prologue"
  | "briefing"
  | "map"
  | "event"
  | "battle"
  | "safehouse"
  | "deadline"
  | "result"
  | "failure";

export const PART1_BGM_TRACKS = {
  bgm01: {
    slot: 1,
    title: "Beneath The Concrete",
    src: "/generated/audio/bgm/P1/system/P1_BGM_01_BENEATH_THE_CONCRETE.mp3",
    volume: 0.22,
  },
  bgm02: {
    slot: 2,
    title: "Terminal Room",
    src: "/generated/audio/bgm/P1/system/P1_BGM_02_TERMINAL_ROOM.mp3",
    volume: 0.2,
  },
  bgm03: {
    slot: 3,
    title: "Under Observation",
    src: "/generated/audio/bgm/P1/system/P1_BGM_03_UNDER_OBSERVATION.mp3",
    volume: 0.22,
  },
  bgm04: {
    slot: 4,
    title: "Hydraulic Stalking",
    src: "/generated/audio/bgm/P1/system/P1_BGM_04_HYDRAULIC_STALKING.mp3",
    volume: 0.24,
  },
  bgm05: {
    slot: 5,
    title: "Quiet at Thirty Stories",
    src: "/generated/audio/bgm/P1/system/P1_BGM_05_QUIET_AT_THIRTY_STORIES.mp3",
    volume: 0.21,
  },
  bgm06: {
    slot: 6,
    title: "Beneath the Surface",
    src: "/generated/audio/bgm/P1/system/P1_BGM_06_BENEATH_THE_SURFACE.mp3",
    volume: 0.22,
  },
  bgm07: {
    slot: 7,
    title: "One Quiet Room",
    src: "/generated/audio/bgm/P1/system/P1_BGM_07_ONE_QUIET_ROOM.mp3",
    volume: 0.18,
  },
  bgm08: {
    slot: 8,
    title: "The Midnight Broadcast",
    src: "/generated/audio/bgm/P1/system/P1_BGM_08_THE_MIDNIGHT_BROADCAST.mp3",
    volume: 0.23,
  },
} as const;

export type Part1BgmTrackId = keyof typeof PART1_BGM_TRACKS;

// Ending coda BGM (2026-09-14 사용자 제공 5곡). 키는 part1EndingCoda.ts 의 audioSlot 과 같다.
// RESULT 화면이 최종 결말을 보여줄 때만 bgm07 대신 재생된다.
export const PART1_ENDING_CODA_TRACKS = {
  ending_coda_p1_mirror_witness: {
    slot: 9,
    title: "지워진 이름을 읽는 밤",
    src: "/generated/audio/bgm/P1/ending/ending_coda_p1_mirror_witness.mp3",
    volume: 0.2,
  },
  ending_coda_p1_signal_keepers: {
    slot: 10,
    title: "꺼지지 않은 수신등",
    src: "/generated/audio/bgm/P1/ending/ending_coda_p1_signal_keepers.mp3",
    volume: 0.2,
  },
  ending_coda_p1_smuggler_tide: {
    slot: 11,
    title: "물길에 남은 빚",
    src: "/generated/audio/bgm/P1/ending/ending_coda_p1_smuggler_tide.mp3",
    volume: 0.2,
  },
  ending_coda_p1_controlled_passage: {
    slot: 12,
    title: "문 밖의 이름들",
    src: "/generated/audio/bgm/P1/ending/ending_coda_p1_controlled_passage.mp3",
    volume: 0.2,
  },
  ending_coda_p1_ashen_escape: {
    slot: 13,
    title: "잿빛 길에 남긴 이름",
    src: "/generated/audio/bgm/P1/ending/ending_coda_p1_ashen_escape.mp3",
    volume: 0.2,
  },
} as const;

export type Part1EndingCodaTrackId = keyof typeof PART1_ENDING_CODA_TRACKS;

export interface Part1BgmCueInput {
  chapterId?: string | null;
  musicKey?: string | null;
  eventType?: string | null;
  screen?: Part1BgmScreen;
  enemyGroupId?: string | null;
  isBoss?: boolean;
  /** audioSlot of the resolved final ending; only honoured on the result screen. */
  endingAudioSlot?: string | null;
}

export interface Part1BgmCue {
  trackId: Part1BgmTrackId | Part1EndingCodaTrackId;
  slot: number;
  title: string;
  src: string;
  volume: number;
  reason: string;
}

declare global {
  interface Window {
    __part1BgmDebug?: Part1BgmCue & {
      chapterId: string | null;
      musicKey: string | null;
      eventType: string | null;
      screen: Part1BgmScreen | null;
    };
  }
}

const CHAPTER_BRIEFING_TRACK: Record<string, Part1BgmTrackId> = {
  CH01: "bgm01",
  CH02: "bgm06",
  CH03: "bgm05",
  CH04: "bgm04",
  CH05: "bgm02",
};

const CHAPTER_MAP_TRACK: Record<string, Part1BgmTrackId> = {
  CH01: "bgm01",
  CH02: "bgm06",
  CH03: "bgm05",
  CH04: "bgm04",
  CH05: "bgm02",
};

// WI-186: boss cues never reuse the chapter's map/threat track (CH03 was bgm05=map, CH04 was bgm04=map=threat).
const CHAPTER_BOSS_TRACK: Record<string, Part1BgmTrackId> = {
  CH01: "bgm08",
  CH02: "bgm03",
  CH03: "bgm07",
  CH04: "bgm02",
  CH05: "bgm06",
};

const MUSIC_KEY_TRACK: Record<string, Part1BgmTrackId> = {
  basement_safe: "bgm07",
  boss_broadcast: "bgm08",
  boss_glassgarden: "bgm05",
  boss_lines: "bgm08",
  boss_picker: "bgm04",
  boss_sluice: "bgm04",
  city_dead: "bgm08",
  cold_room: "bgm07",
  cold_hum: "bgm04",
  combat_mid: "bgm04",
  cooling_hum: "bgm06",
  echo_garden: "bgm05",
  elite_tension: "bgm03",
  glass_creak: "bgm05",
  industrial_low: "bgm04",
  industrial_tension: "bgm04",
  lab_tension: "bgm03",
  market_dread: "bgm06",
  open_ground: "bgm01",
  metal_clank: "bgm04",
  pier_tension: "bgm06",
  power_hum: "bgm02",
  printer_static: "bgm02",
  safe_bunker: "bgm07",
  server_chorus: "bgm02",
  signal_hiss: "bgm02",
  steel_hum: "bgm04",
  stair_creak: "bgm05",
  tension_low: "bgm01",
  tension_mid: "bgm03",
  terminal_hum: "bgm02",
  tower_wind: "bgm05",
  under_market: "bgm06",
  warehouse_safe: "bgm07",
  water_dread: "bgm06",
  wind_howl: "bgm05",
  wind_high: "bgm05",
};

function normalizeKey(value: string | null | undefined): string {
  return String(value ?? "").trim().toLowerCase();
}

function cue(trackId: Part1BgmTrackId, reason: string): Part1BgmCue {
  const track = PART1_BGM_TRACKS[trackId];
  return { trackId, reason, ...track };
}

function chapterDefault(chapterId: string | null | undefined, fallback: Part1BgmTrackId = "bgm01"): Part1BgmTrackId {
  return CHAPTER_MAP_TRACK[String(chapterId ?? "")] ?? fallback;
}

function chapterBriefing(chapterId: string | null | undefined): Part1BgmTrackId {
  return CHAPTER_BRIEFING_TRACK[String(chapterId ?? "")] ?? "bgm01";
}

// CH04's map track is the global threat track, so an ordinary fight there sounded like walking the map.
const CHAPTER_THREAT_TRACK: Record<string, Part1BgmTrackId> = { CH04: "bgm01" };

function chapterThreat(chapterId: string | null | undefined): Part1BgmTrackId {
  return CHAPTER_THREAT_TRACK[String(chapterId ?? "")] ?? "bgm04";
}

function chapterBoss(chapterId: string | null | undefined): Part1BgmTrackId {
  return CHAPTER_BOSS_TRACK[String(chapterId ?? "")] ?? "bgm04";
}

export function resolvePart1BgmCue(input: Part1BgmCueInput): Part1BgmCue {
  const chapterId = input.chapterId ?? null;
  const musicKey = normalizeKey(input.musicKey);
  const eventType = normalizeKey(input.eventType);
  const enemyGroupId = normalizeKey(input.enemyGroupId);

  if (input.screen === "prologue" || input.screen === "briefing") {
    return cue(chapterBriefing(chapterId), "chapter-briefing");
  }

  if (input.screen === "map") {
    return cue(chapterDefault(chapterId), "chapter-map");
  }

  if (input.screen === "result" && input.endingAudioSlot && input.endingAudioSlot in PART1_ENDING_CODA_TRACKS) {
    const trackId = input.endingAudioSlot as Part1EndingCodaTrackId;
    return { trackId, reason: `ending-coda:${trackId}`, ...PART1_ENDING_CODA_TRACKS[trackId] };
  }

  if (input.screen === "safehouse" || input.screen === "result") {
    return cue("bgm07", input.screen);
  }

  if (input.screen === "deadline" || input.screen === "failure") {
    return cue("bgm03", input.screen);
  }

  if (input.screen === "battle") {
    if (input.isBoss || enemyGroupId.includes("boss") || enemyGroupId.includes("picker") || enemyGroupId.includes("sluice") || enemyGroupId.includes("lines")) {
      return cue(chapterBoss(chapterId), "battle-boss");
    }
    return cue(chapterThreat(chapterId), "battle-threat");
  }

  if (eventType === "briefing") {
    return cue(chapterBriefing(chapterId), "event-briefing");
  }

  if (eventType === "boss" || musicKey.startsWith("boss_")) {
    return cue(chapterBoss(chapterId), "event-boss");
  }

  if (eventType === "extraction") {
    return cue("bgm07", "event-extraction");
  }

  if (musicKey && MUSIC_KEY_TRACK[musicKey]) {
    return cue(MUSIC_KEY_TRACK[musicKey], `music-key:${musicKey}`);
  }

  if (eventType === "combat" || eventType === "danger") {
    return cue("bgm04", `event-type:${eventType}`);
  }

  return cue(chapterDefault(chapterId), "chapter-default");
}

export async function startPart1Bgm(input: Part1BgmCueInput): Promise<void> {
  const resolved = resolvePart1BgmCue(input);
  if (import.meta.env.DEV && typeof window !== "undefined") {
    window.__part1BgmDebug = {
      ...resolved,
      chapterId: input.chapterId ?? null,
      musicKey: input.musicKey ?? null,
      eventType: input.eventType ?? null,
      screen: input.screen ?? null,
    };
  }
  await startStoryBgm(resolved.src, resolved.volume);
}

/** Gamer review 75: the ending screen's 「다시 듣기」 — the coda track for this audioSlot, restarted from the top. */
export function part1EndingCodaTrack(audioSlot: string | null | undefined): Part1BgmCue | null {
  if (!audioSlot || !(audioSlot in PART1_ENDING_CODA_TRACKS)) return null;
  const trackId = audioSlot as Part1EndingCodaTrackId;
  return { trackId, reason: `ending-coda:${trackId}`, ...PART1_ENDING_CODA_TRACKS[trackId] };
}

export async function replayPart1EndingCoda(audioSlot: string | null | undefined): Promise<boolean> {
  const track = part1EndingCodaTrack(audioSlot);
  if (!track) return false;
  await restartStoryBgm(track.src, track.volume);
  return true;
}

export function part1BgmManifest(): Part1BgmCue[] {
  return Object.keys(PART1_BGM_TRACKS)
    .map((trackId) => cue(trackId as Part1BgmTrackId, "manifest"))
    .sort((left, right) => left.slot - right.slot);
}

export function part1EndingCodaManifest(): Part1BgmCue[] {
  return Object.keys(PART1_ENDING_CODA_TRACKS)
    .map((trackId) => ({ trackId: trackId as Part1EndingCodaTrackId, reason: "manifest", ...PART1_ENDING_CODA_TRACKS[trackId as Part1EndingCodaTrackId] }))
    .sort((left, right) => left.slot - right.slot);
}
