import React, { useEffect } from "react";
import { medicalStrength, useGameStore } from "../store/gameStore";
import { contentLoader } from "../loaders/contentLoader";
import { eventRunner } from "../engine/eventRunner";
import { describeDeadline, getActiveDeadlines, getItemUseEffect } from "../utils/survival";
import { chapterLabel, strainDisplayName } from "../utils/koreanLabels";
import { playChoiceSelect, stopEmergencyHum } from "../utils/audio";
import { startPart1Bgm } from "../utils/bgm";
import { isMedicalSupply } from "../utils/itemSemantics";
import { getSafehouseRestAvailability, recoveryWarningText, SAFEHOUSE_REST_BUDGET_MAX } from "../utils/safehouseRest";
import "../styles/ending-safehouse-polish.css";

// Gamer review 46/37: each rest says what it returns. These mirror restSpec in gameStore.restAtSafehouse — keep them in step.
const REST_PREVIEW = {
  short: "부상 -12 · 기력 +24 · 판단력 +8 · 소음 -4",
  // gamer review 46: rest lowers infection and contamination together (gameStore restSpec), and the night also clears
  // 15 noise — the previews named only 「오염」 and dropped the noise the two longer rests remove.
  medical: "부상 -25 · 감염·오염 -10 · 기력 +12 · 판단력 +6 · 소음 -2",
  overnight: "부상 -35 · 감염·오염 -8 · 기력 +48 · 판단력 +28 · 소음 -15",
} as const;

// r150: the hours each rest spends (restSpec in gameStore.restAtSafehouse — keep in step), for the line each card keeps about the running deadlines.
const REST_HOURS = { short: 2, medical: 3, overnight: 10 } as const;

// Gamer review 37/46: with no medical supply the card only said "의료 물자 1개가 필요하다" — not what counts, where it
// comes from, or what it would cost in time, while the other two cards state their hours.
const MEDICAL_MISSING_NOTE = "3시간 소모 · 지금 의료 물자 0개 — 붕대·구급 키트·소독제 같은 의료 물자는 수색과 조우 보상에서 얻는다.";

// 2026-10-03 (gamer review 46/82): the safehouse was the only screen with no place art — a flat black box. Each hub node
// now shows its own room behind the same dark scrim as the other screens. Literal paths so the media closure collects them.
const SAFEHOUSE_BACKDROPS: Record<string, string> = {
  "YD-01": "/generated/images/bg_ch01_hub_scheduling_room_v01.webp",
  "NR-05": "/generated/images/bg_ch02_pier_boathouse_v01.webp",
  "JS-02": "/generated/images/bg_ch03_b2_refugee_zone_v01.webp",
  "MJ-03": "/generated/images/bg_ch04_sorting_lobby_post_v01.webp",
  "PG-06": "/generated/images/bg_ch05_isolation_lab_v01.webp",
};

// Gamer review 51 (2026-10-03): the log is the engine's record; on this screen its log-style prefixes read as system output
// (「선택 결과 - …」, 「챕터 정산」). Display only — the stored lines are unchanged.
function safehouseLogLine(entry: string): string {
  return strainDisplayName(entry).replace(/^선택 결과 - /u, "결과 · ").replace(/챕터 정산/gu, "장 정산").replace(/ \/ 얻은 것: /gu, " · 얻은 것 ").replace(/ \/ 위험: /gu, " · 위험 ");
}

/** A path the media index does not know yet throws in the resolver; the room then simply has no picture. */
function safehouseBackdrop(chapterId: string | null, nodeId: string | null): string | null {
  const path = nodeId ? SAFEHOUSE_BACKDROPS[nodeId] : undefined;
  if (!path) return null;
  try {
    return contentLoader.resolveImageUrl(chapterId, path);
  } catch {
    return null;
  }
}

