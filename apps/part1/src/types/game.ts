/**
 * Antigravity Game Engine Types
 * Based on schemas/chapter_event.schema.json, inventory_item.schema.json, ui_flow.schema.json
 */

import type { EndingMatrixRule } from "@donggrol/app-runtime/ending-resolver";

// --- Common Types ---

export interface Coordinates {
  x: number;
  y: number;
}

export interface ConnectionCost {
  time: number;
  noise: number;
  contamination: number;
}

export interface Connection {
  to: string;
  travel_type: string;
  requires: string[];
  cost: ConnectionCost;
}

// --- Chapter & Node Types ---

export interface MapNode {
  node_id: string;
  name: string;
  node_type: string;
  description: string;
  coordinates: Coordinates;
  encounter_table_id?: string;
  loot_table_ids?: string[];
  npc_ids?: string[];
  connections: Connection[];
  event_ids: string[];
  revisit_rule: string;
  tags?: string[];
}

export interface Objective {
  objective_id: string;
  text: string;
  required: boolean;
  complete_when: string[];
}

export type QuestPlayerTag = "survival" | "rescue" | "evidence" | "route" | "supply";

export interface QuestPlayerSurface {
  primary_tag: QuestPlayerTag;
  failure_policy: "mission_failure" | "deadline" | "missed_at_chapter_exit";
  payoff_text: string;
  payoff_witness_refs: string[];
}

export interface QuestTrack {
  quest_track_id: string;
  kind: "main" | "side";
  title: string;
  summary: string;
  entry_event_id?: string;
  completion_event_id?: string;
  objective_ids?: string[];
  unlock_when?: string[];
  reveal_cap?: string;
  player_surface?: QuestPlayerSurface;
}

// --- Event Types ---

export type EffectOp = 
  | "set_flag" | "clear_flag" 
  | "add_stat" | "sub_stat" 
  | "grant_item" | "remove_item" 
  | "unlock_node" | "unlock_route" | "set_route" 
  | "add_trust" | "add_reputation" 
  | "grant_loot_table" | "set_value";

export interface Effect {
  op: EffectOp;
  target: string;
  value?: any;
  meta?: Record<string, any>;
}

export interface Choice {
  choice_id: string;
  label: string;
  conditions: string[];
  preview?: string;
  resolution_mode?: "combat" | "bypass";
  consequence_text?: string;
  quest_receipts?: QuestResolutionReceiptSpec[];
  intent_tags?: string[];
  risk_label?: string;
  gain_label?: string;
  cost_label?: string;
  condition_label?: string;
  condition_hint?: string;
  current_label?: string;
  effects: Effect[];
  next_event_id: string | null;
}

export interface SceneBlock {
  block_id: string;
  kind: string;
  speaker_id?: string;
  speaker_label?: string;
  conditions?: string[];
  lines: string[];
  emphasis?: string;
}

export interface TextBlock {
  summary: string;
  body: string[];
  carry_line?: string;
  scene_blocks?: SceneBlock[];
}

export interface Presentation {
  layout: string;
  art_key: string;
  music_key: string;
  widget_overrides: string[];
  allow_multi_choice?: boolean;
  cinematic_still_key?: string;
  result_variant?: string;
}

export interface CombatDef {
  encounter_table_id: string;
  boss_id?: string;
  arena_tags?: string[];
  victory_effects: Effect[];
  defeat_effects: Effect[];
  fail_event_id?: string;
  setback_event_id?: string;
}

export interface GameEvent {
  event_id: string;
  event_type: string;
  node_id: string;
  title: string;
  repeatable: boolean;
  once_per_run: boolean;
  priority: number;
  conditions: string[];
  presentation: Presentation;
  text: TextBlock;
  npc_ids?: string[];
  loot_table_ids?: string[];
  combat?: CombatDef;
  choices: Choice[];
  on_enter_effects: Effect[];
  on_complete_effects: Effect[];
  next_event_id?: string;
  fail_event_id?: string;
}

export interface Chapter {
  version: string;
  game_id: string;
  chapter_id: string;
  title: string;
  role: string;
  entry_node_id: string;
  exit_node_ids: string[];
  recommended_level: number;
  estimated_first_run_minutes: number;
  field_action_budget: number;
  carryover_keys: string[];
  repeatable_scavenging_events: string[];
  demo_route: string;
  ui_profile: {
    theme: string;
    special_widgets: string[];
  };
  objectives: Objective[];
  quest_tracks?: QuestTrack[];
  nodes: MapNode[];
  events: GameEvent[];
  boss_event_id?: string;
  chapter_cinematic?: any; // chapterCinematic in schema
  ending_matrix?: EndingMatrixRule[];
}

