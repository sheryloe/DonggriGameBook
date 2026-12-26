import React, { useEffect, useState } from "react";
import { FoldWord } from "../components/EndingCompass";
import { deathRestartRecovery, hardResetPart1Run, preBattleRetryState, restorePreBattle, useGameStore } from "../store/gameStore";
import { eventRunner } from "../engine/eventRunner";
import { chapterLabel, withObjectParticle, withSubjectParticle } from "../utils/koreanLabels";
import type { TerminalFailureReceipt } from "../types/game";

const CAUSE_CLAUSE: Record<string, string> = {
  choice_effect: "고른 카드의 대가로",
  event_on_enter: "장면에 들어서면서",
  event_on_complete: "장면을 마치면서",
  combat_victory_effect: "조우에서 빠져나온 뒤 남은 대가로",
  combat_defeat_effect: "조우에 진 대가로",
  combat_exposure: "조우에서",
  travel_contamination: "오염 구간을 지나면서",
  combat_defeat_postcheck: "조우가 끝난 뒤",
};

/** r275: what ended the record, in one sentence with one set of numbers. The gauge stops at its limit, so the hit is written as it was (`부상 +49`), not as the part that fitted under the limit (+37). */
export function failureCauseSentence(receipt: Pick<TerminalFailureReceipt, "exactCause" | "source">): string {
  const { axis, before, after, delta, limit } = receipt.exactCause;
  const signal = String(receipt.source.riskSignal ?? "");
  const label = axis === "injury" ? "부상" : "감염 위험";
  const written = Number(/([+-]?\d+)\s*$/u.exec(signal)?.[1] ?? 0);
  // Contamination moves the infection gauge by a quarter, rounded up (eventRunner.applyEffect).
  const fromContamination = axis === "infection" && /contamination|오염/u.test(signal);
  const sameGauge = axis === "injury" ? /injury|부상/u.test(signal) : /infection|감염/u.test(signal);
  const hit = Math.max(delta, fromContamination ? Math.ceil(written * 0.25) : sameGauge ? written : 0);
  const outcome = /^대응 (부분 성공|실패|성공)/u.exec(signal)?.[1];
  const how = outcome ? `조우에서 낸 카드가 ${outcome === "실패" ? "실패해" : outcome === "부분 성공" ? "부분 성공에 그쳐" : "성공했지만"}` : CAUSE_CLAUSE[receipt.source.sourceType] ?? "마지막 피해로";
  if (hit <= 0) return `${how} ${withSubjectParticle(label)} 한계인 ${limit}%에 닿았습니다.`;
  const added = fromContamination && hit === Math.ceil(written * 0.25)
    ? `오염이 ${written} 올라 ${label} ${before}%에 ${withSubjectParticle(String(hit))} 더해졌습니다.`
    : `${label} ${before}%에 ${withSubjectParticle(String(hit))} 더해졌습니다.`;
  return `${how} ${added} ${after >= limit ? `한계인 ${limit}%에 닿아 기록이 끝났습니다.` : `${label} ${after}%에서 기록이 끝났습니다.`}`;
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

type Vitals = { injury: number; infection: number };
/** r275: which way back leads. A fight retried from 80% injury or infection ends the same way, so the chapter start leads when it is lower. */
export function recommendedRestart(battle: Vitals | null, chapter: Vitals | null): "battle" | "chapter" | "fresh" {
  if (!battle) return chapter ? "chapter" : "fresh";
  const now = Math.max(battle.injury, battle.infection);
  return chapter && now >= 80 && Math.max(chapter.injury, chapter.infection) < now ? "chapter" : "battle";
}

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
  // r275: one way back is put first, with the reason read from the record.
  const vitals = (injuryNow: number, infectionNow: number) => `부상 ${injuryNow}%, 감염 위험 ${infectionNow}%`;
  const retryInjury = Math.ceil(Number(battleRetry?.stats?.injury ?? 0));
  const retryInfection = Math.ceil(Number(battleRetry?.stats?.infection ?? 0));
  const retryTooHurt = Boolean(battleRetry) && Math.max(retryInjury, retryInfection) >= 80;
  const best = recommendedRestart(battleRetry ? { injury: retryInjury, infection: retryInfection } : null, checkpoint ? { injury: checkpointInjury ?? 0, infection: checkpointInfection ?? 0 } : null);
  const chapterName = checkpoint ? chapterLabel(checkpoint.chapterId) : "";
  const chapterLossParts = checkpointLoss ? [
    checkpointLoss.events > 0 ? `연 장면 ${checkpointLoss.events}개` : null,
    checkpointLoss.quests > 0 ? `끝낸 의뢰 ${checkpointLoss.quests}개` : null,
    checkpointLoss.evidence > 0 ? `새 증거 ${checkpointLoss.evidence}개` : null,
  ].filter((part): part is string => part !== null) : [];
  const ways = ([
    battleRetry ? {
      id: "battle", title: "전투 직전에서 다시",
      reason: retryTooHurt ? `전투 직전에 이미 ${vitals(retryInjury, retryInfection)}였습니다. 한 번만 실패해도 다시 끝날 수 있습니다.` : `전투 직전에는 ${vitals(retryInjury, retryInfection)}였습니다. ${Math.max(retryInjury, retryInfection) >= 60 ? "높은 편이지만, 되돌아갈 곳 가운데 잃는 것이 가장 적습니다." : "바로 다시 싸울 수 있는 몸이고, 잃는 것이 가장 적습니다."}`,
      loss: "잃는 것은 이 전투뿐입니다. 쓴 물자와 받은 피해, 지난 시간은 되돌아갑니다. 새로고침하거나 창을 닫으면 이 지점은 사라집니다.",
    } : null,
    checkpoint ? {
      id: "chapter", title: `${chapterName} 시작 지점에서 다시`,
      reason: checkpointInjury !== null && checkpointInfection !== null
        ? `${battleRetry && best === "chapter" ? `전투 직전에는 이미 ${vitals(retryInjury, retryInfection)}였습니다. 여기서는 ` : ""}${vitals(checkpointInjury, checkpointInfection)}에서 시작합니다.${Math.max(checkpointInjury, checkpointInfection) >= 60 ? " 아직 높으니 은신처부터 들르세요." : ""}`
        : "앞 장까지의 기록은 그대로 남습니다.",
      loss: chapterLossParts.length ? `${chapterName}에서 ${withObjectParticle(chapterLossParts.join(", "))} 잃습니다. 앞 장의 기록과 소지품은 남습니다.` : `${chapterName}에서 한 일을 잃습니다. 앞 장의 기록과 소지품은 남습니다.`,
    } : null,
    {
      id: "fresh", title: "처음부터 새 기록",
      reason: checkpoint ? "제1장 작전 브리핑부터 다시 합니다." : "되돌아갈 지점이 남아 있지 않아 제1장 작전 브리핑부터 다시 합니다.",
      loss: "지금까지의 장면과 의뢰, 소지품, 증거를 모두 잃습니다.",
    },
  ] as const).filter((way) => way !== null).sort((left, right) => Number(right.id === best) - Number(left.id === best));
  return (
    <main className="screen-container failure-screen" data-failure-kind={failure.kind} data-failure-receipt={receipt?.receiptId ?? "unavailable"} style={{ backgroundImage: bgImage ? `linear-gradient(rgba(5,7,8,0.5), rgba(5,7,8,0.92)), url('${bgImage}')` : undefined }}>
      <div className="scanline-overlay" />
      <section className="failure-card tactical-frame">
        <p className="eyebrow glitch-text" data-text="생존 기록 손실">생존 기록 손실 / {chapterLabel(failure.chapterId ?? currentChapterId)}</p>
        <h1 className="glitch-text" data-text={failure.title}>{failure.title}</h1>
        <p className="failure-body">{failure.body}</p>

        {/* r275: what ended it in one sentence, the way back that is recommended and why, the other ways, then the buttons. Every table is in the fold under them. */}
        <div className="failure-log">
          {receipt ? (
            <>
              <section className="failure-block failure-block--cause" aria-label="기록이 끝난 이유">
                <p className="failure-block__label">무엇이 끝냈나</p>
                <p data-testid="failure-exact-cause" className="failure-cause-line">{failureCauseSentence(receipt)}</p>
                <p className="failure-where">{failureNodeName}{failureEventTitle ? ` · 「${failureEventTitle}」` : " · 지도 이동 중"}</p>
              </section>
              {ways.map((way) => (
                <section key={way.id} className={`failure-block failure-way${way.id === best ? " failure-way--best" : ""}`} data-failure-way={way.id} data-failure-best={way.id === best ? "true" : undefined} aria-label={way.id === best ? `추천: ${way.title}` : way.title}>
                  <p className="failure-block__label">{way.id === best && ways.length > 1 ? <em>추천</em> : null}{way.title}</p>
                  <p>{way.reason}</p>
                  <p data-failure-way-loss="true">{way.loss}</p>
                </section>
              ))}
            </>
          ) : (
            <>
              <p>마지막 위치: {failureNodeName}{failureEventTitle ? ` · 「${failureEventTitle}」` : ""}</p>
              <p>무엇이 기록을 끝냈는지는 남아 있지 않습니다.</p>
            </>
          )}
        </div>

        {!acknowledged ? (
          <button className="primary-action tactical-frame" type="button" onClick={() => { playChoiceSelect(); setAcknowledged(true); }}>손실 내용을 확인했습니다</button>
        ) : (
          <div className="failure-actions" ref={actionsRef} style={{ display: "grid", gap: "10px" }}>
            {ways.map((way) => way.id === "battle" ? (
              <button key={way.id} className={way.id === best ? "primary-action tactical-frame" : "secondary-action tactical-frame"} type="button" data-failure-retry-battle={failure.eventId} onClick={() => { playChoiceSelect(); if (restorePreBattle()) stopStoryBgm(); }}>전투 직전에서 다시</button>
            ) : way.id === "chapter" && checkpoint ? (
              <button key={way.id} className={way.id === best ? "primary-action tactical-frame" : "secondary-action tactical-frame"} type="button" data-failure-resume-chapter={checkpoint.chapterId} onClick={() => { playChoiceSelect(); if (useGameStore.getState().restoreChapterCheckpoint() && (useGameStore.setState({ prologueSeen: true }), stopStoryBgm(), true)) void eventRunner.enterChapter(checkpoint.chapterId); }}>
                {/* 2026-10-03: the card above says what this keeps and loses; the button no longer wraps to two lines on a phone. */}
                {chapterLabel(checkpoint.chapterId)} 시작 지점에서 다시
              </button>
            ) : null)}
            {battleRetryLost ? <p data-failure-battle-retry-lost="true">「전투 직전에서 다시」 지점은 남아 있지 않습니다. 이 지점은 저장되지 않아, 새로고침하거나 창을 닫으면 사라집니다.</p> : null}
            {!confirmWipe ? (
              <button className="secondary-action tactical-frame" type="button" onClick={() => { playChoiceSelect(); setConfirmWipe(true); }}>모든 진행을 지우고 새 기록 시작…</button>
            ) : (
              <button className="secondary-action tactical-frame" type="button" data-failure-wipe-confirm="true" onClick={() => { playChoiceSelect(); if (hardResetPart1Run()) { markRunStarted(true); stopStoryBgm(); useGameStore.setState({ prologueSeen: true }); void eventRunner.enterChapter("CH01"); } }}>정말 지웁니다 — 제1장 브리핑부터 새로 시작</button>
            )}
          </div>
        )}

        {receipt ? (
          <section className="failure-block failure-block--advice" aria-label="다음엔">
            <p className="failure-block__label">다음엔</p>
            <p data-failure-advice={receipt.exactCause.axis}>{receipt.exactCause.axis === "injury"
              ? "부상이 60%를 넘으면 은신처에서 쉬거나 조우 중 「상처를 묶고 버틴다」를 먼저 쓰세요. 기력이 0이면 실패했을 때 부상이 1.5배로 붙습니다."
              : "감염 위험이 60%를 넘으면 「오염 +」가 적힌 이동을 피하고, 해독제와 의료 물자를 먼저 쓰세요."}</p>
          </section>
        ) : null}
        {receipt ? (
          <details className="result-record-fold failure-detail-fold" data-result-fold="failure-detail">
            <summary role="button">
              <span className="result-record-fold__title">자세한 수치</span>
              <span className="result-record-fold__meta">부상 {Math.ceil(injury)}% · 감염 위험 {Math.ceil(infection)}% · 지점마다 남는 것과 잃는 것</span>
              <FoldWord />
            </summary>
            <div className="failure-readouts">
              <div className="tactical-frame" data-fatal={fatalAxis === "injury" ? "true" : "false"}><span>부상</span><strong>{Math.ceil(injury)}%</strong>{fatalAxis === "injury" ? <small>한계 100%</small> : null}</div>
              <div className="tactical-frame" data-fatal={fatalAxis === "infection" ? "true" : "false"}><span>감염 위험</span><strong>{Math.ceil(infection)}%</strong>{fatalAxis === "infection" ? <small>한계 100%</small> : null}</div>
            </div>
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
          </details>
        ) : null}

        <details className="result-record-fold failure-quest-fold" data-result-fold="quests">
          <summary role="button">
            <span className="result-record-fold__title">이 장 의뢰 상태</span>
            <span className="result-record-fold__meta">{questSummary}</span>
            <FoldWord />
          </summary>
          <QuestJournal variant="result" />
        </details>
      </section>
    </main>
  );
};