export const SafehouseScreen: React.FC = () => {
  const { currentChapterId, currentNodeId, stats, inventory, day, timeBlock, elapsedHours, chapterEnteredAt, survivalLog, safehouseRestBudgets, pendingDeadlineEvent, restAtSafehouse, setScreen } = useGameStore();
  const chapter = contentLoader.getChapter(currentChapterId ?? "");
  const node = chapter?.nodes.find((entry) => entry.node_id === currentNodeId);
  const pendingTravel = useGameStore((state) => state.pendingTravel);
  // The pending travel target belongs on this screen even when the node's event_ids omit it (WI-150).
  const pendingHereId = pendingTravel?.chapterId === currentChapterId && pendingTravel.targetNodeId === currentNodeId ? pendingTravel.eventId : null;
  const nodeEventIds = [...new Set([...(pendingHereId ? [pendingHereId] : []), ...(node?.event_ids ?? [])])];
  const nodeEvents = nodeEventIds.map((eventId) => chapter?.events.find((event) => event.event_id === eventId)).filter((event) => Boolean(event && eventRunner.canOpenEvent(event.event_id)));
  // r125 review 44 (2026-10-03): 「기한 임박」 from eight hours left (was six), as on the map, HUD and choice cards.
  const deadline = getActiveDeadlines(useGameStore.getState(), currentChapterId).find((row) => row.hoursLeft <= 8)?.deadline ?? null;
  const hasMedical = inventory.some((entry) => entry.quantity > 0 && isMedicalSupply(contentLoader.getItem(entry.item_id)));
  // The first-aid rest spends the weakest medical supply first (gameStore); say which one before it is spent.
  const medicalToUse = inventory
    .filter((entry) => entry.quantity > 0 && isMedicalSupply(contentLoader.getItem(entry.item_id)))
    .sort((left, right) => medicalStrength(getItemUseEffect(contentLoader.getItem(left.item_id))) - medicalStrength(getItemUseEffect(contentLoader.getItem(right.item_id))) || left.item_id.localeCompare(right.item_id))[0];
  const medicalToUseName = medicalToUse ? contentLoader.getItem(medicalToUse.item_id)?.name_ko ?? "의료 물자" : "의료 물자";
  const injury = Number(stats.injury ?? 0);
  const infection = Number(stats.infection ?? stats.contamination ?? 0);
  const stamina = Number(stats.stamina ?? 0);
  const mental = Number(stats.mental ?? 0);
  const availability = {
    short: getSafehouseRestAvailability("short", useGameStore.getState(), (itemId) => contentLoader.getItem(itemId)),
    medical: getSafehouseRestAvailability("medical", useGameStore.getState(), (itemId) => contentLoader.getItem(itemId)),
    overnight: getSafehouseRestAvailability("overnight", useGameStore.getState(), (itemId) => contentLoader.getItem(itemId)),
  };
  // r211 (B2): the rests below that can be taken now are the ways to recover; the warning appears from 부상 80% or 기력 0.
  const recoveryWarning = recoveryWarningText(stats, [
    availability.short.allowed ? "짧은 휴식" : "",
    availability.medical.allowed && hasMedical ? "응급 처치" : "",
    availability.overnight.allowed ? "하룻밤 쉼" : "",
  ].filter(Boolean));
  // Only when the missing supply is the blocker; a spent rest budget keeps its own reason.
  const medicalMissing = !hasMedical && (availability.medical.allowed || /의료/u.test(availability.medical.reason ?? ""));
  const restRemaining = currentChapterId ? Number(safehouseRestBudgets[currentChapterId] ?? SAFEHOUSE_REST_BUDGET_MAX) : 0;

  useEffect(() => {
    stopEmergencyHum();
    void startPart1Bgm({ chapterId: currentChapterId, screen: "safehouse" });
  }, [currentChapterId]);

  const showPendingDeadlineIfNeeded = () => {
    const latest = useGameStore.getState();
    if (!latest.pendingDeadlineEvent) return false;
    latest.setDeadlineReturn("SAFEHOUSE", null);
    latest.setScreen("DEADLINE_CONSEQUENCE");
    return true;
  };

  // A double click on a rest card used to spend two rest charges (and 20 hours for the night) before the screen changed.
  const restInFlightRef = React.useRef(false);
  const runRest = (kind: "short" | "medical" | "overnight") => {
    if (restInFlightRef.current) return;
    restInFlightRef.current = true;
    window.setTimeout(() => { restInFlightRef.current = false; }, 600);
    playChoiceSelect();
    if (!restAtSafehouse(kind)) return;
    showPendingDeadlineIfNeeded();
  };

  const enterEvent = (eventId: string) => {
    playChoiceSelect();
    if (!eventRunner.canOpenEvent(eventId)) return;
    const latest = useGameStore.getState();
    // Leaving the rest screen for the pending travel target consumes that target.
    if (latest.pendingTravel?.chapterId === currentChapterId && latest.pendingTravel.eventId === eventId) {
      latest.setPendingTravel(null);
      latest.appendSurvivalLog(`이동 목표 진행: ${node?.name ?? currentNodeId}`);
    }
    eventRunner.triggerEvent(eventId);
  };
  const pendingTargetEventId = pendingHereId;
  // E2: the rest cards are a time decision; say what each one does to the nearest clock.
  const nearestDeadline = getActiveDeadlines(useGameStore.getState(), currentChapterId)[0] ?? null;
  const restLeft = (hours: number) => { const left = (nearestDeadline?.hoursLeft ?? 0) - hours; return left > 0 ? `${left}시간` : "기한 실패"; };
  // r150 (row 46): every rest card says what it does to the running deadlines — the nearest clock's hours after the rest, or which clock it passes.
  const runningDeadlines = getActiveDeadlines(useGameStore.getState(), currentChapterId);
  const restDeadlineNote = (hours: number): { text: string; over: boolean } | null => {
    if (runningDeadlines.length === 0) return null;
    const passed = runningDeadlines.find((row) => row.hoursLeft - hours <= 0);
    return passed ? { text: `휴식하면 기한 실패 · ${passed.deadline.label}`, over: true } : { text: `휴식하면 기한 ${Number((runningDeadlines[0].hoursLeft - hours).toFixed(1))}시간 남음`, over: false };
  };
  // r150: an event of a running deadline quest (its entry or completion event) is listed above the rest cards, not under them (CH04 hub: the vendor meeting sat under three rest cards).
  const deadlineOfEvent = (eventId: string) => runningDeadlines.find((row) => (chapter?.quest_tracks ?? []).some((quest) => quest.quest_track_id === row.deadline.questId && (quest.entry_event_id === eventId || quest.completion_event_id === eventId))) ?? null;
  const deadlineEventRows = nodeEvents.map((event) => ({ event: event!, row: deadlineOfEvent(event!.event_id) })).filter((entry) => entry.row !== null);

  const backdrop = safehouseBackdrop(currentChapterId, currentNodeId);

  return (
    <main
      className={`screen-container safehouse-screen${backdrop ? " has-backdrop" : ""}`}
      data-safehouse-node={currentNodeId ?? undefined}
      style={{ backgroundImage: backdrop ? `linear-gradient(rgba(5,7,8,0.55), rgba(5,7,8,0.94)), url('${backdrop}')` : undefined }}
    >
      <div className="scanline-overlay" />
      <section className="safehouse-layout glass-panel tactical-frame" style={{ border: "none", background: "rgba(5, 7, 8, 0.86)", padding: "40px", maxWidth: "1120px", margin: "0 auto" }} role="region" aria-label="은신처 휴식">
        <header style={{ display: "flex", justifyContent: "space-between", gap: "20px", alignItems: "start", flexWrap: "wrap" }}>
          <div>
            <p className="eyebrow" data-text="은신처">은신처 / {chapterLabel(currentChapterId)}</p>
            <h1 style={{ fontFamily: "var(--heading-font)", textTransform: "none", margin: "8px 0" }}>{node?.name ?? "임시 거점"}</h1>
            <p style={{ maxWidth: "720px", color: "var(--text-muted)", lineHeight: 1.7 }}>{node?.description ?? "문을 잠그고 숨을 고를 수 있는 곳입니다. 쉬는 동안에도 바깥의 시간은 계속 흐릅니다."}</p>
          </div>
          <div className="status-chip tactical-frame" style={{ background: "rgba(156, 207, 214, 0.12)", border: "none" }}>Day {day} · {timeBlock} · 누적 {elapsedHours}시간</div>
        </header>
        {recoveryWarning ? <p className="safehouse-recovery-warning" data-safehouse-recovery-warning="true" role="note" style={{ margin: "12px 0 0", color: "var(--primary-color)", fontSize: "0.9rem", lineHeight: 1.6 }}>{recoveryWarning}</p> : null}
        {nearestDeadline ? (
          <p className="safehouse-deadline-hint" data-safehouse-deadline-hint="true" style={{ margin: "12px 0 0", color: "var(--gold-color)", fontSize: "0.9rem", lineHeight: 1.6 }}>
            가장 급한 기한 · {nearestDeadline.deadline.label} {nearestDeadline.hoursLeft}시간 남음 — 짧은 휴식 뒤 {restLeft(2)} · 응급 처치 뒤 {restLeft(3)} · 하룻밤 뒤 {restLeft(10)}
          </p>
        ) : null}

        <div className="result-stats" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "12px", marginTop: "28px" }}>
          <div className="tactical-frame" style={{ border: "none", background: "rgba(255,255,255,0.03)" }}><span className="eyebrow">부상 누적</span><strong>{injury}%</strong></div>
          <div className="tactical-frame" style={{ border: "none", background: "rgba(255,255,255,0.03)" }}><span className="eyebrow">감염 위험</span><strong>{infection}%</strong></div>
          <div className="tactical-frame" style={{ border: "none", background: "rgba(255,255,255,0.03)" }}><span className="eyebrow">기력 여분</span><strong>{stamina}%</strong></div>
          <div className="tactical-frame" style={{ border: "none", background: "rgba(255,255,255,0.03)" }}><span className="eyebrow">판단력</span><strong>{mental}%</strong></div>
        </div>

        {deadline ? <div className="tactical-frame flicker-anim" style={{ marginTop: "20px", border: "none", background: "rgba(227, 75, 75, 0.13)", padding: "14px 16px", color: "#ffb0a8" }}>기한 임박: {describeDeadline(deadline, elapsedHours, chapterEnteredAt)}</div> : null}
        <div className="status-chip tactical-frame" style={{ marginTop: "16px", background: restRemaining > 0 && !pendingDeadlineEvent ? "rgba(156, 207, 214, 0.12)" : "rgba(227,75,75,0.10)" }}>이 장의 휴식: {restRemaining}/{SAFEHOUSE_REST_BUDGET_MAX}</div>

        {deadlineEventRows.length > 0 ? (
          <section className="safehouse-deadline-actions tactical-frame" data-safehouse-deadline-actions="true" aria-label="기한 의뢰 사건">
            {deadlineEventRows.map(({ event, row }) => (
              <div key={event.event_id} className="safehouse-deadline-action">
                <small className="safehouse-deadline-action-note">{/* r208: the summary line above already gives this clock's name and hours; only another deadline repeats them here. r210: the same deadline says so. */}기한 의뢰{row!.deadline.questId === nearestDeadline?.deadline.questId ? " · 위 기한" : ` · ${row!.deadline.label} · ${Number(row!.hoursLeft.toFixed(1))}시간 남음`}</small>
                <button className="primary-action tactical-frame" type="button" data-safehouse-event-id={event.event_id} data-deadline-event={row!.deadline.questId} data-pending-travel-target={event.event_id === pendingTargetEventId ? "true" : undefined} onClick={() => enterEvent(event.event_id)}>{event.event_id === pendingTargetEventId ? `이동 목표 진행: ${event.title}` : event.title}</button>
              </div>
            ))}
          </section>
        ) : null}
        <div className="choice-list" style={{ marginTop: "28px", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
          <button className={`choice-card tactical-frame ${availability.short.allowed ? "is-available" : "is-unavailable"}`} type="button" onClick={() => runRest("short")} disabled={!availability.short.allowed} aria-label={`짧은 휴식. ${availability.short.allowed ? "2시간 소모, 부상을 조금 낮추고 기력을 채운다." : availability.short.reason} 효과: ${REST_PREVIEW.short}`}><span>짧은 휴식</span><small className="rest-effect-line" data-rest-effect="short">{REST_PREVIEW.short}</small><small>{availability.short.allowed ? "2시간 소모. 부상을 조금 낮추고 기력을 채운다." : availability.short.reason}</small>{restDeadlineNote(REST_HOURS.short) ? <small className={`rest-deadline-line${restDeadlineNote(REST_HOURS.short)!.over ? " is-over" : ""}`} data-rest-deadline="short">{restDeadlineNote(REST_HOURS.short)!.text}</small> : null}</button>
          <button className={`choice-card tactical-frame ${availability.medical.allowed ? "is-available" : "is-unavailable"}`} type="button" onClick={() => runRest("medical")} disabled={!availability.medical.allowed} aria-label={`응급 처치. ${availability.medical.allowed && hasMedical ? `3시간 소모, ${medicalToUseName} 1개로 부상과 감염을 낮춘다.` : medicalMissing ? MEDICAL_MISSING_NOTE : availability.medical.reason} 효과: ${REST_PREVIEW.medical}`}><span>응급 처치</span><small className="rest-effect-line" data-rest-effect="medical">{REST_PREVIEW.medical}</small><small>{availability.medical.allowed && hasMedical ? `3시간 소모. ${medicalToUseName} 1개로 부상과 감염을 낮춘다.` : medicalMissing ? MEDICAL_MISSING_NOTE : availability.medical.reason}</small>{restDeadlineNote(REST_HOURS.medical) ? <small className={`rest-deadline-line${restDeadlineNote(REST_HOURS.medical)!.over ? " is-over" : ""}`} data-rest-deadline="medical">{restDeadlineNote(REST_HOURS.medical)!.text}</small> : null}</button>
          <button className={`choice-card tactical-frame ${availability.overnight.allowed ? "is-available" : "is-unavailable"}`} type="button" onClick={() => runRest("overnight")} disabled={!availability.overnight.allowed} aria-label={`하룻밤 쉼. ${availability.overnight.allowed ? "10시간 소모, 크게 회복하지만 일부 기한은 실패할 수 있다." : availability.overnight.reason} 효과: ${REST_PREVIEW.overnight}`}><span>하룻밤 쉼</span><small className="rest-effect-line" data-rest-effect="overnight">{REST_PREVIEW.overnight}</small><small>{availability.overnight.allowed ? "10시간 소모. 크게 회복하지만 일부 기한은 실패할 수 있다." : availability.overnight.reason}</small>{restDeadlineNote(REST_HOURS.overnight) ? <small className={`rest-deadline-line${restDeadlineNote(REST_HOURS.overnight)!.over ? " is-over" : ""}`} data-rest-deadline="overnight">{restDeadlineNote(REST_HOURS.overnight)!.text}</small> : null}</button>
        </div>

        <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", marginTop: "24px" }}>
          <button className="secondary-action tactical-frame" type="button" onClick={() => setScreen("CHAPTER_MAP")}>지도로 나가기</button>
          {nodeEvents.filter((event) => !deadlineOfEvent(event!.event_id)).map((event) => <button key={event!.event_id} className="primary-action tactical-frame" type="button" data-safehouse-event-id={event!.event_id} data-pending-travel-target={event!.event_id === pendingTargetEventId ? "true" : undefined} onClick={() => enterEvent(event!.event_id)}>{event!.event_id === pendingTargetEventId ? `이동 목표 진행: ${event!.title}` : event!.title}</button>)}
        </div>

        <section className="objective-panel tactical-frame" style={{ marginTop: "24px", border: "none", background: "rgba(0,0,0,0.28)" }}>
          <p className="panel-label">최근 생존 기록</p>
          <ul style={{ margin: "10px 0 0", paddingLeft: "18px", color: "var(--text-muted)", lineHeight: 1.7 }}>{survivalLog.filter((entry) => !/\(\+0시간\)$/u.test(entry)).slice(-5).map((entry, index) => <li key={`${entry}-${index}`}>{safehouseLogLine(entry)}</li>)}</ul>
        </section>
      </section>
    </main>
  );
};
