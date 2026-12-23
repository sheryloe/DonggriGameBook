import { capturePreBattle, forgetPreBattle, killedFailureBody, turnedFailureBody, useGameStore } from "../store/gameStore";
import { BattleState, Chapter, Choice, CriticalFailureSource, Effect, EvidenceArchiveSource, GameEvent, LastChoiceMutationSource, LastChoiceReceipt, LootTable, MapNode } from "../types/game";
import { contentLoader } from "../loaders/contentLoader";
import { isRestEligibleNode } from "../utils/survival";
import { CHAPTER_ENTRY_STAMINA_GAIN } from "../utils/safehouseRest";
import { expiredDeadlineEventRoute } from "../utils/deadlineEventPolicy";
import { isRelationshipEffectOp } from "../utils/relationshipLedger";
import { checkConditions as conditionsMet, describeConditions, stripConditionPrefix } from "./conditions";
import { shouldApplyEffect } from "./effectConditions";
import { canAffordChoiceItemCosts, isItemEligibleForChapter, requiredItemIdsForChapter, resolveWeightedLoot } from "../utils/itemSemantics";
import { resolveChoiceTimeCost } from "../utils/choiceEconomy";
import { withObjectParticle, withTopicParticle } from "../utils/koreanLabels";
import { appendAxisMutation, appendItemMutation, axisKind, beginLastChoiceTransaction, mutationSource, type LastChoiceTransaction } from "../utils/lastChoiceReceipt";
import { appendCombatRewardEffect, beginCombatRewardTransaction, combatRewardStateHash, type CombatRewardTransaction } from "../utils/combatRewardReceipt";

/** Boss/extraction events gate the chapter regardless of their authored priority. */
function isKeyEvent(event: GameEvent): boolean {
  const type = String(event.event_type ?? "").toLowerCase();
  return type === "boss" || type === "extraction" || Number(event.priority ?? 0) >= 70;
}

/** "앞선 단서: A 또는 앞선 단서: B" reads once as "앞선 단서: A 또는 B". */
function compactLockReason(reason: string): string {
  const prefix = "앞선 단서: ";
  const parts = reason.split(" 또는 ");
  if (parts.length > 1 && parts.every((part) => part.startsWith(prefix))) return `${prefix}${parts.map((part) => part.slice(prefix.length)).join(" 또는 ")}`;
  return reason;
}

class EventRunner {
  private pendingEvidenceSource?: EvidenceArchiveSource;
  private lastChoiceTransaction: LastChoiceTransaction | null = null;
  private combatRewardTransaction: CombatRewardTransaction | null = null;