// --- Inventory & Item Types ---

export type ItemRarity = "common" | "uncommon" | "rare" | "epic" | "legendary";
export type ItemCategory = "weapon" | "ammo" | "gear" | "consumable" | "crafting" | "utility" | "quest" | "barter";
export type ItemUseMode = "consume" | "persistent" | "passive";
export type ItemEffectType =
  | "heal"
  | "modify_stat:hp"
  | "reduce_contamination"
  | "modify_stat:contamination"
  | "restore_stamina"
  | "restore_mental"
  | "restore_battery"
  | "reduce_heat"
  | "restore_filter"
  | "modify_stat:filter_integrity"
  | "add_noise"
  | "modify_stat:noise"
  | "temp_resist"
  | "clear_stagger";

export interface Item {
  item_id: string;
  name_ko: string;
  name_en?: string;
  category: ItemCategory;
  subcategory?: string;
  rarity: ItemRarity;
  stackable: boolean;
  max_stack: number;
  weight: number;
  size?: number;
  value: number;
  introduced_in: string;
  equip_slot?: string;
  durability?: {
    max: number;
    current: number;
  };
  stats?: Record<string, any>;
  effects?: Array<{ effect_type: ItemEffectType; value: number }>;
  use_mode?: ItemUseMode;
  runtime_roles?: Array<{
    role_id: "node_gate_light" | "main_hand" | "rescue_utility" | "power_support";
    chance_bonus?: number;
    ammo_item_id?: string;
  }>;
  runtime_sacrificable?: boolean;
  recipe?: {
    station: string;
    inputs: Array<{ item_id: string; qty: number }>;
  };
  tags?: string[];
  description: string;
}

// --- Enemy & Combat Types ---

export interface Enemy {
  enemy_id: string;
  name_ko: string;
  name_en?: string;
  level?: number;
  hp?: number;
  max_hp?: number;
  attack?: number;
  defense?: number;
  speed?: number;
  archetype?: string;
  base_stats?: {
    hp?: number;
    attack?: number;
    speed?: number;
    noise_response?: number;
    contamination_hit?: number;
  };
  abilities?: any[];
  loot_table_id?: string;
  drops?: string[];
  introduced_in?: string;
  art_key?: string;
  description?: string;
}

export interface EnemySpawn {
  enemy_id: string;
  weight: number;
  level_range: [number, number];
}

export interface Encounter {
  encounter_table_id: string;
  threat_level?: string;
  units?: Array<{ enemy_id: string; count: number }>;
  enemies?: EnemySpawn[];
  max_enemies?: number;
  min_enemies?: number;
}

export interface LootTableEntry {
  item_id: string;
  weight: number;
  qty_min?: number;
  qty_max?: number;
}

export interface LootTable {
  loot_table_id: string;
  rolls: number;
  entries: LootTableEntry[];
}

// --- UI Flow Types ---

export interface Screen {
  screen_id: string;
  screen_type: string;
  title: string;
  purpose: string;
  widgets: string[];
  data_sources: string[];
  primary_actions: string[];
  notes?: string[];
}

export interface Transition {
  from_screen_id: string;
  to_screen_id: string;
  trigger: string;
  conditions: string[];
  notes?: string;
}

export interface UIFlow {
  version: string;
  game_id: string;
  chapter_id: string;
  title: string;
  entry_screen_id: string;
  screens: Screen[];
  transitions: Transition[];
  notes?: string[];
}

// --- Game State Types (for Store) ---

export interface InventoryItem {
  item_id: string;
  quantity: number;
  meta?: Record<string, any>;
}

export interface InventoryQuarantineDiagnostic {
  code: "malformed_inventory" | "malformed_entry" | "unknown_item";
  itemId?: string;
  rawIndex?: number;
}

export interface ItemRuntimeReceipt {
  id: string;
  kind: "contextual_transaction" | "encounter_resource" | "typed_item_use";
  itemIds: string[];
  outcome: "success" | "partial" | "failure";
  chapterId: string | null;
  eventId: string | null;
}

export type EvidenceArchiveEffectPath = "choice.effects" | "combat.victory_effects" | "legacy_inventory_migration";

export interface EvidenceArchiveSource {
  chapterId: string | null;
  eventId: string | null;
  choiceId: string | null;
  effectPath: EvidenceArchiveEffectPath;
}

export interface EvidenceArchiveEntry {
  itemId: string;
  firstDiscoveredChapterId: string | null;
  firstDiscoveredAt: number;
  quantityAcquired: number;
  sources: EvidenceArchiveSource[];
  read: boolean;
}

