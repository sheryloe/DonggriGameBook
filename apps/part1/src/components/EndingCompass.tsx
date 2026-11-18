import React, { useEffect, useState } from "react";
import { contentLoader } from "../loaders/contentLoader";
import { checkConditions } from "../engine/conditions";
import { useGameStore } from "../store/gameStore";
import { routeAxisLabel, routeValueLabel, withDirectionParticle, withObjectParticle, withTopicParticle } from "../utils/koreanLabels";
import type { EndingMatrixRule } from "@donggrol/app-runtime/ending-resolver";
import { hasCompletePart1Evidence } from "@donggrol/app-runtime/campaign-handoff";

// Gamer review 17/27/95: between chapters, show which way the record is leaning — the route axes the player has set and,
// for each of the five endings, how many of its conditions already hold. Titles appear only for endings this browser has seen.
const SEEN_KEY = "donggri-part1-endings-seen-v1";
const AXES = ["route.truth", "route.control", "route.compassion", "route.underworld"] as const;

// r157 (2026-10-27, user-approved wording): an unseen ending shows one scene line under its route words (no title, no result, no condition).
// r161: the final ending screen's gallery (retrospective view) shows it for the endings not seen yet too (rescore r159 defect 5).
// Scorecard row 17: the unseen cards carried only the direction words.
export const ENDING_SCENE_HINT: Readonly<Record<string, string>> = {
  P1_END_MIRROR_WITNESS: "꺼진 중계실에서 두 사람이 같은 페이지를 펴 보는 장면",
  P1_END_SIGNAL_KEEPERS: "잠긴 회선 앞에서 열쇠를 누가 쥘지 따지는 장면",
  P1_END_SMUGGLER_TIDE: "장부에 적힌 빚을 말없이 세어 보는 장면",
  P1_END_CONTROLLED_PASSAGE: "문 앞에 남은 이름을 따로 적어 내려가는 장면",
  P1_END_ASHEN_ESCAPE: "젖어 번진 이름을 소리 내어 다시 읽는 장면",
};

function seenEndings(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]");
    return Array.isArray(raw) ? raw.map(String) : [];
  } catch {
    return [];
  }
}

/** Conditions that only the final chapter can settle (its own flags) are shown as pending, not as misses. */
function isFinalChapterOnly(condition: string): boolean {
  return /ch05_/u.test(condition);
}

// Gamer review 17: the dots said how close each ending was, not what was missing. Each unmet condition now reads as the
// route value it needs next to the value the record holds now, so "how do I reach a different ending" has an answer.
const CONDITION_HINTS: Record<string, string> = {
  "flag:part1_evidence_bundle_complete": "증거 묶음 완성",
  "flag:part1_hidden_evidence_ch05": "숨은 증거 회수",
  "campaign.P1.axis.record>=3": "기록 3건 이상",
  "flag:ch05_kim_ara_alive": "김아라 생존",
  "!flag:ch05_kim_ara_alive": "김아라를 잃음",
};

// `now` is the word before the record value ("지금" between chapters, "이번 기록" on the ending screen). r88-r89 shadowed
// it with the raw stat, so the screen printed "(lock 통제 유지)" — keep the stat in `raw`.
function conditionHint(condition: string, stats: Record<string, unknown>, now = "지금"): string {
  const alternatives = condition.split("|");
  if (alternatives.length > 1) return alternatives.map((part) => conditionHint(part, stats, now)).join(" 또는 ");
  const routeValue = /^(route\.[a-z_]+)=([a-z_]+)$/u.exec(condition);
  if (routeValue) {
    const raw = stats[routeValue[1]];
    const current = raw == null || raw === "" ? "미정" : routeValueLabel(raw);
    return `${routeAxisLabel(routeValue[1]) ?? "경로"} → ${routeValueLabel(routeValue[2])} (${now} ${current})`;
  }
  const strain = /^route\.strain>=(\d+)$/u.exec(condition);
  if (strain) return `누적 부담 ${strain[1]} 이상 (${now} ${Number(stats["route.strain"] ?? 0)})`;
  return CONDITION_HINTS[condition] ?? "숨은 조건";
}

