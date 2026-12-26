import React, { useEffect } from "react";
import { medicalStrength, useGameStore } from "../store/gameStore";
import { contentLoader } from "../loaders/contentLoader";
import { eventRunner } from "../engine/eventRunner";
import { getActiveDeadlines, getItemUseEffect } from "../utils/survival";
import { goalNextStep, goalPlaceOf, useEndingMatrix, useRouteGoal } from "../components/EndingCompass";
import { choiceRecordText, deadlineApproach, deadlineClockText, deadlineLeadStep, deadlineSceneHere, deadlineSceneWhy, expiryClosedKeyEvents, requiredGoalStep, requiredObjectiveEventIdsAt, requiredObjectivesClosedByMove } from "../utils/deadlineEventPolicy";
import { chapterLabel, strainDisplayName } from "../utils/koreanLabels";
import { playChoiceSelect, stopEmergencyHum } from "../utils/audio";
import { startPart1Bgm } from "../utils/bgm";
import { isMedicalSupply } from "../utils/itemSemantics";
import { getSafehouseRestAvailability, recoveryWarningText, REST_OPTIONS, restGains, SAFEHOUSE_REST_BUDGET_MAX, type RestOption } from "../utils/safehouseRest";
import "../styles/ending-safehouse-polish.css";

// Gamer review 37/46: with no medical supply the card only said "의료 물자 1개가 필요하다" — not what counts, where it
// comes from, or what it would cost in time, while the other two cards state their hours.
const MEDICAL_MISSING_NOTE = "3시간 소모 · 지금 의료 물자 0개 — 붕대·구급 키트·소독제 같은 의료 물자는 수색과 조우 보상에서 얻습니다.";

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
  return strainDisplayName(choiceRecordText(entry)).replace(/^선택 결과 - /u, "결과 · ").replace(/챕터 정산/gu, "장 정산").replace(/ \/ 얻은 것: /gu, " · 얻은 것 ").replace(/ \/ 위험: /gu, " · 위험 ");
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
  const { currentChapterId, currentNodeId, stats, inventory, day, timeBlock, elapsedHours, survivalLog, pendingDeadlineEvent, restAtSafehouse, setScreen } = useGameStore();
  const chapter = contentLoader.getChapter(currentChapterId ?? "");
  const node = chapter?.nodes.find((entry) => entry.node_id === currentNodeId);
  const pendingTravel = useGameStore((state) => state.pendingTravel);
  const goalId = useRouteGoal();
  const endingMatrix = useEndingMatrix();
  // The pending travel target belongs on this screen even when the node's event_ids omit it (WI-150).
  const pendingHereId = pendingTravel?.chapterId === currentChapterId && pendingTravel.targetNodeId === currentNodeId ? pendingTravel.eventId : null;
  const nodeEventIds = [...new Set([...(pendingHereId ? [pendingHereId] : []), ...(node?.event_ids ?? [])])];
  const nodeEvents = nodeEventIds.map((eventId) => chapter?.events.find((event) => event.event_id === eventId))
    .filter((event): event is NonNullable<typeof event> => Boolean(event && eventRunner.canOpenEvent(event.event_id)));
  // r125 review 44 (2026-10-03): 「기한 임박」 from eight hours left (was six), as on the map, HUD and choice cards.
  const runningDeadlines = getActiveDeadlines(useGameStore.getState(), currentChapterId);
  // The first-aid rest spends the weakest medical supply first (gameStore); say which one before it is spent.
  const medicalToUse = inventory
    .filter((entry) => entry.quantity > 0 && isMedicalSupply(contentLoader.getItem(entry.item_id)))
    .sort((left, right) => medicalStrength(getItemUseEffect(contentLoader.getItem(left.item_id))) - medicalStrength(getItemUseEffect(contentLoader.getItem(right.item_id))) || left.item_id.localeCompare(right.item_id))[0];
  const medicalToUseName = medicalToUse ? contentLoader.getItem(medicalToUse.item_id)?.name_ko ?? "의료 물자" : "의료 물자";
  const injury = Number(stats.injury ?? 0);
  const infection = Number(stats.infection ?? 0);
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
    availability.medical.allowed ? "응급 처치" : "",
    availability.overnight.allowed ? "하룻밤 쉼" : "",
  ].filter(Boolean));
  // Only when the missing supply is the blocker; a spent rest budget keeps its own reason.
  const medicalMissing = !medicalToUse && /의료/u.test(availability.medical.reason);
  const restRemaining = availability.short.remaining;
  const [armedRest, setArmedRest] = React.useState<RestOption["kind"] | null>(null);
  const restEffects = (option: RestOption) => restGains(option, stats).map(({ label, delta }) => `${label} ${delta > 0 ? "+" : ""}${delta}`).join(" · ");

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
  // r282: a rest that costs a deadline is asked about once more, like a rest that gives nothing. Every other rest is one press.
  const runRest = (kind: RestOption["kind"], ask: boolean) => {
    if (restInFlightRef.current || !availability[kind].allowed) return;
    restInFlightRef.current = true;
    window.setTimeout(() => { restInFlightRef.current = false; }, 600);
    if (ask && armedRest !== kind) {
      setArmedRest(kind);
      return;
    }
    setArmedRest(null);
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
  // r276: a clock is kept only when the hours left after the rest still cover the roads and scenes up to its own scene.
  const clocks = runningDeadlines.map((row) => ({ ...row, approach: chapter ? deadlineApproach(chapter, currentNodeId, useGameStore.getState(), row) : null }));
  // r298: the scene here a clock's way starts with. It leads even when the road is as quick (without it the player opened scenes the clock has no use for: CH03 rescue 11h -> 15h), and its line then says the hours stay the same. In the list under it only a scene that is needed or quicker is marked.
  const clockScenes = clocks.flatMap((row) => {
    const route = row.approach?.route;
    if (!chapter || !currentNodeId || !route?.firstEventId || row.approach?.late || route.stepNodeId !== currentNodeId) return [];
    const { saves } = deadlineSceneHere(chapter, currentNodeId, useGameStore.getState(), row, route, (nodeId) => requiredObjectivesClosedByMove(chapter, currentNodeId, nodeId, useGameStore.getState()));
    return [{ row, eventId: route.firstEventId, needed: saves === null || saves > 0, why: deadlineSceneWhy(row.deadline.label, route, saves) }];
  });
  const nearestDeadline = clocks[0];
  const missesAfter = (row: (typeof clocks)[number], hours: number) => row.hoursLeft - hours <= Number(row.approach?.route?.hours ?? 0);
  const restMissesDeadline = ({ hours }: RestOption) => clocks.some((row) => row.hoursLeft <= hours || (!row.approach?.late && missesAfter(row, hours)));
  const restDeadlineNote = ({ kind, hours }: RestOption) => {
    if (!runningDeadlines.length || !availability[kind].allowed) return null;
    const passed = runningDeadlines.filter((row) => row.hoursLeft <= hours);
    const state = useGameStore.getState();
    const deadlineFlags = { ...state.deadlineFlags };
    for (const { deadline } of passed) deadlineFlags[deadline.questId] = "expired";
    const closed = chapter && passed.length ? expiryClosedKeyEvents(chapter, { ...state, deadlineFlags }) : null;
    const labels = passed.map((row) => row.deadline.label);
    const tooLate = clocks.filter((row) => row.hoursLeft > hours && !row.approach?.late && missesAfter(row, hours)).map((row) => row.deadline.label);
    const lost = closed && chapter ? chapter.events.filter((event) => {
      const why = closed.get(event.event_id);
      return why && labels.includes(why.label);
    }).map((event) => `「${event.title}」`) : [];
    return <small className={`rest-deadline-line${passed.length || tooLate.length ? " is-over" : ""}`} data-rest-deadline={kind}>
      {passed.length ? `휴식하면 기한 실패 · ${labels.join(" · ")}` : tooLate.length ? `쉬고 나면 「${tooLate.join("」·「")}」 기한에 못 닿음` : `휴식하면 기한 ${Number((runningDeadlines[0].hoursLeft - hours).toFixed(1))}시간 남음`}
      {lost.length ? ` · 핵심 사건 ${lost.join("·")} 닫힘` : ""}
    </small>;
  };
  // r150: an event of a running deadline quest (its entry or completion event) is listed above the rest cards, not under them (CH04 hub: the vendor meeting sat under three rest cards).
  const deadlineOfEvent = (eventId: string) => runningDeadlines.find((row) => (chapter?.quest_tracks ?? []).some((quest) => quest.quest_track_id === row.deadline.questId && (quest.entry_event_id === eventId || quest.completion_event_id === eventId)))
    // r276: also the scene here that leads on to a deadline's own scene (PG-06: nothing in the server hall opens the relay).
    ?? clockScenes.find((scene) => scene.needed && scene.eventId === eventId)?.row ?? null;
  const requiredIds = chapter ? requiredObjectiveEventIdsAt(chapter, currentNodeId, useGameStore.getState(), (id) => eventRunner.canOpenEvent(id)) : [];
  // r297: the scenes here that move the aimed path, by the map's own reading (goalNextStep). They lead only when the map would let the path lead: no deadline and no required goal goes first.
  const routeStep = chapter && goalId && chapter.chapter_id !== "CH01" ? goalNextStep(endingMatrix, goalId, { stats, flags: useGameStore.getState().flags, inventory }, goalPlaceOf(useGameStore.getState())) : null;
  const eventRows = nodeEvents.map((event) => ({
    event, row: deadlineOfEvent(event.event_id), required: requiredIds.includes(event.event_id), route: Boolean(routeStep?.hereEventIds.includes(event.event_id)),
  }));
  const routeWord = routeStep?.unlocks ? "노리는 길 준비" : "노리는 길";
  const otherFirst = () => {
    const state = useGameStore.getState();
    const goalStep = requiredGoalStep(chapter!, currentNodeId, state, (id) => eventRunner.canOpenEvent(id), pendingTravel?.chapterId === currentChapterId ? pendingTravel?.targetNodeId : null);
    return Boolean(goalStep || deadlineLeadStep(chapter!, currentNodeId, state, runningDeadlines, (nodeId) => requiredObjectivesClosedByMove(chapter!, currentNodeId, nodeId, state)));
  };
  const routeRow = eventRows.some(({ route }) => route) && !otherFirst() ? eventRows.find(({ event }) => event.event_id === routeStep?.hereEventIds.find((id) => eventRows.some((entry) => entry.event.event_id === id))) : undefined;
  // r281 (r280 eval C): every scene had the same filled button. One scene leads: the running deadline's, then a required goal's, then the aimed path's, then the travel target. The rest are a plain list under it.
  const lead = eventRows.find(({ event }) => clockScenes.some((scene) => scene.eventId === event.event_id))
    ?? eventRows.find(({ row }) => row) ?? eventRows.find(({ required }) => required) ?? routeRow ?? eventRows.find(({ event }) => event.event_id === pendingTargetEventId) ?? null;
  const otherRows = eventRows.filter((entry) => entry !== lead);
  /** The clock the leading scene belongs to: its line stands on the scene, not once more above it. */
  const leadScene = lead ? clockScenes.find((scene) => scene.eventId === lead.event.event_id) ?? null : null;
  const leadClock = lead ? leadScene?.row ?? clocks.find((row) => row.deadline.questId === lead.row?.deadline.questId) ?? null : null;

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
          <div className="status-chip tactical-frame" style={{ background: "rgba(156, 207, 214, 0.12)", border: "none" }}>D{day} · {timeBlock} · 누적 {elapsedHours}시간</div>
        </header>
        {recoveryWarning ? <p className="safehouse-recovery-warning" data-safehouse-recovery-warning="true" role="note" style={{ margin: "12px 0 0", color: "var(--primary-color)", fontSize: "0.9rem", lineHeight: 1.6 }}>{recoveryWarning}</p> : null}
        {nearestDeadline && nearestDeadline !== leadClock ? (
          // r276: one line for the clock. What each rest leaves of it is on the rest card itself.
          <p className="safehouse-deadline-hint" data-safehouse-deadline-hint="true" style={{ margin: "12px 0 0", color: nearestDeadline.hoursLeft <= 8 ? "#ffb0a8" : "var(--gold-color)", fontSize: "0.9rem", lineHeight: 1.6 }}>
            가장 급한 기한 · {nearestDeadline.deadline.label} {deadlineClockText(nearestDeadline.hoursLeft, nearestDeadline.approach)}
          </p>
        ) : null}

        <div className="result-stats" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "12px", marginTop: "28px" }}>
          <div className="tactical-frame" style={{ border: "none", background: "rgba(255,255,255,0.03)" }}><span className="eyebrow">부상</span><strong>{injury}%</strong></div>
          <div className="tactical-frame" style={{ border: "none", background: "rgba(255,255,255,0.03)" }}><span className="eyebrow">감염 위험</span><strong>{infection}%</strong></div>
          <div className="tactical-frame" style={{ border: "none", background: "rgba(255,255,255,0.03)" }}><span className="eyebrow">기력</span><strong>{stamina}%</strong></div>
          <div className="tactical-frame" style={{ border: "none", background: "rgba(255,255,255,0.03)" }}><span className="eyebrow">판단력</span><strong>{mental}%</strong></div>
        </div>

        <div className="status-chip tactical-frame" style={{ marginTop: "16px", background: restRemaining > 0 && !pendingDeadlineEvent ? "rgba(156, 207, 214, 0.12)" : "rgba(227,75,75,0.10)" }}>이 장의 휴식: {restRemaining}/{SAFEHOUSE_REST_BUDGET_MAX}</div>

        {lead ? (
          <section className="safehouse-deadline-actions tactical-frame" data-safehouse-deadline-actions="true" aria-label="먼저 할 사건">
            <div className="safehouse-deadline-action">
              <small className="safehouse-deadline-action-note">
                {lead.required ? "필수 목표" : lead.row || leadScene ? "기한 의뢰" : lead === routeRow ? routeWord : "이동 목표"}
                {leadClock ? ` · ${leadScene?.why ?? leadClock.deadline.label} · ${deadlineClockText(leadClock.hoursLeft, leadClock.approach)}` : ""}
              </small>
              <button className="primary-action tactical-frame" type="button" data-safehouse-event-id={lead.event.event_id} data-deadline-event={lead.row?.deadline.questId} data-pending-travel-target={lead.event.event_id === pendingTargetEventId ? "true" : undefined} onClick={() => enterEvent(lead.event.event_id)}>{lead.event.title}</button>
            </div>
          </section>
        ) : null}
        {otherRows.length > 0 ? (
          <section className="safehouse-other-events" aria-labelledby="safehouse-other-events-title">
            <h2 id="safehouse-other-events-title">{lead ? "그 밖의 사건" : "이곳의 사건"}</h2>
            <ul>{otherRows.map(({ event, row, required, route }) => <li key={event.event_id}><button className="secondary-action tactical-frame" type="button" data-safehouse-event-id={event.event_id} data-deadline-event={row?.deadline.questId} data-pending-travel-target={event.event_id === pendingTargetEventId ? "true" : undefined} onClick={() => enterEvent(event.event_id)}>{event.title}<small>{required ? "필수 목표" : row ? "기한 의뢰" : route ? routeWord : goalId && event.event_id === pendingTargetEventId ? "이동 목표" : "선택"}</small></button></li>)}</ul>
          </section>
        ) : null}
        <div className="choice-list" style={{ marginTop: "28px", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
          {REST_OPTIONS.map((option) => {
            const { kind, label, hours } = option;
            const { allowed, reason } = availability[kind];
            const effects = restEffects(option);
            const misses = allowed && restMissesDeadline(option);
            const confirm = allowed && (!effects || misses) && armedRest === kind;
            return (
              <button key={kind} className={`choice-card tactical-frame ${allowed ? "is-available" : "is-unavailable"}`} type="button"
                onClick={() => runRest(kind, !effects || misses)} disabled={!allowed} onBlur={() => setArmedRest(null)}>
                <span>{label}</span>
                {allowed ? (
                  <>
                    <small className="rest-effect-line" data-rest-effect={kind}>{effects || "지금은 회복되는 수치가 없습니다."}</small>
                    <small>{hours}시간 · 휴식 1회{kind === "medical" ? ` · ${medicalToUseName} 1개` : ""} 소모</small>
                    {!effects ? <small className="rest-deadline-line is-over" aria-live="polite">{confirm ? "한 번 더 누르면 시간을 보냅니다." : "회복 없이 시간을 보내시겠습니까?"}</small> : null}
                    {restDeadlineNote(option)}
                    {effects && confirm ? <small className="rest-deadline-line is-over" role="status" data-rest-ask={kind}>한 번 더 누르면 기한을 포기하고 쉽니다.</small> : null}
                  </>
                ) : <small>{kind === "medical" && medicalMissing ? MEDICAL_MISSING_NOTE : reason}</small>}
              </button>
            );
          })}
        </div>

        <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", marginTop: "24px" }}>
          <button className="secondary-action tactical-frame" type="button" onClick={() => setScreen("CHAPTER_MAP")}>지도로 나가기</button>
        </div>

        <section className="objective-panel tactical-frame" style={{ marginTop: "24px", border: "none", background: "rgba(0,0,0,0.28)" }}>
          <p className="panel-label">최근 생존 기록</p>
          <ul style={{ margin: "10px 0 0", paddingLeft: "18px", color: "var(--text-muted)", lineHeight: 1.7 }}>{survivalLog.filter((entry) => !/\(\+0시간\)$/u.test(entry)).slice(-5).map((entry, index) => <li key={`${entry}-${index}`}>{safehouseLogLine(entry)}</li>)}</ul>
        </section>
      </section>
    </main>
  );
};
