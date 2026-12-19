export interface Part1RelationGateAuthority {
  chapterId: "CH01" | "CH04" | "CH05";
  eventId: string;
  choiceId: string;
  conditions: readonly string[];
}

/** Closed P1 authority. An eighth entry is a contract failure, not discovery. */
export const P1_RELATION_GATE_AUTHORITY: readonly Part1RelationGateAuthority[] = [
  { chapterId: "CH01", eventId: "EV_CH01_SIGNAL_RELAY_DEFENSE", choiceId: "ch01_signal_defense_hold", conditions: ["trust.npc_yoon_haein>=2"] },
  { chapterId: "CH04", eventId: "EV_CH04_SECURITY_BADGES", choiceId: "ch04_badge_forge", conditions: ["reputation.under_market>=3"] },
  { chapterId: "CH04", eventId: "EV_CH04_EXTRACTION_PREP", choiceId: "ch04_extract_run", conditions: ["trust.npc_han_somyeong>=2"] },
  { chapterId: "CH04", eventId: "EV_CH04_LINE_PREP", choiceId: "ch04_line_people_first", conditions: ["reputation.jamsil_lower>=3"] },
  { chapterId: "CH05", eventId: "EV_CH05_DATA_ACCESS", choiceId: "ch05_data_broadcast", conditions: ["trust.npc_kim_ara>=2", "reputation.record_bureau>=3"] },
  { chapterId: "CH05", eventId: "EV_CH05_COOLING_MANIFOLD", choiceId: "ch05_manifold_keep_two", conditions: ["reputation.munjeong_logistics>=3"] },
  { chapterId: "CH05", eventId: "EV_CH05_BUNKER_RATIONS", choiceId: "ch05_bunker_respect_line", conditions: ["reputation.pangyo_survivors>=3"] },
] as const;