/** What the record held for one condition of an ending, as a value (not what the ending asks for). Alternatives (「a|b」) name no single value and are left out. */
function conditionFact(condition: string, stats: Record<string, unknown>): string | null {
  if (condition.includes("|")) return null;
  const routeValue = /^(route\.[a-z_]+)=([a-z_]+)$/u.exec(condition);
  if (routeValue) return `${routeAxisLabel(routeValue[1]) ?? "경로"} → ${routeValueLabel(routeValue[2])}`;
  if (/^route\.strain>=\d+$/u.test(condition)) return `누적 부담 ${Number(stats["route.strain"] ?? 0)}`;
  return CONDITION_HINTS[condition] ?? null;
}

// Gamer review 95/96: at the end of the run the compass turns round — every condition is settled, so for each ending the
// player did not reach it lists what this record lacked. That is the concrete answer to "what would a second run change".
type EndingRow = { id: string; title: string; met: number; total: number; pending: number; needs: string[]; pendingNeeds: string[]; reached: boolean };

/** One row per ending: how many of its conditions the record meets and what each missing one needs (shared by the compass and the chapter 5 briefing line). */
function buildEndingRows(matrix: readonly EndingMatrixRule[], stats: Record<string, unknown>, flags: Record<string, boolean>, inventory: unknown, retrospectiveEndingId?: string, includeFinalChapter = false): EndingRow[] {
  const seen = seenEndings();
  // The ending resolver derives the evidence bundle from the four chapter evidence flags (survival.ts); the raw store
  // never holds it, so the compass must derive it the same way or 「거울의 증언」 always shows one condition missing.
  const state = { stats, flags: { ...flags, part1_evidence_bundle_complete: hasCompletePart1Evidence(flags) }, inventory } as Parameters<typeof checkConditions>[1];
  return matrix.map((rule) => {
    const conditions = (rule.conditions ?? []).map((condition: unknown) => String(condition));
    const decidable = retrospectiveEndingId || includeFinalChapter ? conditions : conditions.filter((condition: string) => !isFinalChapterOnly(condition));
    const unmet = decidable.filter((condition: string) => !checkConditions([condition], state));
    const met = decidable.length - unmet.length;
    const needs = unmet.map((condition: string) => conditionHint(condition, stats, retrospectiveEndingId ? "이번 기록" : "지금"));
    const reached = rule.ending_id === retrospectiveEndingId;
    // Conditions only chapter 5 can settle: named for the briefing line, never counted as misses.
    const pendingNeeds = conditions.filter((condition: string) => !decidable.includes(condition) && !checkConditions([condition], state)).map((condition: string) => conditionHint(condition, stats, "지금"));
    return { id: rule.ending_id, title: seen.includes(rule.ending_id) || reached ? rule.title : "미발견 결말", met, total: decidable.length, pending: conditions.length - decidable.length, needs: reached ? [] : needs, pendingNeeds, reached };
  });
}

/** r210 (final review N1): a row whose conditions all hold was still not the ending because a higher-priority rule matched first (the resolver takes the highest priority that matches).
 *  Returns that rule's title and the values the record held for its conditions; null when the applied rule does not outrank the row (nothing to explain). */
function overriddenBy(matrix: readonly EndingMatrixRule[], rowId: string, appliedId: string, stats: Record<string, unknown>): { title: string; facts: string } | null {
  const applied = matrix.find((rule) => rule.ending_id === appliedId);
  const row = matrix.find((rule) => rule.ending_id === rowId);
  if (!applied || !row || Number(applied.priority ?? 0) <= Number(row.priority ?? 0)) return null;
  const facts = (applied.conditions ?? []).map((condition: unknown) => conditionFact(String(condition), stats)).filter((fact): fact is string => Boolean(fact)).join(" · ");
  return { title: applied.title, facts };
}

