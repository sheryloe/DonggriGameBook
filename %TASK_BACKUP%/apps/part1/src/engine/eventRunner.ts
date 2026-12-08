import { useGameStore } from "../store/gameStore";
import { BattleState, Choice, CriticalFailureSource, Effect, EvidenceArchiveSource, GameEvent, LastChoiceMutationSource, LastChoiceReceipt, LootTable } from "../types/game";
import { contentLoader } from "../loaders/contentLoader";
import { isRestEligibleNode } from "../utils/survival";
import { isRelationshipEffectOp } from "../utils/relationshipLedger";
import { checkConditions as conditionsMet, describeConditions, stripConditionPrefix } from "./conditions";
import { shouldApplyEffect } from "./effectConditions";
import { canAffordChoiceItemCosts, isItemEligibleForChapter, requiredItemIdsForChapter, resolveWeightedLoot } from "../utils/itemSemantics";
import { resolveChoiceTimeCost } from "../utils/choiceEconomy";
import { appendAxisMutation, appendItemMutation, axisKind, beginLastChoiceTransaction, mutationSource, type LastChoiceTransaction } from "../utils/lastChoiceReceipt";
import { appendCombatRewardEffect, beginCombatRewardTransaction, combatRewardStateHash, type CombatRewardTransaction } from "../utils/combatRewardReceipt";

class EventRunner {
  private pendingEvidenceSource?: EvidenceArchiveSource;
  private lastChoiceTransaction: LastChoiceTransaction | null = null;
  private combatRewardTransaction: CombatRewardTransaction | null = null;

  async enterChapter(chapterId: string) {
    const chapter = await contentLoader.ensureChapter(chapterId);
    const store = useGameStore.getState();
    store.resetChapterState(chapter.field_action_budget);
    store.setChapter(chapterId);
    store.setScreen("BRIEFING");
    void contentLoader.preloadChapterEntryMedia(chapterId);
  }

  enterNode(nodeId: string) {
    const store = useGameStore.getState();
    const chapter = contentLoader.getChapter(store.currentChapterId ?? "");
    if (!chapter) return;
    const node = chapter.nodes.find((entry) => entry.node_id === nodeId);
    if (!node) return;
    const isFirstVisit = !store.visitedNodes.includes(nodeId);
    const previousNode = chapter.nodes.find((entry) => entry.node_id === store.currentNodeId);
    const connection = previousNode?.connections.find((entry) => entry.to === nodeId);
    if (!previousNode && nodeId !== chapter.entry_node_id) {
      store.appendSurvivalLog(`잠긴 경로: ${node.name}은 출격 시작 지점에서 바로 진입할 수 없습니다.`);
      store.setScreen("CHAPTER_MAP");
      return;
    }
    if (previousNode && previousNode.node_id !== nodeId && !connection) {
      store.appendSurvivalLog(`잠긴 경로: ${node.name}은 현재 위치에서 바로 진입할 수 없습니다.`);
      store.setScreen("CHAPTER_MAP");
      return;
    }
    if (connection?.requires?.length && !this.checkConditions(connection.requires)) {
      const reason = describeConditions(connection.requires, (itemId) => contentLoader.getItem(itemId)?.name_ko ?? itemId);
      store.appendSurvivalLog(`잠긴 경로: ${node.name} 진입 조건 필요 - ${reason}`);
      store.setScreen("CHAPTER_MAP");
      return;
    }
    const travelCost = connection?.cost;

    store.setNode(nodeId);
    store.markNodeVisited(nodeId);

    if (travelCost) {
      if (Number(travelCost.time ?? 0) > 0) store.advanceTime(Number(travelCost.time), `이동: ${node.name}`);
      if (Number(travelCost.noise ?? 0) !== 0) store.updateStat("noise", Number(travelCost.noise));
      if (Number(travelCost.contamination ?? 0) !== 0) {
        store.updateStat("contamination", Number(travelCost.contamination));
        store.updateStat("infection", Math.ceil(Number(travelCost.contamination) * 0.25), {
          sourceType: "travel_contamination", riskSignal: `이동 오염 ${Number(travelCost.contamination)}`,
          chapterId: chapter.chapter_id, nodeId: previousNode?.node_id ?? null, eventId: null, choiceId: null, connectionTo: nodeId,
        });
      }
      if (useGameStore.getState().currentScreenId === "FAILURE") return;
      if (this.presentDeadlineConsequence("CHAPTER_MAP")) return;
    }

    if (previousNode && isRestEligibleNode(chapter.chapter_id, node)) {
      if (isFirstVisit) {
        store.updateStat("injury", -8);
        store.updateStat("infection", -15);
        store.updateStat("contamination", -15);
        store.updateStat("noise", -15);
        store.appendSurvivalLog(`거점 안정화: ${node.name}에서 숨을 고르고 상처를 정리했다.`);
      }
      store.setScreen("SAFEHOUSE");
      return;
    }

    const availableEvents = (node.event_ids ?? []).map((eventId) => chapter.events.find((event) => event.event_id === eventId)).filter((event): event is GameEvent => Boolean(event && this.canTriggerEvent(event))).sort((left, right) => right.priority - left.priority);
    if (availableEvents.length > 0) {
      this.triggerEvent(availableEvents[0].event_id);
      return;
    }
    if (chapter.exit_node_ids?.includes(nodeId)) {
      this.completeChapter();
      return;
    }
    store.setScreen("CHAPTER_MAP");
  }

