import React, { useEffect, useState } from "react";
import { useGameStore } from "../store/gameStore";
import { contentLoader } from "../loaders/contentLoader";
import { routeAxisLabel, routeShiftText, routeValueLabel, withSubjectParticle } from "../utils/koreanLabels";

type RouteMutation = { key: string; before: unknown; after: unknown };

// r125 review 27 (2026-10-03): 「경로가 기울었다 · 구조 쪽으로」 named the shift but not what it changes. The route axes are
// read only by the five Part 1 endings (CH05 `ending_matrix`), so the second line says how many endings this shift moved
// toward or away from. The matrix is used only once it is already loaded (it is, from the first chapter result on);
// before that the line says where the shift goes without counting — no chapter chunk is fetched for a toast.
// Counts as they are said: 「결말 한 곳」, not 「결말 1곳」.
const SPOKEN_COUNT = ["", "한", "두", "세", "네", "다섯"];
function placeCount(count: number): string {
  return `${SPOKEN_COUNT[count] ?? String(count)} 곳`;
}

// r205 (user review of r204): over a fight the toast carried 「이 값은 다섯 결말의 조건에 쓰이지 않는다. 다른 경로가 결말을 정한다.」. The note is now a three-way answer: this shift touches an ending condition
// ("used", with the long sentence for the event result), no ending reads this axis ("unused": the toast is not shown, the event result carries no note), or the CH05 matrix is not loaded yet ("unknown": the shift is
// named without a note; no chapter chunk is fetched for a toast).
export type RouteShiftEndingUse = { state: "used"; note: string } | { state: "unused" } | { state: "unknown" };

export function routeShiftEndingUse(mutations: readonly RouteMutation[]): RouteShiftEndingUse {
  const matrix = contentLoader.getChapter("CH05")?.ending_matrix ?? null;
  if (!matrix || matrix.length === 0) return { state: "unknown" };
  const closer = new Set<string>();
  const farther = new Set<string>();
  // r126 review (2026-10-03): CH04 「거래 경로 → 정식 거래」 said 「이 값은 결말 조건에 바로 걸리지 않는다. 다른 경로가 결말을
  // 정한다」 while the ending screen lists 「거래 경로 → 위조」 as a condition — it read as if the whole axis did not matter.
  // When the new value is not a condition but another value on the same axis is, the note says the choice moved the axis
  // away from the ending that needs that value.
  const aside: Array<{ key: string; endings: Set<string>; values: Set<string> }> = [];
  for (const mutation of mutations) {
    const elsewhere = { key: mutation.key, endings: new Set<string>(), values: new Set<string>() };
    let touched = false;
    for (const rule of matrix) {
      for (const condition of rule.conditions ?? []) {
        const match = /^(route\.[a-z_]+)=([a-z_]+)$/u.exec(String(condition));
        if (!match || match[1] !== mutation.key) continue;
        if (match[2] === mutation.after) { closer.add(rule.ending_id); touched = true; }
        else if (mutation.before != null && match[2] === mutation.before) { farther.add(rule.ending_id); touched = true; }
        else { elsewhere.endings.add(rule.ending_id); elsewhere.values.add(match[2]); }
      }
    }
    if (!touched && elsewhere.endings.size) aside.push(elsewhere);
  }
  for (const id of closer) farther.delete(id);
  const asideLines = aside.map((entry) => {
    const labels = [...entry.values].map((value) => routeValueLabel(value));
    const values = labels.map((label) => `「${label}」`).join(" 또는 ");
    const lastHasBatchim = withSubjectParticle(labels[labels.length - 1] ?? "").endsWith("이");
    return `${withSubjectParticle(routeAxisLabel(entry.key) ?? "이 경로")} ${values}${lastHasBatchim ? "이어야" : "여야"} 하는 결말 ${placeCount(entry.endings.size)}에서 이번 선택이 비켜 갔다.`;
  });
  const main = closer.size && farther.size ? `결말 ${placeCount(closer.size)}에 한 걸음 가까워지고, ${placeCount(farther.size)}에서 멀어졌다.`
    : closer.size ? `결말 ${placeCount(closer.size)}에 한 걸음 가까워졌다.`
    : farther.size ? `결말 ${placeCount(farther.size)}에서 한 걸음 멀어졌다.`
    : null;
  if (main || asideLines.length) return { state: "used", note: [main, ...asideLines].filter(Boolean).join(" ") };
  return { state: "unused" };
}

