import rawApprovedVoiceManifest from "./approvedVoiceManifest.json";

export type ApprovedVoiceFunction =
  | "prologue"
  | "chapter_anchor"
  | "decision_pressure"
  | "relationship_callback"
  | "villain_resolution"
  | "ending_payoff"
  /** Per-line dialogue cue promoted in bulk (USER-20260917-P1-APPROVE-ALL-001). */
  | "dialogue_line"
  /** Voice v2 (2026-10-03): per-line narration (speakerId "narrator") and system (speakerId "system") cues. */
  | "narration_line"
  | "system_line";

export interface ApprovedVoiceEvidence {
  candidateId: string;
  /** Human listening per cue, or the user's batch approval backed by machine ASR selection (CER ≤ 0.15 / exact gate). */
  transcriptVerifiedBy: "user-human-listening" | "user-batch-approval+machine-asr";
  automaticAsrExact: boolean;
  referenceCommercialRuntimeRightsConfirmed: true;
  decisionRef?: string;
}

export interface ApprovedVoiceCue {
  voiceId: string;
  eventId?: string;
  prologueBeatId?: string;
  /** Per-line cue (gamer review V3): the scene block and line this cue voices. Event-level cues leave these unset. */
  blockId?: string;
  lineIndex?: number;
  speakerId: string;
  function: ApprovedVoiceFunction;
  transcript: string;
  sourceTextSha256: string;
  runtimePath: string;
  bytes: number;
  sha256: string;
  durationSeconds: number;
  runtimeApproved: true;
  approval: ApprovedVoiceEvidence;
}

/** The JSON is empty-by-default, so its inferred cue type must be pinned rather than narrowed to never. */
const manifest = rawApprovedVoiceManifest as { schema: string; cues: readonly ApprovedVoiceCue[] };

if (manifest.schema !== "donggrol.part1.approved_voice_manifest.v1") {
  throw new Error("part1_approved_voice_manifest_schema_mismatch");
}

/** Human-listening-approved P1 voice cues only; JSON is shared with the Toss build closure. */
export const APPROVED_PART1_VOICE_CUES: readonly ApprovedVoiceCue[] = Object.freeze(
  manifest.cues.map((cue) => Object.freeze({
    ...cue,
    approval: Object.freeze({ ...cue.approval }),
  }) as ApprovedVoiceCue),
);

const cueByEventId = new Map(
  APPROVED_PART1_VOICE_CUES
    .filter((cue) => cue.eventId && !cue.blockId)
    .map((cue) => [cue.eventId as string, cue]),
);

const cueByLine = new Map(
  APPROVED_PART1_VOICE_CUES
    .filter((cue) => cue.eventId && cue.blockId)
    .map((cue) => [`${cue.eventId}::${cue.blockId}::${cue.lineIndex ?? 0}`, cue]),
);

/** Per-line cue for a dialogue block; null until that line has a human-approved recording. */
export function approvedVoiceCueForLine(eventId: string | null | undefined, blockId: string | null | undefined, lineIndex: number): ApprovedVoiceCue | null {
  if (!eventId || !blockId) return null;
  return cueByLine.get(`${eventId}::${blockId}::${lineIndex}`) ?? null;
}

/** Every approved per-line cue of an event (manifest order; use orderLineCuesByScene for playback). */
export function approvedVoiceCuesForEventLines(eventId: string | null | undefined): ApprovedVoiceCue[] {
  if (!eventId) return [];
  return APPROVED_PART1_VOICE_CUES.filter((cue) => cue.eventId === eventId && cue.blockId);
}

/** Narration and system line cues (the 「내레이션 음성」 setting turns these off; dialogue keeps playing). */
export function isNarrationVoiceCue(cue: Pick<ApprovedVoiceCue, "function">): boolean {
  return cue.function === "narration_line" || cue.function === "system_line";
}

/**
 * Voice v2: an event's line cues in the order the scene shows them (block order, then line order), limited to the
 * blocks that are visible. Manifest order is not trusted — narration/system cues are promoted chapter by chapter.
 */
export function orderLineCuesByScene<T extends Pick<ApprovedVoiceCue, "blockId" | "lineIndex" | "function">>(
  cues: readonly T[],
  visibleBlockIds: readonly string[],
  options: { narrationVoice?: boolean } = {},
): T[] {
  const blockOrder = new Map(visibleBlockIds.map((id, index) => [id, index]));
  return cues
    .filter((cue) => cue.blockId && blockOrder.has(cue.blockId) && (options.narrationVoice !== false || !isNarrationVoiceCue(cue)))
    .slice()
    .sort((a, b) => (blockOrder.get(a.blockId as string)! - blockOrder.get(b.blockId as string)!) || ((a.lineIndex ?? 0) - (b.lineIndex ?? 0)));
}

const cueByPrologueBeatId = new Map(
  APPROVED_PART1_VOICE_CUES
    .filter((cue) => cue.prologueBeatId)
    .map((cue) => [cue.prologueBeatId as string, cue]),
);

export function approvedVoiceCueForEvent(eventId: string | null | undefined): ApprovedVoiceCue | null {
  if (!eventId) return null;
  return cueByEventId.get(eventId) ?? null;
}

export function approvedVoiceCueForPrologueBeat(prologueBeatId: string | null | undefined): ApprovedVoiceCue | null {
  if (!prologueBeatId) return null;
  return cueByPrologueBeatId.get(prologueBeatId) ?? null;
}
