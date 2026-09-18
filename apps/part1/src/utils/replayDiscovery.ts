export const PART1_REPLAY_DISCOVERY_STORAGE_KEY = "donggri-part1-replay-discovery-v1";

const PART1_ENDING_IDS = [
  "P1_END_MIRROR_WITNESS",
  "P1_END_SIGNAL_KEEPERS",
  "P1_END_SMUGGLER_TIDE",
  "P1_END_CONTROLLED_PASSAGE",
  "P1_END_ASHEN_ESCAPE",
] as const;

export type Part1EndingId = (typeof PART1_ENDING_IDS)[number];

export interface Part1ReplayDiscovery {
  endingId: Part1EndingId;
  title: string;
  clue: string;
  receiptFingerprint: string | null;
}

export interface Part1DiegeticReplayHint {
  level: 1 | 2 | 3;
  text: string;
}

const DIEGETIC_REPLAY_HINTS: readonly Part1DiegeticReplayHint[] = [
  { level: 1, text: "같은 마지막 문도, 누구를 먼저 살렸는지에 따라 다른 목소리로 열린다." },
  { level: 2, text: "기록을 얼마나 공개했는지와 회선을 잠갔는지 우회했는지가 서로 다른 책임을 만든다." },
  { level: 3, text: "증거·구조·통제 중 하나만 밀어붙이기보다, 앞선 선택들이 만든 부담과 동료의 생존을 함께 살펴보라." },
] as const;

export function buildPart1DiegeticReplayHints(discoveredCount: number): Part1DiegeticReplayHint[] {
  const safeCount = Number.isFinite(discoveredCount) ? Math.max(0, Math.min(5, Math.trunc(discoveredCount))) : 0;
  const level = safeCount >= 3 ? 3 : safeCount >= 2 ? 2 : safeCount >= 1 ? 1 : 0;
  return DIEGETIC_REPLAY_HINTS.slice(0, level);
}

type ReplayStorage = Pick<Storage, "getItem" | "setItem">;
const allowed = new Set<string>(PART1_ENDING_IDS);

function defaultStorage(): ReplayStorage | null {
  return typeof window === "undefined" ? null : window.localStorage;
}

function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const cleaned = value.trim().replace(/\s+/gu, " ");
  return cleaned && cleaned.length <= max ? cleaned : null;
}

function normalize(value: unknown): Part1ReplayDiscovery | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Partial<Part1ReplayDiscovery>;
  if (!allowed.has(String(row.endingId ?? ""))) return null;
  const title = cleanText(row.title, 80);
  const clue = cleanText(row.clue, 240);
  const receiptFingerprint = row.receiptFingerprint === null ? null : cleanText(row.receiptFingerprint, 96);
  if (!title || !clue || row.receiptFingerprint !== null && !receiptFingerprint) return null;
  return { endingId: row.endingId as Part1EndingId, title, clue, receiptFingerprint };
}

export function readPart1ReplayDiscoveries(storage: ReplayStorage | null = defaultStorage()): Part1ReplayDiscovery[] {
  if (!storage) return [];
  try {
    const parsed = JSON.parse(storage.getItem(PART1_REPLAY_DISCOVERY_STORAGE_KEY) ?? "[]");
    if (!Array.isArray(parsed)) return [];
    const byId = new Map<Part1EndingId, Part1ReplayDiscovery>();
    for (const value of parsed) {
      const row = normalize(value);
      if (row) byId.set(row.endingId, row);
    }
    return PART1_ENDING_IDS.flatMap((endingId) => byId.has(endingId) ? [byId.get(endingId)!] : []);
  } catch {
    return [];
  }
}

export function recordPart1ReplayDiscovery(input: Part1ReplayDiscovery, storage: ReplayStorage | null = defaultStorage()): boolean {
  if (!storage) return false;
  const row = normalize(input);
  if (!row) return false;
  try {
    const current = readPart1ReplayDiscoveries(storage);
    const next = [...current.filter((entry) => entry.endingId !== row.endingId), row];
    const ordered = PART1_ENDING_IDS.flatMap((endingId) => next.filter((entry) => entry.endingId === endingId));
    storage.setItem(PART1_REPLAY_DISCOVERY_STORAGE_KEY, JSON.stringify(ordered));
    if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("part1-replay-discovery"));
    return true;
  } catch {
    return false;
  }
}
