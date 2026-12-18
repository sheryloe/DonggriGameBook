import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { contentLoader } from "../loaders/contentLoader";
import { playInventoryGain, playInventoryRemove, playPanelToggle } from "../utils/audio";
import type { BattleProgress, BattleResumeSnapshot, BattleState, Chapter, Choice, CombatRewardReceipt, CriticalFailureSource, EvidenceArchiveSource, GameEvent, GameState, LastChoiceReceipt, PendingTravel, RestKind } from "../types/game";
import { expireDeadlinesForState, getItemUseEffect, PART1_DEADLINES, survivalClockFromElapsedHours } from "../utils/survival";
import { clampRelationshipValue, isRelationshipStatKey } from "../utils/relationshipLedger";
import { closeChapterQuestLifecycle, failCurrentMainQuest } from "../utils/questLifecycle";
import { applyChoiceQuestReceipts, reconcileLegacyQuestReceipts } from "../utils/questReceipt";
import { isMedicalSupply } from "../utils/itemSemantics";
import { addInventoryQuantity, applyContextualItemTransaction, canonicalItemId, normalizeEquippedItems, normalizeInventoryState, removeInventoryQuantity, toggleEquippedItem, validInventoryQuantity } from "../utils/inventoryResourceSafety";
import { markEvidenceArchiveRead, migrateHeldEvidenceArchive, normalizeEvidenceArchive, recordEvidenceAcquisition } from "../utils/evidenceArchive";
import { ensureChapterSafehouseRestBudget, getSafehouseRestAvailability, initializeLegacySafehouseRestBudgets, normalizeSafehouseRestBudgets, SAFEHOUSE_REST_BUDGET_MAX } from "../utils/safehouseRest";
import { commitLastChoiceTransaction, normalizeLastChoiceReceipt, validateLastChoiceReceipt, type LastChoiceTransaction } from "../utils/lastChoiceReceipt";
import { commitCombatRewardTransaction, normalizeCombatRewardReceipt, validateCombatRewardReceipt, type CombatRewardTransaction } from "../utils/combatRewardReceipt";
import { createPart1SafeStateStorage, removePart1PersistedState } from "./part1SafeStorage";
import { buildTerminalFailureReceipt } from "../utils/terminalFailure";
import { withDirectionParticle } from "../utils/koreanLabels";
import { initialEncounterPressure, PRESSURE_OVERFLOW_RATIO } from "../utils/encounterResolver";
import runtimeClosure from "../content/runtimeClosure.json";

/** r220: the content id of this build, written into every save so a later build can tell whether the save predates a content revision. */
export const PART1_CONTENT_REVISION: string = String((runtimeClosure as { content_version?: unknown }).content_version ?? "");

interface GameStore extends GameState {
  setChapter: (chapterId: string) => void;
  setNode: (nodeId: string | null) => void;
  setEvent: (eventId: string | null) => void;
  setScreen: (screenId: string) => void;
  markPrologueSeen: () => void;
  addInventoryItem: (itemId: string, quantity: number) => void;
  recordEvidenceAcquisition: (itemId: string, quantity: number, source: EvidenceArchiveSource) => void;
  markEvidenceRead: (itemId: string) => void;
  removeInventoryItem: (itemId: string, quantity: number) => void;
  toggleEquipment: (itemId: string) => boolean;
  executeContextualItemTransaction: (transactionId: string) => boolean;
  consumeEncounterResource: (itemId: string, outcome: "success" | "partial", patternId: string) => boolean;
  setFlag: (key: string, value: boolean) => void;
  updateStat: (key: string, delta: number, source?: CriticalFailureSource) => void;
  setValue: (key: string, value: unknown) => void;
  markNodeVisited: (nodeId: string) => void;
  completeEvent: (eventId: string) => void;
  resetChapterState: (fieldActionBudget: number) => void;
  consumeFieldAction: (authoredMax: number, eventId: string) => void;
  startBattle: (enemyGroupId: string, context?: Partial<Pick<BattleState, "sourceEventId" | "pendingChoiceId" | "pendingChoiceEffects" | "pendingNextEventId">> & { isBoss?: boolean }) => void;
  endBattle: () => void;
  failRun: (failure: { kind: "turned" | "killed" | "collapsed"; title: string; body: string }) => void;
  addBattleLog: (message: string) => void;
  setBattleProgress: (progress: BattleProgress) => void;
  restoreBattle: (snapshot: BattleResumeSnapshot, pending: Pick<BattleState, "pendingChoiceId" | "pendingChoiceEffects" | "pendingNextEventId">) => void;
  updateThreatPressure: (delta: number) => void;
  advanceTime: (hours: number, reason?: string) => void;
  restAtSafehouse: (kind: RestKind) => boolean;
  useInventoryItem: (itemId: string) => boolean;
  useRuntimeRoleItem: (itemId: string) => boolean;
  failQuest: (questId: string, reason?: string) => void;
  closeChapterQuests: (chapter: Chapter) => void;
  recordQuestReceipts: (event: GameEvent, choice: Choice) => void;
  reconcileQuestReceipts: (chapters: Chapter[]) => void;
  commitLastChoiceReceipt: (transaction: LastChoiceTransaction, resolution: LastChoiceReceipt["resolution"]) => LastChoiceReceipt;
  reconcileLastChoiceReceipt: (chapters: Chapter[]) => void;
  commitCombatRewardReceipt: (transaction: CombatRewardTransaction) => CombatRewardReceipt;
  reconcileCombatRewardReceipt: (chapters: Chapter[]) => void;
  expireDeadlines: () => void;
  appendSurvivalLog: (message: string) => void;
  setDeadlineReturn: (screenId: string, eventId?: string | null) => void;
  clearDeadlineEvent: () => void;
  setPendingTravel: (travel: PendingTravel | null) => void;
  toggleInventory: () => void;
  toggleStats: () => void;
  resetRun: () => void;
  saveChapterCheckpoint: () => void;
  restoreChapterCheckpoint: () => boolean;
}

// Runtime only: every new encounter receives a new identity, including repeat attempts.
let battleInstanceSequence = 0;

export const PART1_SAVE_KEY = "donggri-part1-survival-save-v1";

const initialState: GameState = {
  currentChapterId: null,
  currentNodeId: null,
  currentEventId: null,
  currentScreenId: "PROLOGUE",
  prologueSeen: false,
  stats: {
    injury: 0,
    maxInjury: 100,
    infection: 0,
    maxInfection: 100,
    stamina: 100,
    maxStamina: 100,
    mental: 100,
    maxMental: 100,
    level: 1,
    exp: 0,
    noise: 0,
    contamination: 0,
    battery_charge: 100,
    filter_integrity: 100,
    heat: 0,
    temporary_resistance: 0,
    stagger: 0,
  },
  flags: {},
  inventory: [],
  equippedItems: {},
  inventoryQuarantineDiagnostics: [],
  itemRuntimeReceipts: [],
  evidenceArchive: {},
  day: 1,
  timeBlock: "새벽",
  elapsedHours: 0,
  chapterEnteredAt: {},
  deadlineFlags: {},
  failedQuestIds: [],
  missedQuestIds: [],
  questTerminalStates: {},
  questResolutionReceipts: {},
  questReceiptSchemaVersion: 3,
  lastChoiceReceipt: null,
  lastChoiceSequence: 0,
  lastCombatRewardReceipt: null,
  combatRewardSequence: 0,
  restCount: 0,
  survivalLog: ["Day 1 새벽: 방송동 진입 준비"],
  pendingDeadlineEvent: null,
  deadlineReturnScreen: null,
  deadlineReturnEventId: null,
  pendingTravel: null,
  contentRevision: PART1_CONTENT_REVISION || null,
  interruptedFightEventId: null,
  interruptedFightProgress: null,
  visitedNodes: [],
  completedEvents: [],
  chapterProgress: 0,
  fieldActionBudget: 0,
  chapterPeakStats: { injury: 0, infection: 0 },
  safehouseRestBudgets: {},
  battleState: null,
  failureState: null,
  saveSlots: {},
  chapterCheckpoint: null,
  isInventoryOpen: false,
  isStatsOpen: false,
};

