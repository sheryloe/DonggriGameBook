import React from "react";
import { useGameStore } from "../store/gameStore";
import { contentLoader } from "../loaders/contentLoader";
import { AXIS_VS_STAT_LONG, AXIS_VS_STAT_SHORT, chapterLabel, STAT_CAUSE_EXAMPLES } from "../utils/koreanLabels";
import { getActiveDeadlines, getItemUseEffect, isRestEligibleNode } from "../utils/survival";
import { itemUseHelpsNow } from "../utils/itemUseAvailability";
import { getSafehouseRestAvailability } from "../utils/safehouseRest";
import { NOISE_ODDS_CAP_AT, noiseInjuryFactor } from "../utils/encounterResolver";

function clampPercent(value: number, max: number): number {
  if (!max) return 0;
  return Math.max(0, Math.min(100, (value / max) * 100));
}

/** r258 (r257 eval B 1·2): what noise and 판단력 really cost, in one place for the HUD, 내 정보 and the chapter result. Engine/data facts: the odds term stops at -16%p from noise 96 (encounterResolver.resolvePatternChance);
 *  past 96 a failed card's injury grows 0.4% per point up to +40% (noiseInjuryFactor); chapter data holds 「noise<140」 (13 choices) and 「mental>=5」 (25 choices) as choice conditions (EventScreen.statThresholdHint draws them);
 *  rest -4/-15 noise, +8/+28 판단력 (gameStore safehouse rest), first arrival at a safehouse -15 noise (eventRunner.stabilizeOnFirstArrival). Nothing here changes a number. */
export const NOISE_CHOICE_LOCK_AT = 140;
export const MENTAL_CHOICE_MIN = 5;
export function noiseRuleFacts(noise: number): { points: number; atLimit: boolean; injuryStarted: boolean; extraInjuryPct: number; locksChoices: boolean } {
  const value = Math.max(0, Number(noise) || 0);
  // extraInjuryPct is the factor the engine multiplies a failed card's injury by (noiseInjuryFactor), to one decimal: 97 is +0.4%, 140 is +17.6%. It is not a rounded injury amount (the engine rounds the injury and subtracts armor afterwards).
  return { points: Math.min(16, Math.floor(value / 6)), atLimit: value >= NOISE_ODDS_CAP_AT, injuryStarted: value > NOISE_ODDS_CAP_AT, extraInjuryPct: Math.round((noiseInjuryFactor(value) - 1) * 1000) / 10, locksChoices: value >= NOISE_CHOICE_LOCK_AT };
}
/** r258 boundary: at exactly 96 only the odds term is at its limit and the injury factor has not started; from 97 it is +0.4% and rises 0.4% per point. One sentence for the HUD, 내 정보 and the result so no surface rounds 97 to 0%. */
export function noiseInjuryClause(noise: number): string {
  const facts = noiseRuleFacts(noise);
  if (facts.injuryStarted) return `96을 넘어 실패한 대응의 부상 계수가 +${facts.extraInjuryPct}% 커져 있습니다(반올림·방어 장비 적용 전 계수).`;
  if (facts.atLimit) return "정확히 96이라 성공률 감점만 한도에 닿았고, 실패한 대응의 부상 가중은 96을 넘는 소음 1마다 시작합니다.";
  return "96을 넘으면 실패한 대응의 부상 계수가 소음 1마다 0.4%씩(최대 +40%) 커집니다.";
}
export const NOISE_RULE_LINES = {
  odds: "소음 6마다 교전 성공률 −1%p, 96에서 −16%p로 멈춥니다(성공률만 해당).",
  injury: "96을 넘으면 실패한 대응의 부상이 소음 1마다 0.4%씩(최대 +40%) 커집니다.",
  lock: `소음 ${NOISE_CHOICE_LOCK_AT} 이상이면 「소음 ${NOISE_CHOICE_LOCK_AT} 미만」 선택지가 잠깁니다.`,
  lower: "소음은 다음 장에도 이어집니다. 소음 감소가 표시된 은신 카드로 성공하거나 은신처에서 줄일 수 있습니다(첫 도착 −15, 짧은 휴식 −4, 하룻밤 −15).",
} as const;
export const MENTAL_RULE_LINES = {
  lock: `판단력 ${MENTAL_CHOICE_MIN} 미만이면 「판단력 ${MENTAL_CHOICE_MIN} 이상」 선택지가 잠깁니다.`,
  change: "실패한 대응·일부 선택으로 깎이고 은신처 휴식(+8, 하룻밤 +28)·회복 물자로 오릅니다.",
} as const;

