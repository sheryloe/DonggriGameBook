import React from "react";
import { contentLoader } from "../loaders/contentLoader";
import { useGameStore } from "../store/gameStore";
import { resolveChoiceTargetLabel } from "../utils/choiceEconomy";
import type { CombatRewardReceipt } from "../types/game";

function rewardLabel(op: string, target: string, value: unknown, flagOrdinal: number): string {
  if (op === "grant_item") {
    const item = contentLoader.getItem(target);
    return item ? `${item.name_ko} ${Number(value ?? 1)}개 확보` : "확인된 물자 확보";
  }
  if (op === "grant_loot_table") return "현장 보급품 회수";
  if (op === "set_flag") return flagOrdinal > 1 ? `전투 목표 반영 ${flagOrdinal}` : "전투 목표 반영";
  if (op === "add_stat" || op === "sub_stat") {
    const label = resolveChoiceTargetLabel(target) ?? "생존 상태";
    const amount = Number(value ?? 0) * (op === "sub_stat" ? -1 : 1);
    return `${label} ${amount > 0 ? "+" : ""}${amount}`;
  }
  return "전투 결과 반영";
}

export const CombatRewardReceiptView: React.FC<{ receipt: CombatRewardReceipt; collapsible?: boolean }> = ({ receipt, collapsible = false }) => {
  const event = contentLoader.getChapter(receipt.chapterId)?.events.find((entry) => entry.event_id === receipt.sourceEventId);
  // Collapsed by default on play screens so the receipt is a one-line summary above the scene, not a stack.
  const [expanded, setExpanded] = React.useState(!collapsible);
  React.useEffect(() => { setExpanded(!collapsible); }, [collapsible, receipt.sequence]);
  return (
    <aside
      className="combat-reward-receipt receipt-panel tactical-frame"
      data-testid="part1-combat-reward-receipt"
      data-reward-count={receipt.effects.length}
      data-collapsed={expanded ? undefined : "true"}
      aria-label="방금 전투 보상"
    >
      <p className="sr-only" role="status" aria-live="polite">{`전투 보상: ${event?.title ?? "조우 생존"}${receipt.effects.some((row) => row.op === "grant_item" || row.op === "grant_loot_table") ? `, 확보 ${receipt.effects.filter((row) => row.op === "grant_item" || row.op === "grant_loot_table").length}` : ""}`}</p>
      <header>
        <div><p className="eyebrow">전투 정산</p><strong>{event?.title ?? "조우 생존"}</strong></div>
        {/* 「확보」 counts what the player picked up; flags and stat rows are consequences, listed below. */}
        {/* r124 review 39: 「확보 0」 read as an empty reward; the chip shows only when something was picked up. */}
        {receipt.effects.some((row) => row.op === "grant_item" || row.op === "grant_loot_table") ? <span className="status-chip">확보 {receipt.effects.filter((row) => row.op === "grant_item" || row.op === "grant_loot_table").length}</span> : null}
        {collapsible ? <button type="button" className="receipt-toggle" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>{expanded ? "접기" : "펼치기"}</button> : null}
      </header>
      <ol hidden={!expanded}>
        {receipt.effects.map((row) => (
          <li key={`${row.effectIndex}:${row.effectFingerprint}`} data-combat-reward-row={row.effectIndex}>
            {rewardLabel(row.op, row.target, row.value, receipt.effects.slice(0, receipt.effects.indexOf(row) + 1).filter((entry) => entry.op === "set_flag").length)}
          </li>
        ))}
      </ol>
    </aside>
  );
};

// Combat review 10: a receipt is only committed on a win with authored rewards, so after losing a later fight (or winning
// one with no rewards) the previous fight's panel came back labelled 「방금 전투 보상」. Remember the reward sequence at
// the start of each encounter; a receipt no newer than that belongs to an earlier fight.
let rewardSequenceAtLastEncounterStart: number | null = null;
// r290: the strip belongs to the one screen that follows the fight. It stayed over five later scenes, because nothing but the next fight took it down.
type Place = { currentScreenId?: string | null; currentNodeId?: string | null; currentEventId?: string | null };
const placeOf = (state: Place) => [state.currentScreenId, state.currentNodeId, state.currentEventId].join("|");
let placeAfterFight: string | null = null;
let settling = false;
useGameStore.subscribe((state, previous) => {
  if (state.battleState && !previous.battleState) rewardSequenceAtLastEncounterStart = Number(state.combatRewardSequence ?? 0);
  if (previous.currentScreenId === "BATTLE" && state.currentScreenId !== "BATTLE") {
    placeAfterFight = placeOf(state);
    // finishBattle writes the screen, the place and the scene one after another; the place is read once they are all in.
    setTimeout(() => { if (placeAfterFight !== null) placeAfterFight = placeOf(useGameStore.getState()); settling = false; }, 0);
    settling = true;
  } else if (!settling && placeAfterFight !== null && placeOf(state) !== placeAfterFight) placeAfterFight = null;
});

export const CombatRewardReceiptPanel: React.FC = () => {
  const receipt = useGameStore((state) => state.lastCombatRewardReceipt);
  const rewardSequence = useGameStore((state) => Number(state.combatRewardSequence ?? 0));
  const currentChapterId = useGameStore((state) => state.currentChapterId);
  const screen = useGameStore((state) => state.currentScreenId);
  const place = useGameStore(placeOf);
  // The receipt belongs to the chapter it was earned in and to play screens only: it must not
  // linger over the next chapter's briefing, a fresh battle, or a failure/prologue screen.
  if (!receipt || receipt.chapterId !== currentChapterId) return null;
  if (["BRIEFING", "BATTLE", "FAILURE", "PROLOGUE", "SAFEHOUSE"].includes(screen ?? "")) return null;
  if (placeAfterFight === null || (!settling && place !== placeAfterFight)) return null;
  if (rewardSequenceAtLastEncounterStart !== null && rewardSequence <= rewardSequenceAtLastEncounterStart) return null;
  // r124 review 28/39: a fight that only moved story markers left a 「전투 정산 · 확보 0」 panel over the next scene.
  // The play-screen panel now appears only when the fight gave something the player can see: an item or a stat change.
  if (!receipt.effects.some((row) => ["grant_item", "grant_loot_table", "add_stat", "sub_stat"].includes(row.op))) return null;
  return <CombatRewardReceiptView receipt={receipt} collapsible />;
};
