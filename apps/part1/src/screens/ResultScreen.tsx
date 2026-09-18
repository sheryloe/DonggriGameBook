import React, { useEffect, useState } from "react";
import { hardResetPart1Run, useGameStore } from "../store/gameStore";
import { contentLoader } from "../loaders/contentLoader";
import { eventRunner } from "../engine/eventRunner";
import { chapterLabel, routeAxisLabel } from "../utils/koreanLabels";
import { stopEmergencyHum, stopStoryBgm, playChoiceSelect, playResultReveal } from "../utils/audio";
import { startPart1Bgm } from "../utils/bgm";
import { applyFrameTone, runFrameCue } from "../utils/frameFx";
import { selectPart1Ending } from "../utils/survival";
import { persistPart1CampaignHandoff } from "../utils/campaignHandoff";
import { resolvePart1CampaignHandoffAdvance } from "../utils/campaignHandoffAdvance";
import { checkConditions } from "../engine/conditions";
import { buildPart1ResultReceipt } from "../utils/resultReceipt";
import { tryBuildPart1EndingReceipt } from "../utils/endingReceipt";
import { QuestJournal } from "../components/QuestJournal";
import { RelationshipLedger } from "../components/RelationshipLedger";
import { EvidenceArchive } from "../components/EvidenceArchive";
import { ReplayDiscoveryArchive } from "../components/ReplayDiscoveryArchive";
import { recordPart1ReplayDiscovery } from "../utils/replayDiscovery";
import { getPart1EndingCoda } from "../content/part1EndingCoda";
import { EndingCompass } from "../components/EndingCompass";
import { activeMinutes, formatMinutes, markRunStarted, runMinutes } from "../utils/runClock";
import { EndingCodaPanel } from "../components/EndingCodaPanel";
import { findReachableMapPath } from "../utils/chapterMapLayout";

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