export function routeShiftEndingNote(mutations: readonly RouteMutation[]): string {
  const use = routeShiftEndingUse(mutations);
  return use.state === "used" ? use.note : "";
}

export function routeShiftMutations(axisMutations: ReadonlyArray<{ kind: string; key: string; before: unknown; after: unknown }>): RouteMutation[] {
  return axisMutations
    .filter((mutation) => mutation.kind === "route" && routeAxisLabel(mutation.key) && mutation.before !== mutation.after && typeof mutation.after === "string")
    .slice(0, 2)
    .map((mutation) => ({ key: mutation.key, before: mutation.before, after: mutation.after }));
}

// Gamer review 27: a route axis change used to be visible only inside the folded receipt. Say it once, briefly, when it happens.
// r131 review bug 1 (2026-10-13): as a fixed overlay it covered decision content wherever it was docked (battle odds at 375,
// the event 「이 선택이 남기는 것」 box, map nodes, the 1280 map place title). It is now one inline status line in a slot under
// the HUD (App renders it at the top of the screen column), never over anything. The live region is always mounted so the
// line is announced when it is inserted. After 4.2 s the words go, but the line keeps its height until the player moves
// to another scene, so nothing they are about to tap jumps up under the finger.
type SceneKey = string;
export const AxisShiftToast: React.FC = () => {
  const receipt = useGameStore((state) => state.lastChoiceReceipt);
  const sceneKey = useGameStore((state): SceneKey => `${state.currentScreenId ?? ""}|${state.currentEventId ?? ""}|${state.currentNodeId ?? ""}`);
  const [message, setMessage] = useState<{ key: number; text: string; note: string } | null>(null);
  // Scene the line expired on; the empty reserved line is kept only while the player is still there.
  const [expiredOn, setExpiredOn] = useState<SceneKey | null>(null);
  // r205: the toast is one or two lines high depending on its words; the held space keeps the height the toast really had (22px or 40px on a phone), not a fixed two lines.
  const slotRef = React.useRef<HTMLDivElement | null>(null);
  const [heldHeight, setHeldHeight] = useState<number | null>(null);
  const sceneKeyRef = React.useRef(sceneKey);
  sceneKeyRef.current = sceneKey;
  // The receipt restored from a save is the previous session's choice; announcing it again after 「작전 계속」 made an
  // old route shift look new. Only receipts committed after this mount are announced.
  const mountedSequenceRef = React.useRef(receipt?.sequence ?? null);

  const hideTimerRef = React.useRef<number | null>(null);
  useEffect(() => () => { if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current); }, []);

  useEffect(() => {
    if (!receipt || receipt.sequence === mountedSequenceRef.current) return;
    const mutations = routeShiftMutations(receipt.axisMutations);
    if (!mutations.length) return;
    const use = routeShiftEndingUse(mutations);
    if (use.state === "unused") return;
    setMessage({ key: receipt.sequence, text: mutations.map((mutation) => routeShiftText(mutation.key, mutation.after)).join(" · "), note: use.state === "used" ? "결말 조건에 쓰이는 축" : "" });
    setExpiredOn(null);
    if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current);
    // Two parts (shift + ending note): 4.2 s to read them (was 2.6 s for one).
    hideTimerRef.current = window.setTimeout(() => { hideTimerRef.current = null; const height = slotRef.current?.getBoundingClientRect().height ?? 0; setHeldHeight(height > 0 ? Math.round(height) : null); setMessage(null); setExpiredOn(sceneKeyRef.current); }, 4200);
  }, [receipt?.sequence]);

  const holdSpace = !message && expiredOn !== null && expiredOn === sceneKey;
  return (
    <div ref={slotRef} className="axis-shift-slot" role="status" aria-live="polite" data-part1-axis-shift-slot="true" data-axis-shift-hold={holdSpace ? "true" : undefined} style={holdSpace && heldHeight ? { height: heldHeight } : undefined}>
      {message ? (
        <p key={message.key} className="axis-shift-toast" data-part1-axis-shift="true" data-axis-shift-note="true" title={message.note ? `경로가 기울었다 · ${message.text} — ${message.note}` : `경로가 기울었다 · ${message.text}`}>
          <span className="eyebrow">경로가 기울었다</span>
          <strong>{message.text}</strong>
          {/* A space between the two: on a phone they flow as one text, and the live region read 「구조 쪽으로이 기울기는…」 without it. */}
          {" "}
          {message.note ? <small className="axis-shift-toast__note">{message.note}</small> : null}
        </p>
      ) : null}
    </div>
  );
};