  canOpenEvent(eventId: string): boolean {
    const store = useGameStore.getState();
    const chapter = contentLoader.getChapter(store.currentChapterId ?? "");
    const event = chapter?.events.find((entry) => entry.event_id === eventId);
    return Boolean(event && this.canTriggerEvent(event));
  }

  triggerEvent(eventId: string) {
    const store = useGameStore.getState();
    const chapter = contentLoader.getChapter(store.currentChapterId ?? "");
    if (!chapter) return;
    const event = chapter.events.find((entry) => entry.event_id === eventId);
    if (!event) return;
    if (event.node_id && event.node_id !== store.currentNodeId) {
      store.setNode(event.node_id);
      store.markNodeVisited(event.node_id);
    }
    if (this.isCompletedLockedEvent(event)) {
      const nextEventId = this.resolveNextUncompletedEventId(eventId);
      if (nextEventId && nextEventId !== eventId) {
        this.routeToNext(nextEventId);
        return;
      }
      store.setEvent(null);
      store.setScreen("CHAPTER_MAP");
      return;
    }
    if (!this.hasSelectableSurface(event)) {
      const wasRepeatAttempt = event.repeatable && store.completedEvents.includes(event.event_id);
      store.completeEvent(event.event_id);
      this.settleRepeatAction(event, wasRepeatAttempt);
      store.setEvent(null);
      store.setScreen("CHAPTER_MAP");
      return;
    }
    store.setEvent(eventId);
    void contentLoader.preloadEventMedia(chapter.chapter_id, eventId);
    const wasRepeatAttempt = event.repeatable && store.completedEvents.includes(event.event_id);
    if (!this.applyEffectsUntilFailure(event.on_enter_effects ?? [], wasRepeatAttempt)) return;
    if (this.isCombatEvent(event)) {
      if ((event.choices?.length ?? 0) > 0) {
        store.setScreen("EVENT");
        return;
      }
      this.startBattle(event.combat?.encounter_table_id ?? "default_enemy", { sourceEventId: event.event_id });
      return;
    }
    store.setScreen("EVENT");
  }

  startBattle(
    enemyGroupId: string,
    context: Partial<Pick<BattleState, "sourceEventId" | "pendingChoiceId" | "pendingChoiceEffects" | "pendingNextEventId">> = {},
  ) {
    const store = useGameStore.getState();
    store.startBattle(enemyGroupId, context);
    store.setScreen("BATTLE");
  }

