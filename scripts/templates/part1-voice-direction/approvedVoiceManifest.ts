export type ApprovedVoiceFunction =
  | "prologue"
  | "chapter_anchor"
  | "decision_pressure"
  | "relationship_callback"
  | "villain_resolution"
  | "ending_payoff";

export interface ApprovedVoiceEvidence {
  candidateId: string;
  transcriptVerifiedBy: "user-human-listening";
  automaticAsrExact: false;
  referenceCommercialRuntimeRightsConfirmed: true;
}

export interface ApprovedVoiceCue {
  voiceId: string;
  eventId?: string;
  prologueBeatId?: string;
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

/** Human-listening-approved P1 voice cues only. */
export const APPROVED_PART1_VOICE_CUES: readonly ApprovedVoiceCue[] = Object.freeze([
  Object.freeze({
    voiceId: "p1_ch01_prologue_yoon_haein_cosyvoice3_medium_v003",
    prologueBeatId: "city",
    speakerId: "npc_yoon_haein",
    function: "prologue",
    transcript: "여기는 여의도 방송국. 잡음이 끊기면 바로 들어와. 기록은 살아 있고, 구조 신호는 아직 꺼지지 않았다.",
    sourceTextSha256: "d073a24151642ab4c43cdcba2d35a633cc234b952080934a7e8c317659a195d8",
    runtimePath: "/generated/audio/tts/P1/CH01/FIRST_SCREEN_CH01.mp3",
    bytes: 100652,
    sha256: "40a747ba4c3dd7d57e0f6d62b63258c1344bcf12cd2b114e33dc16cfba0ece81",
    durationSeconds: 6.264,
    runtimeApproved: true,
    approval: Object.freeze({
      candidateId: "medium.v003",
      transcriptVerifiedBy: "user-human-listening",
      automaticAsrExact: false,
      referenceCommercialRuntimeRightsConfirmed: true,
    }),
  }),
]);

const cueByEventId = new Map(
  APPROVED_PART1_VOICE_CUES
    .filter((cue) => cue.eventId)
    .map((cue) => [cue.eventId as string, cue]),
);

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