export type TimeBlock = "새벽" | "오전" | "오후" | "밤";
export type DeadlineFlagStatus = "active" | "expired" | "resolved";

export type QuestFailurePolicy = "mission_failure" | "deadline" | "missed_at_chapter_exit";
export type QuestTerminalStatus = "failed" | "missed";

export interface QuestTerminalState {
  status: QuestTerminalStatus;
  reason: QuestFailurePolicy;
  chapterId: string;
  elapsedHours: number;
}

export type QuestResolutionOutcome = "successful" | "declined";

export interface QuestResolutionReceiptSpec {
  quest_track_id: string;
  outcome: QuestResolutionOutcome;
  legacy_when?: string[];
}

export interface QuestResolutionReceipt {
  outcome: QuestResolutionOutcome;
  choiceId: string;
  eventId: string;
  chapterId: string;
  elapsedHours: number;
}

export type LastChoiceEffectPath =
  | "choice.effects"
  | "event.on_complete_effects"
  | "combat.victory_effects"
  | "loot_table"
  | "enemy_drop";

export interface LastChoiceMutationSource {
  path: LastChoiceEffectPath;
  index: number;
  op: string;
  target: string;
}

export interface LastChoiceAxisMutation {
  key: string;
  kind: "survival" | "route" | "relationship";
  before: number | string | boolean | null;
  after: number | string | boolean | null;
  delta?: number;
  source: LastChoiceMutationSource;
}

export interface LastChoiceItemMutation {
  itemId: string;
  beforeQty: number;
  afterQty: number;
  delta: number;
  source: LastChoiceMutationSource;
}

export interface LastChoiceReceipt {
  schemaVersion: 1;
  receiptId: string;
  sequence: number;
  chapterId: string;
  sourceEventId: string;
  sourceNodeId: string | null;
  choiceId: string;
  choiceLabel: string;
  sourceFingerprint: string;
  resolution: "immediate" | "combat_victory" | "interrupted_failure";
  nextEventId: string | null;
  committedAtElapsedHours: number;
  axisMutations: LastChoiceAxisMutation[];
  itemMutations: LastChoiceItemMutation[];
}

export interface CombatRewardEffectReceipt {
  effectIndex: number;
  op: string;
  target: string;
  value: unknown;
  effectFingerprint: string;
  beforeStateHash: string;
  afterStateHash: string;
}

export interface CombatRewardReceipt {
  schemaVersion: 1;
  receiptId: string;
  sequence: number;
  chapterId: string;
  sourceEventId: string;
  sourceNodeId: string | null;
  encounterTableId: string;
  bossId: string | null;
  primaryEnemyId: string | null;
  sourceFingerprint: string;
  committedAtElapsedHours: number;
  effects: CombatRewardEffectReceipt[];
}

export interface PendingTravel {
  chapterId: string;
  eventId: string;
  targetNodeId: string;
  sourceEventId: string | null;
}
export type RestKind = "short" | "medical" | "overnight";

export interface DeadlineConsequenceEvent {
  questId: string;
  chapterId: string;
  title: string;
  body: string;
  radioLine: string;
  lostOpportunity: string;
}

export interface GameState {
  // Metadata
  currentChapterId: string | null;
  currentNodeId: string | null;
  currentEventId: string | null;
  currentScreenId: string | null;
  prologueSeen: boolean;

  // Stats & Progress
  stats: Record<string, any>;
  flags: Record<string, boolean>;
  inventory: InventoryItem[];
  equippedItems: Record<string, string>;
  inventoryQuarantineDiagnostics: InventoryQuarantineDiagnostic[];
  itemRuntimeReceipts: ItemRuntimeReceipt[];
  evidenceArchive: Record<string, EvidenceArchiveEntry>;

  // Survival Loop
  day: number;
  timeBlock: TimeBlock;
  elapsedHours: number;
  /** Elapsed hour at which each chapter was first entered; deadlines count from here. */
  chapterEnteredAt: Record<string, number>;
  deadlineFlags: Record<string, DeadlineFlagStatus>;
  failedQuestIds: string[];
  missedQuestIds: string[];
  questTerminalStates: Record<string, QuestTerminalState>;
  questResolutionReceipts: Record<string, QuestResolutionReceipt>;
  questReceiptSchemaVersion: number;
  lastChoiceReceipt: LastChoiceReceipt | null;
  lastChoiceSequence: number;
  lastCombatRewardReceipt: CombatRewardReceipt | null;
  combatRewardSequence: number;
  restCount: number;
  survivalLog: string[];
  pendingDeadlineEvent: DeadlineConsequenceEvent | null;
  deadlineReturnScreen: string | null;
  deadlineReturnEventId: string | null;
  pendingTravel: PendingTravel | null;
  /** r220: the content id (runtimeClosure.content_version) of the build that last wrote this save; null for saves older than the field. */
  contentRevision: string | null;
  /** r220: the fight a reload cut short (set while the BATTLE screen is up, kept through the reload until the resume gate reopens it). */
  interruptedFightEventId: string | null;
  /** r224: the round state of that fight (pressure, cards used, read, rounds); null for saves from before it, which reopen the fight from its first state as r220 did. */
  interruptedFightProgress: BattleResumeSnapshot | null;
  