  async enterChapter(chapterId: string) {
    const chapter = await contentLoader.ensureChapter(chapterId);
    const store = useGameStore.getState();
    store.resetChapterState(chapter.field_action_budget);
    store.setChapter(chapterId);
    // r221 (rubric 20): chapters 2-5 open after a night's rest, so a run that spent everything in the last chapter does not enter the next one at stamina 0 (the checkpoint below keeps it).
    if (chapterId !== "CH01") {
      const before = Number(useGameStore.getState().stats.stamina ?? 0);
      useGameStore.getState().updateStat("stamina", CHAPTER_ENTRY_STAMINA_GAIN);
      const gained = Math.round(Number(useGameStore.getState().stats.stamina ?? 0) - before);
      if (gained > 0) useGameStore.getState().appendSurvivalLog(`장 사이에 하룻밤 쉬었다: 기력 +${gained}`);
    }
    store.setScreen("BRIEFING");
    // Gamer review J1: death can resume from here instead of wiping the run.
    useGameStore.getState().saveChapterCheckpoint();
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
      store.appendSurvivalLog(`잠긴 경로: ${withTopicParticle(node.name)} 출격 시작 지점에서 바로 진입할 수 없습니다.`);
      store.setScreen("CHAPTER_MAP");
      return;
    }
    if (previousNode && previousNode.node_id !== nodeId && !connection) {
      store.appendSurvivalLog(`잠긴 경로: ${withTopicParticle(node.name)} 현재 위치에서 바로 진입할 수 없습니다.`);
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
    let stabilized = false;
    const stabilizeOnFirstArrival = () => {
      if (stabilized || !previousNode || previousNode.node_id === nodeId || !isFirstVisit || !isRestEligibleNode(chapter.chapter_id, node)) return;
      stabilized = true;
      store.updateStat("injury", -8);
      store.updateStat("infection", -15);
      store.updateStat("contamination", -15);
      store.updateStat("noise", -15);
      store.appendSurvivalLog(`거점 안정화: ${node.name}에서 숨을 고르고 상처를 정리했다.`);
    };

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
      stabilizeOnFirstArrival();
      const arrival = useGameStore.getState().pendingTravel;
      if (useGameStore.getState().pendingDeadlineEvent && arrival?.chapterId === chapter.chapter_id && arrival.targetNodeId === nodeId) {
        store.setPendingTravel(null);
        store.appendSurvivalLog(`이동 목표 도착: ${node.name}`);
        this.presentDeadlineConsequence("EVENT", arrival.eventId);
        return;
      }
      if (this.presentDeadlineConsequence("CHAPTER_MAP")) return;
    }
    stabilizeOnFirstArrival();

    const pendingTravel = useGameStore.getState().pendingTravel;
    // Rest at the current safe node without discarding an onward travel target.
    // A pending arrival at this very node still resumes its authored event below.
    if (previousNode?.node_id === nodeId && isRestEligibleNode(chapter.chapter_id, node)
      && pendingTravel?.chapterId === chapter.chapter_id && pendingTravel.targetNodeId !== nodeId) {
      store.setScreen("SAFEHOUSE");
      return;
    }
    if (pendingTravel?.chapterId === chapter.chapter_id) {
      if (pendingTravel.targetNodeId === nodeId) {
        // Arriving at a safe node from elsewhere shows the rest screen first: the travel target stays
        // pending and the safehouse offers it as the next action, so a rest is never silently skipped.
        // Re-entering the same node from the map (or the safehouse button) proceeds to the event.
        const arrivedFromElsewhere = Boolean(previousNode && previousNode.node_id !== nodeId);
        if (arrivedFromElsewhere && isRestEligibleNode(chapter.chapter_id, node)) {
          store.appendSurvivalLog(`이동 목표 도착: ${node.name} — 휴식 후 이어갈 수 있다.`);
          store.setScreen("SAFEHOUSE");
          return;
        }
        store.setPendingTravel(null);
        store.appendSurvivalLog(`이동 목표 도착: ${node.name}`);
        if (!this.guardKeyEvent(pendingTravel.eventId)) return;
        this.triggerEvent(pendingTravel.eventId);
        return;
      }
      // WI-157: a detour node no longer swallows its events silently. The first entry keeps the rail
      // (move cost only, with a log that says why); an explicit second click on the same node opens
      // the node's own events while the travel target stays pending — this is how the CH02 battery
      // becomes reachable on the black-market rail.
      const target = chapter.nodes.find((entry) => entry.node_id === pendingTravel.targetNodeId);
      const explicitReclick = previousNode?.node_id === nodeId;
      if (!explicitReclick) {
        store.appendSurvivalLog(`이동 목표(${target?.name ?? pendingTravel.targetNodeId})가 남아 있어 ${node.name}의 사건은 열지 않았다. 현재 위치를 다시 누르면 이곳을 먼저 살핀다.`);
        store.setScreen("CHAPTER_MAP");
        return;
      }
      store.appendSurvivalLog(`이동 목표(${target?.name ?? pendingTravel.targetNodeId})는 남겨 둔 채 ${withObjectParticle(node.name)} 먼저 살핀다.`);
    }