  finishBattle(victory: boolean) {
    const store = useGameStore.getState();
    const battle = store.battleState;
    if (!battle?.active) return;
    const event = this.getCurrentEvent(battle.sourceEventId);
    if (!event) {
      store.endBattle();
      store.setScreen("CHAPTER_MAP");
      return;
    }
    const wasRepeatAttempt = event.repeatable && store.completedEvents.includes(event.event_id);
    const pendingChoice = battle.pendingChoiceId
      ? event.choices?.find((choice) => choice.choice_id === battle.pendingChoiceId)
      : null;
    this.combatRewardTransaction = null;
    store.advanceTime(1, victory ? "조우 생존" : "조우 실패");
    if (useGameStore.getState().currentScreenId === "FAILURE") return;
    if (victory) {
      this.lastChoiceTransaction = pendingChoice && store.currentChapterId
        ? beginLastChoiceTransaction(store.currentChapterId, event, pendingChoice)
        : null;
      this.pendingEvidenceSource = { chapterId: store.currentChapterId, eventId: event.event_id, choiceId: battle.pendingChoiceId ?? null, effectPath: "choice.effects" };
      const pendingChoiceEffectsApplied = this.applyEffectsUntilFailure(battle.pendingChoiceEffects ?? [], wasRepeatAttempt, "choice.effects");
      this.pendingEvidenceSource = undefined;
      if (!pendingChoiceEffectsApplied) { this.commitLastChoice("interrupted_failure"); return; }
      this.combatRewardTransaction = store.currentChapterId
        ? beginCombatRewardTransaction(store.currentChapterId, event, battle)
        : null;
      this.pendingEvidenceSource = { chapterId: store.currentChapterId, eventId: event.event_id, choiceId: null, effectPath: "combat.victory_effects" };
      const victoryEffectsApplied = this.applyEffectsUntilFailure(event.combat?.victory_effects ?? [], wasRepeatAttempt, "combat.victory_effects");
      this.pendingEvidenceSource = undefined;
      if (!victoryEffectsApplied) { this.combatRewardTransaction = null; this.commitLastChoice("interrupted_failure"); return; }
      if (!this.applyEffectsUntilFailure(event.on_complete_effects ?? [], wasRepeatAttempt, "event.on_complete_effects")) { this.combatRewardTransaction = null; this.commitLastChoice("interrupted_failure"); return; }
      this.grantEnemyDrops(battle.primaryEnemyId);
      if (pendingChoice) useGameStore.getState().recordQuestReceipts(event, pendingChoice);
      if (pendingChoice) store.appendSurvivalLog(this.choiceConsequenceLine(pendingChoice));
      store.completeEvent(event.event_id);
      this.settleRepeatAction(event, wasRepeatAttempt);
      store.endBattle();
      const nextEventId = battle.pendingChoiceId
        ? battle.pendingNextEventId ?? pendingChoice?.next_event_id ?? event.next_event_id ?? null
        : event.next_event_id ?? event.choices?.[0]?.next_event_id ?? null;
      this.commitLastChoice("combat_victory");
      this.commitCombatReward();
      if (this.presentDeadlineConsequence(nextEventId ? "EVENT" : "CHAPTER_MAP", nextEventId)) return;
      if (nextEventId) this.routeToNext(nextEventId); else store.setScreen("CHAPTER_MAP");
      return;
    }
    if (!this.applyEffectsUntilFailure(event.combat?.defeat_effects ?? [], wasRepeatAttempt, undefined, "combat.defeat_effects")) return;
    store.completeEvent(event.event_id);
    this.settleRepeatAction(event, wasRepeatAttempt);
    store.endBattle();
    const latestStore = useGameStore.getState();
    if (Number(latestStore.stats.infection ?? latestStore.stats.contamination ?? 0) >= 100) {
      latestStore.failRun({ kind: "turned", title: "감염 전환", body: "상처 안쪽으로 오염이 닫혔다. 무전은 아직 켜져 있지만, 대답하는 목소리는 더 이상 사람의 것이 아니다." });
      return;
    }
    if (Number(latestStore.stats.injury ?? 0) >= 100) {
      latestStore.failRun({ kind: "killed", title: "사망 기록", body: "몸이 먼저 멈췄다. 기록 장치에는 마지막 발소리만 같은 구간을 반복 재생한다." });
      return;
    }
    const failEventId = event.combat?.fail_event_id ?? event.combat?.setback_event_id ?? event.fail_event_id;
    if (this.presentDeadlineConsequence(failEventId ? "EVENT" : "CHAPTER_MAP", failEventId)) return;
    if (failEventId) this.triggerEvent(failEventId); else store.setScreen("CHAPTER_MAP");
  }

  completeChapter() {
    const store = useGameStore.getState();
    const chapter = contentLoader.getChapter(store.currentChapterId ?? "");
    const event = this.getCurrentEvent();
    if (event) store.completeEvent(event.event_id);
    if (chapter) useGameStore.getState().closeChapterQuests(chapter);
    store.advanceTime(1, "챕터 정산");
    if (this.presentDeadlineConsequence("RESULT")) return;
    store.setScreen("RESULT");
    const nextId = this.getNextChapterId(store.currentChapterId ?? "");
    if (nextId) void contentLoader.ensureChapter(nextId).catch(() => undefined);
  }