const CHECKPOINT_KEYS = ["currentChapterId", "currentNodeId", "currentEventId", "prologueSeen", "stats", "flags", "inventory", "equippedItems", "inventoryQuarantineDiagnostics", "itemRuntimeReceipts", "evidenceArchive", "day", "timeBlock", "elapsedHours", "chapterEnteredAt", "deadlineFlags", "failedQuestIds", "missedQuestIds", "questTerminalStates", "questResolutionReceipts", "questReceiptSchemaVersion", "lastChoiceReceipt", "lastChoiceSequence", "lastCombatRewardReceipt", "combatRewardSequence", "restCount", "survivalLog", "pendingTravel", "visitedNodes", "completedEvents", "chapterProgress", "fieldActionBudget", "safehouseRestBudgets", "chapterPeakStats"] as const;

/** r260: the run as it stood at the boss scene, just before the choice that opened the fight. Tab memory only (the save format is unchanged), so a reload
 *  drops it. It is restored exactly, without the chapter restart's breather, so dying on purpose never heals. */
const PRE_BATTLE_KEYS = [...CHECKPOINT_KEYS, "pendingDeadlineEvent", "deadlineReturnScreen", "deadlineReturnEventId"] as const;
let preBattle: { chapterId: string; eventId: string; runMark: number | null; state: Partial<GameState> } | null = null;

export function capturePreBattle(): void {
  const state = useGameStore.getState();
  if (!state.currentChapterId || !state.currentEventId) return;
  const snapshot: Record<string, unknown> = {};
  for (const key of PRE_BATTLE_KEYS) snapshot[key] = JSON.parse(JSON.stringify(state[key] ?? null));
  preBattle = { chapterId: state.currentChapterId, eventId: state.currentEventId, runMark: state.chapterCheckpoint?.takenAt ?? null, state: snapshot as Partial<GameState> };
}

export function forgetPreBattle(): void {
  preBattle = null;
}

/** The kept state, only while the failure on screen is the death in that very fight of that very run (same chapter, event and chapter checkpoint). */
export function preBattleRetryState(state: Pick<GameState, "currentScreenId" | "failureState" | "chapterCheckpoint">): Partial<GameState> | null {
  if (!preBattle || state.currentScreenId !== "FAILURE") return null;
  const same = state.failureState?.chapterId === preBattle.chapterId && state.failureState.eventId === preBattle.eventId && (state.chapterCheckpoint?.takenAt ?? null) === preBattle.runMark;
  return same ? preBattle.state : null;
}

/** Back to the boss scene with its choices open. Single use: choosing the fight again takes a new one. */
export function restorePreBattle(): boolean {
  const snapshot = preBattleRetryState(useGameStore.getState());
  if (!snapshot) return false;
  preBattle = null;
  useGameStore.setState({ ...snapshot, currentScreenId: "EVENT", battleState: null, failureState: null, interruptedFightEventId: null, interruptedFightProgress: null, isInventoryOpen: false, isStatsOpen: false });
  return true;
}

function normalizeKey(value: string): string {
  return value.replace(/^(flag|item|loot):/u, "");
}

function clampStat(key: string, value: number, state: GameState): number {
  if (key === "injury") return Math.max(0, Math.min(Number(state.stats.maxInjury ?? 100), value));
  if (key === "infection") return Math.max(0, Math.min(Number(state.stats.maxInfection ?? 100), value));
  if (key === "stamina") return Math.max(0, Math.min(Number(state.stats.maxStamina ?? 100), value));
  if (key === "mental") return Math.max(0, Math.min(Number(state.stats.maxMental ?? 100), value));
  // Noise is a 0..200 pressure gauge: past 200 the encounter penalty is already maximal, so the HUD number stops climbing (WI-144).
  if (key === "noise") return Math.max(0, Math.min(Number(state.stats.maxNoise ?? 200), value));
  if (key === "contamination" || key === "heat" || key === "temporary_resistance" || key === "stagger") return Math.max(0, value);
  if (key === "battery_charge" || key === "filter_integrity") return Math.max(0, Math.min(100, value));
  if (isRelationshipStatKey(key)) return clampRelationshipValue(key, value);
  return value;
}

function applyItemEffectStats(state: GameState, effect: NonNullable<ReturnType<typeof getItemUseEffect>>): GameState["stats"] {
  const stats = { ...state.stats };
  for (const [key, delta] of Object.entries(effect.statDeltas)) {
    stats[key] = clampStat(key, Number(stats[key] ?? 0) + Number(delta), state);
  }
  for (const [key, value] of Object.entries(effect.statSets)) {
    stats[key] = clampStat(key, Number(value), state);
  }
  return stats;
}

function normalizeRelationshipStats(stats: GameState["stats"]): GameState["stats"] {
  return Object.fromEntries(Object.entries(stats).map(([key, value]) => {
    const numeric = Number(value);
    return [key, isRelationshipStatKey(key) && Number.isFinite(numeric) ? clampRelationshipValue(key, numeric) : value];
  }));
}

/** Death text for a body that stopped: names the place the run ended (the chapter node) instead of one wording for every chapter. */
export function killedFailureBody(chapterId: string | null | undefined, nodeId: string | null | undefined): string {
  const nodeName = chapterId && nodeId ? contentLoader.getChapter(chapterId)?.nodes.find((node) => node.node_id === nodeId)?.name : null;
  return `${nodeName ? `${nodeName}에서 ` : ""}부상이 한계에 닿아 몸이 멈췄다. 마지막 위치 신호는 그 자리에 남아 있다.`;
}

/** Death text for an infection that reached 100%: same shape as killedFailureBody (place, the number that ended it, where the last signal is). r209: replaced the line about the reader no longer breathing the same beat. */
export function turnedFailureBody(chapterId: string | null | undefined, nodeId: string | null | undefined): string {
  const nodeName = chapterId && nodeId ? contentLoader.getChapter(chapterId)?.nodes.find((node) => node.node_id === nodeId)?.name : null;
  return `${nodeName ? `${nodeName}에서 ` : ""}감염 위험이 100%에 닿아 몸이 더는 버티지 못했다. 마지막 위치 신호는 그 자리에 남아 있다.`;
}

