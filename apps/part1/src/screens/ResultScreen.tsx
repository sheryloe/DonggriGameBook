import React, { useEffect, useState } from "react";
import { hardResetPart1Run, useGameStore } from "../store/gameStore";
import { contentLoader } from "../loaders/contentLoader";
import { eventRunner } from "../engine/eventRunner";
import { chapterLabel, routeAxisLabel, routeValueLabel, strainDisplayName } from "../utils/koreanLabels";
import { stopEmergencyHum, stopStoryBgm, playChoiceSelect, playResultReveal } from "../utils/audio";
import { part1EndingCodaTrack, replayPart1EndingCoda, startPart1Bgm } from "../utils/bgm";
import { applyFrameTone, runFrameCue } from "../utils/frameFx";
import { getItemUseEffect, isRestEligibleNode, selectPart1Ending } from "../utils/survival";
import { getSafehouseRestAvailability, REST_OPTIONS } from "../utils/safehouseRest";
import { itemUseHelpsNow } from "../utils/itemUseAvailability";
import { persistPart1CampaignHandoff } from "../utils/campaignHandoff";
import { resolvePart1CampaignHandoffAdvance } from "../utils/campaignHandoffAdvance";
import { checkConditions } from "../engine/conditions";
import { buildPart1ResultReceipt, part1ReceiptDecisionReached } from "../utils/resultReceipt";
import { ch05RelayAct, ch05RelayMissed, endingChoiceLabel, endingScreenText, tryBuildPart1EndingReceipt } from "../utils/endingReceipt";
import { QuestJournal } from "../components/QuestJournal";
import { RelationshipLedger } from "../components/RelationshipLedger";
import { EvidenceArchive } from "../components/EvidenceArchive";
import { ReplayDiscoveryArchive } from "../components/ReplayDiscoveryArchive";
import { recordPart1ReplayDiscovery } from "../utils/replayDiscovery";
import { getPart1EndingCoda } from "../content/part1EndingCoda";
import { EndingCompass, FoldWord, ENDING_SCENE_HINT, endingMissedChoiceLines, endingRecordFacts, goalPlaceOf, goalStateOf, RouteGoalSettlement, useRouteGoal } from "../components/EndingCompass";
import { activeMinutes, formatMinutes, markRunStarted, runMinutes } from "../utils/runClock";
import { EndingCodaPanel } from "../components/EndingCodaPanel";
import { fastestMapRouteHours, findReachableMapPath } from "../utils/chapterMapLayout";
import { getQuestStates } from "../utils/questState";
import { ch05RelayClosedLine, ch05RelayDeadlineState } from "../utils/questLifecycle";
import { requiredObjectivesFillableFrom } from "../utils/deadlineEventPolicy";
import { getCarryLedgerEntries, getRelationshipEntries, P1_RELATION_AXES } from "../utils/relationshipLedger";
import { NOISE_CHOICE_LOCK_AT, noiseInjuryClause, noiseRuleFacts } from "../components/HUD";
import "../styles/result-polish.css";
import "../styles/ending-safehouse-polish.css";

const revealedResultKeys = new Set<string>();

const CH_PRECLIMAX: Record<string, string> = {
  CH01: "/generated/images/teaser_ch01_preclimax.webp",
  CH02: "/generated/images/teaser_ch02_preclimax.webp",
  CH03: "/generated/images/teaser_ch03_preclimax.webp",
  CH04: "/generated/images/teaser_ch04_preclimax.webp",
  CH05: "/generated/images/teaser_ch05_preclimax.webp",
};

function isObjectiveComplete(completeWhen: string[], store: ReturnType<typeof useGameStore.getState>): boolean {
  if (completeWhen.length === 0) return false;
  return completeWhen.some((condition) => {
    if (condition.startsWith("event:")) return store.completedEvents.includes(condition.replace(/^event:/u, ""));
    return checkConditions([condition], store);
  });
}

// The chapter lookup lives in a thin wrapper so every hook below runs on every render of the body
// (a null chapter used to return early above later hooks and tripped React's hook-order check).
export const ResultScreen: React.FC = () => {
  const currentChapterId = useGameStore((state) => state.currentChapterId);
  const chapter = contentLoader.getChapter(currentChapterId ?? "");
  if (!chapter) return null;
  return <ResultScreenBody chapter={chapter} />;
};

/** True on phone widths (<= 480px). Used to fold secondary result blocks; desktop keeps them open. */
function usePhoneWidth(): boolean {
  const query = "(max-width: 480px)";
  const [phone, setPhone] = useState(() => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(query).matches);
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return undefined;
    const media = window.matchMedia(query);
    const sync = () => setPhone(media.matches);
    sync();
    media.addEventListener?.("change", sync);
    return () => media.removeEventListener?.("change", sync);
  }, []);
  return phone;
}

/** The ending screen's five record folds (final state, bag, evidence, requests, relations) behind one line on phones; chapter results pass through. */
const EndingRecordGroup: React.FC<{ enabled: boolean; openByDefault: boolean; children: React.ReactNode }> = ({ enabled, openByDefault, children }) => {
  if (!enabled) return <>{children}</>;
  return (
    <details className="result-record-fold ending-record-group" data-result-fold="records" open={openByDefault}>
      <summary role="button">
        <span className="result-record-fold__title">남은 기록 전체</span>
        <span className="result-record-fold__meta">최종 상태 · 물자 · 회수 기록 · 의뢰 · 관계와 인계</span>
        <FoldWord />
      </summary>
      <div className="ending-record-group__body">{children}</div>
    </details>
  );
};

