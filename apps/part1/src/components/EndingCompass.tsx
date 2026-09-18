import React, { useEffect, useState } from "react";
import { contentLoader } from "../loaders/contentLoader";
import { checkConditions } from "../engine/conditions";
import { useGameStore } from "../store/gameStore";
import { routeAxisLabel, routeValueLabel } from "../utils/koreanLabels";
import type { EndingMatrixRule } from "@donggrol/app-runtime/ending-resolver";
import { hasCompletePart1Evidence } from "@donggrol/app-runtime/campaign-handoff";

// Gamer review 17/27/95: between chapters, show which way the record is leaning — the route axes the player has set and,
// for each of the five endings, how many of its conditions already hold. Titles appear only for endings this browser has seen.
const SEEN_KEY = "donggri-part1-endings-seen-v1";
const AXES = ["route.truth", "route.control", "route.compassion", "route.underworld"] as const;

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

// Gamer review 95/96: at the end of the run the compass turns round — every condition is settled, so for each ending the
// player did not reach it lists what this record lacked. That is the concrete answer to "what would a second run change".
export const EndingCompass: React.FC<{ retrospectiveEndingId?: string }> = ({ retrospectiveEndingId }) => {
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

  if (!matrix || matrix.length === 0) return null;
  const seen = seenEndings();
  // The ending resolver derives the evidence bundle from the four chapter evidence flags (survival.ts); the raw store
  // never holds it, so the compass must derive it the same way or 「거울의 증언」 always shows one condition missing.
  const state = { stats, flags: { ...flags, part1_evidence_bundle_complete: hasCompletePart1Evidence(flags) }, inventory };
  const rows = matrix.map((rule) => {
    const conditions = (rule.conditions ?? []).map((condition: unknown) => String(condition));
    const decidable = retrospectiveEndingId ? conditions : conditions.filter((condition: string) => !isFinalChapterOnly(condition));
    const unmet = decidable.filter((condition: string) => !checkConditions([condition], state));
    const met = decidable.length - unmet.length;
    const needs = unmet.map((condition: string) => conditionHint(condition, stats as Record<string, unknown>, retrospectiveEndingId ? "이번 기록" : "지금"));
    const reached = rule.ending_id === retrospectiveEndingId;
    return { id: rule.ending_id, title: seen.includes(rule.ending_id) || reached ? rule.title : "미발견 결말", met, total: decidable.length, pending: conditions.length - decidable.length, needs: reached ? [] : needs, reached };
  });
  const best = retrospectiveEndingId ? rows.find((row) => row.reached) ?? rows[0] : rows.reduce((top, row) => (row.total > 0 && row.met / row.total > (top.total > 0 ? top.met / top.total : -1) ? row : top), rows[0]);
  const foldableNeeds = rows.filter((row) => row.id !== best.id && row.needs.length > 0).length;
  const axes = AXES.map((key) => ({ key, label: routeAxisLabel(key) ?? key, value: stats[key] })).filter((axis) => axis.value != null && axis.value !== "");

  return (
    <section className="objective-panel tactical-frame ending-compass" aria-label={retrospectiveEndingId ? "다른 결말까지 모자랐던 것" : "결말 나침판"} data-part1-ending-compass={best.id} data-compass-mode={retrospectiveEndingId ? "retrospective" : "forecast"}>
      <p className="panel-label">{retrospectiveEndingId ? "다른 결말까지 이번 기록에 모자랐던 것" : "기록이 기울어 가는 쪽"}</p>
      {axes.length ? (
        <p className="ending-compass-axes">
          {axes.map((axis) => <span key={axis.key} className="status-chip">{axis.label} · {routeValueLabel(axis.value)}</span>)}
        </p>
      ) : <p className="ending-compass-axes"><span className="status-chip">아직 정해진 경로 없음</span></p>}
      <ul className="ending-compass-list">
        {rows.map((row) => (
          <li key={row.id} data-leading={row.id === best.id ? "true" : "false"}>
            <strong>{row.title}</strong>
            <span className="ending-compass-dots" aria-label={row.total > 0 ? `조건 ${row.met}/${row.total}` : `마지막 장에서 ${row.pending}개 결정`}>
              {Array.from({ length: row.total }, (_, index) => <i key={index} data-met={index < row.met ? "true" : "false"} />)}
            </span>
            <small>
              {row.reached
                ? "이번 결말"
                : row.total > 0
                  ? `${row.met}/${row.total}${row.pending ? ` · 마지막 장에서 ${row.pending}개 결정` : ""}`
                  : `마지막 장에서 ${row.pending}개 결정`}
            </small>
            {row.needs.length && (retrospectiveEndingId || showAllNeeds || row.id === best.id) ? <small className="ending-compass-need" data-need-count={row.needs.length}>필요 · {row.needs.join(" · ")}</small> : null}
            {retrospectiveEndingId && !row.reached && row.needs.length === 0 && row.total > 0 ? <small className="ending-compass-need" data-need-count="0">조건은 모두 채웠지만 이번 기록의 다른 흐름이 더 강했다</small> : null}
          </li>
        ))}
      </ul>
      {!retrospectiveEndingId && foldableNeeds > 0 ? (
        <button type="button" className="ending-compass-more" aria-expanded={showAllNeeds} onClick={() => setShowAllNeeds((value) => !value)}>
          {showAllNeeds ? "가장 가까운 결말만 보기" : `다른 결말 ${foldableNeeds}곳의 조건 보기`}
        </button>
      ) : null}
    </section>
  );
};
