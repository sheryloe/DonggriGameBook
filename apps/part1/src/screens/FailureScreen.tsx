import React, { useEffect, useState } from "react";
import { deathRestartRecovery, hardResetPart1Run, preBattleRetryState, restorePreBattle, useGameStore } from "../store/gameStore";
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
import { getQuestStates } from "../utils/questState";
import "../styles/result-polish.css";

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
  // The acknowledge button unmounts on click; focus moves to the first restart choice instead of falling to the page
  // (it surfaced the 「본문으로 건너뛰기」 skip link over the readouts).
  const actionsRef = React.useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (acknowledged) actionsRef.current?.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
  }, [acknowledged]);
  const [confirmWipe, setConfirmWipe] = useState(false);
  const checkpoint = useGameStore((state) => state.chapterCheckpoint);
  const battleRetry = useGameStore(preBattleRetryState);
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
  const failureNodeName = failureChapter?.nodes.find((node) => node.node_id === failure?.nodeId)?.name ?? "위치 기록 없음";
  // 2026-10-03: a death on the map (no open scene) printed 「마지막 장면: 미확인」; it now reads 「지도 이동 중」.
  const failureEvent = failureChapter?.events.find((event) => event.event_id === failure?.eventId);
  const failureEventTitle = failureEvent?.title ?? null;
  // r260: the boss retry point lives in this tab only; a boss death without it says why the button is missing.
  // A death on the boss scene without a fight (entry damage, the bypass choice) never had such a point, so it gets no note.
  const fatalChoice = failureEvent?.choices?.find((choice) => choice.choice_id === failureState?.receipt?.source.choiceId);
  const battleRetryLost = !battleRetry && failureEvent?.event_type === "boss" && Boolean(checkpoint) && failureState?.receipt?.source.sourceType !== "event_on_enter" && fatalChoice?.resolution_mode !== "bypass";
  const injury = Number(stats.injury ?? 0);
  const receipt = failure.receipt ?? null;
  const fatalAxis = receipt?.exactCause.axis ?? (infection >= 100 ? "infection" : injury >= 100 ? "injury" : null);
  const axisLabel = receipt?.exactCause.axis === "injury" ? "부상" : "감염 위험";
  // The risk signal repeated the cause in other numbers (「부상 +95」 next to 「부상 11 → 100 (+89)」, the cap clipping it);
  // it is kept only when it names something the cause line does not, such as the contamination of a map move.
  const riskSignalRaw = receipt ? describeRiskSignal(receipt.source.riskSignal) : "";
  const riskSignalText = riskSignalRaw && riskSignalRaw !== "기록 없음" && !riskSignalRaw.startsWith(axisLabel) ? riskSignalRaw : null;
  const questStates = failureChapter ? getQuestStates(failureChapter, useGameStore.getState()) : [];
  // r125 bug 1 (2026-10-03): 「잃는 것 … 끝낸 의뢰 1」 counted quest receipts while 「이 장 의뢰 상태 · 완료 2」 below counted the
  // quest view (a side quest finished by its objectives has no receipt). Every quest count on this screen now reads the
  // same quest view: 「완료」 = getQuestStates(...).status === "completed".
  const completedQuestIds = (chapter: typeof failureChapter, state: Parameters<typeof getQuestStates>[1] | undefined) =>
    chapter && state ? getQuestStates(chapter, state).filter((entry) => entry.status === "completed").map((entry) => entry.quest.quest_track_id) : [];
  const completedNow = questStates.filter((entry) => entry.status === "completed").map((entry) => entry.quest.quest_track_id);
  const checkpointQuestState = checkpoint && checkpoint.chapterId === failureChapter?.chapter_id ? checkpoint.state as unknown as Parameters<typeof getQuestStates>[1] : undefined;
  const completedAtCheckpoint = new Set(completedQuestIds(failureChapter, checkpointQuestState ? {
    ...checkpointQuestState,
    completedEvents: checkpointQuestState.completedEvents ?? [],
    failedQuestIds: checkpointQuestState.failedQuestIds ?? [],
    stats: checkpointQuestState.stats ?? {},
    flags: checkpointQuestState.flags ?? {},
    inventory: checkpointQuestState.inventory ?? [],
    currentEventId: checkpointQuestState.currentEventId ?? null,
  } : undefined));
  const questsCompletedThisChapter = completedNow.filter((id) => !completedAtCheckpoint.has(id)).length;
  const questsCompletedBeforeChapter = completedNow.length - questsCompletedThisChapter;
  // The fresh run loses every chapter's completed quests (all loaded Part 1 chapters, same definition).
  const questsCompletedInRun = contentLoader.getLoadedChapterIds()
    .map((id) => contentLoader.getChapter(id))
    .reduce((sum, chapter) => sum + completedQuestIds(chapter, useGameStore.getState()).length, 0);
  // r125 review 35: the chapter restart loses what was picked up in this chapter — name it, not just a count.
  // 2026-10-20 (rescore r134 P2): seven deaths in a row restarted at the same 85% injury and the screen never said so.
  const checkpointStats = (checkpoint?.state as { stats?: Record<string, number> } | undefined)?.stats ?? null;
  // r160: the restart numbers are the checkpoint's after the breather (deathRestartRecovery), the same function the restart applies.
  const restartRecovery = checkpointStats ? deathRestartRecovery(checkpointStats) : null;
  const restartStats = restartRecovery?.stats as Record<string, number> | undefined;
  const checkpointInjury = restartStats ? Math.ceil(Number(restartStats.injury ?? 0)) : null;
  const checkpointInfection = restartStats ? Math.ceil(Number(restartStats.infection ?? restartStats.contamination ?? 0)) : null;
  const checkpointInventory = (checkpoint?.state as { inventory?: Array<{ item_id: string; quantity?: number }> } | undefined)?.inventory ?? null;
  const gainedThisChapter = checkpointInventory ? inventory
    .map((entry) => {
      const before = checkpointInventory.filter((row) => row.item_id === entry.item_id).reduce((sum, row) => sum + Number(row.quantity ?? 0), 0);
      return { name: contentLoader.getItem(entry.item_id)?.name_ko ?? null, gained: Number(entry.quantity ?? 0) - before };
    })
    .filter((entry): entry is { name: string; gained: number } => Boolean(entry.name) && entry.gained > 0)
    .sort((left, right) => right.gained - left.gained)
    .slice(0, 3)
    .map((entry) => `${entry.name} ×${entry.gained}`)
    .join(" · ") : "";
  const questSummary = (["completed", "active", "missed", "failed"] as const)
    .map((status) => [status, questStates.filter((entry) => entry.status === status).length] as const)
    .map(([status, count]) => `${({ completed: "완료", active: "진행", missed: "놓침", failed: "실패" })[status]} ${count}`)
    .join(" · ");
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
    quests: questsCompletedThisChapter,
    evidence: Math.max(0, receipt.lostState.evidenceCount - Object.keys(checkpointState.evidenceArchive ?? {}).length),
  } : null;
  return (
    <main className="screen-container failure-screen" data-failure-kind={failure.kind} data-failure-receipt={receipt?.receiptId ?? "unavailable"} style={{ backgroundImage: bgImage ? `linear-gradient(rgba(5,7,8,0.5), rgba(5,7,8,0.92)), url('${bgImage}')` : undefined }}>
      <div className="scanline-overlay" />
      <section className="failure-card tactical-frame">
        <p className="eyebrow glitch-text" data-text="생존 기록 손실">생존 기록 손실 / {chapterLabel(failure.chapterId ?? currentChapterId)}</p>
        <h1 className="glitch-text" data-text={failure.title}>{failure.title}</h1>
        <p className="failure-body">{failure.body}</p>

        {/* Rows 10/93 (2026-10-03): the two readouts stacked as 110px boxes on a phone and neither said which one ended the
            run. They sit side by side, and the axis that hit 100% is marked. */}
        <div className="failure-readouts">
          <div className="tactical-frame" data-fatal={fatalAxis === "injury" ? "true" : "false"}><span>부상</span><strong>{Math.ceil(injury)}%</strong>{fatalAxis === "injury" ? <small>한계 100%</small> : null}</div>
          <div className="tactical-frame" data-fatal={fatalAxis === "infection" ? "true" : "false"}><span>감염 위험</span><strong>{Math.ceil(infection)}%</strong>{fatalAxis === "infection" ? <small>한계 100%</small> : null}</div>
        </div>

        {/* Rows 10/35/93 (2026-10-03): nine grey monospace lines mixed cause, losses, restart and advice; the next step sat
            under the full request log (~1,700px down on a phone). Now: what ended it → what to do differently → what each
            restart keeps and loses → the buttons. The request log folds below the buttons. */}
        <div className="failure-log">
          {receipt ? (
            <>
              <section className="failure-block failure-block--cause" aria-label="기록이 끝난 이유">
                <p className="failure-block__label">무엇이 끝냈나</p>
                <p data-testid="failure-exact-cause" className="failure-cause-line">
                  <b>{sourceLabel[receipt.source.sourceType] ?? "마지막 피해"}</b>
                  <span>{axisLabel} {receipt.exactCause.before}% → {receipt.exactCause.after}%{receipt.exactCause.delta !== 0 ? ` (${receipt.exactCause.delta > 0 ? "+" : ""}${receipt.exactCause.delta}${receipt.exactCause.after >= receipt.exactCause.limit ? ` · 상한 ${receipt.exactCause.limit}%에서 끊김` : ""})` : ""}</span>
                </p>
                <p className="failure-rule">부상이나 감염 위험 중 하나가 100%에 닿으면 그 자리에서 기록이 끝납니다.</p>
                <p className="failure-where">
                  {failureNodeName}{failureEventTitle ? ` · 「${failureEventTitle}」` : " · 지도 이동 중"}
                  {riskSignalText ? ` · 직전 위험 신호 ${riskSignalText}` : ""}
                </p>
              </section>
              <section className="failure-block failure-block--advice" aria-label="다음엔">
                <p className="failure-block__label">다음엔</p>
                <p data-failure-advice={receipt.exactCause.axis}>{receipt.exactCause.axis === "injury"
                  ? "부상이 60%를 넘으면 은신처의 응급 처치나 조우 중 「상처를 묶고 버틴다」를 먼저 쓰세요. 기력이 0이면 실패 시 부상이 1.5배로 붙습니다."
                  : "감염 위험이 60%를 넘으면 오염 +가 붙은 이동·강행을 피하고, 해독·의료 물자를 아껴 두었다가 쓰세요. 지도 이동 비용의 「오염」 숫자를 먼저 보세요."}</p>
              </section>
              {/* Gamer review 10/93: the chapter restart keeps everything before the chapter; only the fresh run loses it all. */}
              <div className="failure-restart-grid">
                {battleRetry ? (
                  <section className="failure-block failure-block--restart" data-failure-battle-retry="true" aria-label="전투 직전에서 다시">
                    <p className="failure-block__label">전투 직전에서 다시</p>
                    <p><b>돌아가는 곳</b><span>이 보스전을 고르기 직전. 전투에서 쓴 물자·받은 피해·지난 시간은 되돌아갑니다</span></p>
                    <p><b>그때 수치</b><span>부상 {Math.ceil(Number(battleRetry.stats?.injury ?? 0))}% · 감염 위험 {Math.ceil(Number(battleRetry.stats?.infection ?? 0))}% · 기력 {Math.round(Number(battleRetry.stats?.stamina ?? 0))} (숨 고르기 회복 없음)</span></p>
                    <p><b>제한</b><span>이 탭에만 남습니다. 새로고침하거나 닫으면 사라집니다</span></p>
                  </section>
                ) : null}
                {checkpoint ? (
                  <section className="failure-block failure-block--restart" data-failure-checkpoint-loss={checkpointLoss ? "true" : undefined} aria-label="장 시작 지점에서 다시">
                    <p className="failure-block__label">{chapterLabel(checkpoint.chapterId)} 시작 지점에서 다시</p>
                    <p><b>남는 것</b><span>{chapterLabel(checkpoint.chapterId)}에 들어섰을 때의 기록·소지품·관계</span></p>
                    {checkpointInjury !== null && checkpointInfection !== null ? <p data-failure-checkpoint-stats="true"><b>다시 시작할 때 수치</b><span>부상 {checkpointInjury}% · 감염 위험 {checkpointInfection}%{checkpointInjury >= 60 ? " — 부상이 높은 채로 시작합니다" : ""}</span></p> : null}
                    {restartRecovery && restartRecovery.changes.length ? <p data-failure-restart-recovery="true"><b>숨을 고르고 들어간다</b><span>{restartRecovery.changes.map((row) => `${row.label} ${row.from}${row.unit}→${row.to}${row.unit}`).join(" · ")}</span></p> : null}
                    {checkpointLoss ? <p data-failure-chapter-loss="true"><b>잃는 것</b><span>이 장에서 연 장면 {checkpointLoss.events} · 완료한 의뢰 {checkpointLoss.quests}{questsCompletedBeforeChapter > 0 ? ` (들어오기 전에 끝낸 ${questsCompletedBeforeChapter}개는 남음)` : ""} · 새 증거 {checkpointLoss.evidence}</span></p> : null}
                    {checkpointLoss && gainedThisChapter ? <p data-failure-chapter-items="true"><b>사라지는 물자</b><span>이 장에서 얻은 {gainedThisChapter}</span></p> : null}
                  </section>
                ) : null}
                <section className="failure-block failure-block--wipe" aria-label="처음부터 새 기록">
                  <p className="failure-block__label">{checkpoint ? "처음부터 새 기록" : "재시작: 제1장 작전 브리핑부터 새 기록"}</p>
                  <p><b>잃는 것</b><span>완료 장면 {receipt.lostState.completedEventCount} · 완료한 의뢰 {questsCompletedInRun} · 소지품 {receipt.lostState.inventoryCount} · 증거 {receipt.lostState.evidenceCount}</span></p>
                  {/* Gamer review 35: name the heaviest losses — a count does not read as a cost. */}
                  {lostBelongings ? <p data-failure-lost-items="true"><b>주요 소지품</b><span>{lostBelongings}</span></p> : null}
                  {/* r124 review 35/93: the hours spent sat at the end of the belongings list as if it were an item. */}
                  <p data-failure-elapsed="true"><b>쓴 시간</b><span>이 기록에서 게임 안 {Math.round(elapsedHours)}시간</span></p>
                </section>
              </div>
            </>
          ) : (
            <>
              <p>마지막 위치: {failureNodeName}{failureEventTitle ? ` · 「${failureEventTitle}」` : ""}</p>
              <p>선택 계보 검증 불가: 원인 영수증 없는 기록은 복구나 회복을 주장하지 않습니다.</p>
            </>
          )}
        </div>

        {!acknowledged ? (
          <button className="primary-action tactical-frame" type="button" onClick={() => { playChoiceSelect(); setAcknowledged(true); }}>손실 내용을 확인했습니다</button>
        ) : (
          <div className="failure-actions" ref={actionsRef} style={{ display: "grid", gap: "10px" }}>
            {battleRetry ? (
              <button className="primary-action tactical-frame" type="button" data-failure-retry-battle={failure.eventId} onClick={() => { playChoiceSelect(); if (restorePreBattle()) stopStoryBgm(); }}>전투 직전에서 다시</button>
            ) : null}
            {battleRetryLost ? <p data-failure-battle-retry-lost="true">「전투 직전에서 다시」 지점은 남아 있지 않습니다. 이 지점은 저장되지 않아, 새로고침하거나 창을 닫으면 사라집니다.</p> : null}
            {checkpoint ? (
              <button className="primary-action tactical-frame" type="button" data-failure-resume-chapter={checkpoint.chapterId} onClick={() => { playChoiceSelect(); if (useGameStore.getState().restoreChapterCheckpoint() && (useGameStore.setState({ prologueSeen: true }), stopStoryBgm(), true)) void eventRunner.enterChapter(checkpoint.chapterId); }}>
                {/* 2026-10-03: the card above says what this keeps and loses; the button no longer wraps to two lines on a phone. */}
                {chapterLabel(checkpoint.chapterId)} 시작 지점에서 다시
              </button>
            ) : null}
            {!confirmWipe ? (
              <button className="secondary-action tactical-frame" type="button" onClick={() => { playChoiceSelect(); setConfirmWipe(true); }}>모든 진행을 지우고 새 기록 시작…</button>
            ) : (
              <button className="secondary-action tactical-frame" type="button" data-failure-wipe-confirm="true" onClick={() => { playChoiceSelect(); if (hardResetPart1Run()) { markRunStarted(true); stopStoryBgm(); useGameStore.setState({ prologueSeen: true }); void eventRunner.enterChapter("CH01"); } }}>정말 지웁니다 — 제1장 브리핑부터 새로 시작</button>
            )}
          </div>
        )}

        <details className="result-record-fold failure-quest-fold" data-result-fold="quests">
          <summary>
            <span className="result-record-fold__title">이 장 의뢰 상태</span>
            <span className="result-record-fold__meta">{questSummary}</span>
          </summary>
          <QuestJournal variant="result" />
        </details>
      </section>
    </main>
  );
};