/** r234 (rubric 10/27): 「경로 축은 결말이 읽는 값, 부상·감염 위험·오염·시간은 따로 움직이는 수치」 in one note, shown where something has just been opened (the folded phone HUD, the map's rule fold). Long the first time this browser shows it,
 *  short after. Read once on mount; written after the first commit (a render-time write is read back by StrictMode's second render and drops the long text). Nothing is stored in the save. */
const AXIS_STAT_NOTE_KEY = "donggri-part1-axis-stat-note-v1";
// r246 (USER-20261206-P1-R246-FOLD-LINES, r245 report ⑥-5): the opened phone HUD was 260px of a 640px window at 320 (the three examples are 66px of it). The examples are drawn the first two times this browser opens the HUD;
// after that the HUD's top row carries a 「예 보기 ▾」 button beside 「상태 접기 ▴」 and the examples are drawn when it is pressed. Counted with r165's first-visits function as r244 left it (BattleScreen.tsx / ChapterMapScreen.tsx:
// the initialiser only reads, the counter is raised once after the note is on the page); a note without a key (the map's rule fold) always draws them and counts nothing. This browser only, nothing in the save.
const HUD_EXAMPLES_VISITS_KEY = "donggri-part1-hud-examples-v1";
const HUD_EXAMPLES_VISITS = 2;
function useFirstVisitsNote(key: string | null, times: number): boolean {
  const [show] = React.useState(() => {
    if (!key) return true;
    try { return (Number(localStorage.getItem(key) ?? "0") || 0) < times; } catch { return false; }
  });
  const countedRef = React.useRef(false);
  React.useEffect(() => {
    if (!key || countedRef.current) return;
    countedRef.current = true;
    try { localStorage.setItem(key, String((Number(localStorage.getItem(key) ?? "0") || 0) + 1)); } catch { /* storage blocked: the examples were folded too */ }
  }, [key]);
  return show;
}
export const AxisStatNote: React.FC<{ className?: string; dataName: string; reopened?: boolean; examplesVisitsKey?: string; examplesOpen?: boolean; examplesId?: string; onExamplesFolded?: (folded: boolean) => void }> = ({ className, dataName, reopened, examplesVisitsKey, examplesOpen, examplesId, onExamplesFolded }) => {
  const [firstTime] = React.useState(() => { try { return localStorage.getItem(AXIS_STAT_NOTE_KEY) !== "1"; } catch { return true; } });
  React.useEffect(() => { if (firstTime) { try { localStorage.setItem(AXIS_STAT_NOTE_KEY, "1"); } catch { /* the long text just shows again next time */ } } }, [firstTime]);
  const examplesFirstVisits = useFirstVisitsNote(examplesVisitsKey ?? null, HUD_EXAMPLES_VISITS);
  React.useLayoutEffect(() => {
    if (!onExamplesFolded) return undefined;
    onExamplesFolded(!examplesFirstVisits);
    return () => onExamplesFolded(false);
  }, [examplesFirstVisits, onExamplesFolded]);
  const long = firstTime && !reopened;
  return <p id={examplesId} className={className} role="note" {...{ [dataName]: long ? "long" : "short" }}>{long ? AXIS_VS_STAT_LONG : AXIS_VS_STAT_SHORT}{examplesFirstVisits || examplesOpen ? <span className="axis-stat-examples" data-part1-stat-examples="true">{` ${STAT_CAUSE_EXAMPLES}`}</span> : null}</p>;
};

const DANGER_ACKED = new Set<string>();

