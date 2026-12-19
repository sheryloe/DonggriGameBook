import type { EndingId } from "../types/game";

export const PART1_ENDING_ORDER = [
  "P1_END_SIGNAL_KEEPERS",
  "P1_END_CONTROLLED_PASSAGE",
  "P1_END_SMUGGLER_TIDE",
  "P1_END_ASHEN_ESCAPE",
  "P1_END_MIRROR_WITNESS"
] as const satisfies EndingId[];

export type Part1EndingId = (typeof PART1_ENDING_ORDER)[number];

export interface Part1EndingDisplayDefinition {
  ending_id: Part1EndingId;
  title: string;
  art_key: string;
  thumb_key: string;
}

/** Display-only metadata. CH05 ending_matrix is the sole title/summary/hint and selector authority. */
export const PART1_ENDING_DISPLAY: Record<Part1EndingId, Part1EndingDisplayDefinition> = {
  P1_END_SIGNAL_KEEPERS: { ending_id: "P1_END_SIGNAL_KEEPERS", title: "신호 수호자", art_key: "ending_p1_signal_keepers", thumb_key: "ending_thumb_p1_signal_keepers" },
  P1_END_CONTROLLED_PASSAGE: { ending_id: "P1_END_CONTROLLED_PASSAGE", title: "통제된 통로", art_key: "ending_p1_controlled_passage", thumb_key: "ending_thumb_p1_controlled_passage" },
  P1_END_SMUGGLER_TIDE: { ending_id: "P1_END_SMUGGLER_TIDE", title: "밀수 조류", art_key: "ending_p1_smuggler_tide", thumb_key: "ending_thumb_p1_smuggler_tide" },
  P1_END_ASHEN_ESCAPE: { ending_id: "P1_END_ASHEN_ESCAPE", title: "잿빛 탈출", art_key: "ending_p1_ashen_escape", thumb_key: "ending_thumb_p1_ashen_escape" },
  P1_END_MIRROR_WITNESS: { ending_id: "P1_END_MIRROR_WITNESS", title: "거울의 증언", art_key: "ending_p1_mirror_witness", thumb_key: "ending_thumb_p1_mirror_witness" }
};

export function getPart1EndingDisplayDefinition(endingId: EndingId): Part1EndingDisplayDefinition {
  const display = PART1_ENDING_DISPLAY[endingId as Part1EndingId];
  if (!display) throw new Error(`unknown_part1_ending_display:${endingId}`);
  return display;
}