  // Chapter Specific
  visitedNodes: string[];
  completedEvents: string[];
  chapterProgress: number;
  fieldActionBudget: number;
  safehouseRestBudgets: Record<string, number>;
  /** Gamer review 20/66: the highest 부상/감염 this chapter reached, reset at chapter entry (result tiles show it). */
  chapterPeakStats: { injury: number; infection: number };

  // Battle State
  battleState: BattleState | null;
  failureState: FailureState | null;

  // Save Slots
  saveSlots: Record<number, any>;
  /** Gamer review J1: snapshot taken when a chapter is entered, so death can resume from the chapter start. */
  chapterCheckpoint: { chapterId: string; takenAt: number; state: Record<string, unknown> } | null;

  // UI State
  isInventoryOpen: boolean;
  isStatsOpen: boolean;
}

export type CriticalFailureSourceType =
  | "choice_effect"
  | "event_on_enter"
  | "event_on_complete"
  | "combat_victory_effect"
  | "combat_defeat_effect"
  | "combat_exposure"
  | "travel_contamination"
  | "combat_defeat_postcheck";

export interface CriticalFailureSource {
  sourceType: CriticalFailureSourceType;
  riskSignal: string;
  chapterId: string | null;
  nodeId: string | null;
  eventId: string | null;
  choiceId: string | null;
  effectPath?: string;
  effectIndex?: number;
  patternId?: string;
  connectionTo?: string;
}

export interface TerminalFailureReceipt {
  schemaVersion: 1;
  receiptId: string;
  kind: "turned" | "killed";
  source: CriticalFailureSource;
  exactCause: { axis: "injury" | "infection"; before: number; delta: number; after: number; limit: number };
  lostState: { stateHash: string; majorChoiceHash: string; completedEventCount: number; resolvedQuestCount: number; terminalQuestCount: number; relationshipHash: string; inventoryHash: string; inventoryCount: number; evidenceArchiveHash: string; evidenceCount: number };
  restartPoint: { mode: "fresh_run"; chapterId: "CH01"; screenId: "BRIEFING"; acknowledgementRequired: true };
}

export interface FailureState {
  kind: "turned" | "killed" | "collapsed";
  title: string;
  body: string;
  chapterId: string | null;
  eventId: string | null;
  nodeId: string | null;
  receipt?: TerminalFailureReceipt | null;
}

export interface BattleState {
  instanceId: number;
  active: boolean;
  enemyGroupId: string;
  primaryEnemyId?: string;
  turn: number;
  log: string[];
  threatPressure: number;
  maxThreatPressure: number;
  encounterKind: "infected" | "human" | "environment";
  sourceEventId?: string;
  pendingChoiceId?: string;
  pendingChoiceEffects?: Effect[];
  pendingNextEventId?: string | null;
  /** r224: what the fight has used so far (cards pressed and how often, whether a read landed, the breath, rounds, the tally and the stats it began with); the screen writes it after every card and the save carries it. */
  progress?: BattleProgress;
}

/** r224 (USER-20261201-P1-R224-APP-SCREENS-STABILITY, rubric 43): the part of a fight that the screen holds in its own state and that a reload used to lose. */
export interface BattleProgress {
  used: Record<string, number>;
  read: boolean;
  recovery: boolean;
  rounds: number;
  tally: { success: number; partial: number; failure: number };
  start: { injury: number; infection: number; noise: number; stamina: number } | null;
  /** The fatal roll landed and the settlement is on screen: a reload settles the fight as lost instead of playing it again. */
  lost?: boolean;
}

/** r224: the fight as a save carries it. The choice that started it is named by id only (its effects and next event come from the authored event when the fight is reopened). */
export interface BattleResumeSnapshot {
  sourceEventId: string;
  enemyGroupId: string;
  primaryEnemyId?: string;
  turn: number;
  threatPressure: number;
  maxThreatPressure: number;
  encounterKind: BattleState["encounterKind"];
  pendingChoiceId?: string;
  log: string[];
  progress: BattleProgress;
}
