import React, { useEffect, useState } from "react";
import { hardResetPart1Run, useGameStore } from "../store/gameStore";
import { eventRunner } from "../engine/eventRunner";
import { chapterLabel } from "../utils/koreanLabels";
import { resolveChoiceTargetLabel } from "../utils/choiceEconomy";

/** `injury +23` / `이동 오염 4` → 부상 +23 / 이동 오염 4 */
function describeRiskSignal(signal: string | null | undefined): string {
  const text = String(signal ?? "").trim();
  if (!text) return "기록 없음";
  const match = /^([A-Za-z_.]+)\s+([+-]?\d+)$/u.exec(text);
  if (!match) return text;
  const label = resolveChoiceTargetLabel(match[1]) ?? match[1];
  return `${label} ${match[2]}`;
}
import { stopEmergencyHum, stopStoryBgm, playChoiceSelect, playFrameCue } from "../utils/audio";
import { startPart1Bgm } from "../utils/bgm";
import { applyFrameTone, runFrameCue } from "../utils/frameFx";
import { contentLoader } from "../loaders/contentLoader";
import { QuestJournal } from "../components/QuestJournal";
import { markRunStarted } from "../utils/runClock";

const FAILURE_ART_KEY: Record<string, string> = {
  turned: "p1_survival_failure_infected",
  killed: "p1_survival_failure_human",
  collapsed: "p1_survival_failure_infected",
};

const sourceLabel: Record<string, string> = {
  choice_effect: "선택의 대가",
  event_on_enter: "진입 위험",
  event_on_complete: "장면 정산",
  combat_victory_effect: "조우 직후 대가",
  combat_defeat_effect: "조우 패배",
  combat_exposure: "조우 노출",
  travel_contamination: "오염 구간 이동",
  combat_defeat_postcheck: "조우 직후 악화",
};