function closestForecastRow(rows: EndingRow[]): EndingRow {
  return rows.reduce((top, row) => (row.total > 0 && row.met / row.total > (top.total > 0 ? top.met / top.total : -1) ? row : top), rows[0]);
}

/** The route words an ending leans on, for an ending whose title the player has not seen yet. */
function endingLean(matrix: readonly EndingMatrixRule[], id: string): string | null {
  const rule = matrix.find((entry) => entry.ending_id === id);
  const words = (rule?.conditions ?? []).flatMap((condition: unknown) => {
    const text = String(condition);
    const route = /^route\.([a-z_]+)=([a-z_]+)$/u.exec(text);
    if (route) return [routeValueLabel(route[2])];
    if (/^route\.strain>=/u.test(text)) return ["누적 부담"];
    return [];
  });
  return words.length ? `${Array.from(new Set(words)).join(" · ")} 쪽` : null;
}

/** r214 (decision 3-2): the line on a chapter 5 choice card. It applies the card's own route / flag / strain effects to a copy of the record and says what that does to the ending the record leans to now
 *  (the same row the briefing line names; every condition counts here, because this chapter's own choices settle the final-chapter flags). The ending rules and the card's effects are only read. */
export function choiceEndingShiftLine(matrix: readonly EndingMatrixRule[] | null | undefined, stats: Record<string, unknown>, flags: Record<string, boolean>, inventory: unknown, effects: ReadonlyArray<{ op?: string; target?: unknown; value?: unknown }>): { text: string; verdict: "farther" | "closer" | "same" } | null {
  if (!matrix || matrix.length === 0) return null;
  const best = closestForecastRow(buildEndingRows(matrix, stats, flags, inventory, undefined, true));
  if (!best || best.total === 0) return null;
  const nextStats: Record<string, unknown> = { ...stats };
  const nextFlags: Record<string, boolean> = { ...flags };
  const shifts: string[] = [];
  for (const effect of effects) {
    const target = String(effect.target ?? "");
    if (effect.op === "set_value" || effect.op === "set_route") {
      if (/^route\.(truth|control|compassion|underworld)$/u.test(target) && String(stats[target] ?? "") !== String(effect.value ?? "")) {
        const unset = stats[target] == null || stats[target] === "";
        shifts.push(`${withObjectParticle(routeAxisLabel(target) ?? "경로")} ${withDirectionParticle(routeValueLabel(effect.value))} ${unset ? "정함" : "바꿈"}`);
      }
      nextStats[target] = effect.value;
    } else if (effect.op === "add_stat" && target === "route.strain") {
      const amount = Number(effect.value ?? 0);
      if (amount !== 0) shifts.push(`누적 부담 ${amount > 0 ? "+" : ""}${amount}`);
      nextStats[target] = Number(nextStats[target] ?? 0) + amount;
    } else if (effect.op === "set_flag" || effect.op === "clear_flag") {
      nextFlags[target.replace(/^flag:/u, "")] = effect.op === "set_flag" && (effect.value === undefined ? true : Boolean(effect.value));
    }
  }
  const after = buildEndingRows(matrix, nextStats, nextFlags, inventory, undefined, true).find((row) => row.id === best.id) ?? best;
  const name = best.title === "미발견 결말" ? (endingLean(matrix, best.id) ?? best.title) : `「${best.title}」`;
  const verdict = after.met < best.met ? "farther" : after.met > best.met ? "closer" : "same";
  const tail = verdict === "farther" ? "에서 멀어짐" : verdict === "closer" ? "에 가까워짐" : "까지 거리 그대로";
  return { text: `${shifts.length ? `이 선택은 ${shifts.join(" · ")}` : "이 선택은 경로를 바꾸지 않음"} · 지금 가장 가까운 결말(${name})${tail}`, verdict };
}