  async nextChapter() {
    const store = useGameStore.getState();
    const nextId = this.getNextChapterId(store.currentChapterId ?? "");
    if (nextId) {
      try { await this.enterChapter(nextId); } catch { /* recovery UI owns the retry */ }
      return;
    }
    store.setScreen("RESULT");
  }

  selectChoice(choice: Choice) {
    if (!this.canSelectChoice(choice)) return;
    const event = this.getCurrentEvent();
    const store = useGameStore.getState();
    const wasRepeatAttempt = Boolean(event?.repeatable && store.completedEvents.includes(event.event_id));
    if (event && this.isCombatEvent(event) && choice.resolution_mode !== "bypass") {
      this.startBattle(event.combat?.encounter_table_id ?? "default_enemy", {
        sourceEventId: event.event_id,
        pendingChoiceId: choice.choice_id,
        pendingChoiceEffects: choice.effects ?? [],
        pendingNextEventId: choice.next_event_id ?? event.next_event_id ?? null,
      });
      return;
    }
    const recordsActionableChoice = event?.event_type !== "outcome";
    this.lastChoiceTransaction = recordsActionableChoice && event && store.currentChapterId
      ? beginLastChoiceTransaction(store.currentChapterId, event, choice)
      : null;
    this.pendingEvidenceSource = event ? { chapterId: store.currentChapterId, eventId: event.event_id, choiceId: choice.choice_id, effectPath: "choice.effects" } : undefined;
    const choiceEffectsApplied = this.applyEffectsUntilFailure(choice.effects ?? [], wasRepeatAttempt, "choice.effects");
    this.pendingEvidenceSource = undefined;
    if (!choiceEffectsApplied) { this.commitLastChoice("interrupted_failure"); return; }
    if (event) {
      if (!this.applyEffectsUntilFailure(event.on_complete_effects ?? [], wasRepeatAttempt, "event.on_complete_effects")) { this.commitLastChoice("interrupted_failure"); return; }
      useGameStore.getState().recordQuestReceipts(event, choice);
      store.completeEvent(event.event_id);
      this.settleRepeatAction(event, wasRepeatAttempt);
      store.appendSurvivalLog(this.choiceConsequenceLine(choice));
      store.advanceTime(this.choiceTimeCost(event, choice), `선택: ${choice.label}`);
      if (useGameStore.getState().currentScreenId === "FAILURE") { this.commitLastChoice("interrupted_failure"); return; }
    }
    const nextEventId = choice.next_event_id ?? event?.next_event_id ?? null;
    this.commitLastChoice("immediate");
    if (this.presentDeadlineConsequence(nextEventId ? "EVENT" : "CHAPTER_MAP", nextEventId)) return;
    if (nextEventId) {
      this.routeToNext(nextEventId);
      return;
    }
    store.setEvent(null);
    store.setScreen("CHAPTER_MAP");
  }

  canSelectChoice(choice: Choice): boolean {
    const store = useGameStore.getState();
    return this.checkConditions(choice.conditions ?? []) && canAffordChoiceItemCosts(choice, store.inventory);
  }

  private presentDeadlineConsequence(returnScreen: string, returnEventId?: string | null): boolean {
    const store = useGameStore.getState();
    if (!store.pendingDeadlineEvent) return false;
    store.setDeadlineReturn(returnScreen, returnEventId ?? null);
    store.setScreen("DEADLINE_CONSEQUENCE");
    return true;
  }

  private routeToNext(nextEventId: string) {
    const store = useGameStore.getState();
    if (nextEventId.startsWith("END_")) {
      this.completeChapter();
      return;
    }
    const resolvedEventId = this.resolveNextUncompletedEventId(nextEventId);
    if (!resolvedEventId) {
      store.setEvent(null);
      store.setScreen("CHAPTER_MAP");
      return;
    }
    if (resolvedEventId.startsWith("END_")) {
      this.completeChapter();
      return;
    }
    store.setEvent(null);
    this.triggerEvent(resolvedEventId);
  }

  private canTriggerEvent(event: GameEvent): boolean {
    const store = useGameStore.getState();
    if (event.once_per_run && store.completedEvents.includes(event.event_id)) return false;
    if (!event.repeatable && store.completedEvents.includes(event.event_id)) return false;
    if (event.repeatable && store.completedEvents.includes(event.event_id) && this.getRepeatActionsRemaining() <= 0) return false;
    return this.checkConditions(event.conditions ?? []) && this.hasSelectableSurface(event);
  }

