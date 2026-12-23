import React from "react";
import { useGameStore } from "../store/gameStore";
import { QuestJournal } from "./QuestJournal";
import { RelationshipLedger } from "./RelationshipLedger";
import { ROUTE_AXIS_LABELS, routeValueLabel, strainDisplayName, strainThresholdFromEndingTable, TERM_GUIDE } from "../utils/koreanLabels";
import { contentLoader } from "../loaders/contentLoader";
import { choiceRecordText } from "../utils/deadlineEventPolicy";
import { SAFEHOUSE_REST_BUDGET_MAX } from "../utils/safehouseRest";
import { captureOpenerFocus } from "./InventoryModal";
import { MENTAL_RULE_LINES, NOISE_RULE_LINES, noiseRuleFacts } from "./HUD";

type StatRow = { label: string; value: string; color: string };

function renderRow({ label, value, color }: StatRow) {
  return (
    <div key={label} className="stat-detail-item tactical-frame" style={{ background: "rgba(255,255,255,0.02)", padding: "14px", border: "none", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
      <span className="stat-label" style={{ fontFamily: "var(--mono-family)", fontSize: "0.75rem", opacity: 0.7 }}>{label}</span>
      <span className="stat-value" style={{ fontFamily: "var(--heading-font)", fontSize: "1.1rem", fontWeight: 900, color }}>{value}</span>
    </div>
  );
}

// r185 (row 59): a closed fold for the blocks below the rules and the core numbers; the summary line says what is inside, one tap opens it.
const StatsFold: React.FC<{ title: string; hint: string; children: React.ReactNode }> = ({ title, hint, children }) => (
  <details className="stats-fold">
    <summary role="button"><strong>{title}</strong><span>{hint}</span></summary>
    <div className="stats-fold-body">{children}</div>
  </details>
);

export const StatsModal: React.FC = () => {
  const { stats, day, timeBlock, elapsedHours, failedQuestIds, restCount, survivalLog, isStatsOpen, toggleStats, currentChapterId, safehouseRestBudgets } = useGameStore();
  const dialogRef = React.useRef<HTMLElement | null>(null);
  const previousFocusRef = React.useRef<HTMLElement | null>(null);

  React.useEffect(() => {
    if (!isStatsOpen) return;
    previousFocusRef.current = captureOpenerFocus();
    window.setTimeout(() => dialogRef.current?.focus(), 0);
    return () => previousFocusRef.current?.focus();
  }, [isStatsOpen]);

  // r216 (gap #15): the same 「누적 부담 N / 기준」 the map bar shows. The threshold sits in the chapter 5 ending table, which a run loads when chapter 4 ends; as on the map, once any strain has built up the table is fetched here.
  const [, setEndingTableReady] = React.useState(false);
  const strainBuilt = Number(stats["route.strain"] ?? 0) > 0;
  React.useEffect(() => {
    if (!isStatsOpen || !strainBuilt || contentLoader.getChapter("CH05")) return undefined;
    let cancelled = false;
    contentLoader.ensureChapter("CH05").then(() => { if (!cancelled) setEndingTableReady(true); }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [isStatsOpen, strainBuilt]);

  if (!isStatsOpen) return null;

  const strainNow = Math.round(Number(stats["route.strain"] ?? 0));
  const strainThreshold = strainThresholdFromEndingTable(contentLoader.getChapter("CH05")?.ending_matrix);
  const injury = Number(stats.injury ?? 0);
  const infection = Number(stats.infection ?? stats.contamination ?? 0);
  const noiseFacts = noiseRuleFacts(Number(stats.noise ?? 0));
  const chapterRestsLeft = currentChapterId ? Number(safehouseRestBudgets[currentChapterId] ?? SAFEHOUSE_REST_BUDGET_MAX) : SAFEHOUSE_REST_BUDGET_MAX;
  const rows = [
    { label: "부상", value: `${injury} / ${stats.maxInjury ?? 100}`, color: injury > 70 ? "var(--primary-color)" : "var(--gold-color)" },
    { label: "감염 위험", value: `${infection} / ${stats.maxInfection ?? 100}`, color: infection > 70 ? "var(--primary-color)" : "var(--accent-color)" },
    { label: "기력", value: `${stats.stamina ?? 0} / ${stats.maxStamina ?? 100}`, color: "var(--gold-color)" },
    { label: "판단력", value: `${stats.mental ?? 0} / ${stats.maxMental ?? 100}`, color: "var(--accent-color)" },
    { label: "오염", value: String(Math.round(Number(stats.contamination ?? 0))), color: Number(stats.contamination ?? 0) > 70 ? "var(--primary-color)" : "var(--text-muted)" },
    // 9. Same warning line as the HUD (above 70).
    // r258: the number carries what it costs now (the success part stops at −16%p; the engine adds more past 96, see the rules above).
    { label: "소음", value: `${stats.noise ?? 0} / ${stats.maxNoise ?? 200}${noiseFacts.points > 0 ? ` · 성공 −${noiseFacts.points}%p${noiseFacts.atLimit ? " 최대" : ""}` : ""}`, color: Number(stats.noise) > 70 ? "var(--primary-color)" : "var(--text-muted)" },
    // r216: same number and same threshold as the map bar (「누적 부담 N / 기준」); the 용어 풀이 fold below says what builds it.
    { label: "누적 부담", value: strainThreshold !== null ? `${strainNow} / ${strainThreshold}` : String(strainNow), color: strainThreshold !== null && strainNow >= strainThreshold ? "var(--primary-color)" : "var(--text-main)" },
    { label: "현재 시간", value: `D${day} · ${timeBlock}`, color: "var(--accent-color)" },
    { label: "누적 경과", value: `${elapsedHours}시간`, color: "var(--text-main)" },
    { label: "휴식 횟수", value: `${restCount}회 · 이 장 남은 휴식 ${chapterRestsLeft}/${SAFEHOUSE_REST_BUDGET_MAX}`, color: chapterRestsLeft <= 0 ? "var(--primary-color)" : "var(--text-main)" },
    { label: "기한 실패", value: `${failedQuestIds.length}건`, color: failedQuestIds.length > 0 ? "var(--primary-color)" : "var(--accent-color)" },
  ];
  // r185 (row 59): the window's first screen holds the rules and the six numbers that move with every choice; the clock, rest budget, failed deadlines and
  // the ending axes sit in a fold under them (the rows are the same, just two groups).
  const coreRows = rows.slice(0, 7);
  const progressRows = rows.slice(7);
  // WI-159: the ending is read from these four axes; show where they stand right now.
  const routeRows = ["route.truth", "route.control", "route.compassion", "route.underworld"]
    .filter((key) => stats[key] != null && stats[key] !== "")
    .map((key) => ({ label: ROUTE_AXIS_LABELS[key], value: routeValueLabel(stats[key]), color: "var(--gold-color)" }));

  const handleDialogKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      toggleStats();
      return;
    }

    if (event.key !== "Tab") return;
    // r185: the closed folds' inner buttons are not focusable, and each fold's summary is.
    const focusable = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>("button, summary, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])") ?? []).filter((element) => !element.hasAttribute("disabled") && element.getClientRects().length > 0);
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    const inside = dialogRef.current?.contains(document.activeElement) && document.activeElement !== dialogRef.current;
    if (event.shiftKey && (document.activeElement === first || !inside)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (document.activeElement === last || !inside)) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <div className="modal-overlay" onClick={toggleStats} style={{ backdropFilter: "blur(8px)" }}>
      <section ref={dialogRef} className="modal-content glass-panel tactical-frame" role="dialog" aria-modal="true" aria-labelledby="stats-title" tabIndex={-1} onKeyDown={handleDialogKeyDown} onClick={(event) => event.stopPropagation()} style={{ border: "none", background: "rgba(5, 7, 8, 0.95)", maxWidth: "620px", maxHeight: "90vh", overflowY: "auto" }}>
        <div className="scanline-overlay" />
        {/* r250: a div, not a header. A header inside a role="dialog" section is exposed as a second banner landmark next to the HUD's (axe landmark-no-duplicate-banner / landmark-unique); the dialog's name comes from aria-labelledby="stats-title", the look from .modal-header. */}
        <div className="modal-header">
          <div>
            <p className="eyebrow" data-text="생존 상태 기록">생존 상태 기록</p>
            <h2 id="stats-title" style={{ fontFamily: "var(--heading-font)", textTransform: "none" }}>내 정보</h2>
          </div>
          <button className="close-btn tactical-frame" type="button" onClick={toggleStats} style={{ border: "none", background: "rgba(227, 75, 75, 0.1)", color: "#ffb0a8" }}>닫기</button>
        </div>

        {/* r158 (rescore r153 rows 6, 59): the rules block is the first block of the window, so a tap on the HUD noise / contamination / infection number shows it
            without scrolling (it used to sit at y=1022 of a 2,986px window at 375). Text unchanged. */}
        {/* Beta playtest (2026-10-21): 소음 and 오염 are on screen as bare numbers; neither the HUD nor the rules say what they do.
            The rules below are the engine's own: encounterResolver.resolvePatternChance, eventRunner contamination/infection split,
            and the first-arrival relief in eventRunner.stabilizeOnFirstArrival. */}
        <div data-stat-rules="noise-contamination" style={{ marginTop: "4px", padding: "12px", border: "1px dashed rgba(156,207,214,0.2)", fontSize: "0.78rem", fontFamily: "var(--mono-family)", opacity: 0.72, lineHeight: "1.5" }}>
          {/* r258 (r257 eval B 1·2): the −16%p stop is for the success rate only; what noise still costs past 96, the choice lock at 140, how it comes down and what 판단력 locks are said here (HUD.tsx NOISE_RULE_LINES / MENTAL_RULE_LINES). */}
          <span data-stat-rule="noise-odds">{NOISE_RULE_LINES.odds}</span>
          <br />
          <span data-stat-rule="noise-injury">{NOISE_RULE_LINES.injury}</span>
          <br />
          <span data-stat-rule="noise-lock">{NOISE_RULE_LINES.lock}</span>
          <br />
          <span data-stat-rule="noise-lower">{NOISE_RULE_LINES.lower}</span>
          <br />
          <span data-stat-rule="mental-lock">{MENTAL_RULE_LINES.lock} {MENTAL_RULE_LINES.change}</span>
          <br />
          오염이 오르면 그 4분의 1만큼 감염 위험도 오릅니다.
          <br />
          은신처에 처음 도착하면 소음·오염·감염 위험 -15, 부상 -8.
          {/* r196 (row 47): three rules that only the survival log and a passing notice used to state; wording follows eventRunner.enterNode (WI-157), ChapterMapScreen canDeferTravel and eventRunner keyDefeat (WI-175). */}
          <br />
          <span data-stat-rule="travel-detour">이동 목표가 걸려 있으면 처음 들른 경유 노드는 이동만 하고 사건이 열리지 않습니다. 그 노드를 다시 누르면 엽니다.</span>
          <br />
          <span data-stat-rule="optional-travel-defer">선택 탐색 목표가 걸린 채 다른 길을 누르면 그 목표는 자동으로 보류됩니다.</span>
          <br />
          <span data-stat-rule="key-fight-retry">핵심 교전에서 져도 그 사건은 닫히지 않습니다. 숨을 고른 뒤 다시 도전할 수 있습니다.</span>
        </div>

        <div style={{ marginTop: "10px", padding: "12px", border: "1px dashed rgba(156,207,214,0.2)", fontSize: "0.78rem", fontFamily: "var(--mono-family)", opacity: 0.72, lineHeight: "1.5" }}>
          [주의] 부상 또는 감염 위험이 100%에 도달하면 기록이 실패 처리됩니다.
          <br />
          휴식으로 수치를 회복할 수 있지만 기한을 놓치거나 사람들이 먼저 떠나게 할 수 있습니다.
        </div>

        <div className="stats-detail-grid stats-core-grid" style={{ gap: "8px", marginTop: "12px" }}>
          {coreRows.map(renderRow)}
        </div>

        {/* r216 (gap #15): one place that says what the words mean; closed by default, the first card that carries one of them points here. */}
        <StatsFold title="용어 풀이" hint="누적 부담 · 경로 · 압박 · 오염 · 기력">
          <dl className="stats-terms" data-part1-term-guide="true">
            {TERM_GUIDE.map((term) => (
              <div key={term.key} data-term={term.key}>
                <dt>{term.label}</dt>
                <dd>{term.body({ strainThreshold })}</dd>
              </div>
            ))}
          </dl>
        </StatsFold>

        <StatsFold title="진행 기록" hint="시간 · 휴식 · 기한 실패 · 경로">
          <div className="stats-detail-grid" style={{ gap: "8px" }}>
            {[...progressRows, ...routeRows].map(renderRow)}
          </div>
        </StatsFold>

        <StatsFold title="작전 의뢰" hint="의뢰 상태와 기한">
        <QuestJournal />
        </StatsFold>

        <StatsFold title="관계망 · 인계 기록" hint="사람들과의 관계">
        <RelationshipLedger />
        </StatsFold>

        <StatsFold title="최근 기록" hint="마지막 4건">
          <ul style={{ margin: "0", paddingLeft: "18px", fontSize: "0.78rem", lineHeight: 1.6, color: "var(--text-muted)" }}>
            {survivalLog.filter((entry) => !/\(\+0시간\)$/u.test(entry)).slice(-4).map((entry, index) => <li key={`${entry}-${index}`}>{strainDisplayName(choiceRecordText(entry))}</li>)}
          </ul>
        </StatsFold>
      </section>
    </div>
  );
};