/** Chapter 5 briefing line (r208, C1): the ending the record leans to now and one condition it still lacks. Ending rules are untouched. */
export function closestEndingBriefingLine(matrix: readonly EndingMatrixRule[] | null | undefined, stats: Record<string, unknown>, flags: Record<string, boolean>, inventory: unknown): string | null {
  if (!matrix || matrix.length === 0) return null;
  const best = closestForecastRow(buildEndingRows(matrix, stats, flags, inventory));
  if (!best || best.total === 0) return null;
  const name = best.title === "미발견 결말" ? (endingLean(matrix, best.id) ?? best.title) : `「${best.title}」`;
  // r209: the denominator counts the conditions this chapter still has to settle, so 「2/2 · 남은 조건」 can no longer read as "all met but one".
  // r210 (final review N5): a chapter-5 condition that is true right now (the other half of 「누적 부담 7 이상 + 김아라를 잃음」) is still undecided, so the tail says how many this chapter settles.
  const pendingTail = best.pendingNeeds.length
    ? ` · 이 장에서 정할 조건: ${best.pendingNeeds[0] === "숨은 조건" ? `${best.pending}개` : best.pendingNeeds[0]}`
    : best.pending > 0 ? ` · 이 장에서 ${best.pending}개 결정` : "";
  // r210 (final review N4): chapter 5's choices also move the truth and control routes, so an ending that asks for one of them can change before the end. r211 (E10): the rescue (compassion) and trade (underworld) routes move there too.
  const routeTail = (matrix.find((rule) => rule.ending_id === best.id)?.conditions ?? []).some((condition: unknown) => /^route\.(truth|control|compassion|underworld)=/u.test(String(condition))) ? " · 이 장의 선택으로 경로가 바뀌면 달라짐" : "";
  return `지금 기록이 가장 가까운 결말: ${name} · 조건 ${best.met}/${best.total + best.pending}${best.needs.length ? ` · 모자란 조건: ${best.needs[0]}` : pendingTail}${routeTail}`;
}

/** Phone width (<= 480px); the forecast compass between chapters folds there (about 280px saved). */
function usePhoneCompass(): boolean {
  const query = "(max-width: 480px)";
  const [phone, setPhone] = useState(() => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(query).matches);
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return undefined;
    const media = window.matchMedia(query);
    const sync = () => setPhone(media.matches);
    sync();
    media.addEventListener?.("change", sync);
    return () => media.removeEventListener?.("change", sync);
  }, []);
  return phone;
}