  private hasSelectableSurface(event: GameEvent): boolean {
    if (this.isCombatEvent(event)) return true;
    if (!event.choices || event.choices.length === 0) return true;
    return event.choices.some((choice) => this.checkConditions(choice.conditions ?? []));
  }

  private isCompletedLockedEvent(event: GameEvent): boolean {
    const completed = useGameStore.getState().completedEvents.includes(event.event_id);
    if (!completed) return false;
    if (!event.repeatable) return true;
    return this.getRepeatActionsRemaining() <= 0;
  }

  private getRepeatActionsRemaining(): number {
    const store = useGameStore.getState();
    const chapter = contentLoader.getChapter(store.currentChapterId ?? "");
    const authoredMax = Math.max(0, Math.floor(Number(chapter?.field_action_budget) || 0));
    return Math.min(authoredMax, Math.max(0, Math.floor(Number(store.fieldActionBudget) || 0)));
  }

  private settleRepeatAction(event: GameEvent, wasRepeatAttempt: boolean): void {
    if (!event.repeatable || !wasRepeatAttempt) return;
    const chapter = contentLoader.getChapter(useGameStore.getState().currentChapterId ?? "");
    useGameStore.getState().consumeFieldAction(chapter?.field_action_budget ?? 0, event.event_id);
  }

  private resolveNextUncompletedEventId(eventId: string, seen = new Set<string>()): string | null {
    if (eventId.startsWith("END_")) return eventId;
    if (seen.has(eventId)) return null;
    seen.add(eventId);
    const store = useGameStore.getState();
    const chapter = contentLoader.getChapter(store.currentChapterId ?? "");
    const event = chapter?.events.find((entry) => entry.event_id === eventId);
    if (!event) return eventId;
    if (!this.isCompletedLockedEvent(event)) return event.event_id;
    const candidates = [event.next_event_id, ...(event.choices ?? []).filter((choice) => this.checkConditions(choice.conditions ?? [])).map((choice) => choice.next_event_id)].filter(Boolean) as string[];
    for (const candidate of candidates) {
      const resolved = this.resolveNextUncompletedEventId(candidate, seen);
      if (resolved) return resolved;
    }
    return null;
  }

  private getNextChapterId(currentId: string): string | null {
    const ids = ["CH01", "CH02", "CH03", "CH04", "CH05"];
    const index = ids.indexOf(currentId);
    return index >= 0 && index < ids.length - 1 ? ids[index + 1] : null;
  }

  private getCurrentEvent(eventId?: string): GameEvent | null {
    const store = useGameStore.getState();
    const chapter = contentLoader.getChapter(store.currentChapterId ?? "");
    return chapter?.events.find((event) => event.event_id === (eventId ?? store.currentEventId)) ?? null;
  }

  private isCombatEvent(event: GameEvent): boolean {
    return Boolean(event.combat) || event.event_type === "BATTLE" || event.event_type === "boss";
  }

  private choiceTimeCost(event: GameEvent, choice: Choice): number {
    return resolveChoiceTimeCost(event, choice);
  }

  private choiceConsequenceLine(choice: Choice): string {
    const details = [
      choice.gain_label ? `얻은 것: ${choice.gain_label}` : null,
      choice.cost_label ? `대가: ${choice.cost_label}` : null,
      choice.risk_label ? `위험: ${choice.risk_label}` : null,
    ].filter(Boolean);
    const consequence = choice.consequence_text?.trim();
    if (consequence) details.unshift(consequence);
    return details.length > 0 ? `선택 결과 - ${choice.label} / ${details.join(" / ")}` : `선택 결과 - ${choice.label}`;
  }

  private checkConditions(conditions: string[]): boolean {
    return conditionsMet(conditions, useGameStore.getState());
  }