export const HUD: React.FC = () => {
  const store = useGameStore();
  const { stats, currentChapterId, currentNodeId, currentScreenId, day, timeBlock, inventory, toggleInventory, toggleStats } = store;

  const [, setDangerAck] = React.useState(0);
  // r230 (rubric 26): on a phone's event screen the two-row bar (116px) is one line of numbers; one tap opens the full bar. The tap target is the line itself,
  // and the numbers that turn red (부상·감염 위험·소음 above 70, a clock under 8 hours) stay red in it.
  const [foldOpen, setFoldOpen] = React.useState(false);
  // r246: from the third opening on the examples of the note are behind 「예 보기 ▾」 (AxisStatNote says so once it is on the page); closing the HUD folds them again.
  const [examplesFolded, setExamplesFolded] = React.useState(false);
  const [examplesOpen, setExamplesOpen] = React.useState(false);
  React.useEffect(() => { if (!foldOpen) setExamplesOpen(false); }, [foldOpen]);
  const [narrowPhone, setNarrowPhone] = React.useState(() => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(max-width: 399px)").matches);
  React.useEffect(() => {
    if (typeof window.matchMedia !== "function") return undefined;
    const query = window.matchMedia("(max-width: 399px)");
    const onChange = () => setNarrowPhone(query.matches);
    onChange();
    query.addEventListener?.("change", onChange);
    return () => query.removeEventListener?.("change", onChange);
  }, []);
  React.useEffect(() => { setFoldOpen(false); }, [store.currentEventId]);
  const hudHidden = currentScreenId === "PROLOGUE" || currentScreenId === "BATTLE" || currentScreenId === "RESULT" || currentScreenId === "BRIEFING" || currentScreenId === "FAILURE";
  // r249 (audio follow-up): the open 설정/오디오 panel is fixed at the HUD's bottom edge (ending-safehouse-polish.css data-docked="hud"), but --hud-height is a fixed number (116px on a phone) while the
  // opened phone HUD is 210-365px, so the HUD stood over the whole panel (the 끄기 buttons could not be pressed). The real height is published here for chrome-polish.css; nothing else reads it.
  const hudRef = React.useRef<HTMLElement | null>(null);
  React.useEffect(() => {
    const root = document.documentElement;
    const el = hudRef.current;
    if (hudHidden || !el) { root.style.removeProperty("--hud-live-height"); return undefined; }
    const write = () => root.style.setProperty("--hud-live-height", `${Math.ceil(el.getBoundingClientRect().height)}px`);
    write();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", write);
      return () => { window.removeEventListener("resize", write); root.style.removeProperty("--hud-live-height"); };
    }
    const observer = new ResizeObserver(write);
    observer.observe(el);
    return () => { observer.disconnect(); root.style.removeProperty("--hud-live-height"); };
  }, [hudHidden]);
  if (hudHidden) return null;

  const chapter = contentLoader.getChapter(currentChapterId ?? "");
  const node = chapter?.nodes.find((entry) => entry.node_id === currentNodeId);
  // Only this chapter's clocks: getDeadlineUrgency has no chapter filter, the map's node warnings do.
  const activeDeadlines = getActiveDeadlines(store, currentChapterId);
  // r125 review 44 (2026-10-03): 「임박」 from eight hours left (was six), the same line the map and choice cards use.
  const urgentDeadline = activeDeadlines.find((row) => row.hoursLeft <= 8) ?? null;
  const nearestDeadline = urgentDeadline ? null : activeDeadlines[0] ?? null;
  // r124 review 61/45 (2026-10-03): on a phone the chip ends in an ellipsis, so the hours lead and the quest name follows
  // (the urgent chip used to read 「편집실 잔류자 구조 신호 · 4시간 남음」 and lost the hours first).
  const urgentDeadlineText = urgentDeadline ? `기한 ${urgentDeadline.hoursLeft}시간 남음 · ${urgentDeadline.deadline.label}` : null;
  const calmDeadlineText = nearestDeadline ? `기한 ${nearestDeadline.hoursLeft}시간 · ${nearestDeadline.deadline.label}` : null;
  // r128 review bug 3 (2026-10-11): on phones the chip ended in 「기한 5…」; a short form keeps the number visible there.
  const urgentDeadlineShort = urgentDeadline ? `기한 ${urgentDeadline.hoursLeft}시간` : null;
  const calmDeadlineShort = nearestDeadline ? `기한 ${nearestDeadline.hoursLeft}시간` : null;
  // r219 (rubric 2/15): which place the clock belongs to — the map node that holds the quest's completion event (data, not a name list).
  // The full line is also the tooltip, so a long name that the chip cuts off is still readable there.
  const deadlinePlace = (row: { deadline: { completionEventId: string } } | null): string | null => {
    if (!row) return null;
    const placeId = chapter?.events.find((entry) => entry.event_id === row.deadline.completionEventId)?.node_id ?? null;
    return chapter?.nodes.find((entry) => entry.node_id === placeId)?.name ?? null;
  };
  // The chip is two lines tall and narrow, so it carries a short form of the place name (first word; two words when the first is a code like 「B2」 or under three letters); the whole name stays in the tooltip and the aria-label.
  const shortPlace = (name: string | null): string | null => {
    if (!name) return null;
    const words = name.trim().split(/\s+/u);
    if (name.trim().length <= 6) return name.trim();
    return words[0].length >= 3 && !/\d/u.test(words[0]) ? words[0] : words.slice(0, 2).join(" ");
  };
  const urgentPlace = deadlinePlace(urgentDeadline);
  const calmPlace = deadlinePlace(nearestDeadline);
  const injury = Number(stats.injury ?? 0);
  const maxInjury = Number(stats.maxInjury ?? 100);
  const infection = Number(stats.infection ?? stats.contamination ?? 0);
  const maxInfection = Number(stats.maxInfection ?? 100);
  const noise = Number(stats.noise ?? 0);
  const contamination = Math.round(Number(stats.contamination ?? 0));
  const stamina = Number(stats.stamina ?? 0);
  const maxStamina = Number(stats.maxStamina ?? 100);
  const isHighInjury = injury > 70;
  const isHighNoise = noise > 70;
  const isHighInfection = infection > 70;
  // Gamer review 51: rest/heal chips only matter where the player can act on them (map, safehouse); events keep the bar to vitals + clock.
  const showActionChips = currentScreenId === "CHAPTER_MAP" || currentScreenId === "SAFEHOUSE";
  const canRest = showActionChips && isRestEligibleNode(currentChapterId, node)
    && getSafehouseRestAvailability("short", useGameStore.getState(), (itemId) => contentLoader.getItem(itemId)).allowed;
  // Gamer review 61: only offer 치료 while something in the bag can still change a number — otherwise the chip leads to a dead button.
  const canHeal = showActionChips && inventory.some((item) => {
    const effect = getItemUseEffect(contentLoader.getItem(item.item_id));
    return Boolean(effect) && itemUseHelpsNow(stats, effect!, true);
  });
  // r149 (row 30): the chapter's repeat-search budget is always on the bar where the player can spend it (map, safehouse).
  const fieldActionsMax = Math.max(0, Math.floor(Number(chapter?.field_action_budget) || 0));
  const fieldActionsLeft = Math.min(fieldActionsMax, Math.max(0, Math.floor(Number(store.fieldActionBudget) || 0)));
  const hasFieldActions = showActionChips && fieldActionsMax > 0;
  // r185 (row 51): 추가 탐색 · 휴식 · 치료 used to be three chips; they are one 「할 수 있는 일」 chip so the bar shows six kinds
  // (부상·기력, 소음, 감염 위험·오염, 시간, 기한, 할 수 있는 일) and the deadline chip keeps the width (row 45).
  const actionParts = [
    hasFieldActions ? { text: `탐색 ${fieldActionsLeft}/${fieldActionsMax}`, title: `추가 탐색 ${fieldActionsLeft}회 남음 (이 장 ${fieldActionsMax}회) — 수색을 마친 구역을 다시 뒤지는 횟수` } : null,
    canRest ? { text: "휴식", title: "휴식 가능" } : null,
    canHeal ? { text: "치료", title: "치료 가능" } : null,
  ].filter((part): part is { text: string; title: string } => part !== null);
  const actionChipText = actionParts.map((part) => part.text).join(" · ");
  const actionChipTitle = `지금 할 수 있는 일: ${actionParts.map((part) => part.title).join(" · ")}`;
  const showNoise = noise > 0 || isHighNoise;
  // r267: the gauge runs to 200 (gameStore clamp), so the number is drawn against it; 부상 and 감염 위험 run to 100%.
  const maxNoise = Number(stats.maxNoise ?? 200);
  // r219 (rubric 27): the engine takes 1%p off a fight's success chance per 6 noise and stops at 16%p (noise 96, encounterResolver.resolvePatternChance);
  // the number keeps rising after that, so the chip says what it costs now and that the cost is at its limit.
  const { points: noisePenaltyPoints, atLimit: noiseAtLimit, injuryStarted: noiseInjuryStarted, extraInjuryPct: noiseExtraInjuryPct, locksChoices: noiseLocksChoices } = noiseRuleFacts(noise);
  // r258: 판단력 is on the bar from the first point it drops (the lock is at MENTAL_CHOICE_MIN); red when one more bad card could cross it.
  const mental = Math.round(Number(stats.mental ?? 0));
  const maxMental = Number(stats.maxMental ?? 100);
  const showMental = mental < maxMental;
  const isLowMental = mental <= MENTAL_CHOICE_MIN + 10;
  const mentalTitle = `판단력 ${mental}/${maxMental} — ${MENTAL_RULE_LINES.lock} ${MENTAL_RULE_LINES.change}`;
  const noiseTitle = `${NOISE_RULE_LINES.odds} ${noiseInjuryClause(noise)}${NOISE_RULE_LINES.lock} 눌러서 규칙 보기`;
  const showPressureNote = noiseAtLimit || mental <= MENTAL_CHOICE_MIN + 15;
  const showContamination = contamination > 0;
  const isHighContamination = contamination > 70;
  const showInfection = infection > 0 || isHighInfection;
  // Gamer review 51/36: stamina is spent by encounter actions and bought back by rest, so it belongs next to the other vitals.
  const showStamina = stamina < maxStamina;
  const isLowStamina = stamina <= Math.max(10, maxStamina * 0.25);

  // Gamer review 10: the first death came without a word about how close it was. The first time 부상 or 감염 위험 crosses
  // 70% in this session, one plain line says what 100% means and how to bring it down; it stays until acknowledged.
  const foldable = narrowPhone && currentScreenId === "EVENT";
  const folded = foldable && !foldOpen;
  const foldClock = `D${day} · ${timeBlock}`;
  const foldDeadline = urgentDeadline ? `기한 ${urgentDeadline.hoursLeft}시간` : nearestDeadline ? `기한 ${nearestDeadline.hoursLeft}시간` : null;
  const dangerAxis = injury >= 70 && !DANGER_ACKED.has("injury") ? "injury" : infection >= 70 && !DANGER_ACKED.has("infection") ? "infection" : null;
  const dangerNotice = dangerAxis ? (
    <div className="hud-danger-notice tactical-frame" role="alert" data-hud-danger={dangerAxis}>
      <span>{dangerAxis === "injury"
        ? `부상 ${injury}% — 100%가 되면 이 기록이 끝납니다. 보관함의 의료품을 확인하세요. 갈 수 있는 은신처가 있으면 응급 처치도 가능합니다.`
        : `감염 위험 ${infection}% — 100%가 되면 감염으로 기록이 끝납니다. 오염 구간을 피하고 소독·의료품이나 휴식으로 낮추세요.`}</span>
      <button type="button" onClick={() => { DANGER_ACKED.add(dangerAxis); setDangerAck((value) => value + 1); }}>확인</button>
    </div>
  ) : null;

  return (
    <>
    <header ref={hudRef} className={`hud-container ${isHighInjury || isHighInfection ? "warning-pulse" : ""}`} data-hud-fold={foldable ? (folded ? "folded" : "open") : undefined} data-hud-examples={foldable && !folded && examplesFolded ? (examplesOpen ? "open" : "folded") : undefined} style={{ zIndex: 1000 }}>
      {foldable ? (
        <button type="button" className="hud-fold-summary tactical-frame" data-hud-fold-toggle="true" aria-expanded={!folded} onClick={() => setFoldOpen((value) => !value)}>
          {folded ? (
            <>
              <span className="hud-fold-lines">
              <span className="hud-fold-vitals">
                <span className="hud-fold-token" data-hud-fold-danger={isHighInjury ? "true" : undefined}>부상 {injury}%</span>
                {showInfection ? <span className="hud-fold-token" data-hud-fold-danger={isHighInfection ? "true" : undefined}>감염 위험 {Math.round(clampPercent(infection, maxInfection))}%</span> : null}
                {showNoise ? <span className="hud-fold-token" data-hud-fold-danger={isHighNoise ? "true" : undefined}>소음 {noise}/{maxNoise}{noisePenaltyPoints > 0 ? ` (성공 −${noisePenaltyPoints}%p${noiseAtLimit ? " 최대" : ""})` : ""}</span> : null}
                {showStamina ? <span className="hud-fold-token" data-hud-fold-danger={isLowStamina ? "true" : undefined}>기력 {Math.floor(stamina)}</span> : null}
                {showMental && isLowMental ? <span className="hud-fold-token" data-hud-fold-danger="true" data-hud-fold-mental="true">판단력 {mental}</span> : null}
              </span>
              <span className="hud-fold-clock">
                <span className="hud-fold-token">{foldClock}</span>
                {foldDeadline ? <span className="hud-fold-token" data-hud-fold-danger={urgentDeadline ? "true" : undefined}>{foldDeadline}</span> : null}
                <span className="hud-fold-caret" aria-hidden="true">▾</span>
              </span>
              </span>
            </>
          ) : <span className="hud-fold-close">상태 접기 ▴</span>}
          <span className="sr-only">{folded ? "— 눌러서 보관함·내 정보까지 펼치기" : ""}</span>
        </button>
      ) : null}
      <div className="hud-status-group" style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
        <button className="hud-stat-card tactical-frame" type="button" onClick={toggleStats} style={{ border: "none", background: "rgba(255,255,255,0.02)", width: "170px", padding: "12px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
            <span className="hud-stat-label" title="조우 실패와 강행으로 쌓입니다. 100%면 기록이 끝나고, 60%가 넘으면 조우가 더 위험해집니다.">부상</span>
            <span className="hud-stat-value" style={{ color: isHighInjury ? "var(--primary-color)" : "inherit" }}>{injury}%</span>
          </div>
          <span className="stat-bar-container" aria-hidden="true" role="progressbar" aria-label="부상" aria-valuemin={0} aria-valuemax={maxInjury} aria-valuenow={injury} style={{ height: "4px", background: "rgba(255,255,255,0.05)" }}>
            <span className="stat-bar-fill" style={{ width: `${clampPercent(injury, maxInjury)}%`, background: isHighInjury ? "var(--primary-color)" : "var(--gold-color)", boxShadow: isHighInjury ? "0 0 10px var(--primary-color)" : "none" }} />
          </span>
          {/* r185 (row 51): 기력 is the second line of the body card (it was its own card) — same data-hud-stamina states as before. */}
          {/* r258: 판단력 shares the 기력 line (one row, the card keeps its height) from the first point it drops; the lock rule is its tooltip and the screen-reader name. */}
          {showStamina ? <span className={`hud-stat-sub ${stamina <= 0 ? "flicker-anim" : ""}`} data-hud-stamina={stamina <= 0 ? "exhausted" : isLowStamina ? "low" : "ok"} title={`기력: 교전에서 대응을 고를 때 쓰고 은신처 휴식으로 회복합니다. 0이면 탈진 — 성공률 −10%p, 기력이 드는 카드 잠김.${showMental ? ` ${mentalTitle}` : ""}`} style={{ color: isLowStamina ? "var(--primary-color)" : undefined }}>기력 {Math.floor(stamina)}{showMental ? <span className="hud-stat-mental" data-hud-mental={isLowMental ? "low" : "ok"} style={{ color: isLowMental ? "var(--primary-color)" : undefined }}><span className="hud-stat-sep" aria-hidden="true">{" · "}</span>{`판단력 ${mental}`}</span> : null}</span> : showMental ? <span className="hud-stat-sub" data-hud-mental={isLowMental ? "low" : "ok"} title={mentalTitle} style={{ color: isLowMental ? "var(--primary-color)" : undefined }}>판단력 {mental}</span> : null}
        </button>

        <div className="hud-mini-stats" style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          {showNoise ? (
            <button type="button" className={`hud-mini-card tactical-frame ${isHighNoise ? "flicker-anim" : ""}`} onClick={toggleStats}  data-hud-explain="noise" data-hud-noise-limit={noiseAtLimit ? "true" : undefined} style={{ padding: "10px 14px", background: "rgba(255,255,255,0.02)", border: "none", minWidth: "76px", textAlign: "center", color: isHighNoise ? "var(--primary-color)" : "inherit" }}>
              <div className="hud-mini-label" title={noiseTitle}>소음</div>
              <div className="hud-mini-value">{noise}<small className="hud-noise-scale" style={{ fontSize: "0.72em", fontWeight: 400, opacity: 0.75 }}>/{maxNoise}</small></div>
              {/* r250 (hud-a11y): 「성공」 in front of 「−N%p」 says what the number is the cost of; chrome-polish.css draws it from 331px up (stacked under the value at 360-399px, on its own line above 「−N%p」 at 331-359px); 330px and narrower and large text keep 「−N%p」 alone, the examples of the opened phone HUD say it too (STAT_CAUSE_EXAMPLES). aria-hidden like the line, the sr-only sentence below carries the meaning. */}
              {noisePenaltyPoints > 0 ? <div className="hud-mini-sub" aria-hidden="true" data-hud-explain="noise-penalty" style={{ color: noiseAtLimit ? "var(--primary-color)" : undefined }}><span className="hud-mini-sub-lead" data-hud-explain="noise-effect">성공</span>{`−${noisePenaltyPoints}%p`}</div> : null}
              <span className="sr-only">{`${noisePenaltyPoints > 0 ? `교전 성공률 ${noisePenaltyPoints}%p 감소${noiseAtLimit ? `(성공률 감소는 96에서 한도${noiseInjuryStarted ? `, 실패한 대응의 부상 계수 +${noiseExtraInjuryPct}%` : ", 부상 가중은 96을 넘으면 시작"}${noiseLocksChoices ? `, 소음 ${NOISE_CHOICE_LOCK_AT} 미만 선택지 잠김` : ""})` : ""} ` : ""}— 눌러서 규칙 보기`}</span>
            </button>
          ) : null}
          {showInfection || showContamination ? (
            <button type="button" className={`hud-mini-card tactical-frame ${isHighInfection ? "flicker-anim" : ""}`} onClick={toggleStats} data-hud-explain="infection" style={{ padding: "10px 14px", background: "rgba(255,255,255,0.02)", border: "none", minWidth: "76px", textAlign: "center", color: isHighInfection ? "var(--primary-color)" : "inherit" }}>
              <div className="hud-mini-label" title="이동·전투의 오염이 쌓여 오릅니다. 100%면 기록이 끝납니다. 은신처 응급 처치와 해독 물자로 내립니다. 눌러서 규칙 보기">감염 위험</div>
              <div className="hud-mini-value">{Math.round(clampPercent(infection, maxInfection))}%</div>
              <span className="sr-only">{`${showContamination ? `오염 ${contamination} ` : ""}— 눌러서 규칙 보기`}</span>
              {/* r222 (rubric 27): the chip carried two numbers (「감염 위험 9% · 오염 12」). It now reads one: 감염 위험 %. 오염 is the gauge on the bottom edge (its number is in the tooltip, the screen-reader name and 내 정보), so the player is not asked to tell two numbers apart in one chip. */}
              {/* r185 (row 51): 오염 is a gauge on the bottom edge of the card (no extra width or height); 100 is the scale of the stat. */}
              {showContamination ? <span className="hud-gauge" aria-hidden="true" role="progressbar" aria-label={`오염 ${contamination} — 오염이 오르면 그 4분의 1만큼 감염 위험도 오릅니다`} title={`오염 ${contamination} · 이동·전투에서 쌓입니다. 오염이 오르면 그 4분의 1만큼 감염 위험도 오릅니다(오염 +4 → 감염 위험 +1). 눌러서 규칙 보기`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, contamination)} data-hud-explain="contamination" data-hud-gauge="contamination"><span className="hud-gauge-fill" style={{ width: `${clampPercent(contamination, 100)}%`, background: isHighContamination ? "var(--primary-color)" : "var(--gold-color)" }} /></span> : null}
            </button>
          ) : null}
          <div className="tactical-frame" role="group" aria-label={`시간 Day ${day} ${timeBlock}`} style={{ padding: "10px 14px", background: "rgba(156,207,214,0.06)", border: "none", minWidth: "112px", textAlign: "center" }}>
            <div className="hud-mini-label" aria-hidden="true" title="이동·선택 1~4시간, 휴식 2~10시간이 흐릅니다. 기한은 이 시계로 셉니다. 기한이 0시간이 되면 그 의뢰는 실패로 남습니다.">시간</div>
            {/* r161: on a phone the clock reads 「D2 · 오후」 so the five cards stay on one row (the group's aria-label keeps 「Day 2」). */}
            <div className="hud-mini-value hud-time-value" aria-hidden="true"><span className="hud-day-long">Day </span><span className="hud-day-short" aria-hidden="true">D</span>{day} · {timeBlock}</div>
          </div>
        </div>
      </div>

      <div className="hud-actions" style={{ display: "flex", gap: "10px", marginLeft: "auto", marginRight: "16px", flexWrap: "wrap", alignItems: "center" }}>
        {/* r124 review 61 (2026-10-03): on phones the chip ends in an ellipsis, so the whole line is also its tooltip and accessible name. */}
        {urgentDeadlineText ? <span role="group" className="status-chip tactical-frame flicker-anim" title={urgentPlace ? `${urgentDeadlineText} (${urgentPlace})` : urgentDeadlineText} aria-label={urgentPlace ? `${urgentDeadlineText}, 장소 ${urgentPlace}` : urgentDeadlineText} style={{ background: "rgba(227,75,75,0.14)", color: "#ffb0a8", border: "none" }}><span className="hud-deadline-full" aria-hidden="true">{urgentDeadlineText}</span><span className="hud-deadline-short" aria-hidden="true">{urgentDeadlineShort}{urgentPlace ? <small className="hud-deadline-place">{shortPlace(urgentPlace)}</small> : null}</span></span> : null}
        {calmDeadlineText ? <span role="group" className="status-chip tactical-frame" data-hud-deadline="calm" title={calmPlace ? `${calmDeadlineText} (${calmPlace})` : calmDeadlineText} aria-label={calmPlace ? `${calmDeadlineText}, 장소 ${calmPlace}` : calmDeadlineText} style={{ background: "rgba(219,176,92,0.12)", color: "var(--gold-color)", border: "none" }}><span className="hud-deadline-full" aria-hidden="true">{calmDeadlineText}</span><span className="hud-deadline-short" aria-hidden="true">{calmDeadlineShort}{calmPlace ? <small className="hud-deadline-place">{shortPlace(calmPlace)}</small> : null}</span></span> : null}
        {actionParts.length > 0 ? <span role="group" className="status-chip tactical-frame" data-hud-actions="true" data-hud-field-actions={hasFieldActions ? fieldActionsLeft : undefined} title={actionChipTitle} aria-label={actionChipTitle} style={{ background: hasFieldActions && fieldActionsLeft <= 0 && !canRest && !canHeal ? "rgba(227,75,75,0.10)" : "rgba(156,207,214,0.10)", color: hasFieldActions && fieldActionsLeft <= 0 && !canRest && !canHeal ? "#ffb0a8" : "inherit", border: "none" }}>{hasFieldActions ? <><span className="hud-action-lead" aria-hidden="true">{actionParts[0].text}</span>{actionParts.length > 1 ? <span className="hud-action-rest" aria-hidden="true">{` · ${actionParts.slice(1).map((part) => part.text).join(" · ")}`}</span> : null}</> : <span aria-hidden="true">{actionChipText}</span>}</span> : null}
        <button className="hud-btn tactical-frame" type="button" onClick={toggleInventory} style={{ border: "none", background: "rgba(156, 207, 214, 0.1)", padding: "10px 18px" }}>보관함</button>
        <button className="hud-btn tactical-frame" type="button" onClick={toggleStats} style={{ border: "none", background: "rgba(255, 255, 255, 0.05)", padding: "10px 18px" }}>내 정보</button>
        {/* Gamer review 62 (2026-10-03): on phones the 설정·오디오 buttons and the autosave toast dock here (App/AutosaveBadge
            portal into this slot) instead of floating over the text. */}
        <span className="hud-dock-slot" data-part1-hud-dock="true" />
      </div>

      {/* r249: the 「예 보기 ▾」 button stands in the note's own row (it was in the top row beside 「상태 접기 ▴」, two rows above the sentence it opens the examples of). */}
      {foldable && !folded ? (
        <div className="hud-axis-row" data-hud-axis-row="true">
          <AxisStatNote className="hud-axis-note" dataName="data-hud-axis-note" examplesVisitsKey={HUD_EXAMPLES_VISITS_KEY} examplesOpen={examplesOpen} examplesId="hud-axis-note" onExamplesFolded={setExamplesFolded} />
          {examplesFolded ? (
            <button type="button" className="hud-examples-more tactical-frame" data-hud-examples-toggle="true" aria-expanded={examplesOpen} aria-controls="hud-axis-note" aria-label={examplesOpen ? "예 접기 ▴ 수치가 움직이는 예 접기" : "예 보기 ▾ 수치가 움직이는 예 보기: 오염과 감염 위험, 소음과 교전 성공률, 기력 0, 기한 0시간"} onClick={() => setExamplesOpen((value) => !value)}>
              <span aria-hidden="true">{examplesOpen ? "예 접기 ▴" : "예 보기 ▾"}</span>
            </button>
          ) : null}
        </div>
      ) : null}

      {/* r258: the opened phone HUD says what the capped noise number and a low 판단력 still cost; it is drawn only while one of them is in play, inside the already-opened bar (the closed bar keeps its height). */}
      {foldable && !folded && showPressureNote ? (
        <div className="hud-pressure-note" role="note" data-hud-pressure-note="true">
          {noiseAtLimit ? <p data-hud-pressure="noise">{`소음 ${noise}: 성공률 −16%p는 여기서 멈춥니다. ${noiseInjuryClause(noise)}${noiseLocksChoices ? `「소음 ${NOISE_CHOICE_LOCK_AT} 미만」 선택지가 잠겨 있습니다.` : `${NOISE_CHOICE_LOCK_AT}부터 「소음 ${NOISE_CHOICE_LOCK_AT} 미만」 선택지가 잠깁니다.`}`}</p> : null}
          {mental <= MENTAL_CHOICE_MIN + 15 ? <p data-hud-pressure="mental">{`판단력 ${mental}: ${mental < MENTAL_CHOICE_MIN ? `「판단력 ${MENTAL_CHOICE_MIN} 이상」 선택지가 잠겨 있습니다.` : `${MENTAL_CHOICE_MIN} 미만이면 「판단력 ${MENTAL_CHOICE_MIN} 이상」 선택지가 잠깁니다.`}`}</p> : null}
        </div>
      ) : null}

      <div className="hud-chapter tactical-frame" data-text={chapterLabel(currentChapterId)} style={{ border: "none", background: "rgba(156, 207, 214, 0.15)", color: "var(--accent-color)", padding: "10px 18px" }}>
        {chapterLabel(currentChapterId)}
      </div>
    </header>
    {dangerNotice}
    </>
  );
};