export const FailureScreen: React.FC = () => {
  const { failureState, stats, currentChapterId, inventory, elapsedHours } = useGameStore();
  React.useEffect(() => { stopEmergencyHum(); }, []);
  const [acknowledged, setAcknowledged] = useState(false);
  const [confirmWipe, setConfirmWipe] = useState(false);
  const checkpoint = useGameStore((state) => state.chapterCheckpoint);
  const checkpointState = checkpoint?.state as { completedEvents?: string[]; questResolutionReceipts?: Record<string, unknown>; evidenceArchive?: Record<string, unknown> } | undefined;
  const failure = failureState ?? {
    kind: "collapsed" as const,
    title: "기록 중단",
    body: "신호가 끊겼다. 남은 것은 반복되는 빗소리와 멀어진 발소리뿐이다.",
    chapterId: currentChapterId,
    eventId: null,
    nodeId: null,
    receipt: null,
  };

  useEffect(() => {
    applyFrameTone(failure.chapterId ?? currentChapterId, "encounter");
    runFrameCue("critical-glitch", failure.chapterId ?? currentChapterId, "encounter");
    playFrameCue("encounter-impact");
    void startPart1Bgm({ chapterId: failure.chapterId ?? currentChapterId, screen: "failure" });
  }, [currentChapterId, failure.chapterId]);

  const bgImage = contentLoader.resolveImageUrl(failure.chapterId ?? currentChapterId, FAILURE_ART_KEY[failure.kind]);
  const infection = Number(stats.infection ?? stats.contamination ?? 0);
  const failureChapter = contentLoader.getChapter(failure?.chapterId ?? useGameStore.getState().currentChapterId ?? "");
  const failureNodeName = failureChapter?.nodes.find((node) => node.node_id === failure?.nodeId)?.name ?? "미확인";
  const failureEventTitle = failureChapter?.events.find((event) => event.event_id === failure?.eventId)?.title ?? "미확인";
  const injury = Number(stats.injury ?? 0);
  const receipt = failure.receipt ?? null;
  const lostBelongings = inventory
    .filter((entry) => Number(entry.quantity ?? 0) > 0)
    .map((entry) => ({ name: contentLoader.getItem(entry.item_id)?.name_ko ?? null, quantity: Number(entry.quantity ?? 0) }))
    .filter((entry): entry is { name: string; quantity: number } => Boolean(entry.name))
    .sort((left, right) => right.quantity - left.quantity)
    .slice(0, 3)
    .map((entry) => `${entry.name}${entry.quantity > 1 ? ` ×${entry.quantity}` : ""}`)
    .join(" · ");

  const checkpointLoss = receipt && checkpointState ? {
    events: Math.max(0, receipt.lostState.completedEventCount - (checkpointState.completedEvents?.length ?? 0)),
    quests: Math.max(0, receipt.lostState.resolvedQuestCount - Object.keys(checkpointState.questResolutionReceipts ?? {}).length),
    evidence: Math.max(0, receipt.lostState.evidenceCount - Object.keys(checkpointState.evidenceArchive ?? {}).length),
  } : null;
  return (
    <main className="screen-container failure-screen" data-failure-kind={failure.kind} data-failure-receipt={receipt?.receiptId ?? "unavailable"} style={{ backgroundImage: bgImage ? `linear-gradient(rgba(5,7,8,0.5), rgba(5,7,8,0.92)), url('${bgImage}')` : undefined }}>
      <div className="scanline-overlay" />
      <section className="failure-card tactical-frame">
        <p className="eyebrow glitch-text" data-text="생존 기록 손실">생존 기록 손실 / {chapterLabel(failure.chapterId ?? currentChapterId)}</p>
        <h1 className="glitch-text" data-text={failure.title}>{failure.title}</h1>
        <p className="failure-body">{failure.body}</p>

        <div className="failure-readouts">
          <div className="tactical-frame"><span>부상 누적</span><strong>{Math.ceil(injury)}%</strong></div>
          <div className="tactical-frame"><span>감염 위험</span><strong>{Math.ceil(infection)}%</strong></div>
        </div>

        <div className="failure-log">
          <p>마지막 위치: {failureNodeName}</p>
          <p>마지막 장면: {failureEventTitle}</p>
          {receipt ? (
            <>
              <p data-testid="failure-exact-cause">정확한 원인: {sourceLabel[receipt.source.sourceType] ?? receipt.source.sourceType} · {receipt.exactCause.axis === "injury" ? "부상" : "감염 위험"} {receipt.exactCause.before} → {receipt.exactCause.after}{receipt.exactCause.delta !== 0 ? ` (변화 ${receipt.exactCause.delta > 0 ? "+" : ""}${receipt.exactCause.delta})` : ""}</p>
              <p>직전 위험 신호: {describeRiskSignal(receipt.source.riskSignal)}</p>
              {checkpointLoss ? (
                <p data-failure-checkpoint-loss="true">{chapterLabel(checkpoint!.chapterId)} 시작 지점에서 다시 하면 잃는 것: 이 장에서 연 장면 {checkpointLoss.events} · 확정 의뢰 {checkpointLoss.quests} · 새 증거 {checkpointLoss.evidence}</p>
              ) : null}
              <p>{checkpointLoss ? "처음부터 다시 하면 잃는 것" : "잃는 것"}: 완료 장면 {receipt.lostState.completedEventCount} · 끝낸 의뢰 {receipt.lostState.resolvedQuestCount} · 소지품 {receipt.lostState.inventoryCount} · 증거 {receipt.lostState.evidenceCount}</p>
              {/* Gamer review 35: name the heaviest losses — a count does not read as a cost. */}
              {lostBelongings ? <p data-failure-lost-items="true">가지고 있던 것: {lostBelongings} · 이 기록에 쓴 시간 {Math.round(elapsedHours)}시간</p> : null}
              {/* Gamer review 10: the old copy said restarts always begin at chapter 1, which contradicted the chapter checkpoint below. */}
              <p>재시작 지점: {checkpoint ? `${chapterLabel(checkpoint.chapterId)} 시작 지점(그 장에 들어섰을 때 상태) 또는 제1장부터 새 기록` : "제1장 작전 브리핑 · 이전 기록을 이어받지 않는 새 생존 기록"}</p>
              <p data-failure-advice={receipt.exactCause.axis}>다음엔: {receipt.exactCause.axis === "injury"
                ? "부상이 60%를 넘으면 은신처의 응급 처치나 조우 중 「상처를 묶고 버틴다」를 먼저 쓴다. 기력이 0이면 실패 시 부상이 1.5배로 붙는다."
                : "감염 위험이 60%를 넘으면 오염 +가 붙은 이동·강행을 피하고, 해독·의료 물자를 아껴 두었다가 쓴다. 지도 이동 비용의 「오염」 숫자를 먼저 본다."}</p>
            </>
          ) : <p>선택 계보 검증 불가: 원인 영수증 없는 기록은 복구나 회복을 주장하지 않습니다.</p>}
        </div>

        <QuestJournal variant="result" />

        {!acknowledged ? (
          <button className="primary-action tactical-frame" type="button" onClick={() => { playChoiceSelect(); setAcknowledged(true); }}>손실 내용을 확인했습니다</button>
        ) : (
          <div className="failure-actions" style={{ display: "grid", gap: "10px" }}>
            {checkpoint ? (
              <button className="primary-action tactical-frame" type="button" data-failure-resume-chapter={checkpoint.chapterId} onClick={() => { playChoiceSelect(); if (useGameStore.getState().restoreChapterCheckpoint() && (useGameStore.setState({ prologueSeen: true }), stopStoryBgm(), true)) void eventRunner.enterChapter(checkpoint.chapterId); }}>
                {chapterLabel(checkpoint.chapterId)} 시작 지점에서 다시 (기록·소지품은 그때 상태로)
              </button>
            ) : null}
            {!confirmWipe ? (
              <button className="secondary-action tactical-frame" type="button" onClick={() => { playChoiceSelect(); setConfirmWipe(true); }}>모든 진행을 지우고 새 기록 시작…</button>
            ) : (
              <button className="secondary-action tactical-frame" type="button" data-failure-wipe-confirm="true" onClick={() => { playChoiceSelect(); if (hardResetPart1Run()) { markRunStarted(true); stopStoryBgm(); useGameStore.setState({ prologueSeen: true }); void eventRunner.enterChapter("CH01"); } }}>정말 지웁니다 — 제1장 브리핑부터 새로 시작</button>
            )}
          </div>
        )}
      </section>
    </main>
  );
};