export const EndingCompass: React.FC<{ retrospectiveEndingId?: string; folded?: boolean; phoneFold?: boolean }> = ({ retrospectiveEndingId, folded = false, phoneFold = false }) => {
  const stats = useGameStore((state) => state.stats);
  const flags = useGameStore((state) => state.flags);
  const inventory = useGameStore((state) => state.inventory);
  const [matrix, setMatrix] = useState<readonly EndingMatrixRule[] | null>(() => contentLoader.getChapter("CH05")?.ending_matrix ?? null);

  useEffect(() => {
    if (matrix) return;
    let cancelled = false;
    contentLoader.ensureChapter("CH05").then((chapter) => { if (!cancelled) setMatrix(chapter.ending_matrix ?? []); }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [matrix]);
  // Gamer review 20/68: between chapters all five endings listed every missing condition — about 700px on a phone for
  // mostly 「미정」. Only the leading ending spells its conditions out; the rest open on request.
  const [showAllNeeds, setShowAllNeeds] = useState(false);
  const isPhone = usePhoneCompass();

  if (!matrix || matrix.length === 0) return null;
  const rows = buildEndingRows(matrix, stats, flags, inventory, retrospectiveEndingId);
  const best = retrospectiveEndingId ? rows.find((row) => row.reached) ?? rows[0] : closestForecastRow(rows);
  const foldableNeeds = rows.filter((row) => row.id !== best.id && row.needs.length > 0).length;
  // Gamer review 17 (2026-10-03): between chapters five rows all read 「미발견 결말」 — nothing told them apart. Each unseen
  // ending now carries the route words it leans on, and the closest one is listed first. The ending screen keeps its order.
  const leanOf = (id: string): string | null => endingLean(matrix, id);
  // Gamer review 20/66 (2026-10-11): between chapters only the leading ending is listed until 「다른 결말 N곳의 조건 보기」.
  const forecastOrder = [best, ...rows.filter((row) => row.id !== best.id)];
  const listed = retrospectiveEndingId ? rows : showAllNeeds ? forecastOrder : forecastOrder.slice(0, 1);
  const hiddenForecastRows = retrospectiveEndingId ? 0 : rows.length - 1;
  const axes = AXES.map((key) => ({ key, label: routeAxisLabel(key) ?? key, value: stats[key] })).filter((axis) => axis.value != null && axis.value !== "");

  // Gamer review 95 (2026-10-03): on the ending screen the full retrospective (~700px on a phone) folds behind one line
  // that already answers "how close was the nearest other ending".
  const others = rows.filter((row) => !row.reached && row.total > 0);
  const nearest = others.reduce<(typeof rows)[number] | null>((top, row) => (!top || row.met / row.total > top.met / top.total ? row : top), null);
  // r210 (final review N1): an unseen ending is called by its route words (as the chapter 5 briefing does), and a nearest ending with nothing missing says why it still lost instead of printing 「조건 2/2」.
  const nearestName = nearest ? (nearest.title === "미발견 결말" ? (leanOf(nearest.id) ? `${leanOf(nearest.id)} 결말` : nearest.title) : `「${nearest.title}」`) : "";
  const nearestOverride = nearest && retrospectiveEndingId && nearest.needs.length === 0 ? overriddenBy(matrix, nearest.id, retrospectiveEndingId, stats) : null;
  // r214 (N10): the fold line names the winning ending only; its facts (「통제 경로 → 통제 유지 · …」) stay in the opened row (overrideLine), which kept the 360 fold at 6 lines.
  const foldMeta = nearest
    ? nearestOverride
      ? `다른 결말 ${rows.length - 1}곳 · 가장 가까웠던 ${withTopicParticle(nearestName)} 조건을 모두 채웠지만, 우선순위가 앞선 「${nearestOverride.title}」 조건이 먼저 적용됐습니다`
      : `다른 결말 ${rows.length - 1}곳 · 가장 가까웠던 ${nearestName} 조건 ${nearest.met}/${nearest.total}${nearest.needs.length ? ` — ${nearest.needs[0]}` : ""}`
    : `다른 결말 ${rows.length - 1}곳`;
  const overrideLine = (id: string): string => {
    const reason = retrospectiveEndingId ? overriddenBy(matrix, id, retrospectiveEndingId, stats) : null;
    return reason ? `조건은 모두 채웠지만, 우선순위가 앞선 「${reason.title}」 조건${reason.facts ? `(${reason.facts})` : ""}이 먼저 적용됐습니다` : "조건은 모두 채웠지만 이번 기록의 다른 흐름이 더 강했다";
  };
  const label = <p className="panel-label">{retrospectiveEndingId ? "다른 결말까지 이번 기록에 모자랐던 것" : "기록이 기울어 가는 쪽"}</p>;
  const asFold = Boolean(retrospectiveEndingId && folded) || Boolean(phoneFold && isPhone && !retrospectiveEndingId);
  const forecastFoldMeta = best.total > 0
    ? `지금은 ${best.title === "미발견 결말" ? (leanOf(best.id) ?? best.title) : best.title} · 조건 ${best.met}/${best.total + best.pending}`
    : `마지막 장에서 ${best.pending}개 결정`;

  return (
    <section className={`objective-panel tactical-frame ending-compass${asFold ? " ending-compass--folded" : ""}`} aria-label={retrospectiveEndingId ? "다른 결말까지 모자랐던 것" : "결말 나침반"} data-part1-ending-compass={best.id} data-compass-mode={retrospectiveEndingId ? "retrospective" : "forecast"}>
      <CompassFold folded={asFold} label={label} meta={retrospectiveEndingId ? foldMeta : forecastFoldMeta} title={retrospectiveEndingId ? "다른 결말까지 모자랐던 것" : "기록이 기울어 가는 쪽"}>
      {axes.length ? (
        <p className="ending-compass-axes">
          {axes.map((axis) => <span key={axis.key} className="status-chip">{axis.label} · {routeValueLabel(axis.value)}</span>)}
        </p>
      ) : <p className="ending-compass-axes"><span className="status-chip">아직 정해진 경로 없음</span></p>}
      <ul className="ending-compass-list">
        {listed.map((row) => (
          <li key={row.id} data-leading={row.id === best.id ? "true" : "false"}>
            <strong>{row.title}</strong>
            <span className="ending-compass-dots" aria-label={row.total > 0 ? `조건 ${row.met}/${row.total + row.pending}` : `마지막 장에서 ${row.pending}개 결정`}>
              {/* r210 (final review N7): the dots match the written count (met/total+pending); conditions chapter 5 settles are empty outlines. */}
              {Array.from({ length: row.total + row.pending }, (_, index) => <i key={index} data-met={index < row.met ? "true" : "false"} data-pending={index >= row.total ? "true" : undefined} />)}
            </span>
            <small>
              {!retrospectiveEndingId && row.title === "미발견 결말" && leanOf(row.id) ? <span className="ending-compass-lean">{leanOf(row.id)}</span> : null}
              {row.reached
                ? "이번 결말"
                : row.total > 0
                  ? `${row.met}/${row.total + row.pending}${row.pending ? ` · 마지막 장에서 ${row.pending}개 결정` : ""}`
                  : `마지막 장에서 ${row.pending}개 결정`}
            </small>
            {row.title === "미발견 결말" && ENDING_SCENE_HINT[row.id] ? <small className="ending-compass-scene" data-ending-scene-hint={row.id}>{ENDING_SCENE_HINT[row.id]}</small> : null}
            {row.needs.length && (retrospectiveEndingId || showAllNeeds || row.id === best.id) ? <small className="ending-compass-need" data-need-count={row.needs.length}>필요 · {row.needs.join(" · ")}</small> : null}
            {retrospectiveEndingId && !row.reached && row.needs.length === 0 && row.total > 0 ? <small className="ending-compass-need" data-need-count="0">{overrideLine(row.id)}</small> : null}
          </li>
        ))}
      </ul>
      {!retrospectiveEndingId && (hiddenForecastRows > 0 || foldableNeeds > 0) ? (
        <button type="button" className="ending-compass-more" aria-expanded={showAllNeeds} data-hidden-rows={showAllNeeds ? 0 : hiddenForecastRows} onClick={() => setShowAllNeeds((value) => !value)}>
          {showAllNeeds ? "가장 가까운 결말만 보기" : `다른 결말 ${Math.max(hiddenForecastRows, foldableNeeds)}곳의 조건 보기`}
        </button>
      ) : null}
      </CompassFold>
    </section>
  );
};

const CompassFold: React.FC<{ folded: boolean; label: React.ReactNode; meta: string; title: string; children: React.ReactNode }> = ({ folded, label, meta, title, children }) => {
  if (!folded) return <>{label}{children}</>;
  return (
    <details className="result-record-fold ending-compass-fold" data-result-fold="compass">
      <summary>
        <span className="result-record-fold__title">{title}</span>
        <span className="result-record-fold__meta">{meta}</span>
      </summary>
      <div className="ending-compass-fold__body">{children}</div>
    </details>
  );
};
