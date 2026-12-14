import React, { useEffect, useMemo, useState } from "react";
import { useGameStore } from "../store/gameStore";
import { contentLoader } from "../loaders/contentLoader";
import { getQuestStates, type QuestStatus } from "../utils/questState";
import { getCompactQuestJournalEntries, QUEST_TAG_LABELS } from "../utils/questJournalModel";
import { questDisplayTitle } from "../utils/survival";

const STATUS_LABEL: Record<QuestStatus, string> = {
  locked: "잠김",
  active: "진행 중",
  completed: "완료",
  declined: "포기",
  missed: "놓침",
  failed: "실패",
};

const STATUS_COLOR: Record<QuestStatus, string> = {
  locked: "var(--text-muted)",
  active: "var(--gold-color)",
  completed: "var(--accent-color)",
  declined: "#c9a06a",
  missed: "#d6a66f",
  failed: "#ff8f86",
};

function useCompactMobile(): boolean {
  const query = "(max-width: 640px)";
  const [matches, setMatches] = useState(() => typeof window !== "undefined" && window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const onChange = () => setMatches(media.matches);
    onChange();
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);
  return matches;
}

export const QuestJournal: React.FC<{ variant?: "journal" | "result" }> = ({ variant = "journal" }) => {
  const store = useGameStore();
  const chapter = contentLoader.getChapter(store.currentChapterId ?? "");
  const mobile = useCompactMobile();
  const [expanded, setExpanded] = useState(false);
  const quests = useMemo(() => chapter ? getQuestStates(chapter, store) : [], [chapter, store]);
  const compactQuests = useMemo(
    () => chapter ? getCompactQuestJournalEntries(chapter, quests, store, 2) : [],
    [chapter, quests, store.currentEventId, store.currentNodeId],
  );
  if (!chapter) return null;
  const displayedQuests = mobile && !expanded ? compactQuests : quests;
  const hiddenCount = Math.max(0, quests.length - displayedQuests.length);
  // Gamer review 20/35: on the chapter result and the death screen every undiscovered quest took a full row saying the
  // same thing (the locked-row placeholder), up to four rows of nothing. They fold into one line there.
  const foldLocked = variant === "result";
  // Gamer review 20/68: once the chapter is over, a quest's step checklist and its "fails if…" rule no longer help —
  // the result keeps status, progress count, why it failed, and what it carries forward (about a third of the height).
  const settled = variant === "result";
  const listedQuests = foldLocked ? displayedQuests.filter((entry) => entry.status !== "locked") : displayedQuests;
  const foldedLockedCount = displayedQuests.length - listedQuests.length;
  const counts = Object.fromEntries(([
    "locked", "active", "completed", "declined", "missed", "failed",
  ] as QuestStatus[]).map((status) => [status, quests.filter((entry) => entry.status === status).length])) as Record<QuestStatus, number>;

  return (
    <section className={`quest-journal tactical-frame quest-journal-${variant}`} data-testid="part1-quest-journal">
      <header className="quest-journal__header">
        <div>
          <p className="eyebrow">작전 의뢰</p>
          <strong>{chapter.title} 의뢰</strong>
        </div>
        <span className="status-chip">진행 {counts.active} · 완료 {counts.completed} · 포기 {counts.declined} · 놓침 {counts.missed} · 실패 {counts.failed}</span>
      </header>
      <ol className="quest-journal__list" data-compact={mobile && !expanded ? "true" : "false"}>
        {listedQuests.map(({ quest, status, objectives, completedObjectives, totalObjectives, resolutionOutcome, failureText, payoffText }) => {
          const locked = status === "locked";
          // r251: the relay card is the record, not the rescue (its locked meta tag is rescue); the rescue gets its own row below.
          const tag = quest.quest_track_id === "qt_ch05_relay" ? "evidence" : quest.player_surface?.primary_tag;
          const isArcRelay = quest.quest_track_id === "qt_ch05_relay";
          const displayTitle = questDisplayTitle(quest);
          // r251: Kim Ara's rescue (ch05_kim_ara_alive) is its own row under the relay record, so a relay failure never reads as a failed rescue.
          const araRescued = !locked && isArcRelay && store.flags.ch05_kim_ara_alive === true;
          const displaySummary = isArcRelay ? "중계 기록을 확보할지 우회할지 결정합니다." : quest.summary;
          const completedByReceipt = status === "completed" && resolutionOutcome === "successful";
          const receipt = completedByReceipt ? store.questResolutionReceipts[quest.quest_track_id] : undefined;
          const completionChoice = receipt?.chapterId === chapter.chapter_id
            ? chapter.events.find((event) => event.event_id === receipt.eventId)?.choices?.find((choice) => choice.choice_id === receipt.choiceId
              && choice.quest_receipts?.some((entry) => entry.quest_track_id === quest.quest_track_id && entry.outcome === "successful"))
            : undefined;
          return (
            <React.Fragment key={quest.quest_track_id}>
            <li className="quest-journal__item" data-quest-id={quest.quest_track_id} data-quest-kind={quest.kind} data-quest-status={status} style={{ borderLeftColor: STATUS_COLOR[status] }}>
              <div className="quest-journal__title-row">
                <strong style={{ color: locked ? "var(--text-muted)" : "var(--text-main)" }}>{locked ? "미확인 의뢰" : displayTitle}</strong>
                <div className="quest-journal__chips">
                  {!locked && tag ? <span className={`quest-tag quest-tag--${tag}`}>{QUEST_TAG_LABELS[tag]}</span> : null}
                  <span className="quest-status" style={{ color: STATUS_COLOR[status] }}>{STATUS_LABEL[status]}</span>
                </div>
              </div>
              <p className="quest-journal__summary">{locked ? "현장 조건을 충족하면 세부 정보가 열립니다." : displaySummary}</p>
              {completedByReceipt ? <p className="quest-journal__truth"><b>{completionChoice ? "완료한 선택" : "완료 기록"}</b><span>{completionChoice?.label ?? payoffText ?? "선택 이행으로 의뢰를 완료했습니다."}</span></p> : null}
              {!locked && !completedByReceipt && totalObjectives > 0 && settled ? (
                <small className="quest-journal__progress">목표 {completedObjectives}/{totalObjectives}</small>
              ) : null}
              {!locked && !completedByReceipt && totalObjectives > 0 && !settled ? (
                <div className="quest-journal__objectives">
                  <small>목표 {completedObjectives}/{totalObjectives}</small>
                  <ul>
                    {objectives.map((objective) => (
                      <li key={objective.objectiveId} data-objective-complete={objective.completed ? "true" : "false"}>
                        <span aria-hidden="true">{objective.completed ? "✓" : "○"}</span>
                        <span>{objective.text}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {!locked && failureText && status !== "completed" && status !== "declined" && (!settled || status === "failed" || status === "missed") ? <p className="quest-journal__truth"><b>{status === "failed" || status === "missed" ? "실패 사유" : "실패 조건"}</b><span>{failureText}</span></p> : null}
              {!locked && payoffText && (!completedByReceipt || completionChoice) ? <p className="quest-journal__truth"><b>결산 영향</b><span>{payoffText}</span></p> : null}
            </li>
            {araRescued ? (
              <li className="quest-journal__item" data-quest-rescue="ch05_kim_ara_alive" data-rescue-status="rescued" style={{ borderLeftColor: STATUS_COLOR.completed }}>
                <div className="quest-journal__title-row">
                  <strong style={{ color: "var(--text-main)" }}>김아라 구조</strong>
                  <div className="quest-journal__chips"><span className="quest-status" style={{ color: STATUS_COLOR.completed }}>구조 성공</span></div>
                </div>
                <p className="quest-journal__summary">김아라를 살려 데려왔습니다. 위 중계 기록 의뢰와 따로 기록됩니다.</p>
              </li>
            ) : null}
            </React.Fragment>
          );
        })}
        {foldedLockedCount > 0 ? (
          <li className="quest-journal__item quest-journal__folded" data-quest-status="locked" data-folded-count={foldedLockedCount} style={{ borderLeftColor: STATUS_COLOR.locked }}>
            <p className="quest-journal__summary">아직 드러나지 않은 의뢰 {foldedLockedCount}건 — 현장 조건을 충족하면 세부 정보가 열립니다.</p>
          </li>
        ) : null}
      </ol>
      {mobile && (hiddenCount > 0 || expanded) ? (
        <button type="button" className="quest-journal__disclosure" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>
          {expanded ? "현재 의뢰만 보기" : `전체 의뢰 ${quests.length}개 보기 · ${hiddenCount}개 더 있음`}
        </button>
      ) : null}
    </section>
  );
};