const ResultScreenBody: React.FC<{ chapter: NonNullable<ReturnType<typeof contentLoader.getChapter>> }> = ({ chapter }) => {
  const store = useGameStore();
  const { currentChapterId, stats, flags, inventory, failedQuestIds, day, timeBlock, survivalLog, completedEvents } = store;
  const [phase, setPhase] = useState(0);
  // r166: on a phone the final screen (4,272px at 375) keeps the closing scene, the three snapshots and the next steps open and folds the meta lists (gallery, discovery record).
  const [metaOpenByDefault] = useState(() => typeof window === "undefined" || !window.matchMedia || window.matchMedia("(min-width: 721px)").matches);
  const [handoffStatus, setHandoffStatus] = useState<"idle" | "failed" | "saved">("idle");
  const [warnedExitArmed, setWarnedExitArmed] = useState(false);
  // Gamer review 20/66 (2026-10-11): on a phone the chapter result ran ~3,460px; the 회수 기록 cards fold behind a count.
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  // r168 (rescore r167 row 96): 「다시 듣기」 started the coda theme and changed nothing on screen, so a tap looked dead. The label says it is playing for a few seconds.
  const [codaReplaying, setCodaReplaying] = useState(false);
  // r183 (row 96): 「후일담 전체 보기」 (coda panel) and 「최종 기록 전체 보기」 (after saving) were two of the four buttons on the ending screen. One button now does both: it shows the rest of the coda and opens every record fold.
  const [codaRevealAll, setCodaRevealAll] = useState(false);

  useEffect(() => {
    applyFrameTone(currentChapterId);
    runFrameCue("result-reveal", currentChapterId);
    // 「정산으로 돌아가기」 re-mounts this screen; the fanfare belongs to the first reveal only.
    const revealKey = `${currentChapterId ?? ""}:${useGameStore.getState().chapterEnteredAt?.[currentChapterId ?? ""] ?? ""}`;
    const firstReveal = !revealedResultKeys.has(revealKey);
    revealedResultKeys.add(revealKey);
    if (firstReveal) playResultReveal();

    const timers = [
      window.setTimeout(() => setPhase(1), 280),
      window.setTimeout(() => {
        setPhase(2);
        if (firstReveal) playResultReveal();
      }, 760),
      window.setTimeout(() => setPhase(3), 1180),
    ];

    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [currentChapterId]);
  // r269 (Fable check S7): the 「다음 구역으로 이동」 row is drawn at 0.28s and moving on can not be undone. A second tap carried over from the screen before could land on it
  // before the settlement was read, so for 0.7s after the row appears the button stays on screen and ignores presses (aria-disabled, no change of look).
  const ctaShown = phase >= 1;
  const [ctaReady, setCtaReady] = useState(false);
  useEffect(() => {
    if (!ctaShown) return;
    const timer = window.setTimeout(() => setCtaReady(true), 700);
    return () => window.clearTimeout(timer);
  }, [ctaShown]);


  const isLastChapter = currentChapterId === "CH05";
  const ending = isLastChapter ? endingScreenText(selectPart1Ending(store, chapter.ending_matrix ?? []), store) : null;
  // r270: the path aimed at against the ending reached. When they differ, the lines name the scenes that settled what the aimed path lacks.
  const goalId = useRouteGoal();
  const aimed = isLastChapter && ending ? goalStateOf(chapter?.ending_matrix, goalId, { stats: stats as Record<string, unknown>, flags, inventory }, goalPlaceOf(store, true)) : null;
  const aimedElsewhere = Boolean(aimed && aimed.id !== ending?.endingId);
  const missedChoiceLines = aimedElsewhere ? endingMissedChoiceLines((id) => contentLoader.getChapter(id), aimed!.unmet, { stats: stats as Record<string, unknown>, flags, completedEvents }) : ending?.closestNote ? endingMissedChoiceLines((id) => contentLoader.getChapter(id), ending.unmetConditions, { stats: stats as Record<string, unknown>, flags, completedEvents }) : [];
  // r277: why this ending, in one line. A full match lists what the record held; the closest one its count and the one card that would have filled a missing condition.
  const endingConditionCount = ending ? (chapter.ending_matrix ?? []).find((rule) => rule.ending_id === ending.endingId)?.conditions?.length ?? 0 : 0;
  const endingMetCount = endingConditionCount - (ending?.unmetConditions?.length ?? 0);
  const endingMissedOne = ending?.basis === "closest" ? endingMissedChoiceLines((id) => contentLoader.getChapter(id), ending.unmetConditions, { stats: stats as Record<string, unknown>, flags, completedEvents }, true)[0] : undefined;
  const endingWhy = !ending ? null
    : ending.basis === "conditions" ? `「${ending.title}」 조건 ${endingMetCount}/${endingConditionCount} · ${endingRecordFacts(chapter.ending_matrix ?? [], ending.endingId, stats).join(" · ")}`
      : ending.basis === "closest" ? `「${ending.title}」 조건 ${endingMetCount}/${endingConditionCount}만 채웠습니다.${endingMissedOne ? ` 놓친 선택: ${endingMissedOne}` : ""}`
        : "다섯 결말의 조건 가운데 끝까지 채운 것이 없습니다.";
  const endingBadge = ending?.basis === "closest" ? "가장 가까운 결말" : ending?.basis === "default" ? "기본 결말" : null;
  const endingReasonRows = ending?.reasons.map((reason) => {
    // r267: the lane line about publishing contradicts a record that kept the data private.
    if (reason === "공개를 받아 줄 곳이 있어야 증언이 남는다." && stats["route.truth"] !== "truth") return null;
    // Faction backing and route scores describe the aftermath, not the ending conditions.
    if (reason.endsWith("이후 실행력을 설명한다.")) return null;
    let text = reason;
    if (reason === "미러센터에서 고른 것들이 이 결말을 정했다.") {
      text = "여기까지 온 길과 미러센터에서 내린 결정이 이 결말을 정했다.";
    } else if (reason === "배를 내줄 시장이 있어야 바깥으로 나간다.") {
      // r261: the 「이 결말을 연 기록」 line just above already names the three route values.
      text = "정노아의 표식이 붙은 트럭이 일행을 뒷길로 실어 날랐다.";
    } else if (reason === "P1의 손실은 끝났지만, 선별 체계를 추적할 이유는 남는다.") {
      text = "판교를 떠나도 누가 사람을 골라냈는지 밝혀야 한다.";
    }
    if (reason === "이 결말의 조건을 채웠다.") {
      const facts = endingRecordFacts(chapter.ending_matrix ?? [], ending.endingId, stats);
      if (facts.length) text = `이 결말을 연 기록: ${facts.join(" · ")}.`;
    }
    return { reason, node: <li key={reason}>{text}</li> };
  }).filter((row): row is NonNullable<typeof row> => row !== null) ?? [];
  const endingReasons = endingReasonRows.map((row) => row.node);
  const bgImage = currentChapterId
    ? contentLoader.resolveImageUrl(currentChapterId, `teaser_${currentChapterId.toLowerCase()}_preclimax`, CH_PRECLIMAX[currentChapterId])
    : null;
  const requiredObjectives = chapter.objectives.filter((objective) => objective.required);
  const requiredObjectiveStates = requiredObjectives.map((objective) => ({
    objective,
    completed: isObjectiveComplete(objective.complete_when ?? [], store),
  }));
  const completedRequiredCount = requiredObjectiveStates.filter((entry) => entry.completed).length;
  const hasIncompleteRequired = requiredObjectiveStates.some((entry) => !entry.completed);
  const injury = Number(stats.injury ?? 0);
  const infection = Number(stats.infection ?? stats.contamination ?? 0);
  const mental = Number(stats.mental ?? 0);
  const stamina = Number(stats.stamina ?? 0);
  const noise = Math.round(Number(stats.noise ?? 0));
  const noiseFacts = noiseRuleFacts(noise);
  // The success-rate stop (−16%p at 96) is not the whole price: past 96 a failed card hurts more and 「소음 140 미만」 choices lock; the note says both without calling the stop a ceiling on everything.
  const noiseCarryNote = noise <= 0 ? null
    : noiseFacts.atLimit
      ? `소음 ${noise}: 다음 장으로 그대로 이어집니다. 성공률 감점은 −16%p에서 멈춥니다. ${noiseInjuryClause(noise)}${noiseFacts.locksChoices ? `「소음 ${NOISE_CHOICE_LOCK_AT} 미만」 선택지가 잠겨 있습니다.` : `${NOISE_CHOICE_LOCK_AT} 이상이면 「소음 ${NOISE_CHOICE_LOCK_AT} 미만」 선택지가 잠깁니다.`} 소음 감소가 표시된 은신 카드로 성공하거나 은신처에서 쉬면 줄어듭니다.`
      : `소음 ${noise}: 다음 장으로 이어집니다(교전 성공률 −${noiseFacts.points}%p). 소음 감소가 표시된 은신 카드나 은신처 휴식을 활용하세요.`;
  // Gamer review 20/66: the tiles say where the run stands and the chapter's high-water mark (the store raises it on every write).
  const peakInjury = Math.max(injury, Math.round(Number(store.chapterPeakStats?.injury ?? 0)));
  const peakInfection = Math.max(infection, Math.round(Number(store.chapterPeakStats?.infection ?? 0)));
  // 회수 기록 entries this chapter brought in — the same filter EvidenceArchive(variant="result") applies.
  const evidenceCount = Object.values(store.evidenceArchive).filter((entry) => entry.sources.some((source) => source.effectPath !== "legacy_inventory_migration" && source.chapterId === currentChapterId)).length;
  // Row 66: the tiles showed where the run stands, not what this chapter did to it. The chapter checkpoint (taken at the
  // briefing) is the starting line; each tile says how far this chapter moved it.
  const chapterStart = store.chapterCheckpoint?.chapterId === currentChapterId ? store.chapterCheckpoint.state : null;
  const startStats = (chapterStart?.stats ?? null) as Record<string, unknown> | null;
  const chapterDelta = (key: string, current: number, fallbackKey?: string): string | null => {
    if (!startStats) return null;
    const delta = Math.round(current - Number(startStats[key] ?? (fallbackKey ? startStats[fallbackKey] : 0) ?? 0));
    // 2026-10-03 (row 66): 「이 장 변화 없음」 wrapped to two lines in a 375px tile; 「이 장 그대로」 says the same in one.
    return delta === 0 ? "이 장 그대로" : `이 장 ${delta > 0 ? "+" : ""}${delta}`;
  };
  // r270: the settlement's first screen lists only what this chapter moved. 부상·감염 위험·소음 going up, or 기력·판단력 going down, is marked.
  const changedValues = startStats
    ? ([["부상", "injury", injury, "%", 1], ["감염 위험", "infection", infection, "%", 1], ["기력", "stamina", stamina, "%", -1], ["판단력", "mental", mental, "%", -1], ["소음", "noise", noise, "", 1]] as const).flatMap(([label, key, now, unit, bad]) => {
      const before = Math.round(Number(startStats[key] ?? (key === "infection" ? startStats.contamination : 0) ?? 0));
      return before === now ? [] : [{ label, text: `${before} → ${now}${unit}`, worse: (now - before) * bad > 0 }];
    })
    : [];
  const deadlineFailures = failedQuestIds.filter((id) => store.questTerminalStates[id]?.reason !== "mission_failure");
  const failedThisChapter = chapterStart
    ? deadlineFailures.filter((id) => !((chapterStart.failedQuestIds as string[] | undefined) ?? []).includes(id)).length
    : null;
  // Rows 35/56 (2026-10-03): the 「기한 실패 1건」 tile never said which request was lost or what it cost — that sat ~1,500px
  // lower in the request log. The verdict panel now names every request this chapter lost, with its reason.
  const questStates = getQuestStates(chapter, store);
  const failedQuests = questStates.filter((entry) => entry.status === "failed");
  const missedQuests = questStates.filter((entry) => entry.status === "missed");
  const declinedQuests = questStates.filter((entry) => entry.status === "declined");
  // r174 (rescore r167 row 26, user decision 2026-10-28, wording A): one line that counts what this chapter closed — requests declined, missed or lost to a deadline.
  const closedCount = declinedQuests.length + missedQuests.length + failedQuests.length;
  // r215 (gap #13): a lost request is 「기한 실패」 only when its recorded reason is the deadline; a mission failure is named as one.
  const failedByMission = failedQuests.filter((entry) => entry.terminalReason === "mission_failure").length;
  const failedByDeadline = failedQuests.length - failedByMission;
  const closedSummary = closedCount > 0
    ? `이 장에서 포기·놓침·실패로 닫힌 의뢰 ${closedCount}건${[declinedQuests.length ? ` · 포기 ${declinedQuests.length}` : "", missedQuests.length ? ` · 놓침 ${missedQuests.length}` : "", failedByDeadline ? ` · 기한 실패 ${failedByDeadline}` : "", failedByMission ? ` · 작전 실패 ${failedByMission}` : ""].join("")}`
    : "";
  const closedNames = [declinedQuests.length ? `포기한 의뢰 ${declinedQuests.length}건` : "", missedQuests.length ? `놓친 의뢰 ${missedQuests.length}건` : "", failedByDeadline ? `기한 실패한 의뢰 ${failedByDeadline}건` : "", failedByMission ? `작전 실패로 끝난 의뢰 ${failedByMission}건` : ""].filter(Boolean).join(", ");
  const questCount = (status: string) => questStates.filter((entry) => entry.status === status).length;
  const relationships = getRelationshipEntries(stats, currentChapterId);
  const carryRows = getCarryLedgerEntries(flags, currentChapterId);
  // Row 56 (2026-10-03): 「회수 물자 기록」 listed the last five bag slots — mostly starting kit — not what this chapter brought in.
  // Against the briefing checkpoint it now shows what was gained and what was used up.
  const itemName = (itemId: string) => contentLoader.getItem(itemId)?.name_ko ?? null;
  const startInventory = Array.isArray(chapterStart?.inventory) ? (chapterStart!.inventory as Array<{ item_id: string; quantity?: number }>) : null;
  const inventoryDelta = (() => {
    if (!startInventory || isLastChapter) return null;
    const totals = new Map<string, number>();
    for (const entry of startInventory) totals.set(entry.item_id, (totals.get(entry.item_id) ?? 0) - Number(entry.quantity ?? 0));
    for (const entry of inventory) totals.set(entry.item_id, (totals.get(entry.item_id) ?? 0) + Number(entry.quantity ?? 0));
    const rows = Array.from(totals.entries()).map(([itemId, delta]) => ({ itemId, delta, name: itemName(itemId) })).filter((row) => row.delta !== 0 && row.name);
    return { gained: rows.filter((row) => row.delta > 0), spent: rows.filter((row) => row.delta < 0) };
  })();
  // Five names at most per line; the rest is a count, so the starting kit on CH01 does not fill a phone screen.
  const listDelta = (rows: Array<{ name: string | null; delta: number }>, sign: string) => {
    const sorted = [...rows].sort((left, right) => Math.abs(right.delta) - Math.abs(left.delta));
    const shown = sorted.slice(0, 5).map((row) => `${row.name} ${sign}${row.delta}`).join(" · ");
    return sorted.length > 5 ? `${shown} 외 ${sorted.length - 5}가지` : shown;
  };
  const vitalsPeak = Math.max(injury, infection);
  // r284: a body at 80% or more is told, before the next chapter, what can still mend it here and how far the next chapter's first rest is (no name: the place has not been seen).
  const crossing = !isLastChapter && vitalsPeak >= 80 ? (() => {
    const open = (requires: Parameters<typeof checkConditions>[0]) => checkConditions(requires ?? [], store);
    const restNode = chapter.nodes.filter((node) => isRestEligibleNode(chapter.chapter_id, node) && (node.node_id === store.currentNodeId || findReachableMapPath(chapter.nodes, store.currentNodeId, node.node_id, open).length > 0))[0];
    const rest = restNode ? REST_OPTIONS.filter((option) => getSafehouseRestAvailability(option.kind, store, (id) => contentLoader.getItem(id)).allowed)
      .sort((left, right) => (injury >= 80 ? right.injury - left.injury : 0) + (infection >= 80 ? right.infection - left.infection : 0))[0] : undefined;
    const supplies = store.inventory.filter((entry) => { const effect = entry.quantity > 0 ? getItemUseEffect(contentLoader.getItem(entry.item_id)) : null; return Boolean(effect) && itemUseHelpsNow(store.stats, effect!, true) && ((injury >= 80 && Number(effect!.statDeltas.injury ?? 0) < 0) || (infection >= 80 && Number(effect!.statDeltas.infection ?? 0) < 0)); }).slice(0, 2).map((entry) => contentLoader.getItem(entry.item_id)?.name_ko ?? entry.item_id);
    const ways = [rest && restNode ? `「${restNode.name}」에서 ${rest.label}(${[injury >= 80 ? `부상 −${Math.min(injury, rest.injury)}` : "", infection >= 80 && rest.infection > 0 ? `감염 위험 −${rest.infection}` : ""].filter(Boolean).join(" · ") || `부상 −${rest.injury}`})` : "", supplies.length ? `보관함의 ${supplies.join("·")}` : ""].filter(Boolean);
    const nextChapter = contentLoader.getChapter(`CH0${Number(chapter.chapter_id.slice(-1)) + 1}`);
    const hours = nextChapter ? nextChapter.nodes.filter((node) => isRestEligibleNode(nextChapter.chapter_id, node)).map((node) => node.node_id === nextChapter.entry_node_id ? 0 : fastestMapRouteHours(nextChapter.nodes, nextChapter.entry_node_id, node.node_id, () => true)).filter((value): value is number => value !== null).sort((left, right) => left - right)[0] : undefined;
    return {
      canGoBack: Boolean(rest),
      canUse: supplies.length > 0,
      here: ways.length ? `이 장에서 회복할 수 있는 것: ${ways.join(", ")}.` : "이 장에는 더 쉴 곳도 쓸 의료품도 없습니다.",
      next: hours === undefined ? "" : hours === 0 ? "다음 장은 들어서는 곳에서 바로 쉴 수 있습니다." : `다음 장의 첫 은신처는 입구에서 ${hours}시간 떨어져 있습니다.`,
    };
  })() : null;
  // Gamer review 56: a chapter result read 「작전 정산 / 제2장」 → 「작전 정산」 → 「검은 수로」 — the same words twice
  // and the chapter's name demoted to a subtitle. The eyebrow already says it is the settlement; the heading names the place.
  const title = ending?.title ?? chapter.title;
  // "지도에서 보완" is only offered when something on the map can still be opened; otherwise the
  // button would drop the player onto a map with zero open routes and no way back.
  const canOpenSomethingOnMap = chapter.events.some((event) => !completedEvents.includes(event.event_id)
    && Boolean(event.node_id) && event.node_id !== store.currentNodeId && eventRunner.canOpenEvent(event.event_id)
    && findReachableMapPath(chapter.nodes, store.currentNodeId, event.node_id!, (requires) => checkConditions(requires ?? [], store)).length > 0);
  // r211 (E2): something being open is not enough. When the scene that would finish a missing required goal is shut (its deadline ran out) or no road reaches it, the map has nothing to complement, and the button used to lead there anyway.
  const requiredStillFillable = !hasIncompleteRequired || requiredObjectivesFillableFrom(chapter, store.currentNodeId, store) > 0;
  const canComplementOnMap = canOpenSomethingOnMap && requiredStillFillable;
  const readinessTitle = hasIncompleteRequired ? "불완전 회수" : "목표 회수 완료";
  const readinessCopy = isLastChapter
    ? hasIncompleteRequired
      ? "미완료 목표는 이번 결말 기록에 남습니다. 후일담과 최종 기록을 확인하거나, 다른 선택으로 새 게임을 시작할 수 있습니다."
      : "후일담과 최종 기록을 확인하세요. 다른 선택으로 새 게임을 시작할 수도 있습니다."
    : hasIncompleteRequired
      ? canComplementOnMap
        ? "필수 목표가 남아 있습니다. 지도에서 보완하거나, 손실을 기록한 채 다음 구역으로 넘어갈 수 있습니다."
        : canOpenSomethingOnMap
          ? "필수 목표가 남아 있지만 이 구역에서 더 채울 수 없습니다. 손실을 기록한 채 다음 구역으로 넘어갑니다."
          : "필수 목표가 남아 있지만 이 구역에서 더 열 수 있는 사건은 없습니다. 손실을 기록한 채 다음 구역으로 넘어갑니다."
      // Beta playtest (2026-10-21): 「놓침 3건」 and 「기록 손실이 없습니다」 shared a screen and read as a contradiction;
      // the missed quests are optional work, the sentence is about the required goals. Say both.
      // r215 (gap #13): declined and failed requests stay in the record too; 「기록 손실이 없습니다」 is said only when nothing was closed.
      : closedCount > 0
        ? `필수 목표는 정리됐습니다. ${closedNames}은 기록에 남고, 다음 구역으로 가는 데는 영향이 없습니다.`
        : "필수 목표가 정리됐습니다. 다음 구역으로 넘어가도 기록 손실이 없습니다.";
  // WI-184 (C-23): the intro panel names the next action; the verdict panel below keeps the full sentence.
  const advanceLabel = isLastChapter
    ? hasIncompleteRequired ? "불완전 기록으로 최종 기록 보기" : "최종 기록 보기"
    : hasIncompleteRequired ? "손실 기록하고 다음 구역 이동" : "다음 구역으로 이동";
  const decisionReceipt = buildPart1ResultReceipt({ chapterId: chapter.chapter_id, flags, stats, completedEvents, survivalLog, startStats, requiredObjectives: requiredObjectiveStates.map((entry) => ({ id: entry.objective.objective_id, done: entry.completed })) });
  const endingReceipt = ending ? tryBuildPart1EndingReceipt(store, ending.endingId) : null;
  // r266 (review S1): the 「관계」 snapshot showed Kim Ara when she was alive and Jung Noah otherwise, so the witness and signal-keeper endings (which are about Kim Ara)
  // could show Noah. It now names the people the receipt's 「살아남은 관계」 row reads (its trust refs), the same row the closing receipt prints.
  const relationSnapshotText = (() => {
    const refs = endingReceipt?.survivingRelationship.refs ?? [];
    const araAlive = refs.some((ref) => ref.kind === "flag" && ref.key === "ch05_kim_ara_alive" && ref.observed === true);
    const people = refs
      .filter((ref) => ref.kind === "stat" && ref.key.startsWith("trust."))
      .map((ref) => `${P1_RELATION_AXES.find((axis) => axis.key === ref.key)?.label ?? ref.key}${araAlive && ref.key === "trust.npc_kim_ara" ? " 생존" : ""} · 신뢰 ${ref.observed}`);
    return people.length > 0 ? people.join(" / ") : "신뢰가 남은 사람 없음";
  })();
  // r205: the cost-receipt list is shared by the one ending fold and the chapter-result fold.
  const decisionReceiptList = (
    <ol style={{ margin: "10px 0 0", paddingLeft: "22px", display: "grid", gap: "12px" }}>
      {decisionReceipt.map((row) => (
        <li key={row.stage} data-stage={row.stage} data-tone={row.tone}>
          <strong style={{ display: "block", color: row.stage === "decision" ? "#ffb06e" : "var(--accent-color)" }}>{row.label}</strong>
          <span style={{ color: "var(--text-muted)" }}>{row.text}</span>
        </li>
      ))}
    </ol>
  );
  // r94: active play time (visible + recently touched) when it has accrued; wall-clock only for records that predate it.
  const activeRunMinutes = React.useMemo(() => activeMinutes(), []);
  const playedMinutes = React.useMemo(() => activeRunMinutes ?? runMinutes(), [activeRunMinutes]);
  const chapterMinutes = React.useMemo(() => activeMinutes(currentChapterId), [currentChapterId]);
  const relayMissedHere = ch05RelayMissed(store);
  // r266 (review M3): a relay left unfinished is closed as a deadline failure when CH05 ends, clock or no clock. This tells the two apart (null: no CH05 entry hour, old wording).
  const relayClock = relayMissedHere ? ch05RelayDeadlineState(store) : null;
  const relayClosedEarly = relayClock !== null && !relayClock.reached;
  const endingCoda = ending ? getPart1EndingCoda(ending.endingId, { truthUndisclosed: ending.basis === "closest" && (ending.unmetConditions ?? []).some((condition) => /^route\.truth=/u.test(condition)), relayMissed: relayMissedHere, relayAct: ch05RelayAct(store), relayClosedEarly, kimAraAlive: store.flags.ch05_kim_ara_alive === true }) : null;
  const endingCodaTrack = part1EndingCodaTrack(endingCoda?.audioSlot);
  // J4: reached endings persist per browser so the gallery can show what this player has and has not seen.
  const endingsSeen = React.useMemo(() => {
    try {
      const raw = JSON.parse(localStorage.getItem("donggri-part1-endings-seen-v1") ?? "[]") as string[];
      const next = ending && !raw.includes(ending.endingId) ? [...raw, ending.endingId] : raw;
      if (next !== raw) localStorage.setItem("donggri-part1-endings-seen-v1", JSON.stringify(next));
      return next;
    } catch {
      return ending ? [ending.endingId] : [];
    }
  }, [ending?.endingId]);
  // The final ending plays its own coda track; every other result keeps the safehouse cue.
  useEffect(() => {
    void startPart1Bgm({ chapterId: currentChapterId, screen: "result", endingAudioSlot: endingCoda?.audioSlot ?? null });
  }, [currentChapterId, endingCoda?.audioSlot]);
  // 2026-10-03 (gamer review 13/19): when this chapter's turning point was bypassed, the decision row only says so —
  // 「사람에게 남은 결과」 then reads the carry line, which says what the bypass left behind for people.
  const decisionReached = part1ReceiptDecisionReached(chapter.chapter_id, completedEvents);
  const humanReaction = endingCoda?.namedHumanReaction
    ?? ending?.closingScene[0]
    ?? decisionReceipt.find((row) => row.stage === (decisionReached ? "decision" : "payoff"))?.text
    ?? "이번 구역에서 내린 판단은 다음 생존자와의 관계에 남습니다.";
  // Ending screen (gamer review 16/17/88/95/96, 2026-10-03): the payoff — title, coda art, closing scene and the next
  // step — reads first; ledgers fold behind one line each. Summary lines for those folds:
  const endingMatrixSize = (chapter.ending_matrix ?? []).length;
  const finalStateLine = `부상 ${injury}% · 감염 위험 ${infection}% · 판단력 ${mental}% · 기력 ${stamina}% · 기한 실패 ${failedQuestIds.length}건 · D${day} ${timeBlock}`;

  useEffect(() => {
    if (!ending) return;
    const clue = ending.closingScene[ending.closingScene.length - 1];
    if (!clue) return;
    recordPart1ReplayDiscovery({
      endingId: ending.endingId as Parameters<typeof recordPart1ReplayDiscovery>[0]["endingId"],
      title: ending.title,
      clue,
      receiptFingerprint: endingReceipt?.receiptFingerprint ?? null,
    });
  }, [ending?.endingId, ending?.title, endingReceipt?.receiptFingerprint]);

  React.useEffect(() => { stopEmergencyHum(); }, []);
  // The crossing warning reads the next chapter's map; after a reload on this screen it is not loaded yet.
  const [, setNextChapterReady] = useState(false);
  useEffect(() => {
    if (isLastChapter) return;
    let cancelled = false;
    contentLoader.ensureChapter(`CH0${Number(chapter.chapter_id.slice(-1)) + 1}`).then(() => { if (!cancelled) setNextChapterReady(true); }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [chapter.chapter_id, isLastChapter]);
  const [newGameArmed, setNewGameArmed] = useState(false);
  // r232 (rubric 8): the two-sentence note about 부상·감염 위험 carrying over was word for word the same on all four chapter results of a run; the full wording shows on the first one in this browser (read here, written in an effect; nothing in the save), later ones keep the numbers line.
  const [vitalsNoteFull] = useState(() => { try { return localStorage.getItem("donggri-part1-vitals-note-v1") !== "1"; } catch { return true; } });
  useEffect(() => { if (phase >= 1 && !isLastChapter) { try { localStorage.setItem("donggri-part1-vitals-note-v1", "1"); } catch { /* shows in full again next time */ } } }, [phase, isLastChapter]);
  // r215 (gap #1): the hand-over save is checked before the run is wiped. When it fails nothing is erased; the player retries or starts without handing this ending over.
  const [newGameSaveFailed, setNewGameSaveFailed] = useState(false);
  const isPhone = usePhoneWidth();
  const startNewGame = (withoutHandoff = false) => {
    playChoiceSelect();
    // The ending is kept for the next part before the run is wiped, as 「최종 기록 보기」 would have kept it.
    if (!withoutHandoff && isLastChapter && ending && handoffStatus !== "saved") {
      if (!persistPart1CampaignHandoff(store, ending)) { setNewGameSaveFailed(true); return; }
    }
    if (!hardResetPart1Run()) return;
    markRunStarted(true);
    stopStoryBgm();
    void eventRunner.enterChapter("CH01").finally(() => useGameStore.getState().setScreen("PROLOGUE"));
  };

  const advance = () => {
    playChoiceSelect();
    const requiresHandoff = Boolean(isLastChapter && ending);
    const persisted = !requiresHandoff || persistPart1CampaignHandoff(store, ending!);
    if (resolvePart1CampaignHandoffAdvance(requiresHandoff, persisted) === "blocked") {
      setHandoffStatus("failed");
      return;
    }
    if (requiresHandoff) {
      // The final chapter has no next screen: say plainly that the record was kept (WI-147).
      setHandoffStatus("saved");
      window.setTimeout(() => document.querySelector<HTMLElement>("[data-part1-final-record-saved]")?.scrollIntoView({ block: "center", behavior: "smooth" }), 60);
      return;
    }
    setHandoffStatus("idle");
    void eventRunner.nextChapter();
  };

  // The closing panels are shared by both layouts: chapter results keep them at the foot of the page, the ending screen
  // lifts them to just under the closing scene so the record-keeping and new-game steps are one short scroll away.
  const savedPanel = phase >= 3 && handoffStatus === "saved" ? (
    <section className="objective-panel tactical-frame" role="status" aria-live="polite" data-part1-final-record-saved="true" style={{ marginTop: "16px", background: "rgba(156, 207, 214, 0.08)" }}>
      <p className="panel-label">최종 기록 보관 완료</p>
      <p style={{ margin: "6px 0 0" }}>이 결말과 선택 기록이 다음 파트로 넘길 기록으로 저장됐습니다. 위의 후일담을 다시 읽거나, 아래 기록을 펼쳐 보거나, 다른 선택으로 새 게임을 시작할 수 있습니다.</p>
      <div className="result-cta-row" style={{ marginTop: "10px" }}>
        <button className="primary-action tactical-frame" type="button" data-part1-final-record-view="true" onClick={() => {
          playChoiceSelect();
          setCodaRevealAll(true);
          document.querySelectorAll<HTMLDetailsElement>(".result-layout details").forEach((element) => { element.open = true; });
          const target = document.querySelector<HTMLElement>(".result-layout details, .result-layout .receipt-panel");
          target?.scrollIntoView({ block: "start", behavior: "smooth" });
        }}>후일담·최종 기록 전체 보기</button>
      </div>
    </section>
  ) : null;

  const failedPanel = phase >= 3 && handoffStatus === "failed" ? (
    <section className="objective-panel tactical-frame" role="alert" aria-live="assertive" data-part1-handoff-recovery="true">
      <p className="panel-label">다음 파트 기록 저장 실패</p>
      <h2>결말은 확인했지만 다음 파트로 넘길 기록을 저장하지 못했습니다.</h2>
      <p>이 화면의 진행 상태는 유지됩니다. 저장을 다시 시도하거나, 여기 머물거나, 경고를 확인한 뒤 게임을 종료할 수 있습니다.</p>
      <div className="result-cta-row">
        <button className="primary-action tactical-frame" type="button" onClick={advance}>저장 다시 시도</button>
        {warnedExitArmed ? <button className="secondary-action tactical-frame" type="button" onClick={() => setWarnedExitArmed(false)}>현재 기록 유지</button> : null}
        <button
          className="secondary-action tactical-frame"
          type="button"
          onClick={() => {
            if (!warnedExitArmed) {
              setWarnedExitArmed(true);
              return;
            }
            window.dispatchEvent(new CustomEvent("part1-safe-exit-request", { detail: { reason: "campaign-handoff-persist-failed" } }));
            if (window.history.length > 1) window.history.back();
            else window.location.assign("/");
          }}
        >
          {warnedExitArmed ? "저장 없이 종료 확인" : "저장 없이 종료"}
        </button>
      </div>
    </section>
  ) : null;

  const newGameConfirm = phase >= 3 && ending && newGameArmed && newGameSaveFailed ? (
    <div id="result-new-game-confirm" className="resume-abandon-confirm" role="alert" data-part1-new-game-save-failed="true">
      <p>인계 기록을 저장하지 못했습니다. 아직 아무것도 지우지 않았습니다. 다시 시도하거나, 이번 결말을 다음 파트로 넘기지 않고 새 게임을 시작할 수 있습니다.</p>
      <p>저장 없이 시작하면 진행·물자·결정이 지워지고 프롤로그부터 다시 시작합니다. 이전에 보관해 둔 인계 기록이 있으면 그대로 남습니다.</p>
      <div className="resume-operation-actions">
        <button className="primary-action tactical-frame" type="button" data-testid="part1-new-game-retry" onClick={() => startNewGame()}>저장 다시 시도</button>
        <button className="secondary-action tactical-frame" type="button" data-testid="part1-new-game-without-handoff" onClick={() => startNewGame(true)}>저장 없이 새 게임</button>
        <button className="secondary-action tactical-frame" type="button" onClick={() => { setNewGameSaveFailed(false); setNewGameArmed(false); }}>취소</button>
      </div>
    </div>
  ) : phase >= 3 && ending && newGameArmed ? (
    <div id="result-new-game-confirm" className="resume-abandon-confirm" role="alert">
      <p>이번 결말은 다음 파트 인계 기록으로 보관되고, 진행·물자·결정은 지워진 채 프롤로그부터 다시 시작합니다.</p>
      <div className="resume-operation-actions">
        <button className="secondary-action tactical-frame" type="button" data-testid="part1-new-game-confirm" onClick={() => startNewGame()}>기록 보관하고 새 게임</button>
        <button className="secondary-action tactical-frame" type="button" onClick={() => setNewGameArmed(false)}>취소</button>
      </div>
    </div>
  ) : null;

  // Ending screen only (r183): chapter results keep their one advance row above the record folds.
  const bottomCtaRow = phase >= 3 && handoffStatus !== "failed" && handoffStatus !== "saved" ? (
    <div className="result-cta-row fx-result-cta">
      <button className="primary-action tactical-frame" type="button" onClick={advance}>
        {advanceLabel}
      </button>
    </div>
  ) : null;

  const statTiles = (
    <div className="result-stats fx-result-stats" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "16px" }}>
      <div className="tactical-frame shimmer-sweep" style={{ background: "rgba(255,255,255,0.03)", border: "none" }}>
        <span className="eyebrow">부상</span>
        <strong style={{ fontSize: "1.8rem", color: injury > 70 ? "#e34b4b" : "inherit" }}>{injury}%</strong>
        {chapterDelta("injury", injury) ? <small className="result-stat-delta">{chapterDelta("injury", injury)}</small> : null}
        <small className="result-stat-peak" data-part1-chapter-peak="injury" data-peak-value={peakInjury}>최고 {peakInjury}%</small>
      </div>
      <div className="tactical-frame shimmer-sweep" style={{ background: "rgba(255,255,255,0.03)", border: "none" }}>
        <span className="eyebrow">감염 위험</span>
        <strong style={{ fontSize: "1.8rem", color: infection > 70 ? "#e34b4b" : "inherit" }}>{infection}%</strong>
        {chapterDelta("infection", infection, "contamination") ? <small className="result-stat-delta">{chapterDelta("infection", infection, "contamination")}</small> : null}
        <small className="result-stat-peak" data-part1-chapter-peak="infection" data-peak-value={peakInfection}>최고 {peakInfection}%</small>
      </div>
      <div className="tactical-frame shimmer-sweep" style={{ background: "rgba(255,255,255,0.03)", border: "none" }}>
        <span className="eyebrow">판단력</span>
        <strong style={{ fontSize: "1.8rem" }}>{mental}%</strong>
        {chapterDelta("mental", mental) ? <small className="result-stat-delta">{chapterDelta("mental", mental)}</small> : null}
      </div>
      <div className="tactical-frame shimmer-sweep" style={{ background: "rgba(255,255,255,0.03)", border: "none" }}>
        <span className="eyebrow">기력</span>
        <strong style={{ fontSize: "1.8rem" }}>{stamina}%</strong>
        {chapterDelta("stamina", stamina) ? <small className="result-stat-delta">{chapterDelta("stamina", stamina)}</small> : null}
      </div>
      {/* r258 (r257 eval B 1): 소음 was on no settlement tile although it carries into the next chapter; same tile shape as the others (number, this chapter's move, what it costs now). */}
      <div className="tactical-frame shimmer-sweep" data-part1-result-noise="true" style={{ background: "rgba(255,255,255,0.03)", border: "none" }}>
        <span className="eyebrow">소음</span>
        <strong style={{ fontSize: "1.8rem", color: noise > 70 ? "#e34b4b" : "inherit" }}>{noise}<small style={{ fontSize: "0.9rem", fontWeight: 400 }}>/{Number(stats.maxNoise ?? 200)}</small></strong>
        {chapterDelta("noise", noise) ? <small className="result-stat-delta">{chapterDelta("noise", noise)}</small> : null}
        <small className="result-stat-peak" data-part1-noise-cost="true">{noiseFacts.points > 0 ? `성공 −${noiseFacts.points}%p${noiseFacts.atLimit ? " 한도" : ""}` : "성공 감점 없음"}</small>
      </div>
      <div className="tactical-frame shimmer-sweep" style={{ background: "rgba(255,255,255,0.03)", border: "none" }}>
        <span className="eyebrow">전체 기한 실패</span>
        <strong style={{ fontSize: "1.8rem", color: deadlineFailures.length ? "#e34b4b" : "inherit" }}>{deadlineFailures.length}건</strong>
        {failedThisChapter !== null && deadlineFailures.length > 0 ? <small className="result-stat-delta">{failedThisChapter > 0 ? `이 장 ${failedThisChapter}건` : "이 장 0건"}</small> : null}
      </div>
      <div className="tactical-frame shimmer-sweep" style={{ background: "rgba(255,255,255,0.03)", border: "none" }}>
        <span className="eyebrow">최종 시간</span>
        <strong style={{ fontSize: "1.3rem" }}>D{day} · {timeBlock}</strong>
      </div>
    </div>
  );

  const lootTitle = inventoryDelta ? "이 장의 물자" : "회수 물자 기록";
  const lootBody = (
    <>
      {inventoryDelta ? (
        <div className="result-loot-delta" data-gained={inventoryDelta.gained.length} data-spent={inventoryDelta.spent.length}>
          <p><b>얻은 것</b><span>{inventoryDelta.gained.length ? listDelta(inventoryDelta.gained, "+") : "새로 얻은 물자 없음"}</span></p>
          {inventoryDelta.spent.length ? <p><b>쓴 것</b><span>{listDelta(inventoryDelta.spent, "")}</span></p> : null}
        </div>
      ) : (
      <div className="loot-list" style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "8px" }}>
        {inventory.slice(-5).map((item, idx) => {
          const itemData = contentLoader.getItem(item.item_id);
          return (
            <div key={`${item.item_id}-${idx}`} className="status-chip tactical-frame shimmer-sweep" style={{ background: "rgba(156,207,214,0.1)", animationDelay: `${idx * 90}ms` }}>
              {itemData?.name_ko ?? item.item_id} x{item.quantity}
            </div>
          );
        })}
        {inventory.length === 0 ? <span style={{ opacity: 0.5, fontSize: "0.8rem" }}>회수한 물자가 없습니다.</span> : null}
      </div>
      )}
    </>
  );
  // Phones: the loot list is secondary (the bag fold below keeps the full inventory), so it folds behind one line.
  const lootPanel = isPhone ? (
    <details className="result-record-fold fx-result-loot" data-result-fold="loot-delta">
      <summary role="button">
        <span className="result-record-fold__title">{lootTitle}</span>
        <span className="result-record-fold__meta">{inventoryDelta ? `얻은 것 ${inventoryDelta.gained.length}가지${inventoryDelta.spent.length ? ` · 쓴 것 ${inventoryDelta.spent.length}가지` : ""}` : `${inventory.length}가지`}</span>
        <FoldWord />
      </summary>
      <div className="objective-panel tactical-frame" style={{ background: "rgba(0,0,0,0.4)", border: "none" }}>{lootBody}</div>
    </details>
  ) : (
    <div className="objective-panel tactical-frame fx-result-loot" style={{ background: "rgba(0,0,0,0.4)", border: "none", marginTop: "16px" }}>
      <p className="panel-label">{lootTitle}</p>
      {lootBody}
    </div>
  );

  return (
    <main
      className={`screen-container result-screen${isLastChapter ? " result-screen--ending" : ""}`}
      data-ending-id={ending?.endingId}
      style={{
        backgroundImage: bgImage
          ? `linear-gradient(rgba(5,7,8,0.8), rgba(5,7,8,0.95)), url('${bgImage}')`
          : undefined,
      }}
    >
      <div className="scanline-overlay" />
      <section
        className={`result-layout glass-panel tactical-frame result-phase result-phase-${phase}`}
        style={{ border: "none", background: "rgba(5, 7, 8, 0.85)", padding: "48px" }}
      >
        <header className="result-intro" style={{ textAlign: "center", marginBottom: "32px" }}>
          <p className="eyebrow glitch-text" data-text={isLastChapter ? "도달한 결말" : "작전 정산"}>
            {isLastChapter ? "도달한 결말" : "작전 정산"} / {chapterLabel(chapter.chapter_id)}
          </p>
          <div className="result-title-row">
          <h1
            className={isLastChapter ? "server-reveal" : ""}
            data-text={title}
            style={{
              fontFamily: "var(--heading-font)",
              fontSize: "clamp(2.4rem, 7vw, 4rem)",
              color: isLastChapter ? "var(--gold-color)" : "var(--accent-color)",
            }}
          >
            {title}
          </h1>
          {endingBadge ? <span className="result-ending-badge" data-part1-ending-badge={ending?.basis}>{endingBadge}</span> : null}
          </div>
          {/* r277: name, why, what happened to people; every longer explanation is in the fold under it. */}
          {ending && endingWhy ? <p className="result-ending-why" data-part1-ending-name={ending.endingId} data-part1-ending-basis={ending.basis}>{endingWhy}</p> : null}
          {aimed ? (
            <p className="result-aimed-path" data-part1-aimed-path={aimedElsewhere ? "missed" : "reached"}>
              {aimedElsewhere ? `노렸던 길은 ${aimed.name} · 그 길의 조건 ${aimed.met}/${aimed.total}` : "노렸던 길에 닿았습니다."}
            </p>
          ) : null}
          {ending ? <h2 style={{ opacity: 0.8, marginTop: "8px" }}>{strainDisplayName(ending.summary)}</h2> : null}
          {/* r282 (r280 eval): what was not done is said first, right under the place's name. */}
          {!isLastChapter && hasIncompleteRequired ? (
            <div className="result-missed-goals" data-part1-missed-goals={requiredObjectives.length - completedRequiredCount}>
              <h2>필수 목표 {requiredObjectives.length}개 중 {requiredObjectives.length - completedRequiredCount}개를 못 채웠습니다</h2>
              <ul className="result-readiness-missing">
                {requiredObjectiveStates.filter((entry) => !entry.completed).map(({ objective }) => <li key={objective.objective_id}>{objective.text}</li>)}
              </ul>
            </div>
          ) : null}
        </header>

        {/* The ending screen drops this pair: the coda opens with the named reaction and the next step sits right under the
            closing scene (gamer review 96). */}
        {/* r270: a chapter settlement reads people, the aimed path, what changed, the next button. Everything that did not change, and every explanation, is in 「자세한 정산」 under the button. */}
        {/* The heading already lists the missed goals, so the sentence that lists them again is left out. */}
        {phase >= 1 && !isLastChapter && !(hasIncompleteRequired && humanReaction.startsWith("필수 목표")) ? (
          <section className="result-human-next tactical-frame" aria-label="사람에게 남은 결과">
            <div>
              <h2>사람에게 남은 결과</h2>
              <p>{humanReaction}</p>
            </div>
          </section>
        ) : null}
        {phase >= 1 && !isLastChapter ? <RouteGoalSettlement /> : null}
        {crossing ? (
          <div className="result-missed-goals" data-part1-crossing-warning="true">
            <h2>{[injury >= 80 ? `부상 ${injury}%` : "", infection >= 80 ? `감염 위험 ${infection}%` : ""].filter(Boolean).join(" · ")}로 다음 장에 들어갑니다</h2>
            <p>{crossing.here} {crossing.next}</p>
          </div>
        ) : null}
        {phase >= 1 && !isLastChapter && changedValues.length > 0 ? (
          <ul className="result-changes" aria-label="이번 장에서 바뀐 값" data-part1-result-changes={changedValues.length}>
            {changedValues.map((row) => <li key={row.label} data-worse={row.worse ? "true" : undefined}><span>{row.label}</span><b>{row.text}</b></li>)}
          </ul>
        ) : null}
        {phase >= 1 && !isLastChapter && vitalsPeak >= 50 ? <p className="result-stats-limit" data-risk="high">부상이나 감염 위험이 100%가 되면 기록이 끝납니다.</p> : null}
        {phase >= 1 && !isLastChapter ? (
          <div className="result-next-note" data-part1-no-return="true">
            <p className="result-no-return-note">다음 구역으로 넘어가면 이 구역으로 돌아올 수 없습니다.</p>
          </div>
        ) : null}

        {/* r277: right under the title. The next Part's place is explained once, here; the scene's last line names it. */}
        {ending && phase >= 1 ? (
          <section
            className="objective-panel tactical-frame fx-result-loot"
            data-testid="part1-ending-closing-scene"
            aria-labelledby="part1-ending-closing-scene-title"
            style={{ background: "rgba(0,0,0,0.48)", border: "1px solid rgba(255,176,110,0.28)", marginBottom: "20px" }}
          >
            <p id="part1-ending-closing-scene-title" className="panel-label">그 뒤, 남은 것 · 다음 목적지 하항</p>
            <div style={{ display: "grid", gap: "12px", marginTop: "10px", lineHeight: 1.75 }}>
              {ending.closingScene.map((line, index) => (
                <p key={`${ending.endingId}-closing-${index}`} style={{ margin: 0, color: index === ending.closingScene.length - 1 ? "#ffd29d" : "var(--text-color)" }}>
                  {line}
                </p>
              ))}
            </div>
          </section>
        ) : null}

        {/* Gamer review 95/96 (2026-10-03): on a phone the record-keeping and new-game buttons sat ~8,300px down, under every
            ledger. They now follow the closing scene, with one line on the goals and one on the endings still unseen. */}
        {ending && phase >= 3 ? (
          <section id="part1-ending-next" className="ending-next tactical-frame" aria-label="결말 이후 할 일" data-part1-ending-next="true">
            <p className="ending-next__goal" data-complete={hasIncompleteRequired ? "false" : "true"}>
              <b>{readinessTitle}</b> · 필수 목표 {completedRequiredCount}/{requiredObjectives.length || 0}
            </p>
            {relayMissedHere ? (
              <p className="ending-next__copy">{ch05RelayClosedLine(store)}</p>
            ) : null}
            {hasIncompleteRequired ? (
              <>
                <ul className="result-readiness-missing" aria-label="남은 필수 목표">
                  {requiredObjectiveStates.filter((entry) => !entry.completed).map(({ objective }) => <li key={objective.objective_id}>{objective.text}</li>)}
                </ul>
                <p className="ending-next__copy">{readinessCopy}</p>
              </>
            ) : null}
            {savedPanel}
            {failedPanel}
            {newGameConfirm}
            {bottomCtaRow}
            {handoffStatus !== "failed" ? (
              <div className="result-jump-row">
                <button
                  type="button"
                  className="result-jump-next result-jump-new-game tactical-frame"
                  data-testid="part1-new-game-from-ending"
                  aria-expanded={newGameArmed}
                  aria-controls="result-new-game-confirm"
                  onClick={() => {
                    playChoiceSelect();
                    setNewGameArmed(true);
                    window.requestAnimationFrame(() => {
                      const confirm = document.getElementById("result-new-game-confirm");
                      confirm?.scrollIntoView({ block: "center" });
                      confirm?.querySelector<HTMLButtonElement>("button:last-child")?.focus({ preventScroll: true });
                    });
                  }}
                >새 게임</button>
              </div>
            ) : null}
            {/* r224 (rubric 29): the count of endings seen sits under the buttons now; above them it pushed 「다른 선택으로 새 게임」 about 45px lower, past two screens at 360 once the coda fold is open. */}
            <p className="ending-next__replay" data-endings-seen={endingsSeen.length}>
              {endingsSeen.length >= endingMatrixSize
                ? `결말 ${endingMatrixSize}곳을 모두 봤습니다.`
                : `결말 ${endingMatrixSize}곳 중 ${endingsSeen.length}곳을 봤습니다. 나머지 ${endingMatrixSize - endingsSeen.length}곳은 다른 선택에서 열립니다.`}
              {playedMinutes !== null ? <span data-part1-run-minutes={playedMinutes}> 이번 기록 {activeRunMinutes === null ? "경과" : "활동"} {formatMinutes(playedMinutes)} · 게임 안에서 {Math.round(Number(store.elapsedHours ?? 0))}시간.</span> : null}
            </p>
          </section>
        ) : null}

        {ending && phase >= 1 && (ending.closestNote || missedChoiceLines.length) ? (
          <details className="result-record-fold" data-result-fold="ending-why">
            <summary role="button">
              <span className="result-record-fold__title">이 결말이 된 이유</span>
              <span className="result-record-fold__meta">{missedChoiceLines.length ? `갈라진 선택 ${missedChoiceLines.length}곳` : "못 채운 조건"}</span>
              <FoldWord />
            </summary>
            {ending.closestNote ? <p className="result-ending-basis" style={{ margin: "10px 0 0", fontSize: "0.9rem", lineHeight: 1.6, color: "var(--text-muted)" }}>{ending.closestNote}</p> : null}
            {aimedElsewhere && !missedChoiceLines.length && aimed ? <p className="result-ending-basis" style={{ margin: "6px 0 0", fontSize: "0.9rem", lineHeight: 1.6, color: "var(--text-muted)" }}>{aimed.needs.length ? `노렸던 길에 모자란 것: ${aimed.needs.join(" · ")}` : aimed.rival ? "노렸던 길의 조건도 갖춰졌지만 이 결말이 먼저였습니다." : ""}</p> : null}
            {/* r267: which card settled each missing condition, and the card of the same scene that fills it. */}
            {missedChoiceLines.length ? (
              <ul className="result-ending-basis" data-part1-ending-missed-choices="true" style={{ margin: "6px 0 0", paddingLeft: "18px", textAlign: "left", fontSize: "0.9rem", lineHeight: 1.6, color: "var(--text-muted)" }}>
                {missedChoiceLines.map((line) => <li key={line}>{line}</li>)}
              </ul>
            ) : null}
          </details>
        ) : null}

        {/* Gamer review 75: the coda track is named under the ending title, with a way to hear it again from the top. */}
        {ending && endingCodaTrack ? (
          <p className="result-ending-coda-line" data-part1-ending-coda-title={endingCodaTrack.trackId}>
            <span className="result-ending-coda-name">♪ 결말 테마 <b className="result-ending-coda-title">「{endingCodaTrack.title}」</b></span>
            <button type="button" className="result-ending-coda-replay tactical-frame" data-part1-ending-coda-replay="true" aria-pressed={codaReplaying} onClick={() => { void replayPart1EndingCoda(endingCoda?.audioSlot); setCodaReplaying(true); window.setTimeout(() => setCodaReplaying(false), 4000); }}>{codaReplaying ? "듣는 중…" : "다시 듣기"}</button>
          </p>
        ) : null}
        {/* Gamer review 88 put the coda first; r277 puts what is left to the people and the next step before it. */}
        {endingCoda && phase >= 1 ? <EndingCodaPanel coda={endingCoda} revealAll={codaRevealAll} ownSkip={false} /> : null}


        {endingReceipt ? (
          <section className="objective-panel tactical-frame" data-testid="part1-ending-result-snapshots" data-snapshot-count="3" style={{ background: "rgba(0,0,0,0.44)", border: "1px solid rgba(255,176,110,0.28)", marginTop: "16px" }}>
            {/* r243 (USER-20261206-P1-R243-NARROW-READING, rubric 29): 「그 뒤, 남은 것」 right above tells the same three things in the ending's own sentences (the price paid by people, who stays beside whom, what is carried to the next part),
                and these three cards say them again from the record (counts and percentages). On a phone the two blocks were 1,130px in a row at 320. The closing scene stays open; the cards fold behind one 44px row there
                (closed on phones, open from 721px like the gallery and the discovery record). Nothing is removed: the three cards are in the DOM, one press shows them, and 「후일담·최종 기록 전체 보기」 opens this fold too. */}
            <details className="ending-gallery-fold ending-snapshot-fold" data-part1-ending-snapshot-fold="true" open={metaOpenByDefault}>
              <summary role="button" className="panel-label">결말 스냅샷 · 3장<span className="ending-gallery-fold__hint"> · 생존 상태와 신뢰, 마지막 장의 기록</span></summary>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "12px", marginTop: "10px" }}>
              {([
                ["사람", `부상 ${injury}% · 감염 위험 ${infection}% · 기력 ${stamina}`],
                ["관계", relationSnapshotText],
                ["회수 기록", `이 장에서 확보한 증거 ${evidenceCount}건 · 완료한 의뢰 ${questCount("completed")}건`],
              ] as const).map(([label, text]) => (
                <article key={label} className="tactical-frame" data-ending-snapshot={label} style={{ background: "rgba(255,255,255,0.03)", border: "none" }}>
                  <strong style={{ display: "block", color: "var(--accent-color)" }}>{label}</strong>
                  <p style={{ marginBottom: 0, color: "var(--text-muted)" }}>{text}</p>
                </article>
              ))}
            </div>
            </details>
          </section>
        ) : null}

        {ending && !endingReceipt ? (
          <section className="objective-panel tactical-frame" role="status" data-testid="part1-ending-state-receipt-unavailable" style={{ background: "rgba(0,0,0,0.44)", border: "1px solid rgba(255,176,110,0.28)", marginTop: "16px" }}>
            {/* r266 (review S2): the title promised decisions the panel does not list when the ending receipt cannot be built; it now names what the panel points to. */}
            <p className="panel-label">선택 기록 보는 곳</p>
            <p>아래에서 의뢰와 선택 기록을 펼치면 이번에 고른 길과 그 결과를 볼 수 있습니다.</p>
          </section>
        ) : null}

        {ending && phase >= 1 ? (
          <section className="objective-panel tactical-frame ending-gallery" data-part1-ending-gallery={endingsSeen.length} aria-label="결말 갤러리">
            <details className="ending-gallery-fold" open={metaOpenByDefault}>
            <summary role="button" className="panel-label">결말 갤러리 · {endingsSeen.length}/{(chapter.ending_matrix ?? []).length}<span className="ending-gallery-fold__hint"> · 나머지 결말의 방향과 장면 보기</span></summary>
            <ul className="ending-gallery-list">
              {(chapter.ending_matrix ?? []).map((entry) => {
                const seen = endingsSeen.includes(entry.ending_id);
                const axes = Array.from(new Set((JSON.stringify((entry as { conditions?: unknown }).conditions ?? "").match(/route\.(truth|control|compassion|underworld)/gu) ?? []).map((token) => routeAxisLabel(token) ?? token)));
                // Gamer review 17 (2026-10-20): the four unseen cards all read 「…조합이 달라지면 열린다」. Each now names the route
                // values its conditions lean on (the same words the ending compass uses), without naming the ending.
                const leanWords = Array.from(new Set(((entry as { conditions?: unknown[] }).conditions ?? []).flatMap((condition) => {
                  const route = /^route\.([a-z_]+)=([a-z_]+)$/u.exec(String(condition));
                  if (route) return [routeValueLabel(route[2])];
                  return /^route\.strain>=/u.test(String(condition)) ? ["누적 부담"] : [];
                })));
                return (
                  <li key={entry.ending_id} data-ending-seen={seen ? "true" : "false"} data-ending-current={entry.ending_id === ending.endingId ? "true" : undefined}>
                    {/* r269 (check M3, Fable check recommendation B): r157 again. An unseen ending shows its route words and one scene line, not its title. */}
                    <strong>{seen ? entry.title : "미발견 결말"}{entry.ending_id === ending.endingId ? <small> · 이번 결말</small> : null}</strong>
                    <span>{seen ? strainDisplayName(entry.ending_id === ending.endingId ? ending.summary : entry.summary) : leanWords.length ? `${leanWords.join(" · ")} 쪽을 고르면 열립니다` : axes.length ? `${axes.join(" · ")} 조합이 달라지면 열립니다` : "다른 경로 조합에서 열립니다"}</span>
                    {!seen && ENDING_SCENE_HINT[entry.ending_id] ? <em className="ending-gallery-scene" data-ending-scene-hint={entry.ending_id}>{ENDING_SCENE_HINT[entry.ending_id]}</em> : null}
                  </li>
                );
              })}
            </ul>
            </details>
          </section>
        ) : null}
        {ending && phase >= 1 ? <EndingCompass retrospectiveEndingId={ending.endingId} folded /> : null}
        {ending ? <ReplayDiscoveryArchive /> : null}

        {!isLastChapter ? savedPanel : null}
        {/* r183 (row 20): the same 「다음 구역으로 이동」 button used to appear here and again at the foot of the page; the one row now sits here and carries 「지도에서 보완」 too. */}
        {/* r268 (r267 eval A2): the row waited for the last reveal step (1.18s, then a 0.46s fade), with nothing on screen saying that a button was coming. It is drawn with the numbers (0.28s); the reveal of the rest goes on under it. */}
        {phase >= 1 && handoffStatus === "idle" && !isLastChapter ? (
          <div className="result-cta-row fx-result-cta" data-part1-result-top-cta="true" style={{ marginTop: "16px" }}>
            {hasIncompleteRequired && canComplementOnMap ? (
              <button className="secondary-action tactical-frame" type="button" onClick={() => { playChoiceSelect(); store.setScreen("CHAPTER_MAP"); }}>지도에서 보완</button>
            ) : crossing?.canGoBack ? (
              <button className="secondary-action tactical-frame" type="button" data-part1-crossing-back="true" onClick={() => { playChoiceSelect(); store.setScreen("CHAPTER_MAP"); }}>지도로 돌아가 쉬기</button>
            ) : crossing?.canUse ? (
              <button className="secondary-action tactical-frame" type="button" data-part1-crossing-bag="true" onClick={() => { playChoiceSelect(); if (!store.isInventoryOpen) store.toggleInventory(); }}>보관함 열기</button>
            ) : null}
            <button className="primary-action tactical-frame" type="button" data-part1-result-advance={ctaReady ? "ready" : "settling"} aria-disabled={ctaReady ? undefined : "true"} onClick={() => { if (ctaReady) advance(); }}>{advanceLabel}</button>
          </div>
        ) : null}

        {!isLastChapter && phase >= 1 ? (
          <details className="result-record-fold" data-result-fold="chapter-detail">
            <summary role="button">
              <span className="result-record-fold__title">자세한 정산</span>
              <span className="result-record-fold__meta">{closedCount > 0 ? `닫힌 의뢰 ${closedCount}건 · 모든 수치` : "모든 수치와 활동 시간"}</span>
              <FoldWord />
            </summary>
            <div className="result-detail-body">
              {statTiles}
              {noiseCarryNote ? <p className="result-stats-limit" data-risk={noiseFacts.atLimit ? "high" : "low"} data-part1-result-noise-note="true">{noiseCarryNote}</p> : null}
              {vitalsPeak < 50 ? <p className="result-stats-limit" data-risk="low">{vitalsNoteFull ? "부상과 감염 위험은 다음 장으로 그대로 이어집니다. 둘 중 하나가 100%가 되면 기록이 끝납니다." : `부상 ${injury}% · 감염 위험 ${infection}%로 다음 장을 시작합니다.`}</p> : null}
              <p className="result-stats-limit" data-risk="low"><b>{readinessTitle}</b> · {readinessCopy}</p>
              {!isLastChapter && closedCount > 0 ? (
                <div className="result-verdict-losses" data-failed-count={failedQuests.length} data-missed-count={missedQuests.length} data-declined-count={declinedQuests.length} data-closed-count={closedCount}>
                  <p className="panel-label" data-part1-closed-summary="true">{closedSummary}</p>
                  <ul>
                    {declinedQuests.length ? (
                      <li data-loss="declined"><b>포기한 의뢰 {declinedQuests.length}건</b><span>{declinedQuests.map(({ quest }) => quest.title).join(" · ")}</span></li>
                    ) : null}
                    {failedQuests.map(({ quest, failureText }) => (
                      <li key={quest.quest_track_id} data-loss="failed"><b>{quest.title}</b><span>{failureText ?? "실패"}</span></li>
                    ))}
                    {missedQuests.length ? (
                      <li data-loss="missed"><b>구역을 떠나며 놓침 {missedQuests.length}건</b><span>{missedQuests.map(({ quest }) => quest.title).join(" · ")}</span></li>
                    ) : null}
                  </ul>
                </div>
              ) : null}
              {chapterMinutes !== null ? (
                <p className="result-run-length" data-part1-chapter-minutes={chapterMinutes} style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>
                  이 장 활동 {formatMinutes(chapterMinutes)} · 게임 안에서 {Math.max(0, Math.round(Number(store.elapsedHours ?? 0) - Number(store.chapterEnteredAt?.[chapter.chapter_id] ?? 0)))}시간
                </p>
              ) : null}
            </div>
          </details>
        ) : null}

        {/* r166 (rows 20/68): on a phone the five ending record folds sit behind one more line (448px -> 64px); from 721px they stay open. */}
        <EndingRecordGroup enabled={isLastChapter && phase >= 1} openByDefault={metaOpenByDefault}>
          {/* Ending: the final tiles, bag and evidence fold behind one line each (rows 20/68 pattern). */}
          {phase >= 1 && isLastChapter ? (
            <details className="result-record-fold" data-result-fold="final-state">
              <summary role="button">
                <span className="result-record-fold__title">최종 상태</span>
                <span className="result-record-fold__meta">{finalStateLine}</span>
                <FoldWord />
              </summary>
              {statTiles}
            </details>
          ) : null}
          {phase >= 2 && !isLastChapter ? lootPanel : null}
          {phase >= 2 && isLastChapter ? (
            <details className="result-record-fold" data-result-fold="loot">
              <summary role="button">
                <span className="result-record-fold__title">가방에 남은 물자</span>
                <span className="result-record-fold__meta">{inventory.length ? `${inventory.length}가지 · ${inventory.slice(-3).map((item) => contentLoader.getItem(item.item_id)?.name_ko).filter(Boolean).join(" · ")}` : "남은 물자 없음"}</span>
                <FoldWord />
              </summary>
              {lootPanel}
            </details>
          ) : null}

          {phase >= 2 && !isLastChapter && evidenceCount > 0 ? (
            <div className="result-evidence-fold" data-result-evidence-fold={evidenceOpen ? "open" : "closed"} data-evidence-count={evidenceCount}>
              <button type="button" className="result-evidence-fold__toggle" aria-expanded={evidenceOpen} aria-controls="part1-result-evidence-body" onClick={() => setEvidenceOpen((value) => !value)}>
                <span className="result-record-fold__title">회수 기록</span>
                <span className="result-record-fold__meta">{evidenceOpen ? "접기" : `${evidenceCount}건 보기`}</span>
              </button>
              <div id="part1-result-evidence-body" hidden={!evidenceOpen}>
                <EvidenceArchive variant="result" chapterId={currentChapterId} eventId={store.currentEventId} />
              </div>
            </div>
          ) : null}
          {phase >= 2 && isLastChapter ? (
            <details className="result-record-fold" data-result-fold="evidence">
              <summary role="button">
                <span className="result-record-fold__title">이 장에서 회수한 기록</span>
                <span className="result-record-fold__meta">무엇을 어디서 얻었는지</span>
                <FoldWord />
              </summary>
              <EvidenceArchive variant="result" chapterId={currentChapterId} eventId={store.currentEventId} />
            </details>
          ) : null}

          {/* Rows 20/68 (2026-10-03): the full request log (~1,000px on a phone) and the relationship ledger (~550px) repeated
              what the verdict panel now names. They fold behind one line each that already carries the counts and standings.
              2026-10-03 (rows 16/96): the ending screen folds them the same way (they were ~2,250px open on a phone). */}
          {phase >= 2 ? (
            <details className="result-record-fold" data-result-fold="quests">
              <summary role="button">
                <span className="result-record-fold__title">{isLastChapter ? "제5장 의뢰 기록" : "이 장의 의뢰 기록"}</span>
                <span className="result-record-fold__meta">완료 {questCount("completed")} · 미완료 {questCount("active")} · 포기 {questCount("declined")} · 놓침 {questCount("missed")} · 실패 {questCount("failed")}</span>
                <FoldWord />
              </summary>
              <QuestJournal variant="result" />
            </details>
          ) : null}
          {phase >= 2 ? (
            <details className="result-record-fold" data-result-fold="relations">
              <summary role="button">
                <span className="result-record-fold__title">관계와 인계 기록</span>
                <span className="result-record-fold__meta">{relationships.map((entry) => `${entry.label} ${entry.status}`).join(" · ")}{carryRows.length ? ` · 인계 ${carryRows.length}건` : ""}</span>
                <FoldWord />
              </summary>
              <RelationshipLedger variant="result" />
            </details>
          ) : null}
        </EndingRecordGroup>

        {/* r205 (user review of r204): the three folded audits (cost receipt, ending receipt, verdict reasons) were three separate one-line folds of 54-64px each on the ending screen.
            On the ending they are one fold with three titled parts; a chapter result keeps its own single fold. The testids and the rows inside are unchanged. */}
        {endingReceipt ? (
          <section
            className="objective-panel tactical-frame"
            data-testid="part1-ending-state-receipt"
            data-receipt-fingerprint={endingReceipt.receiptFingerprint}
            data-source-state-fingerprint={endingReceipt.sourceStateFingerprint}
            style={{ background: "rgba(0,0,0,0.44)", border: "1px solid rgba(156,207,214,0.32)", marginTop: "16px" }}
          >
            <details className="result-audit-detail" data-result-audit-fold="merged">
              <summary role="button">선택·판정 기록 전체 보기</summary>
              {phase >= 2 && decisionReceipt.length > 0 ? (
                <div className="result-audit-part" data-testid="part1-decision-receipt">
                  <h3 className="result-audit-part__title">마지막 장에서 고른 것과 치른 값</h3>
                  {decisionReceiptList}
                </div>
              ) : null}
              <div className="result-audit-part" data-audit-part="ending-receipt">
                <h3 className="result-audit-part__title">실제 선택으로 만든 결말 영수증</h3>
                <ol style={{ margin: "10px 0 0", paddingLeft: "22px", display: "grid", gap: "10px" }}>
                  {endingReceipt.decisive.map((row, index) => (
                    <li key={row.refs[0]?.key ?? index} data-decisive={index} data-ref-count={row.refs.length}>
                      <strong style={{ display: "block", color: "#ffb06e" }}>{endingChoiceLabel(row)}</strong>
                      <span>{row.text}</span>
                    </li>
                  ))}
                </ol>
                <div style={{ display: "grid", gap: "10px", marginTop: "14px" }}>
                  {([
                    ["human-cost", endingReceipt.humanCost],
                    ["surviving-relationship", endingReceipt.survivingRelationship],
                    ["carry-question", endingReceipt.carryQuestion],
                  ] as const).map(([axis, row]) => (
                    <p key={axis} data-axis={axis} data-ref-count={row.refs.length} style={{ margin: 0 }}>
                      <strong style={{ display: "block", color: axis === "carry-question" ? "#ffd29d" : "var(--accent-color)" }}>{row.label}</strong>
                      <span style={{ color: "var(--text-muted)" }}>{row.text}</span>
                    </p>
                  ))}
                </div>
              </div>
              {ending ? (
                <div className="result-audit-part" data-audit-part="ending-reasons">
                  <h3 className="result-audit-part__title">결말 판정 근거</h3>
                  <ul style={{ margin: "10px 0 0", paddingLeft: "18px", lineHeight: 1.7, color: "var(--text-muted)" }}>
                    {/* r261: 「남은 인적 비용」 in this fold and the basis line under the title already say these two. */}
                    {endingReasonRows.filter((row) => !row.reason.startsWith("휴식 ") && row.reason !== ending.closestNote).map((row) => row.node)}
                  </ul>
                </div>
              ) : null}
            </details>
          </section>
        ) : ending ? (
          /* r206: an ending with no state receipt (older saves) showed the cost receipt and the verdict reasons as two folds; it now uses the same one fold. */
          <section className="objective-panel tactical-frame" data-audit-fold-host="ending-no-receipt" style={{ background: "rgba(0,0,0,0.44)", border: "1px solid rgba(156,207,214,0.32)", marginTop: "16px" }}>
            <details className="result-audit-detail" data-result-audit-fold="merged">
              <summary role="button">선택·판정 기록 전체 보기</summary>
              {phase >= 2 && decisionReceipt.length > 0 ? (
                <div className="result-audit-part" data-testid="part1-decision-receipt">
                  <h3 className="result-audit-part__title">마지막 장에서 고른 것과 치른 값</h3>
                  {decisionReceiptList}
                </div>
              ) : null}
              <div className="result-audit-part" data-audit-part="ending-reasons">
                <h3 className="result-audit-part__title">결말 판정 근거</h3>
                <ul style={{ margin: "10px 0 0", paddingLeft: "18px", lineHeight: 1.7, color: "var(--text-muted)" }}>
                  {endingReasons}
                </ul>
              </div>
            </details>
          </section>
        ) : phase >= 2 && decisionReceipt.length > 0 ? (
          <section className="objective-panel tactical-frame" data-testid="part1-decision-receipt" style={{ background: "rgba(0,0,0,0.42)", border: "1px solid rgba(255,176,110,0.28)", marginTop: "16px" }}>
            <details className="result-audit-detail">
              <summary role="button">선택 계보 · 비용 영수증 전체 보기</summary>
              {decisionReceiptList}
            </details>
          </section>
        ) : null}

        {!isLastChapter ? failedPanel : null}
        {!isLastChapter ? newGameConfirm : null}
      </section>
    </main>
  );
};
