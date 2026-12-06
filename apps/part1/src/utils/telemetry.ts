type InteractionMeta = Record<string, string | number | boolean | null | undefined>;

interface InteractionEntry {
  name: string;
  elapsedMs: number;
  at: number;
  meta: InteractionMeta;
}

declare global {
  interface Window {
    __part1Telemetry?: {
      interactions: InteractionEntry[];
    };
    __PART1_DEBUG_TELEMETRY?: boolean;
  }
}

export function markInteraction(name: string, startedAt: number, meta: InteractionMeta = {}): void {
  if (!import.meta.env.DEV || typeof window === "undefined") return;
  const now = performance.now();
  window.__part1Telemetry ??= { interactions: [] };
  const entry: InteractionEntry = {
    name,
    elapsedMs: Math.max(0, Math.round(now - startedAt)),
    at: Math.round(now),
    meta,
  };
  window.__part1Telemetry.interactions.push(entry);
  if (window.__part1Telemetry.interactions.length > 80) {
    window.__part1Telemetry.interactions.shift();
  }
  if (window.__PART1_DEBUG_TELEMETRY) {
    console.info("[part1:interaction]", entry);
  }
}