  private applyEffectsUntilFailure(effects: Effect[], suppressRelationship = false, sourcePath?: LastChoiceMutationSource["path"], failurePath?: string): boolean {
    for (let index = 0; index < effects.length; index += 1) {
      const effect = effects[index];
      const beforeRewardHash = sourcePath === "combat.victory_effects" && this.combatRewardTransaction
        ? combatRewardStateHash(useGameStore.getState())
        : null;
      const state = useGameStore.getState();
      const path = failurePath ?? sourcePath ?? "event.on_enter_effects";
      const sourceType: CriticalFailureSource["sourceType"] = path === "choice.effects" ? "choice_effect" : path === "combat.defeat_effects" ? "combat_defeat_effect" : path === "combat.victory_effects" ? "combat_victory_effect" : path === "event.on_complete_effects" ? "event_on_complete" : "event_on_enter";
      const failureSource: CriticalFailureSource = { sourceType, riskSignal: `${effect.target} ${Number(effect.value ?? 1) >= 0 ? "+" : ""}${Number(effect.value ?? 1)}`, chapterId: state.currentChapterId, nodeId: state.currentNodeId, eventId: state.currentEventId, choiceId: this.lastChoiceTransaction?.choiceId ?? state.battleState?.pendingChoiceId ?? null, effectPath: path, effectIndex: index };
      this.applyEffect(effect, suppressRelationship, sourcePath ? mutationSource(sourcePath, index, effect) : undefined, failureSource);
      if (beforeRewardHash) {
        appendCombatRewardEffect(
          this.combatRewardTransaction,
          index,
          effect,
          beforeRewardHash,
          combatRewardStateHash(useGameStore.getState()),
        );
      }
      if (useGameStore.getState().currentScreenId === "FAILURE") return false;
    }
    return true;
  }

  private applyEffect(effect: Effect, suppressRelationship = false, source?: LastChoiceMutationSource, failureSource?: CriticalFailureSource) {
    if (suppressRelationship && isRelationshipEffectOp(effect.op)) return;
    const store = useGameStore.getState();
    if (!shouldApplyEffect(effect, store)) return;
    const target = stripConditionPrefix(effect.target);
    const amount = Number(effect.value ?? 1);
    const beforeStat = (key: string) => useGameStore.getState().stats[key] ?? null;
    const beforeItem = (itemId: string) => useGameStore.getState().inventory.find((entry) => entry.item_id === itemId)?.quantity ?? 0;
    const recordAxis = (key: string, before: unknown) => {
      if (!source) return;
      const after = useGameStore.getState().stats[key] ?? null;
      const numericBefore = typeof before === "number" ? before : Number(before);
      const numericAfter = typeof after === "number" ? after : Number(after);
      appendAxisMutation(this.lastChoiceTransaction, {
        key,
        kind: axisKind(key),
        before: before === undefined ? null : before as number | string | boolean | null,
        after: after === undefined ? null : after as number | string | boolean | null,
        ...(Number.isFinite(numericBefore) && Number.isFinite(numericAfter) ? { delta: numericAfter - numericBefore } : {}),
        source,
      });
    };
    const recordItem = (itemId: string, beforeQty: number, itemSource = source) => {
      if (!itemSource) return;
      const afterQty = beforeItem(itemId);
      appendItemMutation(this.lastChoiceTransaction, { itemId, beforeQty, afterQty, delta: afterQty - beforeQty, source: itemSource });
    };
    switch (effect.op) {
      case "set_flag": store.setFlag(target, effect.value === undefined ? true : Boolean(effect.value)); break;
      case "clear_flag": store.setFlag(target, false); break;
      case "add_stat":
      case "add_trust":
      case "add_reputation":
        if (target === "hp") { const before = beforeStat("injury"); store.updateStat("injury", -amount, failureSource); recordAxis("injury", before); break; }
        if (target === "contamination") { const beforeContamination = beforeStat("contamination"); const beforeInfection = beforeStat("infection"); store.updateStat("contamination", amount, failureSource); store.updateStat("infection", Math.ceil(amount * 0.25), failureSource); recordAxis("contamination", beforeContamination); recordAxis("infection", beforeInfection); break; }
        { const before = beforeStat(target); store.updateStat(target, amount, failureSource); recordAxis(target, before); break; }
      case "sub_stat":
        if (target === "hp") { const before = beforeStat("injury"); store.updateStat("injury", Math.ceil(amount * 0.65), failureSource); recordAxis("injury", before); break; }
        if (target === "contamination") { const beforeContamination = beforeStat("contamination"); const beforeInfection = beforeStat("infection"); store.updateStat("contamination", -amount); store.updateStat("infection", -Math.ceil(amount * 0.25)); recordAxis("contamination", beforeContamination); recordAxis("infection", beforeInfection); break; }
        { const before = beforeStat(target); store.updateStat(target, -amount); recordAxis(target, before); break; }
      case "grant_item":
        { const beforeQty = beforeItem(target);
        store.addInventoryItem(target, amount);
        if (this.pendingEvidenceSource) store.recordEvidenceAcquisition(target, amount, this.pendingEvidenceSource);
        recordItem(target, beforeQty); break; }
      case "remove_item": { const beforeQty = beforeItem(target); store.removeInventoryItem(target, amount); recordItem(target, beforeQty); break; }
      case "grant_loot_table": this.grantLoot(target, source); break;
      case "set_value":
      case "set_route": { const before = beforeStat(target); store.setValue(target, effect.value); recordAxis(target, before); break; }
      case "unlock_node":
      case "unlock_route": store.setFlag(target, true); break;
    }
  }