const ResultScreenBody: React.FC<{ chapter: NonNullable<ReturnType<typeof contentLoader.getChapter>> }> = ({ chapter }) => {
  const store = useGameStore();
  const { currentChapterId, stats, flags, inventory, failedQuestIds, day, timeBlock, survivalLog, completedEvents } = store;
  const [phase, setPhase] = useState(0);
  const [handoffStatus, setHandoffStatus] = useState<"idle" | "failed" | "saved">("idle");
  const [warnedExitArmed, setWarnedExitArmed] = useState(false);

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


  const isLastChapter = currentChapterId === "CH05";
  const ending = isLastChapter ? selectPart1Ending(store, chapter.ending_matrix ?? []) : null;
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
  // Row 66: the tiles showed where the run stands, not what this chapter did to it. The chapter checkpoint (taken at the
  // briefing) is the starting line; each tile says how far this chapter moved it.
  const chapterStart = store.chapterCheckpoint?.chapterId === currentChapterId ? store.chapterCheckpoint.state : null;
  const startStats = (chapterStart?.stats ?? null) as Record<string, unknown> | null;
  const chapterDelta = (key: string, current: number, fallbackKey?: string): string | null => {
    if (!startStats) return null;
    const delta = Math.round(current - Number(startStats[key] ?? (fallbackKey ? startStats[fallbackKey] : 0) ?? 0));
    return delta === 0 ? "이 장 변화 없음" : `이 장 ${delta > 0 ? "+" : ""}${delta}`;
  };
  const failedThisChapter = chapterStart ? failedQuestIds.filter((id) => !((chapterStart.failedQuestIds as string[] | undefined) ?? []).includes(id)).length : null;
  // Gamer review 56: a chapter result read 「작전 정산 / 제2장」 → 「작전 정산」 → 「검은 수로」 — the same words twice
  // and the chapter's name demoted to a subtitle. The eyebrow already says it is the settlement; the heading names the place.
  const title = ending?.title ?? chapter.title;
  // "지도에서 보완" is only offered when something on the map can still be opened; otherwise the
  // button would drop the player onto a map with zero open routes and no way back.
  const canComplementOnMap = chapter.events.some((event) => !completedEvents.includes(event.event_id)
    && Boolean(event.node_id) && event.node_id !== store.currentNodeId && eventRunner.canOpenEvent(event.event_id)
    && findReachableMapPath(chapter.nodes, store.currentNodeId, event.node_id!, (requires) => checkConditions(requires ?? [], store)).length > 0);
  const readinessTitle = hasIncompleteRequired ? "불완전 회수" : "목표 회수 완료";
  const readinessCopy = isLastChapter
    ? hasIncompleteRequired
      ? "미완료 목표는 이번 결말 기록에 남습니다. 후일담과 최종 기록을 확인하거나, 다른 선택으로 새 게임을 시작할 수 있습니다."
      : "후일담과 최종 기록을 확인하세요. 다른 선택으로 새 게임을 시작할 수도 있습니다."
    : hasIncompleteRequired
      ? canComplementOnMap
        ? "필수 목표가 남아 있습니다. 지도에서 보완하거나, 손실을 기록한 채 다음 구역으로 넘어갈 수 있습니다."
        : "필수 목표가 남아 있지만 이 구역에서 더 열 수 있는 사건은 없습니다. 손실을 기록한 채 다음 구역으로 넘어갑니다."
      : "필수 목표가 정리됐습니다. 다음 구역으로 넘어가도 기록 손실이 없습니다.";
  // WI-184 (C-23): the intro panel names the next action; the verdict panel below keeps the full sentence.
  const readinessSummary = isLastChapter
    ? "후일담과 최종 기록을 읽고 저장하세요."
    : hasIncompleteRequired
      ? canComplementOnMap ? "지도에서 보완하거나, 손실을 안고 다음 구역으로 이동" : "손실을 안고 다음 구역으로 이동"
      : "다음 구역으로 이동";
  const advanceLabel = isLastChapter
    ? hasIncompleteRequired ? "불완전 기록으로 최종 기록 보기" : "최종 기록 보기"
    : hasIncompleteRequired ? "손실 기록하고 다음 구역 이동" : "다음 구역으로 이동";
  const decisionReceipt = buildPart1ResultReceipt({ chapterId: chapter.chapter_id, flags, stats, completedEvents, survivalLog });
  const endingReceipt = ending ? tryBuildPart1EndingReceipt(store, ending.endingId) : null;
  // r94: active play time (visible + recently touched) when it has accrued; wall-clock only for records that predate it.
  const playedMinutes = React.useMemo(() => activeMinutes() ?? runMinutes(), []);
  const chapterMinutes = React.useMemo(() => activeMinutes(currentChapterId), [currentChapterId]);
  const endingCoda = ending ? getPart1EndingCoda(ending.endingId) : null;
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
  const humanReaction = endingCoda?.namedHumanReaction
    ?? ending?.closingScene[0]
    ?? decisionReceipt.find((row) => row.stage === "decision")?.text
    ?? "이번 구역에서 내린 판단은 다음 생존자와의 관계에 남습니다.";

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
  const [newGameArmed, setNewGameArmed] = useState(false);
  const startNewGame = () => {
    playChoiceSelect();
    // The ending is kept for the next part before the run is wiped, as 「최종 기록 보기」 would have kept it.
    if (isLastChapter && ending && handoffStatus !== "saved") persistPart1CampaignHandoff(store, ending);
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

  return (
    <main
      className="screen-container result-screen"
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
          <p className="eyebrow glitch-text" data-text="작전 정산">
            작전 정산 / {chapterLabel(chapter.chapter_id)}
          </p>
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
          {ending ? <h2 style={{ opacity: 0.8, marginTop: "8px" }}>{ending.summary}</h2> : null}
          {/* Gamer review 100: a finished record says how long it took and how much of the ending set it leaves open. */}
          {isLastChapter && ending && playedMinutes !== null ? (
            <p className="result-run-length" data-part1-run-minutes={playedMinutes} style={{ marginTop: "10px", color: "var(--text-muted)", fontSize: "0.9rem" }}>
              이번 기록 {formatMinutes(playedMinutes)} · 게임 안에서 {Math.round(Number(store.elapsedHours ?? 0))}시간
            </p>
          ) : null}
          {!isLastChapter && chapterMinutes !== null ? (
            <p className="result-run-length" data-part1-chapter-minutes={chapterMinutes} style={{ marginTop: "10px", color: "var(--text-muted)", fontSize: "0.9rem" }}>
              이 장 {formatMinutes(chapterMinutes)} · 게임 안에서 {Math.max(0, Math.round(Number(store.elapsedHours ?? 0) - Number(store.chapterEnteredAt?.[chapter.chapter_id] ?? 0)))}시간
            </p>
          ) : null}
        </header>

        {phase >= 1 ? (
          <section className="result-human-next tactical-frame" aria-label="사람에게 남은 결과와 다음 행동">
            {/* Result review 7: on the ending, the coda panel just below opens with the same named reaction; say it once there. */}
            {endingCoda ? null : (
              <div>
                <h2>사람에게 남은 결과</h2>
                <p>{humanReaction}</p>
              </div>
            )}
            <div>
              <h2>지금 할 일</h2>
              <p>{readinessSummary}</p>
            </div>
          </section>
        ) : null}

        {ending && phase >= 1 ? (
          <section
            className="objective-panel tactical-frame fx-result-loot"
            data-testid="part1-ending-closing-scene"
            aria-labelledby="part1-ending-closing-scene-title"
            style={{ background: "rgba(0,0,0,0.48)", border: "1px solid rgba(255,176,110,0.28)", marginBottom: "20px" }}
          >
            <p id="part1-ending-closing-scene-title" className="panel-label">그 뒤, 남은 것</p>
            <div style={{ display: "grid", gap: "12px", marginTop: "10px", lineHeight: 1.75 }}>
              {ending.closingScene.map((line, index) => (
                <p key={`${ending.endingId}-closing-${index}`} style={{ margin: 0, color: index === ending.closingScene.length - 1 ? "#ffd29d" : "var(--text-color)" }}>
                  {line}
                </p>
              ))}
            </div>
          </section>
        ) : null}

        {endingCoda && phase >= 1 ? <EndingCodaPanel coda={endingCoda} /> : null}

        {ending && phase >= 1 ? (
          <section className="objective-panel tactical-frame ending-gallery" data-part1-ending-gallery={endingsSeen.length} aria-label="결말 갤러리">
            <p className="panel-label">결말 갤러리 · {endingsSeen.length}/{(chapter.ending_matrix ?? []).length}</p>
            <ul className="ending-gallery-list">
              {(chapter.ending_matrix ?? []).map((entry) => {
                const seen = endingsSeen.includes(entry.ending_id);
                const axes = Array.from(new Set((JSON.stringify((entry as { conditions?: unknown }).conditions ?? "").match(/route\.(truth|control|compassion|underworld)/gu) ?? []).map((token) => routeAxisLabel(token) ?? token)));
                return (
                  <li key={entry.ending_id} data-ending-seen={seen ? "true" : "false"}>
                    <strong>{seen ? entry.title : "미발견 결말"}</strong>
                    <span>{seen ? entry.summary : axes.length ? `${axes.join(" · ")} 조합이 달라지면 열린다` : "다른 경로 조합에서 열린다"}</span>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}

        {phase >= 1 ? (
          <div className="result-stats fx-result-stats" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "16px" }}>
            <div className="tactical-frame shimmer-sweep" style={{ background: "rgba(255,255,255,0.03)", border: "none" }}>
              <span className="eyebrow">부상 누적</span>
              <strong style={{ fontSize: "1.8rem", color: injury > 70 ? "#e34b4b" : "inherit" }}>{injury}%</strong>
              {chapterDelta("injury", injury) ? <small className="result-stat-delta">{chapterDelta("injury", injury)}</small> : null}
            </div>
            <div className="tactical-frame shimmer-sweep" style={{ background: "rgba(255,255,255,0.03)", border: "none" }}>
              <span className="eyebrow">감염 위험</span>
              <strong style={{ fontSize: "1.8rem", color: infection > 70 ? "#e34b4b" : "inherit" }}>{infection}%</strong>
              {chapterDelta("infection", infection, "contamination") ? <small className="result-stat-delta">{chapterDelta("infection", infection, "contamination")}</small> : null}
            </div>
            <div className="tactical-frame shimmer-sweep" style={{ background: "rgba(255,255,255,0.03)", border: "none" }}>
              <span className="eyebrow">판단력</span>
              <strong style={{ fontSize: "1.8rem" }}>{mental}%</strong>
              {chapterDelta("mental", mental) ? <small className="result-stat-delta">{chapterDelta("mental", mental)}</small> : null}
            </div>
            <div className="tactical-frame shimmer-sweep" style={{ background: "rgba(255,255,255,0.03)", border: "none" }}>
              <span className="eyebrow">기력 여분</span>
              <strong style={{ fontSize: "1.8rem" }}>{stamina}%</strong>
              {chapterDelta("stamina", stamina) ? <small className="result-stat-delta">{chapterDelta("stamina", stamina)}</small> : null}
            </div>
            <div className="tactical-frame shimmer-sweep" style={{ background: "rgba(255,255,255,0.03)", border: "none" }}>
              <span className="eyebrow">기한 실패</span>
              <strong style={{ fontSize: "1.8rem", color: failedQuestIds.length ? "#e34b4b" : "inherit" }}>{failedQuestIds.length}건</strong>
              {failedThisChapter !== null && failedQuestIds.length > 0 ? <small className="result-stat-delta">{failedThisChapter > 0 ? `이 장 ${failedThisChapter}건` : "이 장 0건"}</small> : null}
            </div>
            <div className="tactical-frame shimmer-sweep" style={{ background: "rgba(255,255,255,0.03)", border: "none" }}>
              <span className="eyebrow">최종 시간</span>
              <strong style={{ fontSize: "1.3rem" }}>Day {day} · {timeBlock}</strong>
            </div>
          </div>
        ) : null}

        {phase >= 1 ? (
          <div className={`result-readiness-panel tactical-frame ${hasIncompleteRequired ? "is-incomplete" : "is-complete"}`}>
            <div>
              <p className="panel-label">다음 행동 판정</p>
              <strong>{readinessTitle}</strong>
            </div>
            <span className="status-chip">{completedRequiredCount}/{requiredObjectives.length || 0}</span>
            <p>{readinessCopy}</p>
            {/* Rows 56/68: the count said 0/3 without saying which; the missing goals are named here, where the player
                decides between 「지도에서 보완」 and moving on — the separate 「목표 확인」 list below repeated the same three rows. */}
            {hasIncompleteRequired ? (
              <ul className="result-readiness-missing" aria-label="남은 필수 목표">
                {requiredObjectiveStates.filter((entry) => !entry.completed).map(({ objective }) => <li key={objective.objective_id}>{objective.text}</li>)}
              </ul>
            ) : null}
          </div>
        ) : null}

        {phase >= 3 && handoffStatus === "saved" ? (
          <section className="objective-panel tactical-frame" role="status" aria-live="polite" data-part1-final-record-saved="true" style={{ marginTop: "16px", background: "rgba(156, 207, 214, 0.08)" }}>
            <p className="panel-label">최종 기록 보관 완료</p>
            <p style={{ margin: "6px 0 0" }}>이 결말과 선택 기록이 다음 파트 인계용으로 저장됐습니다. 아래 후일담을 계속 읽거나, 다른 선택으로 새 게임을 시작할 수 있습니다.</p>
            <div className="result-cta-row" style={{ marginTop: "10px" }}>
              <button className="primary-action tactical-frame" type="button" data-part1-final-record-view="true" onClick={() => {
                playChoiceSelect();
                document.querySelectorAll<HTMLDetailsElement>(".result-layout details").forEach((element) => { element.open = true; });
                const target = document.querySelector<HTMLElement>(".result-layout details, .result-layout .receipt-panel");
                target?.scrollIntoView({ block: "start", behavior: "smooth" });
              }}>최종 기록 전체 보기</button>
            </div>
          </section>
        ) : null}
        {phase >= 3 && handoffStatus === "idle" ? (
          <div className="result-cta-row fx-result-cta" data-part1-result-top-cta="true" style={{ marginTop: "16px" }}>
            <button className="primary-action tactical-frame" type="button" onClick={advance}>{advanceLabel}</button>
          </div>
        ) : null}

        {/* Gamer review 56/66: the compass follows the chapter numbers and the continue button, so a phone reaches both first. */}
        {!isLastChapter && phase >= 1 ? <EndingCompass /> : null}

        {phase >= 2 ? (
          <div className="objective-panel tactical-frame fx-result-loot" style={{ background: "rgba(0,0,0,0.4)", border: "none", marginTop: "16px" }}>
            <p className="panel-label">회수 물자 기록</p>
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
          </div>
        ) : null}

        {phase >= 2 ? <EvidenceArchive variant="result" chapterId={currentChapterId} eventId={store.currentEventId} /> : null}

        {phase >= 2 ? <QuestJournal variant="result" /> : null}
        {phase >= 2 ? <RelationshipLedger variant="result" /> : null}

        {phase >= 2 && decisionReceipt.length > 0 ? (
          <section className="objective-panel tactical-frame" data-testid="part1-decision-receipt" style={{ background: "rgba(0,0,0,0.42)", border: "1px solid rgba(255,176,110,0.28)", marginTop: "16px" }}>
            <details className="result-audit-detail">
              <summary>선택 계보 · 비용 영수증 전체 보기</summary>
              <ol style={{ margin: "10px 0 0", paddingLeft: "22px", display: "grid", gap: "12px" }}>
                {decisionReceipt.map((row) => (
                  <li key={row.stage} data-stage={row.stage} data-tone={row.tone}>
                    <strong style={{ display: "block", color: row.stage === "decision" ? "#ffb06e" : "var(--accent-color)" }}>{row.label}</strong>
                    <span style={{ color: "var(--text-muted)" }}>{row.text}</span>
                  </li>
                ))}
              </ol>
            </details>
          </section>
        ) : null}

        {ending && !endingReceipt ? (
          <section className="objective-panel tactical-frame" role="status" data-testid="part1-ending-state-receipt-unavailable" style={{ background: "rgba(0,0,0,0.44)", border: "1px solid rgba(255,176,110,0.28)", marginTop: "16px" }}>
            <p className="panel-label">결정 요약 생략</p>
            <p>이 결말로 오는 동안 몇몇 갈림길(예: 공개 자료 접속)을 건너뛰어, 결정 카드 세 장을 채울 기록이 없습니다. 지어낸 요약 대신 위의 후일담과 아래 선택 기록을 남깁니다.</p>
          </section>
        ) : null}

        {endingReceipt ? (
          <section className="objective-panel tactical-frame" data-testid="part1-ending-result-snapshots" data-snapshot-count="3" style={{ background: "rgba(0,0,0,0.44)", border: "1px solid rgba(255,176,110,0.28)", marginTop: "16px" }}>
            <p className="panel-label">결말 스냅샷 · 3장</p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "12px", marginTop: "10px" }}>
              {([
                ["사람", endingReceipt.humanCost.text],
                ["관계", endingReceipt.survivingRelationship.text],
                ["다음 문", endingReceipt.carryQuestion.text],
              ] as const).map(([label, text]) => (
                <article key={label} className="tactical-frame" data-ending-snapshot={label} style={{ background: "rgba(255,255,255,0.03)", border: "none" }}>
                  <strong style={{ display: "block", color: "var(--accent-color)" }}>{label}</strong>
                  <p style={{ marginBottom: 0, color: "var(--text-muted)" }}>{text}</p>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        {endingReceipt ? (
          <section
            className="objective-panel tactical-frame"
            data-testid="part1-ending-state-receipt"
            data-receipt-fingerprint={endingReceipt.receiptFingerprint}
            data-source-state-fingerprint={endingReceipt.sourceStateFingerprint}
            style={{ background: "rgba(0,0,0,0.44)", border: "1px solid rgba(156,207,214,0.32)", marginTop: "16px" }}
          >
            <details className="result-audit-detail">
            <summary>실제 선택으로 만든 결말 영수증 전체 보기</summary>
            <ol style={{ margin: "10px 0 0", paddingLeft: "22px", display: "grid", gap: "10px" }}>
              {endingReceipt.decisive.map((row, index) => (
                <li key={row.refs[0]?.key ?? index} data-decisive={index} data-ref-count={row.refs.length}>
                  <strong style={{ display: "block", color: "#ffb06e" }}>{row.label}</strong>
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
            </details>
          </section>
        ) : null}

        {ending ? <ReplayDiscoveryArchive /> : null}
        {ending && phase >= 1 ? <EndingCompass retrospectiveEndingId={ending.endingId} /> : null}

        {ending ? (
          <details className="objective-panel tactical-frame result-audit-detail" style={{ background: "rgba(0,0,0,0.32)", border: "none", marginTop: "16px" }}>
            <summary>결말 판정 근거 전체 보기</summary>
            <ul style={{ margin: "10px 0 0", paddingLeft: "18px", lineHeight: 1.7, color: "var(--text-muted)" }}>
              {ending.reasons.map((reason) => <li key={reason}>{reason}</li>)}
            </ul>
          </details>
        ) : null}


        {phase >= 3 && handoffStatus === "failed" ? (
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
        ) : null}

        {phase >= 3 && ending && newGameArmed ? (
          <div id="result-new-game-confirm" className="resume-abandon-confirm" role="alert">
            <p>이번 결말은 다음 파트 인계 기록으로 보관되고, 진행·물자·결정은 지워진 채 프롤로그부터 다시 시작합니다.</p>
            <div className="resume-operation-actions">
              <button className="secondary-action tactical-frame" type="button" data-testid="part1-new-game-confirm" onClick={startNewGame}>기록 보관하고 새 게임</button>
              <button className="secondary-action tactical-frame" type="button" onClick={() => setNewGameArmed(false)}>취소</button>
            </div>
          </div>
        ) : null}
        {phase >= 3 && handoffStatus !== "failed" ? (
          <div className="result-cta-row fx-result-cta">
            {hasIncompleteRequired && !isLastChapter && canComplementOnMap ? (
              <button
                className="secondary-action tactical-frame"
                type="button"
                onClick={() => {
                  playChoiceSelect();
                  store.setScreen("CHAPTER_MAP");
                }}
              >
                지도에서 보완
              </button>
            ) : null}
            {ending ? (
              <button
                className="secondary-action tactical-frame"
                type="button"
                data-testid="part1-new-game-from-ending"
                aria-expanded={newGameArmed}
                aria-controls="result-new-game-confirm"
                onClick={() => { playChoiceSelect(); setNewGameArmed((armed) => !armed); }}
              >
                다른 선택으로 새 게임
              </button>
            ) : null}
            {handoffStatus !== "saved" ? (
              <button
                className="primary-action tactical-frame"
                type="button"
                onClick={advance}
              >
                {advanceLabel}
              </button>
            ) : null}
          </div>
        ) : null}
      </section>
    </main>
  );
};