function criticalFailurePatch(state: GameState, stats: GameState["stats"], source: CriticalFailureSource | undefined): Partial<GameState> {
  const lifecycle = () => failCurrentMainQuest(contentLoader.getChapter(state.currentChapterId ?? ""), { ...state, stats });
  // A run that already ended stays ended: later stat writes (stamina, noise, healing) must not
  // rebuild the failure receipt without a source and must not re-enter the failure screen.
  if (state.currentScreenId === "FAILURE" || state.failureState) return {};
  const crossedInfection = Number(state.stats.infection ?? 0) < Number(stats.maxInfection ?? 100);
  const crossedInjury = Number(state.stats.injury ?? 0) < Number(stats.maxInjury ?? 100);
  if (Number(stats.infection ?? 0) >= Number(stats.maxInfection ?? 100) && crossedInfection) {
    return {
      ...lifecycle(),
      battleState: null,
      currentScreenId: "FAILURE",
      failureState: {
        kind: "turned",
        title: "오염 전환",
        body: turnedFailureBody(state.currentChapterId, state.currentNodeId),
        chapterId: state.currentChapterId,
        eventId: state.currentEventId,
        nodeId: state.currentNodeId,
        receipt: buildTerminalFailureReceipt(state, source, "infection", Number(state.stats.infection ?? 0), Number(stats.infection ?? 0) - Number(state.stats.infection ?? 0), Number(stats.infection ?? 0)),
      },
    };
  }
  if (Number(stats.injury ?? 0) >= Number(stats.maxInjury ?? 100) && crossedInjury) {
    return {
      ...lifecycle(),
      battleState: null,
      currentScreenId: "FAILURE",
      failureState: {
        kind: "killed",
        title: "움직임이 끊긴 기록",
        body: killedFailureBody(state.currentChapterId, state.currentNodeId),
        chapterId: state.currentChapterId,
        eventId: state.currentEventId,
        nodeId: state.currentNodeId,
        receipt: buildTerminalFailureReceipt(state, source, "injury", Number(state.stats.injury ?? 0), Number(stats.injury ?? 0) - Number(state.stats.injury ?? 0), Number(stats.injury ?? 0)),
      },
    };
  }
  return {};
}

function applyDeadlineState(state: GameState): Pick<GameState, "deadlineFlags" | "failedQuestIds" | "questTerminalStates" | "flags" | "survivalLog" | "pendingDeadlineEvent"> {
  const expired = expireDeadlinesForState(state);
  const questTerminalStates = { ...state.questTerminalStates };
  for (const questId of expired.failedQuestIds) {
    if (questTerminalStates[questId]) continue;
    const deadline = PART1_DEADLINES.find((entry) => entry.questId === questId);
    if (!deadline) continue;
    questTerminalStates[questId] = {
      status: "failed",
      reason: "deadline",
      chapterId: deadline.chapterId,
      elapsedHours: Number(state.elapsedHours ?? 0),
    };
  }
  return {
    deadlineFlags: expired.deadlineFlags,
    failedQuestIds: expired.failedQuestIds,
    questTerminalStates,
    flags: expired.flags,
    survivalLog: expired.survivalLog,
    pendingDeadlineEvent: expired.pendingDeadlineEvent,
  };
}

/** Old saves carry no peak record: start it at the saved stats so the result never shows a peak below the current value. */
function normalizeChapterPeakStats(saved: unknown, stats: GameState["stats"]): GameState["chapterPeakStats"] {
  const raw = (saved ?? {}) as Partial<GameState["chapterPeakStats"]>;
  const injury = Number(stats.injury ?? 0);
  const infection = Number(stats.infection ?? stats.contamination ?? 0);
  return {
    injury: Math.max(injury, Number.isFinite(Number(raw.injury)) ? Number(raw.injury) : 0),
    infection: Math.max(infection, Number.isFinite(Number(raw.infection)) ? Number(raw.infection) : 0),
  };
}

function withRevisionFields(saved: Partial<GameState>): Partial<GameState> {
  return {
    ...saved,
    contentRevision: typeof saved.contentRevision === "string" ? saved.contentRevision : null,
    interruptedFightEventId: typeof saved.interruptedFightEventId === "string" ? saved.interruptedFightEventId : null,
    interruptedFightProgress: normalizeBattleResume(saved.interruptedFightProgress),
  };
}

/** r224: a fight snapshot from a save, kept only when every number and name in it has the shape the screen writes (anything else is dropped and the fight reopens from its first state). */
function normalizeBattleResume(value: unknown): BattleResumeSnapshot | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<BattleResumeSnapshot> & { progress?: Partial<BattleProgress> };
  const finite = (input: unknown, min: number, max: number): number | null => (typeof input === "number" && Number.isFinite(input) && input >= min && input <= max ? input : null);
  const progress = raw.progress;
  if (typeof raw.sourceEventId !== "string" || typeof raw.enemyGroupId !== "string" || !progress || typeof progress !== "object") return null;
  const threatPressure = finite(raw.threatPressure, 0, 1000);
  const maxThreatPressure = finite(raw.maxThreatPressure, 1, 1000);
  const turn = finite(raw.turn, 0, 1000);
  const rounds = finite(progress.rounds, 0, 1000);
  if (threatPressure === null || maxThreatPressure === null || turn === null || rounds === null) return null;
  if (raw.encounterKind !== "infected" && raw.encounterKind !== "human" && raw.encounterKind !== "environment") return null;
  const used: Record<string, number> = {};
  for (const [patternId, count] of Object.entries(progress.used && typeof progress.used === "object" ? progress.used : {})) {
    const safe = finite(count, 0, 100);
    if (safe !== null && /^[a-z0-9_]{1,60}$/iu.test(patternId)) used[patternId] = Math.floor(safe);
  }
  const tally = progress.tally && typeof progress.tally === "object" ? progress.tally : { success: 0, partial: 0, failure: 0 };
  const start = progress.start && typeof progress.start === "object" ? progress.start : null;
  const startValues = start ? [finite(start.injury, -1000, 1000), finite(start.infection, -1000, 1000), finite(start.noise, -1000, 1000), finite(start.stamina, -1000, 1000)] : null;
  return {
    sourceEventId: raw.sourceEventId,
    enemyGroupId: raw.enemyGroupId,
    primaryEnemyId: typeof raw.primaryEnemyId === "string" ? raw.primaryEnemyId : undefined,
    turn,
    threatPressure,
    maxThreatPressure,
    encounterKind: raw.encounterKind,
    pendingChoiceId: typeof raw.pendingChoiceId === "string" ? raw.pendingChoiceId : undefined,
    log: Array.isArray(raw.log) ? raw.log.filter((line): line is string => typeof line === "string").slice(-12) : [],
    progress: {
      used,
      read: progress.read === true,
      recovery: progress.recovery === true,
      rounds: Math.floor(rounds),
      tally: { success: Math.max(0, Math.floor(Number(tally.success) || 0)), partial: Math.max(0, Math.floor(Number(tally.partial) || 0)), failure: Math.max(0, Math.floor(Number(tally.failure) || 0)) },
      lost: progress.lost === true ? true : undefined,
      start: startValues && startValues.every((entry) => entry !== null) ? { injury: startValues[0] as number, infection: startValues[1] as number, noise: startValues[2] as number, stamina: startValues[3] as number } : null,
    },
  };
}

