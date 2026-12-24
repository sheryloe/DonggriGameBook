import React, { useEffect, useMemo, useState } from "react";
import { useGameStore } from "../store/gameStore";
import { contentLoader } from "../loaders/contentLoader";
import { getQuestStates, type QuestStatus } from "../utils/questState";
import { getCompactQuestJournalEntries, QUEST_TAG_LABELS } from "../utils/questJournalModel";
import { questDisplayTitle } from "../utils/survival";
import { ch02Recovery } from "../utils/deadlineEventPolicy";
import { strainDisplayName } from "../utils/koreanLabels";

// The source payoff also describes authoring and handoff details. Show what the player can affect.
const JOURNAL_PAYOFF: Readonly<Record<string, string>> = {
  qt_ch01_main: "방송동에서 챙긴 장비와 보급품을 수몰시장으로 가져갑니다.",
  qt_ch01_side_access: "방송을 유지하면 원본 테이프를 챙길 수 있지만 옥상에 소리가 퍼집니다.",
  // r266 (review S11): was the only second-person line here. Numbers from ch01.json EV_CH01_WRITER_RESCUE (ch01_writer_rescue / ch01_writer_leave).
  qt_ch01_writer: "강민재를 데려가면 윤해인 신뢰와 기록국 평판이 1씩 오르고, 남겨 두면 기록국 평판이 1 내려갑니다.",
  qt_ch02_side_diagnose: "백도형의 장부를 공개하면 피해자 이름도 드러납니다. 위조 설비만 부수면 명단은 숨길 수 있습니다.",
  qt_ch02_scan: "물속에서 상자를 찾으면 오염에 노출되고, 천막을 들추면 소리가 납니다.",
  qt_ch02_sluice: "난간에 안전선을 묶으면 고리가 울리고, 배관실로 돌면 오염수를 지나야 합니다.",
  qt_ch03_main: "상층 라운지에서 축전기 사용권과 두 대피소의 규칙을 함께 정합니다.",
  qt_ch03_side_power: "분전반을 고치면 상층에 전기가 들어오지만 차단기 소리가 납니다.",
  qt_ch03_side_rescue: "난간 아래 사람을 끌어올리거나 뒤따라올 사람에게 안전한 길을 표시합니다.",
  qt_ch03_power: "상층 설비를 켜면 류세온의 신뢰가, 아래층 급수를 살리면 안보경의 신뢰가 오릅니다.",
  qt_ch03_rescue: "직접 구하면 아래층 사람들이 반깁니다. 표식만 남기면 구조는 미뤄집니다.",
  qt_ch04_main: "보안 배지와 진입권을 챙기면 판교 검문소에서 제시할 수 있습니다.",
  qt_ch04_side_rail: "연결쇠를 풀면 의료 화차가 움직입니다. 상자를 직접 나르면 선로를 넘다가 다칩니다.",
  qt_ch04_side_security: "경비를 가두면 문정 물류팀의 신뢰를 얻고, 출입 기록을 복사하면 기록국에 증거를 남깁니다.",
  qt_ch05_main: "미러센터에서 지켜 낸 사람과 기록에 따라 하항으로 가는 길이 달라집니다.",
  qt_ch05_side_containment: "자료를 공개하면 더 많은 사람이 진실을 알지만 송출 소리도 커집니다.",
  qt_ch05_relay: "기한은 중계 기록에만 적용됩니다. 김아라를 구했다면 기한이 지나도 구조는 유효합니다.",
};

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
        <span className="status-chip">{variant === "result" ? "미완료" : "진행"} {counts.active} · 완료 {counts.completed} · 포기 {counts.declined} · 놓침 {counts.missed} · 실패 {counts.failed}</span>
      </header>
      <ol className="quest-journal__list" data-compact={mobile && !expanded ? "true" : "false"}>
        {listedQuests.map(({ quest, status, objectives, completedObjectives, totalObjectives, resolutionOutcome, failureText, payoffText: sourcePayoff }) => {
          const payoffText = JOURNAL_PAYOFF[quest.quest_track_id] ?? (sourcePayoff ? strainDisplayName(sourcePayoff) : sourcePayoff);
          const locked = status === "locked";
          // r251: the relay card is the record, not the rescue (its locked meta tag is rescue); the rescue gets its own row below.
          const tag = quest.quest_track_id === "qt_ch05_relay" ? "evidence" : quest.player_surface?.primary_tag;
          const isArcRelay = quest.quest_track_id === "qt_ch05_relay";
          const completedByReceipt = status === "completed" && resolutionOutcome === "successful";
          const riverMain = quest.quest_track_id === "qt_ch02_main";
          const riverExit = riverMain && completedByReceipt;
          const displayTitle = riverExit ? "검은 수로 탈출" : riverMain ? "검은 수로 필수 목표" : questDisplayTitle(quest);
          // r251: Kim Ara's rescue (ch05_kim_ara_alive) is its own row under the relay record, so a relay failure never reads as a failed rescue.
          const araRescued = !locked && isArcRelay && store.flags.ch05_kim_ara_alive === true;
          const gate = riverMain && objectives.find(objective => objective.objectiveId === "obj_ch02_03");
          const gateSummary = !gate ? "" : gate.completed ? " · 수문 개폐 결정 완료"
            : store.deadlineFlags?.qt_ch02_sluice === "expired" || store.flags.deadline_ch02_sluice_missed
              ? " · 수문 개폐 미결정(배수문 기한 만료)" : " · 수문 개폐 미결정";
          const displaySummary = riverMain ? ch02Recovery(store).summary + gateSummary
            : quest.quest_track_id === "qt_ch05_side_containment" ? "공개 범위를 정합니다. 누구의 신원이 드러나고 누구의 신원이 보호될지 달라집니다."
            : isArcRelay ? "중계 기록을 확보할지 우회할지 결정합니다." : quest.summary;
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
                  <span className="quest-status" style={{ color: STATUS_COLOR[status] }}>{variant === "result" && status === "active" ? "미완료" : STATUS_LABEL[status]}</span>
                </div>
              </div>
              <p className="quest-journal__summary">{locked ? "현장 조건을 충족하면 세부 정보가 열립니다." : displaySummary}</p>
              {riverExit ? <small className="quest-journal__progress">탈출 완료 · 필수 목표 {completedObjectives}/{totalObjectives}</small>
                : completedByReceipt ? <p className="quest-journal__truth"><b>{completionChoice ? "완료한 선택" : "완료 기록"}</b><span>{completionChoice?.label ?? payoffText ?? "선택 이행으로 의뢰를 완료했습니다."}</span></p> : null}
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
              {!locked && payoffText && !riverExit && !(riverMain && settled) && (!completedByReceipt || completionChoice) ? <p className="quest-journal__truth"><b>결산 영향</b><span>{riverMain ? "수로를 떠날 때 탈출과 필수 목표 달성 여부를 따로 기록합니다." : payoffText}</span></p> : null}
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
