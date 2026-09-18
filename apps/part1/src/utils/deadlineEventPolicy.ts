import type { GameState } from "../types/game";
import { PART1_DEADLINES } from "./survival";
import { effectiveQuestReceipt } from "./questReceipt";

/** Only the dedicated opportunity and its outcomes close. Shared main events remain open. */
export const DEADLINE_EVENT_ROUTES = [
  { questId: "qt_ch01_writer", blockedEventIds: [
    "EV_CH01_WRITER_RESCUE", "EV_CH01_AGENCY_OUTCOME_CH01_WRITER_RESCUE", "EV_CH01_AGENCY_OUTCOME_CH01_WRITER_LEAVE",
    "EV_CH01_WRITER_SAFEHOUSE", "EV_CH01_DIRECTOR98_CH01_WRITER_SAFE_LOOT", "EV_CH01_DIRECTOR98_CH01_WRITER_SAFE_SKIP",
  ], nextEventId: "EV_CH01_CACHE_SEARCH" },
  { questId: "qt_ch02_scan", blockedEventIds: ["EV_CH02_TIDE_SCAN"], nextEventId: null },
  { questId: "qt_ch02_sluice", blockedEventIds: [
    "EV_CH02_SLUICE_DIAGNOSTIC", "EV_CH02_AGENCY_OUTCOME_CH02_SLUICE_RESET", "EV_CH02_AGENCY_OUTCOME_CH02_SLUICE_BYPASS",
  ], nextEventId: "EV_CH02_SLICE_ESCAPE" },
  { questId: "qt_ch03_rescue", blockedEventIds: [
    "EV_CH03_RESCUE_DETOUR", "EV_CH03_RESCUE_DETOUR_OUTCOME_CH03_RESCUE_HELP", "EV_CH03_RESCUE_DETOUR_OUTCOME_CH03_RESCUE_MARK",
  ], nextEventId: "EV_CH03_GLASS_PREP" },
  { questId: "qt_ch04_vendor", blockedEventIds: [
    "EV_CH04_VENDOR_BARTER", "EV_CH04_VENDOR_BARTER_OUTCOME_CH04_VENDOR_TRADE", "EV_CH04_VENDOR_BARTER_OUTCOME_CH04_VENDOR_SKIP",
    "EV_CH04_VENDOR_BARTER_OUTCOME_CH04_VENDOR_FARM", "EV_CH04_VENDOR_BARTER_OUTCOME_CH04_VENDOR_REPAIR_TRADE",
  ], nextEventId: "EV_CH04_ROUTE_SELECTION" },
  { questId: "qt_ch05_relay", blockedEventIds: [
    "EV_CH05_ARC_RELAY", "EV_CH05_ARC_RELAY_OUTCOME_CH05_RELAY_LOCK", "EV_CH05_ARC_RELAY_OUTCOME_CH05_RELAY_BYPASS",
  ], nextEventId: "EV_CH05_DATA_ACCESS" },
];

type DeadlineEventState = Pick<GameState, "deadlineFlags" | "questTerminalStates" | "questResolutionReceipts" | "flags">;

export function expiredDeadlineEventRoute(eventId: string, state: DeadlineEventState): { questId: string; nextEventId: string | null; failText: string } | null {
  const route = DEADLINE_EVENT_ROUTES.find((entry) => entry.blockedEventIds.includes(eventId));
  if (!route || effectiveQuestReceipt(route.questId, state)) return null;
  const terminal = state.questTerminalStates?.[route.questId];
  const deadline = PART1_DEADLINES.find((entry) => entry.questId === route.questId)!;
  if (state.deadlineFlags[route.questId] !== "expired" && terminal?.reason !== "deadline" && !state.flags[deadline.failFlag]) return null;
  const nextEventId = route.questId === "qt_ch02_scan"
    ? state.flags.ch02_route_cold ? "EV_CH02_COLD_STORAGE" : state.flags.ch02_route_blackmarket ? "EV_CH02_BLACKMARKET" : null
    : route.nextEventId;
  return { questId: route.questId, nextEventId, failText: deadline.failText };
}