/** r224: the fight the BATTLE screen is showing, as the save carries it (null when there is none or the screen has not written its progress yet). */
function battleResumeSnapshot(state: Pick<GameState, "battleState" | "currentScreenId" | "currentEventId">): BattleResumeSnapshot | null {
  const battle = state.battleState;
  if (state.currentScreenId !== "BATTLE" || !battle?.active || !battle.progress) return null;
  const sourceEventId = battle.sourceEventId ?? state.currentEventId;
  if (!sourceEventId) return null;
  return {
    sourceEventId,
    enemyGroupId: battle.enemyGroupId,
    primaryEnemyId: battle.primaryEnemyId,
    turn: battle.turn,
    threatPressure: battle.threatPressure,
    maxThreatPressure: battle.maxThreatPressure,
    encounterKind: battle.encounterKind,
    pendingChoiceId: battle.pendingChoiceId,
    log: battle.log.slice(-12),
    progress: battle.progress,
  };
}

function normalizeHydratedScreen(screenId: string | null | undefined): string {
  if (!screenId || screenId === "BATTLE") return "CHAPTER_MAP";
  return screenId;
}

/** r160 (2026-10-27, user-approved after the r159 rescore, rows 35/93): a restart from the chapter checkpoint used to begin with the very numbers
 *  that ended the run (injury 99%, stamina 0, noise 200 at the start of chapter 5: six restarts, six deaths). Taking a breath before going back in
 *  halves what is above the danger line and lifts stamina to a floor; numbers at or below the line are left alone, so a healthy restart changes nothing. */
export const DEATH_RESTART_RECOVERY = { halveAbove: { injury: 50, infection: 50, noise: 100 }, staminaFloor: 30 } as const;
export function deathRestartRecovery(stats: Record<string, unknown> | null | undefined): { stats: Record<string, unknown>; changes: Array<{ key: "injury" | "infection" | "noise" | "stamina"; label: string; unit: string; from: number; to: number }> } {
  const source = { ...(stats ?? {}) } as Record<string, unknown>;
  const changes: Array<{ key: "injury" | "infection" | "noise" | "stamina"; label: string; unit: string; from: number; to: number }> = [];
  const labels = { injury: ["부상", "%"], infection: ["감염 위험", "%"], noise: ["소음", ""], stamina: ["기력", ""] } as const;
  for (const key of ["injury", "infection", "noise"] as const) {
    const from = Number(source[key] ?? 0);
    if (from > DEATH_RESTART_RECOVERY.halveAbove[key]) {
      const to = Math.ceil(from / 2);
      source[key] = to;
      changes.push({ key, label: labels[key][0], unit: labels[key][1], from, to });
    }
  }
  const staminaFrom = Number(source.stamina ?? 0);
  const staminaTo = Math.min(Number(source.maxStamina ?? 100), DEATH_RESTART_RECOVERY.staminaFloor);
  if (staminaFrom < staminaTo) {
    source.stamina = staminaTo;
    changes.push({ key: "stamina", label: labels.stamina[0], unit: labels.stamina[1], from: staminaFrom, to: staminaTo });
  }
  return { stats: source, changes };
}

/** How much a medical supply heals (부상·감염·오염 combined): the first-aid rest spends the weakest one first. */
export function medicalStrength(effect: ReturnType<typeof getItemUseEffect>): number {
  const deltas = effect?.statDeltas ?? {};
  return Math.abs(Number(deltas.injury ?? 0)) + Math.abs(Number(deltas.infection ?? 0)) + Math.abs(Number(deltas.contamination ?? 0));
}

