import React, { useEffect, useState } from "react";
import { useGameStore } from "../store/gameStore";
import { eventRunner } from "../engine/eventRunner";
import { chapterLabel } from "../utils/koreanLabels";
import { playChoiceSelect, playFrameCue } from "../utils/audio";
import { startPart1Bgm } from "../utils/bgm";
import { applyFrameTone, runFrameCue } from "../utils/frameFx";
import { contentLoader } from "../loaders/contentLoader";
import { QuestJournal } from "../components/QuestJournal";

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
  combat_defeat_postcheck: "조우 최종 판정",
};

export const FailureScreen: React.FC = () => {
  const { failureState, stats, currentChapterId } = useGameStore();
  const [acknowledged, setAcknowledged] = useState(false);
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
  const injury = Number(stats.injury ?? 0);
  const receipt = failure.receipt ?? null;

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
          <p>마지막 노드: {failure.nodeId ?? "미확인"}</p>
          <p>마지막 이벤트: {failure.eventId ?? "미확인"}</p>
          {receipt ? (
            <>
              <p data-testid="failure-exact-cause">정확한 원인: {sourceLabel[receipt.source.sourceType] ?? receipt.source.sourceType} · {receipt.exactCause.axis === "injury" ? "부상" : "감염"} {receipt.exactCause.before} → {receipt.exactCause.after} (변화 {receipt.exactCause.delta >= 0 ? "+" : ""}{receipt.exactCause.delta})</p>
              <p>직전 위험 신호: {receipt.source.riskSignal}</p>
              <p>잃는 진행: 완료 장면 {receipt.lostState.completedEventCount} · 확정 의뢰 {receipt.lostState.resolvedQuestCount} · 관계 기록 {receipt.lostState.relationshipHash} · 소지품 {receipt.lostState.inventoryCount} · 증거 {receipt.lostState.evidenceCount}</p>
              <p>재시작 지점: CH01 작전 브리핑 · 이전 기록을 이어받지 않는 새 생존 기록</p>
            </>
          ) : <p>선택 계보 검증 불가: 원인 영수증 없는 기록은 복구나 회복을 주장하지 않습니다.</p>}
        </div>

        <QuestJournal variant="result" />

        {!acknowledged ? (
          <button className="primary-action tactical-frame" type="button" onClick={() => { playChoiceSelect(); setAcknowledged(true); }}>손실 내용을 확인했습니다</button>
        ) : (
          <button className="primary-action tactical-frame" type="button" onClick={() => { playChoiceSelect(); useGameStore.getState().resetRun(); void eventRunner.enterChapter("CH01"); }}>모든 진행을 지우고 새 기록 시작</button>
        )}
      </section>
    </main>
  );
};