    if (previousNode && isRestEligibleNode(chapter.chapter_id, node)) {
      store.setScreen("SAFEHOUSE");
      return;
    }

    const [first] = this.openableEvents(chapter, node);
    // r260: walking into a place where only a finished search is left does not spend one; a press on the current place opens it.
    const passingSearch = Boolean(first && previousNode && previousNode.node_id !== nodeId && useGameStore.getState().completedEvents.includes(first.event_id));
    if (first && !passingSearch) {
      this.triggerEvent(first.event_id);
      return;
    }
    // Nothing opens here: say why a gated key event stays shut instead of returning silently.
    const lockedHere = this.lockedKeyEvents(chapter, node);
    for (const locked of lockedHere) {
      store.appendSurvivalLog(`잠긴 사건: ${locked.title} — ${locked.reason}`);
    }
    if (passingSearch) {
      store.appendSurvivalLog(`선택 탐색 보류: ${node.name}에서는 아직 다시 수색하지 않았다. 현재 위치를 다시 누르면 수색한다(추가 탐색 1회).`);
      store.setScreen("CHAPTER_MAP");
      return;
    }
    if (chapter.exit_node_ids?.includes(nodeId)) {
      // WI-156: arriving at the exit with the boss/extraction still gated defers once; only the
      // explicit second click on the same node settles the chapter with the loss.
      const explicitReclick = previousNode?.node_id === nodeId;
      if (lockedHere.length > 0 && !explicitReclick) {
        store.appendSurvivalLog(`탈출 보류: ${node.name}에서 핵심 사건이 아직 닫혀 있다. 지도에서 현재 위치를 다시 누르면 손실을 안고 탈출한다.`);
        store.setScreen("CHAPTER_MAP");
        return;
      }
      this.completeChapter();
      return;
    }
    store.setScreen("CHAPTER_MAP");
  }

  /** The scenes a place can open now, first one first: unfinished scenes before a finished repeat search, then by priority. The map reads the same order. */
  openableEvents(chapter: Chapter, node: MapNode | undefined): GameEvent[] {
    const done = useGameStore.getState().completedEvents;
    return (node?.event_ids ?? [])
      .map((eventId) => chapter.events.find((event) => event.event_id === eventId))
      .filter((event): event is GameEvent => Boolean(event && this.canTriggerEvent(event)))
      .sort((left, right) => Number(done.includes(left.event_id)) - Number(done.includes(right.event_id)) || right.priority - left.priority);
  }

  /** Key events (boss/extraction priority ≥ 70) at a node that exist but currently fail their conditions. */
  lockedKeyEvents(chapter: Chapter, node: MapNode | undefined): Array<{ eventId: string; title: string; reason: string }> {
    const store = useGameStore.getState();
    return (node?.event_ids ?? [])
      .map((eventId) => chapter.events.find((event) => event.event_id === eventId))
      .filter((event): event is GameEvent => Boolean(event && isKeyEvent(event) && !store.completedEvents.includes(event.event_id) && !this.canTriggerEvent(event) && (event.conditions?.length ?? 0) > 0))
      .map((event) => ({ eventId: event.event_id, title: event.title, reason: compactLockReason(describeConditions(event.conditions ?? [], (itemId) => contentLoader.getItem(itemId)?.name_ko ?? itemId)) }));
  }

  /** WI-156: chains (next_event_id) and travel arrivals used to open boss/extraction events past their conditions. */
  private guardKeyEvent(eventId: string): boolean {
    const store = useGameStore.getState();
    const chapter = contentLoader.getChapter(store.currentChapterId ?? "");
    const event = chapter?.events.find((entry) => entry.event_id === eventId);
    if (!event || !isKeyEvent(event) || store.completedEvents.includes(event.event_id) || (event.conditions?.length ?? 0) === 0) return true;
    if (this.checkConditions(event.conditions ?? [])) return true;
    store.appendSurvivalLog(`잠긴 사건: ${event.title} — ${compactLockReason(describeConditions(event.conditions ?? [], (itemId) => contentLoader.getItem(itemId)?.name_ko ?? itemId))}`);
    store.setEvent(null);
    store.setScreen("CHAPTER_MAP");
    return false;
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
    if (this.redirectExpiredDeadlineEvent(event.event_id)) return;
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
    if (event.node_id && event.node_id !== store.currentNodeId) {
      store.setPendingTravel({ chapterId: chapter.chapter_id, eventId: event.event_id, targetNodeId: event.node_id, sourceEventId: store.currentEventId });
      store.setEvent(null);
      store.appendSurvivalLog(`이동 목표 등록: ${chapter.nodes.find((node) => node.node_id === event.node_id)?.name ?? event.node_id}`);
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

  /**
   * r220: a reload in the middle of a fight leaves the record on the map with the event named and not completed. The resume gate reopens that fight here,
   * without charging the cost of entering the scene again (it was charged when the fight first opened), and a fight that only a chain opens
   * (no node lists it, so the map has no door to it) is no longer skipped. The fight itself restarts from its first state.
   */
  resumeInterruptedFight(): boolean {
    const store = useGameStore.getState();
    const eventId = store.interruptedFightEventId;
    if (!eventId) return false;
    const snapshot = store.interruptedFightProgress;
    useGameStore.setState({ interruptedFightEventId: null, interruptedFightProgress: null });
    if (store.currentScreenId !== "CHAPTER_MAP" || store.battleState?.active) return false;
    const chapter = contentLoader.getChapter(store.currentChapterId ?? "");
    const event = chapter?.events.find((entry) => entry.event_id === eventId);
    if (!chapter || !event || !this.isCombatEvent(event)) return false;
    if (store.completedEvents.includes(event.event_id) && !event.repeatable) return false;
    store.setEvent(event.event_id);
    // r224 (rubric 43): a save that carries the round state (pressure, cards used, read, rounds) reopens the fight at that round. The choice that started it is looked up again in the authored event
    // (nothing the save holds is applied as an effect). A save without it, or one that does not match the event, reopens the fight from its first state as r220 did.
    const encounterId = event.combat?.encounter_table_id ?? "default_enemy";
    const pendingChoice = snapshot?.pendingChoiceId ? event.choices?.find((choice) => choice.choice_id === snapshot.pendingChoiceId) : undefined;
    if (snapshot && snapshot.sourceEventId === event.event_id && snapshot.enemyGroupId === encounterId && (!snapshot.pendingChoiceId || pendingChoice)) {
      store.restoreBattle(snapshot, {
        pendingChoiceId: pendingChoice?.choice_id,
        pendingChoiceEffects: pendingChoice?.effects ?? [],
        pendingNextEventId: pendingChoice ? pendingChoice.next_event_id ?? event.next_event_id ?? null : null,
      });
      store.appendSurvivalLog(`교전 재개: ${event.title} — 접근 압박 ${Math.ceil((snapshot.threatPressure / Math.max(1, snapshot.maxThreatPressure)) * 100)}%, ${snapshot.progress.rounds}라운드째에서 이어 간다. 쓴 카드와 되풀이 횟수가 그대로고, 사건에 들어설 때의 비용은 다시 붙지 않는다.`);
      // A fight that was already lost when the page closed (the fatal roll had landed, the settlement was on screen) is settled as lost, not played again; one at 0 pressure is settled by the screen as won.
      if (snapshot.progress.lost) { this.finishBattle(false); return true; }
      store.setScreen("BATTLE");
      return true;
    }
    store.appendSurvivalLog(`교전 재개: ${event.title} — 멈춘 자리에서 교전을 처음 상태로 다시 연다. 사건에 들어설 때의 비용은 다시 붙지 않는다.`);
    if ((event.choices?.length ?? 0) > 0) {
      store.setScreen("EVENT");
      return true;
    }
    this.startBattle(event.combat?.encounter_table_id ?? "default_enemy", { sourceEventId: event.event_id });
    return true;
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
      forgetPreBattle(); // r260: a settled fight is never rewound.
      const nextEventId = battle.pendingChoiceId
        ? battle.pendingNextEventId ?? pendingChoice?.next_event_id ?? event.next_event_id ?? null
        : event.next_event_id ?? event.choices?.[0]?.next_event_id ?? null;
      this.commitLastChoice("combat_victory");
      this.commitCombatReward();
      if (this.presentDeadlineConsequence(nextEventId ? "EVENT" : "CHAPTER_MAP", nextEventId)) return;
      if (nextEventId) this.routeToNext(nextEventId); else this.routeToPacingEventOrMap();
      return;
    }
    if (!this.applyEffectsUntilFailure(event.combat?.defeat_effects ?? [], wasRepeatAttempt, undefined, "combat.defeat_effects")) return;
    // WI-175: losing a boss/extraction fight no longer completes the event — the gate stays shut and the
    // encounter can be retried after resting; the defeat cost above still lands.
    const keyDefeat = isKeyEvent(event);
    if (!keyDefeat) {
      store.completeEvent(event.event_id);
      this.settleRepeatAction(event, wasRepeatAttempt);
    }
    store.endBattle();
    const latestStore = useGameStore.getState();
    if (Number(latestStore.stats.infection ?? latestStore.stats.contamination ?? 0) >= 100) {
      latestStore.failRun({ kind: "turned", title: "오염 전환", body: turnedFailureBody(latestStore.currentChapterId, latestStore.currentNodeId) });
      return;
    }
    if (Number(latestStore.stats.injury ?? 0) >= 100) {
      latestStore.failRun({ kind: "killed", title: "움직임이 끊긴 기록", body: killedFailureBody(latestStore.currentChapterId, latestStore.currentNodeId) });
      return;
    }
    forgetPreBattle(); // r260: the run survived the defeat, so its cost stays.
    if (keyDefeat) {
      latestStore.appendSurvivalLog(`조우 패배: ${event.title} — 상처를 안고 물러났다. 숨을 고른 뒤 다시 도전할 수 있다.`);
      if (this.presentDeadlineConsequence("CHAPTER_MAP")) return;
      store.setScreen("CHAPTER_MAP");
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
    if (this.resumeExpiredDeadlineEvent()) return;
    const event = this.getCurrentEvent();
    const authoredChoice = event?.choices?.find((entry) => entry.choice_id === choice.choice_id);
    if (!authoredChoice) return;
    choice = authoredChoice;
    if (!this.canSelectChoice(choice)) return;
    const store = useGameStore.getState();
    const wasRepeatAttempt = Boolean(event?.repeatable && store.completedEvents.includes(event.event_id));
    if (event && this.isCombatEvent(event) && choice.resolution_mode !== "bypass") {
      // r260: every boss scene opens its fight from a choice, so this is the one place a boss retry point is taken (not after a reload's resume).
      if (event.event_type === "boss") capturePreBattle();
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
    this.routeToPacingEventOrMap();
  }

  canSelectChoice(choice: Choice): boolean {
    const store = useGameStore.getState();
    if (store.currentEventId && expiredDeadlineEventRoute(store.currentEventId, store)) return false;
    return this.checkConditions(choice.conditions ?? []) && canAffordChoiceItemCosts(choice, store.inventory);
  }

  /** Also called on EVENT save restoration, before its unavailable choices can be used. */
  resumeExpiredDeadlineEvent(): boolean {
    const store = useGameStore.getState();
    return store.currentScreenId === "EVENT" && Boolean(store.currentEventId) && this.redirectExpiredDeadlineEvent(store.currentEventId!);
  }

  private redirectExpiredDeadlineEvent(eventId: string): boolean {
    const store = useGameStore.getState();
    const route = expiredDeadlineEventRoute(eventId, store);
    if (!route) return false;
    store.setPendingTravel(null);
    store.setEvent(null);
    store.appendSurvivalLog("기한 종료: " + route.failText);
    // routeToNext schedules real travel when the existing merge is on another node.
    if (route.nextEventId) this.routeToNext(route.nextEventId);
    else store.setScreen("CHAPTER_MAP");
    return true;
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
    const sourceEventId = store.currentEventId;
    store.setEvent(null);
    const nextEvent = contentLoader.getChapter(store.currentChapterId ?? "")?.events.find((event) => event.event_id === resolvedEventId);
    if (nextEvent?.node_id && nextEvent.node_id !== store.currentNodeId) {
      store.setPendingTravel({ chapterId: store.currentChapterId ?? "", eventId: resolvedEventId, targetNodeId: nextEvent.node_id, sourceEventId });
      store.appendSurvivalLog(`이동 목표 등록: ${contentLoader.getChapter(store.currentChapterId ?? "")?.nodes.find((node) => node.node_id === nextEvent.node_id)?.name ?? nextEvent.node_id}`);
      store.setScreen("CHAPTER_MAP");
      return;
    }
    if (!this.guardKeyEvent(resolvedEventId)) return;
    this.triggerEvent(resolvedEventId);
  }

  private routeToPacingEventOrMap(): void {
    const store = useGameStore.getState();
    const chapter = contentLoader.getChapter(store.currentChapterId ?? "");
    const node = chapter?.nodes.find((entry) => entry.node_id === store.currentNodeId);
    // A finished repeat search is never mandatory, whatever its priority.
    const nextMandatory = chapter ? this.openableEvents(chapter, node).find((event) => Number(event.priority ?? 0) >= 70 && !store.completedEvents.includes(event.event_id)) : undefined;
    store.setEvent(null);
    if (nextMandatory) {
      this.triggerEvent(nextMandatory.event_id);
      return;
    }
    if (chapter?.exit_node_ids?.includes(store.currentNodeId ?? "")) {
      // A low-priority event ending at the exit must not settle the chapter while the exit's own
      // key events (boss/extraction) are still gated: return to the map and say what is missing.
      // Re-entering the exit node remains the player's explicit fallback exit.
      const locked = this.lockedKeyEvents(chapter, node);
      if (locked.length > 0) {
        for (const entry of locked) store.appendSurvivalLog(`잠긴 사건: ${entry.title} — ${entry.reason}`);
        store.appendSurvivalLog(`탈출 보류: ${node?.name ?? "출구"}에서 핵심 사건이 아직 닫혀 있다. 지도에서 현재 위치를 다시 누르면 손실을 안고 탈출한다.`);
        store.setScreen("CHAPTER_MAP");
        return;
      }
      this.completeChapter();
      return;
    }
    store.setScreen("CHAPTER_MAP");
  }

  private canTriggerEvent(event: GameEvent): boolean {
    const store = useGameStore.getState();
    if (expiredDeadlineEventRoute(event.event_id, store)) return false;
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
    const expiredRoute = expiredDeadlineEventRoute(event.event_id, store);
    if (expiredRoute) return expiredRoute.nextEventId ? this.resolveNextUncompletedEventId(expiredRoute.nextEventId, seen) : null;
    if (!this.isCompletedLockedEvent(event)) return event.event_id;
    const receipt = store.lastChoiceReceipt;
    const selectedChoiceId = receipt?.chapterId === store.currentChapterId && receipt.sourceEventId === event.event_id
      && receipt.resolution !== "interrupted_failure" && receipt.committedAtElapsedHours <= store.elapsedHours ? receipt.choiceId : null;
    // Never infer an unchosen branch from its array order or current conditions.
    const selectedTarget = (event.choices ?? []).find((choice) => choice.choice_id === selectedChoiceId)?.next_event_id;
    const completedTargets = [...new Set((event.choices ?? []).map((choice) => choice.next_event_id)
      .filter((target): target is string => Boolean(target && store.completedEvents.includes(target))))];
    const candidates = event.next_event_id ? [event.next_event_id] : selectedTarget ? [selectedTarget] : completedTargets;
    const resolved = candidates.map((candidate) => this.resolveNextUncompletedEventId(candidate, new Set(seen)));
    // Corrupted/legacy saves with multiple completed siblings may continue only at a proven common merge.
    return resolved.length > 0 && resolved.every((target) => target === resolved[0]) ? resolved[0] : null;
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
      case "grant_loot_table": {
        const rolls = Math.max(1, Math.min(3, Math.floor(Number(effect.value ?? 1)) || 1));
        for (let roll = 0; roll < rolls; roll += 1) this.grantLoot(target, source, roll);
        break;
      }
      case "set_value":
      case "set_route": { const before = beforeStat(target); store.setValue(target, effect.value); recordAxis(target, before); break; }
      case "unlock_node":
      case "unlock_route": store.setFlag(target, true); break;
    }
  }

  private grantLoot(lootTableId: string, source?: LastChoiceMutationSource, roll = 0) {
    const table = contentLoader.getLootTable(lootTableId);
    if (!table) return;
    const selected = this.pickLoot(table, roll);
    const store = useGameStore.getState();
    for (const entry of selected) {
      const beforeQty = store.inventory.find((item) => item.item_id === entry.item_id)?.quantity ?? 0;
      store.addInventoryItem(entry.item_id, entry.qty);
      const afterQty = useGameStore.getState().inventory.find((item) => item.item_id === entry.item_id)?.quantity ?? 0;
      if (source && afterQty !== beforeQty) appendItemMutation(this.lastChoiceTransaction, { itemId: entry.item_id, beforeQty, afterQty, delta: afterQty - beforeQty, source: { ...source, path: source.path === "enemy_drop" ? "enemy_drop" : "loot_table", target: source.path === "enemy_drop" ? entry.item_id : lootTableId } });
    }
  }

  private pickLoot(table: LootTable, roll = 0): Array<{ item_id: string; qty: number }> {
    const store = useGameStore.getState();
    const chapter = contentLoader.getChapter(store.currentChapterId ?? "");
    const seed = [
      store.currentChapterId ?? "NO_CHAPTER",
      store.currentEventId ?? "NO_EVENT",
      table.loot_table_id,
      store.completedEvents.length,
      store.elapsedHours,
      ...(roll > 0 ? [`roll${roll}`] : []),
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
    const granted: string[] = [];
    for (let index = 0; index < drops.length; index += 1) {
      const itemId = drops[index];
      const beforeQty = useGameStore.getState().inventory.find((entry) => entry.item_id === itemId)?.quantity ?? 0;
      const dropItem = contentLoader.getItem(itemId);
      if (dropItem?.stackable === false && beforeQty >= Math.max(1, Number(dropItem.max_stack ?? 1))) continue;
      granted.push(itemId);
      store.addInventoryItem(itemId, 1);
      const afterQty = useGameStore.getState().inventory.find((entry) => entry.item_id === itemId)?.quantity ?? 0;
      if (afterQty !== beforeQty) appendItemMutation(this.lastChoiceTransaction, { itemId, beforeQty, afterQty, delta: afterQty - beforeQty, source: { path: "enemy_drop", index, op: "grant_item", target: itemId } });
    }
    if (enemy?.loot_table_id) this.grantLoot(enemy.loot_table_id, { path: "enemy_drop", index: drops.length, op: "grant_loot_table", target: enemy.loot_table_id });
    if (granted.length > 0) store.appendSurvivalLog(`전투 회수: ${granted.map((itemId) => contentLoader.getItem(itemId)?.name_ko ?? itemId).join(", ")}`);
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