export const useGameStore = create<GameStore>()(
  persist(
    (set) => ({
      ...initialState,
      // Stamp the entry hour once per chapter so its deadlines start here and a
      // later chapter's quest can never expire before the player reaches it.
      setChapter: (chapterId) => set((state) => ({
        currentChapterId: chapterId,
        // A new chapter starts its own peak record from where the run stands now.
        chapterPeakStats: state.currentChapterId === chapterId
          ? state.chapterPeakStats ?? { injury: Number(state.stats.injury ?? 0), infection: Number(state.stats.infection ?? state.stats.contamination ?? 0) }
          : { injury: Number(state.stats.injury ?? 0), infection: Number(state.stats.infection ?? state.stats.contamination ?? 0) },
        chapterEnteredAt: state.chapterEnteredAt?.[chapterId] === undefined
          ? { ...(state.chapterEnteredAt ?? {}), [chapterId]: Number(state.elapsedHours ?? 0) }
          : state.chapterEnteredAt,
        safehouseRestBudgets: ensureChapterSafehouseRestBudget(state.safehouseRestBudgets, chapterId),
      })),
      setNode: (nodeId) => set({ currentNodeId: nodeId }),
      setEvent: (eventId) => set({ currentEventId: eventId }),
      setScreen: (screenId) => set({ currentScreenId: screenId }),
      markPrologueSeen: () => set({ prologueSeen: true, currentScreenId: "BRIEFING" }),
      addInventoryItem: (itemId, quantity) => set((state) => {
        const inventory = addInventoryQuantity(state.inventory, itemId, quantity);
        if (!inventory) return {};
        playInventoryGain();
        return { inventory };
      }),
      recordEvidenceAcquisition: (itemId, quantity, source) => set((state) => ({ evidenceArchive: recordEvidenceAcquisition(state.evidenceArchive, itemId, quantity, source, state.elapsedHours) })),
      markEvidenceRead: (itemId) => set((state) => ({ evidenceArchive: markEvidenceArchiveRead(state.evidenceArchive, itemId) })),
      removeInventoryItem: (itemId, quantity) => set((state) => {
        const inventory = removeInventoryQuantity(state.inventory, itemId, quantity);
        if (!inventory) return {};
        playInventoryRemove();
        return { inventory, equippedItems: normalizeEquippedItems(state.equippedItems, inventory, (candidateId) => contentLoader.getItem(candidateId)) };
      }),
      toggleEquipment: (itemId) => {
        let toggled = false;
        set((state) => {
          const equippedItems = toggleEquippedItem(state.equippedItems, state.inventory, itemId, (candidateId) => contentLoader.getItem(candidateId));
          if (!equippedItems) return {};
          toggled = true;
          return { equippedItems, survivalLog: [...state.survivalLog, `장비 변경: ${contentLoader.getItem(itemId)?.name_ko ?? itemId}`].slice(-30) };
        });
        return toggled;
      },
      executeContextualItemTransaction: (transactionId) => {
        let applied = false;
        set((state) => {
          const patch = applyContextualItemTransaction(state, transactionId);
          if (!patch) return {};
          applied = true;
          playInventoryRemove();
          if ((patch.inventory?.length ?? 0) >= state.inventory.length) playInventoryGain();
          return patch;
        });
        return applied;
      },
      consumeEncounterResource: (itemId, outcome, patternId) => {
        let consumed = false;
        set((state) => {
          const normalizedItemId = canonicalItemId(itemId);
          if (!normalizedItemId || validInventoryQuantity(1) === null || !state.inventory.some((entry) => entry.item_id === normalizedItemId && entry.quantity > 0)) return {};
          const inventory = removeInventoryQuantity(state.inventory, normalizedItemId, 1);
          if (!inventory) return {};
          consumed = true;
          playInventoryRemove();
          return {
            inventory,
            itemRuntimeReceipts: [...state.itemRuntimeReceipts, { id: `${patternId}:${state.itemRuntimeReceipts.length}`, kind: "encounter_resource" as const, itemIds: [normalizedItemId], outcome, chapterId: state.currentChapterId, eventId: state.currentEventId }].slice(-100),
          };
        });
        return consumed;
      },
      setFlag: (key, value) => set((state) => ({ flags: { ...state.flags, [normalizeKey(key)]: value } })),
      updateStat: (key, delta, source) => set((state) => {
        const current = Number(state.stats[key] ?? 0);
        const stats = { ...state.stats, [key]: clampStat(key, current + delta, state) };
        return { stats, ...criticalFailurePatch(state, stats, source) };
      }),
      setValue: (key, value) => set((state) => {
        const normalizedKey = normalizeKey(key);
        const numeric = Number(value);
        const nextValue = isRelationshipStatKey(normalizedKey) && Number.isFinite(numeric) ? clampRelationshipValue(normalizedKey, numeric) : value;
        return { stats: { ...state.stats, [normalizedKey]: nextValue } };
      }),
      markNodeVisited: (nodeId) => set((state) => ({ visitedNodes: state.visitedNodes.includes(nodeId) ? state.visitedNodes : [...state.visitedNodes, nodeId] })),
      completeEvent: (eventId) => set((state) => ({ completedEvents: state.completedEvents.includes(eventId) ? state.completedEvents : [...state.completedEvents, eventId], chapterProgress: state.completedEvents.includes(eventId) ? state.chapterProgress : state.chapterProgress + 1 })),
      resetChapterState: (fieldActionBudget) => { forgetPreBattle(); set({ visitedNodes: [], chapterProgress: 0, fieldActionBudget: Math.max(0, Math.floor(Number(fieldActionBudget) || 0)), currentNodeId: null, currentEventId: null, battleState: null, failureState: null, pendingDeadlineEvent: null, deadlineReturnScreen: null, deadlineReturnEventId: null, pendingTravel: null }); },
      consumeFieldAction: (authoredMax, eventId) => set((state) => {
        const safeMax = Math.max(0, Math.floor(Number(authoredMax) || 0));
        const current = Math.min(safeMax, Math.max(0, Math.floor(Number(state.fieldActionBudget) || 0)));
        const next = Math.max(0, current - 1);
        return {
          fieldActionBudget: next,
          // Gamer review 19/30: the log printed the raw event id under a third name for the budget; it now names the
          // place in the words the map uses (「추가 탐색」).
          survivalLog: [...state.survivalLog, `추가 탐색: ${contentLoader.getChapter(state.currentChapterId ?? "")?.events.find((entry) => entry.event_id === eventId)?.title ?? "이미 뒤진 곳"} 다시 뒤짐 (남은 횟수 ${next}/${safeMax})`].slice(-30),
        };
      }),
      startBattle: (enemyGroupId, context = {}) => {
        const { enemyId, enemy, encounter } = contentLoader.getPrimaryEnemy(enemyGroupId);
        const basePressure = Number(enemy?.base_stats?.noise_response ?? enemy?.speed ?? enemy?.level ?? 12);
        const archetype = String(enemy?.archetype ?? enemyId).toLowerCase();
        const encounterKind = archetype.includes("human") || archetype.includes("raider") || archetype.includes("survivor") ? "human" : "infected";
        // Gamer review 34/38 (2026-10-12): ordinary fights start low, bosses high; human threats stay on the ordinary tier.
        const isBoss = encounterKind !== "human" && (context.isBoss === true || archetype === "boss" || encounter?.threat_level === "boss");
        const initialPressure = initialEncounterPressure(basePressure, isBoss);
        set({ battleState: {
          instanceId: ++battleInstanceSequence,
          active: true,
          enemyGroupId,
          primaryEnemyId: enemyId,
          turn: 1,
          log: ["[조우] 소리가 먼저 닿았다. 위협과의 거리를 다시 재야 한다."],
          threatPressure: initialPressure,
          maxThreatPressure: initialPressure,
          encounterKind,
          sourceEventId: context.sourceEventId,
          pendingChoiceId: context.pendingChoiceId,
          pendingChoiceEffects: [...(context.pendingChoiceEffects ?? [])],
          pendingNextEventId: context.pendingNextEventId ?? null,
        } });
      },
      endBattle: () => set({ battleState: null }),
      // r224: the screen holds its round state in React; it goes into the battle record after every card so the save can carry it.
      setBattleProgress: (progress) => set((state) => (state.battleState ? { battleState: { ...state.battleState, progress } } : {})),
      // r224: reopens a fight a reload cut short at the round it stood at (pressure, the log, the cards used). The choice that started it comes in again from the authored event.
      restoreBattle: (snapshot, pending) => {
        set({ battleState: {
          instanceId: ++battleInstanceSequence,
          active: true,
          enemyGroupId: snapshot.enemyGroupId,
          primaryEnemyId: snapshot.primaryEnemyId,
          turn: snapshot.turn,
          log: [...snapshot.log, "[재개] 새로고침 전의 교전을 그 자리에서 이어 간다."],
          threatPressure: snapshot.threatPressure,
          maxThreatPressure: snapshot.maxThreatPressure,
          encounterKind: snapshot.encounterKind,
          sourceEventId: snapshot.sourceEventId,
          pendingChoiceId: pending.pendingChoiceId,
          pendingChoiceEffects: [...(pending.pendingChoiceEffects ?? [])],
          pendingNextEventId: pending.pendingNextEventId ?? null,
          progress: snapshot.progress,
        } });
      },
      failRun: (failure) => set((state) => ({ ...failCurrentMainQuest(contentLoader.getChapter(state.currentChapterId ?? ""), state), battleState: null, currentScreenId: "FAILURE", failureState: { ...failure, chapterId: state.currentChapterId, eventId: state.currentEventId, nodeId: state.currentNodeId } })),
      addBattleLog: (message) => set((state) => ({ battleState: state.battleState ? { ...state.battleState, log: [...state.battleState.log, message] } : null })),
      updateThreatPressure: (delta) => set((state) => {
        if (!state.battleState) return { battleState: null };
        // A failure raises the pressure (negative relief); it may climb past the start up to PRESSURE_OVERFLOW_RATIO × start
        // so recovering from a bad pick takes longer, while the meter itself still reads at most 100%.
        const ceiling = Math.max(0, Number(state.battleState.maxThreatPressure ?? 0)) * PRESSURE_OVERFLOW_RATIO;
        const next = Number(state.battleState.threatPressure ?? 0) + delta;
        return { battleState: { ...state.battleState, threatPressure: Math.max(0, ceiling > 0 ? Math.min(ceiling, next) : next) } };
      }),
      advanceTime: (hours, reason) => set((state) => {
        const elapsedHours = Math.max(0, Number(state.elapsedHours ?? 0) + Math.max(0, hours));
        const { day, timeBlock } = survivalClockFromElapsedHours(elapsedHours);
        const survivalLog = reason ? [...state.survivalLog, `Day ${day} ${timeBlock}: ${reason} (+${hours}시간)`].slice(-30) : state.survivalLog;
        const nextState: GameState = { ...state, elapsedHours, day, timeBlock, survivalLog };
        return { elapsedHours, day, timeBlock, ...applyDeadlineState(nextState) };
      }),
      restAtSafehouse: (kind) => {
        let rested = false;
        set((state) => {
          const availability = getSafehouseRestAvailability(kind, state, (itemId) => contentLoader.getItem(itemId));
          if (!availability.allowed || !state.currentChapterId) return {};
          const medicalEntry = kind === "medical" ? state.inventory
            .filter((entry) => entry.quantity > 0 && isMedicalSupply(contentLoader.getItem(entry.item_id)))
            .map((entry) => ({ entry, strength: medicalStrength(getItemUseEffect(contentLoader.getItem(entry.item_id))) }))
            .sort((left, right) => left.strength - right.strength || left.entry.item_id.localeCompare(right.entry.item_id))[0]?.entry : undefined;
          const restSpec = {
            // 2026-09-14 (WI-138): four rests across five chapters still ended CH05 at 0% stamina, locking 3/4
            // encounter patterns. Rest now returns roughly one chapter of field actions.
            short: { hours: 2, injury: -12, infection: 0, stamina: 24, mental: 8, noise: -4, label: "짧은 휴식" },
            medical: { hours: 3, injury: -25, infection: -10, stamina: 12, mental: 6, noise: -2, label: "응급 처치" },
            overnight: { hours: 10, injury: -35, infection: -8, stamina: 48, mental: 28, noise: -15, label: "하룻밤 쉼" },
          }[kind];
          const elapsedHours = Math.max(0, Number(state.elapsedHours ?? 0) + restSpec.hours);
          const { day, timeBlock } = survivalClockFromElapsedHours(elapsedHours);
          const stats = {
            ...state.stats,
            injury: clampStat("injury", Number(state.stats.injury ?? 0) + restSpec.injury, state),
            infection: clampStat("infection", Number(state.stats.infection ?? 0) + restSpec.infection, state),
            contamination: clampStat("contamination", Number(state.stats.contamination ?? 0) + restSpec.infection, state),
            stamina: clampStat("stamina", Number(state.stats.stamina ?? 0) + restSpec.stamina, state),
            mental: clampStat("mental", Number(state.stats.mental ?? 0) + restSpec.mental, state),
            noise: clampStat("noise", Number(state.stats.noise ?? 0) + restSpec.noise, state),
          };
          const inventory = medicalEntry ? removeInventoryQuantity(state.inventory, medicalEntry.item_id, 1) ?? state.inventory : state.inventory;
          const remaining = Math.max(0, availability.remaining - 1);
          const safehouseRestBudgets = { ...state.safehouseRestBudgets, [state.currentChapterId]: remaining };
          const restCount = state.restCount + 1;
          const medicalLabel = medicalEntry ? ` · ${contentLoader.getItem(medicalEntry.item_id)?.name_ko ?? medicalEntry.item_id} 1개 소모` : "";
          const survivalLog = [...state.survivalLog, `Day ${day} ${timeBlock}: ${withDirectionParticle(restSpec.label)} 몸을 추슬렀다. (+${restSpec.hours}시간) · 휴식 ${remaining}/${SAFEHOUSE_REST_BUDGET_MAX} 남음${medicalLabel}`].slice(-30);
          if (medicalEntry) playInventoryRemove();
          rested = true;
          const nextState: GameState = { ...state, elapsedHours, day, timeBlock, stats, inventory, restCount, safehouseRestBudgets, survivalLog };
          return { elapsedHours, day, timeBlock, stats, inventory, restCount, safehouseRestBudgets, ...applyDeadlineState(nextState), ...criticalFailurePatch(nextState, stats, undefined) };
        });
        return rested;
      },
      useInventoryItem: (itemId) => {
        let used = false;
        set((state) => {
          const normalizedItemId = normalizeKey(itemId);
          const entry = state.inventory.find((item) => item.item_id === normalizedItemId);
          const itemData = contentLoader.getItem(normalizedItemId);
          const effect = getItemUseEffect(itemData);
          if (!entry || !effect) return {};
          const stats = applyItemEffectStats(state, effect);
          const changed = Object.keys({ ...effect.statDeltas, ...effect.statSets }).some((key) => Number(stats[key] ?? 0) !== Number(state.stats[key] ?? 0));
          if (!changed) return {};
          used = true;
          const inventory = effect.consume ? removeInventoryQuantity(state.inventory, normalizedItemId, 1) : state.inventory;
          if (!inventory) return {};
          const survivalLog = [...state.survivalLog, `물자 사용: ${itemData?.name_ko ?? normalizedItemId} (${effect.label})`].slice(-30);
          if (effect.consume) playInventoryRemove();
          const nextState: GameState = { ...state, stats, inventory, survivalLog };
          const receipt = { id: `use:${normalizedItemId}:${state.itemRuntimeReceipts.length}`, kind: "typed_item_use" as const, itemIds: [normalizedItemId], outcome: "success" as const, chapterId: state.currentChapterId, eventId: state.currentEventId };
          return { stats, inventory, survivalLog, itemRuntimeReceipts: [...state.itemRuntimeReceipts, receipt].slice(-100), ...criticalFailurePatch(nextState, stats, undefined) };
        });
        return used;
      },
      useRuntimeRoleItem: (itemId) => {
        let used = false;
        set((state) => {
          const normalizedItemId = canonicalItemId(itemId);
          if (normalizedItemId !== "itm_portable_charger" || Number(state.stats.battery_charge ?? 0) >= 100) return {};
          if (!state.inventory.some((entry) => entry.item_id === normalizedItemId && entry.quantity > 0)) return {};
          const inventory = removeInventoryQuantity(state.inventory, normalizedItemId, 1);
          if (!inventory) return {};
          used = true;
          playInventoryRemove();
          const stats = { ...state.stats, battery_charge: Math.min(100, Number(state.stats.battery_charge ?? 0) + 25) };
          const receipt = { id: `runtime-use:${normalizedItemId}:${state.itemRuntimeReceipts.length}`, kind: "typed_item_use" as const, itemIds: [normalizedItemId], outcome: "success" as const, chapterId: state.currentChapterId, eventId: state.currentEventId };
          return { inventory, stats, itemRuntimeReceipts: [...state.itemRuntimeReceipts, receipt].slice(-100), survivalLog: [...state.survivalLog, "물자 사용: 휴대 충전기 (배터리 +25)"].slice(-30) };
        });
        return used;
      },
      failQuest: (questId, reason) => set((state) => {
        const deadline = PART1_DEADLINES.find((entry) => entry.questId === questId);
        return {
          failedQuestIds: state.failedQuestIds.includes(questId) ? state.failedQuestIds : [...state.failedQuestIds, questId],
          deadlineFlags: { ...state.deadlineFlags, [questId]: "expired" },
          questTerminalStates: {
            ...state.questTerminalStates,
            [questId]: state.questTerminalStates[questId] ?? {
              status: "failed",
              reason: "deadline",
              chapterId: deadline?.chapterId ?? state.currentChapterId ?? "",
              elapsedHours: Number(state.elapsedHours ?? 0),
            },
          },
          survivalLog: [...state.survivalLog, `기한 실패: ${reason ?? questId}`].slice(-30),
        };
      }),
      closeChapterQuests: (chapter) => set((state) => closeChapterQuestLifecycle(chapter, state)),
      recordQuestReceipts: (event, choice) => set((state) => applyChoiceQuestReceipts(state, event, choice, state.currentChapterId ?? "")),
      reconcileQuestReceipts: (chapters) => set((state) => reconcileLegacyQuestReceipts(chapters, state)),
      commitLastChoiceReceipt: (transaction, resolution) => {
        let committed!: LastChoiceReceipt;
        set((state) => {
          const sequence = Math.max(0, Math.floor(Number(state.lastChoiceSequence) || 0)) + 1;
          committed = commitLastChoiceTransaction(transaction, sequence, state.elapsedHours, resolution);
          return { lastChoiceReceipt: committed, lastChoiceSequence: sequence };
        });
        return committed;
      },
      reconcileLastChoiceReceipt: (chapters) => set((state) => {
        const normalized = normalizeLastChoiceReceipt(state.lastChoiceReceipt);
        const chapter = chapters.find((entry) => entry.chapter_id === state.currentChapterId);
        const validated = validateLastChoiceReceipt(normalized, chapter, contentLoader);
        const completed = validated?.resolution === "interrupted_failure" || Boolean(validated && state.completedEvents.includes(validated.sourceEventId));
        const temporal = Boolean(validated && validated.sequence <= Math.max(0, Number(state.lastChoiceSequence) || 0) && validated.committedAtElapsedHours <= Number(state.elapsedHours ?? 0));
        const lastChoiceReceipt = completed && temporal ? validated : null;
        return lastChoiceReceipt === state.lastChoiceReceipt ? {} : { lastChoiceReceipt };
      }),
      commitCombatRewardReceipt: (transaction) => {
        let committed!: CombatRewardReceipt;
        set((state) => {
          const sequence = Math.max(0, Math.floor(Number(state.combatRewardSequence) || 0)) + 1;
          committed = commitCombatRewardTransaction(transaction, sequence, state.elapsedHours);
          return { lastCombatRewardReceipt: committed, combatRewardSequence: sequence };
        });
        return committed;
      },
      reconcileCombatRewardReceipt: (chapters) => set((state) => {
        const normalized = normalizeCombatRewardReceipt(state.lastCombatRewardReceipt);
        const chapter = chapters.find((entry) => entry.chapter_id === normalized?.chapterId);
        const validated = validateCombatRewardReceipt(normalized, chapter);
        const completed = Boolean(validated && state.completedEvents.includes(validated.sourceEventId));
        const temporal = Boolean(validated && validated.sequence <= Math.max(0, Number(state.combatRewardSequence) || 0) && validated.committedAtElapsedHours <= Number(state.elapsedHours ?? 0));
        const lastCombatRewardReceipt = completed && temporal ? validated : null;
        return lastCombatRewardReceipt === state.lastCombatRewardReceipt ? {} : { lastCombatRewardReceipt };
      }),
      expireDeadlines: () => set((state) => applyDeadlineState(state)),
      appendSurvivalLog: (message) => set((state) => ({ survivalLog: [...state.survivalLog, message].slice(-30) })),
      setDeadlineReturn: (screenId, eventId = null) => set({ deadlineReturnScreen: screenId, deadlineReturnEventId: eventId }),
      clearDeadlineEvent: () => set({ pendingDeadlineEvent: null, deadlineReturnScreen: null, deadlineReturnEventId: null }),
      setPendingTravel: (pendingTravel) => set({ pendingTravel }),
      toggleInventory: () => set((state) => { const nextOpen = !state.isInventoryOpen; playPanelToggle(nextOpen); return { isInventoryOpen: nextOpen, isStatsOpen: false }; }),
      toggleStats: () => set((state) => { const nextOpen = !state.isStatsOpen; playPanelToggle(nextOpen); return { isStatsOpen: nextOpen, isInventoryOpen: false }; }),
      resetRun: () => { forgetPreBattle(); set({ ...initialState }); },
      saveChapterCheckpoint: () => set((state) => {
        if (!state.currentChapterId) return {};
        const snapshot: Record<string, unknown> = {};
        for (const key of CHECKPOINT_KEYS) snapshot[key] = JSON.parse(JSON.stringify(state[key] ?? null));
        return { chapterCheckpoint: { chapterId: state.currentChapterId, takenAt: Date.now(), state: snapshot } };
      }),
      restoreChapterCheckpoint: () => {
        const checkpoint = useGameStore.getState().chapterCheckpoint;
        if (!checkpoint) return false;
        forgetPreBattle();
        const snapshot = checkpoint.state as Partial<GameState>;
        // Snapshots taken before chapterPeakStats existed carry none: the peak restarts from the snapshot's own stats, so a
        // failed attempt's high-water mark never survives the retry (the tracker only raises, so it stays put).
        const recovery = deathRestartRecovery((snapshot.stats ?? useGameStore.getState().stats) as Record<string, unknown>);
        const restartStats = recovery.stats as GameState["stats"];
        const chapterPeakStats = normalizeChapterPeakStats(snapshot.chapterPeakStats, restartStats);
        const recoveryLog = recovery.changes.length
          ? [`Day ${snapshot.day ?? 1} ${snapshot.timeBlock ?? ""}: 숨을 고르고 장에 다시 들어간다. (${recovery.changes.map((row) => `${row.label} ${row.from}${row.unit}→${row.to}${row.unit}`).join(" · ")})`]
          : [];
        set({ ...snapshot, stats: restartStats, survivalLog: [...(snapshot.survivalLog ?? []), ...recoveryLog].slice(-30), chapterPeakStats, battleState: null, failureState: null, pendingDeadlineEvent: null, deadlineReturnScreen: null, deadlineReturnEventId: null, currentScreenId: "BRIEFING", isInventoryOpen: false, isStatsOpen: false });
        return true;
      },
    }),
    {
      name: PART1_SAVE_KEY,
      // Persistence migration lineage: version: 7 added equipment; version 8 adds pending travel.
      version: 8,
      // Equipment validation needs the item catalog; App hydrates after content bootstrap.
      skipHydration: true,
      storage: createJSONStorage(() => createPart1SafeStateStorage(localStorage)),
      partialize: (state) => ({ currentChapterId: state.currentChapterId, currentNodeId: state.currentNodeId, currentEventId: state.currentEventId, currentScreenId: normalizeHydratedScreen(state.currentScreenId), prologueSeen: state.prologueSeen, stats: state.stats, flags: state.flags, inventory: state.inventory, equippedItems: state.equippedItems, inventoryQuarantineDiagnostics: state.inventoryQuarantineDiagnostics, itemRuntimeReceipts: state.itemRuntimeReceipts, evidenceArchive: state.evidenceArchive, day: state.day, timeBlock: state.timeBlock, elapsedHours: state.elapsedHours, chapterEnteredAt: state.chapterEnteredAt, deadlineFlags: state.deadlineFlags, failedQuestIds: state.failedQuestIds, missedQuestIds: state.missedQuestIds, questTerminalStates: state.questTerminalStates, questResolutionReceipts: state.questResolutionReceipts, questReceiptSchemaVersion: state.questReceiptSchemaVersion, lastChoiceReceipt: state.lastChoiceReceipt, lastChoiceSequence: state.lastChoiceSequence, lastCombatRewardReceipt: state.lastCombatRewardReceipt, combatRewardSequence: state.combatRewardSequence, restCount: state.restCount, survivalLog: state.survivalLog, pendingDeadlineEvent: state.pendingDeadlineEvent, deadlineReturnScreen: state.deadlineReturnScreen, deadlineReturnEventId: state.deadlineReturnEventId, pendingTravel: state.pendingTravel, contentRevision: state.contentRevision, interruptedFightEventId: state.currentScreenId === "BATTLE" ? (state.battleState?.sourceEventId ?? state.currentEventId ?? null) : state.interruptedFightEventId, interruptedFightProgress: state.currentScreenId === "BATTLE" ? battleResumeSnapshot(state) : state.interruptedFightProgress, visitedNodes: state.visitedNodes, completedEvents: state.completedEvents, chapterProgress: state.chapterProgress, fieldActionBudget: state.fieldActionBudget, safehouseRestBudgets: state.safehouseRestBudgets, chapterPeakStats: state.chapterPeakStats, failureState: state.failureState, saveSlots: state.saveSlots, chapterCheckpoint: state.chapterCheckpoint, battleState: null, isInventoryOpen: false, isStatsOpen: false }),
      migrate: (persisted, version) => {
        // r220: a save written before contentRevision existed gets null ("unknown"); the first load checks it against this build's content. The layers below carry the fields along.
        const saved = withRevisionFields(persisted as Partial<GameState>);
        const currentChapterId = saved.currentChapterId ?? null;
        const elapsedHours = Number(saved.elapsedHours ?? 0);
        const failedQuestIds = [...(saved.failedQuestIds ?? [])];
        const lifecycleMigrated = version >= 2 ? saved : {
          ...saved,
          chapterEnteredAt: saved.chapterEnteredAt ?? (currentChapterId ? { [currentChapterId]: elapsedHours } : {}),
          missedQuestIds: [],
          questTerminalStates: Object.fromEntries(failedQuestIds.map((questId) => {
            const deadline = PART1_DEADLINES.find((entry) => entry.questId === questId);
            return [questId, { status: "failed", reason: deadline ? "deadline" : "mission_failure", chapterId: deadline?.chapterId ?? currentChapterId ?? "", elapsedHours }];
          })),
        };
        const receiptMigrated = version >= 3 ? lifecycleMigrated : { ...lifecycleMigrated, questResolutionReceipts: {}, questReceiptSchemaVersion: 0 };
        const archiveMigrated = version >= 4 ? receiptMigrated : { ...receiptMigrated, evidenceArchive: migrateHeldEvidenceArchive(saved.inventory ?? [], elapsedHours) };
        const safehouseMigrated = version >= 5 ? archiveMigrated : { ...archiveMigrated, safehouseRestBudgets: initializeLegacySafehouseRestBudgets(currentChapterId) };
        const choiceMigrated = version >= 6 ? safehouseMigrated : { ...safehouseMigrated, lastChoiceReceipt: null, lastChoiceSequence: 0 };
        const equipmentMigrated = version >= 7 ? choiceMigrated : { ...choiceMigrated, equippedItems: {} };
        if (version >= 8) return equipmentMigrated;
        return { ...equipmentMigrated, pendingTravel: null };
      },
      merge: (persisted, current) => {
        forgetPreBattle(); // r260: a loaded save is another point in time.
        const saved = (persisted ?? {}) as Partial<GameState>;
        const prologueSeen = saved.prologueSeen === true;
        const normalizedInventory = normalizeInventoryState(saved.inventory ?? [], (itemId) => contentLoader.getItem(itemId));
        const pendingTravel = saved.pendingTravel && saved.pendingTravel.chapterId === saved.currentChapterId && typeof saved.pendingTravel.eventId === "string" && typeof saved.pendingTravel.targetNodeId === "string"
          ? { ...saved.pendingTravel, sourceEventId: typeof saved.pendingTravel.sourceEventId === "string" ? saved.pendingTravel.sourceEventId : null }
          : null;
        return { ...current, ...saved, inventory: normalizedInventory.inventory, equippedItems: normalizeEquippedItems(saved.equippedItems, normalizedInventory.inventory, (itemId) => contentLoader.getItem(itemId)), inventoryQuarantineDiagnostics: [...(saved.inventoryQuarantineDiagnostics ?? []), ...normalizedInventory.quarantine].slice(-100), itemRuntimeReceipts: saved.itemRuntimeReceipts ?? [], evidenceArchive: normalizeEvidenceArchive(saved.evidenceArchive), chapterEnteredAt: saved.chapterEnteredAt ?? current.chapterEnteredAt, missedQuestIds: saved.missedQuestIds ?? [], questTerminalStates: saved.questTerminalStates ?? {}, questResolutionReceipts: saved.questResolutionReceipts ?? {}, questReceiptSchemaVersion: saved.questReceiptSchemaVersion ?? 0, lastChoiceReceipt: normalizeLastChoiceReceipt(saved.lastChoiceReceipt), lastChoiceSequence: Math.max(0, Math.floor(Number(saved.lastChoiceSequence) || 0)), lastCombatRewardReceipt: normalizeCombatRewardReceipt(saved.lastCombatRewardReceipt), combatRewardSequence: Math.max(0, Math.floor(Number(saved.combatRewardSequence) || 0)), safehouseRestBudgets: normalizeSafehouseRestBudgets(saved.safehouseRestBudgets), chapterPeakStats: normalizeChapterPeakStats(saved.chapterPeakStats, saved.stats ?? current.stats), pendingTravel, contentRevision: typeof saved.contentRevision === "string" ? saved.contentRevision : null, interruptedFightEventId: typeof saved.interruptedFightEventId === "string" ? saved.interruptedFightEventId : null, interruptedFightProgress: normalizeBattleResume(saved.interruptedFightProgress), stats: normalizeRelationshipStats(saved.stats ?? current.stats), prologueSeen, currentScreenId: prologueSeen ? normalizeHydratedScreen(saved.currentScreenId ?? current.currentScreenId) : "PROLOGUE", battleState: null, isInventoryOpen: false, isStatsOpen: false };
      },
    },
  ),
);

// Gamer review 20/66: every writer of 부상/감염 (choices, battle, rest, items, deadlines) funnels through the store, so one
// subscription keeps the chapter peak without touching each writer. It only raises the peak; setChapter resets it.
useGameStore.subscribe((state, previous) => {
  if (state.stats === previous.stats && state.chapterPeakStats === previous.chapterPeakStats) return;
  const injury = Number(state.stats.injury ?? 0);
  const infection = Number(state.stats.infection ?? state.stats.contamination ?? 0);
  const peak = state.chapterPeakStats ?? { injury: 0, infection: 0 };
  if (injury <= peak.injury && infection <= peak.infection) return;
  useGameStore.setState({ chapterPeakStats: { injury: Math.max(peak.injury, injury), infection: Math.max(peak.infection, infection) } });
});

export function hardResetPart1Run(): boolean {
  if (typeof window === "undefined") return false;
  if (!removePart1PersistedState(window.localStorage, PART1_SAVE_KEY)) return false;
  useGameStore.getState().resetRun();
  return true;
}
