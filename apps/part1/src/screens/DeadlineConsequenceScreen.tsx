import React, { useEffect } from "react";
import { useGameStore } from "../store/gameStore";
import { eventRunner } from "../engine/eventRunner";
import { chapterLabel } from "../utils/koreanLabels";
import { contentLoader } from "../loaders/contentLoader";
import { PART1_DEADLINES, questDisplayTitle } from "../utils/survival";
import { playChoiceSelect, playFrameCue } from "../utils/audio";
import { startPart1Bgm } from "../utils/bgm";
import { applyFrameTone, runFrameCue } from "../utils/frameFx";
import { SAFEHOUSE_REST_BUDGET_MAX } from "../utils/safehouseRest";

export const DeadlineConsequenceScreen: React.FC = () => {
  const { pendingDeadlineEvent, currentChapterId, deadlineReturnScreen, deadlineReturnEventId, clearDeadlineEvent, setScreen, elapsedHours, chapterEnteredAt, safehouseRestBudgets, visitedNodes, flags } = useGameStore();
  // The sentence is about this chapter, so count this chapter's rests (the run-wide restCount kept growing across chapters).
  const chapterRests = currentChapterId ? Math.max(0, SAFEHOUSE_REST_BUDGET_MAX - Number(safehouseRestBudgets?.[currentChapterId] ?? SAFEHOUSE_REST_BUDGET_MAX)) : 0;
  const event = pendingDeadlineEvent ?? {
    questId: "unknown",
    chapterId: currentChapterId ?? "CH01",
    title: "기한이 지나갔다",
    body: "잃어버린 시간만큼 관계와 선택지가 사라졌다. 기록은 계속되지만 같은 길은 다시 열리지 않는다.",
    radioLine: "응답 없음. 해당 신호는 더 이상 반복되지 않습니다.",
    lostOpportunity: "일부 길과 보상이 약해졌다.",
  };

  useEffect(() => {
    applyFrameTone(event.chapterId, "encounter");
    runFrameCue("critical-glitch", event.chapterId, "encounter");
    playFrameCue("encounter-impact");
    void startPart1Bgm({ chapterId: event.chapterId, screen: "deadline" });
  }, [event.chapterId]);

  const continueAfterConsequence = () => {
    playChoiceSelect();
    const nextEventId = deadlineReturnEventId;
    const nextScreen = deadlineReturnScreen ?? "CHAPTER_MAP";
    clearDeadlineEvent();
    if (nextEventId) {
      if (nextEventId.startsWith("END_")) {
        eventRunner.completeChapter();
        return;
      }
      const chapter = contentLoader.getChapter(useGameStore.getState().currentChapterId ?? "");
      const nextEvent = chapter?.events.find((entry) => entry.event_id === nextEventId);
      const nextNode = chapter?.nodes.find((entry) => entry.node_id === nextEvent?.node_id);
      const locked = chapter && nextNode ? eventRunner.lockedKeyEvents(chapter, nextNode).find((entry) => entry.eventId === nextEventId) : undefined;
      if (locked) {
        useGameStore.getState().appendSurvivalLog(`잠긴 사건: ${locked.title} — ${locked.reason}`);
        setScreen("CHAPTER_MAP");
        return;
      }
      eventRunner.triggerEvent(nextEventId);
      return;
    }
    setScreen(nextScreen);
  };

  // Players see the quest name, never the internal quest id (WI-146).
  const questTrack = contentLoader.getChapter(event.chapterId ?? "")?.quest_tracks?.find((quest) => quest.quest_track_id === event.questId);
  const questTitle = questTrack ? questDisplayTitle(questTrack) : null;
  // r251: the relay clock can run out after Kim Ara was already saved; the rescue is its own result, not part of this loss.
  const araRescued = event.questId === "qt_ch05_relay" && flags?.ch05_kim_ara_alive === true;
  // Gamer review O3: the failure names the clock, not just the loss.
  const deadlineRule = PART1_DEADLINES.find((deadline) => deadline.questId === event.questId) ?? null;
  const enteredAt = Number(chapterEnteredAt?.[event.chapterId ?? ""] ?? 0);
  const spentHours = Math.max(0, Math.round(Number(elapsedHours ?? 0) - enteredAt));
  // r276: a record saved while the relay limit was 14 hours can wait here below today's limit without having left the chapter (leaving returns to the result screen).
  const oldLimit = Boolean(deadlineRule && spentHours < deadlineRule.hoursAfterChapterEntry && deadlineReturnScreen !== "RESULT");
  const leftEarly = Boolean(deadlineRule && spentHours < deadlineRule.hoursAfterChapterEntry && !oldLimit);
  const lateSummary = deadlineRule && leftEarly
    ? `기한(진입 후 ${deadlineRule.hoursAfterChapterEntry}시간)이 오기 전, ${spentHours}시간 만에 이 장을 떠나면서 이 신호를 두고 왔다. 장을 나서면 끝내지 못한 기한 의뢰는 그 자리에서 실패로 남는다. 다음에는 출구로 가기 전에 브리핑의 기한 의뢰부터 확인한다.`
    : deadlineRule && oldLimit
    ? `이 장에 들어온 뒤 ${spentHours}시간이 흐르는 사이 이 신호의 기한이 지났다. 이 기록은 기한이 더 짧았을 때 저장된 것이라 닫힌 채로 이어진다. 다음 회차에서는 진입 후 ${deadlineRule.hoursAfterChapterEntry}시간 안에 닿으면 된다.`
    : deadlineRule
    ? `이 장에 들어온 뒤 ${spentHours}시간이 흘렀고, 이 신호의 기한은 진입 후 ${deadlineRule.hoursAfterChapterEntry}시간이었다. 이동·선택마다 1~4시간, 휴식은 2~10시간이 흐른다(이 장에서 휴식 ${chapterRests}회, 거친 구역 ${visitedNodes.length}곳). 다음에는 브리핑에서 기한을 확인하고, 기한이 되기 전에 도착하도록 이동 순서를 정한다.`
    : null;
  const lateLine = deadlineRule
    ? leftEarly
      ? `「${deadlineRule.label}」 — 기한 ${deadlineRule.hoursAfterChapterEntry}시간이 오기 전에 이 장을 떠났다.`
      : oldLimit ? `「${deadlineRule.label}」 — 이 장에서 ${spentHours}시간을 쓰는 사이 기한이 지났다.`
      : `「${deadlineRule.label}」 — 기한 ${deadlineRule.hoursAfterChapterEntry}시간, 이 장에서 ${spentHours}시간을 썼다.`
    : null;
  return (
    <main className="screen-container deadline-consequence-screen" data-frame-tone="encounter">
      <div className="scanline-overlay" />
      <section className="deadline-consequence-card tactical-frame">
        <p className="eyebrow glitch-text" data-text="기한 실패 수신">기한 실패 수신 / {chapterLabel(event.chapterId)}{questTitle ? ` / ${questTitle}` : ""}</p>
        <h1>{event.title}</h1>
        <p className="deadline-radio">“{event.radioLine}”</p>
        <p className="deadline-body">{event.body}</p>
        <div className="deadline-loss tactical-frame"><span>잃어버린 기회</span><strong>{event.lostOpportunity}</strong></div>
        {araRescued ? (
          <div className="deadline-rescue tactical-frame" data-deadline-rescue="ch05_kim_ara_alive" style={{ marginTop: "10px", padding: "10px 12px", borderLeft: "3px solid var(--accent-color)", fontSize: "0.9rem", lineHeight: 1.6 }}>
            <span className="eyebrow">구조 결과</span>
            <strong style={{ display: "block", margin: "4px 0 0", color: "var(--accent-color)" }}>김아라 구조 성공 — 이 실패는 중계 기록 의뢰만 닫습니다.</strong>
          </div>
        ) : null}
        {lateSummary ? (
          <div className="deadline-late tactical-frame" data-deadline-late="true" style={{ marginTop: "10px", padding: "10px 12px", fontSize: "0.86rem", lineHeight: 1.6 }}>
            <span className="eyebrow">무엇이 늦었나</span>
            {/* r125 review 44 (2026-10-03): one line first — which clock, how long it was, how long this chapter took. */}
            {lateLine ? <strong className="deadline-late__line" data-deadline-late-line="true" style={{ display: "block", margin: "4px 0 0", fontSize: "0.95rem", lineHeight: 1.5 }}>{lateLine}</strong> : null}
            <p style={{ margin: "4px 0 0" }}>{lateSummary}</p>
          </div>
        ) : null}
        <button className="primary-action tactical-frame" type="button" onClick={continueAfterConsequence}>기록을 묶고 계속 이동</button>
      </section>
    </main>
  );
};