  private grantLoot(lootTableId: string, source?: LastChoiceMutationSource) {
    const table = contentLoader.getLootTable(lootTableId);
    if (!table) return;
    const selected = this.pickLoot(table);
    const store = useGameStore.getState();
    for (const entry of selected) {
      const beforeQty = store.inventory.find((item) => item.item_id === entry.item_id)?.quantity ?? 0;
      store.addInventoryItem(entry.item_id, entry.qty);
      const afterQty = useGameStore.getState().inventory.find((item) => item.item_id === entry.item_id)?.quantity ?? 0;
      if (source && afterQty !== beforeQty) appendItemMutation(this.lastChoiceTransaction, { itemId: entry.item_id, beforeQty, afterQty, delta: afterQty - beforeQty, source: { ...source, path: source.path === "enemy_drop" ? "enemy_drop" : "loot_table", target: source.path === "enemy_drop" ? entry.item_id : lootTableId } });
    }
  }

  private pickLoot(table: LootTable): Array<{ item_id: string; qty: number }> {
    const store = useGameStore.getState();
    const chapter = contentLoader.getChapter(store.currentChapterId ?? "");
    const seed = [
      store.currentChapterId ?? "NO_CHAPTER",
      store.currentEventId ?? "NO_EVENT",
      table.loot_table_id,
      store.completedEvents.length,
      store.elapsedHours,
    ].join(":");
    return resolveWeightedLoot(table, {
      seed,
      chapterId: store.currentChapterId,
      requiredItemIds: requiredItemIdsForChapter(chapter),
      inventory: store.inventory,
      itemLookup: (itemId) => contentLoader.getItem(itemId),
    });
  }

  private grantEnemyDrops(enemyId: string | undefined) {
    if (!enemyId) return;
    const store = useGameStore.getState();
    const enemy = contentLoader.getEnemy(enemyId);
    const drops = (enemy?.drops ?? []).filter((itemId) => isItemEligibleForChapter(contentLoader.getItem(itemId), store.currentChapterId));
    for (let index = 0; index < drops.length; index += 1) {
      const itemId = drops[index];
      const beforeQty = store.inventory.find((entry) => entry.item_id === itemId)?.quantity ?? 0;
      store.addInventoryItem(itemId, 1);
      const afterQty = useGameStore.getState().inventory.find((entry) => entry.item_id === itemId)?.quantity ?? 0;
      if (afterQty !== beforeQty) appendItemMutation(this.lastChoiceTransaction, { itemId, beforeQty, afterQty, delta: afterQty - beforeQty, source: { path: "enemy_drop", index, op: "grant_item", target: itemId } });
    }
    if (enemy?.loot_table_id) this.grantLoot(enemy.loot_table_id, { path: "enemy_drop", index: drops.length, op: "grant_loot_table", target: enemy.loot_table_id });
    if (drops.length > 0) store.appendSurvivalLog(`전투 회수: ${drops.map((itemId) => contentLoader.getItem(itemId)?.name_ko ?? itemId).join(", ")}`);
  }

  private commitLastChoice(resolution: LastChoiceReceipt["resolution"]): void {
    const transaction = this.lastChoiceTransaction;
    this.lastChoiceTransaction = null;
    if (!transaction) return;
    useGameStore.getState().commitLastChoiceReceipt(transaction, resolution);
  }

  private commitCombatReward(): void {
    const transaction = this.combatRewardTransaction;
    this.combatRewardTransaction = null;
    if (!transaction || transaction.effects.length === 0) return;
    useGameStore.getState().commitCombatRewardReceipt(transaction);
  }
}

export const eventRunner = new EventRunner();
